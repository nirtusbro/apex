// `node encode.mjs` makes out/late-apex.ogg (Opus) from out/late-apex.wav, with the encoder that is inside Chrome.
// Opus needs a moment to settle and works at 48 kHz, so it is given the end of the loop before the beginning and the
// beginning after the end. The file then says which samples to throw away, and what is left still loops without a seam.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', BITRATE = 128000, PRE = 3840, POST = 1920;
const wav = readFileSync(new URL('./out/late-apex.wav', import.meta.url)).subarray(44), n = wav.length / 6;
const input = [0, 1].map(c => Float32Array.from({length: n}, (_, i) => wav.readIntLE(i * 6 + c * 3, 3) / 8388608));

// 44100 to 48000 is 160 to 147, through a long windowed sinc.
const total = Math.round(n * 160 / 147), HALF = 24, table = Array.from({length: 160}, (_, p) => Float64Array.from({length: HALF * 2}, (_, k) => { const x = k - HALF + 1 - p / 160, y = x / HALF; return (x ? Math.sin(Math.PI * x * .97) / (Math.PI * x) : .97) * (Math.abs(y) < 1 ? .42 + .5 * Math.cos(Math.PI * y) + .08 * Math.cos(2 * Math.PI * y) : 0); }));
const out = new Float32Array((PRE + total + POST) * 2);
for (let c = 0; c < 2; c++) for (let i = 0; i < PRE + total + POST; i++) {
  const at = (i - PRE) * 147, base = Math.floor(at / 160), h = table[at - base * 160]; let y = 0;
  for (let k = 0, j = base - HALF + 1; k < HALF * 2; k++, j++) y += input[c][j < 0 ? j + n : j >= n ? j - n : j] * h[k];
  out[c * (PRE + total + POST) + i] = y;
}
const page = `<script type=module>
const all = new Float32Array(await (await fetch('/pcm')).arrayBuffer()), n = all.length / 2, packets = []; let head = null;
const encoder = new AudioEncoder({error: e => fetch('/fail', {method: 'POST', body: String(e)}), output(chunk, meta) { if (meta?.decoderConfig?.description) head = [...new Uint8Array(meta.decoderConfig.description.buffer ?? meta.decoderConfig.description)]; const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); packets.push(b); }});
encoder.configure({codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: ${BITRATE}, opus: {complexity: 10, frameDuration: 20000, application: 'audio', signal: 'music'}});
for (let at = 0; at < n; at += 48000) { const m = Math.min(48000, n - at), data = new Float32Array(m * 2); data.set(all.subarray(at, at + m)); data.set(all.subarray(n + at, n + at + m), m); encoder.encode(new AudioData({format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: at / .048, data})); while (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 1)); }
await encoder.flush();
const sizes = new Uint32Array(packets.map(p => p.length));
await fetch('/done', {method: 'POST', headers: {'x-head': JSON.stringify(head)}, body: new Blob([new Uint32Array([sizes.length]), sizes, ...packets])});
</script>`;
const CRC = Uint32Array.from({length: 256}, (_, i) => { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? r << 1 ^ 0x04c11db7 : r << 1; return r >>> 0; });
function ogg(head, packets) {
  const pages = []; let number = 0;
  const flush = (list, granule, flags) => {
    const lace = list.flatMap(p => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255]), b = Buffer.concat([Buffer.alloc(27), Buffer.from(lace), ...list]);
    b.write('OggS'); b[5] = flags; b.writeBigUInt64LE(BigInt(granule), 6); b.writeUInt32LE(0x41504558, 14); b.writeUInt32LE(number++, 18); b[26] = lace.length;
    let crc = 0; for (const x of b) crc = (crc << 8 ^ CRC[crc >>> 24 ^ x]) >>> 0; b.writeUInt32LE(crc, 22); pages.push(b);
  };
  const skip = head.readUInt16LE(10) + PRE; head.writeUInt16LE(skip, 10);
  const text = s => { const b = Buffer.from(s), l = Buffer.alloc(4); l.writeUInt32LE(b.length); return Buffer.concat([l, b]); }, tags = ['TITLE=Late Apex', 'ALBUM=Apex Drifters OST', 'GENRE=Jungle'], count = Buffer.alloc(4); count.writeUInt32LE(tags.length);
  flush([head], 0, 2); flush([Buffer.concat([Buffer.from('OpusTags'), text('late-apex'), count, ...tags.map(text)])], 0, 0);
  const need = Math.ceil((skip + total) / 960), list = packets.slice(0, need);
  for (let i = 0; i < list.length; i += 25) { const last = i + 25 >= list.length; flush(list.slice(i, i + 25), last ? skip + total : (i + 25) * 960, last ? 4 : 0); }
  return Buffer.concat(pages);
}
const server = createServer((request, response) => {
  if (request.url === '/pcm') return response.end(Buffer.from(out.buffer));
  if (request.method !== 'POST') { response.setHeader('content-type', 'text/html'); return response.end(request.url === '/' ? page : ''); }
  const parts = []; request.on('data', d => parts.push(d)); request.on('end', () => {
    response.end(); const body = Buffer.concat(parts);
    if (request.url === '/fail') console.error(String(body));
    else {
      const count = body.readUInt32LE(0), packets = []; for (let i = 0, at = 4 + count * 4; i < count; i++) { const size = body.readUInt32LE(4 + i * 4); packets.push(body.subarray(at, at + size)); at += size; }
      const file = ogg(Buffer.from(JSON.parse(request.headers['x-head'])), packets); writeFileSync(new URL('./out/late-apex.ogg', import.meta.url), file);
      console.log(`late-apex.ogg ${(file.length / 1e6).toFixed(1)} MB, ${(total / 48000).toFixed(3)} s`);
    }
    chrome.kill(); server.close(); server.closeAllConnections();
  });
});
const profile = mkdtempSync(join(tmpdir(), 'late-apex-'));
let chrome; server.listen(0, '127.0.0.1', () => { chrome = spawn(CHROME, ['--headless=new', '--no-first-run', `--user-data-dir=${profile}`, `http://localhost:${server.address().port}/`]); chrome.on('exit', () => setTimeout(() => rmSync(profile, {recursive: true, force: true, maxRetries: 5}), 300)); });
setTimeout(() => { console.error('Chrome did not answer'); chrome?.kill(); process.exit(1); }, 90000).unref();

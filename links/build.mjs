// Fills public/ with the parts that pictures of challenges are put together from: every place, every part of every car, and the letters.
// It takes headless Chrome about twenty seconds, and is skipped while nothing the parts depend on has changed.
// Needs Node 22 or newer, and Chrome on Windows: two of the typefaces come with Windows. The one of the titles is loaded from Google Fonts. Set CHROME=/path/to/chrome if it is not found.
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {inflateSync} from 'node:zlib';
import {cut, pack, sheet, firstRow, AREA, BLOCK, HALF, LINES, WIDTH, HEIGHT} from './src/card.js';

const here = import.meta.dirname, dist = path.join(here, '../dist'), out = path.join(here, 'public/cards'), stampFile = path.join(out, 'stamp.txt');
const inputs = [...['card.html', 'build.mjs', 'src/card.js', 'src/jpeg.js'].map(f => path.join(here, f)), path.join(dist, 'index.html'),
  ...['bodywork', 'cars', 'classics', 'course', 'garage', 'maps', 'physics', 'props', 'rooms', 'settings', 'shapes', 'toys', 'Vehicle', 'world'].map(f => path.join(dist, 'js', f + '.js'))];
const hash = createHash('sha256'); for (const f of inputs) hash.update(readFileSync(f, 'utf8').replaceAll('\r\n', '\n'));
const art = path.join(here, 'art');
hash.update(readFileSync(path.join(here, 'src/daily.js')));
for (const name of readdirSync(art).filter(n => n.endsWith('.webp')).sort()) hash.update(name).update(readFileSync(path.join(art, name)));
const stamp = hash.digest('hex');
if (existsSync(stampFile) && readFileSync(stampFile, 'utf8') === stamp) { console.log('The pictures are up to date.'); process.exit(0); }

/** An 8 bit RGB or RGBA PNG, as Chrome writes it, to {data, width, height, channels}. */
function readPng(buf) {
  let at = 8, width, height, channels; const idat = [];
  while (at < buf.length) {
    const n = buf.readUInt32BE(at), type = buf.toString('latin1', at + 4, at + 8), body = buf.subarray(at + 8, at + 8 + n);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); channels = body[9] === 6 ? 4 : 3; } else if (type === 'IDAT') idat.push(body);
    at += 12 + n;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = width * channels, data = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? data[to + x - channels] : 0, b = y ? data[to + x - stride] : 0, c = x >= channels && y ? data[to + x - stride - channels] : 0;
      let p = 0;
      if (filter === 1) p = a; else if (filter === 2) p = b; else if (filter === 3) p = a + b >> 1;
      else if (filter === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      data[to + x] = raw[from + x] + p;
    }
  }
  return {data, width, height, channels};
}

const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(p => p && existsSync(p));
if (!chrome) { console.error('Chrome not found. Set CHROME=/path/to/chrome'); process.exit(1); }
const WINDOWS = 4, sleep = ms => new Promise(r => setTimeout(r, ms));
// The game's modules only load over HTTP. card.html is served from among its files, and so is src/, which reads the game's own garage.js.
const types = {'.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};
const site = createServer((ask, reply) => {
  const name = new URL(ask.url, 'http://x').pathname, file = name.startsWith('/art/') ? path.join(art, path.basename(name)) :
    name === '/card.html' ? path.join(here, 'card.html') : name.startsWith('/links/') ? path.join(here, 'src', path.basename(name)) : path.join(dist, path.normalize(name.replace(/^\/dist/, '')));
  try { const body = readFileSync(file); reply.writeHead(200, {'content-type': types[path.extname(file)] ?? 'application/octet-stream'}); reply.end(body); } catch { reply.writeHead(404); reply.end(); }
});
await new Promise(r => site.listen(0, '127.0.0.1', r));
const profile = mkdtempSync(path.join(tmpdir(), 'apex-cards-'));
const proc = spawn(chrome, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], {stdio: 'ignore'});
try {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; !(existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n')); i++) { if (i > 100) throw Error('Chrome did not start'); await sleep(100); }
  const port = readFileSync(portFile, 'utf8').split('\n')[0].trim(), sockets = [];
  // Talks to Chrome itself, or to one of its pages.
  const connect = async url => {
    const ws = new WebSocket(url), pending = new Map(); let id = 0; sockets.push(ws);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(Error('No connection to Chrome')); });
    ws.onmessage = e => { const m = JSON.parse(e.data), p = pending.get(m.id); if (!p) return; pending.delete(m.id); if (m.error) p.rej(Error(m.error.message)); else p.res(m.result); };
    return (method, params = {}) => new Promise((res, rej) => { pending.set(++id, {res, rej}); ws.send(JSON.stringify({id, method, params})); });
  };
  const browser = await connect((await (await fetch('http://127.0.0.1:' + port + '/json/version')).json()).webSocketDebuggerUrl);
  // card.html in a window of its own, because Chrome draws no frames for a tab that is behind another.
  const open = async () => {
    const {targetId} = await browser('Target.createTarget', {url: 'about:blank', newWindow: true, width: WIDTH, height: HEIGHT}), send = await connect('ws://127.0.0.1:' + port + '/devtools/page/' + targetId);
    const run = async expression => { const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true}); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    await send('Emulation.setDeviceMetricsOverride', {width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false});
    await send('Page.navigate', {url: 'http://127.0.0.1:' + site.address().port + '/card.html'});
    for (let i = 0; !await run('window.ready').catch(() => false); i++) { if (i > 300) throw Error('card.html did not load'); await sleep(100); }
    await run('setPlace(0)'); await run('setLens()');
    return {send, run};
  };

  const parts = new Map(), mixed = new Set(), shots = new Map(); let cars;
  // Every window takes the next car that is left.
  const drawCars = async ({run}) => {
    cars ??= run('cars');
    for (let car; car = (await cars).shift();) {
      const drawn = await run('drawCar(' + JSON.stringify(car) + ')');
      for (const [name, text] of Object.entries(drawn.out)) parts.set(name, Buffer.from(text, 'base64'));
      for (const cell of drawn.open) mixed.add(cell);
    }
  };
  const drawRest = async ({send, run}) => {
    // Widths differ from any stand-in, so this tells whether the real typefaces are there.
    if (!await run(`['"Saira Condensed"','Bahnschrift','"Segoe UI"'].every(f=>{const c=document.createElement('canvas').getContext('2d'),w=f=>(c.font='60px '+f,c.measureText('Hamburg 0123').width);return w(f+',monospace')===w(f+',serif')})`)) throw Error('Bahnschrift and Segoe UI have to be installed, and Saira Condensed has to load from Google Fonts');
    for (const [face, , rows] of Object.values(LINES)) parts.set(face, Buffer.from(await run('face(' + JSON.stringify(face) + ',' + rows * 8 + ')'), 'base64'));
    const places = await run('places');
    for (let i = 0; i < places.length; i++) {
      await run('setPlace(' + i + ')');
      const img = readPng(Buffer.from((await send('Page.captureScreenshot', {format: 'png'})).data, 'base64'));
      if (img.width !== WIDTH || img.height !== HEIGHT) throw Error('Unexpected picture size');
      shots.set(places[i], img);
    }
  };
  await Promise.all([open().then(async w => { await drawRest(w); await drawCars(w); }), ...Array.from({length: WINDOWS - 1}, () => open().then(drawCars))]);
  for (const [place, img] of shots) {
    parts.set(place, pack(cut(img)));
    // The part of it that the car stands in front of, which can only be made once it is known where the edges of the cars are
    const first = firstRow(place), tall = AREA.rows * BLOCK, behind = new Uint8Array(HALF * tall * 3);
    for (let y = 0; y < tall; y++) for (let x = 0; x < HALF; x++) for (let c = 0; c < 3; c++) behind[(y * HALF + x) * 3 + c] = img.data[((y + first * BLOCK) * WIDTH + HALF + x) * img.channels + c];
    parts.set(place + '-floor', sheet({data: behind, channels: 3}, cell => mixed.has(cell)));
  }
  for (const ws of sockets) ws.close();
  rmSync(out, {recursive: true, force: true}); mkdirSync(out, {recursive: true});
  let bytes = 0; for (const [name, data] of parts) { bytes += data.length; writeFileSync(path.join(out, name + '.bin'), data); }
  writeFileSync(stampFile, stamp);
  console.log(readdirSync(out).length - 1 + ' parts of pictures, ' + (bytes / 1048576).toFixed(1) + ' MB');
} catch (e) { console.error(e.message); process.exitCode = 1; } finally {
  proc.kill(); site.close(); site.closeAllConnections();
  await sleep(300);
  try { rmSync(profile, {recursive: true, force: true}); } catch { /* Chrome may still hold the profile. It is in the temp folder. */ }
}

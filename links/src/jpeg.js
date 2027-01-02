// A small baseline JPEG encoder (4:4:4, the standard Huffman tables) that gives a picture away in pieces, one for each
// restart interval. No piece depends on another, so card.js can put pieces of different pictures together.
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...Array(32).fill(99)];
const hex = s => s.match(/../g).map(x => parseInt(x, 16));
// [how many codes of each length from 1 to 16, the values in order]
const DC_L = [[0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]];
const DC_C = [[0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]];
const AC_L = [[0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 125], hex('01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa')];
const AC_C = [[0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 119], hex('000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa')];
// A code and its length, together in one number.
function codes([counts, values]) {
  const out = new Uint32Array(256); let code = 0, k = 0;
  counts.forEach((n, i) => { for (let j = 0; j < n; j++) out[values[k++]] = code++ << 5 | i + 1; code <<= 1; });
  return out;
}
const DC = [DC_L, DC_C].map(codes), AC = [AC_L, AC_C].map(codes);
const QUALITY = 84, SCALE = 200 - 2 * QUALITY;
const QUANT = [LUMA, CHROMA].map(t => t.map(q => Math.min(255, Math.max(1, Math.floor((q * SCALE + 50) / 100)))));
// The transform below leaves each number too large by a factor of its own, which goes into the division.
const AAN = [1, 1.387039845, 1.306562965, 1.175875602, 1, .785694958, .5411961, .275899379];
const DIVIDE = QUANT.map(t => Float64Array.from(t, (q, i) => 1 / (q * AAN[i >> 3] * AAN[i & 7] * 8)));

export function header(width, height, interval) {
  const seg = (marker, bytes) => [0xff, marker, bytes.length + 2 >> 8, bytes.length + 2 & 255, ...bytes];
  return Uint8Array.from([0xff, 0xd8,
    ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...seg(0xdb, [0, ...ZIGZAG.map(i => QUANT[0][i]), 1, ...ZIGZAG.map(i => QUANT[1][i])]),
    ...seg(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]),
    ...seg(0xc4, [[0x00, DC_L], [0x10, AC_L], [0x01, DC_C], [0x11, AC_C]].flatMap(([id, [n, v]]) => [id, ...n, ...v])),
    ...seg(0xdd, [interval >> 8, interval & 255]),
    ...seg(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0])]);
}

// The fast cosine transform of Arai, Agui and Nakajima, on eight numbers `s` apart.
function transform(d, at, s) {
  const a = d[at], b = d[at + s], c = d[at + 2 * s], e = d[at + 3 * s], f = d[at + 4 * s], g = d[at + 5 * s], h = d[at + 6 * s], i = d[at + 7 * s];
  const t0 = a + i, t7 = a - i, t1 = b + h, t6 = b - h, t2 = c + g, t5 = c - g, t3 = e + f, t4 = e - f;
  const u0 = t0 + t3, u3 = t0 - t3, u1 = t1 + t2, u2 = (t1 - t2 + u3) * .707106781;
  d[at] = u0 + u1; d[at + 4 * s] = u0 - u1; d[at + 2 * s] = u3 + u2; d[at + 6 * s] = u3 - u2;
  const v0 = t4 + t5, v1 = (t5 + t6) * .707106781, v2 = t6 + t7, w = (v0 - v2) * .382683433, x = .5411961 * v0 + w, y = 1.306562965 * v2 + w, p = t7 + v1, q = t7 - v1;
  d[at + 5 * s] = q + x; d[at + 3 * s] = q - x; d[at + s] = p + y; d[at + 7 * s] = p - y;
}

const z = new Int32Array(64);
let out = new Uint8Array(1 << 16), size = 0, acc = 0, bits = 0, stuff = true;
const last = [0, 0, 0];
function put(value, n) {
  acc = acc << n | value; bits += n;
  while (bits >= 8) { bits -= 8; const byte = acc >>> bits & 255; out[size++] = byte; if (byte === 255 && stuff) out[size++] = 0; }
  acc &= (1 << bits) - 1;
}
const code = c => put(c >>> 5, c & 31);
const number = (v, n) => { if (n) put(v < 0 ? v + (1 << n) - 1 : v, n); };
const width = v => 32 - Math.clz32(v < 0 ? -v : v);
function level(c, value) {
  const step = value - last[c], n = width(step); last[c] = value;
  code(DC[c ? 1 : 0][n]); number(step, n);
}
/** Starts a piece. Every piece begins from scratch, as a decoder does after a restart marker. */
export function begin() {
  if (out.length < 1 << 16) out = new Uint8Array(1 << 16);
  size = acc = bits = 0; last.fill(0);
}
// Turns a block into whole numbers, in `z`, and gives the place of the last that is not zero.
function shrink(c, d) {
  const by = DIVIDE[c ? 1 : 0];
  for (let i = 0; i < 64; i += 8) transform(d, i, 1);
  for (let i = 0; i < 8; i++) transform(d, i, 8);
  let end = 0;
  for (let i = 0; i < 64; i++) { const j = ZIGZAG[i]; if (z[i] = Math.round(d[j] * by[j])) end = i; }
  return end;
}
function detail(c, end) {
  const ac = AC[c ? 1 : 0];
  let zeros = 0;
  for (let i = 1; i <= end; i++) {
    const v = z[i];
    if (!v) { zeros++; continue; }
    while (zeros > 15) { code(ac[0xf0]); zeros -= 16; }
    const n = width(v); code(ac[zeros * 16 + n]); number(v, n); zeros = 0;
  }
  if (end < 63) code(ac[0]);
}
/** One 8 by 8 block of channel `c`: 64 numbers around zero, which are used up. */
export function block(c, d) { const end = shrink(c, d); level(c, z[0]); detail(c, end); }
/** The same block for later, as {shade, bits, bytes}. Its shade is written against the block before it, which is not known yet. */
export function ahead(c, d) {
  const end = shrink(c, d);
  size = acc = bits = 0; stuff = false; detail(c, end); stuff = true;
  const n = size * 8 + bits; if (bits) put(0, 8 - bits);
  return {shade: z[0], bits: n, bytes: out.slice(0, size)};
}
/** Writes a block made ahead, whose bytes begin at `at`. */
export function copy(c, shade, n, bytes, at) {
  level(c, shade);
  for (; n >= 8; n -= 8) put(bytes[at++], 8);
  if (n) put(bytes[at] >> 8 - n, n);
}
/** A block of one shade, given as a number around zero. */
export function flat(c, value) { level(c, Math.round(value * 8 / QUANT[c ? 1 : 0][0])); code(AC[c ? 1 : 0][0]); }
/** Ends the piece and gives its bytes. */
export function end() { if (bits) put((1 << 8 - bits) - 1, 8 - bits); return out.slice(0, size); }

export const luma = (r, g, b) => .299 * r + .587 * g + .114 * b - 128;
export const blue = (r, g, b) => -.168736 * r - .331264 * g + .5 * b;
export const red = (r, g, b) => .5 * r - .418688 * g - .081312 * b;

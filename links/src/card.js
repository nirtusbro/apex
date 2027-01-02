// The picture of a challenge: who it is from, the time and the track, beside their car in the place it is in. 1200 by 632.
//
// Drawing a whole picture takes more CPU than the free plan allows. So build.mjs draws each place ahead, as a JPEG in two columns
// that are independent of each other in every row of blocks. Only the rows of the left column that have words in them are made here,
// from ready-drawn letters on the plain panel, and only the rows of the right column that have the car in them. Everything else is copied as it is.
//
// The car is put together from sheets, which build.mjs draws ahead too: one for the body in each paint, and one for every other set of wheels,
// key, wing and hat on each car. Most blocks show a single sheet, and those are copied as well. Only where two meet is anything mixed and encoded.
import {header, begin, block, flat, ahead, copy, end, luma, blue, red} from './jpeg.js';
import {readLook} from '../../dist/js/garage.js';

export const WIDTH = 1200, HEIGHT = 632, HALF = 600, BLOCK = 8, ROWS = HEIGHT / BLOCK;
export const LEFT = 60, ROOM = HALF - LEFT;            // where words begin, and how wide they may be
export const PANEL = [17, 20, 26];
// The lines of words: the typeface, and the first row and the number of rows of blocks. card.html must leave these rows of the panel plain.
export const LINES = {from: ['text', 23, 7], time: ['digits', 32, 18], track: ['title', 53, 9]};
// The rows of the right column that a car may take up. build.mjs checks that every car fits.
export const AREA = {first: 9, rows: 60};
// Leave headroom for the landmark above the tallest hats. Both halves use the same background colour.
export const firstRow = place => AREA.first + (place.startsWith('daily-') ? 6 : 0);
const INKS = {
  'daily-bathroom': [5, 42, 52], 'daily-playroom': [16, 31, 57], 'daily-desk': [17, 33, 57],
  'daily-kitchen': [46, 28, 24], 'daily-dining': [44, 22, 35], 'daily-patio': [11, 43, 38], 'daily-workbench': [20, 34, 43],
};
export const panelFor = place => INKS[place] ?? PANEL;
const ACROSS = HALF / BLOCK, CELLS = ACROSS * AREA.rows;

// The sheets of a car, from the bottom up. The wings that take the colour of the car have a sheet for each paint.
export const PAINTED = ['own', 'duck'];
export function sheetsOf(text) {
  const {car, paint, wheels, key, wing, hat} = readLook(text), name = (kind, id) => 'car-' + car + '-' + kind + '-' + id;
  return [name('paint', paint), ...wheels === 'own' ? [] : [name('wheels', wheels)], ...key === 'own' ? [] : [name('key', key)],
    ...wing === 'none' ? [] : [name('wing', wing) + (PAINTED.includes(wing) ? '-' + paint : '')], ...hat === 'own' ? [] : [name('hat', hat)]];
}

/** A picture in two columns, as its pieces in reading order: their lengths, then their bytes. */
export function pack(pieces) {
  const head = new Uint8Array(new Uint32Array(pieces.map(p => p.length)).buffer), all = new Uint8Array(head.length + pieces.reduce((n, p) => n + p.length, 0));
  all.set(head); let at = head.length;
  for (const p of pieces) { all.set(p, at); at += p.length; }
  return all;
}
/** Cuts a picture {data, width, channels} into pieces. For build.mjs. */
export function cut({data, width, channels}) {
  const pieces = [], d = new Float64Array(64);
  for (let y = 0; y < HEIGHT; y += BLOCK) for (let x = 0; x < WIDTH; x += HALF) {
    begin();
    for (let bx = x; bx < x + HALF; bx += BLOCK) [luma, blue, red].forEach((of, c) => {
      for (let i = 0; i < 64; i++) { const p = ((y + (i >> 3)) * width + bx + (i & 7)) * channels; d[i] = of(data[p], data[p + 1], data[p + 2]); }
      block(c, d);
    });
    pieces.push(end());
  }
  return pieces;
}

// A sheet is the area of the car as blocks: the column and row it starts at and its size, as 16 bit numbers, then for each of its blocks
// where that begins, times four, plus one of these kinds. Nothing is there, or it covers the block and is ready to copy, or it covers
// the block and can be mixed as well, or it covers part of the block and can only be mixed.
const NONE = 0, READY = 1, OPEN = 2, PART = 3;
// To be mixed a block has a byte a pixel for each channel, the first from 0 and the others around it, multiplied by how much is covered.
// A PART has how much that is in front. To be copied, a block has for each channel its shade and its number of bits, then the bits.

/** Makes a sheet of {data, channels}, which is as large as the area, in RGB or in RGBA multiplied by its alpha. `open` tells which blocks may be mixed. */
export function sheet({data, channels}, open = () => true) {
  const cells = [], d = [new Float64Array(64), new Float64Array(64), new Float64Array(64)];
  let x0 = ACROSS, x1 = -1, y0 = AREA.rows, y1 = -1;
  for (let cell = 0; cell < CELLS; cell++) {
    const cx = cell % ACROSS, cy = (cell - cx) / ACROSS, part = new Uint8Array(256); let least = 255, most = 0;
    for (let i = 0; i < 64; i++) {
      const p = ((cy * 8 + (i >> 3)) * HALF + cx * 8 + (i & 7)) * channels, r = data[p], g = data[p + 1], b = data[p + 2], a = channels === 4 ? data[p + 3] : 255;
      least = Math.min(least, a); most = Math.max(most, a); part[i] = a;
      d[0][i] = luma(r, g, b); d[1][i] = blue(r, g, b); d[2][i] = red(r, g, b);
      part[64 + i] = Math.round(d[0][i] + 128); part[128 + i] = Math.round(Math.min(127, d[1][i])); part[192 + i] = Math.round(Math.min(127, d[2][i]));
    }
    if (!most) { cells.push(null); continue; }
    x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy);
    if (least < 255) { cells.push([PART, part]); continue; }
    const ready = d.map((of, c) => ahead(c, of)), codes = new Uint8Array(12 + ready.reduce((n, r) => n + r.bytes.length, 0)), mixed = open(cell); let at = 12;
    ready.forEach((r, c) => { codes.set([r.shade & 255, r.shade >> 8 & 255, r.bits & 255, r.bits >> 8], c * 4); codes.set(r.bytes, at); at += r.bytes.length; });
    cells.push(mixed ? [OPEN, part.subarray(64), codes] : [READY, codes]);
  }
  const wide = Math.max(0, x1 - x0 + 1), tall = Math.max(0, y1 - y0 + 1), index = new Uint32Array(wide * tall), parts = []; let at = 8 + index.byteLength;
  for (let i = 0; i < index.length; i++) {
    const cell = cells[(y0 + Math.floor(i / wide)) * ACROSS + x0 + i % wide]; if (!cell) continue;
    index[i] = at * 4 + cell[0]; for (const p of cell.slice(1)) { parts.push(p); at += p.length; }
  }
  const all = new Uint8Array(at); all.set(new Uint8Array(new Uint16Array([x0, y0, wide, tall]).buffer)); all.set(new Uint8Array(index.buffer), 8);
  at = 8 + index.byteLength; for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}
const readSheet = buffer => {
  const [x, y, wide, tall] = new Uint16Array(buffer, 0, 4);
  return {x, y, wide, tall, index: new Uint32Array(buffer, 8, wide * tall), bytes: new Uint8Array(buffer), signed: new Int8Array(buffer)};
};
const find = ({x, y, wide, tall, index}, cx, cy) => cx < x || cy < y || cx >= x + wide || cy >= y + tall ? NONE : index[(cy - y) * wide + cx - x];
/** The blocks of a sheet that only cover part of what is below, by number. For build.mjs. */
export function edges(all) {
  const s = readSheet(all.buffer.slice(all.byteOffset, all.byteOffset + all.length)), found = [];
  for (let cell = 0; cell < CELLS; cell++) if ((find(s, cell % ACROSS, Math.floor(cell / ACROSS)) & 3) === PART) found.push(cell);
  return found;
}
// Writes a row of the car in its place. `sheets` go from the floor up.
const mix = [new Float64Array(64), new Float64Array(64), new Float64Array(64)];
function drive(sheets, cy) {
  const over = [];
  begin();
  for (let cx = 0; cx < ACROSS; cx++) {
    let i = sheets.length, at = 0; over.length = 0;
    while (i--) { at = find(sheets[i], cx, cy); if ((at & 3) === PART) over.push(i, at >>> 2); else if (at) break; }
    const {bytes, signed} = sheets[i], open = (at & 3) === OPEN; at >>>= 2;
    if (!over.length) {
      if (open) at += 192;
      let from = at + 12;
      for (let c = 0; c < 3; c++) { const h = at + c * 4, n = bytes[h + 2] | bytes[h + 3] << 8; copy(c, bytes[h] | signed[h + 1] << 8, n, bytes, from); from += n + 7 >> 3; }
      continue;
    }
    const [d, e, f] = mix;
    for (let p = 0; p < 64; p++) { d[p] = bytes[at + p]; e[p] = signed[at + 64 + p]; f[p] = signed[at + 128 + p]; }
    for (let o = over.length - 2; o >= 0; o -= 2) {
      const {bytes, signed} = sheets[over[o]], q = over[o + 1];
      for (let p = 0; p < 64; p++) { const rest = 1 - bytes[q + p] / 255; d[p] = bytes[q + 64 + p] + d[p] * rest; e[p] = signed[q + 128 + p] + e[p] * rest; f[p] = signed[q + 192 + p] + f[p] * rest; }
    }
    for (let p = 0; p < 64; p++) d[p] -= 128;
    block(0, d); block(1, e); block(2, f);
  }
  return end();
}

// A typeface is: how many letters, how tall; then for each its character, how far it moves the pen (in sixteenths), where it starts
// relative to the pen and how wide it is; then the letters, a byte a pixel. All but the last are 16 bit numbers.
export function typeface(buffer, texts) {
  const [count, tall] = new Uint16Array(buffer, 0, 2), info = new Int16Array(buffer, 4, count * 4), letters = new Map(), wanted = new Set(texts.join(''));
  let at = 4 + count * 8;
  for (let i = 0; i < info.length && letters.size < wanted.size; i += 4) {
    const c = String.fromCharCode(info[i]);
    if (wanted.has(c)) letters.set(c, {move: info[i + 1] / 16, from: info[i + 2], wide: info[i + 3], at});
    at += info[i + 3] * tall;
  }
  return {tall, letters, ink: new Uint8Array(buffer)};
}
/** How wide a line is, or Infinity if the typeface lacks one of its letters. */
export function measure({letters}, text) {
  let wide = 0;
  for (const c of text) wide += letters.get(c)?.move ?? Infinity;
  return wide;
}
// Writes a line on the panel and gives the pieces of the left column that it takes up.
function write({letters, tall, ink}, text, rows, panel) {
  const line = new Uint8Array(HALF * tall), marked = new Uint8Array(HALF / BLOCK * rows);
  let pen = LEFT;
  for (const c of text) {
    const {move, from, wide, at} = letters.get(c), x0 = Math.round(pen) + from; pen += move;
    for (let y = 0, i = at, o = x0; y < tall; y++, o += HALF - wide) for (let x = 0; x < wide; x++, i++, o++) if (ink[i] > line[o]) line[o] = ink[i];
    for (let r = 0; r < rows; r++) marked.fill(1, r * 75 + (x0 >> 3), r * 75 + (x0 + wide - 1 >> 3) + 1);
  }
  const base = luma(...panel), reach = (127 - base) / 255, tint = [blue(...panel), red(...panel)], d = new Float64Array(64), pieces = [];
  for (let r = 0; r < rows; r++) {
    begin();
    for (let b = 0; b < 75; b++) {
      if (marked[r * 75 + b]) {
        // Most blocks are all panel or all letter, and those are quick.
        const at = r * 8 * HALF + b * 8, one = line[at]; let same = true;
        for (let y = 0, o = at; y < 64; y += 8, o += HALF) for (let x = 0; x < 8; x++) { const a = line[o + x]; if (a !== one) same = false; d[y + x] = base + a * reach; }
        if (same) flat(0, d[0]); else block(0, d);
      } else flat(0, base);
      flat(1, tint[0]); flat(2, tint[1]);
    }
    pieces.push(end());
  }
  return pieces;
}

/** The JPEG. `place` is the packed picture, `faces` a buffer for each typeface, and `words` has for each line what to try, best first.
    `floor` is the sheet of the place behind the car and `car` the sheets of the car, from the bottom up. */
export function assemble(place, faces, words, floor, car, id = '') {
  const firstCarRow = firstRow(id), panel = panelFor(id);
  const lengths = new Uint32Array(place, 0, ROWS * 2), pieces = [];
  let at = lengths.byteLength;
  for (const n of lengths) { pieces.push(new Uint8Array(place, at, n)); at += n; }
  for (const [key, [face, first, rows]] of Object.entries(LINES)) {
    const type = typeface(faces[face], words[key]), text = words[key].find(t => measure(type, t) <= ROOM);
    if (text) write(type, text, rows, panel).forEach((p, i) => { pieces[(first + i) * 2] = p; });
  }
  const sheets = [floor, ...car].map(readSheet), own = sheets.slice(1).filter(s => s.tall);
  for (let y = Math.min(...own.map(s => s.y)); y < Math.max(...own.map(s => s.y + s.tall)); y++) pieces[(firstCarRow + y) * 2 + 1] = drive(sheets, y);
  const top = header(WIDTH, HEIGHT, HALF / BLOCK), all = new Uint8Array(top.length + pieces.reduce((n, p) => n + p.length + 2, 0));
  all.set(top); at = top.length;
  pieces.forEach((p, i) => {
    all.set(p, at); at += p.length;
    all[at++] = 0xff; all[at++] = i === pieces.length - 1 ? 0xd9 : 0xd0 + i % 8;   // restart markers, then the end
  });
  return all;
}

// The first few pictures an instance makes take ten times as long as the rest, until the engine has compiled the code above, and that is
// as much CPU as the free plan gives a request. Loading this file has a limit of its own, so a few scribbles are drawn here instead.
// A sheet for that, of ten rows: in a car every third block covers only part of what is below.
const daub = (x, wide, car) => {
  const data = new Uint8Array(HALF * AREA.rows * BLOCK * 4);
  for (let y = 0; y < 80; y++) for (let i = x; i < x + wide; i++) {
    const p = (y * HALF + i) * 4, a = car && ((i >> 3) + (y >> 3)) % 3 === 0 ? i * y & 255 : 255;
    for (let c = 0; c < 3; c++) data[p + c] = ((i >> 2) * (y >> 1) * (c + 1 + car) & 127) * a >> 8;
    data[p + 3] = a;
  }
  return sheet({data, channels: 4}, cell => car || cell % 75 > 8).buffer;
};
const daubs = [daub(0, HALF, 0), daub(80, 400, 1), daub(160, 200, 2)];
for (let i = 0; i < 12; i++) {
  const scribble = Object.fromEntries(Object.values(LINES).map(([face, , rows]) => {
    // Many letters, of which the last few have a shape
    const tall = rows * BLOCK, wide = 40, count = 400, from = 4 + count * 8, all = new Uint8Array(from + wide * tall * 9), head = new Int16Array(all.buffer, 0, 2 + count * 4);
    head.set([count, tall]);
    for (let n = 0; n < count; n++) head.set(n < count - 9 ? [1000 + n, 7, 0, 0] : [48 + n - count + 9, wide * 16 + n % 16, n % 3 - 1, wide], 2 + n * 4);
    for (let p = from; p < all.length; p++) all[p] = p % 40 < 24 ? 255 : p % 40 < 27 ? p * 31 : 0;
    return [face, all.buffer];
  }));
  assemble(new ArrayBuffer(ROWS * 8), scribble, {from: ['0123456789', '012345678'], time: ['876543210'], track: ['01234567']}, daubs[0], daubs.slice(1));
}

// The picture of a challenge: who it is from, the time and the track, beside the place it is in. 1200 by 632.
//
// Drawing a whole picture takes more CPU than the free plan allows. So build.mjs draws each place ahead, as a JPEG in two columns
// that are independent of each other in every row of blocks. Only the rows of the left column that have words in them are made here,
// from ready-drawn letters on the plain panel. Everything else is copied as it is.
import {header, begin, block, flat, end, luma, blue, red} from './jpeg.js';

export const WIDTH = 1200, HEIGHT = 632, HALF = 600, BLOCK = 8, ROWS = HEIGHT / BLOCK;
export const LEFT = 60, ROOM = HALF - LEFT;            // where words begin, and how wide they may be
export const PANEL = [17, 20, 26];
// The lines of words: the typeface, and the first row and the number of rows of blocks. card.html must leave these rows of the panel plain.
export const LINES = {from: ['text', 23, 7], time: ['digits', 32, 18], track: ['title', 53, 9]};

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
function write({letters, tall, ink}, text, rows) {
  const line = new Uint8Array(HALF * tall), marked = new Uint8Array(HALF / BLOCK * rows);
  let pen = LEFT;
  for (const c of text) {
    const {move, from, wide, at} = letters.get(c), x0 = Math.round(pen) + from; pen += move;
    for (let y = 0, i = at, o = x0; y < tall; y++, o += HALF - wide) for (let x = 0; x < wide; x++, i++, o++) if (ink[i] > line[o]) line[o] = ink[i];
    for (let r = 0; r < rows; r++) marked.fill(1, r * 75 + (x0 >> 3), r * 75 + (x0 + wide - 1 >> 3) + 1);
  }
  const base = luma(...PANEL), reach = (127 - base) / 255, tint = [blue(...PANEL), red(...PANEL)], d = new Float64Array(64), pieces = [];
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

/** The JPEG. `place` is the packed picture, `faces` a buffer for each typeface, and `words` has for each line what to try, best first. */
export function assemble(place, faces, words) {
  const lengths = new Uint32Array(place, 0, ROWS * 2), pieces = [];
  let at = lengths.byteLength;
  for (const n of lengths) { pieces.push(new Uint8Array(place, at, n)); at += n; }
  for (const [key, [face, first, rows]] of Object.entries(LINES)) {
    const type = typeface(faces[face], words[key]), text = words[key].find(t => measure(type, t) <= ROOM);
    if (text) write(type, text, rows).forEach((p, i) => { pieces[(first + i) * 2] = p; });
  }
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
for (let i = 0; i < 12; i++) {
  const scribble = Object.fromEntries(Object.values(LINES).map(([face, , rows]) => {
    const tall = rows * BLOCK, wide = 60, all = new Uint8Array(12 + wide * tall);
    new Int16Array(all.buffer, 0, 6).set([1, tall, 48, wide * 16, 0, wide]);
    for (let p = 12; p < all.length; p++) all[p] = p % 7 < 4 ? 255 : p * 31;
    return [face, all.buffer];
  }));
  assemble(new ArrayBuffer(ROWS * 8), scribble, {from: ['00000000'], time: ['00000000'], track: ['00000000']});
}

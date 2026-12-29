// The studio: time, filters, FFT, reverb, delay, loudness and wav files. No dependencies.
import {openSync, writeSync, closeSync} from 'node:fs';
import {BARS, STEPS} from './score.mjs';

export const RATE = 44100, BAR = 63000, STEP = BAR / STEPS;       // At 168 BPM a bar is exactly 63000 samples.
export const LENGTH = BARS * BAR, TAIL = RATE * 10, SIZE = LENGTH + TAIL; // What rings past the end is folded back over the start.
export const TAU = Math.PI * 2, hz = midi => 440 * 2 ** ((midi - 69) / 12), db = x => 10 ** (x / 20);
const {sin, cos, tan, sqrt, floor, min, max, abs, PI} = Math;

// Every second sixteenth comes a little late. The breaks were played with the same swing.
export const SWING = .09;
export const swung = step => { const pair = floor(step / 2) * 2, x = step - pair; return pair + (x < 1 ? x * (1 + SWING) : 1 + SWING + (x - 1) * (1 - SWING)); };
export const when = step => Math.round(swung(step) * STEP);

export const track = (n = SIZE) => ({l: new Float32Array(n), r: new Float32Array(n)});
// The same numbers every time, for hiss and for the small differences between two hits of one drum.
export function dice(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hiss = seed => { const d = dice(seed); return () => d() * 2 - 1; };

export function add(to, sound, at, gain = 1, pan = 0) {
  const l = gain * cos((pan + 1) * PI / 4) * Math.SQRT2, r = gain * sin((pan + 1) * PI / 4) * Math.SQRT2, a = sound.l ?? sound, b = sound.r ?? sound;
  for (let i = max(0, -at), n = min(a.length, to.l.length - at); i < n; i++) { to.l[at + i] += a[i] * l; to.r[at + i] += b[i] * r; }
}

// State variable filter whose cutoff can move.
export class Filter {
  constructor(q = .707) { this.k = 1 / q; this.a = this.b = 0; this.cut(1000); }
  cut(f) { if (f !== this.f) { this.f = f; this.g = tan(PI * min(f, RATE * .47) / RATE); this.d = 1 / (1 + this.g * (this.g + this.k)); } return this; }
  run(x) { const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.band = v1; this.low = v2; this.high = x - this.k * v1 - v2; return v2; }
}

// Fixed equaliser bands: low, high (passes), lowshelf, highshelf, peak.
export function biquad(type, f, gain = 0, q = .707) {
  const A = 10 ** (gain / 40), w = TAU * f / RATE, c = cos(w), s = sin(w), al = s / 2 / q, sq = 2 * sqrt(A) * al;
  let b0, b1, b2, a0, a1, a2;
  if (type === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'high') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else { const m = type === 'lowshelf' ? 1 : -1; b0 = A * (A + 1 - m * (A - 1) * c + sq); b1 = m * 2 * A * (A - 1 - m * (A + 1) * c); b2 = A * (A + 1 - m * (A - 1) * c - sq); a0 = A + 1 + m * (A - 1) * c + sq; a1 = -2 * m * (A - 1 + m * (A + 1) * c); a2 = A + 1 + m * (A - 1) * c - sq; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  return buffer => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < buffer.length; i++) { const x = buffer[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; buffer[i] = y; } return buffer; };
}
export const eq = (t, ...bands) => { for (const band of bands) { biquad(...band)(t.l); biquad(...band)(t.r ?? new Float32Array(0)); } return t; };

// Two detuned copies moving against each other, for width.
export function chorus(t, {rate = .6, depth = 2.2, base = 9, mix = .4} = {}) {
  const n = 4096, L = new Float32Array(n), R = new Float32Array(n), read = (line, i, d) => { const p = i - d + n * 2, k = floor(p), x = p - k; return line[k % n] * (1 - x) + line[(k + 1) % n] * x; };
  for (let i = 0; i < t.l.length; i++) {
    L[i % n] = t.l[i]; R[i % n] = t.r[i];
    const m = sin(TAU * rate * i / RATE), k = RATE / 1000, a = read(L, i, (base + depth * m) * k), b = read(R, i, (base * 1.17 - depth * m) * k);
    t.l[i] = t.l[i] * (1 - mix * .4) + (a * .8 + b * .2) * mix; t.r[i] = t.r[i] * (1 - mix * .4) + (b * .8 + a * .2) * mix;
  }
  return t;
}

export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  const C = wave(n);
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, hop = n / size;
    for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += hop) {
      const c = C.c[k], s = inverse ? C.s[k] : -C.s[k], a = i + j, b = a + half, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const waves = new Map();
const wave = n => { if (!waves.has(n)) { const c = new Float64Array(n / 2), s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { c[i] = cos(TAU * i / n); s[i] = sin(TAU * i / n); } waves.set(n, {c, s}); } return waves.get(n); };

// One channel into a stereo room. Left and right are worked out together, as the two halves of a complex number.
export function convolve(x, room) {
  let n = 1024; while (n < room.l.length * 2) n <<= 1;
  const block = n - room.l.length, out = track(x.length), hr = new Float64Array(n), hi = new Float64Array(n);
  hr.set(room.l); hi.set(room.r); fft(hr, hi);
  for (let at = 0; at < x.length; at += block) {
    const re = new Float64Array(n), im = new Float64Array(n);
    re.set(x.subarray(at, at + block)); fft(re, im);
    for (let i = 0; i < n; i++) { const a = re[i] * hr[i] - im[i] * hi[i]; im[i] = re[i] * hi[i] + im[i] * hr[i]; re[i] = a; }
    fft(re, im, true);
    for (let i = 0, m = min(n, x.length - at); i < m; i++) { out.l[at + i] += re[i]; out.r[at + i] += im[i]; }
  }
  return out;
}
// A room made of hiss, where the highs die before the lows do. `times` are the seconds each band takes to fall 60 dB.
export function room({times, wait = .02, seed = 1, bright = 9000, build = .01}) {
  const n = Math.round((max(...times) * 1.05 + wait) * RATE), out = {l: new Float32Array(n), r: new Float32Array(n)}, edges = [250, 1800, 6000];
  for (const [c, side] of [out.l, out.r].entries()) {
    const next = hiss(seed + c * 77), split = edges.map(f => new Filter().cut(f)), top = new Filter().cut(bright), low = new Filter().cut(140);
    let sum = 0;
    for (let i = Math.round(wait * RATE); i < n; i++) {
      const t = i / RATE - wait; let x = next(), y = 0;
      for (let b = 0; b < 4; b++) { let part = x; if (b < 3) { part = split[b].run(x); x -= part; } y += part * Math.exp(-6.9 * t / times[b]); }
      y = top.run(y); low.run(y); y = low.high * min(1, t / build + .1);
      side[i] = y; sum += y * y;
    }
    for (let i = 0; i < n; i++) side[i] /= sqrt(sum);
  }
  return out;
}
// Echoes that change sides, each one darker than the last.
export function pingpong(x, {time = 3 * STEP, feedback = .45, low = 3200, high = 350}) {
  const n = Math.round(time), L = new Float32Array(n), R = new Float32Array(n), out = track(x.length), lp = new Filter().cut(low), hp = new Filter().cut(high);
  for (let i = 0; i < x.length; i++) { const k = i % n, a = L[k], b = R[k]; lp.run(x[i] + b * feedback); hp.run(lp.low); L[k] = hp.high; R[k] = a; out.l[i] = a; out.r[i] = b * .95; }
  return out;
}
export function compress(t, {threshold, ratio, attack = .005, release = .12, knee = 6, makeup = 0, from = 0}) {
  const a = Math.exp(-1 / (attack * RATE)), r = Math.exp(-1 / (release * RATE)), n = t.l.length; let env = 0, most = 0;
  for (let j = from ? n - from : 0, i; j < n + (from ? n : 0); j++) {
    i = j % n; if (from && j < n) { const x = max(abs(t.l[i]), abs(t.r[i])); env = x > env ? a * env + (1 - a) * x : r * env + (1 - r) * x; continue; }
    const x = max(abs(t.l[i]), abs(t.r[i])); env = x > env ? a * env + (1 - a) * x : r * env + (1 - r) * x;
    const over = 20 * Math.log10(env + 1e-9) - threshold, cut = over < -knee / 2 ? 0 : over > knee / 2 ? over * (1 - 1 / ratio) : (over + knee / 2) ** 2 / (2 * knee) * (1 - 1 / ratio), g = db(makeup - cut);
    if (cut > most) most = cut; t.l[i] *= g; t.r[i] *= g;
  }
  t.reduced = most; return t;
}

// Loudness as EBU R128 has it: weighted like an ear, and silence does not count.
export function loudness(t, from = 0, to = t.l.length) {
  const cut = t.l.subarray(from, to), k = {l: Float32Array.from(cut), r: Float32Array.from(t.r.subarray(from, to))};
  eq(k, ['highshelf', 1682, 4], ['high', 38, 0, .5]);
  const hop = RATE / 10, blocks = [];
  const sums = []; for (let i = 0; i + hop <= cut.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) s += k.l[j] ** 2 + k.r[j] ** 2; sums.push(s / hop); }
  const over = n => { const b = []; for (let i = n - 1; i < sums.length; i++) { let s = 0; for (let j = 0; j < n; j++) s += sums[i - j]; b.push(s / n); } return b; };
  const lufs = x => -.691 + 10 * Math.log10(x + 1e-12), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  let b = over(4).filter(x => lufs(x) > -70); const gate = lufs(mean(b)) - 10; b = b.filter(x => lufs(x) > gate);
  const short = over(30).map(lufs).filter(x => x > lufs(mean(b)) - 20).sort((x, y) => x - y);
  return {lufs: lufs(mean(b)), range: (short[floor(short.length * .95)] ?? 0) - (short[floor(short.length * .1)] ?? 0)};
}

export function wav(path, t, bits = 24) {
  const n = t.l.length, size = bits / 8, head = Buffer.alloc(44), file = openSync(path, 'w'), d = dice(9), most = 2 ** (bits - 1) - 1;
  head.write('RIFF', 0); head.writeUInt32LE(36 + n * size * 2, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * size * 2, 28); head.writeUInt16LE(size * 2, 32); head.writeUInt16LE(bits, 34); head.write('data', 36); head.writeUInt32LE(n * size * 2, 40);
  writeSync(file, head);
  for (let at = 0; at < n; at += 1 << 18) {
    const m = min(1 << 18, n - at), out = Buffer.alloc(m * size * 2);
    for (let i = 0, p = 0; i < m; i++) for (const s of [t.l, t.r]) { const x = max(-most, min(most, Math.round(s[at + i] * most + (bits < 24 ? d() - d() : 0)))); for (let b = 0; b < size; b++) out[p++] = x >> 8 * b; }
    writeSync(file, out);
  }
  closeSync(file);
}

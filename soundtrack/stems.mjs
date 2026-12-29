// The finished parts, kept as raw samples between a render and a mix.
import {loudness} from './dsp.mjs';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const folder = new URL('./stems/', import.meta.url), file = (name, end = '.f32') => new URL(name + end, folder);
export const have = name => existsSync(file(name)) && existsSync(file(name, '.lufs'));
export const load = name => { const b = readFileSync(file(name)), all = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4), n = all.length / 2; return {l: all.slice(0, n), r: all.slice(n)}; };
export const save = (name, t) => { mkdirSync(folder, {recursive: true}); writeFileSync(file(name), Buffer.concat([t.l, t.r].map(x => Buffer.from(x.buffer, x.byteOffset, x.byteLength)))); writeFileSync(file(name, '.lufs'), String(loudness(t).lufs)); };
// Measured once, when a part is saved.
export const loud = name => Number(readFileSync(file(name, '.lufs'), 'utf8'));

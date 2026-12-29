// `node midi.mjs` writes out/late-apex.mid, for opening the notes in any sequencer. Straight sixteenths, a track for each part.
import {writeFileSync} from 'node:fs';
import {BPM, BREAKS, perform} from './score.mjs';
const score = perform(), TICKS = 120, bytes = (n, size) => Array.from({length: size}, (_, i) => n >> 8 * (size - 1 - i) & 255);
const varint = n => { const out = [n & 127]; while (n >>= 7) out.unshift(n & 127 | 128); return out; }, chunk = (id, body) => Buffer.concat([Buffer.from(id), Buffer.from(bytes(body.length, 4)), Buffer.from(body)]);
const text = (kind, s) => { const b = [...Buffer.from(s)]; return [255, kind, ...varint(b.length), ...b]; };
function part(name, channel, notes, program) {
  const events = notes.flatMap(({at, len, note, vel}) => { const v = Math.max(1, Math.min(127, Math.round(vel * 115))); return [[Math.round(at * TICKS), 1, [144 | channel, note, v]], [Math.round((at + len) * TICKS) - 1, 0, [128 | channel, note, 0]]]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const body = [0, ...text(3, name), ...(program === undefined ? [] : [0, 192 | channel, program])]; let now = 0;
  for (const [at, , data] of events) { for (const b of varint(at - now)) body.push(b); for (const b of data) body.push(b); now = at; }
  body.push(0, 255, 47, 0); return chunk('MTrk', body);
}
const each = list => list.flatMap(e => e.notes.map(note => ({at: e.at, len: e.len, note, vel: e.vel}))), one = (list, note) => list.map(e => ({at: e.at, len: .5, note, vel: e.vel ?? Number(e.mark) / 9}));
const KIT = {kick: 36, snare: 38, hat: 42, open: 46, ride: 51, rim: 37, tom: 45}, drums = [];
for (const e of score.breaks) if (!e.back) for (let k = 0; k < e.times; k++) for (const [drum, line] of Object.entries(BREAKS[e.sym[0]])) for (let i = 0; i < Math.ceil(e.len / e.times); i++) { const mark = line.replace(/ /g, '')[(Number(e.sym.slice(1)) + i) % 32]; if (mark !== '.') drums.push({at: e.at + k * e.len / e.times + i, len: .4, note: KIT[drum], vel: Number(mark) / 9}); }
const names = []; let now = 0; for (const s of score.sections) { names.push(...varint(s.bar * 1920 - now), ...text(6, s.name)); now = s.bar * 1920; }
const tempo = chunk('MTrk', [0, ...text(3, 'Late Apex'), 0, 255, 81, 3, ...bytes(Math.round(6e7 / BPM), 3), 0, 255, 88, 4, 4, 2, 24, 8, ...names, 0, 255, 47, 0]);
const tracks = [tempo, part('Rhodes', 0, each(score.rhodes), 4), part('Rhodes lead', 1, each(score.keys), 4), part('Glass', 2, each(score.glass), 98), part('Lead', 3, each(score.lead), 80), part('Lead, second voice', 4, each(score.lead2), 80), part('Guitar', 5, each(score.guitar), 27), part('Bass', 6, each(score.bass), 38), part('Pads', 7, score.chords.flatMap(c => c.p.map(note => ({at: c.at, len: c.len, note, vel: .55}))), 89), part('Arp', 8, each(score.arp), 11),
  part('Breaks', 9, drums), part('Hats', 9, one(score.hats, 42)), part('Shaker', 9, one(score.shaker, 70)), part('Congas', 9, score.conga.map(e => ({at: e.at, len: .5, note: {h: 63, l: 64, s: 62, t: 62}[e.mark], vel: e.mark === 't' ? .35 : .7}))), part('Ride', 9, one(score.ride, 51)), part('Crash', 9, one(score.crash, 49))];
writeFileSync(new URL('./out/late-apex.mid', import.meta.url), Buffer.concat([chunk('MThd', [0, 1, ...bytes(tracks.length, 2), ...bytes(480, 2)]), ...tracks]));
console.log('late-apex.mid', tracks.length, 'tracks');

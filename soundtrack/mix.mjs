// The desk. Every part is first brought to a loudness of its own, in LUFS while it is playing, so the balance below can
// be read as numbers. Then rides by section, ducking under the kick, one hall, one plate, one echo, and a light master.
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {perform} from './score.mjs';
import {BAR, LENGTH, RATE, SIZE, STEP, TAIL, Filter, add, compress, convolve, db, eq, loudness, pingpong, room, track, wav, when} from './dsp.mjs';
import {hits} from './drums.mjs';
import {load, loud} from './stems.mjs';
const {exp, max, min, abs, round} = Math;

// level in LUFS; hall, plate and echo are how much is sent there; duck is how far the kick pushes it down.
export const DESK = {
  breaks:  {level: -18.8, hall: .02, plate: .07, echo: 0, duck: 0},
  punch:   {level: -25, hall: 0, plate: .05, echo: 0, duck: 0},
  tops:    {level: -28.5, hall: .05, plate: .1, echo: .03, duck: 0},
  cymbals: {level: -31, hall: .25, plate: .1, echo: 0, duck: 0},
  bass:    {level: -23, hall: 0, plate: 0, echo: 0, duck: .34},
  rhodes:  {level: -26.5, hall: .16, plate: .12, echo: .1, duck: .1},
  keys:    {level: -23.5, hall: .2, plate: .14, echo: .24, duck: .05},
  glass:   {level: -28, hall: .38, plate: .1, echo: .36, duck: 0},
  arp:     {level: -35, hall: .3, plate: .1, echo: .4, duck: .2},
  pads:    {level: -26.5, hall: .3, plate: 0, echo: 0, duck: .24},
  lead:    {level: -23, hall: .2, plate: .16, echo: .22, duck: .05},
  lead2:   {level: -29, hall: .24, plate: .16, echo: .2, duck: .05},
  guitar:  {level: -27, hall: .22, plate: .16, echo: .26, duck: .05},
};
// Rides, in dB, by section.
const RIDES = {
  Intro: {breaks: -1.5, punch: -4, pads: 1.5, glass: 2}, Theme: {punch: -1.5, tops: -1}, Conversation: {rhodes: -1}, 'Theme II': {rhodes: -2, guitar: -.5}, 'Back straight': {breaks: .3},
  Lift: {breaks: -1, pads: 1, glass: 1.5}, Sunlight: {pads: .5, glass: 2.5, guitar: 1, rhodes: 0, bass: -2.5}, 'Winding up': {pads: 0, glass: 1, lead: -3, rhodes: .5, bass: -2, breaks: -3, punch: -5},
  Release: {breaks: .7, punch: .5, lead: .5, rhodes: -1.5}, 'Side by side': {glass: 5, guitar: 3, rhodes: -2.5}, Slipstream: {rhodes: -1.5}, 'Last lap': {breaks: 1, punch: 1, tops: .5, lead: 1.2, pads: .5, rhodes: -2, guitar: -1},
  'Cool down': {bass: 1.5, guitar: -2, glass: 1}, 'Start line': {breaks: -1, pads: .5, keys: -1, glass: 1.5},
};
// The breaks open and close like a filter on a record: [bar, cutoff], straight lines in between.
const FILTER = [[0, 5200], [2, 8000], [6, 18000], [74, 18000], [79, 2200], [84, 2600], [100, 2600], [109, 9000], [110, 18000], [206, 18000], [208, 9000]];
const between = (points, x) => { const i = points.findLastIndex(p => p[0] <= x), a = points[i], b = points[i + 1] ?? a; return a === b ? a[1] : a[1] * (b[1] / a[1]) ** ((x - a[0]) / (b[0] - a[0])); };

// The two rooms are worked out side by side, each in a thread of its own.
const reverb = (x, shape) => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), {workerData: {reverb: x, shape}}); w.on('message', done); w.on('error', fail); });
if (!isMainThread && workerData?.reverb) { const out = convolve(workerData.reverb, room(workerData.shape)); parentPort.postMessage(out, [out.l.buffer, out.r.buffer]); }

export async function mix({solo = null, write = true, log = console.log} = {}) {
  const from = performance.now(), lap = what => process.env.TIMES && log(what, ((performance.now() - from) / 1000).toFixed(1));
  const score = perform(), dry = track(), hall = new Float32Array(SIZE), plate = new Float32Array(SIZE), echo = new Float32Array(SIZE), notes = [];
  const dip = new Float32Array(SIZE), kicks = hits(score.breaks).filter(h => h.kind === 'kick'), tail = round(RATE * .22);
  for (const h of kicks) for (let i = 0, a = when(h.at); i < tail && a + i < SIZE; i++) dip[a + i] = max(dip[a + i], min(1, i / 60) * exp(-i / RATE / .07));
  const parts = {};
  for (const [name, strip] of Object.entries(DESK)) {
    if (solo && !solo.includes(name)) continue;
    const t = load(name), gain = db(strip.level - loud(name));
    // Rides move over half a bar, so nobody hears a hand on the fader.
    const ride = new Float32Array(SIZE / 64 + 1), glide = 1 - exp(-64 / (RATE * .35)); let g = null;
    for (let k = 0; k < ride.length; k++) { const bar = min(k * 64 / BAR, 207.99), s = score.sections.findLast(s => s.bar <= bar + .1), aim = db(RIDES[s.name]?.[name] ?? 0); g = g === null ? aim : g + (aim - g) * glide; ride[k] = g; }
    if (['breaks', 'tops', 'punch'].includes(name)) for (const side of [t.l, t.r]) { const f = new Filter(.8), f2 = new Filter(.6); for (let i = 0; i < SIZE; i++) { if (!(i & 63)) { const c = between(FILTER, min(208, i / BAR)); f.cut(c); f2.cut(c); } if (f.f < 17000) side[i] = f2.run(f.run(side[i])); else { f.run(side[i]); f2.run(f.low); } } }
    for (let i = 0; i < SIZE; i++) {
      const v = gain * ride[i >> 6] * (1 - strip.duck * dip[i]), l = t.l[i] * v, r = t.r[i] * v, m = (l + r) * .5; dry.l[i] += l; dry.r[i] += r; t.l[i] = l; t.r[i] = r;
      hall[i] += m * strip.hall; plate[i] += m * strip.plate; echo[i] += m * strip.echo;
    }
    parts[name] = t;
  }
  lap('parts');
  const echoes = pingpong(echo, {time: STEP * 3, feedback: .46, low: 3000, high: 380});
  for (let i = 0; i < SIZE; i++) hall[i] += (echoes.l[i] + echoes.r[i]) * .12;
  const [big_, small_] = await Promise.all([reverb(hall, {times: [2.1, 2.7, 2.2, 1.1], wait: .028, seed: 5, bright: 7500, build: .03}), reverb(plate, {times: [.7, 1, 1.05, .6], wait: .009, seed: 15, bright: 9500, build: .004})]);
  const big = eq(big_, ['high', 220], ['peak', 420, -2, .8]);
  const small = eq(small_, ['high', 260]);
  // The reverbs are kept at unit energy, so these are the levels of the returns.
  add(dry, echoes, 0, .85); add(dry, big, 0, 1.15); add(dry, small, 0, 1);
  lap('reverbs');
  if (solo) return dry;

  // What rings past the last bar belongs to the first one. The version for listening keeps its ending instead.
  const loop = track(LENGTH); for (const s of ['l', 'r']) { loop[s].set(dry[s].subarray(0, LENGTH)); for (let i = 0; i < TAIL; i++) loop[s][i] += dry[s][LENGTH + i]; }
  master(loop);
  lap('master');
  const heard = loudness(loop), peak = truePeak(loop);
  log(`loop: ${heard.lufs.toFixed(1)} LUFS, range ${heard.range.toFixed(1)} LU, true peak ${peak.toFixed(2)} dB, bus compressor at most ${loop.reduced.toFixed(1)} dB, limiter at most ${loop.limited.toFixed(1)} dB`);
  if (write) wav(new URL('./out/late-apex.wav', import.meta.url), loop, 24);
  return {loop, parts, score};
}
export function master(t) {
  // Low end in the middle, a dip where the engine and the tyres live, and no more squeeze than a couple of dB.
  const side = new Float32Array(t.l.length), low = new Filter().cut(130); for (let i = 0; i < side.length; i++) side[i] = (t.l[i] - t.r[i]) / 2;
  const lows = new Float32Array(side.length); for (let i = 0; i < side.length; i++) lows[i] = low.run(side[i]);
  for (let i = 0; i < side.length; i++) { t.l[i] -= lows[i]; t.r[i] += lows[i]; }
  eq(t, ['high', 28], ['peak', 300, -1, .8], ['peak', 2600, -1, .7], ['highshelf', 9500, 1.5]);
  const g = db(-15.2 - loudness(t).lufs); for (const s of [t.l, t.r]) for (let i = 0; i < s.length; i++) s[i] *= g;
  compress(t, {threshold: -9, ratio: 1.6, attack: .025, release: .18, knee: 8, makeup: .6, from: RATE * 4});
  limit(t, db(-1.8));
}
function limit(t, top) {
  const n = t.l.length, ahead = 88, need = new Float32Array(n), back = exp(-1 / (.06 * RATE)); let most = 1;
  for (let i = 0; i < n; i++) { const x = max(abs(t.l[i]), abs(t.r[i])); need[i] = x > top ? top / x : 1; }
  let g = 1; const least = new Float32Array(n);
  least.fill(1);
  for (let i = 0; i < n; i++) if (need[i] < 1) for (let j = 0; j <= ahead; j++) { const k = (i - j + n) % n; if (need[i] < least[k]) least[k] = need[i]; }
  const box = new Float32Array(ahead); box.fill(1); let sum = ahead;
  for (let i = 0; i < n; i++) { g = least[i] < g ? least[i] : 1 - (1 - g) * back; g = min(g, least[i] < 1 ? least[i] : 1); const k = i % ahead; sum += g - box[k]; box[k] = g; const v = min(1, sum / ahead); if (v < most) most = v; t.l[i] *= v; t.r[i] *= v; }
  t.limited = -20 * Math.log10(most);
}
// Peaks between the samples, looked for at three points along the way.
function truePeak(t) {
  const taps = [.25, .5, .75].map(d => Array.from({length: 16}, (_, k) => { const x = k - 7 - d; return Math.sin(Math.PI * x) / Math.PI / x * (.5 + .5 * Math.cos(Math.PI * x / 8.5)); })); let most = 0;
  for (const s of [t.l, t.r]) for (let i = 8; i < s.length - 9; i++) { const x = abs(s[i]); if (x > most) most = x; if (x > .55) for (const h of taps) { let y = 0; for (let k = 0; k < 16; k++) y += s[i + k - 7] * h[k]; if (abs(y) > most) most = abs(y); } }
  return 20 * Math.log10(most);
}

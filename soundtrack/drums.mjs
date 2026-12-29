// The drum kit, struck rather than sampled: skins and cymbals are banks of ringing modes, the snare has its wires, and
// everything is in a small live room. Whole breaks are performed on it first, and those recordings are what gets chopped.
import {BREAKS, STEPS} from './score.mjs';
import {RATE, STEP, TAU, SWING, Filter, add, biquad, compress, convolve, dice, eq, hiss, room, swung, track} from './dsp.mjs';
const {exp, sin, min, max, tanh, PI} = Math, SPEED = 168 / 137; // The breaks are played at 137 BPM and run at 168.

const samples = (seconds, f) => Float32Array.from({length: Math.round(seconds * RATE)}, (_, i) => f(i / RATE, i));
// Modes are [frequency, level, seconds to fall by a factor e].
function ring(modes, seconds) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (const [f, level, fall, phase = 0] of modes) {
    if (f > 20000) continue;
    const w = TAU * f / RATE, r = exp(-1 / (fall * RATE)), k = 2 * Math.cos(w) * r; let y1 = sin(phase - w) / r, y2 = sin(phase - 2 * w) / r / r;
    for (let i = 0; i < out.length; i++) { const y = k * y1 - r * r * y2; y2 = y1; y1 = y; out[i] += y * level; if (i > fall * RATE * 9) break; }
  }
  return out;
}
const faded = x => { const n = min(400, x.length); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; };

export function kick(vel, seed = 1) {
  const d = dice(seed), n = hiss(seed), low = new Filter().cut(1500 + 3500 * vel), tune = 1 + (d() - .5) * .015; let turn = 0;
  return faded(samples(.42, t => {
    turn += TAU * tune * (57 + 58 * exp(-t / .02) + 70 * vel * exp(-t / .004)) / RATE;
    const skin = sin(turn) * (.7 * exp(-t / .048) + .3 * exp(-t / .022)), shell = .34 * sin(TAU * 126 * tune * t) * exp(-t / .034) + .08 * sin(TAU * 236 * t) * exp(-t / .02);
    const beater = low.run(n()) * (.9 * exp(-t / .0035) + .06 * exp(-t / .03)) + .3 * sin(TAU * 1350 * t) * exp(-t / .004);
    return min(1, t / .0006) * (skin + shell + beater * (.25 + .6 * vel)) * (.25 + .75 * vel);
  }));
}
export function snare(vel, seed = 1) {
  const d = dice(seed), n = hiss(seed + 5), off = () => 1 + (d() - .5) * .02, hard = vel ** 1.4;
  const body = ring([[188, 1, .05], [204, .35, .035], [331, .62, .042], [438, .24, .03], [552, .2, .026], [701, .16, .02], [893, .12, .016], [1190, .09, .012], [1630, .05 + .07 * hard, .009]].map(([f, a, s]) => [f * off(), a, s * (.7 + .4 * vel)]), .4);
  const lows = new Filter(.8).cut(1100), tops = new Filter(.7).cut(5200 + 4800 * vel), nose = new Filter(1.4).cut(3600), stick = new Filter(1).cut(2600 + 2600 * vel), wood = new Filter(3).cut(980 * off());
  let glide = 0;
  return faded(samples(.4, (t, i) => {
    // The wires rattle with the skin, start a moment after the stick and take a while to settle.
    glide += TAU * (188 + 95 * exp(-t / .006)) / RATE;
    const x = n(); lows.run(x); const h = tops.run(lows.high); nose.run(h);
    const wires = (h * .8 + nose.band * .9) * min(1, t / .0022) * (.62 * exp(-t / (.018 + .02 * vel)) + (.1 + .3 * hard) * exp(-t / (.045 + .055 * vel))) * (1 + .45 * sin(glide) * exp(-t / .05));
    const click = n() * exp(-t / .0011); stick.run(click); wood.run(click);
    const skin = body[i] * .32 + .3 * sin(glide) * exp(-t / .028);
    return (skin * (.5 + .5 * vel) + wires * 1.05 + stick.band * .9 * hard + wood.band * .7 * hard) * (.1 + .9 * hard);
  }));
}
export function rim(vel, seed = 1) {
  const n = hiss(seed), low = new Filter(1.2).cut(3400);
  const body = ring([[472, .5, .02], [812, .6, .014], [1660, .9, .012], [2480, .5, .008], [3900, .2, .005]], .12);
  return faded(samples(.12, (t, i) => (body[i] * .6 + low.run(n() * exp(-t / .001)) * .6) * vel));
}
export function tom(vel, f, seed = 1) {
  const n = hiss(seed), low = new Filter().cut(2600); let turn = 0;
  const upper = ring([[f * 1.59, .3, .09], [f * 2.14, .2, .06], [f * 2.65, .1, .04], [f * 3.6, .06, .025]], .6);
  return faded(samples(.6, (t, i) => { turn += TAU * f * (1 + .35 * exp(-t / .02)) / RATE; return (sin(turn) * exp(-t / .16) + upper[i] + low.run(n()) * .5 * exp(-t / .004)) * vel * .8; }));
}
// Cymbals: many modes that are not in tune with each other, over some hiss.
const metal = (seed, count, from, to, shape, fall) => { const d = dice(seed); return Array.from({length: count}, () => { const f = from * (to / from) ** d(); return [f, shape(f) * (.35 + .65 * d()), fall(f) * (.6 + .8 * d()), d() * TAU]; }); };
const HAT = metal(11, 90, 2600, 16500, f => exp(-(((Math.log2(f / 8200)) / 1.05) ** 2)), () => 1);
export function hat(vel, open = 0, seed = 1) {
  const n = hiss(seed), d = dice(seed), high = new Filter(.8).cut(6800), fall = open ? .16 + .16 * open : .012 + .022 * vel;
  const body = ring(HAT.map(([f, a, s, p]) => [f * (1 + (d() - .5) * .004), a * (f > 9000 ? .35 + .65 * vel : 1), s * fall * (f < 5000 ? .6 : 1), p + d()]), open ? .9 : .16);
  return faded(samples(open ? .9 : .16, (t, i) => { high.run(n()); return (body[i] * .075 + high.high * (.24 * exp(-t / (fall * .8)) + .35 * exp(-t / .0016))) * min(1, t / .0004) * vel; }));
}
const RIDE = metal(23, 420, 380, 15500, f => .25 + exp(-(((Math.log2(f / 4300)) / 1.1) ** 2)), f => .62 * (2500 / (f + 1200)) ** .6);
export function ride(vel, seed = 1) {
  const n = hiss(seed), d = dice(seed), band = new Filter(1.5).cut(5200);
  const body = ring([...RIDE.map(([f, a, s, p]) => [f * (1 + (d() - .5) * .003), a * (.35 + 1.3 * d()), s, d() * TAU]), ...Array.from({length: 14}, () => [2700 + 3600 * d(), 1.3, .02 + .03 * d(), d() * TAU])], 1.6);
  return faded(samples(1.6, (t, i) => { band.run(n() * exp(-t / .0025)); return (body[i] * .02 + band.band * .55) * min(1, t / .0003) * vel; }));
}
const CRASH = metal(37, 260, 260, 16000, f => exp(-(((Math.log2(f / 3800)) / 1.9) ** 2)), f => 1.25 * (2600 / (f + 1400)) ** .6);
export function crash(vel, seed = 1) {
  const n = hiss(seed), high = new Filter().cut(2600), top = new Filter().cut(9000), body = ring(CRASH, 3.6);
  return faded(samples(3.6, (t, i) => { high.run(top.run(n())); return (body[i] * .03 * min(1, .35 + t / .03) + high.high * (.3 * exp(-t / .05) + .13 * exp(-t / .55))) * min(1, t / .002) * vel; }));
}
export function shaker(vel, seed = 1) { const n = hiss(seed), band = new Filter(1.1).cut(6600), high = new Filter().cut(3800); return faded(samples(.12, t => { band.run(n()); high.run(band.band); return high.high * min(1, t / .011) * exp(-max(0, t - .011) / .022) * vel * 1.4; })); }
export function conga(kind, seed = 1) {
  const f = {h: 318, l: 214, s: 355, t: 290}[kind], long = {h: .13, l: .17, s: .035, t: .022}[kind], loud = {h: .75, l: .85, s: .7, t: .3}[kind], n = hiss(seed), band = new Filter(1.6).cut(kind === 's' ? 2300 : 1300); let turn = 0;
  const upper = ring([[f * 1.52, .22, long * .5], [f * 1.98, .2, long * .4], [f * 2.9, kind === 's' ? .5 : .08, .03], [f * 4.1, kind === 's' ? .4 : .04, .018]], .6);
  return faded(samples(.6, (t, i) => { turn += TAU * f * (1 + .06 * exp(-t / .012)) / RATE; band.run(n() * exp(-t / (kind === 's' ? .012 : .003))); return (sin(turn) * exp(-t / long) + upper[i] + band.band * 1.1) * min(1, t / .0007) * loud; }));
}
// The teeth of a wind-up key, three turns of the wrist, for the bar before the car is let go.
export function winding(steps = 16) {
  const out = new Float32Array(Math.round((steps + 1) * STEP)), d = dice(3);
  for (const [turn, from, clicks] of [[0, 0, 9], [1, 5, 9], [2, 10, 11]]) for (let i = 0; i < clicks; i++) {
    const at = Math.round((from + (i / clicks) ** .9 * (turn === 2 ? 5.2 : 3.9)) * STEP), up = 1 + turn * .09 + i * .008, loud = (.45 + .55 * sin(PI * (i + 1) / (clicks + 1))) * (.7 + turn * .15);
    const click = ring([[1420 * up, .6, .006], [2310 * up, 1, .008], [3890 * up, .6, .005], [5320 * up, .35, .004], [640 * up, .4, .009]], .06);
    for (let j = 0; j < click.length; j++) if (at + j < out.length) out[at + j] += click[j] * loud * (.9 + .2 * d()) * .5;
  }
  return out;
}

const marks = text => [...text.replace(/ /g, '')];
// Plays each break twice in the live room and keeps the second time round, so that it rings into itself.
export function record() {
  const live = room({times: [.28, .42, .36, .2], wait: .006, seed: 41, bright: 10500, build: .004}), out = {};
  for (const [name, parts] of Object.entries(BREAKS)) {
    const step = STEP * SPEED, once = Math.round(step * STEPS * 2), close = track(once * 2 + RATE), far = new Float32Array(once * 2 + RATE); let seed = 100;
    const play = (sound, at, gain, pan, send) => { add(close, sound, at, gain, pan); for (let i = 0; i < sound.length && at + i < far.length; i++) far[at + i] += sound[i] * gain * send; };
    for (let pass = 0; pass < 2; pass++) for (const [drum, text] of Object.entries(parts)) marks(text).forEach((mark, i) => {
      if (mark === '.') return;
      const vel = Number(mark) / 9, d = dice(++seed * 31), soft = drum === 'snare' && vel < .5;
      // Backbeats sit back a little, ghost notes more, and the cymbals keep time.
      const late = {kick: 1, snare: soft ? 7 : 4, hat: 2, ride: 2, open: 2, rim: 5, tom: 3}[drum] + d() * 3, at = Math.round(pass * once + swung(i) * step + late / 1000 * RATE);
      if (drum === 'kick') play(kick(vel, seed), at, .95, 0, .35);
      if (drum === 'snare') play(snare(vel, seed), at, .95, .06, .8);
      if (drum === 'hat') play(hat(vel, 0, seed), at, .8, .28, .5);
      if (drum === 'open') play(hat(vel, 1, seed), at, .6, .28, .5);
      if (drum === 'ride') play(ride(vel, seed), at, .42, -.3, .45);
      if (drum === 'rim') play(rim(vel, seed), at, .6, -.15, .7);
      if (drum === 'tom') play(tom(vel, i % 2 ? 104 : 138, seed), at, .8, i % 2 ? .35 : -.2, .6);
    });
    const wet = convolve(far, live); add(close, wet, 0, .75);
    // Tape hiss and the air of the room, which the squeezing below pulls up between the hits.
    for (const [c, side] of [close.l, close.r].entries()) { const n = hiss(60 + c), low = new Filter().cut(5200); for (let i = 0; i < side.length; i++) side[i] += low.run(n()) * .0045; }
    // Pressed to a record: squeezed so the room breathes, driven, and rolled off at both ends.
    compress(close, {threshold: -17, ratio: 3.2, attack: .007, release: .09, knee: 8, makeup: 4});
    for (const side of [close.l, close.r]) for (let i = 0; i < side.length; i++) side[i] = tanh(side[i] * 1.35) / 1.18;
    eq(close, ['high', 58], ['peak', 118, 1.5, 1], ['peak', 250, 1, 1], ['peak', 420, -2.5, 1.2], ['highshelf', 9000, -2.5], ['low', 14500]);
    // Speeding it up is what lifts the pitch. Then an old sampler, just enough to hear its converters.
    const n = Math.round(STEP * STEPS * 2), loop = track(n);
    for (const side of ['l', 'r']) for (let i = 0; i < n; i++) loop[side][i] = Math.round(read(close[side], once + i * SPEED) * 1500) / 1500;
    out[name] = loop;
  }
  return out;
}
// Between two samples, on a curve through four of them.
export function read(x, at) { const i = Math.floor(at), t = at - i, a = x[i - 1] ?? 0, b = x[i] ?? 0, c = x[i + 1] ?? 0, d = x[i + 2] ?? 0; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }

// Where the drummer hit hardest, so that the same moments can have a clean drum beneath them and the bass can duck.
export const accents = Object.fromEntries(Object.entries(BREAKS).map(([name, p]) => [name, marks(p.kick).map((k, i) => k >= '7' ? 'kick' : marks(p.snare)[i] >= '8' ? 'snare' : null)]));
export function hits(events) {
  const out = [];
  for (const e of events) if (!e.back) { const name = e.sym[0], slot = Number(e.sym.slice(1)), speed = 2 ** (e.pitch / 12); for (let i = 0; i < e.len * speed / (e.times > 1 ? e.times : 1); i++) { const kind = accents[name][(slot + i) % 32]; if (kind) out.push({at: e.at + i / speed, kind, pitch: speed, vel: e.vel, first: !i}); } }
  return out;
}
export function chop(breaks, events) {
  const out = track(), edge = 90;
  for (const e of events) {
    const source = breaks[e.sym[0]], slot = Number(e.sym.slice(1)), speed = 2 ** (e.pitch / 12), from = swung(slot) * STEP, each = e.len / e.times, size = source.l.length;
    for (let k = 0; k < e.times; k++) {
      const start = Math.round(swung(e.at + k * each) * STEP), n = min(Math.round(swung(e.at + (k + 1) * each) * STEP) - start, Math.round((swung(slot + each * speed) * STEP - from) / speed)), gain = e.vel * 9 / 7 * (e.times > 1 ? .62 + .38 * k / (e.times - 1) : 1);
      for (let i = 0; i < n; i++) { const p = (from + (e.back ? n - 1 - i : i) * speed) % size, g = gain * min(1, (i + 1) / 12, (n - i) / edge); out.l[start + i] += read(source.l, p) * g; out.r[start + i] += read(source.r, p) * g; }
    }
  }
  return out;
}

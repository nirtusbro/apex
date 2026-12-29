// The band. Each player takes its events from the score and gives back a finished stereo stem, dry but for its own effects.
import {perform, STEPS} from './score.mjs';
import {BAR, LENGTH, RATE, SIZE, STEP, TAU, Filter, add, chorus, compress, dice, eq, fft, hiss, hz, swung, track, when} from './dsp.mjs';
import * as drums from './drums.mjs';
const {abs, cos, exp, floor, max, min, sin, sqrt, tanh, PI} = Math;
const score = perform();
const ms = x => Math.round(x * RATE / 1000);

// ---- Rhodes: a tine swings in front of a pickup, off centre, and it is the pickup that makes it bark when hit hard. ----
export function tine(note, vel, seconds, seed) {
  const f = hz(note), d = dice(seed), n = Math.round((seconds + .35) * RATE), out = new Float32Array(n), w = TAU * f / RATE;
  const fall = 2.3 * 2 ** (-(note - 48) / 22), swing = (.16 + .5 * vel ** 1.5) * 2 ** (-(note - 60) / 40), off = .27 + (d() - .5) * .04, tone = 6.9 + (d() - .5) * .3, thump = new Filter(1.2).cut(420 + note * 5), h = hiss(seed);
  const flux = x => 1 / (1 + (x - off) * (x - off) * 1.9); let before = flux(0);
  for (let i = 0; i < n; i++) {
    const t = i / RATE, held = t < seconds ? 1 : exp(-(t - seconds) / .055), start = min(1, t / .0012);
    const x = swing * start * (.72 * exp(-t / fall) + .28 * exp(-t / (fall * .22))) * sin(w * i), now = flux(x), y = (now - before) / w; before = now;
    // The upper mode of the tine is the bell in the attack, and the hammer is felt more than heard.
    const bell = (.07 + .15 * vel) * exp(-t / (.05 + .11 * exp(-(note - 48) / 20))) * sin(w * tone * i) * (f * tone < 15000 ? 1 : 0) + .05 * vel * exp(-t / .035) * sin(w * 14.3 * i) * (f < 900 ? 1 : 0);
    out[i] = (y * 1.7 + bell * .22 * start + thump.run(h() * exp(-t / .006)) * .35 * vel) * held * (.35 + .65 * vel);
  }
  return out;
}
function suitcase(events, {strum = 5, late = 5, seed = 1, drive = .5} = {}) {
  const out = track(), d = dice(seed);
  for (const e of events) e.notes.forEach((note, i) => {
    const sound = tine(note, min(1, e.vel * (.93 + .14 * d())), (swung(e.at + e.len) - swung(e.at)) * STEP / RATE * .97, seed + note);
    add(out, sound, when(e.at) + ms(late + i * strum * (.6 + .8 * d())), 1, (note - 64) / 60);
  });
  for (const side of [out.l, out.r]) for (let i = 0; i < SIZE; i++) side[i] = tanh(side[i] * drive) / drive;
  // The tremolo of the speaker cabinet goes from side to side once every three sixteenths.
  for (let i = 0; i < SIZE; i++) { const m = .24 * sin(TAU * i / (STEP * 3)); out.l[i] *= 1 + m; out.r[i] *= 1 - m; }
  return out;
}
const players = {
  rhodes: () => eq(chorus(suitcase(score.rhodes, {seed: 100}), {rate: .7, depth: 1.6, mix: .35}), ['high', 130], ['lowshelf', 240, -3], ['peak', 420, -1.5, 1], ['peak', 1900, 1.5, .8], ['low', 9000]),
  keys: () => eq(chorus(suitcase(score.keys, {late: 2, seed: 500, drive: .9}), {rate: .5, depth: 1.2, mix: .3}), ['high', 160], ['peak', 1400, 1.5, .8], ['low', 11000]),

  // ---- Glass: two FM operators over a carrier, one for the shine and one for the strike. ----
  glass() {
    const out = track();
    for (const e of score.glass) {
      const f = hz(e.notes[0]), seconds = (swung(e.at + e.len) - swung(e.at)) * STEP / RATE, slow = e.len > 5, n = Math.round((seconds + 1.4) * RATE), sound = track(n), fall = slow ? 1.5 : .8;
      for (const [side, tune] of [[sound.l, 1.0012], [sound.r, .9988]]) { const w = TAU * f * tune / RATE; for (let i = 0; i < n; i++) {
        const t = i / RATE, held = t < seconds ? 1 : exp(-(t - seconds) / .32);
        const shine = (.95 * e.vel * exp(-t / .3) + .1) * sin(w * 3.001 * i), strike = f < 1400 ? .55 * e.vel * exp(-t / .045) * sin(w * 7.02 * i) : 0;
        side[i] = (sin(w * i + shine + strike) * exp(-t / fall) + .22 * sin(w * 2.003 * i) * exp(-t / (fall * .45)) + .1 * sin(w * .5 * i) * exp(-t / fall)) * min(1, t / .0025) * held * e.vel * .4;
      } }
      add(out, sound, when(e.at), 1, e.notes[0] % 2 ? .18 : -.18);
    }
    return eq(chorus(out, {rate: .33, depth: 1.8, mix: .4}), ['high', 260], ['highshelf', 7000, -3], ['low', 11500]);
  },
  arp() {
    const out = track();
    score.arp.forEach((e, k) => {
      const w = TAU * hz(e.notes[0]) / RATE, n = ms(420), sound = new Float32Array(n);
      for (let i = 0; i < n; i++) { const t = i / RATE; sound[i] = sin(w * i + (1.5 * e.vel * exp(-t / .035) + .12) * sin(w * 2 * i)) * exp(-t / (.05 + .05 * e.vel)) * min(1, t / .002, (n - i) / 200) * e.vel * .4; }
      add(out, sound, when(e.at), 1, .75 * sin(k * TAU / 11));
    });
    return eq(out, ['high', 420], ['low', 7500]);
  },

  // ---- Pads: each note is a long loop made from a spectrum in which every harmonic is smeared, so it never beats twice the same. ----
  pads() {
    const out = track(), size = 1 << 17, tables = new Map(), bright = level => {
      const part = score.bright.findLast(b => b.at <= level) ?? score.bright[0]; return part.a + (part.b - part.a) * min(1, (level - part.at) / part.len); };
    const table = (note, kind) => {
      const key = note + kind; if (tables.has(key)) return tables.get(key);
      const f = hz(note), power = new Float64Array(size / 2), pair = [];
      for (let h = 1; h * f < 15000; h++) {
        // Dark is a soft string section, bright adds the upper reeds, and air is only breath around the octaves.
        const level = kind === 'dark' ? h ** -1.5 * exp(-h * f / 900) : kind === 'bright' ? h ** -1.05 * exp(-h * f / 3400) * (h % 2 ? 1 : .8) : [1, 2, 4].includes(h) ? 1 / h : 0;
        const cents = kind === 'air' ? 70 : 16 + 7 * sqrt(h), width = (2 ** (cents / 1200) - 1) * f * h * size / RATE, mid = f * h * size / RATE;
        for (let i = max(1, floor(mid - width * 4)); i < min(size / 2, mid + width * 4); i++) power[i] += level * exp(-(((i - mid) / width) ** 2)) / sqrt(width);
      }
      for (const side of [0, 1]) {
        // Dark and bright of a side share their phases, or fading from one to the other would hollow the sound.
        const d = dice(note * 10 + side + (kind === 'air' ? 5 : 0)), re = new Float64Array(size), im = new Float64Array(size);
        for (let i = 1; i < size / 2; i++) { const p = d() * TAU; re[i] = power[i] * cos(p); im[i] = power[i] * sin(p); re[size - i] = re[i]; im[size - i] = -im[i]; }
        fft(re, im, true); pair.push(re);
      }
      const rms = sqrt((pair[0].reduce((s, x) => s + x * x, 0)) / size), made = pair.map(p => Float32Array.from(p, x => x / rms * (kind === 'dark' ? 1 : kind === 'bright' ? .8 : .5)));
      tables.set(key, made); return made;
    };
    const sustain = (note, from, to, level, kinds, attack, release) => {
      const a = when(from), n = when(to) - a, end = min(SIZE, a + n + Math.round(release * RATE * 5)), T = kinds.map(k => table(note, k)), jump = note * 7919 % size;
      let b = 0, g = 0;
      for (let i = a; i < end; i++) {
        if (!(i & 63)) b = kinds.length > 1 ? bright(i / STEP) + .1 * sin(TAU * i / BAR / 3 + note) : 0;
        const t = (i - a) / RATE, env = (t < attack ? .5 - .5 * cos(PI * t / attack) : 1) * (i - a < n ? 1 : exp(-(i - a - n) / RATE / release)), k = (i + jump) % size; g = level * env;
        out.l[i] += (T[0][0][k] * (1 - b * .5) + (T[1] ? T[1][0][k] * b * .75 : 0)) * g; out.r[i] += (T[0][1][k] * (1 - b * .5) + (T[1] ? T[1][1][k] * b * .75 : 0)) * g;
      }
    };
    // A note that the next chord keeps is held over, so only the voices that move are heard to move.
    const open = new Map(), all = [...score.chords, {at: LENGTH / STEP, p: []}];
    for (const c of all) {
      for (const [note, from] of open) if (!c.p.includes(note)) { sustain(note, from, c.at, note < 58 ? .05 : .042, ['dark', 'bright'], .45, .5); open.delete(note); }
      for (const note of c.p) if (!open.has(note)) open.set(note, c.at);
    }
    for (const a of score.air) for (const c of score.chords) if (c.at >= a.at && c.at < a.at + a.len) for (const note of c.p.slice(-3)) sustain(note + 12, c.at, c.at + c.len, .02 * a.vel, ['air'], 1.4, 1.1);
    return eq(chorus(out, {rate: .21, depth: 3, base: 13, mix: .5}), ['high', 190], ['peak', 330, -2.5, .8], ['peak', 1500, -1.5, .7]);
  },

  // ---- Bass: a sine that slides, with just enough above it to be followed on small speakers. ----
  bass() {
    const out = track(), events = score.bass, low = new Filter(.9), sound = new Float32Array(SIZE); let turn = 0, upper = 0, f = 60, level = 0, k = 0;
    const starts = events.map(e => when(e.at) + 40), ends = events.map(e => when(e.at) + Math.round((swung(e.at + e.len) - swung(e.at)) * STEP * (e.len > 2 ? .94 : .86)));
    for (let i = starts[0]; i < SIZE; i++) {
      while (k + 1 < events.length && i >= starts[k + 1]) k++;
      const e = events[k], t = (i - starts[k]) / RATE, target = hz(e.notes[0]), tied = events[k + 1]?.slide && starts[k + 1] - ends[k] < STEP * 1.3, on = i < ends[k] || tied && i < starts[k + 1];
      f += (target - f) * (e.slide ? 1 - exp(-1 / (.034 * RATE)) : t < .02 ? .02 : 1);
      const goal = on ? (.84 + .16 * exp(-t / .12)) * (e.slide ? .94 : 1) : 0; level += (goal - level) * (goal > level ? .008 : .0022);
      turn += f / RATE; if (turn > 1) turn -= 1; upper += f * 2 / RATE; if (upper > 1) upper -= 1;
      // The upper voice is a triangle through a filter that closes, like a finger leaving a flat wound string.
      const tri = 4 * abs(upper - .5) - 1, pluck = e.slide ? .35 : 1; if (!(i & 15)) low.cut(320 + f * 3.2 + 1500 * pluck * exp(-t / .08));
      sound[i] = (tanh(1.25 * sin(TAU * turn) + .16 * sin(TAU * turn * 2 + .4)) * .8 + low.run(tri + .35 * sin(TAU * upper * 2)) * (.17 + .24 * pluck * exp(-t / .24))) * level;
    }
    out.l.set(sound); out.r.set(sound);
    return eq(compress(out, {threshold: -10, ratio: 2, attack: .02, release: .15}), ['high', 30], ['peak', 190, -1.5, 1], ['low', 3200]);
  },

  // ---- Lead: something between a wind controller and a synthesizer. Breath opens the filter as well as the volume. ----
  lead: () => sing(score.lead, 0), lead2: () => sing(score.lead2, 4),

  // ---- Guitar: a string is a delay line that feeds itself, plucked near the neck, into a clean amplifier. ----
  guitar() {
    const out = track(), d = dice(77); let last = null, until = -1;
    for (const e of score.guitar) e.notes.forEach((note, i) => {
      const seconds = (swung(e.at + e.len) - swung(e.at)) * STEP / RATE, from = e.slide && last != null && abs(until - e.at) < .01 ? last : note;
      add(out, string(note, e.vel, e.muted ? .03 : seconds, {from, muted: e.muted, seed: 900 + floor(e.at * 7 + note)}), when(e.at) + ms(3 + i * 4 + d() * 3), e.chank ? .8 : 1, e.chank ? .35 : -.22);
      if (i === e.notes.length - 1) { last = e.notes[0]; until = e.at + e.len; }
    });
    compress(out, {threshold: -20, ratio: 3, attack: .008, release: .14, makeup: 3});
    for (const side of [out.l, out.r]) for (let i = 0; i < SIZE; i++) side[i] = tanh(side[i] * 1.2) / 1.15;
    return eq(chorus(out, {rate: .85, depth: 1.5, base: 7, mix: .5}), ['high', 170], ['peak', 450, -2, .9], ['peak', 2500, 2, .9], ['low', 5600], ['low', 8000]);
  },

  // ---- Drums ----
  breaks: () => eq(drums.chop(drums.record(), score.breaks), ['high', 48]),
  punch() {
    const out = track(), K = [1, 2, 3].map(s => drums.kick(1, s * 7)), S = [1, 2, 3].map(s => drums.snare(1, s * 13));
    drums.hits(score.breaks).forEach((h, i) => { const x = (h.kind === 'kick' ? K : S)[i % 3]; add(out, x, when(h.at) + ms(h.kind === 'kick' ? 1 : 3.5), (h.kind === 'kick' ? .8 : .42) * min(1.1, h.vel * 9 / 7)); });
    return eq(out, ['low', 9500]);
  },
  tops() {
    const out = track(), d = dice(5), bank = new Map(), get = (key, make) => { if (!bank.has(key)) bank.set(key, make()); return bank.get(key); };
    score.hats.forEach((e, i) => { const v = Number(e.mark) / 9; add(out, get('h' + e.mark + i % 4, () => drums.hat(v, 0, 200 + i % 4 * 9 + Number(e.mark))), when(e.at) + ms(1 + d() * 1.5), .3, -.3 + .1 * sin(i)); });
    score.shaker.forEach((e, i) => { const v = Number(e.mark) / 9; add(out, get('s' + e.mark + i % 5, () => drums.shaker(v, 300 + i % 5 * 3)), when(e.at) - ms(6) + ms(d() * 3) + 270, .3, .5); });
    score.conga.forEach((e, i) => { if ('hlst'.includes(e.mark)) add(out, get('c' + e.mark + i % 3, () => drums.conga(e.mark, 400 + i % 3)), when(e.at) + ms(2 + d() * 4), .28, e.mark === 'l' ? .5 : .34); });
    score.ride.forEach((e, i) => add(out, get('r' + i % 4, () => drums.ride(.8, 500 + i % 4)), when(e.at) + ms(d() * 2), .26 * e.vel, -.42));
    return eq(out, ['high', 140], ['highshelf', 10000, 1]);
  },
  cymbals() {
    const out = track(), hit = drums.crash(1, 3), back = {l: Float32Array.from(hit).reverse(), r: Float32Array.from(drums.crash(1, 8)).reverse()}, other = {l: hit, r: drums.crash(1, 4)};
    for (const e of score.crash) add(out, other, when(e.at), e.vel * .5, .1);
    const n = Math.round(STEP * 24), cut = {l: back.l.slice(-n), r: back.r.slice(-n)}; for (let i = 0; i < n; i++) { const g = (i / n) ** 1.5; cut.l[i] *= g; cut.r[i] *= g; }
    for (const e of score.swell) add(out, cut, when(e.at) - n, .24);
    for (const e of score.winding) add(out, drums.winding(), when(e.at), .5, -.1);
    return eq(out, ['high', 220], ['highshelf', 9000, -2]);
  },
};

function saw(phase, step) { const y = 2 * phase - 1; if (phase < step) { const t = phase / step; return y - (t + t - t * t - 1); } if (phase > 1 - step) { const t = (phase - 1) / step; return y - (t * t + t + t + 1); } return y; }
function sing(events, spread) {
  const out = track(), breath = hiss(71 + spread), windy = new Filter(1.2).cut(3800);
  const voices = [-1, 1].map(side => ({side, phase: .3 + side * .1, a: new Filter(.6), b: new Filter(.85)}));
  let f = 440, level = 0, k = 0, phrase = 0;
  const starts = events.map(e => when(e.at)), ends = events.map(e => when(e.at + e.len));
  if (!events.length) return out;
  for (let i = starts[0]; i < SIZE; i++) {
    while (k + 1 < events.length && i >= starts[k + 1]) k++;
    const e = events[k], tied = k > 0 && starts[k] - ends[k - 1] < 10, t = (i - starts[k]) / RATE, long = (ends[k] - starts[k]) / RATE, next = k + 1 < events.length && starts[k + 1] - ends[k] < 10;
    if (i === starts[k] && !tied) { f = hz(e.notes[0] - .45); phrase = i; }
    const on = i < ends[k] - (next ? 0 : RATE * .03), goal = hz(e.notes[0]);
    f += (goal - f) * (1 - exp(-1 / ((tied ? .011 : .026) * RATE)));
    // Vibrato only once a note has settled, and wider as it goes on. Long notes swell and then relax.
    const shake = min(1, max(0, t - .22) / .5), bend = 2 ** ((shake * 15 * sin(TAU * (5.1 + .25 * shake) * t) + spread) / 1200), arc = long > .45 ? .84 + .22 * sin(PI * min(1, t / long) ** .8) : .96;
    const aim = on ? (.45 + .55 * e.vel) * arc * (tied ? 1 - .3 * exp(-t / .018) : 1) : 0; level += (aim - level) * (aim > level ? 1 / (.013 * RATE) : 1 / (.045 * RATE));
    if (level < 1e-4 && !on) continue;
    windy.run(breath());
    for (const v of voices) {
      const step = f * bend * 2 ** (v.side * 4.5 / 1200) / RATE; v.phase += step; if (v.phase >= 1) v.phase -= 1;
      if (!(i & 15)) { const c = min(9000, (e.soft ? 380 : 520) + f * (e.soft ? .8 : 1.15) + (e.soft ? 1100 : 2700) * level ** 2.2); v.a.cut(c); v.b.cut(c * 1.1); }
      const p2 = (v.phase + .5 - .08 * sin(TAU * .4 * i / RATE)) % 1, x = saw(v.phase, step) - .62 * saw(p2, step) + .5 * sin(TAU * v.phase);
      const y = tanh(v.b.run(v.a.run(x)) * 1.1) * level + windy.band * level * .035;
      out.l[i] += y * (v.side < 0 ? .36 : .16); out.r[i] += y * (v.side < 0 ? .16 : .36);
    }
  }
  return eq(out, ['high', 210], ['peak', 900, -1, .9], ['peak', 3000, -2, .8], ['low', 9500]);
}
export function string(note, vel, seconds, {from = note, muted = false, seed = 1}) {
  const n = Math.round((seconds + .3) * RATE), out = new Float32Array(n), size = 2048, line = new Float32Array(size), h = hiss(seed), dull = muted ? .5 : (.26 + .12 * (1 - vel)) * min(1, 280 / hz(note)), soft = new Filter(.7).cut(1400 + 6500 * vel);
  const period = RATE / hz(note), burst = Math.round(period), spot = Math.round(period * .21), wave = new Float32Array(burst + spot);
  for (let i = 0; i < burst; i++) { const x = soft.run(h() * .55 + (i < burst * .3 ? .7 : -.3) * .8); wave[i] += x; wave[i + spot] -= x * .85; }
  let y1 = 0, dc = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE, slide = from === note ? 0 : (from - note) * (1 - min(1, t / .055)) ** 2, shake = !muted && seconds > .35 ? .13 * min(1, max(0, t - .25) * 3) * (.5 - .5 * cos(TAU * 5.4 * (t - .25))) : 0;
    const f = hz(note + slide + shake), w = TAU * f / RATE, d = RATE / f - Math.atan2(dull * sin(w), 1 - dull * cos(w)) / w;
    const ring = muted ? .09 : t < seconds ? 4.8 * 2 ** (-(note - 57) / 34) : .13, g = 10 ** (-3 / (ring * f)), p = i - d + size * 4, j = floor(p), x = p - j;
    const a = line[(j - 1) % size], b = line[j % size], c = line[(j + 1) % size], e = line[(j + 2) % size], tap = b + .5 * x * (c - a + x * (2 * a - 5 * b + 4 * c - e + x * (3 * (b - c) + e - a)));
    y1 = (1 - dull) * tap + dull * y1; const y = y1 * g + (i < wave.length ? wave[i] * vel : 0); line[i % size] = y;
    dc += (y - dc) * .003; out[i] = (y - dc) * min(1, (n - i) / 300);
  }
  return out;
}

export const PLAYERS = Object.keys(players);
export const play = name => players[name]();
export {score};

// The music, made in code like everything else here: no files to load. It is jungle, the way racing games of the late
// nineties had it: chopped breaks, deep bass, wide pads and an electric piano. Each tune is worked out once into a loop
// of two layers that play in step. The menus have the first, and the breaks join in while the car is racing.
// All of it is in C major or A minor, because the chimes of the apex markers are.

export const RATE = 32000;
const STEPS = 16;
const TAU = Math.PI * 2, hz = midi => 440 * 2 ** ((midi - 69) / 12);
const midi = note => 12 * (Number(note.at(-1)) + 1) + {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11}[note[0]];

// The bass note, then the keys.
const CHORDS = {
  Am9: 'a2 g3 b3 c4 e4', Fmaj9: 'f2 g3 a3 c4 e4', Dm9: 'd3 f3 a3 c4 e4', Em7: 'e2 g3 b3 d4 e4', G13: 'g2 f3 a3 b3 e4', Cmaj9: 'c3 e3 g3 b3 d4',
  Am7: 'a2 e3 g3 c4', Fmaj7: 'f2 e3 a3 c4', C: 'c3 e3 g3 c4', G: 'g2 d3 g3 b3',
};
// Four bars each, a mark for each sixteenth. X is a full hit and x a soft one.
export const BREAKS = {
  roller: {
    kick: ['X-X-------xX----', 'X-X-------xX----', 'X-X-------X-----', '--XX------X-----'],
    snare: ['----X--x-x--X--x', '----X--x-x--X--x', '----X--x-x----X-', '-x--X--x-x----X-'],
    ride: ['X-x-X-x-X-x-X-x-', 'X-x-X-x-X-x-X-x-', 'X-x-X-x-X-x-X-x-', 'X-x-X-x-X-X-x-x-'],
  },
  chopped: {
    kick: ['X-----X---X-----', 'X-X------X------', 'X-----X---X--X--', 'X--X--X---------'],
    snare: ['----X--x-x--X-x-', '----X-x-X--x--X-', '----X--x-x--X-xx', '----X--X--X-XxXx'],
    ride: ['x-X-x-X-x-X-x-X-', 'x-X-x-X-x-X-x-X-', 'x-X-x-X-x-X-x-X-', 'x-X-x-X-x---x---'],
  },
  stepper: {
    kick: ['X---------X-----', 'X--x------X-----', 'X---------X-----', 'X--x------X--x--'],
    snare: ['----X--x----X---', '----X----x--X--x', '----X--x----X---', '----X----x--X-x-'],
    ride: ['x-x-X-x-x-x-X-x-', 'x-x-X-x-x-x-X-xx', 'x-x-X-x-x-x-X-x-', 'x-x-X-x-x-x-X-xx'],
  },
};
// Melodies are written a bar at a time: a note or a rest, then its length in sixteenths.
// Bass: two bars of the step, the semitones above the root and the length. `breaks` are those of the two halves, A and B.
export const TUNES = {
  // Funky, with stabs of electric piano.
  hotlap: {
    bpm: 168, swing: .1, lead: 'piano', second: 'solo', keys: ['x--x------x-----', '------x---x--x--'], breaks: ['roller', 'chopped'],
    low: 'sub', bass: [[[0, 0, 5], [6, 0, 2], [10, 12, 3]], [[0, 0, 4], [6, 7, 3], [10, 12, 2], [13, 0, 3]]],
    A: ['Am9 Am9 Fmaj9 Fmaj9 Dm9 Dm9 Em7 G13', [
      '-/4 e5/3 d5/3 c5/2 a4/4', 'b4/3 c5/3 g4/6 -/4', '-/4 c5/3 d5/3 e5/2 g5/4', 'e5/3 d5/3 c5/10',
      '-/4 f5/3 e5/3 d5/2 a4/4', 'c5/3 d5/3 e5/6 -/4', '-/4 g5/3 e5/3 d5/2 b4/4', 'd5/3 e5/3 b4/10']],
    B: ['Fmaj9 G13 Em7 Am9 Fmaj9 G13 Am9 Am9', [
      'a5/6 g5/6 e5/4', 'd5/6 e5/2 g5/8', 'b5/6 a5/2 g5/4 e5/4', 'c5/12 -/4', 'a5/6 g5/6 e5/4', 'f5/4 e5/4 d5/8', 'e5/16', '-/8 a4/2 c5/2 d5/2 e5/2']],
  },
  // The dark and fast one, on a growling bass.
  slipstream: {
    bpm: 174, swing: 0, lead: 'solo', second: 'piano', arp: true, keys: ['x-----x---------', '----------x-----'], breaks: ['chopped', 'roller'],
    low: 'reese', bass: [[[0, 0, 11], [12, 0, 2], [14, 12, 2]], [[0, 0, 7], [8, 7, 4], [12, 0, 4]]],
    A: ['Am7 Am7 Fmaj7 Fmaj7 Dm9 Dm9 Em7 Em7', [
      '-/8 a4/2 c5/2 e5/4', 'd5/2 c5/2 a4/4 -/8', '-/8 a4/2 c5/2 f5/4', 'e5/2 c5/2 a4/4 -/8',
      '-/8 a4/2 d5/2 f5/4', 'e5/2 d5/2 a4/4 -/8', '-/8 b4/2 d5/2 g5/4', 'e5/2 d5/2 b4/4 -/8']],
    B: ['Am7 C Fmaj7 G Am7 C Dm9 Em7', [
      'e5/12 d5/4', 'g5/12 e5/4', 'c5/8 a4/8', 'b4/8 d5/8', 'e5/12 d5/4', 'g5/8 c6/8', 'a5/8 f5/4 d5/4', 'e5/16']],
  },
  // Deep and dreamy.
  afterglow: {
    bpm: 160, swing: .12, lead: 'flute', second: 'piano', keys: ['x-----x---------', '--x-----x-------'], breaks: ['stepper', 'roller'],
    low: 'sub', bass: [[[0, 0, 9], [10, 0, 5]], [[0, 0, 6], [8, 7, 4], [13, 12, 2]]],
    A: ['Cmaj9 Cmaj9 Am9 Am9 Fmaj9 Fmaj9 Dm9 G13', [
      'g5/6 e5/6 d5/4', 'e5/4 b4/12', 'c5/6 e5/6 g5/4', 'e5/4 d5/12', 'a5/6 g5/6 e5/4', 'c5/4 e5/12', 'f5/6 e5/6 a4/4', 'b4/4 d5/12']],
    B: ['Em7 Am9 Dm9 G13 Em7 Am9 Fmaj9 G', [
      '-/4 b4/4 d5/4 g5/4', 'e5/12 -/4', '-/4 a4/4 c5/4 f5/4', 'e5/6 d5/10', '-/4 g5/4 b5/4 a5/4', 'g5/6 e5/10', 'a5/8 g5/4 e5/4', 'd5/12 -/4']],
  },
};
// Eight bars each: which half it is, and which of the tune's instruments has the melody.
const PARTS = [['A'], ['A', 'lead'], ['B', 'lead'], ['A'], ['A', 'second'], ['B', 'second']], BARS = PARTS.length * 8;
// What plays where. A place that is not here gets the first tune.
const PLACES = {bathroom: 'afterglow', patio: 'afterglow', bedroom: 'afterglow', living: 'afterglow', garage: 'slipstream', workbench: 'slipstream', attic: 'slipstream', playroom: 'slipstream'};
export const tuneFor = place => PLACES[place] ?? 'hotlap';

export function melody(bar) {
  let at = 0;
  return bar.split(' ').map(word => {
    const [note, length] = word.split('/'), start = at;
    at += Number(length);
    return {note: note === '-' ? null : midi(note), start, length: Number(length)};
  });
}

// The instruments. Each gives one note as samples.
const samples = (seconds, at) => {
  const out = new Float32Array(Math.round(seconds * RATE)), fade = .02 * RATE;
  for (let i = 0; i < out.length; i++) out[i] = at(i / RATE) * Math.min(1, (out.length - i) / fade);
  return out;
};
// A sawtooth with its corner rounded off, which keeps high notes from sounding harsh. `bend` is for vibrato.
function saw(f, phase = 0) {
  return (bend = 1) => {
    const step = f * bend / RATE;
    phase += step; if (phase >= 1) phase -= 1;
    const a = phase / step, b = (1 - phase) / step;
    return 2 * phase - 1 + (a < 1 ? (1 - a) ** 2 : b < 1 ? -((1 - b) ** 2) : 0);
  };
}
function lowpass(q = .7) {
  let low = 0, band = 0;
  return (x, f) => {
    const g = Math.tan(Math.PI * Math.min(f, RATE * .45) / RATE), k = 1 / q, v = (band + g * (x - low)) / (1 + g * (g + k));
    const l = low + g * v;
    band = 2 * v - band; low = 2 * l - low;
    return l;
  };
}
// The same hiss every time.
function hiss(seed = 1) { return () => { seed = Math.imul(seed, 1664525) + 1013904223 | 0; return seed / 2147483648; }; }
const {sin, exp, min, max, tanh} = Math;
const held = (t, length, speed) => t < length ? 1 : exp(-(t - length) * speed);
const VOICES = {
  // An electric piano: a bell on the attack over a warm body.
  piano: (f, length) => samples(length + .5, t => min(1, t * 300) * exp(-1.6 * t) * held(t, length, 9) * (.75 * sin(TAU * f * t + (.3 + 1.2 * exp(-5 * t)) * sin(TAU * f * t)) + .25 * sin(TAU * f * 1.003 * t) + .1 * sin(TAU * 14 * f * t) * exp(-30 * t))),
  stab: (f, length) => samples(length + .25, t => min(1, t * 400) * exp(-4 * t) * held(t, length, 18) * (sin(TAU * f * t + 1.8 * exp(-7 * t) * sin(TAU * f * t)) + .3 * sin(TAU * 2.004 * f * t) * exp(-6 * t))),
  solo(f, length) {
    const a = saw(f * 1.004), b = saw(f * .996, .4), low = lowpass(1.2);
    return samples(length + .2, t => { const bend = 1 + .007 * min(1, max(0, t - .15) * 4) * sin(TAU * 5.6 * t); return low(a(bend) + b(bend), 900 + 1900 * exp(-5 * t)) * .4 * min(1, t * 120) * held(t, length, 20) * (.7 + .3 * exp(-4 * t)); });
  },
  flute(f, length) {
    const n = hiss(5), low = lowpass(); let turn = 0;
    return samples(length + .25, t => {
      turn += TAU * f * (1 + .006 * min(1, max(0, t - .2) * 3) * sin(TAU * 5 * t)) / RATE;
      return min(1, t * 22) * held(t, length, 14) * (.8 * sin(turn) + .16 * sin(2 * turn) + .07 * sin(3 * turn) + low(n(), 3000) * (.05 + .25 * exp(-25 * t)));
    });
  },
  arp(f) { const a = saw(f), low = lowpass(2); return samples(.2, t => low(a(), 500 + 2600 * exp(-28 * t)) * min(1, t * 400) * exp(-15 * t)); },
  pad(f, length) {
    const parts = [saw(f * 1.007), saw(f, .3), saw(f * .993, .6)], low = lowpass(.6);
    return samples(length + .8, t => low(parts[0]() + parts[1]() + parts[2](), 850 + 350 * sin(TAU * .3 * t)) * .33 * min(1, t * 2.5) * held(t, length, 5));
  },
  // The octaves over the lowest note are what a phone can play of it.
  sub: (f, length) => samples(length + .08, t => tanh(1.3 * (sin(TAU * f / 2 * t) + .45 * sin(TAU * f * t) + (.12 + .3 * exp(-18 * t)) * sin(TAU * 2 * f * t))) * .75 * min(1, t * 200) * held(t, length, 45)),
  reese(f, length) {
    const a = saw(f * 1.012), b = saw(f * .988, .5), low = lowpass(1.3);
    return samples(length + .08, t => (tanh(1.4 * low(a() + b(), 330 + 230 * sin(TAU * .7 * t + 1))) * .55 + .5 * sin(TAU * f / 2 * t)) * min(1, t * 150) * held(t, length, 45));
  },
  // The drums take a pitch, as chopped up records do.
  kick: p => samples(.26, t => min(1, t * 1500) * (sin(TAU * p * (52 * t + 120 / 42 * (1 - exp(-42 * t)))) * exp(-13 * t) + .25 * sin(TAU * 1800 * p * t) * exp(-260 * t))),
  snare(p) {
    const n = hiss(7), low = lowpass(), top = lowpass();
    return samples(.24, t => { const x = top(n(), min(12000, 8500 * p)); return 1.1 * (x - low(x, 900 * p)) * (exp(-20 * t) + .5 * exp(-90 * t)) + .6 * sin(TAU * p * (205 * t + .5 * (1 - exp(-60 * t)))) * exp(-26 * t); });
  },
  ride(p) { const n = hiss(3), low = lowpass(); return samples(.14, t => { const x = n(); return (x - low(x, 6500 * p)) * (exp(-55 * t) + .15 * exp(-18 * t)) + .06 * sin(TAU * 5230 * p * t) * sin(TAU * 3170 * t) * exp(-20 * t); }); },
  crash() { const n = hiss(11), low = lowpass(); return samples(1.6, t => { const x = n(); return (x - low(x, 3800)) * min(1, t * 150) * exp(-3.2 * t); }); },
};
VOICES.swell = () => VOICES.crash().reverse();

// Works a tune out a little at a time, so that a screen in the middle of something does not stutter. `rest` is waited for between the parts.
export async function compose(name, rest = async () => {}) {
  const tune = TUNES[name], step = 60 / tune.bpm / 4, size = Math.round(BARS * STEPS * step * RATE), track = () => new Float32Array(size);
  const left = track(), right = track(), echo = track(), hall = track(), drums = track(), made = new Map();
  let until = 0;
  const breathe = async () => { if (performance.now() > until) { await rest(); until = performance.now() + 5; } };
  const voice = (kind, f = 1, length = 0) => {
    const key = kind + f + '/' + length;
    if (!made.has(key)) made.set(key, VOICES[kind](f, length));
    return made.get(key);
  };
  const when = at => Math.round((at + (at % 2 === 1 ? tune.swing : 0)) * step * RATE);
  // What rings on past the end is heard over the beginning, so the loop has no seam.
  const add = (to, sound, from, level) => { for (let i = 0, n = (from + size) % size; i < sound.length; i++) { to[n] += sound[i] * level; if (++n === size) n = 0; } };
  const put = (sound, at, level, pan = 0, wet = 0, far = 0) => {
    const from = when(at);
    add(left, sound, from, level * Math.sqrt((1 - pan) / 2)); add(right, sound, from, level * Math.sqrt((1 + pan) / 2));
    if (wet) add(echo, sound, from, level * wet);
    if (far) add(hall, sound, from, level * far);
  };
  for (let bar = 0; bar < BARS; bar++) {
    const [part, who] = PARTS[bar >> 3], lead = tune[who], [chords, lines] = tune[part], names = chords.split(' '), n = bar % 8, at = bar * STEPS;
    const [root, ...notes] = CHORDS[names[n]].split(' ').map(midi), beat = BREAKS[tune.breaks[part === 'A' ? 0 : 1]];
    for (const [s, up, length] of tune.bass[n % 2]) { put(voice(tune.low, hz(root + up), length * step * .95), at + s, .13); await breathe(); }
    // A chord that stays for the next bar is one long note.
    if (!n || names[n] !== names[n - 1]) {
      const bars = names[n] === names[n + 1] ? 2 : 1;
      for (const [i, key] of notes.entries()) { put(voice('pad', hz(key + 12 * (i === 0)), bars * STEPS * step), at, .055, i % 2 ? .75 : -.75, 0, .7); await breathe(); }
    }
    for (let s = 0; s < STEPS; s++) {
      if (tune.keys[n % 2][s] === 'x') for (const [i, key] of notes.entries()) put(voice('stab', hz(key), step * 2), at + s, .075, i % 2 ? .4 : -.4, .35, .3);
      if (tune.arp) put(voice('arp', hz(notes[[0, 2, 1, 2, 0, 1][(bar * STEPS + s) % 6]] + (s % 8 > 4 ? 24 : 12))), at + s, s % 4 ? .05 : .08, s % 2 ? .6 : -.6, .35, .2);
      // The last half bar of each part is a rush of snares that climbs.
      const rush = n === 7 && s > 7, hit = (kind, level, pitch = 1, late = 0) => add(drums, voice(kind, pitch), when(at + s) + Math.round(late * step * RATE), level);
      const mark = row => ({X: 1, x: .38})[beat[row][n % 4][s]] ?? 0;
      if (mark('ride')) hit('ride', .3 * mark('ride') + .06, 1 + .04 * (s % 3));
      if (rush) {
        const pitch = 1 + (s - 8) * .07;
        hit('snare', .22 + (s - 8) * .03, pitch); if (s > 11) hit('snare', .28, pitch, .5);
      } else {
        if (mark('kick')) hit('kick', .62 * mark('kick'));
        // Now and then the second hit of a bar is a chop from lower down the record.
        if (mark('snare')) hit('snare', .5 * mark('snare'), mark('snare') < 1 ? 1.12 : n % 4 === 3 && s > 9 ? .84 : 1);
      }
      await breathe();
    }
    if (!n) add(drums, voice('crash'), when(at), .16);
    if (n === 7) { const sound = voice('swell'); put(sound, at + STEPS - sound.length / RATE / step, .05, 0, 0, .4); }
    if (lead) for (const {note, start, length} of melody(lines[n])) if (note != null) { put(voice(lead, hz(note), length * step * .9), at + start, {solo: .16, piano: .2, flute: .17}[lead], .06, .4, .35); await breathe(); }
  }
  // Echoes on the dotted eighth, first on one side and then on the other, and a hall of four walls that pass the sound around.
  // The second time round has what is left of the end in its beginning.
  const gap = Math.round(3 * step * RATE), lineL = new Float32Array(gap), lineR = new Float32Array(gap);
  const [w0, w1, w2, w3] = [1327, 1667, 2011, 2393].map(n => new Float32Array(n));
  let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
  for (let i = 0; i < size * 2; i++) {
    const k = i % gap, n = i % size, l = lineL[k], r = lineR[k];
    lineL[k] = echo[n] + r * .42; lineR[k] = l;
    const a = i % 1327, b = i % 1667, c = i % 2011, d = i % 2393, x = hall[n] + (l + r) * .15;
    d0 += (w0[a] - d0) * .45; d1 += (w1[b] - d1) * .45; d2 += (w2[c] - d2) * .45; d3 += (w3[d] - d3) * .45;
    w0[a] = x + .42 * (d0 + d1 + d2 + d3); w1[b] = x + .42 * (d0 - d1 + d2 - d3); w2[c] = x + .42 * (d0 + d1 - d2 - d3); w3[d] = x + .42 * (d0 - d1 - d2 + d3);
    if (i >= size) { left[n] += l * .5 + (d0 + d2) * .3; right[n] += r * .5 + (d1 + d3) * .3; }
    if (i % 30000 === 0) await breathe();
  }
  // The breaks go through an old sampler: driven hard, at half the rate and with fewer bits.
  for (let i = 0; i < size; i++) drums[i] = i % 2 ? drums[i - 1] : Math.round(tanh(drums[i] * 1.8) * 200) / 200 * .38;
  return {bed: [left, right], drums: [drums]};
}

// This file is also a worker of its own, so that a phone can go on drawing while a tune is worked out.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({data}) => {
  const layers = await compose(data);
  self.postMessage(layers, [...layers.bed, ...layers.drums].map(channel => channel.buffer));
};
const inWorker = name => new Promise((done, fail) => {
  const worker = new Worker(new URL('./music.js', import.meta.url), {type: 'module'});
  worker.onmessage = ({data}) => { worker.terminate(); done(data); };
  worker.onerror = error => { worker.terminate(); fail(error); };
  worker.postMessage(name);
});

// Plays a tune through an output of its own, since the menus silence the sounds of the game but not the music.
export class Music {
  constructor(ctx) {
    this.ctx = ctx; this.level = 0; this.name = this.ready = this.playing = null;
    this.out = ctx.createGain(); this.beat = ctx.createGain();
    this.out.gain.value = this.beat.gain.value = 0;
    this.beat.connect(this.out).connect(ctx.destination);
  }
  // Changes to a tune, or carries on with it if it is the same.
  async play(name) {
    if (name === this.name) return;
    this.name = name;
    // The single file build has no worker to start, so there it is done here. Whichever was asked for last wins.
    const layers = await inWorker(name).catch(() => compose(name, () => new Promise(done => setTimeout(done))));
    if (this.name !== name) return;
    const buffer = channels => {
      const made = this.ctx.createBuffer(channels.length, channels[0].length, RATE);
      channels.forEach((data, i) => made.copyToChannel(data, i));
      return made;
    };
    this.stop(); this.ready = [buffer(layers.bed), buffer(layers.drums)];
    this.start();
  }
  start() {
    if (this.playing || !this.ready || !this.level) return;
    const {ctx} = this, at = ctx.currentTime + .06, fades = [];
    const sources = this.ready.map((buffer, i) => {
      const source = ctx.createBufferSource(), fade = ctx.createGain();
      source.buffer = buffer; source.loop = true;
      fade.gain.setValueAtTime(0, at); fade.gain.linearRampToValueAtTime(1, at + .4);
      source.connect(fade).connect(i ? this.beat : this.out); source.start(at); fades.push(fade);
      return source;
    });
    this.playing = {sources, fades};
  }
  stop() {
    if (!this.playing) return;
    const now = this.ctx.currentTime;
    for (const {gain} of this.playing.fades) { gain.cancelScheduledValues(now); gain.setTargetAtTime(0, now, .12); }
    for (const source of this.playing.sources) source.stop(now + .8);
    this.playing = null;
  }
  // `level` is from 0, which stops it, to 1. `racing` brings in the drums.
  mix(level, racing) {
    const now = this.ctx.currentTime;
    this.level = level;
    this.out.gain.setTargetAtTime(level, now, .05);
    this.beat.gain.setTargetAtTime(racing ? 1 : 0, now, racing ? .02 : .15);
    if (level) this.start(); else this.stop();
  }
}

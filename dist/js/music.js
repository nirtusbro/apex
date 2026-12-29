// The music, made in code like everything else here: no files to load. Each tune is worked out once into a loop of
// two layers that play in step. The menus have the first, and the drums join in while the car is racing.
// All of it is in C major or A minor, because the chimes of the apex markers are.

export const RATE = 32000;
const BARS = 32, STEPS = 16;
const TAU = Math.PI * 2, hz = midi => 440 * 2 ** ((midi - 69) / 12);
const midi = note => 12 * (Number(note.at(-1)) + 1) + {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11}[note[0]];

// The bass note, then the keys.
const CHORDS = {
  Dm9: 'd2 f3 a3 c4 e4', G13: 'g2 f3 b3 e4', Cmaj9: 'c2 e3 g3 b3 d4', Am7: 'a2 e3 g3 c4', Fmaj7: 'f2 e3 a3 c4', Em7: 'e2 d3 g3 b3',
  Dm7: 'd2 f3 a3 c4', G: 'g2 d3 g3 b3', C: 'c2 e3 g3 c4', Am9: 'a2 g3 b3 c4 e4',
};
// Melodies are written a bar at a time: a note or a rest, then its length in sixteenths.
// Bass: the step, the semitones above the root, the length. Drums and keys: a mark for each sixteenth, X louder than x.
export const TUNES = {
  // Clean, quick and funky.
  clockwork: {
    bpm: 116, swing: .1, lead: 'marimba', second: 'chime', keys: 'x-----x---x-----', bass: [[0, 0, 3], [3, 0, 1], [6, 12, 2], [8, 0, 2], [11, 7, 2], [14, 12, 1]],
    kick: 'X---x---X-x-x---', snare: '----X--x----X---', hat: 'x-X-x-X-x-X-x-Xx',
    A: ['Dm9 G13 Cmaj9 Am7 Dm9 G13 Cmaj9 Am7', [
      '-/2 a4/2 c5/2 d5/3 c5/1 a4/2 -/4', '-/2 b4/2 d5/2 e5/3 d5/1 b4/2 -/4', '-/2 g4/2 c5/2 e5/3 d5/1 c5/2 g4/2 -/2', 'a4/3 c5/3 a4/2 -/8',
      '-/2 a4/2 c5/2 d5/3 c5/1 a4/2 -/4', '-/2 b4/2 d5/2 g5/3 f5/1 d5/2 -/4', 'e5/3 g5/3 e5/2 d5/2 c5/2 -/4', 'c5/6 -/10']],
    B: ['Fmaj7 Em7 Am7 Am7 Fmaj7 Em7 Dm7 G', [
      'a5/6 g5/2 e5/4 c5/4', 'g5/6 e5/2 b4/8', 'c5/4 d5/2 e5/6 -/4', '-/4 a4/2 c5/2 d5/2 e5/2 g5/4',
      'a5/6 g5/2 e5/4 c5/4', 'b5/6 g5/2 e5/8', 'f5/4 e5/2 d5/6 a4/4', 'b4/4 d5/4 g5/4 -/4']],
  },
  // The fast one, in a minor key.
  slipstream: {
    bpm: 126, swing: 0, lead: 'synth', second: 'synth', arp: true, keys: 'x--x--x---x-----', bass: [[0, 0, 2], [2, 0, 2], [4, 0, 2], [6, 12, 2], [8, 0, 2], [10, 0, 2], [12, 7, 2], [14, 12, 2]],
    kick: 'X---X---X---X---', snare: '----X-------X---', hat: '--X---X---X---Xx',
    A: ['Am7 Am7 Fmaj7 G Am7 C Fmaj7 Em7', [
      'e5/3 e5/3 d5/2 c5/2 d5/2 -/4', 'a4/3 c5/3 d5/2 e5/4 -/4', 'f5/3 e5/3 c5/2 a4/4 -/4', 'g4/3 b4/3 d5/2 b4/4 -/4',
      'e5/3 e5/3 d5/2 c5/2 d5/2 -/4', 'g5/3 e5/3 d5/2 c5/4 -/4', 'a5/3 g5/3 e5/2 f5/2 e5/2 c5/4', 'b4/6 e5/6 -/4']],
    B: ['Fmaj7 G Am7 Am7 Fmaj7 G Em7 Em7', [
      'c5/8 a4/4 c5/4', 'd5/8 b4/4 d5/4', 'e5/12 -/4', '-/4 e5/2 g5/2 a5/4 g5/4', 'a5/8 f5/4 c5/4', 'b5/8 g5/4 d5/4', 'e5/10 d5/2 b4/4', 'e5/8 -/8']],
  },
  // An easy swing.
  sunday: {
    bpm: 104, swing: .28, lead: 'chime', second: 'marimba', keys: 'x-----x-----x---', bass: [[0, 0, 5], [6, 7, 2], [8, 12, 4], [12, 7, 3], [15, 0, 1]],
    kick: 'X-----x-X-----x-', snare: '----x-------x--x', hat: 'X-xxX-xxX-xxX-xx',
    A: ['Cmaj9 Am9 Dm9 G13 Em7 Am7 Dm7 G', [
      'g4/2 c5/2 e5/3 d5/3 c5/2 -/4', '-/2 c5/2 e5/2 g5/4 e5/2 -/4', 'f5/3 e5/3 d5/2 a4/4 -/4', 'b4/2 d5/2 g5/2 e5/6 -/4',
      'g5/3 e5/3 b4/2 d5/4 -/4', 'e5/3 c5/3 a4/2 c5/4 -/4', '-/2 d5/2 f5/2 a5/4 g5/2 f5/2 d5/2', 'e5/2 d5/4 -/10']],
    B: ['Fmaj7 G Em7 Am7 Dm7 Em7 Fmaj7 G', [
      'a5/4 g5/4 e5/4 c5/4', 'b4/4 d5/4 g5/6 -/2', 'g5/4 e5/4 d5/4 b4/4', 'c5/10 -/6', 'f5/4 e5/4 d5/4 a4/4', 'g5/6 e5/2 b4/8', 'a4/4 c5/4 e5/4 a5/4', 'g5/6 d5/2 b4/4 -/4']],
  },
};
// What plays where. A place that is not here gets the first tune.
const PLACES = {bathroom: 'sunday', patio: 'sunday', bedroom: 'sunday', living: 'sunday', garage: 'slipstream', workbench: 'slipstream', attic: 'slipstream', playroom: 'slipstream'};
export const tuneFor = place => PLACES[place] ?? 'clockwork';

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
// A sawtooth with its corner rounded off, which keeps high notes from sounding harsh.
function saw(f, phase = 0) {
  const step = f / RATE;
  return () => {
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
const {sin, exp, min} = Math;
const VOICES = {
  marimba: f => samples(.7, t => min(1, t * 400) * (sin(TAU * f * t) * exp(-7 * t) + .3 * sin(TAU * 3.93 * f * t) * exp(-22 * t) + .1 * sin(TAU * 9.2 * f * t) * exp(-60 * t))),
  chime: f => samples(1.5, t => min(1, t * 500) * (.8 * sin(TAU * f * t) * exp(-3.4 * t) + .25 * sin(TAU * 2 * f * t) * exp(-5 * t) + .12 * sin(TAU * 5.4 * f * t) * exp(-16 * t))),
  synth(f, length) {
    const a = saw(f * 1.004), b = saw(f * .996, .4), low = lowpass(1.1);
    return samples(length + .12, t => low(a() + b(), 700 + 2600 * exp(-7 * t)) * .42 * min(1, t * 200) * (t < length ? .55 + .45 * exp(-5 * t) : (.55 + .45 * exp(-5 * t)) * exp(-(t - length) * 30)));
  },
  keys: (f, length) => samples(length + .15, t => min(1, t * 250) * exp(-3 * t) * (t < length ? 1 : exp(-(t - length) * 28)) * (sin(TAU * f * t + 1.3 * exp(-6 * t) * sin(TAU * f * t)) + .08 * sin(TAU * 7 * f * t) * exp(-25 * t))),
  arp(f) { const a = saw(f), low = lowpass(1.4); return samples(.2, t => low(a(), 500 + 2200 * exp(-30 * t)) * min(1, t * 400) * exp(-16 * t)); },
  pad(f, length) {
    const parts = [saw(f * 1.006), saw(f, .3), saw(f * .994, .6)], low = lowpass(.6);
    return samples(length + .4, t => low(parts[0]() + parts[1]() + parts[2](), 900) * .33 * min(1, t * 4) * (t < length ? 1 : exp(-(t - length) * 9)));
  },
  bass(f, length) {
    const a = saw(f), low = lowpass(1);
    return samples(length + .06, t => (low(a(), 260 + 900 * exp(-14 * t)) * .7 + .6 * sin(TAU * f * t)) * min(1, t * 250) * exp(-1.5 * t) * (t < length ? 1 : exp(-(t - length) * 60)));
  },
  // The ratchet of a wind-up spring, and what keeps the time in the menus.
  tick: f => samples(.05, t => min(1, t * 2000) * (sin(TAU * f * t) + .5 * sin(TAU * 1.51 * f * t)) * exp(-110 * t)),
  kick: () => samples(.28, t => min(1, t * 1000) * sin(TAU * (48 * t + 110 / 38 * (1 - exp(-38 * t)))) * exp(-11 * t)),
  snare() { const n = hiss(7), low = lowpass(); return samples(.2, t => { const x = n(); return .8 * (x - low(x, 1400)) * exp(-24 * t) + .5 * sin(TAU * 190 * t) * exp(-32 * t); }); },
  hat() { const n = hiss(3), low = lowpass(); return samples(.07, t => { const x = n(); return (x - low(x, 7500)) * exp(-65 * t); }); },
};

// Works a tune out a little at a time, so that a screen in the middle of something does not stutter. `rest` is waited for between the parts.
export async function compose(name, rest = async () => {}) {
  const tune = TUNES[name], step = 60 / tune.bpm / 4, size = Math.round(BARS * STEPS * step * RATE);
  const left = new Float32Array(size), right = new Float32Array(size), echo = new Float32Array(size), drums = new Float32Array(size), made = new Map();
  let until = 0;
  const breathe = async () => { if (performance.now() > until) { await rest(); until = performance.now() + 5; } };
  const voice = (kind, f = 0, length = 0) => {
    const key = kind + f + '/' + length;
    if (!made.has(key)) made.set(key, VOICES[kind](f, length));
    return made.get(key);
  };
  const when = at => Math.round((at + (at % 2 ? tune.swing : 0)) * step * RATE);
  // What rings on past the end is heard over the beginning, so the loop has no seam.
  const add = (to, sound, from, level) => { for (let i = 0, n = from % size; i < sound.length; i++) { to[n] += sound[i] * level; if (++n === size) n = 0; } };
  const put = (sound, at, level, pan = 0, send = 0) => {
    const from = when(at);
    add(left, sound, from, level * Math.sqrt((1 - pan) / 2)); add(right, sound, from, level * Math.sqrt((1 + pan) / 2));
    if (send) add(echo, sound, from, level * send);
  };
  // Eight bars of groove, then the tune, its other half, and the tune again on another instrument.
  const parts = [['A', null], ['A', tune.lead], ['B', tune.lead], ['A', tune.second]];
  for (let bar = 0; bar < BARS; bar++) {
    const [part, lead] = parts[bar >> 3], [chords, lines] = tune[part], n = bar % 8, at = bar * STEPS;
    const [root, ...notes] = CHORDS[chords.split(' ')[n]].split(' ').map(midi);
    for (const [s, up, length] of tune.bass) { put(voice('bass', hz(root + up), length * step * .9), at + s, .22); await breathe(); }
    for (let s = 0; s < STEPS; s++) {
      if (tune.keys[s] === 'x') for (const [i, key] of notes.entries()) put(voice('keys', hz(key), step * (s ? 1.6 : 3)), at + s, .1, i % 2 ? .45 : -.45, .25);
      if (tune.arp) put(voice('arp', hz(notes[[0, 1, 2, 1][s % 4]] + (s % 8 > 3 ? 24 : 12))), at + s, s % 4 ? .07 : .1, s % 2 ? .6 : -.6, .3);
      if (s % 2 === 0) put(voice('tick', s % 4 ? 1900 : 2500), at + s, s % 8 ? .05 : .075, s % 4 ? .3 : -.3);
      // The last bar of each part has a fill.
      const fill = n === 7 && s > 11, hit = (kind, mark, level) => mark !== '-' && add(drums, voice(kind), when(at + s), level * (mark === 'X' ? 1 : .55));
      hit('kick', tune.kick[s], .36); hit('snare', fill ? 'xxXX'[s - 12] : tune.snare[s], .26); hit('hat', tune.hat[s], .15);
      await breathe();
    }
    if (part === 'B') for (const key of notes) { put(voice('pad', hz(key), step * STEPS * .95), at, .07, key % 2 ? .7 : -.7); await breathe(); }
    if (lead) for (const {note, start, length} of melody(lines[n])) if (note != null) { put(voice(lead, hz(note), length * step * .85), at + start, lead === 'synth' ? .2 : .27, .08, .35); await breathe(); }
  }
  // Echoes on the dotted eighth, first on one side and then on the other. The second time round has those of the end in its beginning.
  const gap = Math.round(3 * step * RATE), lineL = new Float32Array(gap), lineR = new Float32Array(gap);
  for (let i = 0; i < size * 2; i++) {
    const k = i % gap, n = i % size, l = lineL[k], r = lineR[k];
    lineL[k] = echo[n] + r * .42; lineR[k] = l;
    if (i >= size) { left[n] += l * .5; right[n] += r * .5; }
    if (i % 40000 === 0) await breathe();
  }
  return {bed: [left, right], drums: [drums]};
}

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
    // Whichever was asked for last wins.
    const layers = await compose(name, () => new Promise(done => setTimeout(done)));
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

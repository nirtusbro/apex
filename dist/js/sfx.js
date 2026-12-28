// Short synthesized cues, played through the game's own listener so mute still applies.
export class Sfx {
  constructor(listener) { this.ctx = listener.context; this.out = listener.getInput(); }
  tone(from, to, length, volume = .2, type = 'triangle', delay = 0) {
    const {ctx} = this, t = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(.0001, t); gain.gain.linearRampToValueAtTime(volume, t + .008); gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    osc.connect(gain).connect(this.out); osc.start(t); osc.stop(t + length + .02);
  }
  whoosh(power) {
    const {ctx} = this, n = ctx.sampleRate * .5 | 0;
    if (!this.noise) { this.noise = ctx.createBuffer(1, n, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain(), t = ctx.currentTime;
    src.buffer = this.noise; band.type = 'bandpass'; band.Q.value = .8;
    band.frequency.setValueAtTime(500, t); band.frequency.exponentialRampToValueAtTime(1600 + power * 900, t + .2);
    gain.gain.setValueAtTime(.12 + power * .07, t); gain.gain.exponentialRampToValueAtTime(.001, t + .45);
    src.connect(band).connect(gain).connect(this.out); src.start();
  }
  light() { this.tone(440, 440, .16, .2, 'square'); }
  go() { this.tone(880, 880, .45, .22, 'square'); }
  // Consecutive apexes climb a pentatonic scale.
  cone(streak) {
    const scale = [0, 2, 4, 7, 9], n = streak - 1, f = 523 * 2 ** ((scale[n % 5] + 12 * Math.min(2, Math.floor(n / 5))) / 12);
    this.tone(f, f, .16, .24); this.tone(f * 1.5, f * 1.5, .3, .2, 'triangle', .07);
  }
  charge(tier) { const f = 300 + tier * 160; this.tone(f, f * 1.5, .1, .12, 'square'); }
  boost(tier) { this.whoosh(tier); this.tone(160 + tier * 40, 420 + tier * 130, .3, .14, 'sawtooth'); }
  land() { this.tone(130, 50, .16, .35, 'sine'); }
  medal(good) { (good ? [523, 659, 784, 1047] : [392, 523]).forEach((f, i) => this.tone(f, f, .35, .2, 'triangle', i * .11)); }
}

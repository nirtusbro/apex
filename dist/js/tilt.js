// Steering by leaning the phone. Reads how far the right edge of the screen dips below level, which
// works the same whether the phone is held upright like a wheel or lying back in the lap.
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const TILT = {min: 12, max: 40, usual: 25};   // degrees of lean for full steering
const DEAD = 2;     // degrees either side of straight ahead that do nothing
const OFF = 15;     // the most that straight ahead may differ from level, so one bad start cannot spoil a run
const WAIT = 1000;  // ms to wait for a first reading

// beta and gamma are from a deviceorientation event, turn is the angle of the page on the phone. All in degrees.
export function leanOf(beta, gamma, turn) {
  const b = beta * RAD, g = gamma * RAD, a = turn * RAD;
  return Math.asin(clamp(Math.cos(b) * Math.sin(g) * Math.cos(a) + Math.sin(b) * Math.sin(a), -1, 1)) / RAD;
}
// -1 is full left and 1 is full right.
export const steerOf = (lean, full) => Math.sign(lean) * clamp((Math.abs(lean) - DEAD) / (full - DEAD), 0, 1);

export class Tilt {
  constructor(view) {
    this.view = view; this.full = TILT.usual;
    this.lean = null; this.centre = 0;
    this.forget();
    this.read = e => {
      if (e.beta == null || e.gamma == null) return;   // what a device with no sensor sends
      this.lean = leanOf(e.beta, e.gamma, view.screen?.orientation?.angle ?? view.orientation ?? 0);
      this.woke?.();
    };
  }
  // Call from a tap, the only time an iPhone will ask for motion access. Gives 'ok', 'blocked' or 'silent'.
  async start() {
    if (this.lean !== null) return 'ok';
    const sensor = this.view.DeviceOrientationEvent;
    try { if (sensor.requestPermission && await sensor.requestPermission() !== 'granted') return 'blocked'; }
    catch { return 'blocked'; }
    this.view.addEventListener('deviceorientation', this.read);
    await new Promise(done => { this.woke = done; this.view.setTimeout(done, WAIT); });
    return this.lean === null ? 'silent' : 'ok';
  }
  stop() { this.view.removeEventListener('deviceorientation', this.read); this.lean = null; }
  // Straight ahead is the average lean while the start lights are on.
  forget() { this.sum = this.count = 0; }
  settle() { if (this.lean !== null) { this.sum += this.lean; this.count++; } }
  level() { if (this.count) this.centre = clamp(this.sum / this.count, -OFF, OFF); this.forget(); }
  steer() { return this.lean === null ? 0 : steerOf(this.lean - this.centre, this.full); }
}

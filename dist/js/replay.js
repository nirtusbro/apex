// A lap as a tape of what the driver did on every physics tick. Driving the tape through physics.js again gives the
// same lap, which is how the leaderboard server in server/ checks a time without trusting the browser.
import {Run, tick} from './physics.js';

// Laps only compare under the same driving model. Raise this whenever a change to physics.js or to this file alters
// what a tape comes to. The leaderboards then start again. test.mjs fails until it is done.
export const RULES = 1;
// Steering and pedals are kept in hundredths. No lap takes five minutes.
const UNIT = 100, LONGEST = Math.round(300 / tick);

// Round an input so that the tape holds exactly what the physics was given.
export const snap = v => Math.round(Math.max(-1, Math.min(1, v)) * UNIT) / UNIT || 0;

export class Tape {
  steps = [];      // [ticks, steer, pedals, slide] one after another, for each stretch where nothing changed
  start = null;    // the launch boost: [tick it came on, grade]
  launch(at, grade) { this.start = [at, grade]; }
  add({x, z, slide}) {
    const s = this.steps, n = s.length, a = Math.round(x * UNIT), b = Math.round(z * UNIT), c = slide ? 1 : 0;
    if (n && s[n - 3] === a && s[n - 2] === b && s[n - 1] === c) s[n - 4]++;
    else s.push(1, a, b, c);
  }
  get log() { return {launch: this.start, steps: this.steps}; }
}

// How many ticks a tape lasts. Throws if it is not a tape, so nothing odd ever reaches the physics.
export function check(log) {
  const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, bad = () => { throw Error('Not a lap'); };
  const {launch = null, steps} = log ?? {};
  if (!Array.isArray(steps) || !steps.length || steps.length % 4 || steps.length > 4 * LONGEST) bad();
  let ticks = 0;
  for (let i = 0; i < steps.length; i += 4) {
    if (!whole(steps[i], 1, LONGEST) || !whole(steps[i + 1], -UNIT, UNIT) || !whole(steps[i + 2], -UNIT, UNIT) || !whole(steps[i + 3], 0, 1)) bad();
    ticks += steps[i];
  }
  if (ticks > LONGEST) bad();
  if (launch !== null) {
    if (!Array.isArray(launch) || launch.length !== 2 || !whole(launch[0], 0, LONGEST) || !whole(launch[1], 1, 2)) bad();
    // Before the lights the timing is the browser's word. After them it is on the tape: the same windows as main.js.
    const late = launch[0] * tick;
    if (launch[0] && (late >= .34 || launch[1] !== (late <= .16 ? 2 : 1))) bad();
  }
  return ticks;
}

// Drive a tape and return the finished run. Throws if the car never reaches the line.
// Browsers may differ in the last digit of their arithmetic, so the car gets a few ticks more than the tape has.
export function replay(course, log, grace = 60) {
  check(log);
  const {steps} = log, [at, grade] = log.launch ?? [-1], run = new Run(course);
  const step = input => { if (run.ticks === at) run.launch(grade); run.step(input); run.events.length = 0; };
  let input;
  for (let i = 0; i < steps.length && !run.finished; i += 4) {
    input = {x: steps[i + 1] / UNIT, z: steps[i + 2] / UNIT, slide: !!steps[i + 3]};
    for (let n = steps[i]; n-- && !run.finished;) step(input);
  }
  while (grace-- && !run.finished) step(input);
  if (!run.finished) throw Error('The car does not reach the line');
  return run;
}

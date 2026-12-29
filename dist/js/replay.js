// A lap as a tape of what the driver did on every physics tick. Driving the tape through physics.js again gives the
// same lap, which is how the leaderboard server in server/ checks a time without trusting the browser.
import {Run, tick, CONE_REACH} from './physics.js';
import {angle, clamp} from './course.js';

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
  const reel = new Reel(course, log), {run} = reel;
  for (let left = reel.ticks + grace; left-- && !run.finished;) { reel.step(); run.events.length = 0; }
  if (!run.finished) throw Error('The car does not reach the line');
  return run;
}

// Drives a tape one tick at a time, to check it or to watch it. Beyond its end the last input stays as it was.
export class Reel {
  input = {x: 0, z: 0, slide: false};
  constructor(course, log) {
    this.ticks = check(log); this.run = new Run(course);
    this.steps = log.steps; [this.at, this.grade] = log.launch ?? [-1]; this.next = this.left = 0;
  }
  step() {
    const {run, steps, next: i} = this;
    if (!this.left && i < steps.length) {
      this.left = steps[i]; this.next += 4;
      this.input = {x: steps[i + 1] / UNIT, z: steps[i + 2] / UNIT, slide: !!steps[i + 3]};
    }
    this.left--;
    if (run.ticks === this.at) { run.launch(this.grade); run.emit('launch', {grade: this.grade}); }
    run.step(this.input);
  }
}

// Shows a lap that has no tape from the frames of its ghost: where the car was, twenty times a second. How it moves follows
// from that. Its boosts and the walls it hit were never written down, so they are missing.
const GAP = 6, FPS = 1 / (GAP * tick);   // physics.js keeps a frame every six ticks
export class Film {
  input = {x: 0, z: 1, slide: false};
  constructor(course, lap) { this.run = new Run(course); this.lap = lap; }
  step() {
    const {run, lap: {frames, splits = [], cones = '', ms}} = this, {corners} = run.course, end = ms / 1000;
    // The lap ends a few ticks after its last frame, so the car goes on the way it was going.
    const f = run.ticks++ / GAP, j = Math.min(Math.floor(f), frames.length - 2), u = f - j, a = frames[j], b = frames[j + 1];
    const turn = angle(b[2] - a[2]), ease = .15;
    run.x = a[0] + (b[0] - a[0]) * u; run.z = a[1] + (b[1] - a[1]) * u; run.y = a[3] + (b[3] - a[3]) * u; run.h = angle(a[2] + turn * u);
    run.vx += ((b[0] - a[0]) * FPS - run.vx) * ease; run.vz += ((b[1] - a[1]) * FPS - run.vz) * ease; run.vy = (b[3] - a[3]) * FPS;
    run.steer += (clamp(-turn * FPS / 2.55, -1, 1) - run.steer) * ease;
    const sin = Math.sin(run.h), cos = Math.cos(run.h);
    run.speed = Math.hypot(run.vx, run.vz);
    run.slip = run.speed > 1.5 ? Math.atan2(Math.abs(run.vz * sin - run.vx * cos), Math.max(run.vx * sin + run.vz * cos, .01)) : 0;
    run.locate(); run.air = run.y > run.course.ground(run.d) + .08;
    run.time = Math.min(run.ticks * tick, end); run.finished = run.time >= end;
    for (let i; (i = run.next) < corners.length; run.next++) {
      const c = corners[i], hit = cones[i] === '1', past = run.time * 1000 >= (splits[i] ?? Infinity);
      if (hit && !run.cones[i] && (past || Math.hypot(c.x - run.x, c.z - run.z) < CONE_REACH)) {
        run.cones[i] = 1; run.emit('cone', {index: i, streak: ++run.streak, vx: run.vx, vz: run.vz});
      }
      if (!past) break;
      if (!hit) { run.streak = 0; run.emit('miss', {index: i}); }
      run.splits.push(splits[i]); run.emit('split', {index: i});
    }
  }
}

// A saved best lap, ready to watch: `step` moves its `run` on by one tick. The tape is the better of the two, as long as it
// still comes to the same time in this browser. Nothing if there is neither.
export function playback(course, lap) {
  if (lap?.log && lap.rules === RULES) try { if (Math.round(replay(course, lap.log).time * 1000) === lap.ms) return new Reel(course, lap.log); } catch {}
  return lap?.frames?.length > 1 ? new Film(course, lap) : null;
}

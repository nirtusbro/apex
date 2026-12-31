// Drives the day's circuit through the real physics to set fair medal times and pace ghosts.
import {angle, clamp, random, MEDALS} from './course.js';
import {Run} from './physics.js';

const ease = t => t * t * (3 - 2 * t);
const range = (r, lo, hi) => lo + r() * (hi - lo);

// One approach to one corner: where to aim, how hard to brake, whether and when to slide.
export function randomPlan(r, corner) {
  return {wide: range(r, -.6, 3), apex: range(r, 1.8, 4.6), exit: range(r, -.5, 3), look: range(r, .2, .46), gain: range(r, .8, 2.4),
    damp: range(r, .04, .35), pace: range(r, 2.8, 5.6), brake: range(r, .1, .6), late: range(r, 0, .55),
    drift: corner.turn > .8 && r() < .6, early: range(r, -.15, .5), release: range(r, .05, .8)};
}

// Steering decision for the current state. `memo` carries the slide between calls.
export function decide(run, plan, i, memo) {
  const {course} = run, c = course.corners[i], prev = course.corners[i - 1];
  const from = prev ? prev.to : run.d < 0 ? run.d : 0;
  if (memo.i !== i) Object.assign(memo, {i, d: run.d, side: run.side, slid: false, on: false});
  const {wide, exit} = plan, apex = plan.apex + course.extra;
  const target = d => {
    if (!c) return 0;
    const turnIn = Math.max(memo.d + .5, c.from - 1);
    if (d < turnIn) return memo.side + (-c.side * wide - memo.side) * ease(clamp((d - memo.d) / Math.max(1, turnIn - memo.d), 0, 1));
    if (d < c.d) return -c.side * wide + c.side * (wide + apex) * ease(clamp((d - turnIn) / Math.max(.5, c.d - turnIn), 0, 1));
    return c.side * apex - c.side * (apex + exit) * ease(clamp((d - c.d) / (c.to - c.d + 3), 0, 1));
  };
  const d = run.d + plan.look * Math.max(run.speed, 5) + 1.2, p = course.at(d, target(d));
  const aim = Math.atan2(p.x - run.x, p.z - run.z), travel = run.speed > 2 ? Math.atan2(run.vx, run.vz) : run.h;
  // Steer by where momentum points. The nose has to lead it.
  const error = angle(aim - travel) * plan.gain + angle(aim - run.h) * .7 - run.w * plan.damp;
  let z = 1;
  if (c) {
    const until = c.from - run.d, safe = Math.sqrt(c.r + 2.2) * plan.pace;
    if (until < run.speed * plan.brake && run.d < c.d && run.speed > safe) z = c.turn > 1 ? -1 : 0;
    if (plan.drift && !memo.slid && until < run.speed * plan.early && run.speed > 5) memo.on = memo.slid = true;
    if (memo.on && (Math.abs(angle(course.at(c.to + 2).a - run.h)) < plan.release || run.d > c.to + 4)) memo.on = false;
  }
  return {x: clamp(-error * 2, -1, 1), z, slide: memo.on};
}

const fork = run => Object.assign(Object.create(Run.prototype), run,
  {cones: [...run.cones], splits: [...run.splits], frames: [...run.frames], events: []});

// Search corner by corner, keeping the few most promising states. Yields so a page can
// spread the work over idle frames.
export function* search(course, {tries = 80, keep = 6, drift = true, lure = .15} = {}) {
  const r = random(course.day * 77 + 5), start = new Run(course), {corners} = course;
  start.launch(2);
  let beam = [{run: start, memo: {}}];
  for (let i = 0; i <= corners.length; i++) {
    const c = corners[i], next = corners[i + 1];
    const stop = c ? (next ? c.to + Math.min(2.5, (next.from - c.to) * .5) : c.to + 2) : course.length, found = [];
    for (let t = 0; t < (c ? tries : 8); t++) {
      const from = beam[t % beam.length], run = fork(from.run), memo = {...from.memo};
      const plan = randomPlan(r, c || corners[0]);
      if (!drift) plan.drift = false;
      const limit = run.time + 9;
      while (!run.finished && (c ? run.d < stop : true) && run.time < limit) { run.step(decide(run, plan, i, memo)); run.events.length = 0; }
      if (!run.finished && run.d < stop) continue;
      // Exit speed along the road is worth time on what follows.
      const a = course.at(run.d).a, forward = run.vx * Math.sin(a) + run.vz * Math.cos(a), nose = Math.cos(angle(run.h - a));
      found.push({run, memo, plan, score: run.time - (run.finished ? 0 : forward * .055 + nose * .15 + (run.boost ? run.boost * .25 : 0) + (run.cones[i] ? lure : 0))});
      yield;
    }
    found.sort((a, b) => a.score - b.score);
    beam = [];
    for (const f of found) {
      if (beam.length === keep) break;
      if (beam.every(b => Math.abs(b.run.side - f.run.side) > .25 || Math.abs(b.run.speed - f.run.speed) > .6)) beam.push(f);
    }
    if (!beam.length) return null;
  }
  return beam[0].run;
}
export function bestLap(course, options) {
  const it = search(course, options);
  for (;;) { const s = it.next(); if (s.done) return s.value; }
}

// The Apex medal is the lap of a strong player, and the others allow this much more time.
const PACE = [1, 1.06, 1.2, 1.4];
// The bot drives carefully. On the daily tracks strong players need about this much of its time.
const STRONG = .81;
// `run` is the bot's lap. The maps have the lap of a strong player written down, as `quick`.
export function medalsFrom(run, {quick = run.time * STRONG} = {}) {
  return MEDALS.map((m, i) => {
    // Rounded up to a tenth, and not up another one because of a floating-point crumb.
    const ms = Math.ceil(quick * PACE[i] * 10 - 1e-6) * 100, rate = ms / (run.time * 1000);
    return {...m, ms, rate, frames: run.frames, splits: run.splits.map(s => Math.round(s * rate))};
  });
}

// A fallible keyboard driver: on/off keys, a few decisions a second, late reactions.
export function human(course, {delay = .16, every = 9, plan = {}, seed = 1, drift = false} = {}) {
  const r = random(seed), run = new Run(course), memo = {}, queue = [];
  let input = {x: 0, z: 1, slide: false}, i = -1, p;
  while (!run.finished && run.time < 90) {
    if (run.next !== i) {
      i = run.next; const c = course.corners[i];
      p = {wide: range(r, .6, 1.8), apex: range(r, 1.9, 2.7), exit: 1.2, look: .42, gain: 1.4, damp: .2, pace: range(r, 3.7, 4.7), brake: range(r, .3, .5),
        drift: drift && c?.turn > 1, early: range(r, .1, .35), release: range(r, .2, .6), ...plan};
    }
    if (run.ticks % every === 0) {
      // People act on where the truck is about to be.
      const seen = fork(run);
      for (let k = 0; k < delay * 120 * (.75 + r() * .4) && !seen.finished; k++) seen.step(input);
      const a = decide(seen, p, i, memo);
      a.x = Math.abs(a.x) > .3 + r() * .15 ? Math.sign(a.x) : 0;
      queue.push([run.time + delay, a]);
    }
    while (queue.length && queue[0][0] <= run.time) input = queue.shift()[1];
    run.step(input); run.events.length = 0;
  }
  return run;
}

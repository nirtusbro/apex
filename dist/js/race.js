// Racing against other people. Each browser drives its own car through physics.js and tells the others where it is.
// Between two messages the others are drawn, and bumped into, where they should be by now.
import {Run, tick, CHARGE} from './physics.js';
import {START_D, angle, clamp} from './course.js';

// A car is two round bumpers, one at each end. Together they are as long and as wide as the toys.
const BUMPER = .42, HALF = .39, REACH = 2 * (BUMPER + HALF), TALL = .7;
const BOUNCE = .35, SPIN = .5;               // how lively a bump is, and how much one off the middle turns the car
const AHEAD = .35, STALE = .8;               // seconds to look ahead of the last message, and until a silent car is no longer solid
const EASE = 11, JUMP = 4;                   // how fast a wrong guess is put right, and from how far off it is not worth easing

// Two columns, each car a little behind the one beside it.
export function slotOf(course, slot) {
  const d = START_D - 1.2 * slot, p = course.at(d, slot % 2 ? 1.25 : -1.25);
  return {d, x: p.x, z: p.z, h: p.a};
}

// Points for a drift contest: for road covered sideways, more at speed, and up to three times as much in a long slide. A slide worth
// less than LEAST is only a twitch.
const STYLE = 20, BRISK = 8, LONG = 1.5, LEAST = 35;

// The player's own car in a race: several laps, a place on the grid, and the settings of the room. `limit` is the length in
// seconds of the modes that go by the clock.
export class Racer extends Run {
  constructor(course, {slot = 0, laps = 1, limit = Infinity, rules = {}} = {}) {
    super(course);
    const from = slotOf(course, slot);
    Object.assign(this, from, {rules, laps, limit, lap: 1, began: 0, best: null, score: 0, pot: 0, held: 0, far: 0, others: [], lastBump: -1, index: course.path.length + Math.round(from.d / course.step)});
    this.markers();
  }
  // With the markers off, every one counts as clipped already: nothing to hit, and nothing to miss.
  markers() { this.cones = this.course.corners.map(() => this.rules.apexes === false ? 1 : 0); }
  // What the others need to know to tell who is ahead, where that is not the place on the track.
  get mark() { return this.rules.mode === 'attack' ? this.best ?? 0 : this.score; }
  get progress() { return (this.lap - 1) * this.course.length + this.d; }
  step(input) {
    if (this.finished) return;
    const heard = this.events.length;
    super.step(input);
    if (this.rules.boost === false) this.charge = 0;
    if (this.rules.mode === 'drift') this.slide(this.events.slice(heard).some(e => e.type === 'wall'));
    if (this.finished) this.line();
    if (this.rules.bumps && !this.finished) this.bump();
    // A drift contest stops on the second, wherever the car is.
    if (this.rules.mode === 'drift' && !this.finished && this.time >= this.limit) { this.bank(); this.finished = true; }
  }
  // The slide in progress is only worth something once it is over. Only road the car has not been on yet counts, so there is
  // little to gain from going round in circles.
  slide(crashed) {
    const fresh = clamp(this.progress - this.far, 0, 1); this.far = Math.max(this.far, this.progress);
    if (crashed) { if (this.pot >= LEAST) this.emit('spill', {points: Math.round(this.pot)}); this.pot = this.held = 0; }
    else if (!this.drifting) this.bank();
    else if (!this.air && fresh) {
      const {a} = this.course.path[this.index], along = this.vx * Math.sin(a) + this.vz * Math.cos(a), good = clamp((this.slip - .28) / .4, 0, 1) * clamp(along / BRISK, 0, 1.5) ** 2;
      if (good) { this.held += tick; this.pot += STYLE * good * Math.min(3, 1 + this.held / LONG) * fresh; }
    }
  }
  bank() {
    const points = Math.round(this.pot);
    this.pot = this.held = 0;
    if (points >= LEAST) { this.score += points; this.emit('bank', {points}); }
  }
  // Across the line. The clock goes on into the next lap.
  line() {
    const ms = Math.round((this.time - this.began) * 1000), at = Math.round(this.time * 1000), {mode = 'race'} = this.rules, first = this.best === null || ms < this.best;
    this.best = Math.min(this.best ?? ms, ms);
    // A knockout goes on until the server says who is left.
    if (mode === 'race' ? this.lap >= this.laps : mode === 'attack' && this.time >= this.limit) return;
    this.began = this.time; this.time = this.ticks * tick;
    this.finished = false; this.lap++; this.d -= this.course.length; this.next = 0; this.splits = [];
    this.markers(); this.emit('lap', {lap: this.lap, ms, at, first});
  }
  // Everyone works out bumps for their own car only. The other half of it happens in the other browser.
  bump() {
    for (const o of this.others) {
      o.at(this.time);
      if (!o.solid || Math.abs(o.y - this.y) > TALL || (o.x - this.x) ** 2 + (o.z - this.z) ** 2 > REACH ** 2) continue;
      const sin = Math.sin(this.h), cos = Math.cos(this.h), sinO = Math.sin(o.h), cosO = Math.cos(o.h);
      let deep = 0, nx, nz, end;
      for (const a of [HALF, -HALF]) for (const b of [HALF, -HALF]) {
        const x = this.x + sin * a - o.x - sinO * b, z = this.z + cos * a - o.z - cosO * b, far = Math.hypot(x, z);
        if (2 * BUMPER - far <= deep) continue;
        deep = 2 * BUMPER - far; end = a;
        // Two cars in exactly the same spot part sideways.
        [nx, nz] = far > 1e-4 ? [x / far, z / far] : [cos, -sin];
      }
      if (!deep) continue;
      const push = Math.min(.04, deep * .3);
      this.x += nx * push; this.z += nz * push;
      const into = -((this.vx - o.vx) * nx + (this.vz - o.vz) * nz);
      if (into <= 0) continue;
      const share = into * (1 + BOUNCE) / 2;
      this.vx += nx * share; this.vz += nz * share;
      // How far the push is from going through the middle of the car.
      this.w += clamp(end * (cos * nx - sin * nz) * share * SPIN, -2.5, 2.5);
      o.knock(-nx * share, -nz * share);
      if (into > .8 && this.time - this.lastBump > .2) this.emit('bump', {force: into, x: (this.x + o.x) / 2, z: (this.z + o.z) / 2});
      if (into > .8) this.lastBump = this.time;
    }
  }
}

// A position as it travels: numbers of four bytes each. The server fills in the first, whose it is.
const FIELDS = 14;
export const BYTES = FIELDS * 4;
const AIR = 1, SLIDE = 2, FAST = 4, DONE = 8, TIER = 16;
export const pack = run => new Float32Array([0, run.time, run.x, run.y, run.z, run.h, run.vx, run.vy, run.vz, run.w, run.steer, run.progress, run.mark,
  (run.air ? AIR : 0) + (run.drifting ? SLIDE : 0) + (run.boost ? FAST : 0) + (run.finished ? DONE : 0) + run.tier * TIER]).buffer;
export function unpack(buffer) {
  if (buffer?.byteLength !== BYTES) return null;
  const f = new Float32Array(buffer);
  if (!f.every(v => Number.isFinite(v) && Math.abs(v) < 1e6)) return null;
  const [seat, t, x, y, z, h, vx, vy, vz, w, steer, d, mark, flags] = f;
  return {seat, t, x, y, z, h, vx, vy, vz, w, steer, d, mark, air: !!(flags & AIR), drifting: !!(flags & SLIDE), boost: !!(flags & FAST), done: !!(flags & DONE), tier: Math.min(CHARGE.length, flags >> 4)};
}

// Someone else's car. Every browser counts from the same green light, so a message says where the car was at a time
// that means the same here, and `at` works out where that puts it at another.
export class Rival {
  constructor(course, slot) {
    const {d, x, z, h} = slotOf(course, slot);
    this.course = course; this.t = 0; this.heard = null; this.off = {x: 0, z: 0, h: 0, t: 0}; this.hit = null; this.gone = false;
    this.last = {t: 0, x, y: 0, z, h, vx: 0, vy: 0, vz: 0, w: 0, steer: 0, d, mark: 0, ax: 0, az: 0, air: false, drifting: false, boost: false, done: false, tier: 0};
    this.at(0);
  }
  get done() { return this.last.done; }
  get mark() { return this.last.mark; }
  // On the grid nobody has said anything yet, and is still there.
  get solid() { return !this.done && !this.gone && this.t - (this.heard ?? this.t) < STALE; }
  guess(t) {
    const p = this.last, age = clamp(t - p.t, 0, AHEAD), bend = Math.min(age, .2) ** 2 / 2, since = this.hit ? clamp(t - this.hit.t, 0, AHEAD) : 0;
    return {x: p.x + p.vx * age + p.ax * bend + (this.hit?.vx ?? 0) * since, z: p.z + p.vz * age + p.az * bend + (this.hit?.vz ?? 0) * since, h: p.h + p.w * age, age};
  }
  at(t) {
    const p = this.last, g = this.guess(t), left = Math.exp(-EASE * Math.max(0, t - this.off.t)), length = this.course.length;
    this.t = t; this.x = g.x + this.off.x * left; this.z = g.z + this.off.z * left; this.h = angle(g.h + this.off.h * left);
    const turn = Math.min(g.age, .2);
    this.vx = p.vx + p.ax * turn + (this.hit?.vx ?? 0); this.vz = p.vz + p.az * turn + (this.hit?.vz ?? 0); this.vy = p.vy;
    this.speed = Math.hypot(this.vx, this.vz); this.progress = p.d + this.speed * g.age;
    const floor = this.course.ground((this.progress % length + length) % length);
    this.y = p.air ? Math.max(floor, p.y + p.vy * g.age - 10 * g.age * g.age) : floor;
    const sin = Math.sin(this.h), cos = Math.cos(this.h);
    this.slip = this.speed > 1.5 ? Math.atan2(Math.abs(this.vz * sin - this.vx * cos), Math.max(this.vx * sin + this.vz * cos, .01)) : 0;
    this.steer = p.steer; this.air = p.air; this.drifting = p.drifting; this.boost = p.boost; this.tier = p.tier;
    return this;
  }
  take(p) {
    const old = this.last, dt = p.t - old.t;
    // Before the first message `old` is only the grid, at time 0.
    if (this.heard !== null && dt <= 0) return;
    const {x, z, h, t} = this, turn = (now, then) => this.heard !== null && dt < .3 ? clamp((now - then) / dt, -25, 25) : 0;
    this.last = {...p, ax: turn(p.vx, old.vx), az: turn(p.vz, old.vz)}; this.heard = p.t;
    // By now the other browser has felt the bump too, and says so itself.
    if (this.hit && p.t > this.hit.t + .05) this.hit = null;
    // Go on from where the car is seen, and ease over to where it turns out to be.
    const g = this.guess(t), dx = x - g.x, dz = z - g.z;
    this.off = Math.hypot(dx, dz) < JUMP ? {x: dx, z: dz, h: angle(h - g.h), t} : {x: 0, z: 0, h: 0, t};
  }
  // Until its driver says otherwise, a car that was hit moves off with its share of the bump.
  knock(vx, vz) {
    const {x, z, h, t} = this;
    this.hit = {t, vx: (this.hit?.vx ?? 0) + vx, vz: (this.hit?.vz ?? 0) + vz};
    const g = this.guess(t); this.off = {x: x - g.x, z: z - g.z, h: angle(h - g.h), t};
    this.vx += vx; this.vz += vz;
  }
}

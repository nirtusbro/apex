// Fixed-step driving model. Same behaviour as the starter kit's rolling-sphere truck:
// the engine pushes along the heading and momentum catches up later, so every corner is a slide.
// Constants were measured from the kit's Crashcat setup, then given a grip / drift split.
import {angle, clamp, START_D} from './course.js';

export const tick = 1 / 120;
export const TOP_SPEED = 16.6;
export const CHARGE = [.2, .5, .95];         // seconds of good slide for each boost tier
export const CONE_REACH = 1.12;
const BOOST_TIME = [.45, .85, 1.3], BOOST_KICK = [1.6, 2.6, 3.6], SNAP = [.45, .65, .85], CONE_KICK = 2.2;
const GRAVITY = 20, BODY = .48;
const THRUST = 14.3, DRAG = 1.21, GRIP = 2.7, SLIDE_GRIP = 1.3;

export class Run {
  constructor(course) {
    const p = course.at(START_D);
    Object.assign(this, {
      course, time: 0, ticks: 0, x: p.x, z: p.z, y: 0, h: p.a, vx: 0, vz: 0, vy: 0, w: 0, power: 0,
      d: START_D, side: 0, index: course.path.length + Math.round(START_D / course.step),
      steer: 0, speed: 0, slip: 0, drifting: false, charge: 0, boost: 0, air: false, grass: false,
      cones: course.corners.map(() => 0), next: 0, streak: 0, splits: [], hits: 0,
      frames: [], events: [], lastHit: -1, finished: false});
  }
  // 2 = perfect start, 1 = good start.
  launch(grade) {
    this.boost = Math.max(this.boost, grade === 2 ? .7 : .3);
    this.power = grade === 2 ? 1.1 : .5;
    this.push(grade === 2 ? 4 : 1.5);
  }
  push(amount) { this.vx += Math.sin(this.h) * amount; this.vz += Math.cos(this.h) * amount; }
  emit(type, data = {}) { this.events.push({type, ...data}); }
  get tier() { return CHARGE.filter(c => this.charge >= c).length; }

  // Locate the truck on the circuit: the nearest point of the path, and how far beyond it the truck is.
  locate() {
    const {path, step, length} = this.course, n = path.length;
    let near = Infinity, index = this.index;
    for (let j = -6; j <= 6; j++) {
      const i = (this.index + j + n) % n, p = path[i], q = (p.x - this.x) ** 2 + (p.z - this.z) ** 2;
      if (q < near) { near = q; index = i; }
    }
    this.index = index;
    const p = path[index], along = (this.x - p.x) * Math.sin(p.a) + (this.z - p.z) * Math.cos(p.a);
    this.side = -(this.x - p.x) * Math.cos(p.a) + (this.z - p.z) * Math.sin(p.a);
    const raw = index * step + along / Math.max(.2, 1 + p.k * this.side);
    this.d += ((raw - this.d + length / 2) % length + length) % length - length / 2;
    this.grass = Math.abs(this.side) > this.course.kerb;
    return {p, along};
  }

  step({x, z, slide}) {
    if (this.finished) return;
    const dt = tick, {course} = this, {length, corners} = course;
    let sin = Math.sin(this.h), cos = Math.cos(this.h);
    let vf = this.vx * sin + this.vz * cos;
    this.speed = Math.hypot(this.vx, this.vz);

    // Throttle builds and falls like the kit's; the brake also bites on momentum.
    const braking = z < 0 && vf > .5;
    if (braking) this.power += -this.power * 8 * dt;
    else this.power += ((z > 0 ? 1.5 * z : z / 2) - this.power) * (z < 0 ? 2 : 1.5) * dt;
    this.power *= 1 - .1 * dt;

    this.drifting = !!slide && (this.drifting ? vf > 2.5 : vf > 4.5);
    this.steer += (x - this.steer) * Math.min(1, dt * 14);
    if (!this.air) {
      const bite = clamp(Math.max(this.speed / 7, Math.abs(this.power) * .5), .2, 1);
      const want = -x * bite * (this.drifting ? 3.5 : 2.55) * (vf < -.4 ? -1 : 1);
      this.w += (want - this.w) * Math.min(1, dt * (this.drifting ? 7 : 6.5));
    }
    this.h = angle(this.h + this.w * dt);

    sin = Math.sin(this.h); cos = Math.cos(this.h);
    vf = this.vx * sin + this.vz * cos;
    let vl = -this.vx * cos + this.vz * sin;
    this.slip = this.speed > 1.5 ? Math.atan2(Math.abs(vl), Math.max(vf, .01)) : 0;
    this.boost = Math.max(0, this.boost - dt);
    if (!this.air) {
      const g = this.grass;
      vf += (this.power * THRUST * (g ? .75 : 1) + (this.boost ? 8 : 0) - vf * (DRAG + (g ? 1.7 : 0) + (braking ? 1.9 : 0))) * dt;
      vl -= vl * (this.drifting ? SLIDE_GRIP : GRIP) * (g ? .8 : 1) * dt;
    }
    this.vx = vf * sin - vl * cos; this.vz = vf * cos + vl * sin;

    // Hold a real slide to charge, let go to spend it.
    if (this.drifting) {
      const before = this.tier;
      if (!this.air) this.charge += dt * clamp((this.slip - .28) / .4, 0, 1) * clamp(this.speed / 8, 0, 1);
      if (this.tier > before) this.emit('charge', {tier: this.tier});
    } else if (this.charge) {
      const tier = this.tier;
      this.charge = 0;
      if (tier) {
        this.boost = Math.max(this.boost, BOOST_TIME[tier - 1]);
        // Swing momentum round to where the nose points: the release is the aim.
        const total = Math.hypot(vf, vl), snap = SNAP[tier - 1] * clamp(1.6 - this.slip, 0, 1);
        vf += (total - vf) * snap; vl *= 1 - snap;
        this.vx = vf * sin - vl * cos; this.vz = vf * cos + vl * sin;
        this.push(BOOST_KICK[tier - 1]);
        this.emit('boost', {tier});
      }
    }

    this.x += this.vx * dt; this.z += this.vz * dt;

    const before = this.d, {p, along} = this.locate();

    // Barriers take the speed you carry into them and drop any stored boost.
    const limit = course.wall - BODY;
    if (Math.abs(this.side) > limit) {
      const dir = Math.sign(this.side), a = p.a + p.k * along;
      const nx = -Math.cos(a) * dir, nz = Math.sin(a) * dir, over = Math.abs(this.side) - limit;
      this.x -= nx * over; this.z -= nz * over; this.side = dir * limit;
      const into = this.vx * nx + this.vz * nz;
      if (into > 0) {
        this.vx -= nx * into * 1.15; this.vz -= nz * into * 1.15;
        if (into > 1.4) {
          const keep = 1 - Math.min(.5, into * .06);
          this.vx *= keep; this.vz *= keep; this.power *= keep;
          this.charge = this.boost = 0;
          if (this.time - this.lastHit > .25) { this.hits++; this.emit('wall', {force: into, nx, nz}); }
          this.lastHit = this.time;
        }
      }
      const rub = 1 - .8 * dt;
      this.vx *= rub; this.vz *= rub;
      // Ease the nose off the barrier so a mistake never becomes a dead stop.
      const forward = Math.cos(angle(this.h - a)) >= 0 ? a : a + Math.PI, off = angle(forward - this.h);
      if (Math.sin(this.h) * nx + Math.cos(this.h) * nz > 0) this.h = angle(this.h + clamp(off, -1, 1) * 2.2 * dt);
    }

    // Crest: leave the ground when the road falls away faster than gravity.
    const floor = course.ground(this.d);
    if (this.air) {
      this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      if (this.y <= floor) { this.y = floor; this.air = false; this.emit('land', {force: -this.vy, clean: this.slip < .22}); this.vy = 0; }
    } else {
      const rise = (floor - this.y) / dt;
      if (rise < this.vy - GRAVITY * dt - .01 && this.vy > 1.2) {
        this.air = true; this.vy -= GRAVITY * dt; this.y += this.vy * dt; this.emit('jump');
      } else { this.y = floor; this.vy = rise; }
    }

    // Apex cones. Clip one for a nudge of speed.
    this.time = ++this.ticks * dt;
    while (this.next < corners.length) {
      const c = corners[this.next];
      if (!this.cones[this.next] && (c.x - this.x) ** 2 + (c.z - this.z) ** 2 < CONE_REACH ** 2) {
        this.cones[this.next] = 1; this.streak++;
        const v = Math.hypot(this.vx, this.vz) || 1;
        this.vx *= 1 + CONE_KICK / v; this.vz *= 1 + CONE_KICK / v;
        if (this.drifting) this.charge += .15;
        this.emit('cone', {index: this.next, streak: this.streak, vx: this.vx, vz: this.vz});
      }
      if (this.d < Math.max(c.to, c.d + 1.5)) break;
      if (!this.cones[this.next]) { this.streak = 0; this.emit('miss', {index: this.next}); }
      this.splits.push(Math.round(this.time * 1000));
      this.emit('split', {index: this.next});
      this.next++;
    }

    if (this.ticks % 6 === 1) this.frames.push([this.x, this.z, this.h, this.y].map(v => +v.toFixed(3)));
    this.speed = Math.hypot(this.vx, this.vz);
    if (this.d >= length && this.next === corners.length) {
      this.time -= dt * (this.d - length) / Math.max(this.d - before, 1e-6);
      this.finished = true;
    }
  }
}

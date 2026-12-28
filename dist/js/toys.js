// The toy cars, the apex markers and the peg-doll audience.
// Cars are built about 2.8 long and shown at .58, the size of the kit's truck, so the physics still fits them.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, plane, disc, lathe, tube, rbox, outline, extrude, warp, printed} from './shapes.js';

export const CARS = [
  {name: 'Comet', paint: '#f0301f'}, {name: 'Beetle', paint: '#ffc21a'}, {name: 'Vintage racer', paint: '#1f9d57'}, {name: 'Hot rod', paint: '#8a4df0'}];
const REAR = -.657, FRONT = .857, RIDE = .4;

const numbers = {};
const roundel = n => numbers[n] ??= Object.assign(printed(128, 128, ctx => {
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(64, 64, 62, 0, TAU); ctx.fill();
  ctx.fillStyle = '#15171f'; ctx.font = '900 92px Arial'; ctx.textAlign = 'center'; ctx.fillText(n, 64, 97);
}, .3), {});

// Side profile with wheel arches cut out, extruded across the car. `top` runs from nose to tail as [z, y, radius].
function shell(top, width, bevel, bend, rear = .38, front = .38) {
  const arch = (z, r) => Array.from({length: 11}, (_, i) => { const a = PI + .22 - i / 10 * (PI + .44); return [z + Math.cos(a) * r, .3 + Math.sin(a) * r]; });
  const nose = top[0][0], tail = top.at(-1)[0];
  return across([[tail, .24, .05], ...arch(REAR, rear), ...arch(FRONT, front), [nose, .24, .05], ...top], width, bevel, bend);
}
function across(points, width, bevel, bend) {
  // Add points along long edges so the shape can be curved in plan.
  const raw = outline(points).getPoints(6), fine = [];
  raw.forEach((p, i) => {
    const q = raw[(i + 1) % raw.length], n = Math.max(1, Math.ceil(p.distanceTo(q) / .14));
    if (p.distanceTo(q) > 1e-4) for (let j = 0; j < n; j++) fine.push(p.clone().lerp(q, j / n));
  });
  const geo = extrude(new T.Shape(fine), width, bevel, .6, 4).rotateY(-PI / 2);
  return bend ? warp(geo, bend, .65) : geo;
}
// A painted stripe that follows the top of a profile.
function stripe(points, width, lift = .014) {
  const line = outline([...points, [points.at(-1)[0], -3], [points[0][0], -3]]).getPoints(8).filter(p => p.y > 0), pos = [], ids = [];
  line.forEach((p, i) => { pos.push(-width / 2, p.y + lift, p.x, width / 2, p.y + lift, p.x); if (i) ids.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ids); g.computeVertexNormals(); return g;
}

function wheel(r, w, hub, tyre = 0x1b1c22) {
  const m = new Model(), h = w / 2, e = .05;
  m.add('satin', lathe([[r * .55, -h], [r - e, -h], [r, -h + e], [r, h - e], [r - e, h], [r * .55, h]], 28), tyre, [0, 0, 0], [0, 0, PI / 2]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; m.add('satin', rbox(w * .98, .03, .05, .01, 1), tyre, [0, Math.cos(a) * r, Math.sin(a) * r], [a, 0, 0]); }
  m.add('gloss', cyl(r * .6, r * .6, w * .8, 20), hub, [0, 0, 0], [0, 0, PI / 2]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.add('metal', rbox(.03, r * .5, .07, .012, 1), 0xf2f4f8, [s * w * .42, Math.cos(a) * r * .28, Math.sin(a) * r * .28], [a, 0, 0]); }
    m.add('metal', ball(r * .16, 10), 0xffffff, [s * w * .42, 0, 0]);
  }
  return m;
}
// The clockwork key. It turns while the car moves.
function windKey() {
  const m = new Model(), brass = 0xf0c25a;
  m.add('metal', cyl(.045, .045, .34, 12), brass, [0, .17, 0]);
  m.add('metal', cyl(.08, .09, .07, 14), brass, [0, .32, 0]);
  for (const s of [-1, 1]) m.add('metal', ring(.13, .045, 20), brass, [s * .16, .46, 0], [0, 0, 0], [1, 1, .9]);
  return m.group('key');
}
const lamps = (m, x, y, z, r = .11) => { for (const s of [-1, 1]) { m.add('metal', cyl(r * 1.2, r * 1.2, .06, 18), 0xe8ebf2, [s * x, y, z], [PI / 2, 0, 0]); m.add('gloss', ball(r, 14), 0xfff3c4, [s * x, y, z + .03], [0, 0, 0], [1, 1, .45]); } };
const tails = (m, x, y, z) => { for (const s of [-1, 1]) m.add('gloss', rbox(.2, .1, .05, .025), 0xd1121f, [s * x, y, z]); };
const bumper = (m, z, w, y = .34) => m.add('metal', rbox(w, .11, .12, .05), 0xe9ecf2, [0, y, z]);
const chassis = (m, w = .8) => m.add('satin', rbox(w, .22, 2.3, .06), 0x23252d, [0, .28, .05]);

function comet(paint) {
  const m = new Model(), bend = v => { v.x *= 1 - .13 * Math.max(0, Math.abs(v.z - .1) - .55) ** 2 * 1.6; };
  const top = [[1.42, .5, .12], [1.16, .69, .2], [.3, .82, .2], [-.95, .88, .2], [-1.34, .84, .1]];
  chassis(m);
  m.add('gloss', shell(top, 1.42, .11, bend), paint);
  m.add('gloss', across([[.62, .74], [.12, 1.17, .16], [-.52, 1.19, .2], [-1.06, .82]], 1.12, .08, v => { v.x *= 1 - .3 * Math.max(0, v.y - .78); }), 0x1a2536);
  const roof = [[.2, 1.14, .1], [.1, 1.2, .12], [-.5, 1.23, .15], [-.68, 1.13, .1]];
  m.add('gloss', across([...roof, [-.4, 1.12], [0, 1.1]], .95, .04), paint);
  m.add('gloss', stripe([[1.18, .69, .1], [.3, .82, .2], [-.95, .88, .2], [-1.3, .85, .1]], .34), 0xffffff);
  m.add('gloss', stripe(roof.slice(1, 3), .34, .012), 0xffffff);
  m.add(roundel('7'), disc(.24), 0xffffff, [0, .815, .78], [-PI / 2 + .13, 0, 0]);
  for (const s of [-1, 1]) {
    m.add(roundel('7'), disc(.2), 0xffffff, [s * .716, .55, .1], [0, s * PI / 2, 0]);
    m.add('gloss', rbox(.06, .22, .12, .02), 0x1a1c24, [s * .42, .96, -1.2]);
  }
  m.add('gloss', rbox(1.34, .05, .3, .025), paint, [0, 1.07, -1.22], [-.12, 0, 0]);
  lamps(m, .47, .55, 1.32, .1); tails(m, .46, .66, -1.33);
  m.add('satin', rbox(.7, .1, .06, .03), 0x1a1c24, [0, .42, 1.41]); bumper(m, -1.36, 1.1);
  return {body: m, hub: 0xf7f8fb, key: [0, .86, -.98, -.55]};
}
function beetle(paint) {
  const m = new Model(), bend = v => { v.x *= 1 - .22 * Math.max(0, Math.abs(v.z) - .45) ** 2 - .22 * Math.max(0, v.y - .72); };
  chassis(m);
  m.add('gloss', shell([[1.3, .5, .14], [1.08, .8, .3], [.42, .94, .1], [-.55, .98, .1], [-1.15, .86, .35], [-1.34, .45, .12]], 1.14, .16, bend), paint);
  m.add('gloss', across([[.56, .86], [.2, 1.3, .28], [-.42, 1.36, .4], [-.98, .88]], 1.02, .13, v => { v.x *= 1 - .34 * Math.max(0, v.y - .8); }), 0x1d2c40);
  m.add('gloss', across([[.24, 1.24, .12], [.1, 1.37, .2], [-.4, 1.42, .3], [-.74, 1.21, .14], [-.4, 1.26], [0, 1.24]], .84, .06), paint);
  for (const s of [-1, 1]) {
    for (const z of [REAR, FRONT]) m.add('gloss', new T.SphereGeometry(.5, 22, 12, 0, TAU, 0, PI / 2), paint, [s * .56, .32, z], [0, 0, 0], [.42, .92, .98]);
    m.add('satin', rbox(.16, .07, 1, .03), 0x23252d, [s * .64, .27, .1]);
    m.add('gloss', across([[.42, .92, .03], [.18, 1.18, .08], [.02, 1.2, .02], [.02, .92, .02]], .02, 0), 0xbfe6ff, [s * .505, 0, 0], [0, 0, s * .27]);
  }
  for (const [x, z] of [[0, 1.02], [.3, .75], [-.3, .75], [.28, -1.0], [-.28, -1.0]]) m.add('gloss', disc(.09), 0xffffff, [x, z > 0 ? .985 - (z - .75) * .5 : .955, z], [-PI / 2 + (z > 0 ? .3 : -.35), 0, 0]);
  lamps(m, .5, .62, 1.24, .15); tails(m, .5, .6, -1.16); bumper(m, 1.36, 1.15); bumper(m, -1.34, 1.15);
  return {body: m, hub: 0xffffff, key: [0, .93, -1.02, -.6]};
}
function vintage(paint) {
  const m = new Model(), cream = 0xfff1cf;
  const hull = lathe([[.02, -1.42], [.14, -1.36], [.3, -1.05], [.43, -.5], [.46, .1], [.42, .8], [.33, 1.2], [.3, 1.32], [.24, 1.35], [0, 1.35]], 32).rotateX(PI / 2);
  m.add('gloss', hull, paint, [0, .56, 0], [0, 0, 0], [1.02, .88, 1]);
  m.add('metal', cyl(.25, .25, .05, 24), 0xe8ebf2, [0, .56, 1.35], [PI / 2, 0, 0], [1.02, 1, .88]);
  for (let i = -2; i <= 2; i++) m.add('satin', rbox(.03, .36 - Math.abs(i) * .07, .03, .01, 1), 0x20222a, [i * .08, .56, 1.38]);
  m.add('satin', ring(.27, .06), 0x5a3320, [0, .94, -.3], [PI / 2, 0, 0], [1, 1.2, 1]);
  m.add('satin', disc(.27), 0x241a18, [0, .945, -.3], [-PI / 2, 0, 0], [1, 1.2, 1]);
  // Peg driver
  m.add('satin', cyl(.13, .17, .22, 16), 0xf4f5f8, [0, 1.0, -.36]); m.add('satin', ball(.17), 0xefc08c, [0, 1.22, -.36]);
  m.add('gloss', new T.SphereGeometry(.19, 18, 10, 0, TAU, 0, PI * .52), 0xf0301f, [0, 1.24, -.37]); m.add('gloss', rbox(.3, .1, .1, .04), 0x1d2c40, [0, 1.23, -.24]);
  m.add('glass', extrude(outline([[-.24, 0], [-.18, .2, .08], [.18, .2, .08], [.24, 0]]), .02, 0), 0xcfefff, [0, .92, .02], [-.35, 0, 0]);
  for (const z of [REAR, FRONT]) m.add('metal', cyl(.045, .045, 1.16, 10), 0xd6dae4, [0, .3, z], [0, 0, PI / 2]);
  for (const s of [-1, 1]) for (const z of [REAR, FRONT]) m.add('metal', cyl(.025, .025, .5, 8), 0xd6dae4, [s * .4, .36, z + (z > 0 ? -.16 : .16)], [0, s * (z > 0 ? .7 : -.7), PI / 2 - s * .2]);
  m.add('metal', tube([[.38, .62, .75], [.52, .56, .5], [.54, .5, -.2], [.52, .5, -1.3]], .055), 0xe8ebf2);
  for (let i = 0; i < 3; i++) m.add('metal', cyl(.035, .035, .2, 8), 0xe8ebf2, [.44, .62, .65 - i * .22], [0, 0, 1.1]);
  m.add('gloss', stripe([[1.2, .87, .1], [.6, .965, .2], [.05, .975, .1]], .22, .002), cream);
  m.add(roundel('3'), disc(.2), 0xffffff, [0, .985, .5], [-PI / 2 + .05, 0, 0]);
  for (const s of [-1, 1]) m.add(roundel('3'), disc(.19), 0xffffff, [s * .47, .57, -.55], [0, s * (PI / 2 + .14), 0]);
  return {body: m, hub: cream, wide: .64, key: [0, .82, -.95, -.6]};
}
function hotrod(paint) {
  const m = new Model(), chrome = 0xeef0f5;
  chassis(m, .7);
  m.add('gloss', shell([[1.3, .62, .1], [1.22, .74, .1], [.2, .84, .08], [-1.1, .88, .2], [-1.32, .7, .15]], 1.0, .1, v => { v.x *= v.z > .1 ? 1 - .3 * (v.z - .1) : 1.08 - .1 * Math.max(0, -v.z - .8); }, .46, .4), paint);
  m.add('gloss', across([[.24, .8], [.12, 1.22, .08], [-.72, 1.25, .12], [-.86, .84]], 1.02, .08, v => { v.x *= 1 - .22 * Math.max(0, v.y - .82); }), 0x1a2536);
  m.add('gloss', across([[.18, 1.2, .06], [.12, 1.31, .08], [-.72, 1.34, .1], [-.84, 1.22, .06]], .98, .05), paint);
  // Exposed engine
  m.add('metal', rbox(.42, .22, .5, .05), chrome, [0, .92, .7]);
  m.add('metal', cyl(.17, .17, .13, 22), chrome, [0, 1.1, .7]); m.add('gloss', cyl(.13, .13, .05, 20), 0xffc21a, [0, 1.18, .7]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) m.add('metal', tube([[s * .18, .95, .9 - i * .14], [s * .36, .98, .88 - i * .14], [s * .47, .72, .82 - i * .14]], .04, 8, 7), chrome);
    m.add('metal', cyl(.06, .07, 1.2, 12), chrome, [s * .56, .36, .05], [PI / 2, 0, 0]);
    m.add('gloss', extrude(outline([[.95, .45], [.5, .56], [.2, .72, .05], [.32, .6], [-.1, .6, .04], [.12, .5], [-.3, .42, .04], [.3, .38], [.95, .4]]), .012, 0), 0xffb020, [s * .5, 0, 0], [0, s > 0 ? -PI / 2 - .12 : -PI / 2 + .12, 0]);
  }
  m.add('metal', rbox(.44, .38, .06, .06), chrome, [0, .58, 1.31]);
  for (let i = -2; i <= 2; i++) m.add('satin', rbox(.03, .28, .03, .01, 1), 0x20222a, [i * .08, .58, 1.345]);
  lamps(m, .42, .62, 1.16, .12); tails(m, .34, .66, -1.3); bumper(m, -1.36, .9, .36);
  return {body: m, hub: 0xffc21a, wide: .62, rear: .38, key: [0, .88, -1.05, -.6]};
}

export function makeCar(index) {
  const {body, hub, wide = .575, rear = .3, key: [kx, ky, kz, lean]} = [comet, beetle, vintage, hotrod][index](CARS[index].paint);
  const root = new T.Group(), shellNode = body.group('body'), inner = new T.Group();
  // The body node bobs around the ride height, as in the kit's model.
  while (shellNode.children.length) inner.add(shellNode.children[0]);
  inner.position.y = -RIDE; shellNode.add(inner); shellNode.position.y = RIDE; root.add(shellNode);
  const key = windKey(); key.rotation.order = 'YXZ';
  const mount = new T.Group(); mount.position.set(kx, ky, kz); mount.rotation.x = lean; mount.scale.setScalar(1.25); mount.add(key); inner.add(mount);
  const small = wheel(.3, .28, hub), large = rear === .3 ? small : wheel(rear, .36, hub);
  for (const [name, x, z] of [['back-left', wide, REAR], ['back-right', -wide, REAR], ['front-left', wide, FRONT], ['front-right', -wide, FRONT]]) {
    const back = z === REAR, w = (back ? large : small).group('wheel-' + name); w.position.set(x, back ? rear : .3, z); root.add(w);
  }
  return root;
}

// --- Apex markers, about .9 high ---
export function rubberDuck(m = new Model()) {
  const y = 0xffd21f;
  m.add('gloss', ball(.42, 22), y, [0, .33, 0], [0, 0, 0], [.92, .78, 1.12]);
  m.add('gloss', new T.ConeGeometry(.2, .36, 16), y, [0, .5, -.42], [-.9, 0, 0]);
  m.add('gloss', ball(.27, 20), y, [0, .8, .2]);
  m.add('gloss', ball(.13, 14), 0xff7a1f, [0, .76, .47], [0, 0, 0], [1.15, .45, 1]);
  for (const s of [-1, 1]) { m.add('gloss', ball(.045, 10), 0x15171f, [s * .13, .87, .42]); m.add('gloss', ball(.22, 14), 0xffc400, [s * .36, .38, -.05], [.3, 0, 0], [.35, .7, 1.1]); }
  return m;
}
// A wooden spool wound with thread
export function cottonReel(color = 0xe0318c, m = new Model()) {
  m.add('satin', lathe([[0, 0], [.4, 0], [.42, .05], [.4, .12], [.27, .2], [.27, .74], [.4, .82], [.42, .89], [.4, .94], [0, .94]], 24, .5), 0xd9a566);
  for (let i = 0; i < 9; i++) m.add('satin', ring(.31, .045, 20), color, [0, .2 + i * .068, 0], [PI / 2 + .05, 0, 0]);
  return m.add('matte', cyl(.12, .12, .02, 14), 0x4a3220, [0, .94, 0]);
}
const MARKERS = {
  living: () => new Model().add('gloss', lathe([[0, 0], [.4, 0], [.43, .09], [.34, .2], [.26, .27], [.15, .5], [.13, .64], [.26, .7], [.2, .76], [0, .78]], 26, .8), 0x23252d).add('gloss', ball(.23, 20), 0x23252d, [0, .92, 0]),
  garage: () => new Model().add('satin', rbox(.86, .09, .86, .04), 0xff5a1a, [0, .045, 0]).add('satin', lathe([[.33, .08], [.25, .38]], 26), 0xff5a1a).add('gloss', lathe([[.25, .38], [.185, .62]], 26), 0xffffff).add('satin', lathe([[.185, .62], [.09, .98], [0, 1]], 26), 0xff5a1a),
  bedroom: () => {
    const points = Array.from({length: 10}, (_, i) => { const a = PI / 2 + i / 10 * TAU, q = i % 2 ? .24 : .52; return [Math.cos(a) * q, .52 + Math.sin(a) * q, .05]; });
    const m = new Model(); for (const turn of [0, PI / 2]) m.add('glow', extrude(outline(points), .2, .06), turn ? 0xd9f26a : 0xf0ff9a, [0, 0, 0], [0, turn, 0]);
    return m;
  },
  attic: () => cottonReel(),
  bathroom: () => rubberDuck(),
  kitchen: () => {
    const m = new Model().add('gloss', ball(.44, 24), 0xe8261c, [0, .4, 0], [0, 0, 0], [1, .92, 1]);
    for (let i = 0; i < 5; i++) m.add('satin', new T.ConeGeometry(.08, .34, 6), 0x3f8f3a, [Math.sin(i * TAU / 5) * .16, .8, Math.cos(i * TAU / 5) * .16], [PI / 2 - .25, i * TAU / 5, 0], [1, 1, .4]);
    return m.add('satin', cyl(.03, .04, .22, 8), 0x3f8f3a, [0, .9, 0], [.2, 0, .1]);
  },
  dining: () => {
    const m = new Model().add('gloss', lathe([[0, 0], [.1, .02], [.25, .22], [.38, .5], [.4, .66], [.3, .78], [0, .8]], 22, 2), 0xe31f35);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, h = .14 + (i / 26) * .52, r = .11 + h * .43; m.add('satin', ball(.028, 6), 0xffe08a, [Math.sin(a) * r, h, Math.cos(a) * r]); }
    for (let i = 0; i < 7; i++) m.add('satin', new T.ConeGeometry(.1, .36, 5), 0x4aa63c, [Math.sin(i * TAU / 7) * .18, .8, Math.cos(i * TAU / 7) * .18], [PI / 2 + .15, i * TAU / 7, 0], [1, 1, .35]);
    return m;
  },
  desk: () => new Model().add('gloss', lathe([[0, .34], [.36, .34], [.4, .4], [.36, .46], [.17, .5], [.14, .82], [.28, .94], [.3, 1.02], [.25, 1.06], [0, 1.07]], 24, .5), 0xf0301f).add('metal', cyl(.035, .008, .36, 8), 0xe8ebf2, [0, .18, 0]),
  playroom: () => {
    const m = new Model().add('gloss', lathe([[0, 0], [.16, 0], [.26, .22], [.29, .4], [.22, .62], [.12, .82], [.12, .9], [.17, 1.02], [.13, 1.15], [0, 1.18]], 24, 1), 0xfaf7ee);
    return m.add('gloss', ring(.135, .035, 20), 0xe5281f, [0, .82, 0], [PI / 2, 0, 0]).add('gloss', ring(.13, .035, 20), 0xe5281f, [0, .92, 0], [PI / 2, 0, 0]);
  },
  workbench: () => {
    const m = new Model().add('metal', cyl(.42, .42, .26, 6), 0xf0f2f6, [0, .13, 0]).add('metal', cyl(.2, .2, .8, 18), 0xe4e7ee, [0, .6, 0]);
    for (let i = 0; i < 8; i++) m.add('metal', ring(.2, .025, 18), 0xffffff, [0, .44 + i * .075, 0], [PI / 2 + .06, 0, 0]);
    return m.add('gloss', cyl(.52, .52, .05, 22), 0xff7a1f, [0, .025, 0]);
  },
  patio: () => {
    const m = new Model(), dome = new T.SphereGeometry(.46, 24, 12, 0, TAU, 0, PI / 2);
    m.add('gloss', dome, 0xe0221c, [0, .1, -.05], [0, 0, 0], [1, 1, 1.12]); m.add('gloss', ball(.24, 16), 0x17181e, [0, .24, .48]);
    m.add('gloss', rbox(.03, .05, 1, .01, 1), 0x17181e, [0, .545, -.08]);
    for (const s of [-1, 1]) {
      for (const [x, z] of [[.2, .18], [.3, -.12], [.16, -.34]]) m.add('gloss', ball(.09, 10), 0x17181e, [s * x, .1 + Math.sqrt(Math.max(0, .2116 - x * x - (z / 1.12) ** 2)), z - .05], [0, 0, 0], [1, .5, 1]);
      m.add('gloss', ball(.06, 8), 0xffffff, [s * .11, .34, .66]);
      for (const z of [-.3, 0, .3]) m.add('satin', tube([[s * .36, .12, z], [s * .52, .16, z], [s * .6, 0, z * 1.15]], .03, 6, 5), 0x17181e);
      m.add('satin', tube([[s * .08, .42, .56], [s * .16, .6, .68], [s * .2, .62, .78]], .02, 6, 5), 0x17181e);
    }
    return m;
  },
};
export const marker = id => MARKERS[id]();

// Painted peg dolls. Body takes the shirt colour, the head stays bare wood.
export const pegBody = () => lathe([[.0, 0], [.17, 0], [.18, .04], [.12, .4], [.09, .46], [0, .47]], 14, .9);
export const pegHead = () => new T.SphereGeometry(.145, 14, 10);

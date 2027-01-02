// The toy cars, the parts that go on any car, and how a car is put together.
// Built about 2.8 long and shown at .58, the size of the kit's truck, so the physics still fits them.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, disc, lathe, tube, rbox, outline, extrude, warp, printed} from './shapes.js';
import {rubberDuck, cottonReel, marker} from './toys.js';
import {carById, partOf, readLook} from './garage.js';
import * as classics from './classics.js';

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

// --- Wheels. `hub` is the colour of the rim ---
const pale = 0xf2f4f8, dark = 0x1a1c22;
const RIMS = {
  star(m, r, x, s, hub) { for (let i = 0; i < 5; i++) spoke(m, r, x, i / 5 * TAU, .07, pale, 'metal'); cap(m, r, x, .16, 0xffffff); },
  mesh(m, r, x, s, hub) { m.add('satin', cyl(r * .56, r * .56, .02, 20), dark, [x - s * .012, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 10; i++) for (const t of [-.32, .32]) spoke(m, r, x, i / 10 * TAU, .022, hub, 'metal', t); cap(m, r, x, .14, hub); lip(m, r, x, 0xf4f5f8); },
  // A cover with fins, as on old racing cars
  fan(m, r, x, s, hub) { m.add('gloss', lathe([[0, .05], [r * .2, .05], [r * .62, 0]], 24), 0xf4f5f8, [x - s * .01, 0, 0], [0, 0, -s * PI / 2]); for (let i = 0; i < 12; i++) spoke(m, r, x + s * .018, i / 12 * TAU, .018, 0xe0261b, 'gloss', .5); cap(m, r, x + s * .02, .14, 0xf0c25a); },
  steel(m, r, x, s) { m.add('satin', cyl(r * .6, r * .6, .03, 24), 0xc9ced8, [x, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 8; i++) hole(m, r, x + s * .018, i / 8 * TAU, .42, .07); m.add('metal', ball(r * .24, 14), 0xffffff, [x, 0, 0], [0, 0, 0], [.35, 1, 1]); },
  wood(m, r, x, s) { m.add('satin', cyl(r * .78, r * .78, .05, 26), 0xe0b077, [x, 0, 0], [0, 0, PI / 2]); for (const q of [.3, .5, .68]) m.add('matte', ring(r * q, .006, 24), 0xb9854c, [x + s * .026, 0, 0], [0, PI / 2, 0]); cap(m, r, x + s * .012, .13, 0x8a5a30); },
  button(m, r, x, s) { m.add('gloss', cyl(r * .76, r * .76, .05, 26), 0x38b6c9, [x, 0, 0], [0, 0, PI / 2]); m.add('gloss', ring(r * .66, .026, 26), 0x5fd3e3, [x + s * .025, 0, 0], [0, PI / 2, 0]); for (let i = 0; i < 4; i++) hole(m, r, x + s * .03, (i + .5) / 4 * TAU, .24, .09); for (const t of [-1, 1]) m.add('satin', rbox(.03, r * .5, .035, .012, 1), 0xfff1cf, [x + s * .035, 0, 0], [t * PI / 4, 0, 0]); },
};
const spoke = (m, r, x, a, w, color, look = 'gloss', skew = 0) => m.add(look, rbox(.03, r * .5, w, .01, 1), color, [x, Math.cos(a) * r * .32, Math.sin(a) * r * .32], [a + skew, 0, 0]);
const hole = (m, r, x, a, far, size) => m.add('satin', cyl(r * size, r * size, .012, 14), dark, [x, Math.cos(a) * r * far, Math.sin(a) * r * far], [0, 0, PI / 2]);
const cap = (m, r, x, size, color) => m.add('metal', ball(r * size, 10), color, [x, 0, 0], [0, 0, 0], [.7, 1, 1]);
const lip = (m, r, x, color) => m.add('metal', ring(r * .57, .016, 28), color, [x, 0, 0], [0, PI / 2, 0]);
function wheel(r, w, hub, rim, tyre = 0x1b1c22) {
  const m = new Model(), h = w / 2, e = .05;
  m.add('satin', lathe([[r * .55, -h], [r - e, -h], [r, -h + e], [r, h - e], [r - e, h], [r * .55, h]], 28), tyre, [0, 0, 0], [0, 0, PI / 2]);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; m.add('satin', rbox(w * .98, .03, .05, .01, 1), tyre, [0, Math.cos(a) * r, Math.sin(a) * r], [a, 0, 0]); }
  m.add('gloss', cyl(r * .6, r * .6, w * .8, 20), hub, [0, 0, 0], [0, 0, PI / 2]);
  for (const s of [-1, 1]) RIMS[rim](m, r, s * w * .44, s, hub);
  return m;
}
// The clockwork key. It turns while the car moves.
function windKey(color, glows) {
  const m = new Model(), brass = color, look = glows ? 'glow' : 'metal';
  m.add(look, cyl(.045, .045, .34, 12), brass, [0, .17, 0]);
  m.add(look, cyl(.08, .09, .07, 14), brass, [0, .32, 0]);
  for (const s of [-1, 1]) m.add(look, ring(.13, .045, 20), brass, [s * .16, .46, 0], [0, 0, 0], [1, 1, .9]);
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
  }
  lamps(m, .47, .55, 1.32, .1); tails(m, .46, .66, -1.33);
  m.add('satin', rbox(.7, .1, .06, .03), 0x1a1c24, [0, .42, 1.41]); bumper(m, -1.36, 1.1);
  const wing = w => { for (const s of [-1, 1]) w.add('gloss', rbox(.06, .22, .12, .02), 0x1a1c24, [s * .42, .96, -1.2]); w.add('gloss', rbox(1.34, .05, .3, .025), paint, [0, 1.07, -1.22], [-.12, 0, 0]); };
  return {body: m, hub: 0xf7f8fb, key: [0, .86, -.98, -.55], wing, deck: [.86, -1.2, 1.2], roof: [1.23, -.24]};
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
  return {body: m, hub: 0xffffff, key: [0, .93, -1.02, -.6], deck: [.84, -1.16, 1], roof: [1.42, -.26]};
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
  return {body: m, hub: cream, wide: .64, key: [0, .82, -.95, -.6], deck: [.72, -1.24, .8], roof: [1.42, -.37]};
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
  return {body: m, hub: 0xffc21a, wide: .62, rear: .38, key: [0, .88, -1.05, -.6], deck: [.87, -1.2, .95], roof: [1.34, -.3]};
}

// The cars of the packs are in classics.js.
const BLACK = 0x17181d;
const pair = (m, look, color, [w, h, d], [x, y, z], [rx, ry, rz] = [0, 0, 0], r = .02) => { for (const s of [-1, 1]) m.add(look, rbox(w, h, d, r), color, [s * x, y, z], [rx, s * ry, s * rz]); };

// --- Parts that fit any car ---
// `deck` is where a wing stands: height, how far back, and how wide the tail is there.
const WINGS = {
  none() {},
  duck: (w, [y, z, wide], paint) => w.add('gloss', across([[z + .2, y - .03], [z + .02, y + .07, .08], [z - .2, y + .2, .02], [z - .2, y + .14, .02], [z - .1, y - .08]], wide * .92, .03), paint),
  tall(w, [y, z, wide]) { pair(w, 'metal', 0xaab1be, [.04, .5, .07], [wide * .28, y + .2, z], [-.12, 0, 0], .015); w.add('satin', across([[z + .16, y + .44, .03], [z - .24, y + .52], [z - .24, y + .485], [z + .14, y + .4, .03]], wide * 1.16, .012), BLACK); pair(w, 'satin', BLACK, [.03, .2, .44], [wide * .58, y + .42, z - .04], [0, 0, 0], .012); },
  ruler(w, [y, z, wide]) {
    pair(w, 'gloss', 0xe0261b, [.1, .34, .1], [wide * .3, y + .13, z], [0, 0, 0], .03);
    w.add('satin', rbox(wide * 1.3, .03, .3, .01), 0xe8bd7c, [0, y + .31, z - .02], [-.14, 0, 0]);
    for (let i = 0; i <= 20; i++) w.add('satin', rbox(.01, .004, i % 5 ? .07 : .13, .001, 1), 0x2b2018, [(i / 20 - .5) * wide * 1.22, y + .332 + (i % 5 ? .0125 : .0085), z + .1 - (i % 5 ? 0 : .03)], [-.14, 0, 0]);
  },
  comb(w, [y, z, wide]) { w.add('gloss', rbox(wide * 1.14, .1, .07, .03), 0xf56fa8, [0, y + .36, z - .08]); for (let i = 0; i < 17; i++) w.add('gloss', rbox(.026, .34, .04, .01, 1), 0xf56fa8, [(i / 16 - .5) * wide * 1.06, y + .17, z - .07], [-.05, 0, 0]); },
};
// Standing on the roof, from y = 0
const HATS = {
  party(m) { m.add('gloss', new T.ConeGeometry(.2, .5, 24), 0x2f8fe8, [0, .25, 0]); for (let i = 0; i < 14; i++) { const h = .05 + i * .027, r = .2 * (1 - h / .5) + .004; m.add('gloss', ball(.025, 8), [0xffd21f, 0xffffff, 0xf0457a][i % 3], [Math.sin(i * 2.4) * r, h, Math.cos(i * 2.4) * r]); } m.add('matte', ball(.07, 10), 0xffd21f, [0, .51, 0]); },
  top(m) { m.add('satin', lathe([[0, 0], [.34, 0], [.35, .025], [.34, .045], [.21, .05], [.2, .2], [.23, .44], [.22, .455], [0, .455]], 30, .7), 0x1c1d24); m.add('gloss', lathe([[.212, .06], [.212, .13]], 30), 0xd8231b); },
  duck: () => rubberDuck(),
  chef(m) { m.add('matte', cyl(.2, .19, .2, 24), 0xffffff, [0, .1, 0]); for (let i = 0; i < 7; i++) m.add('matte', ball(.13, 14), 0xffffff, [Math.sin(i / 7 * TAU) * .15, .3, Math.cos(i / 7 * TAU) * .15]); m.add('matte', ball(.19, 16), 0xffffff, [0, .36, 0], [0, 0, 0], [1, .7, 1]); },
  pawn: () => marker('living'), cone: () => marker('garage'), star: () => marker('bedroom'), reel: () => cottonReel(),
  crown(m) {
    m.add('metal', lathe([[.2, 0], [.235, .01], [.235, .08], [.2, .09]], 32), 0xf2bd35);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = Math.sin(a) * .225, z = Math.cos(a) * .225; m.add('metal', new T.ConeGeometry(.07, .2, 4), 0xf2bd35, [x, .17, z], [0, a + PI / 4, 0], [1, 1, .6]); m.add('gloss', ball(.032, 8), i % 2 ? 0xe0261b : 0x2f6fe4, [x * 1.02, .28, z * 1.02]); }
    m.add('matte', ball(.19, 18), 0xa3182a, [0, .07, 0], [0, 0, 0], [1, .8, 1]);
  },
};
// How large each of the things borrowed from the track sits on a roof
const SIZES = {duck: .62, pawn: .52, cone: .55, star: .56, reel: .55};

// Each gives its body and where things go on it. `at` is the front and the back wheel, {x, z, r, w}, of a car that does not stand on the usual ones,
// and `real` makes those wheels.
const MODELS = {comet, beetle, vintage, hotrod, ...classics};
// A car as written down by garage.js
export function makeCar(text) {
  const look = readLook(text), paint = partOf('paint', look.paint).color ?? carById(look.car).paint;
  const {body, hub, rim = 'star', wide = .575, rear = .3, key: [kx, ky, kz, lean], wing = WINGS.none, deck, roof: [hy, hz], keySize = 1.25, at, real} = MODELS[look.car](paint);
  if (look.wing === 'own') wing(body); else WINGS[look.wing](body, deck, paint);
  const root = new T.Group(), shellNode = body.group('body'), inner = new T.Group();
  // The body node bobs around the ride height, as in the kit's model.
  while (shellNode.children.length) inner.add(shellNode.children[0]);
  inner.position.y = -RIDE; shellNode.add(inner); shellNode.position.y = RIDE; root.add(shellNode);
  const key = windKey(partOf('key', look.key).color, look.key === 'glow'); key.rotation.order = 'YXZ';
  const mount = new T.Group(); mount.position.set(kx, ky, kz); mount.rotation.x = lean; mount.scale.setScalar(keySize); mount.add(key); inner.add(mount);
  if (look.hat !== 'own') {
    const m = new Model(), hat = (HATS[look.hat](m) ?? m).group('hat');
    hat.position.set(0, hy - .02, hz); hat.rotation.x = -.05; hat.scale.setScalar(SIZES[look.hat] ?? 1); inner.add(hat);
  }
  const small = look.wheels === 'own' ? [hub, rim] : [look.wheels === 'mesh' ? 0xe0ae3c : look.wheels === 'wood' ? 0xc99759 : 0xf2f4f8, look.wheels];
  const [fore, aft] = at ?? [{x: wide, z: FRONT, r: .3, w: .28}, {x: wide, z: REAR, r: rear, w: rear === .3 ? .28 : .36}];
  // The tread of these stands out past `r`, and inside a body there is no room for that.
  for (const [end, {x, z, r, w}] of [['front', fore], ['back', aft]]) {
    const made = real && look.wheels === 'own' ? real(r, w) : at ? wheel(r - .015, w * .85, ...small) : wheel(r, w, ...small);
    for (const [name, s] of [['left', 1], ['right', -1]]) { const g = made.group('wheel-' + end + '-' + name); g.position.set(s * x, r, z); root.add(g); }
  }
  // Wheels inside a body leave it little room to lean. Vehicle.js keeps to that.
  if (at) root.userData.lean = {share: .3, x: at[0].x, z: Math.max(...at.map(a => Math.abs(a.z)))};
  return root;
}

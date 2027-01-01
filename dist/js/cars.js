// The toy cars.
// Built about 2.8 long and shown at .58, the size of the kit's truck, so the physics still fits them.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, disc, lathe, tube, rbox, outline, extrude, warp, printed} from './shapes.js';
import {rubberDuck, cottonReel, marker} from './toys.js';
import {carById, partOf, readLook} from './garage.js';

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
  // Thick spokes with dark gaps between them
  spokes(m, r, x, s, hub, n = 8, w = .055) { m.add('satin', cyl(r * .56, r * .56, .02, 20), dark, [x - s * .012, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < n; i++) spoke(m, r, x, i / n * TAU, w, hub); cap(m, r, x, .15, hub); lip(m, r, x, hub); },
  five(m, r, x, s, hub) { RIMS.spokes(m, r, x, s, hub, 5, .085); },
  mesh(m, r, x, s, hub) { m.add('satin', cyl(r * .56, r * .56, .02, 20), dark, [x - s * .012, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 10; i++) for (const t of [-.32, .32]) spoke(m, r, x, i / 10 * TAU, .022, hub, 'metal', t); cap(m, r, x, .14, hub); lip(m, r, x, 0xf4f5f8); },
  // A cover with fins, as on old racing cars
  fan(m, r, x, s, hub) { m.add('gloss', lathe([[0, .05], [r * .2, .05], [r * .62, 0]], 24), 0xf4f5f8, [x - s * .01, 0, 0], [0, 0, -s * PI / 2]); for (let i = 0; i < 12; i++) spoke(m, r, x + s * .018, i / 12 * TAU, .018, 0xe0261b, 'gloss', .5); cap(m, r, x + s * .02, .14, 0xf0c25a); },
  // Round holes in a dish, like a telephone dial
  dial(m, r, x, s, hub) { m.add('metal', cyl(r * .6, r * .6, .03, 24), hub, [x, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) hole(m, r, x + s * .018, i / 5 * TAU, .36, .13); cap(m, r, x + s * .01, .1, hub); lip(m, r, x, hub); },
  // Five broad petals
  petal(m, r, x, s, hub) { m.add('satin', cyl(r * .56, r * .56, .02, 20), dark, [x - s * .012, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; m.add('gloss', ball(r * .24, 12), hub, [x, Math.cos(a) * r * .32, Math.sin(a) * r * .32], [a, 0, 0], [.12, 1.05, .72]); } cap(m, r, x, .16, 0xe8ebf2); lip(m, r, x, 0xe8ebf2); },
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

// --- The packs. Toy versions of cars people know by their shape: no real names or badges on them ---
const GLASS = 0x1a2536, BLACK = 0x17181d, CHROME = 0xe8ebf2;
const plates = {};
// Words or a number on a door. `back` is the colour behind them, or nothing.
const plate = (text, ink = '#15171f', back = '#fff', font = '900 92px Arial', w = 128) => plates[[text, ink, back, font]] ??= printed(w, 128, ctx => {
  ctx.fillStyle = back; ctx.fillRect(0, 0, w, 128); ctx.fillStyle = ink; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, 70, w * .9);
}, .3);
// Splits long edges, so that a flank made of a few large triangles can follow a curve. An edge splits the same way in both its triangles.
function refine(geo, most = .28) {
  let list = [...(geo.index ? geo.toNonIndexed() : geo).attributes.position.array];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > most, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  for (let pass = 0, split = true; split && pass < 5; pass++) {
    const next = []; split = false;
    for (let i = 0; i < list.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map(k => list.slice(i + k, i + k + 3)), ab = far(a, b) && mid(a, b), bc = far(b, c) && mid(b, c), ca = far(c, a) && mid(c, a);
      split ||= !!(ab || bc || ca);
      // Once round the corners and the middles of the long edges, cut into triangles.
      const loop = [a, ab, b, bc, c, ca].filter(Boolean);
      if (ab && bc && ca) next.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
      else { const first = Math.max(0, loop.findIndex(p => p === ab || p === bc || p === ca)); for (let k = 1; k < loop.length - 1; k++) next.push(...loop[first], ...loop[(first + k) % loop.length], ...loop[(first + k + 1) % loop.length]); }
    }
    list = next;
  }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(list, 3)); return out;
}
const hull = (top, width, bevel, bend, rear, front) => { const geo = shell(top, width, bevel, null, rear, front); return bend ? warp(refine(geo), bend, .65) : geo; };
// Something flat on both flanks at once, x out from the middle, that follows the bend of the body.
function sides(m, points, x, color, bend, thick = .024, look = 'gloss') {
  for (const s of [-1, 1]) { const g = across(points, thick, 0).translate(s * x, 0, 0); m.add(look, bend ? warp(g, bend, .65) : g, color); }
}
// Widened arches: a ring around each wheel, out to `width`.
function flares(m, width, color, {r = .37, far = .47, at = [REAR, FRONT], from = -.12, bevel = .03} = {}) {
  const arc = (z, q, back) => Array.from({length: 13}, (_, i) => { const a = from + (back ? 1 - i / 12 : i / 12) * (PI - 2 * from); return [z + Math.cos(a) * q, .3 + Math.sin(a) * q]; });
  for (const z of at) m.add('gloss', across([...arc(z, far), ...arc(z, r, true)], width, bevel), color);
}
// The windows and roof: dark glass right across, then a painted roof and the posts at the sides. It narrows towards the top by `tuck`.
function cabin(m, {glass, width, tuck = .3, belt = .82, roof, posts = [], paint, top = paint, bevel = .06}) {
  const lean = v => { v.x *= 1 - tuck * Math.max(0, v.y - belt); };
  m.add('gloss', across(glass, width, bevel, lean), GLASS);
  if (roof) m.add('gloss', across(roof, width + .03, .05, lean), top);
  for (const p of posts) sides(m, p, width / 2 - .004, paint, lean, .04);
  return lean;
}
const box = (m, look, color, [w, h, d], at, turn, r = .02) => m.add(look, rbox(w, h, d, r), color, at, turn);
const pair = (m, look, color, size, [x, y, z], [rx, ry, rz] = [0, 0, 0], r) => { for (const s of [-1, 1]) box(m, look, color, size, [s * x, y, z], [rx, s * ry, s * rz], r); };
// Round lights facing backwards
const rounds = (m, xs, y, z, r, color = 0xe0181f) => { for (const x of xs) for (const s of [-1, 1]) { m.add('satin', cyl(r * 1.25, r * 1.25, .03, 18), BLACK, [s * x, y, z + .01], [PI / 2, 0, 0]); m.add('gloss', ball(r, 14), color, [s * x, y, z], [0, 0, 0], [1, 1, .4]); } };
// One lamp a side, lying back in a sloping nose: a lens in a dark surround with the same middle. `w` makes it wider than it is high.
const sunk = (m, [x, y, z], r, tilt, turn, color, w = 1) => { for (const s of [-1, 1]) {
  const out = new T.Vector3(0, 0, r * .3).applyEuler(new T.Euler(-tilt, s * turn, 0));
  m.add('gloss', ball(r * 1.3, 24), 0x2a2e38, [s * x, y, z], [-tilt, s * turn, 0], [w, 1, .42]); m.add('gloss', ball(r, 24), color, [s * x + out.x, y + out.y, z + out.z], [-tilt, s * turn, 0], [w, 1, .5]);
} };
const pipes = (m, xs, y, z, r = .045) => { for (const x of xs) { m.add('metal', cyl(r, r, .14, 14), CHROME, [x, y, z], [PI / 2, 0, 0]); m.add('satin', cyl(r * .7, r * .7, .01, 12), BLACK, [x, y, z - .07], [PI / 2, 0, 0]); } };
const vents = (m, x, y, z, n, [w, h, d], step, color = BLACK, turn = [0, 0, 0]) => { for (let i = 0; i < n; i++) box(m, 'satin', color, [w, h, d], [x, y + step[0] * i, z + step[1] * i], turn, .008); };
const mirrors = (m, color, x, y, z) => pair(m, 'gloss', color, [.14, .1, .08], [x, y, z], [0, .2, 0], .03);

// The one in the photograph: white, with four colours across the flank and a black wing over the back window.
function petit(paint) {
  const m = new Model(), W = 1.4, x = W / 2, [red, yellow, navy, blue] = [0xe02a1f, 0xffc61f, 0x1b2346, 0x3f8fe0];
  chassis(m);
  const top = [[1.38, .44, .06], [1.34, .68, .07], [.66, .85, .14], [-1.22, .9, .08], [-1.34, .8, .08]];
  m.add('gloss', hull(top, W, .08), paint);
  cabin(m, {glass: [[.68, .82], [.2, 1.27, .1], [-.88, 1.29, .1], [-1.26, .87]], width: 1.24, tuck: .3, paint, roof: [[.26, 1.22, .03], [.17, 1.32, .07], [-.9, 1.345, .07], [-.97, 1.22, .03]],
    posts: [[[.72, .84], [.6, .84], [.16, 1.25], [.26, 1.25]], [[-.12, .86], [-.24, .86], [-.22, 1.26], [-.13, 1.26]], [[-.78, .88], [-1.24, .88], [-.95, 1.26], [-.84, 1.26]]]});
  flares(m, W + .12, paint, {far: .46});
  // The blue sill, and the colours that rise from it at both ends
  sides(m, [[.42, .28], [.42, .44], [-.24, .44], [-.24, .28]], x, blue);
  [[navy, .0], [red, .07], [yellow, .14], [blue, .19]].forEach(([c, o]) => sides(m, [[.47 - o, .46], [.32 - o, .8], [.25 - o, .8], [.4 - o, .46]], x + .003, c));
  [[blue, .0], [yellow, .05], [navy, .1], [red, .17]].forEach(([c, o]) => sides(m, [[-.14 - o * .3, .44 + o], [-.3, .58 + o], [-1.22, .66 + o], [-1.22, .6 + o], [-.3, .51 + o], [-.12 - o * .3, .4 + o]].map(([z, y]) => [z, Math.min(.845, y)]), x, c));
  box(m, 'satin', BLACK, [W + .02, .2, .13], [0, .56, -.2], [0, 0, 0], .02); vents(m, 0, .5, -.2, 4, [W + .04, .018, .13], [.04, 0], 0x596273);
  for (const s of [-1, 1]) m.add(plate('16'), rbox(.01, .25, .25, .004, 1), 0xffffff, [s * (x + .012), .62, .08]);
  for (const s of [-1, 1]) m.add(plate('16'), new T.PlaneGeometry(.25, .25), 0xffffff, [s * (x + .02), .62, .08], [0, s * PI / 2, 0]);
  // The chevron on the bonnet
  [[red, 0], [yellow, .07], [blue, .14]].forEach(([c, o]) => m.add('gloss', stripe([[1.16 - o, .725 + o * .245, 0], [1.1 - o, .74 + o * .245, 0]], .34, .006), c, [-.3, 0, 0]));
  // Nose: slats between square lamps, and white mudguards below
  box(m, 'satin', BLACK, [.66, .17, .04], [0, .58, 1.36]); vents(m, 0, .53, 1.385, 3, [.66, .025, .02], [.05, 0], paint);
  pair(m, 'gloss', 0xfff3c4, [.24, .17, .05], [.47, .58, 1.355]); pair(m, 'gloss', 0xff8a1f, [.09, .17, .07], [.635, .58, 1.335]);
  box(m, 'gloss', paint, [1.44, .15, .16], [0, .4, 1.35], [0, 0, 0], .05); box(m, 'satin', BLACK, [.7, .08, .03], [0, .4, 1.43]);
  pair(m, 'gloss', paint, [.3, .03, .16], [.6, .29, 1.38], [.3, 0, 0]);
  box(m, 'satin', BLACK, [1.1, .13, .03], [0, .7, -1.345]); pair(m, 'gloss', 0xd1121f, [.24, .13, .05], [.5, .7, -1.35]); box(m, 'gloss', paint, [1.42, .15, .12], [0, .42, -1.34], [0, 0, 0], .05); pipes(m, [.3], .33, -1.38);
  mirrors(m, BLACK, .71, .93, .5);
  const wing = w => { w.add('gloss', across([[-.72, 1.34], [-.8, 1.4, .03], [-1.38, 1.52, .02], [-1.38, 1.47, .02], [-.98, 1.33, .04]], 1.24, .02), BLACK); pair(w, 'gloss', BLACK, [.04, .22, .5], [.62, 1.4, -1.12], [.18, 0, 0], .015); pair(w, 'metal', 0x9aa2b0, [.02, .5, .02], [.5, 1.14, -1.24], [.05, 0, 0], .008); };
  return {body: m, hub: 0xf7f8fb, rim: 'spokes', wide: .6, key: [0, 1.0, -1.12, -1.0], wing, deck: [1.33, -.92, 1.1], roof: [1.335, -.3]};
}
// Square, short and covered in wings
function vier(paint) {
  const m = new Model(), W = 1.38, x = W / 2, [yellow, red, grey] = [0xffcf1a, 0xd81f26, 0x8c919b];
  chassis(m);
  m.add('gloss', hull([[1.4, .46, .04], [1.38, .7, .05], [.62, .86, .1], [-.98, .92, .05], [-1.32, .9, .04]], W, .05, null, .4, .4), paint);
  cabin(m, {glass: [[.66, .83], [.24, 1.26, .07], [-.62, 1.27, .08], [-1.08, .9]], width: 1.2, tuck: .3, paint, roof: [[.3, 1.21, .03], [.2, 1.31, .05], [-.64, 1.325, .05], [-.74, 1.21, .03]],
    posts: [[[.7, .84], [.58, .84], [.2, 1.24], [.3, 1.24]], [[-.14, .88], [-.24, .88], [-.24, 1.25], [-.16, 1.25]], [[-.6, .9], [-1.06, .9], [-.72, 1.25], [-.58, 1.25]]]});
  // Boxes for arches
  for (const z of [REAR, FRONT]) for (const s of [-1, 1]) { const arc = Array.from({length: 11}, (_, i) => { const a = -.1 + i / 10 * (PI + .2); return [z + Math.cos(a) * .38, .3 + Math.sin(a) * .38]; }); m.add('gloss', across([[z + .5, .27], [z + .46, .74, .05], [z - .46, .76, .05], [z - .5, .27], ...arc.reverse()], .14, .02), z > 0 ? yellow : paint, [s * (x + .03), 0, 0]); }
  // Yellow nose, then red, black and grey slanting back to the tail
  m.add('gloss', across([[1.405, .47], [1.385, .71, .04], [1.0, .795], [1.16, .5]], W + .008, .03), yellow);
  [[grey, 0], [BLACK, .16], [red, .28]].forEach(([c, o]) => sides(m, [[.3 - o, .3], [-.06 - o, .85], [-.2 - o, .855], [.16 - o, .3]].map(([z, y]) => [Math.max(-.27, z), y]), x, c));
  for (const s of [-1, 1]) m.add(plate('5'), new T.PlaneGeometry(.24, .24), 0xffffff, [s * (x + .03), .62, .29], [0, s * PI / 2, 0]);
  box(m, 'satin', BLACK, [1.1, .2, .04], [0, .6, 1.395]);
  for (const q of [.16, .43]) pair(m, 'gloss', 0xfff3c4, [.22, .15, .04], [q, .6, 1.415]);
  // The snowplough
  m.add('satin', across([[1.56, .2], [1.5, .25], [1.38, .48, .02], [1.28, .48], [1.28, .2]], 1.46, .02), BLACK); pair(m, 'satin', BLACK, [.03, .26, .26], [.74, .34, 1.42]);
  vents(m, 0, .8, .98, 3, [.6, .02, .07], [.025, -.12], BLACK, [.21, 0, 0]);
  pair(m, 'gloss', 0xd1121f, [.34, .13, .04], [.44, .74, -1.325]); box(m, 'satin', BLACK, [.5, .13, .03], [0, .74, -1.32]); box(m, 'satin', BLACK, [1.36, .14, .1], [0, .38, -1.32]); vents(m, 0, .52, -1.33, 3, [1.0, .025, .03], [.05, 0]); pipes(m, [-.45], .32, -1.38, .055);
  mirrors(m, paint, .69, .93, .52);
  const wing = w => { w.add('gloss', across([[-1.0, .9], [-1.14, 1.02, .05], [-1.44, 1.1], [-1.44, 1.06], [-1.3, .9]], 1.24, .01), paint); w.add('gloss', across([[-.98, 1.3, .03], [-1.44, 1.37], [-1.44, 1.33], [-1.02, 1.25, .03]], 1.3, .01), yellow); pair(w, 'gloss', paint, [.05, .42, .48], [.65, 1.13, -1.2], [0, 0, 0], .02); };
  return {body: m, hub: 0xf7f8fb, rim: 'five', wide: .61, key: [0, 1.02, -.92, -.5], wing, deck: [.92, -1.2, 1.2], roof: [1.32, -.24]};
}
// A wedge with a visor for a windscreen
function strata(paint) {
  const m = new Model(), W = 1.34, x = W / 2, green = 0x119a4c, red = 0xdc2a22;
  chassis(m);
  const bend = v => { v.x *= 1 - .2 * Math.max(0, v.z - .9) ** 2; };
  m.add('gloss', hull([[1.44, .4, .04], [1.42, .47, .05], [1.0, .71, .1], [.5, .8, .14], [-1.0, .9, .06], [-1.32, .9, .05]], W, .07, bend), paint);
  cabin(m, {glass: [[.66, .74], [.02, 1.2, .1], [-.4, 1.22, .06], [-.62, .88]], width: 1.16, tuck: .42, belt: .78, paint, roof: [[.1, 1.15, .03], [0, 1.25, .06], [-.42, 1.27, .04], [-.5, 1.14, .03]],
    posts: [[[-.14, .84], [-.66, .88], [-.52, 1.2], [-.36, 1.2]]]});
  // Louvres down to the tail, with a fin on each side
  for (let i = 0; i < 5; i++) box(m, 'satin', BLACK, [.84, .025, .12], [0, 1.12 - i * .052, -.56 - i * .115], [.1, 0, 0], .01);
  sides(m, [[-.42, 1.18], [-1.2, .92], [-1.2, .88], [-.44, .88]], .46, paint, null, .05);
  flares(m, W + .16, paint, {far: .5, bevel: .05}); flares(m, W + .168, green, {r: .42, far: .47, at: [FRONT]}); flares(m, W + .168, red, {r: .42, far: .47, at: [REAR]});
  // The arrow along the flank
  sides(m, [[.46, .5], [.32, .66], [-.2, .82], [-.24, .7]], x, green); sides(m, [[.42, .4], [.36, .47], [-.24, .66], [-.24, .5]], x, red);
  m.add('gloss', stripe([[1.1, .655, 0], [1.0, .705, .1], [.62, .775, 0]], .3, .02), green, [.2, 0, 0]); m.add('gloss', stripe([[1.1, .655, 0], [1.0, .705, .1], [.62, .775, 0]], .3, .02), red, [-.2, 0, 0]);
  for (const s of [-1, 1]) m.add(roundel('14'), disc(.15), 0xffffff, [s * (x + .03), .56, .12], [0, s * PI / 2, 0]);
  // Four lamps on the nose
  box(m, 'satin', BLACK, [1.0, .07, .1], [0, .57, 1.28]); lamps(m, .14, .66, 1.32, .095); lamps(m, .4, .66, 1.3, .095);
  box(m, 'satin', BLACK, [1.1, .09, .04], [0, .38, 1.42]); m.add('satin', across([[1.5, .22], [1.44, .3, .02], [1.3, .3], [1.3, .22]], 1.3, .02), BLACK);
  box(m, 'satin', BLACK, [1.16, .22, .03], [0, .72, -1.325]); rounds(m, [.42], .74, -1.34, .1); pipes(m, [-.14, -.02, .1], .44, -1.37);
  const wing = w => { w.add('gloss', across([[-1.08, .9], [-1.22, .95, .03], [-1.42, 1.06], [-1.42, 1.01], [-1.32, .88]], 1.28, .02), paint); w.add('gloss', across([[-.34, 1.26], [-.4, 1.33, .02], [-.68, 1.37], [-.68, 1.33], [-.46, 1.25]], .94, .01), BLACK); };
  return {body: m, hub: 0xf0c02a, rim: 'five', wide: .61, rear: .33, key: [0, .92, -.96, -.3], wing, deck: [.9, -1.2, 1.15], roof: [1.26, -.2]};
}
// Blue with gold wheels. Six small stars on the door.
function pleiad(paint) {
  const m = new Model(), W = 1.38, x = W / 2, gold = 0xd9a93a, star = 0xffd95a;
  chassis(m);
  const bend = v => { v.x *= 1 - .22 * Math.max(0, Math.abs(v.z - .04) - .85) ** 2; };
  m.add('gloss', hull([[1.4, .46, .1], [1.34, .68, .12], [.56, .85, .16], [-.86, .9, .1], [-1.3, .88, .08], [-1.34, .5, .08]], W, .1, bend), paint);
  cabin(m, {glass: [[.64, .83], [.14, 1.25, .14], [-.5, 1.27, .16], [-1.02, .9]], width: 1.16, tuck: .36, paint, roof: [[.22, 1.2, .03], [.12, 1.3, .08], [-.5, 1.32, .1], [-.64, 1.2, .03]],
    posts: [[[.68, .85], [.58, .85], [.12, 1.23], [.22, 1.23]], [[-.2, .88], [-.28, .88], [-.28, 1.24], [-.21, 1.24]], [[-.66, .9], [-1.04, .9], [-.62, 1.24], [-.5, 1.24]]]});
  flares(m, W + .12, paint, {far: .47, bevel: .045});
  // The scoop, with a vent each side
  m.add('gloss', across([[1.0, .76], [.96, .88, .03], [.62, .9, .05], [.52, .84]], .5, .03), paint); box(m, 'satin', BLACK, [.4, .07, .02], [0, .825, .995], [-.2, 0, 0]);
  pair(m, 'satin', BLACK, [.17, .015, .2], [.42, .815, .84], [.21, 0, 0], .006);
  pair(m, 'gloss', 0xfff3c4, [.3, .13, .06], [.46, .63, 1.33], [0, .16, 0], .04); box(m, 'satin', BLACK, [.42, .1, .04], [0, .64, 1.375]); box(m, 'metal', CHROME, [.1, .05, .03], [0, .64, 1.395], [0, 0, 0], .024);
  box(m, 'satin', BLACK, [.7, .12, .04], [0, .42, 1.385]); for (const s of [-1, 1]) { m.add('satin', cyl(.13, .13, .04, 20), BLACK, [s * .5, .43, 1.34], [PI / 2, 0, 0]); m.add('gloss', ball(.1, 16), 0xffe08a, [s * .5, .43, 1.355], [0, 0, 0], [1, 1, .4]); }
  [[.17, .7, .034], [.06, .74, .026], [.08, .64, .026], [-.02, .69, .026], [-.05, .6, .026], [.03, .56, .026]].forEach(([z, y, r]) => { for (const s of [-1, 1]) m.add('gloss', extrude(outline(Array.from({length: 10}, (_, i) => { const a = PI / 2 + i / 10 * TAU, q = i % 2 ? r * .9 : r * 2.1; return [Math.cos(a) * q, Math.sin(a) * q]; })), .012, 0), star, [s * (x + .004), y, z], [0, s * PI / 2, 0]); });
  pair(m, 'gloss', 0xd1121f, [.34, .14, .05], [.42, .72, -1.325], [0, -.1, 0], .03); box(m, 'gloss', paint, [1.3, .14, .1], [0, .4, -1.33], [0, 0, 0], .04); pipes(m, [-.44], .3, -1.37, .06);
  mirrors(m, paint, .7, .93, .5);
  const wing = w => { pair(w, 'gloss', paint, [.06, .28, .16], [.46, 1.0, -1.2], [-.16, 0, 0], .025); w.add('gloss', across([[-1.04, 1.15, .02], [-1.36, 1.2], [-1.36, 1.155], [-1.06, 1.1, .02]], 1.26, .015), paint); pair(w, 'gloss', paint, [.05, .24, .3], [.6, 1.04, -1.2], [-.1, 0, .12], .02); };
  return {body: m, hub: gold, rim: 'spokes', wide: .61, key: [0, .93, -.96, -.5], wing, deck: [.89, -1.2, 1.15], roof: [1.32, -.24]};
}
// White over black, lamps up
function panda(paint) {
  const m = new Model(), W = 1.34, x = W / 2;
  chassis(m);
  m.add('gloss', hull([[1.42, .46, .05], [1.4, .62, .06], [.56, .82, .12], [-1.12, .88, .06], [-1.34, .82, .05]], W, .06), paint);
  cabin(m, {glass: [[.62, .8], [.14, 1.19, .1], [-.5, 1.2, .1], [-1.22, .86]], width: 1.16, tuck: .34, belt: .8, paint, roof: [[.22, 1.14, .03], [.12, 1.235, .06], [-.5, 1.25, .06], [-.66, 1.13, .03]],
    posts: [[[.66, .82], [.56, .82], [.12, 1.17], [.22, 1.17]], [[-.18, .85], [-.3, .85], [-.32, 1.18], [-.22, 1.18]], [[-.72, .87], [-1.24, .87], [-.66, 1.18], [-.52, 1.18]]]});
  // Black from the door handles down
  sides(m, [[.46, .27], [.46, .55], [-.26, .55], [-.26, .27]], x, BLACK); sides(m, [[1.36, .36], [1.36, .55], [1.2, .55], [1.26, .36]], x, BLACK); sides(m, [[-1.05, .36], [-1.0, .55], [-1.3, .55], [-1.3, .36]], x, BLACK);
  flares(m, W + .03, BLACK, {far: .43, bevel: .01}); sides(m, [[1.36, .655], [1.1, .7], [-1.3, .7], [-1.3, .68], [1.1, .68]], x, BLACK);
  box(m, 'satin', BLACK, [1.36, .19, .14], [0, .42, 1.37], [0, 0, 0], .05); box(m, 'satin', BLACK, [1.36, .19, .12], [0, .42, -1.33], [0, 0, 0], .05); pair(m, 'gloss', 0xff8a1f, [.26, .08, .03], [.42, .44, 1.44]);
  box(m, 'satin', BLACK, [.9, .05, .03], [0, .575, 1.41]);
  // Pop-up lamps
  pair(m, 'gloss', paint, [.3, .17, .17], [.44, .8, 1.14], [0, 0, 0], .03); pair(m, 'gloss', 0xfff3c4, [.24, .11, .03], [.44, .8, 1.23]);
  pair(m, 'gloss', 0xd1121f, [.34, .13, .04], [.42, .7, -1.345]); pair(m, 'gloss', 0xff8a1f, [.1, .13, .045], [.58, .7, -1.345]); box(m, 'satin', BLACK, [.5, .13, .03], [0, .7, -1.345]); pipes(m, [-.4], .29, -1.38, .055);
  mirrors(m, BLACK, .68, .9, .5);
  const wing = w => w.add('satin', across([[-1.08, .88], [-1.18, .95, .03], [-1.38, .99], [-1.38, .95], [-1.3, .85]], 1.22, .015), BLACK);
  return {body: m, hub: 0x2b2d35, rim: 'spokes', wide: .59, key: [0, 1.0, -.98, -.75], wing, deck: [.87, -1.22, 1.1], roof: [1.25, -.22]};
}
// Big, square-shouldered and purple, with four round tail lights
function midnight(paint) {
  const m = new Model(), W = 1.44, x = W / 2;
  chassis(m);
  const bend = v => { v.x *= 1 - .16 * Math.max(0, Math.abs(v.z - .04) - .95) ** 2; };
  m.add('gloss', hull([[1.42, .44, .05], [1.38, .68, .07], [.56, .84, .1], [-.86, .9, .06], [-1.34, .9, .05]], W, .07, bend), paint);
  cabin(m, {glass: [[.62, .82], [.16, 1.24, .1], [-.54, 1.26, .1], [-1.0, .9]], width: 1.2, tuck: .34, paint, roof: [[.24, 1.19, .03], [.14, 1.29, .06], [-.54, 1.31, .07], [-.68, 1.19, .03]],
    posts: [[[.66, .84], [.56, .84], [.14, 1.22], [.24, 1.22]], [[-.2, .88], [-.28, .88], [-.3, 1.24], [-.22, 1.24]], [[-.6, .9], [-1.02, .9], [-.64, 1.24], [-.5, 1.24]]]});
  flares(m, W + .08, paint, {far: .46, bevel: .035}); sides(m, [[.48, .26], [.48, .34], [-.26, .34], [-.26, .26]], x + .01, paint, null, .07);
  sides(m, [[.47, .5], [.47, .62], [.36, .66], [.4, .5]], x, BLACK);
  m.add('gloss', across([[1.16, .73], [1.1, .775, .03], [.66, .87, .04], [.58, .84]], .74, .02), paint); pair(m, 'satin', BLACK, [.14, .015, .22], [.24, .83, .84], [.22, 0, 0], .006);
  // Narrow lamps and a deep mouth
  pair(m, 'gloss', 0xf2f6ff, [.34, .12, .05], [.48, .62, 1.375], [0, .1, .08], .03); box(m, 'satin', BLACK, [.5, .08, .04], [0, .6, 1.41]); box(m, 'satin', BLACK, [1.0, .15, .05], [0, .42, 1.4]); box(m, 'metal', 0xaeb5c2, [.8, .1, .02], [0, .42, 1.42]);
  m.add('satin', across([[1.52, .22], [1.48, .27, .02], [1.3, .29], [1.3, .22]], 1.4, .02), BLACK);
  box(m, 'satin', 0x22242c, [1.24, .2, .03], [0, .72, -1.345]); rounds(m, [.27, .5], .72, -1.365, .085); m.add('satin', across([[-1.28, .28], [-1.28, .36], [-1.42, .34], [-1.42, .26]], 1.1, .01), BLACK); pipes(m, [-.42], .4, -1.4, .07);
  mirrors(m, paint, .73, .92, .48);
  const wing = w => { pair(w, 'gloss', paint, [.05, .24, .2], [.44, 1.0, -1.2], [-.1, 0, 0], .02); w.add('gloss', across([[-1.0, 1.06, .02], [-1.38, 1.09], [-1.38, 1.055], [-1.02, 1.02, .02]], 1.3, .012), paint); w.add('satin', across([[-1.04, 1.16, .02], [-1.42, 1.22], [-1.42, 1.18], [-1.06, 1.12, .02]], 1.34, .012), BLACK); pair(w, 'gloss', paint, [.04, .2, .44], [.67, 1.1, -1.21], [0, 0, 0], .015); };
  return {body: m, hub: 0xb98a4a, rim: 'five', wide: .63, key: [0, .93, -.92, -.45], wing, deck: [.9, -1.2, 1.2], roof: [1.31, -.24]};
}
// Hardly a straight line on it
function rotor(paint) {
  const m = new Model(), W = 1.42;
  chassis(m);
  const bend = v => { v.x *= 1 - .2 * Math.max(0, Math.abs(v.z - .06) - .7) ** 2 - .05 * Math.exp(-(((v.z - .08) / .5) ** 2)) - .5 * Math.max(0, v.y - .6) ** 1.5; };
  m.add('gloss', hull([[1.42, .38, .1], [1.3, .56, .22], [.96, .76, .24], [.5, .77, .2], [-.3, .84, .2], [-.72, .89, .26], [-1.24, .82, .16], [-1.36, .6, .12]], W, .085, bend), paint);
  cabin(m, {glass: [[.56, .74], [.04, 1.16, .26], [-.36, 1.17, .3], [-1.0, .84]], width: 1.1, tuck: .46, belt: .76, bevel: .12, paint, roof: [[.14, 1.09, .05], [.04, 1.19, .14], [-.34, 1.21, .16], [-.56, 1.1, .05]],
    posts: [[[-.3, .84], [-.9, .86], [-.6, 1.1], [-.4, 1.1]]]});
  // Low mouth, pop-up lids flush with the nose
  box(m, 'satin', BLACK, [.62, .13, .08], [0, .38, 1.37], [0, 0, 0], .05); pair(m, 'satin', BLACK, [.2, .1, .08], [.5, .4, 1.28], [0, .4, 0], .04); pair(m, 'gloss', 0xff8a1f, [.18, .05, .05], [.5, .48, 1.29], [0, .4, 0], .02);
  pair(m, 'gloss', paint, [.28, .02, .26], [.42, .715, 1.06], [.42, 0, -.1], .01); pair(m, 'satin', BLACK, [.3, .006, .29], [.42, .707, 1.06], [.42, 0, -.1], .003);
  pair(m, 'satin', BLACK, [.02, .13, .07], [.665, .5, .42], [.25, 0, 0], .01);
  // One dark band with the lights in it
  m.add('gloss', across([[-1.28, .6], [-1.28, .75, .03], [-1.365, .72, .03], [-1.385, .6]], 1.16, .05, v => { v.z += .1 * v.x * v.x; }), 0x26090c); rounds(m, [.24, .42], .67, -1.36, .068); pipes(m, [.36], .34, -1.36, .065);
  mirrors(m, paint, .66, .84, .42);
  const wing = w => { pair(w, 'gloss', paint, [.08, .16, .12], [.46, .9, -1.16], [-.3, 0, 0], .03); w.add('gloss', across([[-.98, .97, .03], [-1.34, 1.04, .02], [-1.34, 1.0], [-1.0, .92, .03]], 1.18, .02, v => { v.y -= .1 * v.x * v.x; v.z += .12 * v.x * v.x; }), paint); };
  return {body: m, hub: 0xe8ebf2, rim: 'five', wide: .6, key: [0, .9, -.86, -.5], wing, deck: [.84, -1.16, 1.1], roof: [1.205, -.16]};
}
// A long bonnet and a wing you could stand under
function tensec(paint) {
  const m = new Model(), W = 1.44, x = W / 2;
  chassis(m);
  const bend = v => { v.x *= 1 - .18 * Math.max(0, Math.abs(v.z - .04) - .78) ** 2 - .4 * Math.max(0, v.y - .62) ** 1.5; };
  m.add('gloss', hull([[1.44, .42, .1], [1.34, .62, .16], [.5, .82, .2], [-.5, .87, .1], [-1.2, .9, .16], [-1.36, .72, .12]], W, .085, bend), paint);
  cabin(m, {glass: [[.5, .8], [-.02, 1.21, .2], [-.46, 1.22, .24], [-1.08, .88]], width: 1.16, tuck: .42, belt: .8, bevel: .1, paint, roof: [[.08, 1.14, .04], [-.04, 1.245, .12], [-.46, 1.26, .14], [-.66, 1.14, .04]],
    posts: [[[.54, .82], [.44, .82], [-.02, 1.17], [.08, 1.17]], [[-.56, .88], [-1.02, .89], [-.66, 1.17], [-.48, 1.17]]]});
  // Dark decals sweeping up the flank
  sides(m, [[.44, .4], [.3, .5], [-.3, .66], [-1.0, .72], [-.3, .58], [.2, .42]], x - .002, BLACK, bend); sides(m, [[.4, .33], [.2, .39], [-.25, .5], [.1, .36]], x - .002, 0xffd21a, bend);
  // One wide lamp a side in a dark surround, wide mouth
  sunk(m, [.48, .675, 1.2], .1, .85, .3, 0xfff3d4, 1.35);
  box(m, 'satin', BLACK, [.66, .17, .08], [0, .42, 1.4], [0, 0, 0], .05); pair(m, 'satin', BLACK, [.2, .12, .08], [.5, .42, 1.3], [0, .3, 0], .04); m.add('satin', across([[1.5, .22], [1.46, .27, .02], [1.3, .28], [1.3, .22]], 1.24, .02), BLACK);
  pair(m, 'satin', BLACK, [.14, .012, .2], [.24, .775, .92], [.24, 0, 0], .005);
  pair(m, 'satin', 0x26090c, [.44, .18, .05], [.42, .7, -1.325], [0, -.16, 0], .07); rounds(m, [.32, .5], .7, -1.345, .07); pipes(m, [.4], .36, -1.37, .085);
  mirrors(m, paint, .7, .89, .36);
  // The hoop
  const wing = w => w.add('gloss', tube([[-.58, .84, -1.06], [-.6, 1.04, -1.12], [-.54, 1.2, -1.18], [-.3, 1.26, -1.22], [0, 1.275, -1.23], [.3, 1.26, -1.22], [.54, 1.2, -1.18], [.6, 1.04, -1.12], [.58, .84, -1.06]], .075, 48, 10).scale(1, 1, 1).translate(0, 0, 0), paint);
  return {body: m, hub: 0xeef0f5, rim: 'spokes', wide: .62, key: [0, .92, -.94, -.45], wing, deck: [.9, -1.16, 1.15], roof: [1.255, -.24]};
}
// Red. The wing is part of the body, and the engine shows through the slats
function quaranta(paint) {
  const m = new Model(), W = 1.44, x = W / 2;
  chassis(m);
  const bend = v => { v.x *= 1 - .24 * Math.max(0, v.z - .75) ** 2; };
  m.add('gloss', hull([[1.54, .36, .04], [1.5, .45, .05], [.96, .7, .1], [.6, .75, .1], [-.3, .86, .1], [-1.34, .9, .03]], W, .07, bend, .38, .35), paint);
  cabin(m, {glass: [[.68, .72], [.08, 1.1, .12], [-.32, 1.13, .1], [-1.02, .88]], width: 1.16, tuck: .46, belt: .76, paint, roof: [[.18, 1.05, .03], [.08, 1.14, .07], [-.32, 1.17, .05], [-.42, 1.05, .03]],
    posts: [[[-.24, .84], [-1.0, .88], [-.46, 1.1], [-.3, 1.1]]]});
  for (let i = 0; i < 6; i++) box(m, 'satin', 0x2c2f38, [.8, .014, .05], [0, 1.085 - i * .035, -.5 - i * .085], [-.1, 0, 0], .005);
  // The dark line all the way round, and ducts behind the door
  const line = .49; sides(m, [[.46, line], [.46, line + .022], [-.26, line + .022], [-.26, line]], x, BLACK); sides(m, [[-1.05, line], [-1.03, line + .022], [-1.3, line + .022], [-1.3, line]], x, BLACK);
  sides(m, [[-.02, .6], [-.1, .74], [-.25, .76], [-.25, .62]], x, BLACK); sides(m, [[.16, .32], [.06, .42], [-.24, .42], [-.24, .32]], x, BLACK);
  for (const s of [-1, 1]) m.add('satin', rbox(.17, .012, .2, .005), BLACK, [s * .2, .735, .74], [.14, 0, 0]);
  // Flat nose: lids, strip lamps and three mouths
  pair(m, 'gloss', 0xf6f7fa, [.3, .07, .05], [.4, .49, 1.44], [0, .2, 0], .02); pair(m, 'gloss', 0xff8a1f, [.07, .07, .06], [.55, .49, 1.39], [0, .3, 0], .02);
  pair(m, 'satin', BLACK, [.26, .008, .19], [.4, .62, 1.15], [.43, 0, 0], .003); box(m, 'satin', BLACK, [.52, .09, .05], [0, .37, 1.52]); pair(m, 'satin', BLACK, [.2, .08, .05], [.41, .37, 1.46], [0, .2, 0]);
  box(m, 'satin', 0x22242b, [1.3, .28, .03], [0, .64, -1.335]); rounds(m, [.3, .5], .7, -1.355, .075); pipes(m, [-.11, 0, .11], .42, -1.39, .05); box(m, 'satin', BLACK, [1.36, .1, .08], [0, .32, -1.32]);
  mirrors(m, paint, .64, .88, .42);
  const wing = w => { pair(w, 'gloss', paint, [.06, .36, .5], [.685, 1.02, -1.12], [0, 0, 0], .025); w.add('gloss', across([[-.92, 1.2, .03], [-1.38, 1.24, .02], [-1.38, 1.18], [-.94, 1.14, .03]], 1.43, .02), paint); };
  return {body: m, hub: 0xe4e7ee, rim: 'five', wide: .63, rear: .33, key: [0, .92, -.96, -.25], wing, deck: [.9, -1.16, 1.25], roof: [1.17, -.12]};
}
// One line from the nose to the top of the windscreen
function cuneo(paint) {
  const m = new Model(), W = 1.38, x = W / 2, gold = 0xd6a93c;
  chassis(m);
  const bend = v => { v.x *= 1 - .3 * Math.max(0, v.z - .9) ** 2; };
  m.add('gloss', hull([[1.62, .33, .02], [1.6, .385, .02], [.98, .685, .05], [.6, .74, .05], [-.2, .84, .04], [-.9, .92, .04], [-1.3, .84, .03], [-1.36, .56, .03]], W, .05, bend, .38, .345), paint);
  cabin(m, {glass: [[.72, .66], [.04, 1.05, .05], [-.3, 1.08, .04], [-.62, .9]], width: 1.16, tuck: .6, belt: .74, paint, roof: [[.1, 1.0, .02], [.03, 1.085, .03], [-.34, 1.115, .03], [-.42, 1.0, .02]],
    posts: [[[-.2, .84], [-.66, .9], [-.42, 1.05], [-.26, 1.05]]]});
  // Shoulders behind the cabin, with the boxes that feed the engine
  pair(m, 'gloss', paint, [.3, .16, .66], [.42, .93, -.72], [.02, 0, -.12], .03); pair(m, 'satin', BLACK, [.22, .11, .02], [.43, .95, -.385], [.02, 0, -.12]);
  for (let i = 0; i < 5; i++) box(m, 'satin', 0x31343e, [.42, .016, .07], [0, .965 - i * .008, -.52 - i * .12], [.06, 0, 0], .006);
  sides(m, [[-.02, .5], [.06, .66], [-.25, .76], [-.25, .6]], x, 0x0a0b0e); sides(m, [[.47, .445], [.47, .46], [-.27, .46], [-.27, .445]], x + .002, gold);
  flares(m, W + .2, paint, {far: .46, bevel: .03, from: -.05});
  pair(m, 'gloss', 0xff8a1f, [.26, .06, .04], [.36, .42, 1.52], [-.4, .16, 0], .015); pair(m, 'satin', BLACK, [.26, .008, .2], [.37, .575, 1.215], [.45, 0, 0], .003); m.add('satin', across([[1.68, .22], [1.63, .27, .02], [1.3, .29], [1.3, .22]], 1.16, .02), BLACK);
  m.add('satin', across([[-1.32, .6], [-1.3, .78], [-1.36, .77], [-1.385, .6]], 1.2, .01), 0x2a2d35); pair(m, 'gloss', 0xe0181f, [.3, .12, .04], [.4, .69, -1.37], [-.1, 0, 0]); pair(m, 'gloss', 0xff8a1f, [.09, .12, .045], [.56, .69, -1.37], [-.1, 0, 0]); pipes(m, [-.34, -.22, .22, .34], .4, -1.38, .05);
  mirrors(m, paint, .64, .83, .42);
  // Swept back in a V
  const wing = w => { pair(w, 'gloss', paint, [.05, .28, .16], [.44, 1.0, -1.16], [-.4, 0, 0], .02); w.add('gloss', across([[-1.0, 1.17, .02], [-1.34, 1.24], [-1.34, 1.2], [-1.02, 1.13, .02]], 1.4, .01, v => { v.z -= .28 * Math.abs(v.x) - .1; }), paint); };
  return {body: m, hub: gold, rim: 'dial', wide: .63, rear: .34, key: [0, .95, -.98, -.2], wing, deck: [.86, -1.2, 1.15], roof: [1.115, -.14]};
}
// Round eyes, sloping back, and a small tail that kicks up. The wheels match the stripe.
function elfer(paint) {
  const m = new Model(), W = 1.36, x = W / 2, green = 0x1f8f4e;
  chassis(m);
  const bend = v => { v.x *= 1 - .22 * Math.max(0, Math.abs(v.z) - .7) ** 2 - .6 * Math.max(0, v.y - .58) ** 1.5; };
  m.add('gloss', hull([[1.38, .42, .1], [1.3, .6, .16], [.62, .78, .2], [-.4, .86, .1], [-1.0, .84, .26], [-1.34, .6, .14]], W, .075, bend, .38, .35), paint);
  cabin(m, {glass: [[.56, .78], [.16, 1.19, .2], [-.32, 1.22, .3], [-1.08, .8]], width: 1.12, tuck: .4, belt: .8, bevel: .1, paint, roof: [[.24, 1.12, .04], [.14, 1.225, .1], [-.3, 1.255, .2], [-.62, 1.1, .05]],
    posts: [[[.6, .8], [.52, .8], [.14, 1.15], [.22, 1.15]], [[-.14, .85], [-.21, .85], [-.22, 1.18], [-.15, 1.18]], [[-.66, .84], [-1.1, .78], [-.64, 1.12], [-.5, 1.14]]]});
  // Wings that stand up over the lamps
  for (const s of [-1, 1]) { m.add('gloss', new T.SphereGeometry(.2, 20, 14), paint, [s * .5, .6, 1.0], [0, 0, 0], [.95, 1.08, 1.9]); m.add('metal', cyl(.178, .178, .05, 24), CHROME, [s * .5, .62, 1.335], [PI / 2 - .3, 0, 0]); m.add('gloss', ball(.145, 18), 0xffe9a8, [s * .5, .63, 1.355], [-.3, 0, 0], [1, 1, .45]); }
  flares(m, W + .1, paint, {far: .45, bevel: .045, at: [REAR]});
  sides(m, [[.46, .31], [.46, .385], [-.26, .385], [-.26, .31]], x, green); sides(m, [[.46, .4], [.46, .415], [-.26, .415], [-.26, .4]], x, green);
  for (const s of [-1, 1]) m.add(roundel('27'), disc(.16), 0xffffff, [s * (x + .008), .62, .12], [0, s * PI / 2, 0]);
  box(m, 'gloss', paint, [1.14, .13, .12], [0, .41, 1.35], [0, 0, 0], .05); box(m, 'satin', BLACK, [.9, .035, .02], [0, .41, 1.415]); pair(m, 'gloss', 0xff8a1f, [.14, .07, .04], [.44, .41, 1.405], [0, .1, 0]); pair(m, 'satin', BLACK, [.16, .04, .03], [.22, .51, 1.375]);
  box(m, 'gloss', paint, [1.14, .13, .12], [0, .41, -1.33], [0, 0, 0], .05); pair(m, 'gloss', 0xd1121f, [.22, .11, .05], [.48, .56, -1.28], [0, -.3, 0]); box(m, 'gloss', 0x8f0f16, [.7, .06, .03], [0, .56, -1.335]); pipes(m, [-.4], .3, -1.36, .055);
  mirrors(m, CHROME, .64, .9, .46);
  const wing = w => w.add('gloss', across([[-.8, .9], [-1.0, .97, .1], [-1.34, 1.08, .02], [-1.33, 1.02, .02], [-1.2, .74]], .96, .04, v => { v.x *= 1 - .12 * Math.max(0, v.y - .9); }), paint);
  return {body: m, hub: green, rim: 'petal', wide: .58, rear: .33, key: [0, .98, -.86, -.55], wing, deck: [.82, -1.1, 1], roof: [1.25, -.16]};
}
// Hip-high, light blue, with orange down the middle
function sarthe(paint) {
  const m = new Model(), W = 1.44, x = W / 2, orange = 0xf26b1d;
  chassis(m);
  const top = [[1.46, .34, .08], [1.32, .54, .2], [.94, .74, .22], [.52, .7, .14], [-.3, .78, .1], [-.7, .84, .24], [-1.24, .82, .1], [-1.34, .74, .04]];
  const bend = v => { v.x *= 1 - .2 * Math.max(0, v.z - .7) ** 2 - .05 * Math.max(0, -v.z - .9) - .5 * Math.max(0, v.y - .55) ** 1.5; };
  m.add('gloss', hull(top, W, .075, bend, .38, .35), paint);
  cabin(m, {glass: [[.62, .68], [.12, 1.03, .18], [-.28, 1.05, .1], [-1.0, .8]], width: 1.08, tuck: .5, belt: .72, bevel: .1, paint, roof: [[.2, .97, .04], [.1, 1.065, .1], [-.28, 1.09, .08], [-.44, .97, .03]],
    posts: [[[-.3, .78], [-.98, .82], [-.44, 1.02], [-.34, 1.02]]]});
  m.add('gloss', across([[-.4, 1.0], [-.44, 1.03, .03], [-1.1, .86, .05], [-1.1, .8], [-.4, .8]], .5, .03), paint);
  const line = [[1.4, .43, 0], [1.32, .54, .2], [.94, .74, .22], [.6, .71, 0]];
  m.add('gloss', stripe(line, .3, .016), orange); m.add('gloss', stripe([[.14, 1.06, 0], [.1, 1.068, .06], [-.28, 1.092, .08], [-.38, 1.05, 0]], .3, .012), orange); m.add('gloss', stripe([[-.46, 1.03, 0], [-1.08, .868, 0]], .3, .012), orange);
  m.add('gloss', across([[1.47, .33], [1.45, .4, .03], [1.34, .5], [1.34, .33]], .3, .01), orange);
  for (const s of [-1, 1]) m.add(roundel('6'), disc(.18), 0xffffff, [s * (x + .008), .53, .1], [0, s * PI / 2, 0]);
  m.add(roundel('6'), disc(.17), 0xffffff, [-.38, .745, .8], [-PI / 2, 0, 0]);
  sides(m, [[-.06, .66], [-.14, .74], [-.27, .77], [-.25, .66]], x - .003, BLACK);
  // One round lamp a side in a dark surround, two vents between them
  sunk(m, [.48, .585, 1.22], .1, .8, .3, 0xffe08a);
  pair(m, 'satin', BLACK, [.17, .012, .14], [.27, .665, 1.12], [.5, 0, 0], .005); box(m, 'satin', BLACK, [.5, .08, .06], [0, .36, 1.43], [0, 0, 0], .03);
  box(m, 'satin', 0x22242b, [1.14, .26, .03], [0, .58, -1.335]); rounds(m, [.44], .6, -1.35, .075); pipes(m, [-.14, .14], .62, -1.4, .055);
  const wing = w => w.add('gloss', across([[-1.14, .82], [-1.24, .88, .03], [-1.36, .94], [-1.36, .9], [-1.3, .78]], 1.26, .015), paint);
  return {body: m, hub: orange, rim: 'spokes', wide: .62, rear: .33, key: [0, .87, -1.0, -.3], wing, deck: [.83, -1.2, 1.15], roof: [1.09, -.1]};
}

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

const MODELS = {comet, beetle, vintage, hotrod, petit, vier, strata, pleiad, panda, midnight, rotor, tensec, quaranta, cuneo, elfer, sarthe};
// A car as written down by garage.js
export function makeCar(text) {
  const look = readLook(text), paint = partOf('paint', look.paint).color ?? carById(look.car).paint;
  const {body, hub, rim = 'star', wide = .575, rear = .3, key: [kx, ky, kz, lean], wing = WINGS.none, deck, roof: [hy, hz]} = MODELS[look.car](paint);
  if (look.wing === 'own') wing(body); else WINGS[look.wing](body, deck, paint);
  const root = new T.Group(), shellNode = body.group('body'), inner = new T.Group();
  // The body node bobs around the ride height, as in the kit's model.
  while (shellNode.children.length) inner.add(shellNode.children[0]);
  inner.position.y = -RIDE; shellNode.add(inner); shellNode.position.y = RIDE; root.add(shellNode);
  const key = windKey(partOf('key', look.key).color, look.key === 'glow'); key.rotation.order = 'YXZ';
  const mount = new T.Group(); mount.position.set(kx, ky, kz); mount.rotation.x = lean; mount.scale.setScalar(1.25); mount.add(key); inner.add(mount);
  if (look.hat !== 'own') {
    const m = new Model(), hat = (HATS[look.hat](m) ?? m).group('hat');
    hat.position.set(0, hy - .02, hz); hat.rotation.x = -.05; hat.scale.setScalar(SIZES[look.hat] ?? 1); inner.add(hat);
  }
  const small = look.wheels === 'own' ? [hub, rim] : [look.wheels === 'mesh' ? 0xe0ae3c : look.wheels === 'wood' ? 0xc99759 : 0xf2f4f8, look.wheels];
  const front = wheel(.3, .28, ...small), back = rear === .3 ? front : wheel(rear, .36, ...small);
  for (const [name, x, z] of [['back-left', wide, REAR], ['back-right', -wide, REAR], ['front-left', wide, FRONT], ['front-right', -wide, FRONT]]) {
    const tail = z === REAR, w = (tail ? back : front).group('wheel-' + name); w.position.set(x, tail ? rear : .3, z); root.add(w);
  }
  return root;
}

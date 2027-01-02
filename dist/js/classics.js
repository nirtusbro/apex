// The cars that recall real ones, in metres. `d` is measured back from the nose, `h` up from the floor and `x` out from the middle.
// Made-up names and no real badges, so what a car is has to come from its shape and its colours.
import {Model, PI, rbox, cyl} from './shapes.js';
import {tub, text, blade, lamp, pipe, finish, spokes, holes, LENS, AMBER, RED, GLASS, BLACK, GAP, CHROME} from './bodywork.js';

const WHITE = 0xf4f5f7, SEAM = .009;
const box = (m, look, color, [w, h, l], at, turn = [0, 0, 0], r = .015) => m.add(look, rbox(w, h, l, r), color, at, turn);
const pair = (m, look, color, size, [x, h, z], [rx, ry, rz] = [0, 0, 0], r) => { for (const s of [-1, 1]) box(m, look, color, size, [s * x, h, z], [rx, s * ry, s * rz], r); };
// What is dark between the wheels
const belly = (m, long, wide, h = .36, from = .3) => box(m, 'satin', 0x101116, [wide, h, long - from - .7], [0, .15 + h / 2, .35 - from / 2], undefined, .04);
const mirrors = (m, color, [x, h, z], size = [.17, .11, .09]) => { pair(m, 'gloss', color, size, [x, h, z], [0, .15, 0], .035); pair(m, 'satin', 0x9fb0c4, [size[0] * .8, size[1] * .74, .01], [x, h, z - size[2] / 2], [0, .15, 0], .004); };
// Glass with its rubber around it: a dark shape, and the pane on top of it
const pane = (c, view, points, rim = .014) => {
  const cx = points.reduce((n, p) => n + p[0], 0) / points.length, cy = points.reduce((n, p) => n + p[1], 0) / points.length;
  c.shape(view, points.map(([a, b, r = .03]) => [a + Math.sign(a - cx) * rim, b + Math.sign(b - cy) * rim, r + rim]), GAP, {look: 'satin', both: view === 'side'});
  return c.shape(view, points.map(([a, b, r = .03]) => [a, b, r]), GLASS, {lift: 1, both: view === 'side'});
};
const across = points => [...points, ...points.toReversed().map(([x, y, r]) => [-x, y, r])];

// The one in the photograph: white with four colours, and a black wing off the back of the roof
export function petit(paint) {
  const m = new Model(), long = 3.82, mid = long / 2, [red, navy, yellow, blue] = [0xd81e16, 0x141b3c, 0xf7b500, 0x1f6fd0];
  belly(m, long, 1.16);
  const b = tub(m, paint, mid, {
    front: [[.2, .05], [.32, 0], [.5, 0], [.55, .05], [.74, .1]], rear: [[.25, 3.74], [.38, 3.82], [.52, 3.82], [.58, 3.76], [.95, 3.67]],
    plan: [[0, .74], [.7, .79], [1.4, .785], [2.3, .8], [3.2, .84], [3.82, .78]], lean: [[.2, .96], [.45, 1], [.72, .995], [.95, .95]],
    low: [[0, .24], [3, .2], [3.82, .3]], edge: [[0, .71], [.95, .88], [1.7, .91], [3.7, .95]], top: [[0, .73], [.95, .93], [3.7, .97]],
    nose: [.17, 3.6], tail: [.16, 3.6], r: .04, arches: [{at: .74, h: .32, r: .345, out: .045, reach: .12}, {at: 3.25, h: .32, r: .355, out: .05, reach: .14}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.86, 1.0], [1.27, 1.66]], rear: [[.9, 3.73], [1.27, 3.36]], plan: .765, lean: [[.86, 1], [.95, .985], [1.3, .81]], low: .86, edge: [[1, 1.25], [2.3, 1.295], [3.7, 1.265]], top: [[1, 1.29], [2.3, 1.353], [3.7, 1.32]], nose: [.17, 2.8], tail: [.12, 3.4]});
  pane(c, 'nose', across([[.66, .945], [.565, 1.235]])); pane(c, 'tail', across([[.6, 1.02], [.52, 1.23]]));
  pane(c, 'side', [[1.36, .945], [2.3, .955], [2.3, 1.235], [1.84, 1.235]]); pane(c, 'side', [[2.44, .96], [3.22, .985], [2.98, 1.235], [2.44, 1.24]]);
  c.line('side', [[1.66, .95], [1.66, 1.13]], .02, GAP);
  // The colours come down off the bonnet behind the front wheel, run along the sill and rise over the back one
  [red, navy, yellow, blue].forEach((color, i) => { const o = i * .066; b.line('side', [[.98 - o * .7, .865 - o * .6], [1.16 - o * .5, .80 - o, .12], [1.68 - o, .3]], .07, color, {look: 'gloss', lift: 1 + i * .5}); });
  b.shape('side', [[1.36, .3], [1.5, .22], [2.92, .22], [2.92, .44], [1.44, .42]], blue);
  b.shape('side', [[2.3, .42], [2.62, .66, .1], [3.63, .62], [3.63, .5], [2.9, .4]], blue);
  [red, navy, yellow].forEach((color, i) => { const o = i * .05; b.line('side', [[2.34 + o * .5, .56 - o], [2.66 + o * .3, .81 - o, .12], [3.63, .77 - o]], .052, color, {look: 'gloss', lift: 1 + i * .5}); });
  // Doors, and the intake behind them
  b.line('side', [[1.24, .87], [1.3, .28], [2.3, .26], [2.38, .89]], SEAM, GAP, {lift: 2}); c.line('side', [[2.37, .9], [2.37, 1.25]], SEAM, GAP);
  b.shape('side', [[2.5, .4, .02], [2.56, .62, .02], [2.78, .64, .02], [2.74, .4, .02]], BLACK, {lift: 2, look: 'satin'}); for (let i = 0; i < 5; i++) b.line('side', [[2.53, .435 + i * .042], [2.755, .44 + i * .042]], .012, 0x6c7484, {lift: 3});
  b.shape('side', [[1.66, .37, .02], [1.66, .78, .02], [2.14, .78, .02], [2.14, .37, .02]], 0x9aa0ab, {lift: 2}); b.shape('side', [[1.68, .39, .01], [1.68, .76, .01], [2.12, .76, .01], [2.12, .39, .01]], 0xffffff, {lift: 3});
  b.print('side', [1.9, .53], .34, text('16', '#15171f', '900 110px Arial'), {lift: 4}); b.line('side', [[1.72, .71], [2.08, .71]], .035, navy, {lift: 4});
  // Bonnet: its gap, and the chevron
  b.line('deck', [[.64, .2], [.7, .98]], SEAM, GAP); [red, navy, yellow, blue].forEach((color, i) => b.line('deck', [[.1, .62 + i * .062], [.34, .5 + i * .062, .1], [.66, .78 + i * .062]], .064, color, {both: false, look: 'gloss', lift: i * .5}));
  b.print('deck', [0, .34], .62, text('PETIT'), {lift: 2});
  // Lamps with amber corners, slats between them
  b.shape('nose', [[.4, .545], [.66, .545], [.66, .695], [.4, .7]], LENS, {lift: 1}); b.line('nose', [[.53, .55], [.53, .695]], .008, 0xb9b29c, {lift: 2}); b.shape('nose', [[.672, .545], [.765, .545], [.75, .69], [.672, .695]], AMBER, {lift: 1});
  b.shape('nose', across([[.385, .55], [.385, .7]]), BLACK, {both: false, look: 'satin'}); for (let i = 0; i < 4; i++) b.line('nose', [[-.38, .57 + i * .036], [.38, .57 + i * .036]], .018, paint, {both: false, look: 'gloss', lift: 1});
  b.line('nose', [[-.74, .535], [.74, .535]], .012, GAP, {both: false}); b.shape('nose', across([[.42, .37], [.44, .48]]), BLACK, {both: false, look: 'satin'});
  blade(m, mid, [[-.1, .15], [-.09, .19], [.1, .34], [.1, .28]], 1.66, paint, {bend: v => { const q = Math.max(0, Math.abs(v.x) - .5); v.z -= .9 * q; v.y += .25 * q; }});
  // Tail
  b.line('tail', [[-.72, .56], [.72, .56]], .012, GAP, {both: false}); b.shape('tail', [[.48, .62], [.74, .62], [.72, .8], [.48, .8]], RED, {lift: 1}); b.shape('tail', [[.48, .62], [.74, .62], [.735, .665], [.48, .665]], AMBER, {lift: 2}); b.shape('tail', across([[.46, .62], [.46, .8]]), BLACK, {both: false, look: 'satin'}); pipe(m, .3, .28, -mid + .02);
  b.line('tail', [[-.58, .58], [-.58, .94]], SEAM, GAP); c.line('side', [[3.34, .93], [3.1, 1.25]], SEAM, GAP);
  mirrors(m, BLACK, [.86, .98, mid - 1.5]);
  const wing = w => { blade(w, mid, [[2.86, 1.335], [2.98, 1.385, .05], [3.84, 1.5], [3.86, 1.47], [3.3, 1.35, .1]], 1.5, BLACK, {bend: v => { v.y -= .5 * Math.max(0, Math.abs(v.x) - .5) ** 1.6 + .02; }}); pair(w, 'metal', 0x9aa2b0, [.014, .44, .014], [.56, 1.24, mid - 3.62], [.04, 0, 0], .004); };
  return finish({m, long, wide: 1.72, axles: [.74, 3.25], track: [1.43, 1.45], tyres: [[.315, .215], [.322, .235]], wing, key: [3.72, .98, -1.3], deck: [3.1, 1.34, 1.2], roof: [2.3, 1.35],
    wheel: {rim: .7, color: WHITE, face: holes(8, [[-.075, .36, .02], [-.16, .8, .06], [.16, .8, .06], [.075, .36, .02]])}});
}

// Red, with a line round its waist and the wing growing out of its tail
export function quaranta(paint) {
  const m = new Model(), long = 4.36, mid = long / 2;
  belly(m, long, 1.24);
  const b = tub(m, paint, mid, {
    front: [[.14, .1], [.3, .03], [.42, 0], [.5, .03]], rear: [[.2, 4.2], [.45, 4.34], [.95, 4.36]],
    plan: [[0, .84], [.6, .9], [1, .935], [1.7, .92], [2.5, .945], [3.3, .975], [4.36, .95]], lean: [[.14, .97], [.45, 1], [.75, .985], [1, .95]],
    low: [[0, .15], [4, .16], [4.36, .24]], edge: [[0, .46], [.3, .57], [.95, .765], [1.5, .775], [2.5, .85], [3.4, .93], [4.36, .925]], top: [[0, .48], [.4, .6], [1.3, .775], [2.5, .87], [4.36, .94]],
    nose: [.5, 2.5], tail: [.12, 5], r: .05, arches: [{at: 1.0, h: .325, r: .355, out: .02, reach: .1}, {at: 3.45, h: .335, r: .365, out: .02, reach: .12}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.72, 1.24], [1.08, 2.0]], rear: [[.84, 4.0], [1.07, 2.85]], plan: [[1.2, .79], [2.6, .8], [4, .74]], lean: [[.72, 1], [.85, .965], [1.1, .72]], low: .72, edge: [[1.2, 1.05], [2.2, 1.08], [4, 1.05]], top: [[1.2, 1.08], [2.2, 1.124], [4, 1.07]], nose: [.34, 2.4], tail: [.2, 3]});
  pane(c, 'nose', across([[.66, .79], [.52, 1.045]])); pane(c, 'side', [[1.66, .835, .02], [2.56, .86], [2.5, 1.035], [2.16, 1.03, .08]]);
  c.shape('side', [[2.68, .88, .03], [3.14, .9, .02], [2.74, 1.02, .03]], BLACK, {look: 'satin'}); c.line('side', [[2.62, .86], [2.6, 1.05]], SEAM, GAP);
  // The engine behind slats
  pane(c, 'tail', across([[.52, .885], [.46, 1.05]])); for (let i = 0; i < 8; i++) c.line('tail', [[-.46, .9 + i * .0195], [.46, .9 + i * .0195]], .007, paint, {both: false, lift: 2, look: 'gloss'});
  b.line('side', [[.2, .47], [4.3, .47]], .016, GAP, {lift: 1}); b.line('tail', [[-.95, .47], [.95, .47]], .016, GAP, {both: false, lift: 1}); b.line('nose', [[-.8, .46], [.8, .46]], .014, GAP, {both: false});
  // Ducts: one in the door and its sill, one over the arch
  b.shape('side', [[2.5, .55, .02], [2.92, .7, .03], [2.96, .78, .03], [2.72, .78, .03]], BLACK, {look: 'satin', lift: 1}); b.shape('side', [[2.2, .24, .02], [2.72, .25, .02], [2.94, .41, .03], [2.56, .41, .05]], BLACK, {look: 'satin', lift: 1});
  b.line('side', [[1.5, .78], [1.46, .5, .05], [1.5, .2]], SEAM, GAP, {lift: 1}); b.line('side', [[2.58, .85], [2.62, .5], [2.5, .2]], SEAM, GAP, {lift: 1});
  for (let i = 0; i < 4; i++) b.line('side', [[3.93 + i * .07, .62], [3.9 + i * .07, .8]], .026, BLACK, {lift: 1});
  // Nose: the lamps behind their covers, two ducts in the bonnet, a slot and the intakes
  b.shape('deck', [[.44, .4, .04], [.74, .58, .04], [.74, .84, .04], [.5, .72, .04]], 0x6d7683, {lift: 1}); b.shape('deck', [[.48, .5, .02], [.6, .57, .02], [.6, .69, .02], [.5, .65, .02]], LENS, {lift: 2});
  b.shape('deck', [[.24, 1.0, .02], [.4, 1.0, .02], [.37, 1.13, .02], [.24, 1.13, .02]], BLACK, {look: 'satin'}); b.line('deck', [[-.72, .96], [.72, .96]], SEAM, GAP, {both: false});
  b.shape('nose', across([[.4, .26], [.42, .36]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.5, .27], [.7, .29], [.7, .36], [.52, .36]], BLACK, {look: 'satin'}); b.shape('nose', [[.56, .395, .01], [.78, .395, .01], [.78, .43, .01], [.56, .43, .01]], AMBER);
  blade(m, mid, [[.03, .1], [.02, .135], [.3, .16], [.3, .12]], 1.5, BLACK, {look: 'satin', bend: v => { v.z -= .22 * v.x * v.x; }});
  // Tail: a dark panel with four round lamps
  b.shape('tail', across([[.86, .52], [.86, .86]]), 0x1b1d23, {both: false, look: 'satin'}); for (const x of [.5, .71]) lamp(m, x, .7, -mid - .005, .075, x > .6 ? AMBER : RED, {back: true}); b.shape('tail', across([[.5, .26], [.5, .4]]), BLACK, {both: false, look: 'satin'}); for (const x of [-.1, 0, .1]) pipe(m, x, .33, -mid + .02, .042);
  mirrors(m, paint, [.86, .9, mid - 1.62], [.19, .1, .1]);
  const wing = w => { blade(w, mid, [[3.72, 1.2, .03], [3.8, 1.235, .03], [4.38, 1.25, .02], [4.38, 1.21, .02]], 1.9, paint); for (const s of [-1, 1]) blade(w, mid, [[3.5, .9], [3.78, 1.2, .1], [4.38, 1.24, .02], [4.34, .9]], .045, paint, {x: s * .925}); };
  return finish({m, long, wide: 1.95, axles: [1.0, 3.45], track: [1.6, 1.6], tyres: [[.322, .245], [.332, .33]], wing, key: [3.29, 1, -0.35], deck: [4.0, .93, 1.7], roof: [2.3, 1.12],
    wheel: {rim: .72, color: 0xd9dde4, metal: 'metal', face: spokes(5, [[.1, .1], [.4, .115], [.97, .16]]), deep: .05}});
}

// Square all over, a skirt like a snowplough and a wing like a shelf
export function vier(paint) {
  const m = new Model(), long = 4.24, mid = long / 2, [yellow, red, grey] = [0xf9be00, 0xd8202a, 0x5d626d];
  belly(m, long, 1.24);
  const b = tub(m, paint, mid, {
    front: [[.1, 0], [.17, .02], [.4, .2], [.46, .25], [.8, .29]], rear: [[.3, 4.0], [.45, 4.08], [.92, 4.06]],
    plan: [[0, .9], [1.42, .915], [1.53, .845], [2.64, .845], [2.72, .92], [4.1, .9]], lean: [[.1, .99], [.5, 1], [.78, .985], [.92, .92]],
    low: [[0, .1], [.6, .13], [1.4, .2], [3.6, .22], [4.1, .34]], edge: [[.2, .77], [1.45, .87], [4.1, .905]], top: [[.2, .79], [1.45, .9], [4.1, .92]],
    nose: [.14, 5], tail: [.1, 5], r: .035, arches: [{at: .99, h: .315, r: .355, out: .012, reach: .06}, {at: 3.21, h: .315, r: .365, out: .012, reach: .06}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.85, 1.44], [1.27, 2.0]], rear: [[.88, 3.74], [1.27, 3.06]], plan: .775, lean: [[.85, 1], [.94, .985], [1.3, .8]], low: .85, edge: [[1.4, 1.27], [2.4, 1.3], [3.8, 1.27]], top: [[1.4, 1.3], [2.4, 1.344], [3.8, 1.31]], nose: [.12, 3.6], tail: [.1, 3.6], r: .04});
  pane(c, 'nose', across([[.68, .935], [.575, 1.25]])); pane(c, 'tail', across([[.62, .96], [.54, 1.25]]));
  pane(c, 'side', [[1.76, .93], [2.46, .935], [2.46, 1.245], [2.13, 1.245]]); pane(c, 'side', [[2.57, .935], [3.2, .955], [2.86, 1.24], [2.57, 1.25]]);
  // Red and grey slashed across the back pillar, yellow low down and along the waist
  c.shape('side', [[3.26, .93], [3.42, .93], [3.02, 1.255], [2.91, 1.255]], red); c.shape('side', [[3.42, .93], [3.6, .93], [3.1, 1.255], [3.02, 1.255]], grey);
  b.shape('side', [[.16, .1], [.3, .37], [1.5, .37], [2.74, .44], [3.96, .44], [3.96, .2], [.6, .1]], yellow);
  b.shape('side', [[.42, .6], [.42, .79], [1.46, .865], [1.46, .7]], yellow); b.shape('side', [[2.84, .74], [2.84, .9], [3.96, .9], [3.96, .74]], yellow);
  b.shape('side', [[1.44, .5, .02], [1.44, .74, .02], [1.53, .8, .02], [1.53, .36, .02]], BLACK, {look: 'satin', lift: 1}); b.shape('side', [[2.63, .36, .02], [2.63, .8, .02], [2.73, .76, .02], [2.73, .5, .02]], BLACK, {look: 'satin', lift: 1});
  b.print('side', [.86, .76], .5, text('VIER', '#15171f'));
  b.shape('side', [[1.72, .46, .01], [1.72, .84, .01], [2.16, .84, .01], [2.16, .46, .01]], 0xffffff, {lift: 1}); b.shape('side', [[1.72, .74, .01], [1.72, .84, .01], [2.16, .84, .01], [2.16, .74, .01]], red, {lift: 2}); b.print('side', [1.94, .6], .17, text('5', '#15171f', '900 120px Arial'));
  b.line('side', [[1.58, .87], [1.6, .24], [2.52, .24], [2.54, .89]], SEAM, GAP, {lift: 2}); c.line('side', [[2.52, .9], [2.52, 1.26]], SEAM, GAP);
  // Bonnet: dark and red slashes, and the vents
  b.shape('deck', [[.2, .92], [.72, .62], [.72, .8], [.2, 1.12]], BLACK, {both: false}); b.shape('deck', [[.2, 1.14], [.72, .82], [.72, .94], [.2, 1.26]], red, {both: false}); b.shape('deck', [[-.2, .92], [-.72, 1.22], [-.72, 1.38], [-.2, 1.1]], BLACK, {both: false});
  for (let i = 0; i < 3; i++) b.shape('deck', [[.14, .5 + i * .1, .01], [.5, .44 + i * .1, .01], [.5, .49 + i * .1, .01], [.14, .55 + i * .1, .01]], BLACK, {look: 'satin', lift: 2}); b.line('deck', [[-.78, .36], [.78, .36]], SEAM, GAP, {both: false, lift: 3}); b.line('deck', [[.74, .36], [.74, 1.42]], SEAM, GAP, {lift: 3});
  // A black face with two lamps a side, a yellow bar under it
  b.shape('nose', across([[.84, .575], [.82, .755]]), BLACK, {both: false, look: 'satin'}); for (const x of [.46, .68]) b.shape('nose', [[x - .095, .6, .015], [x + .095, .6, .015], [x + .095, .735, .015], [x - .095, .735, .015]], LENS, {lift: 1}); for (let i = 0; i < 4; i++) b.line('nose', [[-.32, .615 + i * .036], [.32, .615 + i * .036]], .01, 0x4a4f5a, {both: false, lift: 1});
  b.shape('nose', across([[.86, .49], [.86, .555]]), yellow, {both: false}); b.shape('nose', [[.52, .395], [.84, .395], [.84, .475], [.52, .475]], AMBER); b.shape('nose', across([[.44, .395], [.44, .475]]), BLACK, {both: false, look: 'satin'}); b.print('nose', [0, .27], .8, text('GRAVEL', '#15171f'), {both: false});
  // Tail
  b.shape('tail', across([[.84, .6], [.84, .78]]), BLACK, {both: false, look: 'satin'}); b.shape('tail', [[.42, .615], [.82, .615], [.82, .765], [.42, .765]], RED, {lift: 1}); b.shape('tail', [[.66, .615], [.82, .615], [.82, .765], [.66, .765]], AMBER, {lift: 2}); b.shape('tail', across([[.7, .38], [.7, .52]]), BLACK, {both: false, look: 'satin'}); pipe(m, -.5, .3, -mid + .2, .05);
  mirrors(m, BLACK, [.9, .98, mid - 1.84]);
  const wing = w => { blade(w, mid, [[3.66, .92], [3.86, 1.0, .1], [4.12, 1.2, .1], [4.24, 1.33], [4.24, 1.29], [4.04, .92]], 1.36, paint); blade(w, mid, [[3.62, 1.31, .03], [4.22, 1.4], [4.22, 1.36], [3.68, 1.26, .03]], 1.66, paint); for (const s of [-1, 1]) blade(w, mid, [[3.58, 1.3, .05], [4.24, 1.43, .03], [4.24, 1.1, .1], [3.92, .96, .1]], .035, paint, {x: s * .83}); };
  return finish({m, long, wide: 1.86, axles: [.99, 3.21], track: [1.53, 1.53], tyres: [[.32, .235], [.32, .245]], wing, key: [3.21, 1.19, -0.2], deck: [3.9, .92, 1.6], roof: [2.4, 1.34],
    wheel: {rim: .72, color: WHITE, face: spokes(5, [[.1, .13], [.3, .11], [.62, .14], [.97, .23]]), nut: 0xc9ccd4}});
}

// A short wedge with a visor for a windscreen, in white, green and red
export function strata(paint) {
  const m = new Model(), long = 3.71, mid = long / 2, [green, red] = [0x047a3a, 0xcf1620];
  belly(m, long, 1.1, .3);
  const b = tub(m, paint, mid, {
    front: [[.18, .14], [.33, .02], [.4, 0], [.48, .07]], rear: [[.3, 3.5], [.5, 3.62], [.88, 3.71]],
    plan: [[0, .74], [.5, .8], [.84, .815], [1.6, .77], [2.2, .785], [3, .83], [3.71, .8]], lean: [[.18, .96], [.42, 1], [.7, .98], [.9, .93]],
    low: [[0, .18], [2.6, .2], [3.71, .36]], edge: [[0, .44], [.35, .6], [.8, .765], [1.3, .74], [2.2, .79], [3, .885], [3.71, .875]], top: [[0, .455], [.5, .6], [1.05, .715], [2.4, .84], [3.71, .9]],
    nose: [.42, 2.5], tail: [.12, 4.5], r: .06, arches: [{at: .84, h: .325, r: .35, out: .07, reach: .14}, {at: 3.02, h: .335, r: .365, out: .08, reach: .15}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.66, .96], [1.06, 1.72]], rear: [[.84, 3.5], [1.04, 2.28]], plan: [[1, .69], [2, .72], [2.8, .69], [3.5, .62]], lean: [[.66, 1], [.84, .955], [1.1, .68]], low: .66, edge: [[1, 1.05], [1.9, 1.065], [3, 1.03]], top: [[1, 1.08], [1.9, 1.114], [3, 1.06]], nose: [.6, 2], tail: [.14, 3]});
  // The glass goes round in one sweep
  pane(c, 'nose', across([[.675, .755], [.475, 1.03]])); pane(c, 'side', [[1.3, .77], [2.1, .81], [2.22, .9, .05], [2.06, 1.015], [1.76, 1.02, .05]]); c.line('side', [[1.42, .76], [1.72, 1.06]], .03, paint, {look: 'gloss', lift: 2});
  c.shape('tail', across([[.5, .87], [.42, 1.02]]), BLACK, {both: false, look: 'satin'}); for (let i = 0; i < 6; i++) box(m, 'gloss', i % 2 ? green : red, [1.0 - i * .01, .014, .13], [0, 1.035 - i * .032, mid - 2.42 - i * .18], [.08, 0, 0], .005);
  // Green along the shoulder, a big arrow on the door and a red wedge inside it
  b.shape('side', [[.5, .6], [.62, .69], [1.26, .735], [1.26, .64]], green); b.shape('side', [[1.24, .7], [1.34, .74], [3.62, .85], [3.62, .77], [2.4, .72]], green);
  b.shape('side', [[1.34, .24], [1.52, .24], [1.98, .68], [1.8, .68]], green, {lift: 1}); b.shape('side', [[1.66, .24], [2.3, .24], [2.3, .62], [2.06, .62]], red, {lift: 1});
  b.dot('side', [1.72, .5], .165, 0xffffff, {lift: 2}); b.print('side', [1.72, .495], .24, text('14', '#15171f', '900 110px Arial'));
  b.line('side', [[1.36, .74], [1.34, .24], [2.3, .24], [2.38, .8]], SEAM, GAP, {lift: 2}); b.line('deck', [[.66, .24], [.66, .96]], SEAM, GAP, {lift: 2}); b.line('deck', [[-.66, .96], [.66, .96]], SEAM, GAP, {both: false, lift: 2});
  b.shape('deck', [[.06, .2], [.3, .2], [.44, .92], [.2, .92]], green); b.shape('deck', [[-.06, .2], [-.3, .2], [-.44, .92], [-.2, .92]], red, {both: false}); b.shape('deck', [[-.06, .2], [-.3, .2], [-.44, .92], [-.2, .92]], red, {both: false, lift: 1});
  for (let i = 0; i < 6; i++) b.line('deck', [[-.28, .56 + i * .05], [.28, .56 + i * .05]], .016, BLACK, {both: false, lift: 2});
  // Four lamps in pods, a slot under the lip
  for (const x of [.16, .43]) lamp(m, x, .64, mid - .2 - x * .1, .098, LENS, {rim: BLACK}); box(m, 'satin', BLACK, [1.1, .03, .05], [0, .555, mid - .22]); b.shape('nose', across([[.56, .27], [.58, .36]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.6, .3], [.72, .3], [.7, .37], [.6, .37]], AMBER);
  // Tail: round lamps in black, two pipes
  b.shape('tail', across([[.77, .5, .1], [.77, .78, .1]]), BLACK, {both: false, look: 'satin'}); b.shape('tail', across([[.4, .6, .04], [.4, .74, .04]]), paint, {both: false, lift: 1}); lamp(m, .6, .64, -mid + .03, .105, RED, {back: true}); for (const x of [-.3, .3]) pipe(m, x, .34, -mid + .16, .045);
  mirrors(m, BLACK, [.8, .87, mid - 1.5], [.14, .1, .08]);
  const wing = w => { blade(w, mid, [[3.3, .88], [3.5, .96, .1], [3.76, 1.05], [3.76, 1.02], [3.6, .84]], 1.5, paint, {bend: v => { v.y -= .06 * Math.max(0, Math.abs(v.x) - .5); }}); blade(w, mid, [[1.98, 1.1], [2.06, 1.16, .03], [2.3, 1.18], [2.3, 1.15], [2.14, 1.09]], 1.0, BLACK, {look: 'satin'}); };
  return finish({m, long, wide: 1.78, axles: [.84, 3.02], track: [1.5, 1.52], tyres: [[.315, .245], [.33, .32]], wing, key: [2.87, 0.93, -0.2], deck: [3.45, .88, 1.5], roof: [1.95, 1.11],
    wheel: {rim: .66, color: 0xd9a52c, face: holes(5, [[-.11, .36, .03], [-.17, .6, .06], [-.1, .84, .05], [.1, .84, .05], [.17, .6, .06], [.11, .36, .03]]), deep: .05}});
}

// Blue on gold wheels, round-shouldered, with a scoop on the bonnet
export function pleiad(paint) {
  const m = new Model(), long = 4.36, mid = long / 2;
  belly(m, long, 1.22);
  const b = tub(m, paint, mid, {
    front: [[.16, .05], [.3, 0], [.5, .01], [.56, .05], [.74, .15]], rear: [[.25, 4.24], [.42, 4.35], [.56, 4.35], [.62, 4.3], [1, 4.26]],
    plan: [[0, .77], [.5, .83], [.9, .84], [1.7, .825], [2.6, .83], [3.4, .85], [4.36, .78]], lean: [[.16, .97], [.42, 1], [.74, .985], [1, .94]],
    low: [[0, .16], [3.8, .19], [4.36, .28]], edge: [[0, .68], [.35, .75], [1.2, .885], [2.4, .93], [3.4, .975], [4.3, .97]], top: [[0, .7], [.35, .78], [1.2, .94], [3.4, 1.0], [4.3, 1.0]],
    nose: [.4, 2.8], tail: [.26, 3.2], r: .07, arches: [{at: .89, h: .32, r: .355, out: .055, reach: .17}, {at: 3.41, h: .32, r: .355, out: .05, reach: .2}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.88, 1.24], [1.32, 2.0]], rear: [[.95, 3.72], [1.32, 3.02]], plan: [[1.2, .75], [3, .755], [3.8, .7]], lean: [[.88, 1], [1, .975], [1.34, .77]], low: .88, edge: [[1.2, 1.3], [2.3, 1.335], [3.7, 1.28]], top: [[1.2, 1.34], [2.3, 1.39], [3.7, 1.33]], nose: [.24, 2.6], tail: [.18, 2.8], r: .07});
  pane(c, 'nose', across([[.665, .97], [.55, 1.28]])); pane(c, 'tail', across([[.58, 1.04], [.49, 1.28]]));
  pane(c, 'side', [[1.68, .97], [2.66, .985], [2.66, 1.28], [2.2, 1.285, .06]]); pane(c, 'side', [[2.77, .99], [3.32, 1.02, .05], [3.0, 1.25, .06], [2.77, 1.28]]);
  b.line('side', [[1.42, .9], [1.46, .3, .05], [1.6, .24], [2.6, .24], [2.74, .5], [2.74, .95]], SEAM, GAP); c.line('side', [[2.715, .96], [2.715, 1.3]], SEAM, GAP); b.line('side', [[1.3, .55], [2.95, .58]], .012, GAP); box(m, 'satin', BLACK, [1.69, .025, .14], [0, .79, mid - 2.5]);
  b.line('deck', [[.68, .22], [.72, 1.2]], SEAM, GAP); b.line('deck', [[-.68, .2], [.68, .2]], SEAM, GAP, {both: false});
  // The scoop, and a vent each side of it
  blade(m, mid, [[.72, .86], [.74, .925, .02], [1.12, .965, .05], [1.24, .92]], .54, paint, {bevel: .02}); box(m, 'satin', BLACK, [.46, .05, .02], [0, .893, mid - .735], [-.3, 0, 0]); for (let i = 0; i < 3; i++) b.shape('deck', [[.42, .72 + i * .07, .01], [.6, .74 + i * .07, .01], [.6, .77 + i * .07, .01], [.42, .75 + i * .07, .01]], BLACK, {look: 'satin'});
  // Lamps that taper to a dark grille, and a deep bumper with two round covers
  b.shape('nose', [[.37, .585, .02], [.76, .58, .02], [.72, .7, .03], [.39, .7, .02]], LENS, {lift: 1}); b.shape('nose', [[.63, .585, .02], [.77, .58, .02], [.73, .7, .02], [.64, .7, .02]], 0xffb25a, {lift: 2}); b.shape('nose', across([[.33, .6, .02], [.345, .69, .02]]), BLACK, {both: false, look: 'satin'}); b.line('nose', [[-.33, .645], [.33, .645]], .012, 0x59606c, {both: false, lift: 1});
  b.line('nose', [[-.78, .565], [.78, .565]], .009, GAP, {both: false}); b.shape('nose', across([[.36, .24, .03], [.42, .43, .03]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.47, .24, .05], [.72, .25, .06], [.74, .4, .05], [.48, .42, .05]], BLACK, {look: 'satin'}); for (const s of [-1, 1]) m.add('gloss', cyl(.098, .098, .05, 24), paint, [s * .585, .33, mid - .1], [PI / 2, s * .3, 0]); b.shape('nose', [[.56, .445, .01], [.76, .44, .01], [.76, .49, .01], [.56, .49, .01]], AMBER);
  blade(m, mid, [[.0, .13], [-.01, .17], [.24, .18], [.24, .14]], 1.5, paint, {bend: v => { v.z -= .22 * v.x * v.x; }});
  // Tail
  b.shape('tail', [[.36, .66, .03], [.77, .66, .03], [.75, .83, .03], [.4, .83, .03]], RED, {lift: 1}); b.shape('tail', [[.6, .745, .01], [.765, .745, .01], [.75, .825, .03], [.6, .825, .01]], AMBER, {lift: 2}); b.line('tail', [[-.72, .6], [.72, .6]], .01, GAP, {both: false}); b.shape('tail', across([[.26, .38, .02], [.26, .52, .02]]), 0xf1f2f4, {both: false}); b.print('tail', [0, .45], .4, text('PLEIAD', '#1a2340', '800 90px Arial')); pipe(m, -.5, .27, -mid + .1, .05);
  mirrors(m, paint, [.9, 1.02, mid - 1.72]);
  const wing = w => { for (const s of [-1, 1]) blade(w, mid, [[3.84, .98], [3.98, 1.25, .08], [4.34, 1.3, .03], [4.26, .98]], .06, paint, {x: s * .69, bevel: .02}); blade(w, mid, [[3.96, 1.22, .03], [4.0, 1.27, .03], [4.36, 1.32, .01], [4.36, 1.285, .01]], 1.44, paint, {bevel: .012}); blade(w, mid, [[3.98, 1.07, .02], [4.24, 1.1, .01], [4.24, 1.075, .01], [4.0, 1.04, .02]], 1.34, paint); };
  return finish({m, long, wide: 1.79, axles: [.89, 3.41], track: [1.52, 1.53], tyres: [[.325, .235], [.325, .235]], wing, key: [3.27, 1.18, -0.2], deck: [4.0, 1.0, 1.4], roof: [2.3, 1.385],
    wheel: {rim: .71, color: 0xd6a63a, metal: 'metal', face: (add, R) => { spokes(10, [[.1, .035], [.52, .035]])(add, R); for (const t of [-.16, .16]) spokes(10, [[.5, .028], [.97, .032]], {turn: t})(add, R); }, nut: 0xd6a63a}});
}

// White over black, lamps up, and a back window as long as its bonnet
export function panda(paint) {
  const m = new Model(), long = 4.2, mid = long / 2;
  belly(m, long, 1.12);
  const b = tub(m, paint, mid, {
    front: [[.2, .08], [.3, .01], [.44, 0], [.56, .02], [.6, .05], [.72, .09]], rear: [[.25, 4.08], [.38, 4.19], [.54, 4.19], [.6, 4.12], [.95, 4.06]],
    plan: [[0, .74], [.8, .79], [2, .8], [3.2, .795], [4.2, .74]], lean: [[.2, .96], [.5, 1], [.68, .99], [.93, .93]],
    low: [[0, .2], [3.7, .2], [4.2, .3]], edge: [[0, .69], [1.25, .85], [2.5, .885], [4.1, .9]], top: [[0, .71], [1.25, .89], [4.1, .925]],
    nose: [.16, 3.4], tail: [.16, 3.4], r: .035, arches: [{at: .82, h: .305, r: .335}, {at: 3.22, h: .305, r: .335}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.84, 1.24], [1.26, 1.94]], rear: [[.88, 3.96], [1.0, 3.62], [1.26, 2.86]], plan: [[1.2, .735], [3, .735], [4, .69]], lean: [[.84, 1], [.94, .98], [1.28, .79]], low: .84, edge: [[1.2, 1.255], [2.2, 1.285], [4, 1.23]], top: [[1.2, 1.285], [2.2, 1.335], [4, 1.27]], nose: [.15, 3], tail: [.13, 3], r: .04});
  pane(c, 'nose', across([[.655, .92], [.55, 1.235]])); pane(c, 'tail', across([[.57, .945], [.5, 1.225]]));
  pane(c, 'side', [[1.64, .915], [2.42, .925], [2.42, 1.23], [2.05, 1.235]]); pane(c, 'side', [[2.56, .93], [3.42, .95], [2.9, 1.21], [2.56, 1.23]]);
  // Black from the bumper line down
  b.shape('side', [[.12, .2], [.12, .535], [4.09, .535], [4.09, .2]], BLACK); b.line('side', [[.2, .615], [4.0, .615]], .03, BLACK, {look: 'gloss'}); b.line('side', [[1.38, .87], [1.4, .24], [2.46, .24], [2.5, .9]], SEAM, GAP, {lift: 2}); c.line('side', [[2.49, .9], [2.49, 1.26]], SEAM, GAP); box(m, 'satin', BLACK, [1.61, .03, .13], [0, .72, mid - 2.32]);
  b.line('deck', [[.66, .1], [.7, 1.24]], SEAM, GAP); b.line('deck', [[-.7, .2], [.7, .2]], SEAM, GAP, {both: false});
  // A black band with the name in it, a white bumper, and yellow fog lamps under that
  b.shape('nose', across([[.75, .575], [.73, .685]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.55, .6, .01], [.755, .6, .01], [.74, .67, .01], [.55, .67, .01]], AMBER, {lift: 1}); b.print('nose', [0, .63], .34, text('PANDA', '#ffffff', '900 90px Arial'));
  b.shape('nose', across([[.76, .2], [.76, .43]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.46, .28, .02], [.66, .28, .02], [.66, .38, .02], [.46, .38, .02]], 0xffe23a, {lift: 1}); b.shape('nose', across([[.2, .29], [.2, .39]]), 0xeef0f3, {both: false, lift: 1});
  // Lamps up
  for (const s of [-1, 1]) { blade(m, mid, [[.24, .72], [.25, .87, .03], [.46, .89, .03], [.56, .75]], .29, paint, {x: s * .5, bevel: .014}); box(m, 'satin', BLACK, [.25, .13, .02], [s * .5, .795, mid - .238]); box(m, 'gloss', LENS, [.215, .1, .02], [s * .5, .795, mid - .23]); }
  // Tail
  b.shape('tail', across([[.74, .6], [.73, .8]]), BLACK, {both: false, look: 'satin'}); b.shape('tail', [[.34, .62, .01], [.58, .62, .01], [.58, .78, .01], [.34, .78, .01]], RED, {lift: 1}); b.shape('tail', [[.595, .62, .01], [.73, .62, .01], [.72, .78, .01], [.595, .78, .01]], AMBER, {lift: 1}); b.shape('tail', across([[.2, .62], [.2, .74]]), 0xeef0f3, {both: false, lift: 1}); b.shape('tail', across([[.76, .24], [.76, .535]]), BLACK, {both: false, look: 'satin'}); pipe(m, -.46, .24, -mid + .08, .038);
  mirrors(m, BLACK, [.84, .96, mid - 1.68]);
  const wing = w => blade(w, mid, [[3.8, .92], [3.96, .97, .05], [4.18, 1.01], [4.17, .975], [4.1, .89]], 1.42, paint, {bend: v => { v.y -= .25 * Math.max(0, Math.abs(v.x) - .58); }});
  return finish({m, long, wide: 1.64, axles: [.82, 3.22], track: [1.42, 1.42], tyres: [[.305, .2], [.305, .2]], wing, key: [3.28, 1.1, -0.2], deck: [3.95, .92, 1.35], roof: [2.3, 1.33],
    wheel: {rim: .68, color: 0x5b5f6a, lip: 0xc9cdd6, face: spokes(8, [[.1, .075], [.6, .06], [.97, .085]]), deep: .035, back: 0x08080a}});
}

// Square shoulders, a carbon lip and four round lamps at the back
export function midnight(paint) {
  const m = new Model(), long = 4.6, mid = long / 2;
  belly(m, long, 1.24);
  const b = tub(m, paint, mid, {
    front: [[.14, .05], [.3, 0], [.48, .015], [.56, .05], [.76, .13]], rear: [[.25, 4.46], [.42, 4.59], [.58, 4.59], [.64, 4.55], [1, 4.52]],
    plan: [[0, .8], [.5, .855], [1.6, .84], [2.7, .84], [3.5, .865], [4.6, .82]], lean: [[.14, .97], [.42, 1], [.78, .99], [1, .945]],
    low: [[0, .15], [4, .18], [4.6, .27]], edge: [[0, .7], [.3, .765], [1.3, .895], [2.6, .935], [3.6, .985], [4.5, .98]], top: [[0, .72], [.3, .79], [1.3, .95], [3.6, 1.0], [4.5, 1.0]],
    nose: [.3, 3], tail: [.17, 3.8], r: .05, arches: [{at: .88, h: .33, r: .37, out: .045, reach: .13}, {at: 3.545, h: .33, r: .37, out: .05, reach: .15}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.9, 1.34], [1.3, 2.08]], rear: [[.96, 3.84], [1.3, 3.1]], plan: [[1.3, .765], [3, .765], [3.9, .7]], lean: [[.9, 1], [1, .98], [1.32, .775]], low: .9, edge: [[1.3, 1.28], [2.4, 1.31], [3.8, 1.27]], top: [[1.3, 1.315], [2.4, 1.36], [3.8, 1.31]], nose: [.22, 2.7], tail: [.16, 3], r: .055});
  pane(c, 'nose', across([[.68, .975], [.56, 1.265]])); pane(c, 'tail', across([[.6, 1.03], [.5, 1.26]]));
  pane(c, 'side', [[1.8, .975], [2.74, .99], [2.74, 1.26], [2.32, 1.265, .05]]); pane(c, 'side', [[2.85, .995], [3.34, 1.02, .04], [3.04, 1.235, .05], [2.85, 1.255]]);
  b.line('side', [[1.5, .91], [1.52, .3, .04], [1.62, .25], [2.72, .25], [2.86, .5], [2.86, .96]], SEAM, GAP); c.line('side', [[2.795, .97], [2.795, 1.28]], SEAM, GAP); b.line('side', [[1.45, .7], [4.3, .74]], .006, GAP); b.line('side', [[1.36, .33], [3.06, .33]], .01, GAP);
  box(m, 'gloss', paint, [1.73, .03, .15], [0, .8, mid - 2.62]); b.shape('side', [[1.34, .44, .02], [1.44, .44, .02], [1.44, .6, .02], [1.38, .6, .02]], BLACK, {look: 'satin'});
  b.line('deck', [[.66, .2], [.74, 1.3]], SEAM, GAP); b.line('deck', [[-.66, .2], [.66, .2]], SEAM, GAP, {both: false}); b.line('deck', [[.22, .24], [.4, 1.28]], .007, GAP); for (const s of [1]) b.shape('deck', [[.5 * s, .78, .01], [.62, .78, .01], [.6, .9, .01], [.5, .9, .01]], BLACK, {look: 'satin'});
  // Lamps that narrow towards the grille, dark inside with two lenses
  b.shape('nose', [[.38, .59, .015], [.8, .58, .02], [.76, .735, .03], [.4, .685, .015]], 0x20242d, {lift: 1}); for (const [x, r] of [[.5, .042], [.645, .052]]) b.dot('nose', [x, .643], r, LENS, {lift: 2}); b.shape('nose', [[.72, .6, .01], [.785, .6, .01], [.76, .71, .01], [.72, .7, .01]], AMBER, {lift: 2});
  b.shape('nose', across([[.33, .59, .015], [.35, .675, .015]]), BLACK, {both: false, look: 'satin'}); b.line('nose', [[-.33, .632], [.33, .632]], .012, 0x4d525e, {both: false, lift: 1}); b.line('nose', [[-.8, .555], [.8, .555]], .009, GAP, {both: false});
  b.shape('nose', across([[.4, .22, .03], [.43, .46, .03]]), BLACK, {both: false, look: 'satin'}); for (let i = 0; i < 4; i++) b.line('nose', [[-.39, .26 + i * .05], [.39, .26 + i * .05]], .009, 0x565c68, {both: false, lift: 1}); b.shape('nose', [[.49, .23, .03], [.72, .25, .04], [.72, .36, .03], [.5, .36, .03]], BLACK, {look: 'satin'}); b.shape('nose', [[.54, .41, .015], [.68, .41, .015], [.68, .48, .015], [.54, .48, .015]], 0xf1f0e8);
  blade(m, mid, [[-.05, .1], [-.06, .13], [.3, .17], [.3, .12]], 1.68, BLACK, {look: 'satin', bend: v => { v.z -= .2 * v.x * v.x; }});
  // Tail: four round lamps, the big ones outside
  for (const [x, r] of [[.65, .098], [.405, .078]]) lamp(m, x, .79, -mid + .07, r, 0xd4141f, {back: true}); for (const [x, r] of [[.65, .04], [.405, .032]]) for (const s of [-1, 1]) m.add('gloss', cyl(r, r, .01, 16), 0xff6a50, [s * x, .79, -mid + .03], [PI / 2, 0, 0]);
  b.line('tail', [[-.76, .64], [.76, .64]], .009, GAP, {both: false}); b.shape('tail', across([[.26, .42, .02], [.26, .56, .02]]), 0xf1f2f4, {both: false}); b.print('tail', [0, .49], .42, text('MIDNIGHT', '#1a2340', '800 84px Arial')); b.shape('tail', across([[.6, .24], [.66, .34]]), BLACK, {both: false, look: 'satin'}); for (const x of [-.5, -.39]) pipe(m, x, .3, -mid + .05, .05);
  mirrors(m, paint, [.92, 1.03, mid - 1.86], [.19, .12, .1]);
  const wing = w => { for (const s of [-1, 1]) blade(w, mid, [[4.02, .98], [4.14, 1.2], [4.36, 1.22], [4.34, .98]], .05, paint, {x: s * .5, bevel: .014}); blade(w, mid, [[4.06, 1.2, .02], [4.1, 1.245, .03], [4.5, 1.29, .01], [4.5, 1.255, .01]], 1.58, paint, {bend: v => { v.y -= .2 * Math.max(0, Math.abs(v.x) - .55); }}); blade(w, mid, [[4.4, 1.27], [4.42, 1.3], [4.56, 1.34], [4.56, 1.32]], 1.5, BLACK, {look: 'satin'}); };
  return finish({m, long, wide: 1.82, axles: [.88, 3.545], track: [1.52, 1.53], tyres: [[.335, .25], [.335, .25]], wing, key: [3.46, 1.12, -0.7], deck: [4.2, 1.0, 1.5], roof: [2.4, 1.355],
    wheel: {rim: .74, color: 0x8b6f4c, metal: 'metal', face: spokes(6, [[.1, .1], [.5, .065], [.97, .1]]), nut: 0x3c3f48}});
}

// Hardly a straight line on it: wings higher than the bonnet, a waist, and a round glass tail
export function rotor(paint) {
  const m = new Model(), long = 4.28, mid = long / 2;
  belly(m, long, 1.18, .3);
  const b = tub(m, paint, mid, {
    front: [[.13, .12], [.28, .02], [.4, 0], [.5, .05], [.62, .16]], rear: [[.25, 4.08], [.45, 4.26], [.62, 4.28], [.9, 4.18]],
    plan: [[0, .74], [.5, .825], [.95, .855], [1.9, .8], [2.5, .815], [3.3, .865], [4.28, .76]], lean: [[.13, .95], [.4, 1], [.6, .995], [.8, .94], [.95, .9]],
    low: [[0, .14], [3.7, .17], [4.28, .3]], edge: [[0, .5], [.35, .645], [.9, .765], [1.5, .765], [2.4, .82], [3.3, .895], [4.2, .855]], top: [[0, .53], [.5, .655], [1.4, .8], [2.4, .88], [3.3, .925], [4.2, .895]],
    nose: [.68, 2.15], tail: [.42, 2.3], r: .11, arches: [{at: .97, h: .315, r: .355, out: .025, reach: .2}, {at: 3.395, h: .315, r: .355, out: .035, reach: .24}],
    bulge: (d, h) => -.03 * Math.exp(-(((d - 2.2) / .6) ** 2) - ((h - .42) / .14) ** 2)});
  const c = tub(m, paint, mid, {cabin: true, front: [[.76, 1.28], [1.16, 2.14]], rear: [[.84, 3.86], [1.0, 3.4], [1.16, 2.9]], plan: [[1.3, .7], [2.3, .735], [3, .7], [3.9, .56]], lean: [[.76, 1], [.9, .96], [1.2, .7]], low: .76, edge: [[1.3, 1.13], [2.35, 1.155], [3.8, 1.1]], top: [[1.3, 1.17], [2.35, 1.23], [3.8, 1.15]], nose: [.38, 2.2], tail: [.34, 2.2], r: .09});
  pane(c, 'nose', across([[.63, .86], [.47, 1.12]])); pane(c, 'tail', across([[.5, .9, .08], [.44, 1.11, .08]])); pane(c, 'side', [[1.72, .875], [2.66, .9, .04], [2.84, 1.0, .08], [2.62, 1.105, .09], [2.3, 1.115, .1]]);
  b.line('side', [[1.56, .8], [1.58, .3, .05], [1.7, .24], [2.54, .24], [2.72, .5, .1], [2.78, .86]], SEAM, GAP); b.shape('side', [[1.385, .36, .02], [1.5, .36, .02], [1.46, .6, .03], [1.4, .58, .02]], BLACK, {look: 'satin'}); b.line('side', [[2.6, .83], [2.72, .84]], .025, GAP, {lift: 1});
  // Pop-up lids and the bonnet between them
  b.line('deck', [[.34, .5, .05], [.66, .56, .05], [.68, .8, .05], [.38, .76, .05], [.34, .5]], SEAM, GAP, {lift: 1}); b.line('deck', [[.28, .42], [.34, .8], [.62, 1.3]], SEAM, GAP); b.line('deck', [[-.28, .42, .1], [0, .39, .1], [.28, .42]], SEAM, GAP, {both: false});
  // A low wide mouth with a lamp and a duct each side
  b.shape('nose', across([[.36, .22, .05], [.42, .345, .05]]), BLACK, {both: false, look: 'satin'}); b.shape('nose', [[.5, .2, .03], [.66, .22, .04], [.66, .32, .03], [.52, .32, .03]], BLACK, {look: 'satin'}); b.shape('nose', [[.44, .405, .02], [.665, .405, .03], [.655, .465, .03], [.46, .47, .02]], 0xf3e9d2, {lift: 1}); b.shape('nose', [[.585, .408, .01], [.665, .405, .03], [.655, .465, .03], [.585, .467, .01]], AMBER, {lift: 2});
  blade(m, mid, [[.03, .1], [.02, .135], [.4, .16], [.4, .11]], 1.36, BLACK, {look: 'satin', bend: v => { v.z -= .42 * v.x * v.x; }});
  // One dark oval right across, with the lamps inside it
  b.shape('tail', across([[.64, .63, .09], [.66, .8, .1]]), 0x1c0a0e, {both: false}); for (const [x, r] of [[.5, .055], [.34, .055]]) b.dot('tail', [x, .715], r, RED, {lift: 1}); b.shape('tail', across([[.22, .665, .03], [.22, .765, .03]]), paint, {both: false, lift: 1}); b.shape('tail', across([[.2, .44, .02], [.2, .56, .02]]), 0xf1f2f4, {both: false}); b.print('tail', [0, .5], .3, text('ROTOR', '#1a2340', '800 90px Arial')); b.line('tail', [[-.7, .6, .1], [.7, .6]], .007, GAP, {both: false}); pipe(m, -.44, .27, -mid + .14, .055);
  mirrors(m, paint, [.84, .91, mid - 1.76], [.19, .1, .1]);
  const wing = w => { for (const s of [-1, 1]) blade(w, mid, [[3.74, .88], [3.84, 1.0, .05], [4.06, 1.03, .03], [4.1, .88]], .12, paint, {x: s * .56, bevel: .03}); blade(w, mid, [[3.8, .99, .03], [3.86, 1.045, .04], [4.2, 1.085, .01], [4.2, 1.05, .01]], 1.34, paint, {bevel: .014, bend: v => { v.y -= .12 * v.x * v.x; v.z += .16 * v.x * v.x; }}); };
  return finish({m, long, wide: 1.77, axles: [.97, 3.395], track: [1.5, 1.52], tyres: [[.318, .235], [.318, .25]], wing, key: [3.14, 1.05, -0.2], deck: [3.85, .9, 1.2], roof: [2.35, 1.225],
    wheel: {rim: .7, color: 0xd3d7df, metal: 'metal', face: spokes(5, [[.1, .13], [.4, .1], [.97, .17]])}});
}

// A long bonnet, big wet eyes and a hoop over the tail
export function tensec(paint) {
  const m = new Model(), long = 4.52, mid = long / 2;
  belly(m, long, 1.22, .32);
  const b = tub(m, paint, mid, {
    front: [[.13, .08], [.28, .01], [.42, 0], [.54, .05], [.66, .16]], rear: [[.25, 4.34], [.45, 4.5], [.64, 4.52], [.98, 4.42]],
    plan: [[0, .78], [.5, .85], [.95, .875], [2, .84], [2.7, .85], [3.45, .895], [4.52, .8]], lean: [[.13, .95], [.42, 1], [.64, .995], [.85, .95], [1, .92]],
    low: [[0, .14], [3.9, .18], [4.52, .3]], edge: [[0, .55], [.35, .685], [.95, .815], [1.6, .84], [2.6, .885], [3.5, .955], [4.4, .93]], top: [[0, .575], [.45, .7], [1.5, .875], [2.6, .93], [3.5, .98], [4.4, .965]],
    nose: [.6, 2.3], tail: [.4, 2.4], r: .1, arches: [{at: .93, h: .325, r: .36, out: .025, reach: .2}, {at: 3.48, h: .325, r: .365, out: .03, reach: .22}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.83, 1.42], [1.2, 2.24]], rear: [[.92, 4.02], [1.05, 3.6], [1.2, 3.04]], plan: [[1.4, .735], [2.5, .765], [3.2, .73], [4, .6]], lean: [[.83, 1], [.96, .965], [1.22, .73]], low: .83, edge: [[1.4, 1.175], [2.5, 1.2], [3.9, 1.14]], top: [[1.4, 1.21], [2.5, 1.265], [3.9, 1.19]], nose: [.34, 2.3], tail: [.3, 2.3], r: .08});
  pane(c, 'nose', across([[.66, .925], [.51, 1.165]])); pane(c, 'tail', across([[.54, .985, .05], [.46, 1.16, .05]])); pane(c, 'side', [[1.92, .935], [2.74, .955], [2.74, 1.16], [2.46, 1.165, .1]]); pane(c, 'side', [[2.85, .96], [3.4, 1.0, .05], [3.1, 1.12, .08], [2.85, 1.155]]);
  b.line('side', [[1.66, .84], [1.66, .3, .05], [1.78, .25], [2.72, .25], [2.9, .5, .1], [2.9, .92]], SEAM, GAP); c.line('side', [[2.795, .93], [2.795, 1.18]], SEAM, GAP); b.line('side', [[2.62, .79], [2.78, .795]], .03, GAP, {lift: 2}); b.shape('side', [[2.96, .5, .04], [3.08, .48, .04], [3.1, .66, .05], [3.0, .68, .05]], BLACK, {look: 'satin', lift: 2});
  // Dark and silver ribs swept back along the flank
  b.shape('side', [[1.3, .58], [1.9, .44, .1], [3.1, .76, .1], [4.1, .86], [3.0, .84, .1], [1.95, .56, .1]], 0x17181d, {lift: 1}); b.shape('side', [[1.34, .44], [1.9, .32, .1], [3.05, .44], [2.0, .41, .1]], 0xc8ccd6, {lift: 1}); b.print('side', [2.28, .33], .5, text('TEN SECOND', '#15171f', 'italic 900 80px Arial'));
  // The eyes, half on the bonnet and half on the nose
  b.shape('deck', [[.33, .22, .05], [.48, .25, .07], [.68, .5, .08], [.735, .78, .04], [.58, .66, .1], [.4, .42, .06]], 0x2b303a, {lift: 1}); for (const [x, d, r] of [[.445, .335, .055], [.555, .465, .07], [.655, .615, .05]]) b.dot('deck', [x, d], r, LENS, {lift: 2});
  b.line('deck', [[.3, .28], [.4, .5, .1], [.7, 1.4]], SEAM, GAP); b.line('deck', [[-.3, .28, .1], [0, .25, .1], [.3, .28]], SEAM, GAP, {both: false}); b.shape('deck', [[.2, .86, .03], [.36, .86, .03], [.4, 1.12, .03], [.26, 1.12, .03]], BLACK, {look: 'satin'});
  b.shape('nose', across([[.42, .2, .05], [.48, .37, .06]]), BLACK, {both: false, look: 'satin'}); b.line('nose', [[-.42, .29], [.42, .29]], .01, 0x4d525e, {both: false, lift: 1}); b.shape('nose', [[.55, .22, .03], [.72, .24, .04], [.72, .33, .03], [.57, .33, .03]], BLACK, {look: 'satin'}); b.shape('nose', [[.54, .385, .02], [.73, .385, .03], [.72, .445, .02], [.55, .445, .02]], AMBER, {lift: 1});
  blade(m, mid, [[.01, .1], [0, .135], [.36, .16], [.36, .11]], 1.5, BLACK, {look: 'satin', bend: v => { v.z -= .34 * v.x * v.x; }});
  // Round lamps in dark ovals
  b.shape('tail', [[.27, .68, .08], [.74, .68, .08], [.73, .86, .08], [.31, .86, .08]], 0x1e0c0f); for (const [x, color] of [[.38, 0xf2eee6], [.51, RED], [.645, RED]]) b.dot('tail', [x, .77], .06, color, {lift: 1}); b.line('tail', [[-.74, .63], [.74, .63]], .008, GAP, {both: false}); b.shape('tail', across([[.2, .7, .02], [.2, .82, .02]]), 0xf1f2f4, {both: false}); b.print('tail', [0, .76], .3, text('10.0', '#1a2340', '800 100px Arial')); pipe(m, -.5, .27, -mid + .1, .065);
  mirrors(m, paint, [.89, .985, mid - 1.98], [.19, .11, .1]);
  const wing = w => { const turn = v => { const q = Math.max(0, Math.abs(v.x) - .48) / .27; v.y -= .4 * q * q * (1.6 - .6 * q); v.z += .1 * q; }; blade(w, mid, [[3.96, 1.325, .03], [4.02, 1.38, .04], [4.36, 1.41, .02], [4.36, 1.37, .02]], 1.5, paint, {bevel: .014, bend: turn}); };
  return finish({m, long, wide: 1.83, axles: [.93, 3.48], track: [1.54, 1.55], tyres: [[.325, .24], [.33, .27]], wing, key: [3.37, 1.09, -0.35], deck: [4.1, .96, 1.35], roof: [2.5, 1.26],
    wheel: {rim: .74, color: 0xe2e5ec, metal: 'metal', face: spokes(5, [[.1, .16], [.45, .13], [.97, .2]])}});
}

// One line from the nose to the top of the windscreen, on gold dials
export function cuneo(paint) {
  const m = new Model(), long = 4.14, mid = long / 2, gold = 0xd2a136, dark = 0x08090b;
  belly(m, long, 1.26, .3);
  const b = tub(m, paint, mid, {
    front: [[.13, .2], [.26, .04], [.34, 0], [.4, .02]], rear: [[.25, 3.86], [.5, 4.04], [.66, 4.13], [.9, 3.98]],
    plan: [[0, .78], [.9, .87], [1.6, .835], [2.5, .855], [3.3, .885], [4.14, .8]], lean: [[.13, .93], [.42, 1], [.7, .96], [.92, .87]],
    low: [[0, .14], [3.7, .18], [4.14, .4]], edge: [[0, .385], [1.35, .69], [2, .745], [2.9, .87], [3.5, .9], [4.0, .84]], top: [[0, .395], [1.35, .715], [2, .78], [2.9, .9], [3.5, .925], [4.0, .865]],
    nose: [.12, 4], tail: [.1, 4.5], r: .03, arches: [{at: .9, h: .315, r: .355, out: .1, reach: .09}, {at: 3.35, h: .33, r: .375, out: .12, reach: .11}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.64, 1.16], [1.04, 2.06]], rear: [[.84, 3.3], [1.02, 2.72]], plan: [[1.1, .76], [2, .775], [3.3, .72]], lean: [[.64, 1], [.76, .96], [1.05, .62]], low: .64, edge: [[1.1, 1.035], [2.2, 1.045], [3.3, 1.0]], top: [[1.1, 1.055], [2.2, 1.07], [3.3, 1.02]], nose: [.2, 3], tail: [.12, 4], r: .025});
  pane(c, 'nose', across([[.67, .745, .01], [.455, 1.015, .01]])); pane(c, 'side', [[1.66, .765, .01], [2.62, .87, .01], [2.52, 1.005, .01], [2.16, 1.01, .01]]); c.line('side', [[1.86, .85], [2.58, .92]], .012, paint, {lift: 2, look: 'gloss'});
  pane(c, 'tail', across([[.4, .9], [.36, .99]]));
  // Boxes on the shoulders feed the engine, slats lie between them
  for (const s of [-1, 1]) { blade(m, mid, [[2.66, .86], [2.68, .99, .02], [3.3, .97, .04], [3.66, .91]], .3, paint, {x: s * .56}); box(m, 'satin', dark, [.25, .1, .02], [s * .56, .93, mid - 2.655]); for (let i = 0; i < 4; i++) box(m, 'satin', dark, [.22, .012, .05], [s * .56, .982 - i * .005, mid - 2.84 - i * .1], [.04, 0, 0], .004); }
  for (let i = 0; i < 6; i++) b.line('deck', [[-.32, 3.2 + i * .09], [.32, 3.2 + i * .09]], .03, 0x2c2f38, {both: false});
  // The duct that runs along the door into the flank
  b.shape('side', [[1.82, .5, .01], [2.58, .5, .01], [2.72, .62, .01], [2.84, .8, .01], [2.56, .78, .01], [2.42, .62, .01]], dark, {look: 'satin', lift: 1}); b.line('side', [[1.4, .71], [1.42, .36], [1.52, .22], [2.5, .22], [2.56, .5]], SEAM, 0x3a3d46); b.line('side', [[1.33, .4], [2.9, .4]], .012, gold, {look: 'gloss', lift: 2});
  // Lids over the lamps, and the lenses in the tip
  b.line('deck', [[.3, .3], [.7, .3], [.74, .66], [.3, .66], [.3, .3]], SEAM, 0x3a3d46); b.shape('deck', [[.36, .07, .01], [.72, .07, .01], [.73, .25, .01], [.34, .25, .01]], 0xc9ced8, {lift: 1}); b.shape('deck', [[.56, .08, .01], [.715, .08, .01], [.72, .24, .01], [.56, .24, .01]], AMBER, {lift: 2}); b.line('deck', [[-.72, 1.14], [.72, 1.14]], SEAM, 0x3a3d46, {both: false});
  b.shape('nose', across([[.62, .2], [.66, .3]]), dark, {both: false, look: 'satin'}); for (const x of [.34, .5]) b.shape('nose', [[x - .06, .215, .01], [x + .06, .215, .01], [x + .06, .29, .01], [x - .06, .29, .01]], LENS, {lift: 1}); blade(m, mid, [[.02, .09], [0, .12], [.34, .16], [.34, .11]], 1.46, paint);
  // Tail: cut back underneath, with lamps that follow the cut
  b.shape('tail', across([[.68, .56], [.74, .79]]), 0x202229, {both: false, look: 'satin'}); b.shape('tail', [[.36, .6, .01], [.5, .58, .01], [.5, .77, .01], [.4, .77, .01]], RED, {lift: 1}); b.shape('tail', [[.51, .58, .01], [.69, .6, .01], [.73, .77, .01], [.51, .77, .01]], AMBER, {lift: 1}); b.print('tail', [0, .69], .5, text('Cuneo', '#d2a136', 'italic 700 90px Georgia')); for (const x of [-.34, -.22, .22, .34]) pipe(m, x, .36, -mid + .16, .045);
  mirrors(m, paint, [.9, .88, mid - 1.66], [.16, .1, .07]);
  const wing = w => { for (const s of [-1, 1]) blade(w, mid, [[3.52, .88], [3.86, 1.16], [4.0, 1.16], [3.78, .88]], .04, paint, {x: s * .5}); blade(w, mid, [[3.56, 1.15, .02], [3.6, 1.19, .02], [4.0, 1.23], [4.0, 1.2]], 1.84, paint, {bend: v => { v.z -= .24 * Math.abs(v.x) - .08; }}); };
  return finish({m, long, wide: 1.98, axles: [.9, 3.35], track: [1.6, 1.64], tyres: [[.32, .25], [.34, .36]], wing, key: [3.11, 0.93, -0.25], deck: [3.7, .92, 1.5], roof: [2.3, 1.065],
    wheel: {rim: .66, color: gold, face: holes(5, [[-.13, .46, .12], [-.13, .74, .12], [.13, .74, .12], [.13, .46, .12]]), deep: .05, nut: 0xb98a2a}});
}

// Round eyes on raised wings, a back that slopes to a ducktail, and wheels to match the stripe
export function elfer(paint) {
  const m = new Model(), long = 4.15, mid = long / 2, green = 0x0e8a45;
  belly(m, long, 1.12);
  const b = tub(m, paint, mid, {
    front: [[.18, .07], [.3, 0], [.42, 0], [.47, .03], [.52, .1], [.7, .24]], rear: [[.22, 3.98], [.36, 4.13], [.48, 4.14], [.54, 4.08], [.8, 3.92]],
    plan: [[0, .7], [.4, .765], [.84, .79], [1.7, .775], [2.4, .78], [3.1, .825], [3.7, .78], [4.15, .68]], lean: [[.18, .96], [.42, 1], [.62, .99], [.86, .93]],
    low: [[0, .2], [3.6, .2], [4.15, .3]], edge: [[0, .6], [.24, .73], [.6, .815], [1.25, .855], [2.3, .885], [3.1, .86], [3.6, .76], [4.1, .6]], top: [[0, .56], [.3, .62], [.7, .74], [1.25, .875], [2.3, .92], [3.1, .9], [3.7, .76], [4.1, .62]],
    nose: [.42, 2.3], tail: [.5, 2.2], r: .085, arches: [{at: .84, h: .315, r: .345, out: .02, reach: .14}, {at: 3.11, h: .315, r: .35, out: .045, reach: .22}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.84, 1.28], [1.23, 1.84]], rear: [[.74, 3.84], [.9, 3.5], [1.08, 3.06], [1.24, 2.52]], plan: [[1.2, .7], [2.3, .725], [2.9, .68], [3.8, .5]], lean: [[.8, 1], [.94, .975], [1.25, .76]], low: [[1.2, .84], [2.9, .84], [3.4, .74]], edge: [[1.2, 1.215], [2.1, 1.245], [3.8, 1.18]], top: [[1.2, 1.26], [2.1, 1.32], [3.8, 1.25]], nose: [.2, 2.4], tail: [.3, 2.2], r: .08});
  pane(c, 'nose', across([[.615, .925, .05], [.51, 1.215, .05]])); pane(c, 'tail', across([[.47, .99, .06], [.42, 1.2, .06]]));
  pane(c, 'side', [[1.63, .925, .02], [2.3, .93, .02], [2.3, 1.2, .02], [1.86, 1.205, .04]], .018); pane(c, 'side', [[2.37, .93, .02], [2.95, .95, .06], [2.76, 1.1, .1], [2.37, 1.195, .03]], .018);
  // Front wings stand up into the lamps
  for (const s of [-1, 1]) { m.add('gloss', cyl(.118, .15, .6, 32), paint, [s * .555, .635, mid - .45], [PI / 2 + .1, 0, 0]); m.add('metal', cyl(.112, .12, .04, 32), CHROME, [s * .555, .655, mid - .15], [PI / 2 - .3, 0, 0]); } lamp(m, .555, .66, mid - .135, .094, LENS, {rim: CHROME, tilt: .3});
  b.line('side', [[1.38, .87], [1.38, .28, .04], [1.44, .24], [2.3, .24], [2.34, .5], [2.34, .89]], SEAM, GAP); b.line('side', [[1.2, .245], [2.74, .245]], .05, 0x1b1c21, {lift: 1}); b.line('side', [[2.1, .8], [2.24, .8]], .03, CHROME, {lift: 2, look: 'metal'});
  // The stripe with the name cut into it
  b.line('side', [[1.2, .345], [2.76, .345]], .085, green, {look: 'gloss', lift: 1}); b.shape('side', [[1.56, .28], [1.56, .44], [2.5, .44], [2.5, .28]], paint, {lift: 2}); b.print('side', [2.03, .36], .82, text('Elfer', '#0e8a45', 'italic 700 112px Georgia'));
  b.line('deck', [[.42, .3], [.5, .7, .1], [.6, 1.26]], SEAM, GAP); b.line('deck', [[-.42, .3, .1], [0, .26, .1], [.42, .3]], SEAM, GAP, {both: false});
  b.line('nose', [[-.7, .47], [.7, .47]], .02, 0x1b1c21, {both: false}); b.line('nose', [[-.68, .33], [.68, .33]], .02, green, {both: false, look: 'gloss'}); b.shape('nose', [[.44, .395, .01], [.68, .395, .02], [.68, .455, .02], [.44, .455, .01]], AMBER, {lift: 1}); b.shape('nose', [[.26, .4, .01], [.42, .4, .01], [.42, .45, .01], [.26, .45, .01]], BLACK, {look: 'satin', lift: 1});
  // Tail
  b.shape('tail', [[.42, .49, .02], [.69, .49, .02], [.67, .575, .02], [.42, .575, .02]], RED, {lift: 1}); b.shape('tail', across([[.41, .495], [.41, .57]]), 0x7a0d14, {both: false}); b.line('tail', [[-.66, .4], [.66, .4]], .02, 0x1b1c21, {both: false}); pipe(m, -.42, .24, -mid + .12, .04);
  mirrors(m, CHROME, [.84, .95, mid - 1.6], [.12, .09, .07]);
  const wing = w => { blade(w, mid, [[3.36, .87], [3.62, .895, .15], [3.98, 1.02, .02], [3.99, .985, .02], [3.9, .66], [3.5, .72]], 1.04, paint, {bevel: .03, bend: v => { v.z += .1 * v.x * v.x; v.y -= .1 * v.x * v.x; }}); for (let i = 0; i < 6; i++) box(w, 'satin', BLACK, [.5, .01, .018], [0, .893 + i * .004, mid - 3.47 - i * .035], [.1, 0, 0], .004); };
  return finish({m, long, wide: 1.68, axles: [.84, 3.11], track: [1.42, 1.44], tyres: [[.31, .2], [.315, .235]], wing, key: [3.02, 1.06, -0.2], deck: [3.66, .78, 1.1], roof: [2.15, 1.315],
    wheel: {rim: .69, color: green, lip: 0xe3e6ec, face: spokes(5, [[.1, .1], [.34, .16], [.66, .22], [.86, .17], [.95, .07]]), nut: 0x22242b, back: 0x101114}});
}

// Hip-high, light blue, with orange over the nose and down the middle
export function sarthe(paint) {
  const m = new Model(), long = 4.18, mid = long / 2, orange = 0xee5a10;
  belly(m, long, 1.2, .28);
  const b = tub(m, paint, mid, {
    front: [[.13, .12], [.26, .01], [.36, 0], [.46, .07]], rear: [[.3, 4.06], [.5, 4.15], [.84, 4.18]],
    plan: [[0, .74], [.4, .82], [.85, .865], [1.7, .83], [2.4, .845], [3.2, .88], [4.18, .84]], lean: [[.13, .96], [.38, 1], [.6, .985], [.84, .92]],
    low: [[0, .13], [3.8, .16], [4.18, .34]], edge: [[0, .44], [.35, .625], [.85, .765], [1.4, .7], [2.2, .725], [3.1, .845], [4.18, .83]], top: [[0, .43], [.4, .53], [.9, .645], [1.35, .72], [2.4, .82], [3.2, .84], [4.18, .815]],
    nose: [.56, 2.3], tail: [.16, 4], r: .1, arches: [{at: .85, h: .325, r: .355, out: .03, reach: .12}, {at: 3.26, h: .34, r: .375, out: .035, reach: .14}]});
  const c = tub(m, paint, mid, {cabin: true, front: [[.64, 1.14], [.97, 1.8]], rear: [[.74, 3.96], [.86, 3.3], [.97, 2.5]], plan: [[1.1, .68], [2, .71], [2.7, .64], [3.9, .44]], lean: [[.64, 1], [.76, .96], [1, .7]], low: .64, edge: [[1.1, .965], [1.9, .985], [3.8, .93]], top: [[1.1, .99], [1.9, 1.03], [3.8, .97]], nose: [.44, 2.1], tail: [.3, 2.4], r: .06});
  pane(c, 'nose', across([[.63, .735, .04], [.48, .945, .03]])); pane(c, 'side', [[1.56, .76, .03], [2.2, .775, .02], [2.2, .945, .02], [1.92, .955, .06]]); c.line('side', [[1.78, .76], [1.78, .9]], .012, paint, {lift: 2, look: 'gloss'}); pane(c, 'tail', across([[.36, .85, .03], [.36, .945, .03]]));
  // Orange: a stripe down the middle that opens out over the nose
  b.shape('deck', [[-.15, .12], [.15, .12], [.15, 1.3], [-.15, 1.3]], orange, {both: false}); b.shape('deck', [[0, .11], [.3, .14], [.5, .28], [.15, .4], [0, .4]], orange); b.shape('nose', across([[.72, .12], [.7, .33], [.4, .45]]), orange, {both: false}); c.shape('deck', [[-.15, 1.93], [.15, 1.93], [.15, 2.42], [-.15, 2.42]], orange, {both: false}); c.shape('tail', [[-.15, .78], [.15, .78], [.15, .95], [-.15, .95]], orange, {both: false, lift: 3}); b.shape('deck', [[-.15, 3.4], [.15, 3.4], [.15, 4.16], [-.15, 4.16]], orange, {both: false});
  b.dot('side', [1.84, .46], .235, 0xffffff, {lift: 1}); b.print('side', [1.84, .455], .24, text('6', '#15171f', '900 120px Arial')); b.dot('deck', [-.43, .84], .2, 0xffffff, {both: false, lift: 1}); b.print('deck', [-.43, .84], .21, text('6', '#15171f', '900 120px Arial'));
  b.line('side', [[1.42, .71], [1.42, .22], [2.28, .22], [2.34, .74]], SEAM, GAP, {lift: 2}); b.shape('side', [[2.44, .5, .03], [2.62, .48, .03], [2.7, .68, .04], [2.5, .7, .04]], BLACK, {look: 'satin'}); c.shape('side', [[2.34, .8, .02], [2.6, .815, .02], [2.46, .92, .03], [2.34, .93, .02]], BLACK, {look: 'satin'});
  // Lamps behind clear covers, and two vents between them
  b.shape('deck', [[.36, .2, .05], [.56, .22, .06], [.76, .5, .06], [.74, .66, .05], [.52, .5, .08]], 0x2b303a, {lift: 2}); for (const [x, d, r] of [[.535, .345, .068], [.665, .51, .05]]) b.dot('deck', [x, d], r, LENS, {lift: 3}); b.shape('deck', [[.2, .56, .02], [.4, .62, .02], [.4, .7, .02], [.2, .66, .02]], BLACK, {look: 'satin'}); b.line('deck', [[-.7, 1.1], [.7, 1.1]], SEAM, GAP, {both: false, lift: 2});
  b.shape('nose', across([[.32, .2, .03], [.38, .3, .03]]), BLACK, {both: false, look: 'satin', lift: 1}); b.shape('nose', [[.48, .19, .03], [.62, .2, .03], [.6, .28, .03], [.5, .29, .03]], 0xe9d9a6, {lift: 1});
  // Tail: mesh from side to side, a pair of lamps, and the pipes standing out of the middle
  b.shape('tail', across([[.76, .5, .02], [.76, .74, .02]]), 0x1c1e24, {both: false, look: 'satin'}); for (let i = 0; i < 5; i++) b.line('tail', [[-.58, .53 + i * .045], [.58, .53 + i * .045]], .008, 0x4c515c, {both: false, lift: 1}); for (const h of [.57, .68]) lamp(m, .67, h, -mid + .015, .042, RED, {back: true}); for (const x of [-.075, .075]) pipe(m, x, .56, -mid - .04, .055, .26);
  mirrors(m, BLACK, [.8, .84, mid - 1.5], [.13, .09, .07]);
  const wing = w => blade(w, mid, [[3.84, .82], [4.02, .855, .1], [4.2, .94], [4.2, .91], [4.14, .8]], 1.6, paint);
  return finish({m, long, wide: 1.8, axles: [.85, 3.26], track: [1.49, 1.49], tyres: [[.318, .24], [.338, .31]], wing, key: [3.3, .86, -.25], deck: [3.9, .83, 1.5], roof: [2.0, 1.025],
    wheel: {rim: .68, color: orange, lip: 0xdfe2e9, face: spokes(6, [[.1, .13], [.5, .1], [.97, .17]]), deep: .045, nut: 0xdfe2e9}});
}

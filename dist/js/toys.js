// The apex markers and the peg-doll audience. The cars are in cars.js.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, lathe, tube, rbox, outline, extrude} from './shapes.js';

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

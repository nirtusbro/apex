// Household objects, modelled to scale with the cars: one unit is about 4.5 cm.
// Everything rests on y = 0. Long things lie along z.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, plane, disc, lathe, tube, rbox, outline, extrude, slab, printed} from './shapes.js';
import {rubberDuck, cottonReel, marker} from './toys.js';

const RED = 0xe8402f, YELLOW = 0xffc933, BLUE = 0x3a86e0, GREEN = 0x43a85f, WHITE = 0xfafaf6, WOOD = 0xd9a566, DARK = 0x23252d, STEEL = 0xe6e9ef, MINT = 0x7fd6c2, PINK = 0xff8fa8;
const M = () => new Model(), up = [-PI / 2, 0, 0], side = [0, 0, PI / 2], along = [PI / 2, 0, 0];
const labels = {};
// Printed label: background, big word, stripe colour.
function label(word, back, ink, {w = 256, h = 256, size = 58, stripe, sub = '', round = false} = {}) {
  return labels[[word, back, ink, w, h].join()] ??= printed(w, h, ctx => {
    ctx.fillStyle = back; ctx.fillRect(0, 0, w, h);
    if (stripe) { ctx.fillStyle = stripe; ctx.fillRect(0, h * .68, w, h * .1); ctx.fillRect(0, h * .08, w, h * .05); }
    if (round) { ctx.fillStyle = round; ctx.beginPath(); ctx.ellipse(w / 2, h * .42, w * .4, h * .22, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.font = 'italic 900 ' + size + 'px Arial'; ctx.fillText(word, w / 2, h * .42 + size * .36, w * .84);
    if (sub) { ctx.font = '700 ' + size * .36 + 'px Arial'; ctx.fillText(sub, w / 2, h * .6 + size * .3, w * .8); }
  });
}
const wrap = (r, h) => new T.CylinderGeometry(r, r, h, 30, 1, true);
const bottle = (m, points, color, mat = 'gloss') => m.add(mat, lathe(points, 28), color);

// A stuffed square: fat in the middle, with corners pinched out.
function puff(w, h, d) {
  const g = new T.SphereGeometry(1, 40, 20), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), square = r ? ((Math.abs(x) / r) ** 5 + (Math.abs(z) / r) ** 5) ** -.2 : 1, corner = 1 + .1 * (square - 1) / .23;
    p.setXYZ(i, x * square * corner * w / 2, p.getY(i) * h / 2 * (1 - .25 * r ** 6), z * square * corner * d / 2);
  }
  g.computeVertexNormals(); return g;
}

const KINDS = {
  // Bathroom
  duck: () => rubberDuck(),
  loo: () => M().add('matte', lathe([[.42, 0], [1.15, 0], [1.22, .06], [1.22, 2.16], [1.15, 2.22], [.42, 2.22]], 34), 0xfcfbf7).add('matte', cyl(.42, .42, 2.2, 20, true), 0xc49a6c, [0, 1.11, 0]).add('matte', rbox(.03, 2.2, 1.3, .01, 1), 0xfcfbf7, [1.22, 1.11, .6]),
  looTrail: () => M().add('matte', lathe([[.42, -1.1], [1.15, -1.1], [1.2, -1.05], [1.2, 1.05], [1.15, 1.1], [.42, 1.1]], 34), 0xfcfbf7, [0, 1.2, 0], side).add('matte', cyl(.42, .42, 2.19, 20, true), 0xc49a6c, [0, 1.2, 0], side).add('matte', plane(2.15, 5.4), 0xf3f1ea, [0, .03, 2.7], up).add('matte', plane(2.15, .02), 0xd8d5cc, [0, .035, 2.4], up),
  toothbrush: c => {
    const m = M().add('gloss', rbox(.3, .2, 2.6, .1), +c, [0, .14, -.75]).add('gloss', rbox(.17, .15, 1.2, .07), WHITE, [0, .16, .95]).add('gloss', rbox(.36, .13, .72, .06), WHITE, [0, .17, 1.72]);
    for (let i = 0; i < 6; i++) for (const s of [-1, 0, 1]) m.add('satin', rbox(.08, .28, .08, .02, 1), (i + s) % 2 ? WHITE : +c, [s * .1, .35, 1.46 + i * .1]);
    return m;
  },
  toothpaste: () => {
    const g = new T.CylinderGeometry(.44, .44, 3, 26, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = p.getY(i) / 3 + .5; p.setX(i, p.getX(i) * (1.28 - f * .28)); p.setZ(i, p.getZ(i) * (.12 + .88 * f)); }
    g.computeVertexNormals();
    return M().add(label('MINTY', '#f7fbff', '#1576c8', {stripe: '#e8402f', w: 512, h: 256, size: 84}), plane(1.9, .62), 0xffffff, [0, .74, .05], [-PI / 2 + .13, PI / 2, 0]).add('gloss', g, 0xf7fbff, [0, .4, 0], along).add('gloss', cyl(.26, .3, .5, 18), RED, [0, .4, 1.75], along).add('gloss', rbox(1.2, .1, .3, .03), 0xdfe8f2, [0, .4, -1.5]);
  },
  shampoo: c => bottle(M(), [[0, 0], [.85, 0], [.92, .1], [.92, 2.7], [.8, 3.05], [.34, 3.25], [.34, 3.4], [0, 3.4]], +c).add('gloss', cyl(.42, .42, .5, 22), WHITE, [0, 3.6, 0]).add(label('BUBBLES', '#ffffff', '#2467b0', {round: '#d5f3ff', w: 512, sub: 'shampoo'}), wrap(.935, 1.5), 0xffffff, [0, 1.45, 0]),
  pump: c => bottle(M(), [[0, 0], [.9, 0], [1, .12], [1, 2], [.86, 2.3], [.4, 2.42], [0, 2.42]], +c, 'gloss').add('gloss', cyl(.3, .36, .32, 18), WHITE, [0, 2.55, 0]).add('metal', cyl(.08, .08, .6, 10), STEEL, [0, 2.95, 0]).add('gloss', rbox(.3, .17, 1, .07), WHITE, [0, 3.25, .28]).add(label('SOAP', '#ffffff', '#b04a78', {round: '#ffe1ec'}), wrap(1.01, 1.1), 0xffffff, [0, 1.15, 0]),
  soap: () => M().add('gloss', rbox(2.3, .2, 1.7, .1), 0xe9eef2, [0, .1, 0]).add('gloss', rbox(1.9, .62, 1.25, .28, 3), 0xffb7c8, [0, .5, 0]).add('gloss', ball(.2), WHITE, [.7, .83, .3]).add('gloss', ball(.13), WHITE, [.45, .86, .45]).add('gloss', ball(.11), WHITE, [.85, .8, .05]),
  sponge: () => {
    const m = M().add('matte', rbox(2.4, .75, 1.6, .16), 0xffd548, [0, .38, 0]).add('matte', rbox(2.42, .22, 1.62, .06), 0x3f9f6a, [0, .85, 0]);
    for (let i = 0; i < 22; i++) m.add('matte', ball(.05 + i % 3 * .025, 8), 0xdba724, [((i * .37) % 1 - .5) * 2.1, .15 + (i * .23) % .5, i % 2 ? .79 : -.79], [0, 0, 0], [1, 1, .3]);
    return m;
  },
  bud: () => M().add('matte', cyl(.045, .045, 1.5, 8), WHITE, [0, .1, 0], along).add('matte', ball(.1, 10), 0xffffff, [0, .1, .78], [0, 0, 0], [1, 1, 1.6]).add('matte', ball(.1, 10), 0xffffff, [0, .1, -.78], [0, 0, 0], [1, 1, 1.6]),
  suds: () => { const m = M(); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = Math.sqrt(i) * .27; m.add('gloss', ball(.42 - i * .018, 12), WHITE, [Math.sin(a) * r, .12, Math.cos(a) * r]); } return m; },
  bubble: () => M().add('glass', ball(.42, 20), 0xd8f2ff, [0, .5, 0]).add('gloss', ball(.06, 8), 0xffffff, [-.18, .72, -.2]),
  puddle: () => M().add('glass', disc(1.5), 0xbfe4f5, [0, .02, 0], up, [1.2, .8, 1]).add('glass', disc(.7), 0xbfe4f5, [1.5, .02, .8], up).add('glass', disc(.3), 0xbfe4f5, [-1.4, .02, 1.2], up),
  towel: c => M().add('matte', rbox(5.4, .5, 3.6, .22), +c, [0, .25, 0]).add('matte', rbox(5.35, .5, 3.55, .22), +c, [0, .72, .04]).add('matte', rbox(5.3, .5, 3.5, .22), +c, [0, 1.19, 0]).add('matte', rbox(5.32, .52, .3, .04, 1), WHITE, [0, 1.19, 1.1]).add('matte', rbox(5.32, .52, .12, .04, 1), WHITE, [0, 1.19, .75]),
  mat: c => { const m = M().add('matte', rbox(12, .3, 8, .14), +c, [0, .15, 0]); for (let i = -3; i <= 3; i++) m.add('matte', rbox(11, .24, .62, .11), WHITE, [0, .26, i * 1.05]); return m; },
  // Kitchen
  cereal: () => {
    const front = labels.cereal ??= printed(512, 768, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff9d1f'); g.addColorStop(1, '#f2541b'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffe27a'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(w / 2, h * .62); ctx.arc(w / 2, h * .62, 700, i / 14 * TAU, i / 14 * TAU + .2); ctx.fill(); }
      ctx.save(); ctx.translate(w / 2, 160); ctx.rotate(-.08); ctx.textAlign = 'center'; ctx.font = 'italic 900 138px Arial'; ctx.lineWidth = 26; ctx.strokeStyle = '#172a4d'; ctx.strokeText('HOOPS', 0, 40, 450); ctx.fillStyle = '#fff'; ctx.fillText('HOOPS', 0, 40, 450); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(w / 2, 560, 190, 110, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a86e0'; ctx.beginPath(); ctx.arc(w / 2, 570, 190, 0, PI); ctx.fill();
      ctx.lineWidth = 17; for (let i = 0; i < 22; i++) { ctx.strokeStyle = ['#e8402f', '#ffb21f', '#43a85f', '#d98a3a'][i % 4]; ctx.beginPath(); ctx.arc(w / 2 + Math.sin(i * 2.4) * Math.sqrt(i) * 32, 520 + Math.cos(i * 2.4) * Math.sqrt(i) * 13, 19, 0, TAU); ctx.stroke(); }
    });
    return M().add('satin', rbox(4.2, 6.4, 1.4, .03, 1), 0xf2611b, [0, 3.2, 0]).add(front, plane(4.15, 6.3), 0xffffff, [0, 3.2, .71]).add(front, plane(4.15, 6.3), 0xffffff, [0, 3.2, -.71], [0, PI, 0]).add(label('HOOPS', '#f2611b', '#ffffff', {w: 512, h: 160, size: 100}), plane(4, 1.25), 0xffffff, [0, 6.41, 0], up);
  },
  hoop: c => M().add('satin', ring(.17, .085, 14), +c, [0, .085, 0], [PI / 2, 0, 0]),
  milk: () => M().add('satin', rbox(1.6, 3.6, 1.6, .04, 1), 0xf5f9ff, [0, 1.8, 0]).add('satin', extrude(outline([[-.8, 0], [0, .85], [.8, 0]]), 1.6, .01), 0x3a86e0, [0, 3.6, 0]).add('satin', rbox(.08, .42, 1.6, .02, 1), 0xf5f9ff, [0, 4.55, 0]).add(label('MILK', '#f5f9ff', '#2467b0', {stripe: '#3a86e0', size: 84}), plane(1.58, 2.6), 0xffffff, [0, 1.8, .81]).add(label('MILK', '#f5f9ff', '#2467b0', {stripe: '#3a86e0', size: 84}), plane(1.58, 2.6), 0xffffff, [.81, 1.8, 0], [0, PI / 2, 0]),
  tin: c => {
    const [word, back] = {red: ['TOMATO', '#d8301f'], green: ['PEAS', '#2f8f4e'], blue: ['BEANS', '#2a78c4']}[c], m = M().add('metal', lathe([[0, .06], [.78, .06], [.8, 0], [.84, .05], [.82, .14], [.82, 2.3], [.84, 2.38], [.8, 2.44], [.77, 2.36], [0, 2.36]], 32), STEEL);
    m.add(label(word, back, '#ffffff', {w: 640, h: 256, size: 90, stripe: '#ffe08a'}), wrap(.835, 1.86), 0xffffff, [0, 1.22, 0]);
    for (const r of [.3, .55]) m.add('metal', ring(r, .02, 24), STEEL, [0, 2.37, 0], along);
    return m;
  },
  tomato: () => marker('kitchen'),
  egg: () => M().add('satin', lathe([[0, 0], [.28, .06], [.46, .32], [.48, .55], [.38, .9], [.2, 1.14], [0, 1.2]], 24, 3), 0xe9b98e, [0, .46, -.5], along),
  apple: c => M().add('gloss', lathe([[0, .1], [.22, .02], [.5, .2], [.76, .7], [.76, 1.05], [.5, 1.4], [.2, 1.42], [0, 1.24]], 26, 3), +c).add('satin', cyl(.03, .05, .5, 8), 0x5a3a24, [.03, 1.5, 0], [0, 0, .2]).add('satin', extrude(outline([[0, 0], [.2, .14, .1], [.5, 0], [.2, -.14, .1]]), .02, 0), GREEN, [.05, 1.6, 0], [.6, 0, .3]),
  orange: () => M().add('satin', ball(.8, 26), 0xff9320, [0, .78, 0]).add('satin', cyl(.07, .09, .04, 6), 0x4d8f3a, [0, 1.58, 0]),
  banana: () => { const m = M(); for (const [x, r] of [[0, 0], [.42, .16], [-.42, -.16]]) m.add('gloss', tube([[x, .5, -1.75], [x * 1.1, .42, -1.3], [x * 1.3 + .2, .36, 0], [x * 1.1, .42, 1.3], [x * .6, .7, 1.8]], .34, 24, 6), 0xffd23c, [0, 0, 0], [0, r, 0]).add('satin', ball(.2, 8), 0x5a3f22, [x * .6 + Math.sin(r) * 1.8, .74, 1.86]).add('satin', ball(.3, 8), 0xe5b92e, [x, .5, -1.72]); return m; },
  carrot: () => { const m = M().add('satin', lathe([[0, 0], [.08, .05], [.2, 1], [.36, 2.6], [.4, 3], [.25, 3.2], [0, 3.22]], 18, 1), 0xff8326, [0, .38, -1.6], along); for (let i = 0; i < 7; i++) m.add('satin', tube([[0, .4, 1.55], [Math.sin(i * 1.7) * .3, .5, 2.2], [Math.sin(i * 1.7) * .75, .2 + i % 3 * .25, 2.9 + i % 2 * .3]], .06, 8, 5), 0x4f9f43); return m; },
  spoonWood: () => M().add('satin', rbox(.34, .26, 5, .12), WOOD, [0, .2, -1.2]).add('satin', ball(.78, 20), WOOD, [0, .22, 2.1], [0, 0, 0], [1, .28, 1.35]).add('matte', disc(.55), 0xb98448, [0, .435, 2.1], up, [1, 1.35, 1]),
  pan: () => M().add('metal', lathe([[0, .04], [1.9, .04], [2.05, .2], [2.1, 1.7], [2.2, 1.76], [2.1, 1.84], [1.98, 1.7], [1.93, .26], [0, .24]], 40), STEEL).add('gloss', cyl(1.95, 1.95, .1, 32), 0xe0552b, [0, 1.2, 0]).add('satin', rbox(.42, .3, 3.6, .13), DARK, [0, 1.6, 3.9]).add('metal', rbox(.3, .16, .8, .05), STEEL, [0, 1.58, 2.3]),
  pin: () => M().add('satin', lathe([[0, -2.4], [.55, -2.4], [.62, -2.3], [.62, 2.3], [.55, 2.4], [0, 2.4]], 26), WOOD, [0, .62, 0], along).add('gloss', lathe([[.14, 0], [.2, .1], [.26, .7], [.2, 1.1], [0, 1.2]], 16, 1), RED, [0, .62, 2.45], along).add('gloss', lathe([[.14, 0], [.2, .1], [.26, .7], [.2, 1.1], [0, 1.2]], 16, 1), RED, [0, .62, -2.45], [-PI / 2, 0, 0]),
  bowlPet: () => { const m = M().add('gloss', lathe([[0, .1], [1.7, 0], [2.1, .06], [1.75, 1.05], [1.6, 1.1], [1.45, .95], [1.25, .4], [0, .36]], 36), RED); for (let i = 0; i < 46; i++) m.add('matte', ball(.17, 6), i % 3 ? 0x8a5530 : 0xa86c3a, [Math.sin(i * 2.4) * Math.sqrt(i) * .17, .72 + (46 - i) * .006, Math.cos(i * 2.4) * Math.sqrt(i) * .17]); return m; },
  penne: () => M().add('satin', cyl(.24, .24, 1.12, 12, true), 0xffffff, [0, .24, 0], along).add('matte', cyl(.235, .235, 1.0, 10), 0xb98a3c, [0, .24, 0], along, [.7, 1, .7]),
  broccoli: () => { const m = M().add('satin', cyl(.22, .3, .8, 10), 0x8dbf5a, [0, .4, 0]); for (let i = 0; i < 12; i++) m.add('matte', ball(.32, 8), i % 2 ? 0x3f8a3f : 0x4c9b48, [Math.sin(i * 2.4) * Math.sqrt(i) * .2, 1.12 - i * .035, Math.cos(i * 2.4) * Math.sqrt(i) * .2]); return m; },
  mug: c => bottle(M(), [[0, 0], [.82, 0], [.9, .08], [.9, 2], [.86, 2.06], [.8, 2], [.8, .2], [0, .2]], +c).add('gloss', cyl(.8, .8, .04, 26), 0x4a2a18, [0, 1.65, 0]).add('gloss', new T.TorusGeometry(.52, .13, 10, 20, PI), +c, [.86, 1.02, 0], [0, 0, -PI / 2]),
  // Dining table
  plate: food => {
    const m = bottle(M(), [[0, .06], [1.6, .04], [1.75, 0], [2.7, .3], [2.86, .36], [2.8, .42], [1.75, .16], [0, .14]], WHITE).add('gloss', ring(2.5, .035, 48), 0x3a76c4, [0, .33, 0], along);
    if (food === 'egg') {
      m.add('gloss', slab(outline([[-1.2, -.3, .6], [-.5, -1.1, .6], [.7, -.9, .6], [1.2, .2, .5], [.4, 1.1, .6], [-.8, .9, .6]]), .12, .05), 0xfffdf4, [-.2, .14, 0]).add('gloss', ball(.42, 20), 0xffb61f, [-.2, .24, 0], [0, 0, 0], [1, .55, 1]);
      for (let i = 0; i < 3; i++) m.add('satin', rbox(.34, .1, 1.7, .04), i % 2 ? 0xd9694f : 0xb8402f, [1.25 + i * .2, .24 + i * .05, .2], [0, .3 + i * .2, 0]);
    } else if (food === 'pasta') {
      for (let i = 0; i < 20; i++) m.add('gloss', new T.TorusGeometry(.5 + (i % 5) * .16, .06, 6, 26), i % 3 ? 0xf5cf6b : 0xecbd52, [Math.sin(i) * .35, .24 + i * .028, Math.cos(i * 1.7) * .35], [PI / 2 + Math.sin(i * 3) * .3, 0, Math.cos(i * 2) * .3]);
      m.add('gloss', ball(.75, 18), 0xc9341d, [0, .72, 0], [0, 0, 0], [1, .35, 1]);
      for (const [x, z] of [[.25, .1], [-.3, .25], [0, -.35]]) m.add('satin', ball(.26, 14), 0x7d4426, [x, 1, z]);
    } else {
      m.add('gloss', slab(outline([[-.5, -1, .1], [.7, -1.1, .1], [.9, 1, .5], [-.3, .9, .5]]), .7, .06), 0x6a3b22, [-.2, .15, 0]).add('gloss', rbox(1.4, .14, 1.9, .06), 0xffe4ee, [-.05, .92, 0], [0, -.08, 0]).add('gloss', ball(.25, 16), RED, [-.1, 1.15, .3]);
    }
    return m;
  },
  fork: () => { const m = M().add('metal', rbox(.2, .1, 2.7, .05), STEEL, [0, .1, -.95]).add('metal', rbox(.52, .09, .6, .045), STEEL, [0, .12, .75]); for (const x of [-.2, -.067, .067, .2]) m.add('metal', rbox(.075, .08, .95, .03, 1), STEEL, [x, .14, 1.45]); return m; },
  knife: () => M().add('metal', rbox(.24, .15, 2.1, .07), STEEL, [0, .1, -1.1]).add('metal', slab(outline([[-.17, 0], [.17, 0], [.2, 1.8, .3], [-.05, 2.3, .2], [-.17, 2]]), .06, .02), STEEL, [0, .06, 0], [0, PI, 0]),
  spoon: () => M().add('metal', rbox(.18, .1, 2.5, .05), STEEL, [0, .14, -.9]).add('metal', new T.SphereGeometry(.5, 22, 10, 0, TAU, PI / 2, PI / 2), STEEL, [0, .22, .9], [0, 0, 0], [.85, .42, 1.3]),
  glassWater: () => M().add('glass', lathe([[0, .04], [.68, 0], [.78, .1], [.88, 2.7], [.83, 2.7], [.72, .25], [0, .22]], 28), 0xe6f6ff).add('glass', cyl(.79, .72, 1.5, 24), 0x9fd8f0, [0, 1, 0]).add('metal', ring(.85, .02, 30), 0xffffff, [0, 2.7, 0], along),
  napkin: c => M().add('matte', rbox(3, .1, 3, .04, 1), +c, [0, .05, 0]).add('matte', rbox(2.96, .1, 1.48, .04, 1), +c, [0, .14, -.72]).add('matte', rbox(.12, .02, 3, .008, 1), WHITE, [1.2, .11, 0]),
  candle: () => bottle(M(), [[0, 0], [1.1, 0], [1.2, .1], [1.1, .24], [.5, .3], [.42, .8], [.5, .95], [0, .95]], 0xf0c25a, 'metal').add('satin', cyl(.33, .36, 2.6, 20), 0xfff6e2, [0, 2.1, 0]).add('satin', cyl(.02, .02, .25, 6), DARK, [0, 3.5, 0]).add('glow', ball(.13, 12), 0xffc04a, [0, 3.76, 0], [0, 0, 0], [1, 1.9, 1]),
  ketchup: () => bottle(M(), [[0, 0], [.72, 0], [.8, .1], [.8, 2.2], [.55, 2.9], [.32, 3.3], [.32, 3.4], [0, 3.4]], 0xcf2418).add('gloss', lathe([[.4, 0], [.42, .4], [.16, .7], [.1, 1], [0, 1]], 20), WHITE, [0, 3.35, 0]).add(label('KETCHUP', '#fff6e2', '#cf2418', {w: 512, size: 80, stripe: '#2f8f4e'}), wrap(.815, 1.2), 0xffffff, [0, 1.25, 0]),
  mustard: () => bottle(M(), [[0, 0], [.62, 0], [.7, .1], [.7, 2], [.5, 2.5], [.3, 2.7], [0, 2.7]], YELLOW).add('gloss', lathe([[.34, 0], [.3, .3], [.1, .9], [0, .9]], 18), 0xe8a21a, [0, 2.65, 0]),
  shaker: c => { const m = M().add('gloss', lathe([[0, 0], [.5, 0], [.56, .08], [.42, 1.2], [.46, 1.3], [0, 1.3]], 24), +c).add('metal', lathe([[.47, 0], [.46, .3], [.3, .52], [0, .58]], 24, 1), STEEL, [0, 1.3, 0]); for (let i = 0; i < 6; i++) m.add('satin', ball(.035, 6), DARK, [Math.sin(i) * .16, 1.84, Math.cos(i) * .16]); return m; },
  bread: () => { const m = M().add('satin', rbox(2.3, 1.7, 4.4, .75, 4), 0xc98242, [0, .86, 0]); for (let i = -2; i <= 2; i++) m.add('matte', ball(.5, 12), 0xf0cf98, [0, 1.62, i * .78], [0, .5, 0], [1.5, .22, .3]); return m; },
  cheese: () => { const m = M().add('satin', slab(outline([[0, 0, .05], [2.6, -.9, .08], [2.6, .9, .08]]), 1.2, .05), 0xffc845, [-1.2, 0, 0]); for (const [x, y, z, r] of [[1.4, .7, -.3, .22], [1.4, .4, .4, .16], [1.4, .9, .5, .12]]) m.add('satin', ball(r, 12), 0xe09f1f, [x, y, z], [0, 0, 0], [.3, 1, 1]); return m.add('satin', ball(.2, 10), 0xe09f1f, [.4, 1.2, .1], [0, 0, 0], [1, .15, 1]).add('satin', ball(.13, 10), 0xe09f1f, [.8, 1.2, -.3], [0, 0, 0], [1, .15, 1]); },
  pea: () => M().add('gloss', ball(.11, 10), 0x6fbf3f, [0, .11, 0]),
  strawberry: () => marker('dining'),
  cupcake: c => M().add('satin', lathe([[0, 0], [.55, 0], [.78, .85], [0, .85]], 16, .1), 0xf7f2e6).add('gloss', lathe([[.84, 0], [.9, .15], [.72, .32], [.76, .42], [.52, .62], [.54, .72], [.25, 1], [0, 1.1]], 26, .9), +c, [0, .84, 0]).add('gloss', ball(.17, 14), RED, [0, 2.02, 0]),
  wine: () => bottle(M(), [[0, 0], [.76, 0], [.82, .1], [.82, 4], [.66, 4.6], [.32, 5], [.3, 6.4], [.36, 6.42], [.36, 6.62], [0, 6.62]], 0x1f4a33).add('gloss', cyl(.35, .35, 1.1, 20), 0x8c1f33, [0, 6.12, 0]).add(label('OLIVE OIL', '#f7efd8', '#4a5a24', {w: 512, size: 76, stripe: '#c9a94a'}), wrap(.835, 1.8), 0xffffff, [0, 2, 0]),
  sugar: () => M().add('satin', rbox(.5, .5, .58, .05, 1), 0xffffff, [0, .25, 0]),
  // Desk
  pencil: c => M().add('gloss', cyl(.16, .16, 2.1, 6), +c, [0, .15, -.15], along).add('satin', cyl(.03, .16, .46, 6), 0xf0cd9a, [0, .15, 1.13], along).add('satin', cyl(.004, .045, .15, 6), DARK, [0, .15, 1.38], along).add('metal', cyl(.165, .165, .22, 14), STEEL, [0, .15, -1.31], along).add('satin', cyl(.15, .15, .2, 14), PINK, [0, .15, -1.5], along),
  rubber: () => M().add('satin', rbox(.95, .5, 1.9, .12), WHITE, [0, .25, 0]).add('satin', rbox(1, .54, 1.2, .04, 1), 0x2f6fc0, [0, .27, -.35]).add('satin', rbox(1.01, .55, .16, .03, 1), RED, [0, .27, -.1]),
  sharpener: () => M().add('metal', extrude(outline([[-.4, 0], [.4, 0], [.3, .5], [-.3, .5]]), .9, .03), 0xc9ced8, [0, 0, 0]).add('metal', rbox(.3, .03, .8, .01, 1), 0xffffff, [0, .52, 0], [0, .3, 0]).add('metal', cyl(.06, .06, .03, 10), DARK, [0, .55, 0]),
  book: c => { const [cover, word] = c.split('|'); return M().add('satin', rbox(4.4, .09, 6, .03, 1), +cover, [0, .05, 0]).add('satin', rbox(4.4, .09, 6, .03, 1), +cover, [0, .85, 0]).add('satin', rbox(.1, .86, 6, .04, 1), +cover, [-2.16, .45, 0]).add('matte', rbox(4.15, .74, 5.7, .02, 1), 0xf6f0df, [0, .45, 0]).add(label(word, '#' + (+cover).toString(16).padStart(6, '0'), '#fff4d6', {w: 384, h: 512, size: 66, stripe: '#fff4d6'}), plane(4.2, 5.8), 0xffffff, [0, .905, 0], up); },
  books: () => { const m = M(); [[0x2f6fc0, 0], [0xd8482f, .14], [0xe9b52f, -.1], [0x3c8f63, .2]].forEach(([c, r], i) => m.add('satin', rbox(4.4 - i * .25, .1, 6 - i * .3, .03, 1), c, [0, i * .92 + .05, 0], [0, r, 0]).add('satin', rbox(4.4 - i * .25, .1, 6 - i * .3, .03, 1), c, [0, i * .92 + .85, 0], [0, r, 0]).add('matte', rbox(4.1 - i * .25, .72, 5.7 - i * .3, .02, 1), 0xf6f0df, [0, i * .92 + .45, 0], [0, r, 0]).add('satin', rbox(.1, .88, 6 - i * .3, .04, 1), c, [(-2.15 + i * .125) * Math.cos(r), i * .92 + .45, (2.15 - i * .125) * Math.sin(r)], [0, r, 0])); return m; },
  sticky: c => M().add('matte', rbox(1.7, .36, 1.7, .02, 1), +c, [0, .18, 0]).add(label('to do', '#' + (+c).toString(16).padStart(6, '0'), '#33405e', {size: 60, sub: 'win the race'}), plane(1.66, 1.66), 0xffffff, [0, .4, 0], [-PI / 2 + .05, 0, 0]),
  paper: () => { const mat = labels.paper ??= printed(512, 720, (ctx, w, h) => { ctx.fillStyle = '#fdfdf8'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#a9c6ea'; ctx.lineWidth = 2; for (let y = 90; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); } ctx.strokeStyle = '#ee8f8f'; ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(70, h); ctx.stroke(); ctx.strokeStyle = '#33529c'; ctx.lineWidth = 3; for (let y = 114; y < 520; y += 30) { ctx.beginPath(); for (let x = 90; x < 300 + (y * 37) % 170; x += 5) ctx.lineTo(x, y - Math.abs(Math.sin(x * .13 + y) * 13)); ctx.stroke(); } }); return M().add(mat, plane(4.6, 6.6), 0xffffff, [0, .02, 0], up); },
  clip: c => M().add('metal', tube([[.18, .06, -.5], [.2, .06, .5], [.05, .06, .68], [-.12, .06, .5], [-.12, .06, -.55], [0, .06, -.7], [.1, .06, -.55], [.1, .06, .35]], .032, 40, 6), +c),
  ruler: () => { const mat = labels.ruler ??= printed(1024, 100, (ctx, w, h) => { ctx.fillStyle = '#f6cf5a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#3a2c12'; ctx.font = '700 22px Arial'; for (let i = 0; i <= 150; i++) { const x = 12 + i * 6.66; ctx.fillRect(x, 0, 1.6, i % 10 ? i % 5 ? 16 : 26 : 36); if (!(i % 10)) ctx.fillText(i / 5, x + 4, 58); } }); return M().add('satin', rbox(.75, .09, 7, .02, 1), 0xf0c24c, [0, .05, 0]).add(mat, plane(6.95, .72), 0xffffff, [0, .1, 0], [-PI / 2, PI / 2, 0]); },
  crayon: c => M().add('satin', cyl(.17, .17, 1.7, 16), +c, [0, .17, 0], along).add('matte', cyl(.18, .18, 1.2, 16), +c, [0, .17, -.05], along).add('satin', cyl(.05, .15, .3, 16), +c, [0, .17, 1], along).add('satin', cyl(.183, .183, .08, 16), DARK, [0, .17, .45], along).add('satin', cyl(.183, .183, .08, 16), DARK, [0, .17, -.55], along),
  keyboard: () => { const m = M().add('satin', rbox(9.6, .3, 3.2, .12), 0xe8eaef, [0, .16, 0]); for (let r = 0; r < 5; r++) for (let i = 0; i < 14; i++) if (r < 4 || i < 3 || i > 9) m.add('satin', rbox(.56, .22, .5, .07, 1), i === 13 || !i ? 0x9fb0c8 : WHITE, [-4.2 + i * .646, .36, -1.18 + r * .59]); return m.add('satin', rbox(4.3, .22, .5, .07, 1), WHITE, [0, .36, 1.18]); },
  mouse: () => M().add('gloss', new T.SphereGeometry(1, 26, 12, 0, TAU, 0, PI / 2), 0xf2f3f7, [0, 0, 0], [0, 0, 0], [.68, .85, 1.15]).add('satin', rbox(.12, .2, .36, .05), 0x4a5470, [0, .78, .5]),
  potPens: () => { const m = bottle(M(), [[0, 0], [.9, 0], [.95, .08], [.95, 2.2], [.86, 2.2], [.86, .2], [0, .2]], 0x3b4a6b); [RED, YELLOW, BLUE, GREEN, 0x8a4df0].forEach((c, i) => m.add('gloss', cyl(.13, .13, 3.4, 8), c, [Math.sin(i * 1.26) * .5, 2.1, Math.cos(i * 1.26) * .5], [Math.cos(i * 1.26) * .13, 0, -Math.sin(i * 1.26) * .13])); return m; },
  tapeRoll: c => M().add('gloss', lathe([[.72, 0], [1.05, 0], [1.05, .5], [.72, .5], [.72, 0]], 34), +c).add('satin', cyl(.71, .71, .5, 30, true), 0xcfa878, [0, .25, 0]),
  calculator: () => { const m = M().add('gloss', rbox(1.8, .3, 3.1, .12), 0x35405c, [0, .16, 0]).add('gloss', rbox(1.4, .06, .6, .02, 1), 0xb9d3b0, [0, .32, -1.05]); for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) m.add('gloss', rbox(.3, .14, .3, .05, 1), i === 3 ? 0xff8b2e : WHITE, [-.56 + i * .375, .34, -.35 + r * .45]); return m; },
  scissors: () => { const m = M(); for (const s of [-1, 1]) m.add('metal', slab(outline([[-.16, 0], [.16, 0], [.03, 2.4], [-.03, 2.4]]), .06, .015), STEEL, [0, .08 + s * .03, 0], [0, PI + s * .16, 0]).add('gloss', ring(.46, .12, 22), RED, [s * .5, .13, -1.25], along, [1, 1.35, 1]).add('gloss', rbox(.24, .16, .8, .07), RED, [s * .16, .13, -.4], [0, -s * .32, 0]); return m.add('metal', cyl(.1, .1, .22, 12), STEEL, [0, .13, 0]); },
  // Playroom
  brick: c => brick(4, 2, +c), brickTall: c => { const m = M(), list = [RED, YELLOW, BLUE, GREEN, WHITE]; for (let i = 0; i < 4; i++) brick(4, 2, list[(i + +c) % 5], m, [i % 2 * .35, i * .84, 0], 2, i % 2 * PI / 2); return m; },
  bigBrick: c => brick(4, 2, +c, M(), [0, 0, 0], 2),
  block: c => { const [ch, ink] = c.split('|'), face = labels['b' + c] ??= printed(128, 128, ctx => { ctx.fillStyle = '#f0cf98'; ctx.fillRect(0, 0, 128, 128); ctx.strokeStyle = ctx.fillStyle = ink; ctx.lineWidth = 9; ctx.strokeRect(10, 10, 108, 108); ctx.font = '900 88px Arial'; ctx.textAlign = 'center'; ctx.fillText(ch, 64, 96); }), m = M().add('satin', rbox(1.5, 1.5, 1.5, .1), 0xf0cf98, [0, .75, 0]); m.add(face, plane(1.32, 1.32), 0xffffff, [0, 1.506, 0], up); for (let i = 0; i < 4; i++) m.add(face, plane(1.32, 1.32), 0xffffff, [Math.sin(i * PI / 2) * .756, .75, Math.cos(i * PI / 2) * .756], [0, i * PI / 2, 0]); return m; },
  marble: c => M().add('gloss', ball(.24, 18), +c, [0, .24, 0]).add('gloss', ball(.05, 8), 0xffffff, [-.09, .42, -.09]),
  dominoes: () => { const m = M(); for (let i = 0; i < 9; i++) { const a = -.7 + i * .17, x = Math.cos(a) * 5 - 5, z = Math.sin(a) * 5, lean = i > 5 ? .5 + (i - 6) * .2 : 0; m.add('gloss', rbox(.55, 1.1, .17, .04), 0x1f222c, [x, .54 - lean * .08, z], [lean, -a, 0]).add('satin', ball(.06, 8), WHITE, [x - .1, .85 - lean * .15, z - .08], [0, 0, 0], [1, 1, .4]); } return m; },
  die: c => { const m = M().add('gloss', rbox(.75, .75, .75, .13, 3), +c, [0, .375, 0]); for (const [x, z] of [[0, 0], [.2, .2], [-.2, -.2], [.2, -.2], [-.2, .2]]) m.add('satin', disc(.07, 12), WHITE, [x, .757, z], up); for (const s of [-.17, .17]) m.add('satin', disc(.07, 12), WHITE, [s, .375 + s, .382]).add('satin', disc(.07, 12), WHITE, [.382, .375 + s, s], [0, PI / 2, 0]); return m; },
  ball: () => { const m = M(), list = [RED, WHITE, YELLOW, WHITE, BLUE, WHITE]; list.forEach((c, i) => m.add('gloss', new T.SphereGeometry(2.1, 8, 18, i / 6 * TAU, TAU / 6), c, [0, 2.1, 0], [.5, 0, .4])); return m; },
  stacker: () => { const m = M().add('satin', cyl(1.3, 1.4, .3, 30), WOOD, [0, .15, 0]).add('satin', cyl(.2, .25, 3, 14), WOOD, [0, 1.6, 0]); [RED, 0xff9320, YELLOW, GREEN, BLUE].forEach((c, i) => m.add('gloss', new T.TorusGeometry(.95 - i * .12, .3 - i * .015, 14, 30), c, [0, .58 + i * .52, 0], along)); return m.add('gloss', ball(.32), RED, [0, 3.2, 0]); },
  teddy: c => { const m = M(), f = +(c ?? 0xb87a45), l = 0xe8c394; m.add('matte', ball(1.5, 20), f, [0, 1.45, 0], [0, 0, 0], [1, 1.05, .9]).add('matte', ball(1, 18), l, [0, 1.35, .55], [0, 0, 0], [.95, 1, .85]).add('matte', ball(1.15, 20), f, [0, 3.5, .1]).add('matte', ball(.5, 16), l, [0, 3.25, 1.05]).add('gloss', ball(.18, 10), DARK, [0, 3.45, 1.5]); for (const s of [-1, 1]) m.add('matte', ball(.45, 14), f, [s * .85, 4.4, 0], [0, 0, 0], [1, 1, .5]).add('matte', ball(.28, 12), l, [s * .85, 4.38, .14], [0, 0, 0], [1, 1, .5]).add('gloss', ball(.13, 10), DARK, [s * .42, 3.75, 1.08]).add('matte', ball(.55, 14), f, [s * 1.45, 1.9, .5], [.6, 0, s * .5], [.85, 1.9, .85]).add('matte', ball(.7, 14), f, [s * .95, .55, 1.45], [0, s * .3, 0], [.85, .8, 1.6]).add('matte', disc(.42), l, [s * 1.27, .55, 2.55], [0, s * .3, 0]); return m.add('gloss', rbox(1.1, .5, .3, .14), RED, [0, 2.55, 1.05]); },
  train: () => { const m = M().add('gloss', rbox(1.1, .3, 2.8, .08), RED, [0, .5, 0]).add('gloss', cyl(.5, .5, 1.6, 22), BLUE, [0, 1.1, .5], along).add('gloss', rbox(1.1, 1.4, .95, .08), YELLOW, [0, 1.3, -.85]).add('gloss', rbox(1.3, .18, 1.2, .07), RED, [0, 2.05, -.85]).add('gloss', cyl(.24, .16, .6, 16), DARK, [0, 1.8, .9]); for (const s of [-1, 1]) for (const z of [-.85, 0, .85]) m.add('satin', cyl(.36, .36, .16, 20), WOOD, [s * .58, .36, z], side).add('gloss', cyl(.12, .12, .18, 12), RED, [s * .59, .36, z], side); return m; },
  xylophone: () => { const m = M().add('satin', rbox(.24, .3, 5.4, .08), WOOD, [.6, .15, 0], [0, .09, 0]).add('satin', rbox(.24, .3, 5.4, .08), WOOD, [-.6, .15, 0], [0, -.09, 0]); [RED, 0xff9320, YELLOW, GREEN, MINT, BLUE, 0x8a4df0, PINK].forEach((c, i) => m.add('gloss', rbox(2.8 - i * .17, .14, .5, .06), c, [0, .4, 2.2 - i * .63])); return m.add('gloss', ball(.28), RED, [1.2, .75, 1.2]).add('satin', cyl(.06, .06, 2.8, 8), WOOD, [1.2, .72, -.2], along); },
  skittle: () => marker('playroom'),
  // Attic
  carton: () => { const m = M().add('matte', rbox(4.6, 3.6, 3.8, .04, 1), 0xc08c4c, [0, 1.8, 0]).add('satin', rbox(.7, .02, 3.84, .01, 1), 0xe6cf9c, [0, 3.61, 0]); for (const s of [-1, 1]) m.add('satin', rbox(.7, 1, .02, .01, 1), 0xe6cf9c, [0, 3.12, s * 1.91]); return m.add(label('FRAGILE', '#c08c4c', '#b3261c', {w: 512, h: 160, size: 100}), plane(3, .94), 0xffffff, [0, 1.5, 1.92]); },
  reel: c => cottonReel(+c),
  button: c => { const m = M().add('gloss', lathe([[0, .05], [.3, .05], [.34, .13], [.42, .12], [.44, .05], [.4, 0], [0, 0]], 22), +c); for (const [x, z] of [[-.09, -.09], [.09, -.09], [-.09, .09], [.09, .09]]) m.add('matte', cyl(.045, .045, .02, 8), DARK, [x, .06, z]); return m; },
  // Landmarks of the map pack
  drain: () => {
    const m = M().add('metal', lathe([[2.7, 0], [3.5, 0], [3.5, .12], [3.2, .24], [2.7, .2], [2.6, .05]], 44), 0xf2f5f8).add('matte', disc(2.7, 40), 0x14181c, [0, .06, 0], up).add('metal', cyl(.42, .42, .16, 20), 0xf2f5f8, [0, .14, 0]);
    for (let i = 0; i < 8; i++) m.add('metal', rbox(.26, .12, 2.6, .05), 0xe3e8ee, [Math.sin(i * TAU / 8) * 1.5, .14, Math.cos(i * TAU / 8) * 1.5], [0, i * TAU / 8, 0]);
    return m.add('metal', ring(1.5, .1, 36), 0xe3e8ee, [0, .15, 0], along);
  },
  plug: () => {
    const m = M().add('satin', lathe([[0, 0], [1.7, 0], [2, .2], [2.15, .9], [2.3, 1], [2.3, 1.2], [0, 1.25]], 34), 0x24262e).add('metal', ring(.4, .09, 20), STEEL, [0, 1.55, 0]);
    for (let i = 0; i < 9; i++) m.add('metal', ball(.15, 10), STEEL, [.4 + Math.sin(i * .5) * 1.4, 1.5 - Math.min(1.35, i * .09), .3 + i * .27]);
    return m;
  },
  pier: () => { const m = M(); [0x2f6fc0, 0xe9b52f, 0x3c8f63, 0xd8482f].forEach((c, i) => { const w = 10.9 + i % 2 * .5, y = i * .56; for (const e of [.04, .52]) m.add('satin', rbox(w, .08, 1.9, .03, 1), c, [0, y + e, 0]); m.add('matte', rbox(w - .24, .42, 1.72, .02, 1), 0xf6f0df, [0, y + .28, 0]).add('satin', rbox(w, .5, .08, .03, 1), c, [0, y + .28, i % 2 ? .92 : -.92]); }); return m; },
  toaster: () => { const m = M().add('metal', rbox(4.6, 3.7, 7, 1.1, 3), 0xdfe4ea, [0, 2.1, 0]).add('satin', rbox(4.7, .5, 7.1, .2), DARK, [0, .3, 0]); for (const x of [-.85, .85]) m.add('matte', rbox(.95, .1, 5, .04, 1), 0x15161a, [x, 3.93, 0]).add('satin', rbox(.62, 2, 4, .3), 0xc98242, [x, 4.2, x > 0 ? .3 : -.2]).add('matte', rbox(.66, 1.5, 3.3, .2), 0xf0cf98, [x, 4.2, x > 0 ? .3 : -.2]); return m.add('satin', rbox(1.1, .35, .6, .12), DARK, [0, 2.6, 3.7]).add('gloss', cyl(.42, .42, .3, 22), RED, [1.2, 1.3, 3.6], along); },
  tyre: () => {
    const m = M().add('satin', lathe([[3.9, .1], [4.4, 0], [6.4, 0], [7.1, .5], [7.2, 1.7], [7.1, 2.9], [6.4, 3.4], [4.4, 3.4], [3.9, 3.3]], 56), 0x26282e).add('metal', lathe([[3.95, .4], [3.95, 3.1], [3.7, 3.2], [3.5, 2.6], [3.4, .5]], 48), STEEL).add('metal', cyl(1.2, 1.4, .8, 28), STEEL, [0, 2.2, 0]).add('satin', ring(5.4, .09, 56), 0xf4f4f0, [0, 3.4, 0], along);
    for (let i = 0; i < 5; i++) m.add('metal', rbox(1.1, .5, 2.7, .16), 0xd3d8e2, [Math.sin(i * TAU / 5) * 2.3, 2.1, Math.cos(i * TAU / 5) * 2.3], [0, i * TAU / 5, 0]).add('metal', cyl(.16, .16, .3, 6), 0xf0c25a, [Math.sin((i + .5) * TAU / 5) * .8, 2.7, Math.cos((i + .5) * TAU / 5) * .8]);
    for (let i = 0; i < 44; i++) for (const y of [.95, 2.45]) m.add('satin', rbox(.5, 1.1, .34, .05, 1), 0x1c1e23, [Math.sin((i + y * .3) * TAU / 44) * 7.15, y, Math.cos((i + y * .3) * TAU / 44) * 7.15], [0, (i + y * .3) * TAU / 44 + PI / 2, 0]);
    return m;
  },
  // Living room
  domino: n => { const m = M().add('gloss', rbox(.2, .56, 1.1, .04), 0x20222b, [0, .28, 0]).add('satin', rbox(.215, .4, .035, .005, 1), 0xf3e3c0, [0, .28, 0]); for (let i = 0; i < +n; i++) for (const s of [-1, 1]) for (const h of [-1, 1]) m.add('satin', disc(.045, 8), 0xffffff, [s * .104, .28 + [0, .13, -.13, .13, -.13][i], h * .28 + [0, .13, -.13, -.13, .13][i]], [0, s * PI / 2, 0]); return m; },
  popcorn: () => { const m = M(); for (let i = 0; i < 6; i++) m.add('matte', ball(.17 + i % 3 * .03, 8), i % 4 ? 0xfff6dc : 0xf3cf7a, [Math.sin(i * 2.1) * .17, .19 + i % 2 * .13, Math.cos(i * 2.1) * .17]); return m; },
  popBowl: () => { const m = M().add('gloss', lathe([[0, 0], [1.4, 0], [1.6, .2], [2.6, 2], [2.7, 2.1], [2.5, 2.1], [1.5, .4], [0, .3]], 38), RED); for (let i = 0; i < 60; i++) { const q = Math.sqrt(i) * .3; m.add('matte', ball(.32, 7), i % 5 ? 0xfff6dc : 0xf3cf7a, [Math.sin(i * 2.4) * q, 2.5 - q * .28, Math.cos(i * 2.4) * q]); } return m; },
  remote: () => { const m = M().add('satin', rbox(1.2, .42, 4.4, .18), 0x24262e, [0, .22, 0]).add('gloss', cyl(.13, .13, .06, 14), RED, [-.32, .44, -1.8]).add('gloss', cyl(.36, .36, .06, 24), 0x5b6070, [0, .44, -.9]); for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) m.add('satin', rbox(.22, .06, .2, .03, 1), r === 4 ? [RED, GREEN, BLUE][i] : 0xd8dbe2, [-.34 + i * .34, .44, r * .42]); return m; },
  gamepad: () => { const m = M().add('gloss', rbox(3.4, .7, 1.7, .33, 3), 0xf2f3f7, [0, .5, 0]); for (const s of [-1, 1]) m.add('gloss', ball(.75, 18), 0xf2f3f7, [s * 1.45, .45, -.65], [0, s * .4, 0], [.8, .6, 1.25]).add('satin', cyl(.26, .3, .3, 18), DARK, [s * .62, .95, -.35]).add('satin', ball(.27, 14), DARK, [s * .62, 1.12, -.35], [0, 0, 0], [1, .4, 1]); [RED, BLUE, GREEN, YELLOW].forEach((c, i) => m.add('gloss', cyl(.12, .12, .1, 14), c, [-1.15 + Math.sin(i * PI / 2) * .27, .88, .3 + Math.cos(i * PI / 2) * .27])); return m.add('satin', rbox(.22, .1, .66, .03, 1), DARK, [1.15, .88, .3]).add('satin', rbox(.66, .1, .22, .03, 1), DARK, [1.15, .88, .3]); },
  cushion: c => M().add('matte', puff(6, 1.9, 6), +c, [0, .92, 0]).add('gloss', ball(.26, 12), 0xf0c25a, [0, 1.86, 0], [0, 0, 0], [1, .5, 1]),
  vinyl: c => { const m = M().add('gloss', cyl(3.3, 3.3, .07, 48), 0x17181d, [0, .05, 0]).add('satin', disc(1.05, 30), +c, [0, .095, 0], up).add('matte', disc(.1, 12), 0xffffff, [0, .1, 0], up); for (let i = 0; i < 7; i++) m.add('gloss', ring(1.35 + i * .28, .012, 48), 0x3a3d47, [0, .09, 0], along); return m; },
  cards: () => { const m = M(); [['A', 0xffffff], ['K', 0xffffff], ['Q', 0xffffff], ['J', 0xffffff]].forEach(([ch], i) => { const red = i % 2, face = labels['card' + ch] ??= printed(180, 256, ctx => { ctx.fillStyle = '#fffdf6'; ctx.fillRect(0, 0, 180, 256); ctx.fillStyle = red ? '#c8202e' : '#1c1f28'; ctx.font = '900 60px Arial'; ctx.fillText(ch, 14, 62); ctx.font = '130px Arial'; ctx.textAlign = 'center'; ctx.fillText(red ? '♥' : '♠', 90, 190); }); m.add(face, plane(1.4, 2), 0xffffff, [-1.1 + i * .75, .03 + i * .02, Math.abs(i - 1.5) * .16], [-PI / 2, 0, .3 - i * .2]); }); return m; },
  chess: c => M().add('gloss', lathe([[0, 0], [.52, 0], [.55, .12], [.42, .28], [.3, .4], [.2, .9], [.3, 1.35], [.44, 1.45], [.44, 1.9], [.3, 1.9], [.3, 1.6], [0, 1.6]], 26, .8), +c),
  // Garage
  toolbox: () => M().add('gloss', rbox(6.4, 2.8, 3, .2), RED, [0, 1.45, 0]).add('gloss', rbox(6.5, .5, 3.1, .15), 0xb72a1c, [0, 2.9, 0]).add('satin', tube([[-1.5, 3.1, 0], [-1.3, 4, 0], [1.3, 4, 0], [1.5, 3.1, 0]], .2, 20, 8), DARK).add('metal', rbox(.7, .8, .14, .05), STEEL, [-1.9, 2.6, 1.55]).add('metal', rbox(.7, .8, .14, .05), STEEL, [1.9, 2.6, 1.55]),
  jerrycan: () => { const m = M().add('satin', rbox(4, 5.2, 1.9, .4), 0x4d6b45, [0, 2.6, 0]).add('satin', cyl(.42, .42, .6, 18), DARK, [1.3, 5.4, 0], [0, 0, -.5]); for (const s of [-1, 1]) for (const r of [-1, 1]) m.add('satin', rbox(3.8, .22, .1, .05, 1), 0x40593a, [0, 2.6, s * .96], [0, 0, r * .85]); for (const x of [-.9, -.4]) m.add('satin', rbox(.2, .5, 1.4, .1), 0x40593a, [x, 5.4, 0]); return m; },
  oilcan: () => bottle(M(), [[0, 0], [1.3, 0], [1.36, .08], [1.36, 3.2], [1.3, 3.3], [0, 3.35]], 0x1f7a5c, 'metal').add(label('OIL', '#f2b632', '#1c2430', {w: 512, h: 200, size: 110, stripe: '#1f7a5c'}), wrap(1.375, 1.7), 0xffffff, [0, 1.7, 0]).add('gloss', cyl(.34, .38, .4, 18), YELLOW, [.6, 3.5, 0]),
  oil: () => M().add('glass', disc(1.5), 0x0b0b12, [0, .015, 0], up, [1.25, .85, 1]).add('glass', disc(1.1), 0x2a1a4a, [.15, .02, 0], up, [1.2, .8, 1]).add('glass', disc(.55), 0x0b0b12, [1.8, .02, .7], up),
  sparkplug: () => M().add('metal', cyl(.12, .12, .5, 12), STEEL, [0, .3, 1.05], along).add('metal', cyl(.3, .3, .3, 6), STEEL, [0, .3, .65], along).add('gloss', cyl(.15, .2, 1.1, 16), WHITE, [0, .3, -.05], along).add('metal', cyl(.08, .08, .3, 10), 0xf0c25a, [0, .3, -.7], along),
  // Bedroom
  bulb: c => M().add('satin', cyl(.035, .035, 1.16, 6), 0x2c3158, [0, .06, 0], along).add('satin', cyl(.09, .11, .16, 10), 0x2c3158, [0, .12, 0]).add('glow', ball(.19, 12), +c, [0, .34, 0], [0, 0, 0], [1, 1.25, 1]),
  pillow: c => M().add('matte', puff(8.4, 2.4, 5.6), +c, [0, 1.15, 0]),
  sock: c => { const m = M().add('matte', tube([[0, .36, -2], [0, .36, .3], [.3, .36, 1.1], [1.5, .36, 1.5]], .62, 24, 12), +c, [0, 0, 0], [0, 0, 0], [1, .6, 1]).add('matte', ball(.62, 14), WHITE, [1.55, .22, 1.52], [0, 0, 0], [1, .6, 1]).add('matte', cyl(.68, .68, .8, 18), WHITE, [0, .22, -2.2], along, [1, 1, .6]); for (const z of [-1.3, -.6, .1]) m.add('matte', cyl(.645, .645, .28, 18), WHITE, [0, .22, z], along, [1, 1, .6]); return m; },
  slipper: c => { const sole = outline([[-.8, -2.2, .7], [.8, -2.2, .7], [1.1, .8, .8], [.7, 2.3, .8], [-.7, 2.3, .8], [-1, .8, .8]]); return M().add('satin', slab(sole, .36, .06), 0xf0e6d2).add('matte', new T.SphereGeometry(1, 24, 14, 0, TAU, 0, PI / 2), +c, [0, .3, -1], [0, 0, 0], [1.05, 1.2, 1.35]).add('matte', ball(.3, 12), WHITE, [0, 1.45, -1.3]); },
  alarm: () => { const face = labels.alarm ??= printed(128, 128, ctx => { ctx.fillStyle = '#fbfff0'; ctx.fillRect(0, 0, 128, 128); ctx.strokeStyle = '#1c2140'; ctx.lineCap = 'round'; ctx.lineWidth = 7; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); ctx.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(64, 28); ctx.lineTo(64, 64); ctx.lineTo(90, 76); ctx.stroke(); }), m = M().add('gloss', cyl(1.6, 1.6, 1.2, 34), 0xff5a7a, [0, 1.95, 0], along).add(face, disc(1.35, 30), 0xffffff, [0, 1.95, .62]).add(face, disc(1.35, 30), 0xffffff, [0, 1.95, -.62], [0, PI, 0]); for (const s of [-1, 1]) m.add('metal', new T.SphereGeometry(.7, 18, 10, 0, TAU, 0, PI / 2), STEEL, [s * .95, 3.35, 0], [0, 0, -s * .5]).add('metal', cyl(.12, .16, .8, 10), STEEL, [s * .9, .35, 0], [0, 0, s * .4]); return m; },
  moon: () => { const m = M().add('satin', cyl(1.5, 1.7, .5, 30), 0xe6e2f4, [0, .25, 0]).add('glow', ball(2, 30), 0xffe9ae, [0, 2.3, 0]); for (const [a, h, r] of [[.4, .5, .45], [2.2, -.2, .6], [3.9, .7, .35], [5.2, .1, .5], [1.2, 1.3, .3]]) m.add('glow', ball(r, 14), 0xf0cf83, [Math.sin(a) * Math.sqrt(4 - h * h) * .84, 2.3 + h * .9, Math.cos(a) * Math.sqrt(4 - h * h) * .84]); return m; },
  sticker: c => M().add('glow', new T.ShapeGeometry(outline(Array.from({length: 10}, (_, i) => { const a = i / 10 * TAU, q = i % 2 ? .13 : .3; return [Math.cos(a) * q, Math.sin(a) * q]; }))), +c, [0, .06, 0], up),
  // Workbench
  nut: () => M().add('metal', extrude(hexRing(.42, .22), .32, .03, .5), STEEL, [0, .16, 0], along),
  bolt: () => { const m = M().add('metal', cyl(.42, .42, .28, 6), STEEL, [0, .37, -.9], along).add('metal', cyl(.2, .2, 1.7, 16), STEEL, [0, .37, 0], along); for (let i = 0; i < 9; i++) m.add('metal', ring(.2, .026, 16), 0xffffff, [0, .37, .82 - i * .13]); return m; },
  washer: () => M().add('metal', extrude(hexRing(.4, .2, 24), .07, .01, .5), 0xd9c08a, [0, .04, 0], along),
  screwdriver: c => M().add('gloss', lathe([[0, -1.1], [.3, -1.05], [.42, -.8], [.42, .5], [.3, .85], [.36, 1.05], [.2, 1.2], [0, 1.2]], 8, .4), +c, [0, .42, -1.6], along).add('metal', cyl(.11, .11, 3.2, 12), STEEL, [0, .42, 1.1], along).add('metal', rbox(.26, .06, .4, .02, 1), STEEL, [0, .42, 2.8]),
  spanner: () => { const jaw = new T.Shape(); jaw.absarc(0, 0, .72, PI / 2 + .5, PI / 2 + TAU - .5); jaw.lineTo(.3, -.05); jaw.lineTo(0, -.25); jaw.lineTo(-.3, -.05); jaw.closePath(); return M().add('metal', rbox(.52, .2, 4.2, .07), 0xd3d8e2, [0, .13, 0]).add('metal', slab(jaw, .3, .04), 0xd3d8e2, [0, 0, 2.35], [0, PI + .25, 0]).add('metal', extrude(hexRing(.66, .36), .28, .03, .5), 0xd3d8e2, [0, .15, -2.3], along); },
  hammer: () => M().add('satin', rbox(.5, .42, 5.6, .18), WOOD, [0, .55, -.6]).add('gloss', rbox(.54, .46, 1.8, .2), RED, [0, .55, -2.6]).add('metal', cyl(.5, .5, .7, 22), 0xaab1bf, [-1.05, .55, 2.2], side).add('metal', rbox(1.4, .72, .8, .15), 0xaab1bf, [-.1, .55, 2.2]).add('metal', tube([[.5, .55, 2.2], [1.1, .55, 2.15], [1.7, .55, 1.75]], .26, 12, 8), 0xaab1bf, [0, 0, 0], [0, 0, 0], [1, 1, 1]),
  tapeMeasure: () => M().add('gloss', rbox(1.7, 1.6, .9, .3, 3), YELLOW, [0, .8, 0]).add('gloss', cyl(.52, .52, .94, 28), DARK, [0, .85, 0], along).add('satin', rbox(1.5, .03, .55, .01, 1), 0xffe27a, [1.5, .16, 0]).add('metal', rbox(.05, .24, .55, .01, 1), STEEL, [2.25, .1, 0]),
  paint: c => { const m = M().add('metal', lathe([[0, 0], [1.5, 0], [1.56, .06], [1.56, 3], [1.62, 3.06], [1.56, 3.14], [1.42, 3.1], [1.4, 2.5], [0, 2.5]], 36), STEEL).add('gloss', cyl(1.4, 1.4, .06, 32), +c, [0, 2.72, 0]).add(label('PAINT', '#fbfbf7', '#23252d', {w: 768, h: 256, size: 88, stripe: '#' + (+c).toString(16).padStart(6, '0')}), wrap(1.575, 2.2), 0xffffff, [0, 1.5, 0]); for (const [a, h] of [[.5, 1.5], [.8, .8], [.2, .6]]) m.add('gloss', rbox(.26, h, .1, .05), +c, [Math.sin(a) * 1.6, 3.05 - h / 2, Math.cos(a) * 1.6], [0, a, 0]); return m; },
  brush: c => M().add('gloss', rbox(.5, .24, 2.6, .12), +c, [0, .2, -1.6]).add('metal', rbox(1.3, .3, .6, .05), STEEL, [0, .2, 0]).add('matte', rbox(1.2, .26, 1.2, .08), 0x9a7448, [0, .2, .85]).add('gloss', rbox(1.16, .24, .5, .1), +c, [0, .2, 1.4]),
  offcut: () => M().add('satin', rbox(1.6, 1, 3.8, .04, 1), 0xe0b277, [0, .5, 0]).add('satin', rbox(1.5, .9, 2.4, .04, 1), 0xd19c5d, [.2, 1.45, .2], [0, .4, 0]),
  battery: () => M().add('gloss', cyl(.32, .32, 1.05, 22), 0x2c2f3a, [0, .32, -.2], along).add('metal', cyl(.32, .32, .42, 22), 0xd98d3a, [0, .32, .53], along).add('metal', cyl(.11, .11, .12, 14), STEEL, [0, .32, .8], along),
  pliers: c => { const m = M(); for (const s of [-1, 1]) m.add('gloss', tube([[s * .12, .3, .3], [s * .62, .3, -.6], [s * .7, .3, -1.8], [s * .5, .3, -2.8]], .2, 20, 8), +c).add('metal', rbox(.32, .3, 1.5, .1), 0x9aa2b2, [s * .17, .3, 1.1], [0, -s * .07, 0]); return m.add('metal', cyl(.4, .4, .36, 20), 0x9aa2b2, [0, .3, .3]); },
  // Patio
  pot: plant => {
    const clay = 0xc8663c, m = bottle(M(), [[0, 0], [1.15, 0], [1.55, 2.1], [1.78, 2.1], [1.78, 2.7], [1.55, 2.7], [1.5, 2.3], [0, 2.3]], clay, 'matte').add('matte', cyl(1.5, 1.5, .1, 24), 0x4a3426, [0, 2.4, 0]);
    if (plant === 'flower') for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .25 + i * .11, h = 3.6 - i * .08, x = Math.sin(a) * r, z = Math.cos(a) * r; m.add('matte', cyl(.04, .05, h - 2.3, 6), 0x4f9f43, [x, (h + 2.3) / 2, z]); for (let j = 0; j < 6; j++) m.add('satin', ball(.17, 8), [0xff5f7a, 0xffffff, 0xffc933][i % 3], [x + Math.sin(j * TAU / 6) * .2, h, z + Math.cos(j * TAU / 6) * .2], [0, 0, 0], [1, .5, 1]); m.add('satin', ball(.13, 8), YELLOW, [x, h + .06, z]); }
    else for (let i = 0; i < 24; i++) { const a = i * 2.4, r = Math.sqrt(i) * .3; m.add('matte', ball(.42, 7), i % 2 ? 0x4f9f43 : 0x3f8a3f, [Math.sin(a) * r, 3.3 - r * .45, Math.cos(a) * r]); }
    return m;
  },
  potEmpty: () => bottle(M(), [[0, 0], [.8, 0], [1.1, 1.6], [1.25, 1.6], [1.25, 2], [1.08, 2], [1, 1.6], [.7, .15], [0, .15]], 0xd4754a, 'matte'),
  potTipped: () => M().add('matte', lathe([[0, 0], [.8, 0], [1.1, 1.6], [1.25, 1.6], [1.25, 2], [1.08, 2], [1, 1.6], [.7, .15], [0, .15]], 28), 0xd4754a, [0, 1.18, -1], [PI / 2 + .2, 0, 0]).add('matte', ball(.9, 14), 0x4a3426, [0, .1, 1.6], [0, 0, 0], [1, .5, 1.2]),
  snail: () => { const m = M().add('gloss', tube([[0, .15, -1], [0, .17, 0], [0, .2, .6], [0, .55, .95]], .2, 20, 10), 0xc9a878).add('gloss', ball(.21, 12), 0xc9a878, [0, .58, .98]); for (let i = 0; i < 30; i++) { const a = i * .42, r = .62 - i * .018; m.add('gloss', ball(.3 - i * .006, 10), i % 4 < 2 ? 0xa8643a : 0xd99a5c, [i * .012, .72 + Math.sin(a) * r * .7, -.2 + Math.cos(a) * r * .7]).add('gloss', ball(.3 - i * .006, 10), i % 4 < 2 ? 0xa8643a : 0xd99a5c, [-i * .012, .72 + Math.sin(a) * r * .7, -.2 + Math.cos(a) * r * .7]); } for (const s of [-1, 1]) m.add('gloss', tube([[s * .08, .7, 1.05], [s * .2, 1.05, 1.2]], .035, 4, 6), 0xc9a878).add('gloss', ball(.07, 8), DARK, [s * .2, 1.08, 1.2]); return m; },
  pebble: c => M().add('satin', ball(.55, 14), +c, [0, .2, 0], [0, 0, 0], [1.2, .55, .9]),
  leaf: c => { const s = new T.Shape(); s.moveTo(0, -1); s.bezierCurveTo(.9, -.5, .7, .6, 0, 1.15); s.bezierCurveTo(-.7, .6, -.9, -.5, 0, -1); const g = new T.ShapeGeometry(s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * .35 + p.getY(i) ** 2 * .12); g.computeVertexNormals(); return M().add('satin', g, +c, [0, .03, 0], up).add('satin', cyl(.025, .03, 2.4, 5), 0x7a5a2c, [0, .06, .2], along); },
  can: () => M().add('metal', lathe([[0, 0], [1.7, 0], [1.75, .08], [1.6, 3], [1.5, 3.05], [1.45, 2.9], [1.5, .2], [0, .2]], 34), 0x6fb7a4).add('metal', tube([[0, .7, 1.5], [0, 1.6, 2.6], [0, 3.1, 3.7]], .2, 14, 10), 0x6fb7a4).add('metal', cyl(.6, .3, .5, 20), 0x6fb7a4, [0, 3.3, 3.9], [.9, 0, 0]).add('metal', tube([[0, 2.8, -1.4], [0, 4.4, -1.6], [0, 4.7, 0], [0, 3, 1.4]], .12, 24, 8), 0x6fb7a4).add('gloss', cyl(1.45, 1.45, .05, 28), 0x5fa8c8, [0, 2.2, 0]),
  trowel: () => M().add('satin', lathe([[0, -1.1], [.26, -1], [.22, 0], [.3, .7], [.16, .95], [0, .95]], 14, 1), WOOD, [0, .32, -2], along).add('metal', tube([[0, .32, -1.1], [0, .45, -.5], [0, .3, .1]], .09, 10, 8), STEEL).add('metal', slab(outline([[-.62, 0, .2], [.62, 0, .2], [.6, 1.5, .3], [0, 2.4, .1], [-.6, 1.5, .3]]), .07, .02), STEEL, [0, .14, 0], [.05, PI, 0]),
  daisy: () => { const m = M(); for (let i = 0; i < 10; i++) m.add('satin', ball(.24, 8), WHITE, [Math.sin(i * TAU / 10) * .36, .12, Math.cos(i * TAU / 10) * .36], [0, i * TAU / 10, 0], [.5, .22, 1.2]); return m.add('satin', ball(.2, 12), YELLOW, [0, .16, 0], [0, 0, 0], [1, .6, 1]); },
  mushroom: () => { const m = M().add('satin', lathe([[0, 0], [.3, 0], [.2, .4], [.18, .9], [0, .9]], 16, 1), 0xf6eddc).add('gloss', new T.SphereGeometry(.75, 22, 10, 0, TAU, 0, PI / 2), RED, [0, .8, 0], [0, 0, 0], [1, .8, 1]).add('satin', disc(.74), 0xf0e0c4, [0, .8, 0], along); for (let i = 0; i < 8; i++) { const t = i ? .85 : 0, a = i * .9; m.add('satin', ball(.12, 8), WHITE, [Math.sin(a) * Math.sin(t) * .74, .8 + Math.cos(t) * .6, Math.cos(a) * Math.sin(t) * .74], [0, 0, 0], [1, .5, 1]); } return m; },
  acorn: () => M().add('gloss', ball(.3, 14), 0xb5763a, [0, .28, 0], [0, 0, 0], [1, 1, 1.35]).add('matte', new T.SphereGeometry(.34, 14, 8, 0, TAU, 0, PI / 2), 0x6e4a2a, [0, .28, -.14], [-PI / 2, 0, 0], [1, 1.05, 1]).add('matte', cyl(.03, .04, .2, 6), 0x6e4a2a, [0, .28, -.55], along),
  gnome: () => M().add('satin', lathe([[0, 0], [1, 0], [1.1, .3], [.9, 1.8], [.5, 2.3], [0, 2.3]], 24, 1), 0x2f6fc0).add('satin', cyl(1.03, 1.06, .26, 24), DARK, [0, .95, 0]).add('metal', rbox(.4, .34, .1, .04), 0xf0c25a, [0, .95, 1.04]).add('satin', ball(.68, 18), 0xf0b48a, [0, 2.6, .05]).add('satin', lathe([[0, 0], [.35, .4], [.62, 1.1], [.5, 1.35], [0, 1.4]], 18, 1), WHITE, [0, 1.35, .45]).add('satin', ball(.18, 10), 0xe89070, [0, 2.65, .74]).add('gloss', ball(.07, 8), DARK, [.24, 2.85, .65]).add('gloss', ball(.07, 8), DARK, [-.24, 2.85, .65]).add('satin', lathe([[.74, 0], [.8, .14], [.6, .6], [.2, 2], [0, 2.3]], 22, 1), RED, [0, 2.95, 0], [-.08, 0, 0]).add('satin', rbox(.6, .4, 1, .18), DARK, [.42, .18, .75]).add('satin', rbox(.6, .4, 1, .18), DARK, [-.42, .18, .75]),
  // Set pieces for the days named after them. See STARS.
  squirt: () => { const m = M(); [WHITE, RED, 0x2f9fe0].forEach((c, k) => m.add('gloss', tube(Array.from({length: 22}, (_, i) => { const a = i * .9 + k * TAU / 3; return [Math.sin(i * .6) * .9 + Math.cos(a) * .14, .26 + Math.sin(a) * .14, i * .26 - 2.7]; }), .19, 90, 8), c)); return m; },
  bubbles: () => { const m = pile([['suds', [0, 0, 0], 0, 2.2], ['suds', [1.3, 0, .9], 1, 1.5], ['suds', [-1.2, 0, .8], 2, 1.4]]); [[0, 1.9, 0, 1.15], [1.3, 1.3, .8, .7], [-1.3, 1.2, .6, .8], [.5, 3.3, .3, .6], [-.7, 3.1, -.4, .45], [.2, 4.3, 0, .32]].forEach(([x, y, z, r]) => m.add('glass', ball(r, 22), 0xbfe9ff, [x, y, z]).add('gloss', ball(r * .13, 8), 0xffffff, [x + r * .35, y + r * .6, z + r * .5])); return m; },
  boat: () => M().add('gloss', slab(outline([[-.9, -1.9, .5], [.9, -1.9, .5], [1, .4, .8], [0, 2.4, .1], [-1, .4, .8]]), .9, .12), RED, [0, 0, 0], [0, PI, 0]).add('gloss', slab(outline([[-.75, -1.7, .4], [.75, -1.7, .4], [.84, .4, .7], [0, 2.1, .1], [-.84, .4, .7]]), .12, .03), WHITE, [0, .88, 0], [0, PI, 0]).add('satin', cyl(.08, .1, 4, 12), WOOD, [0, 2.9, .1]).add('satin', extrude(outline([[.15, 0, .05], [2, 0, .05], [.15, 3, .05]]), .08, .02), WHITE, [0, 1.5, 0], [0, PI / 2, 0]).add('satin', extrude(outline([[-.15, 0, .05], [-1.7, 0, .05], [-.15, 2.4, .05]]), .08, .02), BLUE, [0, 1.5, .2], [0, PI / 2, 0]).add('gloss', ball(.16, 12), YELLOW, [0, 4.95, .1]),
  bowlCereal: () => { const m = bottle(M(), [[0, 0], [1, 0], [1.1, .2], [2.1, 1.5], [2.2, 1.6], [2.05, 1.6], [1, .35], [0, .3]], BLUE).add('gloss', cyl(1.95, 1.9, .06, 32), 0xfffdf6, [0, 1.38, 0]); for (let i = 0; i < 34; i++) m.add('satin', ring(.24, .11, 14), [0xff9320, RED, YELLOW, GREEN, 0xd9a05a][i % 5], [Math.sin(i * 2.4) * Math.sqrt(i) * .29, 1.46 + i % 3 * .08, Math.cos(i * 2.4) * Math.sqrt(i) * .29], [PI / 2 + Math.sin(i * 3) * .4, 0, 0]); return m; },
  potPasta: () => { const m = M().add('metal', lathe([[0, .05], [2.1, .05], [2.25, .2], [2.25, 2.4], [2.36, 2.46], [2.25, 2.54], [2.12, 2.4], [2.1, .25], [0, .22]], 40), STEEL); for (const s of [-1, 1]) m.add('satin', new T.TorusGeometry(.5, .12, 8, 16, PI), DARK, [s * 2.2, 1.9, 0], [PI / 2, 0, -s * PI / 2]); for (let i = 0; i < 46; i++) { const q = Math.sqrt(i) * .3; m.add('satin', cyl(.24, .24, 1.1, 10, true), i % 3 ? 0xf3cb62 : 0xe8b548, [Math.sin(i * 2.4) * q, 2.95 - q * .32, Math.cos(i * 2.4) * q], [PI / 2 + Math.sin(i * 5) * .5, i * 1.9, 0]); } return m; },
  tins: () => pile([['tin:red', [-1.75, 0, 0], .3], ['tin:green', [0, 0, 0], .1], ['tin:blue', [1.75, 0, 0], -.2], ['tin:blue', [-.87, 2.42, 0], .2], ['tin:red', [.87, 2.42, 0]], ['tin:green', [0, 4.84, 0], .15]]),
  milkSpill: () => pile([['milk', [0, .82, -1.6], 0, 1, PI / 2]]).add('gloss', cyl(1, 1, .05, 32), 0xffffff, [.2, .04, 3.9], [0, 0, 0], [1.7, 1, 1.3]).add('gloss', cyl(1, 1, .05, 24), 0xffffff, [1.7, .04, 4.7], [0, 0, 0], .8).add('gloss', cyl(1, 1, .05, 20), 0xffffff, [-1.9, .04, 4.6], [0, 0, 0], .35),
  gravy: () => { const egg = [.85, 1, 1.35], m = bottle(M(), [[0, 0], [1.9, 0], [2.5, .25], [2.45, .32], [1.8, .12], [0, .12]], WHITE); return m.add('gloss', lathe([[0, .1], [.8, .1], [.7, .5], [1.3, 1.1], [1.5, 1.9], [1.62, 2.2], [1.5, 2.2], [1.3, 1.7], [0, 1.6]], 34, 2), WHITE, [0, 0, 0], [0, 0, 0], egg).add('gloss', cyl(1.36, 1.3, .06, 30), 0x6b3a1c, [0, 1.95, 0], [0, 0, 0], egg).add('gloss', lathe([[.14, 0], [.34, .9], [.3, .9], [.1, 0]], 18), WHITE, [0, 1.75, 1.75], [.9, 0, 0], [1.3, 1.2, 1]).add('gloss', new T.TorusGeometry(.72, .15, 10, 20, PI), WHITE, [0, 1.45, -1.85], [0, PI / 2, -PI / 2]).add('gloss', ring(2.15, .035, 44), 0x3a76c4, [0, .25, 0], along); },
  sugarHeap: () => { const list = []; for (let y = 0; y < 5; y++) for (let i = 0; i < 5 - y; i++) for (let j = 0; j < 5 - y; j++) list.push(['sugar', [(i - (4 - y) / 2) * .62, y * .5, (j - (4 - y) / 2) * .66], Math.sin(i * 7 + j * 3 + y) * .12]); return pile(list); },
  teacup: () => bottle(M(), [[0, 0], [1.4, 0], [2.3, .3], [2.25, .38], [1.3, .14], [0, .14]], WHITE).add('gloss', ring(2.02, .05, 44), RED, [0, .31, 0], along).add('gloss', lathe([[0, .14], [.7, .14], [.75, .3], [1.25, .9], [1.45, 2], [1.35, 2], [1.1, .95], [0, .4]], 32, 2), WHITE).add('gloss', ring(1.41, .05, 40), RED, [0, 1.85, 0], along).add('gloss', cyl(1.3, 1.25, .05, 30), 0xa8561f, [0, 1.7, 0]).add('gloss', new T.TorusGeometry(.5, .11, 10, 20, PI), WHITE, [1.35, 1.2, 0], [0, 0, -PI / 2]).add('metal', rbox(.16, .09, 2.5, .04), STEEL, [-.4, 2.25, -.9], [.62, .3, 0]),
  pudding: () => { const m = bottle(M(), [[0, .06], [1.6, 0], [2.6, .3], [2.55, .38], [1.6, .14], [0, .14]], 0x7fb8d8).add('gloss', lathe([[0, .14], [1.6, .14], [1.68, .3], [1.3, 2.1], [1.15, 2.25], [0, 2.25]], 34, 1.2), 0xf6d27c).add('gloss', lathe([[1.38, 1.95], [1.33, 2.15], [1.16, 2.33], [0, 2.34]], 34, 1.2), 0x8a3f12); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, h = .5 + i * 5 % 4 * .22; m.add('gloss', rbox(.34, h, .14, .07), 0x8a3f12, [Math.sin(a) * (1.33 + h * .1), 2.05 - h / 2, Math.cos(a) * (1.33 + h * .1)], [-.2, a, 0]); } return m.add('gloss', ball(.34, 18), RED, [0, 2.62, 0]).add('satin', tube([[0, 2.9, 0], [.1, 3.3, 0], [.35, 3.6, 0]], .035, 8, 5), GREEN); },
  gingham: () => M().add(check(), rbox(3.4, .12, 3.4, .04, 1), 0xffffff, [0, .06, 0]).add(check(), rbox(3.3, .12, 1.7, .04, 1), 0xffffff, [0, .17, -.8]),
  hamper: () => { const m = M().add('matte', rbox(4.6, 2.3, 3.2, .25), 0xc08a48, [0, 1.15, 0]); for (let y = 0; y < 5; y++) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.add('matte', rbox(.46, .36, .1, .05, 1), (i + y) % 2 ? 0xd9a866 : 0xa8733a, [(i - 4) * .5, .32 + y * .42, s * 1.6]); m.add(check(), rbox(4.9, .2, 3.5, .08, 1), 0xffffff, [0, 2.36, 0]); for (const s of [-1, 1]) m.add(check(), plane(3.4, 1.1), 0xffffff, [0, 1.85, s * 1.77]); m.add('matte', new T.TorusGeometry(2, .15, 10, 30, PI), 0xa8733a, [0, 2.3, 0]); return m.add('satin', rbox(.9, .8, 2, .36, 3), 0xc98242, [-1.2, 2.75, .2], [.2, .3, 0]).add('gloss', ball(.5, 18), 0xd8301f, [1.1, 2.85, .5]).add('gloss', ball(.5, 18), 0x8cc152, [1.3, 2.85, -.5]); },
  clipBox: () => { const m = pile(Array.from({length: 18}, (_, i) => ['clip:' + [STEEL, RED, BLUE, GREEN, YELLOW][i % 5], [Math.sin(i * 2.4) * Math.sqrt(i) * .42, .04 + (18 - i) * .035, .9 + Math.cos(i * 2.4) * Math.sqrt(i) * .42], i * 1.3, 1.3])); return m.add('satin', rbox(3.2, .1, 2.6, .03, 1), BLUE, [0, .05, -1.7]).add('satin', rbox(3.2, .1, 2.6, .03, 1), BLUE, [0, 1.55, -1.7]).add('satin', rbox(.1, 1.5, 2.6, .03, 1), BLUE, [1.55, .8, -1.7]).add('satin', rbox(.1, 1.5, 2.6, .03, 1), BLUE, [-1.55, .8, -1.7]).add('satin', rbox(3.2, 1.5, .1, .03, 1), BLUE, [0, .8, -2.95]).add(label('CLIPS', '#3a86e0', '#ffffff', {w: 512, h: 400, size: 130, stripe: '#ffe14d'}), plane(3.1, 2.5), 0xffffff, [0, 1.606, -1.7], up); },
  homework: () => pile([['paper', [-.6, 0, .4], .25], ['paper', [.5, .03, -.2], -.3], ['book:0xc8432f|MATHS', [.4, .06, -.3], .2], ['book:0x3c8f63|SPELLING', [.2, .98, -.2], -.15, .86], ['pencil:' + YELLOW, [.3, 1.76, .1], .8, 1.3], ['apple:0xd8301f', [-.9, 1.76, -1.3]]]),
  pencilCase: () => { const m = M().add('satin', rbox(2.5, 1.5, 5.6, .7, 4), 0x3559b8, [0, .76, -.6]).add('metal', rbox(.2, .1, 5, .04, 1), 0xffd75a, [0, 1.5, -.7]).add('metal', rbox(.3, .12, .6, .05), 0xffd75a, [.2, 1.56, 1.3], [0, .5, 0]).add('matte', ball(.62, 20), 0x16213f, [0, .8, 2], [0, 0, 0], [1.5, .85, .3]); [RED, YELLOW, GREEN, 0xff9320, 0x8a4df0].forEach((c, i) => m.add('gloss', cyl(.15, .15, 2.2, 6), c, [-.6 + i * .3, .6 + i % 2 * .32, 2.8], [PI / 2, (i - 2) * .13, 0]).add('satin', cyl(.02, .15, .42, 6), 0xf0cd9a, [-.6 + i * .3 + Math.sin((i - 2) * .13) * 1.3, .6 + i % 2 * .32, 2.8 + Math.cos((i - 2) * .13) * 1.3], [PI / 2, (i - 2) * .13, 0])); for (const s of [-1, 1]) m.add('satin', rbox(.04, .3, 4.4, .02, 1), WHITE, [s * 1.25, .8, -.6]); return m; },
  stickies: () => pile([0xffe14d, 0xff9ac0, 0x7fd0ff, 0x8fe07a, 0xffb05a, 0xffe14d].map((c, i) => ['sticky:' + c, [Math.sin(i * 2) * .12, i * .37, Math.cos(i * 3) * .12], Math.sin(i * 2.3) * .35, 1.25])),
  rubbings: () => { const m = M(); for (let i = 0; i < 12; i++) m.add('matte', cyl(.05, .07, .4 + i % 3 * .15, 6), i % 3 ? 0xdfe3ee : 0x9fb0d0, [Math.sin(i * 2.4) * Math.sqrt(i) * .22, .07, Math.cos(i * 2.4) * Math.sqrt(i) * .22], [PI / 2, i * 1.7, 0]); return m; },
  toyBox: () => { const m = pile([['teddy', [-1.1, 1, 0], .1, .78], ['ball', [1.4, 1.6, .1], 0, .62], ['block:A|#d8301f', [.5, 2.5, .8], .5, .8], ['skittle', [2.3, 1.7, -.7], 0, 1.6, .3]]); for (const s of [-1, 1]) m.add('satin', rbox(6, 2.8, .24, .08), RED, [0, 1.4, s * 1.7]).add('satin', rbox(.24, 2.8, 3.4, .08), RED, [s * 2.9, 1.4, 0]).add('satin', rbox(6.2, .28, .34, .08), YELLOW, [0, 2.8, s * 1.72]).add('satin', rbox(.34, .28, 3.6, .08), YELLOW, [s * 2.92, 2.8, 0]); return m.add('satin', rbox(5.8, .2, 3.4, .06), WOOD, [0, .15, 0]).add('satin', rbox(6.2, .26, 3.7, .1), BLUE, [0, 4.2, -2.5], [-PI / 2 - .35, 0, 0]).add(label('TOYS', '#e8402f', '#ffffff', {w: 512, h: 240, size: 170}), plane(4.4, 2), 0xffffff, [0, 1.45, 1.83]); },
  marbles: () => { const m = pile(Array.from({length: 40}, (_, i) => { const q = Math.sqrt(i % 10 + .3) * .36; return ['marble:' + [BLUE, GREEN, 0xff9320, 0x8a4df0, RED, YELLOW][i % 6], [Math.sin(i * 2.4) * q, .12 + Math.floor(i / 10) * .62, Math.cos(i * 2.4) * q], i, 1.45]; })); return m.add('glass', lathe([[0, .04], [1.4, 0], [1.6, .2], [1.6, 2.9], [1.25, 3.4], [1.25, 3.7]], 34), 0xe6f6ff).add('gloss', cyl(1.36, 1.36, .5, 30), RED, [0, 3.9, 0]); },
  bigDominoes: () => pile([['domino:5', [-1.7, 0, 0], PI / 2, 5.4], ['domino:3', [1.2, 0, .4], PI / 2 - .25, 5.4], ['domino:2', [0, 0, 2.7], .5, 3.6]]),
  blocks: () => pile([['block:A|#d8301f', [-1.6, 0, 0], .1, 1.05], ['block:P|#2a78c4', [0, 0, 0], -.06, 1.05], ['block:E|#2f8f4e', [1.6, 0, 0], .05, 1.05], ['block:X|#8a4df0', [-.8, 1.58, 0], -.1, 1.05], ['block:G|#e07a10', [.8, 1.58, 0], .12, 1.05], ['block:O|#d8301f', [0, 3.16, 0], .2, 1.05]]),
  teddies: () => pile([['teddy', [0, 0, 0], 0, 1.3], ['teddy:0xe9d9bd', [-2.9, 0, 1.3], .35, .72], ['teddy:0x6f4a33', [2.8, 0, 1.4], -.35, .62]]),
  sawdust: () => { const m = M().add('matte', lathe([[2.4, 0], [1.7, .35], [.9, 1.15], [.3, 1.75], [0, 1.85]], 22, 3), 0xe3b878).add('matte', lathe([[1.5, 0], [1, .3], [.4, .9], [0, 1]], 18, 3), 0xd9a862, [1.9, 0, .9]); for (let i = 0; i < 26; i++) { const r = 1.2 + i % 7 * .32; m.add('matte', new T.TorusGeometry(.17, .05, 5, 9, 4.4), i % 2 ? 0xf3d3a0 : 0xc8934e, [Math.sin(i * 2.4) * r, Math.max(.07, 1.55 - r * .75), Math.cos(i * 2.4) * r], [i, i * 2, 0]); } return m; },
  spanners: () => pile([['toolbox', [0, 0, -.6]], ['spanner', [-1, 1.95, 1.75], .25, .95, -1.15], ['spanner', [1.1, 1.45, 1.7], -.2, .7, -1.1]]),
  saw: () => { const blade = [[-3.2, -.3], [3, .55]]; for (let i = 24; i >= 0; i--) blade.push([-3 + i * .25, 1.5 + (i % 2) * .15]); return M().add('metal', slab(outline(blade), .07, .01), STEEL, [0, .12, 0], [0, PI / 2, 0]).add('satin', extrude(outline([[-.9, -.9, .4], [.7, -.9, .4], [.9, 1, .4], [-.7, 1, .4]]), .42, .14), 0xa8552c, [-.5, .24, 3.9], [PI / 2, 0, 0]).add('matte', cyl(.38, .38, .46, 20), 0x3a2418, [-.5, .24, 3.9], [0, 0, 0], [.8, 1, 1.5]); },
  screw: () => { const m = M().add('metal', lathe([[0, 0], [.2, 0], [.62, .42], [.62, .5], [.5, .6], [0, .64]], 26, .6), 0xe6c26a, [0, .5, -1.55], [-PI / 2, 0, 0]).add('metal', cyl(.1, .22, 3.1, 14), 0xd9b25a, [0, .5, 0], along).add('metal', new T.ConeGeometry(.1, .4, 12), 0xd9b25a, [0, .5, 1.72], along); for (let i = 0; i < 13; i++) m.add('metal', ring(.24 - i * .008, .05, 18), 0xf2d689, [0, .5, -.75 + i * .18], [.12, 0, 0]); for (const a of [0, PI / 2]) m.add('satin', rbox(.72, .12, .1, .02, 1), 0x3a3222, [0, .5, -2.17], [0, 0, a]); return m; },
  paints: () => pile([['paint:0x3a86e0', [-1.65, 0, 0], .2], ['paint:0xffc933', [1.65, 0, 0], -.3], ['paint:0xe8402f', [0, 3.16, 0], .1]]).add('gloss', cyl(1, 1, .06, 30), YELLOW, [2, .04, 2.3], [0, 0, 0], [1.3, 1, .9]).add('gloss', cyl(1, 1, .06, 20), YELLOW, [.6, .04, 2.9], [0, 0, 0], .45),
  tapeOut: () => { const m = pile([['tapeMeasure', [-1.9, 0, 0], 0, 1.9]]).add('satin', rbox(4, .04, 1.05, .01, 1), 0xffe27a, [1.9, .3, 0], [0, 0, -.03]); for (let i = 0; i < 12; i++) m.add('satin', rbox(.06, .02, i % 5 ? .34 : .7, .005, 1), i % 5 ? DARK : RED, [.4 + i * .29, .37 - i * .0087, i % 5 ? .34 : .16]); return m; },
  hose: () => { const g = 0x3f9a4c, m = M(); for (let y = 0; y < 4; y++) m.add('satin', ring(2.3 - y % 2 * .12, .26, 44), y % 2 ? 0x4db35c : g, [Math.sin(y * 2) * .1, .27 + y * .47, Math.cos(y * 2) * .1], along); return m.add('satin', tube([[2.3, 1.7, 0], [2.5, 1.2, 1.6], [2.2, .4, 2.9], [.9, .27, 3.5], [-.5, .27, 3.3]], .26, 40, 10), g).add('gloss', lathe([[.34, 0], [.36, .5], [.24, .7], [.3, 1.5], [.42, 1.7], [0, 1.7]], 20), 0xff8a1f, [-.45, .36, 3.3], [PI / 2, -PI / 2 - .1, 0]); },
  ladybird: () => marker('patio'),
  trail: () => M().add('glass', tube([[0, 0, 0], [.5, 0, -2], [-.5, 0, -4], [.4, 0, -6], [0, 0, -8]], .42, 50, 8), 0xf2fbff, [0, .05, -1], [0, 0, 0], [1, .1, 1]).add('glass', tube([[0, 0, 0], [.5, 0, -2], [-.5, 0, -4], [.4, 0, -6], [0, 0, -8]], .2, 50, 6), 0xffffff, [0, .08, -1], [0, 0, 0], [1, .1, 1]),
  snails: () => pile([['snail', [0, 0, 3], 0, 2.3], ['trail', [0, 0, 2.6]], ['snail', [1.9, 0, 0], .3, 1]]),
};

function hexRing(outer, inner, sides = 6) {
  const s = new T.Shape(), h = new T.Path();
  for (let i = 0; i < sides; i++) s[i ? 'lineTo' : 'moveTo'](Math.cos(i / sides * TAU) * outer, Math.sin(i / sides * TAU) * outer);
  h.absarc(0, 0, inner, 0, TAU, true); s.holes.push(h); return s;
}
// Studded toy brick, long side along z.
function brick(long, wide, color, m = M(), [x, y, z] = [0, 0, 0], s = 1, turn = 0) {
  const u = .35, w = u * wide, l = u * long, c = Math.cos(turn), n = Math.sin(turn);
  m.add('gloss', rbox(w - .02, .42, l - .02, .03, 1), color, [x, y + .21 * s, z], [0, turn, 0], s);
  for (let i = 0; i < long; i++) for (let j = 0; j < wide; j++) { const a = ((j + .5) * u - w / 2) * s, b = ((i + .5) * u - l / 2) * s; m.add('gloss', cyl(.1, .1, .09, 10), color, [x + a * c + b * n, y + .455 * s, z - a * n + b * c], [0, 0, 0], s); }
  return m;
}

// One model out of several: [prop, where, turn, size, lean].
function pile(list, m = M()) {
  for (const [key, where, turn = 0, size = 1, lean = 0] of list) {
    const to = new T.Matrix4().compose(new T.Vector3(...where), new T.Quaternion().setFromEuler(new T.Euler(lean, turn, 0, 'YXZ')), new T.Vector3(size, size, size));
    for (const {material, geometry} of prop(key).build()) { if (!m.parts.has(material)) m.parts.set(material, []); m.parts.get(material).push(geometry.toNonIndexed().applyMatrix4(to)); }
  }
  return m;
}
const check = () => labels.check ??= printed(256, 256, ctx => { ctx.fillStyle = '#fffaf2'; ctx.fillRect(0, 0, 256, 256); ctx.fillStyle = 'rgba(214,48,49,.5)'; for (let i = 0; i < 4; i++) { ctx.fillRect(i * 64, 0, 32, 256); ctx.fillRect(0, i * 64, 256, 32); } }, .95);

const cache = {};
// 'pencil:0xff0000' builds the pencil with that argument, once.
export function prop(key) {
  const [kind, arg] = key.split(':');
  return cache[key] ??= KINDS[kind](arg);
}

// What lies around in each place: [kinds, how many, footprint radius, height, options].
// `near` pulls things towards the track, `bits` are small enough to crowd the barriers.
const R = '0xe8402f', Y = '0xffc933', B = '0x3a86e0', G = '0x43a85f', P = '0x8a4df0', O = '0xff9320', W = '0xfafaf6';
export const CLUTTER = {
  bathroom: {
    big: [[['mat:0x5bb8c9', 'mat:0xff9fb0'], 3, 6.8, .4], [['towel:0xff9fb0', 'towel:0x7cc7e8'], 6, 3.2, 1.5], [['shampoo:0x47b8d8', 'shampoo:0xff8fa8', 'shampoo:0x8fd06a'], 16, 1.1, 4], [['pump:0xffd0dd', 'pump:0xbfe8d8'], 11, 1.2, 3.4], [['loo'], 15, 1.4, 2.3], [['looTrail'], 7, 4, 2.4], [['toothpaste'], 12, 2.1, .9],
      [['toothbrush:' + R, 'toothbrush:' + B, 'toothbrush:' + G, 'toothbrush:' + O], 20, 2.3, .5], [['soap'], 13, 1.5, .9], [['sponge'], 12, 1.5, 1], [['duck'], 24, .6, 1.1], [['puddle'], 22, 2.4, .1], [['suds'], 26, 1.2, .5]],
    bits: [['bud', 'bud', 'bubble'], 110, .5]},
  kitchen: {
    big: [[['cereal'], 9, 2.4, 6.4], [['pan'], 6, 4, 2], [['bowlPet'], 4, 2.2, 1.2], [['milk'], 9, 1.3, 4.7], [['tin:red', 'tin:green', 'tin:blue'], 24, 1, 2.5], [['pin'], 6, 3.4, 1.3], [['spoonWood'], 11, 3.2, .5], [['banana'], 10, 2.1, 1], [['apple:0xd8301f', 'apple:0x8cc152'], 18, .9, 1.6], [['orange'], 13, .9, 1.6],
      [['carrot'], 13, 2.3, .8], [['broccoli'], 16, .8, 1.4], [['egg'], 20, .7, .95], [['mug:' + W, 'mug:' + B], 7, 1.4, 2.1]],
    bits: [['hoop:' + O, 'hoop:' + R, 'hoop:' + Y, 'hoop:' + G, 'hoop:0xd9a05a'], 330, .22]},
  dining: {
    big: [[['plate:egg', 'plate:pasta', 'plate:cake'], 15, 3, .5], [['wine'], 5, 1, 6.6], [['candle'], 7, 1.3, 4], [['ketchup'], 7, .9, 4.3], [['mustard'], 6, .8, 3.5], [['glassWater'], 13, 1, 2.7], [['bread'], 6, 2.5, 1.8], [['napkin:0x3a76c4', 'napkin:0xf0b429'], 10, 2.2, .2], [['cheese'], 9, 1.6, 1.2], [['shaker:' + W, 'shaker:0x3b4a6b'], 14, .6, 1.9],
      [['cupcake:0xff9fc0', 'cupcake:0x9fe0d0', 'cupcake:0x8a5434'], 16, .95, 2.2], [['fork'], 13, 2.1, .3], [['knife'], 11, 2.3, .3], [['spoon'], 13, 1.9, .4], [['strawberry'], 14, .45, 1]],
    bits: [['pea'], 240, .16]},
  desk: {
    big: [[['keyboard'], 3, 5.1, .6], [['books'], 7, 3.7, 3.7], [['book:0x2f6fc0|ATLAS', 'book:0xc8432f|MATHS', 'book:0x3c8f63|NATURE'], 7, 3.7, .95], [['potPens'], 8, 1.4, 3.9], [['mug:' + R, 'mug:' + Y, 'mug:0x2b8c8c'], 9, 1.5, 2.1], [['paper'], 13, 4, .06], [['ruler'], 8, 3.5, .2], [['calculator'], 7, 1.8, .5], [['mouse'], 3, 1.2, .9], [['scissors'], 8, 2.5, .3],
      [['tapeRoll:0xbfe0f0', 'tapeRoll:' + Y], 10, 1.1, .5], [['sticky:0xffe14d', 'sticky:0xff9ac0', 'sticky:0x8fe07a', 'sticky:0x7fd0ff'], 24, 1.3, .5], [['rubber'], 14, 1.1, .6], [['sharpener'], 10, .7, .6], [['crayon:' + R, 'crayon:' + B, 'crayon:' + G, 'crayon:' + P, 'crayon:' + O], 26, 1.2, .4]],
    bits: [['clip:0xe6e9ef', 'clip:' + R, 'clip:' + B, 'clip:' + G], 130, .5]},
  playroom: {
    big: [[['teddy'], 6, 2.6, 4.8], [['ball'], 5, 2.2, 4.2], [['brickTall:0', 'brickTall:2', 'brickTall:3'], 11, 1.7, 3.4], [['stacker'], 7, 1.5, 3.5], [['xylophone'], 6, 3, .9], [['train'], 9, 1.7, 2.2], [['dominoes'], 9, 3.4, 1.2], [['block:A|#d8301f', 'block:B|#2a78c4', 'block:C|#2f8f4e', 'block:D|#8a4df0', 'block:E|#e07a10'], 34, 1.1, 1.6], [['bigBrick:' + R, 'bigBrick:' + Y, 'bigBrick:' + B, 'bigBrick:' + G], 28, 1.6, 1],
      [['die:' + R, 'die:' + B], 14, .55, .8], [['skittle'], 12, .4, 1.2], [['crayon:' + R, 'crayon:' + B, 'crayon:' + G, 'crayon:' + Y], 18, 1.2, .4]],
    bits: [['marble:' + B, 'marble:' + G, 'marble:' + O, 'marble:' + P, 'brick:' + Y, 'brick:' + R], 130, .5]},
  workbench: {
    big: [[['hammer'], 7, 3.7, 1.1], [['paint:0x3a86e0', 'paint:0xe8402f', 'paint:0x43a85f'], 12, 1.8, 3.2], [['brush:' + R, 'brush:' + B], 11, 2.3, .5], [['screwdriver:' + R, 'screwdriver:' + Y, 'screwdriver:' + B], 20, 3, .9], [['spanner'], 14, 3.1, .4], [['pliers:' + R, 'pliers:' + B], 9, 2.8, .6], [['tapeMeasure'], 9, 1.9, 1.7], [['offcut'], 13, 2.2, 2], [['tapeRoll:0xe9d9a8', 'tapeRoll:0x2c2f3a'], 12, 1.1, .5], [['battery'], 16, .9, .7], [['bolt'], 32, 1.1, .8], [['pencil:' + R], 9, 1.7, .4]],
    bits: [['nut', 'washer', 'nut'], 170, .45]},
  patio: {
    big: [[['can'], 4, 3.6, 4.8], [['pot:flower', 'pot:bush'], 15, 2, 3.9], [['gnome'], 5, 1.3, 5.2], [['potEmpty'], 11, 1.4, 2], [['potTipped'], 8, 2.4, 2.3], [['trowel'], 8, 2.8, .7], [['snail'], 15, 1.2, 1.4], [['mushroom'], 26, .8, 1.5], [['leaf:0xd98a2f', 'leaf:0xb9502a', 'leaf:0x7fa63c', 'leaf:0xe0b23a'], 60, 1.2, .3], [['pebble:0x9aa0a8', 'pebble:0xc4b8a4', 'pebble:0x7d8590'], 60, .8, .5]],
    bits: [['daisy', 'acorn', 'daisy'], 130, .5]},
  living: {
    big: [[['cushion:0x3f8f8a', 'cushion:0xe0a03a', 'cushion:0xb8475a'], 7, 3.6, 2], [['popBowl'], 4, 2.8, 2.8], [['books'], 5, 3.7, 3.7], [['book:0x2f6fc0|TRAVEL', 'book:0x3c8f63|BIRDS'], 6, 3.7, .95], [['vinyl:' + O, 'vinyl:' + R, 'vinyl:' + B], 9, 3.4, .1], [['gamepad'], 6, 2.2, 1.2], [['remote'], 8, 2.4, .5], [['mug:' + W, 'mug:0x2b8c8c'], 7, 1.5, 2.1], [['cards'], 12, 1.9, .1],
      [['chess:0x23252d', 'chess:0xf3e3c0'], 26, .6, 1.9], [['die:' + R, 'die:' + B], 16, .55, .8]],
    bits: [['popcorn'], 170, .35]},
  garage: {
    big: [[['toolbox'], 5, 3.7, 4], [['jerrycan'], 5, 2.3, 5.6], [['oilcan'], 9, 1.5, 3.7], [['hammer'], 5, 3.7, 1.1], [['paint:0x3a86e0', 'paint:0xe8402f'], 8, 1.8, 3.2], [['spanner'], 14, 3.1, .4], [['screwdriver:' + Y, 'screwdriver:' + B], 12, 3, .9], [['pliers:' + R, 'pliers:' + G], 7, 2.8, .6], [['oil'], 15, 2.4, .1], [['tapeRoll:0x9aa0a8', 'tapeRoll:0x2c2f3a'], 10, 1.1, .5], [['sparkplug'], 24, 1.2, .5], [['bolt'], 22, 1.1, .8], [['battery'], 10, .9, .7]],
    bits: [['nut', 'washer', 'nut'], 150, .45]},
  bedroom: {
    big: [[['pillow:0xe9ecff', 'pillow:0xff9fc0'], 5, 4.8, 2.4], [['moon'], 5, 2.2, 4.3], [['teddy'], 5, 2.6, 4.8], [['alarm'], 4, 1.8, 4], [['books'], 4, 3.7, 3.7], [['book:0x6b4a8f|DREAMS', 'book:0x2b8c8c|OWLS'], 6, 3.7, .95], [['slipper:0xff8fa8', 'slipper:0x7fd6c2'], 11, 2.4, 1.8], [['sock:' + R, 'sock:' + B, 'sock:' + O, 'sock:' + G], 20, 2.6, .8], [['block:Z|#8a4df0', 'block:A|#2a78c4'], 12, 1.1, 1.6], [['train'], 4, 1.7, 2.2]],
    bits: [['sticker:0xd9f26a', 'sticker:0x8fe8ff', 'sticker:0xd9f26a'], 190, .4]},
  attic: {
    big: [[['carton'], 7, 3.3, 3.7], [['teddy'], 3, 2.6, 4.8], [['ball'], 3, 2.2, 4.2], [['books'], 6, 3.7, 3.7], [['book:0x6b4a8f|ALBUM', 'book:0x8c3b2e|TALES'], 7, 3.7, .95], [['train'], 5, 1.7, 2.2], [['dominoes'], 5, 3.4, 1.2], [['paint:0x3a86e0', 'paint:0x43a85f'], 6, 1.8, 3.2], [['scissors'], 5, 2.5, .3], [['tapeRoll:0xe9d9a8', 'tapeRoll:0xbfe0f0'], 11, 1.1, .5],
      [['reel:' + B, 'reel:' + Y, 'reel:' + G, 'reel:' + P, 'reel:' + O], 34, .7, 1]],
    bits: [['button:' + R, 'button:' + B, 'button:' + Y, 'button:' + G, 'button:' + W], 130, .5]},
};

// What a day is named after stands beside its grid, and again around the lap. Looks only, like all the clutter.
// `star` is [kind, footprint radius, height, size], and `more` lists smaller things of the same sort, as in CLUTTER.
// Every word in settings.js needs an entry here. `node test.mjs` checks that.
export const STARS = {
  'Rubber Duck': {star: ['duck', .65, 1.1, 3.2], more: [[['duck'], 26, .6, 1.1]]},
  'Toothpaste': {star: ['toothpaste', 2.1, .9, 1.7], more: [[['squirt'], 9, 2.8, .6], [['toothbrush:' + R, 'toothbrush:' + G], 8, 2.3, .5]]},
  'Bubble Bath': {star: ['bubbles', 3.3, 4.6, 1.1], more: [[['bubbles'], 5, 3.3, 4.6], [['bubble'], 50, .5, .9]]},
  'Soapy': {star: ['soap', 1.5, .9, 2.1], more: [[['soap'], 12, 1.5, .9], [['suds'], 24, 1.2, .5]]},
  'Bath Time': {star: ['boat', 2.1, 5.1, 1.1], more: [[['boat'], 4, 2.1, 5.1], [['duck'], 14, .6, 1.1]]},
  'Cereal': {star: ['cereal', 2.4, 6.4, 1.1], more: [[['bowlCereal'], 7, 2.2, 1.7]]},
  'Penne': {star: ['potPasta', 2.9, 3.3, 1.2], more: [[['penne'], 90, .6, .5]]},
  'Tin Can': {star: ['tins', 2.7, 7.3, .95], more: [[['tin:red', 'tin:green', 'tin:blue'], 20, 1, 2.5]]},
  'Milk Carton': {star: ['milk', 1.3, 4.7, 1.45], more: [[['milkSpill'], 5, 5.7, 1.6], [['milk'], 6, 1.3, 4.7]]},
  'Breakfast': {star: ['toaster', 4.2, 5.4, .95], more: [[['plate:egg'], 7, 3, .5], [['bowlCereal'], 4, 2.2, 1.7], [['mug:' + Y], 5, 1.4, 2.1]]},
  'Gravy': {star: ['gravy', 2.7, 2.9, 1.35], more: [[['gravy'], 4, 2.7, 2.4], [['plate:pasta'], 5, 3, 1.3]]},
  'Sugar Cube': {star: ['sugarHeap', 2, 2.5, 1.4], more: [[['sugarHeap'], 5, 2, 2.5], [['sugar'], 70, .4, .5]]},
  'Teaspoon': {star: ['teacup', 2.3, 3.2, 1.35], more: [[['teacup'], 5, 2.3, 3.2], [['spoon'], 16, 1.9, .4]]},
  'Pudding': {star: ['pudding', 2.6, 3.6, 1.35], more: [[['pudding'], 5, 2.6, 3.6], [['cupcake:0xff9fc0', 'cupcake:0x8a5434'], 10, .95, 2.2]]},
  'Gingham': {star: ['hamper', 2.8, 4.4, 1.25], more: [[['gingham'], 12, 2.5, .25]]},
  'Paperclip': {star: ['clipBox', 3.5, 1.6, 1.4], more: [[['clip:0xe6e9ef', 'clip:' + R, 'clip:' + B, 'clip:' + G], 110, .7, .1]]},
  'Homework': {star: ['homework', 4, 3.2, 1], more: [[['homework'], 3, 4, 3.2], [['paper'], 8, 4, .06], [['rubber'], 6, 1.1, .6]]},
  'Pencil Case': {star: ['pencilCase', 3.9, 1.6, 1.25], more: [[['pencil:' + R, 'pencil:' + Y, 'pencil:' + B, 'pencil:' + G], 34, 1.7, .4]]},
  'Sticky Note': {star: ['stickies', 1.6, 2.3, 1.5], more: [[['stickies'], 5, 1.6, 2.3], [['sticky:0xffe14d', 'sticky:0xff9ac0', 'sticky:0x8fe07a', 'sticky:0x7fd0ff'], 26, 1.3, .5]]},
  'Eraser': {star: ['rubber', 1.1, .6, 3.2], more: [[['rubber'], 14, 1.1, .6], [['rubbings'], 30, .9, .2]]},
  'Toy Box': {star: ['toyBox', 3.8, 6, 1.05], more: [[['ball'], 4, 2.2, 4.2], [['train'], 5, 1.7, 2.2]]},
  'Marble': {star: ['marbles', 1.7, 4.2, 1.4], more: [[['marble:' + B, 'marble:' + G, 'marble:' + O, 'marble:' + P, 'marble:' + R], 90, .4, .5]]},
  'Domino': {star: ['bigDominoes', 4.7, 3.1, 1.1], more: [[['dominoes'], 10, 3.4, 1.2]]},
  'Building Block': {star: ['blocks', 2.5, 4.8, 1.25], more: [[['blocks'], 4, 2.5, 4.8], [['block:A|#d8301f', 'block:B|#2a78c4', 'block:C|#2f8f4e', 'block:D|#8a4df0', 'block:E|#e07a10'], 18, 1.1, 1.6]]},
  'Teddy Bear': {star: ['teddies', 4.2, 6.3, 1], more: [[['teddy', 'teddy:0xe9d9bd', 'teddy:0x6f4a33'], 9, 2.6, 4.8]]},
  'Sawdust': {star: ['sawdust', 3, 1.9, 1.5], more: [[['saw'], 4, 4.6, .6], [['sawdust'], 8, 3, 1.9]]},
  'Spanner': {star: ['spanners', 3.9, 4.7, 1.1], more: [[['spanner'], 16, 3.1, .4], [['nut'], 50, .45, .3]]},
  'Loose Screw': {star: ['screw', 2.2, 1.1, 2.4], more: [[['screw'], 40, 2.2, 1.1], [['screwdriver:' + R, 'screwdriver:' + B], 8, 3, .9]]},
  'Paint Tin': {star: ['paints', 4, 6.3, 1], more: [[['paint:0x8a4df0', 'paint:0x43a85f', 'paint:0xffc933'], 9, 1.8, 3.2], [['brush:' + R, 'brush:' + B], 7, 2.9, .5]]},
  'Tape Measure': {star: ['tapeOut', 4, 3.1, 1.25], more: [[['tapeMeasure'], 12, 1.9, 1.7]]},
  'Flowerpot': {star: ['pot:flower', 2, 3.9, 1.6], more: [[['pot:flower', 'pot:bush'], 12, 2, 3.9], [['daisy'], 50, .5, .4]]},
  'Garden Hose': {star: ['hose', 3.6, 2, 1.3], more: [[['hose'], 4, 3.6, 2], [['puddle'], 12, 2.4, .1]]},
  'Ladybird': {star: ['ladybird', .85, .8, 4], more: [[['ladybird'], 22, .8, .8], [['leaf:0x7fa63c'], 26, 1.2, .3]]},
  'Watering Can': {star: ['can', 4.4, 4.9, 1.25], more: [[['can'], 4, 4.4, 4.8], [['puddle'], 14, 2.4, .1]]},
  'Snail Trail': {star: ['snails', 6.1, 3.2, 1], more: [[['snail'], 20, 1.2, 1.4]]},
};

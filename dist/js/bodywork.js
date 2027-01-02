// Bodies for the cars that recall real ones, drawn in metres from the real proportions.
// A car is measured from its nose: `d` is how far back, `h` how high and `x` how far from the middle. classics.js has the cars.
import * as T from 'three';
import {Model, PI, TAU, cyl, ball, ring, lathe, outline, extrude, printed} from './shapes.js';
import {toCreasedNormals} from '../lib/BufferGeometryUtils.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => (t = clamp(t), t * t * (3 - 2 * t));
// A smooth line through [at, value] points that never swings past them. A number is a flat line.
export function curve(points) {
  if (typeof points === 'function') return points;
  if (!Array.isArray(points)) return () => points;
  const n = points.length, x = points.map(p => p[0]), y = points.map(p => p[1]), s = [];
  for (let i = 0; i < n - 1; i++) s.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  const m = x.map((_, i) => !i ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]));
  return v => {
    if (v <= x[0]) return y[0];
    if (v >= x[n - 1]) return y[n - 1];
    let i = 0; while (v > x[i + 1]) i++;
    const w = x[i + 1] - x[i], t = (v - x[i]) / w, u = 1 - t;
    return y[i] * (1 + 2 * t) * u * u + m[i] * w * t * u * u + y[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * w * t * t * u;
  };
}

// A closed shell: a wall all the way round with a lid on it. Used once for the body and once for the cabin.
//   front, rear: d of the wall in the middle of the car, by height        plan: half the width, by d        lean: share of that, by height
//   low, edge, top: where the wall begins, where it turns into the lid, and the lid in the middle, by d
//   nose, tail: [how far the corner reaches back, how square it is]       arches: {at, h, r, out, reach} for each wheel, `out` is the flare
//   cabin: slants the whole side between the two screens, where a body only gives way ahead of its wheels and behind them
export function tub(m, color, mid, {front, rear, plan, lean = 1, low, edge, top, nose, tail, arches = [], r = .05, crown = 2, cabin = false, bulge, look = 'gloss'}) {
  [front, rear, plan, lean, low, edge, top] = [front, rear, plan, lean, low, edge, top].map(curve);
  const heights = Array.from({length: 61}, (_, i) => i * .025), F0 = Math.min(...heights.map(front)), R0 = Math.max(...heights.map(rear));
  // Both ends have the room up to the nearest wheel for their corners, and for whatever slopes back or hangs over.
  const roomF = Math.min(...arches.map(a => a.at - a.r - .01 - F0), R0 - F0), roomR = Math.min(...arches.map(a => R0 - a.at - a.r - .01), R0 - F0);
  const [nf, nr] = [nose[1], tail[1]], cf = Math.min(nose[0], roomF), cr = Math.min(tail[0], roomR), from = F0 + cf, to = R0 - cr, span = to - from;
  const gf = d => cabin ? clamp(1 - (d - from) / span) : 1 - ease((d - F0) / roomF), gr = d => cabin ? clamp((d - from) / span) : 1 - ease((R0 - d) / roomR);
  const shift = (d, h, e) => (front(h) - F0 + e) * gf(d) + (rear(h) - R0 - e) * gr(d);
  const half = (d, h) => {
    let x = plan(d) * lean(h);
    for (const a of arches) if (a.out) x += a.out * (1 - ease((Math.hypot(d - a.at, h - a.h) - a.r - .025) / (a.reach ?? .16)));
    return x + (bulge ? bulge(d, h) : 0);
  };
  const inset = (d0, h) => { const t = clamp((h - edge(d0) + r) / r); return r * (1 - Math.sqrt(1 - t * t)); };
  // How far out the corner is, as a share, from how far back it is, and the other way round
  const across = d0 => d0 < from ? (1 - clamp((from - d0) / cf) ** nf) ** (1 / nf) : d0 > to ? (1 - clamp((d0 - to) / cr) ** nr) ** (1 / nr) : 1;
  const nominal = (d, h, e) => { let d0 = d; for (let i = 0; i < 14; i++) { const was = d0; d0 = d - shift(d0, h, e); if (Math.abs(d0 - was) < 1e-4) break; } return d0; };

  // The lid starts level with its edge at both ends, and rises from there.
  const high = d0 => edge(d0) + (top(d0) - edge(d0)) * (cabin ? .6 * ease(Math.min(d0 - F0, R0 - d0) / ((R0 - F0) * .4)) : ease(Math.min((d0 - F0) / 1.1, (R0 - d0) / .5)));

  // --- Where the surface is, seen from each side ---
  const side = (d, h) => { let d0 = d, e = 0; for (let i = 0; i < 2; i++) { e = inset(d0, h); d0 = nominal(d, h, e); } return Math.max(0, half(d, h) - e) * across(d0); };
  const end = (x, h, back) => {
    let d = back ? R0 : F0; const c = back ? cr : cf, n = back ? nr : nf;
    for (let i = 0; i < 4; i++) { const e = inset(d, h), p = clamp(Math.abs(x) / Math.max(.01, half(d, h) - e), 0, .9995), q = c * (1 - (1 - p ** n) ** (1 / n)); d = back ? R0 - q : F0 + q; d += shift(d, h, e); }
    return d;
  };
  const lid = (d, x) => {
    const d0 = nominal(d, edge(d), r), E = edge(d0), xe = Math.max(.01, (half(d, E) - r) * across(d0)), p = Math.abs(x) / xe;
    return p <= 1 ? E + (high(d0) - E) * (1 - p ** crown) : E - r + Math.sqrt(Math.max(0, r * r - (Math.abs(x) - xe) ** 2));
  };

  // --- The shell ---
  const stations = [], N = 9, inArch = d => arches.find(a => Math.abs(d - a.at) < a.r - 1e-6);
  for (let i = 0; i <= N; i++) { const a = i / N * PI / 2; stations.push({d: F0 + cf * (1 - Math.cos(a) ** (2 / nf)), p: Math.sin(a) ** (2 / nf)}); }
  const flank = [], steps = Math.ceil(span / (cabin ? .14 : .09));
  for (let i = 1; i < steps; i++) { const d = from + span * i / steps; if (!arches.some(a => Math.abs(d - a.at) < a.r + (a.out ? .04 + (a.reach ?? .16) : .02))) flank.push({d, p: 1}); }
  for (const a of arches) if (a.out) for (const s of [-1, 1]) for (const q of [.025, .025 + (a.reach ?? .16) * .3, .025 + (a.reach ?? .16) * .65, .025 + (a.reach ?? .16)]) { const d = a.at + s * (a.r + q); if (d > from + .01 && d < to - .01) flank.push({d, p: 1}); }
  for (const a of arches) { for (const s of [-1, 1]) flank.push({d: a.at + s * a.r, p: 1, o: s * 1e-7}); for (let i = 0; i <= 16; i++) { const t = PI - i / 16 * PI; flank.push({d: a.at + Math.cos(t) * a.r, p: 1, low: Math.min(a.cut ?? 9, a.h + Math.sin(t) * a.r)}); } }
  stations.push(...flank.sort((a, b) => a.d + (a.o ?? 0) - b.d - (b.o ?? 0)));
  for (let i = N; i >= 0; i--) { const a = i / N * PI / 2; stations.push({d: R0 - cr * (1 - Math.cos(a) ** (2 / nr)), p: Math.sin(a) ** (2 / nr)}); }
  const WALL = cabin ? 5 : 13, TURN = 4, LID = 6;
  const grid = stations.map(({d: d0, p, low: cut}) => {
    const E = edge(d0), lo = cut ?? low(d0), line = [], put = (h, e) => { const d = d0 + shift(d0, h, e); line.push([Math.max(0, half(d, h) - e) * p, h, mid - d]); };
    for (let j = 0; j <= WALL; j++) put(lo + (E - r - lo) * j / WALL, 0);
    for (let j = 1; j <= TURN; j++) { const a = j / TURN * PI / 2; put(E - r + Math.sin(a) * r, r * (1 - Math.cos(a))); }
    const [xe, , z] = line.at(-1);
    for (let j = 1; j <= LID; j++) { const q = 1 - j / LID; line.push([xe * q, E + (high(d0) - E) * (1 - q ** crown), z]); }
    return line;
  });
  const skin = [], under = [];
  const tri = (list, a, b, c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-7) list.push(...a, ...b, ...c, -a[0], a[1], a[2], -c[0], c[1], c[2], -b[0], b[1], b[2]); };
  const quad = (list, a, b, c, d) => { tri(list, a, b, c); tri(list, a, c, d); };
  const inner = ([x, h, z]) => [Math.max(0, x - .16), h, z];
  for (let i = 0; i < grid.length - 1; i++) {
    const a = grid[i], b = grid[i + 1];
    for (let j = 0; j < a.length - 1; j++) quad(skin, a[j], b[j], b[j + 1], a[j + 1]);
    if (!cabin) quad(under, inner(a[0]), inner(b[0]), b[0], a[0]);
  }
  const shape = list => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list, 3)); return g; };
  m.add(look, toCreasedNormals(shape(skin), .55), color);
  // The thickness of the metal, as seen in the arches and below the sills
  if (under.length) m.add('satin', toCreasedNormals(shape(under), .8), 0x101116);

  // --- Painted on. Each shape is laid over the surface as seen from one side, so it follows every curve ---
  const views = {
    side: (d, h) => {
      for (const a of arches) { const q = Math.hypot(d - a.at, h - a.h); if (h > a.h && q < a.r) { d = a.at + (d - a.at) / (q || 1) * a.r; h = a.h + (h - a.h) / (q || 1) * a.r; } else if (h <= a.h && Math.abs(d - a.at) < a.r) d = a.at + Math.sign(d - a.at) * a.r; }
      const d0 = nominal(d, h, 0); h = clamp(h, inArch(d) ? 0 : low(d0), edge(d0) - (cabin ? r * .95 : .0005));
      return [side(d, h), h, mid - d];
    },
    nose: (x, h) => { h = Math.min(h, edge(F0) - r * .3); return [x, h, mid - end(x, h, false)]; }, tail: (x, h) => { h = Math.min(h, edge(R0) - r * .3); return [x, h, mid - end(x, h, true)]; }, deck: (x, d) => [x, lid(d, x), mid - d],
  };
  const OUT = {side: [1, 0, 0], nose: [0, 0, 1], tail: [0, 0, -1], deck: [0, 1, 0]}, E = .003, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
  function facing(view, a, b) {
    const at = views[view], [p, q, u, v] = [at(a - E, b), at(a + E, b), at(a, b - E), at(a, b + E)];
    A.set(...q).sub(B.set(...p)); B.set(...v).sub(C.set(...u)); C.crossVectors(A, B);
    if (C.lengthSq() < 1e-14) C.set(...OUT[view]); else C.normalize();
    return C.dot(A.set(...OUT[view])) < 0 ? C.negate() : C;
  }
  // Nothing is painted across the opening of a wheel.
  const open = (d, h) => arches.some(a => Math.abs(d - a.at) < a.r && Math.hypot(d - a.at, Math.max(0, h - a.h)) < a.r);
  // Halves the edges of flat triangles that are long, or that would cut through the curve between their ends
  const known = {side: new Map(), nose: new Map(), tail: new Map(), deck: new Map()};
  const place = (view, a, b) => { const key = Math.round(a * 2e4) * 1e6 + Math.round(b * 2e4), map = known[view]; let p = map.get(key); if (!p) map.set(key, p = views[view](a, b)); return p; };
  const strain = (view, a, b) => {
    const long = Math.hypot(a[0] - b[0], a[1] - b[1]); if (long < .03) return 0; if (long > .3) return long * 9;
    const p = place(view, a[0], a[1]), q = place(view, b[0], b[1]), c = place(view, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    return Math.max(long / .3, Math.hypot((p[0] + q[0]) / 2 - c[0], (p[1] + q[1]) / 2 - c[1], (p[2] + q[2]) / 2 - c[2]) / .003);
  };
  function mince(list, view) {
    const done = [], todo = [], gone = view === 'side' && arches.length ? p => open(p[0], p[1]) : () => false; for (let i = 0; i < list.length; i += 6) todo.push([[list[i], list[i + 1]], [list[i + 2], list[i + 3]], [list[i + 4], list[i + 5]], 0]);
    while (todo.length) {
      const [a, b, c, n] = todo.pop(); if (n > 5 && gone(a) && gone(b) && gone(c)) continue;
      const ab = strain(view, a, b), bc = strain(view, b, c), ca = strain(view, c, a), most = Math.max(ab, bc, ca);
      if (most <= 1 || n > 13) { done.push(...a, ...b, ...c); continue; }
      const [p, q, o] = most === ab ? [a, b, c] : most === bc ? [b, c, a] : [c, a, b], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; todo.push([p, m, o, n + 1], [m, q, o, n + 1]);
    }
    return done;
  }
  const ways = {side: new Map(), nose: new Map(), tail: new Map(), deck: new Map()};
  const way = (view, a, b) => { const key = Math.round(a * 2e4) * 1e6 + Math.round(b * 2e4), map = ways[view]; let n = map.get(key); if (!n) map.set(key, n = facing(view, a, b).clone()); return n; };
  // `flat` is a list of triangles in the plane of the view. `lift` keeps what lies on top of something else clear of it.
  function lay(view, flat, color, {lift = 0, both = true, look = 'gloss', uv} = {}) {
    flat = mince(flat, view);
    if (view === 'side' && arches.length) flat = flat.filter((_, i) => { const k = i - i % 6; return !open((flat[k] + flat[k + 2] + flat[k + 4]) / 3, (flat[k + 1] + flat[k + 3] + flat[k + 5]) / 3); });
    for (const s of both ? [1, -1] : [1]) {
      const pos = [], nor = [], map = [];
      for (let i = 0; i < flat.length; i += 2) {
        const [a, b] = [flat[i], flat[i + 1]], p = place(view, a, b), n = way(view, a, b), up = .005 + lift * .003;
        pos.push((p[0] + n.x * up) * s, p[1] + n.y * up, p[2] + n.z * up); nor.push(n.x * s, n.y, n.z); if (uv) map.push(...uv(a, b, s));
      }
      // The corners have to go round the way the normals say, or the light falls on the wrong side.
      for (let i = 0; i < pos.length; i += 9) {
        A.fromArray(pos, i); B.fromArray(pos, i + 3).sub(A); C.fromArray(pos, i + 6).sub(A);
        if (B.cross(C).dot(A.fromArray(nor, i)) < 0) for (const [list, n] of [[pos, 3], [nor, 3], [map, 2]]) for (let c = 0; c < n && list.length; c++) { const at = i / 3 * n, p = at + n + c, q = at + 2 * n + c; [list[p], list[q]] = [list[q], list[p]]; }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(map, 2));
      m.add(look, g, color);
    }
  }
  const self = {
    /** A shape of [a, b, radius] points: [d, h] from the side, [x, h] from either end and [x, d] from above. Both halves of the car get it. */
    shape: (view, points, color, more) => (lay(view, flatten(new T.ShapeGeometry(outline(points), 5)), color, more), self),
    /** A line along [a, b, radius] points: a panel gap, a trim strip. */
    line: (view, points, width, color, more) => (lay(view, ribbon(points, width), color, {look: 'satin', ...more}), self),
    /** A round one, `r` across its middle */
    dot: (view, [a, b], r, color, more) => (lay(view, flatten(new T.CircleGeometry(r, 24).translate(a, b, 0)), color, more), self),
    /** Words, printed by `text`, `wide` metres wide. They read from left to right on both sides of the car. */
    print: (view, [a, b], wide, [material, ratio], more) => {
      const tall = wide / ratio, flat = flatten(new T.PlaneGeometry(wide, tall, 6, 2).translate(a, b, 0));
      const uv = (p, q, s) => [view === 'side' ? (s > 0 ? p - a : a - p) / wide + .5 : view === 'tail' ? (a - p) / wide + .5 : (p - a) / wide + .5, (q - b) / tall + .5];
      lay(view, flat, 0xffffff, {both: view === 'side', look: material, uv, lift: 3, ...more}); return self;
    },
    /** The place on the surface for something that stands on it, as [x, y, z] */
    spot: (view, a, b) => views[view](a, b),
  };
  return self;
}
// The triangles of a flat geometry as [a, b, a, b...]
const flatten = geo => { const p = (geo.index ? geo.toNonIndexed() : geo).attributes.position, list = []; for (let i = 0; i < p.count; i++) list.push(p.getX(i), p.getY(i)); return list; };
// An open line with its corners rounded, as a strip of triangles
function ribbon(points, width) {
  const line = [], n = points.length;
  points.forEach(([x, y, r = 0], i) => {
    if (!r || !i || i === n - 1) { line.push([x, y]); return; }
    const cut = ([a, b]) => { const f = Math.hypot(a - x, b - y), t = Math.min(r, f / 2) / f; return [x + (a - x) * t, y + (b - y) * t]; }, p = cut(points[i - 1]), q = cut(points[i + 1]);
    for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; line.push([p[0] * u * u + x * 2 * u * t + q[0] * t * t, p[1] * u * u + y * 2 * u * t + q[1] * t * t]); }
  });
  const fine = []; line.forEach((p, i) => { const q = line[i + 1]; if (!q) { fine.push(p); return; } const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .06)); for (let j = 0; j < k; j++) fine.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); });
  const edges = fine.map((p, i) => { const a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], f = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / f * width / 2, ny = (b[0] - a[0]) / f * width / 2; return [[p[0] - nx, p[1] - ny], [p[0] + nx, p[1] + ny]]; });
  const list = []; for (let i = 0; i < edges.length - 1; i++) { const [a, b] = edges[i], [c, d] = edges[i + 1]; list.push(...a, ...c, ...d, ...a, ...d, ...b); }
  return list;
}

const prints = {};
/** Words to lay on a car, as [material, width to height]. Only the ink is there, so it goes on any paint. */
export function text(words, ink = '#15171f', font = 'italic 900 100px Arial', slant = 0) {
  return prints[[words, ink, font, slant]] ??= (() => {
    const probe = document.createElement('canvas').getContext('2d'); probe.font = font;
    const w = Math.ceil(probe.measureText(words).width) + 24, h = 120;
    const material = printed(w, h, ctx => { ctx.font = font; ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.transform(1, slant, 0, 1, 0, 0); ctx.fillText(words, 12, h / 2 + 6); }, .3);
    // Cut out rather than blended, so that a car that fades or casts a shadow needs nothing special
    material.alphaTest = .45; return [material, w / h];
  })();
}

// --- Wheels. `r` and `w` are the tyre, `rim` its share of metal ---
const flat = (shape, thick, bevel) => extrude(shape, thick, bevel, .5, 1);
/** `n` spokes, each as [radius, half its width] points from the hub out. `dish` is how much deeper the hub lies than the rim. */
export const spokes = (n, points, {turn = 0, dish = .02, thick = .03} = {}) => (add, R) => {
  for (let i = 0; i < n; i++) {
    const g = flat(outline([...points.map(([q, t]) => [t * R, q * R]), ...points.toReversed().map(([q, t]) => [-t * R, q * R])]), thick, .006), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) - dish * (1 - Math.hypot(p.getX(k), p.getY(k)) / R));
    add(g.rotateZ(turn + i / n * TAU));
  }
};
/** A disc with `n` openings. `hole` is one of them, as [across, up] points with a radius, for an opening straight above the hub. */
export const holes = (n, hole, {turn = 0, dish = .02, thick = .03} = {}) => (add, R) => {
  const disc = new T.Shape(); disc.absarc(0, 0, R * .98, 0, TAU);
  for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, c = Math.cos(a), s = Math.sin(a); disc.holes.push(new T.Path(outline(hole.map(([x, y, r]) => [(x * c - y * s) * R, (x * s + y * c) * R, r * R])).getPoints(2))); }
  const g = flat(disc, thick, .005); add(g.translate(0, 0, -dish * .5));
};
export function realWheel(r, w, {rim = .66, face, color, lip = color, nut = 0xd8dce4, hub = .15, deep = .03, metal = 'gloss', back = 0x14151a}) {
  const m = new Model(), R = r * rim, h = w / 2, e = .022;
  const tyre = [[R - .004, -h + .012], [R + .012, -h + .002], [(r + R) / 2, -h - .004], [r - e, -h + .008], [r - .005, -h + e], [r, -h + e * 2], [r, h - e * 2], [r - .005, h - e], [r - e, h - .008], [(r + R) / 2, h + .004], [R + .012, h - .002], [R - .004, h - .012]];
  m.add('satin', lathe(tyre, 36, .9), 0x17181c, [0, 0, 0], [0, 0, PI / 2]);
  // Two grooves round the tread
  for (const q of [-.2, .2]) m.add('satin', cyl(r + .0015, r + .0015, .012, 36, true), 0x08090b, [q * w, 0, 0], [0, 0, PI / 2]);
  m.add('satin', cyl(R * .97, R * .97, Math.min(w * .5, w - .11 - deep * 2), 28), back, [0, 0, 0], [0, 0, PI / 2]);
  for (const s of [-1, 1]) {
    const turn = s > 0 ? PI / 2 : -PI / 2, out = s * (h - .012 - deep);
    // The dish from the lip down to the face, a brake disc behind it, and the face itself
    m.add('metal', lathe([[R * .965, 0], [R * .965, deep + .006], [R + .004, deep + .012]], 36, .5), lip, [out, 0, 0], [0, 0, -s * PI / 2]);
    m.add('metal', cyl(R * .7, R * .7, .01, 24), 0x8a8f99, [s * Math.min(w * .25 + .004, h - .05 - deep), 0, 0], [0, 0, PI / 2]);
    face(g => m.add(metal, g, color, [out, 0, 0], [0, turn, 0]), R);
    m.add(metal, cyl(R * hub, R * hub * 1.1, .03, 18), color, [out + s * .002, 0, 0], [0, 0, -s * PI / 2]);
    if (nut !== null) m.add('metal', cyl(R * hub * .62, R * hub * .7, .03, 14), nut, [out + s * .014, 0, 0], [0, 0, -s * PI / 2]);
  }
  return m;
}

/** Turns what was drawn in metres, `long` from nose to tail, into what makeCar takes. The cars are scaled to cover about as much floor as each other. */
export function finish({m, long, wide, axles, track, tyres, wheel, wing, key, deck, roof}) {
  const s = Math.sqrt(3.72 / (long * wide)), mid = long / 2, by = new T.Matrix4().makeScale(s, s, s), scale = model => { for (const list of model.parts.values()) for (const g of list) g.applyMatrix4(by); return model; };
  const own = body => { const w = new Model(); wing(w); for (const [look, list] of scale(w).parts) body.parts.set(look, [...body.parts.get(look) ?? [], ...list]); };
  const at = axles.map((d, i) => ({x: track[i] / 2 * s, z: (mid - d) * s, r: tyres[i][0] * s, w: tyres[i][1] * s}));
  return {
    body: scale(m), wing: wing && own, at, real: (r, w) => { const [model, real] = [new Model(), realWheel(r / s, w / s, wheel)]; model.parts = scale(real).parts; return model; },
    key: [0, key[1] * s, (mid - key[0]) * s, key[2]], keySize: .72, deck: [deck[1] * s, (mid - deck[0]) * s, deck[2] * s], roof: [roof[1] * s, (mid - roof[0]) * s],
  };
}

// --- Things that stand on a body ---
// Lamps are glass: silvery, or smoked with little to see inside. White dots on black look like the eyes of a cartoon.
export const LENS = 0x9ba6b0, SMOKE = 0x59626e, GLAZE = 0x7f8a96, AMBER = 0xff8a1f, RED = 0xc8101c, GLASS = 0x121a25, BLACK = 0x15161b, GAP = 0x0c0d11, CHROME = 0xe3e7ee;
/** A blade across the car from [d, h] points, `wide` from tip to tip */
export const blade = (m, mid, points, wide, color, {bevel = .008, bend, look = 'gloss', x = 0} = {}) => {
  let g = extrude(outline(points.map(([d, h, r]) => [mid - d, h, r])), wide, bevel, .6, 2).rotateY(-PI / 2);
  if (bend) { const v = new T.Vector3(); g = split(g, wide / 12); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); bend(v); q.setXYZ(i, v.x, v.y, v.z); } g = toCreasedNormals(g, .6); }
  return m.add(look, g, color, [x, 0, 0]);
};
// Cuts triangles across the car, so that a blade can bow
function split(geo, most) {
  let list = [...(geo.index ? geo.toNonIndexed() : geo).attributes.position.array];
  for (let again = true, pass = 0; again && pass < 8; pass++) {
    const next = []; again = false;
    for (let i = 0; i < list.length; i += 9) {
      const t = [0, 3, 6].map(k => list.slice(i + k, i + k + 3)), far = t.map((a, k) => Math.abs(a[0] - t[(k + 1) % 3][0])), k = far.indexOf(Math.max(...far));
      if (far[k] <= most) { next.push(...t.flat()); continue; }
      const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]], q = a.map((v, j) => (v + b[j]) / 2); next.push(...a, ...q, ...c, ...q, ...b, ...c); again = true;
    }
    list = next;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list, 3)); return g;
}
/** A round lamp in a bowl, facing forwards, or back when `back` */
export const lamp = (m, x, h, z, r, color, {back = false, rim = BLACK, tilt = 0, turn = 0, both = true, flat = .3} = {}) => {
  const f = back ? -1 : 1;
  for (const s of both ? [-1, 1] : [1]) {
    const e = new T.Euler(-f * tilt, s * turn * f, 0, 'YXZ'), out = new T.Vector3(0, 0, f * r * .16).applyEuler(e);
    m.add('satin', cyl(r * 1.16, r * 1.16, r * .3, 24), rim, [s * x, h, z], [PI / 2 - f * tilt, s * turn * f, 0]);
    m.add('gloss', ball(r, 20), color, [s * x + out.x, h + out.y, z + out.z], [-f * tilt, s * turn * f, 0], [1, 1, flat]);
  }
};
/** Exhausts, with the dark inside them */
export const pipe = (m, x, h, z, r = .04, long = .14) => { m.add('metal', cyl(r, r, long, 16, true), CHROME, [x, h, z], [PI / 2, 0, 0]); m.add('metal', ring(r, .005, 18), CHROME, [x, h, z - long / 2]); m.add('satin', cyl(r * .96, r * .96, .01, 16), 0x060607, [x, h, z - long * .3], [PI / 2, 0, 0]); };

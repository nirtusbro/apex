// Small modelling kit. Every toy and household object is built from these, so there are no model files to load.
import * as T from 'three';
import {mergeGeometries, mergeVertices, toCreasedNormals} from '../lib/BufferGeometryUtils.js';

export const PI = Math.PI, TAU = PI * 2;
const std = o => new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, ...o});
export const MAT = {
  gloss: std({roughness: .26}), satin: std({roughness: .55}), matte: std({roughness: .95}),
  metal: std({roughness: .27, metalness: 1}),
  glass: std({roughness: .05, transparent: true, opacity: .34, depthWrite: false}),
  glow: new T.MeshBasicMaterial({vertexColors: true}),
};

export function tex(w, h, draw, repeat = false) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  draw(el.getContext('2d'), w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export const printed = (w, h, draw, roughness = .5) => new T.MeshStandardMaterial({map: tex(w, h, draw), roughness, side: T.DoubleSide});

// --- Shapes ---
export const cyl = (top, bottom, h, seg = 20, open = false) => new T.CylinderGeometry(top, bottom, h, seg, 1, open);
export const ball = (r, seg = 16) => new T.SphereGeometry(r, seg, Math.ceil(seg * .7));
export const ring = (r, tube, seg = 24) => new T.TorusGeometry(r, tube, 8, seg);
export const plane = (w, h) => new T.PlaneGeometry(w, h);
export const disc = (r, seg = 28) => new T.CircleGeometry(r, seg);
// Profile of [radius, height] pairs, bottom to top.
export const lathe = (points, seg = 28, crease = .7) => toCreasedNormals(new T.LatheGeometry(points.map(p => new T.Vector2(...p)), seg), crease);
export const tube = (points, r, seg = 24, sides = 8) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), seg, r, sides);

// A box with properly rounded edges.
export function rbox(w, h, d, r = .08, k = 2) {
  const n = 2 * k + 1, geo = new T.BoxGeometry(1, 1, 1, n, n, n), half = [w / 2, h / 2, d / 2];
  const pos = geo.attributes.position, nor = geo.attributes.normal, off = [0, 0, 0], base = [0, 0, 0];
  r = Math.min(r, ...half);
  for (let i = 0; i < pos.count; i++) {
    for (let a = 0; a < 3; a++) {
      const s = Math.round((pos.getComponent(i, a) + .5) * n), low = s <= k;
      off[a] = low ? s / k - 1 : (s - k - 1) / k; base[a] = (low ? -1 : 1) * (half[a] - r);
    }
    const len = Math.hypot(...off) || 1;
    for (let a = 0; a < 3; a++) { pos.setComponent(i, a, base[a] + off[a] / len * r); nor.setComponent(i, a, off[a] / len); }
  }
  return geo;
}
// Polygon with rounded corners: [x, y, radius].
export function outline(points) {
  const shape = new T.Shape(), n = points.length;
  points.forEach(([x, y, r = 0], i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n];
    const cut = q => { const dx = q[0] - x, dy = q[1] - y, len = Math.hypot(dx, dy) || 1, t = Math.min(r, len * .5) / len; return [x + dx * t, y + dy * t]; };
    const p = cut(a), q = cut(b);
    if (i) shape.lineTo(...p); else shape.moveTo(...p);
    if (r) shape.quadraticCurveTo(x, y, ...q);
  });
  shape.closePath(); return shape;
}
export function extrude(shape, depth, bevel = .05, crease = .6, steps = 3) {
  const geo = new T.ExtrudeGeometry(shape, {depth: Math.max(.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: 7});
  geo.translate(0, 0, -(depth - 2 * bevel) / 2);
  return toCreasedNormals(geo, crease);
}
// Flat shape lying on the ground, extruded upwards from y = 0.
export const slab = (shape, height, bevel = .03) => extrude(shape, height, bevel).rotateX(-PI / 2).translate(0, height / 2, 0);
export function warp(geo, fn, crease = .6) {
  const p = geo.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  return toCreasedNormals(geo, crease);
}

// Shares the corners that neighbouring triangles have in common, so the graphics card works each one out once.
export const compact = geo => mergeVertices(geo, 1e-5);

// Collects coloured parts and merges them per material.
const mat4 = new T.Matrix4(), quat = new T.Quaternion(), euler = new T.Euler(), at = new T.Vector3(), size = new T.Vector3();
export class Model {
  constructor() { this.parts = new Map(); }
  add(material, geometry, color = 0xffffff, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], scale = 1) {
    const m = typeof material === 'string' ? MAT[material] : material, g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.groups = [];
    quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    if (Array.isArray(scale)) size.set(...scale); else size.setScalar(scale);
    g.applyMatrix4(mat4.compose(at.set(x, y, z), quat, size));
    const n = g.attributes.position.count, c = new T.Color(color), data = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) data.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(data, 3));
    if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m).push(g);
    return this;
  }
  build() { return this.built ??= [...this.parts].map(([material, list]) => ({material, geometry: compact(mergeGeometries(list))})); }
  group(name = '') {
    const g = new T.Group(); g.name = name;
    for (const {material, geometry} of this.build()) {
      const mesh = new T.Mesh(geometry, material); mesh.castShadow = !material.transparent; mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
}

// Soft indoor reflections: a pale room with bright windows. This is what makes plastic look like plastic.
export function reflections(renderer, tint) {
  const room = new T.Scene(), gen = new T.PMREMGenerator(renderer);
  const wall = new T.Color(tint).multiplyScalar(.75);
  room.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({color: wall, side: T.BackSide})));
  const panel = (x, y, z, w, h, power, rx = 0, ry = 0) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(1, 1, 1).multiplyScalar(power), side: T.DoubleSide}));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); room.add(m);
  };
  panel(9.8, 2, -3, 6, 6, 9, 0, PI / 2); panel(9.8, 2, 4, 5, 6, 7, 0, PI / 2); panel(0, 5.9, 1, 7, 2.4, 7, PI / 2); panel(-4, 2, -9.8, 4, 6, 3);
  room.add(Object.assign(new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial({color: wall.clone().multiplyScalar(.35), side: T.DoubleSide})), {}).rotateX(PI / 2).translateZ(5.8));
  const target = gen.fromScene(room, .03); gen.dispose();
  return target;
}

import * as T from 'three';
import {Vehicle} from './Vehicle.js';
import {DriftMarks} from './DriftMarks.js';
import {Particles} from './particles.js';
import {random, angle, clamp, START_D, DAILY} from './course.js';
import {Model, MAT, PI, TAU, tex, rbox, compact, reflections} from './shapes.js';
import {marker, pegBody, pegHead} from './toys.js';
import {makeCar} from './cars.js';
import {START} from './garage.js';
import {prop, CLUTTER, STARS} from './props.js';
import {ROOMS, surroundings} from './rooms.js';

// Overhead three-quarter view with a fixed direction, as in the starter kit, but steeper so the next corner stays in sight.
const VIEW = {turn: .62, tilt: .94};
const BACK = {x: -Math.sin(VIEW.turn), z: -Math.cos(VIEW.turn)};
export const TIERS = ['#ffffff', '#4cc3ff', '#ff9d2e', '#d26bff'];
const css = c => '#' + c.toString(16).padStart(6, '0');

// Lay the track out on the floor or table, then scatter the household around it.
function layOut(scene, course, look) {
  const rand = random(course.day + 314), pick = list => list[Math.floor(rand() * list.length)];
  const {path, at, ground, step, length, corners, setting, crests, bridges, extra, things = [], road: ROAD, kerb: KERB, wall: WALL} = course, count = path.length;
  // A longer track than the dailies needs more things around it.
  const spread = Math.max(1, length / DAILY.length[1]);
  const obj = new T.Object3D(), matrix = (x, y, z, rot = 0, lean = 0, s = 1) => { obj.position.set(x, y, z); obj.rotation.set(lean, rot, 0, 'YXZ'); obj.scale.setScalar(s); obj.updateMatrix(); return obj.matrix.clone(); };
  const clear = (x, z, r) => path.every((p, i) => i % 2 || (p.x - x) ** 2 + (p.z - z) ** 2 > r * r);
  // Keep tall things from covering the track from the race camera.
  const open = (x, z, h, r) => clear(x, z, r) && (h < .6 || clear(x - BACK.x * h * .72, z - BACK.z * h * .72, WALL + .3 + (r - WALL) * .6));
  const xs = path.map(p => p.x), zs = path.map(p => p.z), bounds = {x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs)};
  surroundings(scene, setting.id, bounds);

  // Instanced copies of a prop, one mesh per material.
  const groups = {};
  // Split by area too, so whatever is off screen is never drawn.
  const put = (key, m, tint) => (groups[key + ' ' + Math.round(m.elements[12] / 36) + ' ' + Math.round(m.elements[14] / 36)] ??= []).push([m, tint]);
  // Flat painted pieces: arrows, grid boxes, the chequered line.
  const paintBox = new T.BoxGeometry(), decals = [];
  const decal = (x, y, z, w, d, color, rot = 0) => { obj.position.set(x, y, z); obj.rotation.set(0, rot, 0); obj.scale.set(w, .012, d); obj.updateMatrix(); decals.push([obj.matrix.clone(), new T.Color(color)]); };

  // Lofted strips. Every part of the track follows the crests. Entries are [offset, height, a height of its own for any distance].
  const turns = Math.round(length / 6);
  function loft(profile, color, {map = null, rough = .8, shadow = false, wrap = false, repeat = turns, wobble = 0, glow = false} = {}) {
    const pos = [], uv = [], ids = [], colors = [], m = profile.length, c = new T.Color();
    const row = (i, shade) => {
      const y = ground(i * step), sway = wobble ? Math.sin(i * TAU * 60 / count) * wobble + Math.sin(i * TAU * 23 / count) * wobble : 0;
      profile.forEach(([o, h, own], j) => {
        const p = at(i * step, o + sway);
        pos.push(p.x, own ? own(i * step) : h + y, p.z); uv.push(wrap ? 1 - j / (m - 1) : o / 6 + .5, i / count * repeat); colors.push(shade.r, shade.g, shade.b);
      });
    };
    // Patterned strips get their own vertices per segment so colours stay crisp.
    const banded = typeof color === 'function', stride = banded ? 2 * m : m;
    c.set(banded ? 0 : color);
    for (let i = 0; i <= count; i++) {
      if (banded) { if (i === count) break; c.set(color(i)); row(i, c); row(i + 1, c); } else row(i, c);
      if (i < count) for (let j = 0; j < m - 1; j++) { const a = i * stride + j, b = a + m; ids.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); g.setIndex(ids); g.computeVertexNormals();
    if (banded) {   // share lighting across the split vertices
      const nm = g.attributes.normal, u = new T.Vector3(), v = new T.Vector3();
      for (let i = 0; i < count; i++) for (let j = 0; j < m; j++) {
        const a = i * stride + m + j, b = ((i + 1) % count) * stride + j;
        u.fromBufferAttribute(nm, a).add(v.fromBufferAttribute(nm, b)).normalize(); nm.setXYZ(a, u.x, u.y, u.z); nm.setXYZ(b, u.x, u.y, u.z);
      }
    }
    const mesh = new T.Mesh(g, glow ? new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide}) : new T.MeshStandardMaterial({vertexColors: true, map, roughness: rough, side: T.DoubleSide}));
    // Flat strips come after what stands on them, see surroundings in rooms.js.
    mesh.receiveShadow = true; mesh.castShadow = shadow; mesh.renderOrder = shadow ? 0 : 1; scene.add(mesh);
  }
  const {road, barrier} = look, texRand = random(course.day + 9);
  loft([[-ROAD, 0], [ROAD, 0]], 0xffffff, {map: tex(1024, 1024, (ctx, w, h) => road.draw(ctx, w, h, texRand), true), rough: road.rough});
  // Dashes down the middle, in thread, chalk or paint.
  const dash = road.stitched ? 4 : 8, gap = road.stitched ? 8 : 18;
  const banding = (a, b, y, on) => { for (let i = 0; i < count; i += gap) { const n = on; for (let j = 0; j < n; j++) { const p = at((i + j + .5) * step, (a + b) / 2); decals.push([matrixFlat(p, y + ground((i + j + .5) * step), b - a, step * 1.04), new T.Color(road.line)]); } } };
  function matrixFlat(p, y, w, d) { obj.position.set(p.x, y, p.z); obj.rotation.set(0, p.a, 0); obj.scale.set(w, .008, d); obj.updateMatrix(); return obj.matrix.clone(); }
  banding(-.06, .06, .006, dash);
  for (const s of [-1, 1]) {
    const strip = (a, b, y, c, o) => loft(s > 0 ? [[a, y], [b, y]] : [[-b, y], [-a, y]], c, o);
    strip(ROAD - .3, ROAD - .16, .012, road.edge, {glow: road.glow});
    if (road.stitched) strip(ROAD - .62, ROAD - .56, .01, i => Math.floor(i / 2) % 2 ? road.edge : 0x243a5e);
    strip(ROAD - .02, KERB, .02, i => Math.floor(i / 4) % 2 ? look.kerb[0] : look.kerb[1], {rough: .4, glow: road.glow});
    strip(KERB, WALL + .5, .004, look.slow, {rough: 1});
    // Close the sides so a crest reads as a solid ramp, except where the track passes underneath.
    loft([[s * (WALL + .5), .004], [s * (WALL + .5), 0, d => bridges.some(b => Math.abs(d - b.d) < b.half) ? ground(d) - .4 : -.05]], look.skirt);
    if (barrier.loft) {
      const r = barrier.loft, ringProfile = Array.from({length: 13}, (_, j) => { const a = j / 12 * TAU - PI / 2; return [s * (WALL + .2) + Math.cos(a) * r, Math.sin(a) * r + r]; });
      loft(ringProfile, 0xffffff, {map: tex(256, 256, barrier.draw, true), rough: barrier.rough, shadow: true, wrap: true, wobble: barrier.wobble, repeat: turns * 4});
    } else if (barrier.ribbon) {
      const map = tex(2048, 128, barrier.draw, true); map.center.set(.5, .5); map.rotation = PI / 2;
      loft([[s * (WALL + .12), 0], [s * (WALL + .06), barrier.ribbon * .5], [s * (WALL + .12), barrier.ribbon]], 0xffffff, {map, rough: barrier.rough, shadow: true, wrap: true, repeat: s * Math.round(length / 9)});
    } else {
      // Real objects laid nose to tail along the offset curve.
      let last = at(0, s * (WALL + .22)), lastY = 0, n = 0;
      for (let d = 0; d < length; d += .02) {
        const p = at(d, s * (WALL + .22)), y = ground(d);
        if (Math.hypot(p.x - last.x, p.z - last.z) < barrier.length) continue;
        const j = barrier.jitter ? (rand() - .5) * barrier.jitter : 0;
        put(barrier.items[Math.floor(n / (setting.id === 'playroom' ? 2 : 1)) % barrier.items.length], matrix((p.x + last.x) / 2, (y + lastY) / 2, (p.z + last.z) / 2, Math.atan2(p.x - last.x, p.z - last.z) + j * 2, -Math.atan2(y - lastY, barrier.length)), barrier.tint && pick(barrier.tint));
        last = p; lastY = y; n++;
      }
    }
  }
  // Suds, flour, crumbs or sawdust on the slow strip, split by area like the props above
  {
    const [mat, color, size, some] = look.bits, n = Math.round(some * spread), crumb = compact(new T.IcosahedronGeometry(1, 1)), paint = new T.MeshStandardMaterial({color, roughness: mat === 'gloss' ? .2 : 1}), areas = {};
    for (let i = 0; i < n; i++) {
      const d = rand() * length, p = at(d, (i % 2 ? 1 : -1) * (KERB + .1 + rand() ** .7 * (WALL - KERB - .15))), s = size * (.35 + rand() ** 2 * 1.1);
      obj.position.set(p.x, ground(d) + s * .15, p.z); obj.rotation.set(0, rand() * 6, 0); obj.scale.set(s * (.8 + rand() * .6), s * .6, s); obj.updateMatrix();
      (areas[Math.round(p.x / 18) + ' ' + Math.round(p.z / 18)] ??= []).push(obj.matrix.clone());
    }
    for (const list of Object.values(areas)) { const mesh = new T.InstancedMesh(crumb, paint, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.receiveShadow = true; scene.add(mesh); }
  }
  // Crests: arrows on the way up, and a striped lip on top of a jump.
  const ink = [look.kerb[0], 0xffffff];
  crests.forEach((crest, n) => {
    const foot = crest.d - crest.flat - crest.half, before = crests[n - 1], rows = before && foot - before.d - before.half < 5 ? 0 : 3;
    for (let i = 0; i < rows; i++) for (const s of [-1, 1]) for (let j = 0; j < 7; j++) {
      const d = foot - .8 - i * 1.5 - j * .13, p = at(d, s * (.12 + j * .24));
      decal(p.x, .018 + ground(d), p.z, .27, .42, road.line === 0xffffff ? 0xffe14d : road.line, p.a);
    }
    const wide = Math.round(ROAD * 4);
    if (!crest.flat) for (let i = 0; i < wide; i++) for (const s of [0, 1]) {
      const d = crest.d - .25 + s * .5, p = at(d, (i - (wide - 1) / 2) * .5);
      decal(p.x, .014 + ground(d), p.z, .5, .5, ink[(i + s) % 2], p.a);
    }
  });
  // A bridge is a board resting on two stacks of books.
  for (const b of bridges) {
    const span = 2 * WALL + 1, deck = at(b.d), top = ground(b.d), board = new T.Mesh(rbox(span - .1, .3, 2 * b.half + .6, .05, 1), new T.MeshStandardMaterial({color: look.skirt, roughness: .6}));
    board.position.set(deck.x, top - .23, deck.z); board.rotation.y = deck.a; board.castShadow = board.receiveShadow = true; scene.add(board);
    for (const s of [-1, 1]) { const p = at(b.d + s * (b.half + .95)); put('pier', matrix(p.x, 0, p.z, p.a)); }
  }
  // Grid, line and gate
  const checks = Math.round(ROAD / .15);
  for (let i = 0; i < checks; i++) for (let j = 0; j < 3; j++) decal((i - (checks - 1) / 2) * .3, .016, (j - 1) * .3, .3, .3, (i + j) % 2 ? 0xfafaf4 : 0x1b1d28);
  for (const o of [-1.5, 0, 1.5]) {
    const p = at(START_D + .85, o);
    decal(p.x, .014, p.z, 1.05, .06, road.edge, p.a);
    for (const s of [-1, 1]) decal(p.x + s * .5, .014, p.z - .25, .06, .5, road.edge, p.a);
  }
  const brand = tex(1024, 96, (ctx, w, h) => {
    ctx.fillStyle = look.accent; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff';
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) if ((i + j) % 2) { ctx.fillRect(i * 32, j * 32, 32, 32); ctx.fillRect(w - 192 + i * 32, j * 32, 32, 32); }
    ctx.textAlign = 'center'; ctx.font = 'italic 900 68px Arial'; ctx.fillText('APEX DRIFTERS', 512, 72, 600);
  });
  const post = look.post(new Model());
  for (const s of [-1, 1]) { const g = post.group(); g.position.set(s * (5.5 + extra), 0, 0); scene.add(g); }
  // A paper banner taped between the posts
  const banner = new T.Mesh(new T.PlaneGeometry(10.8 + 2 * extra, .85, 24, 1), new T.MeshStandardMaterial({map: brand, roughness: .8, side: T.FrontSide})), sag = banner.geometry.attributes.position;
  for (let i = 0; i < sag.count; i++) sag.setY(i, sag.getY(i) - .22 * (1 - (sag.getX(i) / (5.4 + extra)) ** 2));
  const reverse = banner.clone(); banner.position.set(0, 3.45, .01); reverse.position.set(0, 3.45, -.01); reverse.rotation.y = PI; banner.castShadow = true; scene.add(banner, reverse);

  // Chevron cards on the outside of each corner, turned to face the race camera.
  const facing = Math.atan2(BACK.x, BACK.z), boards = {1: [], '-1': []};
  for (const c of corners) if (c.turn > .9) for (let j = 0; j < 3; j++) {
    const p = at(c.from + (c.to - c.from) * (.3 + j * .22), -c.side * (WALL + 1.1));
    if (!clear(p.x, p.z, WALL + .5)) continue;
    const out = at(c.to).a, right = -Math.sin(out) * Math.cos(VIEW.turn) + Math.cos(out) * Math.sin(VIEW.turn);
    boards[right > 0 ? 1 : -1].push(p);
  }
  for (const dir of [1, -1]) if (boards[dir].length) {
    const map = tex(128, 96, (ctx, w, h) => {
      ctx.fillStyle = look.accent; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6); ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 17;
      for (const x of [40, 82]) { ctx.beginPath(); ctx.moveTo(x - dir * 14, 18); ctx.lineTo(x + dir * 18, 48); ctx.lineTo(x - dir * 14, 78); ctx.stroke(); }
    });
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1.3, .96, .06), new T.MeshStandardMaterial({map, roughness: .7}), boards[dir].length);
    boards[dir].forEach((p, i) => mesh.setMatrixAt(i, matrix(p.x, .44, p.z, facing, -.6)));
    mesh.castShadow = true; scene.add(mesh);
  }

  // Everything placed so far, so nothing lands on anything else.
  const taken = [...boards[1], ...boards[-1]].map(p => ({x: p.x, z: p.z, r: .9}));
  for (const t of things) { put(t.key, matrix(t.x, -.05, t.z, t.turn)); taken.push(t); }
  // What the day is named after stands behind the grid, where the title screen looks, and at a few places round the lap.
  const named = STARS[setting.words.find(w => course.name.startsWith(w + ' '))];
  if (named) {
    const [key, r0, h0, size] = named.star, stand = (d, sides, s, turn, spare = 0) => {
      const r = r0 * s, h = h0 * s;
      // As close to the track as it can be without hiding any of it.
      for (let out = 0; out < 9; out += .5) for (const along of [0, 2, -2, 4, -4, 6, -6]) for (const side of sides) {
        const p = at(d + along, side * (WALL + .7 + r + out));
        if (!open(p.x, p.z, h, WALL + .55 + r) || taken.some(t => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < (t.r + r) ** 2)) continue;
        put(key, matrix(p.x, -.05, p.z, turn, 0, s)); taken.push({x: p.x, z: p.z, r: r + spare});
        if (spare) for (const far of [2, 4.5]) taken.push({x: p.x + Math.sin(turn) * (r + far), z: p.z + Math.cos(turn) * (r + far), r: spare + .6});
        return true;
      }
    };
    // That camera is low: anything higher than this would lose its head, and anything close by would hide it.
    // Some tracks come back past the grid and only leave room for a small one.
    for (const s of [1, .7, .45]) if (stand(-10.5, [1], Math.min(size, 2.4 / h0) * s, .93, 1.6)) break;
    for (let i = 1; i < 5; i++) { const s = rand() < .5 ? 1 : -1; stand(length * (i - .1 + rand() * .2) / 5, [s, -s], size * (.8 + rand() * .2), facing + (rand() - .5) * .9); }
  }
  // The toys you are not driving wait beside the grid.
  const parking = [];
  for (const s of [1, -1]) for (let d = -1; d > -19 && parking.length < 3; d -= 1.7) {
    const p = at(d, s * (WALL + 2.2));
    if (clear(p.x, p.z, WALL + 1.2)) { parking.push({x: p.x, z: p.z, a: p.a + s * .95}); taken.push({x: p.x, z: p.z, r: 1.5}); }
  }
  // Peg dolls watch the busiest corners.
  const fans = [], shirts = [0xe8402f, 0xffc933, 0x3a86e0, 0x43a85f, 0x8a4df0, 0xff8fa8];
  for (const c of corners) for (let j = 0; j < 16; j++) {
    const line = Math.floor(rand() * 2), p = at(c.from + rand() * (c.to - c.from + 5) - 2, -c.side * (WALL + 1.15 + line * .55));
    if (open(p.x, p.z, .5, WALL + .8) && !taken.some(t => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < (t.r + .35) ** 2) && !fans.some(f => (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < .2)) fans.push({x: p.x, z: p.z, a: p.a + c.side * PI / 2, phase: rand() * TAU, pace: 5 + rand() * 4, color: pick(shirts)});
  }
  for (const f of fans) taken.push({x: f.x, z: f.z, r: .3});

  // Household clutter, biggest things first.
  const margin = look.table ? 11 : 24, hero = (x, z, r) => x > -1 && x < 9 + r && z > -3 - r && z < 9 + r;
  const spot = r => {
    if (rand() < .68) return at(rand() * length, (rand() < .5 ? -1 : 1) * (WALL + r + .5 + rand() ** 1.5 * 7));
    return {x: bounds.x0 - margin + rand() * (bounds.x1 - bounds.x0 + 2 * margin), z: bounds.z0 - margin + rand() * (bounds.z1 - bounds.z0 + 2 * margin)};
  };
  const edge = r => ({x0: bounds.x0 - margin - 2 + r, x1: bounds.x1 + margin + 2 - r, z0: bounds.z0 - margin - 2 + r, z1: bounds.z1 + margin + 2 - r});
  const scatter = (kinds, n, r, h, tries) => {
    const e = edge(r); let made = 0;
    for (let i = 0; i < n * tries && made < n; i++) {
      const {x, z} = spot(r);
      if (x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1 || hero(x, z, r) || taken.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + r) ** 2) || !open(x, z, h, WALL + .55 + r)) continue;
      put(kinds[made % kinds.length], matrix(x, -.05, z, rand() * TAU)); taken.push({x, z, r}); made++;
    }
  };
  const {big, bits: [bitKinds, bitCount, bitSize]} = CLUTTER[setting.id];
  for (const [kinds, n, r, h] of [...named?.more ?? [], ...big]) scatter(kinds, Math.round(n * spread), r, h, 30);
  scatter(bitKinds, Math.round(bitCount * spread), bitSize, .3, 6);

  for (const [key, list] of Object.entries(groups)) for (const {material, geometry} of prop(key.split(' ')[0]).build()) {
    const mesh = new T.InstancedMesh(geometry, material, list.length);
    list.forEach(([m, tint], i) => { mesh.setMatrixAt(i, m); if (tint !== undefined) mesh.setColorAt(i, new T.Color(tint)); });
    mesh.castShadow = !material.transparent && material !== MAT.glow; mesh.receiveShadow = !material.transparent; mesh.renderOrder = material.transparent ? 1 : 0; scene.add(mesh);
  }
  const flat = new T.InstancedMesh(paintBox, new T.MeshStandardMaterial({roughness: .7}), decals.length);
  decals.forEach(([m, c], i) => { flat.setMatrixAt(i, m); flat.setColorAt(i, c); }); flat.receiveShadow = true; scene.add(flat);

  const bodies = new T.InstancedMesh(pegBody(), new T.MeshStandardMaterial({roughness: .35}), Math.max(1, fans.length));
  const heads = new T.InstancedMesh(pegHead(), new T.MeshStandardMaterial({color: 0xe8bd8a, roughness: .5}), Math.max(1, fans.length));
  fans.forEach((f, i) => bodies.setColorAt(i, new T.Color(f.color)));
  bodies.count = heads.count = fans.length; bodies.castShadow = heads.castShadow = true; scene.add(bodies, heads);
  bodies.frustumCulled = heads.frustumCulled = false;
  function cheer(t, x, z) {
    fans.forEach((f, i) => {
      const near = clamp(1.6 - Math.hypot(f.x - x, f.z - z) / 14, .12, 1), y = Math.abs(Math.sin(t * f.pace + f.phase)) * .3 * near;
      obj.scale.set(1, 1, 1); obj.rotation.set(0, f.a, 0); obj.position.set(f.x, y, f.z); obj.updateMatrix(); bodies.setMatrixAt(i, obj.matrix);
      obj.position.y = .57 + y; obj.updateMatrix(); heads.setMatrixAt(i, obj.matrix);
    });
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  }
  cheer(0, 0, 0);
  return {cheer, parking};
}

// Apex markers: something small to clip, a target ring on the track, and a tumble when you hit it.
function makeMarkers(scene, course) {
  const model = marker(course.setting.id), ringShape = new T.RingGeometry(.62, .8, 32);
  return course.corners.map((c, i) => {
    const g = model.group(), spin = i * 2.1;
    const halo = new T.Mesh(ringShape, new T.MeshBasicMaterial({color: 0xffd23c, transparent: true, depthWrite: false}));
    const y = course.ground(c.d); halo.rotation.x = -PI / 2; halo.position.set(c.x, y + .05, c.z); halo.renderOrder = 2; scene.add(g, halo);
    const cone = {g, halo, c, v: null};
    cone.reset = () => { g.position.set(c.x, y, c.z); g.rotation.set(0, spin, 0); g.visible = true; cone.v = null; };
    cone.reset(); return cone;
  });
}

// One place with its track: everything that differs between today's course and the maps in the pack.
function buildStage(renderer, course) {
  const look = ROOMS[course.setting.id], scene = new T.Scene(), sun = new T.DirectionalLight(...look.sun); sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: .5, far: 90});
  sun.shadow.mapSize.setScalar(2048); sun.shadow.normalBias = .03; sun.shadow.bias = -.0004; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new T.HemisphereLight(look.fill[0], look.fill[1], look.fill[2] * .5));
  scene.background = new T.Color(look.wall); scene.fog = new T.FogExp2(new T.Color(look.sky), look.outdoor ? .003 : .0022);
  const mirror = reflections(renderer, look.sky); scene.environment = mirror.texture; scene.environmentIntensity = look.env * .6;
  // With the lights out, the car needs headlights.
  const beam = look.night && new T.SpotLight(0xffe9b8, 260, 34, .62, .7, 1.7);
  if (beam) scene.add(beam, beam.target);
  // Shared shapes come back by themselves if another stage still needs them.
  const free = () => {
    scene.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isMesh) o.material.map?.dispose(); });
    sun.dispose(); mirror.dispose(); scene.clear();
  };
  return {course, look, scene, sun, beam, free, land: layOut(scene, course, look), cones: makeMarkers(scene, course), marks: new DriftMarks(scene, course.day)};
}

export async function world(canvas, first) {
  // Building takes a while and holds up the page, so let the loader appear first. Timed too, because a tab in the background draws no frames.
  await new Promise(done => { requestAnimationFrame(() => setTimeout(done)); setTimeout(done, 200); });
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  // The camera, cars, ghost and particles move between stages.
  const actors = new T.Group(), cam = new T.PerspectiveCamera(40, 1, .1, 520), stages = new Map();
  let course, look, scene, sun, beam, land, cones, marks;
  actors.add(cam);
  const fx = new Particles(actors);

  // Every car is known by its look, a line of text from garage.js. Building one takes a moment, so the last few are kept.
  const built = new Map();
  function model(look) {
    const m = built.get(look) ?? makeCar(look);
    m.scale.setScalar(.58); built.delete(look); built.set(look, m);
    return m;
  }
  // Lets go of the ones that are not on the screen.
  function tidy() {
    if (built.size <= 24) return;
    const used = new Set(); actors.traverse(o => { if (o.isMesh) used.add(o.geometry); });
    for (const [look, m] of built) {
      if (built.size <= 16) break;
      let there = false; m.traverse(o => there ||= o.isMesh && used.has(o.geometry));
      if (!there) { m.traverse(o => o.geometry?.dispose()); built.delete(look); }
    }
  }
  // The car being driven, or watched. It stays the same object whatever it looks like, and the sounds are attached to it.
  const car = new Vehicle(); actors.add(car.container);
  // A few toys wait by the grid: one for each place there is to park.
  const parked = Array.from({length: 3}, () => { const g = new T.Group(); g.visible = false; actors.add(g); return g; });
  // One more car each time, so that no frame has to build them all.
  function park(looks) {
    const at = parked.findIndex((g, i) => g.look !== looks[i]);
    if (at >= 0) { const g = parked[at]; g.clear(); g.look = looks[at]; if (g.look) { const m = model(g.look).clone(); m.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(m); } }
    parked.forEach((g, i) => { const p = land.parking[i]; g.visible = !!(p && g.look); if (p) { g.position.set(p.x, -.04, p.z); g.rotation.y = p.a; } });
  }
  function makeGhost() {
    const g = new T.Group(); g.visible = false;
    const color = 0x6ff4ff, mat = new T.MeshStandardMaterial({color, emissive: color, emissiveIntensity: .18, roughness: .3, transparent: true, opacity: .6, depthWrite: false, side: T.DoubleSide}), meshes = [];
    // Lay down depth first, so only the outer skin shows and overlapping parts do not blend twice.
    const skin = new T.MeshBasicMaterial({colorWrite: false, transparent: true, side: T.DoubleSide});
    const dress = look => {
      g.clear(); g.add(model(look).clone()); meshes.length = 0; g.traverse(c => { if (c.isMesh) meshes.push(c); });
      for (const c of meshes) { const depth = c.clone(); depth.material = skin; depth.renderOrder = 3; c.material = mat; c.renderOrder = 4; c.castShadow = c.receiveShadow = depth.castShadow = depth.receiveShadow = false; c.parent.add(depth); }
    };
    actors.add(g); return {g, mat, dress};
  }
  const ghostCar = makeGhost();
  // Under a bridge the car shows through as a flat shape. The offset keeps it from painting over itself in the open.
  const hidden = new T.MeshBasicMaterial({color: 0x1d2340, transparent: true, depthFunc: T.GreaterDepth, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetUnits: -8000});
  const outline = new T.Group(); outline.visible = false; actors.add(outline);
  let worn = null;
  function wear(look) {
    worn = look; car.init(model(look));
    outline.clear(); outline.add(model(look).clone()); outline.traverse(o => { if (o.isMesh) { o.material = hidden; o.renderOrder = 5; o.castShadow = o.receiveShadow = false; } });
    tidy();
  }
  wear(START);
  const shade0 = new T.MeshBasicMaterial({map: tex(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 5, 32, 32, 31); g.addColorStop(0, '#0a1023c8'); g.addColorStop(1, '#10152300'); ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  }), transparent: true, depthWrite: false}), flat = new T.PlaneGeometry(1.35, 2);
  const makeShadow = () => { const m = new T.Mesh(flat, shade0.clone()); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; actors.add(m); return m; };
  const shadow = makeShadow();
  // The other players' cars in a multiplayer race. Made when they are first needed, then kept for the next race.
  // Each has paint of its own, so that one car can fade without the others.
  const others = [];
  function makeOther(look) {
    const vehicle = new Vehicle(), body = vehicle.init(model(look)), mats = new Map();
    body.traverse(o => { if (o.isMesh) { if (!mats.has(o.material)) mats.set(o.material, o.material.clone()); o.material = mats.get(o.material); } });
    actors.add(body);
    return {look, vehicle, body, mats: [...mats.values()], shadow: makeShadow(), smoke: 0};
  }
  // `cars` are Rivals from race.js, each with a `look`, and `faint` where cars pass through each other.
  function drawOthers(cars, dt, pos) {
    const free = new Set(others);
    for (const r of cars) {
      let o = [...free].find(o => o.look === r.look);
      if (!o) others.push(o = makeOther(r.look));
      free.delete(o); o.body.visible = o.shadow.visible = true;
      o.vehicle.pose(Math.min(dt, .05), r);
      const floor = course.ground((r.progress % course.length + course.length) % course.length);
      o.shadow.position.set(r.x, floor + .035, r.z); o.shadow.rotation.y = r.h; o.shadow.material.opacity = clamp(1 - (r.y - floor) * .6, .25, 1);
      const seen = r.faint ? clamp(Math.hypot(r.x - pos.x, r.z - pos.z) * .5 - .2, .3, 1) : 1;
      for (const m of o.mats) if (m.opacity !== seen) { if (m.transparent !== seen < 1) { m.transparent = seen < 1; m.needsUpdate = true; } m.opacity = seen; }
      if ((o.smoke += dt) < .03) continue;
      o.smoke = 0;
      const sin = Math.sin(r.h), cos = Math.cos(r.h);
      for (const s of [-1, 1]) {
        const x = r.x - sin * .36 + cos * .3 * s, z = r.z - cos * .36 - sin * .3 * s;
        if (o.vehicle.driftIntensity > .75) fx.add(x, r.y + .12, z, {color: '#dfe3f2', life: .7, from: .25, to: 1, alpha: .3, vy: .7, vx: r.vx * .12, vz: r.vz * .12});
        if (r.boost) fx.add(x - sin * .35, r.y + .24, z - cos * .35, {color: Math.random() < .5 ? '#ffb13d' : '#ff6a2a', life: .22, from: .34, to: .04, vx: r.vx * .45, vz: r.vz * .45, vy: .3});
      }
    }
    for (const o of free) {
      o.body.visible = o.shadow.visible = false;
      // Drivers change their cars between races, so only a few are kept in case they come back.
      if (others.length > 12) { others.splice(others.indexOf(o), 1); actors.remove(o.body, o.shadow); for (const m of o.mats) m.dispose(); o.shadow.material.dispose(); }
    }
  }
  const focus = new T.Vector3(), v3 = new T.Vector3();
  // Pictures of cars for the menus. One is taken at the start of a frame, in a corner that the frame then paints over.
  const studio = new T.Scene(), plinth = new T.Group(), lens = new T.PerspectiveCamera(24, 1.6, .1, 20), orders = [];
  studio.background = new T.Color(0x1b212b);
  { const key = new T.DirectionalLight(0xfff3df, 2.6), blob = new T.Mesh(new T.PlaneGeometry(1.5, 2.2), shade0); key.position.set(3, 5, 2); blob.rotation.x = -PI / 2; blob.position.y = .002; studio.add(key, new T.HemisphereLight(0xffffff, 0x8890a0, .9), plinth, blob); }
  lens.position.set(2.5, 1.55, 2.75); lens.lookAt(0, .41, -.02);
  const portrait = (look, turn = 0) => new Promise(done => orders.push({look, turn, done}));
  function shoot({look, turn, done}) {
    const ratio = renderer.getPixelRatio(), w = Math.min(400, canvas.width), h = Math.round(w / 1.6), print = document.createElement('canvas');
    plinth.clear(); plinth.add(model(look).clone()); plinth.rotation.y = turn; studio.environment = scene.environment; studio.environmentIntensity = .6;
    renderer.setViewport(0, 0, w / ratio, h / ratio); renderer.setScissor(0, 0, w / ratio, h / ratio); renderer.setScissorTest(true);
    renderer.render(studio, lens);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    print.width = w; print.height = h; print.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    plinth.clear(); done(print.toDataURL('image/webp', .85)); tidy();
  }

  let shake = 0, zoom = 0, puff = 0, wasRacing = false, kick = 0, sharp = true;

  function resize() {
    const full = Math.min(devicePixelRatio, innerWidth < 660 ? 1.5 : 1.75), ratio = sharp ? full : Math.min(full, Math.max(.7, full * .6));
    renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // Less to draw for slow devices: fewer pixels, and shadows with a quarter of the detail.
  function shade({sun: {shadow}}) {
    const size = sharp ? 2048 : 1024;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.setScalar(size); shadow.map?.dispose(); shadow.map = null;
  }
  function detail(full) { if (full === sharp) return; sharp = full; resize(); stages.forEach(shade); }

  // Shadows cover what the default view shows. A wider one needs them to reach further.
  function reach(fov) {
    const wide = Math.max(1, Math.tan(fov * PI / 360) / Math.tan(38 * PI / 360)), size = 26 * wide, box = sun.shadow.camera;
    if (box.right === size) return;
    Object.assign(box, {left: -size, right: size, top: size, bottom: -size}); box.updateProjectionMatrix(); sun.shadow.normalBias = .03 * wide;
  }

  // Build a course's stage the first time it is needed, then switch to it. Only today's stage and the last two maps are kept.
  function show(next) {
    if (next === course) return;
    const stage = stages.get(next) ?? buildStage(renderer, next);
    shade(stage); stages.delete(next); stages.set(next, stage);
    ({course, look, scene, sun, beam, land, cones, marks} = stage);
    scene.add(actors);
    const old = [...stages.keys()].filter(c => c !== first);
    if (old.length > 2) { stages.get(old[0]).free(); stages.delete(old[0]); }
  }
  show(first);

  // A multiplayer room can do without the apex markers.
  let marked = true;
  const stand = () => cones.forEach(c => { c.reset(); c.g.visible = marked; });
  function reset(markers = true) { marked = markers; stand(); fx.clear(); wasRacing = false; shake = kick = 0; for (const t of marks.trails) t.active = false; }
  // Physics events become things you can see.
  function event(e, run) {
    if (e.type === 'cone') {
      const c = cones[e.index]; c.v = {x: e.vx * .75 + (Math.random() - .5) * 3, y: 6 + Math.random() * 2, z: e.vz * .75 + (Math.random() - .5) * 3, spin: 9 + Math.random() * 8};
      fx.burst(c.c.x, .5, c.c.z, 16, 4, {color: '#ffd23c', life: .55, from: .2, to: .05, gravity: 9, vy: 3}, ['#ffd23c', '#ff7a1f', '#ffffff']); kick = .35;
    } else if (e.type === 'wall') {
      shake = Math.min(.55, .1 + e.force * .035);
      fx.burst(run.x + e.nx * .5, .4, run.z + e.nz * .5, 6 + e.force * 1.5 | 0, 5, {color: look.dust[0], life: .4, from: .16, to: .02, gravity: 14, vy: 3}, [look.dust[0], css(look.kerb[0]), css(look.kerb[1])]);
    } else if (e.type === 'boost') { fx.burst(run.x, .25, run.z, 12, 3.5, {color: TIERS[e.tier], life: .4, from: .3, to: .05, vy: 1.5}); }
    else if (e.type === 'land') { shake = Math.max(shake, .12); fx.burst(run.x, .1, run.z, 14, 3, {color: '#d8dbe6', life: .5, from: .3, to: .9, alpha: .5, vy: .6}); }
    else if (e.type === 'lap') stand();
    else if (e.type === 'bump') { shake = Math.max(shake, Math.min(.35, .05 + e.force * .03)); fx.burst(e.x, .4, e.z, 5 + e.force | 0, 4, {color: '#fff', life: .3, from: .13, to: .02, gravity: 12, vy: 2.5}, ['#ffffff', '#ffd23c']); }
    else if (e.type === 'finish') fx.burst(run.x, .6, run.z, 90, 8, {color: '#fff', life: 1.7, from: .26, to: .16, gravity: 7, vy: 8, drag: 1.2}, ['#ffd23c', '#ff5a43', '#4cc3ff', '#ffffff', '#d26bff']);
  }

  // `look` is the car, `ghostLook` the one that stands for the best lap and `parked` the ones by the grid, or nothing to leave those be.
  // `turn` is how far the car is turned on the spot in a menu, and `away` how much further off than usual the camera stands.
  // `aside` moves the picture over to make room for a menu, as shares of the width and the height.
  function draw({run, racing, moving, t, dt, fov, aside, shaky = true, ghost = null, cars: racers = [], look: mine = START, ghostLook = mine, parked: rest = null, turn = 0, away = 1}) {
    const portrait = innerWidth < 900 && innerHeight > innerWidth;
    if (cam.view?.enabled) cam.clearViewOffset();
    if (orders.length && !racing) shoot(orders.shift());
    // A new car drops on to its springs.
    if (worn !== mine) { wear(mine); if (!racing) car.bodyNode.position.y = .56; }
    if (rest) park(rest);
    car.pose(Math.min(dt, .05), run); if (!racing) car.container.rotation.y += turn;
    const pos = car.container.position;
    outline.visible = racing && course.bridges.some(b => Math.abs(run.d - b.under) < b.half + 3);
    if (outline.visible) { outline.position.copy(pos); outline.rotation.y = run.h; }
    const at = run.time * 20, from = racing && ghost?.frames[Math.floor(at)], to = racing && ghost?.frames[Math.floor(at) + 1];
    ghostCar.g.visible = !!(from && to);
    if (from && to) {
      if (ghostCar.look !== ghostLook) ghostCar.dress(ghostCar.look = ghostLook);
      const {g, mat} = ghostCar, u = at % 1;
      g.position.set(from[0] + (to[0] - from[0]) * u, .02 + from[3] + (to[3] - from[3]) * u, from[1] + (to[1] - from[1]) * u); g.rotation.y = from[2] + angle(to[2] - from[2]) * u;
      mat.opacity = clamp((g.position.distanceTo(pos) - .5) * .4, .06, .6);
    }

    drawOthers(racing ? racers : [], dt, pos);

    // Tyres
    puff += dt;
    if (racing && moving && puff > .016) {
      puff = 0;
      const sin = Math.sin(run.h), cos = Math.cos(run.h);
      for (const s of [-1, 1]) {
        const x = pos.x - sin * .36 + cos * .3 * s, z = pos.z - cos * .36 - sin * .3 * s;
        if (!run.air && run.grass && run.speed > 3) fx.add(x, .1, z, {color: look.dust[s > 0 ? 0 : 1], life: .5, from: .2, to: .6, alpha: .7, vy: 1.6, vx: (Math.random() - .5) * 2, vz: (Math.random() - .5) * 2, gravity: 4});
        else if (car.driftIntensity > .75) fx.add(x, run.y + .12, z, {color: '#dfe3f2', life: .9 + Math.random() * .5, from: .25, to: 1.25, alpha: Math.min(.5, car.driftIntensity * .26), vy: .7, vx: run.vx * .12, vz: run.vz * .12});
        if (run.drifting && run.tier) fx.add(x, run.y + .1, z, {color: TIERS[run.tier], life: .28, from: .2, to: .03, vy: 2.6, vx: (Math.random() - .5) * 4 - run.vx * .1, vz: (Math.random() - .5) * 4 - run.vz * .1, gravity: 9});
        if (run.boost) fx.add(x - sin * .35, run.y + .24, z - cos * .35, {color: Math.random() < .5 ? '#ffb13d' : '#ff6a2a', life: .22, from: .34, to: .04, vx: run.vx * .45, vz: run.vz * .45, vy: .3});
      }
    }
    fx.update(dt);
    cones.forEach((c, i) => {
      if (c.v) {
        c.v.y -= 17 * dt; c.g.position.x += c.v.x * dt; c.g.position.y += c.v.y * dt; c.g.position.z += c.v.z * dt;
        c.g.rotation.x += c.v.spin * dt; c.g.rotation.z += c.v.spin * .6 * dt;
        if (c.g.position.y < -1.5) { c.g.visible = false; c.v = null; }
      }
      const live = i >= run.next && !run.cones[i]; c.halo.visible = racing && live;
      const pulse = i === run.next ? 1 + .16 * Math.sin(t * 7) : 1; c.halo.scale.setScalar(pulse); c.halo.material.opacity = i === run.next ? .95 : .35;
    });

    shake = Math.max(0, shake - dt * 1.3); kick = Math.max(0, kick - dt * 1.6);
    if (racing) {
      const lead = Math.min(1, 6.5 / Math.max(.1, run.speed * .5)) * .5;
      v3.set(run.x + run.vx * lead, 0, run.z + run.vz * lead);
      if (!wasRacing) { focus.copy(v3); zoom = 0; }
      focus.lerp(v3, 1 - Math.exp(-dt * 3.2)); zoom += (run.speed / 17 - zoom) * (1 - Math.exp(-dt * 1.8));
      cam.fov = fov + (shaky ? kick * 3 : 0); reach(fov);
      const dist = (portrait ? 30 : 17.6) + zoom * 4.6, flat = dist * Math.cos(VIEW.tilt), j = () => shaky ? (Math.random() - .5) * shake : 0;
      const low = portrait ? 1.6 : .4;   // keep thumbs and HUD off the action
      cam.position.set(focus.x + BACK.x * (flat + low) + j(), dist * Math.sin(VIEW.tilt), focus.z + BACK.z * (flat + low) + j());
      cam.lookAt(focus.x + BACK.x * low + j() * .5, 0, focus.z + BACK.z * low + j() * .5);
      if (aside?.some(Boolean)) cam.setViewOffset(innerWidth, innerHeight, aside[0] * innerWidth, aside[1] * innerHeight, innerWidth, innerHeight);
    } else {
      const a = .93 + .042 * Math.sin(t * .27), dist = (portrait ? Math.max(4.7, 2.3 / cam.aspect) : Math.max(2.95, 5.8 / cam.aspect)) * away;
      cam.position.set(run.x + dist * Math.sin(a), portrait ? 1.28 : 1.05, run.z + dist * Math.cos(a));
      cam.fov = portrait ? 49 : 36; cam.lookAt(run.x, .34, run.z);
      const [x, y] = aside ?? [portrait ? 0 : -.212, -.016];
      cam.setViewOffset(innerWidth, innerHeight, x * innerWidth, y * innerHeight, innerWidth, innerHeight);
    }
    wasRacing = racing;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    fx.mat.uniforms.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * PI / 360));
    const eye = racing ? focus : pos;
    sun.target.position.set(eye.x, 0, eye.z); sun.position.set(eye.x + 17, 30, eye.z - 9);
    if (beam) {
      const sin = Math.sin(run.h), cos = Math.cos(run.h);
      beam.position.set(pos.x + sin * .5, pos.y + 1.5, pos.z + cos * .5); beam.target.position.set(pos.x + sin * 9, pos.y, pos.z + cos * 9);
    }
    shadow.position.set(pos.x, course.ground(run.d) + .035, pos.z); shadow.rotation.y = car.container.rotation.y;
    shadow.material.opacity = clamp(1 - (run.y - course.ground(run.d)) * .6, .25, 1);
    land.cheer(t, pos.x, pos.z);
    car.container.updateMatrixWorld(true);
    if (racing) marks.update(dt, car);
    renderer.render(scene, cam);
  }
  function project(x, y, z) { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; }
  return {draw, event, reset, show, detail, project, portrait, cam, car, info: renderer.info};
}

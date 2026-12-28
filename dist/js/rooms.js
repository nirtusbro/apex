// How each place looks: the surface, the improvised track, the light and the room behind it.
import * as T from 'three';
import {Model, MAT, PI, TAU, cyl, ball, ring, plane, disc, lathe, tube, rbox, tex, printed} from './shapes.js';
import {prop} from './props.js';
import {random} from './course.js';

const css = c => '#' + c.toString(16).padStart(6, '0');
// Fine random grain over a flat colour.
function grain(ctx, w, h, amount, r) {
  const d = ctx.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = (r() - .5) * amount; p[i] += v; p[i + 1] += v; p[i + 2] += v; }
  ctx.putImageData(d, 0, 0);
}
function blotches(ctx, w, h, n, color, r, lo = 10, hi = 60) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = lo + r() * (hi - lo);
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, s, s * (.4 + r() * .1), i, 0, TAU); ctx.fill(); }
  }
}
// Wooden boards running along y. The grain wraps so the texture tiles.
function boards(ctx, w, h, n, tones, r, gap = 3) {
  for (let i = 0; i < n; i++) {
    const x = i * w / n, bw = w / n;
    ctx.fillStyle = tones[i % tones.length]; ctx.fillRect(x, 0, bw, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, bw, h); ctx.clip();
    for (let j = 0; j < 26; j++) {
      const y0 = x + r() * bw, amp = 2 + r() * 9, ph = r() * TAU;
      ctx.strokeStyle = r() < .6 ? 'rgba(70,35,10,.13)' : 'rgba(255,235,200,.13)'; ctx.lineWidth = 1 + r() * 4;
      ctx.beginPath(); for (let y = 0; y <= h; y += 16) ctx.lineTo(y0 + Math.sin(y / h * TAU + ph) * amp + Math.sin(y / h * TAU * 2 + ph) * amp * .4, y); ctx.stroke();
    }
    ctx.restore();
    if (gap) { ctx.fillStyle = 'rgba(40,20,8,.55)'; ctx.fillRect(x, 0, gap, h); }
  }
}

// `size` is how many units one copy of the surface texture covers. Road textures cover six units, the width of the road.
export const ROOMS = {
  bathroom: {
    size: 9.6, rough: .22, floor: (ctx, w, h, r) => {
      ctx.fillStyle = '#c3d0d3'; ctx.fillRect(0, 0, w, h); const n = 4, s = w / n, g = 5, c = s * .2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = i * s, y = j * s; ctx.fillStyle = ['#f3f7f6', '#eef4f3', '#f8fbfa', '#e9f1f1'][Math.floor(r() * 4)];
        ctx.beginPath(); [[c, g], [s - c, g], [s - g, c], [s - g, s - c], [s - c, s - g], [c, s - g], [g, s - c], [g, c]].forEach(([a, b]) => ctx.lineTo(x + a, y + b)); ctx.fill();
        ctx.fillStyle = '#2f8f9d'; const q = c - g * 1.6;
        for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { ctx.beginPath(); ctx.moveTo(a, b - q); ctx.lineTo(a + q, b); ctx.lineTo(a, b + q); ctx.lineTo(a - q, b); ctx.fill(); }
      }
    },
    // A rubber bath mat with suction dimples
    road: {rough: .5, edge: 0xffffff, line: 0xffe14d, draw: (ctx, w, h) => {
      ctx.fillStyle = '#1c6f8c'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = (i + .5) * w / 12, y = (j + .5) * h / 12; ctx.fillStyle = '#165c76'; ctx.beginPath(); ctx.arc(x, y, 21, 0, TAU); ctx.fill(); ctx.fillStyle = '#2580a0'; ctx.beginPath(); ctx.arc(x + 2, y + 3, 15, 0, TAU); ctx.fill(); }
    }},
    kerb: [0xff7f9c, 0xffffff], slow: 0x9fdce8, bits: ['gloss', 0xffffff, .13, 2100], skirt: 0x1c6f8c,
    barrier: {loft: .27, colors: null, draw: (ctx, w, h) => { ['#f9fdff', '#19b3a6', '#f9fdff', '#f04a3e', '#f9fdff', '#19b3a6', '#f9fdff', '#f04a3e'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * w / 8, 0, w / 8 + 1, h); }); }, rough: .2, wobble: .035},
    post: m => m.add('gloss', rbox(.4, 3.4, .28, .13), 0xff7f9c, [0, 1.7, 0]).add('gloss', rbox(.24, .8, .2, .09), 0xffffff, [0, 3.7, 0]).add('satin', rbox(.42, 1, .42, .06), 0xffffff, [0, 4.4, .12]).add('satin', rbox(.3, .92, .44, .05), 0x3a86e0, [0, 4.4, .14]),
    sky: '#cfe6ea', sun: [0xfff6e6, 2.5], fill: [0xe6f6ff, 0x9fb8bd, 1.15], env: .6, dust: ['#ffffff', '#e8f8ff'], accent: '#1c6f8c', wall: '#cfe6ea',
  },
  kitchen: {
    size: 11, rough: .3, floor: (ctx, w, h, r) => {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#87b8a6' : '#f4eddc'; ctx.fillRect(i * w / 2, j * h / 2, w / 2, h / 2); }
      blotches(ctx, w, h, 70, 'rgba(255,255,255,.09)', r, 8, 50); blotches(ctx, w, h, 50, 'rgba(60,50,30,.045)', r, 8, 60);
      ctx.fillStyle = 'rgba(70,64,52,.5)'; for (const v of [0, w / 2]) { ctx.fillRect(v, 0, 4, h); ctx.fillRect(0, v, w, 4); }
    },
    // Orange snap-together toy track
    road: {rough: .3, edge: 0xffe9d0, line: 0xffffff, joints: true, draw: (ctx, w, h) => {
      ctx.fillStyle = '#e65a10'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#d95009'; for (const x of [.24, .5, .76]) ctx.fillRect(w * x - 12, 0, 24, h);
      ctx.fillStyle = '#b8480a'; ctx.fillRect(0, 0, w, 7); ctx.fillStyle = '#ff8b42'; ctx.fillRect(0, 7, w, 5);
      ctx.fillStyle = '#d2560e'; for (const x of [.37, .63]) { ctx.beginPath(); ctx.roundRect(w * x - 45, -60, 90, 150, 26); ctx.fill(); }
    }},
    kerb: [0x2f6fc0, 0xfff6e2], slow: 0xf6f0e2, bits: ['matte', 0xfffaf0, .16, 1700], skirt: 0xcf5710,
    barrier: {items: ['penne'], length: 1.17, tint: [0xf3cf6d, 0xedc258, 0xf7d980]},
    post: m => m.add('satin', cyl(.2, .24, 3.3, 14), 0xd9a566, [0, 1.65, 0]).add('satin', ball(.72, 20), 0xd9a566, [0, 4.1, 0], [0, 0, 0], [.95, 1.25, .28]),
    sky: '#f3dfb9', sun: [0xffeed2, 2.7], fill: [0xfff3df, 0xb59a78, 1.1], env: .55, dust: ['#fffaf0', '#f1e6cf'], accent: '#c9481c', wall: '#f0d9a8',
  },
  dining: {
    table: true, size: 6.4, rough: .9, floor: (ctx, w, h, r) => {
      ctx.fillStyle = '#fbf6ee'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(200,30,34,.62)'; const n = 4, s = w / n / 2;
      for (let i = 0; i < n; i++) { ctx.fillRect(i * 2 * s, 0, s, h); ctx.fillRect(0, i * 2 * s, w, s); }
      ctx.globalAlpha = .05; ctx.fillStyle = '#000'; for (let i = 0; i < w; i += 4) { ctx.fillRect(i, 0, 1.5, h); ctx.fillRect(0, i, w, 1.5); } ctx.globalAlpha = 1; grain(ctx, w, h, 9, r);
    },
    // A long table runner, hemmed with stitching
    road: {rough: .95, edge: 0xe9c46a, line: 0xf5ead2, stitched: true, draw: (ctx, w, h, r) => {
      ctx.fillStyle = '#243a5e'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(255,255,255,.05)'; ctx.lineWidth = 3;
      for (let i = -h; i < w; i += 16) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke(); } grain(ctx, w, h, 12, r);
    }},
    kerb: [0xe9c46a, 0x243a5e], slow: 0xe9d2a6, bits: ['matte', 0xc98f4e, .11, 1900], skirt: 0x243a5e,
    barrier: {items: ['sugar'], length: .62, tint: [0xffffff, 0xf7f3ea, 0xffffff], jitter: .12},
    post: m => m.add('metal', cyl(.75, .85, .2, 24), 0xf0c25a, [0, .1, 0]).add('metal', cyl(.12, .16, 1.5, 14), 0xf0c25a, [0, .9, 0]).add('metal', cyl(.42, .3, .25, 20), 0xf0c25a, [0, 1.7, 0]).add('satin', cyl(.24, .25, 2.6, 18), 0xfff6e2, [0, 3.1, 0]).add('glow', ball(.13, 12), 0xffc04a, [0, 4.72, 0], [0, 0, 0], [1, 1.9, 1]),
    sky: '#e2cbb0', sun: [0xffe2b8, 2.7], fill: [0xffecd2, 0x9c7b66, 1.1], env: .55, dust: ['#e6c48f', '#c98f4e'], accent: '#243a5e', wall: '#5d8a86',
  },
  desk: {
    table: true, size: 26, rough: .42, floor: (ctx, w, h, r) => { boards(ctx, w, h, 5, ['#c98f55', '#c08549', '#d09a60', '#c48a50'], r, 2); },
    // Drawn in felt tip on a roll of paper
    road: {rough: .9, edge: 0x2f5fd0, line: 0xe8402f, drawn: true, draw: (ctx, w, h, r) => {
      ctx.fillStyle = '#f7f6ef'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = 'rgba(90,150,215,.32)'; ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(i * w / 16, 0); ctx.lineTo(i * w / 16, h); ctx.moveTo(0, i * h / 16); ctx.lineTo(w, i * h / 16); ctx.stroke(); } grain(ctx, w, h, 7, r);
    }},
    kerb: [0x2f5fd0, 0xf7f6ef], slow: 0xe7dccb, bits: ['matte', 0xff9db0, .1, 1700], skirt: 0xf0eee4,
    barrier: {items: ['pencil:0xffc933', 'pencil:0xe8402f', 'pencil:0x3a86e0', 'pencil:0x43a85f'], length: 3.14},
    post: m => m.add('gloss', cyl(.24, .24, 3.8, 6), 0xffc933, [0, 1.9, 0]).add('satin', cyl(.05, .24, .7, 6), 0xf0cd9a, [0, 4.15, 0]).add('satin', cyl(.01, .07, .22, 6), 0x23252d, [0, 4.55, 0]).add('satin', rbox(.95, .5, .95, .1), 0xff8fa8, [0, .25, 0]),
    sky: '#dfe5ea', sun: [0xfff2dc, 2.6], fill: [0xeaf2ff, 0x9c7d5c, 1.1], env: .55, dust: ['#ffb7c4', '#e7dccb'], accent: '#2f5fd0', wall: '#8fa9bd',
  },
  playroom: {
    size: 12, rough: 1, floor: (ctx, w, h, r) => {
      ctx.fillStyle = '#7fb4d9'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 26000; i++) { const x = r() * w, y = r() * h, a = r() * TAU, v = r(); ctx.strokeStyle = v < .5 ? 'rgba(40,90,140,.2)' : 'rgba(225,244,255,.22)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); ctx.stroke(); }
    },
    // Printed play mat
    road: {rough: .8, edge: 0xffffff, line: 0xffd23c, draw: (ctx, w, h, r) => { ctx.fillStyle = '#4b5164'; ctx.fillRect(0, 0, w, h); blotches(ctx, w, h, 40, 'rgba(255,255,255,.022)', r, 20, 90); grain(ctx, w, h, 13, r); }},
    kerb: [0xe8402f, 0xffffff], slow: 0x8fd08a, bits: ['matte', 0x6bbd68, .13, 2300], skirt: 0x4b5164,
    barrier: {items: ['brick:0xe8402f', 'brick:0xffc933', 'brick:0x3a86e0', 'brick:0x43a85f', 'brick:0xfafaf6'], length: 1.42},
    post: m => { [0xe8402f, 0xffc933, 0x3a86e0, 0x43a85f].forEach((c, i) => { m.add('gloss', rbox(1, .95, 1, .06), c, [0, .48 + i * .96, 0]); }); for (const x of [-.24, .24]) for (const z of [-.24, .24]) m.add('gloss', cyl(.17, .17, .16, 14), 0x43a85f, [x, 3.9, z]); return m; },
    sky: '#ffe9c4', sun: [0xfff1d6, 2.7], fill: [0xfff6e6, 0x7f9fb8, 1.15], env: .5, dust: ['#8fd08a', '#b9e6b4'], accent: '#e8402f', wall: '#ffdf9e',
  },
  workbench: {
    table: true, size: 24, rough: .75, floor: (ctx, w, h, r) => {
      boards(ctx, w, h, 6, ['#a9835a', '#9c774f', '#b48d62', '#a27c53'], r, 6);
      for (let i = 0; i < 26; i++) { ctx.fillStyle = ['#3a86e0', '#e8402f', '#fafaf6', '#43a85f'][i % 4]; ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(r() * w, r() * h, 2 + r() * 8, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .28; ctx.strokeStyle = '#3f2c1a'; for (let i = 0; i < 30; i++) { const x = r() * w, y = r() * h, a = r() * TAU, l = 20 + r() * 90; ctx.lineWidth = 1 + r() * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); } ctx.globalAlpha = 1;
    },
    // Sandpaper
    road: {rough: 1, edge: 0xffc51f, line: 0xffc51f, draw: (ctx, w, h, r) => { ctx.fillStyle = '#50535c'; ctx.fillRect(0, 0, w, h); grain(ctx, w, h, 62, r); }},
    kerb: [0xffc51f, 0x20222a], slow: 0xe2bd85, bits: ['matte', 0xefd09c, .12, 2300], skirt: 0x3f4149,
    barrier: {ribbon: .5, draw: (ctx, w, h) => {
      ctx.fillStyle = '#ffd02e'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#1c1d22'; ctx.font = '900 62px Arial'; ctx.textAlign = 'center';
      for (let i = 0; i < 60; i++) ctx.fillRect(i * w / 60, 0, 3, i % 10 ? i % 5 ? 26 : 42 : 128);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i ? '#1c1d22' : '#d8301f'; ctx.fillText(i * 10 + 10, (i + .55) * w / 6, 106); }
    }, rough: .35},
    post: m => m.add('gloss', lathe([[0, 0], [.42, 0], [.5, .3], [.5, 1.3], [.34, 1.7], [.42, 1.9], [.2, 2.1], [0, 2.1]], 8, .4), 0xe8402f).add('metal', cyl(.13, .13, 2.3, 12), 0xe6e9ef, [0, 3.2, 0]).add('metal', rbox(.36, .5, .08, .02, 1), 0xe6e9ef, [0, 4.5, 0]),
    sky: '#c9c0b2', sun: [0xfff0d4, 2.6], fill: [0xf2efe8, 0x7c6650, 1.1], env: .65, dust: ['#efd09c', '#d9ad70'], accent: '#20222a', wall: '#8d949c',
  },
  patio: {
    size: 22, rough: .92, outdoor: true, floor: (ctx, w, h, r) => {
      ctx.fillStyle = '#7f9159'; ctx.fillRect(0, 0, w, h); blotches(ctx, w, h, 300, 'rgba(70,95,45,.35)', r, 3, 12);
      const row = (y, hh, cuts) => cuts.forEach((c, i) => { const x0 = c * w + 7, x1 = (cuts[i + 1] ?? 1) * w - 7; ctx.fillStyle = ['#d3c7b2', '#c9bca6', '#dbd0bd', '#c4b9a8'][Math.floor(r() * 4)]; ctx.beginPath(); ctx.roundRect(x0, y * h + 7, x1 - x0, hh * h - 14, 13); ctx.fill(); });
      row(0, .3, [0, .36, .7]); row(.3, .36, [0, .22, .62]); row(.66, .34, [0, .45, .78]);
      blotches(ctx, w, h, 60, 'rgba(110,95,70,.07)', r, 14, 60); grain(ctx, w, h, 26, r);
    },
    // Pavement chalk
    road: {rough: 1, edge: 0xffffff, line: 0xffe48a, chalk: true, draw: (ctx, w, h, r) => {
      ctx.fillStyle = '#8872b0'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 120; ctx.strokeStyle = r() < .55 ? 'rgba(196,178,226,.16)' : 'rgba(92,74,128,.13)'; ctx.lineWidth = 2 + r() * 5; for (const d of [-h, 0, h]) { ctx.beginPath(); ctx.moveTo(x, y + d); ctx.lineTo(x + l * .5, y + d + l); ctx.stroke(); } } grain(ctx, w, h, 34, r);
    }},
    kerb: [0xff9a5c, 0xfff7e2], slow: 0x7fa04e, bits: ['matte', 0x6f9a3e, .16, 2300], skirt: 0xc4b9a8,
    barrier: {loft: .24, draw: (ctx, w, h) => { ctx.fillStyle = '#2f9e4c'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#ffd23c'; ctx.fillRect(w * .46, 0, w * .09, h); ctx.fillRect(w * .2, 0, w * .04, h); ctx.fillRect(w * .77, 0, w * .04, h); ctx.fillStyle = 'rgba(0,40,10,.18)'; for (let i = 0; i < 24; i++) ctx.fillRect(0, i * h / 24, w, h / 60); }, rough: .35},
    post: m => m.add('matte', lathe([[0, 0], [.6, 0], [.8, 1.1], [.92, 1.1], [.92, 1.4], [0, 1.4]], 24), 0xc8663c).add('satin', cyl(.1, .1, 3.4, 10), 0xd9b25a, [0, 2.9, 0]).add('satin', ball(.2, 12), 0xe8402f, [0, 4.6, 0]),
    sky: '#cdeaf7', sun: [0xfff0cf, 3.1], fill: [0xdff1ff, 0x8f9a6a, 1.25], env: .5, dust: ['#a9b978', '#c4b9a8'], accent: '#2f7d43', wall: '#7cc4ea',
  },
  // Practice only
  attic: {
    size: 26, rough: .85, floor: (ctx, w, h, r) => { boards(ctx, w, h, 5, ['#8f877c', '#867d72', '#989084', '#8a8277'], r, 7); blotches(ctx, w, h, 60, 'rgba(235,230,220,.05)', r, 20, 90); },
    // Flattened cardboard boxes, with the ridges showing through
    road: {rough: .95, edge: 0xfaf6ea, line: 0xfaf6ea, draw: (ctx, w, h, r) => {
      ctx.fillStyle = '#b5813f'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 64; i++) { ctx.fillStyle = i % 2 ? 'rgba(80,45,10,.13)' : 'rgba(255,225,170,.09)'; ctx.fillRect(0, i * h / 64, w, h / 64); }
      ctx.fillStyle = 'rgba(70,40,10,.4)'; ctx.fillRect(0, 0, w, 5); blotches(ctx, w, h, 24, 'rgba(70,40,10,.05)', r, 20, 90); grain(ctx, w, h, 16, r);
    }},
    kerb: [0xe0318c, 0xfaf6ea], slow: 0xbdb6ab, bits: ['matte', 0xdcd6cb, .13, 2100], skirt: 0x94682f,
    // Washing line
    barrier: {loft: .25, draw: (ctx, w, h) => {
      ctx.fillStyle = '#f4f0e4'; ctx.fillRect(0, 0, w, h);
      for (let i = -4; i < 4; i++) for (const [shift, color, wide] of [[0, '#2a78c4', 26], [.5, 'rgba(90,80,60,.35)', 7]]) { ctx.strokeStyle = color; ctx.lineWidth = wide; const x = (i + shift) * w / 4; ctx.beginPath(); ctx.moveTo(x - 20, -20); ctx.lineTo(x + w + 20, h + 20); ctx.stroke(); }
    }, rough: .8},
    post: m => { [0x2a78c4, 0xffc933, 0xe0318c, 0x43a85f].forEach((c, i) => m.add('satin', cyl(.62, .62, .14, 24), 0xd9a566, [0, .07 + i * 1.05, 0]).add('satin', cyl(.62, .62, .14, 24), 0xd9a566, [0, .97 + i * 1.05, 0]).add('satin', cyl(.5, .5, .8, 24), c, [0, .52 + i * 1.05, 0])); return m; },
    sky: '#eadfcb', sun: [0xffe9c2, 2.8], fill: [0xf6eede, 0x8a7a66, 1.1], env: .5, dust: ['#dcd6cb', '#bdb6ab'], accent: '#2a5f8f', wall: '#a98a63',
  },
};

// --- The room itself. Only the title screen looks up far enough to see it. ---
const WALL_H = 62;
function walls(scene, b, m, base, map, tile, rough = .8) {
  const w = b.x1 - b.x0 + 2 * m, d = b.z1 - b.z0 + 2 * m, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  for (const [x, z, len, ry] of [[cx, b.z0 - m, w, 0], [cx, b.z1 + m, w, PI], [b.x0 - m, cz, d, PI / 2], [b.x1 + m, cz, d, -PI / 2]]) {
    const g = plane(len, WALL_H), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / tile, uv.getY(i) * WALL_H / tile);
    // Single sided, so the race camera can look in from behind.
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({map, roughness: rough})); mesh.position.set(x, base + WALL_H / 2, z); mesh.rotation.y = ry; scene.add(mesh);
  }
  return {cx, cz, w, d, west: b.x0 - m, north: b.z0 - m, east: b.x1 + m, south: b.z1 + m};
}
function skirting(m, r, base, color, h = 2.6) {
  m.add('satin', new T.BoxGeometry(r.w, h, .5), color, [r.cx, base + h / 2, r.north + .25]).add('satin', new T.BoxGeometry(.5, h, r.d), color, [r.west + .25, base + h / 2, r.cz]);
}
// Repeat something along the two walls the title camera faces.
function alongWalls(r, step, fn) {
  for (let x = r.west + step / 2 + 14; x < r.east; x += step) fn(x, r.north, 0, Math.round(x));
  for (let z = r.north + step / 2 + 14; z < r.south; z += step) fn(r.west, z, PI / 2, Math.round(z) + 7);
}
const wallpaper = (size, draw) => tex(size, size, draw, true);
const bright = 0xfff6da;
function windowPane(m, x, y, z, ry, w = 26, h = 26, view = 0xdff3ff) {
  const c = Math.cos(ry), s = Math.sin(ry), at = (u, v, o) => [x + u * c + o * s, y + v, z - u * s + o * c];
  m.add('glow', plane(w, h), view, at(0, 0, .2), [0, ry, 0]);
  for (const u of [-w / 2, 0, w / 2]) m.add('satin', new T.BoxGeometry(1.2, h + 1.2, 1), 0xffffff, at(u, 0, .4), [0, ry, 0]);
  for (const v of [-h / 2, 0, h / 2]) m.add('satin', new T.BoxGeometry(w + 1.2, 1.2, 1), 0xffffff, at(0, v, .4), [0, ry, 0]);
}
function placeProp(scene, key, x, y, z, ry = 0, s = 1) { const g = prop(key).group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g); }

const BACKDROPS = {
  bathroom(scene, b) {
    const r = walls(scene, b, 30, 0, wallpaper(256, (ctx, w) => { ctx.fillStyle = '#d9e6e8'; ctx.fillRect(0, 0, w, w); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = (i + j) % 5 ? '#8fd0d6' : '#7cc3cb'; ctx.fillRect(((i + (j % 2) / 2) % 2) * w / 2 + 3, j * w / 4 + 3, w / 2 - 6, w / 4 - 6); if (j % 2 && i) ctx.fillRect(-w / 4 + 3, j * w / 4 + 3, w / 2 - 6, w / 4 - 6); } }), 9, .25), m = new Model();
    skirting(m, r, 0, 0xffffff);
    // Bath, toilet, basin, bin
    m.add('gloss', rbox(17, 13, 44, 3, 3), 0xffffff, [r.west + 9, 7.5, r.cz - 8]).add('gloss', rbox(18.5, 1.6, 46, .8), 0xffffff, [r.west + 9, 14, r.cz - 8]).add('metal', tube([[r.west + 9, 14, r.cz + 12], [r.west + 9, 19, r.cz + 12], [r.west + 9, 19, r.cz + 8]], .6), 0xffffff);
    const tx = Math.min(-26, r.cx - 12); m.add('gloss', lathe([[3, 0], [3.4, .6], [2.8, 4], [4.6, 8], [4.8, 9], [0, 9]], 30), 0xffffff, [tx, 0, r.north + 11], [0, 0, 0], [1, 1, 1.25]).add('gloss', rbox(10, 1, 11.5, .5), 0xf4f7f8, [tx, 9.4, r.north + 11]).add('gloss', rbox(10, 9.5, 4.4, .8), 0xffffff, [tx, 13.5, r.north + 3.4]);
    m.add('gloss', cyl(1.8, 2.6, 17, 24), 0xffffff, [tx + 24, 8.5, r.north + 5]).add('gloss', rbox(15, 3.4, 11, 1.4, 3), 0xffffff, [tx + 24, 18, r.north + 6]);
    m.add('metal', cyl(3, 2.8, 7.5, 28), 0xffffff, [tx - 11, 3.75, r.north + 6]); windowPane(m, tx + 24, 38, r.north, 0, 20, 16);
    scene.add(m.group());
  },
  kitchen(scene, b) {
    const r = walls(scene, b, 30, 0, wallpaper(128, (ctx, w) => { ctx.fillStyle = '#f7ecd2'; ctx.fillRect(0, 0, w, w); ctx.strokeStyle = '#e3d3ae'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, w, w); }), 6, .35), m = new Model(), front = 0x3f7f86;
    alongWalls(r, 13.4, (x, z, ry, n) => {
      const c = Math.cos(ry), s = Math.sin(ry), at = (u, y, o) => [x + u * c + o * s, y, z - u * s + o * c], turn = [0, ry, 0], oven = ((n % 5) + 5) % 5 === 1, drawers = ((n % 3) + 3) % 3 === 0;
      m.add('matte', new T.BoxGeometry(13.4, 2.4, 11), 0x26282e, at(0, 1.2, 5.5), turn).add('satin', new T.BoxGeometry(13.4, 17, 12.4), oven ? 0xd8dbe0 : 0x35696f, at(0, 10.9, 6.2), turn).add('gloss', new T.BoxGeometry(13.6, 1, 14), 0xe9dcc4, at(0, 19.9, 7), turn);
      if (oven) m.add('gloss', rbox(11.4, 9.4, .3, .4), 0x14161c, at(0, 9, 12.5), turn).add('metal', rbox(11, .6, .6, .3), 0xffffff, at(0, 15, 13.1), turn).add('glow', plane(8, 4), 0xffa64d, at(0, 9, 12.7), turn);
      else if (drawers) for (const y of [5.4, 10.9, 16.4]) m.add('satin', rbox(12.8, 5.1, .7, .25), front, at(0, y, 12.6), turn).add('metal', rbox(5, .5, .6, .25), 0xffffff, at(0, y + 1, 13.3), turn);
      else m.add('satin', rbox(12.8, 16.4, .7, .25), front, at(0, 10.9, 12.6), turn).add('metal', rbox(.5, 4.4, .6, .25), 0xffffff, at(n % 2 ? 5 : -5, 14.5, 13.3), turn);
    });
    windowPane(m, Math.min(-22, r.cx), 42, r.north, 0, 30, 22);
    for (const [x, z] of [[r.west + 27, r.north + 24], [r.west + 27, r.north + 46]]) m.add('satin', cyl(.8, .6, 17, 14), 0xc98f55, [x, 8.5, z]);
    scene.add(m.group());
  },
  dining(scene, b) {
    const base = -17, r = walls(scene, b, 60, base, wallpaper(256, (ctx, w) => { ctx.fillStyle = '#5f8f8a'; ctx.fillRect(0, 0, w, w); ctx.fillStyle = '#6c9c96'; for (let i = 0; i < 4; i++) ctx.fillRect(i * w / 4, 0, w / 8, w); }), 16), m = new Model();
    m.add('satin', new T.BoxGeometry(r.w, 17, .8), 0xf2ead9, [r.cx, base + 8.5, r.north + .4]).add('satin', new T.BoxGeometry(.8, 17, r.d), 0xf2ead9, [r.west + .4, base + 8.5, r.cz]);
    m.add('satin', new T.BoxGeometry(r.w, .9, 1.6), 0xffffff, [r.cx, base + 17, r.north + .8]).add('satin', new T.BoxGeometry(1.6, .9, r.d), 0xffffff, [r.west + .8, base + 17, r.cz]);
    windowPane(m, r.cx - 30, base + 36, r.north, 0, 26, 30, bright); windowPane(m, r.west, base + 36, r.cz - 20, PI / 2, 26, 30, bright);
    for (const [x, z, ry, c] of [[r.cx + 12, r.north, 0, 0xe8a13a], [r.west, r.cz + 18, PI / 2, 0xc9503f]]) m.add('satin', rbox(17, 13, 1, .3), 0x5a3826, [x, base + 35, z], [0, ry, 0]).add('satin', plane(14, 10), c, [x + Math.sin(ry) * .7, base + 35, z + Math.cos(ry) * .7], [0, ry, 0]);
    chairs(m, b, base, 0x7a4a2c); scene.add(m.group());
  },
  desk(scene, b) {
    const base = -17, r = walls(scene, b, 34, base, wallpaper(64, (ctx, w) => { ctx.fillStyle = '#9db6c8'; ctx.fillRect(0, 0, w, w); }), 20), m = new Model();
    // Monitor, lamp, and a shelf of books above the desk
    const x = Math.min(-14, (b.x0 + b.x1) / 2), z = b.z0 - 9;
    m.add('satin', rbox(9, .5, 5.5, .2), 0x2a2d36, [x, .25, z]).add('satin', rbox(2, 5, .8, .3), 0x2a2d36, [x, 2.6, z - 1]).add('satin', rbox(25, 14.5, .9, .4), 0x1b1d24, [x, 11.5, z - .6]).add('glow', plane(23.6, 13.1), 0x4a8fe0, [x, 11.5, z - .1]).add('glow', plane(9, 6), 0xf4f7ff, [x - 5, 12.5, z - .05]).add('glow', plane(8, 4.5), 0xffd66b, [x + 6, 10, z - .05]);
    m.add('gloss', cyl(3, 3.2, .7, 30), 0xe8402f, [b.x0 - 7, .35, b.z0 + 6]).add('metal', cyl(.3, .3, 14, 12), 0xffffff, [b.x0 - 7, 7, b.z0 + 6], [.25, 0, 0]).add('metal', cyl(.3, .3, 11, 12), 0xffffff, [b.x0 - 3.2, 16.4, b.z0 + 8.4], [.1, 0, -1]).add('gloss', cyl(1.3, 3.6, 4.6, 28, true), 0xe8402f, [b.x0 + 1.8, 17.6, b.z0 + 9], [0, 0, .5]).add('glow', ball(1.5), 0xfff0c0, [b.x0 + 2.6, 16.2, b.z0 + 9]);
    const colors = [0xe8402f, 0xffc933, 0x3a86e0, 0x43a85f, 0xf6f0df, 0x8a4df0, 0xff9320], rand = random(5);
    for (const [y, alongX] of [[24, true], [26, false]]) {
      const len = alongX ? r.w : r.d; m.add('satin', new T.BoxGeometry(alongX ? len : 6, .8, alongX ? 6 : len), 0xd9a566, alongX ? [r.cx, y, r.north + 3] : [r.west + 3, y, r.cz]);
      for (let p = -len / 2 + 2; p < len / 2 - 2;) { const w = .8 + rand() * 1.3, h = 4.5 + rand() * 2.4; if (rand() < .9) m.add('satin', new T.BoxGeometry(alongX ? w : 4.4, h, alongX ? 4.4 : w), colors[Math.floor(rand() * 7)], alongX ? [r.cx + p, y + .4 + h / 2, r.north + 3] : [r.west + 3, y + .4 + h / 2, r.cz + p]); p += w + .06; }
    }
    chairs(m, b, base, 0x3b4a6b, 1); scene.add(m.group());
  },
  playroom(scene, b) {
    const r = walls(scene, b, 32, 0, wallpaper(256, (ctx, w) => { ctx.fillStyle = '#ffe2a8'; ctx.fillRect(0, 0, w, w); for (const [x, y, c] of [[64, 64, '#ff9f7a'], [192, 128, '#7cc4ea'], [64, 192, '#8fd08a'], [192, 10, '#ffffff']]) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, q = i % 2 ? 9 : 21; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.fill(); } }), 17), m = new Model();
    skirting(m, r, 0, 0xffffff, 3);
    const x = Math.min(-24, r.cx - 10), colors = [0xe8402f, 0xffc933, 0x3a86e0, 0x43a85f];
    // Cube shelves, toy chest and a bed
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) m.add('satin', rbox(9.6, 9.6, 9, .3), 0xffffff, [x + i * 9.8 - 10, 4.8 + j * 9.7, r.north + 5]).add('matte', rbox(8, 7.6, 1, .5), colors[(i + j * 2) % 4], [x + i * 9.8 - 10, 4.6 + j * 9.7, r.north + 9.6]);
    m.add('gloss', rbox(11, 9, 20, .8), 0xe8402f, [r.west + 8, 4.5, r.cz - 24]).add('gloss', rbox(12, 1.6, 21, .7), 0xffc933, [r.west + 8, 9.6, r.cz - 24]);
    m.add('satin', rbox(22, 3, 42, .8), 0xd9a566, [r.west + 13, 6, r.cz + 12]).add('matte', rbox(21, 5, 41, 2, 3), 0x7cc7e8, [r.west + 13, 9.6, r.cz + 12]).add('satin', rbox(22, 17, 2, .8), 0xd9a566, [r.west + 13, 8.5, r.cz - 9.5]);
    windowPane(m, x + 34, 34, r.north, 0, 24, 22); scene.add(m.group());
    placeProp(scene, 'teddy', x - 6, 19.4, r.north + 5, .2, 2); placeProp(scene, 'ball', r.west + 20, 0, r.north + 16, 0, 2.4); placeProp(scene, 'brickTall:1', x + 18, 19.4, r.north + 5, .3, 1.8);
  },
  workbench(scene, b) {
    const base = -20, r = walls(scene, b, 32, base, wallpaper(128, (ctx, w) => { ctx.fillStyle = '#c9a877'; ctx.fillRect(0, 0, w, w); ctx.fillStyle = '#6b5232'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc((i + .5) * 32, (j + .5) * 32, 4.5, 0, TAU); ctx.fill(); } }), 6), m = new Model();
    scene.add(m.group());
    // Tools hung on the pegboard
    const kinds = ['hammer', 'spanner', 'screwdriver:0x3a86e0', 'pliers:0xe8402f', 'screwdriver:0xffc933', 'spanner', 'brush:0x43a85f'];
    let i = 0; alongWalls(r, 9, (x, z, ry) => { for (const y of [13, 25]) { const g = prop(kinds[i++ % 7]).group(); g.rotation.order = 'YXZ'; g.rotation.set(PI / 2, ry, 0); g.scale.setScalar(1.5); g.position.set(x + Math.sin(ry) * .4, y, z + Math.cos(ry) * .4); scene.add(g); } });
    const s = new Model(); s.add('satin', new T.BoxGeometry(r.w, .9, 8), 0x8a6a45, [r.cx, 3.4, r.north + 4]).add('satin', new T.BoxGeometry(8, .9, r.d), 0x8a6a45, [r.west + 4, 3.4, r.cz]); scene.add(s.group());
    const tins = ['paint:0x3a86e0', 'paint:0xe8402f', 'paint:0x43a85f', 'paint:0xffc933']; i = 0;
    alongWalls(r, 5.4, (x, z, ry, n) => { if (n % 4) placeProp(scene, tins[i++ % 4], x + Math.sin(ry) * 4, 3.85, z + Math.cos(ry) * 4, i); });
  },
  patio(scene, b) {
    const m = new Model(), rand = random(9), x0 = b.x0 - 34, x1 = b.x1 + 34, z0 = b.z0 - 34, z1 = b.z1 + 34, lawn = 0x6fae45;
    // Lawn, fence and hedges past the paving
    for (const [x, z, w, d] of [[(x0 + x1) / 2, z0 - 60, 500, 120], [x0 - 60, 0, 120, 500], [(x0 + x1) / 2, z1 + 60, 500, 120], [x1 + 60, 0, 120, 500]]) m.add('matte', new T.BoxGeometry(w, .8, d), lawn, [x, .3, z]);
    const fence = (x, z, turn) => m.add('matte', rbox(6.6, 36, .9, .3, 1), rand() < .5 ? 0xb98a58 : 0xad7d4c, [x, 18 + rand() * 1.2, z], [0, turn, 0]);
    for (let x = x0 - 40; x < x1 + 40; x += 7) fence(x, z0 - 44, 0); for (let z = z0 - 40; z < z1 + 40; z += 7) fence(x0 - 44, z, PI / 2);
    const bush = (x, z) => { const s = 5 + rand() * 6; for (let i = 0; i < 5; i++) m.add('matte', ball(s * (.6 + rand() * .4), 9), [0x4c9440, 0x3f8238, 0x5da64c][i % 3], [x + (rand() - .5) * s * 1.6, s * (.5 + rand() * .5), z + (rand() - .5) * s]); };
    for (let x = x0 - 30; x < x1 + 30; x += 11) bush(x, z0 - 34 + rand() * 6); for (let z = z0 - 20; z < z1 + 30; z += 11) bush(x0 - 34 + rand() * 6, z);
    for (let i = 0; i < 900; i++) { const near = rand() < .5, x = near ? x0 - rand() * 14 : x0 + rand() * (x1 - x0), z = near ? z0 + rand() * (z1 - z0) : z0 - rand() * 14; m.add('matte', new T.ConeGeometry(.16, 1.6 + rand() * 1.4, 4), [0x7dbd4e, 0x5f9c3a, 0x8fcb5c][i % 3], [x, 1.2, z], [(rand() - .5) * .5, rand() * 6, (rand() - .5) * .5]); }
    const g = m.group(); g.traverse(o => o.castShadow = false); scene.add(g);
  },
  attic(scene, b) {
    const r = walls(scene, b, 32, 0, wallpaper(256, (ctx, w) => { boards(ctx, w, w, 4, ['#a8845a', '#9f7b52', '#b08c62', '#a5815a'], random(3), 5); }), 18), m = new Model();
    // Rafters, a round window and boxes nobody has opened in years
    alongWalls(r, 22, (x, z, ry) => m.add('satin', new T.BoxGeometry(2.4, WALL_H, 2.4), 0x6f4e30, [x + Math.sin(ry) * 1.2, WALL_H / 2, z + Math.cos(ry) * 1.2], [0, ry, 0]));
    m.add('satin', new T.BoxGeometry(r.w, 2.6, 3), 0x6f4e30, [r.cx, 33, r.north + 1.5]).add('satin', new T.BoxGeometry(3, 2.6, r.d), 0x6f4e30, [r.west + 1.5, 33, r.cz]);
    const x = Math.min(-22, r.cx); m.add('glow', disc(8, 36), bright, [x, 20, r.north + 3.2]).add('satin', ring(8.2, .8, 40), 0xfaf6ea, [x, 20, r.north + 3.2]).add('satin', new T.BoxGeometry(16, .7, .7), 0xfaf6ea, [x, 20, r.north + 3.3]).add('satin', new T.BoxGeometry(.7, 16, .7), 0xfaf6ea, [x, 20, r.north + 3.3]);
    m.add('satin', rbox(24, 11, 13, .8), 0x35606b, [r.west + 10, 5.5, r.cz + 6], [0, PI / 2, 0]).add('satin', rbox(24.6, 3, 13.6, 1.2), 0x2d525c, [r.west + 10, 12, r.cz + 6], [0, PI / 2, 0]);
    for (const s of [-7, 7]) m.add('metal', rbox(.4, 3.4, 1.8, .15), 0xe6c46a, [r.west + 17, 10.6, r.cz + 6 + s]);
    scene.add(m.group());
    alongWalls(r, 13, (x, z, ry, n) => { const i = ((n % 5) + 5) % 5; if (i > 2) return; const px = x + Math.sin(ry) * 9, pz = z + Math.cos(ry) * 9; placeProp(scene, 'carton', px, 0, pz, ry + i * .2, 2); if (i) placeProp(scene, 'carton', px, 7.4, pz, ry - .25, 1.5); });
  },
};
function chairs(m, b, base, color, only = 0) {
  const seats = []; let n = 0;
  for (let x = b.x0 + 8; x < b.x1; x += 26) seats.push([x, b.z0 - 21, 0]);
  for (let z = b.z0 + 8; z < b.z1; z += 26) seats.push([b.x0 - 21, z, PI / 2]);
  for (const [x, z, ry] of seats) {
    if (only && n++ >= only) break;
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, y, o) => [x + u * c + o * s, base + y, z - u * s + o * c], turn = [0, ry, 0];
    m.add('satin', rbox(11, 1, 10.5, .4), color, at(0, 10.5, 0), turn);
    for (const u of [-4.6, 4.6]) m.add('satin', rbox(1, 23, 1, .4), color, at(u, 11.5, -4.6), turn).add('satin', rbox(1, 10, 1, .4), color, at(u, 5, 4.6), turn);
    for (const y of [15, 18.6, 22.2]) m.add('satin', rbox(9.6, 2, .6, .3), color, at(0, y, -4.6), turn);
  }
}

// The surface under the track, a tabletop or a floor, and the room around it.
export function surroundings(scene, id, bounds) {
  const look = ROOMS[id], r = random(77), map = tex(1024, 1024, (ctx, w, h) => look.floor(ctx, w, h, r), true);
  map.anisotropy = 16;
  const mat = new T.MeshStandardMaterial({map, roughness: look.rough});
  const top = (w, d, x, z, y, material, size) => {
    const g = plane(w, d), uv = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x) / size, (p.getY(i) - z) / size);
    const mesh = new T.Mesh(g, material); mesh.rotation.x = -PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true; scene.add(mesh);
  };
  const w = bounds.x1 - bounds.x0, d = bounds.z1 - bounds.z0, x = (bounds.x0 + bounds.x1) / 2, z = (bounds.z0 + bounds.z1) / 2;
  if (look.table) {
    const edge = 14, W = w + edge * 2, D = d + edge * 2, base = id === 'workbench' ? -20 : -17;
    top(W, D, x, z, -.05, mat, look.size);
    const m = new Model(), rim = {dining: 0xf7efe4, desk: 0xb67c45, workbench: 0x8a6a45}[id], deep = id === 'dining' ? 4.5 : 1.6;
    for (const s of [-1, 1]) m.add('satin', new T.BoxGeometry(W + .6, deep, .3), rim, [x, -.08 - deep / 2, z + s * (D / 2 + .13)]).add('satin', new T.BoxGeometry(.3, deep, D + .6), rim, [x + s * (W / 2 + .13), -.08 - deep / 2, z]);
    scene.add(m.group());
    const planks = tex(512, 512, (ctx, a, b) => boards(ctx, a, b, 4, id === 'workbench' ? ['#8b8d90', '#87898c'] : ['#8a5c3a', '#7d5232', '#93643f'], r, 4), true);
    top(700, 700, 0, 0, base, new T.MeshStandardMaterial({map: planks, roughness: .6}), 26);
  } else top(700, 700, 0, 0, -.05, mat, look.size);
  BACKDROPS[id](scene, bounds);
}

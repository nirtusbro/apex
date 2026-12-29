// The daily circuit: generated from the UTC day alone, so everyone races the same track.
// The map pack in maps.js builds its fixed tracks from the same parts.
import {settingOf} from './settings.js';
export const dayKey = (now = Date.now()) => Math.floor(now / 86400000);
// Daily #1 was the day the game launched. The archive goes back that far.
export const LAUNCH = dayKey(Date.UTC(2026, 11, 28));
export const roundNumber = day => day - LAUNCH + 1;
export function random(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));

// Cross-section, measured from the centre line. Track, kerb, slow strip, barrier.
export const ROAD = 3, KERB = 3.55, WALL = 4.7;
export const START_D = -1.6;            // the grid slot sits just behind the line
const CELL = 20, MIN_R = 6, MAX_R = 21;
export const JUMP = {height: .95, half: 4.6};

export const METRES = .045;            // one unit is 4.5 cm: the cars are toys
const LAST = ['Dash','Loop','Rally','Sprint','Run','Bend','Derby','Scramble','Circuit','Speedway'];

// Grow a blob of grid cells. Its outline is always one closed loop that never crosses
// itself, and naturally contains straights, hairpins and chicanes.
function outline(r, target) {
  const cells = new Set(['0,0']), has = (x, y) => cells.has(x + ',' + y);
  const near = [[1,0],[0,1],[-1,0],[0,-1]];
  let perimeter = 4;
  for (let guard = 0; perimeter < target && guard < 400; guard++) {
    const list = [...cells], [cx, cy] = list[Math.floor(r() * list.length)].split(',').map(Number);
    const [dx, dy] = near[Math.floor(r() * 4)], x = cx + dx, y = cy + dy;
    if (has(x, y)) continue;
    const touching = near.filter(([a, b]) => has(x + a, y + b)).length;
    if (touching > 1 && (touching > 2 || r() < .6)) continue;
    // No cells that only meet at a corner: the road would pinch.
    let pinch = false;
    for (const a of [-1, 1]) for (const b of [-1, 1])
      if (has(x + a, y + b) && !has(x + a, y) && !has(x, y + b)) pinch = true;
    if (pinch) continue;
    if (touching === 2 && ((has(x - 1, y) && has(x + 1, y)) || (has(x, y - 1) && has(x, y + 1)))) continue;
    cells.add(x + ',' + y); perimeter += 4 - 2 * touching;
  }
  const next = new Map();
  for (const key of cells) {
    const [x, y] = key.split(',').map(Number);
    if (!has(x, y - 1)) next.set(x + ',' + y, [x + 1, y]);
    if (!has(x + 1, y)) next.set((x + 1) + ',' + y, [x + 1, y + 1]);
    if (!has(x, y + 1)) next.set((x + 1) + ',' + (y + 1), [x, y + 1]);
    if (!has(x - 1, y)) next.set(x + ',' + (y + 1), [x, y]);
  }
  const loop = [], first = [...next.keys()][0];
  let at = first;
  do { const p = next.get(at); loop.push(p); at = p.join(','); } while (at !== first && loop.length < 200);
  return loop.length === next.size ? loop : null;
}

// Headings, turn angles and leg lengths for a closed loop of corner points.
export function measure(corners) {
  const n = corners.length;
  corners.forEach((p, i) => {
    const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n];
    p.in = Math.atan2(p.x - a.x, p.z - a.z); p.out = Math.atan2(b.x - p.x, b.z - p.z);
    p.turn = angle(p.out - p.in); p.leg = Math.hypot(b.x - p.x, b.z - p.z);
    p.tan = Math.tan(Math.abs(p.turn) / 2);
  });
  return corners;
}

function layout(r, size) {
  let loop = outline(r, size.grow + 2 * Math.floor(r() * 4));
  if (!loop) return null;
  if (r() < .5) loop.reverse();
  const n0 = loop.length, corners = [];
  loop.forEach((p, i) => {
    const a = loop[(i + n0 - 1) % n0], b = loop[(i + 1) % n0];
    const straight = (p[0] - a[0]) * (b[1] - p[1]) === (p[1] - a[1]) * (b[0] - p[0]);
    const wobble = straight ? 0 : 3.6;
    let x = p[0] * CELL + (r() * 2 - 1) * wobble, z = p[1] * CELL + (r() * 2 - 1) * wobble;
    if (straight) {
      // Occasionally bend a long straight into a fast kink.
      if (r() > .3) return;
      const push = (r() < .5 ? -1 : 1) * (3 + r() * 3);
      if (a[0] === b[0]) x += push; else z += push;
    }
    corners.push({x, z});
  });
  const n = corners.length, at = i => corners[(i + n) % n];
  measure(corners);
  for (const p of corners) p.r = Math.abs(p.turn) < .5 ? 11 : MIN_R;
  const room = i => Math.min(at(i - 1).leg - at(i - 1).r * at(i - 1).tan, at(i).leg - at(i + 1).r * at(i + 1).tan) - .6;
  for (let i = 0; i < n; i++) if (corners[i].r * corners[i].tan > room(i)) return null;
  // Open some corners into sweepers and leave others tight.
  // A plain shuffle: sorting with a random comparator gives a different track in each browser.
  const order = corners.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const i of order) {
    const p = corners[i], max = Math.min(MAX_R, room(i) / p.tan);
    p.r += Math.max(0, max - p.r) * (r() < .5 ? r() * .2 : .4 + r() * .6);
  }
  return corners;
}

export function trace(corners) {
  // Straights and exact arcs, resampled at an even step.
  const n = corners.length, parts = [];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % n], cut = p.r * p.tan, len = p.leg - cut - q.r * q.tan;
    parts.push({x: p.x - Math.sin(p.in) * cut, z: p.z - Math.cos(p.in) * cut, a: p.in, k: Math.sign(p.turn) / p.r, len: Math.abs(p.turn) * p.r, corner: p});
    parts.push({x: p.x + Math.sin(p.out) * cut, z: p.z + Math.cos(p.out) * cut, a: p.out, k: 0, len});
  });
  return parts;
}

// Begin `lead` along the straight at index `home`, heading +z from the origin. `place` moves other points along with the track.
export function begin(parts, home, lead) {
  const s = parts[home], c0 = Math.cos(s.a), s0 = Math.sin(s.a);
  const ox = s.x + s0 * lead, oz = s.z + c0 * lead;
  const place = (x, z) => { const dx = x - ox, dz = z - oz; return {x: dx * c0 - dz * s0, z: dx * s0 + dz * c0}; };
  parts = [{...s, x: ox, z: oz, len: s.len - lead}, ...parts.slice(home + 1), ...parts.slice(0, home), {...s, len: lead}];
  let length = 0;
  for (const p of parts) { Object.assign(p, place(p.x, p.z)); p.a = angle(p.a - s.a); p.d = length; length += p.len; }
  return {parts, length, place, spin: s.a};
}

export function sample(parts, length) {
  const count = Math.round(length * 2 / 4) * 4, step = length / count, path = [];
  for (let i = 0, j = 0; i < count; i++) {
    const d = i * step;
    while (j < parts.length - 1 && parts[j + 1].d <= d) j++;
    const p = parts[j], t = d - p.d, a = p.a + p.k * t;
    path.push(p.k
      ? {x: p.x + (Math.cos(p.a) - Math.cos(a)) / p.k, z: p.z + (Math.sin(a) - Math.sin(p.a)) / p.k, a: angle(a), k: p.k}
      : {x: p.x + Math.sin(a) * t, z: p.z + Math.cos(a) * t, a: angle(a), k: 0});
  }
  return {path, step};
}

// Turns a laid-out loop into a course. `crests` are humps in the road: {d, height, half, flat}, where `half` is the length of
// each slope and `flat` half the length of the top. `extra` widens the road by that much on each side.
// `bridges` are places where the road passes over itself: {d, under, half}.
export function finish({day, name, setting, parts, length, path, step, crests = [], extra = 0, bridges = []}) {
  const count = path.length, road = ROAD + extra, kerb = KERB + extra, wall = WALL + extra;
  // Offsets are positive to the driver's right.
  function at(d, offset = 0) {
    const f = ((d / step) % count + count) % count, i = Math.floor(f), t = f - i;
    const u = path[i], v = path[(i + 1) % count], a = u.a + angle(v.a - u.a) * t;
    return {x: u.x + t * (v.x - u.x) - offset * Math.cos(a), z: u.z + t * (v.z - u.z) + offset * Math.sin(a), a, k: u.k + (v.k - u.k) * t};
  }
  const corners = parts.filter(p => p.k && Math.abs(p.corner.turn) > .55).map(p => {
    const side = -Math.sign(p.k), d = p.d + p.len * .52, cone = at(d, side * (road - .3));
    return {d, from: p.d, to: p.d + p.len, side, r: 1 / Math.abs(p.k), turn: Math.abs(p.corner.turn), x: cone.x, z: cone.z};
  });
  function ground(d) {
    let y = 0;
    for (const c of crests) {
      const u = Math.max(0, Math.abs(d - c.d) - c.flat) / c.half;
      if (u < 1) y += c.height * .5 * (1 + Math.cos(Math.PI * u));
    }
    return y;
  }
  return {day, name, setting, path, at, ground, crests, bridges, extra, road, kerb, wall, corners, turns: corners.length, step, length};
}

// How far the outline grows, the length range and the number of turns. The length ranges must not meet:
// that is what keeps the attic track out of the daily rotation.
export const DAILY = {grow: 14, length: [265, 360], turns: [7, 11]};
export const LONG = {grow: 28, length: [520, 640], turns: [13, 17]};

// The name of a day's track, without laying it out.
export const trackName = (day, setting = settingOf(day)) => setting.words[Math.floor(day / 7) % setting.words.length] + ' ' + LAST[Math.floor(random(day * 1987)() * LAST.length)];

// `setting` only changes where the track is laid out, never its shape.
export function generate(day, setting = settingOf(day), size = DAILY) {
  const r = random(day * 1987), name = trackName(day, setting);
  r();   // the name goes by the first number, and the track by the rest
  for (;;) {
    const shape = layout(r, size);
    if (!shape) continue;
    const loose = trace(shape), straights = loose.filter(p => !p.k).sort((a, b) => b.len - a.len);
    if (straights[0].len < 22 || straights[1].len < 17) continue;
    const turns = shape.filter(p => Math.abs(p.turn) > .55);
    if (turns.length < size.turns[0] || turns.length > size.turns[1]) continue;
    if (!turns.some(p => p.r > 9)) continue;

    // Begin part way down the longest straight.
    const {parts, length} = begin(loose, loose.indexOf(straights[0]), Math.min(12, straights[0].len * .45));
    if (length < size.length[0] || length > size.length[1]) continue;
    const {path, step} = sample(parts, length), count = path.length;
    let clear = true;
    const gap = (2 * WALL + 1.6) ** 2, apart = Math.round(23 / step);
    for (let i = 0; clear && i < count; i += 3)
      for (let j = i + apart; j < Math.min(count, count + i - apart); j += 3)
        if ((path[i].x - path[j].x) ** 2 + (path[i].z - path[j].z) ** 2 < gap) { clear = false; break; }
    if (!clear) continue;
    // One crest on the longest straight away from the grid, if there is room to land.
    const run = parts.slice(1, -1).filter(p => !p.k).sort((a, b) => b.len - a.len)[0];
    const crests = run.len > 16.5 ? [{d: run.d + run.len * .42, flat: 0, ...JUMP}] : [];
    return finish({day, name, setting, parts, length, path, step, crests});
  }
}

export function fmt(ms) {
  if (ms == null) return 'DNF';
  return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + String(ms % 1000).padStart(3, '0');
}
export const gapText = ms => (ms > 0 ? '+' : ms < 0 ? '−' : '±') + (Math.abs(ms) / 1000).toFixed(2);
export function bestOf(runs) {
  const valid = runs.map(r => r.ms).filter(Number.isFinite);
  return valid.length ? Math.min(...valid) : null;
}
// The daily challenge is five minutes on the day's track. The clock runs while a ranked lap is being driven,
// and a lap begun before it runs out may be finished.
// `runs` holds the day's ranked laps: {id, ms, cones, t}. `t` is the seconds of clock the lap used, and `ms` its time if it was finished.
export const SESSION = 300;
// Days from before the clock have laps with no `t`. Those count for as long as they took.
export const usedOf = runs => runs.reduce((sum, r) => sum + (Number.isFinite(r.t) ? r.t : Number.isFinite(r.ms) ? r.ms / 1000 : 0), 0);
export const leftOf = runs => Math.max(0, SESSION - usedOf(runs));
// Time on the session clock, as 4:07. A started second shows until it is over.
export const clockText = seconds => { const s = Math.ceil(Math.max(0, seconds) - 1e-6); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export function reserve(runs, id) {
  if (!leftOf(runs)) return null;
  return runs.concat({id, ms: null, t: 0});
}
export const MEDALS = [
  {id: 'apex', label: 'Apex', icon: '🏆', color: '#c58bff'},
  {id: 'gold', label: 'Gold', icon: '🥇', color: '#ffd23c'},
  {id: 'silver', label: 'Silver', icon: '🥈', color: '#d5deea'},
  {id: 'bronze', label: 'Bronze', icon: '🥉', color: '#e8955a'}];
// Index into MEDALS, or -1. Times run fastest to slowest.
export const medalFor = (ms, times) => ms == null ? -1 : times.findIndex(t => ms <= t);
export function shareText(course, runs, times, url) {
  const best = bestOf(runs), icon = best === null ? '❌' : MEDALS[medalFor(best, times)]?.icon ?? '🏁';
  return 'Apex Drifters #' + roundNumber(course.day) + ' ' + icon + ' ' + fmt(best) + '\n' + url;
}

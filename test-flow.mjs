// Drives the production game loop with deterministic input. No GPU or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as course from './dist/js/course.js';
import * as physics from './dist/js/physics.js';
import * as bot from './dist/js/bot.js';
import * as settings from './dist/js/settings.js';
import {mapPack} from './dist/js/maps.js';
let saved = new Map(), clipboard, drawn = null, now = Date.UTC(2026, 11, 28, 12);
// Each launch looks for the same fast laps, so find them once.
const laps = new Map();
function* search(c) { if (!laps.has(c.day)) laps.set(c.day, yield* bot.search(c, {tries: 24})); return laps.get(c.day); }
const settle = () => new Promise(r => setImmediate(r));
async function launch() {
  const dom = {}, events = {}, timers = [];
  function element() { return {style: {setProperty() {}}, classList: {add() {}, remove() {}}, dataset: {}, children: [], offsetWidth: 0,
    setAttribute(k, v) { this[k] = v; }, append(item) { this.children.push(item); }, remove() {}, focus() {}, querySelector: () => null,
    showModal() { this.open = true; }, close() { this.open = false; }, scrollWidth: 510}; }
  const document = {querySelector: s => dom[s] ??= element(), body: element(), createElement: element, querySelectorAll: () => [], addEventListener() {}};
  const game = {draw(o) { drawn?.push({x: o.run.x, z: o.run.z, speed: o.run.speed}); this.fov = o.fov; this.racing = o.racing; }, event() {}, reset() {}, show(c) { this.course = c; }, project: () => [0, 0]};
  let frame, t = 0;
  const context = vm.createContext({...course, ...physics, ...bot, search, mapPack, ...settings, console, document, window: {}, innerWidth: 1280, innerHeight: 730, matchMedia: () => ({matches: false}),
    navigator: {share() { throw Error('Sharing must not open the share sheet'); }, clipboard: {writeText: s => clipboard = s}}, location: {origin: 'https://example.com', hostname: 'example.com', pathname: '/', protocol: 'https:', hash: '#day=20815&beat=40000'},
    localStorage: {removeItem: k => saved.delete(k), getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v)}, performance: {now: () => t},
    URLSearchParams, addEventListener: (k, f) => events[k] = f, setInterval() {}, setTimeout: f => timers.push(f), requestAnimationFrame: fn => frame = fn,
    Date: class extends Date { static now() { return now; } }, dayKey: () => course.dayKey(now), world: () => Promise.resolve(game)});
  vm.runInContext(readFileSync('dist/js/main.js', 'utf8').replace(/^import .*$/gm, ''), context);
  await settle();
  const pump = () => { for (let i = 0; i < 9000 && timers.length; i++) { t += 8; timers.shift()(); } };
  pump();   // medal search
  const get = expr => vm.runInContext(expr, context);
  return {dom, get, pump, key: (code, extra) => events.keydown({code, preventDefault() {}, ...extra}), up: code => events.keyup({code}),
    advance(seconds, dt = 1 / 60, each) { for (let i = 0; i < Math.round(seconds / dt); i++) { each?.(); frame(t += dt * 1000); } }};
}
// Finish a lap by steering the live run with the pace bot.
function drive(a) {
  const memo = {}, plan = {wide: 1.4, apex: 2.8, exit: 1.4, look: .38, gain: 1.5, damp: .2, pace: 4.1, brake: .4, drift: false, early: 0, release: .4};
  a.key('KeyW');
  a.advance(60, 1 / 60, () => {
    if (a.get('state') !== 'driving') return;
    const run = a.get('run'), i = bot.decide(run, plan, run.next, memo);
    for (const [on, code] of [[i.x < -.3, 'KeyA'], [i.x > .3, 'KeyD'], [i.z > 0, 'KeyW'], [i.z < 0, 'KeyS']]) if (on) a.key(code); else a.up(code);
  });
}

let a = await launch();
assert.equal(a.dom['#start'].disabled, false); assert.ok(a.get('tracks.race.pace.length') === 4);
// Every map opens from the menu, on its own track, with medal times and a ghost to race.
const openMap = id => { a.dom['#pack'].onclick(); assert.ok(a.get('modal.open')); a.dom['#map-' + id].onclick(); a.pump(); };
for (const id of a.get('maps.map(m=>m.id)')) {
  openMap(id); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('modal.open'), false); assert.equal(a.get('mode'), id);
  assert.equal(a.get('course.id===mode&&course===tracks[mode].course&&game.course===course&&run.course===course'), true);
  assert.ok(a.get('track.pace.length===4&&track.pace[0].frames.length>200&&rivals[1].label==="Bronze"'));
  assert.equal(a.get('Math.abs(track.pace[0].ms-course.pace*1040)<=100'), true);
  a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.ok(a.get('modal.open'), 'Escape on the grid goes back to the map menu');
}
assert.equal(new Set(a.get('maps.map(m=>tracks[m.id].ghostKey)')).size, 6);
const practise = () => openMap('attic');
practise();
a.key('KeyW'); assert.equal(a.get('state'), 'lights'); assert.equal(a.get('runs.length'), 0);
a.up('KeyW');

// Launch timing, at several frame rates: every offset must land in the right window, every time.
for (const fps of [30, 60, 144]) for (let ms = -500; ms <= 500; ms += 20) {
  a.key('KeyR'); a.up('KeyR'); a.key('KeyW'); a.up('KeyW');
  const dt = 1 / fps, press = 1.8 + ms / 1000;
  let elapsed = 0, pressed = null;
  while (elapsed < 2.6) {
    if (pressed === null && elapsed >= press) { pressed = elapsed - 1.8; a.key('KeyW'); }
    a.advance(dt, dt); elapsed += dt;
    if (a.get('state') === 'driving' && a.get("pressedAt==='used'") && pressed !== null) break;
  }
  const boost = a.get('run.boost'), miss = Math.abs(pressed), want = miss < .13 ? 'perfect' : miss > .19 && miss < .31 ? 'good' : miss > .37 ? 'none' : null;
  const got = boost > .5 ? 'perfect' : boost > .15 ? 'good' : 'none';
  if (want) assert.equal(got, want, fps + ' fps, press ' + pressed.toFixed(3));
}
a.key('KeyR'); drive(a);
assert.equal(a.get('state'), 'finished'); assert.ok(a.get('modal.open')); assert.equal(a.get('runs.length'), 0);
assert.ok(a.get('readGhost().splits.length') > 6);
const practised = a.get('readGhost().ms');
assert.match(a.dom['#content'].innerHTML, /Attic · The long way round/);
// A lap stays with its map, and shows up in the menu.
assert.ok(saved.has('apex.v3.practice')); assert.equal(a.get('readGhost(tracks.kitchen)'), null);
a.dom['#others'].onclick(); assert.equal(a.get('state'), 'home'); assert.ok(a.dom['#content'].innerHTML.includes(course.fmt(practised)));
practise(); assert.equal(a.get('rivals[0].ms'), practised); a.key('KeyW'); a.advance(3); a.up('KeyW');
// A map can be left from the pause menu too.
a.key('Escape'); assert.equal(a.get('state'), 'paused'); a.dom['#others'].onclick(); assert.equal(a.get('state'), 'home'); assert.equal(a.get('mode'), 'attic'); assert.equal(a.get('course===daily'), true);
practise(); a.key('KeyW'); a.advance(3); a.up('KeyW');

// The car must move evenly from frame to frame at any refresh rate, or it judders against the camera and looks blurred.
for (const fps of [60, 75, 120, 144, 165, 240]) {
  a.key('KeyR'); a.up('KeyR'); a.key('KeyW'); a.up('KeyW'); a.key('KeyW'); a.advance(2.6, 1 / fps);
  drawn = []; a.advance(.8, 1 / fps); const moves = drawn.map((p, i) => i ? Math.hypot(p.x - drawn[i - 1].x, p.z - drawn[i - 1].z) * fps / p.speed : 1); drawn = null;
  assert.equal(a.get('state'), 'driving'); assert.ok(a.get('run.speed') > 5);
  for (const m of moves) assert.ok(Math.abs(m - 1) < .1, fps + ' fps, a frame moved ' + m.toFixed(2) + 'x as far as it should');
}
a.key('KeyR'); a.up('KeyW');

// Ranked run, pause, finish.
a.key('Escape'); a.dom['#dismiss'].onclick(); a.dom['#start'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'race'); assert.equal(a.get('course===daily&&game.course===daily&&run.course===daily'), true);
assert.ok(!a.get('rivals[0]'), 'a lap on a map must not become the ghost on the daily track');
a.key('ArrowUp'); assert.equal(a.get('runs.length'), 1); a.advance(3); assert.equal(a.get('state'), 'driving');
a.key('KeyR'); assert.equal(a.get('state'), 'driving', 'R must not restart a ranked run');
a.key('Escape'); const old = a.get('run.time'); a.advance(2); assert.equal(a.get('run.time'), old);
a.dom['#resume'].onclick(); a.up('ArrowUp'); drive(a);
assert.equal(a.get('state'), 'finished'); assert.ok(a.get('runs[0].ms') > 0); assert.match(a.get('runs[0].cones'), /^[01]+$/);
// Reloading mid-run is a DNF.
a.dom['#again'].onclick(); a.key('KeyW'); a.advance(3);
a = await launch(); assert.equal(a.get('runs.length'), 2); assert.equal(a.get('runs[1].ms'), null);
a.dom['#start'].onclick(); drive(a); assert.equal(a.get('runs.length'), 3);
await a.dom['#share'].onclick();
assert.match(clipboard, /example.com\/#day=20815&beat=\d+/); assert.ok(clipboard.includes('beat=' + a.get('bestOf(runs)'))); assert.ok(clipboard.includes(course.fmt(a.get('bestOf(runs)')))); assert.equal(clipboard.split('\n').length, 2);
a.dom['#dismiss'].onclick(); a.dom['#start'].onclick(); assert.equal(a.get('state'), 'home'); assert.equal(a.get('runs.length'), 3);
a.dom['#dismiss'].onclick(); practise(); assert.equal(a.get('state'), 'grid', 'maps stay open after the ranked runs');
a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.equal(a.get('course===daily'), true);
// Field of view: previews on the title screen, survives a reload, and junk in storage falls back to the default.
a.advance(.1); assert.equal(a.get('game.fov'), 38); assert.equal(a.get('game.racing'), false);
a.dom['#options'].onclick(); a.dom['#fov'].value = '52'; a.dom['#fov'].oninput(); a.dom['#fov'].onchange(); a.advance(.1);
assert.equal(a.get('game.fov'), 52); assert.equal(a.get('game.racing'), true); assert.match(a.dom['#fovValue'].textContent, /^52°$/);
a.dom['#ok'].onclick(); a.advance(.1); assert.equal(a.get('game.racing'), false);
a = await launch(); assert.equal(a.get('fov'), 52);
for (const [junk, want] of [['"wide"', 38], ['500', 60], ['-4', 30], ['{', 38]]) { saved.set('apex.fov', junk); a = await launch(); assert.equal(a.get('fov'), want); }
saved.delete('apex.fov');
// The map keeps its size, and junk in storage falls back to the usual one.
for (const [stored, want] of [['1.5', 1.5], ['"big"', 1], ['99', 3], ['0', .6]]) { saved.set('apex.map', stored); a = await launch(); assert.equal(a.get('mapScale'), want); }
saved.delete('apex.map');
const before = a.get('course.length'), drill = a.get('tracks.attic.course.length');
now += 86400000; a = await launch();
assert.equal(a.get('runs.length'), 0); assert.equal(a.get('readGhost()'), null); assert.notEqual(a.get('course.length'), before);
// The next day has a new daily track, but the same maps and the same best laps to chase.
practise(); assert.equal(a.get('course.length'), drill); assert.equal(a.get('rivals[0].ms'), practised);
console.log('Passed map menu, all six maps, launch windows, ranked runs, pause, finish, ghosts, DNF on reload, lockout, share, field of view, map size and daily reset.');

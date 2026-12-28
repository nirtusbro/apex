// Drives the production game loop with deterministic input. No GPU or network: the leaderboard server runs in this process.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as course from './dist/js/course.js';
import * as physics from './dist/js/physics.js';
import * as bot from './dist/js/bot.js';
import * as settings from './dist/js/settings.js';
import {mapPack} from './dist/js/maps.js';
import * as replay from './dist/js/replay.js';
import {database} from './server/d1.mjs';
// The game finds the leaderboard server the way a copy on localhost does, so say where this is before online.js loads.
globalThis.location = {hostname: 'localhost'};
const online = await import('./dist/js/online.js'), {default: server} = await import('./server/src/index.js');
// `down` takes the server away.
const api = {DB: database(), VERIFY: 'on'}, db = api.DB.raw;
let down = false;
globalThis.fetch = async (url, init) => { if (down) throw TypeError('fetch failed'); return server.fetch(new Request(url, init), api); };
let saved = new Map(), clipboard, drawn = null, now = Date.UTC(2026, 11, 28, 12);
// Each launch looks for the same fast laps, so find them once.
const laps = new Map();
function* search(c) { if (!laps.has(c.day)) laps.set(c.day, yield* bot.search(c, {tries: 24})); return laps.get(c.day); }
const settle = () => new Promise(r => setImmediate(r));
async function launch(more = {}) {
  const dom = {}, events = {}, timers = [];
  function element() { return {style: {setProperty() {}}, classList: {add() {}, remove() {}}, dataset: {}, children: [], offsetWidth: 0,
    setAttribute(k, v) { this[k] = v; }, append(item) { this.children.push(item); }, remove() {}, focus() {}, querySelector: () => null,
    showModal() { this.open = true; }, close() { this.open = false; }, scrollWidth: 510}; }
  const document = {querySelector: s => dom[s] ??= element(), body: element(), createElement: element, querySelectorAll: () => [], addEventListener() {}};
  const game = {draw(o) { drawn?.push({x: o.run.x, z: o.run.z, speed: o.run.speed}); this.fov = o.fov; this.racing = o.racing; }, event() {}, reset() {}, show(c) { this.course = c; }, project: () => [0, 0]};
  let frame, t = 0;
  const context = vm.createContext({...course, ...physics, ...bot, search, mapPack, ...settings, ...replay, ...online, ...more, console, document, window: {}, innerWidth: 1280, innerHeight: 730, matchMedia: () => ({matches: false}),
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
// Wait for the leaderboard server to answer.
async function until(test, what) { for (let i = 0; i < 5000; i++) { if (test()) return; await settle(); } assert.fail('Never happened: ' + what); }
// Finish a lap by steering the live run with the pace bot.
function drive(a, pace = 4.1) {
  const memo = {}, plan = {wide: 1.4, apex: 2.8, exit: 1.4, look: .38, gain: 1.5, damp: .2, pace, brake: .4, drift: false, early: 0, release: .4};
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
// The leaderboard. Nothing is posted until the player picks a name. Then the server drives the tape of the lap itself, and gets the same time.
const shown = () => a.dom['#board'].innerHTML, posted = () => db.prepare('SELECT COUNT(*) AS n FROM laps').get().n;
await until(() => shown().includes('id="post"'), 'a lap with a tape offers to post it');
assert.equal(posted(), 0); assert.ok(shown().includes('Post ' + course.fmt(practised))); assert.ok(a.get('taped(tracks.attic).log.steps.length') > 100);
a.dom['#nick'].value = 'x'; a.dom['#post'].onclick(); assert.match(a.dom['#nickNote'].textContent, /2 to 16/); assert.equal(a.get('player'), null);
a.dom['#nick'].value = ' Tess  <T> '; a.dom['#post'].onclick(); assert.equal(a.get('player'), null);
a.dom['#nick'].value = ' Tess  T '; a.dom['#post'].onclick();
await until(() => shown().includes('Tess T'), 'the lap goes on the board');
assert.deepEqual({...db.prepare('SELECT board, ms, checked FROM laps').get()}, {board: 'attic/-23/' + replay.RULES, ms: practised, checked: 1});
assert.ok(shown().includes(course.fmt(practised))); assert.match(shown(), /1 driver</); assert.match(shown(), /class="row winner"/);
assert.equal(a.get('taped(tracks.attic).log'), undefined, 'a posted lap needs no tape'); assert.match(a.get('player.id'), /^[0-9a-f]{32}$/);
assert.ok(!saved.get('apex.v3.practice').includes('"log"'), 'the ghost is stored as it always was');
// Typing a name is not driving: R in the name box must not restart the lap.
a.key('KeyR', {target: {matches: () => true}}); assert.equal(a.get('state'), 'finished'); assert.ok(a.get('modal.open'));
a.dom['#others'].onclick(); assert.equal(a.get('state'), 'home'); assert.ok(a.dom['#content'].innerHTML.includes(course.fmt(practised)));
// The map menu shows the record on each map, and where the player stands.
await until(() => a.dom['#world-attic'].innerHTML.includes('Record'), 'the attic card shows its record');
assert.ok(a.dom['#world-attic'].innerHTML.includes(course.fmt(practised)) && a.dom['#world-attic'].innerHTML.includes('Tess T')); assert.match(a.dom['#world-attic'].innerHTML, /You #1 of 1</);
assert.match(a.dom['#world-kitchen'].innerHTML, /No times posted/);
// The next time the menu opens, it opens with what was there before.
a.dom['#dismiss'].onclick(); a.dom['#pack'].onclick(); assert.match(a.dom['#content'].innerHTML, /id="world-attic"><span class="top mine">Record/);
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
// Leaderboards from the map menu: a tab for each map, and the player's own row marked.
a.key('Escape'); a.dom['#boards'].onclick(); assert.ok(a.get('modal.open')); assert.equal(a.get('state'), 'home');
await until(() => shown().includes('No times yet'), 'an empty board says so'); assert.match(shown(), /0 drivers/);
a.dom['#tab-attic'].onclick(); await until(() => shown().includes('Tess T'), 'the attic board lists the lap');
// Another lap while the server is away. The game carries on, and a better lap keeps its tape until the server is back.
a.dom['#others'].onclick(); a.dom['#map-attic'].onclick(); a.pump(); down = true;
// This one launches just after green, which has to be on the tape too: driving the tape again gives the same lap.
a.key('KeyW'); a.up('KeyW'); a.advance(1.85); a.key('KeyW'); assert.ok(a.get('run.boost') > .5 && a.get('tape.start[0]') > 0);
drive(a, 3.3);
assert.equal(a.get('state'), 'finished');
const second = Math.round(a.get('run.time') * 1000), quickest = Math.min(second, practised);
assert.equal(replay.replay(a.get('course'), JSON.parse(JSON.stringify(a.get('tape.log')))).time, a.get('run.time'));
await until(() => shown().includes('out of reach'), 'a missing server is reported'); down = false;
assert.equal(db.prepare('SELECT ms FROM laps').get().ms, practised); assert.equal(!!a.get('taped(tracks.attic).log'), second < practised);
a.key('KeyR'); a.key('Escape'); assert.equal(a.get('state'), 'home'); a.dom['#boards'].onclick(); a.dom['#tab-attic'].onclick();
await until(() => shown().includes('Tess T'), 'the board comes back'); assert.equal(posted(), 1);
assert.equal(db.prepare('SELECT ms FROM laps').get().ms, quickest, 'the server has the faster lap, launch and all'); assert.ok(shown().includes(course.fmt(quickest))); assert.equal(a.get('taped(tracks.attic).log'), undefined);
// A new name reaches the server from the settings.
a.dom['#dismiss'].onclick(); a.dom['#options'].onclick(); assert.ok(a.dom['#content'].innerHTML.includes('value="Tess T"'));
a.dom['#nick'].value = '!'; a.dom['#nick'].onchange(); assert.match(a.dom['#nickNote'].textContent, /2 to 16/);
a.dom['#nick'].value = 'Tessa'; a.dom['#nick'].onchange(); assert.equal(a.dom['#nickNote'].textContent, 'Saved.');
await until(() => db.prepare('SELECT name FROM players').get().name === 'Tessa', 'the server learns the new name');
a.dom['#ok'].onclick(); a = await launch(); assert.equal(a.get('player.name'), 'Tessa'); assert.equal(a.get('player.renamed'), undefined);
// With no server address the game is as it was: no boards, no tapes kept.
a = await launch({online: false}); a.dom['#pack'].onclick(); assert.ok(!a.dom['#content'].innerHTML.includes('Leaderboards')); assert.ok(!a.dom['#content'].innerHTML.includes('world-'));
a.dom['#options'].onclick(); assert.ok(!a.dom['#content'].innerHTML.includes('nick')); a.dom['#ok'].onclick();
// Phones race in landscape: each way into a race asks for it, the menus between maps keep it, and the title screen lets go.
a = await launch(); a.get("var calls = []; window.screen = {orientation: {lock: async way => calls.push(way)}}; document.fullscreenElement = null; document.documentElement = {requestFullscreen: async () => { calls.push('full'); document.fullscreenElement = 1; }}; document.exitFullscreen = async () => { calls.push('exit'); document.fullscreenElement = null; }");
const calls = async () => { await settle(); return a.get('calls.splice(0).join()'); };
practise(); assert.equal(await calls(), '', 'computers keep their window');
a.key('Escape'); a.dom['#dismiss'].onclick(); a.get("matchMedia = q => ({matches: q.includes('coarse')})");
practise(); assert.equal(await calls(), 'full,landscape'); a.dom['#stop'].onclick(); assert.equal(a.get('state'), 'home'); assert.ok(a.get('modal.open')); assert.equal(await calls(), '');
a.dom['#map-kitchen'].onclick(); a.pump(); assert.equal(await calls(), 'landscape', 'already full screen');
a.key('KeyW'); a.advance(2.5); a.dom['#stop'].onclick(); assert.equal(a.get('state'), 'paused'); a.dom['#resume'].onclick(); assert.equal(await calls(), '');
a.dom['#stop'].onclick(); a.dom['#others'].onclick(); assert.equal(await calls(), ''); a.dom['#dismiss'].onclick(); assert.equal(await calls(), 'exit');
practise(); assert.equal(await calls(), 'full,landscape'); a.key('KeyW'); a.advance(2.5); a.dom['#stop'].onclick(); a.dom['#quit'].onclick(); assert.equal(a.get('state'), 'home'); assert.equal(await calls(), 'exit');
// The arrows on screen are one pad: slide between them, press beside them, and the newest finger wins.
{
  const pad = a.dom['#steer'], arrow = key => ({dataset: {key}, classList: {toggle(c, on) { this[c] = on; }}}), at = (pointerId, clientX) => ({pointerId, clientX, preventDefault() {}});
  pad.children = [arrow('ArrowLeft'), arrow('ArrowRight')]; pad.setPointerCapture = () => {}; pad.getBoundingClientRect = () => ({left: 40, width: 216});
  const x = () => a.get('readInput().x'), lit = () => pad.children.map(b => !!b.classList.active).join();
  practise(); pad.onpointerdown(at(1, 60)); assert.equal(x(), -1); assert.equal(lit(), 'true,false'); assert.equal(a.get('state'), 'grid', 'steering does not start the race');
  pad.onpointermove(at(1, 230)); assert.equal(x(), 1, 'slid across'); assert.equal(lit(), 'false,true'); pad.onpointermove(at(1, 5)); assert.equal(x(), -1, 'past the edge still counts');
  pad.onpointerdown(at(2, 200)); assert.equal(x(), 1); pad.onpointerup(at(1, 5)); assert.equal(x(), 1); pad.onpointerup(at(2, 200)); assert.ok(x() === 0); assert.equal(lit(), 'false,false');
  pad.onpointermove(at(1, 60)); assert.ok(x() === 0, 'a lifted finger does not steer');
  a.key('Escape'); a.dom['#dismiss'].onclick();
}
console.log('Passed map menu, all six maps, launch windows, ranked runs, pause, finish, ghosts, DNF on reload, lockout, share, field of view, map size, daily reset, leaderboards, landscape on phones and the steering pad.');

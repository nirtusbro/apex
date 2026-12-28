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
import * as tilt from './dist/js/tilt.js';
let saved = new Map(), clipboard, drawn = null, now = Date.UTC(2026, 11, 28, 12);
// Each launch looks for the same fast laps, so find them once.
const laps = new Map();
function* search(c) { if (!laps.has(c.day)) laps.set(c.day, yield* bot.search(c, {tries: 24})); return laps.get(c.day); }
const settle = () => new Promise(r => setImmediate(r));
// A phone skips the medal search, which is checked without one.
// phone: {ask: what iOS answers, or undefined for Android, sensor: whether readings arrive, portrait, angle}
async function launch(more = {}, phone) {
  const dom = {}, events = {}, timers = [];
  function element() { return {style: {setProperty() {}}, classList: {add(c) { this[c] = true; }, remove(c) { this[c] = false; }, toggle(c, on) { this[c] = on; }}, dataset: {}, children: [], offsetWidth: 0,
    setAttribute(k, v) { this[k] = v; }, append(item) { this.children.push(item); }, remove() {}, focus() {}, querySelector: () => null,
    showModal() { this.open = true; }, close() { this.open = false; }, scrollWidth: 510}; }
  const document = {querySelector: s => dom[s] ??= element(), body: element(), createElement: element, querySelectorAll: () => [], addEventListener() {}};
  const game = {draw(o) { drawn?.push({x: o.run.x, z: o.run.z, speed: o.run.speed}); this.fov = o.fov; this.racing = o.racing; }, event() {}, reset() {}, show(c) { this.course = c; }, project: () => [0, 0]};
  let frame, t = 0;
  const sensors = new Set(), window = {addEventListener(k, f) { assert.equal(k, 'deviceorientation'); sensors.add(f); if (phone.sensor !== false) f(phone.pose); }, removeEventListener: (k, f) => sensors.delete(f), setTimeout: f => timers.push(f)};
  if (phone) {
    phone.asked = 0; phone.pose ??= {beta: 0, gamma: -45}; window.screen = {orientation: phone};
    window.DeviceOrientationEvent = phone.ask ? {requestPermission: async () => { phone.asked++; return phone.ask; }} : {};
  }
  const media = q => ({get matches() { return !!phone && (q.includes('coarse') || q.includes('portrait') && !!phone.portrait); }});
  const context = vm.createContext({...course, ...physics, ...bot, search, mapPack, ...settings, ...replay, ...online, ...tilt, ...more, ...phone && {search: function* () {}}, console, document, window, innerWidth: 1280, innerHeight: 730, matchMedia: media,
    navigator: {share() { throw Error('Sharing must not open the share sheet'); }, clipboard: {writeText: s => clipboard = s}}, location: {origin: 'https://example.com', hostname: 'example.com', pathname: '/', protocol: 'https:', hash: '#day=20815&beat=40000'},
    localStorage: {removeItem: k => saved.delete(k), getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v)}, performance: {now: () => t},
    URLSearchParams, addEventListener: (k, f) => events[k] = f, setInterval() {}, setTimeout: f => timers.push(f), requestAnimationFrame: fn => frame = fn,
    Date: class extends Date { static now() { return now; } }, dayKey: () => course.dayKey(now), world: () => Promise.resolve(game)});
  vm.runInContext(readFileSync('dist/js/main.js', 'utf8').replace(/^import .*$/gm, ''), context);
  await settle();
  const pump = () => { for (let i = 0; i < 9000 && timers.length; i++) { t += 8; timers.shift()(); } };
  pump();   // medal search
  const get = expr => vm.runInContext(expr, context);
  // Lean a phone in landscape by this many degrees to the right, held at 45 degrees.
  const lean = degrees => { phone.pose = {beta: phone.angle === 90 ? degrees : -degrees, gamma: phone.angle === 90 ? -45 : 45}; for (const f of sensors) f(phone.pose); };
  return {dom, get, pump, lean, sensors, body: document.body, key: (code, extra) => events.keydown({code, preventDefault() {}, ...extra}), up: code => events.keyup({code}),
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
// Tilt maths. Check the lean against a phone turned step by step in space, in all four screen positions.
{
  const {leanOf, steerOf} = tilt, rad = Math.PI / 180;
  const turnX = (v, t) => [v[0], v[1] * Math.cos(t) - v[2] * Math.sin(t), v[1] * Math.sin(t) + v[2] * Math.cos(t)];
  const turnY = (v, t) => [v[0] * Math.cos(t) + v[2] * Math.sin(t), v[1], -v[0] * Math.sin(t) + v[2] * Math.cos(t)];
  for (const [angle, right] of [[0, [1, 0, 0]], [90, [0, -1, 0]], [180, [-1, 0, 0]], [270, [0, 1, 0]]])
    for (let beta = -180; beta < 180; beta += 15) for (let gamma = -90; gamma < 90; gamma += 15) {
      const height = turnX(turnY(right, gamma * rad), beta * rad)[2];
      assert.ok(Math.abs(Math.sin(leanOf(beta, gamma, angle) * rad) + height) < 1e-9, 'lean at ' + [angle, beta, gamma]);
    }
  assert.ok(steerOf(1.5, 25) === 0 && steerOf(-1.5, 25) === 0); assert.equal(steerOf(25, 25), 1); assert.equal(steerOf(-60, 25), -1);
  assert.ok(steerOf(10, 25) > .3 && steerOf(10, 25) < .4); assert.ok(steerOf(10, 12) > steerOf(10, 40));
}
// Computers never see tilt, even with it saved from somewhere else.
saved.set('apex.steering', '"tilt"'); a = await launch(); assert.equal(a.get('tilting'), false);
a.dom['#options'].onclick(); assert.doesNotMatch(a.dom['#content'].innerHTML, /useTilt/); a.dom['#ok'].onclick(); saved.delete('apex.steering');
// On a phone the arrows stay the default. Picking tilt asks for access once, is remembered, and steers both ways up.
for (const phone of [{ask: 'granted', angle: 90}, {ask: 'granted', angle: 270}, {angle: 90}]) {
  saved.delete('apex.steering'); a = await launch({}, phone); assert.equal(a.get('tilting'), false); assert.equal(phone.asked, 0);
  a.dom['#options'].onclick(); a.dom['#useTilt'].onclick(); await settle(); assert.equal(a.get('tilting'), true); assert.equal(phone.asked, phone.ask ? 1 : 0);
  a.dom['#ok'].onclick(); a = await launch({}, phone); assert.equal(a.get('tilting'), true); assert.equal(phone.asked, 0, 'only ask from a tap');
  practise(); await settle(); assert.equal(phone.asked, phone.ask ? 1 : 0); assert.equal(a.get('state'), 'grid');
  a.lean(6); a.get("press('Space',true)"); a.up('Space'); assert.equal(a.get('state'), 'lights'); a.advance(2.2); assert.equal(a.get('state'), 'driving');
  assert.ok(Math.abs(a.get('tilt.centre') - 6) < 1e-6, 'straight ahead is how the phone was held'); assert.ok(a.get('readInput().x') === 0); assert.equal(a.get('readInput().z'), 1);
  const h = a.get('run.h'); a.lean(18); assert.ok(a.get('readInput().x') > .3 && a.get('readInput().x') < .6); assert.equal(a.get('readInput().x'), replay.snap(a.get('readInput().x')), 'a tape of the lap holds exactly this'); a.advance(.3); assert.ok(a.get('run.h') < h, 'leaning right turns right');
  a.lean(-40); assert.equal(a.get('readInput().x'), -1);
  a.key('KeyD'); assert.equal(a.get('readInput().x'), 1, 'keys still win'); a.up('KeyD');
  // Flipping upright pauses the run, and it stays paused until the phone is sideways again.
  a.get("press('Space',true)"); phone.portrait = true; a.advance(.1); assert.equal(a.get('state'), 'paused'); assert.match(a.dom['#content'].innerHTML, /sideways/);
  a.dom['#resume'].onclick(); const held = a.get('run.time'); a.advance(1); assert.equal(a.get('state'), 'paused'); assert.equal(a.get('run.time'), held);
  phone.portrait = false; a.dom['#resume'].onclick(); a.advance(.1); assert.equal(a.get('state'), 'driving');
  // Sensitivity is remembered.
  a.key('Escape'); a.dom['#tiltFull'].value = '15'; a.dom['#tiltFull'].oninput(); a.dom['#tiltFull'].onchange(); assert.equal(saved.get('apex.tilt'), '15'); saved.delete('apex.tilt');
  a.dom['#useArrows'].onclick(); await settle(); assert.equal(a.get('tilting'), false); assert.equal(a.sensors.size, 0); assert.equal(a.get('readInput().x'), 0);
}
// A crooked start can only move straight ahead so far.
a = await launch({}, {angle: 90}); a.dom['#options'].onclick(); a.dom['#useTilt'].onclick(); await settle(); a.dom['#ok'].onclick();
practise(); a.lean(50); a.get("press('Space',true)"); a.advance(2.2); assert.equal(a.get('tilt.centre'), 15);
// Refused, or no sensor: the arrows come back for now and the choice is kept.
for (const phone of [{ask: 'denied', angle: 90}, {sensor: false, angle: 90}]) {
  a = await launch({}, phone); assert.equal(a.get('tilting'), true); a.dom['#start'].onclick(); await settle(); a.pump(); await settle();
  assert.equal(a.get('tilting'), false); assert.match(a.dom['#toast'].textContent, /arrows are back/); assert.equal(saved.get('apex.steering'), '"tilt"');
}
for (const junk of ['"wide"', '{']) { saved.set('apex.tilt', junk); a = await launch({}, {angle: 90}); assert.equal(a.get('tilt.full'), 25); }
saved.delete('apex.tilt'); saved.delete('apex.steering');
console.log('Passed map menu, all six maps, launch windows, ranked runs, pause, finish, ghosts, DNF on reload, lockout, share, field of view, map size, daily reset, leaderboards and tilt steering.');

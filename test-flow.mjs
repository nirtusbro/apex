// Drives the production game loop with deterministic input. No GPU or network: the leaderboard server runs in this process.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as course from './dist/js/course.js';
import * as physics from './dist/js/physics.js';
import * as bot from './dist/js/bot.js';
import * as settings from './dist/js/settings.js';
import * as binds from './dist/js/keys.js';
import * as garage from './dist/js/garage.js';
import {mapPack} from './dist/js/maps.js';
import * as replay from './dist/js/replay.js';
import * as progress from './dist/js/progress.js';
import {database} from './server/d1.mjs';
import {rooms} from './server/rooms.mjs';
// The game finds the leaderboard server the way a copy on localhost does, so say where this is before online.js loads.
globalThis.location = {hostname: 'localhost'};
const account = await import('./dist/js/account.js'), online = await import('./dist/js/online.js'), challenge = await import('./dist/js/challenge.js'), lobby = await import('./dist/js/lobby.js'), race = await import('./dist/js/race.js'), {Party} = await import('./dist/js/party.js'), {default: server} = await import('./server/src/index.js');
// `down` takes the server away.
const api = {DB: database(), VERIFY: 'on'}, db = api.DB.raw;
let down = false;
globalThis.fetch = async (url, init) => { if (down) throw TypeError('fetch failed'); return server.fetch(new Request(url, init), api); };
let saved = new Map(), clipboard, drawn = null, now = Date.UTC(2026, 11, 28, 12);
// The server is in this process, and goes by the same clock as the game: the boards of a day's track close when the day ends.
Date.now = () => now;
// Each launch looks for the same fast laps, so find them once.
const laps = new Map();
function* search(c) { if (!laps.has(c.day)) laps.set(c.day, yield* bot.search(c, {tries: 24})); return laps.get(c.day); }
const settle = () => new Promise(r => setImmediate(r));
async function launch(more = {}) {
  const dom = {}, events = {}, heard = {}, timers = [];
  function element() { return {style: {setProperty(k, v) { this[k] = v; }},
    // The map is 160 wide at its usual size, and the stylesheet stops it at 368.
    getBoundingClientRect: () => ({left: 0, width: Math.min(368, 160 * (dom['#route']?.style['--map'] ?? 1))}), classList: {add() {}, remove() {}}, dataset: {}, children: [], offsetWidth: 0,
    setAttribute(k, v) { this[k] = v; }, append(item) { this.children.push(item); }, remove() {}, focus() {}, querySelector: () => null,
    showModal() { this.open = true; }, close() { this.open = false; }, scrollWidth: 510}; }
  const document = {querySelector: s => dom[s] ??= element(), body: element(), createElement: element, querySelectorAll: () => [], addEventListener: (k, f) => heard[k] = f};
  const game = {draw(o) { drawn?.push({x: o.run.x, z: o.run.z, speed: o.run.speed}); this.fov = o.fov; this.racing = o.racing; this.shaky = o.shaky; }, event() {}, reset() {}, show(c) { this.course = c; }, detail(sharp) { this.sharp = sharp; }, project: () => [0, 0]};
  let frame, t = 0;
  const context = vm.createContext({...course, ...physics, ...bot, search, mapPack, ...settings, ...binds, ...garage, ...replay, ...online, ...account, ...progress, arrival: () => null, ...challenge, ...lobby, ...race, Party, console, document, window: {}, innerWidth: 1280, innerHeight: 730, matchMedia: () => ({matches: false}),
    navigator: {share() { throw Error('Sharing must not open the share sheet'); }, clipboard: {writeText: s => clipboard = s}}, location: {origin: 'https://example.com', hostname: 'example.com', pathname: '/', protocol: 'https:', hash: '#day=20815&beat=40000'},
    localStorage: {get length() { return saved.size; }, key: i => [...saved.keys()][i], removeItem: k => saved.delete(k), getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v)}, performance: {now: () => t},
    URLSearchParams, installer: (button, explain) => dom.explain = explain, filler: () => null, keepOffline() {}, addEventListener: (k, f) => events[k] = f, setInterval() {}, setTimeout: f => timers.push(f), clearTimeout() {}, requestAnimationFrame: fn => frame = fn,
    Date: class extends Date { static now() { return now; } }, dayKey: () => course.dayKey(now), world: () => Promise.resolve(game), ...more});
  vm.runInContext(readFileSync('dist/js/main.js', 'utf8').replace(/^import .*$/gm, ''), context);
  await settle();
  const pump = (wait = 8) => { for (let i = 0; i < 9000 && timers.length; i++) { t += wait; timers.shift()(); } };
  pump();   // medal search
  const get = expr => vm.runInContext(expr, context);
  return {dom, heard, get, pump, key: (code, extra) => events.keydown({code, preventDefault() {}, ...extra}), up: code => events.keyup({code}), lost: e => events.gamepaddisconnected(e),
    advance(seconds, dt = 1 / 60, each) { for (let i = 0; i < Math.round(seconds / dt); i++) { each?.(); frame(t += dt * 1000); } }};
}
// Wait for the leaderboard server to answer.
async function until(test, what) { for (let i = 0; i < 5000; i++) { if (test()) return; await settle(); } assert.fail('Never happened: ' + what); }
// Finish a lap by steering the live run with the pace bot.
function drive(a, pace = 4.1, watch) {
  const memo = {}, plan = {wide: 1.4, apex: 2.8, exit: 1.4, look: .38, gain: 1.5, damp: .2, pace, brake: .4, drift: false, early: 0, release: .4};
  a.key('KeyW');
  a.advance(60, 1 / 60, () => {
    if (a.get('state') !== 'driving') return;
    const run = a.get('run'), i = bot.decide(run, plan, run.next, memo);
    for (const [on, code] of [[i.x < -.3, 'KeyA'], [i.x > .3, 'KeyD'], [i.z > 0, 'KeyW'], [i.z < 0, 'KeyS']]) if (on) a.key(code); else a.up(code);
    watch?.();
  });
}

// The first visit asks for a name. Skipping it is fine, and the next visit does not ask.
const asks = () => a.get('modal.open') && a.dom['#content'].innerHTML.includes('What’s your name?');
let a = await launch(); assert.ok(asks()); a.dom['#skip'].onclick(); assert.equal(a.get('modal.open'), false); assert.equal(a.get('player'), null);
a = await launch(); assert.ok(!a.get('modal.open'), 'only the first visit asks');
// A name given there is kept, by the button or by Enter, and one that will not do is not.
saved.clear(); a = await launch(); a.dom['#nick'].value = 'x'; a.dom['#ok'].onclick(); assert.ok(asks()); assert.match(a.dom['#nickNote'].textContent, /2 to 16/); assert.equal(a.get('player'), null);
a.dom['#nick'].value = ' Early  Bird '; a.dom['#nick'].onkeydown({key: 'Enter'}); assert.equal(a.get('modal.open'), false); assert.equal(a.get('player.name'), 'Early Bird');
a = await launch(); assert.ok(!a.get('modal.open')); assert.equal(a.get('player.name'), 'Early Bird');
// Someone who has been here before is not new, and without a leaderboard there is nothing to ask.
saved.clear(); saved.set('apex.muted', 'false'); a = await launch(); assert.ok(!a.get('modal.open'));
saved.clear(); a = await launch({online: false}); assert.ok(!a.get('modal.open'));
// Other pages on the same site do not count. A window opened while the track loads goes first. Closing with the cross skips it too.
saved.clear(); saved.set('other', '1'); let ready; a = await launch({world: () => new Promise(r => ready = r)}); a.dom['#options'].onclick(); ready({draw() {}, detail() {}, show() {}, reset() {}, event() {}, project: () => [0, 0]}); await settle();
assert.match(a.dom['#content'].innerHTML, /How to play/); a.dom['#dismiss'].onclick(); assert.ok(asks()); a.dom['#dismiss'].onclick(); assert.equal(a.get('modal.open'), false);
// Browsers that cannot be asked to install the game get the steps, with a warning where the app would not have the laps.
a.dom.explain({steps: ['One.', 'Two.'], apart: true}); assert.match(a.dom['#content'].innerHTML, /<li>One\.<\/li><li>Two\.<\/li>.*starts fresh/); a.dom['#ok'].onclick(); assert.equal(a.get('modal.open'), false);
// Two tabs opened together on the first visit: only the first to load asks.
saved.clear(); a = await launch({world: () => new Promise(r => ready = r)}); saved.set('apex.welcomed', 'true'); ready({draw() {}, detail() {}, show() {}, reset() {}, event() {}, project: () => [0, 0]}); await settle(); assert.ok(!a.get('modal.open'));

saved.clear(); a = await launch(); a.dom['#skip'].onclick();
assert.equal(a.dom['#start'].disabled, false); assert.ok(a.get('tracks.race.pace.length') === 4);
// The days are counted from the one the game launched on. Until it is over there are no past tracks. Who has not raced yet is told how it works.
assert.match(a.dom['#attempts'].innerHTML, /five minutes counts.*id="how"/); assert.equal(a.dom['#aimed'].textContent, 'First medal');
assert.equal(a.dom['#round'].textContent, 'Daily #1'); assert.equal(a.dom['#past'].hidden, true);
// Every map opens from its page, on its own track, with medal times. Until there is a best lap, there is no ghost, and the splits are to the next medal.
const openMap = id => { a.dom['#pack'].onclick(); assert.ok(a.get('modal.open')); a.dom['#map-' + id].onclick(); assert.ok(a.dom['#content'].innerHTML.includes('<h2>' + a.get('tracks')[id].course.name + '</h2>')); a.dom['#drive'].onclick(); a.pump(); };
for (const id of a.get('maps.map(m=>m.id)')) {
  openMap(id); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('modal.open'), false); assert.equal(a.get('mode'), id);
  assert.equal(a.get('course.id===mode&&course===tracks[mode].course&&game.course===course&&run.course===course'), true);
  assert.ok(a.get('track.pace.length===4&&track.pace[0].splits.length===course.corners.length&&!track.pace[0].frames&&ghost===null&&toBeat.label==="Bronze"'));
  assert.equal(a.get('Math.abs(track.pace[0].ms-course.quick*1000)<1&&track.pace[3].ms>course.pace*1000'), true);
  a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.ok(a.get('modal.open') && a.dom['#content'].innerHTML.includes('<h2>' + a.get('tracks')[id].course.name + '</h2>'), 'Escape on the grid goes back to the page of the map');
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
assert.match(a.dom['#content'].innerHTML, /class="where">Attic</);
// A lap stays with its map, and shows up in the menu.
assert.ok(saved.has('apex.v3.practice')); assert.equal(a.get('readGhost(tracks.kitchen)'), null);
// The leaderboard. Nothing is posted until the player picks a name, which the results ask for along with the place it would take. Then the server drives the tape of the lap itself, and gets the same time.
const shown = () => a.dom['#board'].innerHTML, posted = () => db.prepare("SELECT COUNT(*) AS n FROM laps WHERE board LIKE 'attic%'").get().n;
const asked = () => a.dom['#join'].innerHTML; assert.ok(a.dom['#content'].innerHTML.indexOf('id="join"') < a.dom['#content'].innerHTML.indexOf('id="board"'));
await until(() => a.dom['#place']?.innerHTML.includes('<b>#1</b> on this map'), 'a lap with a tape offers to post it');
assert.equal(posted(), 0); assert.ok(asked().includes('Post ' + course.fmt(practised))); assert.ok(a.get('taped(tracks.attic).log.steps.length') > 100);
a.dom['#nick'].value = 'x'; a.dom['#post'].onclick(); assert.match(a.dom['#nickNote'].textContent, /2 to 16/); assert.equal(a.get('player'), null);
a.dom['#nick'].value = ' Tess  <T> '; a.dom['#post'].onclick(); assert.equal(a.get('player'), null);
a.dom['#nick'].value = ' Tess  T '; a.dom['#post'].onclick();
await until(() => shown().includes('Tess T'), 'the lap goes on the board'); assert.equal(asked(), '', 'and the name is not asked for again');
assert.deepEqual({...db.prepare('SELECT board, ms, checked FROM laps').get()}, {board: 'attic/-23/' + replay.RULES, ms: practised, checked: 1});
assert.ok(shown().includes(course.fmt(practised))); assert.match(shown(), /class="top you"/); assert.match(a.dom['#standing'].innerHTML, /#1<.*of 1</);
assert.equal(a.get('taped(tracks.attic).log'), undefined, 'a posted lap needs no tape'); assert.match(a.get('player.id'), /^[0-9a-f]{32}$/);
assert.ok(a.get('readGhost().log.steps.length') > 100, 'the best lap keeps its tape, to watch it again');
// Typing a name is not driving: R in the name box must not restart the lap.
a.key('KeyR', {target: {matches: () => true}}); assert.equal(a.get('state'), 'finished'); assert.ok(a.get('modal.open'));
// The best lap can be watched again from the results. It is the lap itself, and it leads back there without changing or sending anything.
{
  const all = () => JSON.stringify([...saved].sort()), kept = all(), laps = posted(), end = a.get('run');
  const watch = () => { assert.match(a.dom['#content'].innerHTML, /id="watch"/); a.dom['#watch'].onclick(); a.pump(); assert.equal(a.get('state'), 'replay'); assert.equal(a.get('modal.open'), false); };
  const isBack = () => { assert.equal(a.get('state'), 'finished'); assert.equal(a.get('mode'), 'attic'); assert.ok(a.get('modal.open')); assert.equal(a.get('reel'), null); assert.equal(a.get('run'), end); assert.match(a.dom['#content'].innerHTML, /class="where">Attic</); assert.equal(all(), kept); assert.equal(posted(), laps); };
  watch(); assert.equal(a.get('reel.play instanceof Reel'), true); assert.equal(a.dom['#trial'].textContent, 'Replay'); assert.equal(a.get('ghostShown()'), null);
  // The keys of a race do nothing. Space holds it, R starts it again, and Escape closes it.
  a.key('KeyW'); a.key('ArrowLeft'); a.advance(5); assert.ok(Math.abs(a.get('run.time') - 5) < .05); a.up('KeyW'); a.up('ArrowLeft');
  a.key('Space'); const at = a.get('run.time'); a.advance(2); assert.equal(a.get('run.time'), at); assert.equal(a.dom['#replay-hold span'].textContent, 'Play'); a.dom['#replay-hold'].onclick(); a.advance(1); assert.ok(a.get('run.time') > at + .9);
  // With the sound on, and on a screen faster than the physics, whose first frame comes before the first tick.
  a.get('sound={heard:0,update(dt,speed,gas){if(!Number.isFinite(speed+gas))throw Error("No sound");this.heard++},quiet(){this.heard=-1},listener:{context:{resume(){}},setMasterVolume(){}}}');
  a.key('KeyR'); a.advance(.5, 1 / 240); assert.ok(a.get('run.time') > .45); assert.ok(a.get('sound.heard') > 100); a.key('KeyP'); a.advance(.5); assert.equal(a.get('sound.heard'), -1, 'a replay on hold is silent'); a.get('sound=null');
  a.key('KeyR'); assert.equal(a.get('run.time'), 0); assert.equal(a.get('state'), 'replay'); a.advance(1); a.key('Escape'); isBack();
  // Left alone it ends at the line, with the time of the lap, and closes by itself.
  for (const film of [false, true]) {
    const lap = saved.get('apex.v3.practice');
    // A best lap from before the tapes were kept has only its ghost.
    if (film) a.get('{const {log,rules,...old}=readGhost(tracks.attic);save("apex.v3.practice",old)}');
    watch(); assert.equal(a.get('reel.play instanceof Film'), film);
    let last; a.advance(practised / 1000 + 1, 1 / 60, () => last = a.get('run')); assert.equal(Math.round(last.time * 1000), practised); assert.equal(last.cones.join(''), a.get('readGhost(tracks.attic).cones')); assert.equal(a.dom['#prompt'].textContent, course.fmt(practised));
    a.advance(2); if (film) saved.set('apex.v3.practice', lap); isBack();
  }
}
// Closing the results leads to the page of the map.
a.dom['#dismiss'].onclick(); assert.equal(a.get('state'), 'home'); assert.equal(a.dom['#own'].textContent, course.fmt(practised));
// It can be watched from there as well, and only on a track with a lap to show.
a.dom['#today'].onclick(); assert.doesNotMatch(a.dom['#content'].innerHTML, /id="watch"/); a.dom['#pack'].onclick(); a.dom['#map-attic'].onclick(); assert.match(a.dom['#content'].innerHTML, /id="watch"/);
a.dom['#watch'].onclick(); a.pump(); a.advance(2); assert.equal(a.get('state'), 'replay'); assert.equal(a.get('game.course===tracks.attic.course'), true); a.key('Escape');
assert.equal(a.get('state'), 'home'); assert.match(a.dom['#content'].innerHTML, /<h2>Attic</); a.dom['#pack'].onclick();
// The list of maps shows who is first on each, and where the player stands.
const first1 = new RegExp('<b>1</b><span>You</span><b>' + course.fmt(practised) + '.*fastest of 1 driver<'); await until(() => first1.test(a.dom['#duo-attic'].innerHTML), 'the list hears from the server'); assert.match(a.dom['#duo-kitchen'].innerHTML, /No laps yet/); assert.match(a.dom['#duo-kitchen'].innerHTML, /You<.*No time yet/);
// The next time the menu opens, it opens with what was there before.
a.dom['#dismiss'].onclick(); a.dom['#pack'].onclick(); assert.match(a.dom['#content'].innerHTML, first1);
// From one map to the next, round and round.
a.dom['#map-bathroom'].onclick(); a.dom['#before'].onclick(); assert.match(a.dom['#content'].innerHTML, /<h2>Attic</); a.dom['#after'].onclick(); assert.match(a.dom['#content'].innerHTML, /<h2>Bathroom</); a.dom['#others'].onclick(); assert.match(a.dom['#content'].innerHTML, /<h2>Maps</);
// The room of the map is behind its page, and the daily one everywhere else.
a.dom['#map-garage'].onclick(); a.pump(); assert.equal(a.get('game.course.id'), 'garage'); assert.equal(a.get('course===daily'), true); a.dom['#dismiss'].onclick(); a.pump(); assert.equal(a.get('game.course===daily&&scenery===null'), true);
practise(); assert.equal(a.get('ghost.ms'), practised); assert.equal(a.get('toBeat.ms'), practised); a.key('KeyW'); a.advance(3); a.up('KeyW');
// A map can be left from the pause menu too.
a.key('Escape'); assert.equal(a.get('state'), 'paused'); a.dom['#quit'].onclick(); assert.equal(a.get('state'), 'home'); assert.match(a.dom['#content'].innerHTML, /<h2>Attic</); assert.equal(a.get('course===daily'), true);
// Settings opens over the pause menu, and closing it leads back there.
practise(); a.key('KeyW'); a.advance(3); a.up('KeyW'); a.key('Escape'); a.dom['#tune'].onclick(); assert.match(a.dom['#content'].innerHTML, /<h2>Settings</); a.dom['#dismiss'].onclick(); assert.equal(a.get('state'), 'paused'); assert.match(a.dom['#content'].innerHTML, /<h2>Paused</); a.dom['#resume'].onclick(); assert.equal(a.get('state'), 'driving'); assert.equal(a.get('modal.open'), false); a.key('Escape'); a.dom['#quit'].onclick();
practise(); a.key('KeyW'); a.advance(3); a.up('KeyW');

// The car must move evenly from frame to frame at any refresh rate, or it judders against the camera and looks blurred.
for (const fps of [60, 75, 120, 144, 165, 240]) {
  a.key('KeyR'); a.up('KeyR'); a.key('KeyW'); a.up('KeyW'); a.key('KeyW'); a.advance(2.6, 1 / fps);
  drawn = []; a.advance(.8, 1 / fps); const moves = drawn.map((p, i) => i ? Math.hypot(p.x - drawn[i - 1].x, p.z - drawn[i - 1].z) * fps / p.speed : 1); drawn = null;
  assert.equal(a.get('state'), 'driving'); assert.ok(a.get('run.speed') > 5);
  for (const m of moves) assert.ok(Math.abs(m - 1) < .1, fps + ' fps, a frame moved ' + m.toFixed(2) + 'x as far as it should');
}
a.key('KeyR'); a.up('KeyW');

// The motor runs only while the car does. It is silent on the results, the grid and the start lights, however the lap before ended.
a.get('game.car={container:{}};sound={motor:0,listener:{context:{resume(){}},setMasterVolume(){}},update(dt,speed){this.motor=.03+speed},quiet(){this.motor=0},playImpact(){}}');
const silent = when => assert.equal(a.get('sound.motor'), 0, 'the motor must be silent ' + when);
a.key('KeyW'); a.up('KeyW'); a.key('KeyW'); a.advance(3); assert.equal(a.get('state'), 'driving'); assert.ok(a.get('sound.motor') > .1);
a.key('KeyR'); a.up('KeyR'); a.up('KeyW'); silent('on the grid after a restart');
a.key('KeyW'); a.advance(1); assert.equal(a.get('state'), 'lights'); silent('during the lights'); a.up('KeyW');
// Slowly, so that it is no new best. On this map that takes more than a minute.
a.key('KeyR'); a.up('KeyR'); drive(a, 3.1); drive(a, 3.1); assert.ok(a.get('modal.open')); assert.equal(a.get('readGhost().ms'), practised); silent('on the results');
a.dom['#again'].onclick(); silent('on the grid of the next lap'); a.get('delete game.car;sound=null');

// The daily: five minutes on a clock that runs only while a ranked lap is driven.
const html = () => a.dom['#content'].innerHTML, onBoard = id => db.prepare('SELECT ms FROM laps WHERE board = ?').get(id + '/20815/' + replay.RULES)?.ms ?? null;
a.key('Escape'); a.dom['#dismiss'].onclick(); assert.match(a.dom['#attempts'].innerHTML, /<b>5:00</); assert.equal(a.dom['#start span'].textContent, 'Race');
a.dom['#start'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'race'); assert.equal(a.get('course===daily&&game.course===daily&&run.course===daily'), true);
assert.equal(a.get('ghost'), null, 'a lap on a map must not become the ghost on the daily track'); assert.equal(a.dom['#trial'].textContent, '5:00'); assert.equal(a.dom['#left'].textContent, 'left'); assert.equal(a.get('runs.length'), 0, 'waiting on the grid costs nothing');
a.key('ArrowUp'); assert.equal(a.get('runs.length'), 1); a.advance(1.7); assert.equal(a.get('state'), 'lights'); assert.equal(a.get('usedOf(load(storageKey,[]))'), 0, 'nor do the start lights');
a.advance(1.3); assert.equal(a.get('state'), 'driving'); assert.equal(a.dom['#trial'].textContent, '4:59');
// The clock stands still while the game is paused.
a.key('Escape'); const old = a.get('run.time'); a.advance(2); assert.equal(a.get('run.time'), old); assert.match(html(), /<b>4:59<\/b><span>ranked time left/); assert.equal(a.get('load(storageKey,[])[0].t'), Math.round(old * 1000) / 1000);
// R starts the lap again. The time it used is gone.
a.dom['#resume'].onclick(); a.key('KeyR'); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('JSON.stringify(runs.map(r=>[r.ms,r.t]))'), JSON.stringify([[null, Math.round(old * 1000) / 1000]]));
assert.ok(old > 1 && old < 1.4); assert.equal(a.dom['#trial'].textContent, '4:59'); assert.match(a.dom['#attempts'].innerHTML, /--left:100%.*--left:[89]\d%"><\/i><\/span>.*<b>4:59</);
a.up('ArrowUp'); drive(a);
assert.equal(a.get('state'), 'finished'); assert.equal(a.get('runs.length'), 2); assert.ok(a.get('runs[1].ms') > 0); assert.match(a.get('runs[1].cones'), /^[01]+$/); assert.equal(a.get('Math.round(runs[1].t*1000)'), a.get('runs[1].ms'));
assert.match(html(), /<b>4:\d\d<\/b><span>ranked time left/); assert.match(html(), /Race again/);
// The daily track has two boards. A ranked lap goes on both right away, with time still on the clock. There is no practice before that runs out.
await until(() => /Ranked laps.*Tess T/.test(shown()), 'a ranked lap goes on the daily board'); const early = a.get('runs[1].ms');
assert.equal(onBoard('daily'), early); assert.equal(onBoard('free'), early); assert.equal(a.get('taped(tracks.race).log'), undefined); assert.ok(!html().includes('id="free"'));
// Closing the tab during a lap costs the time driven, and no more.
a.dom['#again'].onclick(); a.key('KeyW'); a.advance(5);
a = await launch(); assert.equal(a.get('runs.length'), 3); assert.equal(a.get('runs[2].ms'), null); assert.ok(a.get('runs[2].t') >= 3 && a.get('runs[2].t') < 3.2);
assert.equal(a.dom['#start span'].textContent, 'Race'); a.get('grid("free")'); assert.equal(a.get('mode'), 'race', 'no practice with time on the clock'); a.key('Escape'); assert.equal(a.get('runs.length'), 3);
// Most of the five minutes go by, and eight seconds are left.
const list = JSON.parse(saved.get('apex.v3.20815')); list.push({id: 'driven', ms: null, t: course.leftOf(list) - 8}); saved.set('apex.v3.20815', JSON.stringify(list));
a = await launch(); assert.match(a.dom['#attempts'].innerHTML, /--left:13%.*--left:0%"><\/i><\/span>.*<b>0:08</);
// The clock runs out during the next lap. That lap may be finished and counts, but it is the last: no restart. The server is away when it ends.
down = true; a.dom['#start'].onclick(); assert.equal(a.dom['#trial'].textContent, '0:08');
const seen = new Set();
drive(a, 3.4, () => {
  if (a.dom['#trial'].textContent !== 'Final lap') return;
  seen.add(a.dom['#hint'].textContent); assert.equal(a.dom['#retryKey'].hidden, true); a.key('KeyR'); a.up('KeyR'); assert.equal(a.get('state'), 'driving', 'R must not restart the final lap');
  if (seen.has('paused')) return;
  seen.add('paused'); a.key('Escape'); assert.match(html(), /Final lap\./); assert.ok(!html().includes('id="restart"')); assert.match(html(), /Give up the final lap/); a.dom['#resume'].onclick();
});
assert.ok(seen.has('Time is up. Finish this lap: it still counts.') && seen.has(''), 'the driver is told once when the clock runs out');
assert.equal(a.get('state'), 'finished'); assert.equal(a.get('leftOf(runs)'), 0); assert.ok(a.get('usedOf(runs)') > 310); assert.ok(a.get('runs.at(-1).ms') > 20000);
assert.match(html(), /Ranked time used/); assert.ok(html().includes('id="free"')); assert.ok(!html().includes('id="again"'));
a.key('KeyR'); assert.equal(a.get('state'), 'finished', 'and no new lap from the results');
const ranked = a.get('bestOf(runs)'), count = a.get('runs.length');
// The best lap of the five minutes goes on the boards when the game is next opened.
await until(() => shown().includes('out of reach'), 'a missing server is reported after a ranked lap'); assert.equal(a.get('taped(tracks.race).ms'), ranked);
down = false; a = await launch();
await until(() => onBoard('daily') === ranked, 'the best ranked lap goes on the daily board'); assert.equal(onBoard('free'), ranked, 'and on the board of every lap');
await until(() => a.get('taped(tracks.race).log') === undefined, 'a posted lap needs no tape');
assert.equal(a.dom['#start span'].textContent, 'Practice');
// The place on the title screen leads to the page of the daily track, with both boards.
await until(() => /#1<i>of 1</.test(a.dom['#spot'].innerHTML), 'the title screen says where the player stands');
assert.equal(a.dom['#today'].hidden, false); a.dom['#today'].onclick(); assert.match(html(), /class="body track"/); assert.match(html(), /<span>Practice<\/span>/); assert.equal(a.dom['#own'].textContent, course.fmt(ranked));
await until(() => shown().includes('Tess T'), 'the page shows the daily board'); assert.ok(shown().includes(course.fmt(ranked)));
await a.dom['#share'].onclick();
assert.ok(clipboard.endsWith('\n' + online.LINKS + '/20815?by=Tess+T&car=comet&beat=' + a.get('bestOf(runs)')), 'the link has a preview with the car'); assert.ok(clipboard.includes(course.fmt(a.get('bestOf(runs)')))); assert.equal(clipboard.split('\n').length, 2); assert.match(clipboard, /^Apex Drifters #1 /);
// Practice: the day's track with no limit on laps, once the five minutes are used. Nothing there changes the result.
a.dom['#dismiss'].onclick(); a.dom['#start'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'free'); assert.equal(a.get('course===daily&&game.course===daily&&run.course===daily'), true);
assert.equal(a.get('ghost.ms'), ranked, 'practice chases the best lap of the day'); assert.equal(a.get('track.pace===tracks.race.pace&&track.pace.length'), 4, 'the same medal times');
a.key('KeyW'); a.advance(3); assert.equal(a.get('state'), 'driving'); a.key('KeyR'); assert.equal(a.get('state'), 'grid', 'R restarts a lap in practice'); assert.equal(a.get('runs.length'), count);
// A slower lap is not worth posting.
drive(a, 3.1); assert.equal(a.get('state'), 'finished'); assert.ok(a.get('run.time') * 1000 > ranked); assert.match(html(), /, Practice</); assert.equal(a.get('taped(tracks.free)'), null);
// The best lap also makes a challenge link, with the player's name in it. It goes through the server, which has the preview.
a.dom['#dare'].onclick(); await settle(); assert.equal(clipboard, online.LINKS + '/20815?by=Tess+T&car=comet&beat=' + ranked); assert.equal(a.dom['#dare'].textContent, 'Link copied');
await until(() => shown().includes('All laps') && shown().includes(course.fmt(ranked)), 'the board of every lap has the ranked lap'); assert.equal(a.get('readGhost().ms'), ranked);
// A faster one goes on the board of every lap, and leaves the board of the ranked laps alone.
a.key('KeyR'); a.key('KeyW'); a.up('KeyW'); a.advance(1.85); a.key('KeyW'); assert.ok(a.get('run.boost') > .5); drive(a);
const loose = Math.round(a.get('run.time') * 1000);
assert.equal(a.get('state'), 'finished'); assert.ok(loose < ranked, 'the lap in practice was meant to be the faster one'); assert.match(html(), /New best!/);
await until(() => shown().includes(course.fmt(loose)), 'a faster lap in practice goes on the board of every lap');
assert.equal(onBoard('free'), loose); assert.equal(onBoard('daily'), ranked); assert.equal(a.get('bestOf(runs)'), ranked); assert.equal(a.get('runs.length'), count);
assert.equal(a.get('readGhost().ms'), loose); assert.equal(a.get('readGhost(tracks.race).ms'), ranked);
// Both boards in full, a tab each.
a.dom['#more'].onclick(); assert.equal(a.get('state'), 'home'); assert.match(html(), /class="body track"/); assert.match(html(), /id="tab-free" aria-pressed="true">All laps/);
await until(() => shown().includes(course.fmt(loose)), 'the board of every lap in full');
a.dom['#tab-daily'].onclick(); await until(() => shown().includes(course.fmt(ranked)) && shown().includes('Ranked laps'), 'the board of the ranked laps in full'); assert.ok(!shown().includes(course.fmt(loose)));
a.dom['#dismiss'].onclick(); a.dom['#today'].onclick(); assert.equal(a.dom['#own'].textContent, course.fmt(ranked));
a.dom['#drive'].onclick(); a.pump(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'free');
a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.equal(a.get('modal.open'), false, 'Escape on the grid of practice goes to the title screen');
a.dom['#start'].onclick(); a.key('KeyW'); a.advance(3); a.key('Escape'); assert.equal(a.get('state'), 'paused'); assert.match(html(), /<h2>Paused</);
a.dom['#quit'].onclick(); assert.equal(a.get('state'), 'home');
practise(); assert.equal(a.get('state'), 'grid', 'maps stay open after the ranked runs');
a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.equal(a.get('course===daily'), true);
// Field of view: previews on the title screen, survives a reload, and junk in storage falls back to the default.
a.advance(.1); assert.equal(a.get('game.fov'), 38); assert.equal(a.get('game.racing'), false);
a.dom['#options'].onclick(); a.dom['#fov'].value = '52'; a.dom['#fov'].oninput(); a.dom['#fov'].onchange(); a.advance(.1);
assert.equal(a.get('game.fov'), 52); assert.equal(a.get('game.racing'), true); assert.match(a.dom['#fovValue'].textContent, /^52°$/);
a.dom['#dismiss'].onclick(); a.advance(.1); assert.equal(a.get('game.racing'), false);
a = await launch(); assert.equal(a.get('fov'), 52);
for (const [junk, want] of [['"wide"', 38], ['500', 60], ['-4', 30], ['{', 38]]) { saved.set('apex.fov', junk); a = await launch(); assert.equal(a.get('fov'), want); }
saved.delete('apex.fov');
// The map keeps its size, and junk in storage falls back to the usual one.
for (const [stored, want] of [['1.5', 1.5], ['"big"', 1], ['99', 3], ['0', .6]]) { saved.set('apex.map', stored); a = await launch(); assert.equal(a.get('mapScale'), want); }
saved.delete('apex.map');
// In a race it is trimmed to its track, on every map, and never into it.
for (const id of a.get('["race",...maps.map(m=>m.id)]')) {
  a.get('enter(' + JSON.stringify(id) + ')'); const {wide, high} = a.get('snug');
  assert.ok(wide <= 240 && high <= 156 && (wide > 226 || high > 147), id + ' fills the map one way'); assert.ok(a.dom['#map'].style['--side'] >= 0 && a.dom['#map'].style['--ends'] >= 0);
}
// The settings have a slider for it as well, which ends where the map stops growing.
a = await launch(); a.dom['#options'].onclick(); assert.equal(a.dom['#mapSize'].max, 230); assert.equal(a.get('mapScale'), 1, 'measuring must not resize the map');
a.dom['#mapSize'].value = '150'; a.dom['#mapSize'].oninput(); a.dom['#mapSize'].onchange(); assert.equal(a.dom['#mapSizeValue'].textContent, '150%'); a.dom['#dismiss'].onclick();
a = await launch(); assert.equal(a.get('mapScale'), 1.5); saved.delete('apex.map');
// Volume: heard in the menu for a moment, kept after a reload, and all the way down is mute, which remembers how loud it was.
a = await launch(); a.get('sound={quiet(){},update(){},playImpact(){},listener:{context:{resume(){}},setMasterVolume(v){this.level=v}}};game.car={}');
const level = () => a.get('sound.listener.level'), turn = v => { a.dom['#volume'].value = v; a.dom['#volume'].oninput(); a.dom['#volume'].onchange(); };
a.dom['#options'].onclick(); turn('50'); assert.equal(level(), .65 / 4); a.pump(); assert.equal(level(), 0, 'the menus are silent'); a.dom['#dismiss'].onclick();
a.dom['#options'].onclick(); turn('5'); turn('0'); assert.equal(a.dom['#volumeValue'].textContent, 'Muted'); assert.equal(level(), 0); a.dom['#dismiss'].onclick();
a = await launch(); assert.equal(a.get('muted'), true); a.dom['#audio'].onclick(); assert.equal(a.get('muted'), false); assert.equal(a.get('loud'), 50);
for (const [junk, want] of [['"loud"', 100], ['900', 100], ['0', 5]]) { saved.set('apex.volume', junk); a = await launch(); assert.equal(a.get('loud'), want); }
saved.delete('apex.volume'); saved.delete('apex.muted');
// Music: a level of its own that follows the volume and mute, with the drums only while driving and no menu open.
a = await launch(); a.get('band={play(name){this.name=name},mix(level,racing){this.level=level;this.racing=racing}};tuneFor=id=>id');
const music = () => a.get('[band.level,band.racing]').join(), playing = () => a.get('band.racing');
a.dom['#options'].onclick(); assert.match(a.dom['#content'].innerHTML, /id="music" min="0" max="100" step="5" value="60"/);
a.dom['#music'].value = '50'; a.dom['#music'].oninput(); a.dom['#music'].onchange(); assert.equal(a.dom['#musicValue'].textContent, '50%'); assert.equal(music(), '0.25,false'); assert.equal(a.get('band.name'), a.get('course.setting.id'));
a.dom['#volume'].value = '50'; a.dom['#volume'].oninput(); assert.equal(music(), '0.0625,false', 'the volume goes for the music too'); a.dom['#dismiss'].onclick();
a.dom['#audio'].onclick(); assert.equal(music(), '0,false'); a.dom['#audio'].onclick(); assert.equal(music(), '0.0625,false');
a.get("grid('attic')"); assert.equal(a.get('band.name'), 'attic', 'each place has its tune'); a.get('start()'); assert.equal(playing(), false);
a.advance(2.5); assert.equal(a.get('state'), 'driving'); assert.equal(playing(), true); a.get('pause()'); assert.equal(playing(), false); a.dom['#resume'].onclick(); assert.equal(playing(), true);
a = await launch(); assert.equal(a.get('music'), 50);
for (const [junk, want] of [['"x"', 60], ['900', 100], ['0', 0]]) { saved.set('apex.music', junk); a = await launch(); assert.equal(a.get('music'), want); }
saved.delete('apex.music'); saved.delete('apex.muted'); saved.delete('apex.volume');
// The ghost of the best lap: there at first, and what is chosen survives a reload. Only a race shows it.
a = await launch(); a.get("ghost={ms:1}");
const chasing = () => a.get("state='driving';var seen=ghostShown()?.ms===1;state='home';seen");
assert.equal(chasing(), true); assert.equal(a.get('ghostShown()'), null);
for (const pick of [false, true, false]) {
  a.dom['#options'].onclick(); a.dom['#chase'].checked = pick; a.dom['#chase'].onchange(); a.dom['#dismiss'].onclick(); assert.equal(chasing(), pick);
}
a = await launch(); assert.equal(a.get('chase'), false);
// It used to be a choice of ghosts, one of them the medal's. Whoever had their best lap hidden still does.
for (const [old, want] of [['both', true], ['best', true], ['medal', false], ['none', false], ['toString', true]]) { saved.set('apex.ghosts', JSON.stringify(old)); a = await launch(); assert.equal(a.get('chase'), want); }
saved.delete('apex.ghosts'); a = await launch();
// Graphics: sharp at first, applied at once and again after a reload.
assert.equal(a.get('game.sharp'), true); a.dom['#options'].onclick(); a.dom['#looks-smooth'].onclick(); a.dom['#dismiss'].onclick(); assert.equal(a.get('game.sharp'), false);
a = await launch(); assert.equal(a.get('game.sharp'), false); saved.set('apex.graphics', '7'); a = await launch(); assert.equal(a.get('game.sharp'), true); saved.delete('apex.graphics');
// The touch buttons can swap sides, and stay that way.
assert.equal(a.get('swap'), false); a.dom['#options'].onclick(); a.dom['#swap-right'].onclick(); a.dom['#dismiss'].onclick();
a = await launch(); assert.equal(a.get('swap'), true); saved.delete('apex.swap'); a = await launch();
// Camera shake: on, unless the device asks for less motion. A choice made here goes before that.
a.advance(.1); assert.equal(a.get('game.shaky'), true);
a.dom['#options'].onclick(); a.dom['#shake'].checked = false; a.dom['#shake'].onchange(); a.dom['#dismiss'].onclick(); a.advance(.1); assert.equal(a.get('game.shaky'), false);
a = await launch(); assert.equal(a.get('shake'), false); saved.delete('apex.shake');
const calm = {matchMedia: q => ({matches: q.includes('reduced-motion')})};
a = await launch(calm); assert.equal(a.get('shake'), false); saved.set('apex.shake', 'true'); a = await launch(calm); assert.equal(a.get('shake'), true); saved.delete('apex.shake');
// The app fills the screen of a computer, with a switch for it that a browser tab does not have.
a.dom['#options'].onclick(); assert.ok(!a.dom['#content'].innerHTML.includes('id="full"')); a.dom['#dismiss'].onclick();
let wants, left, screen = []; const app = {filler: (w, l) => { wants = w; left = l; return {fill: () => screen.push('fill'), leave: () => screen.push('leave'), quit: () => screen.push('quit')}; }};
assert.equal(a.dom['#exit'].hidden, true, 'a browser tab has no way to exit the game');
a = await launch(app); assert.equal(wants(), true); a.dom['#options'].onclick(); assert.match(a.dom['#content'].innerHTML, /id="full" checked/); a.dom['#full'].checked = false; a.dom['#full'].onchange(); a.dom['#dismiss'].onclick(); assert.equal(wants(), false);
a = await launch(app); assert.equal(wants(), false); a.dom['#options'].onclick(); a.dom['#reset-display'].onclick(); a.dom['#dismiss'].onclick(); assert.equal(wants(), true); assert.equal(a.dom['#exit'].hidden, false); a.dom['#exit'].onclick(); assert.deepEqual(screen, ['leave', 'fill', 'quit']);
// Leaving it on purpose lasts until the next launch. Where Esc cannot be had, leaving pauses the race.
left(true); assert.equal(wants(), false); a = await launch(app); assert.equal(wants(), true); practise(); a.key('KeyW'); assert.equal(a.get('state'), 'lights'); left(false); assert.equal(a.get('state'), 'paused'); assert.equal(wants(), true);
saved.delete('apex.full'); a = await launch();
// Everything on a tab goes back to how it came.
assert.equal(a.get('fov'), 38); a.dom['#options'].onclick(); a.dom['#fov'].value = '50'; a.dom['#fov'].oninput(); a.dom['#fov'].onchange(); a.dom['#reset-display'].onclick(); assert.equal(a.get('fov'), 38); assert.ok(a.get('modal.open')); a.dom['#dismiss'].onclick();
for (const k of ['apex.muted', 'apex.volume', 'apex.music', 'apex.fov', 'apex.graphics', 'apex.ghosts', 'apex.shake', 'apex.map']) saved.delete(k); a = await launch();
const before = a.get('course.length'), drill = a.get('tracks.attic.course.length');
now += 86400000; a = await launch();
assert.equal(a.get('runs.length'), 0); assert.equal(a.get('readGhost()'), null); assert.notEqual(a.get('course.length'), before);
// Practice, its ghost and both boards start again with the track. The boards can be seen before the first run, when there is no result to show.
assert.equal(a.get('readGhost(tracks.free)'), null); assert.equal(a.get('taped(tracks.free)'), null); assert.equal(a.dom['#start span'].textContent, 'Race');
assert.equal(a.dom['#today'].hidden, false); a.dom['#today'].onclick(); assert.match(a.dom['#content'].innerHTML, /class="body track new"/);
const tally = () => a.dom['#count'].textContent; await until(() => shown().includes('Finish a lap to join the leaderboard'), 'an empty daily board says how to get on it'); assert.equal(tally(), '0 drivers');
a.dom['#tab-free'].onclick(); await until(() => shown().includes('Finish a lap to join the leaderboard'), 'and so does the board of every lap');
a.dom['#dismiss'].onclick();
// Past tracks: yesterday's track is there to drive again, with the player's result and both boards as the day ended.
assert.equal(a.dom['#round'].textContent, 'Daily #2'); assert.equal(a.dom['#past'].hidden, false);
const ended = () => JSON.stringify([db.prepare("SELECT board, player, ms FROM laps WHERE board LIKE '%/20815/%' ORDER BY board").all(), saved.get('apex.v3.20815'), saved.get('apex.v3.tape.free'), saved.get('apex.v3.tape.daily')]), stood = ended();
a.dom['#past'].onclick(); assert.equal(a.get('state'), 'home'); assert.match(html(), /<h2>Past tracks<\/h2>/); assert.ok(html().includes('id="map-day20815"')); assert.ok(html().includes('Daily #1, 28 Dec'));
// The fastest lap of that day, practice included, came along with its ghost. The slots of the daily track are free for today.
assert.ok(html().includes('<b>' + course.fmt(loose) + '</b>')); assert.equal(saved.get('apex.v3.ghost'), 'null'); assert.equal(saved.get('apex.v3.free'), 'null');
await until(() => /<b>1<\/b><span>You</.test(a.dom['#duo-day20815']?.innerHTML), 'the list says who won the day');
const pastPage = () => { assert.equal(a.get('state'), 'home'); assert.ok(a.get('modal.open')); assert.ok(html().includes('<h2>' + a.get('tracks.day20815.course.name') + '</h2>')); assert.match(html(), /Past tracks</); };
a.dom['#map-day20815'].onclick(); pastPage(); assert.match(html(), /Daily #1, 28 Dec, /); assert.equal(a.dom['#own'].textContent, course.fmt(loose));
await until(() => tally() === 'Final, 1 driver' && shown().includes(course.fmt(ranked)), 'the board of the ranked laps as it ended'); assert.ok(shown().includes('Tess T')); assert.ok(!shown().includes('id="post"'));
a.dom['#tab-free'].onclick(); await until(() => tally() === 'Final, 1 driver' && shown().includes(course.fmt(loose)), 'and the board of every lap');
// Medal times for a past day are worked out when it is opened, and remembered for its card.
a.pump(); assert.equal(a.get('tracks.day20815.pace.length'), 4); assert.ok(a.get('tracks.day20815.pace[0].splits.length') > 6); assert.equal(a.get('paceOn(20815)[3].ms'), a.get('tracks.day20815.pace[3].ms'));
// The best lap of the day came along whole, so it can be watched here.
a.dom['#watch'].onclick(); a.pump(); assert.equal(a.get('reel.play instanceof Reel'), true); assert.equal(a.get('reel.lap.ms'), loose); assert.equal(a.get('game.course.day'), 20815); a.advance(2); a.key('Escape');
pastPage(); assert.equal(ended(), stood);
a.dom['#drive'].onclick(); a.pump();
assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'day20815'); assert.equal(a.get('course.day'), 20815); assert.equal(a.get('course!==daily&&game.course===course&&run.course===course'), true); assert.equal(a.get('course.length'), before);
assert.equal(a.get('ghost.ms'), loose); assert.ok(a.get('ghost.frames.length') > 100, 'the ghost of the day itself'); assert.match(a.dom['#hint'].textContent, /^Daily #1, a past track/);
// Escape on the grid goes back to the page of the track, and so does the pause menu.
a.key('Escape'); pastPage(); a.dom['#drive'].onclick(); a.pump(); a.key('KeyW'); a.advance(3); a.key('Escape'); assert.equal(a.get('state'), 'paused');
a.dom['#quit'].onclick(); pastPage(); a.up('KeyW');
// A lap there shows with the board of that day, which is closed. A slower lap changes nothing.
a.dom['#drive'].onclick(); a.pump(); drive(a, 3.1);
assert.equal(a.get('state'), 'finished'); assert.ok(a.get('run.time') * 1000 > loose); assert.match(html(), /Lap complete/); assert.match(html(), /, Daily #1</); assert.ok(!html().includes('id="share"'));
await until(() => shown().includes('All laps') && shown().includes(course.fmt(loose)), 'the lap shows with the board of every lap that day'); assert.ok(!shown().includes('id="post"'));
assert.equal(a.get('readGhost().ms'), loose);
// Only the last few past days to be driven keep their ghost. The rest keep their time.
a.get('for(let d=1;d<=GHOSTS;d++)shelve({day:d,ms:1000,cones:"",frames:[[0,0,0,0]],splits:[1]})');
assert.equal(a.get('readGhost().ms'), loose); assert.equal(a.get('readGhost().frames.length'), 0); assert.equal(a.get('readGhost().log'), undefined); assert.equal(a.get('watchable(track)'), null); assert.equal(a.get('load(pastKey(1),null).frames.length'), 1); assert.equal(a.get('load(shelfKey,[]).length'), a.get('GHOSTS'));
// A faster lap is kept, ghost and all. With no ghost, the best ranked lap is the one to beat.
a.get('save(pastKey(20815),null)'); a.key('KeyR'); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('ghost.ms'), ranked); assert.equal(a.get('ghost.frames.length'), 0);
a.key('KeyW'); a.up('KeyW'); a.advance(1.85); a.key('KeyW'); assert.ok(a.get('run.boost') > .5); drive(a);
const late = Math.round(a.get('run.time') * 1000);
assert.equal(a.get('state'), 'finished'); assert.ok(late < ranked); assert.match(html(), /New best!/); assert.equal(a.get('readGhost().ms'), late); assert.ok(a.get('readGhost().frames.length') > 100); assert.equal(a.get('load(shelfKey,[])[0]'), 20815);
// None of it reached the server, the result of that day or today's laps and ghosts.
await until(() => shown().includes('All laps'), 'the board of that day again'); await settle();
assert.equal(ended(), stood); assert.equal(a.get('runs.length'), 0); assert.equal(a.get('readGhost(tracks.race)'), null); assert.equal(a.get('readGhost(tracks.free)'), null); assert.equal(a.get('taped(tracks.free)'), null);
assert.ok(![...saved.keys()].some(k => k.includes('undefined')));
// From there to both boards of the day, and back to the list, where the card has the new time.
a.dom['#more'].onclick(); assert.equal(a.get('state'), 'home'); assert.match(html(), /id="tab-free" aria-pressed="true">All laps/); assert.ok(html().includes('id="drive"')); assert.equal(a.dom['#own'].textContent, course.fmt(late));
a.dom['#others'].onclick(); assert.match(html(), /<h2>Past tracks</);
// That lap is too slow for a medal, so the card has none. A lap in the bronze time puts one there.
const slow = saved.get('apex.v3.past.20815'); assert.ok(late > a.get('paceOn(20815)[3].ms')); assert.doesNotMatch(html(), /class="disc"/);
a.get('save(pastKey(20815),{...load(pastKey(20815),null),ms:paceOn(20815)[3].ms})'); a.get('toPast()'); assert.match(html(), /class="disc"[^>]*aria-label="Bronze"/);
saved.set('apex.v3.past.20815', slow); a.get('toPast()');
a.dom['#dismiss'].onclick(); assert.equal(a.get('modal.open'), false); assert.equal(a.get('course===daily'), true);
// The next day has a new daily track, but the same maps and the same best laps to chase.
practise(); assert.equal(a.get('course.length'), drill); assert.equal(a.get('ghost.ms'), practised);
// Each map has its leaderboard on its page, with the player's own row marked.
const openPage = id => { a.dom['#pack'].onclick(); a.dom['#map-' + id].onclick(); };
a.key('Escape'); openPage('kitchen'); assert.ok(a.get('modal.open')); assert.equal(a.get('state'), 'home');
await until(() => shown().includes('No laps yet'), 'an empty board says so'); assert.equal(tally(), '0 drivers');
openPage('attic'); await until(() => shown().includes('Tess T'), 'the attic board lists the lap');
// Another lap while the server is away. The game carries on, and a better lap keeps its tape until the server is back.
a.dom['#drive'].onclick(); a.pump(); down = true;
// This one launches just after green, which has to be on the tape too: driving the tape again gives the same lap.
a.key('KeyW'); a.up('KeyW'); a.advance(1.85); a.key('KeyW'); assert.ok(a.get('run.boost') > .5 && a.get('tape.start[0]') > 0);
drive(a, 3.3);
assert.equal(a.get('state'), 'finished');
const second = Math.round(a.get('run.time') * 1000), quickest = Math.min(second, practised);
assert.equal(replay.replay(a.get('course'), JSON.parse(JSON.stringify(a.get('tape.log')))).time, a.get('run.time'));
await until(() => shown().includes('out of reach'), 'a missing server is reported'); down = false;
assert.equal(db.prepare("SELECT ms FROM laps WHERE board LIKE 'attic%'").get().ms, practised); assert.equal(!!a.get('taped(tracks.attic).log'), second < practised);
a.key('KeyR'); a.key('Escape'); assert.equal(a.get('state'), 'home'); openPage('attic');
await until(() => shown().includes('Tess T'), 'the board comes back'); assert.equal(posted(), 1);
assert.equal(db.prepare("SELECT ms FROM laps WHERE board LIKE 'attic%'").get().ms, quickest, 'the server has the faster lap, launch and all'); assert.ok(shown().includes(course.fmt(quickest))); assert.equal(a.get('taped(tracks.attic).log'), undefined);
// The medal times go by the faster of the lap on the board and the one kept here. The Apex time shows once it is won.
{
  const kept = saved.get('apex.v3.practice'), [apex, gold] = a.get('tracks.attic.pace.map(m=>m.ms)'), me = a.get('glimpse.attic.me'), real = me.ms, medals = () => a.dom['#goals'].innerHTML;
  const lap = (here, there) => { saved.set('apex.v3.practice', JSON.stringify({...JSON.parse(kept), ms: here})); me.ms = there; a.get('opened.medals()'); };
  lap(gold, gold); assert.match(medals(), /Gold<.*Won<.*Secret until/); lap(gold, apex); assert.match(medals(), /Apex<.*Won</); assert.doesNotMatch(medals(), /Secret/); lap(apex, gold); assert.doesNotMatch(medals(), /Secret/);
  saved.set('apex.v3.practice', kept); me.ms = real;
}
// A new name reaches the server from the page about the driver.
a.dom['#dismiss'].onclick(); a.dom['#driver'].onclick(); assert.match(html(), /Your last 30 days/); assert.ok(a.dom['#content'].innerHTML.includes('value="Tess T"'));
a.dom['#nick'].value = '!'; a.dom['#nick'].onchange(); assert.match(a.dom['#nickNote'].textContent, /2 to 16/);
a.dom['#nick'].value = 'Tessa'; a.dom['#nick'].oninput(); assert.doesNotMatch(a.dom['#nickNote'].textContent, /Saved/); a.dom['#nick'].onchange(); assert.equal(a.dom['#nickNote'].textContent, 'Saved.'); assert.ok(a.get('modal.open'));
await until(() => db.prepare('SELECT name FROM players').get().name === 'Tessa', 'the server learns the new name');
a.dom['#dismiss'].onclick(); a = await launch(); assert.equal(a.get('player.name'), 'Tessa'); assert.equal(a.get('player.renamed'), undefined);
// Closing the page with a new name in the box keeps it too, and one that will not do is dropped.
a.dom['#driver'].onclick(); a.dom['#nick'].value = '!'; a.dom['#dismiss'].onclick(); assert.equal(a.get('player.name'), 'Tessa'); a.dom['#driver'].onclick(); a.dom['#nick'].value = 'Tess T'; a.dom['#dismiss'].onclick(); assert.equal(a.get('player.name'), 'Tess T'); await until(() => db.prepare('SELECT name FROM players').get().name === 'Tess T', 'closing the page saves the name');
a.dom['#driver'].onclick(); a.dom['#nick'].value = 'Tessa'; a.dom['#nick'].onkeydown({key: 'Enter'}); assert.ok(a.get('modal.open')); await until(() => db.prepare('SELECT name FROM players').get().name === 'Tessa', 'Enter saves the name'); a.dom['#dismiss'].onclick();
// With no server address the game is as it was: no boards, no tapes kept.
a = await launch({online: false}); a.dom['#pack'].onclick(); assert.ok(!a.dom['#content'].innerHTML.includes('Multiplayer')); a.dom['#map-attic'].onclick(); assert.ok(!html().includes('id="board"'));
a.dom['#driver'].onclick(); assert.ok(!a.dom['#content'].innerHTML.includes('nick')); a.dom['#dismiss'].onclick();
assert.equal(a.dom['#today'].hidden, true, 'no leaderboard to open');
// Signing in, on a database and in browsers of its own. Google is played by this: a code is the number of whoever it is for.
{
  // The way there and back. Only the answer to this trip counts, and only for a while.
  const {url, trip} = await account.setOff('google', 'gi', 'https://apexdrifters.io/'), asks = new URL(url).searchParams, q = more => new URLSearchParams({state: trip.state, ...more}).toString();
  assert.deepEqual([asks.get('client_id'), asks.get('redirect_uri'), asks.get('scope'), asks.get('state')], ['gi', 'https://apexdrifters.io/', 'openid', trip.state]); assert.ok(!url.includes(trip.verifier));
  assert.equal(asks.get('code_challenge'), (await import('node:crypto')).createHash('sha256').update(trip.verifier).digest('base64url'));
  assert.deepEqual(account.backFrom(q({code: '5'}), trip), {provider: 'google', verifier: trip.verifier, back: 'https://apexdrifters.io/', code: '5'}); assert.deepEqual(account.backFrom(q({error: 'access_denied'}), trip), {provider: 'google', refused: true});
  for (const [search, from, at] of [[q({code: '5', state: 'x'}), trip], [q({code: '5'}), null], ['code=5', trip], [q({code: '5'}), trip, trip.at + 3600000]]) assert.equal(account.backFrom(search, from, at), null);
  for (const [origin, pathname, home] of [['https://apexdrifters.io', '/index.html', 'https://apexdrifters.io/'], ['https://apexdrifters.io', '/dev/', 'https://apexdrifters.io/dev/'], ['https://example.com', '/', null], ['null', '/C:/Apex-Drifters.html', null]]) assert.equal(account.homeOf({origin, pathname}), home);

  const held = {saved, db: api.DB, fetch: globalThis.fetch}, mine = api.DB = database(), names = () => mine.raw.prepare('SELECT name FROM players ORDER BY joined').all().map(p => p.name);
  Object.assign(api, {GOOGLE_ID: 'gi', GOOGLE_SECRET: 'gs'});
  globalThis.fetch = async (url, init) => url === 'https://oauth2.googleapis.com/token' ? Response.json({id_token: 'x.' + Buffer.from(JSON.stringify({iss: 'https://accounts.google.com', aud: 'gi', sub: init.body.get('code')})).toString('base64url') + '.x'}) : held.fetch(url, init);
  const home = {origin: 'https://apexdrifters.io', hostname: 'apexdrifters.io', pathname: '/', protocol: 'https:', hash: '', search: ''}, visit = (code, more) => launch({location: home, arrival: () => code ? {provider: 'google', verifier: 'v', back: 'https://apexdrifters.io/', code} : null, ...more});
  const section = () => a.dom['#account']?.innerHTML ?? '', player = () => JSON.parse(a.get('JSON.stringify(player)')), name = text => { a.dom['#nick'].value = text; a.dom['#nick'].onchange(); };
  // The first visit says where to sign in. The page about the driver has the button, which leaves for Google.
  saved = new Map(); let left; a = await visit(null, {leaveFor: async (...to) => left = to}); await until(() => a.dom['#known'].hidden === false, 'the first visit offers to sign in');
  const order = () => { const page = a.dom['#content'].innerHTML; return page.indexOf('id="account"') < page.indexOf('class="numbers"'); };
  a.dom['#known'].onclick(); await until(() => /with-google/.test(section()), 'the button to sign in'); assert.ok(order(), 'in sight on a phone'); assert.doesNotMatch(section(), /with-discord|signout/); a.dom['#with-google'].onclick(); assert.deepEqual(left, ['google', 'gi']);
  name('Tess T'); a.dom['#dismiss'].onclick(); const key = player().key;
  // Who has no account is told about it once, but not in the middle of something. Someone without times may have them elsewhere.
  const offered = () => a.get('modal.open') && /Keep your times/.test(a.dom['#content'].innerHTML), rest = async () => { for (let i = 0; i < 50; i++) await settle(); };
  a = await visit(); await until(() => a.get('modal.open') && /<h2>Sign in<.*brings everything here/.test(a.dom['#content'].innerHTML), 'the offer to someone without times'); a.dom['#skip'].onclick(); a = await visit(); await rest(); assert.ok(!a.get('modal.open'), 'once'); await a.get('rename(player).then(r=>goBy(r))'); saved.delete('apex.offered');
  a = await visit(null, {whoIs: async p => { a.dom['#options'].onclick(); return online.whoIs(p); }, world: () => new Promise(r => ready = r)}); ready({draw() {}, detail() {}, show() {}, reset() {}, event() {}, project: () => [0, 0]}); await rest(); assert.ok(a.get('modal.open') && !offered()); assert.ok(!saved.has('apex.offered'));
  a = await visit(null, {leaveFor: async (...to) => left = to}); await until(offered, 'the offer'); assert.match(a.dom['#content'].innerHTML, /to be Tess T on/); left = null; a.dom['#with-google'].onclick(); assert.deepEqual(left, ['google', 'gi']); a.dom['#skip'].onclick(); assert.equal(a.get('modal.open'), false);
  a = await visit(); await rest(); assert.ok(!offered(), 'only once');
  // Back with a code, the same key is an account, and the page says so.
  a = await visit('100'); await until(() => /Signed in with Google/.test(section()), 'signed in'); assert.match(section(), /in your account now/); assert.ok(!order()); assert.equal(player().key, key); assert.deepEqual(player().logins, ['google']); assert.match(a.dom['#content'].innerHTML, /in your account/);
  // Somewhere else, the same person is the same driver. Whoever was there before makes way.
  const one = saved, id = player().id; saved = new Map([['apex.player', JSON.stringify({key: 'c'.repeat(32), name: 'Stranger'})]]);
  a = await visit('100'); await until(() => /Welcome back, Tess T/.test(section()), 'the same driver again'); assert.equal(player().id, id); assert.equal(player().name, 'Tess T'); assert.ok(a.dom['#content'].innerHTML.includes('value="Tess T"'));
  // Medals, cars and laps go along. What is here first is a stranger's until they sign in, and then it is the account's.
  const day = a.get('day'), lapsOf = () => a.get('load(storageKey,[]).map(r=>r.id).join()'), at = (s, id) => s.set('apex.v3.' + day, JSON.stringify([{id, ms: 30000 + id.length, t: 30, cones: ''}]));
  {
    const phone = saved, tell = async () => { await a.get('sync()'); await rest(); };
    a.get("garage.won={medals:6,golds:['attic'],apex:0};wear('petit.pink.own.own.own.own')"); at(phone, '2-phone'); await tell();
    at(one, '1-pc'); one.set('apex.v3.practice', JSON.stringify({day: a.get('tracks.attic.course.day'), ms: 41000, cones: '', frames: [], splits: []}));
    saved = one; a = await visit(); await until(() => a.get('garage.ride') === 'petit.pink.own.own.own.own', 'the car of the other browser'); assert.equal(a.get('garage.won.medals>=6&&garage.won.golds.includes("attic")'), true); assert.equal(lapsOf(), '1-pc,2-phone'); assert.ok(a.get('leftOf(load(storageKey,[]))') === 240, 'the five minutes are shared');
    await tell(); const settled = JSON.stringify([...one].sort()); await tell(); assert.equal(JSON.stringify([...one].sort()), settled, 'and then nothing changes any more');
    saved = phone; a = await visit(); await until(() => lapsOf() === '1-pc,2-phone', 'and back'); assert.equal(a.get('bestOn(tracks.attic)'), 41000); assert.equal(a.get('readGhost(tracks.attic)'), null, 'the time without a ghost');
    // Nothing is sent or taken in during a race, and it waits its turn. A browser without an account sends nothing.
    now += 1000; a.get("state='driving';wear('comet.own.own.own.own.own')"); await tell(); assert.ok(a.get('syncing')); a.get("state='home'"); await tell(); assert.match(mine.raw.prepare('SELECT data FROM progress').get().data, /"ride":"comet\.own/);
    now -= 1000; a.get('tied=false;clearTimeout(syncing);syncing=null;save(garageKey,garage)'); assert.equal(a.get('syncing'), null); a.get('tied=true');
  }
  // Someone else who signs in on the same browser starts with what is theirs. The laps of the one before stay with that account.
  {
    const held = saved; saved = new Map(held); a = await visit(); a.dom['#driver'].onclick(); await until(() => /signout/.test(section()), 'the way out'); await a.dom['#signout'].onclick(); assert.equal(a.get('player'), null); assert.equal(lapsOf(), '1-pc,2-phone');
    a = await visit('200'); await until(() => /Signed in with Google/.test(section()), 'someone else'); assert.equal(lapsOf(), ''); assert.equal(a.get('garage.won.medals'), 0); assert.equal(mine.raw.prepare('SELECT COUNT(*) AS n FROM progress').get().n, 2);
    await a.dom['#forget'].onclick(); await a.dom['#forget'].onclick(); saved = held;
    // That signed out the key of this browser as well, so it signs in again, and finds everything there.
    a = await visit('100'); await until(() => /Welcome back, Tess T/.test(section()), 'back again'); assert.equal(lapsOf(), '1-pc,2-phone');
  }
  // A new name on one turns up on the other.
  name('Tessa'); await until(() => names().includes('Tessa'), 'the account has a new name'); const two = saved; saved = one; a = await visit(); a.dom['#driver'].onclick(); await until(() => player().name === 'Tessa', 'the other browser hears of it');
  // A stranger cannot have it, and is told.
  saved = new Map(); a = await visit(); a.dom['#nick'].value = 'Ada'; a.dom['#ok'].onclick(); await a.get("rename(player).then(r=>goBy(r))"); a.dom['#driver'].onclick(); name('tessa'); await until(() => /is taken/.test(a.dom['#nickNote'].textContent), 'a taken name'); assert.match(player().name, /^tessa \d{3}$/); assert.equal(a.dom['#nick'].value, player().name);
  // Changing one's mind, and a code that is no good, leave everything as it was.
  a = await launch({location: home, arrival: () => ({provider: 'google', refused: true})}); await until(() => /did not sign in with Google/.test(section()), 'a change of mind');
  down = true; a = await visit('7'); await until(() => /out of reach/.test(section()), 'no server'); down = false; assert.match(player().name, /^tessa \d{3}$/);
  // Signing out forgets the key here. Deleting asks twice, and is for every browser.
  saved = two; a = await visit(); a.dom['#driver'].onclick(); await until(() => /signout/.test(section()), 'the way out'); await a.dom['#signout'].onclick(); assert.equal(a.get('player'), null); await until(() => /signed out/.test(section()) && /with-google/.test(section()), 'signed out'); assert.ok(names().includes('Tessa'));
  saved = one; a = await visit(); a.dom['#driver'].onclick(); await until(() => /id="forget"/.test(section()), 'the way to delete'); await a.dom['#forget'].onclick(); assert.ok(names().includes('Tessa')); await a.dom['#forget'].onclick(); assert.equal(a.get('player'), null); assert.ok(!names().includes('Tessa'));
  ({saved, fetch: globalThis.fetch} = held); api.DB = held.db; delete api.GOOGLE_ID; delete api.GOOGLE_SECRET;
}
// A new player whose first laps are the daily. The name is asked for after the first one, and even when the server is away.
saved.delete('apex.player'); a = await launch();
assert.equal(a.dom['#claim'].hidden, true); down = true; a.dom['#start'].onclick(); drive(a); assert.equal(a.get('state'), 'finished');
const first = a.get('bestOf(runs)'), today = id => db.prepare('SELECT COUNT(*) AS n FROM laps WHERE board = ?').get(id + '/20816/' + replay.RULES).n;
await until(() => shown().includes('out of reach'), 'a missing server is reported'); assert.ok(a.get('leftOf(runs)') > 240); assert.ok(a.dom['#join'].innerHTML.includes('Post ' + course.fmt(first)));
// Skipping it leaves a reminder on the title screen, which leads to the board and the name box.
down = false; a.dom['#dismiss'].onclick(); assert.equal(a.get('state'), 'home'); assert.equal(a.dom['#claim'].hidden, false); assert.ok(a.dom['#claim'].innerHTML.includes(course.fmt(first)));
a = await launch(); assert.equal(a.dom['#claim'].hidden, false, 'the reminder outlives the tab'); a.dom['#claim'].onclick(); assert.match(a.dom['#content'].innerHTML, /class="body track"/);
await until(() => a.dom['#place']?.innerHTML.includes('<b>#1</b> today'), 'the board says where the lap would stand'); 
// Ending the session early gives up the rest of the clock. Then practice is open, and the lap can still be posted.
a.dom['#end'].onclick(); assert.match(a.dom['#end'].textContent, /^Sure\? You lose 4:\d\d$/); assert.ok(a.get('leftOf(load(storageKey,[]))') > 240);
a.dom['#end'].onclick(); assert.equal(a.get('leftOf(runs)'), 0); assert.match(html(), /<span>Practice<\/span>/); assert.ok(!html().includes('id="end"')); assert.equal(a.dom['#own'].textContent, course.fmt(first));
await until(() => a.dom['#place']?.innerHTML.includes('<b>#1</b> today'), 'the best ranked lap is offered for posting'); assert.equal(today('daily'), 0);
a.dom['#nick'].value = 'Una'; a.dom['#post'].onclick();
await until(() => shown().includes('Una'), 'the lap goes on the daily board'); assert.equal(today('daily'), 1); assert.equal(today('free'), 1); assert.equal(a.dom['#claim'].hidden, true, 'no reminder once there is a name');
// When the day is over its boards are closed. A lap that comes late is dropped, and the game carries on.
a.dom['#drive'].onclick(); a.pump(); a.key('KeyW'); a.up('KeyW'); a.advance(1.85); a.key('KeyW'); now += 86400000; drive(a);
assert.equal(a.get('state'), 'finished'); assert.ok(a.get('run.time') * 1000 < first);
await until(() => shown().includes('That day is over'), 'a lap for a day that is over is turned away'); assert.equal(a.get('taped(tracks.free)'), null); assert.equal(today('free'), 1);
// Phones race in landscape: each way into a race asks for it, the menus between maps keep it, and the title screen lets go.
a = await launch(); a.get("var calls = []; window.screen = {orientation: {lock: async way => calls.push(way)}}; document.fullscreenElement = null; document.documentElement = {requestFullscreen: async () => { calls.push('full'); document.fullscreenElement = 1; }}; document.exitFullscreen = async () => { calls.push('exit'); document.fullscreenElement = null; }");
const calls = async () => { await settle(); return a.get('calls.splice(0).join()'); };
practise(); assert.equal(await calls(), '', 'computers keep their window');
a.key('Escape'); a.dom['#dismiss'].onclick(); a.get("matchMedia = q => ({matches: q.includes('coarse')})");
practise(); assert.equal(await calls(), 'full,landscape'); a.dom['#stop'].onclick(); assert.equal(a.get('state'), 'home'); assert.ok(a.get('modal.open')); assert.equal(await calls(), '');
openMap('kitchen'); assert.equal(await calls(), 'landscape', 'already full screen');
a.key('KeyW'); a.advance(2.5); a.dom['#stop'].onclick(); assert.equal(a.get('state'), 'paused'); a.dom['#resume'].onclick(); assert.equal(await calls(), '');
a.dom['#stop'].onclick(); a.dom['#quit'].onclick(); assert.equal(await calls(), ''); a.dom['#dismiss'].onclick(); assert.equal(await calls(), 'exit');
practise(); assert.equal(await calls(), 'full,landscape'); a.key('KeyW'); a.advance(2.5); a.dom['#stop'].onclick(); a.dom['#quit'].onclick(); assert.equal(a.get('state'), 'home'); a.dom['#dismiss'].onclick(); assert.equal(await calls(), 'exit');
// The start button always leads to a race now, ranked or practice, so it turns the phone as well.
a.dom['#start'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(await calls(), 'full,landscape'); a.key('Escape'); assert.equal(a.get('state'), 'home'); assert.equal(await calls(), 'exit');
// An iPhone zooms in or selects text on quick taps. In a race no touch on the controls or the track gets that far, and the other buttons still get their click.
{
  let driving = true;
  const page = a.get('document.body.classList'); page.contains = c => c === 'driving' && driving;
  const stopped = (...inside) => { let hit = false; a.heard.touchstart({target: {closest: s => s.split(',').some(x => inside.includes(x)) || null}, preventDefault() { hit = true; }}); return hit; };
  assert.ok(stopped('#touch', 'button'), 'Drift, Brake and the arrows'); assert.ok(stopped('#touch'), 'between the controls'); assert.ok(stopped(), 'the track');
  assert.ok(!stopped('button'), 'Pause still works'); assert.ok(!stopped('dialog'), 'so do menus');
  driving = false; assert.ok(!stopped(), 'the title screen is left alone'); delete page.contains;
}
// The arrows on screen are one pad: slide between them, press beside them, and the newest finger wins.
{
  const pad = a.dom['#steer'], arrow = key => ({dataset: {key}, classList: {toggle(c, on) { this[c] = on; }}}), at = (pointerId, clientX) => ({pointerId, clientX, preventDefault() {}});
  pad.children = [arrow('left'), arrow('right')]; pad.setPointerCapture = () => {}; pad.getBoundingClientRect = () => ({left: 40, width: 216});
  const x = () => a.get('readInput().x'), lit = () => pad.children.map(b => !!b.classList.active).join();
  practise(); pad.onpointerdown(at(1, 60)); assert.equal(x(), -1); assert.equal(lit(), 'true,false'); assert.equal(a.get('state'), 'grid', 'steering does not start the race');
  pad.onpointermove(at(1, 230)); assert.equal(x(), 1, 'slid across'); assert.equal(lit(), 'false,true'); pad.onpointermove(at(1, 5)); assert.equal(x(), -1, 'past the edge still counts');
  pad.onpointerdown(at(2, 200)); assert.equal(x(), 1); pad.onpointerup(at(1, 5)); assert.equal(x(), 1); pad.onpointerup(at(2, 200)); assert.ok(x() === 0); assert.equal(lit(), 'false,false');
  pad.onpointermove(at(1, 60)); assert.ok(x() === 0, 'a lifted finger does not steer');
  a.key('Escape'); a.dom['#dismiss'].onclick();
  // Dragging instead: the middle is wherever the thumb lands, further steers harder, and turning back works at once.
  a.dom['#options'].onclick(); a.dom['#steering-drag'].onclick(); a.dom['#dismiss'].onclick();
  a.dom['#thumb'].classList.toggle = () => {};
  practise(); pad.onpointerdown(at(1, 100)); assert.ok(x() === 0); pad.onpointermove(at(1, 104)); assert.ok(x() === 0, 'a resting thumb goes straight');
  pad.onpointermove(at(1, 125)); assert.equal(x(), .44); pad.onpointermove(at(1, 75)); assert.equal(x(), -.44); assert.equal(a.get('state'), 'grid');
  pad.onpointermove(at(1, 300)); assert.equal(x(), 1); pad.onpointermove(at(1, 275)); assert.equal(x(), .44, 'the middle came along');
  pad.onpointerup(at(1, 275)); assert.ok(x() === 0); pad.onpointermove(at(1, 400)); assert.ok(x() === 0);
  // A menu lets go of the wheel.
  pad.onpointerdown(at(1, 100)); pad.onpointermove(at(1, 200)); assert.equal(x(), 1); a.key('Escape'); assert.ok(x() === 0); a.dom['#dismiss'].onclick(); pad.onpointerup(at(1, 200));
  a = await launch(); assert.equal(a.get('steering'), 'drag'); saved.set('apex.steering', '"toString"'); a = await launch(); assert.equal(a.get('steering'), 'arrows'); saved.delete('apex.steering'); a = await launch();
  // Sensitivity: each way of steering has its own. With the arrows, less of it eases into the turn, and letting go is still at once.
  const set = (id, value) => { a.dom[id].value = value; a.dom[id].oninput(); a.dom[id].onchange(); };
  const mode = value => a.dom['#steering-' + value].onclick();
  const ready = () => { pad.children = [arrow('left'), arrow('right')]; a.dom['#steer'].children = pad.children; a.dom['#steer'].setPointerCapture = () => {}; a.dom['#steer'].getBoundingClientRect = pad.getBoundingClientRect; a.dom['#thumb'].classList.toggle = () => {}; return a.dom['#steer']; };
  let wheel = ready();
  a.dom['#options'].onclick(); assert.equal(a.get('senseText()'), '100%'); set('#sense', 40);
  mode('drag'); assert.equal(a.dom['#sense'].value, 100); assert.equal(a.dom['#sense'].max, 200); set('#sense', 200); assert.equal(a.dom['#senseValue'].textContent, '200%');
  a.dom['#dismiss'].onclick(); practise();
  wheel.onpointerdown(at(1, 100)); wheel.onpointermove(at(1, 115)); assert.equal(x(), .5); wheel.onpointermove(at(1, 125)); assert.equal(x(), 1, 'half the way at twice the sensitivity'); wheel.onpointerup(at(1, 125));
  a.key('Escape'); a.dom['#dismiss'].onclick(); a.dom['#options'].onclick(); set('#sense', 50); a.dom['#dismiss'].onclick(); practise();
  wheel.onpointerdown(at(1, 100)); wheel.onpointermove(at(1, 150)); assert.equal(x(), .47); wheel.onpointermove(at(1, 200)); assert.equal(x(), 1); wheel.onpointerup(at(1, 200));
  a.key('Escape'); a.dom['#dismiss'].onclick(); a.dom['#options'].onclick(); mode('arrows'); assert.equal(a.dom['#sense'].value, 40); assert.equal(a.dom['#sense'].max, 100); a.dom['#dismiss'].onclick(); practise();
  a.advance(1 / 60); wheel.onpointerdown(at(1, 60)); assert.equal(x(), -.4); a.advance(.2); assert.ok(x() < -.7 && x() > -.9, 'easing in'); a.advance(.2); assert.equal(x(), -1);
  wheel.onpointermove(at(1, 230)); assert.equal(x(), .4, 'the other way starts over'); wheel.onpointerup(at(1, 230)); assert.ok(x() === 0);
  a.key('ArrowLeft'); assert.equal(x(), -1, 'the keyboard is left alone'); a.up('ArrowLeft'); a.key('Escape'); a.dom['#dismiss'].onclick();
  // The height of the controls. The menu makes way while the slider moves, and comes back.
  const shades = []; a.get('document').body.classList.add = c => shades.push('+' + c); a.get('document').body.classList.remove = c => shades.push('-' + c);
  a.dom['#options'].onclick(); shades.length = 0; set('#lift', 60); assert.equal(a.get('document').body.style['--raise'], 60); assert.equal(a.dom['#liftValue'].textContent, '60%'); assert.ok(shades.includes('+placing') && !shades.includes('-placing')); a.pump(); assert.ok(shades.includes('-placing')); a.dom['#dismiss'].onclick();
  a = await launch(); assert.equal(a.get('lift'), 60); assert.equal(a.get('sense.drag'), 50); assert.equal(a.get('sense.arrows'), 40);
  saved.set('apex.lift', '"high"'); saved.set('apex.sense', '{"drag":9999}'); a = await launch(); assert.equal(a.get('lift'), 0); assert.equal(a.get('sense.drag'), 200); assert.equal(a.get('sense.arrows'), 100);
  for (const k of ['apex.lift', 'apex.sense', 'apex.steering']) saved.delete(k); a = await launch();
  // The keys. The on-screen hints go along, and the touch buttons work whatever the keys are.
  const press = (code, key = code, more) => a.key(code, {key, ...more}), ask = id => a.dom['#keys-' + id].onclick(), says = id => a.dom['#keys-' + id].textContent, note = () => a.dom['#keys-note'].textContent;
  assert.equal(a.dom['#cap-steer'].textContent, '← →'); a.dom['#options'].onclick(); assert.equal(says('gas-1'), 'W'); assert.equal(says('slide-1'), '+');
  ask('slide-0'); assert.equal(says('slide-0'), 'Press a key'); press('KeyE', 'e', {repeat: true}); assert.equal(says('slide-0'), 'Press a key');
  press('F5'); assert.match(note(), /cannot be used/); press('ControlLeft', 'Control', {ctrlKey: true}); assert.match(note(), /cannot be used/); press('KeyT', 't', {ctrlKey: true}); assert.equal(says('slide-0'), 'Press a key', 'shortcuts are the browser’s');
  press('Escape'); assert.equal(says('slide-0'), 'Space'); assert.ok(a.get('modal.open')); ask('slide-0'); a.dom['#keys-slide-0'].onblur(); assert.equal(says('slide-0'), 'Space');
  ask('slide-0'); press('ShiftLeft', 'Shift'); assert.equal(says('slide-0'), 'Left Shift'); assert.equal(a.dom['#cap-slide'].textContent, 'Left Shift');
  // A key with something else to do moves over. The only key of an action is traded, or stays when there is nothing to trade.
  ask('gas-1'); press('KeyS', 's'); assert.equal(says('gas-1'), 'S'); assert.equal(says('brake-1'), '+'); assert.equal(note(), 'Brake no longer uses S.');
  ask('gas-0'); press('KeyR', 'r'); assert.equal(says('restart-0'), '↑'); assert.equal(note(), 'Restart lap is now ↑.');
  ask('brake-1'); press('ShiftLeft', 'Shift'); assert.match(note(), /^Left Shift is the only key for Drift\./); assert.equal(says('brake-1'), '+');
  ask('left-1'); press('Semicolon', 'č'); assert.equal(says('left-1'), 'Č', 'as printed on the key'); ask('gas-1'); press('KeyR', 'r'); assert.equal(says('gas-0'), 'S'); assert.equal(says('gas-1'), 'R');
  a.dom['#dismiss'].onclick(); a = await launch(); assert.equal(a.dom['#cap-restart'].textContent, '↑'); assert.equal(a.get("capOf('Semicolon')"), 'Č');
  // Driving with them.
  const slides = () => a.get('readInput().slide'), gas = () => a.get('readInput().z');
  practise(); assert.equal(a.dom['#prompt'].textContent, 'Press S or R to start'); press('KeyW'); assert.equal(a.get('state'), 'grid', 'W is nothing now'); assert.equal(gas(), 0);
  press('ShiftLeft'); assert.equal(slides(), true); a.up('ShiftLeft'); press('Space'); assert.equal(slides(), false); press('Semicolon'); assert.equal(x(), -1); press('ArrowLeft'); a.up('Semicolon'); assert.equal(x(), -1, 'the other key is still held'); a.up('ArrowLeft');
  press('KeyS'); a.advance(3); assert.equal(a.get('state'), 'driving'); assert.equal(gas(), 1); press('ArrowUp'); assert.equal(a.get('state'), 'grid', 'the new restart');
  press('KeyS'); a.advance(3); press('KeyP'); assert.equal(a.get('state'), 'paused'); assert.match(a.dom['#content'].innerHTML, /Restart lap<kbd data-for="restart">↑</); a.dom['#resume'].onclick(); press('Escape'); assert.equal(a.get('state'), 'paused'); a.dom['#quit'].onclick(); a.dom['#dismiss'].onclick();
  a.get("touch=true;keys.add('left');keys.add('slide')"); assert.equal(x(), -1); assert.equal(slides(), true); a.get('keys.clear();touch=false');
  // Enter as the key to restart leaves the buttons of a menu alone.
  a.dom['#options'].onclick(); ask('restart-0'); press('Enter'); a.dom['#dismiss'].onclick(); practise(); press('KeyS'); a.advance(3); press('Escape'); press('Enter'); assert.equal(a.get('state'), 'paused'); a.dom['#resume'].onclick(); press('Enter'); assert.equal(a.get('state'), 'grid'); press('Escape'); a.dom['#dismiss'].onclick();
  a.dom['#options'].onclick(); a.dom['#reset-keys'].onclick(); assert.equal(says('slide-0'), 'Space'); a.dom['#dismiss'].onclick(); assert.equal(a.get('JSON.stringify(binds.keys)===JSON.stringify(KEYBOARD.usual())'), true);
  // Anything odd in the storage means the usual keys.
  const good = binds.KEYBOARD.usual(); assert.deepEqual(binds.readKeys(good), good);
  for (const bad of [7, {}, {...good, gas: [null, null]}, {...good, gas: ['Space', null]}, {...good, gas: ['F5', null]}, {...good, gas: [['KeyW'], null]}]) assert.deepEqual(binds.readKeys(bad), good);
  assert.equal(binds.readKeys({...good, pause: ['KeyM', null]}).pause[0], 'Escape', 'Escape always pauses');
  saved.delete('apex.keys'); a = await launch();
  // A controller. The stick and the triggers work by degrees, and the hints go by what the player drives with.
  const padOf = (id = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index = 0, mapping = 'standard') => ({id, index, mapping, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))});
  let pads = [], c = padOf(); const plug = (...list) => { pads = list; a.get('navigator').getGamepads = () => pads; }, frame = () => a.advance(1 / 60);
  const hit = (n, value = 1, p = c) => { p.buttons[n] = {pressed: value > .1, value}; frame(); }, off = (n, p = c) => hit(n, 0, p), push = (n, v, p = c) => { p.axes[n] = v; frame(); }, tap = (n, p = c) => { hit(n, 1, p); off(n, p); };
  const wants = id => a.dom['#pad-' + id].onclick(), shows = id => a.dom['#pad-' + id].textContent, told = () => a.dom['#pad-note'].textContent, state = () => a.get('state');
  plug(null, null); practise(); frame(); assert.match(a.dom['#prompt'].textContent, /^Press ↑ or W/); plug(null, c); frame(); assert.match(a.dom['#prompt'].textContent, /^Press ↑ or W/, 'being there is not enough');
  push(0, .08); assert.ok(x() === 0, 'a stick at rest'); push(0, -.525); assert.equal(x(), -.5); assert.equal(a.dom['#prompt'].textContent, 'Press Right trigger to start'); assert.equal(a.dom['#cap-steer'].textContent, 'Left stick'); assert.equal(a.dom['#cap-slide'].textContent, 'A');
  const turns = []; for (let v = 0; v <= 1; v += .05) { push(0, v); turns.push(x()); } assert.ok(turns.every((v, i) => !i || v >= turns[i - 1])); assert.ok(new Set(turns).size > 15, 'many steps, not on or off'); assert.equal(turns.at(-1), 1); push(0, 0);
  hit(14); assert.equal(x(), -1, 'the D-pad steers too'); off(14); assert.ok(x() === 0); tap(9); assert.equal(state(), 'grid', 'Start does not leave the grid');
  hit(7); assert.equal(state(), 'lights'); a.advance(3); assert.equal(state(), 'driving'); assert.equal(gas(), 1); hit(7, .525); assert.equal(gas(), .5); hit(6, .525); assert.equal(gas(), -.5); off(6); hit(5); assert.equal(slides(), true); off(5); assert.equal(slides(), false);
  hit(9); assert.equal(state(), 'paused'); a.advance(1); assert.equal(state(), 'paused', 'held is one press'); off(9);
  a.get("$('#dialog').className='side stop'"); tap(9); assert.equal(state(), 'driving'); tap(3); assert.equal(state(), 'grid', 'Y restarts');
  // Steering by degrees is what the lap on the tape has, and what is driven.
  off(7); hit(7); a.advance(3); push(0, .4); a.advance(.5); const tape = a.get('tape.log.steps'); assert.ok(tape.some((v, i) => i % 4 === 1 && v === 35), 'a part of a turn is on the tape'); assert.ok(a.get('run.steer') > .3 && a.get('run.steer') < .4); push(0, 0); off(7);
  plug(); frame(); assert.equal(a.get('joy'), null); plug(null, c); frame();
  press('ArrowUp'); a.up('ArrowUp'); assert.equal(a.dom['#cap-slide'].textContent, 'Space', 'back to the keys'); press('Escape'); a.dom['#quit'].onclick(); a.dom['#dismiss'].onclick();
  // Changing the buttons. The same rules go for these as for the keys, and each list is kept by itself.
  a.dom['#options'].onclick(); assert.equal(a.dom['#on-pad'].hidden, true); a.dom['#device-pad'].onclick(); assert.equal(a.dom['#on-pad'].hidden, false); assert.equal(a.dom['#on-keys'].hidden, true); assert.equal(shows('gas-0'), 'Right trigger'); assert.equal(shows('left-0'), 'Left stick ←');
  wants('slide-0'); assert.equal(shows('slide-0'), 'Press a button'); press('KeyE', 'e'); assert.equal(shows('slide-0'), 'Press a button', 'a key is no answer'); hit(2); assert.equal(shows('slide-0'), 'X'); a.advance(.5); off(2);
  wants('slide-1'); press('Escape'); assert.equal(shows('slide-1'), 'Right bumper'); assert.ok(a.get('modal.open')); wants('slide-1'); wants('slide-1'); assert.equal(shows('slide-1'), 'Right bumper', 'a second click leaves it');
  wants('restart-0'); tap(9); assert.equal(shows('pause-0'), 'Y'); assert.equal(told(), 'Pause is now Y.'); assert.ok(a.get('modal.open')); wants('brake-1'); tap(7); assert.match(told(), /^Right trigger is the only button for Gas\./);
  // Another stick, with the other axis moving along a little.
  wants('left-0'); c.axes[3] = .35; push(2, -.9); push(3, 0); push(2, 0); assert.equal(shows('left-0'), 'Right stick ←'); wants('right-0'); push(2, .9); push(2, 0); assert.equal(shows('right-0'), 'Right stick →'); assert.equal(says('slide-0'), 'Space'); a.dom['#dismiss'].onclick();
  a = await launch(); plug(c);
  practise(); frame(); push(0, .9); assert.ok(x() === 0, 'the left stick is free now'); push(0, 0); push(2, .525); assert.equal(x(), .5); push(2, 0); assert.equal(a.dom['#cap-steer'].textContent, 'Right stick'); hit(2); assert.equal(slides(), true); off(2); press('Escape'); a.dom['#dismiss'].onclick();
  a.dom['#options'].onclick(); a.dom['#device-pad'].onclick(); a.dom['#reset-keys'].onclick(); assert.equal(shows('left-0'), 'Left stick ←'); assert.equal(shows('slide-0'), 'A'); a.dom['#dismiss'].onclick();
  // Two controllers: the one that is used counts. The names go by the brand.
  const other = padOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 1); plug(c, other); practise(); frame(); push(0, -1, other); assert.equal(x(), -1); assert.equal(a.dom['#cap-slide'].textContent, 'Cross'); push(0, 0, other); push(0, 1); assert.equal(x(), 1); assert.equal(a.dom['#cap-slide'].textContent, 'A'); push(0, 0);
  // A wheel whose pedals rest at the far end presses nothing, and a cross that rests beyond 1 is nothing either.
  const wheel2 = padOf('Racing Wheel', 2, ''); wheel2.axes = [0, -1, 3.28]; plug(wheel2); frame(); frame(); assert.equal(state(), 'grid'); assert.ok(x() === 0); push(0, .4, wheel2); assert.equal(x(), .35); assert.equal(a.dom['#cap-steer'].textContent, 'Axis 1');
  // Losing it pauses a lap.
  plug(c); frame(); hit(7); a.advance(3); assert.equal(state(), 'driving'); a.lost({gamepad: c}); assert.equal(state(), 'paused'); a.dom['#quit'].onclick(); a.dom['#dismiss'].onclick(); off(7);
  for (const bad of [7, {...binds.PAD.usual(), gas: ['KeyW', null]}, {...binds.PAD.usual(), gas: ['b0', null]}]) assert.deepEqual(binds.readKeys(bad, binds.PAD), binds.PAD.usual());
  saved.delete('apex.pad'); saved.delete('apex.keys'); a = await launch();
  // The restart button does what R does.
  practise(); assert.equal(a.dom['#retry'].hidden, false); a.dom['#retry'].onclick(); assert.equal(a.get('state'), 'grid');
  a.key('KeyW'); a.advance(3); assert.equal(a.get('state'), 'driving'); a.dom['#retry'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('run.time'), 0);
  a.key('Escape'); a.dom['#dismiss'].onclick();
}
// A challenge link opens the game on its track, says who it is from, and waits for a tap before the race.
const arrive = (lap, more = {}) => launch({location: {origin: 'https://example.com', hostname: 'example.com', pathname: '/', protocol: 'https:', hash: new URL(challenge.gameLink(lap)).hash}, ...more});
a = await arrive({id: 'kitchen', ms: 60000, by: 'Tess T'}); assert.ok(a.get('modal.open')); assert.match(html(), /Tess T challenges you/); assert.match(html(), /Kitchen/); assert.ok(html().includes('1:00.000')); assert.equal(a.get('course===tracks.kitchen.course'), true);
a.dom['#accept'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('mode'), 'kitchen'); assert.equal(a.get('preview'), false); assert.match(a.dom['#best'].innerHTML, /Tess T <b>1:00\.000/);
// The results say how it went, and a friend can be challenged from there with the player's own best.
drive(a); assert.equal(a.get('state'), 'finished'); assert.match(html(), /You beat Tess T by \d+\.\d{3} s\./); const mine = a.get('readGhost().ms');
a.dom['#dare'].onclick(); await settle(); assert.equal(clipboard, online.LINKS + '/kitchen?by=' + a.get('player.name') + '&car=comet&beat=' + mine);
// A slower lap still sends the best one. Other tracks have nothing to do with the challenge.
a.key('KeyR'); drive(a, 3.1); assert.ok(a.get('run.time') * 1000 > mine); a.dom['#dare'].onclick(); await settle(); assert.ok(clipboard.endsWith('beat=' + mine));
a.dom['#dismiss'].onclick(); practise(); assert.doesNotMatch(a.dom['#best'].innerHTML, /Tess T/); a.key('Escape');
// Turning it down leads to the title screen, with the daily track back in place.
a = await arrive({id: 'kitchen', ms: 1000}); assert.match(html(), /You’ve been challenged/); a.dom['#dismiss'].onclick(); assert.equal(a.get('modal.open'), false); assert.equal(a.get('course===daily&&!preview'), true);
// A challenge on today's track is a ranked race while there is time, and one on a past day's opens that track.
a = await arrive({id: course.dayKey(now), ms: 1000, by: 'Una'}); a.dom['#accept'].onclick(); assert.equal(a.get('mode'), a.get('leftOf(runs)') ? 'race' : 'free'); assert.equal(a.get('state'), 'grid');
a = await arrive({id: 20815, ms: 1000, by: 'Una'}); assert.match(html(), /Daily #1/); a.dom['#accept'].onclick(); assert.equal(a.get('mode'), 'day20815'); assert.equal(a.get('course.day'), 20815); assert.equal(a.get('state'), 'grid');
// Links that make no sense open the game as usual.
for (const lap of [{id: 'cellar', ms: 1000}, {id: 'kitchen', ms: -5}, {id: 99999, ms: 1000}, {id: 'free', ms: 1000}]) { a = await arrive(lap); assert.equal(a.get('modal.open') ?? false, false, JSON.stringify(lap)); }
// On a first visit the challenge goes before the name. Whoever races is asked for one with the lap, and whoever does not is asked at once.
{
  const old = saved; saved = new Map(); a = await arrive({id: 'kitchen', ms: 1000, by: 'Una'}); assert.match(html(), /Una challenges you/); a.dom['#dismiss'].onclick(); assert.ok(asks());
  saved = new Map(); a = await arrive({id: 'kitchen', ms: 1000, by: 'Una'}); a.dom['#accept'].onclick(); assert.equal(a.get('state'), 'grid'); assert.equal(a.get('modal.open'), false);
  drive(a); a.dom['#dare'].onclick(); await settle(); assert.match(clipboard, /\/kitchen\?car=comet&beat=\d+$/, 'no name, no by'); saved = old;
}
// A month on, the past tracks have a page of twelve days at a time, newest first, and goes back to the first day and no further.
now += 30 * 86400000; a = await launch(); a.dom['#past'].onclick();
const cards = () => [...a.dom['#content'].innerHTML.matchAll(/id="map-day(\d+)"/g)].map(m => Number(m[1])), last = course.dayKey(now) - 1;
assert.deepEqual(cards(), Array.from({length: 12}, (_, i) => last - i)); assert.ok(a.dom['#content'].innerHTML.includes('id="older"')); assert.ok(!a.dom['#content'].innerHTML.includes('id="newer"'));
a.dom['#older'].onclick(); assert.equal(cards()[0], last - 12); assert.ok(a.dom['#content'].innerHTML.includes('id="newer"'));
a.dom['#older'].onclick(); assert.equal(cards().at(-1), 20815); assert.equal(cards().length, last - 24 - 20815 + 1); assert.ok(!a.dom['#content'].innerHTML.includes('id="older"'));
a.dom['#newer'].onclick(); assert.equal(cards()[0], last - 12);
// Multiplayer: two copies of the game in one room, racing each other through the real room server.
{
  const ROOMS = api.ROOMS = rooms(api); globalThis.WebSocket = function (url) { return ROOMS.connect(url.split('/').at(-1)); };
  // Each game has a clock of its own, so the link between the two is made here instead of by timing messages.
  const visit = async (hash = '', session = new Map()) => {
    // Everyone in here comes without a name, and is asked for one.
    if (!session.size) saved.delete('apex.player');
    let game; const quiet = {origin: 'https://example.com', hostname: 'example.com', pathname: '/', protocol: 'https:', hash};
    game = await launch({location: quiet, sessionStorage: {getItem: k => session.get(k) ?? null, setItem: (k, v) => session.set(k, v), removeItem: k => session.delete(k)},
      Party: class extends Party { sync() { return Promise.resolve(true); } local(at) { return game.get('prev') + at - now; } }});
    return Object.assign(game, {session});
  };
  // Timers go off without moving the clock, or how many there are would decide who wins.
  const quietly = async (...games) => { for (let i = 0; i < 24; i++) { await settle(); if (i % 6 === 3) await ROOMS.idle(); if (i === 11) for (const g of games) g.pump(0); } }, page = g => g.dom['#content'].innerHTML + (g.dom['#party']?.innerHTML ?? '');
  const type = (g, box, text) => { g.get('$("' + box + '")').value = text; };
  // Frames for everyone, on one clock. `hands` drive.
  const hands = new Map(), together = async (seconds, games, done = () => false) => {
    for (let i = 0; i < seconds * 60 && !done(); i++) {
      now += 1000 / 60;
      for (const g of games) {
        if (g.get('state') === 'driving' && hands.has(g)) {
          const run = g.get('run'), a = bot.decide(run, {wide: 1.4, apex: 2.8, exit: 1.4, look: .38, gain: 1.5, damp: .2, pace: hands.get(g).pace, brake: .4, drift: false, early: 0, release: .4}, run.next, hands.get(g).memo);
          for (const [on, code] of [[a.x < -.3, 'KeyA'], [a.x > .3, 'KeyD'], [a.z > 0, 'KeyW'], [a.z < 0, 'KeyS']]) if (on) g.key(code); else g.up(code);
        }
        g.advance(1 / 60);
      }
      await settle(); if (i % 30 === 0) await ROOMS.tick();
    }
    await quietly(...games);
  };
  saved.set('apex.room.rules', JSON.stringify({maps: ['kitchen', 'garage'], laps: 1, size: 3}));
  const h = await visit(); assert.equal(h.dom['#rooms'].hidden, false); h.dom['#rooms'].onclick(); assert.match(page(h), /Create room/);
  // A code or a name that will not do gets a word, and nothing is sent.
  type(h, '#nick', 'Hana'); type(h, '#code', 'ABCDE'); h.dom['#enter'].onclick(); assert.match(h.dom['#notice'].textContent, /five letters/); type(h, '#nick', 'x'); h.dom['#make'].onclick(); assert.equal(ROOMS.all.size, 0);
  type(h, '#nick', 'Hana'); h.dom['#make'].onclick(); await until(() => h.get('party?.room'), 'the room opens'); const {code, rules} = h.get('party.room');
  assert.deepEqual([...rules.maps], ['kitchen', 'garage'], 'a new room has the settings of the last one'); assert.match(page(h), new RegExp('Room ' + code)); assert.match(page(h), /Waiting for another driver/);
  h.dom['#invite'].onclick(); await settle(); assert.equal(clipboard, 'https://example.com/#room=' + code);
  // A friend opens the link, and only has to say yes.
  const f = await visit('#room=' + code); assert.ok(f.get('modal.open')); assert.match(page(f), /You’re invited/); type(f, '#nick', 'Finn'); type(f, '#code', code); f.dom['#enter'].onclick(); await quietly(h, f);
  assert.match(page(h), /Finn/); assert.match(page(f), /Waiting for Hana to start/); assert.match(page(f), /id="pick-attic"[^>]* disabled/); assert.doesNotMatch(page(h).split('id="pick-attic"').at(-1).split('>')[0], /disabled/);
  // Three quick round trips make a ping, and both see both.
  for (let i = 0; i < 3; i++) { for (const g of [h, f]) { g.get('party.asked = null'); g.get('party.probe()'); } await quietly(h, f); }
  for (const g of [h, f]) { assert.ok(g.get('party.ping') >= 1); assert.equal(page(g).match(/\d+ ms<\/small>/g).length, 2, 'a ping for each driver'); } assert.match(page(h), /Host, \d+ ms/);
  // The host changes the settings, and both see it.
  h.dom['#pick-attic'].onclick(); await quietly(h, f); assert.deepEqual([...f.get('party.room.rules.maps')], ['kitchen', 'garage', 'attic']); h.dom['#pick-attic'].onclick(); await quietly(h, f);
  h.dom['#rule-apexes'].checked = false; h.dom['#rule-apexes'].onchange(); await quietly(h, f); assert.equal(f.get('party.room.rules.apexes'), false);
  f.get('wear(lookFor("vintage"))'); await quietly(h, f); assert.equal(h.get('party.room.players[1].paint'), 2); assert.equal(h.get('lookOf(party.room.players[1])'), 'vintage.own.own.own.own.own');
  // A car from a pack goes along with all its parts, and the arrows in the lobby pick the next one. Whoever plays an older copy gets one of the first four.
  f.get('wear("petit.pink.own.tall.duck.own")'); await quietly(h, f); assert.equal(h.get('lookOf(party.room.players[1])'), 'petit.pink.own.tall.duck.own'); assert.equal(h.get('party.room.players[1].paint'), 0); assert.match(page(h), /--paint:#f56fa8/);
  assert.equal(h.get('lookOf({paint:3})'), 'hotrod.own.own.own.own.own'); f.dom['#mine-next'].onclick(); await quietly(h, f); assert.equal(h.get('lookOf(party.room.players[1])'), 'comet.own.own.own.own.own', 'the arrows only stop at cars that are open');
  // Looking at another menu does not leave the room, and the race fetches everyone.
  f.dom['#pack'].onclick(); assert.ok(f.get('party'));
  // Not even a replay does.
  f.get('modal.close();watch(tracks.attic,()=>toMaps())'); f.advance(1); assert.equal(f.get('state'), 'replay'); assert.ok(f.get('run.time') > .9);
  // Both are on phones, where only a tap can fill the screen. Hana has just tapped Start. Finn has not, so his phone turns when he touches the grid.
  for (const g of [h, f]) g.get("var turns = [], tapped = false; matchMedia = q => ({matches: q.includes('coarse')}); window.screen = {orientation: {lock: async way => turns.push(way)}}; document.fullscreenElement = null; document.documentElement = {requestFullscreen: async () => { if (!tapped) throw Error('no tap'); turns.push('full'); document.fullscreenElement = 1; }}; document.exitFullscreen = async () => { turns.push('exit'); document.fullscreenElement = null; }");
  const turns = async (g, tap) => { g.get('tapped = ' + !!tap); tap?.(); await settle(); g.get('tapped = false'); return g.get('turns.splice(0).join()'); };
  h.get('tapped = true'); h.dom['#go'].onclick(); await quietly(h, f);
  assert.equal(await turns(h), 'full,landscape'); assert.equal(await turns(f), ''); assert.equal(await turns(f, () => f.heard.pointerup()), 'full,landscape'); assert.equal(await turns(f, () => f.heard.pointerup()), '', 'once is enough');
  for (const g of [h, f]) { assert.equal(g.get('mode'), 'room'); assert.equal(g.get('state'), 'grid'); assert.equal(g.get('modal.open'), false); assert.equal(g.get('course.id'), 'kitchen'); assert.equal(g.get('reel'), null); assert.equal(g.get('heat.rivals.size'), 1); assert.equal(g.dom['#pips'].hidden, true); }
  assert.notEqual(h.get('run.d'), f.get('run.d')); h.key('KeyW'); assert.equal(h.get('state'), 'grid', 'the gas does not start this race'); h.up('KeyW'); h.key('KeyR'); assert.equal(h.get('mode'), 'room');
  assert.equal(h.get('party.room.phase'), 'racing');
  // The lights stay off until it is time for them. Then they come on one by one, evenly, up to the green.
  assert.match(h.dom['#hint'].textContent, /\nGet ready$/); assert.equal(h.dom['#lights'].hidden, true);
  h.dom['#lights'].children = [0, 1, 2].map(() => ({className: ''})); const lit = [], count = () => { const n = h.get('state') === 'lights' ? h.dom['#lights'].children.filter(l => l.className === 'on').length : 0; if (n > (lit.at(-1)?.n ?? 0)) lit.push({n, at: now}); };
  hands.set(h, {pace: 4.2, memo: {}}); hands.set(f, {pace: 3.7, memo: {}});
  const both = () => h.get('state') === 'driving' && f.get('state') === 'driving'; await together(6, [h, f], () => (count(), both())); assert.ok(both()); assert.deepEqual(lit.map(l => l.n), [1, 2, 3]); for (const [i, l] of lit.entries()) assert.ok(Math.abs((lit[i + 1]?.at ?? now) - l.at - 600) < 40, 'no pause between the lights'); assert.ok(Math.abs(h.get('run.time') - f.get('run.time')) < .02, 'one green light for both');
  f.get('party.ping = 210'); await together(6, [h, f]); assert.match(h.dom['#trial'].textContent, /^(1st|2nd) of 2$/); assert.equal(h.get('run.cones.every(Boolean)'), true);
  const seen = h.get('[...heat.rivals.values()][0]'), there = f.get('run'); assert.ok(Math.hypot(seen.x - there.x, seen.z - there.z) < .4, 'the friend is where they are');
  // In the race the ping is in the corner, and on a name only when it is slow.
  const label = () => { h.get('pingUI()'); return h.get('[...heat.rivals.values()][0].tag.textContent'); };
  h.get('party.ping = 34'); assert.equal(label(), 'Finn 210 ms'); assert.equal(h.dom['#ping'].textContent, 'Ping 34 ms'); h.get('[...heat.rivals.values()][0].last.ping = 40'); assert.equal(label(), 'Finn');
  // Escape opens a menu, but nothing stops. Neither does looking away.
  let before = f.get('run.time'); f.key('Escape'); assert.match(page(f), /The race goes on/); assert.equal(f.get('state'), 'driving'); f.dom['#resume'].onclick(); await together(1, [h, f]); assert.ok(f.get('run.time') > before + .9);
  // A tab that slept catches up with the clock, with nobody at the wheel.
  before = f.get('run.time'); f.key('KeyW'); now += 2000; f.advance(2, 2); h.advance(2, 1 / 60); assert.ok(f.get('run.time') > before + 1.9);
  // The connection drops for a moment, and the race goes on.
  f.get('party.socket').close(); await settle(); f.get('party.connect()'); await quietly(h, f); assert.equal(f.get('party.open'), true); assert.equal(h.get('party.room.phase'), 'racing'); assert.equal(h.get('[...heat.rivals.values()][0].gone'), false);
  const over = g => g.get('state') === 'home'; await together(80, [h, f], () => over(h)); assert.ok(over(h)); assert.match(page(h), /still on the track/); assert.match(page(h), /Racing…/);
  await together(60, [h, f], () => over(f) && h.get('party.room.phase') === 'scores'); for (const g of [h, f]) { assert.ok(over(g)); assert.match(page(g), /Hana.*Finn/s); assert.match(page(g), /\+10.*\+8/s); }
  for (const g of [h, f]) assert.match(page(g), /Next race in<b id="soon">0:\d\d</); assert.match(page(h), /Start now.*End the series/s); assert.doesNotMatch(f.dom['#party'].innerHTML, /Start now/); assert.equal(h.get('course===daily'), true);
  // Laps in a room count nowhere else.
  assert.equal(h.get('readGhost(tracks.kitchen)?.ms'), a.get('readGhost(tracks.kitchen)?.ms')); assert.equal(h.get('leftOf(runs)'), a.get('leftOf(runs)'));
  // The friend reloads the page in the next race. They are back in the room, out of the race, and not in anyone's way.
  // Nobody has to do anything for the next map.
  await together(11, [h, f], () => h.get('state') === 'grid' && f.get('state') === 'grid'); assert.equal(h.get('course.id'), 'garage'); for (const g of [h, f]) { assert.equal(await turns(g), 'landscape', 'the next race keeps the phone as it is'); g.get('matchMedia = () => ({matches: false}); touch = false'); } await together(6, [h, f], both); assert.ok(both()); f.get('party.shut()'); f.get('party.socket').close(); const f2 = await visit('', f.session); await quietly(h, f2);
  assert.equal(f2.get('party.code'), code); assert.equal(h.get('party.room.players.length'), 2); assert.equal(h.get('[...heat.rivals.values()][0].gone'), true); assert.match(page(f2), /still on the track/);
  // Giving up ends it, since nobody else is driving. The series is decided.
  h.key('Escape'); h.dom['#giveup'].onclick(); await quietly(h, f2); assert.equal(h.get('party.room.phase'), 'scores'); assert.match(page(h), /You win!/); assert.match(page(f2), /Hana wins/); assert.match(page(h), /New series/);
  // Everyone else sees the room in the list, and can walk in from there once they have a name.
  {
    const list = g => g.dom['#list']?.innerHTML ?? '', s = await visit(); s.dom['#rooms'].onclick(); await until(() => /Hana/.test(list(s)), 'the list loads'); assert.match(list(s), /Race, 1 lap<.*title="Kitchen, Garage"/); assert.match(list(s), /2 of 3/);
    type(s, '#nick', 'x'); s.dom['#join-' + code].onclick(); assert.equal(s.get('party'), null); type(s, '#nick', 'Sam'); s.dom['#join-' + code].onclick(); await quietly(h, f2, s); assert.equal(s.get('party.code'), code); assert.equal(h.get('party.room.players.length'), 3);
    const t = await visit(); t.dom['#rooms'].onclick(); await until(() => /3 of 3/.test(list(t)), 'the room is full'); assert.match(list(t), /class="full">Full/);
    s.dom['#leave'].onclick(); await quietly(h, f2, t); assert.match(list(t), /2 of 3/); down = true; await quietly(t); assert.match(list(t), /out of reach/); down = false; await quietly(t); assert.match(list(t), /2 of 3/);
  }
  // Driving alone means leaving the room. The seat goes with it.
  f2.dom['#pack'].onclick(); f2.dom['#map-attic'].onclick(); f2.dom['#drive'].onclick(); await quietly(h, f2); assert.equal(f2.get('party'), null); assert.equal(f2.get('mode'), 'attic'); assert.equal(f2.dom['#pips'].hidden, false); assert.equal(h.get('party.room.players.length'), 1); assert.equal(f2.session.size, 0);
  h.dom['#rooms'].onclick(); h.dom['#leave'].onclick(); assert.equal(h.get('party'), null); assert.match(page(h), /Create room/);
  // The other modes, in a room with a password. The link does not give it away, and the game asks for it.
  saved.delete('apex.room.rules'); h.dom['#make'].onclick(); await until(() => h.get('party?.room'), 'another room opens'); const {code: safe} = h.get('party.room'); assert.equal(h.get('party.room.locked'), false);
  assert.doesNotMatch(page(h), /id="lockWord"/); h.dom['#secret'].onclick(); assert.match(page(h), /id="lockWord"/); type(h, '#lockWord', ' tajna '); h.dom['#lock'].onclick(); await quietly(h); assert.equal(h.get('party.room.locked'), true); assert.match(page(h), /Password on/);
  h.dom['#invite'].onclick(); await settle(); assert.ok(!clipboard.includes('tajna')); assert.ok(![...saved.values(), ...h.session.values()].some(v => v.includes('tajna')), 'the password is not kept anywhere');
  { const s = await visit(); s.dom['#rooms'].onclick(); await until(() => s.dom['#list']?.innerHTML?.includes('join-' + safe), 'locked rooms are listed'); assert.match(s.dom['#list'].innerHTML, /Needs a password/); type(s, '#nick', 'Sam'); s.dom['#join-' + safe].onclick(); assert.equal(s.get('party'), null); assert.match(page(s), /Password needed/); assert.match(page(s), new RegExp('value="' + safe)); }
  const k = await visit('#room=' + safe); type(k, '#nick', 'Kai'); type(k, '#code', safe); k.dom['#enter'].onclick(); await quietly(h, k); assert.match(page(k), /Password needed/); assert.match(page(k), /This room has a password/); assert.equal(k.get('party'), null);
  type(k, '#code', safe); type(k, '#word', 'nope'); k.dom['#enter'].onclick(); await quietly(h, k); assert.match(page(k), /not the password/); type(k, '#word', 'tajna'); k.dom['#word'].onkeydown({key: 'Enter'}); await quietly(h, k); assert.equal(k.get('party.room.players.length'), 2); assert.match(page(k), /Protected by a password/);
  h.dom['#unlock'].onclick(); await quietly(h, k); assert.equal(k.get('party.room.locked'), false); type(h, '#lockWord', 'nova'); h.dom['#lock'].onclick(); await quietly(h, k); assert.equal(k.get('party.room.locked'), true);
  // One map in each mode: what the screen says on the way, and the table at the end.
  const set = async (g, ...ids) => { for (const id of ids) { g.dom['#' + id].onclick(); await quietly(h, k); } }, go = async () => { h.dom['#go'].onclick(); await quietly(h, k); hands.set(h, {pace: 4.2, memo: {}}); hands.set(k, {pace: 3.6, memo: {}}); await together(6, [h, k], () => h.get('state') === 'driving' && k.get('state') === 'driving'); }, done = () => over(h) && over(k) && h.get('party.room.phase') === 'scores';
  await set(h, 'pick-bathroom', 'pick-garage', 'mode-attack', 'minutes-1'); assert.equal(k.get('party.room.rules.mode'), 'attack'); assert.equal(k.get('party.room.rules.bumps'), false, 'nobody is in the way of a fast lap'); assert.match(page(k), /The fastest lap counts/); assert.doesNotMatch(page(k), /id="laps-1"/);
  await go(); await together(20, [h, k]); assert.match(h.dom['#trial'].textContent, /^1st of 2, 0:\d\d left$/); await together(130, [h, k], done); assert.ok(done()); assert.match(page(h), /Hana.*Kai/s); assert.match(page(h), /time attack, 1 min/i); assert.match(page(h), /\+10.*\+8/s); assert.equal(Object.values(h.get('party.room.racers')).every(x => x.laps >= 1 && x.best > 20000 && x.ms > 60000), true);
  await set(h, 'again', 'mode-drift'); assert.equal(k.get('party.room.rules.bumps'), true); await go(); await together(10, [h, k]); assert.match(h.dom['#time'].textContent, /^\d+ pts( \+\d+)?$/); await together(70, [h, k], done); assert.ok(done()); assert.match(page(h), /drift contest, 1 min/i); for (const x of Object.values(h.get('party.room.racers'))) assert.ok(x.ms >= 59900 && x.ms <= 60100);
  await set(h, 'again', 'mode-knockout'); assert.match(page(h), /One fewer than there are drivers/); await go(); assert.match(h.dom['#trial'].textContent, /lap 1$/);
  let out = '', won = ''; await together(80, [h, k], () => { if (k.get('state') === 'finished') out = k.dom['#prompt'].textContent + ', ' + k.dom['#hint'].textContent; if (h.get('state') === 'finished') won = h.dom['#prompt'].textContent; return done(); }); assert.ok(done()); assert.equal(out, 'Out, Last on lap 1'); assert.equal(won, 'You win!'); assert.match(page(h), /Winner.*Out, lap 1/s);
  // With three, the first one out watches the other two to the end.
  {
    h.dom['#again'].onclick(); await quietly(h, k); const l = await visit('#room=' + safe), all = [h, k, l]; type(l, '#nick', 'Lou'); type(l, '#code', safe); l.dom['#enter'].onclick(); await quietly(...all); type(l, '#code', safe); type(l, '#word', 'nova'); l.dom['#enter'].onclick(); await quietly(...all);
    l.get('wear(lookFor("hotrod"))'); h.get('wear("beetle.sky.own.own.party.own")'); await quietly(...all); h.dom['#go'].onclick(); await quietly(...all); for (const [g, pace] of [[h, 4.2], [k, 4], [l, 3.3]]) hands.set(g, {pace, memo: {}});
    await together(90, all, () => l.get('state') === 'spectating'); assert.equal(l.get('state'), 'spectating'); assert.equal(h.get('party.room.phase'), 'racing'); assert.equal(l.get('modal.open'), false); assert.equal(l.dom['#prompt'].textContent, '');
    // It starts with the leader, whose car is where they say it is, and in their colour.
    assert.equal(l.get('heat.eye.name'), 'Hana'); assert.match(l.dom['#trial'].textContent, /^Watching Hana, 1st of 2, lap 2$/); assert.equal(l.get('carShown()'), 'beetle.sky.own.own.party.own'); assert.equal(l.get('garage.ride'), 'hotrod.own.own.own.own.own'); assert.ok(!l.get('others()').some(p => p.name === 'Hana'));
    const near = () => { const me = l.get('run'), it = (l.get('heat.eye.name') === 'Hana' ? h : k).get('run'); assert.ok(Math.hypot(me.x - it.x, me.z - it.z) < .6, 'the camera is on the car'); };
    await together(2, all); near(); assert.ok(l.get('run.speed') > 2); assert.ok(Math.abs(l.get('run.time') - h.get('run.time')) < .05); const sent = l.get('heat.sent'); await together(1, all); assert.equal(l.get('heat.sent'), sent, 'whoever is out sends nothing');
    // Switching, round and round. The gas and Restart do nothing.
    l.key('ArrowRight'); assert.equal(l.get('heat.eye.name'), 'Kai'); assert.match(l.dom['#trial'].textContent, /^Watching Kai, 2nd of 2/); near(); l.key('KeyW'); l.key('KeyR'); l.key('ArrowRight', {repeat: true}); assert.equal(l.get('heat.eye.name'), 'Kai'); l.dom['#eye-next'].onclick(); assert.equal(l.get('heat.eye.name'), 'Hana'); l.key('ArrowLeft'); assert.equal(l.get('heat.eye.name'), 'Kai');
    // Kai is out on the second lap, so the camera goes to the winner before the scores come up.
    let last = ''; await together(90, all, () => { if (l.get('state') === 'finished') last = l.get('heat.eye.name') + ': ' + l.dom['#prompt'].textContent; return all.every(over); }); assert.equal(last, 'Hana: Hana wins!'); assert.match(page(l), /Hana.*Winner.*Kai.*Out, lap 2.*Lou.*Out, lap 1/s); assert.equal(l.get('carShown()'), 'hotrod.own.own.own.own.own');
    // Not everyone wants to watch. The scores are there, and the race goes on without them.
    h.dom['#again'].onclick(); await quietly(...all); h.dom['#rule-bumps'].checked = false; h.dom['#rule-bumps'].onchange(); await quietly(...all); h.dom['#go'].onclick(); await quietly(...all); for (const [g, pace] of [[h, 4.2], [k, 4], [l, 3.3]]) hands.set(g, {pace, memo: {}});
    await together(90, all, () => l.get('state') === 'spectating'); l.key('Escape'); assert.ok(over(l)); assert.match(page(l), /still on the track/); assert.equal(h.get('party.room.phase'), 'racing');
    l.dom['#leave'].onclick(); await quietly(...all); await together(90, [h, k], done); assert.ok(done());
  }
  // Kai walks away from the keyboard. There is a warning first, then the race is over for them, and Hana does not have to wait.
  {
    const word = [], other = h.get('party.room.rules.maps[0]') === 'garage' ? 'kitchen' : 'garage'; await set(h, 'again', 'mode-race', 'laps-1', 'pick-' + other); h.dom['#go'].onclick(); await quietly(h, k); hands.set(h, {pace: 4.2, memo: {}}); hands.delete(k);
    await together(25, [h, k], () => { const now = k.dom['#hint'].textContent; if (k.get('state') === 'driving' && now !== word.at(-1)) word.push(now); return k.get('state') === 'finished'; });
    assert.deepEqual(word, ['', ...[8, 7, 6, 5, 4, 3, 2, 1].map(n => 'Get moving, or you are out in ' + n + ' s')], word.join()); assert.equal(k.dom['#prompt'].textContent, 'Out'); assert.equal(h.get('state'), 'driving'); assert.equal(h.get('heat.nudge'), '');
    await together(60, [h, k], done); assert.ok(done()); assert.match(page(h), /DNF/); assert.match(page(h), /<small>Idle<\/small>/); assert.match(page(k), /You were idle, so you sit out/); await together(15, [h, k]); assert.equal(h.get('party.room.phase'), 'scores', 'nobody races alone');
    k.key('KeyB', {repeat: true}); await quietly(h, k); assert.equal(h.get('party.room.wait'), 0, 'something lying on the keyboard is nobody'); k.key('KeyB'); await quietly(h, k); assert.doesNotMatch(k.dom['#party'].innerHTML, /You were idle/); assert.match(k.dom['#party'].innerHTML, /id="soon"/);
    await together(11, [h, k], () => k.get('state') === 'grid'); assert.equal(k.get('state'), 'grid'); assert.equal(h.get('heat.rivals.size'), 1); for (const g of [h, k]) g.get("party.send({t:'out'});backToRoom()"); await quietly(h, k);
  }
  h.dom['#rooms'].onclick(); h.dom['#leave'].onclick(); k.dom['#leave'].onclick();
  // A room that is gone says so.
  await quietly(h); now += 20 * 60000; await ROOMS.tick(); const g = await visit('#room=' + code); type(g, '#nick', 'Gil'); type(g, '#code', code); g.dom['#enter'].onclick(); await quietly(g); assert.match(page(g), /does not exist/); assert.equal(g.get('party'), null);
}
// The cars. Everyone starts with the first pack, and the car and its parts are still there on the next visit.
{
  const own = id => garage.tidyLook(id), html = () => a.dom['#content'].innerHTML, shelf = () => a.dom['#shelf'].innerHTML, kept = () => JSON.parse(saved.get('apex.garage'));
  saved.clear(); saved.set('apex.muted', 'false'); a = await launch(); assert.equal(a.get('garage.ride'), own('comet')); assert.ok(!saved.has('apex.garage'), 'looking around stores nothing');
  a.dom['#cars'].onclick(); assert.match(html(), /<h2>Cars<\/h2>/); assert.match(shelf(), /Gravel Kings.*0 of 6 medals/s); assert.equal(a.get('bayOpen()'), true);
  a.dom['#car-beetle'].onclick(); assert.equal(kept().ride, own('beetle')); assert.equal(a.get('carShown()'), own('beetle'));
  // A locked car can be looked at but not kept, and says what it takes. Nor can a part that goes on one.
  a.dom['#car-petit'].onclick(); assert.equal(a.get('carShown()'), own('petit')); assert.equal(kept().ride, own('beetle')); assert.match(a.dom['#fitted'].innerHTML, /6 medals to unlock Gravel Kings\. You have 0\./);
  a.dom['#bay-paint'].onclick(); a.dom['#part-pink'].onclick(); assert.equal(a.get('carShown()'), 'petit.pink.own.own.own.own'); assert.equal(kept().ride, own('beetle'));
  a.dom['#bay-cars'].onclick(); a.dom['#car-beetle'].onclick(); a.dom['#bay-hat'].onclick(); a.dom['#part-party'].onclick(); assert.equal(kept().ride, 'beetle.own.own.own.party.own');
  // Trying on a locked hat leaves the one that is kept alone, and paint picked meanwhile stays.
  a.dom['#part-crown'].onclick(); assert.match(a.dom['#fitted'].innerHTML, /secret Apex time/); a.dom['#bay-paint'].onclick(); a.dom['#part-sky'].onclick();
  assert.equal(a.get('carShown()'), 'beetle.sky.own.own.crown.own'); assert.equal(kept().ride, 'beetle.sky.own.own.party.own');
  a.dom['#dismiss'].onclick(); assert.equal(a.get('carShown()'), 'beetle.sky.own.own.party.own', 'what was only tried on comes off'); assert.equal(a.get('trying!==null&&bayOpen()'), false);
  a = await launch(); assert.equal(a.get('garage.ride'), 'beetle.sky.own.own.party.own'); a.dom['#ride-next'].onclick(); assert.equal(a.get('garage.ride'), own('vintage')); a.dom['#ride-prev'].onclick(); assert.equal(a.get('garage.ride'), 'beetle.sky.own.own.party.own', 'every car keeps its own parts');
  a.dom['#cars'].onclick(); a.dom['#strip'].onclick(); assert.equal(a.get('garage.ride'), own('beetle')); a.dom['#dismiss'].onclick();
  // Laps driven before there were packs count. Gold on a map gives its hat, and every medal counts once.
  const lap = (id, place) => { const t = a.get('tracks')[id]; saved.set(t.ghostKey, JSON.stringify({day: t.course.day, ms: t.pace[place].ms - 1, cones: '', frames: [], splits: []})); };
  lap('kitchen', 1); lap('attic', 3); a = await launch(); assert.deepEqual({...a.get('garage.won')}.medals, 4); assert.deepEqual([...a.get('garage.won.golds')], ['kitchen']); assert.ok(a.get('unseen().length') > 2);
  a.dom['#cars'].onclick(); assert.equal(a.get('unseen().length'), 0, 'the page has been seen'); a.dom['#bay-hat'].onclick(); assert.match(shelf(), /Chef’s hat<\/span><small class="won">New/); a.dom['#part-chef'].onclick(); assert.equal(kept().ride, 'beetle.own.own.own.chef.own'); a.dom['#dismiss'].onclick();
  // The next medals open a pack, which the results of that lap say, and the way there leads to the cars.
  lap('garage', 3); saved.delete('apex.v3.map.bathroom'); a.dom['#pack'].onclick(); a.dom['#map-bathroom'].onclick(); a.dom['#drive'].onclick(); a.pump(); a.get('track.pace.forEach((m,i)=>m.ms=(i<2?1:200)*1000)'); drive(a);
  assert.equal(a.get('state'), 'finished'); assert.match(html(), /id="spoils".*the Gravel Kings car pack/s); a.dom['#spoils'].onclick(); assert.match(html(), /<h2>Cars<\/h2>/); a.dom['#car-petit'].onclick(); assert.equal(kept().ride, own('petit'));
  // Once open, always open, even if the laps are gone. What a browser has stored can be anything.
  for (const key of [...saved.keys()]) if (key.startsWith('apex.v3.')) saved.delete(key);
  a = await launch(); assert.equal(a.get('garage.ride'), own('petit')); assert.ok(a.get('garage.won.medals') >= 6);
  saved.set('apex.garage', JSON.stringify({ride: 'cuneo.own.own.own.crown.own', looks: {nope: 'x', beetle: 7}, won: {medals: 'many', golds: 'all'}})); a = await launch(); assert.equal(a.get('garage.ride'), garage.START); assert.equal(a.get('lookFor("beetle")'), own('beetle'));
  a.dom['#cars'].onclick(); assert.equal(a.get('game.course===undefined||game.course===course'), true); a.dom['#dismiss'].onclick();
}
console.log('Passed the first visit, all six maps and their pages, launch windows, the five minutes of the daily, practice, pause, finish, ghosts, replays, a tab closed during a lap, the end of the clock, share, challenges, field of view, map size, volume, music, choice of ghosts, graphics, swapped touch buttons, camera shake, daily reset, leaderboards, signing in, past tracks, landscape on phones, the steering pad, steering by dragging, the keys and the controller, the sensitivity and height of the touch controls, the keys, the restart button, the cars and their parts, and multiplayer rooms.');

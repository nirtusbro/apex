// Course, physics and medal checks. Splits the year across worker threads.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {generate, DAILY, LONG, dayKey, LAUNCH, roundNumber, fmt, gapText, reserve, usedOf, leftOf, clockText, bestOf, shareText, medalFor, KERB, WALL} from './dist/js/course.js';
import {mapPack, mapById} from './dist/js/maps.js';
import {SETTINGS, settingOf} from './dist/js/settings.js';
import {Run, tick} from './dist/js/physics.js';
import {bestLap, medalsFrom, human, decide} from './dist/js/bot.js';
import {PACKS, CARS, PARTS, PRIZES, NOTHING, START, readLook, writeLook, tidyLook, colorOf, oldNumber, fromNumber, isOpen, newlyOpen, allowed, mostOf} from './dist/js/garage.js';
import {Tape, snap, replay, playback, Reel, Film, RULES} from './dist/js/replay.js';

const day = dayKey(Date.UTC(2026, 11, 28)), DAYS = 366;
const coneCount = run => run.cones.reduce((a, b) => a + b);

// Every word a day can be named after has its own things beside the track, and all of them can be built.
async function checkStars() {
  // The browser finds Three.js through the import map in index.html. Labels are drawn on a canvas, which is not there either.
  registerHooks({resolve: (name, context, next) => next(name === 'three' ? new URL('./dist/lib/three.module.js', import.meta.url).href : name, context)});
  const pen = new Proxy({}, {get: (o, k) => o[k] ?? (() => pen), set: (o, k, v) => (o[k] = v, true)});
  globalThis.document ??= {createElement: () => ({getContext: () => pen})};
  const {STARS, prop} = await import('./dist/js/props.js'), words = SETTINGS.flatMap(s => s.words);
  assert.deepEqual(Object.keys(STARS).sort(), [...words].sort()); assert.equal(new Set(words).size, words.length);
  for (const [word, {star: [key, r, h, size], more}] of Object.entries(STARS)) {
    for (const k of [key, ...more.flatMap(([kinds]) => kinds)]) assert.ok(prop(k).build().length, word + ': ' + k);
    // The size given is what keeps a thing off the track, so it may not be much larger than that.
    let wide = 0, high = 0;
    for (const {geometry: {attributes: {position: p}}} of prop(key).build()) for (let i = 0; i < p.count; i++) { wide = Math.max(wide, Math.hypot(p.getX(i), p.getZ(i))); high = Math.max(high, p.getY(i)); }
    assert.ok(wide < r * 1.15 + .25 && high < h * 1.1 + .25, word + ' is ' + wide.toFixed(1) + ' wide and ' + high.toFixed(1) + ' high'); assert.ok(size > 0);
  }
}

// The packs and parts: known by ids that fit in a look, and all of them within reach of someone who only drives the six maps.
function checkGarage() {
  const maps = mapPack().map(m => m.id), all = {medals: maps.length * 4, golds: maps, apex: maps.length};
  assert.equal(new Set(CARS.map(c => c.id)).size, CARS.length); assert.ok(PACKS.every(p => p.cars.length === 4)); assert.equal(new Set(PRIZES.map(p => p.id)).size, PRIZES.length);
  for (const {id} of [...CARS, ...Object.values(PARTS).flatMap(k => k.list)]) assert.match(id, /^[a-z0-9]+$/);
  for (const k of Object.values(PARTS)) assert.ok(k.list[0].id === 'own' && !k.list[0].needs && new Set(k.list.map(p => p.id)).size === k.list.length);
  for (const p of PRIZES) { assert.ok(isOpen(p.needs, all) && !isOpen(p.needs, NOTHING), p.id); if (p.needs.gold) assert.ok(maps.includes(p.needs.gold)); }
  assert.ok(PRIZES.filter(p => p.pack).every(p => p.needs.medals <= maps.length * 3), 'no pack asks for the secret medals');
  for (const c of CARS) { const look = tidyLook(c.id); assert.equal(writeLook(readLook(look)), look); assert.match(colorOf(look), /^#[0-9a-f]{6}$/); assert.ok(oldNumber(look) < 4); }
  for (const junk of [undefined, null, 7, '', 'x', 'comet.nope.nope', '__proto__.constructor', 'a'.repeat(999)]) assert.equal(tidyLook(junk), START);
  assert.equal(fromNumber(2), tidyLook('vintage')); assert.equal(allowed('petit.red.own.own.duck.own', NOTHING), START); assert.equal(allowed('beetle.red.fan.own.duck.own', NOTHING), 'beetle.red.own.own.own.own');
  assert.deepEqual(newlyOpen({...NOTHING, medals: 5}, {...NOTHING, medals: 6}).map(p => p.id), ['gravel']); assert.deepEqual(mostOf({medals: 9, golds: ['attic'], apex: 0}, {medals: 2, golds: ['kitchen'], apex: 1}), {medals: 9, golds: ['attic', 'kitchen'], apex: 1});
}
function checkCourse(course, size) {
  const {day: d, path, corners, length, step, crests, bridges, wall} = course;
  assert.ok(length >= size.length[0] && length <= size.length[1], 'length ' + d);
  assert.ok(corners.length >= size.turns[0] && corners.length <= size.turns[1]);
  assert.ok(crests.length && course.ground(crests[0].d) > .75 && course.ground(0) === 0);
  assert.ok(corners.every((c, i) => c.from < c.d && c.d < c.to && (!i || corners[i - 1].to <= c.from + 1e-6)));
  // The loop closes in position and heading, with no kinks.
  for (let i = 0; i < path.length; i++) {
    const p = path[i], q = path[(i + 1) % path.length], gap = Math.hypot(p.x - q.x, p.z - q.z);
    assert.ok(gap > step * .9 && gap < step * 1.1, 'gap ' + d + ' at ' + i);
    assert.ok(Math.cos(p.a - q.a) > .99, 'kink ' + d + ' at ' + i);
  }
  // Barriers of separate sections never overlap, unless one goes over the other on a bridge.
  const crossing = (i, j) => bridges.some(b => [[i, j], [j, i]].some(([p, q]) => Math.abs(p * step - b.d) < 16 && Math.abs(q * step - b.under) < 16));
  for (let i = 0; i < path.length; i += 4) for (let j = i + Math.round(23 / step); j < Math.min(path.length, path.length + i - 23 / step); j += 4)
    assert.ok(crossing(i, j) || (path[i].x - path[j].x) ** 2 + (path[i].z - path[j].z) ** 2 > (2 * wall + 1) ** 2, 'overlap ' + d);

  // Nobody can finish by holding the gas.
  const idle = new Run(course);
  while (!idle.finished && idle.time < 30) idle.step({x: 0, z: 1});
  // A random masher never escapes the barriers or produces bad numbers.
  const mash = new Run(course);
  let seed = d, input = {x: 0, z: 1};
  while (mash.time < 25 && !mash.finished) {
    if (mash.ticks % 30 === 0) { seed = Math.imul(seed, 1103515245) + 12345 | 0; input = {x: (seed >> 8 & 3) - 1.5 > 0 ? 1 : -1, z: seed >> 12 & 7 ? 1 : -1, slide: !!(seed >> 16 & 1)}; }
    mash.step(input); mash.events.length = 0;
    assert.ok(Math.abs(mash.side) < wall && mash.y >= -1e-6 && mash.y < 5 && mash.speed < 40 && Number.isFinite(mash.h), 'escaped ' + d);
  }
  return {idle: idle.finished ? idle.time : null, key: length.toFixed(6)};
}
const checkDay = d => checkCourse(generate(d), DAILY);
function checkPace(course) {
  const {day: d} = course, best = bestLap(course), again = bestLap(course);
  assert.ok(best?.finished && best.time === again.time, 'medal times must be repeatable');
  const pace = medalsFrom(best, course), players = [1, 2, 3].map(seed => human(course, {seed}));
  assert.ok(players.every(p => p.finished), 'fallible driver must be able to finish ' + d);
  assert.equal(best.splits.length, course.corners.length);
  // The bot's careful lap is worth a medal, so bronze is within reach, but never gold.
  assert.ok(medalFor(Math.round(best.time * 1000), pace.map(m => m.ms)) >= 2, 'the careful lap should win bronze or silver on ' + d);
  return {best: best.time, splits: best.splits.map(Math.round), apex: pace[0].ms / 1000, bronze: pace[3].ms / 1000, human: Math.min(...players.map(p => p.time)), cones: coneCount(best) / best.cones.length};
}

// Each map is a different kind of track, so the size limits are loose.
function checkMap(map) {
  assert.equal(checkCourse(map, {length: [330, 640], turns: [8, 17]}).idle, null, map.name + ' needs steering');
  const pace = checkPace(map);
  // Medal times are written down in maps.js. After changing a track or the physics, copy the new lap from here.
  assert.ok(Math.abs(pace.best - map.pace) < .001, map.name + ' pace should be ' + pace.best.toFixed(3));
  assert.deepEqual(map.splits, pace.splits, map.name + ' splits should be ' + pace.splits.join(', '));
  // Landmarks stand clear of the barriers.
  for (const t of map.things) for (const p of map.path) assert.ok(Math.hypot(p.x - t.x, p.z - t.z) > map.wall + t.r, map.name + ' ' + t.key + ' is on the track');
  // A bridge is high and long enough for the road underneath, which is flat.
  for (const b of map.bridges) for (let u = -b.half; u <= b.half; u += .5) { assert.ok(map.ground(b.d + u) > 2.2); assert.equal(map.ground(b.under + u), 0); }
  return pace;
}

if (isMainThread) { checkGarage(); await checkStars(); }
if (!isMainThread) {
  const {from, to, pace, maps} = workerData, out = {days: [], pace: [], maps: []}, pack = mapPack();
  for (const i of maps) out.maps.push({i, ...checkMap(pack[i])});
  for (let d = from; d < to; d++) out.days.push(checkDay(d));
  for (const d of pace) out.pace.push(checkPace(generate(d)));
  parentPort.postMessage(out);
} else {
  assert.equal(dayKey(Date.parse('2026-12-29T00:59:59+01:00')), day);
  assert.equal(dayKey(Date.parse('2026-12-29T01:00:00+01:00')), day + 1);
  // The days are numbered from the one the game launched on.
  assert.equal(LAUNCH, day); assert.equal(roundNumber(day), 1); assert.equal(roundNumber(dayKey(Date.parse('2026-12-29T10:20:00+01:00'))), 2);
  assert.deepEqual(generate(day).path, generate(day).path);
  assert.equal(fmt(59999), '0:59.999'); assert.equal(fmt(60001), '1:00.001');
  assert.equal(gapText(-230), '−0.23'); assert.equal(gapText(410), '+0.41');
  assert.equal(bestOf([{ms: null}, {ms: 36000}, {ms: 27812}]), 27812); assert.equal(bestOf([{ms: null}]), null);
  // The daily challenge is five minutes of driving. A lap may begin while any of it is left.
  assert.equal(usedOf([{t: 100.5, ms: 30000}, {t: 12}, {ms: 26000}, {ms: null}]), 138.5); assert.equal(leftOf([{t: 290}]), 10); assert.equal(leftOf([{t: 290}, {t: 40}]), 0);
  assert.deepEqual(reserve([{id: 'a', t: 299.9}], 'b'), [{id: 'a', t: 299.9}, {id: 'b', ms: null, t: 0}]); assert.equal(reserve([{t: 280}, {t: 20}], 'late'), null); assert.equal(reserve([{t: 320}], 'late'), null);
  assert.deepEqual([300, 299.01, 60, 59.5, .2, 0, -3].map(clockText), ['5:00', '5:00', '1:00', '1:00', '0:01', '0:00', '0:00']);
  const times = [20000, 22000, 25000, 29000];
  assert.deepEqual([20000, 21000, 29000, 29001, null].map(t => medalFor(t, times)), [0, 1, 3, -1, -1]);
  const text = shareText(generate(day), [{ms: null}, {ms: 23400, cones: '1011'}, {ms: 26000, cones: '0000'}], times, 'https://example.com');
  assert.match(text, /^Apex Drifters #1 🥈 0:23\.400\nhttps:\/\/example\.com$/u);
  assert.match(shareText(generate(day), [{ms: null}], times, ''), /DNF/);

  // The place changes every day, visits all seven in a week, and never touches the shape of the track.
  for (let d = day - 400; d < day + 400; d++) for (let i = 1; i < 4; i++) assert.notEqual(settingOf(d), settingOf(d + i));
  const first = Math.ceil(day / 7) * 7;
  assert.equal(new Set(Array.from({length: 7}, (_, i) => settingOf(first + i))).size, SETTINGS.length);
  for (const s of SETTINGS) assert.deepEqual(generate(day, s).path, generate(day).path);
  // Pins one track, so an engine that builds a different one is caught.
  assert.equal(generate(20815).length.toFixed(6), '331.585362');

  // The map pack: six fixed tracks, one per room, none of them a daily track.
  const pack = mapPack();
  assert.deepEqual(pack.map(m => m.name), ['Bathroom', 'Kitchen', 'Living Room', 'Garage', 'Bedroom', 'Attic']);
  pack.forEach((m, i) => assert.deepEqual(m.path, mapPack()[i].path));
  for (const key of ['id', 'day', 'idea', 'tip', 'tint', 'setting']) assert.equal(new Set(pack.map(m => m[key])).size, pack.length, 'maps share a ' + key);
  assert.ok(pack.every(m => m.day < 0), 'a real day must not share its seed with a map');
  assert.equal(pack.filter(m => m.bridges.length).length, 1);
  // Laps set on the attic when it was the practice track still count.
  assert.equal(pack[5].day, -23); assert.equal(pack[5].length.toFixed(6), '562.128059');

  // The leaderboard server lays out one map at a time, and must get the same track.
  for (const m of pack) assert.deepEqual(mapById(m.id).path, m.path);
  assert.equal(mapById('cellar'), null);
  // A tape of a lap drives the same lap again. This driver steers by degrees, as a gamepad does, and launches late.
  const taped = new Run(pack[5]), tape = new Tape(), memo = {};
  while (!taped.finished && taped.time < 120) {
    if (taped.ticks === 12) { taped.launch(2); tape.launch(12, 2); }
    const a = decide(taped, {wide: 1.2, apex: 2.3, exit: 1.2, look: .42, gain: 1.4, damp: .2, pace: 4.2, brake: .4, drift: true, early: .2, release: .4}, taped.next, memo);
    const input = {x: snap(a.x), z: snap(a.z), slide: a.slide};
    tape.add(input); taped.step(input); taped.events.length = 0;
  }
  const again = replay(pack[5], JSON.parse(JSON.stringify(tape.log)));
  assert.ok(taped.finished && tape.steps.length > 4000); assert.equal(again.time, taped.time); assert.deepEqual(again.cones, taped.cones);
  // Watching a saved lap. Its tape gives the lap itself. Without one, or with one from another driving model, its ghost is close.
  const saved = {ms: Math.round(taped.time * 1000), cones: taped.cones.join(''), frames: taped.frames, splits: taped.splits, rules: RULES, log: tape.log};
  const exact = playback(pack[5], saved); assert.ok(exact instanceof Reel);
  for (const lap of [{...saved, log: undefined}, {...saved, rules: RULES - 1}, {...saved, ms: saved.ms - 40}]) assert.ok(playback(pack[5], lap) instanceof Film);
  assert.equal(playback(pack[5], {...saved, log: undefined, frames: []}), null); assert.equal(playback(pack[5], null), null);
  const film = playback(pack[5], {...saved, log: undefined}), heard = {exact: [], film: []};
  let off = 0, gap = 0, lag = 0;
  while (!exact.run.finished || !film.run.finished) {
    for (const [name, {run}] of Object.entries({exact, film})) for (const e of run.events.splice(0)) heard[name].push([e.type, e.index ?? e.grade, run.time]);
    exact.step(); film.step(); assert.ok(film.run.ticks < 120 * 120);
    if (exact.run.finished || film.run.finished) continue;
    off = Math.max(off, Math.hypot(exact.run.x - film.run.x, exact.run.z - film.run.z)); gap = Math.max(gap, Math.abs(exact.run.d - film.run.d)); lag = Math.max(lag, Math.abs(exact.run.y - film.run.y));
  }
  assert.ok(off < .15 && gap < .2 && lag < .2, 'the ghost strays from the lap: ' + [off, gap, lag]);
  assert.equal(exact.run.time, taped.time); assert.equal(Math.round(film.run.time * 1000), saved.ms); assert.deepEqual(film.run.cones, taped.cones); assert.deepEqual(film.run.splits, taped.splits);
  assert.deepEqual(heard.exact[0].slice(0, 2), ['launch', 2]);
  const marks = list => list.filter(e => ['cone', 'miss', 'split'].includes(e[0])).map(e => e[0] + e[1]);
  assert.deepEqual(marks(heard.film), marks(heard.exact));
  // Pins that lap. If the time moves, the driving model changed: raise RULES in replay.js, then put the new time here.
  assert.equal(Math.round(taped.time * 1000), 46218, 'The driving model changed. Raise RULES in replay.js.');

  // Drift boost needs a real slide: tapping it in a straight line gives nothing.
  const flat = {path: Array.from({length: 2000}, (_, i) => ({x: 0, z: i * .5, a: 0, k: 0})), step: .5, length: 1000, kerb: KERB, wall: WALL, corners: [], ground: () => 0, at: (d, o = 0) => ({x: -o, z: d, a: 0, k: 0})};
  const plain = new Run(flat), tapping = new Run(flat);
  while (plain.time < 10) { plain.step({x: 0, z: 1}); tapping.step({x: 0, z: 1, slide: tapping.time % 1 < .7}); }
  assert.ok(tapping.d <= plain.d + .01);
  // Weaving down a straight for boosts must lose time.
  for (const beat of [.7, 1.1, 1.8]) for (const hold of [.6, .8]) {
    const weave = new Run(flat);
    while (weave.time < 10) { const u = weave.time % beat; weave.step({x: (Math.floor(weave.time / beat) % 2 ? 1 : -1) * (u < beat * .55 ? 1 : -1), z: 1, slide: u < beat * hold}); }
    assert.ok(weave.d < plain.d, 'weaving exploit');
  }

  const n = Math.min(8, Math.max(1, availableParallelism() - 2)), size = Math.ceil(DAYS / n), sample = Array.from({length: 24}, (_, i) => day + i * 15);
  const parts = await Promise.all(Array.from({length: n}, (_, i) => new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), {workerData: {from: day + i * size, to: day + Math.min(DAYS, (i + 1) * size), pace: sample.filter((_, j) => j % n === i), maps: pack.map((_, j) => j).filter(j => j % n === i)}});
    w.on('message', resolve); w.on('error', reject);
  })));
  const days = parts.flatMap(p => p.days), pace = parts.flatMap(p => p.pace), mean = k => (pace.reduce((a, p) => a + p[k], 0) / pace.length).toFixed(2);
  assert.equal(days.length, DAYS); assert.equal(new Set(days.map(d => d.key)).size, DAYS);
  const mapped = parts.flatMap(p => p.maps).sort((a, b) => a.i - b.i);
  assert.equal(mapped.length, pack.length);
  console.log(mapped.map(m => pack[m.i].name + ': best ' + m.best.toFixed(1) + ' s, apex ' + m.apex.toFixed(1) + ' s, bronze ' + m.bronze.toFixed(1) + ' s, clumsy driver ' + m.human.toFixed(1) + ' s').join('\n'));
  const lucky = days.filter(d => d.idle !== null).length;
  assert.ok(lucky < DAYS * .05, lucky + ' circuits can be finished without steering');
  // Music: every bar is full, every place has a tune, and each one loops without a click or clipping.
  {
    const {TUNES, BREAKS, melody, compose, tuneFor} = await import('./dist/js/music.js');
    for (const place of [...SETTINGS, ...mapPack().map(m => m.setting)]) assert.ok(TUNES[tuneFor(place.id)], place.id);
    for (const [name, tune] of Object.entries(TUNES)) {
      for (const part of ['A', 'B']) { assert.equal(tune[part][0].split(' ').length, 8); assert.equal(tune[part][1].length, 8); for (const bar of tune[part][1]) assert.equal(melody(bar).reduce((n, x) => n + x.length, 0), 16, name + ': ' + bar); }
      for (const row of [...tune.keys, ...tune.breaks.flatMap(b => Object.values(BREAKS[b]).flat())]) assert.equal(row.length, 16);
      const {bed, drums: [beat]} = await compose(name);
      for (const side of bed) {
        assert.equal(side.length, beat.length);
        let peak = 0; for (let i = 0; i < side.length; i++) { const v = Math.abs(side[i] + beat[i]); if (!(v <= peak)) peak = v; }
        assert.ok(peak > .3 && peak < 1, name + ' peaks at ' + peak);
        assert.ok(Math.abs(side[0] - side.at(-1)) < .02, name + ' clicks as it starts over');
      }
    }
  }
  // The app: its offline copy has every file the game loads, and nothing that is not there. One missing file would stop all of it.
  {
    const {readFileSync, existsSync} = await import('node:fs'), {default: path} = await import('node:path'), {default: vm} = await import('node:vm');
    const heard = {}, kept = new Map(), HOME = 'https://apexdrifters.io/';
    const cache = {addAll: async list => list.forEach(r => kept.set(r.url, new Response('old'))), match: async key => kept.get(key)?.clone(), put: async (key, reply) => void kept.set(key, reply)};
    let asked, site = () => { throw TypeError('offline'); };
    const scope = {addEventListener: (k, f) => heard[k] = f, skipWaiting() {}};
    vm.runInNewContext(readFileSync('dist/sw.js', 'utf8'), {self: scope, location: {href: HOME + 'sw.js'}, URL, Request, caches: {open: async () => cache}, fetch: async (r, how) => { asked = how?.cache; return site(r); }});
    let work = []; heard.install({waitUntil: p => work.push(p)}); await Promise.all(work);
    const listed = [...kept.keys()].map(u => u.slice(HOME.length) || 'index.html'), needed = new Set();
    for (const f of listed) assert.ok(existsSync('dist/' + f), f + ' is in sw.js but not in dist');
    (function follow(f) {
      if (needed.has(f)) return; needed.add(f);
      for (const [, to] of readFileSync('dist/' + f, 'utf8').matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+|three)['"]/g)) follow(to === 'three' ? 'lib/three.module.js' : path.posix.join(path.posix.dirname(f), to));
    })('js/main.js');
    for (const [, f] of readFileSync('dist/style.css', 'utf8').matchAll(/url\("\.\/([^"]+)"\)/g)) needed.add(f);
    for (const [, f] of readFileSync('dist/index.html', 'utf8').matchAll(/(?:href|src)="\.\/([^"]+)"/g)) needed.add(f);
    for (const f of needed) assert.ok(listed.includes(f), f + ' is missing from sw.js');
    for (const {src} of JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8')).icons) assert.ok(existsSync('dist/' + src), src);
    // What the worker answers, as text, or null where it stays out of it.
    const ask = async (url, more) => { let reply = null; const work = []; heard.fetch({request: new Request(url, more), respondWith: p => reply = p, waitUntil: p => work.push(p)}); const text = reply && await (await reply).text(); await Promise.all(work); return text; };
    for (const url of ['', 'index.html', '?room=kitchen#beat=1', 'js/main.js']) assert.equal(await ask(HOME + url), 'old', url + ' without a connection');
    for (const url of [HOME + 'dev/', HOME + 'dev/js/main.js', 'https://apex-api.example.workers.dev/v1/rooms']) assert.equal(await ask(url), null, url);
    assert.equal(await ask(HOME, {method: 'POST'}), null);
    site = () => new Response('new'); assert.equal(await ask(HOME + 'js/main.js'), 'new', 'the site goes before the copy'); assert.equal(asked, 'no-cache', 'and the browser does not answer for it');
    site = () => new Response('broken', {status: 503}); assert.equal(await ask(HOME + 'js/main.js'), 'new', 'and refreshes it');
    // Who is told how to install the game by hand. Chrome and Edge make an offer of their own.
    const {stepsFor} = await import('./dist/js/install.js'), iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
    assert.match(stepsFor(iphone + 'Version/18.5 Mobile/15E148 Safari/604.1', 5).steps[1], /Home Screen/); assert.match(stepsFor(iphone + 'CriOS/140.0 Mobile/15E148 Safari/604.1', 5).steps[1], /Home Screen/);
    assert.equal(stepsFor(iphone + 'Mobile/15E148 Instagram 390.0', 5), null);
    assert.match(stepsFor(mac + 'Version/18.5 Safari/605.1.15', 5).steps[1], /Home Screen/); assert.match(stepsFor(mac + 'Version/18.5 Safari/605.1.15').steps[1], /Dock/); assert.equal(stepsFor(mac + 'Version/16.1 Safari/605.1.15'), null);
    assert.equal(stepsFor(mac + 'Chrome/140.0.0.0 Safari/537.36'), null); assert.equal(stepsFor('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 5), null);
    assert.match(stepsFor('Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 5).steps[1], /Home screen/);
  }
  // The move from the old address: the first player comes back, and the better lap on a track stays.
  {
    const {merged} = await import('./dist/js/move.js'), both = (key, a, b) => JSON.parse(merged(key, JSON.stringify(a), JSON.stringify(b)));
    assert.equal(both('apex.player', {key: 'old'}, {key: 'new'}).key, 'old');
    assert.equal(both('apex.player', null, {key: 'new'}).key, 'new');
    assert.equal(both('apex.v3.map.attic', {day: -23, ms: 9}, {day: -23, ms: 8}).ms, 8);
    assert.equal(both('apex.v3.map.attic', {day: -23, ms: 7}, {day: -23, ms: 8}).ms, 7);
    assert.equal(both('apex.v3.ghost', {day: 1, ms: 7}, {day: 2, ms: 8}).ms, 8);
    assert.deepEqual(both('apex.v3.1', [{id: 'a'}, {id: 'b'}], [{id: 'b'}, {id: 'c'}]).map(r => r.id), ['b', 'c', 'a']);
    assert.equal(both('apex.fov', 45, 50), 50); assert.equal(both('apex.fov', 45, null), 45);
  }
  console.log(DAYS + ' unique circuits. Finishable without steering: ' + lucky + '. Over ' + pace.length + ' days: best ' + mean('best') + ' s, bronze ' + mean('bronze') + ' s, clumsy keyboard driver ' + mean('human') + ' s, cones on the fast line ' + mean('cones') + '.');
}

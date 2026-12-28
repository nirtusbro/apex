// Course, physics and medal checks. Splits the year across worker threads.
import assert from 'node:assert/strict';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {generate, practiceCourse, DAILY, LONG, dayKey, fmt, gapText, reserve, bestOf, shareText, medalFor, WALL} from './dist/js/course.js';
import {SETTINGS, ATTIC, settingOf} from './dist/js/settings.js';
import {Run, tick} from './dist/js/physics.js';
import {bestLap, medalsFrom, human} from './dist/js/bot.js';

const day = dayKey(Date.UTC(2026, 11, 28)), DAYS = 366;
const coneCount = run => run.cones.reduce((a, b) => a + b);

function checkCourse(course, size) {
  const {day: d, path, corners, length, step} = course;
  assert.ok(length >= size.length[0] && length <= size.length[1], 'length ' + d);
  assert.ok(corners.length >= size.turns[0] && corners.length <= size.turns[1]);
  assert.ok(course.jump !== null && course.ground(course.jump) > .9 && course.ground(0) === 0);
  assert.ok(corners.every((c, i) => c.from < c.d && c.d < c.to && (!i || corners[i - 1].to <= c.from + 1e-6)));
  // The loop closes in position and heading, with no kinks.
  for (let i = 0; i < path.length; i++) {
    const p = path[i], q = path[(i + 1) % path.length], gap = Math.hypot(p.x - q.x, p.z - q.z);
    assert.ok(gap > step * .9 && gap < step * 1.1, 'gap ' + d + ' at ' + i);
    assert.ok(Math.cos(p.a - q.a) > .99, 'kink ' + d + ' at ' + i);
  }
  // Barriers of separate sections never overlap.
  for (let i = 0; i < path.length; i += 4) for (let j = i + Math.round(23 / step); j < Math.min(path.length, path.length + i - 23 / step); j += 4)
    assert.ok((path[i].x - path[j].x) ** 2 + (path[i].z - path[j].z) ** 2 > (2 * WALL) ** 2, 'overlap ' + d);

  // Nobody can finish by holding the gas.
  const idle = new Run(course);
  while (!idle.finished && idle.time < 30) idle.step({x: 0, z: 1});
  // A random masher never escapes the barriers or produces bad numbers.
  const mash = new Run(course);
  let seed = d, input = {x: 0, z: 1};
  while (mash.time < 25 && !mash.finished) {
    if (mash.ticks % 30 === 0) { seed = Math.imul(seed, 1103515245) + 12345 | 0; input = {x: (seed >> 8 & 3) - 1.5 > 0 ? 1 : -1, z: seed >> 12 & 7 ? 1 : -1, slide: !!(seed >> 16 & 1)}; }
    mash.step(input); mash.events.length = 0;
    assert.ok(Math.abs(mash.side) < WALL && mash.y >= -1e-6 && mash.y < 4 && mash.speed < 40 && Number.isFinite(mash.h), 'escaped ' + d);
  }
  return {idle: idle.finished ? idle.time : null, key: length.toFixed(6)};
}
const checkDay = d => checkCourse(generate(d), DAILY);
function checkPace(course) {
  const {day: d} = course, best = bestLap(course), again = bestLap(course);
  assert.ok(best?.finished && best.time === again.time, 'medal times must be repeatable');
  const pace = medalsFrom(best), players = [1, 2, 3].map(seed => human(course, {seed}));
  assert.ok(players.every(p => p.finished), 'fallible driver must be able to finish ' + d);
  assert.equal(best.splits.length, course.corners.length);
  return {best: best.time, bronze: pace[3].ms / 1000, human: Math.min(...players.map(p => p.time)), cones: coneCount(best) / best.cones.length};
}

if (!isMainThread) {
  const {from, to, pace} = workerData, out = {days: [], pace: []};
  for (let d = from; d < to; d++) out.days.push(checkDay(d));
  for (const d of pace) out.pace.push(checkPace(generate(d)));
  parentPort.postMessage(out);
} else {
  assert.equal(dayKey(Date.parse('2026-12-29T00:59:59+01:00')), day);
  assert.equal(dayKey(Date.parse('2026-12-29T01:00:00+01:00')), day + 1);
  assert.deepEqual(generate(day).path, generate(day).path);
  assert.equal(fmt(59999), '0:59.999'); assert.equal(fmt(60001), '1:00.001');
  assert.equal(gapText(-230), '−0.23'); assert.equal(gapText(410), '+0.41');
  assert.equal(bestOf([{ms: null}, {ms: 36000}, {ms: 27812}]), 27812); assert.equal(bestOf([{ms: null}]), null);
  assert.equal(reserve([{}, {}, {}], 'fourth'), null);
  const times = [20000, 22000, 25000, 29000];
  assert.deepEqual([20000, 21000, 29000, 29001, null].map(t => medalFor(t, times)), [0, 1, 3, -1, -1]);
  const text = shareText(generate(day), [{ms: null}, {ms: 23400, cones: '1011'}, {ms: 26000, cones: '0000'}], times, 'https://example.com');
  assert.match(text, /^Apex Daily #\d+ 🥈 0:23\.400\nhttps:\/\/example\.com$/u);
  assert.match(shareText(generate(day), [{ms: null}], times, ''), /DNF/);

  // The place changes every day, visits all seven in a week, and never touches the shape of the track.
  for (let d = day - 400; d < day + 400; d++) for (let i = 1; i < 4; i++) assert.notEqual(settingOf(d), settingOf(d + i));
  const first = Math.ceil(day / 7) * 7;
  assert.equal(new Set(Array.from({length: 7}, (_, i) => settingOf(first + i))).size, SETTINGS.length);
  for (const s of SETTINGS) assert.deepEqual(generate(day, s).path, generate(day).path);
  // Pins one track, so an engine that builds a different one is caught.
  assert.equal(generate(20815).length.toFixed(6), '331.585362');

  // Practice is one fixed track, longer than any daily one, in a place no day is given.
  const drill = practiceCourse();
  assert.deepEqual(drill.path, practiceCourse().path);
  assert.equal(drill.length.toFixed(6), '562.128059');
  assert.ok(LONG.length[0] > DAILY.length[1] * 1.4, 'no daily track can be as long as the practice track');
  assert.equal(drill.setting, ATTIC); assert.ok(!SETTINGS.includes(ATTIC));
  assert.equal(checkCourse(drill, LONG).idle, null, 'practice needs steering');
  const drillPace = checkPace(drill);
  assert.ok(drillPace.human < drillPace.bronze * 1.15, 'practice bronze is within reach');

  // Drift boost needs a real slide: tapping it in a straight line gives nothing.
  const flat = {path: Array.from({length: 2000}, (_, i) => ({x: 0, z: i * .5, a: 0, k: 0})), step: .5, length: 1000, corners: [], ground: () => 0, at: (d, o = 0) => ({x: -o, z: d, a: 0, k: 0})};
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
    const w = new Worker(new URL(import.meta.url), {workerData: {from: day + i * size, to: day + Math.min(DAYS, (i + 1) * size), pace: sample.filter((_, j) => j % n === i)}});
    w.on('message', resolve); w.on('error', reject);
  })));
  const days = parts.flatMap(p => p.days), pace = parts.flatMap(p => p.pace), mean = k => (pace.reduce((a, p) => a + p[k], 0) / pace.length).toFixed(2);
  assert.equal(days.length, DAYS); assert.equal(new Set(days.map(d => d.key)).size, DAYS);
  const lucky = days.filter(d => d.idle !== null).length;
  assert.ok(lucky < DAYS * .05, lucky + ' circuits can be finished without steering');
  console.log(DAYS + ' unique circuits. Finishable without steering: ' + lucky + '. Over ' + pace.length + ' days: best ' + mean('best') + ' s, bronze ' + mean('bronze') + ' s, clumsy keyboard driver ' + mean('human') + ' s, cones on the fast line ' + mean('cones') + '.');
}

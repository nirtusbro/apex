// Runs the Worker in Node against a real SQLite database. No Cloudflare account, no network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {database} from './d1.mjs';
import worker from './src/index.js';
import {mapPack} from '../dist/js/maps.js';
import {generate} from '../dist/js/course.js';
import {GAME_URL, LINKS} from '../dist/js/online.js';
import {Run} from '../dist/js/physics.js';
import {decide} from '../dist/js/bot.js';
import {Tape, snap, RULES, check, replay} from '../dist/js/replay.js';

// A lap by a keyboard driver, taped the way main.js tapes one. `pace` sets how hard it pushes.
function lap(course, pace = 4.2) {
  const run = new Run(course), tape = new Tape(), memo = {};
  const plan = {wide: 1.2, apex: 2.3, exit: 1.2, look: .42, gain: 1.4, damp: .2, pace, brake: .4, drift: false, early: .2, release: .4};
  run.launch(2); tape.launch(0, 2);
  while (!run.finished && run.time < 120) {
    const a = decide(run, plan, run.next, memo), input = {x: snap(Math.abs(a.x) > .3 ? Math.sign(a.x) : 0), z: a.z, slide: a.slide};
    tape.add(input); run.step(input); run.events.length = 0;
  }
  assert.ok(run.finished, course.name + ' was not finished');
  return {ms: Math.round(run.time * 1000), log: JSON.parse(JSON.stringify(tape.log))};
}

const env = {DB: database(), VERIFY: 'on'};
const call = async (path, body, e = env) => {
  const reply = await worker.fetch(new Request('https://api.test' + path, body && {method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body)}), e);
  assert.equal(reply.headers.get('access-control-allow-origin'), '*');
  return {status: reply.status, ...await reply.json()};
};
const pack = mapPack(), [bathroom, kitchen] = pack;
const keys = {ada: 'a'.repeat(32), ben: 'b'.repeat(32), cy: 'c'.repeat(32)};
const post = (course, who, {ms, log}, more = {}) => call('/v1/laps', {map: course.id, seed: course.day, rules: RULES, key: keys[who], name: who, ms, log, ...more});
const boardOf = (course, me = '') => call('/v1/boards/' + course.id + '?seed=' + course.day + '&rules=' + RULES + '&me=' + me);

// A tape drives the same lap again, on every map.
const laps = pack.map(c => lap(c));
pack.forEach((c, i) => assert.equal(Math.round(replay(c, laps[i].log).time * 1000), laps[i].ms, c.name));

assert.deepEqual(await boardOf(bathroom), {status: 200, total: 0, top: [], me: null});
const quick = laps[0], slow = lap(bathroom, 3.4);
assert.ok(slow.ms > quick.ms + 500);

// First lap goes on the board, timed by the server.
let r = await post(bathroom, 'ada', slow);
assert.equal(r.status, 200); assert.equal(r.improved, true); assert.match(r.id, /^[0-9a-f]{32}$/);
assert.deepEqual(r.top, [{rank: 1, name: 'ada', ms: slow.ms, you: true}]); assert.deepEqual(r.me, {ms: slow.ms, rank: 1});
const ada = r.id;
// The key is never stored, only what it hashes to.
assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM players').all()).includes(keys.ada));

// A faster driver goes ahead. Each player sees their own row marked.
r = await post(bathroom, 'ben', quick);
assert.deepEqual(r.top.map(t => [t.rank, t.name, t.you]), [[1, 'ben', true], [2, 'ada', false]]); assert.equal(r.total, 2);
r = await boardOf(bathroom, ada);
assert.deepEqual(r.me, {ms: slow.ms, rank: 2}); assert.deepEqual(r.top.map(t => t.you), [false, true]);
// Equal times: whoever set it first stays ahead.
r = await post(bathroom, 'cy', quick);
assert.deepEqual(r.top.map(t => t.name), ['ben', 'cy', 'ada']); assert.deepEqual(r.me, {ms: quick.ms, rank: 2});

// The time on the board is the one the server drove, whatever the browser says.
r = await post(kitchen, 'ada', {ms: 5000, log: laps[1].log});
assert.equal(r.improved, true); assert.equal(r.top[0].ms, laps[1].ms);
assert.equal(env.DB.raw.prepare('SELECT checked FROM laps WHERE board = ?').get('kitchen/' + kitchen.day + '/' + RULES).checked, 1);
// A slower lap changes nothing, and neither does a faster claim on a tape that is not faster.
r = await post(bathroom, 'ben', slow); assert.equal(r.improved, false); assert.equal(r.me.ms, quick.ms);
r = await post(bathroom, 'ben', {ms: 1000, log: slow.log}); assert.equal(r.improved, false); assert.equal(r.me.ms, quick.ms);
// Improving replaces the old lap: one row a player on a board.
r = await post(bathroom, 'ada', quick); assert.equal(r.improved, true); assert.equal(r.total, 3); assert.equal(r.me.ms, quick.ms);
assert.equal(r.me.rank, 3, 'a lap set later goes behind the same time set earlier');

// Several boards at a glance, for the map menu: the record on each, and where the asker stands.
const glance = (maps, me = '') => call('/v1/boards?rules=' + RULES + maps.map(m => '&map=' + m.id + ':' + m.day).join('') + '&me=' + me);
r = await glance([bathroom, kitchen, pack[5]], ada);
assert.deepEqual(r.boards, [
  {map: 'bathroom', total: 3, best: {rank: 1, name: 'ben', ms: quick.ms, you: false}, me: {ms: quick.ms, rank: 3}},
  {map: 'kitchen', total: 1, best: {rank: 1, name: 'ada', ms: laps[1].ms, you: true}, me: {ms: laps[1].ms, rank: 1}},
  {map: 'attic', total: 0, best: null, me: null}]);
assert.deepEqual((await glance([kitchen])).boards, [{map: 'kitchen', total: 1, best: {rank: 1, name: 'ada', ms: laps[1].ms, you: false}, me: null}]);
assert.equal((await glance([])).status, 400); assert.equal((await glance(Array(13).fill(bathroom))).status, 400);
assert.equal((await call('/v1/boards?rules=' + RULES + '&map=bathroom')).status, 400); assert.equal((await call('/v1/boards?map=bathroom:-101')).status, 400);

// A tape from another track does not finish here.
r = await post(bathroom, 'ada', {ms: 20000, log: laps[1].log}); assert.equal(r.status, 422);
// Tapes that are not tapes never reach the physics.
const steps = quick.log.steps;
for (const log of [null, {}, {steps: []}, {steps: [1, 0, 0]}, {steps: [1, 0, 101, 0]}, {steps: [1, .5, 0, 0]}, {steps: [0, 0, 0, 0]}, {steps: [1, 0, 0, 2]}, {steps: [1e9, 0, 100, 0]},
  {steps, launch: [0, 3]}, {steps, launch: [10, 1]}, {steps, launch: [30, 2]}, {steps, launch: [41, 1]}, {steps, launch: 'now'}])
  assert.equal((await post(bathroom, 'ada', {ms: 20000, log})).status, 422, JSON.stringify(log).slice(0, 60));
// A late launch that fits its window is fine.
for (const launch of [null, [0, 1], [19, 2], [20, 1], [40, 1]]) assert.equal(check({steps, launch}), check(quick.log));

// A copy of the game with another track or other rules is told to reload.
assert.equal((await post(bathroom, 'ada', quick, {seed: -999})).status, 409);
assert.equal((await post(bathroom, 'ada', quick, {rules: RULES + 1})).status, 409);
assert.equal((await post(bathroom, 'ada', quick, {map: 'cellar'})).status, 409);
// Bad posts.
assert.equal((await post(bathroom, 'ada', quick, {key: 'short'})).status, 400);
assert.equal((await post(bathroom, 'ada', quick, {ms: 'fast'})).status, 400);
for (const name of ['', 'x', '<b>bold</b>', 'seventeen letters', 7, null]) assert.equal((await post(bathroom, 'ada', quick, {name})).status, 400, String(name));
assert.equal((await call('/v1/laps', '{')).status, 400);
assert.equal((await call('/v1/laps', JSON.stringify({pad: 'x'.repeat(400000)}))).status, 413);
assert.equal((await call('/v1/boards/bathroom')).status, 400);
assert.equal((await call('/v1/nothing')).status, 404);
assert.equal((await worker.fetch(new Request('https://api.test/v1/laps', {method: 'OPTIONS'}), env)).status, 204);

// Names: tidied, changed by the holder of the key, shown on every board.
r = await call('/v1/players', {key: keys.ada, name: '  Ada   L. '}); assert.equal(r.name, 'Ada L.'); assert.equal(r.id, ada);
assert.ok((await boardOf(bathroom)).top.some(t => t.name === 'Ada L.')); assert.equal((await boardOf(kitchen)).top[0].name, 'Ada L.');
assert.equal((await call('/v1/players', {key: keys.ada, name: '!'})).status, 400);

// The rate limiter turns posts away, not readers.
const full = {...env, LIMIT: {limit: async () => ({success: false})}};
assert.equal((await call('/v1/laps', {}, full)).status, 429); assert.equal((await call('/v1/boards/bathroom?seed=1&rules=1', null, full)).status, 200);

// With checking off, the browser's time is taken, as long as it fits the length of the tape. The row says it was not checked.
const trusting = {DB: database(), VERIFY: 'off'};
r = await call('/v1/laps', {map: 'bathroom', seed: bathroom.day, rules: RULES, key: keys.ada, name: 'ada', ...quick}, trusting);
assert.equal(r.improved, true); assert.equal(r.top[0].ms, quick.ms);
assert.equal(trusting.DB.raw.prepare('SELECT checked FROM laps').get().checked, 0);
assert.equal((await call('/v1/laps', {map: 'bathroom', seed: bathroom.day, rules: RULES, key: keys.ben, name: 'ben', ms: 9000, log: quick.log}, trusting)).status, 422);

// The daily track has two boards, with the UTC day as their seed: `daily` for the best lap of a player's five ranked minutes, `free` for any lap.
// The clock here is noon on a day of its own, a millisecond on at each look.
const real = Date.now, today = 20900;
let clock = today * 86400000 + 43200000;
Date.now = () => clock++;
const track = generate(today), ranked = {id: 'daily', day: today}, free = {id: 'free', day: today}, brisk = lap(track), steady = lap(track, 3.4);
assert.ok(steady.ms > brisk.ms + 500);
// A ranked lap is a lap of the day as well, so it goes on both.
r = await post(ranked, 'ada', steady); assert.equal(r.improved, true); assert.deepEqual(r.me, {ms: steady.ms, rank: 1});
assert.deepEqual((await boardOf(free, ada)).me, {ms: steady.ms, rank: 1});
// A faster lap in free play moves the player up the board of every lap, and leaves the ranked board alone.
r = await post(free, 'ada', brisk); assert.equal(r.improved, true); assert.equal(r.me.ms, brisk.ms);
assert.equal((await boardOf(ranked, ada)).me.ms, steady.ms);
// A ranked lap slower than the player's free one counts where it is ranked only. A faster one counts on both.
await post(free, 'ben', brisk); r = await post(ranked, 'ben', steady); assert.equal(r.improved, true); assert.deepEqual(r.me, {ms: steady.ms, rank: 2});
r = await boardOf(free); assert.deepEqual(r.top.map(t => [t.name, t.ms]), [['ada', brisk.ms], ['ben', brisk.ms]]);
await post(free, 'cy', steady); r = await post(ranked, 'cy', brisk); assert.deepEqual(r.top.map(t => t.name), ['cy', 'ada', 'ben']);
r = await boardOf(free); assert.deepEqual(r.top.map(t => [t.name, t.ms]), [['ada', brisk.ms], ['ben', brisk.ms], ['cy', brisk.ms]]);
r = await glance([ranked, free], ada); assert.deepEqual(r.boards.map(b => [b.map, b.total, b.me.ms]), [['daily', 3, steady.ms], ['free', 3, brisk.ms]]);
// The tape is driven on that day's track. A lap of another day's does not finish there.
assert.equal((await post(ranked, 'ada', {ms: 1000, log: lap(generate(today - 1)).log})).status, 422);
// A day's boards take laps on that day only. They can be read at any time.
for (const seed of [today - 1, today + 1, today - 400]) for (const c of [ranked, free]) assert.equal((await post(c, 'ada', brisk, {seed})).status, 410, c.id + ' ' + seed);
assert.equal((await call('/v1/boards/daily?seed=' + (today - 1) + '&rules=' + RULES)).status, 200);
// A lap begun before midnight UTC may arrive a little after it.
clock = (today + 1) * 86400000 + 9 * 60000; assert.equal((await post(free, 'ada', brisk)).status, 200);
clock = (today + 1) * 86400000 + 11 * 60000; assert.equal((await post(free, 'ada', brisk)).status, 410);
// With checking off the day still has to be right, and a ranked lap still goes on both boards.
clock = today * 86400000 + 43200000;
const daily = seed => call('/v1/laps', {map: 'daily', seed, rules: RULES, key: keys.cy, name: 'cy', ...brisk}, trusting);
assert.equal((await daily(today - 1)).status, 410); assert.equal((await daily(today)).improved, true);
assert.deepEqual(trusting.DB.raw.prepare('SELECT board FROM laps WHERE board LIKE ? ORDER BY board').all('%/' + today + '/%').map(l => l.board), ['daily', 'free'].map(b => b + '/' + today + '/' + RULES));
// The tapes of a day go a week after it, at night, but for the top 20 of each board. The boards stay as they ended.
{
  const db = env.DB.raw, board = 'daily/' + today + '/' + RULES, tapes = (b = board) => db.prepare("SELECT COUNT(*) AS n FROM laps WHERE board = ? AND log <> ''").get(b).n;
  for (let i = 0; i < 30; i++) {
    db.prepare('INSERT INTO players (id, name, joined) VALUES (?, ?, 0)').run('filler' + i, 'filler');
    for (const b of [board, 'daily/' + (today + 1) + '/' + RULES, 'bathroom/' + bathroom.day + '/' + RULES]) db.prepare("INSERT INTO laps VALUES (?, ?, ?, '', 0, '{}', ?)").run(b, 'filler' + i, 90000 + i % 7, i);
  }
  const night = async day => { clock = day * 86400000 + 4200000; await worker.scheduled({}, env); }, maps = tapes('bathroom/' + bathroom.day + '/' + RULES), stood = JSON.stringify(await boardOf(ranked, ada));
  await night(today + 7); assert.equal(tapes(), 33, 'a week has not gone by yet');
  await night(today + 8); assert.equal(tapes(), 20); assert.equal(tapes('daily/' + (today + 1) + '/' + RULES), 30); assert.equal(tapes('bathroom/' + bathroom.day + '/' + RULES), maps, 'the maps keep theirs');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM (SELECT log FROM laps WHERE board = ? ORDER BY ms, at LIMIT 20) WHERE log <> ''").get(board).n, 20, 'the top 20 keep theirs');
  assert.equal(JSON.stringify(await boardOf(ranked, ada)), stood); assert.equal((await boardOf(ranked, 'filler0')).total, 33);
  await night(today + 11); assert.equal(tapes('daily/' + (today + 1) + '/' + RULES), 20, 'a missed night is made up for');
  await night(today + 400); assert.equal(tapes(), 20);
}
Date.now = real;

// The counts in `tallies` give the same totals and ranks as looking at every lap, whatever happens to the laps, ties included.
{
  const fresh = {DB: database(), VERIFY: 'off'}, db = fresh.DB.raw, hex = i => i.toString(16).padStart(32, '0'), dice = n => Math.floor(Math.random() * n);
  for (let i = 0; i < 400; i++) db.prepare("INSERT INTO players VALUES (?, 'someone', 0)").run(hex(i));
  const put = db.prepare("INSERT INTO laps VALUES ('attic/1/1', ?, ?, '', 0, '', ?) ON CONFLICT (board, player) DO UPDATE SET ms = excluded.ms, at = excluded.at WHERE excluded.ms < laps.ms");
  for (let at = 1; at <= 1500; at++) {
    put.run(hex(dice(400)), 20000 + dice(300) * 10, at);
    if (at % 50 === 0) db.prepare('DELETE FROM laps WHERE player = ?').run(hex(dice(400)));
  }
  const order = db.prepare('SELECT player, ms FROM laps ORDER BY ms, at').all(); assert.ok(order.length > 300);
  for (const [i, {player, ms}] of order.entries()) {
    const r = await call('/v1/boards/attic?seed=1&rules=1&me=' + player, null, fresh);
    assert.equal(r.total, order.length); assert.deepEqual(r.me, {ms, rank: i + 1});
  }
  // Counting the laps that were there before the table, as the migration does, comes to the same.
  const kept = () => db.prepare('SELECT * FROM tallies WHERE n > 0 ORDER BY board, slot').all(), before = kept();
  const sql = readFileSync(new URL('./migrations/0003_tallies.sql', import.meta.url), 'utf8');
  db.exec('DROP TRIGGER laps_added; DROP TRIGGER laps_improved; DROP TRIGGER laps_removed; DROP TABLE tallies'); db.exec(sql);
  assert.deepEqual(kept(), before);
}

// Challenge links used to lead here. They are sent on to where they are now.
const sent = async path => { const reply = await worker.fetch(new Request('https://api.test' + path), {}); assert.equal(reply.status, 302, path); return reply.headers.get('location'); };
assert.equal(await sent('/c/kitchen?by=Tess+T&beat=26913'), LINKS + '/kitchen?by=Tess+T&beat=26913'); assert.equal(await sent('/c/cellar?beat=1000'), GAME_URL);

r = await call('/');
assert.deepEqual([r.rules, r.checks], [RULES, true]);
console.log('Passed boards, ranks, ties, records at a glance, server timing, refused tapes, outdated games, names, rate limit, unchecked mode, the daily boards, old tapes, counted ranks and old challenge links. Laps: ' + laps.map((l, i) => pack[i].name + ' ' + (l.ms / 1000).toFixed(1) + ' s, ' + l.log.steps.length / 4 + ' steps').join('; ') + '.');

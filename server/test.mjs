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

// Accounts. Google and Discord are played by this: a code is the number of whoever it is for, and good with the verifier it was made for.
{
  const real = globalThis.fetch, outside = [];
  globalThis.fetch = async (url, {body, headers} = {}) => {
    outside.push(String(url)); const f = Object.fromEntries(new URLSearchParams(body));
    if (url === 'https://oauth2.googleapis.com/token') {
      if (f.client_secret !== 'gs' || f.code_verifier !== 'v' || f.redirect_uri !== 'https://apexdrifters.io/' || f.code === 'stale') return Response.json({error: 'invalid_grant'}, {status: 400});
      return Response.json({id_token: 'x.' + Buffer.from(JSON.stringify({iss: 'https://accounts.google.com', aud: f.code === 'theirs' ? 'another game' : 'gi', sub: f.code})).toString('base64url') + '.x'});
    }
    if (url === 'https://discord.com/api/v10/oauth2/token') return Response.json({access_token: f.code});
    if (url === 'https://discord.com/api/v10/users/@me') return Response.json({id: headers.authorization.slice(7)});
    throw Error('Nobody there: ' + url);
  };
  const shop = {DB: database(), VERIFY: 'off', GOOGLE_ID: 'gi', GOOGLE_SECRET: 'gs', DISCORD_ID: 'di', DISCORD_SECRET: 'ds'}, db = shop.DB.raw;
  const key = c => c.repeat(32), ask = (path, body) => call(path, body, shop), me = k => ask('/v1/me', {key: key(k)}), count = table => db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n;
  const enter = (k, provider, code, name = k + k, more = {}) => ask('/v1/signin', {key: key(k), name, provider, code, verifier: 'v', back: 'https://apexdrifters.io/', ...more});
  const race = (k, c, t, name = k + k) => ask('/v1/laps', {map: c.id, seed: c.day, rules: RULES, key: key(k), name, ...t});
  // Each board counts right after every move of laps from one player to another.
  const sound = () => { for (const {board, n} of db.prepare('SELECT board, COUNT(*) AS n FROM laps GROUP BY board').all()) assert.equal(db.prepare('SELECT n FROM tallies WHERE board = ? AND slot = -1').get(board).n, n);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM tallies WHERE slot >= 0 AND n <> (SELECT COUNT(*) FROM laps l WHERE l.board = tallies.board AND l.ms / 500 = tallies.slot)').get().n, 0); };

  // A server without the secrets has nothing to sign in with.
  assert.deepEqual((await call('/v1/me', {}, trusting)).offers, {}); assert.equal((await call('/v1/signin', {key: key('a'), provider: 'google', code: '1', verifier: 'v', back: 'x'}, trusting)).status, 404);
  r = await ask('/v1/me', {}); assert.deepEqual([r.id, r.logins, r.offers], [null, [], {google: 'gi', discord: 'di'}]); assert.ok(!JSON.stringify(r).includes('gs'));

  // Signing in turns the player there is into an account: same id, same laps.
  const a = (await race('a', bathroom, slow, 'Tess T')).id; await race('a', kitchen, laps[1], 'Tess T');
  r = await enter('a', 'google', '100', 'Tess T'); assert.deepEqual([r.status, r.id, r.name, r.logins, r.known], [200, a, 'Tess T', ['google'], false]);
  // From another browser it is the same player. The guest there gives up the laps that are faster, and is gone.
  const b = (await race('b', bathroom, quick, 'Guest')).id; await race('b', kitchen, {...laps[1], ms: laps[1].ms + 5}, 'Guest'); assert.equal(count('players'), 2);
  r = await enter('b', 'google', '100', 'Guest'); assert.deepEqual([r.id, r.name, r.known], [a, 'Tess T', true]); assert.equal(count('players'), 1); assert.equal(count('laps'), 2);
  assert.deepEqual(db.prepare('SELECT ms FROM laps ORDER BY ms').all().map(l => l.ms), [quick.ms, laps[1].ms].sort((x, y) => x - y)); assert.equal(db.prepare('SELECT COUNT(*) AS n FROM laps WHERE player = ?').get(b).n, 0); sound();
  // Signing in twice changes nothing.
  assert.equal((await enter('b', 'google', '100')).id, a); assert.equal(count('devices'), 1);
  // Laps from either browser are the account's. A browser with an old name does not bring it back.
  r = await race('b', pack[5], {ms: 20000, log: quick.log}, 'Guest'); if (r.status === 200) assert.deepEqual([r.id, r.name], [a, 'Tess T']); else assert.equal(r.status, 422);
  r = await race('b', bathroom, quick, 'Guest'); assert.deepEqual([r.id, r.name, r.top[0].name, r.top[0].you], [a, 'Tess T', 'Tess T', true]);

  // Its name is its own. A guest who wants it gets a number, also when it is only written differently, and never loses a lap over it.
  r = await race('c', bathroom, slow, 'tess_t'); assert.equal(r.status, 200); assert.match(r.name, /^tess_t \d{3}$/); assert.equal(r.improved, true);
  r = await race('c', bathroom, slow, 'TESS T'); assert.match(r.name, /^TESS T \d{3}$/);
  r = await ask('/v1/players', {key: key('c'), name: 'Tess.T'}); assert.equal(r.status, 200); assert.equal(r.taken, true); assert.match(r.name, /^Tess\.T \d{3}$/);
  r = await ask('/v1/players', {key: key('c'), name: 'Carl'}); assert.deepEqual([r.name, r.taken], ['Carl', false]);
  // The longest names have room for the number as well.
  await enter('d', 'google', '400', 'Sixteen letters_'); r = await ask('/v1/players', {key: key('e'), name: 'sixteen letters-'}); assert.match(r.name, /^sixteen lett \d{3}$/);
  // An account can change its name from any browser, to one that is free. The old one is free again then.
  r = await ask('/v1/players', {key: key('b'), name: 'sixteen letters'}); assert.deepEqual([r.name, r.taken], ['Tess T', true]);
  r = await ask('/v1/players', {key: key('b'), name: 'TESS-T'}); assert.deepEqual([r.name, r.taken], ['TESS-T', false]);
  r = await ask('/v1/players', {key: key('b'), name: 'Tessa'}); assert.equal(r.name, 'Tessa'); assert.equal((await me('a')).name, 'Tessa'); assert.equal((await ask('/v1/players', {key: key('c'), name: 'Tess T'})).name, 'Tess T');
  // A new account whose name is taken gets a number too, and one without a name gets a name.
  assert.match((await enter('f', 'discord', '600', 'tessa')).name, /^tessa \d{3}$/); assert.match((await enter('0', 'discord', '700', undefined, {name: undefined})).name, /^Driver \d{3}$/);

  // Discord can be added to the same account, and then either will do. What belongs to another driver cannot.
  r = await enter('b', 'discord', '100'); assert.deepEqual([r.id, r.logins], [a, ['discord', 'google']]); assert.equal((await enter('e', 'discord', '100')).id, a);
  assert.equal((await enter('a', 'google', '400')).status, 409); assert.equal((await enter('a', 'google', '999')).status, 409); assert.deepEqual((await me('d')).logins, ['google']);

  // Codes that are old, made for another game, or for a way there is not.
  const before = count('logins'); for (const [provider, code, status, more] of [['google', 'stale', 401], ['google', 'theirs', 502], ['google', '5', 401, {verifier: 'w'}], ['google', '5', 400, {code: 5}], ['toString', '5', 404], ['github', '5', 404]])
    assert.equal((await enter('1', provider, code, 'Someone', more)).status, status, provider + ' ' + code);
  assert.equal(count('logins'), before);

  // Medals, cars and laps of two browsers come together, whichever goes first, and sending them again changes nothing. Only accounts have them.
  const {LAUNCH, dayKey} = await import('../dist/js/course.js'), {readProgress, mergeProgress, nothingYet} = await import('../dist/js/progress.js'), now = dayKey(), give = (k, progress) => ask('/v1/progress', {key: key(k), progress});
  const run = (id, ms, t, cones = '') => ({id, ms, t, cones});
  const pc = {won: {medals: 5, golds: ['attic'], apex: 1}, seen: ['wheels-wood'], at: 1000, ride: 'beetle.own.own.own.own.own', looks: {beetle: 'beetle.own.own.own.own.own', comet: 'comet.red.own.own.own.own'}, runs: {[now]: [run('1-a', 30000, 30), run('2-b', null, 4)]}, times: {'attic/-101/1': 40000, ['day/' + now + '/1']: 29000}, paces: {[now + '/1']: 25.5}};
  const phone = {won: {medals: 3, golds: ['kitchen'], apex: 0}, seen: ['hat-top'], at: 2000, ride: 'hotrod.own.own.own.own.own', looks: {hotrod: 'hotrod.own.own.own.own.own', comet: 'comet.blue.own.own.own.own'}, runs: {[now]: [run('2-b', 28000, 28), run('3-c', 31000, 31)]}, times: {'attic/-101/1': 39000}, paces: {}};
  await give('a', pc); r = (await give('b', phone)).progress;
  assert.deepEqual(r.won, {medals: 5, golds: ['attic', 'kitchen'], apex: 1}); assert.deepEqual(r.seen, ['hat-top', 'wheels-wood']); assert.equal(r.ride, phone.ride); assert.deepEqual(r.looks, {beetle: pc.looks.beetle, comet: phone.looks.comet, hotrod: phone.looks.hotrod});
  assert.deepEqual(r.runs[now], [run('1-a', 30000, 30), run('2-b', 28000, 28), run('3-c', 31000, 31)], 'each lap once, as far as it got'); assert.equal(r.times['attic/-101/1'], 39000); assert.equal(r.paces[now + '/1'], 25.5);
  assert.deepEqual((await give('a', pc)).progress, r); assert.deepEqual((await give('b', r)).progress, r); assert.deepEqual((await give('a', {})).progress, r); assert.equal(count('progress'), 1);
  const [x, y] = [pc, phone].map(p => readProgress(p, now)); assert.deepEqual(mergeProgress(x, y, now), mergeProgress(y, x, now)); assert.deepEqual(mergeProgress(nothingYet(), x, now), x);
  // A clock that is ahead does not win for ever. What makes no sense is left out.
  assert.ok((await give('b', {...phone, at: Date.now() * 2})).progress.at <= Date.now());
  assert.deepEqual((await give('d', {won: 'all', seen: [7, {}], at: -1, ride: '<b>', looks: {comet: 5, '../x': 'comet'}, runs: {[now]: [null, {id: 5, ms: 1}, {id: 'x', ms: 'fast'}], [now + 9]: [run('9', 1, 1)], [LAUNCH - 1]: [run('9', 1, 1)]}, times: {attic: 5, 'attic/1/1': -5}, paces: {x: 1}})).progress, nothingYet());
  // Of a day long ago only the best lap is kept.
  assert.deepEqual(readProgress({runs: {[LAUNCH]: [run('1', 30000, 30), run('2', 29000, 29), run('3', null, 9)]}}, LAUNCH + 30).runs[LAUNCH], [run('2', 29000, 29)]);
  assert.equal((await give('c', pc)).status, 403); assert.equal((await give('9', pc)).status, 403);

  // Signing out leaves the account, and the key that was used is a stranger's.
  await ask('/v1/signout', {key: key('b')}); assert.deepEqual((await me('b')).logins, []); assert.equal((await me('a')).id, a);
  // Deleting leaves nothing of the player, whichever browser asks. The others stay.
  const others = count('players'); await ask('/v1/forget', {key: key('e')}); assert.equal(count('players'), others - 1); sound();
  for (const [table, column] of [['laps', 'player'], ['names', 'player'], ['logins', 'player'], ['devices', 'player'], ['progress', 'player'], ['players', 'id']]) assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ' + table + ' WHERE ' + column + ' = ?').get(a).n, 0, table);
  r = await me('a'); assert.deepEqual([r.name, r.logins], [null, []]);
  assert.ok(outside.every(u => /^https:\/\/(oauth2\.googleapis|discord)\.com\//.test(u)));
  globalThis.fetch = real;
}

// Challenge links used to lead here. They are sent on to where they are now.
const sent = async path => { const reply = await worker.fetch(new Request('https://api.test' + path), {}); assert.equal(reply.status, 302, path); return reply.headers.get('location'); };
assert.equal(await sent('/c/kitchen?by=Tess+T&beat=26913'), LINKS + '/kitchen?by=Tess+T&beat=26913'); assert.equal(await sent('/c/cellar?beat=1000'), GAME_URL);

r = await call('/');
assert.deepEqual([r.rules, r.checks], [RULES, true]);
console.log('Passed boards, ranks, ties, records at a glance, server timing, refused tapes, outdated games, names, rate limit, unchecked mode, the daily boards, old tapes, counted ranks, accounts and old challenge links. Laps: ' + laps.map((l, i) => pack[i].name + ' ' + (l.ms / 1000).toFixed(1) + ' s, ' + l.log.steps.length / 4 + ' steps').join('; ') + '.');

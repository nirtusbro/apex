// The leaderboard server: a Cloudflare Worker with a D1 database. It shares the game's own track and physics code,
// so it can drive a posted lap again and time it itself.
//
//   GET  /v1/boards/:map?seed=&rules=&me=   the fastest laps on a map, and where `me` stands
//   GET  /v1/boards?map=id:seed&map=…&rules=&me=   the record on each of several maps, and where `me` stands
//   POST /v1/laps      {map, seed, rules, key, name, ms, log}   post a lap, get the board back
//   POST /v1/players   {key, name}                              change a name
//   POST /v1/me        {key}                                    who that is, and what one can sign in with here
//   POST /v1/signin    {key, name, provider, code, verifier, back}   sign in with Google or Discord. See accounts.js
//   POST /v1/progress  {key, progress}                          put the medals and cars of a browser together with those of the account
//   POST /v1/signout   {key}                                    the browser goes back to being nobody
//   POST /v1/forget    {key}                                    delete a player, with all their laps
//   GET  /v1/rooms     the multiplayer rooms with someone in them
//   POST /v1/rooms     the settings of a multiplayer room        make a room, get its {code} back
//   GET  /v1/rooms/:code   a WebSocket to that room, which is a Durable Object. See room.js
//   GET  /c/:track?by=&beat=   an old challenge link, sent on to the site in links/
//
// A map is one from the map pack, with its own seed, or one of the two boards of a day's track, with the UTC day as the seed:
// `daily` has each player's best lap from their five minutes of ranked driving, and `free` the fastest lap each player drove there that day.
import {mapById} from '../../dist/js/maps.js';
import {generate, dayKey} from '../../dist/js/course.js';
import {RULES, check, replay} from '../../dist/js/replay.js';
import {GAME_URL} from '../../dist/js/online.js';
import {newCode, codeOf} from '../../dist/js/lobby.js';
import {LISTED} from './room.js';
import {Refusal, refuse} from './refuse.js';
import {playerOf, enrol, rename, profile, offers, signIn, signOut, forget, keepProgress} from './accounts.js';
export {Room} from './room.js';
import {readChallenge, challengeLink} from '../../dist/js/challenge.js';

const TOP = 20, MOST = 400000, GLANCE = 12, DOORS = 40;   // rows on a board, the most characters in a post, the most boards in one glance, the most rooms in the list
const KEEP = 7, NIGHTS = 7;   // for how many days after its own a daily board keeps every tape, and how many nights get to drop them
const RANKED = 'daily', FREE = 'free', LATE = 10 * 60000;
const ofDay = map => map === RANKED || map === FREE;
// A day's track takes laps on that day, and for a few minutes more: a lap begun before midnight UTC ends after it.
const open = seed => { const now = Date.now(), day = dayKey(now); return seed === day || seed === day - 1 && now - day * 86400000 < LATE; };
// The game is a static page that anyone may host, and nothing here uses cookies, so every origin is welcome.
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400'};
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {...CORS, 'content-type': 'application/json', 'cache-control': 'no-store'}});

// Tracks are laid out the first time someone posts a lap on them, then kept for as long as this instance lives.
// Of the daily tracks only the latest is kept.
const courses = new Map();
function courseOf(map, seed) {
  if (!ofDay(map)) { if (!courses.has(map)) courses.set(map, mapById(map)); return courses.get(map); }
  if (courses.get(RANKED)?.day !== seed) courses.set(RANKED, generate(seed));
  return courses.get(RANKED);
}

// A changed track or a changed driving model gets a board of its own.
function boardOf(map, seed, rules) {
  if (typeof map !== 'string' || !/^[a-z]{1,24}$/.test(map) || !Number.isSafeInteger(seed) || !Number.isSafeInteger(rules)) refuse(400, 'No such board');
  return map + '/' + seed + '/' + rules;
}
// Browsers are known by a hash of their key, so the database never holds anything that could post as them.
async function idOf(key) {
  if (typeof key !== 'string' || !/^[\w-]{16,64}$/.test(key)) refuse(400, 'No key');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function limited(request, env, what = 'posts') {
  if (env.LIMIT && !(await env.LIMIT.limit({key: request.headers.get('cf-connecting-ip') ?? 'local'})).success) refuse(429, 'Too many ' + what + '. Try again in a minute.');
}
async function posted(request, env) {
  await limited(request, env);
  if (Number(request.headers.get('content-length')) > MOST) refuse(413, 'Too long');
  const text = await request.text();
  if (text.length > MOST) refuse(413, 'Too long');
  let body;
  try { body = JSON.parse(text); } catch { refuse(400, 'Not JSON'); }
  if (!body || typeof body !== 'object') refuse(400, 'Not JSON');
  return body;
}

// Laps set earlier come first among equal times.
// How many laps there are, and how many are faster, comes from `tallies`, which counts them by the half second. Only the laps in the same half second
// as the player's own are looked at one by one. So a board costs about the same to read however many drivers are on it.
const asked = (db, board, me, rows) => [
  db.prepare('SELECT l.player, p.name, l.ms FROM laps l JOIN players p ON p.id = l.player WHERE l.board = ? ORDER BY l.ms, l.at LIMIT ?').bind(board, rows),
  db.prepare('SELECT n FROM tallies WHERE board = ? AND slot = -1').bind(board),
  db.prepare('SELECT l.ms, 1 + COALESCE((SELECT SUM(n) FROM tallies WHERE board = l.board AND slot >= 0 AND slot < l.ms / 500), 0) ' +
    '+ (SELECT COUNT(*) FROM laps o WHERE o.board = l.board AND o.ms >= l.ms / 500 * 500 AND (o.ms, o.at) < (l.ms, l.at)) AS rank FROM laps l WHERE l.board = ? AND l.player = ?').bind(board, me),
];
const answered = ([top, total, mine], me) => ({total: total.results[0]?.n ?? 0, top: top.results.map((r, i) => ({rank: i + 1, name: r.name, ms: r.ms, you: r.player === me})), me: mine.results[0] ?? null});
const standing = async (db, board, me) => answered(await db.batch(asked(db, board, me, TOP)), me);
// Several boards at once, with only the record of each.
async function glance(db, boards, me) {
  const found = await db.batch(boards.flatMap(b => asked(db, b, me, 1)));
  return boards.map((_, i) => answered(found.slice(3 * i, 3 * i + 3), me));
}

async function postLap(request, env) {
  const {map, seed, rules, key, name, ms, log} = await posted(request, env), board = boardOf(map, seed, rules);
  if (!Number.isSafeInteger(ms) || ms < 1) refuse(400, 'No time');
  let ticks;
  try { ticks = check(log); } catch { refuse(422, 'That is not a lap'); }
  // The game and this server have to agree on the track and the rules, or the tape means something else here.
  const outdated = () => refuse(409, 'The game has been updated. Reload it to post times.');
  if (rules !== RULES) outdated();
  if (ofDay(map) && !open(seed)) refuse(410, 'That day is over.');
  const driven = env.VERIFY !== 'off', course = driven ? courseOf(map, seed) : null;
  if (driven && course?.day !== seed) outdated();
  const db = env.DB, id = await playerOf(db, await idOf(key)), called = await enrol(db, id, name);
  // A ranked lap is also a lap of the day, so it counts on both of the day's boards.
  const boards = map === RANKED ? [board, boardOf(FREE, seed, rules)] : [board];
  const olds = (await db.batch(boards.map(b => db.prepare('SELECT ms FROM laps WHERE board = ? AND player = ?').bind(b, id)))).map(found => found.results[0]?.ms ?? Infinity);
  let improved = false;
  // A lap that claims no improvement is not worth driving.
  if (olds.some(old => ms < old)) {
    let time = ms, cones = '';
    if (driven) {
      let run;
      try { run = replay(course, log); } catch { refuse(422, 'That lap does not finish here'); }
      time = Math.round(run.time * 1000); cones = run.cones.join('');
    } else if (ms > Math.ceil(ticks * 1000 / 120) || ms < (ticks - 1) * 1000 / 120 - 1) refuse(422, 'That is not a lap');   // the line is crossed during the last tick
    const better = boards.filter((_, i) => time < olds[i]), tape = JSON.stringify(log), at = Date.now();
    if (better.length) await db.batch(better.map(b => db.prepare('INSERT INTO laps (board, player, ms, cones, checked, log, at) VALUES (?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT (board, player) DO UPDATE SET ms = excluded.ms, cones = excluded.cones, checked = excluded.checked, log = excluded.log, at = excluded.at WHERE excluded.ms < laps.ms')
      .bind(b, id, time, cones, driven ? 1 : 0, tape, at)));
    improved = time < olds[0];
  }
  return json({id, name: called, improved, ...await standing(db, board, id)});
}

// The tape of a lap is nearly all the room it takes, and only matters while someone may want to look into the lap. So a week after a day is over,
// its boards keep the tapes of the laps at the top and drop the rest. The times, names and ranks stay, and the boards of the maps keep every tape.
// Each night goes over the last few days that are due, in case a night was missed.
async function tidy(db) {
  const due = dayKey(Date.now()) - 1 - KEEP, days = Array.from({length: NIGHTS}, (_, i) => due - i);
  // '0' comes right after '/', so this is every board of the day, whatever its rules.
  const found = await db.batch(days.flatMap(day => [RANKED, FREE].map(map => db.prepare('SELECT board FROM tallies WHERE board >= ? AND board < ? AND slot = -1').bind(map + '/' + day + '/', map + '/' + day + '0'))));
  const boards = found.flatMap(f => f.results.map(r => r.board));
  if (boards.length) await db.batch(boards.map(b => db.prepare("UPDATE laps SET log = '' WHERE board = ? AND log <> '' AND player NOT IN (SELECT player FROM laps WHERE board = ? ORDER BY ms, at LIMIT ?)").bind(b, b, TOP)));
}

// Challenge links began here, and are now a site of their own in links/. The old ones are sent on.
function challenge(id, params) {
  const lap = readChallenge(id, params);
  return Response.redirect(lap ? challengeLink(lap) : GAME_URL, 302);
}

// A room is known by its code, and lives wherever Cloudflare puts it. A code that is taken is simply not used again.
async function makeRoom(request, env) {
  const rules = await posted(request, env);
  if (!env.ROOMS) refuse(503, 'There are no rooms on this server.');
  for (let i = 0; i < 5; i++) {
    const code = newCode(), made = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/new?code=' + code, {method: 'POST', body: JSON.stringify(rules)});
    if (made.status === 201) return json({code});
  }
  refuse(503, 'No room free. Try again.');
}
// Every room is public. The ones anyone can walk into come first, and none of them moves about while someone reads the list.
async function listRooms(env) {
  if (!env.ROOMS) refuse(503, 'There are no rooms on this server.');
  const {results} = await env.DB.prepare('SELECT code, about FROM rooms WHERE seen > ? ORDER BY open DESC, made DESC, code LIMIT ?').bind(Date.now() - LISTED, DOORS).all();
  return json({rooms: results.map(({code, about}) => ({code, ...JSON.parse(about)}))});
}
async function enterRoom(request, env, text) {
  const code = codeOf(text);
  if (!code || !env.ROOMS) refuse(404, 'No such room');
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') refuse(426, 'Rooms need a WebSocket');
  await limited(request, env, 'tries');
  return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
}

async function route(request, env) {
  const url = new URL(request.url), {pathname} = url, post = request.method === 'POST', get = request.method === 'GET';
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: CORS});
  if (get && pathname === '/') return json({game: 'Apex Drifters', rules: RULES, checks: env.VERIFY !== 'off'});
  const dared = pathname.match(/^\/c\/([a-z0-9]{1,24})$/)?.[1];
  if (dared && (get || request.method === 'HEAD')) return challenge(dared, url.searchParams);
  const map = pathname.match(/^\/v1\/boards\/([^/]+)$/)?.[1];
  const number = text => text === null || text === '' ? NaN : Number(text), rules = number(url.searchParams.get('rules'));
  const me = /^[0-9a-f]{32}$/.test(url.searchParams.get('me')) ? url.searchParams.get('me') : '';
  if (get && map) return json(await standing(env.DB, boardOf(map, number(url.searchParams.get('seed')), rules), me));
  if (get && pathname === '/v1/boards') {
    const maps = url.searchParams.getAll('map').map(m => m.split(':'));
    if (!maps.length || maps.length > GLANCE) refuse(400, 'Ask for 1 to ' + GLANCE + ' maps');
    const found = await glance(env.DB, maps.map(([id, seed = '']) => boardOf(id, number(seed), rules)), me);
    return json({boards: found.map(({total, top, me}, i) => ({map: maps[i][0], total, best: top[0] ?? null, me}))});
  }
  if (get && pathname === '/v1/rooms') return listRooms(env);
  if (post && pathname === '/v1/rooms') return makeRoom(request, env);
  const room = pathname.match(/^\/v1\/rooms\/([^/]+)$/)?.[1];
  if (get && room) return enterRoom(request, env, room);
  if (post && pathname === '/v1/laps') return postLap(request, env);
  if (post && pathname === '/v1/players') {
    const {key, name} = await posted(request, env);
    return json(await rename(env.DB, await playerOf(env.DB, await idOf(key)), name));
  }
  if (post && pathname === '/v1/me') {
    const {key} = await posted(request, env), known = key === undefined ? {id: null, name: null, logins: []} : await profile(env.DB, await playerOf(env.DB, await idOf(key)));
    return json({...known, offers: offers(env)});
  }
  if (post && pathname === '/v1/signin') { const body = await posted(request, env); return json(await signIn(env.DB, env, await idOf(body.key), body)); }
  if (post && pathname === '/v1/progress') { const {key, progress} = await posted(request, env); return json(await keepProgress(env.DB, await playerOf(env.DB, await idOf(key)), progress)); }
  if (post && pathname === '/v1/signout') { await signOut(env.DB, await idOf((await posted(request, env)).key)); return json({}); }
  if (post && pathname === '/v1/forget') { await forget(env.DB, await playerOf(env.DB, await idOf((await posted(request, env)).key))); return json({}); }
  refuse(404, 'Nothing here');
}

export default {
  async fetch(request, env) {
    try { return await route(request, env); }
    catch (e) {
      if (e instanceof Refusal) return json({error: e.message}, e.status);
      console.error(e);
      return json({error: 'The leaderboard tripped over. Try again.'}, 500);
    }
  },
  // Every night: see `triggers` in wrangler.jsonc.
  async scheduled(event, env) { await tidy(env.DB); },
};

// The leaderboard server: a Cloudflare Worker with a D1 database. It shares the game's own track and physics code,
// so it can drive a posted lap again and time it itself.
//
//   GET  /v1/boards/:map?seed=&rules=&me=   the fastest laps on a map, and where `me` stands
//   GET  /v1/boards?map=id:seed&map=…&rules=&me=   the record on each of several maps, and where `me` stands
//   POST /v1/laps      {map, seed, rules, key, name, ms, log}   post a lap, get the board back
//   POST /v1/players   {key, name}                              change a name
//   GET  /c/:track?by=&beat=   a challenge link: a page whose preview has the lap, and which opens the game on that track
//
// A map is one from the map pack, with its own seed, or one of the two boards of a day's track, with the UTC day as the seed:
// `daily` has each player's best lap from their five minutes of ranked driving, and `free` the fastest lap each player drove there that day.
import {mapById} from '../../dist/js/maps.js';
import {generate, dayKey} from '../../dist/js/course.js';
import {RULES, check, replay} from '../../dist/js/replay.js';
import {nameOf, GAME_URL} from '../../dist/js/online.js';
import {readChallenge, preview, gameLink} from '../../dist/js/challenge.js';

const TOP = 20, MOST = 400000, GLANCE = 12;   // rows on a board, the most characters in a post, the most boards in one glance
const RANKED = 'daily', FREE = 'free', LATE = 10 * 60000;
const ofDay = map => map === RANKED || map === FREE;
// A day's track takes laps on that day, and for a few minutes more: a lap begun before midnight UTC ends after it.
const open = seed => { const now = Date.now(), day = dayKey(now); return seed === day || seed === day - 1 && now - day * 86400000 < LATE; };
// The game is a static page that anyone may host, and nothing here uses cookies, so every origin is welcome.
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400'};
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers: {...CORS, 'content-type': 'application/json', 'cache-control': 'no-store'}});
class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
const refuse = (status, message) => { throw new Refusal(status, message); };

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
// Players are known by a hash of their key, so the database never holds anything that could post as them.
async function idOf(key) {
  if (typeof key !== 'string' || !/^[\w-]{16,64}$/.test(key)) refuse(400, 'No key');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function posted(request, env) {
  if (env.LIMIT && !(await env.LIMIT.limit({key: request.headers.get('cf-connecting-ip') ?? 'local'})).success) refuse(429, 'Too many posts. Try again in a minute.');
  if (Number(request.headers.get('content-length')) > MOST) refuse(413, 'Too long');
  const text = await request.text();
  if (text.length > MOST) refuse(413, 'Too long');
  let body;
  try { body = JSON.parse(text); } catch { refuse(400, 'Not JSON'); }
  if (!body || typeof body !== 'object') refuse(400, 'Not JSON');
  return body;
}
const enrol = (db, id, name) => db.prepare('INSERT INTO players (id, name, joined) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name')
  .bind(id, name ?? refuse(400, 'Names are 2 to 16 letters, digits or spaces'), Date.now()).run();

// Laps set earlier come first among equal times.
const asked = (db, board, me, rows) => [
  db.prepare('SELECT l.player, p.name, l.ms FROM laps l JOIN players p ON p.id = l.player WHERE l.board = ? ORDER BY l.ms, l.at LIMIT ?').bind(board, rows),
  db.prepare('SELECT COUNT(*) AS n FROM laps WHERE board = ?').bind(board),
  db.prepare('SELECT l.ms, 1 + (SELECT COUNT(*) FROM laps o WHERE o.board = l.board AND (o.ms < l.ms OR o.ms = l.ms AND o.at < l.at)) AS rank FROM laps l WHERE l.board = ? AND l.player = ?').bind(board, me),
];
const answered = ([top, total, mine], me) => ({total: total.results[0].n, top: top.results.map((r, i) => ({rank: i + 1, name: r.name, ms: r.ms, you: r.player === me})), me: mine.results[0] ?? null});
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
  const db = env.DB, id = await idOf(key);
  await enrol(db, id, nameOf(name));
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
  return json({id, improved, ...await standing(db, board, id)});
}

// The apps that show previews read the tags and stop there, while a browser runs the script and goes on to the game.
// There is no og:url and no other kind of redirect, because some of those apps would follow it and show the preview of the game instead.
const esc = text => String(text).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
function challenge(id, params) {
  const lap = readChallenge(id, params);
  if (!lap) return Response.redirect(GAME_URL, 302);
  const {title, about, image} = preview(lap), tag = (key, value, by = 'property') => '<meta ' + by + '="' + key + '" content="' + esc(value) + '">\n';
  return new Response('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(title) + '</title>\n' +
    tag('description', about, 'name') + tag('theme-color', '#ff4532', 'name') + tag('og:type', 'website') + tag('og:site_name', 'Apex Daily') + tag('og:title', title) + tag('og:description', about) +
    tag('og:image', image) + tag('og:image:type', 'image/jpeg') + tag('og:image:width', 1200) + tag('og:image:height', 630) + tag('og:image:alt', title) + tag('twitter:card', 'summary_large_image', 'name') +
    '<style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#15181d;font:600 1.25rem/1.4 sans-serif;text-align:center}a{color:#fff}</style>\n</head>\n' +
    '<body><a id="go" href="' + esc(gameLink(lap)) + '">' + esc(title) + '</a><script>location.replace(document.getElementById("go").href)</script></body></html>',
    {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
}

async function route(request, env) {
  const url = new URL(request.url), {pathname} = url, post = request.method === 'POST', get = request.method === 'GET';
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: CORS});
  if (get && pathname === '/') return json({game: 'Apex Daily', rules: RULES, checks: env.VERIFY !== 'off'});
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
  if (post && pathname === '/v1/laps') return postLap(request, env);
  if (post && pathname === '/v1/players') {
    const {key, name} = await posted(request, env), id = await idOf(key);
    await enrol(env.DB, id, nameOf(name));
    return json({id, name: nameOf(name)});
  }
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
};

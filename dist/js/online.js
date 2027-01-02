// Talks to the leaderboard server in server/. All of it is optional: with no address the game plays as it always has.
import {RULES} from './replay.js';

// The address of the Worker once it is deployed, such as https://apex-api.example.workers.dev. Empty means no leaderboards.
const LIVE = 'https://apex-api.vojinp13.workers.dev';
// Where the public game is. Offline and local copies link to it, and so do challenge links.
export const GAME_URL = 'https://apexdrifters.io/';
// Where the site in links/ is, which challenge links start with.
export const LINKS = 'https://play.apexdrifters.io';
// A copy of the game served from this computer talks to `npm run dev` in server/.
const API = ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname) ? 'http://localhost:8787' : LIVE;
export const online = !!API;

async function call(path, body) {
  const text = body && JSON.stringify(body);
  // Progress also goes as the page is closed, and arrives all the same if it is small enough.
  const reply = await fetch(API + path, {signal: AbortSignal.timeout(10000),
    ...body && {method: 'POST', headers: {'content-type': 'application/json'}, body: text, keepalive: path === '/v1/progress' && text.length < 20000}});
  const data = await reply.json();
  // 409: this copy of the game and the server disagree about the track or the rules. 410: the lap is for a day that is over. 422: the lap was refused.
  if (!reply.ok) throw Object.assign(Error(data.error), {status: reply.status});
  return data;
}

// A board is known by its `id` and the track it is on: the id of a map, or `daily` or `free` on a day's track.
// It comes back as {total, top: [{rank, name, ms, you}], me: {rank, ms} or null}. `me` is the id the server gave this player.
export const board = (id, course, me) => call('/v1/boards/' + id + '?seed=' + course.day + '&rules=' + RULES + (me ? '&me=' + me : ''));
// Several boards at a glance: {boards: [{map, total, best: {name, ms, you} or null, me}]}, in the order asked.
export const records = (courses, me) => call('/v1/boards?rules=' + RULES + courses.map(c => '&map=' + c.id + ':' + c.day).join('') + (me ? '&me=' + me : ''));
// Post a lap. The answer is the board, with `id` and whether this lap `improved` the player's time on it.
export const submit = (id, course, {key, name}, {ms, log}) => call('/v1/laps', {map: id, seed: course.day, rules: RULES, key, name, ms, log});
// The answer has the `name` the player now goes by. It is another one if that was `taken`.
export const rename = ({key, name}) => call('/v1/players', {key, name});
// Accounts: see account.js. `whoIs` gives {id, name, logins, offers}: what the player signed in with, and what the server can sign in with.
export const whoIs = player => call('/v1/me', {key: player?.key});
export const signIn = ({key, name}, {provider, code, verifier, back}) => call('/v1/signin', {key, name, provider, code, verifier, back});
// Sends what this browser has: see progress.js. The answer has the `progress` of the account with that in it.
export const sendProgress = ({key}, progress) => call('/v1/progress', {key, progress});
export const signOut = ({key}) => call('/v1/signout', {key});
export const forget = ({key}) => call('/v1/forget', {key});

// Multiplayer. Making a room takes its settings and gives {code}. Everything after that goes over a socket: see party.js.
export const makeRoom = rules => call('/v1/rooms', rules);
// The rooms with someone in them: {rooms: [{code, host, mode, maps, laps, minutes, size, here, racing, locked}]}, the ones anyone can walk into first.
export const openRooms = () => call('/v1/rooms');
export const roomSocket = code => new WebSocket(API.replace(/^http/, 'ws') + '/v1/rooms/' + code);

// A name as it will be shown, or null if it will not do. The server applies the same rule.
export function nameOf(text) {
  const name = typeof text === 'string' ? text.normalize('NFC').replace(/\s+/g, ' ').trim() : '';
  return /^[\p{L}\p{N} _.-]{2,16}$/u.test(name) ? name : null;
}
// Whoever holds this is the player. It never leaves the browser except to the server.
export const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

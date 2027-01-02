// Who a player is. A guest is a key in one browser. An account is a player who has signed in with Google or Discord, and can be had in any browser.
// The game goes to Google or Discord and comes back with a code that is good once. This server trades it for the number they have for the person.
// See account.js for the half in the browser.
import {nameOf} from '../../dist/js/online.js';
import {dayKey} from '../../dist/js/course.js';
import {readProgress, mergeProgress, nothingYet} from '../../dist/js/progress.js';
import {refuse} from './refuse.js';

const form = (env, name, {code, verifier, back}) => ({method: 'POST', signal: AbortSignal.timeout(8000), body: new URLSearchParams({grant_type: 'authorization_code', code, redirect_uri: back,
  code_verifier: verifier, client_id: env[name + '_ID'], client_secret: env[name + '_SECRET']})});
async function asked(label, url, init) {
  let reply, data;
  try { reply = await fetch(url, init); data = await reply.json(); } catch { refuse(502, label + ' did not answer. Try again.'); }
  if (reply.ok) return data;
  // Says what is wrong with the setup, such as a secret that was replaced. It never has the code or the secret in it.
  console.error(label, reply.status, data?.error);
  refuse(reply.status >= 500 ? 502 : 401, 'Signing in with ' + label + ' did not work. Try again.');
}
// Each gives the number of whoever the code is for.
const PROVIDERS = {
  google: {label: 'Google', name: 'GOOGLE', async subject(env, trip) {
    const {id_token} = await asked('Google', 'https://oauth2.googleapis.com/token', form(env, 'GOOGLE', trip));
    // It came straight from Google, so there is no signature to check. Who it is for still matters.
    let said;
    try { said = JSON.parse(atob(id_token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))); } catch {}
    return said?.aud === env.GOOGLE_ID && /^(https:\/\/)?accounts\.google\.com$/.test(said.iss) ? said.sub : null;
  }},
  discord: {label: 'Discord', name: 'DISCORD', async subject(env, trip) {
    const {access_token} = await asked('Discord', 'https://discord.com/api/v10/oauth2/token', form(env, 'DISCORD', trip));
    // Discord turns away programs that do not say what they are, in these words.
    return (await asked('Discord', 'https://discord.com/api/v10/users/@me', {signal: AbortSignal.timeout(8000),
      headers: {authorization: 'Bearer ' + access_token, 'user-agent': 'DiscordBot (https://apexdrifters.io, 1)'}})).id;
  }},
};
const ready = (env, {name}) => !!(env[name + '_ID'] && env[name + '_SECRET']);

// The player behind the key of a browser, by the hash of it.
export const playerOf = async (db, device) => (await db.prepare('SELECT player FROM devices WHERE id = ?').bind(device).first())?.player ?? device;

// Two names that look the same are the same: capitals, spaces, dots and dashes make no difference.
export const foldOf = name => name.normalize('NFKC').toLowerCase().replace(/[\s_.-]/g, '') || name;
const holder = (db, name) => db.prepare('SELECT player FROM names WHERE fold = ?').bind(foldOf(name));
// The name itself, or with a number behind it where an account has it already.
async function spare(db, name, player) {
  const number = parseInt(player.slice(0, 6), 16) || 0, stem = [...name].slice(0, 12).join('').trim();
  for (let i = -1; i < 20; i++) {
    const next = i < 0 ? name : stem + ' ' + (100 + (number + i) % 900), held = await holder(db, next).first();
    if (!held || held.player === player) return next;
  }
  refuse(409, 'That name is taken');
}
const write = (db, id, name) => db.prepare('INSERT INTO players (id, name, joined) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name').bind(id, name, Date.now());
const wantedOf = text => nameOf(text) ?? refuse(400, 'Names are 2 to 16 letters, digits or spaces');

// Before a lap goes on a board its player has to be there. Gives the name they go by. An account only changes its name when asked to,
// because another of its browsers may still have the old one.
export async function enrol(db, id, text) {
  const wanted = wantedOf(text), own = await db.prepare('SELECT p.name FROM names n JOIN players p ON p.id = n.player WHERE n.player = ?').bind(id).first();
  if (own) return own.name;
  const name = await spare(db, wanted, id);
  await write(db, id, name).run();
  return name;
}
// Changes a name. Where an account has it already, a guest gets a number behind it and another account keeps the name it had.
// It is not refused, because games from before there were accounts would go on asking.
export async function rename(db, id, text) {
  const wanted = wantedOf(text), {name, logins} = await profile(db, id);
  if (!logins.length) { const given = await spare(db, wanted, id); await write(db, id, given).run(); return {id, name: given, taken: given !== wanted}; }
  const held = await holder(db, wanted).first();
  if (held && held.player !== id) return {id, name, taken: true};
  await db.batch([db.prepare('UPDATE names SET fold = ? WHERE player = ?').bind(foldOf(wanted), id), write(db, id, wanted)]);
  return {id, name: wanted, taken: false};
}
export async function profile(db, id) {
  const [who, logins] = await db.batch([db.prepare('SELECT name FROM players WHERE id = ?').bind(id), db.prepare('SELECT provider FROM logins WHERE player = ? ORDER BY provider').bind(id)]);
  return {id, name: who.results[0]?.name ?? null, logins: logins.results.map(l => l.provider)};
}
// What someone can sign in with here: the public id of the game at each. Empty until the secrets are in place, and then the game shows no buttons.
export const offers = env => Object.fromEntries(Object.entries(PROVIDERS).filter(([, p]) => ready(env, p)).map(([id, p]) => [id, env[p.name + '_ID']]));

// Signs a browser in. `known` says that the account was there already.
export async function signIn(db, env, device, {provider, code, verifier, back, name}) {
  const p = Object.hasOwn(PROVIDERS, provider) ? PROVIDERS[provider] : null;
  if (!p || !ready(env, p)) refuse(404, 'No such way to sign in');
  if (![code, verifier, back].every(t => typeof t === 'string' && t && t.length < 2048)) refuse(400, 'No code');
  const subject = await p.subject(env, {code, verifier, back});
  if (typeof subject !== 'string' || !subject) refuse(502, p.label + ' did not say who you are. Try again.');
  const me = await playerOf(db, device), {logins} = await profile(db, me), now = Date.now();
  const found = (await db.prepare('SELECT player FROM logins WHERE provider = ? AND subject = ?').bind(provider, subject).first())?.player;
  if (!found) {
    if (logins.includes(provider)) refuse(409, 'You are signed in with another ' + p.label + ' account. Sign out first.');
    const login = db.prepare('INSERT INTO logins (provider, subject, player, at) VALUES (?, ?, ?, ?)').bind(provider, subject, me, now);
    if (logins.length) await login.run();
    else {
      // The player of this browser becomes the account, with the laps and the places they have.
      const given = await spare(db, nameOf(name) ?? 'Driver ' + (100 + parseInt(me.slice(0, 6), 16) % 900), me);
      await db.batch([write(db, me, given), db.prepare('INSERT INTO names (fold, player) VALUES (?, ?)').bind(foldOf(given), me), login]);
    }
  } else if (found !== me) {
    if (logins.length) refuse(409, 'That ' + p.label + ' account belongs to another driver. Sign out first.');
    // A guest here, and an account from elsewhere. The account gets the guest's laps where they are faster, and the guest is gone.
    await db.batch([
      db.prepare('INSERT INTO laps (board, player, ms, cones, checked, log, at) SELECT board, ?, ms, cones, checked, log, at FROM laps WHERE player = ? ' +
        'ON CONFLICT (board, player) DO UPDATE SET ms = excluded.ms, cones = excluded.cones, checked = excluded.checked, log = excluded.log, at = excluded.at WHERE excluded.ms < laps.ms').bind(found, me),
      db.prepare('DELETE FROM laps WHERE player = ?').bind(me),
      db.prepare('DELETE FROM players WHERE id = ?').bind(me),
      db.prepare('INSERT INTO devices (id, player, at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET player = excluded.player, at = excluded.at').bind(device, found, now),
    ]);
  }
  return {...await profile(db, found ?? me), known: !!found};
}
// Puts what a browser has together with what the account has, and gives back the result. Two browsers at the same moment can miss each other here.
// The next time either of them sends what it has, that is made up for.
export async function keepProgress(db, id, data) {
  const now = Date.now(), today = dayKey(now), [account, kept] = await db.batch([db.prepare('SELECT player FROM names WHERE player = ?').bind(id), db.prepare('SELECT data FROM progress WHERE player = ?').bind(id)]);
  if (!account.results.length) refuse(403, 'Sign in first');
  const sent = readProgress(data, today), old = kept.results[0]?.data;
  // A clock that is ahead must not have the last word for ever.
  sent.at = Math.min(sent.at, now);
  const progress = mergeProgress(old ? readProgress(JSON.parse(old), today) : nothingYet(), sent, today), text = JSON.stringify(progress);
  if (text !== old) await db.prepare('INSERT INTO progress (player, data, at) VALUES (?, ?, ?) ON CONFLICT (player) DO UPDATE SET data = excluded.data, at = excluded.at').bind(id, text, now).run();
  return {progress};
}
// The browser forgets its key, so this only clears up after it.
export const signOut = (db, device) => db.prepare('DELETE FROM devices WHERE id = ?').bind(device).run();
// Everything there is about a player, their laps included.
export const forget = (db, id) => db.batch([['laps', 'player'], ['names', 'player'], ['logins', 'player'], ['devices', 'player'], ['progress', 'player'], ['players', 'id']]
  .map(([table, column]) => db.prepare('DELETE FROM ' + table + ' WHERE ' + column + ' = ?').bind(id)));

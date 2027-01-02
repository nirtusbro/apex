// Signing in with Google or Discord, so that a player can go on as the same driver in another browser. Playing never needs it.
// The game leaves for their page and comes back with a code in its address. The server trades that for who it is: see server/src/accounts.js.
export const WAYS = {google: 'Google', discord: 'Discord'};
// Where they may send someone back to. Each address is registered with both, to the letter, so nowhere else offers to sign in.
const HOMES = ['https://apexdrifters.io/', 'https://apexdrifters.io/dev/', 'http://localhost:8080/'];
const TRIP = 'apex.signin', LONGEST = 15 * 60000;

// The address of this copy of the game, if someone can come back to it.
export function homeOf({origin, pathname}) {
  const home = origin + pathname.replace(/index\.html$/, '');
  return HOMES.includes(home) ? home : null;
}
const text64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const secret = () => text64(crypto.getRandomValues(new Uint8Array(32)));

// Where to go to sign in, and what to remember until the way back. `id` is the public id of the game there, which the server knows.
// The code that comes back is worth nothing without the `verifier`, which stays in this browser until then.
export async function setOff(way, id, back) {
  const state = secret(), verifier = secret(), challenge = text64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const url = new URL({google: 'https://accounts.google.com/o/oauth2/v2/auth', discord: 'https://discord.com/oauth2/authorize'}[way]);
  // Only who it is. No name, no address, no picture.
  url.search = new URLSearchParams({client_id: id, redirect_uri: back, response_type: 'code', scope: {google: 'openid', discord: 'identify'}[way], state,
    code_challenge: challenge, code_challenge_method: 'S256', ...way === 'google' && {prompt: 'select_account'}});
  return {url: url.href, trip: {way, state, verifier, back, at: Date.now()}};
}
// What the address says to someone who set off on `trip`: a `code`, or that they changed their mind. Null if it is not about this trip,
// or a link could sign anyone in as someone else.
export function backFrom(search, trip, now = Date.now()) {
  const said = new URLSearchParams(search), state = said.get('state');
  if (!state || state !== trip?.state || !WAYS[trip.way] || !(now - trip.at < LONGEST)) return null;
  const {way, verifier, back} = trip, code = said.get('code');
  return code ? {provider: way, verifier, back, code} : {provider: way, refused: true};
}

export async function leaveFor(way, id) {
  const {url, trip} = await setOff(way, id, homeOf(location));
  // Not for this tab alone: the app on a phone may come back in another window.
  localStorage.setItem(TRIP, JSON.stringify(trip));
  location.assign(url);
}
// Called once, when the game starts. It takes the code out of the address right away, so that it is not shared or reloaded.
export function arrival() {
  const said = new URLSearchParams(location.search);
  if (!said.has('state') || !said.has('code') && !said.has('error')) return null;
  let trip = null;
  try { trip = JSON.parse(localStorage.getItem(TRIP)); localStorage.removeItem(TRIP); } catch {}
  history.replaceState(null, '', location.pathname + location.hash);
  return backFrom(said, trip);
}

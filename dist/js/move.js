// The game moved from nirtusbro.github.io/apex/ to a domain of its own. Browsers keep what a site stores under its address, so everyone
// who had played came back as a stranger: no name, no best laps, and no key to their place on the leaderboards.
// On the first visit this goes by a page that is still on the old address, move/index.html, which hands over what the game stored there.
// main.js imports this file before the game itself, so all of it is in place before the game reads anything. After UNTIL this file and that page can go.
import {isApp} from './install.js';

const HOME = 'https://apexdrifters.io', OLD = 'https://nirtusbro.github.io/apex-move/', UNTIL = Date.UTC(2027, 5, 30);
// Neither starts with `apex.`: main.js takes that for a returning player.
const DONE = 'moved', TRIP = 'moving';

const read = text => { try { return JSON.parse(text); } catch { return null; } };
const isLap = v => Number.isFinite(v?.day) && Number.isFinite(v?.ms);
// What to keep of one thing the game stored, given what is under the same key on the old address and here. Both are the JSON text, or null.
export function merged(key, old, here) {
  const a = read(old), b = read(here);
  if (a === null) return here;
  if (b === null) return old;
  // Whoever began again under the new address gets their first player back, the one with the laps on the leaderboards.
  if (key === 'apex.player') return typeof a.key === 'string' ? old : here;
  // The laps of a day, and the list of past days.
  if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify([...b, ...a.filter(x => !b.some(y => x?.id ? y?.id === x.id : y === x))]);
  if (isLap(a) && isLap(b)) return a.day > b.day || a.day === b.day && a.ms < b.ms ? old : here;
  return here;
}
export async function unpack(text) {
  const bytes = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}

async function move() {
  const trip = read(sessionStorage.getItem(TRIP)), [, id, data] = location.hash.match(/^#moved=([0-9a-f]{32})\.([\w-]*)$/) ?? [];
  sessionStorage.removeItem(TRIP);
  if (id) {
    // The player's key is in the address, so take it out right away. The link they came by goes back in.
    const asked = trip?.id === id;
    history.replaceState(null, '', asked ? trip.url : '/');
    // Only what this tab asked for is taken, or a link could make anyone play as someone else.
    if (!asked) return;
    for (const [key, old] of Object.entries(data ? await unpack(data) : {})) if (key.startsWith('apex.') && typeof old === 'string') {
      const value = merged(key, old, localStorage.getItem(key));
      if (value !== null) localStorage.setItem(key, value);
    }
    localStorage.setItem(DONE, '1');
    return;
  }
  // Back from a trip that came to nothing. Play now, and try again next time.
  if (trip || localStorage.getItem(DONE) || Date.now() > UNTIL) return;
  // Nobody is sent to a page that is not there.
  if (!(await fetch(OLD, {method: 'HEAD', signal: AbortSignal.timeout(3000)})).ok) return;
  const next = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(TRIP, JSON.stringify({id: next, url: location.pathname + location.search + location.hash}));
  location.replace(OLD + '#' + next);
  // The page is on its way out, so the game does not start. Should it still be here after a while, it does.
  await new Promise(done => setTimeout(done, 8000));
}
// Not for the installed app: it has what the browser has, or on an iPhone nothing at either address, and there the trip would leave the app.
// Not for the dev branch under /dev/: the old page sends its visitors back to the game itself, and both share what is stored anyway.
if (globalThis.location?.origin === HOME && !location.pathname.startsWith('/dev/') && !isApp()) try { await move(); } catch (e) { console.error(e); }

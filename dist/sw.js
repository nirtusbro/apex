// Keeps a copy of the game, so that it starts without a connection. With one it always plays what is on the site: an old copy would
// disagree with the leaderboards about the rules.
// Everything the game loads is listed here, and test.mjs checks that nothing is missing. Whatever is not listed goes past this file: the
// leaderboards, and the dev branch, which is under this address as well.
const FILES = ['./', 'style.css', 'privacy.html', 'manifest.webmanifest', 'icon.png', 'icon-192.png', 'audio/skid.ogg',
  ...['three.module', 'three.core', 'BufferGeometryUtils'].map(n => 'lib/' + n + '.js'),
  ...['account', 'Audio', 'DriftMarks', 'ImpactSound', 'Vehicle', 'bodywork', 'bot', 'cars', 'challenge', 'classics', 'course', 'garage', 'install', 'keys', 'lobby', 'main', 'maps', 'music',
    'online', 'particles', 'party', 'physics', 'progress', 'props', 'race', 'replay', 'rooms', 'settings', 'sfx', 'shapes', 'toys', 'world'].map(n => 'js/' + n + '.js'),
  ...['daily-bathroom', 'daily-desk', 'daily-dining', 'daily-kitchen', 'daily-patio', 'daily-playroom', 'daily-workbench',
    'map-attic', 'map-bathroom', 'map-bedroom', 'map-garage', 'map-kitchen', 'map-living'].map(n => 'previews/' + n + '.webp')];
// The live game and the dev branch share an origin, and so their caches. Each has one of its own.
const HOME = new URL('./', location.href).href, CACHE = 'apex ' + HOME;

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(f => new Request(new URL(f, HOME), {cache: 'no-cache'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// The name a page or file is kept under, without the day or the challenge in its address. Null for what is not ours.
function keyOf(url) {
  if (['https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(url.origin)) return url.href;
  const page = url.origin + url.pathname, name = page.startsWith(HOME) ? page.slice(HOME.length).replace(/^index\.html$/, '') || './' : null;
  return FILES.includes(name) ? new URL(name, HOME).href : null;
}
async function answer(e, key) {
  const cache = await caches.open(CACHE), font = !key.startsWith(HOME);
  // A font file never changes under its address.
  if (key.startsWith('https://fonts.gstatic.com')) { const kept = await cache.match(key); if (kept) return kept; }
  try {
    // By its address, a stylesheet from elsewhere comes back readable. Otherwise nobody can tell whether it arrived.
    // GitHub Pages lets browsers use a file for ten minutes without asking. After an update that gives the old game, or half of each, so ask.
    const reply = await fetch(key, {cache: font ? 'default' : 'no-cache'});
    if (reply.status === 200 && !reply.redirected) e.waitUntil(cache.put(key, reply.clone()).catch(() => {}));
    else if (!reply.ok) return await cache.match(key) ?? reply;
    return reply;
  } catch (error) {
    const kept = await cache.match(key);
    if (kept) return kept;
    throw error;
  }
}
self.addEventListener('fetch', e => {
  const key = e.request.method === 'GET' ? keyOf(new URL(e.request.url)) : null;
  if (key) e.respondWith(answer(e, key));
});

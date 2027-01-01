// The game as an app: the button on the title screen that installs it, and the service worker that lets it start without a connection.
// main.js imports this file before anything else. Browsers make their offer once, and move.js can hold up the rest of the game for seconds.
let offer = null, done = false, changed = () => {};
globalThis.addEventListener?.('beforeinstallprompt', e => { e.preventDefault(); offer = e; changed(); });
globalThis.addEventListener?.('appinstalled', () => { offer = null; done = true; changed(); });

// Whether this is the app already, and not a tab of a browser. Only iPhones and iPads have navigator.standalone.
export const isApp = () => globalThis.navigator?.standalone === true ||
  ['standalone', 'minimal-ui', 'window-controls-overlay'].some(mode => globalThis.matchMedia?.('(display-mode: ' + mode + ')').matches);

// Safari and Firefox make no offer, but their menus can install the game. This is how, or null where nothing is known to work.
// `apart` is for Apple, where an app does not share what the browser has stored.
export function stepsFor(ua, touches = 0) {
  // An iPad says it is a Mac. The browsers inside other apps leave out Safari, and cannot install anything.
  if (/iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && touches > 1)
    return /Safari\//.test(ua) ? {steps: ['Open the browser’s Share menu.', 'Pick Add to Home Screen.'], apart: true} : null;
  if (/Macintosh/.test(ua) && !/Chrom|Firefox|Edg/.test(ua) && Number(ua.match(/Version\/(\d+).*Safari/)?.[1]) >= 17)
    return {steps: ['Open the File menu.', 'Pick Add to Dock.'], apart: true};
  if (/Android.*Firefox/.test(ua)) return {steps: ['Open the Firefox menu.', 'Pick Add to Home screen.'], apart: false};
  return null;
}

// Shows `button` only where it does something. `explain` is called with the steps where the browser has to be told by hand.
export function installer(button, explain) {
  const steps = location.protocol === 'https:' ? stepsFor(navigator.userAgent, navigator.maxTouchPoints) : null;
  changed = () => { button.hidden = done || isApp() || !offer && !steps; };
  button.onclick = () => {
    if (!offer) return explain(steps);
    // An offer can be taken up once. After a no, the browser decides when to make another.
    const asked = offer;
    offer = null; changed();
    asked.prompt().catch(() => {});
  };
  changed();
}

// Only on the real site: on localhost it would go on answering for whatever else is served from the same port.
export function keepOffline() {
  if (location.protocol === 'https:') navigator.serviceWorker?.register('./sw.js').catch(() => {});
}

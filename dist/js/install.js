// The game as an app: the button on the title screen that installs it, and the service worker that lets it start without a connection.
// main.js imports this file before anything else. Browsers make their offer once, and move.js can hold up the rest of the game for seconds.
let offer = null, done = false, changed = () => {};
globalThis.addEventListener?.('beforeinstallprompt', e => { e.preventDefault(); offer = e; changed(); });
globalThis.addEventListener?.('appinstalled', () => { offer = null; done = true; changed(); });

// Whether this is the app already, and not a tab of a browser. Only iPhones and iPads have navigator.standalone.
// Asked once, because in full screen the app no longer says it is one.
const app = globalThis.navigator?.standalone === true ||
  ['standalone', 'minimal-ui', 'window-controls-overlay'].some(mode => globalThis.matchMedia?.('(display-mode: ' + mode + ')').matches);
export const isApp = () => app;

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

// On a computer the app fills the screen. Chrome takes no notice of full screen in the manifest there, and only lets a page do it from a click
// or a key, so the first one does. `wants` says whether the player would like it. `left` is called when full screen ends, with whether that
// was on purpose. Null where there is nothing to fill: in a browser tab, and on phones, which have goLandscape in main.js.
export function filler(wants, left) {
  const root = document.documentElement;
  if (!app || !root.requestFullscreen || matchMedia('(pointer: coarse)').matches) return null;
  // Esc pauses the game, but it also ends full screen, unless the page may have the key. Then holding it down does that instead.
  let ours = false;
  const keepEscape = async () => {
    // Not worth a question from the browser.
    if ((await navigator.permissions.query({name: 'keyboard-lock'}).catch(() => null))?.state === 'prompt') return;
    await navigator.keyboard?.lock?.(['Escape']);
    ours = !!navigator.keyboard?.lock && !!document.fullscreenElement;
  };
  const fill = () => { if (wants() && !document.fullscreenElement) root.requestFullscreen().then(keepEscape).catch(() => {}); };
  document.addEventListener('click', fill, true);
  document.addEventListener('keydown', e => {
    // Keys that belong to the system or the browser, such as Alt and Tab, and a name being typed, are no reason to fill the screen.
    if (!(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || /^(Escape|F\d+)$/.test(e.key) || e.target.matches?.('input'))) fill();
  }, true);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { const meant = ours; ours = false; left(meant); } });
  const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  // A browser may refuse to let a page close its window. Out of full screen the window has a button for it.
  const quit = () => { window.close(); setTimeout(leave, 400); };
  return {fill, leave, quit};
}

// Only on the real site: on localhost it would go on answering for whatever else is served from the same port.
export function keepOffline() {
  if (location.protocol === 'https:') navigator.serviceWorker?.register('./sw.js').catch(() => {});
}

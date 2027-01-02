# Lessons

Non-obvious things: what the owner prefers, what was turned down, and traps. Decisions and their reasons are in `decisions.md`.

## Owner preferences

- **Braking is minor.** Corners are taken by drifting. Drift gets the big, easy spot in controls, hints and tutorials. Brake must exist, but small and out of the way. Do not build features around it.
- **Music should feel like a PS1-era racer.** The owner wants original jungle with fast chopped breaks, deep bass, wide pads, jazzy electric piano and slightly crunchy drums. Keep the soundtrack playing across lap restarts.
- **Redesigns should be modest.** The brief for the menus was decluttering, "nothing too radical".

## Turned down, do not bring back

- Cartoonish interface: sticker outlines, thick borders, hard shadows, rounded or bubbly type.
- Menus with white cards, plain white pages, all-black panels, big coloured panels or a heavily blurred background. Dropping the diagonal stripe was turned down too.
- Toy-like music: funk, easy swing, music box, toy sounds.
- Removed from the game, reason not recorded: the medal ghost car (only the player's own best lap races them) and camera shake on boost.

## Testing

- **Mute the game** in any browser, unless the work is about sound (owner's rule).
  - Browser launched for the test: start it with `--mute-audio`.
  - Browser already open: set `localStorage['apex.muted']` to `'true'` on the game's origin and reload. Note the old value first and restore it after, or remove the key if there was none.
  - Any `apex.` key makes the game treat the visitor as returning. To test a first visit, use `--mute-audio` instead.
- A hidden window does not drive, so test multiplayer with two visible windows side by side.
- **To compare multiplayer changes alone,** let Node scripts join a local room as drivers through `party.js`, each holding its messages back by a different delay. Set `globalThis.location = {hostname: 'localhost'}` before importing `online.js`, or they join the live server.
- For picture tests follow README, Development. A passing `links/test.mjs` can use stale pictures or skip them entirely.

- **To try the Worker on Cloudflare's own runtime with Google or Discord played by a stand-in,** run the output of `wrangler deploy --dry-run --outdir` in Miniflare with an `outboundService`. Version 5 takes the usual options through `convertV4MiniflareOptions`, and `modulesRoot` has to be the folder of the bundle.

## Traps

- **On weak graphics the time goes into pixels,** not into our code (about 1 ms a frame) or shadows (about 1.3 of 10 ms). So keep big flat things drawn last with `renderOrder`. Measured and not worth work: the menu blur, the HUD and its shadows, the ghost car.
- **Shapes from `Model.build()` share corners.** `mergeGeometries` returns null when given those together with plain ones, so call `toNonIndexed()` first, as `pile` in `props.js` does.
- **A car must fit its frame in the challenge pictures.** `links/build.mjs` stops with "A car does not fit in its area" when a low nose or a wing touches the edge. `AREA` in `links/src/card.js` sets the frame. After changing it, rebuild the pictures and deploy them together with the code.
- **Work from photos for a car, and look at it from every side.** From the front corner alone, stripes over the wheel openings, lamps off the body and a key hidden by the wing went unseen. Also look from the race camera. The key turns while driving and is drawn part-way round in the challenge pictures, so check a whole turn against each wing and hat.
- **Headlights must not look like eyes** (owner). White dots on black, cream balls and raised lamps did. Use silvery or smoked glass with little contrast inside (`LENS`, `SMOKE`, `GLAZE` in `bodywork.js`), and keep pop-up lamps shut.
- **Check wheels while the car drives, not only standing.** The body leans up to 19 degrees, which pushed the tyres through the wings of cars that have their wheels inside. Those set `userData.lean` in `cars.js`, and `Vehicle.js` leans them less and lifts them. Test full lock, launch, braking and a jump, with every wheel set, and look from above too.
- **Use loopback for local tests.** Only `localhost`, `127.0.0.1` and `[::1]` select the local Worker in `online.js`. A LAN address on a phone can post real laps. The local challenge site also redirects to the public game.
- **Attic still uses `apex.v3.practice`.** Keep that key and its original seed to preserve laps from before the map pack.
- **Room car compatibility.** The garage added `look` alongside numeric `paint` without a `TONGUE` bump. Older games use the number. Keep both fields in `hello` and `paint` while supporting those games.
- **The live game's service worker covers `/dev/` too,** and both share the browser's caches. `sw.js` leaves alone what it does not list and names its cache after its own address. Keep both.
- **Chrome can make a real install offer in a test,** even headless, which hides the steps meant for an iPhone. Stop `beforeinstallprompt` first. Emulating `display-mode` does nothing there.
- **GitHub Pages lets browsers reuse files for ten minutes.** The owner reopened the app after a push and got the old game. `sw.js` fetches with `no-cache` for that reason. Test this over http on localhost: Chrome caches nothing from a self-signed https site.
- **Full screen needs a click or a key first.** Only a page that asks can have it on a computer: `display` in the manifest is not enough there. Without the keyboard lock in `install.js`, Esc would leave full screen instead of pausing.
- **Room races start without a tap,** and Chrome only grants full screen within about 5 seconds of one. So nothing between two races may call `exitFullscreen`, or the phone turns upright and stays so.
- **iPhones zoom in on two quick touches** and the player cannot zoom out. `touch-action` and cancelling pointer events are not enough: the `touchstart` itself must be cancelled (`noZoom` in `main.js`), which also takes away the click.
- **Music must stay in C major or A minor,** to fit the chimes of the apex markers.
- **The owner decides how the music sounds.** If feedback is unclear, identify the tune and section before editing.
- **A Pages deploy can fail right after the upload,** because GitHub may not list the artifact yet. Re-run only the `deploy` job.

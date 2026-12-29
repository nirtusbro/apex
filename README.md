# Apex Daily

Wind-up toy car racing around the house: a daily time trial, and a map pack that is always open. Each day's track is laid out somewhere different around the house: bathroom floor, kitchen floor, dining table, study desk, playroom carpet, garage workbench or garden patio. All seven come up every seven days, in a shuffled order. Track and place are both generated from the date.

It is built on [mrdoob/Starter-Kit-Racing](https://github.com/mrdoob/Starter-Kit-Racing), version 40942fb. It uses the kit's vehicle rig, skid marks and collision audio, and an overhead three-quarter camera like the kit's. Driving is a fixed-step version of the kit's sliding truck, so ghosts and medal times are repeatable.

## Play

The included standalone HTML runs offline in a current desktop browser with WebGL 2 enabled. To play the same challenge with friends, send everyone the same HTML or host the static files together. Everyone gets the same track for that UTC date.

You get five minutes on the day's track, and your fastest lap in that time is your result. The clock runs only while you are driving a lap: waiting on the grid, the start lights and the pause menu cost nothing. Drive as many laps as fit, and press R to start one again. A lap begun before the clock runs out can be finished and still counts. It is then the last, with no restart. Closing the tab or refreshing loses the lap being driven and the time it had used, nothing more. The results can end the session early, which gives up the time that is left.

Once the five minutes are used, the day's track opens for **free play**: as many laps as you like until the next track arrives at midnight UTC, with R to restart. You race your best lap of the day and the same medal times. Laps in free play never change your result or what Share result copies.

**The archive** has every daily track since the first, newest first. The days are numbered from the launch: Daily #1 was 28 December 2026. A past day shows your five minutes on it and both leaderboards as they ended, and its track is there to drive again as often as you like, with its own medals. Your fastest lap on it is kept and races you as a ghost, starting from the best lap you drove on the day itself. Nothing driven in the archive changes the result of that day or goes on its leaderboards. The browser keeps the ghosts of the last eight past days you set a time on, and only the time for the rest.

**The map pack** has six maps that never change, one for each room. Drive them as often as you like. Your best lap on each is kept and races you as a ghost, and each has its own medals.

| Map | What it is about |
| --- | --- |
| Bathroom | A wide double spiral, down to the plughole and back out. Long slides. |
| Kitchen | Three hops in a row, a jump straight into a corner, and one big leap. |
| Living Room | A figure of eight that crosses itself on a bridge of books. |
| Garage | Round a car tyre, then down a stack of hairpins. |
| Bedroom | Lights out. A fast slalom by headlight and fairy lights. |
| Attic | The long one, nearly twice a typical daily track. It used to be the practice track, and laps set then still count. |

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Gas | W / Up | Right trigger | Automatic |
| Brake, reverse | S / Down | Left trigger | Brake |
| Steer | A D / Left Right | Left stick | Arrows. Slide between them without lifting |
| Drift | Hold Space | A or right bumper | Drift |
| Restart the lap | R | | |
| Pause | Esc | | Pause button |

On Android a race goes full screen and stays in landscape until you leave it. iPhones do not let a page do that, so turn the phone yourself.

Where the time is:

- **Launch.** Press the gas within 0.16 s of green for a perfect start.
- **Apex markers.** Each corner has one on the inside: rubber ducks in the bathroom, push pins on the desk. Clipping it adds a little speed.
- **Drift boost.** Hold a slide to charge blue, orange, then purple. Releasing swings your momentum toward the nose and fires the boost. A hard wall hit loses it.
- **The slow strip and barriers** cost speed. In the kitchen that means flour and penne.

The place never affects the handling.

**Settings** has these controls, which are in the pause menu too. The browser remembers them, and none of them changes the driving or the medal times.

- **Volume.** All the way down is the same as the mute button. Letting go of the slider plays a sound at the new volume.
- **Map size.** 100% is the default. How large it can get depends on the screen. You can also drag the top left corner of the course map at any time, or double-click the corner to reset it.
- **Field of view.** 30° to 60°, with 38° as the default.
- **Ghosts.** Your best lap, the next medal, both or none. The gap shown at each split is to your best lap, or to the medal if only that ghost is on.
- **Camera shake.** The jolt on hits, landings and boosts. It starts off if your device asks for reduced motion.
- **Graphics.** Smoother draws fewer pixels and coarser shadows, for a phone or laptop that cannot keep up.
- **Steer on the right.** Swaps the sides of the touch buttons. Only shown on screens that have them.

Bronze, silver, gold and the hidden Apex medal come from a bot that drives the day's circuit through the same physics while the title screen is open. The maps get their medal times the same way. You race the bot's ghost for the next medal, plus your own best lap in cyan.

## Host

Publish the contents of `dist/` at the root of any static HTTPS site. No build step or API key is required. For local development, run `python -m http.server 8080 --directory dist` and open http://localhost:8080. For Vercel, choose the Other preset, no build command and output directory `dist`.

Share result copies your best ranked time of the day and a link to the game. The link carries the UTC day and time in the fragment, so opening it sets a time to beat without altering the visitor’s attempts. On file and loopback URLs the link points to `GAME_URL` in `dist/js/online.js`. If the clipboard is blocked, a selectable text field appears instead.

**Challenge a friend**, in the results of any lap, copies a link to your best time on that track. Its preview has the time, the track and your name, if you have one. Opening it leads to the game on that track, with your time to beat. It works for the map pack, today's track and the archive. The game itself is a static page with one preview for every link, so these links go to the leaderboard server, at `/c/`, which writes the preview and sends the visitor on to `GAME_URL`. The pictures are `dist/previews/challenge-*.jpg`, one for each place.

Links to the game show `dist/previews/share.jpg` on social sites. The `og:` tags at the top of `dist/index.html` name it by its full address, so change that along with `GAME_URL` if the game moves.

The clock and the five minutes are browser-local. This is a casual challenge. Clearing site data, changing devices or altering the clock can bypass the limit. Shared results and challenges are unsigned. There are no accounts.

## Leaderboards

Each map in the map pack has a leaderboard: every player's fastest lap. The map menu shows the record on each map and where you stand. It needs the server in `server/`, a Cloudflare Worker with a D1 database. Without a server the game plays as it always has.

The daily track has two leaderboards, which start again with each day's track:

| Board | What is on it |
| --- | --- |
| Five minutes | Each player's best lap from their five minutes. It is posted as soon as it is driven, and a faster lap takes its place. |
| All laps | Each player's fastest lap of the day, ranked or in free play. |

A ranked lap goes on both. Both show under the day's results, and Leaderboards at the top of the title screen opens them at any time, with the board of every map beside them. The server takes laps for a day's track on that UTC day, and for ten minutes after for a lap that began before midnight. After that both boards stay as they ended, and the archive shows them. It cannot time the five minutes: that limit is the browser's.

The game tapes what the driver does on every physics tick. The server drives that tape through the same `physics.js` and times the lap itself, so a time cannot simply be made up. It can still come from a bot. The time on the board is the server's.

A player is a random key kept in the browser, and a name. The first visit asks for the name, once. Whoever skips that is asked in the results of a lap instead, and until there is one the title screen has a reminder of a daily lap that is not on the boards. Settings changes the name, with Save, Enter or just by leaving the box. Clearing site data makes a new player. Best laps from before the leaderboards have no tape, so the first lap finished on a map after that is the one that gets posted, then any faster one. A lap on the daily track that did not reach the server is sent the next time the game is opened that day.

To try it, run `npm install` and then `npm run dev` in `server/`. That starts the Worker on http://localhost:8787 with a database on disk. A copy of the game served from localhost finds it there.

To deploy, with a Cloudflare account, in `server/`:

1. `npx wrangler login`
2. `npx wrangler d1 create apex`, then put the id it prints into `wrangler.jsonc`.
3. `npm run deploy`. It sets up the tables and prints the address of the Worker.
4. Put that address in `LIVE` at the top of `dist/js/online.js` and publish the game.

Driving a tape takes about 20 ms of CPU for a 40 second lap. The Workers free plan allows 10 ms a request, so checked laps need the paid plan. To try things out on the free plan set `VERIFY` to `"off"` in `wrangler.jsonc`. The browser's time is then taken on trust, and the lap is stored as unchecked.

The server carries its own copy of the tracks and the physics. After changing either, deploy the server and publish the game together. A board belongs to a map's `seed` and to `RULES` in `dist/js/replay.js`, so a changed track or driving model starts a fresh board. The daily boards are `daily` and `free`, with the UTC day as the seed. A game that disagrees with the server about either is told to reload. Raise `RULES` whenever the driving model changes. `node test.mjs` fails until that is done.

Browsers may differ in the last digit of their arithmetic. The server allows for a lap that ends a few ticks apart, but this has only been tried in Chrome so far.

## Development

Use Node 22.17 or newer. Run `node test.mjs` for a year of circuits, the map pack, driving and medal checks, and `node test-flow.mjs` for launch timing, the race lifecycle, free play, the archive and the leaderboards using a simulated DOM. The latter does not render WebGL, and runs the leaderboard server inside the test. `node server/test.mjs` checks the server by itself. None of them needs `npm install` or a Cloudflare account.

To regenerate the optional portable HTML run `npm install --no-save rolldown`, then `node bundle.mjs`. The single file embeds Three.js and the audio.

- `dist/js/settings.js` lists the seven daily places, the places only the map pack uses, their wording and the daily rotation. Add `?room=kitchen` to the URL to see today's track in another place (`bathroom`, `kitchen`, `dining`, `desk`, `playroom`, `workbench`, `patio`).
- `dist/js/course.js` generates the seeded circuit, apex markers and jump, plus formatting and sharing helpers. One world unit is 4.5 cm. `LAUNCH` is the day of Daily #1, which is as far back as the archive goes.
- `dist/js/maps.js` is the map pack. Each map is a short list of corners, crests and landmarks, so a new one is a few lines there plus, if it needs one, a new room. After changing a map, give it a new `seed` and copy the `pace` that `node test.mjs` reports.
- `dist/js/physics.js` is the driving model, stepped at 120 Hz. All handling constants are at the top.
- `dist/js/bot.js` searches for a fast lap and derives the medal times and ghosts.
- `dist/js/world.js` lays each track out as a stage, switches between them and handles the camera, ghosts and effects, with `particles.js`.
- `dist/js/rooms.js` has each place's surface, track, barrier, light and backdrop. `props.js` has the household objects and how many lie around. `toys.js` has the cars, apex markers and audience. All are built in code from the shapes in `shapes.js`.
- `dist/js/main.js` handles input, the race flow, the archive, scoring, persistence and sharing. `sfx.js` has the short sound cues.
- `dist/js/replay.js` tapes a lap and drives a tape again. `dist/js/online.js` talks to the leaderboard server and holds its address. `dist/js/challenge.js` writes and reads challenge links.
- `server/src/index.js` is the leaderboard server. Its tables are in `server/migrations`.
- `dist/index.html` and `dist/style.css` define the interface.

## Credits

Starter Kit Racing © 2023 Kenney and © 2026 mrdoob, MIT. Game assets by Kenney, CC0. See `dist/LICENSE.txt`. Three.js r188 and its loaders are bundled under MIT, see `dist/lib/three-LICENSE.txt`.


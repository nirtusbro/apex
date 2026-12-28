# Apex Daily

Wind-up toy car racing around the house: a daily time trial, and a map pack that is always open. Each day's track is laid out somewhere different around the house: bathroom floor, kitchen floor, dining table, study desk, playroom carpet, garage workbench or garden patio. All seven come up every seven days, in a shuffled order. Track and place are both generated from the date.

It is built on [mrdoob/Starter-Kit-Racing](https://github.com/mrdoob/Starter-Kit-Racing), version 40942fb. It uses the kit's vehicle rig, skid marks and collision audio, and an overhead three-quarter camera like the kit's. Driving is a fixed-step version of the kit's sliding truck, so ghosts and medal times are repeatable.

## Play

The included standalone HTML runs offline in a current desktop browser with WebGL 2 enabled. To play the same challenge with friends, send everyone the same HTML or host the static files together. Everyone gets the same track for that UTC date.

Set your fastest lap in three ranked runs. A ranked run counts once the start lights begin. Closing the tab, refreshing or retiring after that records a DNF.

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
| Steer | A D / Left Right | Left stick | Arrows |
| Drift | Hold Space | A or right bumper | Drift |
| Restart a map | R | | |
| Pause | Esc | | |

Where the time is:

- **Launch.** Press the gas within 0.16 s of green for a perfect start.
- **Apex markers.** Each corner has one on the inside: rubber ducks in the bathroom, push pins on the desk. Clipping it adds a little speed.
- **Drift boost.** Hold a slide to charge blue, orange, then purple. Releasing swings your momentum toward the nose and fires the boost. A hard wall hit loses it.
- **The slow strip and barriers** cost speed. In the kitchen that means flour and penne.

The place never affects the handling.

**Settings** has a field of view slider, 30° to 60° with 38° as the default. It is in the pause menu too, and the browser remembers it. It only changes the camera, never the driving or the medal times.

Drag the top left corner of the course map to resize it, or double-click the corner to reset it. The browser remembers the size.

Bronze, silver, gold and the hidden Apex medal come from a bot that drives the day's circuit through the same physics while the title screen is open. The maps get their medal times the same way. You race the bot's ghost for the next medal, plus your own best lap in cyan.

## Host

Publish the contents of `dist/` at the root of any static HTTPS site. No build step or API key is required. For local development, run `python -m http.server 8080 --directory dist` and open http://localhost:8080. For Vercel, choose the Other preset, no build command and output directory `dist`.

Share result copies your best ranked time of the day and a link to the game. The link carries the UTC day and time in the fragment, so opening it sets a time to beat without altering the visitor’s attempts. On file and loopback URLs the link points to `GAME_URL` in `dist/js/main.js`. If the clipboard is blocked, a selectable text field appears instead.

The clock and runs are browser-local. This is a casual challenge. Clearing site data, changing devices or altering the clock can bypass the limit. Shared results are unsigned. There are no accounts or global leaderboard.

## Development

Use Node 22.17 or newer. Run `node test.mjs` for a year of circuits, the map pack, driving and medal checks, and `node test-flow.mjs` for launch timing and the race lifecycle using a simulated DOM. The latter does not render WebGL.

To regenerate the optional portable HTML run `npm install --no-save rolldown`, then `node bundle.mjs`. The single file embeds Three.js and the audio.

- `dist/js/settings.js` lists the seven daily places, the places only the map pack uses, their wording and the daily rotation. Add `?room=kitchen` to the URL to see today's track in another place (`bathroom`, `kitchen`, `dining`, `desk`, `playroom`, `workbench`, `patio`).
- `dist/js/course.js` generates the seeded circuit, apex markers and jump, plus formatting and sharing helpers. One world unit is 4.5 cm.
- `dist/js/maps.js` is the map pack. Each map is a short list of corners, crests and landmarks, so a new one is a few lines there plus, if it needs one, a new room. After changing a map, give it a new `seed` and copy the `pace` that `node test.mjs` reports.
- `dist/js/physics.js` is the driving model, stepped at 120 Hz. All handling constants are at the top.
- `dist/js/bot.js` searches for a fast lap and derives the medal times and ghosts.
- `dist/js/world.js` lays each track out as a stage, switches between them and handles the camera, ghosts and effects, with `particles.js`.
- `dist/js/rooms.js` has each place's surface, track, barrier, light and backdrop. `props.js` has the household objects and how many lie around. `toys.js` has the cars, apex markers and audience. All are built in code from the shapes in `shapes.js`.
- `dist/js/main.js` handles input, the race flow, scoring, persistence and sharing. `sfx.js` has the short sound cues.
- `dist/index.html` and `dist/style.css` define the interface.

## Credits

Starter Kit Racing © 2023 Kenney and © 2026 mrdoob, MIT. Game assets by Kenney, CC0. See `dist/LICENSE.txt`. Three.js r188 and its loaders are bundled under MIT, see `dist/lib/three-LICENSE.txt`.


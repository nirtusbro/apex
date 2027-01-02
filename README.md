# Apex Drifters

Wind-up toy car racing around the house: a daily time trial, six maps that are always open, and live races against others. Each day's track is laid out somewhere different around the house: bathroom floor, kitchen floor, dining table, study desk, playroom carpet, garage workbench or garden patio. All seven come up every seven days, in a shuffled order. Track and place are both generated from the date. So is the name, and what the day is named after stands beside the grid and around the lap: a family of teddies on Teddy Bear Bend, a jug of gravy on Gravy Rally. There are 35 such names, and each comes back every five weeks with a new track.

It is built on [mrdoob/Starter-Kit-Racing](https://github.com/mrdoob/Starter-Kit-Racing), version 40942fb. It uses the kit's vehicle rig, skid marks and collision audio, and an overhead three-quarter camera like the kit's. Driving is a fixed-step version of the kit's sliding truck, so ghosts and medal times are repeatable.

## Play

The menus have four sections: **Daily**, **Maps**, **Cars** and **Multiplayer**. Every track has one page, with your best, the medals, the leaderboard and the way into a race.

The included standalone HTML runs offline in a current desktop browser with WebGL 2 enabled. To play the same challenge with friends, send everyone the same HTML or host the static files together. Everyone gets the same track for that UTC date.

**Install the game** is the arrow next to the sound button on the title screen. It puts the game on the home screen or desktop as an app, which also starts without a connection. The button is only there where the browser can do it, and never in the app itself. Chrome and Edge ask right away. On iPhones, iPads, Safari on a Mac and Firefox on Android it shows which menu to use. On Apple devices the app does not share what the browser has stored, so it starts without your laps and name. On a computer the app fills the screen from the first click or key. Esc still pauses, and holding it leaves full screen until the next time. Without Chrome or Edge, a press of Esc does both, and the next click fills the screen again. The door at the top right of the title screen closes the app.

You get five minutes on the day's track, and your fastest lap in that time is your result. The clock runs only while you are driving a lap: waiting on the grid, the start lights and the pause menu cost nothing. Drive as many laps as fit, and press R to start one again. A lap begun before the clock runs out can be finished and still counts. It is then the last, with no restart. Closing the tab or refreshing loses the lap being driven and the time it had used, nothing more. The page of the track can end the session early, which gives up the time that is left.

Once the five minutes are used, the day's track opens for **practice**: as many laps as you like until the next track arrives at midnight UTC, with R to restart. You race your best lap of the day and the same medal times. Practice laps never change your result or what Share copies.

**Past tracks** has every daily track since the first, newest first. The days are numbered from the launch: Daily #1 was 28 December 2026. A past day shows your best on it and both leaderboards as they ended, and its track is there to drive again as often as you like, with its own medals. Your fastest lap on it is kept and races you as a ghost, starting from the best lap you drove on the day itself. Nothing driven there changes the result of that day or goes on its leaderboards. The browser keeps the ghosts of the last eight past days you set a time on, and only the time for the rest.

**Maps** has six tracks that never change, one for each room. The list shows who is first on each and where you stand. Drive them as often as you like. Your best lap on each is kept and races you as a ghost, and each has its own medals.

| Map | What it is about |
| --- | --- |
| Bathroom | A wide double spiral, down to the plughole and back out. Long slides. |
| Kitchen | Three hops in a row, a jump straight into a corner, and one big leap. |
| Living Room | A figure of eight that crosses itself on a bridge of books. |
| Garage | Round a car tyre, then down a stack of hairpins. |
| Bedroom | Lights out. A fast slalom by headlight and fairy lights. |
| Attic | The long one, nearly twice a typical daily track. It used to be the practice track, and laps set then still count. |

**Watch your best lap** plays your fastest lap on a track again. It is in the results of a lap and on the page of each track. Space holds it, R starts it again and Esc closes it, or use the buttons at the bottom. A lap saved since replays were added is driven again from its tape, so its boosts, slides and knocks are all there. An older best lap is shown from its ghost, which only recorded where the car was, so boosts and wall hits are missing. Nothing in a replay is saved or sent.

**Cars** has sixteen cars in four packs, and the parts to change on them. They look different and all drive the same. Medals open the packs:

| Pack | Cars | Medals |
| --- | --- | --- |
| Toy Box | Comet, Beetle, Vintage racer, Hot rod | 0 |
| Gravel Kings | Petit 16, Vier, Strata, Pleiad | 6 |
| Mountain Pass | Panda, Midnight, Rotor, Ten Second | 12 |
| Bedroom Wall | Quaranta, Cuneo, Elfer, Sarthe | 18 |

Each car keeps its own paint, wheels, wing, hat and wind-up key. Some parts are there from the start and some take medals. Gold on a map opens the hat that belongs to it, and beating the secret Apex time anywhere opens the crown. What is still locked can be looked at on the car, but not driven. Every map, every daily track and practice on today's track count, with one medal for bronze, two for silver, three for gold and four for Apex. Medals from before there were packs count too, and nothing that was opened is taken away again.

**Multiplayer** is for racing others live, two to six at a time. Whoever creates a room picks the mode, the maps and the rules. The page lists every room with someone in it, and anyone can join from there. The link or the five letters of a room work too. The maps are driven one after another, with points for each place, and whoever came last starts the next one at the front. The next map starts by itself ten seconds after everyone is done. The host can start it sooner, or end the series there.

| Mode | Who wins |
| --- | --- |
| Race | The first over the line after one to five laps. |
| Time attack | The fastest single lap in one to five minutes. A lap begun in time may be finished. |
| Knockout | The last one left. Whoever finishes a lap last is out, every lap, and can watch the rest. |
| Drift contest | The most points for sliding in one to five minutes. Fast and long slides score more, and hitting a wall loses the one in progress. |

A room can have a password. The host sets it in the lobby, and can take it off again. The room is still in the list, marked as having one. The invite link does not contain it. Whoever already has a seat stays in.

| Setting | What it does |
| --- | --- |
| Maps | Any of the six, in the order picked, or shuffled |
| Laps | One to five, in a race |
| Minutes | One to five, in a time attack or a drift contest |
| Most drivers | Two to six |
| Collisions | On, cars knock each other about. Off, they pass through each other. Picking time attack turns them off, and the host can turn them back on |
| Drift boost | Whether slides charge a boost |
| Apex markers | Whether they are there to clip |
| Perfect launch | Whether hitting the gas on green gives a kick |

Whoever is knocked out watches the others through the racing camera, starting with the leader. ← and → switch cars, and Esc goes to the scores, or use the buttons at the bottom. When the car being watched is knocked out, the camera moves on to the leader.

A race in a room does not pause, and laps there count on no leaderboard. In a race, once someone has finished, the others get 40% of the winner's time to finish too, and at least 20 seconds. Nobody can hold up a race in any mode: a car that gets less than 1.8 m further round the track in 15 seconds is out, whether it is parked, crawling or going the wrong way. The screen counts down the last eight seconds. Whoever is taken out like that sits out the maps that follow as well, until they press a key or tap. Laps and points from before still count in a time attack or a drift contest. A reload or a dropped connection leads back to the same seat. Today's track is not in the list, because racing on it would be a rehearsal for the five minutes.

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Gas | W / Up | Right trigger | Automatic |
| Brake, reverse | S / Down | Left trigger | Brake |
| Steer | A D / Left Right | Left stick or D-pad | Arrows, or drag |
| Drift | Hold Space | A or right bumper | Drift |
| Restart the lap | R | Y | Restart button, next to Pause |
| Pause | Esc | Menu (Start) | Pause button |

Sticks and triggers work by degrees: the further, the more. The menus still need a mouse, a touch or the keyboard.

These are the keys the game comes with. **Settings**, under Controls, changes them: click a key, then press the new one. Every action can have two. A key that is taken moves over, and if it was the only one of the other action, the two trade places. Esc always pauses, and Ctrl, Alt, Tab and the F keys cannot be used. The buttons of a replay keep the keys they show. **Controller**, in the same place, has a list of its own with the same rules: click a button, then press the new one or move a stick. The list opens by itself once a controller is used, and the hints on screen follow. Browsers show a controller only after something on it is pressed. With more than one, the last one used counts, and losing it pauses the lap.

There are two ways to steer by touch, and Settings has the choice. With **Arrows** the thumb can slide from one to the other without lifting. With **Drag** it goes down anywhere on that side of the screen, and the further it slides the harder the car turns, like the stick of a gamepad.

On Android a race goes full screen and stays in landscape until you leave it, also between the races of a room. If a room race starts long after your last tap, touch the screen before the green light to turn it. iPhones do not let a page do that, so turn the phone yourself.

Where the time is:

- **Launch.** Press the gas within 0.16 s of green for a perfect start.
- **Apex markers.** Each corner has one on the inside: rubber ducks in the bathroom, push pins on the desk. Clipping it adds a little speed.
- **Drift boost.** Hold a slide to charge blue, orange, then purple. Releasing swings your momentum toward the nose and fires the boost. A hard wall hit loses it.
- **The slow strip and barriers** cost speed. In the kitchen that means flour and penne.

The place never affects the handling.

**Settings** has three tabs, and opens from the pause menu too: sound and display, the controls, and how to play. The browser remembers what you set, and none of it changes the driving or the medal times. Reset to defaults does one tab at a time.

- **Volume.** All the way down is the same as the mute button. Letting go of the slider plays a sound at the new volume.
- **Music.** How loud the music is next to the rest, with 60% as the default. All the way down turns it off. It is jungle, with three tunes, and the place decides which one plays. The menus have it without the breaks.
- **Mini-map size.** 100% is the default. How large it can get depends on the screen. You can also drag the top left corner of the course map at any time, or double-click the corner to reset it.
- **Field of view.** 30° to 60°, with 38° as the default.
- **Ghost of your best lap.** Shows or hides your best lap as a car to race. The gap shown at each split is to your best lap, or to the next medal until you have one.
- **Camera shake.** The jolt on hits and landings. It starts off if your device asks for reduced motion.
- **Full screen.** On unless you turn it off. Only shown in the installed app on a computer.
- **Graphics.** Sharp, or Fast, which draws fewer pixels and coarser shadows, for a phone or laptop that cannot keep up.
- **Keys.** Two for each action, by where they are on the keyboard, so they stay put when the language of the keyboard changes. Not shown on touchscreens.
- **Controller.** Two buttons, sticks or triggers for each action. Reset to defaults leaves the keys as they are, and the other way around.
- **Steer with.** Arrows, which are the default, or Drag. Only shown on touchscreens.
- **Sensitivity.** Arrows and Drag each have their own, both 100% by default. With Drag, 50% to 200%: at 200% the thumb goes half as far for a full turn, and at 50% twice as far. With Arrows, 30% to 100%: lower eases into the turn while the arrow is held, and 100% turns fully at once. Only shown on touchscreens.
- **Button height.** Moves the touch controls up, by as much as a third of the screen. The menu makes way while you move the slider, so you can see where they go. Only shown on touchscreens.
- **Steer on the left or right.** Swaps the sides of the touch buttons. Only shown on screens that have them.

**Driver**, at the top right, has your name and your last 30 days.

The hidden Apex medal is about the lap of a strong player. Gold allows 6% more time, silver 20% and bronze 40%. For a daily track that lap is worked out from a bot, which drives the circuit through the same physics while the title screen is open: strong players need about 81% of its time. For the maps it is written down, from the best laps on the leaderboard. The only ghost you race is your own best lap, in cyan.

The game was called Apex Daily until 29 December 2026. The Cloudflare projects, their own addresses and the `apex.` keys in the browser's storage keep their old names, so that links, leaderboards and saved laps go on working.

## Host

The [Pages workflow](.github/workflows/pages.yml) runs on pushes to either `main` or `dev`. It publishes `main` at https://apexdrifters.io/ and includes the `dev` checkout under `/dev/` when available. Both versions share storage and use the live Worker. Cloudflare services are deployed separately with `npm run deploy` in each affected directory, first `server/` then `links/`. Deploy shared changes there before publishing the game.

Publish the contents of `dist/` at the root of any static HTTPS site. No build step or API key is required. For local development, run `python -m http.server 8080 --directory dist` and open http://localhost:8080. For Vercel, choose the Other preset, no build command and output directory `dist`.

Share copies your best ranked time of the day and a challenge link showing the car selected when you share. Before you have a ranked time it links to the day without a personal picture. Opening a challenge sets a time to beat without altering the visitor's attempts. Older links, which carry the day and the time in the fragment, still work. If the clipboard is blocked, a selectable text field appears instead.

**Challenge a friend** in the results of any lap, and Share on the page of a map or a past track, copy a link to your best time on that track, such as `https://play.apexdrifters.io/kitchen?by=Tess+T&car=petit.pink&beat=26913`. Its preview has the time, the track and your name, if you have one, in the text and in the picture. The picture also shows the car you drive, with its paint and parts. Opening it leads to the game on that track, with your time to beat. It works for the maps, today's track and past tracks. See Challenge links below.

Links to the game show `dist/previews/share.jpg` on social sites. The `og:` tags at the top of `dist/index.html` name it by its full address, so change that along with `GAME_URL` if the game moves. Sites keep their copy by address, so raise the `?v=` there whenever the picture changes.

The clock and the five minutes are browser-local. This is a casual challenge. Clearing site data, changing devices or altering the clock can bypass the limit. Shared results and challenges are unsigned.

## The move to apexdrifters.io

The game was at `nirtusbro.github.io/apex/` until 29 December 2026. Browsers keep saved laps and the player's key under the address of a site, so the first visit to the new one went by a page on the old address, which handed them over. That ended on 2 January 2027, when nearly everyone had come across. To bring it back for someone, see `dist/js/move.js` in Git before then. It needs `move/index.html`, which is still published at `https://nirtusbro.github.io/apex-move/`.

## Leaderboards

Each map has a leaderboard: every player's fastest lap. The list of maps shows who is first on each and where you stand. It needs the server in `server/`, a Cloudflare Worker with a D1 database. Without a server the game plays as it always has.

The daily track has two leaderboards, which start again with each day's track:

| Board | What is on it |
| --- | --- |
| Ranked laps | Each player's best lap from their five minutes. It is posted as soon as it is driven, and a faster lap takes its place. |
| All laps | Each player's fastest lap of the day, ranked or in practice. |

A ranked lap goes on both. Both are on the page of the daily track, which opens from your place on the title screen. The server takes laps for a day's track on that UTC day, and for ten minutes after for a lap that began before midnight. After that both boards stay as they ended, and Past tracks shows them. It cannot time the five minutes: that limit is the browser's.

The game records the driver's input on every physics tick. The checked-in `server/wrangler.jsonc` sets `VERIFY` to `"off"`. The Worker checks the tape format and compares an improving time with the tape length, then stores the browser's time as unchecked. With verification on, it replays potential improvements through `physics.js` and uses its own time. This still allows bots. Check `checks` in the Worker's `GET /` response to see which mode a deployment uses.

A player is a random key kept in the browser, and a name. Signing in makes the same player available in other browsers (see Accounts). The first visit asks for the name, once. Whoever skips that is asked in the results of a lap instead, and until there is one the title screen has a reminder of a daily lap that is not on the boards. Driver, at the top right, changes the name, with Enter or just by leaving the box. Clearing site data makes a new player, unless they sign in again. Best laps from before the leaderboards have no tape, so the first lap finished on a map after that is the one that gets posted, then any faster one. A lap on the daily track that did not reach the server is sent the next time the game is opened that day.

To try it, run `npm install` and then `npm run dev` in `server/`. That starts the Worker on http://localhost:8787 with a database on disk. A copy of the game served from localhost finds it there.

To deploy, with a Cloudflare account, in `server/`:

1. `npx wrangler login`
2. `npx wrangler d1 create apex`, then put the id it prints into `wrangler.jsonc`.
3. `npm run deploy`. It sets up the tables and prints the address of the Worker.
4. Put that address in `LIVE` at the top of `dist/js/online.js` and publish the game.

Replaying a 40-second lap takes about 20 ms of CPU. That exceeds the [Workers free plan limit](https://developers.cloudflare.com/workers/platform/limits/) of 10 ms per HTTP request. Allow for this before enabling verification.

The Worker bundles shared game modules when deployed. Deploy it before publishing changes to the tracks or physics. Boards are keyed by track ID, seed and `RULES`. The daily boards are `daily` and `free`, with the UTC day as the seed. Lap submissions always check `RULES` and the daily submission window. Fixed map seeds are checked against the course only with verification on.

When driving results change, raise `RULES` in `dist/js/replay.js`. This starts fresh boards. Review the reference lap in `test.mjs` and update its expected time if the change is intentional. The test compares the time directly and cannot enforce a version bump.

The server keeps the tape of every lap on a map's board. A daily board keeps them all for a week after its day, and after that only those of its top 20: a nightly job drops the rest, which are nearly all of what the database holds. Times, names and ranks stay. How many drivers a board has and where one of them stands comes from the `tallies` table, which the database keeps up to date by itself, so opening a board reads about a hundred rows and not every lap on it. The free plan allows 5 million a day.

Browsers may differ in the last digit of their arithmetic. The server allows for a lap that ends a few ticks apart, but this has only been tried in Chrome so far.

## Accounts

Nobody needs an account to play. Whoever is not signed in is told about it once, on the title screen, but not on their first visit. Signing in with Google or Discord, from there, from Driver at the top right or on the first visit, makes the player of this browser an account with the laps they have. Signing in to it elsewhere gives the same player there. If that browser had a player of its own, the faster lap on each board stays and the other player is gone. Medals, cars, the laps of each day and best times are in the account too. Settings and ghosts are kept by each browser.

- Each browser keeps a key of its own. `devices` says which player a key stands for, if that is not its own hash. `logins` has the user number at Google or Discord, the only thing asked for.
- The name of an account is its own, whatever the capitals, spaces, dots, dashes and underscores. A guest who picks it gets a number behind it, so that no lap is refused. Names in multiplayer rooms are not checked.
- `dist/js/progress.js` has what is kept besides the leaderboards, and the rules for two devices that differ: medals, unlocks and laps are put together, the faster time stays, and the car that was changed last counts. The browser sends all it has and gets back the result: at the start, within 15 seconds of a change, when the page is hidden, and never during a race. The laps of a day go by their id, so its five minutes are shared by all devices. Of days more than 30 days ago only the best lap is kept.
- A browser remembers whose progress it has (`owner` in `apex.synced`). When another account signs in there, it is cleared first, ghosts included, so nobody gets the medals of someone else. After Delete account it has no owner and goes along to the next account.
- Driver also has Sign out and Delete account. Deleting removes the player and all their laps. `dist/privacy.html` tells players what is kept, so change it when that changes.
- `dist/js/account.js` leaves for the other site and reads what it comes back with. `server/src/accounts.js` trades the code for the user number. There are no cookies.

The buttons appear only at the addresses in `HOMES` in `account.js`, and only for the ways the server has an id and a secret for. To set one up:

1. Register the game with [Google](https://console.cloud.google.com/auth/clients) (a web application, no extra scopes, published) or [Discord](https://discord.com/developers/applications). Give each address in `HOMES` as a redirect, to the letter.
2. Put the client id in `GOOGLE_ID` or `DISCORD_ID` in `server/wrangler.jsonc`.
3. In `server/`, run `npx wrangler secret put GOOGLE_SECRET` or `npx wrangler secret put DISCORD_SECRET`. To try it with `npm run dev`, put them in `server/.dev.vars`, which Git ignores, and serve the game at http://localhost:8080.
4. Run `npm run deploy` before publishing the game.

## Rooms

Each room is a Durable Object in the same Worker as the leaderboards, in `server/src/room.js`. `npm run deploy` in `server/` sets it up. Deploy the server before publishing a game that needs it.

Every browser drives its own car and sends its position 15 times a second. The server passes that on, and starts everyone on the same green light. The grid says who is still loading, and the room waits for them for 20 seconds at most. Only then do the lights come on, and they run through without a pause. With the position goes what the driver is pressing. In between, every browser drives the other cars on through the same physics, for up to half a second, as if those keys stayed down. That is where they are drawn and bumped into.

The room shows everyone's ping, which is the time of a round trip to the server. In a race your own is in the corner, and another driver's is on their name from 120 ms (`SLOW` in `main.js`). How late you see someone is about half of both pings together. The game takes it every two seconds in a race and every ten elsewhere (`probe` in `party.js`), and the room answers without waking up. Whether those answers count as requests is unconfirmed.

Each browser works out a bump for its own car only, so with a slow connection the two sides can see it a little differently. Results are the browsers' word, checked only against the server's clock.

Every room is public. While someone is in it, a room keeps a row in the `rooms` table of the leaderboard database: its code, the host's name, the mode, the maps and how many are there. `GET /v1/rooms` reads that table, and the Multiplayer page asks for it every eight seconds, which counts as a request each time. A host cannot remove a driver, so a password is the only way to choose who gets in.

In a knockout the server decides who is out, from the lap times the browsers send. It waits a moment before it does, for a photo finish. A driver who gives up, is gone for more than ten seconds or gets nowhere for fifteen is out too. That last rule is `HEADWAY` in `dist/js/lobby.js`, and goes for every mode. The server reads it from the positions it passes on. Of a password the server keeps only a hash, and each guess takes a new connection, of which the server allows a few a minute.

**Room capacity estimate.** The free plan allows 100,000 Durable Object requests a day. At 15 position messages per second per driver, these estimates assume 20 incoming messages count as one request and ignore other traffic.

| Drivers | Hours of racing a day, all rooms together |
| --- | --- |
| 2 | 18 |
| 4 | 9 |
| 6 | 6 |

[Cloudflare documents the ratio for billing](https://developers.cloudflare.com/durable-objects/platform/pricing/) and shows raw usage in analytics. Whether the same ratio applies to the free quota remains unconfirmed. Counting each message separately would give four drivers about 28 minutes a day.

The most drivers is `DRIVERS` in `dist/js/lobby.js`. Six is what the road has room for, and each driver more costs every other one a car to draw. Raise `TONGUE` there after changing the messages or `race.js`, so that an old game is told to reload. A changed driving model does that by itself.

To try it alone, run `npm run dev` in `server/` and open the game in two windows side by side. A window that is hidden does not drive.

## Challenge links

The game is a static page with one preview for every link, so challenge links go to a small site of their own, in `links/`: Cloudflare Pages Functions, on the free plan. It stores nothing, because all there is to know is in the link. It answers with a page that has the lap in its preview and sends the visitor on to `GAME_URL`.

Run `npm run build` in `links/` to prepare the pictures in headless Chrome on Windows. The build uses Windows fonts and loads Saira Condensed from Google Fonts. It skips unchanged inputs. Fixed maps use scenes drawn by the game. For daily tracks, `links/src/daily.js` draws the logo and the room's illustration from `links/art/<setting-id>.webp`. Each daily setting needs a matching file.

The build also draws the letters and separate layers for each car and its parts. On each request `links/src/card.js` combines those layers, the background and the challenge text into one JPEG. An old link without a car uses the Comet. Names that do not fit or use missing glyphs can still appear in the preview text.

To try it, run `npm install` and `npm run dev` in `links/`, and open http://localhost:8788/kitchen.jpg?by=Tess&car=petit.pink&beat=26913. To deploy, in `links/`:

1. `npx wrangler login`
2. `npx wrangler pages project create apex-daily --production-branch main`
3. `npm run deploy`
4. In the Cloudflare dashboard, add `play.apexdrifters.io` under Custom domains of the project. Then, where the DNS of the domain is, point the CNAME `play` at `apex-daily.pages.dev`. For another address, change `LINKS` in `dist/js/online.js` and publish the game.

Links to `https://apex-daily.pages.dev`, the address before the domain, go on working. Deploy the site again after changing `GAME_URL`, the tracks, the places or their names, or the cars and their parts. Until then a new car shows up as the Comet. The first links went to `/c/` on the leaderboard server, which sends them on. Their pictures are `dist/previews/challenge-*.jpg`, which can go once that server has been deployed again.

## Development

Use Node 22.17 or newer. These suites run independently without `npm install` or a Cloudflare account. None renders WebGL.

| Command | Coverage |
| --- | --- |
| `node test.mjs` | A year of circuits, maps, driving, medals, garage, tapes, the things each day is named after and the offline copy |
| `node test-flow.mjs` | Race flow, menus, controls and leaderboards in a simulated DOM with a local test server |
| `node server/test.mjs` | Leaderboards, accounts, checked and unchecked laps |
| `node server/test-rooms.mjs` | Multiplayer rooms and bumps |
| `node links/test.mjs` | Challenge links and, if built, pictures |

To run all five together in Bash and keep skip messages visible, use

```sh
for t in test.mjs test-flow.mjs server/test.mjs server/test-rooms.mjs links/test.mjs; do
  (node "$t" && echo "ok $t" || echo "FAIL $t") &
done
wait
```

For current picture coverage run `node links/build.mjs` from the repo root first (see [Challenge links](#challenge-links)). The test reads the existing files in `links/public/cards/` without checking their freshness. If `stamp.txt` is missing it reports a skip and exits successfully.

To regenerate the optional portable HTML run `npm install --no-save rolldown`, then `node bundle.mjs`. The single file embeds Three.js and the audio.

- `dist/js/settings.js` lists the seven daily places, the places only the maps use, their wording and the daily rotation. Add `?room=kitchen` to the URL to see today's track in another place (`bathroom`, `kitchen`, `dining`, `desk`, `playroom`, `workbench`, `patio`).
- `dist/js/course.js` generates the seeded circuit, apex markers and jump, plus formatting and sharing helpers. One world unit is 4.5 cm. `LAUNCH` is the day of Daily #1, which is as far back as the past tracks go.
- `dist/js/maps.js` has the six maps. Each map is a short list of corners, crests and landmarks, so a new one is a few lines there plus, if it needs one, a new room. After changing a map, give it a new `seed`, copy the `pace` and `splits` that `node test.mjs` reports, and set `quick`, the lap of a strong player that the medal times are based on. Without `quick` it is worked out from `pace`, as on the daily tracks.
- `dist/js/garage.js` lists the packs, the cars and the parts, and what opens them. A new car is an entry there and a function of the same name in `classics.js`. Names are made up and there are no real badges, so keep it that way. A car with its parts is written as a short text, such as `petit.pink.own.tall.duck.own`, which is what the browser saves under `apex.garage` and sends to a room. The server checks that text against the same list, so deploy it along with a game that has new cars or parts. Until then the others in a room see one of the first four cars instead.
- `dist/js/physics.js` is the driving model, stepped at 120 Hz. All handling constants are at the top.
- `dist/js/bot.js` searches for a fast lap and derives the medal times.
- `dist/js/world.js` lays each track out as a stage, switches between them and handles the camera, the ghost and effects, with `particles.js`.
- `dist/js/keys.js` has the keys the game comes with, the buttons of a controller and their names, which ones can be picked, and what happens when two actions want the same one.
- `dist/js/rooms.js` has each place's surface, track, barrier, light and backdrop. `props.js` has the household objects and how many lie around. Its `STARS` list has the things for each word a day can be named after, so a new word in `settings.js` needs an entry there. `toys.js` has the apex markers and audience, and `cars.js` the four cars of the Toy Box, and the wheels, wings, hats and keys. The cars that recall real ones are in `classics.js`, drawn in metres from the real proportions with the tools in `bodywork.js`: a body and a cabin from a few curves, and lamps, seams and stripes laid on their surface. All are built in code from the shapes in `shapes.js`.
- `dist/js/main.js` handles input, the race flow, the menus, past tracks, scoring, persistence and sharing. `sfx.js` has the short sound cues.
- `dist/js/music.js` has the music: the three jungle tunes as notes, the breaks, the instruments, which place has which tune, and the player. It is all made in code when a tune is needed, in a worker, which takes about a second. Everything is in C major or A minor, to go with the chimes of the apex markers.
- `dist/js/replay.js` tapes a lap, drives a tape again and plays back a saved lap. `dist/js/online.js` talks to the leaderboard server and holds its address. `dist/js/challenge.js` writes and reads challenge links.
- `dist/js/install.js` has the install button, fills the screen in the app on a computer and starts `dist/sw.js`, the service worker that keeps a copy for offline play. With a connection the game always comes from the site. `sw.js` lists every file the game loads, so add new ones there: `test.mjs` fails if one is missing. The worker only starts over https. To try it locally, serve `dist/` over https. `dist/manifest.webmanifest` has the name and icons of the app.
- `dist/js/lobby.js` has the limits and settings of a room, `dist/js/race.js` the cars in one and how they bump, and `dist/js/party.js` the connection to it.
- `server/src/index.js` is the leaderboard server. Its tables are in `server/migrations`.
- `dist/index.html` and `dist/style.css` define the interface.

## Credits

Starter Kit Racing © 2023 Kenney and © 2026 mrdoob, MIT. Game assets by Kenney, CC0. See `dist/LICENSE.txt`. Three.js r188 and its loaders are bundled under MIT, see `dist/lib/three-LICENSE.txt`.


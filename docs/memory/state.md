# State

## Completed

- **Accounts** (owner, 2027-01-02), released to `main` the same day: sign-in with Google and Discord, reserved names, and medals, cars and laps in the account. The server is live as version `3c37bdb9`. See README, Accounts. The owner signed in with both, on a computer and a phone, and the account on the server was checked against their times. Not tried: an iPhone home screen app.
- The menus, logo, car packs, app and challenge cards reached `main` earlier that day. Check `git log --oneline origin/main..origin/dev` for the current gap.
- Shared instructions and memory are on both branches. Start both agents on `dev`.
- All five Node suites passed at `036821f` with cached pictures. See the verification gap below.

## In progress

- **Pack cars that look like the real ones** (owner asked, 2027-01-02). Pushed to `dev` in `1e14122`. The fixes for lamps and wheels below (`classics.js`, `bodywork.js`, `cars.js`, `Vehicle.js`) are not committed yet. All twelve are redrawn in `classics.js` with the tools in `bodywork.js`, and `cars.js` keeps the Toy Box and the parts. `sw.js` and `links/build.mjs` list the two new files, and `AREA` in `links/src/card.js` is taller. Looks only, so `RULES` and `TONGUE` stay. All five suites pass, with fresh pictures. Checked in headless Chrome at desktop and phone sizes: title, Cars page, a race and challenge pictures. After the owner's feedback the lamps no longer look like eyes, and no tyre comes through a body: all 12 cars with all 7 wheel sets were measured at full lock, in launches, braking and jumps. For that `Vehicle.js` leans these cars less than the toys. Not tried: a real phone, a slow machine, several of the new cars in one room. Next: the owner looks at each car. To release, deploy `links/` for the previews as well as publishing the game. The server needs nothing for this.
- **Steadier cars and ping in multiplayer** (owner asked, 2027-01-02). On `dev`, not committed or deployed. Messages now carry the keys held and the state of the engine and boost, and `Rival` in `race.js` drives the other cars on through `Racer` instead of extending their movement. `TONGUE` went up, so old and new games cannot share a room. All five suites pass. In headless Chrome against three bot drivers with delays of 20, 100 and 200 ms, the corrections in the worst 5% of messages went from 0.12, 0.62 and 1.31 car lengths to 0.05, 0.23 and 0.35. The owner tried those bots: 20 ms was fine, the other two felt weird. Those delays were one way, so they equal pings of about 200 and 400. They then asked for ping, which is in too: in the room's list, in the corner of a race, and on the name of whoever is slow (README, Rooms). Checked in headless Chrome at desktop and phone sizes. Not tried: real players over the internet, a real phone. Next: the owner races bots with pings of 40, 100 and 200 locally. To release, deploy `server/` and publish `main` and `dev` close together, because both use the same server and the older game is told to reload. An idea after that: 30 messages a second.

- **Phones turning upright between room races** (player feedback, 2027-01-02). Fixed on `dev` in `0b1af0b`. `raceUp` in `main.js` closed the scores with `hide()`, which left full screen. Now it stays, and a phone that could not fill the screen turns at the first touch before the green light. All five suites pass, and two emulated phones in Chrome stayed full screen into the second race. Not tried: a real Android phone. Next: the owner tries a series of two or more maps on `/dev/`.
- **Less work for slow machines** (owner asked, 2027-01-02). On `dev`. Floors, walls and the flat track are drawn last, the bits on the slow strip are split by area, shapes share their corners (`compact` in `shapes.js`), and the maps have their `splits` written down in `maps.js`. On integrated Radeon graphics at 1080p, racing went from 96 to 130 fps and the title screen from 46 to 65. Before and after pictures of all rooms match but for stray edge pixels, at desktop and phone sizes. All five suites pass, with fresh pictures. Not tried: a real phone or an old laptop. Next: the owner tries it on `/dev/`, on a phone too.
- **Install as an app**, pushed to `dev` in `607c54a` and `eed525e`. Manifest, icons, `dist/sw.js`, `dist/js/install.js` and a button on the title screen. On a computer the app fills the screen from the first click (`filler` in `install.js`), with a switch in Settings. `sw.js` always asks the site for updates, and the title screen has an Exit button in the app on a computer (`cf1ec8d`). In headless Chrome over https it counts as installable, starts offline and keeps `/dev/` apart. Not tried: a real install, and any iPhone, Mac or Firefox. Next: install from `/dev/` on a computer and a phone.

## Open issues

- **Daily pictures** — Rebuilt and tested on Windows on 2027-01-02, with the changes above. A daily JPEG with custom parts and two fixed maps were looked at with the new cars and are fine. They still need deploying. See README, Challenge links.
- **Google brand check** — The console says the app requires verification. That only decides whether Google shows the name of the game. Anyone can sign in, because the game asks for no sensitive scopes. The first try failed on the home page, the privacy page and the domain. The title screen now links to `privacy.html`, the page says what becomes of Google's data, and `index.html` has a plain description for readers without JavaScript. The owner verified the domain, and of the second try only "home page unresponsive" was left. The likely cause was the trip to the old address on every first visit, which is gone now. Next: the owner asks Google again. If it still fails, this was not the cause.
- **Offline HTML** — `Apex-Drifters.html` dates from 2026-12-29. Regenerate before distributing it (README, Development).
- **Server** — Replay verification is off in the repo. Cross-browser timing beyond Chrome and the free room message quota remain unconfirmed (README, Leaderboards and Rooms).

## Awaiting owner feedback

- The themed days (`c53cbb5`, on `dev`): a set piece for each of the 35 daily names.
- Keep *Late Apex* on `origin/experimental_music` until the owner approves integration. Feedback on the in-game jungle music is separate.
- Pack thresholds and gold hats, handling on the five maps added after Attic, and whether surfaces should ever affect handling. Keep current behaviour meanwhile.

## Planned, when authorised

- Before merging to `main`, confirm which Cloudflare versions are live. Deploy missing changes in order, `server/` for room cars then `links/` for previews. A Pages push does neither. Older services may show fallback cars.
- Retire `dist/previews/challenge-*.jpg` only after confirming the live Worker redirects legacy `/c/` links.

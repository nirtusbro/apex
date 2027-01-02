# State

## Completed on `dev`

- Since `origin/main` as of 2027-01-02: menu and logo update, Saira titles, iPhone zoom fix, car packs, headlights and illustrated daily challenge cards. Check `git log --oneline origin/main..HEAD` for the current gap.
- Shared instructions and memory are tracked on `dev` starting at `036821f`. They are absent from the current `origin/main` tree. Start both agents on `dev`.
- All five Node suites passed at `036821f` with cached pictures. See the verification gap below.

## In progress

- **Accounts, first step** (owner asked, 2027-01-02). Optional sign-in with Google and Discord, linked browsers, reserved names, sign out and delete. On `dev`. The server with it, and its migration, went live on 2027-01-02 as version `575b9c70`. The live game on `main` has no buttons yet. See README, Accounts. Files: `server/migrations/0004_accounts.sql`, `server/src/accounts.js`, `dist/js/account.js`, `dist/privacy.html` and `main.js`. All five suites pass. With Google played by a stand-in, two separate Chrome profiles at desktop and phone size became the same driver on Cloudflare's local runtime. On the live server both secrets are accepted, Google knows all three redirects, and the boards came through the migration unchanged. Not tried: a whole sign-in with the real Google or Discord, any phone, an iPhone home screen app. Next: the owner tries both on `/dev/`. The privacy page that Google links to is only there once this is on `main`. The owner signed in on `/dev/` and it worked. The popup for players with times is on `dev` in `3fecfdc`.
- **Accounts, second step: medals, cars and laps in the account** (owner, 2027-01-02). On `dev`. The server with it, and its migration, went live on 2027-01-02 as version `3c37bdb9`. Files: `dist/js/progress.js`, `sync` in `main.js`, `keepProgress` in `server/src/accounts.js` and `server/migrations/0005_progress.sql`. All five suites pass, and two Chrome profiles on Cloudflare's local runtime came to the same medals, car and clock. Not tried: real devices. Next: the owner tries it on `/dev/` with a phone and a computer. Then `main`.

- **Phones turning upright between room races** (player feedback, 2027-01-02). Fixed on `dev` in `0b1af0b`. `raceUp` in `main.js` closed the scores with `hide()`, which left full screen. Now it stays, and a phone that could not fill the screen turns at the first touch before the green light. All five suites pass, and two emulated phones in Chrome stayed full screen into the second race. Not tried: a real Android phone. Next: the owner tries a series of two or more maps on `/dev/`.
- **Less work for slow machines** (owner asked, 2027-01-02). On `dev`. Floors, walls and the flat track are drawn last, the bits on the slow strip are split by area, shapes share their corners (`compact` in `shapes.js`), and the maps have their `splits` written down in `maps.js`. On integrated Radeon graphics at 1080p, racing went from 96 to 130 fps and the title screen from 46 to 65. Before and after pictures of all rooms match but for stray edge pixels, at desktop and phone sizes. All five suites pass, with fresh pictures. Not tried: a real phone or an old laptop. Next: the owner tries it on `/dev/`, on a phone too.
- **Install as an app**, pushed to `dev` in `607c54a` and `eed525e`. Manifest, icons, `dist/sw.js`, `dist/js/install.js` and a button on the title screen. On a computer the app fills the screen from the first click (`filler` in `install.js`), with a switch in Settings. `sw.js` always asks the site for updates, and the title screen has an Exit button in the app on a computer (`cf1ec8d`). In headless Chrome over https it counts as installable, starts offline and keeps `/dev/` apart. Not tried: a real install, and any iPhone, Mac or Firefox. Next: install from `/dev/` on a computer and a phone.

## Open issues

- **Daily pictures** — Rebuilt and tested on Windows on 2027-01-02, with the changes above. Before release, look at a daily JPEG with custom parts and a fixed map. See README, Challenge links.
- **Offline HTML** — `Apex-Drifters.html` dates from 2026-12-29. Regenerate before distributing it (README, Development).
- **Server** — Replay verification is off in the repo. Cross-browser timing beyond Chrome and the free room message quota remain unconfirmed (README, Leaderboards and Rooms).

## Awaiting owner feedback

- The themed days (`c53cbb5`, on `dev`): a set piece for each of the 35 daily names.
- Keep *Late Apex* on `origin/experimental_music` until the owner approves integration. Feedback on the in-game jungle music is separate.
- Pack thresholds and gold hats, handling on the five maps added after Attic, and whether surfaces should ever affect handling. Keep current behaviour meanwhile.

## Planned, when authorised

- Before merging to `main`, confirm which Cloudflare versions are live. Deploy missing changes in order, `server/` for room cars then `links/` for previews. A Pages push does neither. Older services may show fallback cars.
- Retire `dist/previews/challenge-*.jpg` only after confirming the live Worker redirects legacy `/c/` links. After 30 June 2027 retire the saved-lap migration (README, The move to apexdrifters.io).

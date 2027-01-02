# Decisions

Choices that stand, with the reason. When one is replaced, rewrite it. "Owner" means they asked for it or chose it; "agent" means an agent chose it and the owner has not confirmed it.

## Product

- **Skill decides the lap, with no steering assist** (owner, 2026-12-28). The first version steered itself along a rail, and the owner found it dull. The game keeps free sliding physics and the overhead view, close to mrdoob's Starter-Kit-Racing, which they enjoyed. Judge a new mechanic by whether doing it well saves time.
- **Toy cars around the house** (owner, 2026-12-28). Each day is a different household place, built from real objects at toy scale. This replaced outdoor truck circuits.
- **Each day gets its character from its name** (owner, 2027-01-02). They loved the teddy beside Teddy Bear Bend, find the daily driving fine as it is, and want more character. So the thing a day is named after stands beside its track, and the track generator stays as it was. The set pieces for the 35 names are an agent's choice (`STARS` in `props.js`).
- **The scenery and garage are cosmetic** (agent). Changing the room or unlocking a car must keep laps comparable. Use fictional names and no real badges.
- **More than a daily game** (owner, 2026-12-28). Maps are named after rooms, and each needs its own driving idea, not only a new look. The old practice track stayed as Attic because the owner had been playing it. Never drop a map or its saved laps without asking.
- **Cars have their own section, with parts, hats and packs opened by medals** (owner, 2027-01-01). Packs give medals a purpose. New cars should recall real ones that car people love.
- **Pack cars should look like the real car** (owner, 2027-01-02). The first versions were too loose, and only the Petit came close. The twelve cars stay the same ones. Agent choices: real proportions in metres, a smaller clockwork key, liveries with made-up names, and the four Toy Box cars left as plain toys.
- **Pack thresholds and map hats** (agent, 2027-01-01). The current rewards in README, Play, are provisional.
- **Daily challenge pictures show the player's customised car** (owner, 2027-01-02). Keep the illustrated toy track style the owner liked. Leave the car out of the background art so the preview can show the actual paint and parts sent in the link.
- **Medal times come from strong players, not from the bot alone.** `quick` in `maps.js` is taken from the leaderboards. Daily tracks scale the bot's time. The bot is slower than good players.

## Interface

- **"Timing screen" look** (owner, 2026-12-29), chosen over "Toy box". The toy theme belongs to the 3D world; the interface should read as real race timing gear: thin lines, small radii, narrow racing type, one racing red.
- **Bare HUD while racing** (owner, 2026-12-29). Boxed overlays distracted from driving. Use plain text in the corners and keep extra detail in menus and results.
- **Menus are "today's game, tidied"** (owner, 2027-01-01). They keep the room picture, the skewed titles and the diagonal red and white stripe. Full pages show the same picture through 80% dark glass with a light blur. Every map overview shows who is first and the player's own place. New menus follow `show`, `page` and `trackPage` in `main.js`.
- **Keep navigation compact** (owner, 2027-01-01). Cars joined Daily, Maps and Multiplayer as the garage grew.
- **Logo: 7BD "Full Drift"** (owner, 2027-01-01). The A is two lanes, and the D is two red lanes that sweep back under it. They wanted it minimal, with drift in it. Files are in `brand-exploration/full-drift-final/`. The fine lines close up at favicon size, so small icons use the simplified version.
- **Saira ExtraBold for race names and titles** (owner, 2027-01-01), replacing Impact. The game uses Saira Semi Condensed at 800 and Saira Condensed at 800 where space is tight.
- **Installing is offered discreetly on the title screen** (owner, 2027-01-02), for those who play in a browser. An icon without words in the header is an agent's choice.
- **The installed app is full screen on a computer by default** (owner, 2027-01-02). It has an Exit button on the title screen, because full screen hides the one of the window (owner). The switch in Settings, and holding Esc to leave, are an agent's choice.

- **Accounts are optional** (owner, 2027-01-02). A nickname per browser was no longer enough. Anyone can still play without one, and signing in is with Google or Discord only. Everyone without an account is asked once in a popup, because the owner did not find it under Driver, and then missed it on a phone. Passwords were left out because of resets, leaks and stored emails, and emailed codes because Cloudflare asks for its paid plan.

## Technical

- **The home page never leaves for another address by itself** (owner, 2027-01-02). The trip that fetched saved laps from the old address was removed. It is the likely reason that Google took the home page for one that does not work. Four early players with six laps between them had set no best lap since the move.
- **Progress of two devices is put together, never chosen between** (owner agreed, 2027-01-02). Medals, unlocks and laps add up, and for the car the last change counts. Settings stay with the device. That another account starts clean on a shared browser is an agent's choice.
- **Taken names never refuse a lap** (agent, 2027-01-02). The guest gets a number behind the name instead, because games from before accounts would read a refusal as something else. Names go to whoever signs in with them first.
- **Signing in comes back to the game's own page,** not to the Worker (agent, 2027-01-02). It needs no cookies, and players see apexdrifters.io at Google.
- **The service worker goes to the network first** (agent, 2027-01-02). The copy is only for playing offline, because an old game would disagree with the leaderboards about `RULES`.
- **Laps are taped inputs, replayed through the same `physics.js`.** The server can then time a lap itself instead of trusting the browser. The cost is strict determinism and `RULES`.
- **Generate models, music and effects in code where possible.** This keeps downloads small. Daily challenge art is an exception confined to `links/`.
- **Each browser drives its own car in multiplayer.** The server relays positions and referees to keep costs down. It relies on browsers for results.
- **Other cars are driven on with the keys last held** (agent, 2027-01-02), through the same `Racer` as the player's own. In a simulation this cut the worst errors by about two thirds, where twice as many messages gained far less once some arrived late, and would use up the free plan twice as fast.
- **Ping is for everyone in the room's list, but only for slow drivers on the track** (agent, 2027-01-02). The owner asked for ping, and wants a bare HUD while racing. From 120 ms is a guess.
- **Challenge links carry all their data and live on a separate site,** because a static page shows the same preview for every link.
- **One GitHub Pages site holds both branches.** The workflow packages both from source on each publish so updating one keeps the other available.

# Decisions

Choices that stand, with the reason. When one is replaced, rewrite it. "Owner" means they asked for it or chose it; "agent" means an agent chose it and the owner has not confirmed it.

## Product

- **Skill decides the lap, with no steering assist** (owner, 2026-12-28). The first version steered itself along a rail, and the owner found it dull. The game keeps free sliding physics and the overhead view, close to mrdoob's Starter-Kit-Racing, which they enjoyed. Judge a new mechanic by whether doing it well saves time.
- **Toy cars around the house** (owner, 2026-12-28). Each day is a different household place, built from real objects at toy scale. This replaced outdoor truck circuits.
- **Places change looks only** (agent). It protects the handling and keeps laps comparable.
- **More than a daily game** (owner, 2026-12-28). Maps are named after rooms, and each needs its own driving idea, not only a new look. The old practice track stayed as Attic because the owner had been playing it. Never drop a map or its saved laps without asking.
- **Cars have their own section, with parts, hats and packs opened by medals** (owner, 2027-01-01). Packs give medals a purpose. New cars should recall real ones that car people love.
- **Made-up car names, no real badges, and the same handling for all cars** (agent, 2027-01-01). So are the pack thresholds and the hat for gold on each map.
- **Medal times come from strong players, not from the bot alone.** `quick` in `maps.js` is taken from the leaderboards. Daily tracks scale the bot's time. The bot is slower than good players.

## Interface

- **"Timing screen" look** (owner, 2026-12-29), chosen over "Toy box". The toy theme belongs to the 3D world; the interface should read as real race timing gear: thin lines, small radii, narrow racing type, one racing red.
- **Bare HUD while racing** (owner, 2026-12-29). Plain text in the corners, no boxes, nothing over the track that is not needed right then. Boxes and detail belong in menus and results.
- **Menus are "today's game, tidied"** (owner, 2027-01-01). They keep the room picture, the skewed titles and the diagonal red and white stripe. Full pages show the same picture through 80% dark glass with a light blur. Every map overview shows who is first and the player's own place. New menus follow `show`, `page` and `trackPage` in `main.js`.
- **Few sections** (owner, 2027-01-01). Five became Daily, Maps and Multiplayer; Cars was added the same day at the owner's request.
- **Logo: 7BD "Full Drift"** (owner, 2027-01-01). The A is two lanes, and the D is two red lanes that sweep back under it. They wanted it minimal, with drift in it. Files are in `brand-exploration/full-drift-final/`. The fine lines close up at favicon size, so small icons use the simplified version.
- **Saira for race names and titles** (owner, 2027-01-01), replacing Impact, with Saira Condensed where space is tight.

## Technical

- **Laps are taped inputs, replayed through the same `physics.js`.** The server can then time a lap itself instead of trusting the browser. The cost is strict determinism and `RULES`.
- **Everything is made in code where possible:** models, music and sounds. Few files to load, and nothing to license.
- **Each browser drives its own car in multiplayer.** The server relays positions and referees. Simple and cheap enough for the free plan; results are the browsers' word.
- **Challenge links carry all their data and live on a separate site,** because a static page shows the same preview for every link.
- **One GitHub Pages site holds both branches,** with `dev` under `/dev/`, because a repository has only one Pages site.

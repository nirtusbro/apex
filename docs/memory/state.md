# State

## Completed on `dev`

- Since `origin/main` as of 2027-01-02: menu and logo update, Saira titles, iPhone zoom fix, car packs, headlights and illustrated daily challenge cards. Check `git log --oneline origin/main..HEAD` for the current gap.
- Shared instructions and memory are tracked on `dev` starting at `036821f`. They are absent from the current `origin/main` tree. Start both agents on `dev`.
- All five Node suites passed at `036821f` with cached pictures. See the verification gap below.

## In progress

- **Themed days**, local on `dev`, not committed. Every daily track has the thing it is named after beside the grid and around the lap (`STARS` in `props.js`, placed in `world.js`, checked in `test.mjs`). Looks only: no change to tracks, `RULES` or the server. Checked in a browser for all 35 names. Next: the owner's verdict, then commit.

## Open issues

- **Daily pictures** — The local `links/public/cards/stamp.txt` did not match the build inputs. The isolated rebuild failed at Chrome startup. Before release, run `node links/build.mjs` then `node links/test.mjs` on Windows with Chrome working. Check a daily JPEG with custom parts and a fixed map. See README, Challenge links.
- **Offline HTML** — `Apex-Drifters.html` dates from 2026-12-29. Regenerate before distributing it (README, Development).
- **Server** — Replay verification is off in the repo. Cross-browser timing beyond Chrome and the free room message quota remain unconfirmed (README, Leaderboards and Rooms).

## Awaiting owner feedback

- Keep *Late Apex* on `origin/experimental_music` until the owner approves integration. Feedback on the in-game jungle music is separate.
- Pack thresholds and gold hats, handling on the five maps added after Attic, and whether surfaces should ever affect handling. Keep current behaviour meanwhile.

## Planned, when authorised

- Before merging to `main`, confirm which Cloudflare versions are live. Deploy missing changes in order, `server/` for room cars then `links/` for previews. A Pages push does neither. Older services may show fallback cars.
- Retire `dist/previews/challenge-*.jpg` only after confirming the live Worker redirects legacy `/c/` links. After 30 June 2027 retire the saved-lap migration (README, The move to apexdrifters.io).

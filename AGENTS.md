# Apex Drifters: shared agent instructions

Canonical instructions for every coding agent (Claude Code, Codex, others). `CLAUDE.md` imports this file.
Loaded in every session, so keep it short: detail belongs in the files below.

## Shared memory

| File | Holds | Read |
| --- | --- | --- |
| `docs/memory/state.md` | Status, active and unfinished work, known issues, next steps | **At the start of every session** |
| `docs/memory/decisions.md` | Choices that stand, and why | Before changing design, handling, architecture or product scope |
| `docs/memory/lessons.md` | Owner preferences, rejected approaches, traps | Before UI, audio, driving, testing or deploy work |
| `README.md` | How the game behaves, hosting, server, rooms, challenge links, what each module does | The section for the area you touch |

Every agent must:

1. Read `state.md` at the beginning of a session, then check it against `git status` and `git log`. Git and the code win over the notes.
2. Consult `decisions.md` and `lessons.md` when the task touches what they cover.
3. Update shared memory after a meaningful change or discovery, in the same piece of work. Skip it for trivial edits.
4. Record important feedback from the owner and approaches they turned down, with the reason if they gave one. Mark your own unconfirmed choices as such.
5. Keep entries accurate, concise and non-redundant. One fact lives in one file; link to it instead of copying. Behaviour and module docs go in `README.md`, not here.
6. Remove or consolidate what is outdated. Rewrite entries in place: no activity log, git has the history.
7. Before stopping with work unfinished, leave enough in `state.md` for another agent to continue alone: the goal, what is done, what is left, the files and branch, and anything that failed.

This repository is public. Never put secrets, personal details or private links in these files. Knowledge both agents need goes here, not in one agent's private memory.

## Project

A browser racing game with wind-up toy cars: a daily time trial, six fixed maps, car packs and live multiplayer. Live at https://apexdrifters.io/. Formerly "Apex Daily".

- `dist/` is the game's **source**, not build output: plain ES modules, Three.js in `dist/lib/`, no build step.
- `server/` is a Cloudflare Worker with D1 (leaderboards) and Durable Objects (rooms).
- `links/` is a Cloudflare Pages site for challenge links and their preview pictures.
- `move/` is a page on the old address that hands over saved laps.
- `brand-exploration/` has logo studies; the chosen one is in `full-drift-final/`.

`server/` and `links/` import files from `dist/js/` directly, so those shared files must run without a browser.

## Constraints

- **Driving model:** `physics.js` is fixed-step and must stay repeatable, because tapes, ghosts, medals and the server depend on it. If its results change, raise `RULES` in `replay.js`. `test.mjs` fails until you do.
- **Room messages or `race.js` changed:** raise `TONGUE` in `lobby.js`.
- **Map changed:** give it a new `seed` and update `pace` and `quick` in `maps.js`. This wipes its board and saved laps, so ask the owner first.
- **Saved data:** never rename `apex.` storage keys, Cloudflare project names or old addresses. Players' laps and links depend on them.
- **Cars, parts and places are looks only.** They never affect handling. Names are made up, with no real badges.
- Keep the game working offline and without the server.

## Workflow

- Work on `dev`. A push to `dev` publishes https://apexdrifters.io/dev/ and a push to `main` publishes the live game. Commit, push and deploy only when the owner asks.
- `server/` and `links/` are deployed by hand (`npm run deploy` in each). When shared files change, deploy the server **before** publishing the game. Details are in the README.
- Match the surrounding code: compact plain JavaScript, comments that explain why, no new runtime dependencies or asset files where code can make the thing.
- Write interface text and docs in short, plain sentences. Update `README.md` when behaviour changes.

## Running and testing

Needs Node 22.17 or newer. No `npm install` is needed for the tests.

- Serve the game: `python -m http.server 8080 --directory dist`, with `npm run dev` in `server/` for a local leaderboard on port 8787.
- **Mute the game in every browser test** unless sound is what you are testing. How: `lessons.md`, Testing.

| Suite | Covers |
| --- | --- |
| `node test.mjs` | Tracks, maps, driving, medals, garage, tapes |
| `node test-flow.mjs` | Race flow, menus, controls, leaderboards, in a simulated DOM |
| `node server/test.mjs` | Leaderboard server |
| `node server/test-rooms.mjs` | Multiplayer rooms and bumps |
| `node links/test.mjs` | Challenge links and pictures |

They are independent, so run all five at once (Bash). Rerun a failing one alone to see its output:

```sh
for t in test.mjs test-flow.mjs server/test.mjs server/test-rooms.mjs links/test.mjs; do
  (node $t >/dev/null 2>&1 && echo "ok $t" || echo "FAIL $t") &
done; wait
```

None of them renders WebGL, so check visual changes in a real browser, at phone size too.

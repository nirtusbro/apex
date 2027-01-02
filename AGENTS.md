# Apex Drifters

Shared instructions for Codex and Claude Code. `CLAUDE.md` imports this file.

## Every session

1. Read `docs/memory/state.md` first. Check `git status -sb` and `git log -5 --oneline --decorate`. Inspect relevant diffs, including uncommitted work, before continuing. Preserve other edits.
2. Before significant changes, read the relevant sections of `docs/memory/decisions.md` and `docs/memory/lessons.md`. Check the matching `README.md` section for behaviour, modules and commands.
3. Shared docs are canonical. Native memories may supplement them. Current code and Git settle implementation facts. Keep owner intent separate from what has shipped. Flag unresolved conflicts.

## Before handing off

After meaningful work or a discovery, update only the affected sections in the same change. Skip trivial edits. Rewrite stale entries in place, link instead of duplicating, and leave history to Git.

- `state.md` — distinguish completed work, work in progress, plans and open issues. For unfinished work give the branch, goal, files, progress, checks run or skipped, failures or blockers and next step. Clear resolved items. Distinguish local changes, commits and confirmed deployments.
- `decisions.md` — durable choices, who made them and why. Mark unconfirmed agent choices.
- `lessons.md` — owner preferences, rejected approaches and their reasons when known, technical traps and fixes.
- `README.md` — update when behaviour or development procedures change.

This repo is public. Keep secrets, private links, personal details and unrelated context out. Never leave a handoff only in private memory.

## Project rules

- Work on `dev`. Commit, push or deploy only when the owner asks. Either branch push triggers Pages for both `main` (live) and `dev` (`/dev/`). Both use live services and share browser storage.
- `dist/` is source. Use compact plain ES modules, short plain copy, and comments explaining why. Avoid new dependencies and assets where code suffices. Keep offline play working.
- Keep shared `dist/js/` imports of the Worker (`server/`) and challenge handler (`links/src/index.js`) browser-independent. For shared changes deploy affected services manually before publishing the game, server first. See README.
- Keep fixed-step driving deterministic. If results change, raise `RULES` in `dist/js/replay.js` and review the pinned lap in `test.mjs`. For room message or `race.js` changes, raise `TONGUE` in `dist/js/lobby.js`.
- Ask before changing or dropping a map. Changing the seed invalidates saved laps and starts a new board. Update `seed`, `pace` and `quick` in `dist/js/maps.js`.
- Preserve `apex.` storage keys, Cloudflare project names and legacy addresses. Cars, parts and places are cosmetic. Use fictional names and no real badges.

## Checks

Run the five independent Node suites in parallel (README, Development). Check for skipped picture tests. For visual changes also check WebGL in a real browser at desktop and phone sizes. **Mute every browser test** unless testing sound. See `docs/memory/lessons.md`, Testing.

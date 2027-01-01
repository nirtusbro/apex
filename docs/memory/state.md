# State

What is true now. Rewrite in place and delete what is done. Last checked 2027-01-02; all five test suites passed.

## Status

- `dev` is ahead of `main` and not yet released to the live game: tidied menus, the new logo and Saira titles, the iPhone zoom fix, and car packs. See `git log origin/main..origin/dev`.
- No feature is half-built in the code.

## Active work

None.

## Before releasing `dev` to `main`

- Car packs changed code the server and the links site share. Deploy `server/` first, then `links/`, then merge. Whether either has been deployed since the change is **not known**: ask the owner. Until then, rooms and previews show a fallback car in place of a new one.

## Waiting for the owner's verdict

- **Late Apex**, the original soundtrack, on branch `origin/experimental_music`. Do not integrate it before they approve.
- The jungle music now in the game.
- Car packs: thresholds of 6, 12 and 18 medals, and a hat for gold on each map.
- How the first five new maps drive, and the handling in general.
- Whether surfaces should ever drive differently. For now they do not.

## Known issues

- `Apex-Drifters.html`, the offline build, dates from 2026-12-29 and lacks everything since. Rebuild it with `bundle.mjs`; the steps are in the README.
- `VERIFY` is `"off"` in `server/wrangler.jsonc`, so the server takes lap times on trust. Turning it on needs the Workers paid plan.
- Replaying tapes on the server has only been tried with laps from Chrome. Other browsers may differ in the last digit.
- It is unconfirmed that Cloudflare counts 20 room messages as one request on the free plan. The README has the sums.

## Later

- After 30 June 2027: remove `move/`, `dist/js/move.js` and its import in `main.js`.
- Once the server has been redeployed: `dist/previews/challenge-*.jpg` can go.

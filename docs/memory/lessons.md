# Lessons

Non-obvious things: what the owner prefers, what was turned down, and traps. Decisions and their reasons are in `decisions.md`.

## Owner preferences

- **Braking is minor.** Corners are taken by drifting. Drift gets the big, easy spot in controls, hints and tutorials. Brake must exist, but small and out of the way. Do not build features around it.
- **Music is jungle with PS1 Gran Turismo vibes:** fast chopped breaks, deep bass, wide pads, jazzy electric piano, slightly crunchy drums.
- **Redesigns should be modest.** The brief for the menus was decluttering, "nothing too radical".

## Turned down, do not bring back

- Cartoonish interface: sticker outlines, thick borders, hard shadows, rounded or bubbly type.
- Boxes around the racing HUD: "too much distractions in the game itself".
- Menus with white cards, plain white pages, all-black panels, big coloured panels or a heavily blurred background. Dropping the diagonal stripe was turned down too.
- Toy-like music: funk, easy swing, music box, toy sounds.
- Removed from the game, reason not recorded: the medal ghost car (only the player's own best lap races them) and camera shake on boost.

## Testing

- **Mute the game** in any browser, unless the work is about sound (owner's rule).
  - Browser launched for the test: start it with `--mute-audio`.
  - Browser already open: set `localStorage['apex.muted']` to `'true'` on the game's origin and reload. Note the old value first and restore it after, or remove the key if there was none.
  - Any `apex.` key makes the game treat the visitor as returning. To test a first visit, use `--mute-audio` instead.
- A hidden window does not drive, so test multiplayer with two visible windows side by side.

## Traps

- **`/dev/` is not a sandbox.** It shares its origin with the live game, so it uses the same saved data, and it talks to the live server, so laps land on the real leaderboards. Only a copy on localhost uses a local server.
- **iPhones zoom in on two quick touches** and the player cannot zoom out. `touch-action` and cancelling pointer events are not enough: the `touchstart` itself must be cancelled (`noZoom` in `main.js`), which also takes away the click.
- **Music must stay in C major or A minor,** to fit the chimes of the apex markers.
- **Agents cannot hear the music.** The owner's ear decides, so ask which section a comment is about.
- **A Pages deploy can fail right after the upload,** because GitHub may not list the artifact yet. Re-run only the `deploy` job.

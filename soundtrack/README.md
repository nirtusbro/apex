# Late Apex

The Apex Drifters theme. 168 BPM, 208 bars, 4:57, loops without a seam. Not in the game yet.

| File in `out/` | What it is for |
| --- | --- |
| `late-apex.wav` | The master, 24 bit, 44.1 kHz. Not in git because it is 79 MB. |
| `late-apex.ogg` | For the browser. Opus, 4.8 MB, and it loops as cleanly as the master. |
| `late-apex.mp3` | For listening and sharing. An mp3 cannot loop without a small gap. |
| `late-apex.mid` | The notes, for a sequencer. |

Everything is written and synthesized here. There are no samples, so there is nothing to license.

## Changing it

- `score.mjs` is the composition: chords, melodies, bass lines, drum chops and the form. `node score.mjs` checks it and lists long notes that rub against the harmony.
- `drums.mjs` and `instruments.mjs` are the players.
- `mix.mjs` is the desk. `DESK` has the levels and `RIDES` the changes by section.

```
node render.mjs            play every part, mix, write the wav (about 30 s)
node render.mjs mix        only mix again
node render.mjs lead bass  play those parts again, then mix
node encode.mjs            the ogg, with the encoder in Chrome
node midi.mjs              the midi file
powershell -ExecutionPolicy Bypass -File mp3.ps1
```

After changing `score.mjs`, use `node render.mjs` without a part, because several parts read the same line.

## The form

| Time | Part | |
| --- | --- | --- |
| 0:00 | Intro | Break from the first beat, the hook in glass |
| 0:11 | Theme | Rhodes |
| 0:34 | Conversation | Keys ask, guitar answers |
| 0:57 | Theme II | The lead takes it |
| 1:20 | Back straight | New key, Rhodes solo |
| 1:42 | Lift | The drums come apart |
| 1:54 | Sunlight | No drums, the hook at half speed, C major for the first time |
| 2:17 | Winding up | The drums creep back, and someone winds the key |
| 2:40 | Release | The theme over new chords |
| 3:02 | Side by side | Guitar, glass and lead trade fours |
| 3:25 | Slipstream | The hook through every key of the back straight |
| 3:48 | Last lap | Everyone, in two voices |
| 4:11 | Cool down | The bass has the tune |
| 4:34 | Start line | The hook, low and alone, and round again |

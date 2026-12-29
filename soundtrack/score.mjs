// LATE APEX - the Apex Drifters theme. This file is the composition: every chord, bass note, melody and drum chop.
// How it sounds is in instruments.mjs and drums.mjs, and how loud and how wet is in mix.mjs.
//
// 168 BPM, 208 bars, 4:57. Home is F lydian leaning on D minor. It never lands on C major until the middle of the piece,
// so that is where it feels like arriving. The apex chimes of the game climb a C pentatonic scale, and nearly every
// chord here takes those notes as colours.
//
// Notation: a bar is 16 steps. `note/length`, `-` is a rest, `~` in front slides into the note, `!1` to `!9` is how hard.
// Lines may cross bar lines, and every part is checked to come out at the right length.

export const BPM = 168, STEPS = 16;

// r is what the Rhodes plays and p what the pads play. The bass is written out on its own.
export const CHORDS = {
  Fmaj9:     {r: 'a3 c4 e4 g4',    p: 'f3 c4 g4 a4 e5'},
  Fmaj9s11:  {r: 'a3 b3 e4 g4',    p: 'f3 c4 g4 b4 e5'},
  Em9:       {r: 'g3 b3 d4 f#4',   p: 'e3 b3 f#4 g4 d5'},
  Em7:       {r: 'g3 b3 d4 e4',    p: 'e3 b3 g4 a4 d5'},
  E7alt:     {r: 'g#3 d4 g4 c5',   p: 'g#3 d4 g4 c5 e5'},
  E13:       {r: 'g#3 c#4 d4 f#4', p: 'g#3 d4 f#4 c#5 e5'},
  Am9:       {r: 'g3 b3 c4 e4',    p: 'e3 c4 g4 b4 e5'},
  Am11:      {r: 'g3 c4 d4 e4',    p: 'e3 c4 g4 d5 e5'},
  Am7:       {r: 'g3 c4 e4 g4',    p: 'e3 c4 g4 a4 e5'},
  A7alt:     {r: 'g3 c#4 f4 a#4',  p: 'g3 c#4 f4 a#4 f5'},
  Dm9:       {r: 'f3 a3 c4 e4',    p: 'f3 c4 f4 a4 e5'},
  Dm11:      {r: 'f3 c4 e4 g4',    p: 'f3 c4 g4 a4 e5'},
  D9sus:     {r: 'g3 c4 e4 a4',    p: 'a3 e4 g4 c5 e5'},
  D9:        {r: 'f#3 c4 e4 a4',   p: 'a3 e4 f#4 c5 e5'},
  G13sus:    {r: 'f3 a3 c4 e4',    p: 'f3 c4 g4 a4 e5'},
  G13b9:     {r: 'f3 g#3 b3 e4',   p: 'f3 b3 e4 g#4 e5'},
  Gm11:      {r: 'f3 a#3 c4 d4',   p: 'g3 d4 f4 a#4 c5'},
  C13sus:    {r: 'a#3 d4 f4 a4',   p: 'f3 a#3 g4 a4 d5'},
  Cmaj9:     {r: 'b3 d4 e4 g4',    p: 'e3 b3 g4 d5 e5'},
  Cm9:       {r: 'g3 a#3 d4 d#4',  p: 'g3 d4 d#4 a#4 d5'},
  Cm11:      {r: 'g3 a#3 d#4 f4',  p: 'g3 d#4 f4 a#4 d5'},
  Bbmaj9:    {r: 'a3 c4 d4 f4',    p: 'f3 d4 a4 c5 f5'},
  Bbmaj9s11: {r: 'f3 a3 d4 e4',    p: 'f3 d4 a4 c5 e5'},
  Ebmaj9s11: {r: 'g3 a#3 d4 f4',   p: 'g3 d4 f4 a4 d5'},
  Abmaj7s11: {r: 'g3 c4 d4 d#4',   p: 'g#3 d#4 g4 c5 d5'},
  Dbmaj9:    {r: 'f3 g#3 c4 d#4',  p: 'g#3 d#4 f4 c5 d#5'},
  F13sus:    {r: 'd#3 g3 a#3 d4',  p: 'd#3 a#3 g4 c5 d5'},
  Bm7:       {r: 'a3 d4 e4 f#4',   p: 'f#3 d4 a4 b4 e5'},
};

// ---- Harmony. `name:bars`. ----
const H = {
  intro: 'Fmaj9:2 Dm9:2 Bbmaj9s11:2 C13sus:2',
  // The theme. It floats down from F, and turns aside into E flat just when G should have resolved.
  A: 'Fmaj9:2 Em9:1 Am9:1 Dm11:2 G13sus:1 Ebmaj9s11:1  Fmaj9:2 Em9:1 A7alt:1 Dm9:2 Bbmaj9s11:1 C13sus:1',
  // After the middle the same tune starts over B flat, so its first four notes become 7, 9, 13 and sharp 11.
  A3: 'Bbmaj9s11:2 Em9:1 Am9:1 Dm11:2 G13sus:1 Abmaj7s11:1  Fmaj9:2 Em9:1 A7alt:1 Dm9:2 Bbmaj9s11:1 C13sus:1',
  A4: 'Fmaj9:2 Em9:1 Am9:1 Dm11:2 G13sus:1 Ebmaj9s11:1  Bbmaj9s11:2 Em9:1 A7alt:1 Dm9:2 Bbmaj9s11:1 C13sus:1',
  // C minor comes out of nowhere, and then the bass walks down in semitones: Bb A Ab G.
  B: 'Am11:2 D9sus:1 D9:1 Fmaj9s11:2 Em7:1 E7alt:1  Am11:2 Cm9:2 Bbmaj9:1 Am7:1 Abmaj7s11:1 G13b9:1',
  // The back straight: a brighter key, then the hook slides down by semitones: Db, Cm, Bm.
  C: 'Bbmaj9:2 Gm11:2 Ebmaj9s11:2 F13sus:2  Dbmaj9:2 Cm11:2 Bm7:1 E13:1 Am9:1 C13sus:1',
  lift: 'Fmaj9:2 Em7:2 Dm9:2 G13sus:2',
  // The middle. C major at last.
  M1: 'Cmaj9:4 Fmaj9s11:4 Dm11:4 Abmaj7s11:2 Bbmaj9:2',
  M2: 'Cmaj9:4 Em9:2 Am11:2 Dm9:2 Ebmaj9s11:2 G13sus:2 C13sus:2',
  D: 'Dm9:2 Bbmaj9s11:2 Fmaj9:2 Em7:1 A7alt:1  Dm9:2 Bbmaj9s11:2 Gm11:2 C13sus:2',
  outro: 'Fmaj9:2 Em9:1 Am9:1 Dm11:2 G13sus:1 Ebmaj9s11:1  Fmaj9:2 Dm9:2 Bbmaj9s11:2 C13sus:2',
};

// Replaces some bars (counted from 1) of a part that is a list of bars.
const vary = (bars, changes) => bars.map((bar, i) => changes[i + 1] ?? bar);
const rest = n => Array(n).fill('-/16');

// ---- The tune. ----
// The hook is a corner: two short steps in, a leap up to the apex, and a long exit. A C G E.
const HOOK = [
  'a4/3!6 c5/3!7 g5/6!9 e5/4!6', 'd5/3!6 e5/9!7 -/4', 'b4/3!6 d5/3!7 g5/6!8 f#5/4!6', 'e5/12!7 -/4',
  'a4/3!6 c5/3!7 g5/6!9 f5/4!6', 'e5/3!6 f5/3!7 a5/10!8', 'g5/6!7 e5/6!6 c5/4!6', 'd5/10!7 -/6',
  'a4/3!6 c5/3!7 g5/6!9 e5/4!7', 'g5/3!7 a5/3!8 c6/10!9', 'b5/6!8 g5/6!7 f#5/4!7', 'g5/3!7 f5/7!7 e5/2!5 c#5/4!6',
  'e5/3!6 f5/3!6 e5/10!7', 'c5/3!6 d5/3!6 a4/10!6', 'd5/6!6 e5/6!7 f5/4!7', 'g5/12!8 -/4'];
// The second voice of the last chorus.
const HOOK_LOW = [
  'f4/3 a4/3 e5/6 c5/4', 'a4/3 c5/9 -/4', 'g4/3 b4/3 d5/6 b4/4', 'c5/12 -/4', 'f4/3 a4/3 c5/6 c5/4', 'c5/3 c5/3 e5/10', 'e5/6 c5/6 a4/4', 'a#4/10 -/6',
  'f4/3 a4/3 e5/6 c5/4', 'e5/3 f5/3 a5/10', 'g5/6 e5/6 d5/4', 'c#5/3 a#4/7 a#4/2 g4/4', 'c5/3 d5/3 c5/10', 'a4/3 a4/3 f4/10', 'a4/6 c5/6 d5/4', 'd5/12 -/4'];

// B is a conversation. The keys ask in bars 1 and 2, the guitar answers in 3 and 4, and the rhythm of the hook closes it.
const ASK = [
  '-/2 e5/2!6 g5/2!7 a5/4!8 g5/2!5 e5/4!6', 'd5/2!5 e5/6!7 -/8', ...rest(2),
  '-/2 e5/2!6 g5/2!7 b5/4!8 a5/2!5 g5/4!6', 'e5/2!5 g5/6!7 -/8', ...rest(2),
  '-/2 e5/2!6 g5/2!7 a5/4!8 c6/2!7 b5/4!7', 'a5/2!6 g5/2!5 e5/8!6 -/4', '-/2 d5/2!6 d#5/2!6 g5/4!8 a#5/2!7 g5/4!6', 'f5/2!5 d#5/2!5 d5/8!6 -/4',
  'c5/3!6 d5/3!7 f5/6!8 a5/4!7', 'g5/3!6 e5/9!7 -/4', 'c5/3!6 d5/3!7 g5/6!8 d#5/4!6', 'd5/3!6 e5/13!7'];
const ANSWER = [
  ...rest(2), '-/4 g4/2!5 a4/2!6 c5/2!6 ~e5/4!8 d5/2!5', 'a4/2!6 f#4/2!5 ~e4/6!7 -/6',
  ...rest(2), '-/4 b4/2!5 d5/2!6 e5/2!6 ~g5/4!8 d5/2!5', 'c5/2!6 d5/2!5 g#4/8!7 -/4',
  '-/12 c4/1!4 d4/1!5 e4/2!6', '-/8 g4/2!5 a4/2!6 ~c5/4!6', '-/12 g4/2!5 a#4/2!5', '-/8 g4/2!5 a#4/2!6 ~c5/2!7 d5/2!6',
  'f4/16!5', 'e4/16!5', 'd#4/16!5', 'b3/8!5 e4/8!6'];

// The Rhodes solo on the back straight. It remembers the hook when the harmony starts sliding down.
const SOLO = [
  '-/2 d5/2!5 f5/2!6 a5/2!7 c6/2!8 a5/2!6 f5/2!5 d5/2!5', 'g5/3!7 f5/3!6 d5/4!6 -/6',
  '-/2 a#4/2!5 c5/2!5 d5/2!6 f5/3!7 g5/3!7 a#5/2!8', 'a5/2!7 g5/2!6 f5/2!5 d5/2!5 c5/4!6 -/4',
  'g5/3!6 f5/3!5 a5/6!8 g5/4!6', 'd5/2!5 f5/2!6 g5/2!6 a#5/2!7 a5/4!7 -/4',
  'c6/2!8 a#5/2!7 g5/2!6 d#5/2!5 f5/2!5 g5/2!6 d5/4!6', 'c5/2!5 d5/2!5 d#5/2!6 g5/6!7 -/4',
  'd#5/3!6 f5/3!7 c6/6!9 g#5/4!6', 'a#5/2!7 g#5/2!6 f5/2!5 d#5/6!6 -/4', 'd#5/3!6 f5/3!7 a#5/6!8 g5/4!6', 'f5/2!6 d#5/2!5 d5/2!5 a#4/6!6 -/4',
  'd5/3!6 e5/3!7 a5/6!9 f#5/4!6', 'g#5/2!7 f#5/2!6 d5/2!5 b4/2!5 c#5/8!6', 'c5/2!5 e5/2!6 g5/2!7 b5/2!8 c6/4!8 b5/4!7', 'a5/3!7 g5/3!6 f5/3!6 d5/7!6'];
// The back straight once more, now with the hook in every key it goes through.
const CHASE = [
  'd5/3!6 f5/3!7 c6/6!9 a5/4!6', 'g5/3!6 a5/9!7 -/4', 'a#4/3!6 d5/3!7 a5/6!8 f5/4!6', 'c5/3!6 d5/9!7 -/4',
  'g5/3!6 a#5/3!7 d6/6!9 a5/4!6', 'a#5/3!6 g5/9!7 -/4', 'd#5/3!6 g5/3!7 c6/6!8 a#5/4!6', 'g5/3!6 f5/3!6 d5/6!6 -/4',
  'd#5/3!6 f5/3!7 c6/6!9 g#5/4!6', 'f5/3!6 d#5/9!7 -/4', 'd#5/3!6 f5/3!7 a#5/6!8 g5/4!6', 'f5/3!6 d5/9!6 -/4',
  'd5/3!6 e5/3!7 a5/6!9 f#5/4!6', 'g#5/3!7 f#5/3!6 c#5/10!6', 'c5/3!6 e5/3!7 b5/6!8 g5/4!7', 'a5/3!7 g5/3!7 f5/3!6 d5/7!6'];
const CHASE_GUITAR = [
  '-/16', '-/6 f4/2!5 a4/2!6 c5/2!6 ~d5/4!7', '-/16', '-/6 g4/2!5 a#4/2!6 c5/2!6 ~d5/4!7', '-/16', '-/6 d5/2!6 a4/2!5 g4/2!5 f4/4!6', '-/16', '-/8 c5/2!6 a#4/2!5 g4/4!6',
  '-/16', '-/6 c5/2!6 g#4/2!5 f4/2!5 ~g4/4!6', '-/16', '-/6 a#4/2!6 g4/2!5 f4/2!5 d#4/4!6', 'f#4/8!5 a4/8!6', 'g#4/8!6 e4/8!5', '-/8 g4/2!5 b4/2!6 ~c5/4!7', '-/9 a4/2!5 a#4/2!6 d5/3!7'];

// Three players take four bars each, and then everyone lands together.
const TRADE = {
  guitar: ['a3/2!6 c4/1!5 d4/1!5 e4/2!7 g4/2!6 ~a4/4!8 g4/2!5 e4/2!5', 'd4/2!5 ~e4/4!7 c4/2!5 a3/4!6 -/4', '-/2 e4/2!5 g4/1!6 a4/1!6 ~c5/4!8 a4/2!6 g4/2!5 e4/2!5', 'f#4/3!6 a4/3!7 ~e5/6!8 -/4',
    ...rest(8), 'f4/3!6 a4/3!7 d5/6!7 c5/4!6', 'c5/3!6 g4/9!6 -/4', 'g4/3!6 c5/3!7 d5/6!7 c5/4!6', 'b4/3!6 b4/13!6'],
  glass: [...rest(4), 'b5/2!7 a5/2!6 g5/2!6 e5/2!5 b4/2!5 e5/2!6 g5/4!7', 'a5/3!6 b5/3!7 e6/4!8 d6/2!6 b5/4!6', 'g5/2!6 b5/2!7 d6/2!7 b5/2!6 a5/2!6 g5/2!5 e5/2!5 d5/2!5', 'c6/2!7 a#5/2!6 g#5/2!6 g5/2!6 f5/2!5 d5/2!5 c5/4!6', ...rest(8)],
  lead: [...rest(8), 'e5/8!6 g5/4!6 a5/4!7', 'c6/6!9 b5/2!6 a5/2!6 g5/2!6 e5/4!6', 'd#5/3!6 g5/3!7 d6/6!9 a#5/4!7', 'c6/2!7 a#5/2!6 g5/2!6 f5/2!6 d#5/4!6 d5/4!6',
    'c5/3!6 d5/3!7 f5/6!8 a5/4!7', 'g5/3!6 e5/9!7 -/4', 'c5/3!6 d5/3!7 g5/6!8 d#5/4!6', 'd5/3!6 e5/13!7'],
};

// The middle: the hook at half its speed.
const DREAM = ['a4/6!4 c5/6!5 g5/12!7 e5/8!5 d5/6!4 e5/18!5 -/8', 'b4/6!4 e5/6!5 a5/12!7 g5/8!5 e5/6!4 b4/18!5 -/8',
  'a4/6!4 c5/6!5 g5/12!7 f5/8!5 e5/6!4 a4/18!5 -/8', 'c5/6!5 d5/6!5 g5/12!7 d#5/8!5 d5/6!5 f5/6!6 a5/20!7'];
const DREAM_GUITAR = [
  '-/32 -/8 e4/4!4 g4/4!4 b4/4!5 ~d5/12!6', '-/32 -/8 g4/4!4 a4/4!4 b4/4!5 ~e5/12!6',
  '-/32 -/8 f4/4!4 a4/4!4 c5/4!5 ~e5/12!6', '-/16 g4/4!4 c5/4!5 d5/8!5 -/8 a4/4!4 c5/4!5 d5/4!6 ~f5/12!6'];
const DAWN = ['-/8 e4/4!4 g4/4!5 b4/12!6 a4/4!5 g4/6!5 d4/18!5 -/8', '-/4 g4/4!5 b4/4!5 ~d5/12!7 b4/8!5 a4/6!5 g4/4!5 e4/16!6 -/6',
  '-/4 a4/4!5 c5/4!5 e5/12!7 c5/8!5 d5/6!6 g4/6!5 a4/20!6', '-/4 c5/4!6 d5/4!6 e5/12!7 a4/8!5 a4/6!6 c5/6!7 g5/18!8 -/2'];
const DAWN_GLASS = ['-/64', '-/64', '-/24 a5/4!4 e5/4!4 -/24 d6/4!4 a5/4!4', '-/24 e5/4!4 g5/4!4 a5/3!5 g5/3!4 f5/3!4 d5/3!4 a#4/4!4 -/16'];

// Guitar around the theme: small answers in the gaps, never over the tune.
const FILLS = [...rest(1), '-/12 e4/1!4 g4/1!5 c5/2!6', '-/16', '-/6 e4/2!5 g4/2!6 b4/2!6 ~c5/2!7 g4/2!5', ...rest(3), '-/8 g4/2!5 a4/2!6 d5/2!6 ~f5/2!7',
  ...rest(4), '-/16', '-/8 a4/1!5 c5/1!5 e5/2!6 ~f5/2!7 c5/2!5', '-/16', '-/8 d5/2!6 a#4/2!5 a4/2!5 f4/2!5'];
const COUNTER = ['c4/16!5', 'e4/8!5 g4/8!5', 'g4/8!5 f#4/8!5', '-/6 e4/2!5 g4/2!6 b4/2!6 ~c5/2!7 g4/2!5', 'f4/16!5', 'c5/8!5 a4/8!5', 'a4/8!5 g4/8!5', 'g4/6!5 a4/2!5 d5/2!6 ~f5/2!7 d5/4!6',
  'e4/16!5', 'e5/8!6 c5/8!5', 'd5/8!5 b4/8!5', 'a#4/8!5 g4/8!5', 'a4/16!5', '-/8 a4/1!5 c5/1!5 e5/2!6 ~f5/2!7 c5/2!5', 'a4/8!5 c5/8!5', 'a#4/4!6 a4/4!5 g4/2!5 f4/2!5 e4/4!6'];
// Thumbed sixteenths for the last groove. `x` is a muted string.
const CHANK = ['-/2 F/1!6 x/1!3 -/2 T/1!5 x/1!3 -/2 F/2!6 x/1!3 T/1!4 -/2', '-/3 T/1!5 x/1!3 F/1!6 -/2 x/1!3 T/1!5 -/2 F/3!6 -/1'];

// ---- Bass. ----
const BASS_A = [
  'f1/6 -/1 f1/1 c2/2 ~d2/4 c2/2', 'f1/5 -/1 a1/2 c2/4 ~f2/2 e2/2', 'e1/6 -/1 e1/1 b1/4 d2/2 ~e2/2', 'a1/5 -/1 g1/2 a1/4 c2/2 ~c#2/2',
  'd2/6 -/1 d2/1 a1/4 c2/4', 'd2/3 -/1 f2/2 ~d2/4 a1/2 c2/2 ~f#1/2', 'g1/6 -/1 g1/1 d2/4 f2/2 d2/2', 'd#2/6 -/2 a#1/4 g1/2 ~f#1/2',
  'f1/3 -/1 f1/2 c2/2 ~d2/4 a1/4', 'f1/5 -/1 c2/2 ~a1/4 g1/2 f1/2', 'e1/6 -/1 e1/1 g1/2 b1/4 d2/2', 'a1/4 -/2 a1/2 g1/2 ~f1/2 e1/2 c#2/2',
  'd2/6 -/1 d2/1 c2/2 a1/4 f1/2', 'd2/4 -/2 e2/2 ~f2/4 d2/2 c2/2', 'a#1/6 -/1 a#1/1 f2/4 ~e2/4', 'c2/6 -/2 g1/2 a#1/2 c2/2 ~e1/2'];
const BASS_A2 = vary(BASS_A, {
  2: 'f1/3 -/1 f1/2 e1/2 f1/2 a1/2 c2/2 ~e2/2', 4: 'a1/3 -/1 e2/2 ~d2/2 c2/2 a1/2 g1/2 ~c#2/2', 6: 'd2/3 -/1 d2/2 f2/2 ~g2/4 f2/2 d2/2',
  8: 'd#2/4 -/2 d2/2 ~d#2/4 a#1/2 ~f#1/2', 10: 'f1/3 -/1 a1/2 c2/2 ~e2/4 c2/2 a1/2', 14: 'd2/3 -/1 a1/2 c2/2 ~d2/2 f2/2 ~e2/2 c2/2', 16: 'c2/3 c2/3 -/2 a#1/2 g1/2 a#1/2 ~e1/2'});
const BASS_A3 = vary(BASS_A2, {1: 'a#1/6 -/1 a#1/1 f2/2 ~e2/4 d2/2', 2: 'a#1/3 -/1 a#1/2 c2/2 d2/4 f2/2 ~d2/2', 8: 'g#1/6 -/2 d#2/4 c2/2 ~f#1/2', 12: 'a1/3 a1/3 -/2 a#1/2 ~c#2/2 e2/2 c#2/2'});
const BASS_A4 = vary(BASS_A2, {9: 'a#1/3 -/1 a#1/2 d2/2 ~f2/4 d2/4', 10: 'a#1/5 -/1 c2/2 ~d2/4 f1/2 f#1/2', 12: 'a1/3 a1/3 -/2 a#1/2 ~c#2/2 e2/2 c#2/2'});
const BASS_B = [
  'a1/3 -/1 a1/2 -/2 g1/2 a1/4 c2/2', 'a1/5 -/3 e1/2 g1/2 ~a1/4', 'd2/3 -/1 d2/2 -/2 c2/2 d2/4 a1/2', 'd2/5 -/1 f#2/2 ~e2/2 c2/2 a1/2 f#1/2',
  'f1/3 -/1 f1/2 -/2 e1/2 f1/4 a1/2', 'f1/5 -/3 c2/2 b1/2 ~a1/2 f1/2', 'e1/6 -/2 e1/2 g1/2 b1/4', 'e1/5 -/1 d2/2 ~c2/4 g#1/4',
  'a1/3 -/1 a1/2 -/2 g1/2 a1/4 c2/2', 'a1/5 -/1 e2/2 ~d2/2 c2/2 a1/2 ~b1/2', 'c2/3 -/1 c2/2 -/2 a#1/2 c2/4 d#2/2', 'c2/5 -/3 g1/2 a#1/2 c2/2 ~b1/2',
  'a#1/6 -/2 f2/4 d2/4', 'a1/6 -/2 e2/4 c2/4', 'g#1/6 -/2 d#2/4 c2/4', 'g1/6 -/2 b1/2 d2/2 g1/2 ~f#1/2'];
const BASS_B2 = vary(BASS_B, {
  2: 'a1/3 -/1 a1/1 b1/1 c2/2 ~e2/2 d2/2 c2/2 g1/2', 4: 'd2/3 -/1 a1/2 d2/2 ~f#2/4 e2/2 ~e1/2', 6: 'f1/3 -/1 a1/2 b1/2 ~e2/2 c2/2 a1/2 f1/2', 8: 'e1/3 e1/3 -/2 g#1/2 c2/2 d2/2 ~g#1/2',
  10: 'a1/3 -/1 g2/2 ~e2/2 d2/2 c2/2 a1/2 ~b1/2', 12: 'c2/3 -/1 g2/2 ~f2/2 d#2/2 d2/2 c2/2 ~b1/2'});
const BASS_C = [
  'a#1/7 -/1 f2/4 ~d2/4', 'a#1/3 -/1 c2/2 d2/4 f2/2 d2/2 ~a1/2', 'g1/7 -/1 d2/4 f2/4', 'g1/3 -/1 a1/2 a#1/4 d2/2 ~f2/2 d2/2',
  'd#2/7 -/1 a#1/4 g1/4', 'd#2/3 -/1 d2/2 ~d#2/4 a#1/2 g1/2 ~f#1/2', 'f1/7 -/1 c2/4 d#2/4', 'f1/3 -/1 f1/2 g1/4 a#1/2 c2/2 ~d2/2',
  'c#2/7 -/1 g#1/4 f1/4', 'c#2/3 -/1 c2/2 ~c#2/4 g#1/2 a#1/2 ~b1/2', 'c2/7 -/1 g1/4 d#2/4', 'c2/3 -/1 d2/2 ~d#2/4 g1/2 a#1/2 ~c2/2',
  'b1/6 -/2 f#1/2 a1/2 b1/4', 'e1/6 -/2 b1/2 d2/2 ~e2/2 g#1/2', 'a1/6 -/2 e2/2 ~d2/2 c2/2 b1/2', 'c2/3 c2/3 -/2 a#1/2 g1/2 c2/2 ~e1/2'];
// In the last groove the bass has the tune.
const BASS_D = [
  'd2/2 -/1 d2/1 f2/2 ~g2/2 a2/3 -/1 g2/2 f2/2', '~d2/4 -/2 c2/2 a1/2 c2/2 ~d2/4', 'a#1/3 -/1 a#1/2 d2/2 f2/3 -/1 e2/2 ~d2/2', 'a#1/4 -/4 a1/2 a#1/2 c2/2 ~e1/2',
  'f1/3 -/1 f1/2 a1/2 c2/3 -/1 d2/2 ~e2/2', 'f1/4 -/2 c2/2 ~a1/4 g1/2 f1/2', 'e1/6 -/2 b1/2 d2/2 ~e2/4', 'a1/4 -/2 g1/2 a1/2 a#1/2 ~c#2/4',
  'd2/2 -/1 d2/1 f2/2 ~g2/2 a2/3 -/1 c3/2 a2/2', '~g2/2 f2/2 d2/4 -/2 a1/2 c2/2 ~a1/2', 'a#1/3 -/1 a#1/2 d2/2 f2/3 -/1 a2/2 ~f2/2', 'e2/2 d2/2 a#1/4 -/2 a1/2 a#1/2 ~f#1/2',
  'g1/3 -/1 g1/2 a#1/2 c2/2 d2/3 -/1 f2/2', 'g1/4 -/2 f2/2 ~d2/2 c2/2 a#1/2 g1/2', 'c2/3 c2/3 -/2 g1/2 a#1/2 c2/4', 'c2/6 -/2 a#1/2 g1/2 ~e1/4'];

// ---- Rhodes comping. F is the whole chord, T its top two notes and L its bottom two. ----
const COMP = {
  a: 'F/5!6 -/1 T/2!4 -/2 F/3!6 -/3', b: '-/3 T/2!4 -/1 F/6!6 -/4', c: 'F/3!7 F/3!5 -/4 L/2!4 T/4!5', d: '-/2 F/4!6 -/4 T/1!4 -/1 F/3!6 -/1',
  e: 'F/7!6 -/3 T/2!4 L/2!3 -/2', f: 'F/3!6 T/3!4 L/3!4 T/3!4 F/4!5', g: '-/6 F/2!6 -/2 F/5!5 -/1', h: 'F/14!5 -/2', i: 'L/4!4 T/10!4 -/2', '-': '-/16',
};
const comp = text => [...text].map(key => COMP[key]);

// ---- Drums. ----
// Three breaks of two bars, played by a drummer who does not exist. 1 to 9 is how hard; they are recorded slower than
// they are used and sped up, like the records were.
export const BREAKS = {
  A: {kick: '9......6..8..... 9..5......8.7...', snare: '....9.2..3..9..2 ....9..3.3...8.3', hat: '8.5.7.5.7.5.7.5. 8.5.7.5.7.5.7...', open: '................ ..............7.'},
  B: {kick: '9.....7...8..... 9.6....5..8.....', snare: '....9..2.2.39..3 ....9.3..2..8.54', ride: '8.6.8.6.8.6.8.6. 8.6.8.6.8.6.8.6.'},
  C: {kick: '9..6....8.6..... 9..6......9..7..', snare: '....9......29... ....9..2....9...', hat: '7354735473547354 735473547354....', rim: '..4...5.......4. ..4...5.........', tom: '................ ..............89'},
};
// One bar each, cut from them. `A10/2` is two steps of break A from its step 10. `*4` retriggers it four times,
// `<` plays it backwards and `+3` or `-3` changes the speed, in semitones.
const CHOPS = {
  a1: 'A0/16', a2: 'A16/16', b1: 'B0/16', b2: 'B16/16', c1: 'C0/16', c2: 'C16/16',
  p1: 'A0/4 A4/4 A0/2 A10/2 A12/4', p2: 'A16/4 A20/3 A7/1 A10/2 A9/2 A12/2 A30/2', p3: 'A0/6 A6/2 A26/2 A9/1 A15/1 A12/4', p4: 'A16/4 A4/2 A15/1 A7/1 A9/1 A10/2 A15/1 A12/2 A29/2',
  j1: 'B0/2 B6/2 B4/2 B7/1 B6/1 B10/2 B9/2 B12/3 B15/1', j2: 'B0/2 B0/2 B4/3 B7/1 B9/1 B10/2 B4/2 B25/1 B26/2', j3: 'C0/3 C3/1 C4/4 A10/2 A12/2 A7/1 A9/1 A12/2',
  j4: 'B0/4 B4/2 B12/2 B10/2 B9/1 B11/1 B28/2 B30/2', j5: 'B16/2 B18/2 B20/2 B22/1 B23/1 B4/2 B26/2 B9/1 B28/3', j6: 'A0/3 A19/1 A4/2 B11/1 A6/1 A26/2 B12/2 A28/1 A29/3',
  j7: 'B0/2 B4/1+2 B6/1 B4/4 B10/2 B0/2 B12/2 B15/1 B31/1', j8: 'C16/3 C19/1 B4/2 B7/1 C6/1 B26/2 B25/1 B4/3 C29/2',
  f1: 'B0/4 B4/2 B4/2 B12/1 B12/1 B12/1 B12/1 B15/1 B31/1 B12/2', f2: 'A0/4 A4/4 A4/2*3 A12/2*4+2 A12/2 A29/2', f3: 'B0/2 B4/1 B4/1 B10/2 B4/2 B26/2 B28/2-3 B12/4-5',
  f4: 'C16/8 C24/8', f5: 'A0/2 A4/2 A0/1 A0/1 A4/2 A10/1 A12/1 A10/1 A12/1 A12/2*4 A4/2-2', f6: 'B0/4 B4/3 B7/1 B12/4< B12/1 B30/1 B31/1 B28/1', f7: 'B4/1 B7/1 B4/1 B6/1 B4/2 B10/2 B12/2*3 B12/2*4+1 B12/2*4+3 B12/2-4',
  h1: 'C0/3 C3/1 -/8 A10/2 -/2', h2: 'C0/2 -/6 C4/2 -/4 C10/2', k: 'A0/2 -/14', s: 'B0/2 -/2 B4/4 -/2 B10/2 B12/4', '-': '-/16',
};
const chops = text => text.trim().split(/\s+/).map(key => { if (!(key in CHOPS)) throw Error('chop ' + key); return CHOPS[key]; });
// Drums on top of the breaks. Digits are how hard, and one bar repeats until the part is full.
const every = (...bars) => n => Array.from({length: n}, (_, i) => bars[i % bars.length]);
const TOPS = {
  tick: every('4.2.5.2.4.2.5.23'), run: every('5243624352436243', '5243624352436245'), drive: every('6.366.366.366.36', '6.366.366.366.63'), sparse: every('....5.......5...', '....5.......5.2.'),
  shake: every('4254425442544254'), softshake: every('2132213221322132'),
};
const CONGA = {
  // h high open, l low open, s slap, t touch
  tumble: every('t.ts..h.t.tsh.l.', 't.ts..h.tlt.h.hl'), calm: every('......h.......l.', '......h...t.h...'),
};

// ---- The form. ----
// Each part names who plays what in it. A line is a list of bars, or of longer phrases.
export const SECTIONS = [
  // Lights. The groove is there from the first beat, the hook answers itself in glass, and the bass slides in underneath.
  {name: 'Intro', bars: 8, chords: H.intro, rhodes: comp('hihihihe'), glass: ['-/16', '-/4 a5/3!5 c6/3!5 g6/6!6', 'e6/8!4 -/8', '-/4 a5/3!5 c6/3!5 g6/6!6', 'e6/3!4 d6/13!4', '-/16', '-/4 a5/3!4 d6/3!5 g5/6!5', '-/16'],
    bass: ['-/64', 'a#1/28 -/2 ~a1/2', 'c2/20 -/4 g1/2 a#1/2 c2/2 ~e1/2'], breaks: chops('a1 a2 p1 a2 p1 p2 p3 f1'), hats: TOPS.tick, shaker: TOPS.softshake, crash: [0], swell: [8], bright: [.35, .6]},
  // The theme, on the Rhodes with glass on top.
  {name: 'Theme', bars: 16, chords: H.A, keys: HOOK, glassDouble: .5, rhodes: comp('ibib' + 'ibib' + 'ibib' + 'gbbe'), guitar: FILLS, bass: BASS_A,
    breaks: chops('p1 p2 a1 p4 p1 p2 p3 f3 p1 p2 a1 p4 j3 p2 p3 f1'), hats: TOPS.tick, shaker: TOPS.softshake, crash: [0, 8], bright: [.45, .6]},
  // Question and answer.
  {name: 'Conversation', bars: 16, chords: H.B, keys: ASK, guitar: ANSWER, rhodes: comp('gbac' + 'gbac' + 'dbda' + 'eeee'), bass: BASS_B,
    breaks: chops('b1 b2 j1 j5 b1 b2 j1 f6 b1 j2 j1 j5 j4 b2 h2 f3'), hats: TOPS.sparse, shaker: TOPS.shake, conga: CONGA.tumble, crash: [0, 8], swell: [16], bright: [.4, .55]},
  // The theme again, sung this time.
  {name: 'Theme II', bars: 16, chords: H.A, lead: HOOK, guitar: COUNTER, rhodes: comp('acdb' + 'acdb' + 'acdb' + 'dfee'), arp: .6, bass: BASS_A2,
    breaks: chops('j6 p2 j3 p4 j6 p2 j1 f5 j6 j2 j3 p4 j1 j5 j6 f2'), hats: TOPS.run, conga: CONGA.tumble, crash: [0, 8], bright: [.55, .7]},
  // The back straight. New key, more road.
  {name: 'Back straight', bars: 16, chords: H.C, keys: SOLO, rhodes: comp('ihih' + 'ihih' + 'ihih' + 'hhhe'), bass: BASS_C, arp: .5,
    breaks: chops('c1 j8 j3 c2 c1 j8 j7 f4 b1 j2 j7 j5 j4 j2 j1 f7'), hats: TOPS.drive, ride: 1, crash: [0, 8], swell: [8], bright: [.6, .75]},
  // Off the throttle. The drums come apart and the bass leaves.
  {name: 'Lift', bars: 8, chords: H.lift, rhodes: comp('hihihihi'), glass: ['-/4 a5/3!5 c6/3!5 g6/6!6', 'e6/16!4', '-/4 b5/3!5 d6/3!5 g6/6!6', 'd6/16!4', '-/4 a5/3!4 c6/3!4 g6/6!5', 'f6/16!4', '-/32'],
    bass: ['f1/6 -/1 f1/1 c2/2 ~d2/4 c2/2', 'f1/8 -/8', 'e1/6 -/1 e1/1 b1/4 d2/4', 'e1/8 -/8', 'd2/28 -/4', 'g1/28 -/4'], breaks: chops('p1 a2 s a2 s h1 h2 k'), hats: TOPS.tick, crash: [0], swell: [8], bright: [.7, .3]},
  // Sunlight on the carpet.
  {name: 'Sunlight', bars: 16, chords: H.M1, glass: DREAM, guitar: DREAM_GUITAR, rhodes: comp('h-i-' + 'h-i-' + 'h-i-' + 'hihi'), bass: ['c2/56 -/4 ~g1/4', 'f1/56 -/4 ~c2/4', 'd2/40 ~a1/16 -/8', 'g#1/28 ~a1/4 a#1/28 ~b1/4'],
    air: 1, crash: [0], bright: [.3, .65], wide: 1},
  // Someone starts to wind the key.
  {name: 'Winding up', bars: 16, chords: H.M2, lead: DAWN, soft: 1, glass: DAWN_GLASS, rhodes: comp('h-ih' + 'hihi' + 'ihif' + 'ffff'), bass: ['c2/40 ~g1/16 -/6 ~d#1/2', 'e1/28 -/2 ~g1/2 a1/28 ~c#2/4', 'd2/24 ~a1/6 -/2 d#2/24 ~a#1/6 -/2', 'g1/24 ~d2/6 -/2 c2/16 -/16'],
    breaks: chops('- - - - k - h2 - h1 h2 h1 h2 s s j4 -'), hats: n => Array.from({length: n}, (_, i) => i < 4 || i === 15 ? '................' : i < 8 ? '....3.......3...' : '4.2.5.2.4.2.5.23'), shaker: n => Array.from({length: n}, (_, i) => i > 7 && i < 15 ? '2132213221322132' : '................'),
    air: .7, winding: [15], swell: [16], bright: [.4, .8], wide: 1},
  // Let go of it.
  {name: 'Release', bars: 16, chords: H.A3, lead: HOOK, guitarDouble: -12, glassDouble: .35, guitar: rest(16), rhodes: comp('cadb' + 'cadb' + 'cadb' + 'dcee'), bass: BASS_A3,
    breaks: chops('j1 j5 j6 j2 j1 j8 j7 f7 j6 j2 j3 j5 j1 j4 j7 f5'), hats: TOPS.run, shaker: TOPS.shake, conga: CONGA.tumble, crash: [0, 4, 8], arp: .5, bright: [.65, .8]},
  // Side by side: guitar, glass and lead trade fours.
  {name: 'Side by side', bars: 16, chords: H.B, guitar: TRADE.guitar, glass: TRADE.glass, lead: TRADE.lead, rhodes: comp('dbda' + 'dbda' + 'gbgb' + 'eeee'), bass: BASS_B2,
    breaks: chops('b1 j5 b1 f6 h1 h2 j7 f1 j3 p4 j6 f3 j4 b2 h2 f2'), hats: TOPS.sparse, shaker: TOPS.shake, conga: CONGA.tumble, ride: .7, crash: [0, 8], bright: [.5, .6]},
  // The hook goes down the back straight.
  {name: 'Slipstream', bars: 16, chords: H.C, lead: CHASE, guitar: CHASE_GUITAR, rhodes: comp('eaeb' + 'eaeb' + 'eaeb' + 'eefe'), arp: .7, bass: BASS_C,
    breaks: chops('c1 j8 j3 j8 j7 j2 j3 f4 h1 h2 j7 j2 j4 j4 j6 f7'), hats: TOPS.drive, crash: [0, 8], swell: [16], bright: [.65, .85]},
  // Last chorus, everyone.
  {name: 'Last lap', bars: 16, chords: H.A4, lead: HOOK, lead2: HOOK_LOW, glassDouble: .4, guitar: COUNTER, rhodes: comp('cdca' + 'cdca' + 'cdca' + 'dcfe'), arp: .8, bass: BASS_A4,
    breaks: chops('j6 j5 j7 j2 j1 j8 j6 f5 j7 j2 j1 j5 j6 j4 j7 f7'), hats: TOPS.run, shaker: TOPS.shake, conga: CONGA.tumble, ride: .8, crash: [0, 4, 8, 12], bright: [.75, .9]},
  // Cooling down, with the bass in front.
  {name: 'Cool down', bars: 16, chords: H.D, chank: CHANK, rhodes: comp('hihi' + 'hihi' + 'hbhb' + 'ibib'), bass: BASS_D, glass: ['-/96', '-/4 b5/3!5 d6/3!5 g6/6!6', 'e6/16!4', '-/96', '-/4 a5/3!4 d6/3!5 g6/6!6', 'f6/16!3'],
    breaks: chops('p1 p2 a1 p4 p1 p2 j3 s b1 j2 b1 j5 p1 p2 h1 f6'), hats: TOPS.tick, shaker: TOPS.shake, conga: CONGA.calm, crash: [0, 8], bright: [.55, .45]},
  // The hook goes by once more, low and alone, and the road comes round to the start line.
  {name: 'Start line', bars: 16, chords: H.outro, keys: [...HOOK.slice(0, 8).map(bar => bar.replace(/([a-g]#?)(\d)/g, (_, n, o) => n + (o - 1))), ...rest(8)], glass: ['-/128', '-/4 a5/3!4 c6/3!4 g6/6!5', 'e6/16!4', '-/4 a5/3!4 c6/3!4 g6/6!5', 'e6/3!4 d6/13!4', '-/64'], guitar: [...rest(7), '-/8 g4/2!5 a4/2!6 d5/2!6 ~f5/2!7', ...rest(4), '-/8 e4/2!4 a4/2!5 ~c5/4!6', '-/16', '-/8 f4/2!4 a4/2!5 ~d5/4!6', '-/16'],
    rhodes: comp('ibib' + 'ibhi' + 'hihi' + 'hihe'), bass: [...BASS_A.slice(0, 8), 'f1/3 -/1 f1/2 c2/2 ~d2/4 a1/4', 'f1/5 -/11', 'd2/28 -/4', 'a#1/28 -/2 ~b1/2', 'c2/20 -/4 g1/2 a#1/2 c2/2 ~e1/2'],
    breaks: chops('a1 a2 p1 p4 a1 a2 p3 f6 s a2 s a2 a1 p2 p3 f1'), hats: TOPS.tick, shaker: TOPS.softshake, crash: [0, 8], swell: [16], bright: [.5, .35]},
];
export const BARS = SECTIONS.reduce((sum, section) => sum + section.bars, 0);

// ---- Reading it. ----
const NAMES = {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11};
export const midi = name => NAMES[name[0]] + (name[1] === '#' ? 1 : 0) + 12 * (Number(name.at(-1)) + 1);
export const voicing = text => text.split(' ').map(midi);

// Lines of tokens to events: {at, len, sym, vel, slide}, in steps from the start of the part.
export function parse(lines, bars, where = '') {
  const out = [];
  let at = 0;
  for (const line of lines) {
    let size = 0;
    for (const token of line.trim().split(/\s+/)) {
      const m = /^(~?)([^/]+)\/([\d.]+)([<]?)(?:\*(\d+))?([<]?)([+-]\d+)?(?:!(\d))?$/.exec(token);
      if (!m) throw Error(`${where}: cannot read "${token}"`);
      const len = Number(m[3]);
      if (m[2] !== '-') out.push({at, len, sym: m[2], vel: (m[8] ? Number(m[8]) : 7) / 9, slide: !!m[1], times: Number(m[5] ?? 1), back: !!(m[4] || m[6]), pitch: Number(m[7] ?? 0)});
      at += len; size += len;
    }
    if (size % 16) throw Error(`${where}: "${line}" is ${size} steps long`);
  }
  if (at !== bars * STEPS) throw Error(`${where}: ${at / STEPS} bars, not ${bars}`);
  return out;
}

// The whole piece as lists of events for each player, in steps from the first bar.
export function perform() {
  const out = {chords: [], rhodes: [], keys: [], glass: [], lead: [], lead2: [], guitar: [], bass: [], breaks: [], hats: [], shaker: [], conga: [], ride: [], crash: [], swell: [], winding: [], arp: [], air: [], bright: [], sections: []};
  let start = 0;
  for (const s of SECTIONS) {
    const from = start * STEPS, line = (part, lines, more = {}) => { for (const e of parse(lines, s.bars, s.name + ' ' + part)) out[part].push({...e, at: e.at + from, section: s.name, ...more}); };
    out.sections.push({name: s.name, bar: start, bars: s.bars});
    let at = from;
    const chords = s.chords.trim().split(/\s+/).map(word => {
      const [name, bars] = word.split(':'), chord = {name, at, len: bars * STEPS, r: voicing(CHORDS[name].r), p: voicing(CHORDS[name].p), wide: s.wide ?? 0};
      at += chord.len; return chord;
    });
    if (at - from !== s.bars * STEPS) throw Error(`${s.name}: chords`);
    out.chords.push(...chords);
    const chordAt = when => chords.findLast(c => c.at <= when), pick = (sym, c) => ({F: c.r, T: c.r.slice(-2), L: c.r.slice(0, 2)})[sym];
    const melodic = (part, lines, more) => { for (const e of parse(lines, s.bars, s.name + ' ' + part)) out[part].push({...e, at: e.at + from, notes: [midi(e.sym)], ...more}); };
    if (s.rhodes) for (const e of parse(s.rhodes, s.bars, s.name + ' rhodes')) out.rhodes.push({...e, at: e.at + from, notes: pick(e.sym, chordAt(e.at + from))});
    if (s.keys) melodic('keys', s.keys);
    if (s.glass) melodic('glass', s.glass);
    if (s.lead) melodic('lead', s.lead, {soft: s.soft ?? 0});
    if (s.lead2) melodic('lead2', s.lead2);
    if (s.guitar) melodic('guitar', s.guitar);
    if (s.guitarDouble) for (const e of parse(s.lead, s.bars)) out.guitar.push({...e, at: e.at + from, notes: [midi(e.sym) + s.guitarDouble], vel: e.vel * .8});
    if (s.glassDouble) for (const e of parse(s.keys ?? s.lead, s.bars)) out.glass.push({...e, at: e.at + from, notes: [midi(e.sym)], vel: e.vel * s.glassDouble});
    if (s.chank) for (const e of parse(Array.from({length: s.bars}, (_, i) => s.chank[i % s.chank.length]), s.bars, s.name + ' chank')) {
      const c = chordAt(e.at + from);
      out.guitar.push({...e, at: e.at + from, muted: e.sym === 'x', chank: true, notes: (e.sym === 'x' ? c.r.slice(1, 3) : pick(e.sym, c)).map(n => n + 12), vel: e.vel * .6});
    }
    if (s.bass) melodic('bass', s.bass);
    if (s.breaks) line('breaks', s.breaks);
    for (const part of ['hats', 'shaker', 'conga']) if (s[part]) s[part](s.bars).forEach((bar, b) => { if (bar.length !== 16) throw Error(`${s.name} ${part}: ${bar}`); [...bar].forEach((mark, i) => { if (mark !== '.') out[part].push({at: from + b * STEPS + i, mark}); }); });
    // The ride keeps quarter notes with a push before every other bar line.
    if (s.ride) for (let b = 0; b < s.bars; b++) for (const i of b % 2 ? [0, 4, 8, 12, 14] : [0, 4, 8, 12]) out.ride.push({at: from + b * STEPS + i, vel: s.ride * (i % 8 ? .8 : .6)});
    for (const bar of s.crash ?? []) out.crash.push({at: from + bar * STEPS, vel: bar ? .6 : .9});
    for (const bar of s.swell ?? []) out.swell.push({at: from + bar * STEPS});
    for (const bar of s.winding ?? []) out.winding.push({at: from + bar * STEPS});
    // Twelve notes against sixteen, so the figure comes round differently for three bars.
    if (s.arp) for (let i = 0; i < s.bars * STEPS; i++) {
      const c = chordAt(from + i), order = [0, 2, 4, 3, 1, 4, 2, 3, 0, 4, 3, 2], accent = [1, .4, .7, .4, .9, .5][i % 6];
      out.arp.push({at: from + i, len: 1, notes: [c.p[order[i % 12]] + 12], vel: s.arp * accent});
    }
    if (s.air) out.air.push({at: from, len: s.bars * STEPS, vel: s.air});
    out.bright.push({at: from, len: s.bars * STEPS, a: s.bright[0], b: s.bright[1]});
    start += s.bars;
  }
  return out;
}

// `node score.mjs` checks the notes against the harmony.
if (process.argv[1]?.endsWith('score.mjs')) {
  const out = perform(), names = 'C C# D D# E F F# G G# A A# B'.split(' ');
  console.log(BARS, 'bars', (BARS * 240 / BPM).toFixed(1), 's');
  for (const [part, list] of Object.entries(out)) console.log(part.padEnd(9), list.length);
  for (const part of ['keys', 'lead', 'lead2', 'glass', 'guitar', 'bass']) for (const e of out[part]) if (e.len >= 4 && !e.muted) for (const n of e.notes) {
    const c = out.chords.findLast(c => c.at <= e.at), all = [...c.r, ...c.p];
    // A long note a semitone above something in the chord is the one kind that is likely to be a mistake.
    const rub = all.filter(x => ((n - x) % 12 + 12) % 12 === 1 && !all.some(y => (y - n) % 12 === 0));
    if (rub.length) console.log(`bar ${(e.at / 16 | 0) + 1}.${e.at % 16} ${part} ${names[n % 12]}${(n / 12 | 0) - 1} for ${e.len} over ${c.name}`);
  }
}

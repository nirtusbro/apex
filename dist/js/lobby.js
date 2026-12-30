// What a multiplayer room is: its limits, its settings and its code. The game and the server in server/ share this file.
import {mapIds} from './maps.js';
import {RULES} from './replay.js';

// Drivers in a room. Six cars fill the road, which is about six cars wide with nothing to spare, and every driver sends
// their position to the server, so the drivers in a race are also what uses up the free plan. The README has the sums.
export const DRIVERS = {min: 2, max: 6, usual: 4}, LAPS = {min: 1, max: 5, usual: 2}, MINUTES = {min: 1, max: 5, usual: 3};
export const RATE = 15;                      // positions a driver sends each second
export const POINTS = [10, 8, 6, 5, 4, 3];   // for each place. Not finishing is worth nothing
// The game and the server have to speak the same language. Raise the last number when the messages or race.js change.
export const TONGUE = RULES * 1000 + 1;

// Nobody holds up a race by standing still, crawling or going the wrong way: every car has to get `far` further round within `time`, in
// milliseconds, or it is out. The slowest honest driver gets about twice as far. `way` is {d, at}: how far a car had come, and when.
// The game counts down with this and the server decides with it. It says how long the car has left.
export const HEADWAY = {far: 40, time: 15000};
export function headway(way, d, at) {
  way.d ??= d;
  if (d >= way.d + HEADWAY.far) { way.d = d; way.at = at; }
  return way.at + HEADWAY.time - at;
}

// What the drivers are trying to do. The first is the usual one.
export const MODES = [
  ['race', 'Race', 'First over the line after the last lap wins.'],
  ['attack', 'Time attack', 'As many laps as fit. The fastest one counts, and a lap begun in time may be finished.'],
  ['knockout', 'Knockout', 'Whoever finishes a lap last is out, every lap, until one is left.'],
  ['drift', 'Drift contest', 'Slides score, and long ones score more. Hit the wall and that slide is lost.'],
];
export const timed = mode => mode === 'attack' || mode === 'drift';
// How good a result is: lower is better, null is none. The same for the server's points and the game's table.
export function worth(mode, {ms, best, score, out, fell}) {
  if (mode === 'attack') return best ?? null;
  if (mode === 'drift') return score ? -score : null;
  if (mode === 'knockout') return !out ? 0 : fell ? 1000 - fell : null;
  return ms ?? null;
}

// The switches of a room, in the order they are shown.
export const SWITCHES = [
  ['bumps', 'Collisions', 'Cars knock each other about. Off: they pass through.'],
  ['boost', 'Drift boost', 'Long slides charge a boost.'],
  ['apexes', 'Apex markers', 'Clipping one adds a little speed.'],
  ['launch', 'Perfect launch', 'Gas right on green gives a kick.'],
  ['shuffle', 'Shuffle the maps', 'Off: they come in the order picked.'],
];
const whole = (v, {min, max, usual}) => Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : usual;
// Settings as they will be used, whatever was sent.
export function rulesOf(from) {
  const maps = Array.isArray(from?.maps) ? [...new Set(from.maps)].filter(id => mapIds.includes(id)) : [];
  const rules = {mode: MODES.some(([id]) => id === from?.mode) ? from.mode : 'race', size: whole(from?.size, DRIVERS), laps: whole(from?.laps, LAPS), minutes: whole(from?.minutes, MINUTES), maps: maps.length ? maps : ['kitchen', 'bathroom', 'garage']};
  for (const [key] of SWITCHES) rules[key] = typeof from?.[key] === 'boolean' ? from[key] : key !== 'shuffle';
  return rules;
}

// A room can have a password. Null for none, or for one that will not do.
export const SECRET = 32;
export function passwordOf(text) {
  const word = typeof text === 'string' ? text.normalize('NFC').trim() : '';
  return word && word.length <= SECRET ? word : null;
}

// Five letters to read out to a friend. No vowels, so they never spell anything, and nothing that looks like something else.
const LETTERS = 'BCDFGHJKMNPQRSTVWXZ';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');
// A code as someone typed it, or null if it cannot be one.
export function codeOf(text) {
  const code = String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  return code.length === 5 && [...code].every(c => LETTERS.includes(c)) ? code : null;
}

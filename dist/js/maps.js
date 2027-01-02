// The map pack: one fixed track for each room, always open. Unlike the daily tracks these are drawn by hand.
import {measure, trace, begin, sample, finish, generate, LONG, WALL} from './course.js';
import {ATTIC, LIVING, GARAGE, BEDROOM, settingById} from './settings.js';

// Corners are [right, up, radius] as seen on the course map, in driving order. The start line is `lead` along the
// straight from the last corner to the first.
// Crests sit on the straight after corner `after` (counted from 0, -1 is the start straight), `at` of the way along it.
// `things` are landmarks: [prop, right, up, clear radius, turn].
// `tint` colours the map's card in the menu.
// `pace` is the bot's lap in seconds, and `splits` when it passed each marker, in milliseconds. test.mjs says what they should be.
// Written down because working them out keeps a slow computer busy for half a minute. Without `splits` the game does that itself.
// `quick` is a strong player's lap in seconds, which the medal times are based on. These are about the middle one of the
// three best on the leaderboard on 31 December 2026. A new map can do without until there are laps to go by.
// Changing a track means giving it a new `seed`, which forgets everyone's best lap on it.
const DRAWN = [
  {
    id: 'bathroom', name: 'Bathroom', idea: 'Down the plughole', tint: '#1f86a8', setting: settingById('bathroom'), seed: -101, pace: 31.406, quick: 23.7,
    splits: [5117, 9583, 12767, 15617, 17167, 18358, 19375, 20642, 23342, 26683, 29158, 30383],
    tip: 'Hold one long slide in, flick it over at the drain, and slide back out.',
    extra: 1, lead: 13,
    corners: [[-48, 40, 26], [35, 38, 26], [34, -24, 22], [-20, -24, 20], [-20, 10, 10], [0, 10, 10], [0, -10, 10], [20, -10, 10], [20, 24, 20], [-34, 24, 24], [-34, -40, 7], [-48, -40, 7]],
    crests: [{after: 9, at: .42, height: .95, half: 4.6}],
    things: [['drain', -10, .5, 3.6], ['plug', 10, -.5, 3]],
  },
  {
    id: 'kitchen', name: 'Kitchen', idea: 'Hop, skip and leap', tint: '#d9540f', setting: settingById('kitchen'), seed: -102, pace: 26.913, quick: 20.2,
    splits: [4333, 8425, 10008, 13367, 14942, 18100, 19833, 25658],
    tip: 'You cannot steer in the air. Turn the nose before you take off.',
    lead: 14,
    corners: [[0, 48, 10], [64, 52, 8], [68, 26, 7], [24, 21, 7], [29, -5, 7], [78, -2, 10], [74, -32, 7], [0, -30, 10]],
    crests: [{after: 0, at: .22, height: .8, half: 4}, {after: 0, at: .45, height: .8, half: 4}, {after: 0, at: .68, height: .8, half: 4}, {after: 2, at: .66, height: .95, half: 4.6}, {after: 6, at: .45, height: 2.4, half: 6.4}],
    things: [['toaster', 56, -18, 4.6, .5]],
  },
  {
    id: 'living', name: 'Living Room', idea: 'Over and under', tint: '#8c2a3a', setting: LIVING, seed: -103, pace: 27.699, quick: 23,
    splits: [3875, 6192, 14250, 17475, 19150, 20775, 22858, 26700],
    tip: 'Flat out over the bridge and you will fly. Land straight, the corner comes quickly.',
    lead: 13,
    corners: [[-70, -40, 15], [-73, 3, 15], [-42, 11, 18], [58, -4, 12], [60, 50, 14], [32, 52, 7], [30, 25, 7], [0, 24, 8], [-1, -38, 11]],
    crests: [{after: 2, cross: true, height: 2.5, half: 8.5, flat: 7}],
    things: [],
  },
  {
    id: 'garage', name: 'Garage', idea: 'Brake, slide, repeat', tint: '#4a515e', setting: GARAGE, seed: -104, pace: 28.228, quick: 21.6,
    splits: [5925, 7750, 9025, 11908, 12992, 15567, 16667, 19750, 20900, 24733, 26008, 27242],
    tip: 'Swing round the tyre, then slide each hairpin and boost out of it.',
    lead: 14,
    corners: [[0, 54, 13.5], [28, 54, 13.5], [27, 25, 8], [72, 28, 7], [73, 12, 7], [32, 9, 7], [32, -7, 7], [76, -4, 7], [77, -20, 7], [17, -22, 8], [16, -44, 7], [0, -44, 7]],
    crests: [{after: 6, at: .4, height: .95, half: 4.6}],
    things: [['tyre', 14, 40.5, 7.6]],
  },
  {
    id: 'bedroom', name: 'Bedroom', idea: 'Lights out', tint: '#4b3fb0', setting: BEDROOM, seed: -105, pace: 22.807, quick: 18.6,
    splits: [2775, 4425, 5833, 7308, 9542, 11750, 13250, 14767, 16258, 17967, 19425, 21975],
    tip: 'Swing the car from one slide into the next and hardly touch the brake.',
    extra: .4, lead: 13,
    corners: [[0, 24, 14], [15, 44, 14], [-1, 66, 14], [12, 90, 15], [44, 98, 16], [62, 74, 14], [47, 52, 14], [63, 28, 14], [48, 6, 14], [62, -20, 14], [40, -40, 13], [0, -34, 14]],
    crests: [{after: 4, at: .5, height: .9, half: 4.6}],
    things: [['moon', 24, 40, 2.4], ['alarm', 34, 8, 2.2, .6], ['teddy', 22, -14, 3, -.6]],
  },
];

function draw({seed, name, setting, extra = 0, lead, corners, crests, things, ...about}) {
  const loop = trace(measure(corners.map(([u, v, r]) => ({x: -u, z: v, r}))));
  const {parts, length, place, spin} = begin(loop, loop.length - 1, lead), {path, step} = sample(parts, length);
  const humps = [], bridges = [];
  for (const {after, at, cross, flat = 0, height, half} of crests) {
    const run = parts[2 * after + 2];
    let d = run.d + run.len * at;
    if (cross) {
      // Find where another part of the track passes across this straight, and put the bridge there.
      const mark = [Math.ceil(run.d / step), Math.floor((run.d + run.len) / step)];
      let near = Infinity, under;
      for (let i = mark[0]; i <= mark[1]; i++) path.forEach((q, j) => {
        const gap = Math.hypot(path[i].x - q.x, path[i].z - q.z);
        if (Math.abs(i - j) * step > 23 && gap < near) { near = gap; d = i * step; under = j * step; }
      });
      bridges.push({d, under, half: WALL + extra + 1.2});
    }
    humps.push({d, height, half, flat});
  }
  const course = finish({day: seed, name, setting, parts, length, path, step, extra, crests: humps, bridges});
  return Object.assign(course, about, {things: things.map(([key, u, v, r, turn = 0]) => ({key, ...place(-u, v), r, turn: turn - spin}))});
}

// The attic came first, as the practice track. It is the one generated map, and keeps its old seed so that laps set in practice still count.
const attic = () => Object.assign(generate(-23, ATTIC, LONG), {id: 'attic', name: 'Attic', idea: 'The long way round', tint: '#94682f', pace: 39.897203, quick: 33, splits: [5317, 7525, 9025, 14533, 17950, 19475, 21108, 22800, 25200, 26375, 28442, 29725, 32417, 33900, 36900, 37950], things: [],
  tip: 'Nearly twice as long as a daily track. Find a rhythm and keep it.'});
export const mapPack = () => [...DRAWN.map(draw), attic()];
export const mapIds = [...DRAWN.map(m => m.id), 'attic'];
// The name of a map without laying it out, or null if there is no such map.
export const nameById = id => id === 'attic' ? 'Attic' : DRAWN.find(m => m.id === id)?.name ?? null;
// One map by itself, for the leaderboard server: it is in a hurry, and laying out all six takes a while.
export const mapById = id => id === 'attic' ? attic() : DRAWN.filter(m => m.id === id).map(draw)[0] ?? null;

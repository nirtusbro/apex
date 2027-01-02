// What an account keeps of a player besides their leaderboard laps: medals, cars, the laps of each day and the best times.
// The browser and the server both use this file, so they agree on what comes of two devices that differ. Nothing is ever lost by it,
// it does not matter which goes first, and doing it again changes nothing. So each can simply send all it has. No ghosts: those are large.
import {LAUNCH} from './course.js';
import {NOTHING, mostOf, readWon} from './garage.js';

// For how many days every lap is kept, which is what the page about the driver counts. Of an older day only the best lap is.
export const RECENT = 30;
const whole = v => Number.isSafeInteger(v) && v > 0;
const entries = (data, fits) => Object.fromEntries(Object.entries(data && typeof data === 'object' ? data : {}).filter(([k, v]) => fits(k, v)).sort(([a], [b]) => a < b ? -1 : 1).slice(-4000));
// A car as text. Which cars there are is left to the browser: a server from before a new one must not take it away.
const isLook = text => typeof text === 'string' && text.length < 100 && /^\w+(\.\w+)*$/.test(text);

const idOf = run => run.id ?? 'ms' + run.ms;
// An id begins with the moment the lap did, so this is the order they were driven in. Everything here has one order, or two devices would go on correcting each other.
const inOrder = runs => runs.sort((a, b) => idOf(a) < idOf(b) ? -1 : 1);
// The same lap can be further along on one side: its clock runs while it is driven, and the time comes at the end.
const further = (a, b) => Number.isFinite(a.ms) !== Number.isFinite(b.ms) ? Number.isFinite(a.ms) ? a : b : (b.t ?? 0) > (a.t ?? 0) ? b : a;
export function mergeRuns(a, b) {
  const all = new Map();
  for (const run of [...a, ...b]) { const id = idOf(run); all.set(id, all.has(id) ? further(all.get(id), run) : run); }
  return inOrder([...all.values()]);
}
function readRuns(data, day, today) {
  const runs = (Array.isArray(data) ? data : []).filter(r => r && typeof r === 'object' && (r.ms == null || whole(r.ms)) && (r.id === undefined ? whole(r.ms) : typeof r.id === 'string' && r.id.length < 50)).slice(0, 400)
    .map(({id, ms, t, cones}) => ({...id !== undefined && {id}, ms: ms ?? null, ...Number.isFinite(t) && t >= 0 && {t: Math.min(t, 3600)}, ...typeof cones === 'string' && cones.length < 300 && {cones}}));
  if (day > today - RECENT) return inOrder(runs);
  const best = Math.min(...runs.map(r => r.ms ?? Infinity));
  return runs.filter(r => r.ms === best).slice(0, 1);
}
// Makes sense of whatever is given.
//   won, seen   the medals, and the prizes that have been looked at
//   ride, looks, at   the car being driven, how each was put together, and when that last changed
//   runs        the ranked laps of each day
//   times       the best time on each track, by `map/seed/rules`, or `day/number/rules` for a past day
//   paces       how fast the bot is on a day's track, by `number/rules`. Medals need it, and it takes a while to work out
export function readProgress(data, today) {
  const won = readWon(data?.won), list = (v, n) => [...new Set((Array.isArray(v) ? v : []).filter(s => typeof s === 'string' && s.length < 40))].slice(0, n).sort();
  return {won: {...won, golds: list(won.golds, 100)}, seen: list(data?.seen, 400), at: whole(data?.at) ? data.at : 0, ride: isLook(data?.ride) ? data.ride : null,
    looks: entries(data?.looks, (k, v) => /^\w{1,24}$/.test(k) && isLook(v)),
    runs: Object.fromEntries(Object.entries(entries(data?.runs, k => /^\d{5,6}$/.test(k) && +k >= LAUNCH && +k <= today + 1)).map(([d, runs]) => [d, readRuns(runs, +d, today)]).filter(([, runs]) => runs.length)),
    times: entries(data?.times, (k, v) => /^[a-z]{1,24}\/-?\d{1,9}\/\d{1,4}$/.test(k) && whole(v)),
    paces: entries(data?.paces, (k, v) => /^\d{5,6}\/\d{1,4}$/.test(k) && Number.isFinite(v) && v > 0 && v < 1000)};
}
// Both as they come from readProgress. What can only grow is put together. Of the cars the last change counts, or `a` if neither is later.
export function mergeProgress(a, b, today) {
  const [old, late] = b.at > a.at ? [a, b] : [b, a], runs = {...a.runs}, times = {...a.times};
  for (const [d, laps] of Object.entries(b.runs)) runs[d] = mergeRuns(runs[d] ?? [], laps);
  for (const [k, ms] of Object.entries(b.times)) times[k] = Math.min(times[k] ?? Infinity, ms);
  return readProgress({won: mostOf(a.won, b.won), seen: [...a.seen, ...b.seen], at: late.at, ride: late.ride ?? old.ride, looks: {...old.looks, ...late.looks}, runs, times, paces: {...b.paces, ...a.paces}}, today);
}
export const nothingYet = () => readProgress({won: NOTHING}, 0);

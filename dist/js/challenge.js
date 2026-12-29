// Challenge links: a lap to beat, on one track, from someone who may have a name.
// The game is a static page and shows the same preview for every link, so these go to the small site in links/ instead.
// It answers with a page that has the lap in its preview, picture and all, and sends whoever opens it on to the game.
import {LAUNCH, dayKey, fmt, roundNumber, trackName} from './course.js';
import {nameById} from './maps.js';
import {settingOf} from './settings.js';
import {GAME_URL, LINKS, nameOf} from './online.js';

// `id` is the id of a map, or the UTC day of a daily track. The time goes last: a name may end in a dot, which chat apps leave out of a link.
export const query = ({by, ms}) => new URLSearchParams({...by && {by}, beat: ms});
export const gameLink = lap => GAME_URL + '#challenge=' + lap.id + '&' + query(lap);
export const challengeLink = lap => LINKS + '/' + lap.id + '?' + query(lap);
// A picture has room for two digits of minutes.
export const LONGEST = 100 * 60000 - 1;

// What a link says, as {id, ms, by}, or null if it makes no sense. `by` is null for someone without a name.
// Links are not signed, so a time or a name in one is only what the link claims.
export function readChallenge(id, params) {
  const ms = Number(params.get('beat')), daily = /^\d{5}$/.test(id);
  if (!Number.isSafeInteger(ms) || ms < 1 || ms > LONGEST) return null;
  if (daily ? id < LAUNCH || id > dayKey() : !nameById(id)) return null;
  return {id: daily ? Number(id) : id, ms, by: nameOf(params.get('by'))};
}

// The words of the preview, and what goes in its picture: the place, and for each line what to write there, or what else if that does not fit.
export function preview({id, ms, by}) {
  const daily = typeof id === 'number', setting = daily ? settingOf(id) : null, name = daily ? trackName(id) : nameById(id), time = fmt(ms);
  return {
    title: (by ? by + ' set ' : '') + time + ' on ' + name + '. Can you beat it?',
    about: (daily ? 'Daily #' + roundNumber(id) + ', ' + setting.name.toLowerCase() : 'Map pack') + '. Open the link to race the same track.',
    place: daily ? 'daily-' + setting.id : 'map-' + id,
    words: {from: [...by ? [by + ' challenges you', 'From ' + by] : [], 'Can you beat this?'], time: [time, time.slice(0, -4)], track: [name.toUpperCase()]},
  };
}

// Challenge links: a lap to beat, on one track, from someone who may have a name, in the car they drive.
// The game is a static page and shows the same preview for every link, so these go to the small site in links/ instead.
// It answers with a page that has the lap in its preview, picture and all, and sends whoever opens it on to the game.
import {LAUNCH, dayKey, fmt, roundNumber, trackName} from './course.js';
import {nameById} from './maps.js';
import {settingOf} from './settings.js';
import {START, carById, readLook, tidyLook} from './garage.js';
import {GAME_URL, LINKS, nameOf} from './online.js';

// `id` is the id of a map, or the UTC day of a daily track. The time goes last: a name may end in a dot, which chat apps leave out of a link.
// The car is a look from garage.js, without the parts at the end that are its own.
export const query = ({by, car, ms}) => new URLSearchParams({...by && {by}, ...car && {car: car.replace(/(\.own)+$/, '')}, beat: ms});
export const gameLink = lap => GAME_URL + '#challenge=' + lap.id + '&' + query(lap);
export const challengeLink = lap => LINKS + '/' + lap.id + '?' + query(lap);
// A picture has room for two digits of minutes.
export const LONGEST = 100 * 60000 - 1;

// What a link says, as {id, ms, by, car}, or null if it makes no sense. `by` is null for someone without a name, and `car` in links from before the cars.
// Links are not signed, so a time or a name in one is only what the link claims.
export function readChallenge(id, params) {
  const ms = Number(params.get('beat')), daily = /^\d{5}$/.test(id);
  if (!Number.isSafeInteger(ms) || ms < 1 || ms > LONGEST) return null;
  if (daily ? id < LAUNCH || id > dayKey() : !nameById(id)) return null;
  return {id: daily ? Number(id) : id, ms, by: nameOf(params.get('by')), car: params.get('car') ? tidyLook(params.get('car')) : null};
}

// The words of the preview, and what goes in its picture: the place, and for each line what to write there, or what else if that does not fit.
export function preview({id, ms, by, car}) {
  const daily = typeof id === 'number', setting = daily ? settingOf(id) : null, name = daily ? trackName(id) : nameById(id), time = fmt(ms), look = car ?? START;
  return {
    title: (by ? by + ' set ' : '') + time + ' on ' + name + '. Can you beat it?',
    about: (daily ? 'Daily #' + roundNumber(id) + ', ' + setting.name.toLowerCase() : 'Map pack') + '. Open the link to race the same track.',
    alt: (by ? by + ', ' : '') + time + ' on ' + name + ', beside a ' + carById(readLook(look).car).name + ' toy car.', look,
    place: daily ? 'daily-' + setting.id : 'map-' + id,
    words: {from: [...by ? [by + ' challenges you', 'From ' + by] : [], 'Can you beat this?'], time: [time, time.slice(0, -4)], track: [name.toUpperCase()]},
  };
}

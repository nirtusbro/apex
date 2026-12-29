// Challenge links: a lap to beat, on one track, from someone who may have a name.
// The link goes to the leaderboard server, because the game is a static page and would show the same preview for every link.
// The server answers with a page that has the lap in its preview, and sends whoever opens it on to the game.
import {LAUNCH, dayKey, fmt, roundNumber, trackName} from './course.js';
import {nameById} from './maps.js';
import {settingOf} from './settings.js';
import {GAME_URL, LIVE, nameOf} from './online.js';

// `id` is the id of a map, or the UTC day of a daily track. The time goes last: a name may end in a dot, which chat apps leave out of a link.
const query = ({id, by, ms}, more) => new URLSearchParams({...more && {challenge: id}, ...by && {by}, beat: ms});
export const gameLink = lap => GAME_URL + '#' + query(lap, true);
export const challengeLink = lap => LIVE ? LIVE + '/c/' + lap.id + '?' + query(lap) : gameLink(lap);

// What a link says, as {id, ms, by}, or null if it makes no sense. `by` is null for someone without a name.
// Links are not signed, so a time or a name in one is only what the link claims.
export function readChallenge(id, params) {
  const ms = Number(params.get('beat')), daily = /^\d{5}$/.test(id);
  if (!Number.isSafeInteger(ms) || ms < 1 || ms >= 86400000) return null;
  if (daily ? id < LAUNCH || id > dayKey() : !nameById(id)) return null;
  return {id: daily ? Number(id) : id, ms, by: nameOf(params.get('by'))};
}

// The words and the picture of the preview.
export function preview({id, ms, by}) {
  const daily = typeof id === 'number', setting = daily ? settingOf(id) : null, name = daily ? trackName(id) : nameById(id);
  return {
    title: (by ? by + ' set ' : '') + fmt(ms) + ' on ' + name + '. Can you beat it?',
    about: (daily ? 'Daily #' + roundNumber(id) + ', ' + setting.name.toLowerCase() : 'Map pack') + '. Open the link to race the same track.',
    image: GAME_URL + 'previews/challenge-' + (daily ? 'daily-' + setting.id : 'map-' + id) + '.jpg',
  };
}

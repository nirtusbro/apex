// Challenge links: a small site on Cloudflare Pages, in front of the game.
//
//   GET /:track?by=&car=&beat=       a page whose preview has the lap in it, and which opens the game on that track
//   GET /:track.jpg?by=&car=&beat=   the picture of that preview
//
// A track is the id of a map, or the UTC day of a daily track. Nothing is stored: all there is to know is in the link.
import {readChallenge, preview, gameLink, query} from '../../dist/js/challenge.js';
import {GAME_URL} from '../../dist/js/online.js';
import {assemble, sheetsOf, LINES, WIDTH, HEIGHT} from './card.js';

const KEEP = {'cache-control': 'public, max-age=604800'};
const esc = text => String(text).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

async function picture(env, {place, words, look}) {
  const part = async name => {
    const file = await env.ASSETS.fetch(new Request('https://files/cards/' + name + '.bin'));
    if (!file.ok) throw Error('No part ' + name);
    return file.arrayBuffer();
  };
  const names = Object.values(LINES).map(([face]) => face), car = sheetsOf(look);
  const [back, floor, ...rest] = await Promise.all([place, place + '-floor', ...names, ...car].map(part)), faces = Object.fromEntries(names.map((n, i) => [n, rest[i]]));
  return new Response(assemble(back, faces, words, floor, rest.slice(names.length), place), {headers: {...KEEP, 'content-type': 'image/jpeg'}});
}

// The apps that show previews read the tags and stop there, while a browser runs the script and goes on to the game.
function page(origin, lap, {title, about, alt}) {
  const tag = (key, value, by = 'property') => '<meta ' + by + '="' + key + '" content="' + esc(value) + '">\n', ask = '?' + query(lap);
  return new Response('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + esc(title) + '</title>\n' +
    tag('robots', 'noindex', 'name') + tag('description', about, 'name') + tag('theme-color', '#ff4532', 'name') + tag('og:type', 'website') + tag('og:site_name', 'Apex Drifters') + tag('og:title', title) + tag('og:description', about) +
    tag('og:url', origin + '/' + lap.id + ask) + tag('og:image', origin + '/' + lap.id + '.jpg' + ask) + tag('og:image:type', 'image/jpeg') + tag('og:image:width', WIDTH) + tag('og:image:height', HEIGHT) + tag('og:image:alt', alt) + tag('twitter:card', 'summary_large_image', 'name') +
    '<style>body{margin:0;min-height:100vh;display:grid;place-content:center;background:#15181d;font:600 1.25rem/1.4 sans-serif;text-align:center}a{color:#fff}</style>\n</head>\n' +
    '<body><a id="go" href="' + esc(gameLink(lap)) + '">' + esc(title) + '</a><script>location.replace(document.getElementById("go").href)</script></body></html>',
    {headers: {...KEEP, 'content-type': 'text/html; charset=utf-8'}});
}

export async function open(request, env) {
  const url = new URL(request.url), [, id, jpg] = url.pathname.match(/^\/([a-z0-9]{1,24})(\.jpg)?\/?$/) ?? [], lap = id && readChallenge(id, url.searchParams);
  // A mangled link still leads to the game.
  if (!lap) return Response.redirect(GAME_URL, 302);
  return jpg ? picture(env, preview(lap)) : page(url.origin, lap, preview(lap));
}

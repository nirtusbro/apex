// The links site without Cloudflare: the page, its picture and links that make no sense. Pictures need `node build.mjs` first.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {open} from './src/index.js';
import {typeface, measure, sheetsOf, PAINTED, ROOM, LINES, WIDTH, HEIGHT} from './src/card.js';
import {generate, dayKey, trackName, LAUNCH} from '../dist/js/course.js';
import {mapPack, nameById} from '../dist/js/maps.js';
import {SETTINGS} from '../dist/js/settings.js';
import {CARS, PARTS, START, tidyLook} from '../dist/js/garage.js';
import {GAME_URL, LINKS} from '../dist/js/online.js';
import {challengeLink, preview, LONGEST} from '../dist/js/challenge.js';

const part = name => { const b = readFileSync(new URL('public' + name, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const env = {ASSETS: {fetch: async r => ({ok: true, arrayBuffer: async () => part(new URL(r.url).pathname)})}};
const get = link => open(new Request(link), env), tag = (html, key) => html.match(new RegExp('="' + key + '" content="([^"]*)"'))?.[1];

// A link has the lap, the track and the challenger in its preview, and leads on to the game.
let link = challengeLink({id: 'kitchen', ms: 26913, by: 'Tess T'}), html = await (await get(link)).text();
assert.equal(link, LINKS + '/kitchen?by=Tess+T&beat=26913');
assert.equal(tag(html, 'og:title'), 'Tess T set 0:26.913 on Kitchen. Can you beat it?');
assert.equal(tag(html, 'og:image'), LINKS + '/kitchen.jpg?by=Tess+T&#38;beat=26913'); assert.ok(html.includes('href="' + GAME_URL + '#challenge=kitchen&#38;by=Tess+T&#38;beat=26913"'));
// The car goes along, without the parts that are its own. One that does not exist becomes one that does, and a link without a car still works.
link = challengeLink({id: 'kitchen', ms: 26913, by: 'Tess T', car: 'petit.pink.own.tall.own.own'}); assert.equal(link, LINKS + '/kitchen?by=Tess+T&car=petit.pink.own.tall&beat=26913');
html = await (await get(link)).text(); assert.equal(tag(html, 'og:image'), LINKS + '/kitchen.jpg?by=Tess+T&#38;car=petit.pink.own.tall&#38;beat=26913'); assert.equal(tag(html, 'og:image:alt'), 'Tess T, 0:26.913 on Kitchen, beside a Petit 16 toy car.');
assert.equal(challengeLink({id: 'kitchen', ms: 26913, car: START}), LINKS + '/kitchen?car=comet&beat=26913');
for (const car of ['', '&car=', '&car=tank.gold', '&car=' + encodeURIComponent('../../x')]) { html = await (await get(LINKS + '/kitchen?beat=26913' + car)).text(); assert.match(tag(html, 'og:image:alt'), /beside a Comet toy car/); assert.ok(!html.includes('tank') && !html.includes('..')); }
// No name, or one that is not allowed, and the link still works.
for (const by of ['', '&by=x', '&by=' + encodeURIComponent('"><script>')]) { html = await (await get(LINKS + '/kitchen?beat=26913' + by)).text(); assert.equal(tag(html, 'og:title'), '0:26.913 on Kitchen. Can you beat it?'); assert.ok(html.includes('#challenge=kitchen&#38;beat=26913"')); }
html = await (await get(challengeLink({id: LAUNCH, ms: 30000, by: 'Ada'}))).text(); assert.equal(tag(html, 'og:title'), 'Ada set 0:30.000 on ' + generate(LAUNCH).name + '. Can you beat it?'); assert.match(tag(html, 'og:description'), /^Daily #1, /);
// Anything else goes to the front page of the game.
for (const path of ['/', '/cellar?beat=1000', '/kitchen', '/kitchen?beat=1.5', '/kitchen.jpg?beat=' + (LONGEST + 1), '/cards/text.bin', '/' + (LAUNCH - 1) + '?beat=1000', '/' + (dayKey() + 1) + '?beat=1000']) { const r = await get(LINKS + path); assert.equal(r.status, 302, path); assert.equal(r.headers.get('location'), GAME_URL); }
// Names without the layout are the ones on the tracks.
const pack = mapPack(); for (const m of pack) assert.equal(nameById(m.id), m.name);
for (let d = LAUNCH; d < LAUNCH + 40; d++) assert.equal(trackName(d), generate(d).name);

if (!existsSync(new URL('public/cards/stamp.txt', import.meta.url))) { console.log('Passed the links. The pictures are not built, so they were not tested: run node build.mjs.'); process.exit(); }
// Every place has a picture: a whole JPEG, with a restart marker between all its pieces.
for (const id of [...pack.map(m => 'map-' + m.id), ...SETTINGS.map(s => 'daily-' + s.id)]) assert.ok(existsSync(new URL('public/cards/' + id + '.bin', import.meta.url)), id);
const picture = async lap => { const r = await get(challengeLink(lap).replace('?', '.jpg?')); assert.equal(r.headers.get('content-type'), 'image/jpeg'); return Buffer.from(await r.arrayBuffer()); };
for (const m of pack) {
  const jpg = await picture({id: m.id, ms: 26913, by: 'Tess T'}); let marks = 0;
  for (let i = 0; i < jpg.length - 1; i++) if (jpg[i] === 0xff && jpg[i + 1] >= 0xd0 && jpg[i + 1] <= 0xd7) assert.equal(jpg[i + 1], 0xd0 + marks++ % 8);
  assert.equal(marks, HEIGHT / 8 * 2 - 1); assert.deepEqual([jpg.readUInt16BE(0), jpg.readUInt16BE(jpg.length - 2)], [0xffd8, 0xffd9]);
}
// Daily links must keep the actual garage choices, including independent changes to each accessory.
{
  const lap = {id: LAUNCH, by: 'Tess T', ms: 26913}, base = await picture(lap);
  assert.ok(base.equals(await picture({...lap, car: START})));
  const variants = ['petit','petit.pink','petit.pink.mesh','petit.pink.mesh.tall','petit.pink.mesh.tall.duck','petit.pink.mesh.tall.duck.blue'];
  const rendered = new Set([base.toString('base64')]);
  for (const car of variants) rendered.add((await picture({...lap, car})).toString('base64'));
  assert.equal(rendered.size, variants.length + 1);
  for (const delta of [{by: 'Ada'}, {ms: 26914}]) assert.ok(!base.equals(await picture({...lap, ...delta})));
}
// Every part of every car has a sheet, and each of them shows. Parts that are its own are in the sheet of the paint.
for (const {id} of CARS) for (const [kind, {list}] of Object.entries(PARTS)) for (const p of list) for (const name of sheetsOf(tidyLook(id + Object.keys(PARTS).map(k => '.' + (k === kind ? p.id : 'own')).join('')))) assert.ok(existsSync(new URL('public/cards/' + name + '.bin', import.meta.url)), name);
for (const {id} of PARTS.paint.list) for (const wing of PAINTED) assert.ok(existsSync(new URL('public/cards/car-petit-wing-' + wing + '-' + id + '.bin', import.meta.url)), wing + ' ' + id);
{
  const seen = new Set(), looks = [...CARS.map(c => c.id), ...Object.values(PARTS).flatMap(({list}, i) => list.slice(1).map(p => 'petit' + '.own'.repeat(i) + '.' + p.id))];
  for (const car of looks) seen.add((await picture({id: 'kitchen', ms: 26913, car})).toString('base64'));
  assert.equal(seen.size, looks.length); assert.ok((await picture({id: 'kitchen', ms: 26913})).equals(await picture({id: 'kitchen', ms: 26913, car: START})));
}
// The words are part of the picture.
const one = await picture({id: 'kitchen', ms: 26913, by: 'Tess T'}); for (const lap of [{ms: 26914, by: 'Tess T'}, {ms: 26913, by: 'Tess U'}, {ms: 26913}]) assert.ok(!one.equals(await picture({id: 'kitchen', ...lap})));
// Every time under ten minutes and the name of every track fit. A longer time may go without its thousandths. A name of the player that does not fit, or is in another alphabet, makes way.
const fits = (line, text) => measure(typeface(part('/cards/' + LINES[line][0] + '.bin'), [text]), text) <= ROOM;
for (const digit of '0123456789') assert.ok(fits('time', '0:00.000'.replaceAll('0', digit)), digit);
assert.ok(fits('time', preview({id: 'attic', ms: LONGEST}).words.time.at(-1))); assert.ok(fits('time', '44:44'));
for (let d = LAUNCH; d < LAUNCH + 800; d++) assert.ok(fits('track', preview({id: d, ms: 1}).words.track[0]), trackName(d));
for (const m of pack) assert.ok(fits('track', m.name.toUpperCase()));
assert.ok(fits('from', 'Đorđe Živković challenges you')); assert.ok(fits('from', 'Владимир challenges you')); assert.ok(!fits('from', '太郎 challenges you')); await picture({id: 'attic', ms: 1, by: '太郎'});
console.log('Passed challenge links, their previews and their pictures.');

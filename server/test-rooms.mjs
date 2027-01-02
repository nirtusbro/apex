// The multiplayer rooms by themselves, and cars that bump into each other over a slow connection. No Cloudflare account, no network.
import assert from 'node:assert/strict';
import worker from './src/index.js';
import {rooms} from './rooms.mjs';
import {database} from './d1.mjs';
import {rulesOf, codeOf, newCode, worth, passwordOf, DRIVERS, LAPS, MINUTES, SECRET, TONGUE, POINTS} from '../dist/js/lobby.js';
import {Racer, Rival, pack, unpack, slotOf, BYTES} from '../dist/js/race.js';
import {Run} from '../dist/js/physics.js';
import {mapPack, mapIds} from '../dist/js/maps.js';
import {decide} from '../dist/js/bot.js';

const pack6 = mapPack();
assert.deepEqual(mapIds, pack6.map(m => m.id));

// --- Settings: whatever comes in, what comes out can be played ---
const usual = rulesOf();
assert.deepEqual(usual, {mode: 'race', size: 4, laps: 2, minutes: 3, maps: ['kitchen', 'bathroom', 'garage'], bumps: true, boost: true, apexes: true, launch: true, shuffle: false});
assert.deepEqual(rulesOf({size: 99, laps: -3, maps: ['attic', 'cellar', 'attic', 'kitchen'], bumps: false, boost: 'no', extra: 1}), {...usual, size: DRIVERS.max, laps: LAPS.min, maps: ['attic', 'kitchen'], bumps: false});
for (const odd of [null, 5, 'x', [], {maps: 'kitchen', size: NaN, laps: 1.5}]) assert.deepEqual(rulesOf(odd), usual);
assert.deepEqual(rulesOf({mode: 'attack', minutes: 60, password: 'x'}), {...usual, mode: 'attack', minutes: MINUTES.max}); assert.equal(rulesOf({mode: 'toString'}).mode, 'race');
assert.equal(passwordOf('  Žuti auto '), 'Žuti auto'); for (const none of ['', '  ', null, undefined, 7, {}, 'x'.repeat(SECRET + 1)]) assert.equal(passwordOf(none), null);
for (let i = 0; i < 200; i++) { const code = newCode(); assert.equal(codeOf(' ' + code.toLowerCase().slice(0, 2) + '-' + code.slice(2) + ' '), code); }
for (const bad of ['', 'ABCDE', 'KRTW', 'KRTWBB', null]) assert.equal(codeOf(bad), null);

// --- Rooms ---
const real = Date.now; let clock = Date.UTC(2026, 11, 29, 12); Date.now = () => clock;
const DB = database(), ROOMS = rooms({DB}), env = {ROOMS, DB}, settle = async () => { for (let i = 0; i < 30; i++) { await new Promise(r => setImmediate(r)); if (i % 10 === 5) await ROOMS.idle(); } };
// Time goes by. Whoever is in a race drives on meanwhile, at a leisurely pace, unless `parked`.
const drivers = [], driving = p => !p.parked && p.socket.readyState === 1 && p.room?.phase === 'racing' && p.room.racers[p.room.you]?.ms === null && !p.room.racers[p.room.you].out;
const later = async ms => {
  for (const end = clock + ms; clock < end;) {
    const on = drivers.filter(driving); clock += Math.min(end - clock, on.length ? 5000 : Infinity);
    for (const p of on) p.socket.send(pack({time: 1, x: 0, y: 0, z: 0, h: 0, vx: 0, vy: 0, vz: 0, w: 0, steer: 0, progress: p.far += p.pace ?? 50, mark: 0, power: 0, charge: 0, boost: 0, input: {x: 0, z: 1}, cones: []}));
    await settle(); await ROOMS.tick(); await settle();
  }
};
const ask = async (path, init) => { const reply = await worker.fetch(new Request('https://api.test' + path, init), env); return {status: reply.status, ...await reply.json()}; };
async function make(rules = {}) { const r = await ask('/v1/rooms', {method: 'POST', body: JSON.stringify(rules)}); assert.equal(r.status, 200); assert.equal(codeOf(r.code), r.code); return r.code; }
let passes = 0;
async function enter(code, name, more = {}) {
  const socket = ROOMS.connect(code), me = {socket, far: 0, moves: [], pass: (++passes).toString(16).padStart(32, '0'), say: async m => { socket.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); await settle(); }};
  socket.onmessage = ({data}) => { if (typeof data !== 'string') return me.moves.push(unpack(data)); const m = JSON.parse(data); if (m.t === 'room') me.room = m; else if (m.t === 'no') me.no = m.why; else me.last = m; };
  socket.onclose = ({code}) => me.closed = code;
  await settle(); await me.say({t: 'hello', v: TONGUE, pass: me.pass, name, paint: 1, ...more}); drivers.push(me); if (more.pass) me.pass = more.pass;
  return me;
}
const names = r => r.players.map(p => p.name).join(), points = r => Object.fromEntries(r.players.map(p => [p.name, p.points]));

let code = await make({maps: ['kitchen', 'attic'], laps: 1, size: 3});
const ada = await enter(code, 'Ada'), ben = await enter(code, ' Ben ');
assert.equal(ada.room.phase, 'lobby'); assert.equal(names(ada.room), 'Ada,Ben'); assert.equal(ada.room.host, ada.room.you); assert.notEqual(ben.room.you, ada.room.you); assert.deepEqual(ada.room.rules.maps, ['kitchen', 'attic']);
assert.ok(!JSON.stringify(ben.room).includes(ada.pass), 'nobody is told what would let them take a seat');
// Who does not get in: an old game, a name or a pass that will not do, a room that is not there, and one that is full.
assert.equal((await enter(code, 'Old', {v: TONGUE - 1})).no, 'old'); assert.equal((await enter(code, '<b>')).no, 'name'); assert.equal((await enter(code, 'Cy', {pass: 'x'})).no, 'name'); assert.equal((await enter('ZZZZZ', 'Cy')).no, 'gone');
const cy = await enter(code, 'Cy'), late = await enter(code, 'Dee'); assert.equal(late.no, 'full'); assert.equal(late.closed, 4000); assert.equal(names(ada.room), 'Ada,Ben,Cy');
// Only the host changes the settings, and never to fewer drivers than are there.
await ben.say({t: 'rules', rules: {laps: 5}}); assert.equal(ada.room.rules.laps, 1); await ben.say({t: 'start'}); assert.equal(ada.room.phase, 'lobby');
await ada.say({t: 'rules', rules: {...ada.room.rules, size: 2, bumps: false}}); assert.equal(ben.room.rules.size, 3); assert.equal(ben.room.rules.bumps, false);
await ben.say({t: 'paint', paint: 3}); assert.equal(ada.room.players[1].paint, 3); await ben.say({t: 'paint', paint: 9}); assert.equal(ada.room.players[1].paint, 3); assert.equal(ada.room.players[1].look, undefined);
// A car from a pack is a line of text. Whatever does not exist is put right, and a number alone is an older game.
await ben.say({t: 'paint', paint: 0, look: 'petit.pink.mesh.own.<b>.own'}); assert.equal(ada.room.players[1].look, 'petit.pink.mesh.own.own.own'); await ben.say({t: 'paint', paint: 1, look: 'x'.repeat(1000)}); assert.equal(ada.room.players[1].look, 'comet.own.own.own.own.own'); await ben.say({t: 'paint', paint: 3}); assert.equal(ada.room.players[1].look, undefined);
// Everyone sees everyone's ping, as long as it is one. It is answered while the room sleeps, and by itself does not keep a room open.
await ben.say({t: 'ping', ms: 48}); assert.equal(ada.room.players[1].ping, 48); for (const ms of [0, -5, 1e6, 1.5, 'x', null]) await ben.say({t: 'ping', ms}); assert.equal(ada.room.players[1].ping, 48);
{ const {until} = ada.room; clock += 1000; await ben.say({t: 'ping', ms: 60}); assert.equal(ada.room.players[1].ping, 60); assert.equal(ada.room.until, until); }
for (const junk of ['{', 'null', '[]', '7', '{"t":"nope"}', 'x'.repeat(5000)]) ben.socket.send(junk);
await settle(); assert.equal(ben.closed, undefined);
// The host closes the tab for a moment: someone stands in, and the room is theirs again when they are back in their seat.
ada.socket.close(); await settle(); assert.equal(ben.room.host, ben.room.you); assert.equal(ben.room.players[0].here, false);
const ada2 = await enter(code, 'Ada', {pass: ada.pass}); assert.equal(ada2.room.you, ada.room.you); assert.equal(ben.room.host, ada2.room.you);
// The same seat opened twice belongs to the newer one.
const ada3 = await enter(code, 'Ada', {pass: ada.pass}); assert.equal(ada2.closed, 4001); assert.equal(names(ada3.room), 'Ada,Ben,Cy'); assert.ok(ada3.room.players[0].here);

// A race. Nobody moves off before everyone is ready.
await ada3.say({t: 'start'}); let r = ben.room; assert.equal(r.phase, 'loading'); assert.deepEqual(r.order, ['kitchen', 'attic']); assert.deepEqual(Object.values(r.racers).map(x => x.slot).sort(), [0, 1, 2]);
await ada3.say({t: 'rules', rules: {laps: 5}}); assert.equal(ben.room.rules.laps, 1, 'the settings stand once it starts');
const car = new Racer(pack6[1]), position = () => pack(car);
await ben.say(position()); assert.equal(ada3.moves.length, 0, 'no positions before the race');
await ada3.say({t: 'ready'}); await ben.say({t: 'ready'}); assert.equal(ben.room.phase, 'loading');
await ben.say({t: 'sync', c: 12}); assert.deepEqual(ben.last, {t: 'sync', c: 12, s: clock});
// One driver never gets there. The race does not wait for ever.
await later(21000); r = ben.room; assert.equal(r.phase, 'racing'); assert.equal(r.green, clock + 3000);
// Positions go to the others, marked with whose they are, and not back. They survive the room going to sleep.
ROOMS.sleep(code); await ben.say(position()); assert.equal(ada3.moves.length, 1); assert.equal(cy.moves.length, 1); assert.equal(ben.moves.length, 0); assert.equal(ada3.moves[0].seat, r.players[1].seat);
await ben.say(new Uint8Array(BYTES + 4).buffer); await ben.say(new Uint8Array(3).buffer); assert.equal(ada3.moves.length, 1);
for (let i = 0; i < 100; i++) ben.socket.send(position());
await settle(); assert.ok(ada3.moves.length < 45, 'a flood is not passed on');
await ada3.say({t: 'finish', ms: 1}); assert.equal(ben.room.racers[ada3.room.you].ms, null, 'nobody finishes before the start');
await later(33000); await ben.say({t: 'finish', ms: 29950, best: 29950}); assert.equal(ben.room.racers[ben.room.you].ms, 29950); assert.equal(ben.room.phase, 'racing');
await later(1000); await ada3.say({t: 'finish', ms: 5, best: 9e9}); r = ben.room; assert.equal(r.racers[ada3.room.you].ms, 31000, 'a time that cannot be is the time on the clock here'); assert.equal(r.racers[ada3.room.you].best, null);
// The last one gets a while longer, and no more.
await later(15000); assert.equal(ben.room.phase, 'racing'); await later(10000); r = ben.room; assert.equal(r.phase, 'scores');
assert.deepEqual(points(r), {Ada: POINTS[1], Ben: POINTS[0], Cy: 0}); assert.equal(r.racers[cy.room.you].ms, null); assert.equal(r.wait, 10000);
// The next race starts with the last at the front. Someone dropping out does not end it for them at once.
await ben.say({t: 'start'}); assert.equal(ada3.room.phase, 'scores'); await ada3.say({t: 'start'}); r = ben.room; assert.equal(r.race, 1); assert.equal(r.racers[cy.room.you].slot, 0); assert.equal(r.racers[ben.room.you].slot, 2);
for (const p of [ada3, ben, cy]) await p.say({t: 'ready'});
assert.equal(ben.room.phase, 'racing', 'no waiting when everyone is ready'); await later(50000); await ada3.say({t: 'finish', ms: 45900}); await cy.say({t: 'out'});
ben.socket.close(); await settle(); assert.equal(ada3.room.phase, 'racing'); await later(4000);
const ben2 = await enter(code, 'Ben', {pass: ben.pass}); assert.equal(ben2.room.phase, 'racing'); await ben2.say({t: 'finish', ms: 49000});
r = ben2.room; assert.equal(r.phase, 'scores'); assert.deepEqual(points(r), {Ada: POINTS[1] + POINTS[0], Ben: POINTS[0] + POINTS[1], Cy: 0});
await ada3.say({t: 'start'}); assert.equal(ada3.room.phase, 'scores', 'that was the last map'); await ada3.say({t: 'lobby'}); r = ada3.room; assert.equal(r.phase, 'lobby'); assert.deepEqual(points(r), {Ada: 0, Ben: 0, Cy: 0});
// Someone who does not come back is given up on.
await ada3.say({t: 'start'}); for (const p of [ada3, ben2, cy]) await p.say({t: 'ready'});
await later(40000); await ada3.say({t: 'finish', ms: 35900}); await ben2.say({t: 'finish', ms: 35950}); cy.socket.close(); await settle(); assert.equal(ada3.room.phase, 'racing'); await later(10001); assert.equal(ada3.room.phase, 'scores');
// The seat of someone who is away goes to whoever needs it. Leaving for good gives it up at once, and passes the room on.
await ada3.say({t: 'lobby'}); const dee = await enter(code, 'Dee'); assert.equal(names(dee.room), 'Ada,Ben,Dee');
await ada3.say({t: 'leave'}); assert.equal(names(dee.room), 'Ben,Dee'); assert.equal(dee.room.host, ben2.room.you);
await dee.say({t: 'leave'}); await ben2.say({t: 'start'}); assert.equal(ben2.room.phase, 'lobby', 'nobody races alone');
// A room nobody uses goes away, with a word to whoever left it open.
await later(59 * 60000); assert.equal(ben2.closed, undefined); await later(2 * 60000); assert.equal(ben2.no, 'idle'); assert.equal((await enter(code, 'Ben')).no, 'gone'); assert.equal(ROOMS.all.get(code).data.size, 0);
// So does an empty one, but not before a friend had the time to open the link in another app.
code = await make(); const eve = await enter(code, 'Eve'); eve.socket.close(); await settle(); await later(14 * 60000); const eve2 = await enter(code, 'Eve', {pass: eve.pass}); assert.equal(eve2.room.host, eve2.room.you);
eve2.socket.close(); await settle(); await later(16 * 60000); assert.equal((await enter(code, 'Eve')).no, 'gone');
// The next map starts by itself, whether or not the host is there, and whoever comes or goes meanwhile does not put it off.
{
  const code = await make({maps: ['kitchen', 'attic', 'garage'], laps: 1}), a = await enter(code, 'Ada'), b = await enter(code, 'Ben');
  const race = async (...who) => { for (const p of who) await p.say({t: 'ready'}); await later(40000); for (const p of who) await p.say({t: 'finish', ms: 36000}); };
  await a.say({t: 'start'}); await race(a, b); assert.equal(b.room.phase, 'scores'); assert.equal(b.room.wait, 10000);
  await later(4000); const c = await enter(code, 'Cy'); assert.equal(c.room.wait, 6000); ROOMS.sleep(code); a.socket.close(); await settle(); assert.equal(b.room.wait, 6000);
  await later(5000); assert.equal(b.room.phase, 'scores'); await later(1000); assert.equal(b.room.phase, 'loading'); assert.equal(b.room.race, 1); assert.equal(Object.keys(b.room.racers).length, 2);
  // Nobody is sent off alone. The ten seconds start over once there is someone to race, and after the last map nothing starts.
  await race(b, c); await c.say({t: 'leave'}); assert.equal(b.room.phase, 'scores'); assert.equal(b.room.wait, 0); await later(60000); assert.equal(b.room.phase, 'scores');
  const back = await enter(code, 'Ada', {pass: a.pass}); assert.equal(back.room.wait, 10000); await later(10000); assert.equal(b.room.race, 2);
  await race(back, b); assert.equal(b.room.phase, 'scores'); assert.equal(b.room.wait, 0); await later(60000); assert.equal(b.room.phase, 'scores');
}
// A shuffled series has every map once.
code = await make({maps: mapIds, shuffle: true}); { const a = await enter(code, 'Ada'); await enter(code, 'Ben'); await a.say({t: 'start'}); assert.deepEqual([...a.room.order].sort(), [...mapIds].sort()); }
// --- Modes ---
// A room with these drivers in it, all on the grid, and the light just turned green.
async function grid(rules, ...who) {
  const code = await make({maps: ['kitchen'], ...rules, size: 6}), all = []; for (const name of who) all.push(await enter(code, name));
  await all[0].say({t: 'start'}); for (const p of all) await p.say({t: 'ready'}); assert.equal(all[0].room.phase, 'racing'); clock = all[0].room.green;
  for (const p of all) p.me = () => p.room.racers[p.room.you];
  return Object.assign(all, {code, room: () => all[0].room});
}
const table = r => Object.entries(r.racers).sort(([, a], [, b]) => a.place - b.place).map(([id, x]) => r.players.find(p => p.id === id).name + ' ' + x.points).join();
const lap = (p, n, at, more) => p.say({t: 'lap', n, at, best: 30000, score: 0, ...more});
// Time attack: the best lap counts, also from someone who gives up. Nobody is done before the time is up.
{
  const all = await grid({mode: 'attack', minutes: 1}, 'Ada', 'Ben', 'Cy', 'Dee'), [a, b, c] = all, green = clock;
  await later(30000); await lap(a, 1, 30000, {best: 30000}); await lap(b, 1, 29000, {best: 29000}); await a.say({t: 'finish', ms: 30000, best: 9000}); assert.equal(a.me().ms, null); assert.equal(a.me().best, 30000);
  await later(28500); await lap(a, 2, 58500, {best: 28500}); await lap(a, 2, 58500, {best: 1}); assert.equal(a.me().laps, 2, 'the same lap twice is one lap'); assert.equal(a.me().best, 28500);
  await c.say({t: 'out'}); await later(8000); await b.say({t: 'finish', ms: 66500, best: 28900}); assert.equal(b.me().ms, 66500); await a.say({t: 'finish', ms: 66500, best: 28500}); assert.equal(all.room().phase, 'racing', 'Dee may still finish the lap');
  await later(green + 60000 + 76000 - clock); assert.equal(all.room().phase, 'scores'); assert.equal(table(all.room()), 'Ada 10,Ben 8,Cy 0,Dee 0');
}
// Drift contest: the most points. None are worth none, and points from laps before a connection was lost still count.
{
  const all = await grid({mode: 'drift', minutes: 1}, 'Ada', 'Ben', 'Cy'), [a, b, c] = all;
  await later(30000); await lap(c, 1, 30000, {score: 900}); c.socket.close(); await settle(); await later(30000);
  await a.say({t: 'finish', ms: 60000, best: 30000, score: 700}); await b.say({t: 'finish', ms: 60000, best: 29000, score: 0}); await later(1); assert.equal(table(all.room()), 'Cy 10,Ada 8,Ben 0');
}
// Knockout: the last over the line is out, lap by lap.
{
  const all = await grid({mode: 'knockout'}, 'Ada', 'Ben', 'Cy', 'Dee'), [a, b, c, d] = all;
  await later(31000); await lap(a, 1, 30000); await lap(b, 1, 30500); await a.say({t: 'finish', ms: 30000, best: 30000}); assert.equal(a.me().ms, null, 'only the server ends a knockout');
  // A photo finish: the news of the slower car gets here first.
  await lap(d, 1, 30900); assert.equal(c.me().out, null); await later(300); await lap(c, 1, 30800); assert.equal(c.me().out, null); assert.equal(d.me().out, 'last'); assert.equal(d.me().on, 1); assert.equal(all.room().phase, 'racing');
  // Out is out. The one who is far behind is out as soon as the others are over the line, and a moment has passed.
  await lap(d, 2, 40000); assert.equal(d.me().laps, 1); await later(29700); await lap(a, 2, 60500); await lap(c, 2, 60900); assert.equal(b.me().out, null); ROOMS.sleep(all.code); await later(700); assert.equal(b.me().out, 'last'); assert.equal(b.me().on, 2);
  // The leader stalls on the last lap.
  await later(30000); await lap(c, 3, 91000); await later(700); assert.equal(a.me().out, 'last'); assert.equal(all.room().phase, 'scores'); assert.equal(table(all.room()), 'Cy 10,Ada 8,Ben 6,Dee 5');
}
// Giving up and losing the connection count as going out. So does standing still: the first over the line starts a clock for the rest.
{
  const all = await grid({mode: 'knockout'}, 'Ada', 'Ben', 'Cy', 'Dee', 'Eve'), [a, b, c, d, e] = all;
  await later(5000); await d.say({t: 'out'}); assert.equal(d.me().out, 'left'); e.socket.close(); await settle(); await later(10001); assert.equal(all.room().racers[e.room.you].out, 'gone'); assert.equal(all.room().phase, 'racing');
  await later(15000); await lap(a, 1, 30000); await later(19000); assert.equal(b.me().out, null); await later(2000); assert.equal(b.me().out, 'last'); assert.equal(c.me().out, 'last'); assert.equal(all.room().phase, 'scores'); assert.match(table(all.room()), /^Ada 10,(Ben|Cy) 8,(Ben|Cy) 6,Eve 5,Dee 4$/);
}
{
  // Nobody moves at all: it ends anyway. When all but one leave, that one has won.
  const still = await grid({mode: 'knockout'}, 'Ada', 'Ben'); for (const p of still) p.parked = true; await later(14000); assert.equal(still.room().phase, 'racing'); await later(1000); assert.equal(still.room().phase, 'scores');
  const all = await grid({mode: 'knockout'}, 'Ada', 'Ben'); await later(5000); await all[0].say({t: 'out'}); assert.equal(all.room().phase, 'scores'); assert.equal(table(all.room()), 'Ben 10,Ada 8');
  // Laps the server missed while the connection was down can be told afterwards.
  const [a, b] = await grid({mode: 'knockout'}, 'Ada', 'Ben', 'Cy'); await later(29000); a.socket.close(); await settle(); await later(3000); const back = await enter(a.room.code, 'Ada', {pass: a.pass}); await lap(back, 1, 30000); assert.equal(b.room.racers[a.room.you].laps, 1);
}
// Getting nowhere: parked, crawling and going backwards all end the same way, in any mode, and a slow driver has nothing to fear.
{
  const all = await grid({maps: ['kitchen', 'attic'], laps: 5}, 'Ada', 'Ben', 'Cy', 'Dee', 'Eve'), [a, b, c, d, e] = all; a.parked = true; b.pace = 10; c.pace = -50; d.pace = 14;
  await later(14999); for (const p of all) assert.equal(p.me().out, null); await later(1); for (const p of [a, b, c]) assert.equal(p.me().out, 'idle'); assert.equal(all.room().phase, 'racing');
  await later(60000); assert.equal(d.me().out, null, 'slow is not idle'); assert.equal(e.me().out, null);
  // The room goes to sleep with a car standing on the track, and still knows.
  d.parked = e.parked = true; ROOMS.sleep(a.room.code); await later(15000); assert.equal(all.room().phase, 'scores'); assert.equal(e.me().out, 'idle'); assert.equal(table(all.room()).replace(/\w+ /g, ''), '0,0,0,0,0');
  // Nobody is there to race, so the next map waits. One is not enough. Idle drivers do not come along, and the host is someone who is there.
  await later(60000); assert.equal(a.room.phase, 'scores'); assert.equal(a.room.wait, 0); await d.say({t: 'back'}); assert.equal(a.room.wait, 0); assert.equal(a.room.host, d.room.you);
  await e.say({t: 'back'}); assert.equal(a.room.wait, 10000); await later(10000); assert.equal(a.room.phase, 'loading'); assert.deepEqual(Object.keys(a.room.racers).sort(), [d.room.you, e.room.you].sort());
  // Back in the middle of a race is in time for the next one, and the room is the host's again.
  await a.say({t: 'back'}); assert.equal(a.room.host, a.room.you); assert.equal(a.room.racers[a.room.you], undefined); assert.equal(a.room.players[0].idle, false);
  d.parked = e.parked = false; d.pace = 50; for (const p of [d, e]) await p.say({t: 'ready'}); await later(40000); for (const p of [d, e]) await p.say({t: 'finish', ms: 36000}); assert.equal(a.room.phase, 'scores');
  await a.say({t: 'lobby'}); await a.say({t: 'start'}); assert.equal(Object.keys(a.room.racers).length, 3, 'whoever is still idle sits out');
}
{
  // What was driven before still counts against the clock. A lost connection is not standing still, and the time starts again after it.
  const all = await grid({mode: 'drift', minutes: 2}, 'Ada', 'Ben'), [a, b] = all; await later(30000); await lap(a, 1, 30000, {score: 700}); a.parked = true; await later(15000); assert.equal(a.me().out, 'idle'); assert.equal(b.me().out, null);
  await later(60000); await later(16000); await b.say({t: 'finish', ms: 120000, best: 29000, score: 300}); assert.equal(table(all.room()), 'Ada 10,Ben 8');
  const more = await grid({laps: 5}, 'Ada', 'Ben'), [c, d] = more; await later(10000); c.socket.close(); await settle(); await later(9000); const back = await enter(c.room.code, 'Ada', {pass: c.pass}); back.parked = true;
  await later(14000); assert.equal(d.room.racers[c.room.you].out, null); await later(1000); assert.equal(d.room.racers[c.room.you].out, 'idle');
}
assert.equal(worth('race', {ms: null, out: 'left'}), null); assert.ok(worth('knockout', {out: null}) < worth('knockout', {out: 'last', fell: 3})); assert.ok(worth('knockout', {out: 'last', fell: 3}) < worth('knockout', {out: 'left', fell: 1}));
// --- Passwords ---
{
  const code = await make({password: ' tajna ', laps: 3}), a = await enter(code, 'Ada', {password: 'tajna'}); assert.equal(a.room.locked, true); assert.equal(a.room.rules.laps, 3);
  for (const password of [undefined, null, '', 'Tajna', 7, {}, 'x'.repeat(99)]) { const no = await enter(code, 'Ben', {password}); assert.equal(no.no, 'locked'); assert.equal(no.room, undefined); assert.equal(no.closed, 4000); }
  assert.equal(names(a.room), 'Ada'); const b = await enter(code, 'Ben', {password: 'tajna '}); assert.equal(names(b.room), 'Ada,Ben');
  // Neither the password nor its hash goes to anyone, and the password itself is not even stored.
  const kept = JSON.stringify([...ROOMS.all.get(code).data.values()]), {lock} = ROOMS.all.get(code).data.get('room'); assert.ok(!kept.includes('tajna')); assert.match(lock, /^[0-9a-f]{64}$/); assert.ok(!JSON.stringify([a.room, b.room]).includes(lock));
  // One guess for each connection, however fast they come.
  const cy = ROOMS.connect(code), heard = []; cy.onmessage = ({data}) => heard.push(JSON.parse(data).t); await settle(); for (const password of ['a', 'b', 'tajna']) if (cy.readyState === 1) cy.send(JSON.stringify({t: 'hello', v: TONGUE, pass: 'c'.repeat(32), name: 'Cy', password})); await settle(); assert.deepEqual(heard, ['no']); assert.equal(names(a.room), 'Ada,Ben');
  // Only the host changes it. Whoever has a seat gets back in without it.
  await b.say({t: 'password', password: 'x'}); assert.equal((await enter(code, 'Cy', {password: 'x'})).no, 'locked'); await a.say({t: 'password', password: 'nova'}); assert.equal((await enter(code, 'Cy', {password: 'tajna'})).no, 'locked');
  b.socket.close(); await settle(); assert.equal((await enter(code, 'Ben', {pass: b.pass})).room.players.length, 2);
  await a.say({t: 'password', password: ''}); assert.equal(a.room.locked, false); assert.equal(names((await enter(code, 'Cy')).room), 'Ada,Ben,Cy');
}
// --- The public list ---
{
  for (let i = 0; i < 3; i++) await later(80 * 60000);
  const list = async () => (await ask('/v1/rooms')).rooms, find = async code => (await list()).find(r => r.code === code), count = () => DB.raw.prepare('SELECT COUNT(*) AS n FROM rooms').get().n;
  assert.deepEqual(await list(), []); assert.equal(count(), 0, 'closed rooms take their rows with them');
  // A room is there as soon as someone is in it, with what one would want to know, and nothing that lets anyone take a seat.
  const code = await make({maps: ['attic'], laps: 3, size: 2}); assert.deepEqual(await list(), []);
  const a = await enter(code, 'Ada'), about = {code, host: 'Ada', mode: 'race', maps: ['attic'], laps: 3, minutes: 3, size: 2, here: 1, racing: false, locked: false}; assert.deepEqual(await list(), [about]);
  clock += 1000; const safe = await make({password: 'tajna'}), c = await enter(safe, 'Cy', {password: 'tajna'}); clock += 1000; const free = await make(), d = await enter(free, 'Dee');
  assert.equal((await find(safe)).locked, true); assert.ok(!JSON.stringify(DB.raw.prepare('SELECT * FROM rooms').all()).match(new RegExp('tajna|' + a.pass + '|[0-9a-f]{64}')));
  // Where anyone can walk in comes first, then the newest. A full room and a locked one come after.
  assert.deepEqual((await list()).map(r => r.code), [free, code, safe]);
  const b = await enter(code, 'Ben'); assert.equal((await find(code)).here, 2); assert.deepEqual((await list()).map(r => r.code), [free, safe, code]);
  await a.say({t: 'start'}); assert.equal((await find(code)).racing, true);
  // Nothing is written while nothing changes that the list shows.
  const {seen} = DB.raw.prepare('SELECT seen FROM rooms WHERE code = ?').get(code); clock += 500; await a.say({t: 'ready'}); await b.say({t: 'ready'}); assert.equal(DB.raw.prepare('SELECT seen FROM rooms WHERE code = ?').get(code).seen, seen);
  // The host goes, and the one who is left is named instead. With nobody there it is off the list, and back when someone returns.
  await a.say({t: 'leave'}); assert.equal((await find(code)).host, 'Ben'); b.socket.close(); await settle(); assert.equal(await find(code), undefined);
  ROOMS.sleep(code); const back = await enter(code, 'Ben', {pass: b.pass}); assert.equal((await find(code)).here, 1);
  // A room that could not say it was closing is not believed for ever, and a database that is down does not stop a room.
  const {prepare} = DB, {error} = console; DB.prepare = () => { throw Error('down'); }; console.error = () => {}; await back.say({t: 'rules', rules: {laps: 5}}); await back.say({t: 'leave'}); DB.prepare = prepare; console.error = error;
  assert.equal(back.closed, 1000); assert.ok(await find(code)); clock += 81 * 60000; assert.equal(await find(code), undefined);
}
// Not a room, not a WebSocket, and a server without rooms.
assert.equal((await ask('/v1/rooms/ABCDE')).status, 404); assert.equal((await ask('/v1/rooms/' + code)).status, 426);
assert.equal((await worker.fetch(new Request('https://api.test/v1/rooms', {method: 'POST', body: '{}'}), {})).status, 503);
Date.now = real;

// --- Cars ---
const plan = (pace, drift = false) => ({wide: 1.2, apex: 2.3, exit: 1.2, look: .42, gain: 1.4, damp: .2, pace, brake: .4, drift, early: .2, release: .4});
// With one lap and every rule on, a racer alone drives exactly like the cars everywhere else in the game.
for (const course of pack6) {
  const alone = new Run(course), racer = new Racer(course), memo = {};
  Object.assign(racer, {x: alone.x, z: alone.z, d: alone.d, index: alone.index});
  while (!alone.finished && alone.time < 90) { const input = decide(alone, plan(4.3), alone.next, memo); alone.step(input); racer.step(input); }
  assert.ok(alone.finished && racer.finished); assert.equal(racer.time, alone.time, course.name); assert.equal(racer.best, Math.round(alone.time * 1000));
  // The whole grid is on the road, on the straight before the line, with room between the cars.
  const slots = Array.from({length: DRIVERS.max}, (_, i) => slotOf(course, i));
  for (const [i, s] of slots.entries()) { assert.ok(Math.abs(course.at(s.d).k) < 1e-6); for (const t of slots.slice(0, i)) assert.ok(Math.hypot(s.x - t.x, s.z - t.z) > 2.2); }
}
const scores = [];
// Laps, markers and boost.
function solo(course, options, drift) {
  const run = new Racer(course, options), memo = {}, seen = {};
  while (!run.finished && run.time < 200) { const a = decide(run, plan(4.3, drift), run.next, memo); run.step(a); for (const e of run.events.splice(0)) seen[e.type] = (seen[e.type] ?? 0) + 1; }
  assert.ok(run.finished); return {run, seen};
}
{
  const {run, seen} = solo(pack6[1], {laps: 3, rules: {}}, true); assert.equal(seen.lap, 2); assert.ok(run.best * 3 < run.time * 1000 + 2 && run.best > 20000); assert.ok(seen.cone && seen.boost);
  assert.ok(Math.abs(run.progress - 3 * pack6[1].length) < 1);
  const bare = solo(pack6[1], {laps: 2, rules: {apexes: false, boost: false}}, true).seen; assert.equal(bare.cone ?? 0, 0); assert.equal(bare.miss ?? 0, 0); assert.equal(bare.boost ?? 0, 0); assert.equal(bare.charge ?? 0, 0);
}
// The modes on the track. A time attack lets a lap begun in time finish, a drift contest stops on the second, and a knockout goes on.
{
  const {run, seen} = solo(pack6[1], {limit: 60, rules: {mode: 'attack'}}); assert.ok(run.time > 60 && run.time < 60 + run.best / 1000 + 5); assert.ok(seen.lap >= 1); assert.equal(run.mark, run.best); assert.equal(new Racer(pack6[1], {limit: 60, rules: {mode: 'attack'}}).mark, 0);
  const contest = drift => solo(pack6[1], {limit: 60, rules: {mode: 'drift'}}, drift).run, wild = contest(true), tidy = contest(false); assert.ok(Math.abs(wild.time - 60) < .02); assert.ok(wild.score > 300 && wild.score > 2 * tidy.score, 'sliding pays: ' + wild.score + ' and ' + tidy.score); assert.equal(wild.pot, 0); assert.equal(wild.mark, wild.score); scores.push(wild.score, tidy.score);
  const last = new Racer(pack6[1], {rules: {mode: 'knockout'}}), memo = {}; while (last.time < 100) last.step(decide(last, plan(4.3), last.next, memo)); assert.ok(!last.finished && last.lap > 2);
}
// A wall takes the slide in progress and nothing else, and spinning on the spot is worth little.
{
  const run = new Racer(pack6[1], {limit: 60, rules: {mode: 'drift'}}); run.score = 500; run.pot = 200; run.slide(true); assert.equal(run.score, 500); assert.equal(run.pot, 0); assert.deepEqual(run.events.splice(0).map(e => [e.type, e.points]), [['spill', 200]]);
  run.pot = 120; run.drifting = false; run.slide(false); assert.equal(run.score, 620); assert.equal(run.events.at(-1).type, 'bank');
  const donut = new Racer(pack6[1], {limit: 60, rules: {mode: 'drift'}}); while (!donut.finished) donut.step({x: 1, z: 1, slide: true}); assert.ok(donut.score < scores[0] / 3, 'donuts: ' + donut.score); scores.push(donut.score);
}
// Positions survive the trip, and nonsense does not.
{
  const run = new Racer(pack6[0], {slot: 3}); for (let i = 0; i < 200; i++) run.step({x: .3, z: 1, slide: i > 100});
  const p = unpack(pack(run)); for (const k of ['x', 'y', 'z', 'h', 'vx', 'vz', 'w', 'steer']) assert.ok(Math.abs(p[k] - run[k]) < 1e-3, k); assert.equal(p.mark, 0); assert.equal(p.drifting, run.drifting); assert.equal(p.done, false);
  for (const k of ['power', 'charge', 'boost']) assert.ok(Math.abs(p[k] - run[k]) < 1e-3, k); assert.ok(Math.abs(p.input.x - .3) < 1e-6); assert.equal(p.input.z, 1); assert.equal(p.input.slide, true); assert.equal(p.ping, 0); assert.equal(unpack(pack(run, 85)).ping, 85);
  const bad = new Float32Array(BYTES / 4); bad[2] = NaN; assert.equal(unpack(bad.buffer), null); bad[2] = 1e9; assert.equal(unpack(bad.buffer), null); assert.equal(unpack(new ArrayBuffer(8)), null);
}
// One message is enough to follow a car for as long as its driver keeps pressing the same keys: through slides, walls, markers, boosts and over the
// line. What is left comes from rounding, when one of the two lands or clips a marker a tick earlier. Without news it stops being driven on, and a car that is done rolls out.
for (const course of pack6) for (const rules of [{}, {boost: false, apexes: false}]) {
  const run = new Racer(course, {slot: 1, laps: 2, rules}), memo = {}; let input, seen = null, sent = 0, far = 0, held = 0;
  while (!run.finished && run.time < 200) {
    // New keys every third of a second, and word of it the tick after.
    if (run.ticks % 40 === 0) input = decide(run, plan(4.5, true), run.next, memo);
    run.step(input);
    if (run.ticks % 40 === 1) { seen = new Rival(course, 1, rules); seen.take(unpack(pack(run))); sent = run.time; }
    else if (run.time - sent < .32 && !run.finished) { seen.at(run.time); held++; far = Math.max(far, Math.hypot(seen.x - run.x, seen.z - run.z), Math.abs(seen.progress - run.progress), Math.abs(seen.y - run.y)); }
  }
  assert.ok(run.finished && held > 5000); assert.ok(far < .1, course.name + ' is followed to within ' + far);
  const {x, z} = seen.at(sent + 1); seen.at(sent + 2); assert.ok(Math.hypot(seen.x - x, seen.z - z) < 1e-6);
  const over = new Rival(course, 1, rules); over.take(unpack(pack(run))); assert.ok(over.done && !over.solid); over.at(run.time + .2); assert.ok(over.progress > run.progress && over.speed < run.speed);
}
// Several browsers, each with its own idea of where the others are, `lag` seconds behind.
function race(course, {n, lag, bumps}) {
  const cars = Array.from({length: n}, (_, i) => new Racer(course, {slot: i, laps: 1, rules: {bumps}})), views = cars.map((_, i) => cars.map((_, j) => i === j ? null : new Rival(course, j)));
  const memos = cars.map(() => ({})), errors = []; let mail = [], hits = 0, deep = 0, ticks = 0; cars.forEach((c, i) => c.others = views[i].filter(Boolean));
  for (let k = 0; k < 120 * 90 && !cars.every(c => c.finished); k++) {
    mail = mail.filter(m => m.at > k || (views[m.to][m.from].take(unpack(m.data)), false));
    cars.forEach((c, i) => {
      if (c.finished) return;
      c.step(decide(c, plan(4.7 - .2 * i), c.next, memos[i])); hits += c.events.splice(0).filter(e => e.type === 'bump').length;
      assert.ok(Math.abs(c.side) <= course.wall && Number.isFinite(c.x + c.h), 'pushed off the track');
      if (k % 8 === i) for (let j = 0; j < n; j++) if (j !== i) mail.push({at: k + lag * 120, to: j, from: i, data: pack(c)});
    });
    cars.forEach((c, i) => cars.forEach((o, j) => {
      if (i === j || c.finished || o.finished) return;
      const v = views[i][j].at(c.time); errors.push(Math.hypot(v.x - o.x, v.z - o.z)); ticks++;
      if (Math.hypot(c.x - o.x, c.z - o.z) < .6) deep++;
    }));
  }
  assert.ok(cars.every(c => c.finished), course.name + ': everyone gets round'); errors.sort((a, b) => a - b);
  return {hits, usual: errors[errors.length >> 1], most: errors[errors.length * .95 | 0], deep: deep / ticks};
}
const report = [];
for (const course of pack6) {
  const good = race(course, {n: 4, lag: .05, bumps: true}); report.push(good.usual);
  assert.ok(good.usual < .12 && good.most < .6, course.name + ' ' + JSON.stringify(good)); assert.ok(good.hits > 0); assert.ok(good.deep < .02, 'cars do not sit inside each other');
}
{ const ghosts = race(pack6[1], {n: 6, lag: .05, bumps: false}); assert.equal(ghosts.hits, 0); race(pack6[1], {n: 6, lag: .15, bumps: true}); }
// Running into the back of someone passes the speed on. Neither browser makes any up.
for (const lag of [0, .05, .1]) {
  const back = new Racer(pack6[5], {slot: 2, rules: {bumps: true}}), front = new Racer(pack6[5], {slot: 0, rules: {bumps: true}}), seen = [new Rival(pack6[5], 0), new Rival(pack6[5], 2)]; let mail = [], before;
  back.others = [seen[0]]; front.others = [seen[1]]; back.push(9); front.push(3); const total = () => back.speed + front.speed;
  for (let k = 0; k < 120; k++) {
    mail = mail.filter(m => m.at > k || (m.view.take(unpack(m.data)), false));
    if (k % 8 === 0) mail.push({at: k + lag * 120, view: seen[1], data: pack(back)}, {at: k + lag * 120, view: seen[0], data: pack(front)});
    back.step({x: 0, z: 0}); front.step({x: 0, z: 0});
  }
  assert.ok(front.speed > back.speed, 'the one in front is pushed on, lag ' + lag); before = 12 * Math.exp(-1.21); assert.ok(Math.abs(total() - before) < .9, 'lag ' + lag + ': ' + total().toFixed(2) + ' of ' + before.toFixed(2)); assert.ok(front.d - back.d > 1.5);
}
console.log('Passed room settings, codes, seats, hosts, reconnecting, the start, positions, a flood, finishing, points, dropping out, idle drivers, idle rooms, the four modes, passwords, the public list, laps, rules and bumps. A minute of sliding scores ' + scores[0] + ', of tidy driving ' + scores[1] + ', and of donuts ' + scores[2] + '. At 50 ms other cars are drawn ' + (Math.max(...report) * 100 / 1.62).toFixed(0) + '% of a car length off at most, usually.');

// A multiplayer room: a Durable Object for each one, named by its code. It keeps the settings, who is there and the points,
// starts everyone at the same moment, and passes positions from each car to the others. All it reads in them is whether the car gets anywhere.
// It drives nothing itself. Each browser times its own car, so results are only as honest as the players.
//
// A game says: hello, rules, password, paint, start, lobby, sync, ready, lap, finish, out, back, ping, leave. It hears: room, sync, no.
// Positions are the only messages that are not JSON.
//
// Between races nothing runs here, so Cloudflare can put the room to sleep with everyone still connected, which costs nothing.
// It may be woken as a new instance at any time: whatever matters is in storage or attached to a socket.
import {rulesOf, passwordOf, timed, worth, headway, DRIVERS, HEADWAY, POINTS, RATE, TONGUE} from '../../dist/js/lobby.js';
import {nameOf} from '../../dist/js/online.js';
import {BYTES, unpack} from '../../dist/js/race.js';
import {tidyLook} from '../../dist/js/garage.js';

const COUNTDOWN = 3000;                      // from everyone being ready to the green light. Longer than LIGHTS in main.js, so the news is there before the first one
const BREAK = 10000;                         // to look at the scores before the next map starts by itself
const LOADING = 20000;                       // how long to wait for a slow device
const LAP = 150000;                          // the longest a race can take, for each lap
const rest = ms => Math.max(20000, ms * .4); // what is left for the others once someone has finished
const TAIL = 75000;                          // to finish the lap in progress when a time attack is over
const WORD = 600;                            // for the news of a close finish to get here, before a knockout decides
const EMPTY = 15 * 60000, IDLE = 60 * 60000; // how long a room is kept with nobody in it, and with nothing happening
const FRESH = 10 * 60000;                    // how often a room that has not changed still says that it is there
export const LISTED = IDLE + 2 * FRESH;      // and how long the public list believes it
const GRACE = 10000;                         // how long a dropped connection may take to come back before its race is over
const TALK = 2000;                           // the most characters in a message
const PAINTS = 4;                            // the cars that games from before the packs know, by number
const number = (v, most) => Number.isSafeInteger(v) && v > 0 && v <= most ? v : null;
// Passwords are never stored or sent as they are.
async function seal(code, password) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code + '/' + password));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.db = env?.DB; this.listing = Promise.resolve(); this.pace = new Map();
    ctx.blockConcurrencyWhile(async () => { this.s = await ctx.storage.get('room') ?? null; });
    // Answered without waking the room. Keeps connections open that would close for being quiet.
    if (globalThis.WebSocketRequestResponsePair) ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/new') {
      if (this.s) return new Response(null, {status: 409});
      const code = url.searchParams.get('code'), sent = await request.json(), password = passwordOf(sent.password);
      this.s = {code, lock: password && await seal(code, password), phase: 'lobby', owner: null, players: [], rules: rulesOf(sent), order: [], race: 0, series: 0, racers: {}, green: 0, until: 0, made: 0};
      await this.keep();
      return new Response(null, {status: 201});
    }
    if (this.ctx.getWebSockets().length > 3 * DRIVERS.max) return new Response('Too many connections', {status: 503});
    const [client, socket] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(socket);
    return new Response(null, {status: 101, webSocket: client});
  }

  // --- Who is there ---
  who(ws) { const id = ws.deserializeAttachment()?.id; return id && this.s?.players.find(p => p.id === id); }
  sockets(id) { return this.ctx.getWebSockets().filter(ws => { const at = ws.deserializeAttachment(); return at?.id && (!id || at.id === id); }); }
  // Whoever made the room is the host. While they are away the driver who has been there longest stands in.
  // The same goes for a host who is idle, so that nobody waits for them to start.
  get host() { const {owner} = this.s, {here, able} = this; return (able.find(p => p.id === owner) ?? able[0] ?? here.find(p => p.id === owner) ?? here[0])?.id ?? owner; }
  get here() { return this.s.players.filter(p => p.here); }
  // Whoever was taken out for being idle sits out until they touch something.
  get able() { return this.here.filter(p => !p.idle); }

  async webSocketMessage(ws, data) {
    if (typeof data !== 'string') return this.relay(ws, data);
    let m;
    try { m = data.length <= TALK && JSON.parse(data); } catch {}
    if (!m || typeof m !== 'object') return;
    if (m.t === 'sync') return ws.send(JSON.stringify({t: 'sync', c: m.c, s: Date.now()}));
    if (m.t === 'hello') return this.hello(ws, m);
    const p = this.who(ws), {s} = this;
    if (!p) return;
    // Only for the others to see. It is no sign of life, so it does not keep an idle room open.
    if (m.t === 'ping') {
      const ms = number(m.ms, 9999);
      if (!ms || ms === p.ping) return;
      p.ping = ms; await this.ctx.storage.put('room', s);
      return this.tell();
    }
    const host = p.id === this.host, me = s.racers[p.id];
    if (m.t === 'leave') { this.drop(p); ws.serializeAttachment({}); ws.close(1000, 'left'); }
    else if (m.t === 'paint' && !this.running && this.dress(p, m));
    else if (m.t === 'rules' && host && s.phase === 'lobby') { s.rules = rulesOf(m.rules); s.rules.size = Math.max(s.rules.size, this.here.length); }
    else if (m.t === 'password' && host && !this.running) { const password = passwordOf(m.password); s.lock = password && await seal(s.code, password); }
    else if (m.t === 'start' && host && (s.phase === 'lobby' && this.able.length >= DRIVERS.min || s.phase === 'scores' && s.race < s.order.length - 1 && this.able.length)) this.start();
    else if (m.t === 'lobby' && host && s.phase === 'scores') this.lobby();
    else if (m.t === 'ready' && s.phase === 'loading' && me) me.ready = true;
    else if (m.t === 'finish' && s.phase === 'racing' && me && me.ms == null && !me.out && s.rules.mode !== 'knockout') this.finish(me, m);
    else if (m.t === 'lap' && s.phase === 'racing' && me && me.ms == null && !me.out && m.n === me.laps + 1) this.lap(me, m);
    else if (m.t === 'back' && p.idle) p.idle = false;
    else if (m.t === 'out' && this.running && me && me.ms == null && !me.out) this.fall(me, 'left');
    else return;
    await this.settle();
  }
  async webSocketClose(ws, code) {
    const p = this.who(ws);
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, ''); } catch {}
    if (!p) return;
    // Someone who came back on a new connection is still here.
    if (this.sockets(p.id).some(other => other !== ws && other.readyState === 1)) return;
    p.here = false; p.left = Date.now();
    await this.settle();
  }
  webSocketError(ws) { return this.webSocketClose(ws, 1011); }

  async hello(ws, {v, pass, name, paint, look, password}) {
    const {s} = this, no = why => { ws.send(JSON.stringify({t: 'no', why})); ws.close(4000, why); };
    if (v !== TONGUE) return no('old');
    if (!s) return no('gone');
    // One hello for each connection, right or wrong. The Worker allows a few connections a minute, so that is all the guesses there are.
    if (ws.deserializeAttachment()) return;
    ws.serializeAttachment({});
    if (typeof pass !== 'string' || !/^[0-9a-f]{32}$/.test(pass) || !nameOf(name)) return no('name');
    const word = s.lock && passwordOf(password), sealed = word && await seal(s.code, word);
    let p = s.players.find(p => p.pass === pass);
    // Whoever has a seat has been let in before.
    if (!p && s.lock && s.lock !== sealed) return no('locked');
    if (!p?.here && this.here.length >= s.rules.size) return no('full');
    if (!p) {
      // Someone who left without a word gives up their seat once it is needed. Not in the middle of a race they are in.
      if (s.players.length >= DRIVERS.max) {
        const away = s.players.find(p => !p.here && !(this.running && s.racers[p.id]));
        if (!away) return no('full');
        this.drop(away);
      }
      const seat = [...Array(DRIVERS.max).keys()].find(i => !s.players.some(p => p.seat === i));
      p = {id: 'p' + ++s.made, pass, seat, points: 0, paint: 0};
      s.players.push(p); s.owner ??= p.id;
    }
    // The same seat opened twice: the newer one has it.
    for (const old of this.sockets(p.id)) { old.serializeAttachment({}); old.close(4001, 'moved'); }
    p.here = true; p.name = nameOf(name);
    // Nothing could be heard of their car meanwhile.
    if (s.phase === 'racing' && s.racers[p.id]) s.racers[p.id].way = {d: null, at: Math.max(Date.now(), s.green)};
    if (!this.running) this.dress(p, {paint, look});
    ws.serializeAttachment({id: p.id, seat: p.seat});
    await this.settle();
  }
  // The car someone drives. The text says all of it, and the number is for games that only know the first four. False if neither will do.
  dress(p, {paint, look}) {
    if (!Number.isInteger(paint) || paint < 0 || paint >= PAINTS) return false;
    p.paint = paint;
    if (typeof look === 'string') p.look = tidyLook(look); else delete p.look;
    return true;
  }
  drop(p) {
    const {s} = this;
    s.players = s.players.filter(q => q !== p); delete s.racers[p.id];
    if (s.owner === p.id) s.owner = (this.here[0] ?? s.players[0])?.id ?? null;
  }

  // --- A series of races: lobby, then loading, racing and scores for each map, and back to the lobby ---
  get running() { return this.s.phase === 'loading' || this.s.phase === 'racing'; }
  start() {
    const {s} = this;
    if (s.phase === 'lobby') {
      s.players = this.here; s.series++; s.race = 0; s.order = [...s.rules.maps];
      if (s.rules.shuffle) for (let i = s.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; }
      for (const p of s.players) p.points = 0;
      s.racers = {};
    } else s.race++;
    // Whoever did worst last time starts at the front. Whoever was not there starts at the back.
    const before = s.racers, place = p => before[p.id]?.place ?? 0;
    const grid = this.able.map((p, i) => [p, i]).sort(([p, i], [q, j]) => place(q) - place(p) || i - j);
    s.racers = Object.fromEntries(grid.map(([p], slot) => [p.id, {slot, ready: false, ms: null, best: null, score: 0, laps: 0, at: [], out: null, fell: 0}]));
    s.phase = 'loading'; s.round = 1; s.fallen = 0; s.called = 0; s.judge = 0; s.green = 0; s.until = Date.now() + LOADING;
  }
  go() {
    const {s} = this;
    const {mode, laps, minutes} = s.rules, length = timed(mode) ? minutes * 60000 + (mode === 'attack' ? TAIL : 10000) : mode === 'knockout' ? LAP : laps * LAP;
    s.phase = 'racing'; s.green = Date.now() + COUNTDOWN; s.until = s.green + length;
    for (const r of Object.values(s.racers)) r.way = {d: null, at: s.green};
  }
  // The browser timed its own car. Take its word unless that is far from what the clock here says.
  honest(ms) { const run = Date.now() - this.s.green; return Number.isSafeInteger(ms) && ms > run - 5000 && ms < run + 1000 ? ms : run; }
  lap(me, {at, best, score}) {
    if (Date.now() - this.s.green < 3000) return;
    me.laps++; me.at.push(this.honest(at)); this.mark(me, best, score); me.way.at = Date.now();
  }
  mark(me, best, score) { me.best = number(best, me.ms ?? me.at.at(-1) ?? 0) ?? me.best; me.score = number(score, 999999) ?? me.score; }
  // Out of the race: `why` is `last` in a knockout, `left` for giving up, `idle` for getting nowhere and `gone` for a connection that never came back.
  fall(me, why) { me.out = why; me.fell = ++this.s.fallen; me.on = this.s.round; }
  finish(me, {ms, best, score}) {
    const {s} = this;
    // Nobody is done before the start, or before the time is up where there is one.
    if (Date.now() - s.green < (timed(s.rules.mode) ? s.rules.minutes * 60000 - 2000 : 3000)) return;
    me.ms = this.honest(ms); this.mark(me, best, score);
    if (!timed(s.rules.mode)) s.until = Math.min(s.until, Date.now() + rest(me.ms));
  }
  // Knockout: once a lap is over for all but one, that one is out.
  judging() {
    const {s} = this;
    for (;;) {
      const now = Date.now(), left = Object.values(s.racers).filter(r => !r.out), n = s.round, late = left.filter(r => r.laps < n), done = left.length - late.length;
      if (left.length < 2) return this.score();
      if (!late.length) this.fall(left.reduce((a, b) => b.at[n - 1] > a.at[n - 1] ? b : a), 'last');
      else if (now >= s.until) { for (const r of late) this.fall(r, 'last'); if (!done) return this.score(); }
      else if (late.length === 1 && s.judge && now >= s.judge) this.fall(late[0], 'last');
      else {
        // The first over the line starts the clock for the rest. The last but one leaves a moment for a photo finish.
        if (done && s.called !== n) { s.called = n; const {at} = left.find(r => r.laps >= n); s.until = now + rest(at[n - 1] - (at[n - 2] ?? 0)); }
        if (late.length === 1) s.judge ||= now + WORD;
        return;
      }
      s.round++; s.judge = 0; s.until = now + LAP;
    }
  }
  score() {
    const {s} = this, value = r => worth(s.rules.mode, r), order = Object.entries(s.racers).sort(([, a], [, b]) => (value(a) ?? 1e9) - (value(b) ?? 1e9));
    order.forEach(([id, r], i) => {
      r.place = i + 1; r.points = value(r) === null ? 0 : POINTS[i] ?? 0;
      const p = s.players.find(p => p.id === id);
      if (p) p.points += r.points;
    });
    s.phase = 'scores';
  }
  lobby() {
    const {s} = this;
    s.phase = 'lobby'; s.players = this.here; s.racers = {}; s.order = []; s.race = 0;
    for (const p of s.players) p.points = 0;
  }
  // After every change: move on if everyone is done, then keep it and tell everyone.
  async settle() {
    const {s} = this, racing = Object.entries(s.racers), find = id => s.players.find(p => p.id === id), here = id => !!find(id)?.here;
    const back = id => { const p = find(id); return !p ? 0 : p.here ? Infinity : p.left + GRACE; };   // until when to wait for someone
    if (s.phase === 'loading' && racing.every(([id, r]) => r.ready || r.out || !here(id))) { if (racing.some(([id, r]) => r.ready && here(id))) this.go(); else this.score(); }
    const due = r => (r.way?.at ?? Infinity) + HEADWAY.time, driving = ([id, r]) => r.ms == null && !r.out && here(id);
    if (s.phase === 'racing') {
      for (const [id, r] of racing.filter(driving)) if (due(r) <= Date.now()) { this.fall(r, 'idle'); find(id).idle = true; }
      const gone = racing.filter(([id, r]) => r.ms == null && !r.out && back(id) <= Date.now());
      if (s.rules.mode === 'knockout') { for (const [, r] of gone) this.fall(r, 'gone'); this.judging(); }
      // Elsewhere someone who comes back late can still finish, if the others are not done yet.
      else if (racing.every(([, r]) => r.ms != null || r.out || gone.some(([, q]) => q === r))) this.score();
    }
    // Look again when the time of whoever is missing, or gets nowhere, is up.
    s.check = s.phase === 'racing' ? Math.min(...racing.filter(([, r]) => r.ms == null && !r.out).map(([id]) => back(id)).filter(at => at > Date.now()), ...racing.filter(driving).map(([, r]) => due(r)), s.judge || Infinity) : Infinity;
    // The next map of a series starts by itself, as long as there is someone to race.
    s.next = s.phase === 'scores' && s.race < s.order.length - 1 && this.able.length >= DRIVERS.min ? s.next || Date.now() + BREAK : 0;
    if (!this.running) s.until = s.next || Date.now() + (this.here.length ? IDLE : EMPTY);
    await this.keep();
    this.tell();
    await this.list(s.code);
  }
  async keep() {
    this.s.until ||= Date.now() + EMPTY;
    await this.ctx.storage.put('room', this.s);
    await this.ctx.storage.setAlarm(Math.min(this.s.until, this.s.check ?? Infinity));
  }
  tell() {
    const {s, host} = this, {code, lock, phase, rules, order, race, series, green, until} = s;
    const players = s.players.map(({pass, left, ...p}) => p), wait = s.next ? Math.max(1, s.next - Date.now()) : 0;   // until the next map, or 0 if it does not start by itself
    for (const ws of this.sockets()) this.say(ws, JSON.stringify({t: 'room', you: ws.deserializeAttachment().id, code, locked: !!lock, phase, host, rules, order, race, series, green, until, wait, players, racers: s.racers}));
  }
  say(ws, data) { try { ws.send(data); } catch {} }
  async alarm() {
    const {s} = this;
    if (!s) return;
    if (Date.now() < s.until - 100) return this.settle();
    if (s.phase === 'loading') { if (Object.values(s.racers).some(r => r.ready)) this.go(); else this.score(); return this.settle(); }
    if (s.phase === 'racing') { if (s.rules.mode !== 'knockout') this.score(); return this.settle(); }
    if (s.next) { this.start(); return this.settle(); }
    // Nothing has happened here for a long time.
    for (const ws of this.ctx.getWebSockets()) { this.say(ws, '{"t":"no","why":"idle"}'); ws.close(4000, 'idle'); }
    this.s = null;
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
    await this.list(s.code);
  }

  // --- The public list: every room with someone in it has a row in the database ---
  get about() {
    const {s} = this, here = s ? this.here : [];
    if (!here.length) return null;
    const {mode, maps, laps, minutes, size} = s.rules;
    return {host: s.players.find(p => p.id === this.host).name, mode, maps, laps, minutes, size, here: here.length, racing: this.running, locked: !!s.lock};
  }
  // One write at a time, each with the room as it is by then, and only when the list would change.
  list(code) { return this.listing = this.listing.then(() => this.post(code)); }
  async post(code) {
    if (!this.db) return;
    const {about} = this, text = about && JSON.stringify(about), now = Date.now();
    if (text === this.listed && (!text || now - this.seen < FRESH)) return;
    // The race goes on without the list. The next change tries again.
    try {
      if (!text) await this.db.prepare('DELETE FROM rooms WHERE code = ?').bind(code).run();
      else await this.db.prepare('INSERT INTO rooms (code, about, open, made, seen) VALUES (?, ?, ?, ?, ?) ON CONFLICT (code) DO UPDATE SET about = excluded.about, open = excluded.open, seen = excluded.seen')
        .bind(code, text, about.locked || about.here >= about.size ? 0 : 1, now, now).run();
      this.listed = text; this.seen = now;
    } catch (e) { console.error(e); }
  }

  // --- Positions ---
  relay(ws, data) {
    const at = ws.deserializeAttachment(), {s} = this;
    if (!at?.id || s?.phase !== 'racing' || data.byteLength !== BYTES || !s.racers[at.id]) return;
    // A little room above the usual rate, for messages that arrive in clumps.
    const second = Math.floor(Date.now() / 1000), pace = this.pace.get(at.seat);
    if (pace?.second !== second) this.pace.set(at.seat, {second, n: 1}); else if (++pace.n > 2 * RATE + 5) return;
    const p = unpack(data), r = s.racers[at.id];
    if (!p) return;
    if (r.way) headway(r.way, p.d, Date.now());
    new DataView(data).setFloat32(0, at.seat, true);
    for (const other of this.ctx.getWebSockets()) { const to = other.deserializeAttachment(); if (to && to.id !== at.id && s.racers[to.id]) this.say(other, data); }
  }
}

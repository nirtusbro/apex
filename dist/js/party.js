// The connection to a multiplayer room. It comes back by itself when it drops, to the same seat, for as long as the game is open.
import {roomSocket} from './online.js';
import {TONGUE} from './lobby.js';

const WAITS = [300, 1000, 2000, 4000, 5000], TRIES = 30, QUIET = 60000;
const BEAT = 2000, CALM = 5;                 // how often the ping is taken, in milliseconds, and how many times less often between races
// Why a room said no, in words. After any of these there is no point in trying again.
const REASONS = {
  gone: 'That room does not exist. It may have closed.', full: 'That room is full.', old: 'The game has been updated. Reload it to race.',
  locked: 'This room has a password.', name: 'That name will not do. Pick another.', idle: 'The room closed because nothing was happening in it.', moved: 'This room is open in another tab.',
};

export class Party {
  // `pass` is what this tab shows to get its seat back. `on` has: room(state), move(buffer), lost(), and over(words, why) once it is finished.
  constructor({code, pass, name, paint, look, password}, on) {
    Object.assign(this, {code, pass, name, paint, look, password, on, room: null, offset: null, ping: null, trips: [], asked: null, told: null, beats: 0, tries: 0, closed: false, socket: null});
    this.connect();
    this.beat = setInterval(() => { if (this.racing || this.trips.length < 3 || ++this.beats % CALM === 0) this.probe(); }, BEAT);
  }
  get racing() { return this.room?.phase === 'loading' || this.room?.phase === 'racing'; }
  // Times a round trip to the room, which answers in its sleep. This also keeps a quiet connection open, and finds out when it is dead.
  probe() {
    if (!this.open) return;
    const now = performance.now();
    if (now - this.heard > QUIET) return this.socket.close();
    if (this.asked !== null) return;
    this.asked = now; this.socket.send('ping');
  }
  // The `ping` is the middle one of the last five, so that a single hiccup does not show. The others hear of it with every position
  // in a race. Elsewhere the room passes it on, but only when it has really changed.
  pong() {
    if (this.asked === null) return;
    this.trips = [...this.trips.slice(-4), performance.now() - this.asked]; this.asked = null;
    this.ping = Math.max(1, Math.round([...this.trips].sort((a, b) => a - b)[this.trips.length >> 1]));
    if (this.trips.length < 3) setTimeout(() => this.probe(), 200);
    else if (this.room?.phase !== 'racing' && (this.told === null || Math.abs(this.ping - this.told) > Math.max(15, this.told * .25))) this.send({t: 'ping', ms: this.told = this.ping});
  }
  get open() { return this.socket?.readyState === 1; }
  connect() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const socket = this.socket = roomSocket(this.code);
    socket.binaryType = 'arraybuffer'; this.heard = performance.now(); this.asked = null;
    socket.onopen = () => this.send({t: 'hello', v: TONGUE, pass: this.pass, name: this.name, paint: this.paint, look: this.look, password: this.password});
    socket.onmessage = ({data}) => {
      if (socket !== this.socket || this.closed) return;
      this.heard = performance.now();
      if (typeof data !== 'string') return this.on.move(data);
      if (data === 'pong') return this.pong();
      const m = JSON.parse(data);
      if (m.t === 'sync') this.synced?.(m);
      else if (m.t === 'no') this.end(m.why);
      else if (m.t === 'room') { const first = !this.room; this.tries = 0; this.room = m; this.on.room(m); if (first) this.probe(); }
    };
    socket.onclose = ({code}) => {
      if (socket !== this.socket || this.closed) return;
      if (code === 4001) return this.end('moved');
      // Never having got in at all is more likely a missing server than a dropped line.
      if (++this.tries > (this.room ? TRIES : 3)) return this.end();
      this.on.lost();
      this.timer = setTimeout(() => this.connect(), WAITS[Math.min(this.tries, WAITS.length) - 1]);
    };
  }
  // A phone that comes back from another app does not have to wait its turn.
  wake() { if (!this.closed && this.socket.readyState > 1) { this.tries = Math.min(this.tries, 1); this.connect(); } }
  send(m) { if (this.open) this.socket.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); }
  // Finds out how far the server's clock is from this one, from the quickest of a few round trips.
  async sync() {
    let quickest = Infinity;
    for (let i = 0; i < 6; i++) {
      const c = performance.now();
      const m = await new Promise(done => { this.synced = m => m.c === c && done(m); this.send({t: 'sync', c}); setTimeout(done, 1000); });
      if (!m) { if (!this.open) break; continue; }
      const now = performance.now(), trip = now - c;
      if (trip < quickest) { quickest = trip; this.offset = m.s - (c + now) / 2; }
      if (i < 5) await new Promise(done => setTimeout(done, 60));
    }
    return this.offset !== null;
  }
  // A moment on the server's clock, on the clock of this page.
  local(at) { return at - (this.offset ?? Date.now() - performance.now()); }
  leave() { this.send({t: 'leave'}); this.shut(); }
  shut() { this.closed = true; clearInterval(this.beat); clearTimeout(this.timer); const {socket} = this; setTimeout(() => socket?.close(), 200); }
  end(why) { this.shut(); this.on.over(REASONS[why] ?? 'The room is out of reach. Check your connection and try again.', why); }
}

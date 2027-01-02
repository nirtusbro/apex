// Enough of Durable Objects and WebSockets to run the multiplayer rooms in Node. For tests.
// Time is whatever Date.now says, so a test that moves the clock calls `tick` to let the alarms go off.
import {Room} from './src/room.js';

class Socket {
  readyState = 0; attachment = null;
  send(data) {
    if (this.readyState !== 1) throw Error('Not open');
    const {other} = this, copy = typeof data === 'string' ? data : data.slice(0);
    queueMicrotask(() => other.hear(copy));   // what was sent before a close still arrives
  }
  close(code = 1000, reason = '') {
    if (this.readyState > 1) return;
    this.readyState = this.other.readyState = 3;
    queueMicrotask(() => { this.other.closed?.(code, reason); this.closed?.(1005, ''); });
  }
  serializeAttachment(value) { this.attachment = structuredClone(value); }
  deserializeAttachment() { return structuredClone(this.attachment); }
}
// `env` is what the rooms get to use: {DB} for the public list.
export function rooms(env) {
  const all = new Map();
  function open(code) {
    if (!all.has(code)) all.set(code, {data: new Map(), alarm: null, sockets: new Set(), room: null});
    const it = all.get(code), ctx = {
      storage: {
        get: async key => structuredClone(it.data.get(key)), put: async (key, value) => { it.data.set(key, structuredClone(value)); },
        setAlarm: async at => { if (!Number.isFinite(at)) throw Error('Bad alarm'); it.alarm = at; }, deleteAlarm: async () => { it.alarm = null; }, deleteAll: async () => it.data.clear(),
      },
      blockConcurrencyWhile: work => it.ready = work(),
      getWebSockets: () => [...it.sockets].filter(ws => ws.readyState === 1),
    };
    it.room ??= new Room(ctx, env);
    return it;
  }
  return {
    all,
    idFromName: code => code,
    get: code => ({fetch: async (url, init) => { const it = open(code); await it.ready; return it.room.fetch(new Request(url, init)); }}),
    // What the browser holds, as if the handshake had gone through the Worker.
    connect(code) {
      const it = open(code), client = new Socket(), server = new Socket();
      client.other = server; server.other = client;
      client.hear = data => client.onmessage?.({data}); client.closed = (code, reason) => client.onclose?.({code, reason});
      // One thing at a time, like the real one.
      const turn = work => it.ready = it.ready.then(work).catch(e => { console.error(e); process.exitCode = 1; });
      // A ping is answered without the room, as setWebSocketAutoResponse does.
      server.hear = data => data === 'ping' ? server.send('pong') : turn(() => it.room.webSocketMessage(server, data)); server.closed = (code, reason) => { it.sockets.delete(server); turn(() => it.room.webSocketClose(server, code, reason, true)); };
      it.sockets.add(server);
      queueMicrotask(() => { client.readyState = server.readyState = 1; client.onopen?.(); });
      return client;
    },
    // Until every room is done with what it has heard. Hashing a password takes as long as it takes.
    async idle() { for (const it of all.values()) for (let last; last !== it.ready;) await (last = it.ready); },
    // Put a room to sleep: the instance goes, the connections stay.
    sleep(code) { all.get(code).room = null; open(code); },
    async tick() { for (const it of all.values()) if (it.alarm !== null && it.alarm <= Date.now()) { it.alarm = null; await it.ready; await it.room.alarm(); } },
  };
}

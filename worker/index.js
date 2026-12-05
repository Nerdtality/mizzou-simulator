// Mizzou Simulator multiplayer: one shared room (a Durable Object) relaying each player's small presence message to everyone else.
// Uses the WebSocket Hibernation API so an idle room is not billed for duration. Everything else is served from static assets.
const MAX_PLAYERS = 100, MAX_MSG = 1500, MIN_GAP_MS = 120;

export class Room {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    if (req.headers.get('X-Count')) return Response.json({ online: this.ctx.getWebSockets().length });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const socks = this.ctx.getWebSockets();
    if (socks.length >= MAX_PLAYERS) return new Response('Room is full', { status: 503 });
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    const id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, st: null, t: 0 });
    const list = [];
    for (const w of socks) { const a = w.deserializeAttachment(); if (a && a.st) list.push({ id: a.id, st: a.st }); }
    server.send(JSON.stringify({ t: 'all', me: id, list }));
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_MSG) return;
    const a = ws.deserializeAttachment(); if (!a) return;
    const now = Date.now(); if (now - a.t < MIN_GAP_MS) return;
    let st; try { st = JSON.parse(msg); } catch (e) { return; }
    if (!st || typeof st !== 'object' || Array.isArray(st)) return;
    a.st = st; a.t = now; ws.serializeAttachment(a);
    const out = JSON.stringify({ t: 'p', id: a.id, st });
    for (const w of this.ctx.getWebSockets()) if (w !== ws) { try { w.send(out); } catch (e) {} }
  }
  bye(ws) {
    const a = ws.deserializeAttachment(); if (!a) return;
    const out = JSON.stringify({ t: 'x', id: a.id });
    for (const w of this.ctx.getWebSockets()) if (w !== ws) { try { w.send(out); } catch (e) {} }
  }
  webSocketClose(ws, code) { this.bye(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch (e) {} }
  webSocketError(ws) { this.bye(ws); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/mp') return env.ROOM.get(env.ROOM.idFromName('campus')).fetch(req);
    if (url.pathname === '/mp/count') {
      return env.ROOM.get(env.ROOM.idFromName('campus')).fetch(new Request(req.url, { headers: { 'X-Count': '1' } }));
    }
    return env.ASSETS.fetch(req);
  },
};

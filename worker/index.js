import { Room, allowedOrigin } from './room.js';
export { Room };

let countCache = { t: 0, body: '{"online":0}' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/mp') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      if (!allowedOrigin(req.headers.get('Origin'))) return new Response('Forbidden', { status: 403 });
      return env.ROOM.get(env.ROOM.idFromName('campus')).fetch(req);
    }
    if (url.pathname === '/mp/count') {
      // cached for 15 s per isolate so the count endpoint can't be used to hammer the room
      if (Date.now() - countCache.t > 15000) {
        const r = await env.ROOM.get(env.ROOM.idFromName('campus')).fetch(new Request(req.url, { headers: { 'X-Count': '1' } }));
        countCache = { t: Date.now(), body: await r.text() };
      }
      return new Response(countCache.body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=15' } });
    }
    return env.ASSETS.fetch(req);
  },
};

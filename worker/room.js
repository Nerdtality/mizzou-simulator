// Mizzou Simulator multiplayer: one shared room (a Durable Object) relaying each player's small presence message to everyone else.
// Uses the WebSocket Hibernation API so an idle room is not billed for duration. Everything else is served from static assets.
// Protections: allowed origins only, 3 connections per address, message size and rate limits (abusers are disconnected),
// a strict presence schema (unknown fields dropped), and server-side name and chat filtering with a chat rate limit.
import FILTER from './filter.js';

const MAX_PLAYERS = 100, MAX_MSG = 600, MIN_GAP_MS = 90, PER_IP = 3;
const BUCKET = 25, REFILL_PER_S = 12;            // presence messages: burst 25, 12 per second sustained
const CHAT_GAP_MS = 1500, CHAT_WIN_MS = 20000, CHAT_MAX = 5;
const STR = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined);
const NUM = v => (typeof v === 'number' && isFinite(v) ? v : undefined);

export function allowedOrigin(o) {
  if (!o) return false;
  try {
    const h = new URL(o).hostname;
    return h === 'mizzousimulator.com' || h === 'www.mizzousimulator.com' || h.endsWith('.workers.dev') || h === 'localhost' || h === '127.0.0.1';
  } catch (e) { return false; }
}

export class Room {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    if (req.headers.get('X-Count')) return Response.json({ online: this.ctx.getWebSockets().length });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const socks = this.ctx.getWebSockets();
    if (socks.length >= MAX_PLAYERS) return new Response('Room is full', { status: 503 });
    const ip = req.headers.get('CF-Connecting-IP') || 'local';
    let same = 0; for (const w of socks) { const a = w.deserializeAttachment(); if (a && a.ip === ip) same++; }
    if (same >= PER_IP) return new Response('Too many connections', { status: 429 });
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    const id = crypto.randomUUID().slice(0, 8);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, ip, st: null, t: 0, tok: BUCKET, tt: Date.now(), bad: 0, cts: 0, chat: [], sayTs: 0 });
    const list = [];
    for (const w of socks) { const a = w.deserializeAttachment(); if (a && a.st) list.push({ id: a.id, st: a.st }); }
    server.send(JSON.stringify({ t: 'all', me: id, list }));
    return new Response(null, { status: 101, webSocket: client });
  }
  kick(ws, why) { try { ws.close(1008, why); } catch (e) {} this.bye(ws); }
  clean(a, raw) {
    const st = {};
    if (typeof raw.b === 'string' && /^[A-Za-z0-9+/=]{12}$/.test(raw.b)) st.b = raw.b; else st.b = null;
    const n = FILTER.name(STR(raw.n, 16) || ''); st.n = n.ok ? n.name : 'Tiger';
    const k = raw.k && typeof raw.k === 'object' ? raw.k : {};
    st.k = { f: STR(k.f, 16), s: STR(k.s, 16), e: STR(k.e, 16), a: STR(k.a, 16) };
    st.w = NUM(raw.w) || 0;
    // inventory: a session token, the item in paw, and at most one gift every 3 s
    const ITEMS = ['coffee', 'hotdog', 'book', 'pretzel'];
    if (typeof raw.u === 'string' && /^[a-z0-9]{4,8}$/.test(raw.u)) st.u = raw.u;
    if (ITEMS.includes(raw.h)) st.h = raw.h;
    const g = raw.g;
    if (g && typeof g === 'object' && typeof g.to === 'string' && /^[a-z0-9]{4,8}$/.test(g.to) && ITEMS.includes(g.i) && NUM(g.ts)) {
      const now = Date.now();
      if (g.ts === a.gts) st.g = a.st && a.st.g; else if (now - (a.gt || 0) >= 3000) { a.gt = now; a.gts = g.ts; st.g = { to: g.to, i: g.i, ts: g.ts }; }
    }
    if (Array.isArray(raw.c) && raw.c.length === 2) st.c = [(raw.c[0] | 0) & 255, NUM(raw.c[1]) || 0];
    // chat: a message is new when its timestamp changes; filter it and rate-limit it, otherwise keep the last accepted one
    st.s = a.st ? a.st.s : null;
    const s = raw.s;
    if (s && typeof s === 'object' && typeof s.m === 'string' && NUM(s.ts) && s.ts !== a.sayTs) {
      a.sayTs = s.ts; const now = Date.now();
      a.chat = a.chat.filter(t => now - t < CHAT_WIN_MS);
      const f = FILTER.chat(s.m);
      if (f.ok && now - a.cts >= CHAT_GAP_MS && a.chat.length < CHAT_MAX) { a.cts = now; a.chat.push(now); st.s = { m: f.text, ts: s.ts }; }
    }
    return st;
  }
  webSocketMessage(ws, msg) {
    const a = ws.deserializeAttachment(); if (!a) return;
    const now = Date.now();
    a.tok = Math.min(BUCKET, a.tok + (now - a.tt) / 1000 * REFILL_PER_S); a.tt = now;
    if (a.tok < 1) { a.bad++; ws.serializeAttachment(a); if (a.bad > 40) this.kick(ws, 'rate'); return; }
    a.tok -= 1;
    if (typeof msg !== 'string' || msg.length > MAX_MSG) { this.kick(ws, 'size'); return; }
    if (now - a.t < MIN_GAP_MS) { ws.serializeAttachment(a); return; }
    let raw; try { raw = JSON.parse(msg); } catch (e) { a.bad += 5; ws.serializeAttachment(a); if (a.bad > 40) this.kick(ws, 'bad'); return; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const st = this.clean(a, raw);
    a.st = st; a.t = now; ws.serializeAttachment(a);
    const out = JSON.stringify({ t: 'p', id: a.id, st });
    for (const w of this.ctx.getWebSockets()) if (w !== ws) { try { w.send(out); } catch (e) {} }
  }
  bye(ws) {
    const a = ws.deserializeAttachment(); if (!a || a.gone) return;
    a.gone = true; try { ws.serializeAttachment(a); } catch (e) {}
    const out = JSON.stringify({ t: 'x', id: a.id });
    for (const w of this.ctx.getWebSockets()) if (w !== ws) { try { w.send(out); } catch (e) {} }
  }
  webSocketClose(ws, code) { this.bye(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch (e) {} }
  webSocketError(ws) { this.bye(ws); }
}

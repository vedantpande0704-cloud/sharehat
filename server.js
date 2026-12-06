const express = require('express');
const http    = require('http');
const crypto  = require('crypto');
const { Server } = require('socket.io');
const compression = require('compression');
const stats   = require('./stats');

const app    = express();
const server = http.createServer(app);

// Enable trusted proxy support (e.g. Railway, Nginx, Cloudflare)
app.set('trust proxy', 1);
app.use(compression());
app.disable('x-powered-by');

// ── CORS ────────────────────────────────────────────────────────────────────
// Production: set ALLOWED_ORIGINS=https://yourdomain.com (comma-separated)
// Development: leave unset → defaults to '*'
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
  : '*';

// ── SECURITY HEADERS & CORS MIDDLEWARE ──────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), clipboard-read=(self), clipboard-write=(self)');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://www.google-analytics.com https://*.google-analytics.com https://*.googletagmanager.com; media-src 'self' blob:; connect-src 'self' blob: ws: wss: https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; frame-ancestors 'self'; base-uri 'self'; form-action 'self';"
  );

  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Handle CORS for HTTP API endpoints
  if (allowedOrigins === '*') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (req.headers.origin && allowedOrigins.includes(req.headers.origin)) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// ── SOCKET.IO (signaling only — no file payloads) ───────────────────────────
const io = new Server(server, {
  maxHttpBufferSize: 64 * 1024,   // 64 KB — signaling messages are tiny
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'] },
  transports: ['websocket', 'polling']
});

// ── STATIC FILES ─────────────────────────────────────────────────────────────
const path = require('path');
const WEB_DIST = path.join(__dirname, 'dist', 'web');
if (!require('fs').existsSync(path.join(WEB_DIST, 'index.html'))) {
  console.warn('[ShareHat] dist/web is missing. Run `npm run build` before `npm start`.');
}

// Old address → new one (set CANONICAL_HOST=sharehat.in once its certificate is live). Links and QR codes keep working.
app.use((req, res, next) => {
  const canon = process.env.CANONICAL_HOST;
  if (canon && req.hostname && req.hostname !== canon && req.hostname.endsWith('e204.store') && !req.path.startsWith('/socket.io/')) {
    return res.redirect(301, `https://${canon}${req.originalUrl}`);
  }
  next();
});
// Anonymous page-view counts (page, campaign source, referring site); see stats.js.
app.use((req, res, next) => {
  if (req.method === 'GET' && !path.extname(req.path) && !/^\/(api|socket\.io)\//.test(req.path)) stats.visit(req);
  next();
});
// Private, key-protected daily totals for the weekly marketing review.
app.get('/api/stats', (req, res) => {
  const key = process.env.STATS_KEY;
  if (!key || req.query.key !== key) return res.status(404).end();
  res.set('Cache-Control', 'no-store').json(stats.report(Number(req.query.days) || 30));
});

// Old invite links (/?room=CODE) and QR codes keep working: send them to the app.
app.get('/', (req, res, next) => {
  if (typeof req.query.room === 'string' && req.query.room) {
    return res.redirect(302, `/app?room=${encodeURIComponent(req.query.room)}`);
  }
  next();
});
// Old page URLs → new routes
app.get(['/privacy.html', '/terms.html', '/extension.html'], (req, res) => {
  res.redirect(301, req.path.replace('.html', ''));
});

app.use(express.static(WEB_DIST, {
  etag: true, lastModified: true, index: 'index.html',
  // File names under /assets/ change whenever their content does, so browsers can keep them for a year.
  setHeaders: (res, file) => { if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); },
}));
app.get('/sw.js', (req, res) => {
  res.set({ 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' });
  res.sendFile(path.join(__dirname, 'public', 'sw.js'));
});
app.use(express.static('public', { etag: true, lastModified: true }));

// ── RATE LIMITING ENGINE (Sliding window per IP / key) ──────────────────────
class RateLimiter {
  constructor(windowMs, maxHits) {
    this.windowMs = windowMs;
    this.maxHits  = maxHits;
    this.hits     = new Map();
  }

  isAllowed(key) {
    if (!key) return true;
    const now = Date.now();
    const timestamps = this.hits.get(key) || [];
    const recent = timestamps.filter(t => now - t < this.windowMs);
    if (recent.length >= this.maxHits) {
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }

  cleanup() {
    const now = Date.now();
    for (const [key, timestamps] of this.hits.entries()) {
      const recent = timestamps.filter(t => now - t < this.windowMs);
      if (recent.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, recent);
      }
    }
  }
}

const createRoomLimiter = new RateLimiter(60 * 1000, 20); // max 20 rooms per minute per IP
const joinRoomLimiter   = new RateLimiter(10 * 1000, 15); // max 15 joins per 10s per IP

// Anonymous step counts from the app (see web/src/lib/track.ts): a name from a fixed list, nothing else.
const STEP_EVENTS = new Set(['connect-failed','route-direct','route-relay','first-text','first-file','otp','secret','voice-note','doodle','poll','vote','reaction','nudge','folder','resume','remember-device','install','share-in','hindi','dark-mode','zip-all','landing-cta','msg-blocked','msg-warned']);
const stepLimiter = new RateLimiter(60 * 1000, 120);
app.post('/api/e', express.json({ limit: '200b', type: () => true }), (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const e = req.body && req.body.e;
  if (typeof e === 'string' && STEP_EVENTS.has(e) && stepLimiter.isAllowed(ip)) stats.event(e);
  res.status(204).end();
});
const iceConfigLimiter  = new RateLimiter(60 * 1000, 30); // max 30 config requests per min per IP
const signalingLimiter  = new RateLimiter(10 * 1000, 50); // max 50 signaling messages per 10s per socket

// ── ICE CONFIGURATION ENDPOINT ──────────────────────────────────────────────
// Serves STUN (always) and TURN (only if env vars are set).
// Credentials are never exposed in frontend source code.
// Uses short-lived HMAC credentials (1h TTL) for coturn / TURN providers.
app.get('/api/ice-config', (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!iceConfigLimiter.isAllowed(clientIp)) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  const iceServers = [
    // STUN is always included — preferred path for direct P2P.
    { urls: 'stun:stun.l.google.com:19302'  },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  // TURN_URL may list several addresses separated by commas (UDP, TCP and TLS on ports 80 and 443).
  const turnUrls = (process.env.TURN_URL || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (turnUrls.length) {
    if (process.env.TURN_SECRET) {
      // Short-lived HMAC credentials (1-hour window)
      const ttl       = 3600;
      const timestamp = Math.floor(Date.now() / 1000) + ttl;
      const username  = `${timestamp}:sharehat`;
      const credential = crypto
        .createHmac('sha1', process.env.TURN_SECRET)
        .update(username)
        .digest('base64');
      iceServers.push({ urls: turnUrls, username, credential });
    } else if (process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
      // Static credentials (if configured)
      iceServers.push({
        urls:       turnUrls,
        username:   process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL
      });
    }
  }

  res.json({ iceServers });
});

// ── ROOM METADATA ────────────────────────────────────────────────────────────
// rooms: Map<roomCode, { hostId, peerId, createdAt, expiresAt }>
const rooms         = new Map();
const ROOM_TTL_MS   = 30 * 60 * 1000; // 30 minutes

// Codes of rooms that closed in the last 2 hours, with why. Holds no content,
// only lets a late joiner see "this link expired" instead of "not found".
const closedRooms     = new Map(); // code -> { reason: 'expired'|'ended', at }
const CLOSED_MEMORY_MS = 2 * 60 * 60 * 1000;
function closeRoom(code, reason) {
  const room = rooms.get(code);
  if (room && room.hostGrace) clearTimeout(room.hostGrace);
  rooms.delete(code);
  closedRooms.set(code, { reason, at: Date.now() });
}

// ── ROOM CODE PROTOCOL ───────────────────────────────────────────────────────
const ROOM_CODE_MAX   = 10;
const HOST_GRACE_MS   = 2 * 60 * 1000; // how long a dropped host can come back
const GROUP_MAX       = 5;             // devices in a group room
const ROOM_CODE_REGEX = /^[A-Z0-9]{3,10}$/;

function generateRoomCode() {
  // 6 uppercase hex characters — unpredictable, URL-safe, easy to type
  return crypto.randomBytes(3).toString('hex').toUpperCase(); // e.g. "A3F7B2"
}

function cleanExpiredRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now > room.expiresAt) {
      io.to(code).emit('room-ended', { code, reason: 'expired' });
      closeRoom(code, 'expired');
    }
  }
  for (const [code, info] of closedRooms.entries()) {
    if (now - info.at > CLOSED_MEMORY_MS) closedRooms.delete(code);
  }
  createRoomLimiter.cleanup();
  joinRoomLimiter.cleanup();
  iceConfigLimiter.cleanup();
  signalingLimiter.cleanup();
}
setInterval(cleanExpiredRooms, 30 * 1000); // every 30 s, so rooms close on time

// ── "MY DEVICES" PRESENCE ─────────────────────────────────────────────────────
// Remembered device pairs register an anonymous pair id (a hash only the two devices can compute).
// The server just says "your other device is online" and forwards one-tap invites. Nothing is stored.
const pairSockets = new Map(); // pairId -> Map<socketId, side>
const PAIR_RE = /^[a-f0-9]{32}$/;
const SIDE_RE = /^[a-f0-9]{8}$/;
function pairPeers(pairId, socketId, side) {
  const m = pairSockets.get(pairId);
  if (!m) return [];
  return [...m.entries()].filter(([sid, sd]) => sid !== socketId && sd !== side).map(([sid]) => sid);
}

// ── SOCKET.IO EVENT HANDLERS ─────────────────────────────────────────────────
io.on('connection', (socket) => {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  // Railway's proxy appends the real client address LAST; earlier entries come from the client and can be faked.
  const clientIp  = forwarded
    ? forwarded.split(',').map((s) => s.trim()).filter(Boolean).pop()
    : (socket.handshake.address || socket.conn.remoteAddress || 'unknown');

  // ── My devices: presence + one-tap invite ──────────────────────────────────
  socket.data.pairs = [];
  const dropPresence = () => {
    for (const pairId of socket.data.pairs) {
      const m = pairSockets.get(pairId);
      if (!m) continue;
      const side = m.get(socket.id);
      m.delete(socket.id);
      for (const sid of pairPeers(pairId, socket.id, side)) io.to(sid).emit('pair-offline', { pairId });
      if (!m.size) pairSockets.delete(pairId);
    }
    socket.data.pairs = [];
  };
  socket.on('presence', (payload) => {
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.pairs) || !SIDE_RE.test(payload.side || '')) return;
    if (!signalingLimiter.isAllowed(socket.id)) return;
    dropPresence();
    const pairs = payload.pairs.filter((p) => typeof p === 'string' && PAIR_RE.test(p)).slice(0, 20);
    socket.data.pairs = pairs;
    socket.data.side = payload.side;
    for (const pairId of pairs) {
      if (!pairSockets.has(pairId)) pairSockets.set(pairId, new Map());
      pairSockets.get(pairId).set(socket.id, payload.side);
      const peers = pairPeers(pairId, socket.id, payload.side);
      if (peers.length) {
        socket.emit('pair-online', { pairId });
        for (const sid of peers) io.to(sid).emit('pair-online', { pairId });
      }
    }
  });
  socket.on('pair-invite', (payload) => {
    if (!payload || typeof payload.pairId !== 'string' || typeof payload.code !== 'string') return;
    if (!socket.data.pairs.includes(payload.pairId) || !ROOM_CODE_REGEX.test(payload.code)) return;
    if (!signalingLimiter.isAllowed(socket.id)) return;
    const room = rooms.get(payload.code);
    if (!room || room.hostId !== socket.id) return;
    room.viaPair = true;
    room.pairTicket = crypto.randomBytes(12).toString('hex');
    for (const sid of pairPeers(payload.pairId, socket.id, socket.data.side)) io.to(sid).emit('pair-invite', { pairId: payload.pairId, code: payload.code, ticket: room.pairTicket });
  });
  socket.on('disconnect', dropPresence);
  // Waiting guests leave the host's queue; a host leaving turns its waiting guests away.
  socket.on('disconnect', () => {
    const code = socket.data.pendingRoom;
    const room = code && rooms.get(code);
    if (room && room.pending && room.pending.has(socket.id)) {
      clearTimeout(room.pending.get(socket.id).timer);
      room.pending.delete(socket.id);
      io.to(room.hostId).emit('join-request-cancel', { id: socket.id });
    }
    for (const [c, rm] of rooms) {
      if (rm.hostId !== socket.id || !rm.pending) continue;
      for (const [gid, e] of rm.pending) { clearTimeout(e.timer); io.to(gid).emit('join-error', { code: c, reason: 'not-found' }); }
      rm.pending.clear();
    }
  });

  // ── Create Room ────────────────────────────────────────────────────────────
  socket.on('create-room', () => {
    if (!createRoomLimiter.isAllowed(clientIp)) {
      socket.emit('session-error', { reason: 'rate-limited' });
      return;
    }

    let code;
    let tries = 0;
    do { code = generateRoomCode(); tries++; } while (rooms.has(code) && tries < 20);

    const now = Date.now();
    const hostToken = crypto.randomBytes(16).toString('hex');
    rooms.set(code, {
      hostId:    socket.id,
      peerId:    null,
      hostToken,
      peerToken: null,
      hostGrace: null,
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS
    });

    socket.join(code);
    // The token lets this device take its seat back after a network blip.
    socket.emit('room-created', code, { expiresAt: now + ROOM_TTL_MS, token: hostToken });
    stats.event('room-created');
  });

  // ── Join Room ──────────────────────────────────────────────────────────────
  // ── Join (with host approval) ─────────────────────────────────────────────
  // A guessed or leaked code is not enough: the host sees who is asking ("Mango Fox · Chrome on Windows")
  // and taps Allow. One-tap joins from a remembered device skip the question.
  const APPROVAL_MS = 60 * 1000;
  const cleanMeta = (m) => {
    const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '');
    return { name: str(m && m.name, 40) || 'Someone', device: str(m && m.device, 60) };
  };
  const admit = (room, code) => {
    if (room.group) {
      const token = crypto.randomBytes(16).toString('hex');
      const existing = [...room.members.keys()];
      room.members.set(socket.id, token);
      room.seats.add(token);
      socket.join(code);
      socket.emit('group-joined', { roomCode: code, expiresAt: room.expiresAt, token, you: socket.id, members: existing, hostId: room.hostId, locked: room.locked, max: GROUP_MAX });
      socket.to(code).emit('member-joined', { id: socket.id });
      stats.event('group-joined');
      return;
    }
    room.peerId = socket.id;
    room.peerToken = crypto.randomBytes(16).toString('hex');
    socket.join(code);
    const info = { roomCode: code, peerCount: 2, expiresAt: room.expiresAt };
    socket.emit('device-connected',        { ...info, token: room.peerToken });
    socket.to(code).emit('device-connected', info);
    stats.event(room.viaPair ? 'one-tap' : 'connected');
  };
  socket.data.admit = admit;

  socket.on('join-room', (rawCode, rawMeta) => {
    const fail = (reason, code = '') => (stats.event(`join-fail-${reason}`), socket.emit('join-error', { code, reason }));
    stats.event('join-attempt');
    if (!rawCode || typeof rawCode !== 'string') return fail('invalid');

    const code = rawCode.trim().toUpperCase().substring(0, ROOM_CODE_MAX);
    if (!ROOM_CODE_REGEX.test(code)) return fail('invalid', code);

    // IP-based Rate limit on join attempts
    if (!joinRoomLimiter.isAllowed(clientIp)) return fail('rate-limited', code);

    const room = rooms.get(code);
    if (!room) {
      const closed = closedRooms.get(code);
      return fail(closed ? closed.reason : 'not-found', code);
    }
    room.pending = room.pending || new Map();
    if (room.group) {
      if (room.members.has(socket.id)) return fail('own-room', code);
      if (room.locked)                 return fail('locked', code);
      if (room.members.size + room.pending.size >= GROUP_MAX) return fail('full', code);
    } else {
      if (room.peerId)               return fail('full', code);     // 2-device cap
      if (socket.id === room.hostId) return fail('own-room', code); // Can't join your own room
      if (!room.hostId)              return fail('not-found', code); // host is away
      if (room.pairTicket && rawMeta && rawMeta.ticket === room.pairTicket) {   // one-tap from a remembered device
        room.pairTicket = null;
        return admit(room, code);
      }
      if (room.pending.size)         return fail('busy', code);       // someone else is already asking
    }
    if (!room.hostId || !io.sockets.sockets.get(room.hostId)) return fail('not-found', code);
    if (room.pending.has(socket.id)) return;

    const meta = cleanMeta(rawMeta);
    const timer = setTimeout(() => {
      if (!room.pending.delete(socket.id)) return;
      io.to(room.hostId).emit('join-request-cancel', { id: socket.id });
      fail('timeout', code);
    }, APPROVAL_MS);
    room.pending.set(socket.id, { timer, code });
    socket.data.pendingRoom = code;
    stats.event('join-asked');
    io.to(room.hostId).emit('join-request', { id: socket.id, name: meta.name, device: meta.device, group: !!room.group });
    socket.emit('join-pending', { code });
  });

  // The host answers a join request.
  socket.on('join-decision', (payload) => {
    if (!payload || typeof payload.id !== 'string') return;
    let room = null, code = '';
    for (const [c, r] of rooms) if (r.hostId === socket.id && r.pending && r.pending.has(payload.id)) { room = r; code = c; break; }
    if (!room) return;
    const entry = room.pending.get(payload.id);
    clearTimeout(entry.timer);
    room.pending.delete(payload.id);
    const guest = io.sockets.sockets.get(payload.id);
    if (!guest) return;
    guest.data.pendingRoom = null;
    if (payload.allow !== true) {
      stats.event('join-fail-declined');
      return guest.emit('join-error', { code, reason: 'declined' });
    }
    if (!room.group && room.peerId) return guest.emit('join-error', { code, reason: 'full' });
    stats.event('join-allowed');
    guest.data.admit(room, code);
  });

  // The guest gives up waiting.
  socket.on('join-cancel', () => {
    const code = socket.data.pendingRoom;
    const room = code && rooms.get(code);
    if (!room || !room.pending || !room.pending.has(socket.id)) return;
    clearTimeout(room.pending.get(socket.id).timer);
    room.pending.delete(socket.id);
    socket.data.pendingRoom = null;
    io.to(room.hostId).emit('join-request-cancel', { id: socket.id });
  });

  // ── Resume (same device comes back after a blip, or taps Reconnect) ────────
  socket.on('resume-room', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const { code, token } = payload;
    const renegotiate = payload.renegotiate !== false;
    if (typeof code !== 'string' || typeof token !== 'string' || token.length !== 32) return;
    if (!signalingLimiter.isAllowed(socket.id)) return;
    const room = rooms.get(code);
    if (!room) {
      const closed = closedRooms.get(code);
      return socket.emit('resume-failed', { code, reason: closed ? closed.reason : 'not-found' });
    }
    if (room.group) {
      let oldId = null;
      for (const [sid, t] of room.members) if (t === token) oldId = sid;
      const isHost = token === room.hostToken;
      if (!room.seats.has(token)) return socket.emit('resume-failed', { code, reason: 'not-found' });
      if (oldId && oldId !== socket.id) {
        room.members.delete(oldId);
        socket.to(code).emit('member-left', { id: oldId, quiet: true });
      }
      if (!oldId && room.members.size >= GROUP_MAX) return socket.emit('resume-failed', { code, reason: 'full' });
      room.members.set(socket.id, token);
      if (isHost) room.hostId = socket.id;
      if (room.hostGrace) { clearTimeout(room.hostGrace); room.hostGrace = null; }
      socket.join(code);
      const existing = [...room.members.keys()].filter((id) => id !== socket.id);
      socket.emit('group-joined', { roomCode: code, expiresAt: room.expiresAt, token, you: socket.id, members: existing, hostId: room.hostId, locked: room.locked, max: GROUP_MAX, resumed: true });
      socket.to(code).emit('member-joined', { id: socket.id });
      return;
    }
    let other;
    if (token === room.hostToken) {
      room.hostId = socket.id;
      if (room.hostGrace) { clearTimeout(room.hostGrace); room.hostGrace = null; }
      other = room.peerId;
    } else if (room.peerToken && token === room.peerToken) {
      if (room.peerId && room.peerId !== socket.id && io.sockets.sockets.get(room.peerId)) {
        return socket.emit('resume-failed', { code, reason: 'full' });
      }
      room.peerId = socket.id;
      other = room.hostId;
    } else {
      return socket.emit('resume-failed', { code, reason: 'not-found' });
    }
    socket.join(code);
    const info = { roomCode: code, peerCount: other ? 2 : 1, expiresAt: room.expiresAt, renegotiate };
    if (other) {
      socket.emit('device-connected', info);
      socket.to(code).emit('device-connected', info);
    } else {
      socket.emit('room-resumed', info);
    }
  });

  // ── Group rooms (up to 5 devices, full mesh) ───────────────────────────────
  // A 1-to-1 room the host hasn't shared yet can become a group.
  socket.on('make-group', (code) => {
    const room = typeof code === 'string' && rooms.get(code);
    if (!room || room.hostId !== socket.id || room.peerId || room.group) return;
    room.group = true;
    room.locked = false;
    room.members = new Map([[socket.id, room.hostToken]]);
    room.seats = new Set([room.hostToken]); // every token issued in this room, so dropped devices can come back
    socket.emit('room-group', { roomCode: code, max: GROUP_MAX });
    stats.event('group-made');
  });

  // ...and back again, as long as nobody has joined yet.
  socket.on('unmake-group', (code) => {
    const room = typeof code === 'string' && rooms.get(code);
    if (!room || !room.group || room.hostId !== socket.id || room.members.size > 1) return;
    room.group = false;
    room.members = undefined;
    room.seats = undefined;
    room.locked = false;
    socket.emit('room-ungroup', { roomCode: code });
  });

  socket.on('g-signal', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const { roomCode, to, kind, data } = payload;
    if (typeof roomCode !== 'string' || typeof to !== 'string' || !['offer', 'answer', 'ice'].includes(kind)) return;
    if (!signalingLimiter.isAllowed(socket.id)) return;
    const room = rooms.get(roomCode);
    if (!room || !room.group || !room.members.has(socket.id) || !room.members.has(to)) return;
    if (kind !== 'ice' && (!data || typeof data.sdp !== 'string' || data.sdp.length > 65536)) return;
    if (kind === 'ice' && (!data || typeof data !== 'object' || (data.candidate && String(data.candidate).length > 2048))) return;
    io.to(to).emit('g-signal', { from: socket.id, kind, data });
  });

  socket.on('lock-room', (payload) => {
    const room = payload && typeof payload.code === 'string' && rooms.get(payload.code);
    if (!room || !room.group || room.hostId !== socket.id) return;
    room.locked = !!payload.locked;
    io.to(payload.code).emit('room-locked', { locked: room.locked });
  });

  socket.on('kick', (payload) => {
    const room = payload && typeof payload.code === 'string' && rooms.get(payload.code);
    if (!room || !room.group || room.hostId !== socket.id || payload.id === socket.id || !room.members.has(payload.id)) return;
    room.seats.delete(room.members.get(payload.id));
    room.members.delete(payload.id);
    const target = io.sockets.sockets.get(payload.id);
    if (target) {
      target.emit('room-ended', { code: payload.code, reason: 'removed' });
      target.leave(payload.code);
    }
    io.to(payload.code).emit('member-left', { id: payload.id, removed: true });
  });

  socket.on('leave-room', (code) => {
    const room = typeof code === 'string' && rooms.get(code);
    if (!room || !room.group || !room.members.has(socket.id)) return;
    room.seats.delete(room.members.get(socket.id));
    room.members.delete(socket.id);
    socket.leave(code);
    socket.to(code).emit('member-left', { id: socket.id });
    if (room.hostId === socket.id) room.hostId = null;
    if (room.members.size === 0) closeRoom(code, 'ended');
  });

  // ── WebRTC Signaling (Strict Authorization & Structure Validation) ─────────
  socket.on('webrtc-offer', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const { roomCode, offer } = payload;
    if (!roomCode || typeof roomCode !== 'string' || !offer || typeof offer !== 'object') return;
    if (!signalingLimiter.isAllowed(socket.id)) return;

    const room = rooms.get(roomCode);
    if (!room) return;
    // Strict Authorization: Sender must be host or peer of the target room
    if (socket.id !== room.hostId && socket.id !== room.peerId) return;

    // Structure validation
    if (offer.type !== 'offer' || typeof offer.sdp !== 'string' || offer.sdp.length > 65536) return;

    socket.to(roomCode).emit('webrtc-offer', { offer: { type: offer.type, sdp: offer.sdp } });
  });

  socket.on('webrtc-answer', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const { roomCode, answer } = payload;
    if (!roomCode || typeof roomCode !== 'string' || !answer || typeof answer !== 'object') return;
    if (!signalingLimiter.isAllowed(socket.id)) return;

    const room = rooms.get(roomCode);
    if (!room) return;
    // Strict Authorization: Sender must be host or peer of the target room
    if (socket.id !== room.hostId && socket.id !== room.peerId) return;

    // Structure validation
    if (answer.type !== 'answer' || typeof answer.sdp !== 'string' || answer.sdp.length > 65536) return;

    socket.to(roomCode).emit('webrtc-answer', { answer: { type: answer.type, sdp: answer.sdp } });
  });

  socket.on('webrtc-ice-candidate', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const { roomCode, candidate } = payload;
    if (!roomCode || typeof roomCode !== 'string' || !candidate || typeof candidate !== 'object') return;
    if (!signalingLimiter.isAllowed(socket.id)) return;

    const room = rooms.get(roomCode);
    if (!room) return;
    // Strict Authorization: Sender must be host or peer of the target room
    if (socket.id !== room.hostId && socket.id !== room.peerId) return;

    // Candidate structure validation
    if (candidate.candidate && (typeof candidate.candidate !== 'string' || candidate.candidate.length > 2048)) return;

    socket.to(roomCode).emit('webrtc-ice-candidate', { candidate });
  });

  socket.on('webrtc-restart', (roomCode) => {
    if (!roomCode || typeof roomCode !== 'string') return;
    if (!signalingLimiter.isAllowed(socket.id)) return;
    const room = rooms.get(roomCode);
    if (!room || (socket.id !== room.hostId && socket.id !== room.peerId)) return;
    socket.to(roomCode).emit('webrtc-restart');
  });

  // ── End Room ───────────────────────────────────────────────────────────────
  socket.on('end-room', (roomCode) => {
    if (!roomCode || typeof roomCode !== 'string') return;
    const room = rooms.get(roomCode);
    if (!room) return;
    // Either device in the room can end it for both
    if (room.hostId !== socket.id && room.peerId !== socket.id) return;

    socket.to(roomCode).emit('room-ended', { code: roomCode, reason: 'ended-by-peer' });
    closeRoom(roomCode, 'ended');

    const sockets = io.sockets.adapter.rooms.get(roomCode);
    if (sockets) {
      sockets.forEach(sid => {
        const s = io.sockets.sockets.get(sid);
        if (s) s.leave(roomCode);
      });
    }
  });

  // ── Disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnecting', () => {
    socket.rooms.forEach((roomCode) => {
      if (roomCode === socket.id) return;

      const room = rooms.get(roomCode);
      if (!room) return;

      if (room.group) {
        if (!room.members.has(socket.id)) return;
        room.members.delete(socket.id);
        socket.to(roomCode).emit('member-left', { id: socket.id, dropped: true });
        // Keep the seat token for a while so the same device can come back.
        room.members.size === 0 && (room.hostGrace = setTimeout(() => {
          if (rooms.get(roomCode) === room && room.members.size === 0) closeRoom(roomCode, 'ended');
        }, HOST_GRACE_MS));
        if (room.hostId === socket.id) room.hostId = null;
        return;
      }
      if (room.hostId === socket.id) {
        // Host dropped. Phones sleep and networks switch, so hold the room for a while before closing it.
        room.hostId = null;
        socket.to(roomCode).emit('device-disconnected', { remainingPeers: 1 });
        if (room.hostGrace) clearTimeout(room.hostGrace);
        room.hostGrace = setTimeout(() => {
          if (rooms.get(roomCode) !== room || room.hostId) return;
          io.to(roomCode).emit('room-ended', { code: roomCode, reason: 'host-left' });
          closeRoom(roomCode, 'ended');
        }, HOST_GRACE_MS);
      } else if (room.peerId === socket.id) {
        // Peer disconnected — free the slot, notify host
        room.peerId = null;
        socket.to(roomCode).emit('device-disconnected', { remainingPeers: 1 });
      }
    });
  });
});

// ── LANDING PAGE (prerendered HTML for search and answer engines) ───────────
app.get(['/about', '/about/'], (req, res, next) => {
  res.sendFile(path.join(WEB_DIST, 'about.html'), (err) => err && next());
});

// ── SPA FALLBACK ──────────────────────────────────────────────────────────────
// Client-side routes (/app, /privacy, …) all load the React app.
app.get(/^\/(?!api\/|socket\.io\/).*/, (req, res, next) => {
  if (req.method !== 'GET' || path.extname(req.path)) return next();
  res.sendFile(path.join(WEB_DIST, 'index.html'), (err) => err && next());
});

// ── START ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`[ShareHat] Server running on port ${PORT}`);
});

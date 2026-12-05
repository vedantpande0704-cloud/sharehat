# Deploying ShareHat — hand-off guide

ShareHat is a React (Vite + Tailwind + shadcn/ui) front end served by a small Node.js
server (Express + Socket.IO). The server is required: it introduces the two devices
(WebRTC signaling) over a WebSocket. Files and messages never pass through it.

> **Important:** the server needs a host that keeps a Node process running with
> WebSockets — **Railway, Render, Fly.io, a VPS**. Vercel/Netlify alone can host the
> website but **not** the pairing server (see Option B).

---

## Option A — Everything on Railway (recommended, one service)

1. Push this folder to a GitHub repository (do **not** commit `node_modules` or `dist`).
2. On railway.com → **New Project → Deploy from GitHub repo** → pick the repo.
3. Railway detects Node automatically. Confirm these settings (Service → Settings):
   - **Build command:** `npm run build`
   - **Start command:** `npm start`
   - Node version comes from `package.json` (`>=20`).
4. **Variables** (Service → Variables):
   | Name | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `ALLOWED_ORIGINS` | your public URL, e.g. `https://sharehat.up.railway.app` (comma-separate if several) |
   | `TURN_URL`, `TURN_SECRET` | optional — only if you run a TURN relay (see `.env.example`) |

   Do not set `PORT`; Railway provides it.
5. **Settings → Networking → Generate Domain** (or add a custom domain).
6. Open the URL. Check:
   - `/` shows the homepage, `/app` shows a pairing code and QR.
   - Open `/app` on a phone, enter the code → both show **Connected**.
   - `/api/ice-config` returns JSON.

## Option B — Website on Vercel + server on Railway

1. Deploy the server on Railway exactly as in Option A and note its URL
   (e.g. `https://sharehat.up.railway.app`).
2. On vercel.com → **Add New → Project** → import the same GitHub repo.
   `vercel.json` already sets: build `npm run build:static`, output `dist/static`.
3. Add an environment variable in Vercel: `SHAREHAT_SERVER` = the Railway URL.
4. On Railway, add the Vercel URL to `ALLOWED_ORIGINS`
   (e.g. `https://sharehat.vercel.app,https://sharehat.up.railway.app`).
5. Deploy. Pages use `#/` routes on Vercel (e.g. `https://sharehat.vercel.app/#/app`).

## Option C — Any VPS (Ubuntu, etc.)

```bash
# Node 20+ required
npm install
npm run build
NODE_ENV=production ALLOWED_ORIGINS=https://your-domain.com PORT=3000 npm start
```

Put it behind Nginx/Caddy with HTTPS and WebSocket upgrade enabled
(Nginx: `proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade";`).
Use a process manager such as `pm2` to keep it running.

---

## After it is live

- **HTTPS is required** for phone cameras (QR scanning) and clipboard access.
- **Chrome extension:** its default server is `https://clipboard.e204.store`
  (`web/ext/settings.ts` → `LIVE_SERVER`, and `web/ext-public/manifest.json` →
  `host_permissions`). If the site lives at another domain, change both, run
  `npm run build`, and the new ZIP appears at `public/downloads/sharehat-extension.zip`.
- **Canonical URL / SEO:** update `web/index.html` (`<link rel="canonical">`) and
  `public/sitemap.xml` to the final domain.
- **TURN relay (optional):** without it, a few strict corporate/school networks may
  fail to connect. The app shows a clear "Couldn't connect" message in that case.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Web app → `dist/web`, extension → `dist/extension`, extension ZIP → `public/downloads` |
| `npm start` | Runs the server (serves `dist/web` + signaling) |
| `npm run build:static` | Plain HTML/CSS/JS site → `dist/static` (needs `SHAREHAT_SERVER`) |
| `npm run dev` + `npm run server` | Local development with hot reload |

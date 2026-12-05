# ShareHat v3

Peer-to-peer, ephemeral sharing between your devices. Pair with a 6-character code or a QR scan; text and files go directly between the two devices over an encrypted WebRTC channel. Nothing is stored on the server.

**Stack:** React 19 · Vite · Tailwind CSS v4 · [shadcn/ui](https://ui.shadcn.com) (Radix) · socket.io · WebRTC DataChannels · Node/Express signaling server.

## Run it

```bash
npm install
npm run build     # web app → dist/web, extension → dist/extension, ZIP → public/downloads
npm start         # http://localhost:3000
```

Plain HTML/CSS/JS version (opens from a folder or VS Code Live Server):

```bash
npm run build:static   # → dist/static: index.html, app.css, app.js, config.js
```

Set the signaling server in `dist/static/config.js`. Routes use `#/` there (`index.html#/app`).

Development with hot reload (two terminals):

```bash
npm run server    # signaling server on :3000
npm run dev       # Vite on :5173, proxies /socket.io and /api to :3000
```

**Deploying:** run `npm run build` as the build step (it needs dev dependencies), then `npm start`. The server warns on boot if `dist/web` is missing. Set `ALLOWED_ORIGINS` in production (see `.env.example`).

## Routes

| Path | What |
| --- | --- |
| `/` | Landing page |
| `/app` | The app. `/app?room=CODE` joins a room; old `/?room=CODE` links redirect here |
| `/how-it-works`, `/privacy`, `/terms`, `/extension` | Info pages (old `*.html` URLs redirect) |

## Structure

```
server.js                    signaling server (rooms, rate limits, ICE config, SPA fallback)
web/index.html               web app entry
web/src/
  session/engine.ts          the whole session protocol, no UI: socket, WebRTC, queue, file streaming
  session/useSession.ts      React hook over the engine (useSyncExternalStore)
  components/ui/             shadcn/ui components (themed)
  components/sharehat/       ShareHat components: code tiles, status pill, timer, conversation, panels…
  pages/                     Landing, AppPage, HowItWorks, Legal, ExtensionPage
  index.css                  theme tokens (shadcn variables + pastel state colours)
web/ext/                     Chrome extension: side panel + popup (React, same engine and components)
web/ext-public/              extension manifest, service worker, icons (copied as-is)
components.json              shadcn config, so `npx shadcn add <component>` works
```

## Design system

“Soft shell, pastel signals”: a frosted grey-green shell around a white workspace. Black marks what’s primary or selected; pastels mark state, always paired with a word.

| Token | Fill / text | Means |
| --- | --- | --- |
| lavender | `#EAE5FB` / `#3E3480` | sending, receiving |
| sky | `#E1F1FC` / `#1E4E73` | queued, sent |
| mint | `#DDF6E6` / `#11683A` | received, connected |
| peach | `#FFEFD2` / `#7A4A00` | waiting, warnings |
| rose | `#FCE4E4` / `#A3241F` | failed, ending |

## What changed from v2

**Protocol and server**
- Join errors are specific: `invalid`, `not-found`, `expired`, `ended`, `full`, `own-room`, `rate-limited` (v2 sent “room full” for all of them).
- Rooms send their `expiresAt`, so both devices show a live countdown; the sweeper runs every 30 s so rooms close on time.
- `room-ended` carries a reason (`expired`, `ended-by-peer`, `host-left`). Either device can end a session for both.
- New `webrtc-restart` signal powers “Try again” after a failed connection.
- CSP no longer allows inline scripts or CDNs; Inter is self-hosted.

**App**
- 30-second connection watchdog with a clear failure screen (v2 described one but didn’t have it).
- Detects direct vs relayed (TURN) connections and says so.
- Devices introduce themselves (“Chrome on Android”).
- Files send one at a time from a queue, can be cancelled, show speed and time left, and fail visibly if the connection drops.
- Ending a session warns about received files you haven’t saved; browser `alert()`/`confirm()` are gone.
- Mobile uses a standard tab bar instead of the blurred swipe deck; “Scan a QR” leads on phones.
- Error boundary: an unexpected error shows a reload screen, never a blank page.

**Extension**
- Rebuilt in React on the same engine; context menu adds “Send image link”.
- Host permissions narrowed to ShareHat’s servers; custom servers ask for permission when you add them.
- Badge shows connected / connecting / failed; the popup knows when the side panel is closed.

## Not included

The Windows (Electron) companion isn’t in this repository. Its screens are designed (see the design canvas); the landing page lists it as coming with the next release.

# Workout Log (working title)

A phone-first workout logger, installable as a web app. Build your own routines
(or start from a template), log sets at the gym with rest and set timers, and get
double-progression suggestions for what to lift next time. Progress charts,
a block tracker and history are built in.

All data stays on the device (browser storage). **Settings → Export backup**
saves a plain JSON file (`kind: "workout-log-backup"`, `version: 1`) that a future
native iOS app can import.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Where things live

| Path | What |
|---|---|
| `src/program/program.ts` | Routine data model (days, exercises, per-set reps/time and rest) and editing helpers |
| `src/program/templates.ts` | Built-in starter routines |
| `src/program/library.ts` | Built-in exercise library (custom exercises are stored per device) |
| `src/workout/progression.ts` | Double progression, deload and recovery-flag rules |
| `src/workout/model.ts` | Logged session format, block/week and day-rotation helpers |
| `src/workout/storage.ts` | Browser storage, backup and restore |
| `src/pages/` | Today, Workout, History, Progress, Routines (builder), Guide, Settings |
| `src/appInfo.ts` | App name (also set in `index.html` and `vite.config.ts`) |

## Install on iPhone

Deploy `dist/` to any static HTTPS host with a fallback to `/index.html`
(Netlify, Vercel, Cloudflare Pages), open the URL in **Safari**, then
**Share → Add to Home Screen**.

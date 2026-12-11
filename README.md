# Hakase Workshop: frontend (the pages)

React 18, TypeScript, Vite. The join page, the steps, the tool, the control room and the projector view. It works nothing out itself: everything comes from the [backend](../backend) API over HTTP.

## Set up and run

```bash
cd frontend
npm ci
cp .env.example .env      # the defaults work
```

| | Command |
|---|---|
| While editing | `npm run dev` → http://127.0.0.1:5180 (reloads as you edit) |
| Build | `npm run build` → `dist/` (static files) |
| Serve the build | `npm start` → http://0.0.0.0:4180 |
| Serve the build with pm2 | `pm2 start npm --name hakase-workshop-web -- start && pm2 save` |
| Check types | `npm run typecheck` |

`npm run dev` and `npm start` pass `/api` on to the backend (`API_PROXY`, default `http://127.0.0.1:8040`), so the pages and the API share one address and nothing else is needed.

## Settings (`.env`)

| Variable | Default | What |
|---|---|---|
| `VITE_API_URL` | empty | Empty: the pages call `/api` on their own address (recommended). Set it only if the API is on another address, e.g. `https://api.example.com`; it is built into the pages, so rebuild after changing it. |
| `API_PROXY` | `http://127.0.0.1:8040` | Where `npm run dev` and `npm start` send `/api`. |
| `PORT`, `HOST` | `4180` (start), `5180` (dev) | |

## In production

The simplest: one server, one address. Build the pages, and let Caddy serve `dist/` and pass `/api` to the backend:

```
workshop.hakase.ai {
    encode zstd gzip
    handle /api/* {
        reverse_proxy 127.0.0.1:8040
    }
    handle {
        root * /path/to/hakase-workshop/frontend/dist
        try_files {path} /index.html
        file_server
    }
}
```

Or keep `npm start` running (pm2 above) and replace the second `handle` with `reverse_proxy 127.0.0.1:4180`.

## Pages

| Address | Who | What |
|---|---|---|
| `/`, `/j/CODE` | Students | Join (the QR code opens `/j/CODE` with the code filled in) |
| `/session` | Students | The workshop: lobby, seven steps, the tool, the wrap-up |
| `/admin` | You | Sign in, sessions |
| `/admin/s/ID` | You | The control room (keep it on your laptop) |
| `/admin/s/ID/screen` | The room | The projector view (share only this window) |

## Layout

```
src/
  api/        client.ts (fetch, the student's sign-in), types.ts (what the API sends)
  student/    Join, Session, StepScreen, Ask, ToolScreen, Overlays (polls, quiz)
  admin/      Login, Sessions, Control, Projector
  ui/         bits.tsx (logo, icons), Chart.tsx (SVG chart)
  styles.css
```

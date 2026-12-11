# Hakase Workshop

A live, instructor-led workshop: students build their own PK tool, one line of Python at a time, while you run the session from your laptop and show the class's results on the projector.

Two separate apps, in two repos, that talk only over HTTP:

| | What | Runs with |
|---|---|---|
| [backend](https://github.com/pranay-interakt/hakase_mu_workshop_backend) (separate repo) | The API: sessions, students, every calculation (the students' Python, the tests, the answers, the tool, the challenge), the database | Python 3.11+, FastAPI, SQLite. **pm2** in production |
| frontend ([this repo](https://github.com/pranay-interakt/hakase_mu_workshop)) | The pages: join, the steps, the tool, the control room, the projector view. Shows what the API sends; works nothing out itself | Node 18+ (20+ recommended), React, Vite. **npm** |

```
browser ──► frontend (npm start, port 4180) ──/api──► backend (pm2, port 8040) ──► SQLite file
```

In production, Caddy sits in front: it serves the built pages and passes `/api` to the backend, on one address (for example `https://workshop.hakase.ai`).

## Run it on your laptop

```bash
# 1. The API
git clone https://github.com/pranay-interakt/hakase_mu_workshop_backend.git
cd hakase_mu_workshop_backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m workshop add-admin you@hakase.ai "Your Name"   # asks for a password
.venv/bin/python -m workshop serve                                  # http://127.0.0.1:8040

# 2. The pages, in a second terminal
git clone https://github.com/pranay-interakt/hakase_mu_workshop.git
cd hakase_mu_workshop
npm ci
npm run build
npm start                                                           # http://127.0.0.1:4180
```

Open http://127.0.0.1:4180/admin and sign in. (`npm run dev` instead of `build` + `start` reloads the pages as you edit them.)

To let students on the same Wi-Fi join your laptop directly, give them your laptop's address with port 4180 (for example `http://192.168.1.20:4180`). `npm start` already listens on the network; the projector shows whatever address you opened it on.

## Put it online (workshop.hakase.ai)

On a small Linux server (1 CPU and 1 GB is plenty for 100 students):

1. Point `workshop.hakase.ai` at the server (an A record).
2. **Backend, on pm2:**
   ```bash
   git clone https://github.com/pranay-interakt/hakase_mu_workshop_backend.git && cd hakase_mu_workshop_backend
   python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
   cp .env.example .env                      # defaults are fine
   .venv/bin/python -m workshop add-admin you@hakase.ai "Your Name"
   pm2 start ecosystem.config.cjs && pm2 save
   ```
   This is the workshop's own pm2 app (`hakase-workshop-api`); it does not touch any other app's pm2 setup.
3. **Frontend, with npm:**
   ```bash
   git clone https://github.com/pranay-interakt/hakase_mu_workshop.git && cd hakase_mu_workshop
   npm ci && npm run build
   ```
   Then either let Caddy serve `dist/` (below, recommended), or run `npm start` (on pm2 too if you like: `pm2 start npm --name hakase-workshop-web -- start`).
4. **Caddy** for https, one address for both (`/etc/caddy/Caddyfile`, then `sudo systemctl reload caddy`):
   ```
   workshop.hakase.ai {
       encode zstd gzip
       handle /api/* {
           reverse_proxy 127.0.0.1:8040
       }
       handle {
           root * /home/ubuntu/hakase_mu_workshop/dist
           try_files {path} /index.html
           file_server
       }
   }
   ```
   (If you run `npm start` instead, the second `handle` is `reverse_proxy 127.0.0.1:4180`.)

To update: in the backend folder `git pull && .venv/bin/pip install -r requirements.txt && pm2 restart hakase-workshop-api`; in this folder `git pull && npm ci && npm run build`. The database is created and updated in place; nothing is lost.

**Pages on a different address from the API?** Build the frontend with `VITE_API_URL=https://api.example.com npm run build`, and set `WORKSHOP_ORIGINS=https://workshop.example.com` in the backend's `.env`.

## The session

| Part | Students do | You do |
|---|---|---|
| Lobby | Join, see what they will build and which volunteer is theirs | Show the projector view (code and QR code), ask the warm-up poll, run the quiz |
| 1. How fast a drug leaves | `elimination_rate()`, `half_life()` | Ask the poll first, open Part 1 |
| 2. The level over time | `level_after_injection()`, `level_after_tablet()`, `exposure()` | Poll, open Part 2 |
| 3. Real blood samples | `slice_area()`, `clearance()` on their volunteer's samples | Poll; the projector shows every student's clearance |
| 4. Your PK tool | Simulate doses (or any drug they look up), analyse samples, input sets A, B and C, the challenge: keep Meera, who smokes, between 5 and 15 mg/L | Open the challenge, then show the leaderboard |
| Wrap-up | See their summary, download their tool as a notebook | Run the same quiz again: before and after on the big screen |

Each step: type (or copy) a line of Python, press Run until the server's tests are green, then answer a question by calling their own function. Typing the number alone does not count.

## On the day

- Open the control room on your laptop. Press **Open projector view**: a separate window. **Share only that window.** The control room shows answers; the projector never shows one until you press "Show the result".
- **Open Part N** moves everyone who has finished to the next part. Students who are behind keep working where they are.
- **I'm stuck** puts a student on your Help list, oldest first. Press **Helped** when done.
- **Results (CSV)**: for each student, steps done, the clearance they measured, quiz before and after, their challenge plan and score.

## If something goes wrong

| What | What happens |
|---|---|
| A student reloads or closes the tab | They come back to the same place; their work is on the server. |
| A student moves to another laptop | They join with the same name and press "Yes, that is me"; their work comes with them. The old laptop is signed out. |
| The Wi-Fi drops, or the API restarts | Typing is kept on the device; Run says it cannot reach the workshop; the page shows "Reconnecting". Once it is back, Run works and everything is saved. |
| Someone joins with a wrong name | Remove them under **The class → Manage**. |
| The code leaks | **New code**: the old one stops working for new joins; students already in stay in. |

## Checks

```bash
npm run typecheck                       # this repo
```

The backend repo has the API tests (106, including every number checked against its published source), plus the end-to-end (Playwright) and load scripts: see its [README](https://github.com/pranay-interakt/hakase_mu_workshop_backend#tests).

## The frontend in detail

React 18, TypeScript, Vite. The join page, the steps, the tool, the control room and the projector view. It works nothing out itself: everything comes from the [backend](https://github.com/pranay-interakt/hakase_mu_workshop_backend) API over HTTP.

### Set up and run

```bash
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

### Settings (`.env`)

| Variable | Default | What |
|---|---|---|
| `VITE_API_URL` | empty | Empty: the pages call `/api` on their own address (recommended). Set it only if the API is on another address, e.g. `https://api.example.com`; it is built into the pages, so rebuild after changing it. |
| `API_PROXY` | `http://127.0.0.1:8040` | Where `npm run dev` and `npm start` send `/api`. |
| `PORT`, `HOST` | `4180` (start), `5180` (dev) | |

### In production

The simplest: one server, one address. Build the pages, and let Caddy serve `dist/` and pass `/api` to the backend:

```
workshop.hakase.ai {
    encode zstd gzip
    handle /api/* {
        reverse_proxy 127.0.0.1:8040
    }
    handle {
        root * /path/to/hakase_mu_workshop/dist
        try_files {path} /index.html
        file_server
    }
}
```

Or keep `npm start` running (pm2 above) and replace the second `handle` with `reverse_proxy 127.0.0.1:4180`.

### Pages

| Address | Who | What |
|---|---|---|
| `/`, `/j/CODE` | Students | Join (the QR code opens `/j/CODE` with the code filled in) |
| `/session` | Students | The workshop: lobby, seven steps, the tool, the wrap-up |
| `/admin` | You | Sign in, sessions |
| `/admin/s/ID` | You | The control room (keep it on your laptop) |
| `/admin/s/ID/screen` | The room | The projector view (share only this window) |

### Layout

```
src/
  api/        client.ts (fetch, the student's sign-in), types.ts (what the API sends)
  student/    Join, Session, StepScreen, Ask, ToolScreen, Overlays (polls, quiz)
  admin/      Login, Sessions, Control, Projector
  ui/         bits.tsx (logo, icons), Chart.tsx (SVG chart)
  styles.css
```

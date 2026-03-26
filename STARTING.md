# Starting the project (multiplayer platform)

This repo has two “entry points”:

1) **Static games** at repo root (`/index.html`) — can be served by any static file server.
2) **Multiplayer platform** under `apps/` — Fastify + Socket.IO server and React/Vite web client.

## Prereqs

- Node **20.11+** (see `engines.node` in the root `package.json`).
- Optional (recommended for auth/leaderboards): Docker Desktop (or Postgres installed locally).

## Install

From repo root:

1) `npm install`

## Database (optional but needed for auth/leaderboard)

### Option A — Docker (recommended)

1) Start services:

   `docker compose up -d`

2) Create server env file:

   `cp apps/server/.env.example apps/server/.env`

   Then edit `apps/server/.env` and set `JWT_SECRET` to a random string (>= 32 chars).

3) Generate Prisma client + create tables

This repo doesn’t currently check in Prisma migrations, so use `db push` to create tables:

   `npm -w @game/server run prisma:generate`
   `cd apps/server && npx prisma db push`

Notes:

- If you see P1001 (can’t reach DB), it usually means Postgres isn’t running yet. Confirm with `docker compose ps`.
- If you *do* add migrations later, you can switch to `npx prisma migrate dev`.

### Option B — Local Postgres

1) Install Postgres 16.
2) Create a DB/user matching `apps/server/.env.example`.
3) Then run the same Prisma steps as above.

## Build (required for server dev)

The server dev script runs compiled output from `apps/server/dist`, so build once:

- `npm run build:engines` (run this from repo root, not `apps/server/`)
- `npm -w @game/server run build`

## Run

- Start both web + server:

  `npm run dev`

Endpoints:

- Web: http://localhost:6969/
- Server health: http://localhost:3001/health

## Common issues

### `unknown shorthand flag: 'd' in -d`

This happens if `-d` is being applied to the base `docker` command instead of Compose.

Use exactly:

`docker compose up -d`

(space between `docker` and `compose`).

### `zsh: command not found: p`

Use `cp`, not `p`:

`cp apps/server/.env.example apps/server/.env`

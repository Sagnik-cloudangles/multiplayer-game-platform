# Runbook: start backend + frontend

This repo is a monorepo using **npm workspaces**.

## Prereqs

- Node.js (recommended: Node 20)
- npm

Optional for persistence/leaderboards:

- PostgreSQL (Prisma uses `DATABASE_URL`)
- Redis (future/shared rate limiting)

## 1) Install dependencies

From repo root:

```bash
npm ci
```

If you’re iterating locally and don’t have a lockfile match, use:

```bash
npm install
```

## 2) Start the backend (Fastify + Socket.IO)

### Dev (no DB required)

This mode runs the server with in-memory lobby/session storage.

```bash
npm -w apps/server run build
node apps/server/dist/index.js
```

Health check:

```bash
curl http://localhost:3001/health
```

### Dev with Postgres/Prisma

1. Set `DATABASE_URL` (see [`apps/server/.env.example`](apps/server/.env.example:1)).
2. Run Prisma migrate/generate:

```bash
npm -w apps/server run prisma:generate
npm -w apps/server run prisma:migrate
```

3. Start server:

```bash
DATABASE_URL='postgresql://USER:PASS@HOST:5432/DB?schema=public' node apps/server/dist/index.js
```

### Production mode requirements

In production mode, env validation enforces:

- `APP_ENV=production`
- `JWT_SECRET` (>= 32 chars)
- `DATABASE_URL` (must connect successfully)

Example:

```bash
APP_ENV=production \
JWT_SECRET='replace-with-a-long-random-secret-at-least-32-chars' \
DATABASE_URL='postgresql://USER:PASS@HOST:5432/DB?schema=public' \
node apps/server/dist/index.js
```

## 3) Start the frontend (React + Vite)

```bash
npm -w apps/web run dev
```

Open:

- `http://localhost:6969/`

Notes:

- Vite dev server proxies `/api/*` to `http://localhost:3001` via [`apps/web/vite.config.ts`](apps/web/vite.config.ts:1).

## 4) Create an account (JWT)

Open:

- `http://localhost:5173/auth`

Sign up / log in. The web app stores the access token in `localStorage` as `accessToken`, and the Socket.IO client sends it in the handshake.

## Ports

- Backend: `3001`
- Frontend: `6969`

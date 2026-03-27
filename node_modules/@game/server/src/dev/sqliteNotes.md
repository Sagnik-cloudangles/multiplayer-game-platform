# Dev note: local DB without Docker

This workspace can’t access the Docker daemon (permission denied), so for local DB you have two options:

1) Run Postgres/Redis outside this environment (recommended for prod parity), then set [`DATABASE_URL`](../.env.example:1).
2) Temporarily switch Prisma to SQLite for local development.

## SQLite quick switch (dev only)

1. Edit [`apps/server/prisma/schema.prisma`](../../server/prisma/schema.prisma:1)

Change:

- `provider = "postgresql"`

to:

- `provider = "sqlite"`

And set:

- `url = "file:./dev.db"`

2. Run:

```bash
npm -w apps/server run prisma:migrate -- --name init
```

3. Start server with `DATABASE_URL` unset (or with SQLite URL).

Revert before deploying.


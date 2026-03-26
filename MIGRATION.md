# Migration workspace layout

New monorepo layout (legacy code remains at repo root for reference during extraction):

- `apps/web`: React UI
- `apps/server`: Node backend (HTTP + WebSockets)
- `packages/engines/*`: extracted game engines (pure logic)

Hill climb racing is excluded from the target platform.


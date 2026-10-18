# UNORA project documentation

This documentation describes the implemented UNORA condo rental application.
Source code is in [`backend/`](../backend/) and [`frontend/`](../frontend/).

## Docker Compose

From the repository root, copy `.env.example` to `.env`, set private
`POSTGRES_PASSWORD` and `ADMIN_PASSWORD` values, and set `ADMIN_USERNAME`.
Then run `docker compose up --build -d`. Open
`http://localhost:8080/condos` (or the port set by `HTTP_PORT`). The public
Nginx service sends `/api/` and `/database/health` to Nest and other paths to
the frontend Nginx service. The frontend uses the same-origin `/api` URL.

Postgres data is stored in the `postgres_data` Docker volume. Uploaded condo
photos are stored in the separate `condo_photos` Docker volume mounted at
`/var/lib/condo-photos` in the backend container. Both volumes survive backend
container replacement. Nest waits for
Postgres to become healthy, runs pending TypeORM migrations, and then starts.
Only the reverse proxy publishes a host port. Changes to `POSTGRES_DB`,
`POSTGRES_USER`, or `POSTGRES_PASSWORD` after the volume is initialized do not
change the existing database account; update the database separately if needed.

## Application contracts

- [Authorization and API](authorization.md) — roles, login, sessions, listing visibility, templates, accounts, and migration behavior.
- [Backend README](../backend/README.md) — backend commands and configuration.
- [Frontend README](../frontend/README.md) — UNORA public and staff routes, design asset, and commands.
- [Frontend palette](frontend/color.md) — implemented colors and typography.

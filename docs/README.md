# Project documentation

This documentation describes the implemented backend service and its runtime
contracts. The backend source of truth is in [`backend/`](../backend/).

## Docker Compose

From the repository root, copy `.env.example` to `.env`, set a private
`POSTGRES_PASSWORD`, then run `docker compose up --build -d`. Open
`http://localhost:8080/condos` (or the port set by `HTTP_PORT`). The public
Nginx service sends `/api/` and `/database/health` to Nest and other paths to
the frontend Nginx service. The frontend uses the same-origin `/api` URL.

Postgres data is stored in the `postgres_data` Docker volume. Nest waits for
Postgres to become healthy, runs pending TypeORM migrations, and then starts.
Only the reverse proxy publishes a host port. Changes to `POSTGRES_DB`,
`POSTGRES_USER`, or `POSTGRES_PASSWORD` after the volume is initialized do not
change the existing database account; update the database separately if needed.

## Backend

- [Overview](backend/overview.md) — Application structure, startup flow, and current database scope.
- [HTTP API](backend/api.md) — Implemented HTTP routes and response contracts.
- [Configuration and database connection](backend/configuration.md) — Environment variables, validation, and TypeORM connection behavior.
- [Testing](backend/testing.md) — Test commands, coverage, and database-test isolation.

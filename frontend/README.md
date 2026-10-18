# Condo Atlas frontend

This React/Vite client serves the public catalog at `/condos` and public listing
details at `/condos/:id`. Staff sign in at `/staff/login` and manage listings,
templates, and (for admins) moderator accounts at `/staff`. Moderator password
changes are available at `/staff/change-password`. Staff create and edit
listings through `/condos/new` and `/condos/:id/edit`.

Staff can enter a coordinate pair and a separate Google Maps sharing URL in
the listing form. Coordinates show an interactive OpenStreetMap preview on
the detail page; the saved sharing URL provides the Map link in list and
detail views. Either value can be absent without hiding the listing.

The frontend stores its bearer token in tab-scoped `sessionStorage`. Backend
route permissions remain authoritative. See [authorization and API](../docs/authorization.md).

## API configuration

The client uses `VITE_API_BASE_URL` as its API base URL. If it is not set, it defaults to `/api`:

```bash
VITE_API_BASE_URL=https://api.example.test/api bun run dev
```

With the default value, Vite proxies `/api` requests to `http://localhost:3000` during development. Start the backend on that port to use the inventory locally.

## Scripts

```bash
bun run dev
bun run build
bun run lint
bun run test
```

The test command uses Bun's built-in test runner, so no additional testing dependency is required.

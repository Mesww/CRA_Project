# Condo Atlas frontend

This is the read-only React/Vite condo inventory client. It serves the listings at `/condos` and individual records at `/condos/:id`.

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

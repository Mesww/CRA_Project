# UNORA frontend

This React/Vite client serves the UNORA public catalog at `/condos` and public
listing details at `/condos/:id`. The public catalog uses published API listings,
server-side search, range filters, sorting, and pagination. The hero's interior
image is a generated brand image based on the supplied UNORA design reference;
it does not represent a listing. Listing cards use the listing's own photo or
a neutral no-photo state. The catalog shows card-shaped placeholders on the
initial load, then keeps existing cards visible while pages or filters refresh.
Each card's photo area shimmers until its photo loads.

The public search matches condo names and property codes. Its primary controls
cover search text, budget, and minimum bedrooms; the expanded filters add price,
bedroom, bathroom, and size ranges plus sorting. Results come from the backend
in pages of nine. The listing grid has three columns on desktop, two on tablet,
and image-left rows on mobile.

Staff sign in at `/staff/login`, manage the DataGrid inventory at
`/staff/inventory`, and open full staff listing details at `/staff/condos/:id`.
The inventory retains server-side pagination and sorting, column filters, and
page sizes of 10, 25, 50, or 100. Staff can create or edit listings, generate
marketing posts, and publish or archive them from the workspace.
Templates and (for admins) moderator accounts remain at `/staff`. Moderator
password changes are available at `/staff/change-password`. Existing creation
and editing deep links remain `/condos/new` and `/condos/:id/edit`. An old
`/condos/:id` bookmark for an unpublished listing redirects signed-in staff to
its protected staff detail after the public request returns 404.

Staff can enter a coordinate pair and a separate Google Maps sharing URL in
the listing form. Coordinates show an interactive OpenStreetMap preview on
the detail page; the saved sharing URL provides the Map link in list and
detail views. Either value can be absent without hiding the listing.

The frontend stores its bearer token in tab-scoped `sessionStorage`. Public
catalog and detail requests use public scope even when a staff session exists.
Backend route permissions remain authoritative. See
[authorization and API](../docs/authorization.md).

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

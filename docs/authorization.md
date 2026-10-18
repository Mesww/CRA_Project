# Authorization and API

## Roles and sessions

Visitors can read published condo listings and their details without signing in.
Public list and detail responses retain the existing response shape but return
empty `ownerName` and `contactChannels` values and omit `status`. Owner and
contact-channel filters, and owner sorting, require staff scope. Public general
search matches property codes and condo names only; staff search also matches
owner names. Moderators can manage all listings and post templates. Admins have
those permissions and can manage moderator accounts. There is no public
registration route.

The admin signs in with `ADMIN_USERNAME` and `ADMIN_PASSWORD` from the backend
environment. The admin password is never written to the database. Moderator
passwords use salted scrypt hashes. Login creates a random 12-hour bearer token;
the database stores only its SHA-256 hash. The frontend keeps the token in
`sessionStorage` for the current browser tab. Send it as
`Authorization: Bearer <token>`. Logout deletes the session. Every protected
request checks the session and the current moderator account state, so a
deactivated moderator loses access immediately.
Restarting the backend clears admin sessions, including when admin environment
credentials are rotated. Moderator sessions remain valid until expiry or
account/password changes.

`POST /api/auth/login` accepts `{ "username": "...", "password": "..." }` and
returns `{ "token": "...", "user": { "role", "id", "username", "mustChangePassword" } }`.
`GET /api/auth/me` returns `{ "user": ... }`; `POST /api/auth/logout` returns
204. Moderators use `POST /api/auth/change-password` with `currentPassword` and
`newPassword`; it revokes prior sessions and returns a replacement `{ "token", "user" }`.
New and reset moderator accounts start with
`mustChangePassword: true`; they can use `/api/auth/me`, logout, and change
password, but other staff routes return 403 until the change succeeds.
Passwords must be 12 to 256 characters.

Missing or invalid authentication returns 401. Authenticated users without
permission, including moderators on admin routes, receive 403. Request
validation returns 400; duplicate usernames or template keys return 409.
Unpublished public listing details return 404.

## Listings

`GET /api/condo` keeps its paginated `{ data, total, limit, offset }` response,
filtering to `published` for visitors. `GET /api/condo/:id` returns a published
listing with public fields. Staff append `?scope=staff` to
either route to see draft, published, and archived listings; only the staff list
accepts a `status` filter. The server enforces visibility even when callers
bypass the frontend.

The list also accepts `columnFilters` as a URL-encoded JSON array of
`{ "field", "operator", "value" }` objects (up to 20). Entries are combined
with AND, alongside the existing search, range, status, sorting, and pagination
parameters. Filterable fields and operators are:

| Field | Operators |
| --- | --- |
| `id` | `equals` |
| `propertyCode`, `condoName` | `contains`, `equals`, `startsWith`, `endsWith` (case-insensitive) |
| `ownerName` (staff scope only) | `contains`, `equals`, `startsWith`, `endsWith` (case-insensitive) |
| `price`, `bedrooms`, `bathrooms`, `size` | `=`, `!=`, `>`, `>=`, `<`, `<=` |
| `createdAt` | `is`, `after`, `onOrAfter`, `before`, `onOrBefore` |
| `status` | `is` (staff scope only) |

Values are strings. Numeric fields accept database-range decimal integers; ID
accepts a positive bigint. Dates use real `YYYY-MM-DD` calendar dates in UTC.
`is` matches the entire selected UTC day; `after` and `onOrBefore` exclude and
include that full day, respectively. Invalid filters return 400. The response
`total` counts all matching listings before `limit` and `offset` are applied.
The staff inventory grid at `/staff/inventory` exposes these filters from each
data column menu. Editing a filter sends a new list request only after Apply;
Cancel discards the edit.
Each column has a Clear filter action, and the form's Clear all filters action
resets both form and column filters.

`POST /api/condo` creates a draft. Staff use `PATCH /api/condo/:id` with
`status: "draft" | "published" | "archived"` to change visibility. Archiving
keeps the record for staff and removes it from public reads. Listing deletion
is disabled and returns 403 to authenticated staff. The old
`GET /api/condo/:id/marketing-template` response remains `{ content }`, but now
requires staff authentication.

Migration `1760000000003` adds the status column, changes all existing listings
to published, and retains draft as the default for new rows. Migration
`1760000000004` creates moderator and session tables. Apply migrations through
the existing startup or `bun run migration:run` workflow; no production data
reset is required.

## Listing location

Listing responses include `latitude`, `longitude`, and `googleMapsUrl` as
separate nullable fields. Migration `1760000000006` adds the nullable columns;
existing listings therefore remain valid without location data. Staff can edit
all three values in the condo form. The public detail page shows an interactive
OpenStreetMap preview with a marker when both coordinates are present. The
list and detail pages show a Map link only when `googleMapsUrl` is present.
That link uses the saved Google Maps sharing URL; it is never generated from
the coordinates.

`POST /api/condo` may omit location fields. If coordinates are supplied, both
must be finite numbers: latitude from -90 through 90 and longitude from -180
through 180. `PATCH /api/condo/:id` may omit the pair to preserve it, supply
both numbers to update it, or supply both as `null` to clear it. The Google
Maps URL is independent: omit it to preserve the current value on PATCH, set
it to a valid HTTPS Google Maps sharing URL, or send `null` on PATCH to clear
it. Invalid or partial coordinate pairs and unsupported URLs return 400.

## Listing photos

Listing responses include `photos`, an array ordered by `position`. Each item
contains `id`, `url`, `position` (starting at zero), and `isCover`. A listing has
at most 12 photos and exactly one cover when it has any photos. The first upload
becomes the cover. The condo list shows the cover thumbnail; the detail page
shows every photo. Staff save a new listing before adding photos in the editor.

Photo URLs point to `GET /api/condo/:id/photos/:photoId/file`. The backend checks
the listing status and the current session on every request. Visitors can read
photos only while a listing is published. Staff can preview draft and archived
photos using a bearer token; the token is sent in the request header, never in
the URL. Unpublished photo requests without staff access return 404. Files are
served through Nest rather than a public static directory.

Admins and moderators with completed password changes can use these routes:

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /api/condo/:id/photos` | Multipart field `photo` | Add photo and return metadata |
| `PUT /api/condo/:id/photos/:photoId` | Multipart field `photo` | Replace image, retaining ID, position, and cover choice |
| `PATCH /api/condo/:id/photos/order` | `{ "photoIds": ["..."] }`, containing every photo ID exactly once | Set display order |
| `PATCH /api/condo/:id/photos/:photoId/cover` | None | Choose the cover |
| `DELETE /api/condo/:id/photos/:photoId` | None | Remove photo (204); if it was the cover, the first remaining photo becomes cover |

Uploads accept single frame JPEG, PNG, and WebP images up to 10 MB in original
size. The backend verifies and re-encodes the image, stripping metadata before
storage. It rejects SVG, animations, malformed images, oversized files, and
uploads beyond the 12 photo limit. Stored filenames are generated by the
server. Migration `1760000000005` creates photo metadata records. In Docker,
image files use the persistent `condo_photos` volume; outside Docker,
`PHOTO_STORAGE_DIR` selects their directory.

## Templates and accounts

Staff use `GET /api/condo/post-templates`, `GET /api/condo/post-templates/:id`,
`POST /api/condo/post-templates`, `PATCH /api/condo/post-templates/:id`, and
`DELETE /api/condo/post-templates/:id`. A template has `id`, `key`, `name`,
`locale`, and `content`. Creation accepts the latter four; updates accept
`name`, `locale`, and `content`. The key is immutable. The built-in
`standard-listing` template can be edited but deletion returns 409.

`POST /api/condo/post-generations` accepts `listingId` and `templateId`, then
returns generated `text` and source metadata for preview/copy. It does not
create or publish another record.

Admin-only `GET /api/moderators` lists sanitized account records. Admins use
`POST /api/moderators` with `username` and `temporaryPassword`,
`PATCH /api/moderators/:id` with `username` and/or `active`, and
`POST /api/moderators/:id/reset-password` with `temporaryPassword`. Responses
never include passwords or password hashes. Deactivation and reset revoke
existing sessions; reactivation does not restore them.

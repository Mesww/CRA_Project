# Authorization and API

## Roles and sessions

Visitors can read published condo listings and their details without signing in.
Those details include the owner name and contact channels. Moderators can manage
all listings and post templates. Admins have those permissions and can manage
moderator accounts. There is no public registration route.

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
listing with the existing fields plus `status`. Staff append `?scope=staff` to
either route to see draft, published, and archived listings; only the staff list
accepts a `status` filter. The server enforces visibility even when callers
bypass the frontend.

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

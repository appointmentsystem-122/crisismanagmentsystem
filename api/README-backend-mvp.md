# Backend MVP Notes

## New Endpoints

- `POST auth/change-password`
- `GET auth/sessions`
- `DELETE auth/sessions/{id}`
- `GET reports/{id}`
- `GET reports/{id}/timeline`
- `GET news`
- `GET search?q=...`
- `GET admin/contact-submissions`
- `GET admin/newsletter-subscribers`
- `PATCH admin/crisis-alerts/{id}`
- `DELETE admin/crisis-alerts/{id}`
- `DELETE admin/hospitals/{id}`
- `DELETE admin/shelters/{id}`

## Security/Validation hardening

- Invalid JSON now returns `400 INVALID_JSON`.
- CORS now validates origin against `CC_ALLOWED_ORIGINS` (comma-separated, default localhost only).
- IP extraction trusts proxy headers only for local/private proxy addresses.
- Password policy now requires:
  - minimum 8 chars
  - uppercase + lowercase + number

## Database

Run schema, then migrations in order:

1. `database/schema.sql`
2. `database/migrations/2026-05-01_001_external_feed_cache_compat.sql`
3. `database/migrations/2026-05-01_002_reporting_and_public_indexes.sql`

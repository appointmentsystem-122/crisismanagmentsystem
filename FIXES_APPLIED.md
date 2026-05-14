# Professional Fixes Applied

## Security and authentication

- Removed the browser-accessible `api/seed_admin_once.php` script.
- Added `api/tools/create_admin.php`, a CLI-only admin setup utility.
- Removed `api/config.local.php` from the deliverable so local credentials are not shipped.
- Public registration now always creates a `citizen` account.
- Login no longer changes a user's role based on email keywords.
- Admin/medical roles must be managed intentionally by trusted setup or admin workflows.

## Reliability

- Added a clear backend error when `pdo_mysql` is missing instead of returning a vague `could not find driver` message.
- Kept `api/config.example.php` as the safe configuration template.
- Updated local setup instructions for XAMPP, database import, API health checks, and admin creation.

## Data correctness

- Removed the frontend fallback that silently saved failed incident reports to `localStorage` while showing success.
- The report form now shows success only after the backend confirms the report was saved.
- If the API is unavailable or the database fails, the user sees an error instead of a false success message.

## Frontend robustness

- Added null checks around the report modal bindings so pages that do not contain the report modal do not crash.
- Kept the existing UI behavior while making submission status accurate.

## Performance

- Optimized oversized JPG/PNG images in `img/` to reduce project size and improve page loading speed.


## Medical Team Role UI Update

- Added `Medical Team` to the Admin > Users role filter.
- Added `Medical Team` to the Add User and Edit User role dropdowns.
- The UI sends this role to the backend as `medical`, matching the database role code.
- Added `api/tools/create_medical.php` as a CLI-only fallback tool for creating a medical team account.

Example:

```bat
C:\Users\PC\Desktop\xampp\php\php.exe api\tools\create_medical.php medical@crisiscontrol.local Medical123 "Medical Team"
```

## 2026-05-13 - Hospital Admin Persistence Fixes

- Changed the admin hospital DELETE API to perform a real database deletion instead of only setting `is_active = 0`.
- Kept referential cleanup safe: `hospital_status_log` rows are removed automatically through the existing `ON DELETE CASCADE` foreign key.
- Added backend validation for hospital update requests and proper `404 NOT_FOUND` responses for missing hospitals.
- Added hospital status-change audit logging to `hospital_status_log` whenever status changes.
- Fixed the admin "Update status" action for hospitals so it sends a real PATCH request to the backend and reloads the table from the database.
- Preserved the same status behavior in the UI: Available ↔ Busy.
- Updated the hospital edit action to persist the city field, not only name/phone/status.
- Re-ran PHP and JavaScript syntax checks successfully.

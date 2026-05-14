# Shelters and Admin Notifications Fixes

## Shelters
- Fixed admin shelter deletion to physically remove the shelter row from the database using `DELETE FROM shelters WHERE id = ?`.
- Added a not-found guard before deletion to return a proper 404 response instead of silently succeeding.
- Kept audit logging, now using the action name `shelter_delete` for clear traceability.
- Kept status update support through the existing PATCH endpoint, which toggles `open` and `full` from the admin UI and reloads the table from the database.

## Admin Notifications UI
- Fixed the notification drawer class mismatch by opening the panel with `visible`, matching the CSS used across the admin pages.
- Improved the notification drawer layout, spacing, shadows, unread states, severity indicators, timestamp alignment, and text wrapping.
- Added safer body rendering with whitespace normalization and truncation while preserving the full text in the tooltip.
- Styled the `Read all` action as a proper compact button.

## Verification
- PHP syntax check passed for the modified service file.
- JavaScript syntax check passed for the modified admin API file.

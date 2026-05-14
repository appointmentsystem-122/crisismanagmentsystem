# User Reports and Notifications Fixes

## Scope
This update improves the Citizen/User dashboard experience and fixes permanent report deletion.

## Changes Applied

### 1. Citizen Notifications UI
- Replaced the plain notification list with a polished card-based drawer.
- Improved spacing, typography, unread-state styling, severity badges, and empty-state display.
- Added support for both `.open` and `.visible` drawer states so the notification panel works consistently.
- Added dark-mode-compatible notification styling.

### 2. Report Submit Feedback
- Removed browser-native `alert()` after report submission.
- Added a professional in-app success dialog.
- Added a professional error dialog when submission fails.
- Added loading state on the Submit Report button while the API request is running.

### 3. Report Delete Confirmation
- Removed browser-native `confirm()` for report deletion.
- Added a custom confirmation modal explaining that deletion is permanent.
- Added toast feedback after successful deletion or failure.

### 4. Permanent Database Deletion
- Updated the backend delete logic for reports.
- Reports are now physically removed from `incident_reports` using `DELETE` instead of only setting `deleted_at`.
- Related report attachments and timeline updates are cleaned through database cascade rules.
- Linked map/team rows are detached by database `ON DELETE SET NULL` rules.
- Related `system_notifications` and `notification_reads` records are cleaned to avoid stale notifications.

## Validation
- PHP syntax check passed for all PHP files.
- JavaScript syntax check passed for all JavaScript files.

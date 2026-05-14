# Emergency Team Tasks Fixes

## What was fixed

1. Replaced the browser-native `prompt()` used by the Emergency Team checklist task editor with a custom professional modal.
   - Supports task description editing.
   - Supports priority editing: High, Medium, Low.
   - Supports Escape to cancel and Ctrl/Cmd + Enter to save.
   - Uses the project UI design system instead of the browser dialog.

2. Fixed checklist task deletion persistence.
   - Previous behavior used a soft delete by setting `deleted_at`.
   - New behavior performs an actual database delete:
     `DELETE FROM emergency_team_checklist_items WHERE id = ?`
   - The UI only removes the task after the API confirms deletion.

3. Preserved API synchronization.
   - Add, edit, completion toggle, mark all done, and delete continue to use the Medical Team backend API when the logged-in session is connected to the database.

## Main files changed

- `emergency-team/emergency-team.js`
- `emergency-team/emergency-team.css`
- `api/src/Services/MedicalTeamService.php`

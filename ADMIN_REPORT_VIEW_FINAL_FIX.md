# Admin Report View Final Fix

Fixed the Dashboard Recent Reports `View` action.

## Root cause
The dynamic API integration script intercepted `View` clicks after dashboard rows were loaded, but only handled the Reports page title (`Incident Reports`). On the dashboard, the handler returned without opening the professional report details modal.

## Applied fix
- Exposed `openAdminReportDetails()` globally from `admin.js`.
- Updated `admin-api.js` so any row with `data-report-id` opens the professional report details modal, including Dashboard Recent Reports, Reports page, and Incidents page.
- Bumped script cache versions in admin HTML files.

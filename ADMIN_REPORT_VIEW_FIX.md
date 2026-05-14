# Admin Report View Fix

## What was fixed

- The **View** link in the Admin Dashboard Recent Reports table now opens a professional report details modal.
- The same View behavior works from the full Admin Reports page.
- The modal fetches the full report record from the backend using the authenticated session.
- If the full API request fails, the modal still displays the available table data and shows a warning toast.

## Files changed

- `roles-pages-admin/admin.js`
- `roles-pages-admin/admin.css`
- `roles-pages-admin/*.html` cache-busting query strings for admin assets

## Verification

- PHP syntax check passed for all API files.
- JavaScript syntax check passed for all project JS files.

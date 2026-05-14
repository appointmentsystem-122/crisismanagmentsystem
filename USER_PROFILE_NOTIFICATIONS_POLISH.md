# User Interface Polish Fixes

## What was improved

1. Replaced native browser alerts on the user profile page with the project modal dialog component.
2. Improved normal-user notification drawer to match the professional card-based admin notification style.
3. Prevented global severity classes such as `.high` from turning entire notification text red.
4. Removed admin-only JavaScript from normal-user pages to avoid UI behavior conflicts.
5. Added shared user identity hydration so the current user's name and avatar appear consistently in:
   - top-right user dropdown
   - sidebar footer
   - profile card
   - all normal-user sidebar pages
6. Added cache-busting query strings to `user.css` and `user.js` references so browsers load the updated UI files after replacing the project folder.

## Files changed

- `roles/user.css`
- `roles/user.js`
- `roles/profile.html`
- `roles/user.html`
- `roles/report.html`
- `roles/alerts.html`
- `roles/shelters.html`
- `roles/emergency-guide.html`
- `roles/setting.html`

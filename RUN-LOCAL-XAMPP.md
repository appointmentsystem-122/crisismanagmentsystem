# Run Locally (XAMPP)

## 1. Start services

1. Open XAMPP Control Panel.
2. Start `Apache`.
3. Start `MySQL`.

## 2. Deploy the project

From PowerShell in the project folder:

```powershell
.\deploy-to-xampp.ps1
```

Then open:

```text
http://localhost/crisis-control/login-signup-page.html
```

## 3. Configure the API

The project includes only `api/config.example.php` in the deliverable. For local development, copy it to `api/config.local.php` inside your XAMPP copy and adjust credentials if needed:

```text
api/config.example.php  ->  api/config.local.php
```

Default XAMPP values usually work:

```php
'name' => 'crisiscontrol',
'user' => 'root',
'pass' => '',
```

Do not upload `api/config.local.php` to GitHub.

## 4. Import the database

Create a database named:

```text
crisiscontrol
```

Then import the canonical schema:

```text
database/schema.sql
```

The migration files are included for upgrade scenarios. For a fresh database, `schema.sql` is the required file.

## 5. Create the admin account securely

The old browser-accessible `api/seed_admin_once.php` file was removed for security. Use the CLI-only setup tool instead:

```powershell
php api/tools/create_admin.php admin@crisiscontrol.local ChangeMe123
```

The password must contain at least 8 characters, one uppercase letter, one lowercase letter, and one number.

## 6. Verify the API

Open:

```text
http://localhost/crisis-control/api/index.php?path=health
```

Expected result:

```json
{"success":true,"data":{"status":"ok"}}
```

If database endpoints show `PDO MySQL driver is not installed`, enable this in `php.ini` and restart Apache:

```ini
extension=pdo_mysql
extension=mysqli
```

## 7. Role behavior

Public registration always creates a `citizen` account.

Admin and medical accounts must be assigned by the database/admin workflow or by a trusted setup tool. The system no longer grants admin/medical privileges just because the email contains words such as `admin`, `doctor`, or `medical`.


## Medical Team Role UI Update

- Added `Medical Team` to the Admin > Users role filter.
- Added `Medical Team` to the Add User and Edit User role dropdowns.
- The UI sends this role to the backend as `medical`, matching the database role code.
- Added `api/tools/create_medical.php` as a CLI-only fallback tool for creating a medical team account.

Example:

```bat
C:\Users\PC\Desktop\xampp\php\php.exe api\tools\create_medical.php medical@crisiscontrol.local Medical123 "Medical Team"
```

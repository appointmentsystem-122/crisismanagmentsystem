# ============================================================
#  CrisisControl - Auto Setup for XAMPP (Windows)
#  Run: Right-click this file -> "Run with PowerShell"
# ============================================================
$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  CrisisControl - Auto Setup" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host ""

# ── 1. Project root ───────────────────────────────────────────
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

# ── 2. Check XAMPP ───────────────────────────────────────────
$candidateRoots = @(
    "C:\xampp",
    "C:\XAMPP",
    "C:\xampp1",
    "D:\xampp",
    "E:\xampp"
)

$xamppRoot = $null
foreach ($root in $candidateRoots) {
    try {
        # Avoid errors when a drive letter doesn't exist (ex: D:\ on machines without D: drive)
        if (-not (Test-Path $root)) { continue }
        $candHtdocs = Join-Path $root "htdocs"
        if (Test-Path $candHtdocs) {
            $xamppRoot = $root
            break
        }
    } catch {
        continue
    }
}

if ($xamppRoot -eq $null) {
    Write-Host "[WARNING] Couldn't find default XAMPP path automatically." -ForegroundColor Yellow
    $htdocs = Read-Host "Enter your XAMPP htdocs path (example: C:\xampp\htdocs)"
    if (-not (Test-Path $htdocs)) {
        Write-Host "[ERROR] htdocs path not found: $htdocs" -ForegroundColor Red
        Pause
        exit 1
    }

    # If user mistakenly enters XAMPP root (or any folder) instead of ...\htdocs,
    # try to auto-fix it.
    if ((Split-Path -Leaf $htdocs) -ne "htdocs") {
        $maybeHtdocs = Join-Path $htdocs "htdocs"
        if (Test-Path $maybeHtdocs) {
            $htdocs = $maybeHtdocs
        }
    }

    if ((Split-Path -Leaf $htdocs) -ne "htdocs") {
        Write-Host "[ERROR] You must enter the *htdocs* folder path (ends with \htdocs)." -ForegroundColor Red
        Write-Host "Example: C:\xampp\htdocs" -ForegroundColor Yellow
        Pause
        exit 1
    }

    $xamppRoot = Split-Path -Parent $htdocs
} else {
    $htdocs = Join-Path $xamppRoot "htdocs"
}

$mysqlExe = Join-Path $xamppRoot "mysql\bin\mysql.exe"
$phpExe   = Join-Path $xamppRoot "php\php.exe"

Write-Host "[OK] Using XAMPP root: $xamppRoot" -ForegroundColor Green
Write-Host "[OK] Using htdocs:    $htdocs" -ForegroundColor Green

# Validate this actually looks like XAMPP (so mysql/php can be found)
if (-not (Test-Path $mysqlExe) -or -not (Test-Path $phpExe)) {
    Write-Host "" 
    Write-Host "[ERROR] This doesn't look like a valid XAMPP installation folder." -ForegroundColor Red
    Write-Host "Expected to find:" -ForegroundColor Yellow
    Write-Host "  $mysqlExe" -ForegroundColor Yellow
    Write-Host "  $phpExe" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Fix: re-run and when prompted, enter the REAL htdocs path inside XAMPP." -ForegroundColor Yellow
    Write-Host "Common examples:" -ForegroundColor Yellow
    Write-Host "  C:\xampp\htdocs" -ForegroundColor Yellow
    Write-Host "  C:\XAMPP\htdocs" -ForegroundColor Yellow
    Pause
    exit 1
}

# ── 3. Copy project to htdocs ────────────────────────────────
$targetName = "crisis-control"
$targetPath = Join-Path $htdocs $targetName

Write-Host ""
Write-Host "[STEP 1/4] Copying project files to htdocs..." -ForegroundColor Yellow

if (Test-Path $targetPath) {
    Remove-Item -Recurse -Force $targetPath
}
New-Item -ItemType Directory -Path $targetPath | Out-Null
Copy-Item -Path "$projectRoot\*" -Destination $targetPath -Recurse -Force

Write-Host "[OK] Files copied to: $targetPath" -ForegroundColor Green

# ── 4. Create database + import schema ──────────────────────
if (-not (Test-Path $mysqlExe)) {
    Write-Host ""
    Write-Host "[WARNING] mysql.exe not found. Skipping DB creation." -ForegroundColor Yellow
    Write-Host "Please start MySQL in XAMPP, then import manually via phpMyAdmin:" -ForegroundColor Yellow
    Write-Host "  Database name: crisiscontrol"
    Write-Host "  Schema file:   $targetPath\database\schema.sql"
} else {
    Write-Host ""
    Write-Host "[STEP 2/4] Creating database 'crisiscontrol'..." -ForegroundColor Yellow
    & $mysqlExe -u root --execute="CREATE DATABASE IF NOT EXISTS ``crisiscontrol`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
    Write-Host "[OK] Database created (or already existed)." -ForegroundColor Green

    Write-Host ""
    Write-Host "[STEP 3/4] Importing schema.sql..." -ForegroundColor Yellow
    $schemaPath = "$targetPath\database\schema.sql"
    if (Test-Path $schemaPath) {
        Get-Content $schemaPath -Raw | & $mysqlExe -u root crisiscontrol
        Write-Host "[OK] Schema imported." -ForegroundColor Green
    } else {
        Write-Host "[WARNING] schema.sql not found at: $schemaPath" -ForegroundColor Yellow
    }
}

# ── 5. Create admin user ─────────────────────────────────────
if (Test-Path $phpExe) {
    Write-Host ""
    Write-Host "[STEP 4/4] Creating admin user with the CLI-only secure setup tool..." -ForegroundColor Yellow
    $adminTool = "$targetPathpi	ools\create_admin.php"
    if (Test-Path $adminTool) {
        $output = & $phpExe $adminTool "admin@crisiscontrol.local" "ChangeMe123" 2>&1
        Write-Host $output -ForegroundColor Cyan
    } else {
        Write-Host "[WARNING] create_admin.php not found. Create an admin manually from the database/admin workflow." -ForegroundColor Yellow
    }
} else {
    Write-Host ""
    Write-Host "[INFO] php.exe not found. Create the admin after PHP is available:" -ForegroundColor Yellow
    Write-Host "  php api/tools/create_admin.php admin@crisiscontrol.local ChangeMe123"
}

# ── 6. Done ──────────────────────────────────────────────────
Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  SETUP COMPLETE" -ForegroundColor Green
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "IMPORTANT: Make sure Apache + MySQL are RUNNING in XAMPP Control Panel." -ForegroundColor Red
Write-Host ""
Write-Host "--- URLs ---" -ForegroundColor Yellow
Write-Host "App:          http://localhost/crisis-control/login-signup-page.html"
Write-Host "Health check: http://localhost/crisis-control/api/index.php?path=health"
Write-Host "phpMyAdmin:   http://localhost/phpmyadmin"
Write-Host ""
Write-Host "--- Default Admin Login ---" -ForegroundColor Yellow
Write-Host "Email:    admin@crisiscontrol.local"
Write-Host "Password: ChangeMe123"
Write-Host ""
Write-Host "NOTE: The insecure browser seed file was removed. Use api/tools/create_admin.php from CLI only." -ForegroundColor Red
Write-Host ""
Pause

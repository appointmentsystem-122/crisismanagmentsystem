$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$targetRoot = "C:\xampp\htdocs"
$targetName = "crisis-control"
$targetPath = Join-Path $targetRoot $targetName

if (-not (Test-Path $targetRoot)) {
    Write-Host "XAMPP htdocs not found at $targetRoot" -ForegroundColor Red
    exit 1
}

if (Test-Path $targetPath) {
    Remove-Item -Recurse -Force $targetPath
}

New-Item -ItemType Directory -Path $targetPath | Out-Null
Copy-Item -Path (Join-Path $projectRoot "*") -Destination $targetPath -Recurse -Force

Write-Host "Deployment completed to: $targetPath" -ForegroundColor Green
Write-Host "Open:" -ForegroundColor Yellow
Write-Host "http://localhost/$targetName/login-signup-page.html"
Write-Host "Health check:"
Write-Host "http://localhost/$targetName/api/index.php?path=health"

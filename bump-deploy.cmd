@echo off
setlocal enabledelayedexpansion

set "VERSION_FILE=version.json"
set "COMMIT_MSG=%~1"
if "%COMMIT_MSG%"=="" set "COMMIT_MSG=chore: bump portal build version"

for /f "usebackq delims=" %%T in (`powershell -NoProfile -Command "(Get-Date).ToUniversalTime().ToString('yyyy.MM.dd.HHmm')"`) do set "VER=%%T"
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "(Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')"`) do set "BUILT_AT=%%I"

if "%VER%"=="" (
  echo [ERROR] Could not compute UTC timestamp.
  exit /b 1
)

> "%VERSION_FILE%" (
  echo {
  echo   "app": "RAMCO Global Travel",
  echo   "version": "%VER%",
  echo   "buildTime": "%BUILT_AT%",
  echo   "channel": "production"
  echo }
)

echo Updated %VERSION_FILE% to %VER% (%BUILT_AT%)

git add -A
git diff --cached --quiet
if %errorlevel% equ 0 (
  echo [INFO] No staged changes to commit.
  exit /b 0
)

git commit -m "%COMMIT_MSG% (%VER%)"
if %errorlevel% neq 0 (
  echo [ERROR] git commit failed.
  exit /b %errorlevel%
)

git push
if %errorlevel% neq 0 (
  echo [ERROR] git push failed.
  exit /b %errorlevel%
)

echo [OK] Pushed %VER% to remote.
endlocal
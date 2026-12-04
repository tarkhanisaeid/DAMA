@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nopython

node "tools\local\start.mjs" %*
set "EXITCODE=%ERRORLEVEL%"
goto finish

:nopython
echo Node.js is not installed; starting the static preview with Python instead.
where python >nul 2>nul
if errorlevel 1 goto nothing
python -m http.server 8000 --directory site
set "EXITCODE=%ERRORLEVEL%"
goto finish

:nothing
echo Neither Node.js nor Python was found.
echo Install Node.js 22.12 or newer from https://nodejs.org and run this file again.
set "EXITCODE=1"
pause

:finish
if not "%EXITCODE%"=="0" pause
endlocal & exit /b %EXITCODE%

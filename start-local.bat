@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nopython

node "tools\local\start.mjs" %*
goto end

:nopython
echo Node.js نصب نیست؛ پیش‌نمایش استاتیک سایت با Python اجرا می‌شود.
where python >nul 2>nul
if errorlevel 1 goto nothing
python -m http.server 8000 --directory site
goto end

:nothing
echo هیچ‌کدام از Node.js یا Python پیدا نشد. Node.js را از https://nodejs.org نصب کنید.
pause

:end

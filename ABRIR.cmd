@echo off
cd /d "%~dp0"
where node.exe >NUL 2>&1
if errorlevel 1 (
 echo I.GUIDE requiere Node.js 24 para iniciar la copia local.
 pause
 exit /b 1
)
node server/visitante.mjs --abrir
if errorlevel 1 pause

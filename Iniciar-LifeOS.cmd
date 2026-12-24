@echo off
title LifeOS
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto :nonode

if not exist "node_modules\" goto :firstrun
goto :launch

:firstrun
echo Primera vez: instalando dependencias y preparando la base de datos...
call npm run setup
if errorlevel 1 goto :fail

:launch
node scripts\launch.mjs
if errorlevel 1 goto :fail
exit /b 0

:nonode
echo.
echo No se ha encontrado Node.js.
echo Instala Node.js 20 o superior desde https://nodejs.org y vuelve a ejecutar este archivo.
echo.
pause
exit /b 1

:fail
echo.
echo LifeOS no pudo iniciarse. Revisa los mensajes anteriores.
echo.
pause
exit /b 1

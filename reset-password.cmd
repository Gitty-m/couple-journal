@echo off
rem Gives an account a new password, when the old one is forgotten.
title Zugi - new password
cd /d "%~dp0server"
node scripts\set-password.js
echo.
pause

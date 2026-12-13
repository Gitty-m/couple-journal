@echo off
rem Starts the journal on this computer. See docs/HOME_SERVER.md
title Zugi
cd /d "%~dp0"
node server\scripts\home.js %*
if errorlevel 1 pause

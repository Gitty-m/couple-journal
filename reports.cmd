@echo off
rem Reads the problems people wrote about, and goes over what was reported in the community: hide it, or leave it.
title Zugi - reports
chcp 65001 >nul
cd /d "%~dp0server"
node scripts\reports.js
echo.
pause

@echo off
rem Goes over what was reported in the community: hide it from everyone, or leave it.
title Zugi - reports
chcp 65001 >nul
cd /d "%~dp0server"
node scripts\reports.js
echo.
pause

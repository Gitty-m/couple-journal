@echo off
rem Starts the journal on this computer.
rem It ends with 0 only when the journal already runs in another window. Any other end stays on the screen: a crash ends
rem with a number below zero, which "if errorlevel 1" would miss.
title Zugi
cd /d "%~dp0"
node server\scripts\home.js %*
set "code=%errorlevel%"
if "%code%"=="0" (
  timeout /t 6 >nul
  exit /b 0
)
if not exist server\data mkdir server\data
>>server\data\home.log echo %date% %time% The window saw the journal end with code %code%
echo.
echo The journal stopped (code %code%). Why is written in server\data\home.log
echo To start it again, close this window and double-click start-journal.cmd
pause
exit /b %code%

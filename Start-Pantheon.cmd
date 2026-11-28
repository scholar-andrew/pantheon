@echo off
rem Starts Pantheon: the helper runs in this window and opens Pantheon in its own window (or in your browser).
rem Closing Pantheon's own window quits it (Settings > Window can keep it running in the background instead);
rem in the browser it keeps running with an icon near the clock, and Quit Pantheon there stops it.
title Pantheon
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0helper\Start-Pantheon.ps1"

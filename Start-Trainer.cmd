@echo off
rem Opens the Pantheon trainer window (no console window stays open). Press Start, play Warframe, press Stop.
rem It only looks while the Warframe window is in front, never clicks or types, and saves frames to
rem %LOCALAPPDATA%\Pantheon\trainer. Delete that folder any time (the window has a button for it).
start "" powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0trainer\Pantheon-Trainer.ps1"

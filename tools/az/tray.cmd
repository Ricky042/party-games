@echo off
rem Starts the tray light for az training (see tray.ps1). Hidden, no window.
start "" powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0tray.ps1"

@echo off
rem Pause the current War of Light training run: pause.cmd, or "pause.cmd now" to kill it at once. docs/ml.md.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0switch.ps1" -Do pause %*

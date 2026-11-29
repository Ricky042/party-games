@echo off
rem Resume the current War of Light training run (takes PAUSE and STOP away). docs/ml.md.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0switch.ps1" -Do resume %*

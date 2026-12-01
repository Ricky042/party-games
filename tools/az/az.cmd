@echo off
rem War of Light "az" self-play training (docs/az.md): start, stop, pause, resume, now, status, extend, autostart.
setlocal
set "AZ_CWD=%CD%"
pushd "%~dp0..\..\ml" || exit /b 1
"A:\claude-work\ml-venv\Scripts\python.exe" -B -m wolaz.cli %*
set "AZ_EXIT=%ERRORLEVEL%"
popd
exit /b %AZ_EXIT%

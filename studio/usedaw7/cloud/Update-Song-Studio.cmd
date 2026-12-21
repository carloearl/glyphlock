@echo off
setlocal
echo Save your songs and close UseDAW Studio 7.5 before continuing.
pause
set "PY=%LOCALAPPDATA%\GlyphLock\UseDAW-7.5\resources\Studio\runtime\python.exe"
if exist "%PY%" (
  "%PY%" "%~dp0song-studio-update.py"
) else (
  py -3 "%~dp0song-studio-update.py"
)
if errorlevel 1 echo Update stopped. Your existing installation was not replaced.
echo Reopen UseDAW Studio 7.5. The new Songwriter is in Create.
pause

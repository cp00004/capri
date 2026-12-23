@echo off
setlocal
set "JAVA_HOME=C:\Java\jdk-21.0.13.1+2"
set "PATH=%JAVA_HOME%\bin;%PATH%"
cd /d "%~dp0..\.."
call npx cap sync android
if errorlevel 1 exit /b %errorlevel%
node scripts\engine\build-engine.cjs
if errorlevel 1 exit /b %errorlevel%
cd /d android
call gradlew.bat assembleRelease -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease > "%TEMP%\build-apk.log" 2>&1
set "code=%ERRORLEVEL%"
echo EXIT=%code% >> "%TEMP%\build-apk.log"
exit /b %code%

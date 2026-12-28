@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" goto ready
where py >nul 2>nul
if errorlevel 1 (python -m venv .venv) else (py -3 -m venv .venv)
if errorlevel 1 goto fail
:ready
".venv\Scripts\python.exe" -c "import fastapi,uvicorn,httpx" 2>nul
if errorlevel 1 ".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" server.py
if errorlevel 1 goto fail
exit /b
:fail
echo Check Python 3.12, internet access for first setup and port 8765.
pause

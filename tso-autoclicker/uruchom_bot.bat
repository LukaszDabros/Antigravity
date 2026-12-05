@echo off
title TSO Royal Dispatcher
echo ===================================================
echo   Uruchamianie TSO AutoClicker (Krolewski Zarzadca)
echo ===================================================
echo.
python main.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [BLAD] Skrypt zakonczyl dzialanie z bledem (Kod: %ERRORLEVEL%).
    echo Upewnij sie, ze zainstalowano biblioteki: pip install -r requirements.txt
    echo.
    pause
)

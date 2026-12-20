@echo off
title Budowanie TSO Krolewski Zarzadca (.exe)
echo ===================================================
echo   Budowanie przenosnego pliku EXE (PyInstaller)
echo ===================================================
echo.
if not exist "app_icon.ico" (
    echo [BLAD] Brak pliku app_icon.ico!
    pause
    exit /b 1
)
python -m PyInstaller --noconfirm --clean --onefile --windowed ^
    --name "TSO_Krolewski_Zarzadca" ^
    --icon "app_icon.ico" ^
    --add-data "web;web" ^
    --collect-data eel ^
    --hidden-import bottle_websocket ^
    --hidden-import geventwebsocket.handler ^
    --hidden-import websockets.sync.client ^
    main.py
if %ERRORLEVEL% EQU 0 (
    echo.
    echo [OK] Zbudowano plik: dist\TSO_Krolewski_Zarzadca.exe
    echo Mozesz przeniesc ten jeden plik EXE w dowolne miejsce!
) else (
    echo.
    echo [BLAD] Budowanie nie powiodlo sie.
)
echo.
pause

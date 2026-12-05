@echo off
title Budowanie TSO Krolewski Zarzadca (.exe)
echo ===================================================
echo   Budowanie przenosnego pliku EXE (PyInstaller)
echo ===================================================
echo.
python -c "from PIL import Image; Image.open('web/assets/gwiazda.png').resize((64,64), Image.LANCZOS).save('app_icon.ico')"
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

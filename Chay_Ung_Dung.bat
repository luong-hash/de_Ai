@echo off
chcp 65001 > nul
TITLE Dang chay ung dung Tao cau hoi trac nghiem
echo ----------------------------------------------------
echo DANG KIEM TRA VA KHOI CHAY UNG DUNG...
echo ----------------------------------------------------

REM Kiem tra Node.js
where node >nul 2>nul
IF %ERRORLEVEL% NEQ 0 (
    echo [LOI] May tinh cua ban chua cai dat Node.js!
    echo Vui long tai va cai dat tai: https://nodejs.org/
    pause
    exit
)

REM Kiem tra neu node_modules chua co thi se cai dat
IF NOT EXIST "node_modules" (
    echo [1/2] Dang cai dat thu vien (Vui long doi, co the mat 1-2 phut)...
    call npm install
    IF %ERRORLEVEL% NEQ 0 (
        echo [LOI] Khong the cai dat thu vien. Kiem tra ket noi mang!
        pause
        exit
    )
) ELSE (
    echo [1/2] Thu vien da duoc cai dat san.
)

echo ----------------------------------------------------
echo [2/2] Dang khoi dong server...
echo ----------------------------------------------------

REM Chay ung dung
call npm run dev

IF %ERRORLEVEL% NEQ 0 (
    echo [LOI] Khong the khoi dong server.
)

pause


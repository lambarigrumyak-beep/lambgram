@echo off
echo ========================================
echo    Lambagram - Получение IP адреса
echo ========================================
echo.
echo Ваш IP адрес в локальной сети:
echo.
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do echo http://%%a:3000
echo.
echo Поделитесь этой ссылкой с другом!
echo.
echo Примечание: 
echo - Сначала запустите сервер (start.bat)
echo - Друг должен быть в той же сети Wi-Fi
echo.
pause
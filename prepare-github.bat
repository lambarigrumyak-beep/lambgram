@echo off
echo ========================================
echo   Подготовка файлов для GitHub Pages
echo ========================================
echo.

echo Копирование файлов...
copy "index-github.html" "index.html" >nul
copy "login-github.html" "login.html" >nul

echo.
echo ✅ Файлы подготовлены для GitHub Pages:
echo    - index.html (главная страница)
echo    - login.html (страница входа)
echo    - script-firebase.js (основной скрипт)
echo    - login-firebase.js (скрипт авторизации)
echo    - style.css (стили)
echo    - login.css (стили входа)
echo.
echo 📋 Следующие шаги:
echo    1. Создайте репозиторий на GitHub
echo    2. Загрузите все файлы в репозиторий
echo    3. Включите GitHub Pages в настройках
echo    4. Поделитесь ссылкой с друзьями!
echo.
echo 📖 Подробная инструкция в файле GITHUB-PAGES.md
echo.
pause
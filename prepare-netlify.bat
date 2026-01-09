@echo off
echo ========================================
echo   Подготовка файлов для Netlify
echo ========================================
echo.

echo Копирование файлов...
copy "index-netlify.html" "index.html" >nul
copy "login-netlify.html" "login.html" >nul

echo.
echo ✅ Файлы подготовлены для Netlify:
echo    - index.html (главная страница)
echo    - login.html (страница входа)
echo    - script-netlify.js (основной скрипт)
echo    - login-netlify.js (скрипт авторизации)
echo    - netlify.toml (конфигурация)
echo    - netlify/functions/ (серверные функции)
echo    - style.css и login.css (стили)
echo.
echo 🚀 Следующие шаги:
echo    1. Создайте репозиторий на GitHub
echo    2. Загрузите все файлы в репозиторий
echo    3. Подключите репозиторий к Netlify
echo    4. Получите ссылку и поделитесь с друзьями!
echo.
echo 📖 Подробная инструкция в файле NETLIFY.md
echo.
echo 💡 Для локального тестирования:
echo    npm install -g netlify-cli
echo    netlify dev
echo.
pause
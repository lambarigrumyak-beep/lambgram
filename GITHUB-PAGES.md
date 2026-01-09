# 🚀 Развертывание Lambagram на GitHub Pages

## 📋 Подготовка файлов

Для GitHub Pages используйте эти файлы:
- `index-github.html` → переименуйте в `index.html`
- `login-github.html` → переименуйте в `login.html`
- `script-firebase.js` → основной скрипт
- `login-firebase.js` → скрипт для авторизации
- `style.css` и `login.css` → стили (без изменений)

## 🔧 Настройка GitHub Pages

### Шаг 1: Создание репозитория
1. Зайдите на [GitHub](https://github.com)
2. Создайте новый репозиторий (например: `lambagram`)
3. Сделайте его публичным

### Шаг 2: Загрузка файлов
1. Переименуйте файлы:
   - `index-github.html` → `index.html`
   - `login-github.html` → `login.html`
2. Загрузите все файлы в репозиторий:
   - `index.html`
   - `login.html`
   - `script-firebase.js`
   - `login-firebase.js`
   - `style.css`
   - `login.css`

### Шаг 3: Включение GitHub Pages
1. Перейдите в **Settings** репозитория
2. Найдите раздел **Pages**
3. В **Source** выберите **Deploy from a branch**
4. Выберите ветку **main** и папку **/ (root)**
5. Нажмите **Save**

### Шаг 4: Получение ссылки
1. Через несколько минут ваш сайт будет доступен по адресу:
   `https://ВАШ_ЛОГИН.github.io/lambagram`
2. Поделитесь этой ссылкой с друзьями!

## ⚠️ Важные ограничения

### Локальное хранение данных
- Данные сохраняются только в браузере каждого пользователя
- При очистке браузера данные пропадут
- Пользователи не видят друг друга между разными браузерами

### Для реального общения
Чтобы друзья могли видеть ваши сообщения, нужно:
1. **Использовать один браузер** - открыть несколько вкладок
2. **Настроить Firebase** (см. раздел ниже)
3. **Использовать сервер** (Node.js версия)

## 🔥 Настройка Firebase (для реального общения)

### Шаг 1: Создание проекта Firebase
1. Перейдите на [Firebase Console](https://console.firebase.google.com)
2. Создайте новый проект
3. Включите **Realtime Database**
4. Настройте правила доступа:
```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

### Шаг 2: Получение конфигурации
1. В настройках проекта найдите **Web App**
2. Скопируйте конфигурацию Firebase
3. Замените в `script-firebase.js`:

```javascript
const firebaseConfig = {
    apiKey: "ваш-api-key",
    authDomain: "ваш-проект.firebaseapp.com",
    databaseURL: "https://ваш-проект-default-rtdb.firebaseio.com",
    projectId: "ваш-проект",
    storageBucket: "ваш-проект.appspot.com",
    messagingSenderId: "123456789",
    appId: "ваш-app-id"
};
```

### Шаг 3: Подключение Firebase SDK
Добавьте в `index.html` и `login.html` перед вашими скриптами:

```html
<script src="https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.0.0/firebase-database.js"></script>
<script src="https://www.gstatic.com/firebasejs/9.0.0/firebase-auth.js"></script>
```

## 🧪 Тестирование

### Локальное тестирование:
1. Откройте `index-github.html` в браузере
2. Создайте несколько аккаунтов в разных вкладках
3. Добавьте друг друга и протестируйте сообщения

### На GitHub Pages:
1. Откройте ваш сайт
2. Поделитесь ссылкой с друзьями
3. Каждый создает аккаунт
4. Добавляете друг друга по email

## 📱 Возможности GitHub Pages версии

✅ **Работает:**
- Регистрация и авторизация
- Красивый интерфейс
- Добавление друзей
- Отправка сообщений (локально)
- Адаптивный дизайн

❌ **Не работает без Firebase:**
- Реальное общение между пользователями
- Синхронизация сообщений
- Уведомления о новых сообщениях

## 🔗 Полезные ссылки

- [GitHub Pages документация](https://pages.github.com/)
- [Firebase документация](https://firebase.google.com/docs)
- [Как настроить Firebase Realtime Database](https://firebase.google.com/docs/database/web/start)

## 💡 Советы

1. **Для демо** - используйте как есть (локальное хранение)
2. **Для реального использования** - настройте Firebase
3. **Для максимальной функциональности** - используйте Node.js версию
4. **Сохраните ссылку** на ваш GitHub Pages сайт в закладки!
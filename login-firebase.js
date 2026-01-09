// Простая замена Firebase для демо (работает только локально)
class SimpleFirebase {
    constructor() {
        this.users = JSON.parse(localStorage.getItem('firebase_users')) || {};
        this.messages = JSON.parse(localStorage.getItem('firebase_messages')) || {};
        this.listeners = [];
    }

    // Сохранение данных
    saveData() {
        localStorage.setItem('firebase_users', JSON.stringify(this.users));
        localStorage.setItem('firebase_messages', JSON.stringify(this.messages));
    }

    // Регистрация пользователя
    async createUser(email, password, name) {
        if (this.users[email]) {
            throw new Error('Пользователь уже существует');
        }

        this.users[email] = {
            email,
            name,
            avatar: name.charAt(0).toUpperCase(),
            createdAt: Date.now()
        };

        this.saveData();
        return { user: this.users[email] };
    }

    // Вход пользователя
    async signIn(email, password) {
        if (!this.users[email]) {
            throw new Error('Пользователь не найден');
        }

        return { user: this.users[email] };
    }

    // Получить всех пользователей
    async getUsers() {
        return this.users;
    }
}

// Инициализация Firebase (или простой замены)
const firebase = new SimpleFirebase();

// Управление пользователями
class UserManager {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('lambagram_current_user')) ||
                          JSON.parse(sessionStorage.getItem('lambagram_current_user'));
    }

    async register(name, email, password) {
        if (password.length < 6) {
            throw new Error('Пароль должен содержать минимум 6 символов');
        }

        const result = await firebase.createUser(email, password, name);
        return result.user;
    }

    async login(email, password, remember = false) {
        const result = await firebase.signIn(email, password);
        
        this.currentUser = result.user;

        if (remember) {
            localStorage.setItem('lambagram_current_user', JSON.stringify(this.currentUser));
        } else {
            sessionStorage.setItem('lambagram_current_user', JSON.stringify(this.currentUser));
        }

        return this.currentUser;
    }

    logout() {
        this.currentUser = null;
        localStorage.removeItem('lambagram_current_user');
        sessionStorage.removeItem('lambagram_current_user');
    }

    isLoggedIn() {
        return this.currentUser !== null || 
               localStorage.getItem('lambagram_current_user') !== null ||
               sessionStorage.getItem('lambagram_current_user') !== null;
    }

    getCurrentUser() {
        if (!this.currentUser) {
            this.currentUser = JSON.parse(localStorage.getItem('lambagram_current_user')) ||
                              JSON.parse(sessionStorage.getItem('lambagram_current_user'));
        }
        return this.currentUser;
    }
}

const userManager = new UserManager();

// Показать сообщение
function showMessage(text, type = 'error') {
    const existingMessage = document.querySelector('.error-message, .success-message');
    if (existingMessage) {
        existingMessage.remove();
    }

    const messageDiv = document.createElement('div');
    messageDiv.className = type === 'error' ? 'error-message' : 'success-message';
    messageDiv.textContent = text;
    messageDiv.style.display = 'block';

    const form = document.querySelector('.login-form:not(.hidden), .register-form:not(.hidden)');
    form.insertBefore(messageDiv, form.firstChild);

    setTimeout(() => {
        messageDiv.remove();
    }, 5000);
}

// Переключение видимости пароля
function togglePassword() {
    const passwordInput = document.getElementById('password');
    const toggleBtn = document.querySelector('.toggle-password');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleBtn.textContent = '🙈';
    } else {
        passwordInput.type = 'password';
        toggleBtn.textContent = '👁️';
    }
}

// Показать форму регистрации
function showRegister() {
    document.querySelector('.login-form').classList.add('hidden');
    document.querySelector('.register-form').classList.remove('hidden');
    document.querySelector('.logo p').textContent = 'Создайте новый аккаунт';
}

// Показать форму входа
function showLogin() {
    document.querySelector('.register-form').classList.add('hidden');
    document.querySelector('.login-form').classList.remove('hidden');
    document.querySelector('.logo p').textContent = 'Войдите в свой аккаунт';
}

// Обработка формы входа
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const remember = document.getElementById('remember').checked;
    
    try {
        const user = await userManager.login(email, password, remember);
        showMessage('Вход выполнен успешно!', 'success');
        
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
        
    } catch (error) {
        showMessage(error.message);
    }
});

// Обработка формы регистрации
document.getElementById('registerForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (password !== confirmPassword) {
        showMessage('Пароли не совпадают');
        return;
    }
    
    try {
        await userManager.register(name, email, password);
        showMessage('Регистрация прошла успешно! Теперь войдите в систему.', 'success');
        
        setTimeout(() => {
            showLogin();
            document.getElementById('email').value = email;
        }, 2000);
        
    } catch (error) {
        showMessage(error.message);
    }
});

// Проверка авторизации при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    // Если пользователь уже авторизован, перенаправляем на главную страницу
    if (userManager.isLoggedIn()) {
        window.location.href = 'index.html';
    }
});
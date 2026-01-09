// API клиент для работы с сервером
class ApiClient {
    constructor() {
        // Автоматически определяем адрес сервера
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        
        if (isLocalhost) {
            this.baseUrl = 'http://localhost:3000/api';
        } else {
            // Для продакшена используем тот же домен
            this.baseUrl = `${window.location.protocol}//${window.location.host}/api`;
        }
        
        console.log('API Base URL:', this.baseUrl);
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
            },
            ...options
        };

        if (config.body && typeof config.body === 'object') {
            config.body = JSON.stringify(config.body);
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();
            
            if (!response.ok) {
                throw new Error(data.error || 'Ошибка сервера');
            }
            
            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Регистрация
    async register(name, email, password) {
        return this.request('/register', {
            method: 'POST',
            body: { name, email, password }
        });
    }

    // Вход
    async login(email, password) {
        return this.request('/login', {
            method: 'POST',
            body: { email, password }
        });
    }

    // Получить всех пользователей
    async getUsers() {
        return this.request('/users');
    }

    // Отправить сообщение
    async sendMessage(from, to, text) {
        return this.request('/messages', {
            method: 'POST',
            body: { from, to, text }
        });
    }

    // Получить сообщения чата
    async getMessages(user1, user2) {
        return this.request(`/messages?user1=${encodeURIComponent(user1)}&user2=${encodeURIComponent(user2)}`);
    }

    // Получить новые сообщения
    async getNewMessages(email, since = 0) {
        return this.request(`/messages/new?email=${encodeURIComponent(email)}&since=${since}`);
    }
}

const apiClient = new ApiClient();
// Управление пользователями
class UserManager {
    constructor() {
        this.users = {};
        this.currentUser = JSON.parse(localStorage.getItem('lambagram_current_user')) || null;
    }

    // Регистрация пользователя
    async register(name, email, password) {
        if (password.length < 6) {
            throw new Error('Пароль должен содержать минимум 6 символов');
        }

        const result = await apiClient.register(name, email, password);
        return result.success;
    }

    // Вход пользователя
    async login(email, password, remember = false) {
        const result = await apiClient.login(email, password);
        
        if (result.success) {
            this.currentUser = {
                name: result.user.name,
                email: result.user.email,
                avatar: result.user.avatar
            };

            if (remember) {
                localStorage.setItem('lambagram_current_user', JSON.stringify(this.currentUser));
            } else {
                sessionStorage.setItem('lambagram_current_user', JSON.stringify(this.currentUser));
            }

            return this.currentUser;
        }
        
        throw new Error('Ошибка входа');
    }

    // Выход пользователя
    logout() {
        this.currentUser = null;
        localStorage.removeItem('lambagram_current_user');
        sessionStorage.removeItem('lambagram_current_user');
    }

    // Проверка авторизации
    isLoggedIn() {
        return this.currentUser !== null || 
               localStorage.getItem('lambagram_current_user') !== null ||
               sessionStorage.getItem('lambagram_current_user') !== null;
    }

    // Получение текущего пользователя
    getCurrentUser() {
        if (!this.currentUser) {
            this.currentUser = JSON.parse(localStorage.getItem('lambagram_current_user')) ||
                              JSON.parse(sessionStorage.getItem('lambagram_current_user'));
        }
        return this.currentUser;
    }

    // Получить всех пользователей
    async getAllUsers() {
        return await apiClient.getUsers();
    }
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
// API клиент для работы с Netlify Functions
class ApiClient {
    constructor() {
        // Автоматически определяем базовый URL
        this.baseUrl = window.location.origin + '/api';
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
        return this.request('/users', {
            method: 'POST',
            body: { action: 'register', name, email, password }
        });
    }

    // Вход
    async login(email, password) {
        return this.request('/users', {
            method: 'POST',
            body: { action: 'login', email, password }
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
        return this.request(`/messages?email=${encodeURIComponent(email)}&since=${since}`);
    }
}

const apiClient = new ApiClient();

// Управление пользователями
class UserManager {
    constructor() {
        this.currentUser = JSON.parse(localStorage.getItem('lambagram_current_user')) ||
                          JSON.parse(sessionStorage.getItem('lambagram_current_user'));
    }

    isLoggedIn() {
        return this.currentUser !== null;
    }

    getCurrentUser() {
        return this.currentUser;
    }

    logout() {
        localStorage.removeItem('lambagram_current_user');
        sessionStorage.removeItem('lambagram_current_user');
        window.location.href = 'login.html';
    }

    async register(name, email, password) {
        if (password.length < 6) {
            throw new Error('Пароль должен содержать минимум 6 символов');
        }

        const result = await apiClient.register(name, email, password);
        return result.success;
    }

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

    async getAllUsers() {
        return await apiClient.getUsers();
    }
}

const userManager = new UserManager();

// Данные
let chats = {};
let currentChat = null;
let allUsers = {};
let lastMessageCheck = Date.now();

// Функция отправки сообщения
async function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    
    if (message === '' || !currentChat || !chats[currentChat]) {
        return;
    }

    const currentUser = userManager.getCurrentUser();
    const recipientEmail = chats[currentChat].email;
    
    if (!recipientEmail) {
        return;
    }

    try {
        // Отправляем сообщение через Netlify Functions
        const result = await apiClient.sendMessage(currentUser.email, recipientEmail, message);
        
        // Добавляем сообщение в локальный чат
        if (!chats[currentChat].messages) {
            chats[currentChat].messages = [];
        }
        
        chats[currentChat].messages.push({
            text: message,
            time: result.message.time,
            sent: true
        });
        
        // Очищаем поле ввода
        input.value = '';
        
        // Обновляем отображение
        displayMessages();
        scrollToBottom();
        updateChatList();
        
    } catch (error) {
        console.error('Error sending message:', error);
        showNotification('Ошибка отправки сообщения');
    }
}

// Загрузка сообщений чата
async function loadChatMessages(userEmail, friendEmail) {
    try {
        const messages = await apiClient.getMessages(userEmail, friendEmail);
        return messages.map(msg => ({
            text: msg.text,
            time: msg.time,
            sent: msg.from === userEmail
        }));
    } catch (error) {
        console.error('Error loading messages:', error);
        return [];
    }
}

// Проверка новых сообщений
async function checkForNewMessages() {
    const currentUser = userManager.getCurrentUser();
    if (!currentUser) return;

    try {
        const newMessages = await apiClient.getNewMessages(currentUser.email, lastMessageCheck);
        
        if (newMessages.length > 0) {
            console.log('New messages received:', newMessages.length);
            lastMessageCheck = Date.now();
            
            // Обновляем чаты с новыми сообщениями
            for (const msg of newMessages) {
                const chatId = getChatId(currentUser.email, msg.from);
                
                if (chats[chatId]) {
                    if (!chats[chatId].messages) {
                        chats[chatId].messages = [];
                    }
                    
                    chats[chatId].messages.push({
                        text: msg.text,
                        time: msg.time,
                        sent: false
                    });
                }
            }
            
            // Обновляем интерфейс
            updateChatList();
            if (currentChat && chats[currentChat]) {
                displayMessages();
                scrollToBottom();
            }
            
            // Показываем уведомления
            newMessages.forEach(msg => {
                const senderName = allUsers[msg.from]?.name || msg.from;
                showNotification(`Новое сообщение от ${senderName}: ${msg.text}`);
            });
        }
    } catch (error) {
        console.error('Error checking new messages:', error);
    }
}

// Создание ID чата
function getChatId(email1, email2) {
    return [email1, email2].sort().join('_');
}

// Отображение сообщений
function displayMessages() {
    const container = document.getElementById('messagesContainer');
    
    if (!currentChat || !chats[currentChat]) {
        container.innerHTML = '';
        return;
    }
    
    const messages = chats[currentChat].messages || [];
    container.innerHTML = '';
    
    if (messages.length === 0) {
        container.innerHTML = `
            <div class="no-messages">
                <p>Начните разговор! Напишите первое сообщение.</p>
            </div>
        `;
        return;
    }
    
    messages.forEach(message => {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.sent ? 'sent' : 'received'}`;
        
        messageDiv.innerHTML = `
            <div class="message-content">${escapeHtml(message.text)}</div>
            <div class="message-time">${message.time}</div>
        `;
        
        container.appendChild(messageDiv);
    });
}

// Обновление списка чатов
function updateChatList() {
    const chatList = document.getElementById('chatList');
    chatList.innerHTML = '';
    
    Object.keys(chats).forEach(chatId => {
        const chat = chats[chatId];
        const lastMessage = chat.messages && chat.messages.length > 0 ? 
            chat.messages[chat.messages.length - 1] : null;
        
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item ${chatId === currentChat ? 'active' : ''}`;
        chatItem.onclick = () => selectChatById(chatId);
        
        chatItem.innerHTML = `
            <div class="avatar">${chat.avatar}</div>
            <div class="chat-info">
                <div class="chat-name">${escapeHtml(chat.name)}</div>
                <div class="chat-email">${escapeHtml(chat.email)}</div>
            </div>
            <div class="chat-time">${lastMessage ? lastMessage.time : ''}</div>
        `;
        
        chatList.appendChild(chatItem);
    });
}

// Выбор чата
async function selectChatById(chatId) {
    currentChat = chatId;
    
    // Показываем заголовок чата
    document.querySelector('.chat-header').style.display = 'flex';
    
    // Загружаем сообщения с сервера
    const currentUser = userManager.getCurrentUser();
    const friendEmail = chats[chatId].email;
    
    const messages = await loadChatMessages(currentUser.email, friendEmail);
    chats[chatId].messages = messages;
    
    updateChatList();
    updateChatHeader();
    displayMessages();
    scrollToBottom();
}

// Обновление заголовка чата
function updateChatHeader() {
    if (!currentChat || !chats[currentChat]) return;
    
    const chat = chats[currentChat];
    const header = document.querySelector('.chat-header');
    
    header.querySelector('.avatar').textContent = chat.avatar;
    header.querySelector('.user-name').textContent = chat.name;
    header.querySelector('.user-status').textContent = chat.status;
}

// Добавление друга
async function addFriendByEmail() {
    const email = document.getElementById('friendEmail').value.trim();
    
    if (!email) {
        showModalMessage('Введите email друга', 'error');
        return;
    }
    
    if (!isValidEmail(email)) {
        showModalMessage('Введите корректный email', 'error');
        return;
    }
    
    const currentUserEmail = userManager.getCurrentUser().email;
    
    if (email === currentUserEmail) {
        showModalMessage('Нельзя добавить самого себя', 'error');
        return;
    }
    
    if (!allUsers[email]) {
        showModalMessage('Пользователь с таким email не найден', 'error');
        return;
    }
    
    const chatId = getChatId(currentUserEmail, email);
    
    if (chats[chatId]) {
        showModalMessage('Этот пользователь уже в списке друзей', 'error');
        return;
    }
    
    const friend = allUsers[email];
    
    chats[chatId] = {
        name: friend.name,
        avatar: friend.avatar,
        email: email,
        status: 'в сети',
        messages: []
    };
    
    updateChatList();
    
    // Переключаемся на новый чат
    currentChat = chatId;
    document.querySelector('.chat-header').style.display = 'flex';
    updateChatHeader();
    displayMessages();
    
    closeModal();
    showNotification(`${friend.name} добавлен в друзья!`);
}

// Вспомогательные функции
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function scrollToBottom() {
    const container = document.getElementById('messagesContainer');
    container.scrollTop = container.scrollHeight;
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        sendMessage();
    }
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function showNotification(text) {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = text;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// Модальные окна
function showAddFriendModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3>Добавить друга</h3>
                <button class="close-btn" onclick="closeModal()">&times;</button>
            </div>
            <div class="modal-body">
                <div class="input-group">
                    <label for="friendEmail">Email друга:</label>
                    <input type="email" id="friendEmail" placeholder="example@mail.com" autocomplete="off">
                </div>
                <div class="friend-search-results" id="friendSearchResults"></div>
            </div>
            <div class="modal-footer">
                <button class="cancel-btn" onclick="closeModal()">Отмена</button>
                <button class="add-btn" onclick="addFriendByEmail()">Добавить</button>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    setTimeout(() => {
        document.getElementById('friendEmail').focus();
    }, 100);
    
    document.getElementById('friendEmail').addEventListener('input', searchFriends);
    document.getElementById('friendEmail').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            addFriendByEmail();
        }
    });
}

function searchFriends() {
    const email = document.getElementById('friendEmail').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('friendSearchResults');
    
    if (email.length < 3) {
        resultsContainer.innerHTML = '';
        return;
    }
    
    const currentUserEmail = userManager.getCurrentUser().email;
    
    const matchingUsers = Object.keys(allUsers)
        .filter(userEmail => 
            userEmail.toLowerCase().includes(email) && 
            userEmail !== currentUserEmail &&
            !chats[getChatId(currentUserEmail, userEmail)]
        )
        .slice(0, 5);
    
    if (matchingUsers.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">Пользователи не найдены</div>';
        return;
    }
    
    resultsContainer.innerHTML = matchingUsers
        .map(email => {
            const user = allUsers[email];
            return `
                <div class="friend-result" onclick="selectFriend('${email}')">
                    <div class="friend-avatar">${user.avatar}</div>
                    <div class="friend-info">
                        <div class="friend-name">${escapeHtml(user.name)}</div>
                        <div class="friend-email">${escapeHtml(email)}</div>
                    </div>
                </div>
            `;
        })
        .join('');
}

function selectFriend(email) {
    document.getElementById('friendEmail').value = email;
    document.getElementById('friendSearchResults').innerHTML = '';
}

function closeModal() {
    const modal = document.querySelector('.modal-overlay');
    if (modal) {
        modal.remove();
    }
}

function showModalMessage(text, type = 'error') {
    const existingMessage = document.querySelector('.modal-message');
    if (existingMessage) {
        existingMessage.remove();
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `modal-message ${type}`;
    messageDiv.textContent = text;
    
    const modalBody = document.querySelector('.modal-body');
    modalBody.insertBefore(messageDiv, modalBody.firstChild);
    
    setTimeout(() => {
        messageDiv.remove();
    }, 3000);
}

function createNewChat() {
    showAddFriendModal();
}

function showWelcomeMessage() {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = `
        <div class="welcome-message">
            <h2>Добро пожаловать в Lambagram!</h2>
            <p>Начните общение, добавив друзей через кнопку "+" в боковой панели.</p>
            <p>Вы можете найти друзей по их email адресу.</p>
        </div>
    `;
    
    document.querySelector('.chat-header').style.display = 'none';
}

// Инициализация
document.addEventListener('DOMContentLoaded', async function() {
    // Проверяем авторизацию
    if (!userManager.isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }
    
    const user = userManager.getCurrentUser();
    document.querySelector('.sidebar-header h1').textContent = `Lambagram`;
    
    // Добавляем кнопку выхода
    const logoutBtn = document.createElement('button');
    logoutBtn.textContent = '↩';
    logoutBtn.className = 'logout-btn';
    logoutBtn.title = 'Выйти';
    logoutBtn.onclick = () => userManager.logout();
    document.querySelector('.sidebar-header').appendChild(logoutBtn);
    
    try {
        // Загружаем всех пользователей
        allUsers = await userManager.getAllUsers();
        console.log('Loaded users:', Object.keys(allUsers).length);
        
        // Показываем приветственное сообщение
        showWelcomeMessage();
        updateChatList();
        
        // Фокус на поле ввода
        document.getElementById('messageInput').focus();
        
        // Запускаем проверку новых сообщений каждые 3 секунды
        setInterval(checkForNewMessages, 3000);
        
        console.log('App initialized for user:', user.email);
        
    } catch (error) {
        console.error('Error initializing app:', error);
        showNotification('Ошибка подключения к серверу');
    }
});
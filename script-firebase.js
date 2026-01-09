// Firebase конфигурация (замените на свою)
const firebaseConfig = {
    // Эти данные будут заменены на реальные после создания проекта
    apiKey: "demo-key",
    authDomain: "lambagram-demo.firebaseapp.com",
    databaseURL: "https://lambagram-demo-default-rtdb.firebaseio.com",
    projectId: "lambagram-demo",
    storageBucket: "lambagram-demo.appspot.com",
    messagingSenderId: "123456789",
    appId: "demo-app-id"
};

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

    // Отправить сообщение
    async sendMessage(from, to, text) {
        const chatId = [from, to].sort().join('_');
        
        if (!this.messages[chatId]) {
            this.messages[chatId] = [];
        }

        const message = {
            id: Date.now() + Math.random(),
            from,
            to,
            text,
            timestamp: Date.now(),
            time: new Date().toLocaleTimeString('ru-RU', { 
                hour: '2-digit', 
                minute: '2-digit' 
            })
        };

        this.messages[chatId].push(message);
        this.saveData();

        // Уведомляем слушателей
        this.listeners.forEach(listener => {
            if (listener.chatId === chatId) {
                listener.callback(message);
            }
        });

        return message;
    }

    // Получить сообщения чата
    async getMessages(user1, user2) {
        const chatId = [user1, user2].sort().join('_');
        return this.messages[chatId] || [];
    }

    // Слушать новые сообщения
    onMessage(chatId, callback) {
        const listener = { chatId, callback };
        this.listeners.push(listener);
        
        // Возвращаем функцию для отписки
        return () => {
            const index = this.listeners.indexOf(listener);
            if (index > -1) {
                this.listeners.splice(index, 1);
            }
        };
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

    async getAllUsers() {
        return await firebase.getUsers();
    }
}

const userManager = new UserManager();

// Данные
let chats = {};
let currentChat = null;
let allUsers = {};
let messageListeners = {};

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
        // Отправляем сообщение через Firebase
        const result = await firebase.sendMessage(currentUser.email, recipientEmail, message);
        
        // Добавляем сообщение в локальный чат
        if (!chats[currentChat].messages) {
            chats[currentChat].messages = [];
        }
        
        chats[currentChat].messages.push({
            text: message,
            time: result.time,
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
        const messages = await firebase.getMessages(userEmail, friendEmail);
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

// Создание ID чата
function getChatId(email1, email2) {
    return [email1, email2].sort().join('_');
}

// Слушатель новых сообщений для чата
function setupMessageListener(chatId, userEmail, friendEmail) {
    // Отписываемся от предыдущего слушателя
    if (messageListeners[chatId]) {
        messageListeners[chatId]();
    }

    // Подписываемся на новые сообщения
    messageListeners[chatId] = firebase.onMessage(chatId, (message) => {
        // Если сообщение для текущего пользователя
        if (message.to === userEmail) {
            if (!chats[chatId]) return;
            
            if (!chats[chatId].messages) {
                chats[chatId].messages = [];
            }
            
            chats[chatId].messages.push({
                text: message.text,
                time: message.time,
                sent: false
            });
            
            // Обновляем интерфейс
            updateChatList();
            if (currentChat === chatId) {
                displayMessages();
                scrollToBottom();
            }
            
            // Показываем уведомление
            const senderName = allUsers[message.from]?.name || message.from;
            showNotification(`Новое сообщение от ${senderName}: ${message.text}`);
        }
    });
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
    
    // Загружаем сообщения
    const currentUser = userManager.getCurrentUser();
    const friendEmail = chats[chatId].email;
    
    const messages = await loadChatMessages(currentUser.email, friendEmail);
    chats[chatId].messages = messages;
    
    // Настраиваем слушатель новых сообщений
    setupMessageListener(chatId, currentUser.email, friendEmail);
    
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
    
    // Настраиваем слушатель сообщений
    setupMessageListener(chatId, currentUserEmail, email);
    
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
    logoutBtn.onclick = () => {
        // Отписываемся от всех слушателей
        Object.values(messageListeners).forEach(unsubscribe => unsubscribe());
        userManager.logout();
        window.location.href = 'login.html';
    };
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
        
        console.log('App initialized for user:', user.email);
        
    } catch (error) {
        console.error('Error initializing app:', error);
        showNotification('Ошибка инициализации приложения');
    }
});
// API клиент для работы с сервером
class ApiClient {
    constructor() {
        this.baseUrl = 'http://localhost:3000/api';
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
}

const userManager = new UserManager();

// Система сообщений через сервер
class MessageSystem {
    constructor() {
        this.lastMessageCheck = Date.now();
    }

    // Отправить сообщение
    async sendMessage(from, to, text) {
        return await apiClient.sendMessage(from, to, text);
    }

    // Получить сообщения чата
    async getChatMessages(user1, user2) {
        return await apiClient.getMessages(user1, user2);
    }

    // Получить новые сообщения
    async getNewMessages(email) {
        const newMessages = await apiClient.getNewMessages(email, this.lastMessageCheck);
        this.lastMessageCheck = Date.now();
        return newMessages;
    }
}

const messageSystem = new MessageSystem();

// Данные чатов
let chats = {};
let currentChat = null;
let allUsers = {};

// Функция отправки сообщения
function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    
    if (message === '' || !currentChat || !chats[currentChat]) {
        console.log('Cannot send message:', { message, currentChat, chatExists: !!chats[currentChat] });
        return;
    }

    const currentUser = userManager.getCurrentUser();
    const recipientEmail = chats[currentChat].email;
    
    if (!recipientEmail) {
        console.log('No recipient email found');
        return;
    }

    console.log('Sending message:', message, 'to:', recipientEmail);

    // Отправляем сообщение через глобальную систему
    const messageObj = messageSystem.sendMessage(currentUser.email, recipientEmail, message);
    console.log('Message sent to global system:', messageObj);
    
    // Добавляем сообщение в локальный чат
    if (!chats[currentChat].messages) {
        chats[currentChat].messages = [];
    }
    
    const localMessage = {
        text: message,
        time: messageObj.time,
        sent: true
    };
    
    chats[currentChat].messages.push(localMessage);
    console.log('Added message to local chat:', localMessage);
    console.log('Total messages in chat:', chats[currentChat].messages.length);
    
    // Сохраняем локальные чаты
    saveUserChats(chats);
    
    // Очищаем поле ввода
    input.value = '';
    
    // Обновляем отображение
    displayMessages();
    scrollToBottom();
    updateChatList();
    
    console.log('Message send completed');
}

// Обновление чатов и проверка новых сообщений
function refreshChats() {
    // Сохраняем текущие чаты перед обновлением
    const currentChats = { ...chats };
    
    // Получаем чаты из глобальной системы
    const globalChats = getUserChats();
    
    // Объединяем существующие чаты с новыми из глобальной системы
    chats = { ...currentChats, ...globalChats };
    
    console.log('Refreshed chats - keeping existing and adding new:', Object.keys(chats));
    
    updateChatList();
    
    if (currentChat && chats[currentChat]) {
        displayMessages();
        scrollToBottom();
    }
}

// Проверка новых сообщений в реальном времени
function checkForNewMessages() {
    const currentUser = userManager.getCurrentUser();
    if (!currentUser) return;

    const newMessages = messageSystem.checkForNewMessages(currentUser.email, lastMessageCheck);
    
    if (newMessages.length > 0) {
        console.log('New messages received:', newMessages.length);
        lastMessageCheck = Date.now();
        refreshChats();
        
        // Показываем уведомление о новых сообщениях
        newMessages.forEach(msg => {
            const allUsers = JSON.parse(localStorage.getItem('lambagram_users')) || {};
            const senderName = allUsers[msg.from]?.name || msg.from;
            showNotification(`Новое сообщение от ${senderName}: ${msg.text}`);
        });
    }
}

// Удаляем старую функцию симуляции ответов
// function simulateResponse() { ... } - больше не нужна

// Отображение сообщений
function displayMessages() {
    const container = document.getElementById('messagesContainer');
    
    if (!currentChat || !chats[currentChat]) {
        console.log('No current chat or chat not found:', currentChat);
        container.innerHTML = '';
        return;
    }
    
    const messages = chats[currentChat].messages || [];
    console.log('Displaying messages for chat:', currentChat, 'Messages count:', messages.length);
    console.log('Messages:', messages);
    
    container.innerHTML = '';
    
    if (messages.length === 0) {
        container.innerHTML = `
            <div class="no-messages">
                <p>Начните разговор! Напишите первое сообщение.</p>
            </div>
        `;
        return;
    }
    
    messages.forEach((message, index) => {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.sent ? 'sent' : 'received'}`;
        
        messageDiv.innerHTML = `
            <div class="message-content">${escapeHtml(message.text)}</div>
            <div class="message-time">${message.time}</div>
        `;
        
        container.appendChild(messageDiv);
        console.log('Added message', index + 1, ':', message.text, 'sent:', message.sent);
    });
    
    console.log('Display messages completed, total elements:', container.children.length);
}

// Прокрутка к последнему сообщению
function scrollToBottom() {
    const container = document.getElementById('messagesContainer');
    container.scrollTop = container.scrollHeight;
}

// Обработка нажатия Enter
function handleKeyPress(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        sendMessage();
    }
}

// Выбор чата
function selectChat(chatId) {
    currentChat = chatId;
    
    // Обновляем активный чат в списке
    document.querySelectorAll('.chat-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.closest('.chat-item').classList.add('active');
    
    // Обновляем заголовок чата
    updateChatHeader();
    
    // Отображаем сообщения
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

// Создание нового чата
function createNewChat() {
    showAddFriendModal();
}

// Показать модальное окно добавления друга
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
    
    // Фокус на поле ввода
    setTimeout(() => {
        document.getElementById('friendEmail').focus();
    }, 100);
    
    // Поиск по мере ввода
    document.getElementById('friendEmail').addEventListener('input', searchFriends);
    
    // Добавление по Enter
    document.getElementById('friendEmail').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            addFriendByEmail();
        }
    });
}

// Поиск друзей по email
function searchFriends() {
    const email = document.getElementById('friendEmail').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('friendSearchResults');
    
    if (email.length < 3) {
        resultsContainer.innerHTML = '';
        return;
    }
    
    const allUsers = JSON.parse(localStorage.getItem('lambagram_users')) || {};
    const currentUserEmail = userManager.getCurrentUser().email;
    
    const matchingUsers = Object.keys(allUsers)
        .filter(userEmail => 
            userEmail.toLowerCase().includes(email) && 
            userEmail !== currentUserEmail &&
            !isAlreadyFriend(userEmail)
        )
        .slice(0, 5); // Показываем максимум 5 результатов
    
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

// Выбор друга из результатов поиска
function selectFriend(email) {
    document.getElementById('friendEmail').value = email;
    document.getElementById('friendSearchResults').innerHTML = '';
}

// Проверка, является ли пользователь уже другом
function isAlreadyFriend(email) {
    const currentUserEmail = userManager.getCurrentUser().email;
    const chatId = messageSystem.getChatId(currentUserEmail, email);
    
    console.log('Checking if already friend:');
    console.log('- Email:', email);
    console.log('- Chat ID:', chatId);
    console.log('- Exists in chats:', chats.hasOwnProperty(chatId));
    console.log('- Current chats:', Object.keys(chats));
    
    return chats.hasOwnProperty(chatId);
}

// Добавление друга по email
function addFriendByEmail() {
    const email = document.getElementById('friendEmail').value.trim();
    
    if (!email) {
        showModalMessage('Введите email друга', 'error');
        return;
    }
    
    if (!isValidEmail(email)) {
        showModalMessage('Введите корректный email', 'error');
        return;
    }
    
    const allUsers = JSON.parse(localStorage.getItem('lambagram_users')) || {};
    const currentUserEmail = userManager.getCurrentUser().email;
    
    if (email === currentUserEmail) {
        showModalMessage('Нельзя добавить самого себя', 'error');
        return;
    }
    
    if (!allUsers[email]) {
        showModalMessage('Пользователь с таким email не найден', 'error');
        return;
    }
    
    const friend = allUsers[email];
    const chatId = messageSystem.getChatId(currentUserEmail, email);
    
    console.log('Adding friend process:');
    console.log('- Friend email:', email);
    console.log('- Current user:', currentUserEmail);
    console.log('- Generated chat ID:', chatId);
    console.log('- Friend data:', friend);
    
    // Создаем чат в глобальной системе
    if (!messageSystem.globalMessages[chatId]) {
        messageSystem.globalMessages[chatId] = [];
        messageSystem.saveMessages();
        console.log('- Created empty chat in global messages');
    }
    
    // Добавляем чат напрямую в локальный список чатов
    chats[chatId] = {
        name: friend.name,
        avatar: friend.avatar,
        email: email,
        status: 'в сети',
        messages: []
    };
    
    // Сохраняем локальные чаты
    saveUserChats(chats);
    
    console.log('- Added chat to local chats:', chats[chatId]);
    console.log('- All chats now:', Object.keys(chats));
    
    // Обновляем интерфейс
    updateChatList();
    
    // Переключаемся на новый чат
    currentChat = chatId;
    
    // Показываем заголовок чата
    document.querySelector('.chat-header').style.display = 'flex';
    
    updateChatHeader();
    displayMessages();
    
    closeModal();
    showNotification(`${friend.name} добавлен в друзья!`);
    
    console.log('- Friend addition completed');
}

// Проверка валидности email
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

// Показать сообщение в модальном окне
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

// Закрыть модальное окно
function closeModal() {
    const modal = document.querySelector('.modal-overlay');
    if (modal) {
        modal.remove();
    }
}

// Показать уведомление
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

// Обновление списка чатов
function updateChatList() {
    const chatList = document.getElementById('chatList');
    console.log('Updating chat list with chats:', Object.keys(chats));
    
    chatList.innerHTML = '';
    
    if (Object.keys(chats).length === 0) {
        console.log('No chats to display');
        return;
    }
    
    Object.keys(chats).forEach(chatId => {
        const chat = chats[chatId];
        console.log('Processing chat:', chatId, chat);
        
        const lastMessage = chat.messages && chat.messages.length > 0 ? 
            chat.messages[chat.messages.length - 1] : null;
        
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item ${chatId === currentChat ? 'active' : ''}`;
        chatItem.onclick = () => selectChatById(chatId);
        
        // Показываем email если он есть, иначе последнее сообщение
        const displayInfo = chat.email ? 
            `<div class="chat-name">${escapeHtml(chat.name)}</div>
             <div class="chat-email">${escapeHtml(chat.email)}</div>` :
            `<div class="chat-name">${escapeHtml(chat.name)}</div>
             <div class="last-message">${lastMessage ? escapeHtml(lastMessage.text) : 'Нет сообщений'}</div>`;
        
        chatItem.innerHTML = `
            <div class="avatar">${chat.avatar}</div>
            <div class="chat-info">
                ${displayInfo}
            </div>
            <div class="chat-time">${lastMessage ? lastMessage.time : ''}</div>
        `;
        
        chatList.appendChild(chatItem);
        console.log('Added chat item to list:', chat.name);
    });
    
    console.log('Chat list update completed');
}

// Выбор чата по ID
function selectChatById(chatId) {
    currentChat = chatId;
    
    // Показываем заголовок чата
    document.querySelector('.chat-header').style.display = 'flex';
    
    updateChatList();
    updateChatHeader();
    displayMessages();
    scrollToBottom();
}

// Экранирование HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Поиск чатов
document.getElementById('searchInput').addEventListener('input', function(e) {
    const searchTerm = e.target.value.toLowerCase();
    const chatItems = document.querySelectorAll('.chat-item');
    
    chatItems.forEach(item => {
        const chatName = item.querySelector('.chat-name').textContent.toLowerCase();
        if (chatName.includes(searchTerm)) {
            item.style.display = 'flex';
        } else {
            item.style.display = 'none';
        }
    });
});

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    // Проверяем авторизацию
    if (!userManager.isLoggedIn()) {
        window.location.href = 'login.html';
        return;
    }
    
    // Обновляем информацию о пользователе в интерфейсе
    const user = userManager.getCurrentUser();
    document.querySelector('.sidebar-header h1').textContent = `Lambagram`;
    
    // Добавляем кнопку выхода
    const logoutBtn = document.createElement('button');
    logoutBtn.textContent = '↩';
    logoutBtn.className = 'logout-btn';
    logoutBtn.title = 'Выйти';
    logoutBtn.onclick = () => userManager.logout();
    document.querySelector('.sidebar-header').appendChild(logoutBtn);
    
    // Загружаем локальные чаты и объединяем с глобальными
    const localChats = getLocalChats();
    const globalChats = getUserChats();
    chats = { ...localChats, ...globalChats };
    
    console.log('Loaded chats:', Object.keys(chats));
    
    currentChat = Object.keys(chats)[0] || null;
    
    if (currentChat) {
        updateChatHeader();
        displayMessages();
        scrollToBottom();
    } else {
        // Показываем приветственное сообщение если нет чатов
        showWelcomeMessage();
    }
    
    updateChatList();
    
    // Фокус на поле ввода
    document.getElementById('messageInput').focus();
    
    // Запускаем проверку новых сообщений каждые 2 секунды
    setInterval(checkForNewMessages, 2000);
    
    console.log('App initialized for user:', user.email);
});

// Показать приветственное сообщение
function showWelcomeMessage() {
    const container = document.getElementById('messagesContainer');
    container.innerHTML = `
        <div class="welcome-message">
            <h2>Добро пожаловать в Lambagram!</h2>
            <p>Начните общение, добавив друзей через кнопку "+" в боковой панели.</p>
            <p>Вы можете найти друзей по их email адресу.</p>
        </div>
    `;
    
    // Скрываем заголовок чата
    document.querySelector('.chat-header').style.display = 'none';
}

// Обработка изменения размера окна
window.addEventListener('resize', function() {
    scrollToBottom();
});

// Отладочная функция (можно вызвать в консоли браузера)
function debugChats() {
    console.log('=== DEBUG INFO ===');
    console.log('Current chat:', currentChat);
    console.log('All chats:', chats);
    console.log('User:', userManager.getCurrentUser());
    console.log('Global messages:', messageSystem.globalMessages);
    console.log('All users:', JSON.parse(localStorage.getItem('lambagram_users')));
}

// Функция для тестирования добавления друга (вызвать в консоли)
function testAddFriend(email) {
    console.log('=== TESTING ADD FRIEND ===');
    console.log('Adding friend:', email);
    
    const allUsers = JSON.parse(localStorage.getItem('lambagram_users')) || {};
    const currentUserEmail = userManager.getCurrentUser().email;
    
    if (!allUsers[email]) {
        console.log('ERROR: User not found');
        return;
    }
    
    const friend = allUsers[email];
    const chatId = messageSystem.getChatId(currentUserEmail, email);
    
    console.log('Friend data:', friend);
    console.log('Chat ID:', chatId);
    
    // Добавляем чат
    chats[chatId] = {
        name: friend.name,
        avatar: friend.avatar,
        email: email,
        status: 'в сети',
        messages: []
    };
    
    console.log('Added to chats:', chats[chatId]);
    
    // Обновляем список
    updateChatList();
    
    console.log('=== TEST COMPLETED ===');
}

// Функция для тестирования отправки сообщения
function testSendMessage(text) {
    console.log('=== TESTING SEND MESSAGE ===');
    console.log('Current chat:', currentChat);
    console.log('Message text:', text);
    
    if (!currentChat || !chats[currentChat]) {
        console.log('ERROR: No current chat');
        return;
    }
    
    const currentUser = userManager.getCurrentUser();
    const recipientEmail = chats[currentChat].email;
    
    console.log('Current user:', currentUser.email);
    console.log('Recipient:', recipientEmail);
    
    // Добавляем сообщение напрямую
    if (!chats[currentChat].messages) {
        chats[currentChat].messages = [];
    }
    
    const now = new Date();
    const time = now.getHours().toString().padStart(2, '0') + ':' + 
                 now.getMinutes().toString().padStart(2, '0');
    
    const message = {
        text: text,
        time: time,
        sent: true
    };
    
    chats[currentChat].messages.push(message);
    console.log('Added message:', message);
    console.log('Total messages:', chats[currentChat].messages.length);
    
    // Обновляем отображение
    displayMessages();
    updateChatList();
    
    console.log('=== TEST COMPLETED ===');
}
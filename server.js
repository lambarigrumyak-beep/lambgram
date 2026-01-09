const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

// Хранилище данных в памяти
let users = {};
let messages = {};

// MIME типы для файлов
const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json'
};

// Функция для отправки файлов
function serveFile(res, filePath) {
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'text/plain';
    
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('File not found');
            return;
        }
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
}

// Функция для отправки JSON ответа
function sendJSON(res, data, statusCode = 200) {
    res.writeHead(statusCode, { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(data));
}

// Создание сервера
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const method = req.method;

    // CORS заголовки
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // API маршруты
    if (pathname.startsWith('/api/')) {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });

        req.on('end', () => {
            let data = {};
            if (body) {
                try {
                    data = JSON.parse(body);
                } catch (e) {
                    sendJSON(res, { error: 'Invalid JSON' }, 400);
                    return;
                }
            }

            // Регистрация пользователя
            if (pathname === '/api/register' && method === 'POST') {
                const { name, email, password } = data;
                
                if (users[email]) {
                    sendJSON(res, { error: 'Пользователь уже существует' }, 400);
                    return;
                }

                users[email] = {
                    name,
                    email,
                    password,
                    avatar: name.charAt(0).toUpperCase(),
                    registeredAt: new Date().toISOString()
                };

                sendJSON(res, { success: true, user: users[email] });
                return;
            }

            // Вход пользователя
            if (pathname === '/api/login' && method === 'POST') {
                const { email, password } = data;
                
                if (!users[email] || users[email].password !== password) {
                    sendJSON(res, { error: 'Неверный email или пароль' }, 401);
                    return;
                }

                sendJSON(res, { success: true, user: users[email] });
                return;
            }

            // Получить всех пользователей
            if (pathname === '/api/users' && method === 'GET') {
                sendJSON(res, users);
                return;
            }

            // Отправить сообщение
            if (pathname === '/api/messages' && method === 'POST') {
                const { from, to, text } = data;
                
                const chatId = [from, to].sort().join('_');
                
                if (!messages[chatId]) {
                    messages[chatId] = [];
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

                messages[chatId].push(message);
                console.log(`Message from ${from} to ${to}: ${text}`);
                
                sendJSON(res, { success: true, message });
                return;
            }

            // Получить сообщения чата
            if (pathname === '/api/messages' && method === 'GET') {
                const { user1, user2 } = parsedUrl.query;
                const chatId = [user1, user2].sort().join('_');
                
                sendJSON(res, messages[chatId] || []);
                return;
            }

            // Получить новые сообщения для пользователя
            if (pathname === '/api/messages/new' && method === 'GET') {
                const { email, since } = parsedUrl.query;
                const sinceTime = parseInt(since) || 0;
                
                const newMessages = [];
                
                Object.keys(messages).forEach(chatId => {
                    if (chatId.includes(email.replace(/[^a-zA-Z0-9]/g, '_'))) {
                        messages[chatId].forEach(msg => {
                            if (msg.to === email && msg.timestamp > sinceTime) {
                                newMessages.push(msg);
                            }
                        });
                    }
                });

                sendJSON(res, newMessages);
                return;
            }

            sendJSON(res, { error: 'API endpoint not found' }, 404);
        });

        return;
    }

    // Статические файлы
    let filePath = pathname === '/' ? './index.html' : `.${pathname}`;
    
    // Проверяем существование файла
    fs.access(filePath, fs.constants.F_OK, (err) => {
        if (err) {
            // Если файл не найден, отправляем index.html (для SPA)
            if (pathname === '/' || pathname === '/login.html') {
                serveFile(res, './login.html');
            } else {
                serveFile(res, './index.html');
            }
        } else {
            serveFile(res, filePath);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Lambagram сервер запущен на порту ${PORT}`);
    console.log('📱 Откройте браузер и перейдите по адресу выше');
    console.log('💬 Теперь сообщения работают в реальном времени!');
});
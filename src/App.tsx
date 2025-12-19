import React, { useState, useEffect, useRef } from 'react';
import { HubConnectionBuilder, HubConnectionState, HubConnection } from '@microsoft/signalr';

const SignalRTest: React.FC = () => {
  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [dealId, setDealId] = useState('00000000-0000-0000-0000-000000000001');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [log, setLog] = useState<string[]>([]);

  const addLog = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLog(prev => [...prev, `[${timestamp}] ${msg}`]);
    console.log(msg);
  };

  // Простой тест подключения
  const testConnection = async () => {
  try {
    setIsConnecting(true);
    setError('');
    addLog('🔄 Начинаю тест подключения...');

    // Бэкенд на порту 5050
    const baseUrl = 'http://localhost:5050';
    
    // 1. Проверяем доступность основного endpoint
    addLog('1. Проверяю доступность бэкенда...');
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) {
        const text = await response.text();
        addLog(`✅ Бэкенд доступен: ${text}`);
      } else {
        addLog(`❌ Бэкенд отвечает с ошибкой: ${response.status}`);
      }
    } catch (err) {
      addLog(`⚠ Не могу подключиться к бэкенду: ${err}`);
    }

    // 2. Проверяем SignalR hub
    addLog('2. Проверяю SignalR hub...');
    try {
      const response = await fetch(`${baseUrl}/chatHub/negotiate`);
      if (response.ok) {
        const data = await response.json();
        addLog(`✅ SignalR hub доступен: ${JSON.stringify(data).substring(0, 100)}...`);
      } else {
        addLog(`❌ SignalR hub ошибка: ${response.status}`);
      }
    } catch (err) {
      addLog(`⚠ SignalR hub ошибка: ${err}`);
    }

    // 3. Подключаемся к SignalR
    if (!token) {
      addLog('⚠ Нет токена, пробую без авторизации');
    }

    const hubUrl = `${baseUrl}/chatHub`;
    addLog(`🔄 Пробую подключиться к ${hubUrl}...`);
    
    const hubConnection = new HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => token || '',
        skipNegotiation: false,
        transport: 1 // WebSockets
      })
      .withAutomaticReconnect()
      .configureLogging("debug")
      .build();

    // Обработчики
    hubConnection.on("GetMessage", (msg: string) => {
      addLog(`📨 Получено сообщение: ${msg}`);
      setMessages(prev => [...prev, msg]);
    });

    hubConnection.on("Error", (err: string) => {
      addLog(`❌ Ошибка хаба: ${err}`);
      setError(err);
    });

    hubConnection.onclose(() => {
      addLog('🔌 Соединение закрыто');
      setIsConnected(false);
    });

    await hubConnection.start();
    
    addLog(`✅ УСПЕХ! Подключился к ${hubUrl}`);
    addLog(`📞 Connection ID: ${hubConnection.connectionId}`);
    
    setConnection(hubConnection);
    setIsConnected(true);
    setIsConnecting(false);

  } catch (error: any) {
    addLog(`💥 Ошибка подключения: ${error.message}`);
    setError(`Ошибка подключения: ${error.message}`);
    setIsConnecting(false);
  }
};

  const disconnect = async () => {
    if (connection) {
      await connection.stop();
      setConnection(null);
      setIsConnected(false);
      addLog('🔌 Отключился вручную');
    }
  };

  const sendMessage = async () => {
    if (!connection || !isConnected) {
      setError('Нет подключения');
      return;
    }

    try {
      await connection.invoke("SendTo", {
        DealId: dealId,
        Text: newMessage
      });
      addLog(`📤 Отправлено: ${newMessage}`);
      setNewMessage('');
    } catch (err: any) {
      addLog(`❌ Ошибка отправки: ${err.message}`);
      setError(err.message);
    }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'Arial' }}>
      <h1>🔧 SignalR Connection Tester</h1>
      
      <div style={{ marginBottom: '20px' }}>
        <h3>JWT Token:</h3>
        <textarea 
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Вставьте JWT токен (можно оставить пустым для теста)"
          rows={3}
          style={{ width: '100%', padding: '10px' }}
        />
      </div>

      <div style={{ marginBottom: '20px' }}>
        <h3>Deal ID:</h3>
        <input 
          type="text"
          value={dealId}
          onChange={(e) => setDealId(e.target.value)}
          style={{ width: '100%', padding: '10px' }}
        />
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <button 
          onClick={testConnection}
          disabled={isConnecting}
          style={{ 
            padding: '10px 20px', 
            background: isConnected ? '#4CAF50' : '#2196F3',
            color: 'white',
            border: 'none',
            borderRadius: '4px'
          }}
        >
          {isConnecting ? 'Подключение...' : isConnected ? '✅ Подключено' : '🔗 Подключиться'}
        </button>
        
        <button 
          onClick={disconnect}
          disabled={!isConnected}
          style={{ 
            padding: '10px 20px', 
            background: '#f44336',
            color: 'white',
            border: 'none',
            borderRadius: '4px'
          }}
        >
          Отключиться
        </button>
        
        <button 
          onClick={() => setLog([])}
          style={{ 
            padding: '10px 20px', 
            background: '#9e9e9e',
            color: 'white',
            border: 'none',
            borderRadius: '4px'
          }}
        >
          Очистить логи
        </button>
      </div>

      {error && (
        <div style={{ 
          padding: '15px', 
          margin: '10px 0', 
          background: '#ffebee', 
          borderLeft: '4px solid #f44336',
          color: '#c62828'
        }}>
          <strong>Ошибка:</strong> {error}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Логи */}
        <div>
          <h3>📋 Логи подключения:</h3>
          <div style={{ 
            height: '400px', 
            overflow: 'auto', 
            background: '#f5f5f5', 
            padding: '10px',
            border: '1px solid #ddd',
            fontFamily: 'monospace',
            fontSize: '12px'
          }}>
            {log.length === 0 ? (
              <div style={{ color: '#999', textAlign: 'center', marginTop: '50%' }}>
                Нажмите "Подключиться" для начала теста
              </div>
            ) : (
              log.map((item, index) => (
                <div key={index} style={{ marginBottom: '5px' }}>
                  {item}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Чат */}
        <div>
          <h3>💬 Чат:</h3>
          <div style={{ 
            height: '300px', 
            overflow: 'auto', 
            background: '#fff', 
            padding: '10px',
            border: '1px solid #ddd',
            marginBottom: '10px'
          }}>
            {messages.length === 0 ? (
              <div style={{ color: '#999', textAlign: 'center', marginTop: '50%' }}>
                Сообщений пока нет
              </div>
            ) : (
              messages.map((msg, index) => (
                <div key={index} style={{ marginBottom: '5px' }}>
                  {msg}
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <input 
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Введите сообщение..."
              style={{ flex: 1, padding: '10px' }}
              onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
              disabled={!isConnected}
            />
            <button 
              onClick={sendMessage}
              disabled={!isConnected || !newMessage.trim()}
              style={{ padding: '10px 20px' }}
            >
              Отправить
            </button>
          </div>
        </div>
      </div>

      <div style={{ marginTop: '20px', padding: '15px', background: '#e3f2fd' }}>
        <h4>Инструкция:</h4>
        <ol>
          <li>Запустите бэкенд</li>
          <li>Проверьте порт в консоли бэкенда (обычно 7186 или 5000)</li>
          <li>Нажмите "Подключиться"</li>
          <li>Смотрите логи справа</li>
          <li>Если ошибка - проверьте CORS и WebSocket настройки</li>
        </ol>
      </div>
    </div>
  );
};

export default SignalRTest;
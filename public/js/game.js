// Socket.IO client initialization
const socket = io();

// Game state
let gameState = null;
let currentPlayer = null;
let isHost = false;

// DOM elements
const roomCodeElement = document.getElementById('roomCode');
const copyRoomBtn = document.getElementById('copyRoom');
const shareRoomBtn = document.getElementById('shareRoom');
const leaveGameBtn = document.getElementById('leaveGame');
const playersListElement = document.getElementById('playersList');
const playerCountElement = document.getElementById('playerCount');
const gameStateElement = document.getElementById('gameState');
const startGameBtn = document.getElementById('startGameBtn');
const currentNumberElement = document.getElementById('currentNumber');
const callNumberBtn = document.getElementById('callNumberBtn');
const bingoGrid = document.getElementById('bingoGrid');
const calledNumbersList = document.getElementById('calledNumbersList');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendMessageBtn = document.getElementById('sendMessage');
const winnerModal = document.getElementById('winnerModal');
const winnerNameElement = document.getElementById('winnerName');
const playAgainBtn = document.getElementById('playAgainBtn');
const leaveAfterWinBtn = document.getElementById('leaveAfterWin');
const loadingModal = document.getElementById('loadingModal');

// Initialize the game
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    
    // Auto-join room if we have a room ID
    if (typeof ROOM_ID !== 'undefined') {
        // Get player data from sessionStorage or redirect to home
        const playerData = getStoredPlayerData();
        if (playerData) {
            socket.emit('join-room', { roomId: ROOM_ID, playerData });
        } else {
            window.location.href = '/';
        }
    }
});

function initializeEventListeners() {
    // Header controls
    copyRoomBtn.addEventListener('click', copyRoomCode);
    shareRoomBtn.addEventListener('click', shareRoom);
    leaveGameBtn.addEventListener('click', leaveGame);
    
    // Game controls
    startGameBtn.addEventListener('click', startGame);
    callNumberBtn.addEventListener('click', callNumber);
    
    // Chat
    sendMessageBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });
    
    // Winner modal
    playAgainBtn.addEventListener('click', startNewGame);
    leaveAfterWinBtn.addEventListener('click', leaveGame);
    
    // Close modal when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target === winnerModal) {
            winnerModal.style.display = 'none';
        }
    });
}

function getStoredPlayerData() {
    // In a real app, you might store this in sessionStorage
    // For now, prompt for player data if not available
    const name = sessionStorage.getItem('playerName') || prompt('Enter your name:');
    const avatar = sessionStorage.getItem('playerAvatar') || 'avatar1';
    
    if (name) {
        sessionStorage.setItem('playerName', name);
        sessionStorage.setItem('playerAvatar', avatar);
        return { name, avatar };
    }
    
    return null;
}

// Game controls
function startGame() {
    socket.emit('start-game');
}

function callNumber() {
    socket.emit('call-number');
}

function markCell(row, col) {
    if (!gameState || !gameState.gameStarted || gameState.gameFinished) return;
    
    socket.emit('mark-number', { row, col });
}

function startNewGame() {
    winnerModal.style.display = 'none';
    if (isHost) {
        startGame();
    }
}

function leaveGame() {
    if (confirm('Are you sure you want to leave the game?')) {
        window.location.href = '/';
    }
}

// Header functions
function copyRoomCode() {
    navigator.clipboard.writeText(ROOM_ID).then(() => {
        copyRoomBtn.innerHTML = '<i class="fas fa-check"></i>';
        setTimeout(() => {
            copyRoomBtn.innerHTML = '<i class="fas fa-copy"></i>';
        }, 2000);
    });
}

function shareRoom() {
    const shareURL = `${window.location.origin}/game/${ROOM_ID}`;
    
    if (navigator.share) {
        navigator.share({
            title: 'Join my Bingo game!',
            text: 'Come play Bingo with me!',
            url: shareURL
        });
    } else {
        navigator.clipboard.writeText(shareURL).then(() => {
            shareRoomBtn.innerHTML = '<i class="fas fa-check"></i>';
            setTimeout(() => {
                shareRoomBtn.innerHTML = '<i class="fas fa-share-alt"></i>';
            }, 2000);
        });
    }
}

// Chat functions
function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;
    
    socket.emit('send-message', message);
    messageInput.value = '';
}

function addChatMessage(messageData) {
    const messageElement = document.createElement('div');
    messageElement.className = 'chat-message';
    
    const time = new Date(messageData.timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    messageElement.innerHTML = `
        <div class="message-header">
            <div class="message-avatar">${generateAvatarSVG(messageData.avatar)}</div>
            <span class="message-name">${messageData.playerName}</span>
            <span class="message-time">${time}</span>
        </div>
        <div class="message-text">${escapeHtml(messageData.message)}</div>
    `;
    
    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// UI update functions
function updatePlayersUI() {
    if (!gameState) return;
    
    playersListElement.innerHTML = '';
    playerCountElement.textContent = `${gameState.players.length}/${gameState.maxPlayers}`;
    
    gameState.players.forEach(player => {
        const playerElement = document.createElement('div');
        playerElement.className = `player-item ${player.id === gameState.hostId ? 'host' : ''}`;
        
        playerElement.innerHTML = `
            <div class="player-avatar">${generateAvatarSVG(player.avatar)}</div>
            <div class="player-info">
                <div class="player-name">
                    ${escapeHtml(player.name)}
                    ${player.id === gameState.hostId ? '<span class="host-badge">HOST</span>' : ''}
                </div>
                <div class="player-status">
                    ${gameState.gameStarted ? (player.hasWon ? 'Winner!' : 'Playing') : 'Ready'}
                </div>
            </div>
        `;
        
        playersListElement.appendChild(playerElement);
    });
}

function updateGameState() {
    if (!gameState) return;
    
    const stateElement = gameStateElement;
    const stateIcon = stateElement.querySelector('i');
    
    if (gameState.gameFinished) {
        stateElement.className = 'status-indicator finished';
        stateIcon.className = 'fas fa-trophy';
        stateElement.innerHTML = '<i class="fas fa-trophy"></i> Game Finished';
        startGameBtn.style.display = isHost ? 'block' : 'none';
        startGameBtn.textContent = 'Start New Game';
        callNumberBtn.style.display = 'none';
    } else if (gameState.gameStarted) {
        stateElement.className = 'status-indicator playing';
        stateIcon.className = 'fas fa-play';
        stateElement.innerHTML = '<i class="fas fa-play"></i> Game in Progress';
        startGameBtn.style.display = 'none';
        callNumberBtn.style.display = isHost ? 'block' : 'none';
    } else {
        stateElement.className = 'status-indicator waiting';
        stateIcon.className = 'fas fa-clock';
        stateElement.innerHTML = '<i class="fas fa-clock"></i> Waiting for players';
        startGameBtn.style.display = isHost && gameState.players.length >= 2 ? 'block' : 'none';
        startGameBtn.textContent = 'Start Game';
        callNumberBtn.style.display = 'none';
    }
}

function updateCurrentNumber() {
    if (!gameState) return;
    
    const numberValue = currentNumberElement.querySelector('.number-value');
    
    if (gameState.currentNumber) {
        numberValue.textContent = `${gameState.currentNumber.letter}${gameState.currentNumber.number}`;
        currentNumberElement.querySelector('.number-label').textContent = 'Current Number';
    } else if (gameState.gameStarted) {
        numberValue.textContent = 'Ready';
        currentNumberElement.querySelector('.number-label').textContent = 'Waiting for call';
    } else {
        numberValue.textContent = '--';
        currentNumberElement.querySelector('.number-label').textContent = 'Next Number';
    }
}

function updateBingoCard() {
    if (!gameState || !currentPlayer) return;
    
    const player = gameState.players.find(p => p.id === currentPlayer.id);
    if (!player || !player.card) return;
    
    bingoGrid.innerHTML = '';
    
    for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 5; col++) {
            const cell = player.card[col][row];
            const cellElement = document.createElement('div');
            cellElement.className = 'bingo-cell';
            
            if (cell.number === 'FREE') {
                cellElement.classList.add('free');
                cellElement.textContent = 'FREE';
            } else {
                cellElement.textContent = cell.number;
                cellElement.addEventListener('click', () => markCell(row, col));
                
                if (cell.marked) {
                    cellElement.classList.add('marked');
                }
                
                if (!gameState.gameStarted || gameState.gameFinished) {
                    cellElement.classList.add('disabled');
                }
            }
            
            bingoGrid.appendChild(cellElement);
        }
    }
}

function updateCalledNumbers() {
    if (!gameState) return;
    
    calledNumbersList.innerHTML = '';
    
    gameState.calledNumbers.forEach(calledNumber => {
        const numberElement = document.createElement('span');
        numberElement.className = 'called-number';
        numberElement.textContent = `${calledNumber.letter}${calledNumber.number}`;
        calledNumbersList.appendChild(numberElement);
    });
}

function showWinnerModal(winner) {
    winnerNameElement.textContent = winner.name;
    winnerModal.style.display = 'block';
    
    // Add confetti animation
    createConfetti();
}

function createConfetti() {
    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f7b731', '#a55eea', '#26de81'];
    
    for (let i = 0; i < 50; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.style.position = 'fixed';
            confetti.style.left = Math.random() * 100 + 'vw';
            confetti.style.top = '-10px';
            confetti.style.width = '10px';
            confetti.style.height = '10px';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.borderRadius = '50%';
            confetti.style.pointerEvents = 'none';
            confetti.style.zIndex = '10000';
            confetti.style.animation = 'fall 3s linear infinite';
            
            document.body.appendChild(confetti);
            
            setTimeout(() => {
                confetti.remove();
            }, 3000);
        }, i * 100);
    }
    
    // Add fall animation if not already defined
    if (!document.querySelector('#confetti-style')) {
        const style = document.createElement('style');
        style.id = 'confetti-style';
        style.textContent = `
            @keyframes fall {
                0% { transform: translateY(-10vh) rotate(0deg); }
                100% { transform: translateY(110vh) rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }
}

// Socket event listeners
socket.on('room-joined', (data) => {
    gameState = data.game;
    currentPlayer = gameState.players.find(p => p.id === socket.id);
    isHost = socket.id === gameState.hostId;
    
    updateUI();
    hideLoading();
});

socket.on('player-joined', (data) => {
    gameState = data.game;
    updatePlayersUI();
    updateGameState();
});

socket.on('player-left', (data) => {
    gameState = data.game;
    updatePlayersUI();
    updateGameState();
    
    // Update host status
    isHost = socket.id === gameState.hostId;
});

socket.on('game-started', (data) => {
    gameState = data;
    currentPlayer = gameState.players.find(p => p.id === socket.id);
    updateUI();
});

socket.on('number-called', (data) => {
    gameState = data.game;
    updateCurrentNumber();
    updateCalledNumbers();
    
    // Animate new number
    const numberValue = currentNumberElement.querySelector('.number-value');
    numberValue.style.transform = 'scale(1.2)';
    numberValue.style.color = '#26de81';
    setTimeout(() => {
        numberValue.style.transform = 'scale(1)';
        numberValue.style.color = '#667eea';
    }, 500);
});

socket.on('number-marked', (data) => {
    gameState = data;
    currentPlayer = gameState.players.find(p => p.id === socket.id);
    updateBingoCard();
});

socket.on('game-finished', (data) => {
    gameState = data.game;
    updateGameState();
    updateBingoCard();
    
    if (data.winner.id === socket.id) {
        showWinnerModal(data.winner);
    }
});

socket.on('new-message', (messageData) => {
    addChatMessage(messageData);
});

socket.on('error', (message) => {
    alert(message);
    hideLoading();
});

socket.on('disconnect', () => {
    alert('Connection lost. Please refresh the page.');
});

function updateUI() {
    updatePlayersUI();
    updateGameState();
    updateCurrentNumber();
    updateBingoCard();
    updateCalledNumbers();
}

function hideLoading() {
    loadingModal.style.display = 'none';
}

// Utility functions
function generateAvatarSVG(avatarType) {
    const colors = {
        avatar1: '#ff6b6b',
        avatar2: '#4ecdc4',
        avatar3: '#45b7d1',
        avatar4: '#f7b731',
        avatar5: '#a55eea',
        avatar6: '#26de81'
    };
    
    const color = colors[avatarType] || '#667eea';
    
    return `
        <svg width="100%" height="100%" viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="18" fill="${color}"/>
            <circle cx="15" cy="16" r="2" fill="#fff"/>
            <circle cx="25" cy="16" r="2" fill="#fff"/>
            <path d="M 14 26 Q 20 30 26 26" stroke="#fff" stroke-width="2" fill="none"/>
        </svg>
    `;
}

function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    
    return text.replace(/[&<>"']/g, (m) => map[m]);
}

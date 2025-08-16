// Socket.IO client initialization
const socket = io();

// DOM elements
const playerModal = document.getElementById('playerModal');
const loadingModal = document.getElementById('loadingModal');
const errorModal = document.getElementById('errorModal');
const playerNameInput = document.getElementById('playerName');
const roomCodeInput = document.getElementById('roomCode');
const roomCodeGroup = document.getElementById('roomCodeGroup');
const confirmBtn = document.getElementById('confirmBtn');
const cancelBtn = document.getElementById('cancelBtn');
const loadingText = document.getElementById('loadingText');
const errorMessage = document.getElementById('errorMessage');

// Game mode buttons
const hostGameBtn = document.getElementById('hostGame');
const joinGameBtn = document.getElementById('joinGame');
const randomGameBtn = document.getElementById('randomGame');

// Avatar selection
const avatarOptions = document.querySelectorAll('.avatar-option');
let selectedAvatar = 'avatar1';
let currentMode = '';

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    checkURLParams();
});

function initializeEventListeners() {
    // Game mode buttons
    hostGameBtn.addEventListener('click', () => openPlayerModal('host'));
    joinGameBtn.addEventListener('click', () => openPlayerModal('join'));
    randomGameBtn.addEventListener('click', () => openPlayerModal('random'));
    
    // Modal buttons
    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', closePlayerModal);
    
    // Close modal when clicking outside or on close button
    window.addEventListener('click', (e) => {
        if (e.target === playerModal || e.target === errorModal) {
            closeModal(e.target);
        }
    });
    
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', (e) => {
            closeModal(e.target.closest('.modal'));
        });
    });
    
    // Avatar selection
    avatarOptions.forEach(option => {
        option.addEventListener('click', () => {
            avatarOptions.forEach(opt => opt.classList.remove('active'));
            option.classList.add('active');
            selectedAvatar = option.dataset.avatar;
        });
    });
    
    // Enter key handling for inputs
    playerNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleConfirm();
    });
    
    roomCodeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleConfirm();
    });
}

function checkURLParams() {
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('error');
    
    if (error) {
        showError(error);
        // Clean URL
        window.history.replaceState({}, document.title, window.location.pathname);
    }
}

function openPlayerModal(mode) {
    currentMode = mode;
    
    // Reset form
    playerNameInput.value = '';
    roomCodeInput.value = '';
    
    // Show/hide room code input based on mode
    if (mode === 'join') {
        roomCodeGroup.style.display = 'block';
    } else {
        roomCodeGroup.style.display = 'none';
    }
    
    // Update confirm button text
    const buttonText = {
        'host': 'Create Room',
        'join': 'Join Room',
        'random': 'Find Game'
    };
    confirmBtn.textContent = buttonText[mode];
    
    playerModal.style.display = 'block';
    playerNameInput.focus();
}

function closePlayerModal() {
    closeModal(playerModal);
}

function closeModal(modal) {
    modal.style.display = 'none';
}

function handleConfirm() {
    const playerName = playerNameInput.value.trim();
    
    if (!playerName) {
        playerNameInput.focus();
        return;
    }
    
    if (currentMode === 'join') {
        const roomCode = roomCodeInput.value.trim();
        if (!roomCode) {
            roomCodeInput.focus();
            return;
        }
    }
    
    closePlayerModal();
    
    const playerData = {
        name: playerName,
        avatar: selectedAvatar
    };
    
    switch (currentMode) {
        case 'host':
            createRoom(playerData);
            break;
        case 'join':
            joinRoom(roomCodeInput.value.trim(), playerData);
            break;
        case 'random':
            findRandomGame(playerData);
            break;
    }
}

function createRoom(playerData) {
    showLoading('Creating room...');
    socket.emit('create-room', playerData);
}

function joinRoom(roomCode, playerData) {
    showLoading('Joining room...');
    socket.emit('join-room', { roomId: roomCode, playerData });
}

function findRandomGame(playerData) {
    showLoading('Finding players...');
    socket.emit('find-random-game', playerData);
}

function showLoading(text) {
    loadingText.textContent = text;
    loadingModal.style.display = 'block';
}

function hideLoading() {
    loadingModal.style.display = 'none';
}

function showError(message) {
    errorMessage.textContent = message;
    errorModal.style.display = 'block';
}

// Socket event listeners
socket.on('room-created', (data) => {
    hideLoading();
    window.location.href = `/game/${data.roomId}`;
});

socket.on('room-joined', (data) => {
    hideLoading();
    window.location.href = `/game/${data.roomId}`;
});

socket.on('random-game-found', (data) => {
    hideLoading();
    window.location.href = `/game/${data.roomId}`;
});

socket.on('waiting-for-players', () => {
    loadingText.textContent = 'Waiting for other players...';
});

socket.on('error', (message) => {
    hideLoading();
    showError(message);
});

socket.on('connect_error', () => {
    hideLoading();
    showError('Connection failed. Please try again.');
});

socket.on('disconnect', () => {
    showError('Connection lost. Please refresh the page.');
});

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
        <svg width="40" height="40" viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="18" fill="${color}"/>
            <circle cx="15" cy="16" r="2" fill="#fff"/>
            <circle cx="25" cy="16" r="2" fill="#fff"/>
            <path d="M 14 26 Q 20 30 26 26" stroke="#fff" stroke-width="2" fill="none"/>
        </svg>
    `;
}

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// Set EJS as template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Game state management
const gameRooms = new Map();
const waitingPlayers = [];

// Bingo number ranges
const BINGO_RANGES = {
    B: [1, 15],
    I: [16, 30],
    N: [31, 45],
    G: [46, 60],
    O: [61, 75]
};

class BingoGame {
    constructor(roomId, hostId) {
        this.roomId = roomId;
        this.hostId = hostId;
        this.players = new Map();
        this.gameStarted = false;
        this.gameFinished = false;
        this.calledNumbers = [];
        this.currentNumber = null;
        this.messages = [];
        this.winner = null;
        this.maxPlayers = 4;
    }

    addPlayer(playerId, playerData) {
        if (this.players.size >= this.maxPlayers) {
            return false;
        }
        
        this.players.set(playerId, {
            id: playerId,
            name: playerData.name,
            avatar: playerData.avatar,
            card: this.generateBingoCard(),
            isReady: false,
            hasWon: false
        });
        return true;
    }

    removePlayer(playerId) {
        this.players.delete(playerId);
        if (this.players.size === 0) {
            return true; // Room should be deleted
        }
        
        // If host leaves, assign new host
        if (playerId === this.hostId) {
            this.hostId = Array.from(this.players.keys())[0];
        }
        return false;
    }

    generateBingoCard() {
        const card = [];
        const columns = ['B', 'I', 'N', 'G', 'O'];
        
        for (let col = 0; col < 5; col++) {
            const column = [];
            const [min, max] = BINGO_RANGES[columns[col]];
            const numbers = [];
            
            // Generate 5 unique numbers for this column
            while (numbers.length < 5) {
                const num = Math.floor(Math.random() * (max - min + 1)) + min;
                if (!numbers.includes(num)) {
                    numbers.push(num);
                }
            }
            
            for (let row = 0; row < 5; row++) {
                column.push({
                    number: row === 2 && col === 2 ? 'FREE' : numbers[row],
                    marked: row === 2 && col === 2 // Center square is free
                });
            }
            card.push(column);
        }
        
        return card;
    }

    startGame() {
        if (this.players.size < 2) return false;
        this.gameStarted = true;
        this.gameFinished = false;
        this.calledNumbers = [];
        this.currentNumber = null;
        this.winner = null;
        
        // Reset all player cards
        this.players.forEach(player => {
            player.card = this.generateBingoCard();
            player.hasWon = false;
        });
        
        return true;
    }

    callNumber() {
        if (!this.gameStarted || this.gameFinished) return null;
        
        // Get all possible numbers that haven't been called
        const availableNumbers = [];
        Object.entries(BINGO_RANGES).forEach(([letter, [min, max]]) => {
            for (let num = min; num <= max; num++) {
                if (!this.calledNumbers.some(called => called.number === num)) {
                    availableNumbers.push({ letter, number: num });
                }
            }
        });
        
        if (availableNumbers.length === 0) return null;
        
        const randomIndex = Math.floor(Math.random() * availableNumbers.length);
        const calledNumber = availableNumbers[randomIndex];
        
        this.calledNumbers.push(calledNumber);
        this.currentNumber = calledNumber;
        
        return calledNumber;
    }

    markNumber(playerId, row, col) {
        const player = this.players.get(playerId);
        if (!player || !this.gameStarted || this.gameFinished) return false;
        
        const cell = player.card[col][row];
        if (cell.number === 'FREE' || cell.marked) return false;
        
        // Check if this number has been called
        const wasCalled = this.calledNumbers.some(called => called.number === cell.number);
        if (!wasCalled) return false;
        
        cell.marked = true;
        
        // Check for bingo
        if (this.checkBingo(player.card)) {
            player.hasWon = true;
            this.winner = playerId;
            this.gameFinished = true;
        }
        
        return true;
    }

    checkBingo(card) {
        // Check rows
        for (let row = 0; row < 5; row++) {
            if (card.every(col => col[row].marked)) return true;
        }
        
        // Check columns
        for (let col = 0; col < 5; col++) {
            if (card[col].every(cell => cell.marked)) return true;
        }
        
        // Check diagonals
        if (card.every((col, index) => col[index].marked)) return true;
        if (card.every((col, index) => col[4 - index].marked)) return true;
        
        return false;
    }

    addMessage(playerId, message) {
        const player = this.players.get(playerId);
        if (!player) return false;
        
        const chatMessage = {
            id: uuidv4(),
            playerId,
            playerName: player.name,
            avatar: player.avatar,
            message,
            timestamp: new Date()
        };
        
        this.messages.push(chatMessage);
        
        // Keep only last 50 messages
        if (this.messages.length > 50) {
            this.messages = this.messages.slice(-50);
        }
        
        return chatMessage;
    }
}

// Routes
app.get('/', (req, res) => {
    res.render('index');
});

app.get('/game/:roomId', (req, res) => {
    const roomId = req.params.roomId;
    const game = gameRooms.get(roomId);
    
    if (!game) {
        return res.redirect('/?error=Room not found');
    }
    
    res.render('game', { roomId });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);
    
    socket.on('create-room', (playerData) => {
        const roomId = uuidv4();
        const game = new BingoGame(roomId, socket.id);
        
        if (game.addPlayer(socket.id, playerData)) {
            gameRooms.set(roomId, game);
            socket.join(roomId);
            socket.roomId = roomId;
            
            socket.emit('room-created', { roomId, game: getGameState(game, socket.id) });
        } else {
            socket.emit('error', 'Failed to create room');
        }
    });
    
    socket.on('join-room', ({ roomId, playerData }) => {
        const game = gameRooms.get(roomId);
        
        if (!game) {
            socket.emit('error', 'Room not found');
            return;
        }
        
        if (game.gameStarted) {
            socket.emit('error', 'Game already in progress');
            return;
        }
        
        if (game.addPlayer(socket.id, playerData)) {
            socket.join(roomId);
            socket.roomId = roomId;
            
            const gameState = getGameState(game, socket.id);
            socket.emit('room-joined', { roomId, game: gameState });
            socket.to(roomId).emit('player-joined', {
                player: game.players.get(socket.id),
                game: gameState
            });
        } else {
            socket.emit('error', 'Room is full');
        }
    });
    
    socket.on('find-random-game', (playerData) => {
        // Add to waiting list
        waitingPlayers.push({ socketId: socket.id, playerData });
        
        // Try to match with other waiting players
        if (waitingPlayers.length >= 2) {
            const roomId = uuidv4();
            const game = new BingoGame(roomId, waitingPlayers[0].socketId);
            
            // Add first two players
            const player1 = waitingPlayers.shift();
            const player2 = waitingPlayers.shift();
            
            game.addPlayer(player1.socketId, player1.playerData);
            game.addPlayer(player2.socketId, player2.playerData);
            
            gameRooms.set(roomId, game);
            
            // Join both players to room
            io.sockets.sockets.get(player1.socketId)?.join(roomId);
            io.sockets.sockets.get(player2.socketId)?.join(roomId);
            
            if (io.sockets.sockets.get(player1.socketId)) {
                io.sockets.sockets.get(player1.socketId).roomId = roomId;
            }
            if (io.sockets.sockets.get(player2.socketId)) {
                io.sockets.sockets.get(player2.socketId).roomId = roomId;
            }
            
            const gameState = getGameState(game);
            io.to(roomId).emit('random-game-found', { roomId, game: gameState });
        } else {
            socket.emit('waiting-for-players');
        }
    });
    
    socket.on('start-game', () => {
        const game = gameRooms.get(socket.roomId);
        if (!game || game.hostId !== socket.id) return;
        
        if (game.startGame()) {
            io.to(socket.roomId).emit('game-started', getGameState(game));
        }
    });
    
    socket.on('call-number', () => {
        const game = gameRooms.get(socket.roomId);
        if (!game || game.hostId !== socket.id) return;
        
        const calledNumber = game.callNumber();
        if (calledNumber) {
            io.to(socket.roomId).emit('number-called', {
                number: calledNumber,
                game: getGameState(game)
            });
        }
    });
    
    socket.on('mark-number', ({ row, col }) => {
        const game = gameRooms.get(socket.roomId);
        if (!game) return;
        
        if (game.markNumber(socket.id, row, col)) {
            const gameState = getGameState(game);
            socket.emit('number-marked', gameState);
            
            if (game.gameFinished) {
                io.to(socket.roomId).emit('game-finished', {
                    winner: game.players.get(game.winner),
                    game: gameState
                });
            }
        }
    });
    
    socket.on('send-message', (message) => {
        const game = gameRooms.get(socket.roomId);
        if (!game) return;
        
        const chatMessage = game.addMessage(socket.id, message);
        if (chatMessage) {
            io.to(socket.roomId).emit('new-message', chatMessage);
        }
    });
    
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
        
        // Remove from waiting list
        const waitingIndex = waitingPlayers.findIndex(p => p.socketId === socket.id);
        if (waitingIndex !== -1) {
            waitingPlayers.splice(waitingIndex, 1);
        }
        
        // Handle game room cleanup
        if (socket.roomId) {
            const game = gameRooms.get(socket.roomId);
            if (game) {
                const shouldDelete = game.removePlayer(socket.id);
                
                if (shouldDelete) {
                    gameRooms.delete(socket.roomId);
                } else {
                    socket.to(socket.roomId).emit('player-left', {
                        playerId: socket.id,
                        game: getGameState(game)
                    });
                }
            }
        }
    });
});

function getGameState(game, playerId = null) {
    return {
        roomId: game.roomId,
        hostId: game.hostId,
        players: Array.from(game.players.values()).map(player => ({
            ...player,
            card: playerId === player.id ? player.card : undefined // Only send card to owner
        })),
        gameStarted: game.gameStarted,
        gameFinished: game.gameFinished,
        calledNumbers: game.calledNumbers,
        currentNumber: game.currentNumber,
        messages: game.messages,
        winner: game.winner,
        maxPlayers: game.maxPlayers
    };
}

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
});

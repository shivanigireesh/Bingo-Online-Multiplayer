# Bingo Online - Multiplayer Web Game

A real-time multiplayer Bingo web game built with Node.js, EJS, and Socket.IO featuring a dark animated UI, chat functionality, and multiple join methods.

## Features

- 🎮 **Real-time Multiplayer Gameplay** - Up to 4 players per room
- 💬 **Live Chat System** - Chat with other players during games
- 🎯 **Multiple Join Methods** - Host, Join via room code, or Random matchmaking
- 🔗 **Shareable Game Links** - Invite friends with room codes or direct links
- 👤 **Avatar Selection** - Choose from 6 colorful avatar options
- 🌙 **Dark Animated UI** - Beautiful dark theme with smooth animations
- 📱 **Responsive Design** - Works on desktop, tablet, and mobile devices
- 🏆 **Win Detection** - Automatic BINGO detection with celebration animations

## Technology Stack

- **Backend**: Node.js, Express.js, Socket.IO
- **Frontend**: EJS templating, Vanilla JavaScript, CSS3
- **Real-time Communication**: Socket.IO for WebSocket connections
- **Styling**: Custom CSS with dark theme and animations

## Quick Start

### Prerequisites

- Node.js (version 14 or higher)
- npm (Node Package Manager)

### Installation

1. **Clone or download this repository**
   ```bash
   git clone <repository-url>
   cd bingo-online
   ```

2. **Install dependencies**
   ```bash
   npm install express ejs socket.io uuid
   ```

3. **Start the server**
   ```bash
   node server.js
   
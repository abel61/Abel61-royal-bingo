// server.js - minimal starter server
require('dotenv').config();
const express = require('express');
const path = require('path');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from project root
app.use(express.static(path.join(__dirname, '/')));

// Basic health check
app.get('/health', (req, res) => res.send('OK'));

// Create HTTP server (so we can attach WebSocket server if needed)
const server = http.createServer(app);

// Try to load project-specific server/game logic (optional)
try {
  const game = require('./game.js'); // or './Game.js'
  if (typeof game.init === 'function') {
    game.init({ app, server, PORT });
    console.log('Loaded game.js init()');
  } else {
    console.log('game.js loaded (no init)');
  }
} catch (err) {
  console.log('No game module loaded:', err.message);
}

server.listen(PORT, () => console.log(`Server listening on ${PORT}`));
// Neon Street Soccer 3v3 — bootstrap: find the canvas, build the match,
// start the frame loop. Everything else lives in the modules this imports.

import { Game } from './game.js';

const canvas = document.getElementById('game');
const game = new Game(canvas);

// The playtest driver reads this to check the match state.
window.__game = game;

game.start();

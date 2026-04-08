import './style.css';
import { createGame } from './game/createGame.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="app-shell">
    <header class="app-shell__header">
      <div>
        <p class="app-shell__eyebrow">Portfolio-grade browser game bootstrap</p>
        <h1>Otter Xonix</h1>
      </div>
      <p class="app-shell__status">
        Milestone 2 debug build: grid movement, safe boundary travel, and active trail creation.
      </p>
    </header>

    <main class="app-shell__main">
      <div class="game-frame">
        <div
          id="game-container"
          class="game-frame__viewport"
          role="application"
          aria-label="Otter Xonix game viewport"
        ></div>
      </div>
    </main>

    <footer class="app-shell__footer">
      <span>Desktop only</span>
      <span>Keyboard controlled</span>
      <span>English UI</span>
      <span>Vanilla JavaScript + Phaser 3 + Vite</span>
    </footer>
  </div>
`;

createGame('game-container');

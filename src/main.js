import './style.css';
import { createGame } from './game/createGame.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="app-shell">
    <header class="app-shell__header">
      <div>
        <p class="app-shell__eyebrow">Retro Arcade Territory Runner</p>
        <h1>Otter Xonix</h1>
        <p class="app-shell__tagline">
          Reveal hidden river murals, outmaneuver ferrets, and keep every capture readable.
        </p>
      </div>
      <p class="app-shell__status">
        Milestone 7 build: retro visuals, cohesive overlays, and production-style presentation on top of the same gameplay loop.
      </p>
    </header>

    <main class="app-shell__main">
      <div class="app-shell__marquee" aria-hidden="true">
        <span>Desktop only</span>
        <span>Keyboard controlled</span>
        <span>English UI</span>
        <span>Vanilla JavaScript + Phaser 3 + Vite</span>
      </div>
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
      <span>5 levels</span>
      <span>75% reveal target</span>
      <span>No backend</span>
      <span>Original lightweight procedural visuals</span>
    </footer>
  </div>
`;

createGame('game-container');

import './style.css';
import { createGame } from './game/createGame.js';
import { initializeInitialLoadingOverlay } from './game/initialLoadingOverlay.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <div class="app-shell">
    <header class="app-shell__header">
      <div>
        <p class="app-shell__eyebrow">Retro Arcade Territory Runner</p>
        <h1>Otter Xonix</h1>
        <p class="app-shell__tagline">
          Cut through hidden territory, close the loop, and outmaneuver ferrets across five levels.
        </p>
      </div>
      <p class="app-shell__status">
        Current build: a five-level retro arcade run with HUD, audio, and final stabilization polish.
      </p>
    </header>

    <main class="app-shell__main">
      <div class="app-shell__marquee" aria-hidden="true">
        <span>5 levels</span>
        <span>Desktop only</span>
        <span>Keyboard controlled</span>
        <span>Vanilla JavaScript + Phaser 3 + Vite</span>
      </div>
      <div class="game-frame">
        <div class="game-frame__hud is-hidden" id="game-hud" aria-live="polite">
          <div class="game-frame__hud-lives" id="game-hud-lives" aria-label="Lives"></div>
          <div class="game-frame__hud-level" id="game-hud-level">LEVEL 1</div>
        </div>
        <div
          id="game-container"
          class="game-frame__viewport"
          role="application"
          aria-label="Otter Xonix game viewport"
        >
          <div
            class="game-frame__loading"
            id="game-loading-overlay"
            role="status"
            aria-live="polite"
            aria-label="Loading main screen"
          >
            <div class="game-frame__loading-panel">
              <p class="game-frame__loading-kicker">Booting river field</p>
              <p class="game-frame__loading-label" id="game-loading-label">LOADING MAIN SCREEN...</p>
              <div class="game-frame__loading-bar" aria-hidden="true">
                <div
                  class="game-frame__loading-bar-fill"
                  id="game-loading-progress-bar"
                  style="width: 0%;"
                ></div>
              </div>
              <p class="game-frame__loading-percent" id="game-loading-progress-text">0%</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
`;

initializeInitialLoadingOverlay();
createGame('game-container');

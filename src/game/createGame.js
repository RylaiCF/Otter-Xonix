import Phaser from 'phaser';
import { createGameConfig } from './config.js';

let gameInstance = null;

export function createGame(parentId) {
  if (gameInstance) {
    return gameInstance;
  }

  gameInstance = new Phaser.Game(createGameConfig(parentId));

  if (typeof window !== 'undefined') {
    window.__otterXonixGame = gameInstance;
  }

  return gameInstance;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (gameInstance) {
      gameInstance.destroy(true);
      gameInstance = null;
    }
  });
}

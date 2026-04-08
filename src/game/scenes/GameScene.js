import Phaser from 'phaser';
import { createDebugRenderer, renderDebugScene } from '../debugRenderer.js';
import {
  STEP_INTERVAL,
  applyKeyState,
  createInputState,
  createPlayerState,
  stepPlayer,
} from '../player.js';
import { createPlayfield, getCellState } from '../playfield.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.nextStepAt = 0;
  }

  create() {
    this.cameras.main.setBackgroundColor('#081313');

    this.playfield = createPlayfield();
    this.player = createPlayerState();
    this.inputState = createInputState();
    this.renderer = createDebugRenderer(this);
    this.nextStepAt = this.time.now + STEP_INTERVAL;

    this.registerKeyboardInput();
    renderDebugScene(this.renderer, this.playfield, this.player);
    this.updateDebugSnapshot();
  }

  update(time) {
    if (time < this.nextStepAt) {
      return;
    }

    const result = stepPlayer(this.player, this.playfield, this.inputState);

    if (result.moved || result.trailResolved) {
      renderDebugScene(this.renderer, this.playfield, this.player);
      this.updateDebugSnapshot();
    }

    this.nextStepAt = time + STEP_INTERVAL;
  }

  registerKeyboardInput() {
    this.input.keyboard.on('keydown', (event) => {
      applyKeyState(this.inputState, event.code, true);
    });

    this.input.keyboard.on('keyup', (event) => {
      applyKeyState(this.inputState, event.code, false);
    });
  }

  updateDebugSnapshot() {
    if (typeof window === 'undefined') {
      return;
    }

    window.__otterXonixDebug = {
      player: {
        x: this.player.x,
        y: this.player.y,
        currentDirection: this.player.currentDirection,
        isTrailActive: this.player.isTrailActive,
        trailLength: this.player.trailCells.length,
      },
      cellState: getCellState(this.playfield, this.player.x, this.player.y),
    };
  }
}

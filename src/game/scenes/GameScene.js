import Phaser from 'phaser';
import { createDebugRenderer, renderDebugScene } from '../debugRenderer.js';
import {
  STEP_INTERVAL,
  applyKeyState,
  createInputState,
  createPlayerState,
  resetPlayerTrail,
  stepPlayer,
} from '../player.js';
import {
  CELL_STATES,
  createPlayfield,
  getCellState,
  getRevealStats,
  setCellsState,
} from '../playfield.js';
import {
  LEVEL_REVEAL_TARGET_PERCENT,
  resolveTerritoryCapture,
} from '../territoryCapture.js';

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.nextStepAt = 0;
    this.levelComplete = false;
    this.lastCaptureSummary = null;
  }

  create() {
    this.cameras.main.setBackgroundColor('#081313');

    this.playfield = createPlayfield();
    this.player = createPlayerState();
    this.inputState = createInputState();
    this.renderer = createDebugRenderer(this);
    this.revealStats = getRevealStats(this.playfield);
    this.captureTargetPercent = LEVEL_REVEAL_TARGET_PERCENT;
    this.nextStepAt = this.time.now + STEP_INTERVAL;
    this.levelComplete = false;
    this.lastCaptureSummary = null;

    this.registerKeyboardInput();
    this.refreshDebugView();
  }

  update(time) {
    if (this.levelComplete) {
      return;
    }

    if (time < this.nextStepAt) {
      return;
    }

    const result = stepPlayer(this.player, this.playfield, this.inputState);

    if (result.trailClosed) {
      this.resolveClosedTrail(result.closedTrailCells);
    }

    if (result.moved || result.trailClosed) {
      this.refreshDebugView();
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
      captureTargetPercent: this.captureTargetPercent,
      levelComplete: this.levelComplete,
      revealStats: {
        revealedCells: this.revealStats.revealedCells,
        totalRevealableCells: this.revealStats.totalRevealableCells,
        percent: this.revealStats.percent,
      },
      lastCaptureSummary: this.lastCaptureSummary,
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

  resolveClosedTrail(closedTrailCells) {
    const captureResult = resolveTerritoryCapture(
      this.playfield,
      closedTrailCells,
      this.captureTargetPercent,
    );

    setCellsState(this.playfield, captureResult.revealedCells, CELL_STATES.REVEALED);
    resetPlayerTrail(this.player);

    this.revealStats = captureResult.revealStats;
    this.lastCaptureSummary = {
      trailCells: captureResult.revealedTrailCells.length,
      capturedCells: captureResult.capturedCells.length,
      revealedCells: captureResult.revealedCells.length,
      preservedHiddenCells: captureResult.preservedHiddenCells.length,
    };

    if (captureResult.levelComplete) {
      this.levelComplete = true;
      this.stopPlayerMotion();
    }
  }

  stopPlayerMotion() {
    this.player.currentDirection = null;
    this.player.queuedDirection = null;
    this.inputState.requestedDirection = null;
  }

  refreshDebugView() {
    renderDebugScene(this.renderer, this.playfield, this.player, {
      captureTargetPercent: this.captureTargetPercent,
      levelComplete: this.levelComplete,
      lastCaptureSummary: this.lastCaptureSummary,
      revealStats: this.revealStats,
    });
    this.updateDebugSnapshot();
  }
}

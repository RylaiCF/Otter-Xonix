import Phaser from 'phaser';
import { createDebugRenderer, renderDebugScene } from '../debugRenderer.js';
import {
  createEnemyRoster,
  findEnemyCollisions,
  getFerretPreservationSeeds,
  resetEnemies,
  stepEnemies,
} from '../enemies.js';
import {
  STEP_INTERVAL,
  applyKeyState,
  clearPlayerTrail,
  createInputState,
  createPlayerState,
  PLAYER_START,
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
    this.lives = 3;
    this.gameOver = false;
    this.levelComplete = false;
    this.lastDeathSummary = null;
    this.lastCaptureSummary = null;
    this.keyDownHandler = null;
    this.keyUpHandler = null;
  }

  create() {
    this.cameras.main.setBackgroundColor('#081313');

    this.playfield = createPlayfield();
    this.player = createPlayerState();
    this.enemies = createEnemyRoster();
    this.inputState = createInputState();
    this.renderer = createDebugRenderer(this);
    this.revealStats = getRevealStats(this.playfield);
    this.captureTargetPercent = LEVEL_REVEAL_TARGET_PERCENT;
    this.nextStepAt = this.time.now + STEP_INTERVAL;
    this.lives = 3;
    this.gameOver = false;
    this.levelComplete = false;
    this.lastDeathSummary = null;
    this.lastCaptureSummary = null;

    this.registerKeyboardInput();
    this.refreshDebugView();
  }

  update(time) {
    if (this.levelComplete || this.gameOver) {
      return;
    }

    if (time < this.nextStepAt) {
      return;
    }

    const playerStepResult = stepPlayer(this.player, this.playfield, this.inputState);

    if (playerStepResult.trailClosed) {
      this.resolveClosedTrail(playerStepResult.closedTrailCells);
    }

    if (this.levelComplete) {
      this.refreshDebugView();
      this.nextStepAt = time + STEP_INTERVAL;
      return;
    }

    const enemyStepResult = stepEnemies(this.enemies, this.playfield);
    const collisionResult = findEnemyCollisions(
      this.enemies,
      this.playfield,
      this.player,
    );

    if (collisionResult.trailHit || collisionResult.playerHit) {
      this.handleLifeLoss(collisionResult);
      this.nextStepAt = time + STEP_INTERVAL;
      return;
    }

    if (
      playerStepResult.moved ||
      playerStepResult.trailClosed ||
      enemyStepResult.moved
    ) {
      this.refreshDebugView();
    }

    this.nextStepAt = time + STEP_INTERVAL;
  }

  registerKeyboardInput() {
    this.keyDownHandler = (event) => {
      applyKeyState(this.inputState, event.code, true);
    };
    this.keyUpHandler = (event) => {
      applyKeyState(this.inputState, event.code, false);
    };

    this.input.keyboard.on('keydown', this.keyDownHandler);
    this.input.keyboard.on('keyup', this.keyUpHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard.off('keydown', this.keyDownHandler);
      this.input.keyboard.off('keyup', this.keyUpHandler);
    });
  }

  updateDebugSnapshot() {
    if (typeof window === 'undefined') {
      return;
    }

    window.__otterXonixScene = this;
    window.__otterXonixDebug = {
      captureTargetPercent: this.captureTargetPercent,
      enemies: this.enemies.map((enemy) => ({
        cellState: getCellState(this.playfield, enemy.x, enemy.y),
        id: enemy.id,
        kind: enemy.kind,
        x: enemy.x,
        y: enemy.y,
        currentDirection: enemy.currentDirection,
      })),
      gameOver: this.gameOver,
      lives: this.lives,
      lastDeathSummary: this.lastDeathSummary,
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
      {
        revealTargetPercent: this.captureTargetPercent,
        preservedHiddenSeeds: getFerretPreservationSeeds(this.enemies),
      },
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

  handleLifeLoss(collisionResult) {
    this.lives -= 1;
    clearPlayerTrail(this.playfield, this.player);
    resetEnemies(this.enemies);
    this.player.x = PLAYER_START.x;
    this.player.y = PLAYER_START.y;
    this.stopPlayerMotion();
    this.lastDeathSummary = {
      playerHitEnemies: collisionResult.playerHitEnemies,
      reason: resolveDeathReason(collisionResult),
      remainingLives: this.lives,
      trailHitEnemies: collisionResult.trailHitEnemies,
    };

    if (this.lives <= 0) {
      this.gameOver = true;
      this.scene.start('BootScene', {
        gameOver: true,
        lastDeathReason: this.lastDeathSummary.reason,
        revealPercent: this.revealStats.percent,
      });
      return;
    }

    this.refreshDebugView();
  }

  stopPlayerMotion() {
    this.player.currentDirection = null;
    this.player.queuedDirection = null;
    this.inputState.requestedDirection = null;
  }

  refreshDebugView() {
    renderDebugScene(this.renderer, this.playfield, this.player, {
      captureTargetPercent: this.captureTargetPercent,
      enemies: this.enemies,
      gameOver: this.gameOver,
      lastDeathSummary: this.lastDeathSummary,
      levelComplete: this.levelComplete,
      lastCaptureSummary: this.lastCaptureSummary,
      lives: this.lives,
      revealStats: this.revealStats,
    });
    this.updateDebugSnapshot();
  }
}

function resolveDeathReason(collisionResult) {
  if (collisionResult.trailHit && collisionResult.playerHit) {
    return 'trail hit and direct collision';
  }

  if (collisionResult.trailHit) {
    return 'trail hit';
  }

  return 'direct collision';
}

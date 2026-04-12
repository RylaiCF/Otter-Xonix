import Phaser from 'phaser';
import {
  isSoundEnabled,
  playSoundCue,
  resumeAudio,
  toggleSoundEnabled,
} from '../audioManager.js';
import {
  createBoardRenderer,
  renderBoardScene,
  renderDynamicEntities,
} from '../boardRenderer.js';
import { createHudRenderer, hideHud, renderHud } from '../hudRenderer.js';
import { updateMotion } from '../motion.js';
import { createPerfTracker, measurePerf } from '../perfTracker.js';
import {
  ENEMY_KINDS,
  createEnemyRoster,
  findEnemyCollisions,
  getFerretPreservationSeeds,
  resetEnemies,
  stepEnemies,
} from '../enemies.js';
import {
  getLevelConfig,
  getNextLevelIndex,
  getTotalLevelCount,
  LEVEL_COMPLETE_DELAY_MS,
  MAX_RUN_LIVES,
  normalizeRunState,
} from '../levels.js';
import {
  PLAYER_MOVE_INTERVAL_MS,
  clearInputState,
  clearPlayerTrail,
  createInputState,
  createPlayerState,
  PLAYER_START,
  pressDirection,
  resetPlayerTrail,
  resolveRequestedDirection,
  releaseDirection,
  snapPlayerMotion,
  stepPlayer,
} from '../player.js';
import {
  BOUNDARY_THICKNESS,
  CELL_SIZE,
  CELL_STATES,
  createPlayfield,
  getCellState,
  getRevealableCells,
  getRevealStats,
  setCellsState,
} from '../playfield.js';
import { RETRO_COLORS, ensureRetroTextures } from '../retroStyle.js';
import { getCurrentRunTimeMs } from '../runTimer.js';
import { resolveTerritoryCapture } from '../territoryCapture.js';

const GAME_OVER_FLOW_DELAY_MS = 420;
const SIMULATION_STEP_MS = 16;
const MAX_SIMULATION_STEPS_PER_FRAME = 6;
const MAX_ACCUMULATED_TIME_MS = SIMULATION_STEP_MS * MAX_SIMULATION_STEPS_PER_FRAME;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.lastFrameTimeMs = 0;
    this.simulationAccumulatorMs = 0;
    this.simulationTimeMs = 0;
    this.playerStepAccumulatorMs = 0;
    this.lives = 3;
    this.gameOver = false;
    this.levelComplete = false;
    this.lastDeathSummary = null;
    this.lastCaptureSummary = null;
    this.keyDownHandler = null;
    this.keyUpHandler = null;
    this.runState = null;
    this.activeLevel = null;
    this.backgroundImage = null;
    this.backgroundMaskGraphics = null;
    this.transitionEvent = null;
    this.transitionSummary = null;
    this.hud = null;
    this.timerStartedAtMs = 0;
    this.currentRunTimeMs = 0;
    this.frozenRunTimeMs = null;
    this.perfTracker = null;
  }

  create(data = {}) {
    this.runState = normalizeRunState(data);
    this.activeLevel = getLevelConfig(this.runState.levelIndex);

    ensureRetroTextures(this);
    this.cameras.main.setBackgroundColor(RETRO_COLORS.background);

    this.playfield = createPlayfield();
    this.player = createPlayerState();
    this.enemies = createEnemyRoster(this.activeLevel);
    this.inputState = createInputState();
    this.perfTracker = createPerfTracker();
    this.timerStartedAtMs = getNowMs();
    this.currentRunTimeMs = this.runState.elapsedTimeMs;
    this.createBackgroundImage();
    this.renderer = createBoardRenderer(this, this.perfTracker);
    this.hud = createHudRenderer();
    this.revealStats = getRevealStats(this.playfield);
    this.captureTargetPercent = this.activeLevel.revealTargetPercent;
    this.lives = this.runState.lives;
    this.gameOver = false;
    this.levelComplete = false;
    this.lastDeathSummary = null;
    this.lastCaptureSummary = null;
    this.transitionSummary = null;
    this.frozenRunTimeMs = null;
    this.clearPendingTransition();
    this.resetSimulationClock(this.time.now);

    this.registerKeyboardInput();
    this.snapAllEntityMotion(this.simulationTimeMs);
    this.refreshBoardView();
    this.refreshDynamicEntityView();
    this.refreshHudView();

    if (isFreshRunState(this.runState)) {
      playSoundCue(this.game, 'gameStart');
    }
  }

  update(time) {
    const frameDeltaMs = getFrameDeltaMs(time, this.lastFrameTimeMs);
    const perfFrameStartMs = this.perfTracker?.now();
    let executedSteps = 0;
    let simulationWasCapped = false;

    this.perfTracker?.startFrame(perfFrameStartMs);
    this.syncRunTimer();
    this.refreshHudView();

    if (!this.levelComplete && !this.gameOver) {
      let shouldPauseSimulation = false;
      const immediateStartResult = this.tryStartPlayerMoveImmediately(this.simulationTimeMs);

      if (immediateStartResult.performed) {
        shouldPauseSimulation = immediateStartResult.shouldPauseSimulation;
      }

      this.simulationAccumulatorMs = Math.min(
        this.simulationAccumulatorMs + frameDeltaMs,
        MAX_ACCUMULATED_TIME_MS,
      );
      this.lastFrameTimeMs = time;

      measurePerf(this.perfTracker, 'simulation', () => {
        while (
          this.simulationAccumulatorMs >= SIMULATION_STEP_MS &&
          !this.levelComplete &&
          !this.gameOver &&
          !shouldPauseSimulation &&
          executedSteps < MAX_SIMULATION_STEPS_PER_FRAME
        ) {
          this.simulationAccumulatorMs -= SIMULATION_STEP_MS;
          this.simulationTimeMs += SIMULATION_STEP_MS;
          shouldPauseSimulation = this.advanceSimulationStep(
            SIMULATION_STEP_MS,
            this.simulationTimeMs,
          );
          executedSteps += 1;
        }
      });
      simulationWasCapped =
        executedSteps >= MAX_SIMULATION_STEPS_PER_FRAME &&
        this.simulationAccumulatorMs >= SIMULATION_STEP_MS &&
        !this.levelComplete &&
        !this.gameOver &&
        !shouldPauseSimulation;
    } else {
      this.lastFrameTimeMs = time;
      this.simulationAccumulatorMs = 0;
      this.simulationTimeMs = time;
      this.perfTracker?.recordDuration('simulation', 0);
    }

    this.perfTracker?.recordStepMetrics(executedSteps, simulationWasCapped);
    this.updateEntityRenderState(this.simulationTimeMs + this.simulationAccumulatorMs);
    this.refreshDynamicEntityView();
    this.perfTracker?.finishFrame(this.perfTracker.now(), {
      enemyCount: this.enemies.length,
      executedSteps,
      frameDeltaMs,
      gameOver: this.gameOver,
      levelComplete: this.levelComplete,
      levelIndex: this.activeLevel.index,
      simulationAccumulatorMs: this.simulationAccumulatorMs,
      trailLength: this.player.trailCells.length,
    });
  }

  registerKeyboardInput() {
    this.keyDownHandler = (event) => {
      if (isHandledGameplayKey(event.code)) {
        event.preventDefault();
      }

      if (event.code === 'KeyM') {
        if (event.repeat) {
          return;
        }

        resumeAudio(this.game);

        if (toggleSoundEnabled(this.game)) {
          playSoundCue(this.game, 'menuSelect');
        }

        this.refreshHudView();
        return;
      }

      const directionName = pressDirection(this.inputState, event.code);

      if (directionName) {
        resumeAudio(this.game);
      }
    };
    this.keyUpHandler = (event) => {
      if (isMovementKey(event.code)) {
        event.preventDefault();
      }

      releaseDirection(this.inputState, event.code);
    };

    this.input.keyboard.on('keydown', this.keyDownHandler);
    this.input.keyboard.on('keyup', this.keyUpHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard.off('keydown', this.keyDownHandler);
      this.input.keyboard.off('keyup', this.keyUpHandler);
      if (this.backgroundMaskGraphics) {
        this.backgroundMaskGraphics.destroy();
        this.backgroundMaskGraphics = null;
      }
      clearInputState(this.inputState);
      hideHud(this.hud);
      this.clearPendingTransition();
      this.perfTracker?.detach();
      this.perfTracker = null;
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
        renderX: enemy.renderX,
        renderY: enemy.renderY,
        speed: enemy.speed,
        x: enemy.x,
        y: enemy.y,
        currentDirection: enemy.currentDirection,
      })),
      gameOver: this.gameOver,
      level: {
        id: this.activeLevel.id,
        index: this.activeLevel.index,
        label: this.activeLevel.label,
        total: getTotalLevelCount(),
      },
      lives: this.lives,
      lastDeathSummary: this.lastDeathSummary,
      levelComplete: this.levelComplete,
      soundEnabled: isSoundEnabled(this.game),
      totalTimeMs: this.currentRunTimeMs,
      revealStats: {
        revealedCells: this.revealStats.revealedCells,
        totalRevealableCells: this.revealStats.totalRevealableCells,
        percent: this.revealStats.percent,
      },
      lastCaptureSummary: this.lastCaptureSummary,
      player: {
        x: this.player.x,
        y: this.player.y,
        renderX: this.player.renderX,
        renderY: this.player.renderY,
        currentDirection: this.player.currentDirection,
        isTrailActive: this.player.isTrailActive,
        trailLength: this.player.trailCells.length,
      },
      input: {
        heldDirectionOrder: [...this.inputState.heldDirectionOrder],
        latestHeldDirection: this.inputState.latestHeldDirection,
        fallbackHeldDirection: this.inputState.fallbackHeldDirection,
        latchedDirection: this.inputState.latchedDirection,
        requestedDirection: resolveRequestedDirection(this.inputState),
      },
      cellState: getCellState(this.playfield, this.player.x, this.player.y),
    };
  }

  resolveClosedTrail(closedTrailCells, captureTimeMs = this.simulationTimeMs) {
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
    this.stopPlayerMotion(captureTimeMs);

    this.revealStats = captureResult.revealStats;
    this.lastCaptureSummary = {
      trailCells: captureResult.revealedTrailCells.length,
      capturedCells: captureResult.capturedCells.length,
      fillSuppressed: captureResult.fillSuppressed,
      revealedCells: captureResult.revealedCells.length,
      preservedHiddenCells: captureResult.preservedHiddenCells.length,
    };

    if (captureResult.capturedCells.length > 0) {
      playSoundCue(this.game, 'captureSuccess');
    }

    if (captureResult.levelComplete) {
      const freezeTimeMs = captureTimeMs;
      const fullyRevealedCells = getRevealableCells(this.playfield);

      setCellsState(this.playfield, fullyRevealedCells, CELL_STATES.REVEALED);
      this.revealStats = getRevealStats(this.playfield);
      this.lastCaptureSummary.revealedCells = this.revealStats.revealedCells;

      this.levelComplete = true;
      this.snapAllEntityMotion(freezeTimeMs);
      playSoundCue(this.game, 'levelComplete');
      this.scheduleLevelTransition();
    }

    this.refreshHudView();
  }

  handleLifeLoss(collisionResult) {
    const resetTimeMs = this.time.now;

    this.lives -= 1;
    clearPlayerTrail(this.playfield, this.player);
    resetEnemies(this.enemies, this.playfield, resetTimeMs, {
      filter: (enemy) => enemy.kind === ENEMY_KINDS.CHICKEN,
    });
    this.player.x = PLAYER_START.x;
    this.player.y = PLAYER_START.y;
    this.resetSimulationClock(resetTimeMs);
    this.stopPlayerMotion(resetTimeMs);
    this.snapAllEntityMotion(resetTimeMs);
    this.lastDeathSummary = {
      playerHitEnemies: collisionResult.playerHitEnemies,
      reason: resolveDeathReason(collisionResult),
      remainingLives: this.lives,
      trailHitEnemies: collisionResult.trailHitEnemies,
    };
    playSoundCue(this.game, 'lifeLost');

    if (this.lives <= 0) {
      const totalTimeMs = this.finalizeRunTimer();

      this.gameOver = true;
      this.stopPlayerMotion(resetTimeMs);
      this.snapAllEntityMotion(resetTimeMs);
      this.refreshBoardView();
      this.refreshDynamicEntityView();
      this.refreshHudView();
      this.clearPendingTransition();
      this.transitionEvent = this.time.delayedCall(GAME_OVER_FLOW_DELAY_MS, () => {
        this.scene.start('BootScene', {
          mode: 'gameOver',
          lastDeathReason: this.lastDeathSummary.reason,
          levelNumber: this.activeLevel.index + 1,
          revealPercent: this.revealStats.percent,
          totalTimeMs,
        });
      });
      return;
    }

    this.refreshBoardView();
    this.refreshDynamicEntityView();
    this.refreshHudView();
  }

  stopPlayerMotion(timeMs = this.simulationTimeMs) {
    this.player.currentDirection = null;
    this.player.queuedDirection = null;
    clearInputState(this.inputState);
    snapPlayerMotion(this.player, timeMs);
  }

  refreshBoardView() {
    this.refreshBoardViewWithOptions();
  }

  refreshBoardViewWithOptions(options = {}) {
    measurePerf(this.perfTracker, 'refreshBoardView', () => {
      this.perfTracker?.markBoardRedraw();
      renderBoardScene(this.renderer, this.playfield, this.player, {
        staticBoardDirty: options.staticBoardDirty ?? true,
        trailDirty: options.trailDirty ?? true,
        captureTargetPercent: this.captureTargetPercent,
        enemies: this.enemies,
        gameOver: this.gameOver,
        lastDeathSummary: this.lastDeathSummary,
        levelLabel: this.activeLevel.label,
        levelNumber: this.activeLevel.index + 1,
        levelComplete: this.levelComplete,
        lastCaptureSummary: this.lastCaptureSummary,
        lives: this.lives,
        revealStats: this.revealStats,
        totalLevels: getTotalLevelCount(),
        transitionSummary: this.transitionSummary,
      });
    });
    this.updateDebugSnapshot();
  }

  refreshDynamicEntityView() {
    measurePerf(this.perfTracker, 'refreshDynamicEntityView', () => {
      renderDynamicEntities(this.renderer, this.playfield, this.player, this.enemies, {
        levelComplete: this.levelComplete,
      });
    });
  }

  refreshHudView() {
    const changed = measurePerf(this.perfTracker, 'refreshHudView', () =>
      renderHud(this.hud, {
        lives: this.lives,
        levelNumber: this.activeLevel.index + 1,
      }),
    );

    if (changed) {
      this.updateDebugSnapshot();
    }
  }

  createBackgroundImage() {
    const boundaryInset = BOUNDARY_THICKNESS * CELL_SIZE;
    const innerWidth = this.scale.width - boundaryInset * 2;
    const innerHeight = this.scale.height - boundaryInset * 2;

    if (this.backgroundMaskGraphics) {
      this.backgroundMaskGraphics.destroy();
      this.backgroundMaskGraphics = null;
    }

    this.backgroundImage = this.add
      .image(this.scale.width / 2, this.scale.height / 2, this.activeLevel.backgroundKey)
      .setDepth(-2);

    fitImageToViewport(
      this.backgroundImage,
      innerWidth,
      innerHeight,
      boundaryInset + innerWidth / 2,
      boundaryInset + innerHeight / 2,
    );

    this.backgroundMaskGraphics = this.make.graphics({ add: false });
    this.backgroundMaskGraphics.fillStyle(0xffffff, 1);
    this.backgroundMaskGraphics.fillRect(
      boundaryInset,
      boundaryInset,
      innerWidth,
      innerHeight,
    );
    this.backgroundImage.setMask(this.backgroundMaskGraphics.createGeometryMask());
  }

  scheduleLevelTransition() {
    const nextLevelIndex = getNextLevelIndex(this.runState.levelIndex);
    const nextLives = Math.min(this.lives + 1, MAX_RUN_LIVES);
    const totalTimeMs = this.freezeRunTimer();

    this.transitionSummary = {
      bonusAwarded: nextLives > this.lives,
      isFinal: nextLevelIndex === null,
      nextLevelIndex,
      nextLevelNumber: nextLevelIndex === null ? null : nextLevelIndex + 1,
      nextLives,
    };
    this.refreshBoardView();

    this.transitionEvent = this.time.delayedCall(LEVEL_COMPLETE_DELAY_MS, () => {
      const completedLevels = this.runState.completedLevels + 1;

      if (nextLevelIndex === null) {
        this.scene.start('BootScene', {
          mode: 'victory',
          livesRemaining: nextLives,
          revealPercent: this.revealStats.percent,
          totalTimeMs,
        });
        return;
      }

      this.scene.start('GameScene', {
        completedLevels,
        elapsedTimeMs: totalTimeMs,
        levelIndex: nextLevelIndex,
        lives: nextLives,
      });
    });
  }

  clearPendingTransition() {
    if (this.transitionEvent) {
      this.transitionEvent.remove(false);
      this.transitionEvent = null;
    }
  }

  syncRunTimer(nowMs = getNowMs()) {
    if (Number.isFinite(this.frozenRunTimeMs)) {
      this.currentRunTimeMs = this.frozenRunTimeMs;
      return this.currentRunTimeMs;
    }

    this.currentRunTimeMs = getCurrentRunTimeMs(
      this.runState.elapsedTimeMs,
      this.timerStartedAtMs,
      nowMs,
    );

    return this.currentRunTimeMs;
  }

  freezeRunTimer(nowMs = getNowMs()) {
    const totalTimeMs = this.syncRunTimer(nowMs);

    this.frozenRunTimeMs = totalTimeMs;
    this.runState.elapsedTimeMs = totalTimeMs;

    return totalTimeMs;
  }

  finalizeRunTimer(nowMs = getNowMs()) {
    const totalTimeMs = Number.isFinite(this.frozenRunTimeMs)
      ? this.frozenRunTimeMs
      : this.syncRunTimer(nowMs);

    this.runState.elapsedTimeMs = totalTimeMs;
    this.timerStartedAtMs = nowMs;

    return totalTimeMs;
  }

  advanceSimulationStep(stepDeltaMs, simulationTimeMs) {
    let playerStepResult = {
      moved: false,
      trailUpdated: false,
      trailClosed: false,
      closedTrailCells: [],
      selfCollision: false,
    };

    this.playerStepAccumulatorMs += stepDeltaMs;

    if (this.playerStepAccumulatorMs >= PLAYER_MOVE_INTERVAL_MS) {
      this.playerStepAccumulatorMs -= PLAYER_MOVE_INTERVAL_MS;
      playerStepResult = stepPlayer(
        this.player,
        this.playfield,
        this.inputState,
        simulationTimeMs - this.playerStepAccumulatorMs,
        PLAYER_MOVE_INTERVAL_MS,
      );
    }

    if (this.processPlayerStepConsequences(playerStepResult, simulationTimeMs)) {
      return true;
    }

    const enemyStepResult = stepEnemies(
      this.enemies,
      this.playfield,
      stepDeltaMs,
      simulationTimeMs,
    );
    const collisionResult = findEnemyCollisions(
      this.enemies,
      this.playfield,
      this.player,
    );

    if (collisionResult.trailHit || collisionResult.playerHit) {
      this.handleLifeLoss(collisionResult);
      return true;
    }

    this.refreshBoardForStep(playerStepResult, enemyStepResult);

    return false;
  }

  updateEntityRenderState(timeMs) {
    measurePerf(this.perfTracker, 'interpolation', () => {
      updateMotion(this.player, timeMs);
      this.enemies.forEach((enemy) => {
        updateMotion(enemy, timeMs);
      });
    });
  }

  snapAllEntityMotion(timeMs = this.simulationTimeMs) {
    snapPlayerMotion(this.player, timeMs);
    this.enemies.forEach((enemy) => {
      enemy.previousX = enemy.x;
      enemy.previousY = enemy.y;
      enemy.renderX = enemy.x;
      enemy.renderY = enemy.y;
      enemy.motionFromX = enemy.x;
      enemy.motionFromY = enemy.y;
      enemy.motionStartTimeMs = timeMs;
      enemy.motionDurationMs = 0;
      enemy.isInMotion = false;
    });
  }

  resetSimulationClock(referenceTimeMs) {
    this.lastFrameTimeMs = referenceTimeMs;
    this.simulationAccumulatorMs = 0;
    this.simulationTimeMs = referenceTimeMs;
    this.playerStepAccumulatorMs = 0;
  }

  tryStartPlayerMoveImmediately(simulationTimeMs = this.simulationTimeMs) {
    if (
      this.gameOver ||
      this.levelComplete ||
      this.player.isInMotion ||
      this.player.currentDirection ||
      this.playerStepAccumulatorMs > 0 ||
      !resolveRequestedDirection(this.inputState)
    ) {
      return {
        performed: false,
        shouldPauseSimulation: false,
      };
    }

    const playerStepResult = stepPlayer(
      this.player,
      this.playfield,
      this.inputState,
      simulationTimeMs,
      PLAYER_MOVE_INTERVAL_MS,
    );

    if (!playerStepResult.moved && !playerStepResult.selfCollision) {
      return {
        performed: false,
        shouldPauseSimulation: false,
      };
    }

    if (this.processPlayerStepConsequences(playerStepResult, simulationTimeMs)) {
      return {
        performed: true,
        shouldPauseSimulation: true,
      };
    }

    this.refreshBoardForStep(playerStepResult, { moved: false });

    return {
      performed: true,
      shouldPauseSimulation: false,
    };
  }

  processPlayerStepConsequences(playerStepResult, simulationTimeMs) {
    if (playerStepResult.selfCollision) {
      this.handleLifeLoss({
        playerHit: false,
        playerHitEnemies: [],
        selfCollision: true,
        trailHit: false,
        trailHitEnemies: [],
      });
      return true;
    }

    const preEnemyStepCollision = findEnemyCollisions(
      this.enemies,
      this.playfield,
      this.player,
    );

    if (preEnemyStepCollision.trailHit || preEnemyStepCollision.playerHit) {
      this.handleLifeLoss(preEnemyStepCollision);
      return true;
    }

    if (playerStepResult.trailClosed) {
      this.resolveClosedTrail(
        playerStepResult.closedTrailCells,
        simulationTimeMs - this.playerStepAccumulatorMs,
      );
    }

    if (this.levelComplete) {
      this.refreshBoardView();
      return true;
    }

    return false;
  }

  refreshBoardForStep(playerStepResult, enemyStepResult) {
    if (playerStepResult.trailClosed) {
      this.refreshBoardView();
      return;
    }

    if (playerStepResult.trailUpdated) {
      this.refreshBoardViewWithOptions({
        staticBoardDirty: false,
        trailDirty: true,
      });
      return;
    }

    if (enemyStepResult.moved) {
      this.updateDebugSnapshot();
    }
  }
}

function resolveDeathReason(collisionResult) {
  if (collisionResult.selfCollision) {
    return 'self collision';
  }

  if (collisionResult.trailHit && collisionResult.playerHit) {
    return 'trail hit and direct collision';
  }

  if (collisionResult.trailHit) {
    return 'trail hit';
  }

  return 'direct collision';
}

function fitImageToViewport(
  image,
  viewportWidth,
  viewportHeight,
  centerX = viewportWidth / 2,
  centerY = viewportHeight / 2,
) {
  const sourceImage = image.texture.getSourceImage();

  if (!sourceImage?.width || !sourceImage?.height) {
    image.setDisplaySize(viewportWidth, viewportHeight);
    image.setPosition(centerX, centerY);
    return;
  }

  // Keep the field fully covered and let any cropping happen at runtime, not in the source asset.
  const scale = Math.max(
    viewportWidth / sourceImage.width,
    viewportHeight / sourceImage.height,
  );

  image.setScale(scale);
  image.setPosition(centerX, centerY);
}

function getNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }

  return Date.now();
}

function isFreshRunState(runState) {
  return (
    runState.levelIndex === 0 &&
    runState.completedLevels === 0 &&
    runState.elapsedTimeMs === 0
  );
}

function isHandledGameplayKey(code) {
  return code === 'KeyM' || isMovementKey(code);
}

function isMovementKey(code) {
  return (
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'KeyW' ||
    code === 'KeyA' ||
    code === 'KeyS' ||
    code === 'KeyD'
  );
}

function getFrameDeltaMs(currentTimeMs, previousTimeMs) {
  if (!Number.isFinite(previousTimeMs)) {
    return 0;
  }

  return Math.max(0, currentTimeMs - previousTimeMs);
}

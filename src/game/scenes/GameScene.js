import Phaser from 'phaser';
import {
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
  getTotalLevelCount,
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
  CELL_STATES,
  createPlayfield,
  getRevealableCells,
  getRevealStats,
  setCellsState,
} from '../playfield.js';
import { RETRO_COLORS, ensureRetroTextures } from '../retroStyle.js';
import { resolveTerritoryCapture } from '../territoryCapture.js';
import { createLevelBackground, destroyLevelBackground } from './gameSceneBackground.js';
import {
  cleanupGameSceneDebugSnapshot,
  updateGameSceneDebugSnapshot,
} from './gameSceneDebug.js';
import {
  resolveDeathReason,
  scheduleGameOverReturn,
  scheduleLevelTransitionForScene,
} from './gameSceneProgression.js';
import {
  finalizeGameSceneRunTimer,
  freezeGameSceneRunTimer,
  getFrameDeltaMs,
  getNowMs,
  isFreshRunState,
  resetGameSceneSimulationClock,
  syncGameSceneRunTimer,
} from './gameSceneRuntime.js';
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
    createLevelBackground(this);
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
    resetGameSceneSimulationClock(this, this.time.now);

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
    syncGameSceneRunTimer(this);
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
      destroyLevelBackground(this);
      clearInputState(this.inputState);
      hideHud(this.hud);
      this.clearPendingTransition();
      cleanupGameSceneDebugSnapshot();
      this.perfTracker?.detach();
      this.perfTracker = null;
    });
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
      scheduleLevelTransitionForScene(
        this,
        freezeGameSceneRunTimer(this, freezeTimeMs),
      );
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
    resetGameSceneSimulationClock(this, resetTimeMs);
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
      const totalTimeMs = finalizeGameSceneRunTimer(this);

      this.gameOver = true;
      this.stopPlayerMotion(resetTimeMs);
      this.snapAllEntityMotion(resetTimeMs);
      this.refreshBoardView();
      this.refreshDynamicEntityView();
      this.refreshHudView();
      scheduleGameOverReturn(this, totalTimeMs);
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
    updateGameSceneDebugSnapshot(this);
  }

  refreshDynamicEntityView() {
    measurePerf(this.perfTracker, 'refreshDynamicEntityView', () => {
      renderDynamicEntities(this.renderer, this.playfield, this.player, this.enemies, {
        levelComplete: this.levelComplete,
      });
    });
    updateGameSceneDebugSnapshot(this);
  }

  refreshHudView() {
    const changed = measurePerf(this.perfTracker, 'refreshHudView', () =>
      renderHud(this.hud, {
        lives: this.lives,
        levelNumber: this.activeLevel.index + 1,
      }),
    );

    if (changed) {
      updateGameSceneDebugSnapshot(this);
    }
  }

  clearPendingTransition() {
    if (this.transitionEvent) {
      this.transitionEvent.remove(false);
      this.transitionEvent = null;
    }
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
      updateGameSceneDebugSnapshot(this);
    }
  }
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

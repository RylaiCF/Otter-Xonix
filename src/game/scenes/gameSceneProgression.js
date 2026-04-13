import {
  getNextLevelIndex,
  LEVEL_COMPLETE_DELAY_MS,
  MAX_RUN_LIVES,
} from '../levels.js';

export const GAME_OVER_FLOW_DELAY_MS = 420;

export function resolveDeathReason(collisionResult) {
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

export function scheduleGameOverReturn(scene, totalTimeMs) {
  scene.clearPendingTransition();
  scene.transitionEvent = scene.time.delayedCall(GAME_OVER_FLOW_DELAY_MS, () => {
    scene.scene.start('BootScene', {
      mode: 'gameOver',
      lastDeathReason: scene.lastDeathSummary.reason,
      levelNumber: scene.activeLevel.index + 1,
      revealPercent: scene.revealStats.percent,
      totalTimeMs,
    });
  });
}

export function scheduleLevelTransitionForScene(scene, totalTimeMs) {
  const nextLevelIndex = getNextLevelIndex(scene.runState.levelIndex);
  const nextLives = Math.min(scene.lives + 1, MAX_RUN_LIVES);

  scene.transitionSummary = {
    bonusAwarded: nextLives > scene.lives,
    isFinal: nextLevelIndex === null,
    nextLevelIndex,
    nextLevelNumber: nextLevelIndex === null ? null : nextLevelIndex + 1,
    nextLives,
  };
  scene.refreshBoardView();

  scene.transitionEvent = scene.time.delayedCall(LEVEL_COMPLETE_DELAY_MS, () => {
    const completedLevels = scene.runState.completedLevels + 1;

    if (nextLevelIndex === null) {
      scene.scene.start('BootScene', {
        mode: 'victory',
        livesRemaining: nextLives,
        revealPercent: scene.revealStats.percent,
        totalTimeMs,
      });
      return;
    }

    scene.scene.start('GameScene', {
      completedLevels,
      elapsedTimeMs: totalTimeMs,
      levelIndex: nextLevelIndex,
      lives: nextLives,
    });
  });
}

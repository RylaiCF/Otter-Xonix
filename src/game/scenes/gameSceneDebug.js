import { isSoundEnabled } from '../audioManager.js';
import { getTotalLevelCount } from '../levels.js';
import { resolveRequestedDirection } from '../player.js';
import { getCellState } from '../playfield.js';

export function updateGameSceneDebugSnapshot(scene) {
  if (typeof window === 'undefined') {
    return;
  }

  window.__otterXonixScene = scene;
  window.__otterXonixDebug = {
    captureTargetPercent: scene.captureTargetPercent,
    enemies: scene.enemies.map((enemy) => ({
      cellState: getCellState(scene.playfield, enemy.x, enemy.y),
      id: enemy.id,
      kind: enemy.kind,
      renderX: enemy.renderX,
      renderY: enemy.renderY,
      speed: enemy.speed,
      x: enemy.x,
      y: enemy.y,
      currentDirection: enemy.currentDirection,
    })),
    gameOver: scene.gameOver,
    level: {
      id: scene.activeLevel.id,
      index: scene.activeLevel.index,
      label: scene.activeLevel.label,
      total: getTotalLevelCount(),
    },
    lives: scene.lives,
    lastDeathSummary: scene.lastDeathSummary,
    levelComplete: scene.levelComplete,
    soundEnabled: isSoundEnabled(scene.game),
    totalTimeMs: scene.currentRunTimeMs,
    revealStats: {
      revealedCells: scene.revealStats.revealedCells,
      totalRevealableCells: scene.revealStats.totalRevealableCells,
      percent: scene.revealStats.percent,
    },
    lastCaptureSummary: scene.lastCaptureSummary,
    player: {
      x: scene.player.x,
      y: scene.player.y,
      renderX: scene.player.renderX,
      renderY: scene.player.renderY,
      currentDirection: scene.player.currentDirection,
      isTrailActive: scene.player.isTrailActive,
      trailLength: scene.player.trailCells.length,
    },
    input: {
      heldDirectionOrder: [...scene.inputState.heldDirectionOrder],
      latestHeldDirection: scene.inputState.latestHeldDirection,
      fallbackHeldDirection: scene.inputState.fallbackHeldDirection,
      latchedDirection: scene.inputState.latchedDirection,
      requestedDirection: resolveRequestedDirection(scene.inputState),
    },
    cellState: getCellState(scene.playfield, scene.player.x, scene.player.y),
  };
}

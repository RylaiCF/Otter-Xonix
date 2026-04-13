import { getCurrentRunTimeMs } from '../runTimer.js';

export function getNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }

  return Date.now();
}

export function getFrameDeltaMs(currentTimeMs, previousTimeMs) {
  if (!Number.isFinite(previousTimeMs)) {
    return 0;
  }

  return Math.max(0, currentTimeMs - previousTimeMs);
}

export function isFreshRunState(runState) {
  return (
    runState.levelIndex === 0 &&
    runState.completedLevels === 0 &&
    runState.elapsedTimeMs === 0
  );
}

export function syncGameSceneRunTimer(scene, nowMs = getNowMs()) {
  if (Number.isFinite(scene.frozenRunTimeMs)) {
    scene.currentRunTimeMs = scene.frozenRunTimeMs;
    return scene.currentRunTimeMs;
  }

  scene.currentRunTimeMs = getCurrentRunTimeMs(
    scene.runState.elapsedTimeMs,
    scene.timerStartedAtMs,
    nowMs,
  );

  return scene.currentRunTimeMs;
}

export function freezeGameSceneRunTimer(scene, nowMs = getNowMs()) {
  const totalTimeMs = syncGameSceneRunTimer(scene, nowMs);

  scene.frozenRunTimeMs = totalTimeMs;
  scene.runState.elapsedTimeMs = totalTimeMs;

  return totalTimeMs;
}

export function finalizeGameSceneRunTimer(scene, nowMs = getNowMs()) {
  const totalTimeMs = Number.isFinite(scene.frozenRunTimeMs)
    ? scene.frozenRunTimeMs
    : syncGameSceneRunTimer(scene, nowMs);

  scene.runState.elapsedTimeMs = totalTimeMs;
  scene.timerStartedAtMs = nowMs;

  return totalTimeMs;
}

export function resetGameSceneSimulationClock(scene, referenceTimeMs) {
  scene.lastFrameTimeMs = referenceTimeMs;
  scene.simulationAccumulatorMs = 0;
  scene.simulationTimeMs = referenceTimeMs;
  scene.playerStepAccumulatorMs = 0;
}

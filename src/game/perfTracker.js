const PERF_WINDOW_SIZE = 120;
const BOARD_REDRAW_WINDOW_SIZE = 256;
const SNAPSHOT_INTERVAL_MS = 250;

const PERF_SECTION_KEYS = [
  'frame',
  'simulation',
  'steps',
  'refreshBoardView',
  'renderBoard',
  'renderBoardClear',
  'renderBoardHidden',
  'renderBoardTrail',
  'renderBoardBoundary',
  'interpolation',
  'refreshDynamicEntityView',
  'dynamicEntities',
  'renderTrailHeadOverlay',
  'updateEnemySprites',
  'updatePlayerSprite',
  'refreshHudView',
];

let perfTrackerId = 0;

export function createPerfTracker(options = {}) {
  const enabled = options.enabled ?? Boolean(import.meta.env?.DEV);

  if (!enabled || typeof window === 'undefined') {
    return null;
  }

  return new PerfTracker();
}

export function measurePerf(perfTracker, sectionName, callback) {
  if (!perfTracker) {
    return callback();
  }

  const startedAtMs = perfTracker.now();

  try {
    return callback();
  } finally {
    perfTracker.recordDuration(sectionName, perfTracker.now() - startedAtMs);
  }
}

class PerfTracker {
  constructor() {
    this.id = `perf-${perfTrackerId += 1}`;
    this.seriesByKey = Object.fromEntries(
      PERF_SECTION_KEYS.map((key) => [key, createSeries()]),
    );
    this.frameStartTimeMs = NaN;
    this.lastPublishedAtMs = 0;
    this.stepsCappedCount = 0;
    this.lastSteps = 0;
    this.boardRedrawTimestamps = new Float64Array(BOARD_REDRAW_WINDOW_SIZE);
    this.boardRedrawIndex = 0;
    this.boardRedrawCount = 0;
    this.currentFrameBoardRedraws = 0;
    this.lastBoardRedrawsThisFrame = 0;
    this.lastBoardRedrawsLastSecond = 0;
    this.lastFrameDeltaMs = 0;
    this.lastSimulationAccumulatorMs = 0;
    this.lastEnemyCount = 0;
    this.lastTrailLength = 0;
    this.lastLevelIndex = 0;
    this.lastGameOver = false;
    this.lastLevelComplete = false;
  }

  now() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }

    return Date.now();
  }

  startFrame(nowMs = this.now()) {
    this.frameStartTimeMs = nowMs;
    this.currentFrameBoardRedraws = 0;
  }

  finishFrame(nowMs = this.now(), frameState = {}) {
    if (Number.isFinite(this.frameStartTimeMs)) {
      this.recordDuration('frame', Math.max(0, nowMs - this.frameStartTimeMs));
    }

    this.lastFrameDeltaMs = normalizeNumber(frameState.frameDeltaMs);
    this.lastSimulationAccumulatorMs = normalizeNumber(frameState.simulationAccumulatorMs);
    this.lastEnemyCount = normalizeCount(frameState.enemyCount);
    this.lastTrailLength = normalizeCount(frameState.trailLength);
    this.lastLevelIndex = normalizeCount(frameState.levelIndex);
    this.lastSteps = normalizeCount(frameState.executedSteps);
    this.lastGameOver = Boolean(frameState.gameOver);
    this.lastLevelComplete = Boolean(frameState.levelComplete);
    this.lastBoardRedrawsThisFrame = this.currentFrameBoardRedraws;
    this.lastBoardRedrawsLastSecond = this.countRecentBoardRedraws(nowMs);

    if (nowMs - this.lastPublishedAtMs >= SNAPSHOT_INTERVAL_MS) {
      this.publishSnapshot(nowMs);
    }
  }

  recordDuration(sectionName, durationMs) {
    const series = this.seriesByKey[sectionName];

    if (!series) {
      return;
    }

    pushSeriesValue(series, normalizeNumber(durationMs));
  }

  recordStepMetrics(executedSteps, wasCapped) {
    const normalizedSteps = normalizeCount(executedSteps);

    this.lastSteps = normalizedSteps;
    pushSeriesValue(this.seriesByKey.steps, normalizedSteps);

    if (wasCapped) {
      this.stepsCappedCount += 1;
    }
  }

  markBoardRedraw(nowMs = this.now()) {
    this.currentFrameBoardRedraws += 1;
    this.boardRedrawTimestamps[this.boardRedrawIndex] = nowMs;
    this.boardRedrawIndex = (this.boardRedrawIndex + 1) % BOARD_REDRAW_WINDOW_SIZE;

    if (this.boardRedrawCount < BOARD_REDRAW_WINDOW_SIZE) {
      this.boardRedrawCount += 1;
    }
  }

  publishSnapshot(nowMs = this.now()) {
    if (typeof window === 'undefined') {
      return null;
    }

    const snapshot = this.buildSnapshot(nowMs);

    window.__otterXonixPerf = snapshot;
    this.lastPublishedAtMs = nowMs;

    return snapshot;
  }

  buildSnapshot(nowMs = this.now()) {
    return {
      ownerId: this.id,
      enabled: true,
      updatedAtMs: Math.round(nowMs),
      frame: summarizeSeries(this.seriesByKey.frame),
      simulation: summarizeSeries(this.seriesByKey.simulation),
      renderBoard: summarizeSeries(this.seriesByKey.renderBoard),
      refreshBoardView: summarizeSeries(this.seriesByKey.refreshBoardView),
      renderBoardClear: summarizeSeries(this.seriesByKey.renderBoardClear),
      renderBoardHidden: summarizeSeries(this.seriesByKey.renderBoardHidden),
      renderBoardTrail: summarizeSeries(this.seriesByKey.renderBoardTrail),
      renderBoardBoundary: summarizeSeries(this.seriesByKey.renderBoardBoundary),
      interpolation: summarizeSeries(this.seriesByKey.interpolation),
      refreshDynamicEntityView: summarizeSeries(this.seriesByKey.refreshDynamicEntityView),
      dynamicEntities: summarizeSeries(this.seriesByKey.dynamicEntities),
      renderTrailHeadOverlay: summarizeSeries(this.seriesByKey.renderTrailHeadOverlay),
      updateEnemySprites: summarizeSeries(this.seriesByKey.updateEnemySprites),
      updatePlayerSprite: summarizeSeries(this.seriesByKey.updatePlayerSprite),
      refreshHudView: summarizeSeries(this.seriesByKey.refreshHudView),
      steps: {
        last: this.lastSteps,
        max: summarizeSeries(this.seriesByKey.steps).max,
      },
      stepsCappedCount: this.stepsCappedCount,
      boardRedrawsThisFrame: this.lastBoardRedrawsThisFrame,
      boardRedrawsLastSecond: this.lastBoardRedrawsLastSecond,
      frameDeltaMs: roundMetric(this.lastFrameDeltaMs),
      simulationAccumulatorMs: roundMetric(this.lastSimulationAccumulatorMs),
      enemyCount: this.lastEnemyCount,
      trailLength: this.lastTrailLength,
      levelIndex: this.lastLevelIndex,
      gameOver: this.lastGameOver,
      levelComplete: this.lastLevelComplete,
      printSummary: () => this.printSummary(),
    };
  }

  printSummary() {
    const snapshot = this.buildSnapshot(this.now());
    const summary = {
      frame: snapshot.frame,
      simulation: snapshot.simulation,
      renderBoard: snapshot.renderBoard,
      redraws: {
        boardRedrawsLastSecond: snapshot.boardRedrawsLastSecond,
        boardRedrawsThisFrame: snapshot.boardRedrawsThisFrame,
      },
      steps: {
        last: snapshot.steps.last,
        max: snapshot.steps.max,
        stepsCappedCount: snapshot.stepsCappedCount,
      },
      scene: {
        levelIndex: snapshot.levelIndex,
        enemyCount: snapshot.enemyCount,
        trailLength: snapshot.trailLength,
        gameOver: snapshot.gameOver,
        levelComplete: snapshot.levelComplete,
      },
    };

    if (typeof console !== 'undefined' && typeof console.log === 'function') {
      console.log('Otter Xonix perf summary', summary);
    }

    return summary;
  }

  detach() {
    if (typeof window === 'undefined') {
      return;
    }

    if (window.__otterXonixPerf?.ownerId === this.id) {
      delete window.__otterXonixPerf;
    }
  }

  countRecentBoardRedraws(nowMs) {
    if (this.boardRedrawCount === 0) {
      return 0;
    }

    const cutoffMs = nowMs - 1000;
    let count = 0;

    for (let index = 0; index < this.boardRedrawCount; index += 1) {
      const timestampIndex =
        (this.boardRedrawIndex - 1 - index + BOARD_REDRAW_WINDOW_SIZE) %
        BOARD_REDRAW_WINDOW_SIZE;
      const timestampMs = this.boardRedrawTimestamps[timestampIndex];

      if (timestampMs < cutoffMs) {
        break;
      }

      count += 1;
    }

    return count;
  }
}

function createSeries() {
  return {
    values: new Float64Array(PERF_WINDOW_SIZE),
    index: 0,
    count: 0,
  };
}

function pushSeriesValue(series, value) {
  series.values[series.index] = value;
  series.index = (series.index + 1) % PERF_WINDOW_SIZE;

  if (series.count < PERF_WINDOW_SIZE) {
    series.count += 1;
  }
}

function summarizeSeries(series) {
  if (!series || series.count === 0) {
    return createEmptySummary();
  }

  let sum = 0;
  let max = 0;
  const orderedValues = [];

  for (let index = 0; index < series.count; index += 1) {
    const value = series.values[index];

    sum += value;
    max = Math.max(max, value);
    orderedValues.push(value);
  }

  orderedValues.sort((left, right) => left - right);

  const lastIndex = (series.index - 1 + PERF_WINDOW_SIZE) % PERF_WINDOW_SIZE;
  const percentileIndex = Math.min(
    orderedValues.length - 1,
    Math.max(0, Math.ceil(orderedValues.length * 0.95) - 1),
  );

  return {
    last: roundMetric(series.values[lastIndex]),
    avg: roundMetric(sum / series.count),
    max: roundMetric(max),
    p95: roundMetric(orderedValues[percentileIndex]),
  };
}

function createEmptySummary() {
  return {
    last: 0,
    avg: 0,
    max: 0,
    p95: 0,
  };
}

function normalizeCount(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.round(value));
}

function normalizeNumber(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, value);
}

function roundMetric(value) {
  return Math.round(value * 100) / 100;
}

export const STARTING_LIVES = 3;
export const MAX_RUN_LIVES = 5;
export const LEVEL_COMPLETE_DELAY_MS = 1600;

export const LEVELS = [
  {
    id: 'level-1',
    index: 0,
    label: 'Level 1',
    backgroundKey: 'level-background-1',
    backgroundImage: 'levels/otter-level-1.jpg',
    ferretCount: 1,
    chickenCount: 1,
    ferretSpeed: 0.9,
    chickenSpeed: 0.74,
    revealTargetPercent: 75,
  },
  {
    id: 'level-2',
    index: 1,
    label: 'Level 2',
    backgroundKey: 'level-background-2',
    backgroundImage: 'levels/otter-level-2.jpg',
    ferretCount: 2,
    chickenCount: 1,
    ferretSpeed: 0.93,
    chickenSpeed: 0.77,
    revealTargetPercent: 75,
  },
  {
    id: 'level-3',
    index: 2,
    label: 'Level 3',
    backgroundKey: 'level-background-3',
    backgroundImage: 'levels/otter-level-3.jpg',
    ferretCount: 2,
    chickenCount: 2,
    ferretSpeed: 0.96,
    chickenSpeed: 0.8,
    revealTargetPercent: 75,
  },
  {
    id: 'level-4',
    index: 3,
    label: 'Level 4',
    backgroundKey: 'level-background-4',
    backgroundImage: 'levels/otter-level-4.jpg',
    ferretCount: 3,
    chickenCount: 2,
    ferretSpeed: 0.98,
    chickenSpeed: 0.83,
    revealTargetPercent: 75,
  },
  {
    id: 'level-5',
    index: 4,
    label: 'Level 5',
    backgroundKey: 'level-background-5',
    backgroundImage: 'levels/otter-level-5.jpg',
    ferretCount: 3,
    chickenCount: 3,
    ferretSpeed: 1,
    chickenSpeed: 0.86,
    revealTargetPercent: 75,
  },
];

export function createFreshRunState() {
  return {
    levelIndex: 0,
    lives: STARTING_LIVES,
    completedLevels: 0,
    elapsedTimeMs: 0,
  };
}

export function getLevelConfig(levelIndex) {
  return LEVELS[levelIndex] ?? LEVELS[0];
}

export function getNextLevelIndex(levelIndex) {
  const nextIndex = levelIndex + 1;

  return nextIndex < LEVELS.length ? nextIndex : null;
}

export function getTotalLevelCount() {
  return LEVELS.length;
}

export function normalizeRunState(data = {}) {
  const levelIndex = Number.isInteger(data.levelIndex) ? data.levelIndex : 0;
  const completedLevels = Number.isInteger(data.completedLevels)
    ? data.completedLevels
    : Math.max(0, levelIndex);

  return {
    levelIndex: Math.min(Math.max(levelIndex, 0), LEVELS.length - 1),
    lives: clampLives(data.lives),
    completedLevels: Math.min(Math.max(completedLevels, 0), LEVELS.length),
    elapsedTimeMs: normalizeElapsedTime(data.elapsedTimeMs),
  };
}

function normalizeElapsedTime(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.round(value));
}

function clampLives(value) {
  if (!Number.isFinite(value)) {
    return STARTING_LIVES;
  }

  return Math.min(Math.max(Math.round(value), 1), MAX_RUN_LIVES);
}

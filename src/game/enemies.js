import { CELL_STATES, getCellState, isInsideGrid } from './playfield.js';
import { STEP_INTERVAL } from './player.js';
import { createMotionState, snapMotionToGrid, startGridMotion } from './motion.js';

export const ENEMY_KINDS = {
  FERRET: 'ferret',
  CHICKEN: 'chicken',
};

const DIRECTIONS = {
  upRight: { name: 'upRight', dx: 1, dy: -1 },
  downRight: { name: 'downRight', dx: 1, dy: 1 },
  downLeft: { name: 'downLeft', dx: -1, dy: 1 },
  upLeft: { name: 'upLeft', dx: -1, dy: -1 },
};

const DIRECTION_PRIORITY = ['upRight', 'downRight', 'downLeft', 'upLeft'];

const REVERSE_DIRECTIONS = {
  upRight: 'downLeft',
  downRight: 'upLeft',
  downLeft: 'upRight',
  upLeft: 'downRight',
};

const LEGAL_STATES_BY_KIND = {
  [ENEMY_KINDS.FERRET]: new Set([CELL_STATES.HIDDEN, CELL_STATES.ACTIVE_TRAIL]),
  [ENEMY_KINDS.CHICKEN]: new Set([CELL_STATES.REVEALED, CELL_STATES.BOUNDARY]),
};

const FERRET_SPAWNS = [
  { x: 32, y: 24, direction: 'upRight' },
  { x: 18, y: 16, direction: 'downRight' },
  { x: 45, y: 30, direction: 'upLeft' },
];

const CHICKEN_SPAWNS = [
  // Use the inner boundary lane so chickens immediately path along the widened safe frame.
  { x: 32, y: 1, direction: 'upRight' },
  { x: 62, y: 22, direction: 'downRight' },
  { x: 1, y: 26, direction: 'upLeft' },
];

export function createEnemyRoster(levelConfig) {
  const ferrets = buildEnemyGroup(
    ENEMY_KINDS.FERRET,
    levelConfig?.ferretCount ?? 0,
    levelConfig?.ferretSpeed ?? 1,
    FERRET_SPAWNS,
  );
  const chickens = buildEnemyGroup(
    ENEMY_KINDS.CHICKEN,
    levelConfig?.chickenCount ?? 0,
    levelConfig?.chickenSpeed ?? 1,
    CHICKEN_SPAWNS,
  );

  return [...ferrets, ...chickens];
}

export function resetEnemies(enemies, motionTimeMs = 0) {
  enemies.forEach((enemy) => {
    enemy.x = enemy.spawn.x;
    enemy.y = enemy.spawn.y;
    enemy.currentDirection = enemy.spawn.direction;
    enemy.directionPriority = rotateDirectionPriority(enemy.spawn.direction);
    enemy.moveAccumulatorMs = 0;
    snapMotionToGrid(enemy, motionTimeMs);
  });

  return enemies;
}

export function stepEnemies(enemies, playfield, stepDeltaMs, motionTimeMs) {
  let moved = false;

  enemies.forEach((enemy) => {
    enemy.moveAccumulatorMs += stepDeltaMs;

    while (enemy.moveAccumulatorMs >= enemy.moveIntervalMs) {
      const nextDirection = resolveEnemyDirection(enemy, playfield);

      if (!nextDirection) {
        enemy.currentDirection = null;
        enemy.moveAccumulatorMs = 0;
        break;
      }

      enemy.moveAccumulatorMs -= enemy.moveIntervalMs;

      const direction = DIRECTIONS[nextDirection];
      const eventTimeMs = motionTimeMs - enemy.moveAccumulatorMs;

      enemy.currentDirection = nextDirection;
      startGridMotion(
        enemy,
        enemy.x + direction.dx,
        enemy.y + direction.dy,
        eventTimeMs,
        enemy.moveIntervalMs,
      );
      moved = true;
    }
  });

  return { moved };
}

export function findEnemyCollisions(enemies, playfield, player) {
  const trailHitEnemies = enemies
    .filter(
      (enemy) =>
        enemy.kind === ENEMY_KINDS.FERRET &&
        getCellState(playfield, enemy.x, enemy.y) === CELL_STATES.ACTIVE_TRAIL,
    )
    .map((enemy) => enemy.id);
  const playerHitEnemies = enemies
    .filter((enemy) => enemy.x === player.x && enemy.y === player.y)
    .map((enemy) => enemy.id);

  return {
    playerHit: playerHitEnemies.length > 0,
    playerHitEnemies,
    trailHit: trailHitEnemies.length > 0,
    trailHitEnemies,
  };
}

export function getFerretPreservationSeeds(enemies) {
  return enemies
    .filter((enemy) => enemy.kind === ENEMY_KINDS.FERRET)
    .map(({ x, y }) => ({ x, y }));
}

function resolveEnemyDirection(enemy, playfield) {
  if (canEnemyMove(enemy, playfield, enemy.currentDirection)) {
    return enemy.currentDirection;
  }

  const reverseDirection = enemy.currentDirection
    ? REVERSE_DIRECTIONS[enemy.currentDirection]
    : null;
  const legalDirections = enemy.directionPriority.filter((directionName) =>
    canEnemyMove(enemy, playfield, directionName),
  );
  const nonReverseDirections = legalDirections.filter(
    (directionName) => directionName !== reverseDirection,
  );

  if (nonReverseDirections.length > 0) {
    return nonReverseDirections[0];
  }

  return legalDirections[0] ?? null;
}

function canEnemyMove(enemy, playfield, directionName) {
  if (!directionName || !DIRECTIONS[directionName]) {
    return false;
  }

  const direction = DIRECTIONS[directionName];
  const nextX = enemy.x + direction.dx;
  const nextY = enemy.y + direction.dy;

  if (!isInsideGrid(nextX, nextY)) {
    return false;
  }

  const legalStates = LEGAL_STATES_BY_KIND[enemy.kind];

  if (!legalStates.has(getCellState(playfield, nextX, nextY))) {
    return false;
  }

  const horizontalNeighbor = { x: enemy.x + direction.dx, y: enemy.y };
  const verticalNeighbor = { x: enemy.x, y: enemy.y + direction.dy };

  if (
    !isInsideGrid(horizontalNeighbor.x, horizontalNeighbor.y) ||
    !isInsideGrid(verticalNeighbor.x, verticalNeighbor.y)
  ) {
    return false;
  }

  return (
    legalStates.has(getCellState(playfield, horizontalNeighbor.x, horizontalNeighbor.y)) &&
    legalStates.has(getCellState(playfield, verticalNeighbor.x, verticalNeighbor.y))
  );
}

function rotateDirectionPriority(startDirection) {
  const startIndex = DIRECTION_PRIORITY.indexOf(startDirection);

  if (startIndex === -1) {
    return [...DIRECTION_PRIORITY];
  }

  return [
    ...DIRECTION_PRIORITY.slice(startIndex),
    ...DIRECTION_PRIORITY.slice(0, startIndex),
  ];
}

function buildEnemyGroup(kind, count, speed, spawnPresets) {
  const enemies = [];

  for (let index = 0; index < count; index += 1) {
    const spawn = spawnPresets[index % spawnPresets.length];

    enemies.push({
      id: `${kind}-${index + 1}`,
      kind,
      x: spawn.x,
      y: spawn.y,
      ...createMotionState(spawn.x, spawn.y),
      currentDirection: spawn.direction,
      directionPriority: rotateDirectionPriority(spawn.direction),
      spawn: { ...spawn },
      speed,
      moveIntervalMs: resolveEnemyMoveInterval(speed),
      moveAccumulatorMs: 0,
    });
  }

  return enemies;
}

function resolveEnemyMoveInterval(speed) {
  const normalizedSpeed = Number.isFinite(speed) && speed > 0 ? speed : 1;

  return STEP_INTERVAL / normalizedSpeed;
}

import { CELL_STATES, getCellState, isInsideGrid } from './playfield.js';

export const ENEMY_KINDS = {
  FERRET: 'ferret',
  CHICKEN: 'chicken',
};

const DIRECTIONS = {
  up: { name: 'up', dx: 0, dy: -1 },
  right: { name: 'right', dx: 1, dy: 0 },
  down: { name: 'down', dx: 0, dy: 1 },
  left: { name: 'left', dx: -1, dy: 0 },
};

const DIRECTION_PRIORITY = ['up', 'right', 'down', 'left'];

const REVERSE_DIRECTIONS = {
  up: 'down',
  right: 'left',
  down: 'up',
  left: 'right',
};

const LEGAL_STATES_BY_KIND = {
  [ENEMY_KINDS.FERRET]: new Set([CELL_STATES.HIDDEN, CELL_STATES.ACTIVE_TRAIL]),
  [ENEMY_KINDS.CHICKEN]: new Set([CELL_STATES.REVEALED, CELL_STATES.BOUNDARY]),
};

const FERRET_SPAWNS = [
  { x: 32, y: 24, direction: 'right' },
  { x: 18, y: 16, direction: 'down' },
  { x: 45, y: 30, direction: 'left' },
];

const CHICKEN_SPAWNS = [
  // Use boundary routes so each chicken starts on legal revealed territory immediately.
  { x: 32, y: 0, direction: 'right' },
  { x: 63, y: 22, direction: 'down' },
  { x: 0, y: 26, direction: 'up' },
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

export function resetEnemies(enemies) {
  enemies.forEach((enemy) => {
    enemy.x = enemy.spawn.x;
    enemy.y = enemy.spawn.y;
    enemy.currentDirection = enemy.spawn.direction;
    enemy.directionPriority = rotateDirectionPriority(enemy.spawn.direction);
    enemy.stepProgress = 0;
  });

  return enemies;
}

export function stepEnemies(enemies, playfield) {
  let moved = false;

  enemies.forEach((enemy) => {
    enemy.stepProgress += enemy.speed;

    while (enemy.stepProgress >= 1) {
      const nextDirection = resolveEnemyDirection(enemy, playfield);
      enemy.stepProgress -= 1;

      if (!nextDirection) {
        enemy.currentDirection = null;
        enemy.stepProgress = 0;
        return;
      }

      const direction = DIRECTIONS[nextDirection];
      enemy.currentDirection = nextDirection;
      enemy.x += direction.dx;
      enemy.y += direction.dy;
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

  return LEGAL_STATES_BY_KIND[enemy.kind].has(getCellState(playfield, nextX, nextY));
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
      currentDirection: spawn.direction,
      directionPriority: rotateDirectionPriority(spawn.direction),
      spawn: { ...spawn },
      speed,
      stepProgress: 0,
    });
  }

  return enemies;
}

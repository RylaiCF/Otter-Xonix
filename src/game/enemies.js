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

const ENEMY_DEFINITIONS = [
  {
    id: 'ferret-1',
    kind: ENEMY_KINDS.FERRET,
    spawn: { x: 32, y: 24, direction: 'right' },
  },
  {
    id: 'chicken-1',
    kind: ENEMY_KINDS.CHICKEN,
    // Use the boundary row so the chicken starts on legal territory immediately.
    spawn: { x: 32, y: 0, direction: 'right' },
  },
];

export function createEnemyRoster() {
  return ENEMY_DEFINITIONS.map((definition) => ({
    id: definition.id,
    kind: definition.kind,
    x: definition.spawn.x,
    y: definition.spawn.y,
    currentDirection: definition.spawn.direction,
    directionPriority: rotateDirectionPriority(definition.spawn.direction),
    spawn: { ...definition.spawn },
  }));
}

export function resetEnemies(enemies) {
  enemies.forEach((enemy) => {
    enemy.x = enemy.spawn.x;
    enemy.y = enemy.spawn.y;
    enemy.currentDirection = enemy.spawn.direction;
  });

  return enemies;
}

export function stepEnemies(enemies, playfield) {
  let moved = false;

  enemies.forEach((enemy) => {
    const nextDirection = resolveEnemyDirection(enemy, playfield);

    if (!nextDirection) {
      enemy.currentDirection = null;
      return;
    }

    const direction = DIRECTIONS[nextDirection];
    enemy.currentDirection = nextDirection;
    enemy.x += direction.dx;
    enemy.y += direction.dy;
    moved = true;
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

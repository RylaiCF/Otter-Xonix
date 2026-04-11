import { BOUNDARY_THICKNESS, CELL_STATES, getCellState } from './playfield.js';

export const LEVEL_REVEAL_TARGET_PERCENT = 75;

export function resolveTerritoryCapture(
  playfield,
  trailCells,
  options = {},
) {
  const revealTargetPercent =
    options.revealTargetPercent ?? LEVEL_REVEAL_TARGET_PERCENT;
  const preservedHiddenSeeds = options.preservedHiddenSeeds ?? [];
  const revealedTrailCells = dedupeCells(trailCells);
  const hiddenComponents = findHiddenComponents(playfield);
  const preservedComponentState = resolvePreservedComponentIndexes(
    hiddenComponents,
    preservedHiddenSeeds,
  );
  const capturedCells = hiddenComponents.flatMap((component, index) =>
    preservedComponentState.indexes.has(index) ? [] : component,
  );
  const revealedCells = dedupeCells([...revealedTrailCells, ...capturedCells]);
  const revealStats = calculatePostCaptureRevealStats(playfield, revealedCells);
  const preservedHiddenCells = hiddenComponents.flatMap((component, index) =>
    preservedComponentState.indexes.has(index) ? component : [],
  );

  return {
    revealedCells,
    revealedTrailCells,
    capturedCells,
    fillSuppressed: preservedComponentState.fillSuppressed,
    preservedHiddenCells,
    revealStats,
    levelComplete: revealStats.percent >= revealTargetPercent,
  };
}

function findHiddenComponents(playfield) {
  const visited = new Set();
  const components = [];

  for (
    let y = BOUNDARY_THICKNESS;
    y < playfield.height - BOUNDARY_THICKNESS;
    y += 1
  ) {
    for (
      let x = BOUNDARY_THICKNESS;
      x < playfield.width - BOUNDARY_THICKNESS;
      x += 1
    ) {
      if (getCellState(playfield, x, y) !== CELL_STATES.HIDDEN) {
        continue;
      }

      const cellId = createCellId(x, y);

      if (visited.has(cellId)) {
        continue;
      }

      components.push(floodFillHiddenComponent(playfield, x, y, visited));
    }
  }

  return components;
}

function floodFillHiddenComponent(playfield, startX, startY, visited) {
  const cells = [];
  const queue = [{ x: startX, y: startY }];
  visited.add(createCellId(startX, startY));

  while (queue.length > 0) {
    const { x, y } = queue.shift();
    cells.push({ x, y });

    for (const neighbor of getNeighbors(x, y)) {
      const neighborId = createCellId(neighbor.x, neighbor.y);

      if (visited.has(neighborId)) {
        continue;
      }

      if (getCellState(playfield, neighbor.x, neighbor.y) !== CELL_STATES.HIDDEN) {
        continue;
      }

      visited.add(neighborId);
      queue.push(neighbor);
    }
  }

  return cells;
}

function findLargestComponentIndex(components) {
  let largestIndex = -1;
  let largestSize = -1;

  components.forEach((component, index) => {
    if (component.length > largestSize) {
      largestIndex = index;
      largestSize = component.length;
    }
  });

  return largestIndex;
}

function resolvePreservedComponentIndexes(components, preservedHiddenSeeds) {
  const componentLookup = new Map();
  const hasPreservationSeeds = preservedHiddenSeeds.length > 0;

  components.forEach((component, index) => {
    component.forEach(({ x, y }) => {
      componentLookup.set(createCellId(x, y), index);
    });
  });

  const preservedIndexes = new Set();

  preservedHiddenSeeds.forEach(({ x, y }) => {
    const componentIndex = componentLookup.get(createCellId(x, y));

    if (typeof componentIndex === 'number') {
      preservedIndexes.add(componentIndex);
    }
  });

  if (preservedIndexes.size > 0) {
    return { indexes: preservedIndexes, fillSuppressed: false };
  }

  if (hasPreservationSeeds && components.length > 0) {
    components.forEach((component, index) => {
      if (component.length > 0) {
        preservedIndexes.add(index);
      }
    });

    return { indexes: preservedIndexes, fillSuppressed: true };
  }

  const fallbackIndex = findLargestComponentIndex(components);

  if (fallbackIndex !== -1) {
    preservedIndexes.add(fallbackIndex);
  }

  return { indexes: preservedIndexes, fillSuppressed: false };
}

function calculatePostCaptureRevealStats(playfield, revealedCells) {
  const revealedCellIds = new Set(revealedCells.map(({ x, y }) => createCellId(x, y)));
  let totalRevealableCells = 0;
  let revealedCount = 0;

  for (
    let y = BOUNDARY_THICKNESS;
    y < playfield.height - BOUNDARY_THICKNESS;
    y += 1
  ) {
    for (
      let x = BOUNDARY_THICKNESS;
      x < playfield.width - BOUNDARY_THICKNESS;
      x += 1
    ) {
      totalRevealableCells += 1;

      const state = getCellState(playfield, x, y);

      if (state === CELL_STATES.REVEALED || revealedCellIds.has(createCellId(x, y))) {
        revealedCount += 1;
      }
    }
  }

  return {
    revealedCells: revealedCount,
    totalRevealableCells,
    percent:
      totalRevealableCells === 0 ? 0 : (revealedCount / totalRevealableCells) * 100,
  };
}

function dedupeCells(cells) {
  const uniqueCells = [];
  const seen = new Set();

  cells.forEach(({ x, y }) => {
    const cellId = createCellId(x, y);

    if (seen.has(cellId)) {
      return;
    }

    seen.add(cellId);
    uniqueCells.push({ x, y });
  });

  return uniqueCells;
}

function getNeighbors(x, y) {
  return [
    { x: x + 1, y },
    { x: x - 1, y },
    { x, y: y + 1 },
    { x, y: y - 1 },
  ];
}

function createCellId(x, y) {
  return `${x},${y}`;
}

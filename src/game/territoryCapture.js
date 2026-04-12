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
  const revealedTrailCells = dedupeCells(trailCells, playfield);
  const hiddenComponents = findHiddenComponents(playfield);
  const preservedComponentState = resolvePreservedComponentIndexes(
    playfield,
    hiddenComponents,
    preservedHiddenSeeds,
  );
  const capturedCells = [];
  const preservedHiddenCells = [];

  hiddenComponents.forEach((component, index) => {
    if (preservedComponentState.indexes.has(index)) {
      preservedHiddenCells.push(...component);
      return;
    }

    capturedCells.push(...component);
  });

  const revealedCells = dedupeCells(
    [...revealedTrailCells, ...capturedCells],
    playfield,
  );
  const revealStats = calculatePostCaptureRevealStats(playfield, revealedCells);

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
  const visited = new Uint8Array(playfield.width * playfield.height);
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

      const cellId = createCellId(playfield, x, y);

      if (visited[cellId] === 1) {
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
  let queueIndex = 0;

  visited[createCellId(playfield, startX, startY)] = 1;

  while (queueIndex < queue.length) {
    const { x, y } = queue[queueIndex];
    queueIndex += 1;
    cells.push({ x, y });

    visitNeighbor(playfield, x + 1, y, visited, queue);
    visitNeighbor(playfield, x - 1, y, visited, queue);
    visitNeighbor(playfield, x, y + 1, visited, queue);
    visitNeighbor(playfield, x, y - 1, visited, queue);
  }

  return cells;
}

function visitNeighbor(playfield, x, y, visited, queue) {
  const cellId = createCellId(playfield, x, y);

  if (visited[cellId] === 1) {
    return;
  }

  if (getCellState(playfield, x, y) !== CELL_STATES.HIDDEN) {
    return;
  }

  visited[cellId] = 1;
  queue.push({ x, y });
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

function resolvePreservedComponentIndexes(playfield, components, preservedHiddenSeeds) {
  const componentLookup = new Int32Array(playfield.width * playfield.height);
  const hasPreservationSeeds = preservedHiddenSeeds.length > 0;

  componentLookup.fill(-1);

  components.forEach((component, index) => {
    component.forEach(({ x, y }) => {
      componentLookup[createCellId(playfield, x, y)] = index;
    });
  });

  const preservedIndexes = new Set();

  preservedHiddenSeeds.forEach(({ x, y }) => {
    const componentIndex = componentLookup[createCellId(playfield, x, y)];

    if (componentIndex >= 0) {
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
  const revealedCellIds = new Uint8Array(playfield.width * playfield.height);
  let totalRevealableCells = 0;
  let revealedCount = 0;

  revealedCells.forEach(({ x, y }) => {
    revealedCellIds[createCellId(playfield, x, y)] = 1;
  });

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

      if (
        state === CELL_STATES.REVEALED ||
        revealedCellIds[createCellId(playfield, x, y)] === 1
      ) {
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

function dedupeCells(cells, playfield) {
  const uniqueCells = [];
  const seen = new Uint8Array(playfield.width * playfield.height);

  cells.forEach(({ x, y }) => {
    const cellId = createCellId(playfield, x, y);

    if (seen[cellId] === 1) {
      return;
    }

    seen[cellId] = 1;
    uniqueCells.push({ x, y });
  });

  return uniqueCells;
}

function createCellId(playfield, x, y) {
  return y * playfield.width + x;
}

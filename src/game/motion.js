export function createMotionState(x, y) {
  return {
    previousX: x,
    previousY: y,
    renderX: x,
    renderY: y,
    motionFromX: x,
    motionFromY: y,
    motionStartTimeMs: 0,
    motionDurationMs: 0,
    isInMotion: false,
  };
}

export function startGridMotion(entity, nextX, nextY, startTimeMs, durationMs) {
  const motionStartTimeMs = normalizeTime(startTimeMs);
  const motionDurationMs = normalizeDuration(durationMs);
  const currentPosition = sampleMotionAtTime(entity, motionStartTimeMs);

  entity.previousX = entity.x;
  entity.previousY = entity.y;
  entity.motionFromX = currentPosition.x;
  entity.motionFromY = currentPosition.y;
  entity.motionStartTimeMs = motionStartTimeMs;
  entity.motionDurationMs = motionDurationMs;
  entity.x = nextX;
  entity.y = nextY;
  entity.renderX = currentPosition.x;
  entity.renderY = currentPosition.y;
  entity.isInMotion =
    motionDurationMs > 0 &&
    (currentPosition.x !== nextX || currentPosition.y !== nextY);

  if (!entity.isInMotion) {
    snapMotionToGrid(entity, motionStartTimeMs);
  }

  return entity;
}

export function snapMotionToGrid(entity, timeMs = 0) {
  const motionTimeMs = normalizeTime(timeMs);

  entity.previousX = entity.x;
  entity.previousY = entity.y;
  entity.renderX = entity.x;
  entity.renderY = entity.y;
  entity.motionFromX = entity.x;
  entity.motionFromY = entity.y;
  entity.motionStartTimeMs = motionTimeMs;
  entity.motionDurationMs = 0;
  entity.isInMotion = false;

  return entity;
}

export function updateMotion(entity, timeMs) {
  const currentPosition = sampleMotionAtTime(entity, timeMs);

  entity.renderX = currentPosition.x;
  entity.renderY = currentPosition.y;

  if (currentPosition.complete) {
    entity.motionFromX = entity.x;
    entity.motionFromY = entity.y;
    entity.motionDurationMs = 0;
    entity.isInMotion = false;
  }

  return entity;
}

function sampleMotionAtTime(entity, timeMs) {
  if (!entity.isInMotion || entity.motionDurationMs <= 0) {
    return {
      x: entity.x,
      y: entity.y,
      complete: true,
    };
  }

  const elapsedMs = normalizeTime(timeMs) - entity.motionStartTimeMs;

  if (elapsedMs <= 0) {
    return {
      x: entity.motionFromX,
      y: entity.motionFromY,
      complete: false,
    };
  }

  if (elapsedMs >= entity.motionDurationMs) {
    return {
      x: entity.x,
      y: entity.y,
      complete: true,
    };
  }

  const progress = elapsedMs / entity.motionDurationMs;

  return {
    x: entity.motionFromX + (entity.x - entity.motionFromX) * progress,
    y: entity.motionFromY + (entity.y - entity.motionFromY) * progress,
    complete: false,
  };
}

function normalizeDuration(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return value;
}

function normalizeTime(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return value;
}

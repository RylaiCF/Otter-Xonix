import {
  BOUNDARY_THICKNESS,
  CELL_SIZE,
  CELL_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  getCellState,
} from './playfield.js';
import { RETRO_COLORS, RETRO_TEXTURE_KEYS, ensureRetroTextures } from './retroStyle.js';

const ENTITY_TEXTURE_BY_KIND = {
  chicken: RETRO_TEXTURE_KEYS.chicken,
  ferret: RETRO_TEXTURE_KEYS.ferret,
};
const ENTITY_DISPLAY_SIZE = 26;

export function createBoardRenderer(scene) {
  ensureRetroTextures(scene);

  const boardWidth = GRID_WIDTH * CELL_SIZE;
  const boardHeight = GRID_HEIGHT * CELL_SIZE;
  const boardGraphics = scene.add.graphics().setDepth(-1);
  const trailHeadGraphics = scene.add.graphics().setDepth(1);

  const playerSprite = scene.add
    .image(0, 0, RETRO_TEXTURE_KEYS.otter)
    .setDepth(2)
    .setDisplaySize(ENTITY_DISPLAY_SIZE, ENTITY_DISPLAY_SIZE);

  return {
    boardGraphics,
    boardHeight,
    boardWidth,
    enemySprites: new Map(),
    playerFacing: 'right',
    playerSprite,
    scene,
    trailHeadGraphics,
  };
}

export function renderBoardScene(renderer, playfield, player, sceneState = {}) {
  const { boardGraphics, boardWidth, boardHeight } = renderer;
  const trailBrightPhase = Math.floor(renderer.scene.time.now / 180) % 2 === 0;

  boardGraphics.clear();
  drawStateRuns(boardGraphics, playfield, CELL_STATES.HIDDEN, drawHiddenRun);
  drawBoundaryBands(boardGraphics, boardWidth, boardHeight);
  drawStateRuns(boardGraphics, playfield, CELL_STATES.ACTIVE_TRAIL, (graphics, x, y, width, height) => {
    drawTrailRun(graphics, x, y, width, height, trailBrightPhase);
  });

  drawBoardBorder(boardGraphics, boardWidth, boardHeight);
}

export function renderDynamicEntities(renderer, player, enemies, sceneState = {}) {
  if (sceneState.levelComplete) {
    hideDynamicEntities(renderer);
    return;
  }

  renderTrailHeadOverlay(renderer, player);
  updateEnemySprites(renderer, enemies);
  updatePlayerSprite(renderer, player);
}

function drawStateRuns(graphics, playfield, targetState, drawRun) {
  for (let y = 0; y < GRID_HEIGHT; y += 1) {
    let runStart = -1;

    for (let x = 0; x <= GRID_WIDTH; x += 1) {
      const state = x < GRID_WIDTH ? getCellState(playfield, x, y) : null;

      if (state === targetState) {
        if (runStart === -1) {
          runStart = x;
        }

        continue;
      }

      if (runStart === -1) {
        continue;
      }

      const runLength = x - runStart;
      drawRun(
        graphics,
        runStart * CELL_SIZE,
        y * CELL_SIZE,
        runLength * CELL_SIZE,
        CELL_SIZE,
      );
      runStart = -1;
    }
  }
}

function drawHiddenRun(graphics, x, y, width, height) {
  graphics.fillStyle(RETRO_COLORS.hiddenBase, 1);
  graphics.fillRect(x, y, width, height);
}

function drawTrailRun(graphics, x, y, width, height, trailBrightPhase) {
  graphics.fillStyle(RETRO_COLORS.trailBase, trailBrightPhase ? 0.94 : 0.8);
  graphics.fillRect(x, y, width, height);
  graphics.fillStyle(RETRO_COLORS.trailStripe, trailBrightPhase ? 0.22 : 0.12);
  graphics.fillRect(x, y, width, height);
}

function renderTrailHeadOverlay(renderer, player) {
  const trailHeadGraphics = renderer.trailHeadGraphics;

  trailHeadGraphics.clear();

  if (!shouldRenderTrailHead(player)) {
    return;
  }

  const targetCellLeft = player.trailHead.toX * CELL_SIZE;
  const targetCellTop = player.trailHead.toY * CELL_SIZE;
  const playerWorldX = getWorldPosition(player.renderX ?? player.x);
  const playerWorldY = getWorldPosition(player.renderY ?? player.y);
  const fromWorldX = getWorldPosition(player.trailHead.fromX);
  const fromWorldY = getWorldPosition(player.trailHead.fromY);
  const trailBrightPhase = Math.floor(renderer.scene.time.now / 180) % 2 === 0;

  trailHeadGraphics.fillStyle(RETRO_COLORS.hiddenBase, 1);
  trailHeadGraphics.fillRect(targetCellLeft, targetCellTop, CELL_SIZE, CELL_SIZE);

  drawPartialTrailSegment(
    trailHeadGraphics,
    fromWorldX,
    fromWorldY,
    playerWorldX,
    playerWorldY,
    trailBrightPhase,
  );
}

function drawBoundaryBands(graphics, boardWidth, boardHeight) {
  const bandThickness = BOUNDARY_THICKNESS * CELL_SIZE;
  const innerWidth = boardWidth - bandThickness * 2;
  const innerHeight = boardHeight - bandThickness * 2;

  graphics.fillStyle(RETRO_COLORS.boundaryBase, 0.72);
  graphics.fillRect(0, 0, boardWidth, bandThickness);
  graphics.fillRect(0, boardHeight - bandThickness, boardWidth, bandThickness);
  graphics.fillRect(0, bandThickness, bandThickness, innerHeight);
  graphics.fillRect(boardWidth - bandThickness, bandThickness, bandThickness, innerHeight);
}

function hideDynamicEntities(renderer) {
  renderer.trailHeadGraphics.clear();
  renderer.playerSprite.setVisible(false);
  renderer.enemySprites.forEach((sprite) => {
    sprite.setVisible(false);
  });
}

function updateEnemySprites(renderer, enemies) {
  const activeIds = new Set();

  enemies.forEach((enemy) => {
    activeIds.add(enemy.id);

    let sprite = renderer.enemySprites.get(enemy.id);
    if (!sprite) {
      sprite = renderer.scene.add
        .image(0, 0, ENTITY_TEXTURE_BY_KIND[enemy.kind] ?? RETRO_TEXTURE_KEYS.ferret)
        .setDepth(2)
        .setDisplaySize(ENTITY_DISPLAY_SIZE, ENTITY_DISPLAY_SIZE);
      renderer.enemySprites.set(enemy.id, sprite);
    }

    sprite.setVisible(true);
    applyEnemyFacing(sprite, enemy.currentDirection);
    sprite.setPosition(getWorldPosition(enemy.renderX ?? enemy.x), getWorldPosition(enemy.renderY ?? enemy.y));
  });

  renderer.enemySprites.forEach((sprite, id) => {
    if (activeIds.has(id)) {
      return;
    }

    sprite.setVisible(false);
  });
}

function updatePlayerSprite(renderer, player) {
  renderer.playerFacing = resolvePlayerFacing(renderer.playerFacing, player.currentDirection);
  renderer.playerSprite.setVisible(true);
  renderer.playerSprite.setFlipX(renderer.playerFacing === 'left');
  renderer.playerSprite.setPosition(
    getWorldPosition(player.renderX ?? player.x),
    getWorldPosition(player.renderY ?? player.y),
  );
}

function drawBoardBorder(graphics, boardWidth, boardHeight) {
  graphics.lineStyle(3, RETRO_COLORS.boundaryGlow, 0.58);
  graphics.strokeRect(1.5, 1.5, boardWidth - 3, boardHeight - 3);
}

function getWorldPosition(gridCoordinate) {
  return gridCoordinate * CELL_SIZE + CELL_SIZE / 2;
}

function drawPartialTrailSegment(graphics, fromWorldX, fromWorldY, toWorldX, toWorldY, trailBrightPhase) {
  if (fromWorldX === toWorldX && fromWorldY === toWorldY) {
    return;
  }

  if (fromWorldY === toWorldY) {
    const left = Math.min(fromWorldX, toWorldX);
    drawTrailRun(graphics, left, fromWorldY - CELL_SIZE / 2, Math.abs(toWorldX - fromWorldX), CELL_SIZE, trailBrightPhase);
    return;
  }

  const top = Math.min(fromWorldY, toWorldY);
  drawTrailRun(graphics, fromWorldX - CELL_SIZE / 2, top, CELL_SIZE, Math.abs(toWorldY - fromWorldY), trailBrightPhase);
}

function shouldRenderTrailHead(player) {
  return Boolean(player?.trailHead?.isVisible) && Boolean(player?.isInMotion);
}

function resolvePlayerFacing(currentFacing, directionName) {
  if (directionName === 'left') {
    return 'left';
  }

  if (directionName === 'right') {
    return 'right';
  }

  return currentFacing ?? 'right';
}

function applyEnemyFacing(sprite, directionName) {
  if (!directionName) {
    return;
  }

  if (directionName.endsWith('Left')) {
    sprite.setFlipX(true);
    return;
  }

  if (directionName.endsWith('Right')) {
    sprite.setFlipX(false);
  }
}

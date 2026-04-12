import {
  BOUNDARY_THICKNESS,
  CELL_SIZE,
  CELL_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  getCellState,
} from './playfield.js';
import { measurePerf } from './perfTracker.js';
import { RETRO_COLORS, RETRO_TEXTURE_KEYS, ensureRetroTextures } from './retroStyle.js';

const ENTITY_TEXTURE_BY_KIND = {
  chicken: RETRO_TEXTURE_KEYS.chicken,
  ferret: RETRO_TEXTURE_KEYS.ferret,
};
const ENTITY_DISPLAY_SIZE = 26;

export function createBoardRenderer(scene, perfTracker = null) {
  ensureRetroTextures(scene);

  const boardWidth = GRID_WIDTH * CELL_SIZE;
  const boardHeight = GRID_HEIGHT * CELL_SIZE;
  const staticBoardGraphics = scene.add.graphics().setDepth(-1);
  const trailGraphics = scene.add.graphics().setDepth(0);
  const trailHeadGraphics = scene.add.graphics().setDepth(1);

  const playerSprite = scene.add
    .image(0, 0, RETRO_TEXTURE_KEYS.otter)
    .setDepth(2)
    .setDisplaySize(ENTITY_DISPLAY_SIZE, ENTITY_DISPLAY_SIZE);

  return {
    boardHeight,
    boardWidth,
    enemySprites: new Map(),
    hasVisibleTrailLayer: false,
    lastTrailBrightPhase: null,
    perfTracker,
    playerFacing: 'right',
    playerSprite,
    scene,
    staticBoardGraphics,
    trailGraphics,
    trailHeadGraphics,
  };
}

export function renderBoardScene(renderer, playfield, player, sceneState = {}) {
  const {
    boardWidth,
    boardHeight,
    perfTracker,
    staticBoardGraphics,
  } = renderer;
  const staticBoardDirty = sceneState.staticBoardDirty ?? true;
  const trailDirty = sceneState.trailDirty ?? true;

  if (staticBoardDirty) {
    measurePerf(perfTracker, 'renderBoard', () => {
      measurePerf(perfTracker, 'renderBoardClear', () => {
        staticBoardGraphics.clear();
      });
      measurePerf(perfTracker, 'renderBoardHidden', () => {
        drawStateRuns(staticBoardGraphics, playfield, CELL_STATES.HIDDEN, drawHiddenRun);
      });
      measurePerf(perfTracker, 'renderBoardBoundary', () => {
        drawBoundaryBands(staticBoardGraphics, boardWidth, boardHeight);
        drawBoardBorder(staticBoardGraphics, boardWidth, boardHeight);
      });
    });
  }

  renderTrailLayer(renderer, playfield, player, trailDirty);
}

export function renderDynamicEntities(renderer, playfield, player, enemies, sceneState = {}) {
  measurePerf(renderer.perfTracker, 'dynamicEntities', () => {
    if (sceneState.levelComplete) {
      hideDynamicEntities(renderer);
      return;
    }

    renderTrailLayer(renderer, playfield, player, false);
    renderTrailHeadOverlay(renderer, player);
    updateEnemySprites(renderer, enemies);
    updatePlayerSprite(renderer, player);
  });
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
  measurePerf(renderer.perfTracker, 'renderTrailHeadOverlay', () => {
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
  });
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
  renderer.trailGraphics.clear();
  renderer.trailHeadGraphics.clear();
  renderer.hasVisibleTrailLayer = false;
  renderer.lastTrailBrightPhase = null;
  renderer.playerSprite.setVisible(false);
  renderer.enemySprites.forEach((sprite) => {
    sprite.setVisible(false);
  });
}

function updateEnemySprites(renderer, enemies) {
  measurePerf(renderer.perfTracker, 'updateEnemySprites', () => {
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
      sprite.setPosition(
        getWorldPosition(enemy.renderX ?? enemy.x),
        getWorldPosition(enemy.renderY ?? enemy.y),
      );
    });

    renderer.enemySprites.forEach((sprite, id) => {
      if (activeIds.has(id)) {
        return;
      }

      sprite.setVisible(false);
    });
  });
}

function updatePlayerSprite(renderer, player) {
  measurePerf(renderer.perfTracker, 'updatePlayerSprite', () => {
    renderer.playerFacing = resolvePlayerFacing(renderer.playerFacing, player.currentDirection);
    renderer.playerSprite.setVisible(true);
    renderer.playerSprite.setFlipX(renderer.playerFacing === 'left');
    renderer.playerSprite.setPosition(
      getWorldPosition(player.renderX ?? player.x),
      getWorldPosition(player.renderY ?? player.y),
    );
  });
}

function drawBoardBorder(graphics, boardWidth, boardHeight) {
  graphics.lineStyle(3, RETRO_COLORS.boundaryGlow, 0.58);
  graphics.strokeRect(1.5, 1.5, boardWidth - 3, boardHeight - 3);
}

function renderTrailLayer(renderer, playfield, player, forceRedraw = false) {
  const hasTrail = Boolean(player?.isTrailActive) && player.trailCells.length > 0;
  const trailBrightPhase = Math.floor(renderer.scene.time.now / 180) % 2 === 0;
  const shouldRedraw =
    forceRedraw ||
    renderer.lastTrailBrightPhase !== trailBrightPhase ||
    renderer.hasVisibleTrailLayer !== hasTrail;

  if (!shouldRedraw) {
    return;
  }

  measurePerf(renderer.perfTracker, 'renderBoardTrail', () => {
    renderer.trailGraphics.clear();

    if (hasTrail) {
      drawStateRuns(
        renderer.trailGraphics,
        playfield,
        CELL_STATES.ACTIVE_TRAIL,
        (graphics, x, y, width, height) => {
          drawTrailRun(graphics, x, y, width, height, trailBrightPhase);
        },
      );
    }
  });

  renderer.hasVisibleTrailLayer = hasTrail;
  renderer.lastTrailBrightPhase = trailBrightPhase;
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

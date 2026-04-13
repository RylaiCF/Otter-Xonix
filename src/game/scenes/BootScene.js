import Phaser from 'phaser';
import {
  isSoundEnabled,
  playSoundCue,
  resumeAudio,
  toggleSoundEnabled,
} from '../audioManager.js';
import { createFreshRunState, getTotalLevelCount, LEVELS } from '../levels.js';
import {
  RETRO_COLORS,
  RETRO_TEXTURE_KEYS,
  drawPanelFrame,
  ensureRetroTextures,
} from '../retroStyle.js';
import {
  DEBUG_WINDOW_KEYS,
  clearDebugWindowValue,
  isDebugSurfaceEnabled,
  setDebugWindowValue,
} from '../debugSurface.js';
import { hideHud } from '../hudRenderer.js';
import {
  completeInitialLoadingOverlay,
  hideInitialLoadingOverlay,
  setInitialLoadingMessage,
  updateInitialLoadingProgress,
} from '../initialLoadingOverlay.js';
import { formatRunTime } from '../runTimer.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.isStarting = false;
    this.soundStatusText = null;
    this.startHandler = null;
  }

  preload() {
    setInitialLoadingMessage('LOADING MAIN SCREEN...');
    updateInitialLoadingProgress(0);

    this.load.on('progress', handleBootProgress);
    this.load.once('complete', handleBootComplete);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off('progress', handleBootProgress);
    });

    LEVELS.forEach((level) => {
      if (this.textures.exists(level.backgroundKey)) {
        return;
      }

      this.load.image(level.backgroundKey, level.backgroundImage);
    });

    preloadEntitySprite(this, RETRO_TEXTURE_KEYS.otter, 'sprites/otter.png');
    preloadEntitySprite(this, RETRO_TEXTURE_KEYS.ferret, 'sprites/ferret.png');
    preloadEntitySprite(this, RETRO_TEXTURE_KEYS.chicken, 'sprites/chicken.png');
  }

  create(data = {}) {
    const { width, height } = this.scale;
    const menuContent = buildMenuContent(data, getTotalLevelCount());
    const accent = menuContent.accent;
    const graphics = this.add.graphics();
    const layout = getMenuLayout(width, height);

    ensureRetroTextures(this);
    hideHud();
    updateMenuDebugSnapshot(this, data);
    this.cameras.main.setBackgroundColor(RETRO_COLORS.background);

    drawMenuBackground(this, graphics, accent, width, height);
    drawPanelFrame(
      graphics,
      layout.outerPanel.x,
      layout.outerPanel.y,
      layout.outerPanel.width,
      layout.outerPanel.height,
      accent,
    );
    drawPanelFrame(
      graphics,
      layout.heroPanel.x,
      layout.heroPanel.y,
      layout.heroPanel.width,
      layout.heroPanel.height,
      accent,
    );
    drawPanelFrame(
      graphics,
      layout.infoPanel.x,
      layout.infoPanel.y,
      layout.infoPanel.width,
      layout.infoPanel.height,
      RETRO_COLORS.boundaryGlow,
    );

    this.add
      .text(width / 2, layout.bannerY, menuContent.banner, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '14px',
        color: RETRO_COLORS.textSecondary,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, layout.titleY, 'OTTER XONIX', {
        fontFamily: '"Palatino Linotype", "Book Antiqua", serif',
        fontSize: '62px',
        color: RETRO_COLORS.textPrimary,
        stroke: '#091116',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, layout.subtitleY, menuContent.subtitle, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '20px',
        color: Phaser.Display.Color.IntegerToColor(accent).rgba,
        align: 'center',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, menuContent.centerCopyY ?? layout.centerCopyY, menuContent.centerCopy, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: menuContent.centerCopyFontSize ?? '22px',
        color: RETRO_COLORS.textPrimary,
        align: 'center',
        lineSpacing: menuContent.centerCopyLineSpacing ?? 10,
        wordWrap: { width: layout.heroPanel.width - 144, useAdvancedWrap: false },
      })
      .setOrigin(0.5, 0);

    this.add
      .text(layout.infoPanel.x + 28, layout.infoPanel.y + 32, menuContent.infoTitle, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '15px',
        color: RETRO_COLORS.textSecondary,
        letterSpacing: 3,
      });

    this.add.text(layout.infoPanel.x + 28, layout.infoPanel.y + 72, menuContent.infoLines.join('\n'), {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '20px',
      color: RETRO_COLORS.textPrimary,
      lineSpacing: 12,
    });

    this.soundStatusText = this.add
      .text(
        layout.infoPanel.x + layout.infoPanel.width - 28,
        layout.infoPanel.y + layout.infoPanel.height - 26,
        '',
        {
          fontFamily: '"Lucida Console", "Courier New", monospace',
          fontSize: '18px',
          color: '#fff3c8',
          align: 'right',
        },
      )
      .setOrigin(1, 1);

    const prompt = this.add
      .text(width / 2, layout.footerY, menuContent.footerCopy, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '24px',
        color: '#fff3c8',
        stroke: '#492700',
        strokeThickness: 4,
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: prompt,
      alpha: 0.46,
      scaleX: 1.02,
      scaleY: 1.02,
      duration: 640,
      yoyo: true,
      repeat: -1,
    });

    addMenuIcons(this, accent, layout);
    this.updateSoundStatusText();
    this.playMenuEntryCue(data);
    this.registerStartInput();
    hideInitialLoadingOverlay();
  }

  registerStartInput() {
    this.startHandler = (event) => {
      if (isHandledMenuKey(event.code)) {
        event.preventDefault();
      }

      if (event.code === 'KeyM') {
        if (event.repeat) {
          return;
        }

        resumeAudio(this.game);
        const soundEnabled = toggleSoundEnabled(this.game);

        if (soundEnabled) {
          playSoundCue(this.game, 'menuSelect');
        }

        this.updateSoundStatusText();
        return;
      }

      if (event.code !== 'Enter' && event.code !== 'Space') {
        return;
      }

      if (this.isStarting) {
        return;
      }

      this.isStarting = true;
      resumeAudio(this.game);
      playSoundCue(this.game, 'menuSelect');
      this.time.delayedCall(90, () => {
        this.scene.start('GameScene', createFreshRunState());
      });
    };

    this.input.keyboard.on('keydown', this.startHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard.off('keydown', this.startHandler);
      this.isStarting = false;
      cleanupMenuDebugSnapshot();
    });
  }

  updateSoundStatusText() {
    if (!this.soundStatusText) {
      return;
    }

    const soundEnabled = isSoundEnabled(this.game);

    this.soundStatusText
      .setText(`SOUND ${soundEnabled ? 'ON' : 'OFF'}  [M]`)
      .setColor(soundEnabled ? '#fff3c8' : RETRO_COLORS.textMuted);
  }

  playMenuEntryCue(data) {
    if (data.mode === 'gameOver') {
      playSoundCue(this.game, 'gameOver');
      return;
    }

    if (data.mode === 'victory') {
      playSoundCue(this.game, 'victory');
    }
  }
}

function drawMenuBackground(scene, graphics, accent, width, height) {
  graphics.fillGradientStyle(
    RETRO_COLORS.background,
    RETRO_COLORS.background,
    RETRO_COLORS.panelFill,
    RETRO_COLORS.panelFill,
    1,
  );
  graphics.fillRect(0, 0, width, height);

  for (let index = 0; index < 18; index += 1) {
    const x = 72 + index * 52;
    const y = 66 + (index % 3) * 18;
    scene.add.image(x, y, RETRO_TEXTURE_KEYS.star).setAlpha(0.22).setScale(index % 2 === 0 ? 1 : 0.7);
  }

  graphics.fillStyle(accent, 0.09);
  graphics.fillEllipse(196, 162, 260, 148);
  graphics.fillEllipse(width - 188, 194, 300, 180);

  graphics.lineStyle(2, accent, 0.18);
  graphics.strokeRoundedRect(52, 52, width - 104, height - 104, 30);
  graphics.lineStyle(1, 0xffffff, 0.08);
  graphics.strokeRoundedRect(62, 62, width - 124, height - 124, 26);
}

function addMenuIcons(scene, accent, layout) {
  const iconY = layout.titleY;

  scene.add
    .image(layout.heroPanel.x + 72, iconY, RETRO_TEXTURE_KEYS.otter)
    .setDisplaySize(48, 48)
    .setTint(accent === RETRO_COLORS.danger ? 0xffffff : 0xfff5dc);
  scene
    .add.image(layout.heroPanel.x + layout.heroPanel.width - 94, iconY, RETRO_TEXTURE_KEYS.ferret)
    .setDisplaySize(48, 48);
  scene
    .add.image(layout.heroPanel.x + layout.heroPanel.width - 48, iconY, RETRO_TEXTURE_KEYS.chicken)
    .setDisplaySize(48, 48);
}

function preloadEntitySprite(scene, textureKey, assetPath) {
  if (scene.textures.exists(textureKey)) {
    return;
  }

  scene.load.image(textureKey, assetPath);
}

function handleBootProgress(progress) {
  updateInitialLoadingProgress(progress);
}

function handleBootComplete() {
  completeInitialLoadingOverlay();
}

function formatPercent(percent) {
  return `${percent.toFixed(1)}%`;
}

function buildMenuContent(data, totalLevels) {
  if (data.mode === 'victory') {
    return {
      accent: RETRO_COLORS.victory,
      banner: 'RIVER RUN COMPLETE',
      subtitle: 'FULL CLEAR ACHIEVED',
      centerCopy: [
        `CLEARED ALL ${totalLevels} LEVELS`,
        `LIVES REMAINING  ${data.livesRemaining ?? 1}`,
        `FINAL REVEAL  ${formatPercent(data.revealPercent ?? 0)}`,
        `TOTAL TIME  ${formatRunTime(data.totalTimeMs ?? 0)}`,
      ].join('\n'),
      centerCopyFontSize: '17px',
      centerCopyLineSpacing: 4,
      centerCopyY: 296,
      footerCopy: 'PRESS ENTER OR SPACE TO START A NEW RUN',
      infoTitle: 'RUN SUMMARY',
      infoLines: [
        'The otter cleared the full five-level run.',
        'Ferrets stayed trapped in the hidden territory.',
        'Chickens kept to the safe edge and open ground.',
      ],
    };
  }

  if (data.mode === 'gameOver') {
    return {
      accent: RETRO_COLORS.danger,
      banner: 'RUN INTERRUPTED',
      subtitle: 'GAME OVER',
      centerCopy: [
        `REACHED LEVEL ${data.levelNumber ?? 1} OF ${totalLevels}`,
        `TOTAL TIME  ${formatRunTime(data.totalTimeMs ?? 0)}`,
      ].join('\n'),
      centerCopyY: 306,
      footerCopy: 'PRESS ENTER OR SPACE TO TRY AGAIN',
      infoTitle: 'FIELD NOTES',
      infoLines: [
        'Ferrets threaten hidden paths and unfinished trails.',
        'Chickens patrol only revealed space and the safe edge.',
        'One clean route back to safety completes a capture.',
      ],
    };
  }

  return {
    accent: RETRO_COLORS.warning,
    banner: 'RETRO ARCADE EDITION',
    subtitle: 'CLAIM THE HIDDEN FIELD',
    centerCopy: [
      'CUT THROUGH HIDDEN SPACE AND CLOSE THE LOOP',
      'CAPTURE 75% OF EACH LEVEL TO ADVANCE',
    ].join('\n'),
    centerCopyY: 306,
    footerCopy: 'PRESS ENTER OR SPACE TO START',
    infoTitle: 'RULES OF THE BOARD',
    infoLines: [
      'Otter: player avatar with safe-edge starts and trail captures.',
      'Ferrets: hidden territory only, dangerous to open trails.',
      'Chickens: revealed territory and boundary only.',
    ],
  };
}

function updateMenuDebugSnapshot(scene, data) {
  if (!isDebugSurfaceEnabled()) {
    cleanupMenuDebugSnapshot();
    return;
  }

  setDebugWindowValue(DEBUG_WINDOW_KEYS.menuState, {
    levelNumber: data.levelNumber ?? null,
    livesRemaining: data.livesRemaining ?? null,
    mode: data.mode ?? 'menu',
    revealPercent: data.revealPercent ?? null,
    soundEnabled: scene.game.registry?.get?.('audioEnabled') ?? true,
    totalTimeMs: data.totalTimeMs ?? null,
  });
}

function cleanupMenuDebugSnapshot() {
  clearDebugWindowValue(DEBUG_WINDOW_KEYS.menuState);
}

function isHandledMenuKey(code) {
  return code === 'Enter' || code === 'Space' || code === 'KeyM';
}

function getMenuLayout(width, height) {
  const outerPanel = {
    x: 74,
    y: 70,
    width: width - 148,
    height: height - 140,
  };
  const heroPanel = {
    x: 118,
    y: 166,
    width: width - 236,
    height: 214,
  };
  const infoPanel = {
    x: 118,
    y: 410,
    width: width - 236,
    height: 200,
  };

  return {
    outerPanel,
    heroPanel,
    infoPanel,
    bannerY: outerPanel.y + 42,
    titleY: heroPanel.y + 44,
    subtitleY: heroPanel.y + 102,
    centerCopyY: heroPanel.y + 140,
    footerY: outerPanel.y + outerPanel.height - 40,
  };
}

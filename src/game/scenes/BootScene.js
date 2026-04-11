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
import { hideHud } from '../hudRenderer.js';
import { formatRunTime } from '../runTimer.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.isStarting = false;
    this.soundStatusText = null;
    this.startHandler = null;
  }

  preload() {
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

    ensureRetroTextures(this);
    hideHud();
    updateMenuDebugSnapshot(data);
    this.cameras.main.setBackgroundColor(RETRO_COLORS.background);

    drawMenuBackground(this, graphics, accent, width, height);
    drawPanelFrame(graphics, 74, 70, width - 148, height - 140, accent);
    drawPanelFrame(graphics, 118, 166, width - 236, 214, accent);
    drawPanelFrame(graphics, 118, 410, width - 236, 200, RETRO_COLORS.boundaryGlow);

    this.add
      .text(width / 2, 112, menuContent.banner, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '14px',
        color: RETRO_COLORS.textSecondary,
        letterSpacing: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 210, 'OTTER XONIX', {
        fontFamily: '"Palatino Linotype", "Book Antiqua", serif',
        fontSize: '62px',
        color: RETRO_COLORS.textPrimary,
        stroke: '#091116',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 268, menuContent.subtitle, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '20px',
        color: Phaser.Display.Color.IntegerToColor(accent).rgba,
        align: 'center',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 344, menuContent.centerCopy, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '22px',
        color: RETRO_COLORS.textPrimary,
        align: 'center',
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    this.add
      .text(146, 442, menuContent.infoTitle, {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '15px',
        color: RETRO_COLORS.textSecondary,
        letterSpacing: 3,
      });

    this.add.text(146, 482, menuContent.infoLines.join('\n'), {
      fontFamily: '"Lucida Console", "Courier New", monospace',
      fontSize: '20px',
      color: RETRO_COLORS.textPrimary,
      lineSpacing: 12,
    });

    this.soundStatusText = this.add
      .text(width - 146, 604, '', {
        fontFamily: '"Lucida Console", "Courier New", monospace',
        fontSize: '18px',
        color: '#fff3c8',
        align: 'right',
      })
      .setOrigin(1, 0.5);

    const prompt = this.add
      .text(width / 2, 664, menuContent.footerCopy, {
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

    addMenuIcons(this, accent);
    this.updateSoundStatusText();
    this.playMenuEntryCue(data);
    this.registerStartInput();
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

function addMenuIcons(scene, accent) {
  scene.add
    .image(190, 214, RETRO_TEXTURE_KEYS.otter)
    .setDisplaySize(48, 48)
    .setTint(accent === RETRO_COLORS.danger ? 0xffffff : 0xfff5dc);
  scene.add.image(836, 214, RETRO_TEXTURE_KEYS.ferret).setDisplaySize(48, 48);
  scene.add.image(882, 226, RETRO_TEXTURE_KEYS.chicken).setDisplaySize(48, 48);
}

function preloadEntitySprite(scene, textureKey, assetPath) {
  if (scene.textures.exists(textureKey)) {
    return;
  }

  scene.load.image(textureKey, assetPath);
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
      footerCopy: 'PRESS ENTER OR SPACE TO START A NEW RUN',
      infoTitle: 'RUN SUMMARY',
      infoLines: [
        'The otter brought every mural into the light.',
        'Ferrets stayed trapped in the hidden riverbeds.',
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
        `REVEAL BEFORE DEFEAT  ${formatPercent(data.revealPercent ?? 0)}`,
        `LAST HIT  ${(data.lastDeathReason ?? 'enemy contact').toUpperCase()}`,
        `TOTAL TIME  ${formatRunTime(data.totalTimeMs ?? 0)}`,
      ].join('\n'),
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
    subtitle: 'REVEAL THE RIVER ART',
    centerCopy: [
      `PLAY ${totalLevels} SEQUENTIAL LEVELS`,
      'CARVE THROUGH HIDDEN SPACE AND RETURN TO SAFETY',
      'REVEAL 75.0% OF EACH IMAGE TO ADVANCE',
    ].join('\n'),
    footerCopy: 'PRESS ENTER OR SPACE TO START',
    infoTitle: 'RULES OF THE BOARD',
    infoLines: [
      'Otter: player avatar with safe-edge starts and trail captures.',
      'Ferrets: hidden territory only, dangerous to open trails.',
      'Chickens: revealed territory and boundary only.',
    ],
  };
}

function updateMenuDebugSnapshot(data) {
  if (typeof window === 'undefined') {
    return;
  }

  window.__otterXonixMenuState = {
    levelNumber: data.levelNumber ?? null,
    livesRemaining: data.livesRemaining ?? null,
    mode: data.mode ?? 'menu',
    revealPercent: data.revealPercent ?? null,
    soundEnabled: window.__otterXonixGame?.registry?.get?.('audioEnabled') ?? true,
    totalTimeMs: data.totalTimeMs ?? null,
  };
}

function isHandledMenuKey(code) {
  return code === 'Enter' || code === 'Space' || code === 'KeyM';
}

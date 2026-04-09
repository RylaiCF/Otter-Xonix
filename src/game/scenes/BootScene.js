import Phaser from 'phaser';
import { createFreshRunState, getTotalLevelCount, LEVELS } from '../levels.js';
import { formatRunTime } from '../runTimer.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.startHandler = null;
  }

  preload() {
    LEVELS.forEach((level) => {
      if (this.textures.exists(level.backgroundKey)) {
        return;
      }

      this.load.image(level.backgroundKey, level.backgroundImage);
    });
  }

  create(data = {}) {
    const { width, height } = this.scale;
    const frameInset = 36;
    const menuContent = buildMenuContent(data, getTotalLevelCount());
    const subtitle = menuContent.subtitle;
    const centerCopy = menuContent.centerCopy;
    const footerCopy = menuContent.footerCopy;
    updateMenuDebugSnapshot(data);

    this.cameras.main.setBackgroundColor('#102625');

    const graphics = this.add.graphics();

    graphics.fillGradientStyle(0x1d4742, 0x1d4742, 0x0e2223, 0x0e2223, 1);
    graphics.fillRect(0, 0, width, height);

    graphics.lineStyle(3, 0xcbe8d8, 0.55);
    graphics.strokeRoundedRect(
      frameInset,
      frameInset,
      width - frameInset * 2,
      height - frameInset * 2,
      24,
    );

    graphics.lineStyle(1, 0x8fc5ae, 0.25);
    graphics.strokeRoundedRect(72, 96, width - 144, height - 196, 16);

    graphics.fillStyle(0x264f49, 0.78);
    graphics.fillRoundedRect(96, 122, width - 192, 308, 18);

    graphics.fillStyle(0x163634, 0.92);
    graphics.fillRoundedRect(96, 462, width - 192, 172, 18);

    this.add
      .text(width / 2, 156, 'OTTER XONIX', {
        fontFamily: 'Georgia, Times New Roman, serif',
        fontSize: '54px',
        color: '#f5efe2',
        letterSpacing: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 220, subtitle, {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: '20px',
        color: '#9ad1b4',
        letterSpacing: 2,
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        286,
        centerCopy,
        {
          fontFamily: 'Trebuchet MS, Arial, sans-serif',
          fontSize: '24px',
          color: '#ebf4eb',
          align: 'center',
          lineSpacing: 10,
        },
      )
      .setOrigin(0.5);

    this.add
      .text(132, 494, 'Design anchors', {
        fontFamily: 'Georgia, Times New Roman, serif',
        fontSize: '28px',
        color: '#f5efe2',
      })
      .setOrigin(0, 0.5);

    this.add.text(
      132,
      540,
      [
        'Otter reveals sections of level images across five levels.',
        'Ferrets move only through hidden territory.',
        'Chickens move through revealed territory and the safe boundary.',
        'A hit on the otter or an unfinished trail costs one life.',
      ],
      {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: '22px',
        color: '#dbe9de',
        lineSpacing: 12,
      },
    );

    this.add
      .text(width / 2, height - 58, footerCopy, {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: '18px',
        color: '#8fc5ae',
        letterSpacing: 1,
      })
      .setOrigin(0.5);

    this.registerStartInput();
  }

  registerStartInput() {
    this.startHandler = (event) => {
      if (event.code !== 'Enter' && event.code !== 'Space') {
        return;
      }

      this.scene.start('GameScene', createFreshRunState());
    };

    this.input.keyboard.on('keydown', this.startHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard.off('keydown', this.startHandler);
    });
  }
}

function formatPercent(percent) {
  return `${percent.toFixed(1)}%`;
}

function buildMenuContent(data, totalLevels) {
  if (data.mode === 'victory') {
    return {
      subtitle: 'Victory: the full river run is complete.',
      centerCopy: [
        `You cleared all ${totalLevels} levels.`,
        `Lives remaining: ${data.livesRemaining ?? 1}.`,
        `Final reveal: ${formatPercent(data.revealPercent ?? 0)}.`,
        `Total time: ${formatRunTime(data.totalTimeMs ?? 0)}.`,
      ].join('\n'),
      footerCopy: 'Press Enter or Space to start a new run',
    };
  }

  if (data.mode === 'gameOver') {
    return {
      subtitle: 'Game over: the ferrets and chickens won this run.',
      centerCopy: [
        `Reached level ${data.levelNumber ?? 1} of ${totalLevels}.`,
        `Revealed before defeat: ${formatPercent(data.revealPercent ?? 0)}.`,
        `Last life lost to ${data.lastDeathReason ?? 'enemy contact'}.`,
        `Total time: ${formatRunTime(data.totalTimeMs ?? 0)}.`,
      ].join('\n'),
      footerCopy: 'Press Enter or Space to start a new run',
    };
  }

  return {
    subtitle: 'Milestone 6 prototype menu',
    centerCopy: [
      'Five sequential levels are now playable.',
      'A gameplay HUD tracks lives, reveal progress, level, and total run time.',
      'Press start to load level 1 and reveal 75% of each background.',
    ].join('\n'),
    footerCopy: 'Press Enter or Space to start the 5-level run',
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
    totalTimeMs: data.totalTimeMs ?? null,
  };
}

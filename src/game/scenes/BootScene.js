import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.startHandler = null;
  }

  create(data = {}) {
    const { width, height } = this.scale;
    const frameInset = 36;
    const showGameOver = data.gameOver === true;
    const subtitle = showGameOver
      ? 'Game over: the ferrets and chickens won this round.'
      : 'Milestone 4 debug menu';
    const centerCopy = showGameOver
      ? `Revealed before defeat: ${formatPercent(data.revealPercent ?? 0)}\nLast life lost to ${data.lastDeathReason ?? 'enemy contact'}.`
      : 'Deterministic enemies, life loss, and debug-friendly territory rules are now playable.';
    const footerCopy = showGameOver
      ? 'Press Enter or Space to start a new run'
      : 'Press Enter or Space to start';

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
        'Otter reveals sections of level images.',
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

      this.scene.start('GameScene');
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

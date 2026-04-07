import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    const { width, height } = this.scale;
    const frameInset = 36;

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
      .text(width / 2, 220, 'Phaser bootstrap shell', {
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
        'A fixed-size canvas is ready.\nGameplay systems, level reveal logic, and enemy behavior come later.',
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
        'Chickens move only through revealed territory.',
        'Desktop keyboard controls at 1024x768.',
      ],
      {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: '22px',
        color: '#dbe9de',
        lineSpacing: 12,
      },
    );

    this.add
      .text(width / 2, height - 58, 'Bootstrap build only', {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: '18px',
        color: '#8fc5ae',
        letterSpacing: 1,
      })
      .setOrigin(0.5);
  }
}

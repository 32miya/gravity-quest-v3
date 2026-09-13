import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { AudioManager } from '../audio/AudioManager';

// 旧版のタイトル画面(はじめから/ぼうけんのしょ/ふっかつのじゅもん/ぼうけんのしょを消す)
// のうち、この縦切りプロトタイプでは「はじめから」のみ実装する。
// 他の選択肢はメニューとして表示だけし、未実装であることを明示する。
export class TitleScene extends Phaser.Scene {
  private cursorIndex = 0;
  private readonly menuLabels = ['はじめから', 'ぼうけんのしょ (未実装)', 'ふっかつのじゅもん (未実装)'];
  private menuTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('Title');
  }

  create(): void {
    AudioManager.playBgm(this, 'title');

    const { width, height } = this.scale;
    this.add.text(width / 2, height * 0.3, 'GRAVITY QUEST', {
      fontSize: '28px',
      color: '#ffd060',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.3 + 34, 'v3 プロトタイプ (Phaser + TypeScript)', {
      fontSize: '12px',
      color: '#a0c0ff',
    }).setOrigin(0.5);

    this.menuTexts = this.menuLabels.map((label, i) =>
      this.add.text(width / 2, height * 0.55 + i * 30, label, {
        fontSize: '16px',
        color: '#ffffff',
      }).setOrigin(0.5)
    );

    this.updateCursor();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-UP', () => this.moveCursor(-1));
      keyboard.on('keydown-DOWN', () => this.moveCursor(1));
      keyboard.on('keydown-ENTER', () => this.confirm());
      keyboard.on('keydown-SPACE', () => this.confirm());
    }

    this.menuTexts.forEach((text, i) => {
      text.setInteractive({ useHandCursor: true });
      text.on('pointerdown', () => {
        this.cursorIndex = i;
        this.updateCursor();
        this.confirm();
      });
    });
  }

  private moveCursor(delta: number): void {
    this.cursorIndex = (this.cursorIndex + delta + this.menuLabels.length) % this.menuLabels.length;
    this.updateCursor();
    AudioManager.playSe(this, 'cursor');
  }

  private updateCursor(): void {
    this.menuTexts.forEach((text, i) => {
      text.setText((i === this.cursorIndex ? '▶ ' : '　') + this.menuLabels[i]);
      text.setColor(i === this.cursorIndex ? '#ffe080' : '#ffffff');
    });
  }

  private confirm(): void {
    AudioManager.playSe(this, 'decision');
    if (this.cursorIndex === 0) {
      GameState.instance.startNewGame('ゆうしゃ');
      this.scene.start('Field');
    }
    // 他の選択肢は縦切りプロトタイプの範囲外のため何もしない
  }
}

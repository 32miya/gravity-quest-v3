import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { AudioManager } from '../audio/AudioManager';
import { tryApplyPassword } from '../save/password';
import { DEFAULT_PARTY_NAMES } from '../data/party';

// 旧版の初期パーティ4人の職業(src/data/party.tsの並び順と対応)。
const STARTING_JOBS = ['勇者', '戦士', '僧侶', '魔法使い'];

// 旧版のタイトル画面(はじめから/ぼうけんのしょ/ふっかつのじゅもん/ぼうけんのしょを消す)
// のうち、この縦切りプロトタイプでは「はじめから」と「ふっかつのじゅもん」を実装する。
// 「ぼうけんのしょ」(localStorageへの自動セーブ/オートロード)は範囲外。
export class TitleScene extends Phaser.Scene {
  private cursorIndex = 0;
  private readonly menuLabels = ['はじめから', 'ぼうけんのしょ (未実装)', 'ふっかつのじゅもん'];
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private noticeText?: Phaser.GameObjects.Text;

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

    this.noticeText = this.add
      .text(width / 2, height * 0.55 + this.menuLabels.length * 30 + 16, '', {
        fontSize: '12px',
        color: '#ff8080',
      })
      .setOrigin(0.5);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      // ゲームオーバーでタイトルに戻るたびcreate()が呼ばれるため、以前の登録を
      // 消さずにonすると入力が二重に処理されてしまう。毎回removeAllListenersする。
      keyboard.removeAllListeners();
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
      // 旧版の「はじめから」選択時の名前入力(4人全員、空白なら既定名のまま、
      // 最大4文字)をそのまま移植したもの。
      const names = STARTING_JOBS.map((job, i) => {
        const defaultName = DEFAULT_PARTY_NAMES[i];
        const input = window.prompt(`${job} の名前を決めてください\n（最大4文字）\n空白で「${defaultName}」`, defaultName);
        if (input !== null && input.trim() !== '') return input.trim().substring(0, 4);
        return defaultName;
      });
      GameState.instance.startNewGame(names);
      this.scene.start('Field', { showPrologue: true });
    } else if (this.cursorIndex === 2) {
      const input = window.prompt('ふっかつのじゅもんを にゅうりょくしてください。');
      if (input === null) return;
      if (tryApplyPassword(input)) {
        this.scene.start('Field');
      } else if (this.noticeText) {
        this.noticeText.setText('じゅもんが ちがいます。');
      }
    }
    // 「ぼうけんのしょ」は縦切りプロトタイプの範囲外のため何もしない
  }
}

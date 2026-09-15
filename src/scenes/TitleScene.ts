import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { AudioManager } from '../audio/AudioManager';
import { tryApplyPassword, hasAdventureBook, loadAdventureBook, deleteAdventureBook } from '../save/password';
import { DEFAULT_PARTY_NAMES } from '../data/party';
import { showTextInputModal } from '../ui/textInputModal';

// 旧版の初期パーティ4人の職業(src/data/party.tsの並び順と対応)。
const STARTING_JOBS = ['勇者', '戦士', '僧侶', '魔法使い'];

// 旧版のタイトル画面(はじめから/ぼうけんのしょ/ふっかつのじゅもん/
// ぼうけんのしょを消す、index.html 18172行)を移植したもの。
// 「ぼうけんのしょ」は旧版のlocalStorage.setItem('gravity_quest_save',...)相当の
// 仕組み(src/save/password.ts参照、神父で「おいのり」した時点の状態を保存し、
// ブラウザのデータを消さない限りタイトルから読み込める)を実装する。
export class TitleScene extends Phaser.Scene {
  private cursorIndex = 0;
  private readonly menuLabels = ['はじめから', 'ぼうけんのしょ', 'ふっかつのじゅもん', 'ぼうけんのしょを消す'];
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private noticeText?: Phaser.GameObjects.Text;
  private busy = false;

  constructor() {
    super('Title');
  }

  create(): void {
    AudioManager.playBgm(this, 'title');
    this.busy = false;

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
      this.add.text(width / 2, height * 0.5 + i * 30, label, {
        fontSize: '16px',
        color: '#ffffff',
      }).setOrigin(0.5)
    );

    this.updateCursor();

    this.noticeText = this.add
      .text(width / 2, height * 0.5 + this.menuLabels.length * 30 + 16, '', {
        fontSize: '12px',
        color: '#ff8080',
        align: 'center',
        wordWrap: { width: width * 0.8 },
      })
      .setOrigin(0.5, 0);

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
    if (this.busy) return;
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
    if (this.busy) return;
    AudioManager.playSe(this, 'decision');
    if (this.cursorIndex === 0) void this.startNewGame();
    else if (this.cursorIndex === 1) this.continueAdventureBook();
    else if (this.cursorIndex === 2) void this.enterPassword();
    else if (this.cursorIndex === 3) this.clearAdventureBook();
  }

  // 旧版の「はじめから」選択時の名前入力(4人全員、空白なら既定名のまま、
  // 最大4文字)をそのまま移植したもの。入力欄は旧版のshowCustomDialog('prompt')と
  // 同じくゲーム画面中央に表示する(src/ui/textInputModal.ts参照)。
  private async startNewGame(): Promise<void> {
    this.busy = true;
    const names: string[] = [];
    for (let i = 0; i < STARTING_JOBS.length; i++) {
      const job = STARTING_JOBS[i];
      const defaultName = DEFAULT_PARTY_NAMES[i];
      const input = await showTextInputModal(this, `${job} の名前を決めてください\n（最大4文字）\n空白で「${defaultName}」`, defaultName, 4);
      names.push(input !== null && input.trim() !== '' ? input.trim().substring(0, 4) : defaultName);
    }
    this.busy = false;
    GameState.instance.startNewGame(names);
    this.scene.start('Field', { showPrologue: true });
  }

  // 旧版の「ぼうけんのしょ」(localStorageに保存された、神父で最後に「おいのり」
  // した時点の状態を読み込む)を移植したもの。
  private continueAdventureBook(): void {
    if (!hasAdventureBook()) {
      this.noticeText?.setText('ぼうけんのしょ が ありません。');
      return;
    }
    if (loadAdventureBook()) {
      this.scene.start('Field');
    } else {
      this.noticeText?.setText('ぼうけんのしょ の データが\nこわれているようです。');
    }
  }

  private async enterPassword(): Promise<void> {
    this.busy = true;
    const input = await showTextInputModal(this, 'ふっかつのじゅもんを\nにゅうりょくしてください。');
    this.busy = false;
    if (input === null) return;
    if (tryApplyPassword(input)) {
      this.scene.start('Field');
    } else if (this.noticeText) {
      this.noticeText.setText('じゅもんが ちがいます。');
    }
  }

  // 旧版の「ぼうけんのしょを消す」(確認ダイアログ→localStorage.removeItem)を
  // 移植したもの。
  private clearAdventureBook(): void {
    if (!hasAdventureBook()) {
      this.noticeText?.setText('ぼうけんのしょ が ありません。');
      return;
    }
    const ok = window.confirm('本当に ぼうけんのしょ（セーブデータ）を\n消してもよろしいですか？\n（この操作は取り消せません）');
    if (!ok) return;
    deleteAdventureBook();
    this.noticeText?.setText('ぼうけんのしょ は\n完全に消し去られました。');
  }
}

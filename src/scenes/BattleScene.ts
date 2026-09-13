import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MONSTERS } from '../data/monsters';
import type { MonsterDef } from '../data/types';

// 旧版のexecuteBattle()は数千行規模のバトル処理と描画が1関数に混在していたが、
// ここではPhaserのSceneとして戦闘を独立させ、状態(HP等)はGameStateに、
// 表示はこのクラス内のGameObjectだけが責務を持つよう分離する。
export class BattleScene extends Phaser.Scene {
  private monster!: MonsterDef;
  private monsterHp = 0;
  private monsterSprite!: Phaser.GameObjects.Sprite;
  private logText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private commandTexts: Phaser.GameObjects.Text[] = [];
  private cursorIndex = 0;
  private busy = false;

  constructor() {
    super('Battle');
  }

  init(data: { monsterId: string }): void {
    this.monster = MONSTERS[data.monsterId] ?? MONSTERS.slime;
    this.monsterHp = this.monster.maxHp;
    this.busy = false;
    this.cursorIndex = 0;
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);

    this.monsterSprite = this.add.sprite(width / 2, height * 0.35, this.monster.id);
    // 実素材(モンスターごとに解像度が異なる)をバトル画面の横幅に収まる大きさへ正規化
    this.monsterSprite.setScale((width * 0.42) / this.monsterSprite.width);
    const spriteHalfH = (this.monsterSprite.displayHeight) / 2;
    this.add.text(width / 2, height * 0.35 - spriteHalfH - 16, this.monster.name, {
      fontSize: '16px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.hpText = this.add.text(width / 2, height * 0.35 + spriteHalfH + 16, '', {
      fontSize: '13px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.logText = this.add.text(16, height * 0.6, '', {
      fontSize: '13px',
      color: '#ffffff',
      wordWrap: { width: width - 32 },
    });

    const commands = ['たたかう', 'にげる'];
    this.commandTexts = commands.map((label, i) =>
      this.add.text(24, height - 60 + i * 24, label, { fontSize: '15px', color: '#ffffff' })
    );

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-UP', () => this.moveCursor(-1));
      keyboard.on('keydown-DOWN', () => this.moveCursor(1));
      keyboard.on('keydown-ENTER', () => this.confirmCommand());
      keyboard.on('keydown-SPACE', () => this.confirmCommand());
    }

    this.updateHpDisplay();
    this.updateCursor();
    this.log(`${this.monster.name}が あらわれた！`);
  }

  private moveCursor(delta: number): void {
    if (this.busy) return;
    this.cursorIndex = (this.cursorIndex + delta + this.commandTexts.length) % this.commandTexts.length;
    this.updateCursor();
  }

  private updateCursor(): void {
    this.commandTexts.forEach((text, i) => {
      text.setColor(i === this.cursorIndex ? '#ffe080' : '#ffffff');
      text.setText((i === this.cursorIndex ? '▶ ' : '　') + (i === 0 ? 'たたかう' : 'にげる'));
    });
  }

  private confirmCommand(): void {
    if (this.busy) return;
    if (this.cursorIndex === 0) this.playerAttack();
    else this.tryEscape();
  }

  private updateHpDisplay(): void {
    this.hpText.setText(`HP ${Math.max(0, this.monsterHp)}/${this.monster.maxHp}`);
  }

  private log(msg: string): void {
    this.logText.setText(msg);
  }

  private playerAttack(): void {
    this.busy = true;
    const state = GameState.instance;
    const hero = state.party[0];
    const damage = Math.max(1, hero.atk - this.monster.def);
    this.monsterHp -= damage;
    this.updateHpDisplay();
    this.log(`${hero.name}の こうげき！\n${this.monster.name}に ${damage}の ダメージ！`);

    this.tweens.add({
      targets: this.monsterSprite,
      x: this.monsterSprite.x + 8,
      duration: 40,
      yoyo: true,
      repeat: 2,
    });

    this.time.delayedCall(900, () => {
      if (this.monsterHp <= 0) {
        this.onVictory();
      } else {
        this.monsterTurn();
      }
    });
  }

  private monsterTurn(): void {
    const state = GameState.instance;
    const hero = state.party[0];
    const damage = Math.max(1, this.monster.atk - hero.def);
    hero.hp = Math.max(0, hero.hp - damage);
    this.log(`${this.monster.name}の こうげき！\n${hero.name}は ${damage}の ダメージを うけた！`);

    this.time.delayedCall(900, () => {
      this.busy = false;
      if (hero.hp <= 0) this.onDefeat();
    });
  }

  private tryEscape(): void {
    this.busy = true;
    this.log('うまく にげきれた！');
    this.time.delayedCall(700, () => this.scene.start('Field'));
  }

  private onVictory(): void {
    const state = GameState.instance;
    state.gold += this.monster.gold;
    state.exp += this.monster.exp;
    this.log(`${this.monster.name}を たおした！\n${this.monster.exp}の けいけんちと ${this.monster.gold}Gを てにいれた！`);
    this.time.delayedCall(1400, () => this.scene.start('Field'));
  }

  private onDefeat(): void {
    this.log('パーティは ぜんめつしてしまった……');
    this.time.delayedCall(1400, () => this.scene.start('Title'));
  }
}

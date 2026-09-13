import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MONSTERS } from '../data/monsters';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { effectiveAtk, effectiveDef, mostInjuredAlly, deadAlly } from '../battle/stats';
import type { MonsterDef, PartyMember } from '../data/types';

interface MenuOption {
  label: string;
  disabled?: boolean;
  action: () => void;
}

// 旧版のexecuteBattle()は数千行規模のバトル処理と描画が1関数に混在していたが、
// ここではPhaserのSceneとして戦闘を独立させ、状態(HP等)はGameStateに、
// 表示はこのクラス内のGameObjectだけが責務を持つよう分離する。
//
// 旧版のdata-party(4人パーティ: 勇者/戦士/僧侶/魔法使い)と本物の魔法/道具
// データ(src/data/spells.ts, items.ts)を使い、たたかう/まほう/どうぐ/にげる の
// 4コマンドで各生存メンバーが行動する。ダメージ計算は旧版のgetAtk()/getDef()
// (装備補正込み)をsrc/battle/stats.tsに移植して使用している。
export class BattleScene extends Phaser.Scene {
  private monster!: MonsterDef;
  private monsterHp = 0;
  private monsterSprite!: Phaser.GameObjects.Sprite;
  private logText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private partyStatusText!: Phaser.GameObjects.Text;
  private menuTexts: Phaser.GameObjects.Text[] = [];
  private menuOptions: MenuOption[] = [];
  private cursorIndex = 0;
  private busy = false;

  private turnOrder: PartyMember[] = [];
  private turnIndex = 0;

  constructor() {
    super('Battle');
  }

  init(data: { monsterId: string }): void {
    this.monster = MONSTERS[data.monsterId] ?? MONSTERS.slime;
    this.monsterHp = this.monster.maxHp;
    this.busy = false;
    this.cursorIndex = 0;
    this.turnIndex = 0;
    this.turnOrder = [];
  }

  create(): void {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);

    this.monsterSprite = this.add.sprite(width / 2, height * 0.28, this.monster.id);
    this.monsterSprite.setScale((width * 0.38) / this.monsterSprite.width);
    const spriteHalfH = this.monsterSprite.displayHeight / 2;
    this.add.text(width / 2, height * 0.28 - spriteHalfH - 14, this.monster.name, {
      fontSize: '16px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.hpText = this.add.text(width / 2, height * 0.28 + spriteHalfH + 14, '', {
      fontSize: '13px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.partyStatusText = this.add.text(16, height * 0.48, '', {
      fontSize: '12px',
      color: '#ffffff',
      lineSpacing: 3,
    });

    this.logText = this.add.text(16, height * 0.66, '', {
      fontSize: '13px',
      color: '#ffffff',
      wordWrap: { width: width - 32 },
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-UP', () => this.moveCursor(-1));
      keyboard.on('keydown-DOWN', () => this.moveCursor(1));
      keyboard.on('keydown-ENTER', () => this.confirmMenu());
      keyboard.on('keydown-SPACE', () => this.confirmMenu());
    }

    this.updateHpDisplay();
    this.updatePartyStatus();
    this.log(`${this.monster.name}が あらわれた！`);
    this.time.delayedCall(700, () => this.startRound());
  }

  private get party(): PartyMember[] {
    return GameState.instance.party;
  }

  private startRound(): void {
    this.turnOrder = this.party.filter((m) => m.hp > 0);
    this.turnIndex = 0;
    this.promptNextActor();
  }

  private promptNextActor(): void {
    if (this.monsterHp <= 0) return;
    if (this.turnIndex >= this.turnOrder.length) {
      this.monsterTurn();
      return;
    }
    const actor = this.turnOrder[this.turnIndex];
    if (actor.hp <= 0) {
      this.turnIndex++;
      this.promptNextActor();
      return;
    }
    this.log(`${actor.name}は どうする？`);
    this.showMainMenu(actor);
  }

  // ── メニュー表示(共通) ──────────────────────────────────────────
  private setMenu(options: MenuOption[]): void {
    this.menuOptions = options;
    this.cursorIndex = 0;
    this.menuTexts.forEach((t) => t.destroy());
    const { height } = this.scale;
    const baseY = height - 20 - options.length * 20;
    this.menuTexts = options.map((opt, i) =>
      this.add.text(24, baseY + i * 20, '', { fontSize: '14px', color: opt.disabled ? '#777777' : '#ffffff' })
    );
    this.updateMenuCursor();
  }

  private updateMenuCursor(): void {
    this.menuTexts.forEach((text, i) => {
      const opt = this.menuOptions[i];
      const isCursor = i === this.cursorIndex;
      text.setColor(opt.disabled ? '#777777' : isCursor ? '#ffe080' : '#ffffff');
      text.setText((isCursor ? '▶ ' : '　') + opt.label);
    });
  }

  private moveCursor(delta: number): void {
    if (this.busy || this.menuOptions.length === 0) return;
    const n = this.menuOptions.length;
    this.cursorIndex = (this.cursorIndex + delta + n) % n;
    this.updateMenuCursor();
  }

  private confirmMenu(): void {
    if (this.busy || this.menuOptions.length === 0) return;
    const opt = this.menuOptions[this.cursorIndex];
    if (opt.disabled) return;
    opt.action();
  }

  private clearMenu(): void {
    this.menuTexts.forEach((t) => t.destroy());
    this.menuTexts = [];
    this.menuOptions = [];
  }

  // ── メインコマンド ──────────────────────────────────────────────
  private showMainMenu(actor: PartyMember): void {
    this.setMenu([
      { label: 'たたかう', action: () => this.commandAttack(actor) },
      { label: 'まほう', action: () => this.showSpellMenu(actor) },
      { label: 'どうぐ', action: () => this.showItemMenu(actor) },
      { label: 'にげる', action: () => this.commandFlee() },
    ]);
  }

  private showSpellMenu(actor: PartyMember): void {
    // field(移動系)呪文は戦闘中は使用不可(旧版もフィールド専用)
    const usable = actor.spells.filter((id) => SPELLS[id] && SPELLS[id].type !== 'field');
    if (usable.length === 0) {
      this.log(`${actor.name}は つかえる 呪文が ない！`);
      this.time.delayedCall(700, () => this.showMainMenu(actor));
      return;
    }
    const options: MenuOption[] = usable.map((id) => {
      const spell = SPELLS[id];
      const disabled = actor.mp < spell.mp;
      return {
        label: `${spell.name}(MP${spell.mp})`,
        disabled,
        action: () => this.castSpell(actor, spell.id),
      };
    });
    options.push({ label: 'もどる', action: () => this.showMainMenu(actor) });
    this.setMenu(options);
  }

  private showItemMenu(actor: PartyMember): void {
    if (actor.inventory.length === 0) {
      this.log(`${actor.name}は どうぐを 持っていない！`);
      this.time.delayedCall(700, () => this.showMainMenu(actor));
      return;
    }
    const options: MenuOption[] = actor.inventory.map((itemId, idx) => {
      const item = ITEMS[itemId];
      return { label: item ? item.name : itemId, action: () => this.useItem(actor, idx) };
    });
    options.push({ label: 'もどる', action: () => this.showMainMenu(actor) });
    this.setMenu(options);
  }

  // ── 行動実行 ──────────────────────────────────────────────────
  private commandAttack(actor: PartyMember): void {
    this.clearMenu();
    this.busy = true;
    const damage = Math.max(1, effectiveAtk(actor) - this.monster.def);
    this.monsterHp -= damage;
    this.updateHpDisplay();
    this.log(`${actor.name}の こうげき！\n${this.monster.name}に ${damage}の ダメージ！`);
    this.punchMonster();
    this.time.delayedCall(800, () => this.afterActorTurn());
  }

  private castSpell(actor: PartyMember, spellId: string): void {
    const spell = SPELLS[spellId];
    this.clearMenu();
    this.busy = true;
    actor.mp -= spell.mp;

    if (spell.type === 'attack') {
      const damage = Math.max(1, spell.value);
      this.monsterHp -= damage;
      this.updateHpDisplay();
      this.log(`${actor.name}は ${spell.name}を となえた！\n${this.monster.name}に ${damage}の ダメージ！`);
      this.punchMonster();
    } else if (spell.type === 'heal') {
      if (spellId === 'zaorn') {
        const target = deadAlly(this.party);
        if (target) {
          target.hp = Math.min(target.maxHp, spell.value);
          this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}は いきかえった！`);
        } else {
          this.log(`${actor.name}は ${spell.name}を となえたが、\n対象が いなかった……`);
        }
      } else {
        const target = mostInjuredAlly(this.party);
        if (target) {
          const healed = Math.min(target.maxHp - target.hp, spell.value);
          target.hp += healed;
          this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}の HPが ${healed} かいふくした！`);
        } else {
          this.log(`${actor.name}は ${spell.name}を となえた！`);
        }
      }
      this.updatePartyStatus();
    } else {
      // support(バフ/デバフ)は今回のスコープでは実効果を持たせず、詠唱のみ再現する
      this.log(`${actor.name}は ${spell.name}を となえた！`);
    }
    this.updatePartyStatus();
    this.time.delayedCall(900, () => this.afterActorTurn());
  }

  private useItem(actor: PartyMember, itemIndex: number): void {
    const itemId = actor.inventory[itemIndex];
    const item = ITEMS[itemId];
    this.clearMenu();
    this.busy = true;
    actor.inventory.splice(itemIndex, 1);

    if (item?.effect === 'hp_recovery') {
      const target = mostInjuredAlly(this.party);
      if (target) {
        const healed = Math.min(target.maxHp - target.hp, item.value ?? 0);
        target.hp += healed;
        this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の HPが ${healed} かいふくした！`);
      } else {
        this.log(`${actor.name}は ${item.name}を つかった！`);
      }
    } else {
      this.log(`${actor.name}は ${item ? item.name : itemId}を つかった！`);
    }
    this.updatePartyStatus();
    this.time.delayedCall(900, () => this.afterActorTurn());
  }

  private commandFlee(): void {
    this.clearMenu();
    this.busy = true;
    this.log('うまく にげきれた！');
    this.time.delayedCall(700, () => this.scene.start('Field'));
  }

  private afterActorTurn(): void {
    this.busy = false;
    if (this.monsterHp <= 0) {
      this.onVictory();
      return;
    }
    this.turnIndex++;
    this.promptNextActor();
  }

  private punchMonster(): void {
    this.tweens.add({
      targets: this.monsterSprite,
      x: this.monsterSprite.x + 8,
      duration: 40,
      yoyo: true,
      repeat: 2,
    });
  }

  // ── モンスターのターン ──────────────────────────────────────────
  private monsterTurn(): void {
    this.clearMenu();
    this.busy = true;
    const alive = this.party.filter((m) => m.hp > 0);
    if (alive.length === 0) return;
    const target = alive[Math.floor(Math.random() * alive.length)];
    const damage = Math.max(1, this.monster.atk - effectiveDef(target));
    target.hp = Math.max(0, target.hp - damage);
    this.log(`${this.monster.name}の こうげき！\n${target.name}は ${damage}の ダメージを うけた！`);
    this.updatePartyStatus();

    this.time.delayedCall(900, () => {
      this.busy = false;
      if (this.party.every((m) => m.hp <= 0)) {
        this.onDefeat();
      } else {
        this.startRound();
      }
    });
  }

  // ── 表示更新 ──────────────────────────────────────────────────
  private updateHpDisplay(): void {
    this.hpText.setText(`HP ${Math.max(0, this.monsterHp)}/${this.monster.maxHp}`);
  }

  private updatePartyStatus(): void {
    const lines = this.party.map((m) => {
      const dead = m.hp <= 0 ? '(戦闘不能)' : '';
      const mpPart = m.maxMp > 0 ? ` MP${m.mp}/${m.maxMp}` : '';
      return `${m.name} HP${Math.max(0, m.hp)}/${m.maxHp}${mpPart}${dead}`;
    });
    this.partyStatusText.setText(lines.join('\n'));
  }

  private log(msg: string): void {
    this.logText.setText(msg);
  }

  private onVictory(): void {
    this.clearMenu();
    const state = GameState.instance;
    state.gold += this.monster.gold;
    state.exp += this.monster.exp;
    // 経験値は生存メンバー全員に等分して加算する(旧版の個人別exp管理に合わせる)。
    // レベルアップ処理自体は今回のスコープ外(今後の課題)。
    const alive = this.party.filter((m) => m.hp > 0);
    if (alive.length > 0) {
      const share = Math.floor(this.monster.exp / alive.length);
      alive.forEach((m) => (m.exp += share));
    }
    this.log(`${this.monster.name}を たおした！\n${this.monster.exp}の けいけんちと ${this.monster.gold}Gを てにいれた！`);
    this.time.delayedCall(1400, () => this.scene.start('Field'));
  }

  private onDefeat(): void {
    this.clearMenu();
    this.log('パーティは ぜんめつしてしまった……');
    this.time.delayedCall(1400, () => this.scene.start('Title'));
  }
}

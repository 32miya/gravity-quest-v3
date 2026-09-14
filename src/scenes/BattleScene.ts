import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MONSTERS } from '../data/monsters';
import { BOSSES, BOSS_DEFEAT_FLAG, resolveDynamicBoss } from '../data/bosses';
import { SUBQUEST_MONSTERS } from '../data/subquests';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { mostInjuredAlly, deadAlly } from '../battle/stats';
import { applyLevelUps } from '../battle/leveling';
import { calculateMonsterAttack, calculatePlayerAttack, calculateSpellDamage, getPhysicalReflectPct, statusResistMultiplier } from '../battle/combat';
import { handleBossVictorySQ } from '../data/substories';
import { decideAutoAction, STRATEGY_NAMES, STRATEGY_ORDER } from '../battle/autoBattle';
import type { AutoStrategy } from '../battle/autoBattle';
import { AudioManager, spellCastSeKey } from '../audio/AudioManager';
import type { MonsterDef, PartyMember, SpellDef } from '../data/types';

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
  private autoStrategy: AutoStrategy | null = null;

  private turnOrder: PartyMember[] = [];
  private turnIndex = 0;

  constructor() {
    super('Battle');
  }

  private defeatKey?: string;
  // 勝利後に遷移する処理。通常はFieldへ戻るだけだが、偽王討伐編の連続ボス戦
  // (boss_maou→boss_maou_final)ではここに次の戦闘への遷移を差し替える。
  private nextScene: () => void = () => this.scene.start('Field');
  private onVictoryFlag?: string;
  private rewardItemId?: string;
  private rewardSpellName?: string;
  private rewardSpellJob?: string;

  // スカラ/バイキルト(味方バフ)はPartyMember.tmpAtk/tmpDefに直接持たせるが、
  // ルカニ/マヌーサ(敵デバフ)は1戦闘につきモンスターが1体しかいないため、
  // このシーン側にスカラー値として保持する(旧版のtmpAtk/tmpDefと同じ符号判定)。
  private monsterTmpAtk = 0;
  private monsterTmpAtkTurns = 0;
  private monsterTmpDef = 0;
  private monsterTmpDefTurns = 0;

  // 状態異常(旧版のisPoisoned/tmpSleep/tmpBlindをモンスター側にも移植したもの)。
  // モンスターは1戦闘につき1体しかいないため、PartyMemberのようなオブジェクト
  // フィールドではなくシーン側のスカラー値として保持する。
  private monsterPoisoned = false;
  private monsterTmpSleep = 0;
  private monsterTmpBlind = 0;

  // 「ぜんりょく」コマンド(旧版は全職業共通、1戦闘につき1回だけ使える)。
  // 最大HPの15%を消費し、通常の2倍のダメージを与える。
  private zenryokuUsed = new Set<PartyMember>();

  init(data: {
    monsterId: string;
    defeatKey?: string;
    onVictoryFlag?: string;
    rewardItemId?: string;
    rewardSpellName?: string;
    rewardSpellJob?: string;
  }): void {
    const heroLevel = (GameState.instance.party.find((m) => m.hp > 0) ?? GameState.instance.party[0])?.level ?? 1;
    // BOSSES/MONSTERS由来のオブジェクトは共有レジストリへの参照のため、そのまま
    // 使うとルカニ等のデバフでtraits以外のフィールドを書き換えた際に汚染してしまう。
    // 戦闘ごとに浅いコピーを作って独立させる。
    const found =
      resolveDynamicBoss(data.monsterId, heroLevel) ??
      BOSSES[data.monsterId] ??
      SUBQUEST_MONSTERS[data.monsterId] ??
      MONSTERS[data.monsterId] ??
      MONSTERS.slime;
    this.monster = { ...found };
    this.monsterHp = this.monster.maxHp;
    this.defeatKey = data.defeatKey;
    // ボスは旧版の_GQ_FLAGSと同じ実際のフラグ名を撃破時に立てる(サブクエストの
    // 個別フラグ/報酬が指定されていればそちらを優先する)。
    this.onVictoryFlag = data.onVictoryFlag ?? BOSS_DEFEAT_FLAG[data.monsterId];
    this.rewardItemId = data.rewardItemId;
    this.rewardSpellName = data.rewardSpellName;
    this.rewardSpellJob = data.rewardSpellJob;
    this.busy = false;
    this.cursorIndex = 0;
    this.turnIndex = 0;
    this.turnOrder = [];
    this.autoStrategy = null;
    this.monsterTmpAtk = 0;
    this.monsterTmpAtkTurns = 0;
    this.monsterTmpDef = 0;
    this.monsterTmpDefTurns = 0;
    this.monsterPoisoned = false;
    this.monsterTmpSleep = 0;
    this.monsterTmpBlind = 0;
    this.zenryokuUsed = new Set();
    // 前回の戦闘で残っていたバフ/デバフを持ち越さない(旧版の戦闘終了時リセットに相当)。
    GameState.instance.party.forEach((m) => {
      m.tmpAtk = 0;
      m.tmpAtkTurns = 0;
      m.tmpDef = 0;
      m.tmpDefTurns = 0;
    });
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
      // create()はシーンを再開するたびに呼ばれるため、以前の登録を消さずにonすると
      // 戦闘を繰り返すたびにキー入力が二重・三重に処理されてしまう(Phaserの
      // シーンインスタンスは使い回されるため)。毎回removeAllListenersしてから登録する。
      keyboard.removeAllListeners();
      keyboard.on('keydown-UP', () => this.moveCursor(-1));
      keyboard.on('keydown-DOWN', () => this.moveCursor(1));
      keyboard.on('keydown-ENTER', () => this.confirmMenu());
      keyboard.on('keydown-SPACE', () => this.confirmMenu());
      // 旧版の「Bボタンでさくせんを解除」を移植。次の行動決定タイミングから
      // 手動選択に戻る(進行中の行動そのものは中断しない)。
      keyboard.on('keydown-ESC', () => {
        if (this.autoStrategy) {
          this.autoStrategy = null;
          this.log('さくせんを かいじょした！');
        }
      });
    }

    // 旧版はid/名前に「_final」等を含む最終決戦ボスのみ専用BGM(bgm_battle_final)を
    // 鳴らす(index.html該当のfixedEnemies判定コードで確認済み)。
    const isFinalBoss = this.monster.id === 'boss_maou_final' || this.monster.id === 'boss_gura_final';
    AudioManager.playBgm(this, isFinalBoss ? 'battle_final' : this.defeatKey ? 'battle_boss' : 'battle_normal');

    this.updateHpDisplay();
    this.updatePartyStatus();
    this.log(`${this.monster.name}が あらわれた！`);

    if (this.defeatKey || isFinalBoss) {
      // ボス戦のみ、旧版のplayBossEntranceEffect()(画面暗転→ボス名フラッシュ)を再現する。
      this.playBossEntranceEffect(this.monster.id === 'boss_maou' || isFinalBoss, () => this.startRound());
    } else {
      this.time.delayedCall(700, () => this.startRound());
    }
  }

  // 旧版のplayBossEntranceEffect()を移植したもの。画面を暗転させ、ボス名を
  // フラッシュ表示してから通常の戦闘進行に戻る。
  private playBossEntranceEffect(isFinal: boolean, onComplete: () => void): void {
    const { width, height } = this.scale;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0).setDepth(100);
    this.tweens.add({ targets: overlay, alpha: isFinal ? 0.85 : 0.75, duration: 300 });
    this.time.delayedCall(350, () => {
      AudioManager.playSe(this, 'level_up');
      const color = isFinal ? '#ff4444' : '#ff8800';
      const nameText = this.add
        .text(width / 2, height / 2 - 10, this.monster.name, { fontSize: '22px', color, fontStyle: 'bold' })
        .setOrigin(0.5)
        .setAlpha(0)
        .setDepth(101);
      const subText = this.add
        .text(width / 2, height / 2 + 20, isFinal ? '── 最終決戦 ──' : '── ボス出現 ──', { fontSize: '12px', color: '#ffcccc' })
        .setOrigin(0.5)
        .setAlpha(0)
        .setDepth(101);
      this.tweens.add({ targets: [nameText, subText], alpha: 1, duration: 250 });
      this.time.delayedCall(1200, () => {
        this.tweens.add({
          targets: [nameText, subText],
          alpha: 0,
          duration: 300,
          onComplete: () => {
            nameText.destroy();
            subText.destroy();
          },
        });
        this.time.delayedCall(300, () => {
          this.tweens.add({
            targets: overlay,
            alpha: 0,
            duration: 500,
            onComplete: () => {
              overlay.destroy();
              onComplete();
            },
          });
        });
      });
    });
  }

  private get party(): PartyMember[] {
    return GameState.instance.party;
  }

  private startRound(): void {
    const hadStatusEvent = this.decrementBuffTurns();
    this.turnOrder = this.party.filter((m) => m.hp > 0);
    this.turnIndex = 0;
    // 毒ダメージ等のメッセージが出た場合、すぐに「どうする？」で上書きされて
    // 一瞬も見えなくなってしまうため、少し間を置いてから次の行動選択へ進む。
    if (hadStatusEvent) this.time.delayedCall(1100, () => this.promptNextActor());
    else this.promptNextActor();
  }

  // スカラ/バイキルト(味方)・ルカニ/マヌーサ(敵)の残りターン数を1減らし、
  // 0になったら効果を解除する(旧版のtmpAtkDuration/tmpDefDurationの毎ターン更新を移植)。
  // 状態異常(睡眠/パニック/封印の残りターン減算、毒のダメージ)も旧版の
  // updateTurnStatus()+毒ダメージループ(index.html 17711/17726行付近、
  // 各ラウンドの全員行動後にまとめて処理)と同じ位置・同じ式でここに移植する。
  private decrementBuffTurns(): boolean {
    let statusEvent = false;
    this.party.forEach((m) => {
      if (m.tmpAtkTurns && m.tmpAtkTurns > 0) {
        m.tmpAtkTurns--;
        if (m.tmpAtkTurns <= 0) m.tmpAtk = 0;
      }
      if (m.tmpDefTurns && m.tmpDefTurns > 0) {
        m.tmpDefTurns--;
        if (m.tmpDefTurns <= 0) m.tmpDef = 0;
      }
      if (m.tmpSleep && m.tmpSleep > 0) m.tmpSleep--;
      if (m.tmpBlind && m.tmpBlind > 0) m.tmpBlind--;
      if (m.tmpSilence && m.tmpSilence > 0) m.tmpSilence--;
      if (m.hp > 1 && m.isPoisoned) {
        const dmg = Math.max(1, Math.floor(m.maxHp * 0.05));
        m.hp = Math.max(1, m.hp - dmg);
        AudioManager.playSe(this, 'poison');
        this.log(`${m.name}は どくの ダメージを うけた！`);
        statusEvent = true;
      }
    });
    if (this.monsterTmpAtkTurns > 0) {
      this.monsterTmpAtkTurns--;
      if (this.monsterTmpAtkTurns <= 0) this.monsterTmpAtk = 0;
    }
    if (this.monsterTmpDefTurns > 0) {
      this.monsterTmpDefTurns--;
      if (this.monsterTmpDefTurns <= 0) this.monsterTmpDef = 0;
    }
    if (this.monsterTmpSleep > 0) this.monsterTmpSleep--;
    if (this.monsterTmpBlind > 0) this.monsterTmpBlind--;
    if (this.monster.maxHp > 1 && this.monsterPoisoned && this.monsterHp > 1) {
      const dmg = Math.max(1, Math.floor(this.monster.maxHp * 0.05));
      this.monsterHp = Math.max(1, this.monsterHp - dmg);
      this.updateHpDisplay();
      AudioManager.playSe(this, 'poison');
      this.log(`${this.monster.name}は どくの ダメージを うけた！`);
      statusEvent = true;
    }
    this.updatePartyStatus();
    return statusEvent;
  }

  private get monsterAtkMod(): number {
    return this.monsterTmpAtk > 0 ? 1.5 : this.monsterTmpAtk < 0 ? 0.5 : 1;
  }

  private get monsterDefMod(): number {
    return this.monsterTmpDef > 0 ? 1.5 : this.monsterTmpDef < 0 ? 0.5 : 1;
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
    // 睡眠/石化/麻痺等(tmpSleep、旧版のupdateTurnStatus()連動チェックを移植)。
    // 行動できないままターンを終える(旧版index.html 16636行付近と同じ文言)。
    if (actor.tmpSleep && actor.tmpSleep > 0) {
      this.log(`${actor.name}は うごけない！`);
      this.busy = true;
      this.time.delayedCall(900, () => this.afterActorTurn());
      return;
    }
    if (this.autoStrategy) {
      // 旧版のさくせん(オート戦闘)。設定中は「どうする？」の手動選択を挟まず
      // 即座にAIの行動を実行する。
      this.executeAutoAction(actor);
      return;
    }
    this.log(`${actor.name}は どうする？`);
    this.showMainMenu(actor);
  }

  private executeAutoAction(actor: PartyMember): void {
    const action = decideAutoAction(actor, this.autoStrategy!, this.party);
    if (action.type === 'attack') this.commandAttack(actor);
    else if (action.type === 'spell') this.castSpell(actor, action.spellId);
    else this.useItem(actor, action.itemIndex);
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
    AudioManager.playSe(this, 'cursor');
  }

  private confirmMenu(): void {
    if (this.busy || this.menuOptions.length === 0) return;
    const opt = this.menuOptions[this.cursorIndex];
    if (opt.disabled) return;
    AudioManager.playSe(this, 'decision');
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
      { label: 'さくせん', action: () => this.showStrategyMenu(actor) },
      { label: 'たたかう', action: () => this.commandAttack(actor) },
      { label: 'まほう', action: () => this.showSpellMenu(actor) },
      { label: 'どうぐ', action: () => this.showItemMenu(actor) },
      { label: 'ぜんりょく', disabled: this.zenryokuUsed.has(actor), action: () => this.commandZenryoku(actor) },
      { label: 'にげる', action: () => this.commandFlee() },
    ]);
  }

  // 旧版の「ぜんりょく」コマンド(全職業共通、1戦闘につき1回)を移植。
  // 最大HPの15%を消費し、通常攻撃の2倍のダメージを単体に与える。
  private commandZenryoku(actor: PartyMember): void {
    if (this.zenryokuUsed.has(actor)) return;
    this.zenryokuUsed.add(actor);
    this.clearMenu();
    this.busy = true;
    const cost = Math.floor(actor.maxHp * 0.15);
    actor.hp = Math.max(0, actor.hp - cost);
    const result = calculatePlayerAttack(actor, this.monster, this.monsterDefMod);
    const damage = result.isMetalBody ? result.value : result.value * 2;
    this.monsterHp -= damage;
    this.updateHpDisplay();
    this.updatePartyStatus();
    let msg = `${actor.name}は ぜんりょくで 攻撃した！\nHPを ${cost} 消費した！\n${this.monster.name}に ${damage}の ダメージ！`;
    if (result.isCritical) msg += `\n会心の 一撃！！`;
    this.log(msg);
    this.punchMonster();
    if (result.isCritical) this.playCriticalEffect();
    this.time.delayedCall(900, () => this.afterActorTurn());
  }

  // 旧版の「さくせん」コマンド(4つの戦略から選ぶとその後は全員がオートで戦う)を移植。
  private showStrategyMenu(actor: PartyMember): void {
    this.setMenu(
      STRATEGY_ORDER.map((key) => ({
        label: STRATEGY_NAMES[key],
        action: () => {
          this.clearMenu();
          this.autoStrategy = key;
          this.log(`さくせんを 「${STRATEGY_NAMES[key]}」に せっていした！\nなかま ぜんいんが オートで たたかう！\n（ESCキーで このターンの あと かいじょできる）`);
          this.time.delayedCall(1200, () => this.executeAutoAction(actor));
        },
      }))
    );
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
  // 状態異常を与える特殊武器(旧版index.html 16738/16740行付近)。
  // どくがのナイフ/毒牙の短剣は命中時30%で毒を、風魔の短剣は25%で
  // 「麻痺」(実装上はtmpSleepと同一)を与える。
  private applyWeaponStatusProc(actor: PartyMember): string | null {
    const weaponId = actor.equipment.weapon;
    if ((weaponId === 'w16' || weaponId === 'w_dagger_03') && !this.monsterPoisoned && Math.random() < 0.3) {
      this.monsterPoisoned = true;
      return `${this.monster.name}は どくを うえつけられた！`;
    }
    if (weaponId === 'w_dagger_01' && Math.random() < 0.25) {
      this.monsterTmpSleep = (this.monsterTmpSleep || 0) + 2;
      return `${this.monster.name}は しびれて うごけなくなった！`;
    }
    return null;
  }

  private commandAttack(actor: PartyMember): void {
    this.clearMenu();
    this.busy = true;
    // パニック/幻惑(tmpBlind)状態だと5割の確率で攻撃が外れる
    // (旧版index.html 16682行付近をそのまま移植)。
    if (actor.tmpBlind && actor.tmpBlind > 0 && Math.random() < 0.5) {
      this.log(`${actor.name}の こうげき！\nしかし まぼろしに つつまれて こうげきが あたらない！`);
      this.time.delayedCall(800, () => this.afterActorTurn());
      return;
    }
    const result = calculatePlayerAttack(actor, this.monster, this.monsterDefMod);
    this.monsterHp -= result.value;
    this.updateHpDisplay();
    let msg = `${actor.name}の こうげき！\n${this.monster.name}に ${result.value}の ダメージ！`;
    if (result.isMetalBody) msg = `${actor.name}の こうげき！\n${this.monster.name}に ${result.value}の ダメージ！\n手ごたえが なかった……`;
    else if (result.isCritical) msg += `\n会心の 一撃！！`;
    else if (result.elemResult === 'weak') msg += `\n弱点を ついた！`;
    else if (result.elemResult === 'resist') msg += `\n手ごたえが うすい……`;
    if (this.monsterHp > 0) {
      const procMsg = this.applyWeaponStatusProc(actor);
      if (procMsg) msg += `\n${procMsg}`;
    }
    this.log(msg);
    this.punchMonster();
    if (result.isCritical) this.playCriticalEffect();
    this.time.delayedCall(800, () => this.afterActorTurn());
  }

  // 呪文の属性/種別/強さに応じたSEを選ぶ(旧版index.html 2632〜2645行を
  // src/audio/AudioManager.tsのspellCastSeKey()へ移植したもの)。
  private playSpellCastSe(spell: SpellDef): void {
    const key = spellCastSeKey(spell) ?? 'magic_cast';
    AudioManager.playSe(this, key);
  }

  private castSpell(actor: PartyMember, spellId: string): void {
    const spell = SPELLS[spellId];
    this.clearMenu();
    this.busy = true;
    // 封印(tmpSilence)状態では呪文を唱えられない(旧版index.html 17509行付近)。
    if (actor.tmpSilence && actor.tmpSilence > 0) {
      this.log(`${actor.name}は じゅもんを ふうじられている！`);
      this.time.delayedCall(800, () => this.afterActorTurn());
      return;
    }
    actor.mp -= spell.mp;
    this.playSpellCastSe(spell);

    if (spell.type === 'attack') {
      const result = calculateSpellDamage(spell.value, spell.element, this.monster);
      if (result.immune) {
        this.log(`${actor.name}は ${spell.name}を となえた！\n${this.monster.name}には まほうが ぜんぜん きかない！`);
      } else {
        this.monsterHp -= result.value;
        this.updateHpDisplay();
        let msg = `${actor.name}は ${spell.name}を となえた！\n${this.monster.name}に ${result.value}の ダメージ！`;
        if (result.elemResult === 'weak') msg += `\nこうかは ばつぐんだ！`;
        else if (result.elemResult === 'resist') msg += `\n手ごたえが うすい……`;
        this.log(msg);
        this.punchMonster();
      }
    } else if (spell.type === 'heal') {
      if (spellId === 'zaorn') {
        const target = deadAlly(this.party);
        if (target) {
          target.hp = Math.min(target.maxHp, spell.value);
          target.isPoisoned = false;
          this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}は いきかえった！`);
        } else {
          this.log(`${actor.name}は ${spell.name}を となえたが、\n対象が いなかった……`);
        }
      } else if (spellId === 'kiari') {
        // 毒/睡眠(旧版のtmpSleep)を癒やす(index.html 15931行付近と同じ文言)。
        const target = this.party.find((m) => m.hp > 0 && (m.isPoisoned || (m.tmpSleep && m.tmpSleep > 0))) ?? actor;
        target.isPoisoned = false;
        target.tmpSleep = 0;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}の どくや マヒが とけた！`);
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
      // support(バフ/デバフ)。旧版のtmpAtk/tmpDef(符号のみが判定に使われ、
      // 正なら1.5倍・負なら0.5倍)とその残りターン数(3〜5ターン、ここでは3固定に
      // 簡略化)を移植したもの。
      const turns = 3;
      if (spell.id === 'skala') {
        actor.tmpDef = spell.value || 20;
        actor.tmpDefTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${actor.name}の しゅびりょくが あがった！`);
      } else if (spell.id === 'baikil') {
        actor.tmpAtk = spell.value || 30;
        actor.tmpAtkTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${actor.name}の こうげきりょくが あがった！`);
      } else if (spell.id === 'rukan') {
        this.monsterTmpDef = -(spell.value || 20);
        this.monsterTmpDefTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${this.monster.name}の しゅびりょくが さがった！`);
      } else if (spell.id === 'manusa') {
        // 旧版の「幻惑」(パニック=tmpBlind、物理攻撃が5割で外れる)をそのまま移植。
        // 従来はここでmonsterTmpAtkを下げる簡易表現をしていたが、実データ
        // (index.html 16891行付近、succubusの魅惑の踊り)に合わせてtmpBlindに変更する。
        this.monsterTmpBlind = (this.monsterTmpBlind || 0) + 2;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${this.monster.name}は こんらんした もようだ！`);
      } else {
        this.log(`${actor.name}は ${spell.name}を となえた！`);
      }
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
      AudioManager.playSe(this, 'heal');
      const target = mostInjuredAlly(this.party);
      if (target) {
        const healed = Math.min(target.maxHp - target.hp, item.value ?? 0);
        target.hp += healed;
        this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の HPが ${healed} かいふくした！`);
      } else {
        this.log(`${actor.name}は ${item.name}を つかった！`);
      }
    } else if (item?.effect === 'cure_poison') {
      // 旧版index.html 17701行付近と同じ文言(毒消し草等)。SEは通常の回復とは
      // 別の専用音(status_cure)を鳴らす(index.html 16032〜16033行付近)。
      AudioManager.playSe(this, 'status_cure');
      const target = this.party.find((m) => m.hp > 0 && m.isPoisoned) ?? actor;
      target.isPoisoned = false;
      this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の どくが きえた！`);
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

  // 旧版のcameraPunch()(強打の際、画面をわずかにズームさせる演出)を移植したもの。
  private cameraPunch(scale = 1.07, duration = 220): void {
    const cam = this.cameras.main;
    this.tweens.add({
      targets: cam,
      zoom: scale,
      duration: Math.round(duration * 0.4),
      ease: 'Sine.easeOut',
      yoyo: true,
      onComplete: () => cam.setZoom(1),
    });
  }

  // 旧版のplayCriticalEffect()(白フラッシュ+カメラパンチ)を移植したもの。
  private playCriticalEffect(): void {
    this.cameras.main.flash(150, 255, 255, 255);
    this.cameraPunch(1.05, 200);
  }

  // 旧版のplayEnemyAttackEffect()(画面揺れ+赤フラッシュ)を移植したもの。
  private playEnemyAttackEffect(): void {
    this.cameras.main.shake(300, 0.006);
    this.cameras.main.flash(180, 200, 30, 30);
  }

  // ── モンスターのターン ──────────────────────────────────────────
  private monsterTurn(): void {
    this.clearMenu();
    this.busy = true;
    const alive = this.party.filter((m) => m.hp > 0);
    if (alive.length === 0) return;

    // 睡眠/石化/麻痺(monsterTmpSleep)状態では行動できない
    // (旧版index.html 16636行付近と同じ文言)。
    if (this.monsterTmpSleep > 0) {
      this.log(`${this.monster.name}は うごけない！`);
      this.time.delayedCall(900, () => {
        this.busy = false;
        this.startRound();
      });
      return;
    }
    // パニック/幻惑(monsterTmpBlind)状態だと5割の確率で攻撃が外れる。
    if (this.monsterTmpBlind > 0 && Math.random() < 0.5) {
      this.log(`${this.monster.name}の こうげき！\nしかし まぼろしに つつまれて こうげきが あたらない！`);
      this.time.delayedCall(900, () => {
        this.busy = false;
        this.startRound();
      });
      return;
    }
    const target = alive[Math.floor(Math.random() * alive.length)];

    // status_attack特性を持つモンスターは、通常攻撃の代わりに一定確率で
    // 状態異常を伴う攻撃を行う(旧版のboss_desert_mummy「呪いの包帯」
    // index.html 17207行付近の実データ: 40%で毒を伴う攻撃)。
    const statusChance = 0.4 * statusResistMultiplier(target.equipment);
    if (this.monster.traits?.includes('status_attack') && !target.isPoisoned && Math.random() < statusChance) {
      const result = calculateMonsterAttack(this.monster, target, this.monsterAtkMod);
      target.hp = Math.max(0, target.hp - result.value);
      target.isPoisoned = true;
      this.log(`${this.monster.name}の 呪いの こうげき！\n${target.name}に ${result.value}の ダメージ！\n毒に おかされた！`);
      this.playEnemyAttackEffect();
      this.updatePartyStatus();
      this.time.delayedCall(900, () => {
        this.busy = false;
        if (this.party.every((m) => m.hp <= 0)) this.onDefeat();
        else this.startRound();
      });
      return;
    }
    const result = calculateMonsterAttack(this.monster, target, this.monsterAtkMod);

    if (result.evaded) {
      this.log(`${this.monster.name}の こうげき！\n${target.name}は ひらりと かわした！`);
    } else {
      target.hp = Math.max(0, target.hp - result.value);
      this.log(`${this.monster.name}の こうげき！\n${target.name}は ${result.value}の ダメージを うけた！`);
      this.playEnemyAttackEffect();

      // 物理反射装備(はぐれメタルの鎧「刃」等)を持つ場合、受けたダメージの一部を跳ね返す。
      const reflectPct = getPhysicalReflectPct(target.equipment);
      if (reflectPct > 0) {
        const reflectDmg = Math.max(1, Math.floor(result.value * reflectPct));
        this.monsterHp -= reflectDmg;
        this.updateHpDisplay();
        this.log(`${this.monster.name}の こうげき！\n${target.name}は ${result.value}の ダメージを うけた！\n${target.name}の よろいが こうげきを はねかえした！\n${this.monster.name}に ${reflectDmg}の ダメージ！`);
      }
    }
    this.updatePartyStatus();

    this.time.delayedCall(900, () => {
      this.busy = false;
      if (this.monsterHp <= 0) {
        this.onVictory();
      } else if (this.party.every((m) => m.hp <= 0)) {
        this.onDefeat();
      } else {
        this.startRound();
      }
    });
  }

  // ── 表示更新 ──────────────────────────────────────────────────
  private updateHpDisplay(): void {
    const ails: string[] = [];
    if (this.monsterPoisoned) ails.push('毒');
    if (this.monsterTmpSleep > 0) ails.push('睡眠');
    if (this.monsterTmpBlind > 0) ails.push('パニック');
    const tag = ails.length ? ` [${ails.join('/')}]` : '';
    this.hpText.setText(`HP ${Math.max(0, this.monsterHp)}/${this.monster.maxHp}${tag}`);
  }

  // 旧版のupdatePartyStatus()内、状態異常タグ一覧の組み立てをそのまま移植
  // (毒/睡眠/パニック/封印、index.html 8260〜8265行付近)。
  private statusTags(m: PartyMember): string {
    const ails: string[] = [];
    if (m.isPoisoned) ails.push('毒');
    if (m.tmpSleep && m.tmpSleep > 0) ails.push('睡眠');
    if (m.tmpBlind && m.tmpBlind > 0) ails.push('パニック');
    if (m.tmpSilence && m.tmpSilence > 0) ails.push('封印');
    return ails.length ? ` [${ails.join('/')}]` : '';
  }

  private updatePartyStatus(): void {
    const lines = this.party.map((m) => {
      const dead = m.hp <= 0 ? '(戦闘不能)' : '';
      const mpPart = m.maxMp > 0 ? ` MP${m.mp}/${m.maxMp}` : '';
      return `${m.name} Lv${m.level} HP${Math.max(0, m.hp)}/${m.maxHp}${mpPart}${dead}${this.statusTags(m)}`;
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

    // 旧版と同じく、生存メンバー全員がモンスターの経験値をそれぞれ満額で受け取る
    // (均等分配ではない)。レベルアップは旧版のwhileループ(1度に複数回上がりうる)
    // をsrc/battle/leveling.tsへ移植したものをそのまま使う。
    const messages = [`${this.monster.name}を たおした！\n${this.monster.exp}の けいけんちと ${this.monster.gold}Gを てにいれた！`];
    const alive = this.party.filter((m) => m.hp > 0);
    for (const m of alive) {
      m.exp += this.monster.exp;
      const result = applyLevelUps(m);
      if (!result.leveledUp) continue;
      AudioManager.playSe(this, 'level_up');
      let msg = `チャララチャッチャッチャー♪\n${m.name}は レベル${result.newLevel}に なった！`;
      if (result.deltaHp > 0) msg += `\nさいだいHPが ${result.deltaHp} あがった！`;
      if (result.deltaMp > 0) msg += `\nさいだいMPが ${result.deltaMp} あがった！`;
      if (result.deltaAtk > 0) msg += `\nちからが ${result.deltaAtk} あがった！`;
      if (result.deltaDef > 0) msg += `\nみのまもりが ${result.deltaDef} あがった！`;
      if (result.deltaSpd > 0) msg += `\nすばやさが ${result.deltaSpd} あがった！`;
      messages.push(msg);
      if (result.learnedSpellNames.length > 0) {
        messages.push(`${m.name}は ${result.learnedSpellNames.join('、')} のじゅもんを おぼえた！`);
      }
    }
    if (this.defeatKey) state.markNpcDefeated(this.defeatKey);
    if (this.onVictoryFlag) state.flags[this.onVictoryFlag] = true;

    if (this.rewardItemId) {
      const item = ITEMS[this.rewardItemId];
      const target = state.party.find((m) => m.inventory.length < 8 && m.hp > 0) ?? state.party[0];
      if (target.inventory.length < 8) target.inventory.push(this.rewardItemId);
      else target.inventory[0] = this.rewardItemId;
      if (item) messages.push(`『${item.name}』を てにいれた！`);
    }
    if (this.rewardSpellName) {
      const found = Object.values(SPELLS).find((s) => s.name === this.rewardSpellName);
      const learner = state.party.find((m) => m.job === this.rewardSpellJob) ?? state.party[0];
      if (found && !learner.spells.includes(found.id)) {
        learner.spells.push(found.id);
        messages.push(`${learner.name}は 究極魔法『${found.name}』を\nおぼえた！`);
      }
    }
    // サブストーリー(sq_01〜15)進行: ボス撃破に直結する段階のみ先行して移植。
    // src/data/substories.ts参照。
    messages.push(...handleBossVictorySQ(this.monster.id));

    // 偽王討伐編(index.html 15167〜15218行/12356〜12419行付近を移植)。
    // boss_maou(第1形態)撃破 → 中間演出 → boss_maou_final(第2形態)へ連続突入。
    // boss_maou_final撃破 → 長文ナレーション → flag_2nd_maou_cleared成立 →
    // 王城へ帰還(王に再度話しかけるとboss_gura_finalへ)。
    // boss_gura_final撃破 → 真エンディング → last_boss_defeated成立 → 自由行動へ。
    this.nextScene = () => this.scene.start('Field');
    if (this.monster.id === 'boss_maou') {
      messages.push(
        '王の 面影は 崩れ落ちた……\nしかし……！',
        '『……よくぞ ここまで 来た……\n境界の 使者よ……\n……だが……まだ 終わりでは ない……！！\nこれが わしの 抱え続けた\n澱みの 姿……直視するがいい……！』',
        '面影の 奥から 黒い 靄が 溢れ出した……！\n十年分の 孤独と 恐れが\n形を 成していく……！！',
        '【澱みの 化身】が 現れた！！\nこれが ボルド王の 心の 奥に\n巣食い続けてきた 恐れの 姿——\n分断そのものが 凝り固まった 姿……！！'
      );
      this.nextScene = () => this.scene.start('Battle', { monsterId: 'boss_maou_final' });
    } else if (this.monster.id === 'boss_maou_final') {
      messages.push(
        '澱みの 化身は 断末魔のように 唸りを 上げながら\n崩れ 溶けていった……！！\nドロドロと 渦巻いていた 黒い 靄が、\nまるで 十年分の 悲鳴を 吐き出すように\nこの城 全体から 外へと 流れ出していく——！',
        '（……聞こえる。\n声にならない 無数の 声が。\n『信じていたのに』『なぜ 見捨てた』\n『どうか もう一度……』——\n澱みに 溶け込んでいた 想いの ひとつひとつが、\n消える 間際に ほんの一瞬 響いた 気が した。）',
        '（この 澱みは……\n王の 仕組みに 傷つけられ 消えていった 者たちの\n怒りと 悲しみだけでは なかった。\n誰よりも 深く、\n王自身の 十年分の 孤独が\n固まったものだったのだ。）',
        '（英雄を 送り出し、裏切り、\n笑顔の 裏で 何人もの「希望」を 見殺しに してきた\nその 手は――\n本当は 誰よりも 震えていたのかも しれない。）',
        '（澱みは 今、源へ 還っていく。\nこの 忌まわしい 力が 生まれた 場所――\nエニシア城、その ものへと……！）',
        '（急がなければ。\nこの 澱みが 還り着く 先で、\nボルド王は――\nきっと 独り、うずくまっている。\n十年間 誰にも 助けを 求めず、\nただ 独りで。）',
        'エニシア城に 帰還します。\n王様に 話しかけると 最終決戦です！'
      );
      state.flags.flag_2nd_maou_cleared = true;
      state.flags.flag_king_ending_told = false;
      // 訂正: 町から実際に接続されているエニシア城はmap_castle_01(王のNPC idは
      // npc_gramnia_king)。map_castle_1fは町からの経路が存在しない孤立マップ
      // だったため、実際に到達できるこちらへ帰還させる。
      this.nextScene = () => this.scene.start('Field', { mapId: 'map_castle_01', x: 12, y: 14 });
    } else if (this.monster.id === 'boss_gura_final') {
      const heroName = this.party[0]?.name ?? '勇者';
      const allNames = state.party.map((m) => m.name).join('、');
      messages.push(
        '【澱みの 化身】\n……なぜだ……！\nなぜ お前たちは まだ 剣を 収めない……！\nわしを 憎めば いいだろう……！\nわしを 恨んで……立ち去れば いいだろう……！！',
        `【${heroName}】\n……恨みになど 来ていない。\n迎えに 来たんだ。\n十年間 独りで 抱え込んだ あなたを。`,
        '……光が 広がっていく……。\n十年間 積み重ねてきた 恐れと 孤独が\n温かい 光に 溶かされていく……！',
        '澱みの 化身は 静かに 崩れ、消えていった……！\n民の 考える力を 奪い\n諦めさせ 従わせてきた 仕組みが\n完全に 崩れた……！！\n王座には……独り、涙を 流す ボルド王の 姿が あった。',
        '【ボルド王】\n……境界の 使者よ。\nよくぞ……ここまで 来てくれた。\nわしを……見捨てずに いてくれて。',
        '【ボルド王】\n十年前……わしは 隣国を 信じ、手を 差し伸べた。\nそして 大切な 者を 喪った。\nその 痛みが 二度と 誰にも 及ばぬようにと……\n国境を 閉ざし、希望を 摘み取ることが\n「正しい 王」だと 信じ 疑わなかった。',
        '【ボルド王】\nしかし お前たちが 証明してくれた……\n傷つくことを 恐れず、それでも 人を 信じる\n勇気こそが、本当の 強さなのだと。',
        '【ボルド王】\n完璧な 世界は 来ない。\n混乱も 迷いも あるだろう。\nしかし それが 本物の 始まりじゃ……\n誇りを 持って……共に 歩もう……！',
        '（どこからか 聞き覚えのある 声が 届く……）',
        '【海賊王バルゴ】\nよう……やりやがったな。\n（荒っぽい 声だが 確かに 震えていた）\n俺みたいな 捨て駒でも……\n生き延びた 甲斐が あったってもんだ。',
        '【大魔導士 ラムダス】\nふぉっふぉっ……お主らのような 者が\nこの 世に 現れるとは……。\n百年 生きてきた 甲斐が あったわい。',
        '【アリア】\n……終わったんですね。\n本当に 終わった。\nこれから どうなるかは 分かりません。\nでも……きっと 大丈夫。\nあなたたちを ずっと 見ていたから そう 思えます。',
        '────── 完璧な 世界では ない。\nまだ 泥だらけの、不自由な、本物の 世界。\nでも みんなが 自分の 足で\n一歩ずつ 歩み 始めた。',
        `────── ${allNames}の 物語は\nここに 幕を 閉じる。\n彼らの 旅は えいえんに\nエニシアの 真の 歴史に 刻まれた ──────`,
        '── 引き続き 自由に 冒険できます。\n各地を 巡りながら エニシア城へ。\n王様に 話しかけるとエピローグです！'
      );
      state.flags.last_boss_defeated = true;
      state.flags.flag_king_ending_told = false;
      AudioManager.playBgm(this, 'ending');
      this.nextScene = () => this.scene.start('Field', { mapId: 'map_field_2_2', x: 22, y: 22 });
    }

    this.updatePartyStatus();
    this.showVictorySequence(messages, 0);
  }

  private showVictorySequence(messages: string[], index: number): void {
    this.log(messages[index]);
    const isLast = index >= messages.length - 1;
    this.time.delayedCall(isLast ? 1600 : 1700, () => {
      if (isLast) {
        this.nextScene();
      } else {
        this.showVictorySequence(messages, index + 1);
      }
    });
  }

  private onDefeat(): void {
    this.clearMenu();
    AudioManager.playBgm(this, 'game_over');
    this.log('パーティは ぜんめつしてしまった……');
    this.time.delayedCall(1400, () => this.scene.start('Title'));
  }
}

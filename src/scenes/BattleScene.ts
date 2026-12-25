import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MONSTERS } from '../data/monsters';
import { BOSSES, BOSS_DEFEAT_FLAG, resolveDynamicBoss } from '../data/bosses';
import { SUBQUEST_MONSTERS } from '../data/subquests';
import { ITEMS } from '../data/items';
import { SPELLS } from '../data/spells';
import { mostInjuredAlly, deadAlly, spellPowerMult, mpRegenPerRound, effectiveSpellCost, partyRewardMult, effectiveDef, effectiveSpd } from '../battle/stats';
import { applyLevelUps } from '../battle/leveling';
import { calculateMonsterAttack, calculatePlayerAttack, calculateSpellDamage, getPhysicalReflectPct, statusResistMultiplier, getIncomingDamageMult, getSpellReflectChance, hasCursedImmobilize } from '../battle/combat';
import { handleBossVictorySQ } from '../data/substories';
import { goldRewardMultiplier } from '../data/economy';
import { decideAutoAction, STRATEGY_NAMES, STRATEGY_ORDER } from '../battle/autoBattle';
import type { AutoStrategy } from '../battle/autoBattle';
import { decideEnemyAction, enemyActionCount, enemyActionsAreAttackOnly, enemyTriesToEscape } from '../battle/enemyAI';
import { rollEnemyDrop } from '../battle/drops';
import { AudioManager, spellCastSeKey } from '../audio/AudioManager';
import { resolveBattleBgKey } from '../data/battleBackgrounds';
import { isMonsterTargetedSpell, playSpellEffect } from '../battle/spellEffects';
import type { MonsterDef, PartyMember, SpellDef } from '../data/types';

interface MenuOption {
  label: string;
  disabled?: boolean;
  action: () => void;
}

// ドラクエ4風に、サブメニュー(まほう/どうぐ/対象選択)を親コマンドウィンドウの
// 上に重ねて開くための1枚のメニューウィンドウ。menuStackで階層管理する。
interface MenuWindow {
  options: MenuOption[];
  cursorIndex: number;
  bg: Phaser.GameObjects.Rectangle;
  texts: Phaser.GameObjects.Text[];
}

// 旧版のexecuteBattle()内、複数体の敵が同時に出現するランダムエンカウント
// (index.html 16298〜16352行、maxEnemies/letter付き同名個体等)を移植した
// 敵1体分の状態。ボス/ストーリー戦は常にthis.enemies.length===1で扱われる。
interface EnemyInstance {
  def: MonsterDef;
  hp: number;
  displayName: string;
  dead: boolean;
  escaped: boolean; // high_escape_rateで逃走した(撃破ではないので報酬なし)
  sprite: Phaser.GameObjects.Sprite;
  nameText: Phaser.GameObjects.Text;
  hpText: Phaser.GameObjects.Text;
  tmpAtk: number;
  tmpAtkTurns: number;
  tmpDef: number;
  tmpDefTurns: number;
  poisoned: boolean;
  tmpSleep: number;
  tmpBlind: number;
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
  // レイアウト定数。旧版の実CSS(#party-status: top:0,幅100%,battle-size時
  // height:160px / #msg-window.battle-msg: bottom:14,left:14,
  // width:calc(100% - 186px) / #cmd-window.battle-cmd: bottom:14,right:14,
  // width:150px)が示す「上部にパーティー状態の帯、下部にメッセージ窓と
  // コマンド窓を横並びで配置する」という実レイアウトを、v3の480x720
  // キャンバスに比例移植したもの。
  private static readonly TOP_BAR_H = 112;
  private static readonly BOTTOM_BAND_H = 176;
  private static readonly CMD_W = 140;
  private static readonly MARGIN = 8;

  private enemies: EnemyInstance[] = [];
  private totalExp = 0;
  private totalGold = 0;
  private logText!: Phaser.GameObjects.Text;
  private messageBg!: Phaser.GameObjects.Rectangle;
  private messageAreaX = 0;
  private messageAreaW = 0;
  private messageAreaBottom = 0;
  private partyCardTexts: Phaser.GameObjects.Text[] = [];
  // メニューウィンドウのスタック。末尾がアクティブ(カーソル操作対象)。
  // サブメニューを push で親の上に重ね、もどる/B で pop して戻る(DQ4風)。
  private menuStack: MenuWindow[] = [];
  // 対象選択中(chooseTarget)のキャンセル処理。コマンドメニューは選択前に
  // clearMenu済みのため対象ウィンドウは単層(menuStack長1)になり、通常の
  // cancelMenu(長>1で発動)では戻れない。これを使ってB/「もどる」でコマンドへ戻す。
  private targetCancel?: () => void;
  private busy = false;
  private autoStrategy: AutoStrategy | null = null;

  private turnOrder: PartyMember[] = [];
  private turnIndex = 0;
  private enemyTurnOrder: EnemyInstance[] = [];
  private enemyTurnIndex = 0;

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

  // 「ぜんりょく」コマンド(旧版は全職業共通、1戦闘につき1回だけ使える)。
  // 最大HPの15%を消費し、通常の2倍のダメージを与える。
  private zenryokuUsed = new Set<PartyMember>();

  init(data: {
    monsterId?: string;
    monsterIds?: string[];
    defeatKey?: string;
    onVictoryFlag?: string;
    rewardItemId?: string;
    rewardSpellName?: string;
    rewardSpellJob?: string;
  }): void {
    const heroLevel = (GameState.instance.party.find((m) => m.hp > 0) ?? GameState.instance.party[0])?.level ?? 1;
    const ids = data.monsterIds && data.monsterIds.length > 0 ? data.monsterIds : [data.monsterId ?? 'slime'];
    // BOSSES/MONSTERS由来のオブジェクトは共有レジストリへの参照のため、そのまま
    // 使うとルカニ等のデバフでtraits以外のフィールドを書き換えた際に汚染してしまう。
    // 戦闘ごとに浅いコピーを作って独立させる。
    const resolve = (id: string): MonsterDef =>
      resolveDynamicBoss(id, heroLevel) ?? BOSSES[id] ?? SUBQUEST_MONSTERS[id] ?? MONSTERS[id] ?? MONSTERS.slime;

    // 旧版と同じく、同じ種類が複数出た場合はスライムA/スライムBのように
    // 英字を付けて区別する(index.html 16313/16350/16353行付近)。
    const counts: Record<string, number> = {};
    const occurrence: number[] = ids.map((id) => (counts[id] = (counts[id] ?? 0) + 1));
    this.enemies = ids.map((id, i) => {
      const def = { ...resolve(id) };
      const displayName = counts[id] > 1 ? `${def.name}${String.fromCharCode(64 + occurrence[i])}` : def.name;
      return {
        def,
        hp: def.maxHp,
        displayName,
        dead: false,
        escaped: false,
        sprite: null as unknown as Phaser.GameObjects.Sprite,
        nameText: null as unknown as Phaser.GameObjects.Text,
        hpText: null as unknown as Phaser.GameObjects.Text,
        tmpAtk: 0,
        tmpAtkTurns: 0,
        tmpDef: 0,
        tmpDefTurns: 0,
        poisoned: false,
        tmpSleep: 0,
        tmpBlind: 0,
      };
    });
    this.totalExp = 0;
    this.totalGold = 0;
    this.defeatKey = data.defeatKey;
    // ボスは旧版の_GQ_FLAGSと同じ実際のフラグ名を撃破時に立てる(サブクエストの
    // 個別フラグ/報酬が指定されていればそちらを優先する)。
    this.onVictoryFlag = data.onVictoryFlag ?? BOSS_DEFEAT_FLAG[data.monsterId ?? ''];
    this.rewardItemId = data.rewardItemId;
    this.rewardSpellName = data.rewardSpellName;
    this.rewardSpellJob = data.rewardSpellJob;
    this.busy = false;
    this.turnIndex = 0;
    this.turnOrder = [];
    this.enemyTurnOrder = [];
    this.enemyTurnIndex = 0;
    this.autoStrategy = null;
    this.zenryokuUsed = new Set();
    // 前回の戦闘で残っていたバフ/デバフを持ち越さない(旧版の戦闘終了時リセットに相当)。
    GameState.instance.party.forEach((m) => {
      m.tmpAtk = 0;
      m.tmpAtkTurns = 0;
      m.tmpDef = 0;
      m.tmpDefTurns = 0;
    });
  }

  private get primary(): EnemyInstance {
    return this.enemies[0];
  }

  private aliveEnemies(): EnemyInstance[] {
    return this.enemies.filter((e) => !e.dead);
  }

  create(): void {
    const { width, height } = this.scale;
    // 旧版のexecuteBattle()と同じく、現在地のマップ/地形に応じた実背景を敷く
    // (src/data/battleBackgrounds.ts参照)。
    const bgKey = resolveBattleBgKey(this.primary.def, !!this.defeatKey);
    const bg = this.add.image(width / 2, height / 2, `battle_bg_${bgKey}`);
    bg.setDisplaySize(width, height);
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.18);

    const topH = BattleScene.TOP_BAR_H;
    const bottomH = BattleScene.BOTTOM_BAND_H;
    const margin = BattleScene.MARGIN;

    // 敵の配置(旧版の#enemies-area{align-items:flex-end}、cnt<=3の単列
    // フレックス相当を簡略移植)。宙に浮いて見えないよう、敵の足元を
    // メッセージ/コマンド帯のすぐ上(旧版と同じ「地面に立つ」位置関係)に
    // 揃え、そこから上方向に積み上げる形で配置する。
    const n = this.enemies.length;
    const baseScale = width * (n === 1 ? 0.34 : n === 2 ? 0.28 : n === 3 ? 0.22 : 0.19);
    const enemyBaseline = height - bottomH - 20;
    this.enemies.forEach((enemy, i) => {
      const x = (width / (n + 1)) * (i + 1);
      const sprite = this.add.sprite(x, enemyBaseline, enemy.def.id).setOrigin(0.5, 1);
      sprite.setScale(baseScale / sprite.width);
      const h = sprite.displayHeight;
      enemy.sprite = sprite;
      enemy.nameText = this.add
        .text(x, enemyBaseline - h - 14, enemy.displayName, { fontSize: n > 2 ? '12px' : '14px', color: '#ffffff' })
        .setOrigin(0.5);
      enemy.hpText = this.add
        .text(x, enemyBaseline + 12, '', { fontSize: '13px', color: '#ffffff' })
        .setOrigin(0.5);
    });

    // 旧版の#party-status(top:0, 幅100%, battle-size時height:160px、
    // メンバーごとに枠線付きの個別カードを横並び表示)を移植したもの。
    // BattleSceneはPhaserのシーンインスタンスを戦闘のたびに使い回すため、
    // create()を呼ぶたびに配列へpushし続けると2戦目以降で前回の(既に
    // 破棄済みの)Textオブジェクトが残り、パーティー状態欄が更新されなく
    // なる不具合があった。必ず空にしてから作り直す。
    this.partyCardTexts = [];
    this.add.rectangle(width / 2, topH / 2, width, topH, 0x000000, 0.35);
    const cardGap = 6;
    const cardW = (width - margin * 2 - cardGap * (this.party.length - 1)) / this.party.length;
    this.party.forEach((_, i) => {
      const cx = margin + i * (cardW + cardGap) + cardW / 2;
      this.add.rectangle(cx, topH / 2, cardW, topH - 14, 0x000000, 0.55).setStrokeStyle(1, 0xffffff, 0.7);
      this.partyCardTexts.push(
        this.add
          .text(cx, topH / 2, '', { fontSize: '12px', color: '#ffffff', align: 'center', lineSpacing: 2 })
          .setOrigin(0.5)
      );
    });

    // 旧版の#msg-window.battle-msg(bottom:14,left:14,幅は右のコマンド窓分を
    // 差し引いた残り)を移植。長い台詞でも画面をはみ出さないよう、
    // FieldSceneのメッセージ窓と同じくテキスト量に応じて高さを可変にする。
    const msgW = width - margin * 2 - BattleScene.CMD_W - margin;
    this.messageAreaX = margin;
    this.messageAreaW = msgW;
    this.messageAreaBottom = height - margin;
    this.messageBg = this.add
      .rectangle(margin + msgW / 2, this.messageAreaBottom - (bottomH - 16) / 2, msgW, bottomH - 16, 0x000000, 0.72)
      .setStrokeStyle(1, 0xffffff, 0.6);
    this.logText = this.add.text(margin + 10, 0, '', {
      fontSize: '15px',
      color: '#ffffff',
      lineSpacing: 4,
      wordWrap: { width: msgW - 20 },
    }).setFixedSize(msgW - 20, BattleScene.BOTTOM_BAND_H - 36);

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
        // B(キャンセル)はまずサブメニューを閉じて親に戻る(DQ4風)。
        // サブメニューが無い(コマンドのみ or メニュー非表示)ときのみ、
        // さくせん(オート戦闘)の解除に使う。
        if (this.menuStack.length > 1) {
          this.cancelMenu();
          return;
        }
        // 対象選択中(単層ウィンドウ)はBでコマンド選択へ戻る。
        if (this.targetCancel && !this.busy) {
          AudioManager.playSe(this, 'cancel');
          this.targetCancel();
          return;
        }
        if (this.autoStrategy) {
          this.autoStrategy = null;
          this.log('さくせんを かいじょした！');
        }
      });
    }

    // 旧版はid/名前に「_final」等を含む最終決戦ボスのみ専用BGM(bgm_battle_final)を
    // 鳴らす(index.html該当のfixedEnemies判定コードで確認済み)。
    const isFinalBoss = this.primary.def.id === 'boss_maou_final' || this.primary.def.id === 'boss_gura_final';
    AudioManager.playBgm(this, isFinalBoss ? 'battle_final' : this.defeatKey ? 'battle_boss' : 'battle_normal');

    this.updateHpDisplay();
    this.updatePartyStatus();
    // 複数体出現時は旧版のenemies.map(e=>e.displayName).join(' と\n')書式で列挙する。
    this.log(
      n === 1
        ? `${this.primary.displayName}が あらわれた！`
        : `${this.enemies.map((e) => e.displayName).join(' と\n')} が\nあらわれた！`
    );

    if (this.defeatKey || isFinalBoss) {
      // ボス戦のみ、旧版のplayBossEntranceEffect()(画面暗転→ボス名フラッシュ)を再現する。
      this.playBossEntranceEffect(this.primary.def.id === 'boss_maou' || isFinalBoss, () => this.startRound());
    } else {
      this.time.delayedCall(700, () => this.startRound());
    }
  }

  // 旧版のplayBossEntranceEffect()を移植したもの。画面を暗転させ、ボス名を
  // フラッシュ表示してから通常の戦闘進行に戻る。ボス戦は常に単体なのでprimaryを使う。
  private playBossEntranceEffect(isFinal: boolean, onComplete: () => void): void {
    const { width, height } = this.scale;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0).setDepth(100);
    this.tweens.add({ targets: overlay, alpha: isFinal ? 0.85 : 0.75, duration: 300 });
    this.time.delayedCall(350, () => {
      // ボス出現の効果音。以前は誤ってレベルアップSEが鳴っていた(ユーザー報告)。
      // 威圧的な登場にふさわしい音に差し替える(最終決戦は爆発、通常ボスは暗黒)。
      AudioManager.playSe(this, isFinal ? 'magic_explosion' : 'magic_dark');
      const color = isFinal ? '#ff4444' : '#ff8800';
      const nameText = this.add
        .text(width / 2, height / 2 - 10, this.primary.def.name, { fontSize: '22px', color, fontStyle: 'bold' })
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
    // 装備によるMP自然回復(mp_regen/mp_regen_large)。
    this.party.forEach((m) => {
      if (m.hp <= 0) return;
      const regen = mpRegenPerRound(m);
      if (regen > 0) m.mp = Math.min(m.maxMp, m.mp + regen);
    });
    const hadStatusEvent = this.decrementBuffTurns();
    // 素早さ(effectiveSpd)の高い順に行動する。これで speed_up(星降る腕輪)/
    // spd_plus(すばやさのたね)/all_stats_up が行動順に反映される
    // (以前は effectiveSpd が全く使われずパーティ定義順のままだった)。
    this.turnOrder = this.party.filter((m) => m.hp > 0).sort((a, b) => effectiveSpd(b) - effectiveSpd(a));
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
    this.aliveEnemies().forEach((enemy) => {
      if (enemy.tmpAtkTurns > 0) {
        enemy.tmpAtkTurns--;
        if (enemy.tmpAtkTurns <= 0) enemy.tmpAtk = 0;
      }
      if (enemy.tmpDefTurns > 0) {
        enemy.tmpDefTurns--;
        if (enemy.tmpDefTurns <= 0) enemy.tmpDef = 0;
      }
      if (enemy.tmpSleep > 0) enemy.tmpSleep--;
      if (enemy.tmpBlind > 0) enemy.tmpBlind--;
      if (enemy.def.maxHp > 1 && enemy.poisoned && enemy.hp > 1) {
        const dmg = Math.max(1, Math.floor(enemy.def.maxHp * 0.05));
        enemy.hp = Math.max(1, enemy.hp - dmg);
        AudioManager.playSe(this, 'poison');
        this.log(`${enemy.displayName}は どくの ダメージを うけた！`);
        statusEvent = true;
      }
    });
    this.updateHpDisplay();
    this.updatePartyStatus();
    return statusEvent;
  }

  private promptNextActor(): void {
    // 毒ダメージ(decrementBuffTurns)だけで敵が全滅した場合もここで勝利処理へ渡す
    // (単にreturnすると行動選択もメッセージも出ないまま戦闘が止まってしまう)。
    if (this.aliveEnemies().length === 0) {
      this.onVictory();
      return;
    }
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
    // 呪いの装備(あくまのよろい等 cursed_immobilize)で12%で行動不能になる。
    if (hasCursedImmobilize(actor.equipment) && Math.random() < 0.12) {
      this.log(`${actor.name}は 呪いの そうびに しばられて\nうごけない！`);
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

  // ── メニュー表示(ドラクエ4風の重なるウィンドウ) ──────────────────
  // アクティブ(カーソル操作対象)のウィンドウ = スタックの末尾。
  private get activeMenu(): MenuWindow | undefined {
    return this.menuStack[this.menuStack.length - 1];
  }

  // 新しいメニューウィンドウを開く。root=trueならスタックをクリアして
  // 最下層(コマンドウィンドウ)として開き、falseなら親の上に重ねて開く。
  // 重ねる際は階層ごとに少し左上へずらし、背後に親が覗く「重なり」を表現する。
  private pushMenu(options: MenuOption[], root = false): void {
    if (root) this.clearMenu();
    const { width, height } = this.scale;
    const margin = BattleScene.MARGIN;
    const cmdW = BattleScene.CMD_W;
    const itemH = 24;
    const depth = this.menuStack.length;
    const boxH = Phaser.Math.Clamp(
      options.length * itemH + 16,
      BattleScene.BOTTOM_BAND_H - 16,
      height - BattleScene.TOP_BAR_H - margin * 2
    );
    // 階層ごとに左へ40px・上へ18pxずらして重ね、背後の親ウィンドウの右下が
    // はっきり覗くようにする(DQ4の重なるウィンドウの見た目)。
    const offsetX = depth * 40;
    const offsetY = depth * 18;
    const cmdX = width - margin - cmdW - offsetX;
    const bandBottom = height - margin - offsetY;
    const boxTop = bandBottom - boxH;
    // 手前のウィンドウほど高いdepthで前面に出す(背景・テキストを2つずつ確保)。
    const z = 300 + depth * 2;
    const bg = this.add
      .rectangle(cmdX + cmdW / 2, boxTop + boxH / 2, cmdW, boxH, 0x000000, 0.9)
      .setStrokeStyle(1, 0xffffff, 0.7)
      .setDepth(z);
    const texts = options.map((opt, i) =>
      this.add
        .text(cmdX + 10, boxTop + 10 + i * itemH, '', { fontSize: '15px', color: opt.disabled ? '#777777' : '#ffffff' })
        .setDepth(z + 1)
    );
    this.menuStack.push({ options, cursorIndex: 0, bg, texts });
    this.renderMenuCursors();
  }

  // 手前のウィンドウを1枚閉じて親に戻る(もどる/Bキー)。
  private popMenu(): void {
    const top = this.menuStack.pop();
    if (top) {
      top.bg.destroy();
      top.texts.forEach((t) => t.destroy());
    }
    this.renderMenuCursors();
  }

  // 全ウィンドウのカーソル表示を更新する。アクティブ(末尾)のみ▶を明るく、
  // 背後のウィンドウはカーソルを消して薄く表示し、重なりを分かりやすくする。
  private renderMenuCursors(): void {
    this.menuStack.forEach((win, wi) => {
      const isActive = wi === this.menuStack.length - 1;
      win.bg.setFillStyle(0x000000, isActive ? 0.9 : 0.78);
      win.texts.forEach((text, i) => {
        const opt = win.options[i];
        const isCursor = isActive && i === win.cursorIndex;
        const color = opt.disabled ? '#777777' : isCursor ? '#ffe080' : isActive ? '#ffffff' : '#9a9a9a';
        text.setColor(color);
        text.setText((isCursor ? '▶ ' : '　') + opt.label);
      });
    });
  }

  private moveCursor(delta: number): void {
    const menu = this.activeMenu;
    if (this.busy || !menu || menu.options.length === 0) return;
    const n = menu.options.length;
    menu.cursorIndex = (menu.cursorIndex + delta + n) % n;
    this.renderMenuCursors();
    AudioManager.playSe(this, 'cursor');
  }

  private confirmMenu(): void {
    const menu = this.activeMenu;
    if (this.busy || !menu || menu.options.length === 0) return;
    const opt = menu.options[menu.cursorIndex];
    if (opt.disabled) return;
    AudioManager.playSe(this, 'decision');
    opt.action();
  }

  // B(キャンセル)で手前のサブメニューを閉じて親に戻る。
  // 最下層(コマンドウィンドウ)ではキャンセルできない(行動は必須)。
  private cancelMenu(): void {
    if (this.busy) return;
    if (this.menuStack.length > 1) {
      AudioManager.playSe(this, 'cancel');
      this.popMenu();
    }
  }

  private clearMenu(): void {
    this.menuStack.forEach((win) => {
      win.bg.destroy();
      win.texts.forEach((t) => t.destroy());
    });
    this.menuStack = [];
    this.targetCancel = undefined;
  }

  // 複数体が生存している場合のみ、旧版の「どの敵を狙う？」相当の対象選択を挟む。
  // 単体の場合は選ぶまでもないので即座にその1体へ渡す。「さくせん」(オート戦闘)
  // 中は手動選択を挟めないため、残りHPが最も低い敵を狙う(早く倒す簡易AI方針)。
  private chooseTarget(onChosen: (enemy: EnemyInstance) => void, onCancel?: () => void): void {
    const alive = this.aliveEnemies();
    if (alive.length <= 1 || this.autoStrategy) {
      const target = this.autoStrategy ? alive.reduce((best, e) => (e.hp < best.hp ? e : best), alive[0]) : alive[0];
      onChosen(target);
      return;
    }
    // 対象選択ウィンドウを(まほう/たたかうの)上に重ねて開く。
    const options: MenuOption[] = alive.map((enemy) => ({
      label: enemy.displayName,
      action: () => {
        this.targetCancel = undefined;
        this.clearMenu();
        onChosen(enemy);
      },
    }));
    // onCancelがあれば「もどる」とBボタンでコマンド選択へ戻れるようにする。
    if (onCancel) {
      this.targetCancel = () => {
        this.targetCancel = undefined;
        this.clearMenu();
        onCancel();
      };
      options.push({ label: 'もどる', action: () => this.targetCancel?.() });
    }
    this.pushMenu(options);
  }

  // ── メインコマンド ──────────────────────────────────────────────
  private showMainMenu(actor: PartyMember): void {
    // ドラクエ4に倣い「たたかう」を先頭にし、初期カーソルをそこに置く
    // (攻撃が最も使う行動のため)。さくせん(オート)・ぜんりょく・にげるは後方。
    // root=trueで最下層のコマンドウィンドウとして開く(スタックをリセット)。
    this.pushMenu(
      [
        { label: 'たたかう', action: () => this.commandAttack(actor) },
        { label: 'まほう', action: () => this.showSpellMenu(actor) },
        { label: 'どうぐ', action: () => this.showItemMenu(actor) },
        { label: 'ぜんりょく', disabled: this.zenryokuUsed.has(actor), action: () => this.commandZenryoku(actor) },
        { label: 'さくせん', action: () => this.showStrategyMenu(actor) },
        { label: 'にげる', action: () => this.commandFlee() },
      ],
      true
    );
  }

  // 旧版の「ぜんりょく」コマンド(全職業共通、1戦闘につき1回)を移植。
  // 最大HPの15%を消費し、通常攻撃の2倍のダメージを単体に与える。
  private commandZenryoku(actor: PartyMember): void {
    if (this.zenryokuUsed.has(actor)) return;
    this.clearMenu();
    this.chooseTarget((enemy) => {
      this.zenryokuUsed.add(actor);
      this.busy = true;
      // 以降は実行確定(ここに来るのは対象を選んだときのみ。もどる/Bでは実行しない)。
      const cost = Math.floor(actor.maxHp * 0.15);
      actor.hp = Math.max(0, actor.hp - cost);
      const defMod = enemy.tmpDef > 0 ? 1.5 : enemy.tmpDef < 0 ? 0.5 : 1;
      const result = calculatePlayerAttack(actor, enemy.def, defMod);
      if (result.evaded) {
        this.updatePartyStatus();
        this.log(`${actor.name}は ぜんりょくで 攻撃した！\nHPを ${cost} 消費した！\n${enemy.displayName}は すばやく みを かわした！`);
        this.time.delayedCall(900, () => this.afterActorTurn());
        return;
      }
      const damage = result.isMetalBody ? result.value : result.value * 2;
      enemy.hp -= damage;
      this.updateHpDisplay();
      this.updatePartyStatus();
      let msg = `${actor.name}は ぜんりょくで 攻撃した！\nHPを ${cost} 消費した！\n${enemy.displayName}に ${damage}の ダメージ！`;
      if (result.isCritical) msg += `\n会心の 一撃！！`;
      if (enemy.hp <= 0) msg += this.finishEnemy(enemy);
      this.log(msg);
      this.punchEnemy(enemy);
      if (result.isCritical) this.playCriticalEffect();
      this.time.delayedCall(900, () => this.afterActorTurn());
    }, () => this.showMainMenu(actor));
  }

  // 旧版の「さくせん」コマンド(4つの戦略から選ぶとその後は全員がオートで戦う)を移植。
  private showStrategyMenu(actor: PartyMember): void {
    // さくせんウィンドウをコマンドの上に重ねて開く。
    this.pushMenu([
      ...STRATEGY_ORDER.map((key) => ({
        label: STRATEGY_NAMES[key],
        action: () => {
          this.clearMenu();
          this.autoStrategy = key;
          this.log(`さくせんを 「${STRATEGY_NAMES[key]}」に せっていした！\nなかま ぜんいんが オートで たたかう！\n（ESCキーで このターンの あと かいじょできる）`);
          this.time.delayedCall(1200, () => this.executeAutoAction(actor));
        },
      })),
      { label: 'もどる', action: () => this.popMenu() },
    ]);
  }

  private showSpellMenu(actor: PartyMember): void {
    // field(移動系)呪文は戦闘中は使用不可(旧版もフィールド専用)
    const usable = actor.spells.filter((id) => SPELLS[id] && SPELLS[id].type !== 'field');
    if (usable.length === 0) {
      this.log(`${actor.name}は つかえる 呪文が ない！`);
      this.time.delayedCall(700, () => this.renderMenuCursors());
      return;
    }
    const options: MenuOption[] = usable.map((id) => {
      const spell = SPELLS[id];
      const cost = effectiveSpellCost(actor, spell.mp);
      const disabled = actor.mp < cost;
      return {
        label: `${spell.name}(MP${cost})`,
        disabled,
        action: () => this.castSpell(actor, spell.id),
      };
    });
    // 「もどる」でこの呪文ウィンドウを閉じてコマンドに戻る(DQ4風)。
    options.push({ label: 'もどる', action: () => this.popMenu() });
    this.pushMenu(options);
  }

  private showItemMenu(actor: PartyMember): void {
    if (actor.inventory.length === 0) {
      this.log(`${actor.name}は どうぐを 持っていない！`);
      this.time.delayedCall(700, () => this.renderMenuCursors());
      return;
    }
    const options: MenuOption[] = actor.inventory.map((itemId, idx) => {
      const item = ITEMS[itemId];
      return { label: item ? item.name : itemId, action: () => this.useItem(actor, idx) };
    });
    options.push({ label: 'もどる', action: () => this.popMenu() });
    this.pushMenu(options);
  }

  // ── 行動実行 ──────────────────────────────────────────────────
  // 敵の撃破処理。倒した瞬間にグラフィックを消し(レベルアップ等のメッセージが
  // 流れている間も表示され続けるとの不具合報告への対応)、報酬を積算する。
  // 単体戦では従来通りonVictory()側でまとめて「を たおした！」を表示するため、
  // ここでは複数戦の場合のみ、その場で表示する追加テキストを返す。
  private finishEnemy(enemy: EnemyInstance): string {
    if (enemy.dead) return '';
    enemy.dead = true;
    this.tweens.add({ targets: enemy.sprite, alpha: 0, scale: enemy.sprite.scale * 0.7, duration: 260 });
    enemy.nameText.setVisible(false);
    enemy.hpText.setVisible(false);
    this.totalExp += enemy.def.exp;
    this.totalGold += enemy.def.gold;
    return this.enemies.length > 1 ? `\n${enemy.displayName}を たおした！` : '';
  }

  // 状態異常を与える特殊武器(旧版index.html 16738/16740行付近)。
  // どくがのナイフ/毒牙の短剣は命中時30%で毒を、風魔の短剣は25%で
  // 「麻痺」(実装上はtmpSleepと同一)を与える。
  private applyWeaponStatusProc(actor: PartyMember, enemy: EnemyInstance): string | null {
    const weaponId = actor.equipment.weapon;
    if ((weaponId === 'w16' || weaponId === 'w_dagger_03') && !enemy.poisoned && Math.random() < 0.3) {
      enemy.poisoned = true;
      return `${enemy.displayName}は どくを うえつけられた！`;
    }
    if (weaponId === 'w_dagger_01' && Math.random() < 0.25) {
      enemy.tmpSleep = (enemy.tmpSleep || 0) + 2;
      return `${enemy.displayName}は しびれて うごけなくなった！`;
    }
    return null;
  }

  private commandAttack(actor: PartyMember): void {
    this.clearMenu();
    // パニック/幻惑(tmpBlind)状態だと5割の確率で攻撃が外れる
    // (旧版index.html 16682行付近をそのまま移植)。対象選択より前に判定する。
    if (actor.tmpBlind && actor.tmpBlind > 0 && Math.random() < 0.5) {
      this.busy = true;
      this.log(`${actor.name}の こうげき！\nしかし まぼろしに つつまれて こうげきが あたらない！`);
      this.time.delayedCall(800, () => this.afterActorTurn());
      return;
    }
    this.chooseTarget((enemy) => {
      this.busy = true;
      const defMod = enemy.tmpDef > 0 ? 1.5 : enemy.tmpDef < 0 ? 0.5 : 1;
      const result = calculatePlayerAttack(actor, enemy.def, defMod);
      // high_evasion(敵の高回避)で攻撃が空振りした場合。
      if (result.evaded) {
        this.log(`${actor.name}の こうげき！\n${enemy.displayName}は すばやく みを かわした！`);
        this.time.delayedCall(800, () => this.afterActorTurn());
        return;
      }
      enemy.hp -= result.value;
      this.updateHpDisplay();
      let msg = `${actor.name}の こうげき！\n${enemy.displayName}に ${result.value}の ダメージ！`;
      if (result.isMetalBody) msg = `${actor.name}の こうげき！\n${enemy.displayName}に ${result.value}の ダメージ！\n手ごたえが なかった……`;
      else if (result.isCritical) msg += `\n会心の 一撃！！`;
      else if (result.elemResult === 'weak') msg += `\n弱点を ついた！`;
      else if (result.elemResult === 'resist') msg += `\n手ごたえが うすい……`;
      if (enemy.hp > 0) {
        const procMsg = this.applyWeaponStatusProc(actor, enemy);
        if (procMsg) msg += `\n${procMsg}`;
      } else {
        msg += this.finishEnemy(enemy);
      }
      this.log(msg);
      this.punchEnemy(enemy);
      if (result.isCritical) this.playCriticalEffect();
      this.time.delayedCall(800, () => this.afterActorTurn());
    }, () => this.showMainMenu(actor));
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
    // 封印(tmpSilence)状態では呪文を唱えられない(旧版index.html 17509行付近)。
    if (actor.tmpSilence && actor.tmpSilence > 0) {
      this.busy = true;
      this.log(`${actor.name}は じゅもんを ふうじられている！`);
      this.time.delayedCall(800, () => this.afterActorTurn());
      return;
    }
    // 単体を狙う攻撃呪文/ルカン(敵単体デバフ)のみ対象選択を挟む。
    // 敵全体(target:'enemies')・味方対象呪文は選択不要。
    const needsTarget = (spell.type === 'attack' && spell.target === 'enemy') || spell.id === 'rukan';
    if (needsTarget) {
      this.chooseTarget(
        (enemy) => this.executeCastSpell(actor, spell, enemy),
        () => this.showMainMenu(actor),
      );
    } else {
      this.executeCastSpell(actor, spell, undefined);
    }
  }

  private executeCastSpell(actor: PartyMember, spell: SpellDef, singleTarget: EnemyInstance | undefined): void {
    this.busy = true;
    actor.mp -= effectiveSpellCost(actor, spell.mp);
    this.playSpellCastSe(spell);
    // 属性別の視覚エフェクト(旧版のplaySpellEffect()、src/battle/spellEffects.ts参照)。
    // 攻撃/敵デバフは敵の位置(複数対象時は中心)、回復/味方バフはパーティステータス欄付近。
    // 「効果が一瞬すぎて何が起きたか分からない」というフィードバックに対応するため、
    // エフェクトの再生が完全に終わってから(onComplete)ダメージ数値やメッセージを
    // 反映する。旧版のawait hitStop()+await playSpellEffect()と同じ「先に見せてから
    // 結果を出す」順序を守るための構成。
    const { width, height } = this.scale;
    if (isMonsterTargetedSpell(spell)) {
      const targets = singleTarget ? [singleTarget] : this.aliveEnemies();
      // 敵スプライトはorigin(0.5,1)(足元基準)のため、エフェクトは見た目の
      // 中心(足元からdisplayHeight/2上)に発生させる。
      const cx = targets.reduce((s, e) => s + e.sprite.x, 0) / Math.max(1, targets.length);
      const cy = targets.reduce((s, e) => s + (e.sprite.y - e.sprite.displayHeight / 2), 0) / Math.max(1, targets.length);
      playSpellEffect(this, spell, cx, cy, () => this.resolveSpellEffect(actor, spell, singleTarget));
    } else {
      playSpellEffect(this, spell, width * 0.28, height * 0.48 + 20, () => this.resolveSpellEffect(actor, spell, singleTarget));
    }
  }

  private resolveSpellEffect(actor: PartyMember, spell: SpellDef, singleTarget: EnemyInstance | undefined): void {
    if (spell.type === 'attack') {
      const targets = spell.target === 'enemies' ? this.aliveEnemies() : [singleTarget!];
      const lines = [`${actor.name}は ${spell.name}を となえた！`];
      let anyHit = false;
      const powerMult = spellPowerMult(actor.equipment);
      for (const enemy of targets) {
        const result = calculateSpellDamage(spell.value, spell.element, enemy.def, powerMult);
        if (result.immune) {
          lines.push(`${enemy.displayName}には まほうが ぜんぜん きかない！`);
          continue;
        }
        anyHit = true;
        enemy.hp -= result.value;
        let line = `${enemy.displayName}に ${result.value}の ダメージ！`;
        if (result.elemResult === 'weak') line += ' こうかは ばつぐんだ！';
        else if (result.elemResult === 'resist') line += ' 手ごたえが うすい……';
        lines.push(line);
        if (enemy.hp <= 0) lines.push(this.finishEnemy(enemy).trim());
        this.punchEnemy(enemy);
      }
      this.updateHpDisplay();
      this.log(lines.filter((l) => l.length > 0).join('\n'));
      if (!anyHit) {
        // 全体が無効化された場合でもクリティカル演出等は不要。
      }
    } else if (spell.type === 'heal') {
      if (spell.id === 'zaorn') {
        const target = deadAlly(this.party);
        if (target) {
          target.hp = Math.min(target.maxHp, spell.value);
          target.isPoisoned = false;
          this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}は いきかえった！`);
        } else {
          this.log(`${actor.name}は ${spell.name}を となえたが、\n対象が いなかった……`);
        }
      } else if (spell.id === 'kiari') {
        // 毒/睡眠(旧版のtmpSleep)を癒やす(index.html 15931行付近と同じ文言)。
        const target = this.party.find((m) => m.hp > 0 && (m.isPoisoned || (m.tmpSleep && m.tmpSleep > 0))) ?? actor;
        target.isPoisoned = false;
        target.tmpSleep = 0;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${target.name}の どくや マヒが とけた！`);
      } else if (spell.target === 'allies') {
        // 全体回復(ベホマラ等)。以前は mostInjuredAlly で1人しか回復しない
        // バグがあった。終盤に最大HPが数千になると固定100では不足するため、
        // 装備の呪文威力倍率も乗せた上で「固定値 または 最大HPの35% の大きい方」
        // を全生存メンバーに適用する。
        const powerMult = spellPowerMult(actor.equipment);
        const alive = this.party.filter((m) => m.hp > 0);
        const lines = [`${actor.name}は ${spell.name}を となえた！`];
        for (const m of alive) {
          const amount = Math.floor(Math.max(spell.value, m.maxHp * 0.35) * powerMult);
          const healed = Math.min(m.maxHp - m.hp, amount);
          m.hp += healed;
          lines.push(`${m.name}の HPが ${healed} かいふくした！`);
        }
        this.log(lines.join('\n'));
      } else {
        // 単体回復(ホイム/ベホイム/ベホマ)。威力倍率を反映し、終盤でも腐らないよう
        // 固定値と最大HP割合の大きい方を使う。ベホマ(完全回復)は最大HPまで回復する。
        const target = mostInjuredAlly(this.party);
        if (target) {
          const powerMult = spellPowerMult(actor.equipment);
          const amount = spell.id === 'behoma' ? target.maxHp : Math.floor(Math.max(spell.value, target.maxHp * 0.4) * powerMult);
          const healed = Math.min(target.maxHp - target.hp, amount);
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
      // 簡略化)を移植したもの。ルカン(単体)/マヌーサ(敵全体)はspell.targetに従う。
      const turns = 3;
      if (spell.id === 'skala') {
        actor.tmpDef = spell.value || 20;
        actor.tmpDefTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${actor.name}の しゅびりょくが あがった！`);
      } else if (spell.id === 'baikil') {
        actor.tmpAtk = spell.value || 30;
        actor.tmpAtkTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${actor.name}の こうげきりょくが あがった！`);
      } else if (spell.id === 'rukan' && singleTarget) {
        singleTarget.tmpDef = -(spell.value || 20);
        singleTarget.tmpDefTurns = turns;
        this.log(`${actor.name}は ${spell.name}を となえた！\n${singleTarget.displayName}の しゅびりょくが さがった！`);
      } else if (spell.id === 'manusa') {
        // 旧版の「幻惑」(パニック=tmpBlind、物理攻撃が5割で外れる)を敵全体に付与する
        // (実データ: index.html 16891行付近、succubusの魅惑の踊り。spell.target==='enemies')。
        this.aliveEnemies().forEach((enemy) => {
          enemy.tmpBlind = (enemy.tmpBlind || 0) + 2;
        });
        this.log(`${actor.name}は ${spell.name}を となえた！\n敵は こんらんした もようだ！`);
      } else {
        this.log(`${actor.name}は ${spell.name}を となえた！`);
      }
    }
    this.updatePartyStatus();
    this.time.delayedCall(900, () => this.afterActorTurn());
  }

  // 戦闘中に効果が発動するtoolアイテムのeffect一覧。これ以外は戦闘中には
  // 使っても意味がないため、消費せず「今は つかえない」で弾く(重大な
  // 消費バグ対策: 以前は未対応効果でも先に所持品から削除していた)。
  private static readonly BATTLE_USABLE_EFFECTS = new Set([
    'hp_recovery', 'mp_recovery', 'cure_poison', 'cure_paralyze', 'revive',
    'at_plus', 'def_plus', 'spd_plus', 'hp_plus', 'mp_plus', 'life_nut',
  ]);

  private useItem(actor: PartyMember, itemIndex: number): void {
    const itemId = actor.inventory[itemIndex];
    const item = ITEMS[itemId];
    this.clearMenu();
    this.busy = true;

    // 戦闘中に効果のないアイテムは消費せずに弾く。
    if (!item || !item.effect || !BattleScene.BATTLE_USABLE_EFFECTS.has(item.effect)) {
      this.log(`${actor.name}は ${item ? item.name : itemId}を つかおうとした……\nしかし 戦闘中には つかえない！`);
      this.time.delayedCall(900, () => {
        this.busy = false;
        this.promptNextActor();
      });
      return;
    }

    // ここから先は効果があるので消費する。
    actor.inventory.splice(itemIndex, 1);

    if (item.effect === 'hp_recovery') {
      AudioManager.playSe(this, 'heal');
      const target = mostInjuredAlly(this.party);
      if (target) {
        const healed = Math.min(target.maxHp - target.hp, item.value ?? 0);
        target.hp += healed;
        this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の HPが ${healed} かいふくした！`);
      } else {
        this.log(`${actor.name}は ${item.name}を つかった！`);
      }
    } else if (item.effect === 'mp_recovery') {
      AudioManager.playSe(this, 'heal');
      const target = this.party.filter((m) => m.hp > 0).reduce<PartyMember | null>((a, b) => (!a || b.mp / b.maxMp < a.mp / a.maxMp ? b : a), null) ?? actor;
      const restored = Math.min(target.maxMp - target.mp, item.value ?? 0);
      target.mp += restored;
      this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の MPが ${restored} かいふくした！`);
    } else if (item.effect === 'cure_poison') {
      // 旧版index.html 17701行付近と同じ文言(毒消し草等)。SEは通常の回復とは
      // 別の専用音(status_cure)を鳴らす(index.html 16032〜16033行付近)。
      AudioManager.playSe(this, 'status_cure');
      const target = this.party.find((m) => m.hp > 0 && m.isPoisoned) ?? actor;
      target.isPoisoned = false;
      this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の どくが きえた！`);
    } else if (item.effect === 'cure_paralyze') {
      AudioManager.playSe(this, 'status_cure');
      const target = this.party.find((m) => m.hp > 0 && m.tmpSleep && m.tmpSleep > 0) ?? actor;
      target.tmpSleep = 0;
      this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}の マヒが とけた！`);
    } else if (item.effect === 'revive') {
      const target = deadAlly(this.party);
      if (target) {
        AudioManager.playSe(this, 'heal');
        target.hp = Math.floor(target.maxHp / 2);
        target.isPoisoned = false;
        target.tmpSleep = 0;
        this.log(`${actor.name}は ${item.name}を つかった！\n${target.name}は いきかえった！`);
      } else {
        // 蘇生対象がいない → 消費を取り消して弾く
        actor.inventory.splice(itemIndex, 0, itemId);
        this.log(`${actor.name}は ${item.name}を つかおうとしたが、\n対象が いなかった……`);
      }
    } else {
      // 種・木の実系: 能力値を恒久的に上昇させる。
      const g = this.applySeedEffect(actor, item.effect);
      this.log(`${actor.name}は ${item.name}を つかった！\n${g}`);
    }
    this.updatePartyStatus();
    this.updateHpDisplay();
    this.time.delayedCall(900, () => this.afterActorTurn());
  }

  // 種・木の実の恒久能力上昇(旧版のステータス加算を移植)。
  private applySeedEffect(actor: PartyMember, effect: string): string {
    switch (effect) {
      case 'at_plus': actor.atk += 3; return `${actor.name}の ちからが あがった！`;
      case 'def_plus': actor.def += 3; return `${actor.name}の みのまもりが あがった！`;
      case 'spd_plus': actor.spd += 3; return `${actor.name}の すばやさが あがった！`;
      case 'hp_plus': actor.maxHp += 10; actor.hp += 10; return `${actor.name}の さいだいHPが あがった！`;
      case 'mp_plus': actor.maxMp += 8; actor.mp += 8; return `${actor.name}の さいだいMPが あがった！`;
      case 'life_nut': actor.maxHp += 25; actor.hp += 25; return `${actor.name}の さいだいHPが 大きく あがった！`;
      default: return '';
    }
  }

  private commandFlee(): void {
    this.clearMenu();
    this.busy = true;
    this.log('うまく にげきれた！');
    this.time.delayedCall(700, () => this.scene.start('Field'));
  }

  private afterActorTurn(): void {
    this.busy = false;
    if (this.aliveEnemies().length === 0) {
      this.onVictory();
      return;
    }
    this.turnIndex++;
    this.promptNextActor();
  }

  private punchEnemy(enemy: EnemyInstance): void {
    this.tweens.add({
      targets: enemy.sprite,
      x: enemy.sprite.x + 8,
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
  // 旧版は敵1体につき1回ずつ行動する(複数体出現時は生存している敵の数だけ
  // 攻撃が発生する)。ここではプレイヤー側の行動順(turnOrder/turnIndex)と
  // 同じ構造の敵側行動順(enemyTurnOrder/enemyTurnIndex)を新たに設け、
  // 生存中の敵を1体ずつ順番に行動させる。
  private monsterTurn(): void {
    this.clearMenu();
    this.busy = true;
    // high_speed を持つ敵を先に行動させる(素早い敵の脅威を表現)。
    this.enemyTurnOrder = this.aliveEnemies().sort((a, b) => {
      const sa = (a.def.traits ?? []).includes('high_speed') ? 1 : 0;
      const sb = (b.def.traits ?? []).includes('high_speed') ? 1 : 0;
      return sb - sa;
    });
    this.enemyTurnIndex = 0;
    this.promptNextEnemyAction();
  }

  private promptNextEnemyAction(): void {
    if (this.party.every((m) => m.hp <= 0)) {
      this.onDefeat();
      return;
    }
    if (this.aliveEnemies().length === 0) {
      this.onVictory();
      return;
    }
    if (this.enemyTurnIndex >= this.enemyTurnOrder.length) {
      this.busy = false;
      this.startRound();
      return;
    }
    const enemy = this.enemyTurnOrder[this.enemyTurnIndex];
    this.enemyTurnIndex++;
    if (enemy.dead) {
      this.promptNextEnemyAction();
      return;
    }

    // 睡眠/石化/麻痺(tmpSleep)状態では行動できない
    // (旧版index.html 16636行付近と同じ文言)。
    if (enemy.tmpSleep > 0) {
      this.log(`${enemy.displayName}は うごけない！`);
      this.time.delayedCall(700, () => this.promptNextEnemyAction());
      return;
    }

    // 逃走(high_escape_rate): 手番開始時に判定。逃げた敵は行動せず戦場を去る。
    // はぐれグラちゃん等のメタル系。逃げられた敵は経験値もゴールドも落とさない。
    if (enemyTriesToEscape(enemy.def)) {
      this.enemyEscapes(enemy);
      this.log(`${enemy.displayName}は すばやく にげだした！`);
      this.updateHpDisplay();
      this.time.delayedCall(900, () => this.promptNextEnemyAction());
      return;
    }

    // HP自動回復(hp_regen): 手番開始時に最大HPの8%を回復する。
    if (enemy.def.traits?.includes('hp_regen') && enemy.hp < enemy.def.maxHp) {
      const heal = Math.floor(enemy.def.maxHp * 0.08);
      enemy.hp = Math.min(enemy.def.maxHp, enemy.hp + heal);
      this.updateHpDisplay();
    }

    // 行動回数を特性から決定する(src/battle/enemyAI.ts参照)。
    this.executeEnemyAction(enemy, enemyActionCount(enemy.def), 0);
  }

  // 敵の逃走処理。撃破(finishEnemy)と違い経験値・ゴールドを加算しない。
  // 戦場から消える演出(横にスッと消える)を行い、escapedフラグを立てる。
  private enemyEscapes(enemy: EnemyInstance): void {
    if (enemy.dead) return;
    enemy.dead = true;
    enemy.escaped = true;
    AudioManager.playSe(this, 'cancel');
    this.tweens.add({ targets: enemy.sprite, alpha: 0, x: enemy.sprite.x + 160, duration: 400 });
    enemy.nameText.setVisible(false);
    enemy.hpText.setVisible(false);
  }

  // 敵1体の1アクションを実行し、残り回数があれば連続して行動する。
  // actionIndexは0起点、actionCountが総行動回数。
  private executeEnemyAction(enemy: EnemyInstance, actionCount: number, actionIndex: number): void {
    // 全滅/撃破済みなら即座に次の敵へ。
    if (enemy.dead || actionIndex >= actionCount) {
      this.time.delayedCall(250, () => this.promptNextEnemyAction());
      return;
    }
    if (this.party.every((m) => m.hp <= 0)) {
      this.onDefeat();
      return;
    }

    const next = () => this.executeEnemyAction(enemy, actionCount, actionIndex + 1);
    const alive = this.party.filter((m) => m.hp > 0);
    const target = alive[Math.floor(Math.random() * alive.length)];
    const atkMod = enemy.tmpAtk > 0 ? 1.5 : enemy.tmpAtk < 0 ? 0.5 : 1;

    // 行動の種類を決定(確率判定はsrc/battle/enemyAI.tsに集約)。
    // double_attack/multiple_attacks の敵は各手が必ず通常攻撃(特殊行動を選ばない)。
    const kind: ReturnType<typeof decideEnemyAction> = enemyActionsAreAttackOnly(enemy.def)
      ? 'normal'
      : decideEnemyAction({
          traits: enemy.def.traits ?? [],
          tmpBlind: enemy.tmpBlind,
          targetPoisoned: !!target.isPoisoned,
          targetEquipment: target.equipment,
        });

    if (kind === 'blind_miss') {
      this.log(`${enemy.displayName}の こうげき！\nしかし まぼろしに つつまれて こうげきが あたらない！`);
      this.time.delayedCall(700, next);
      return;
    }
    if (kind === 'ultimate') {
      this.enemyUltimateAttack(enemy, next);
      return;
    }
    if (kind === 'megaflare') {
      this.enemyFullPartyAttack(enemy, next, {
        name: 'メガフレア',
        verb: `${enemy.displayName}は メガフレアを はなった！`,
        element: null,
        atkMult: 1.3,
        defDiv: 12,
        shake: 0.014,
        flash: [255, 180, 40],
      });
      return;
    }
    if (kind === 'tsunami') {
      this.enemyFullPartyAttack(enemy, next, {
        name: 'つなみ',
        verb: `${enemy.displayName}は 大つなみを おこした！`,
        element: 'ice',
        atkMult: 0.8,
        defDiv: 8,
        shake: 0.01,
        flash: [60, 140, 255],
      });
      return;
    }
    if (kind === 'earthquake') {
      this.enemyFullPartyAttack(enemy, next, {
        name: 'じしん',
        verb: `${enemy.displayName}は だいちを ゆらした！`,
        element: null,
        atkMult: 0.85,
        defDiv: 8,
        shake: 0.016,
        flash: [180, 120, 40],
      });
      return;
    }
    if (kind === 'breath') {
      this.enemyBreathAttack(enemy, next);
      return;
    }
    if (kind === 'magic') {
      this.enemyMagicAttack(enemy, target, next);
      return;
    }
    if (kind === 'dark') {
      this.enemyDarkAttack(enemy, target, next);
      return;
    }
    if (kind === 'status') {
      const result = calculateMonsterAttack(enemy.def, target, atkMod);
      target.hp = Math.max(0, target.hp - result.value);
      target.isPoisoned = true;
      this.log(`${enemy.displayName}の 呪いの こうげき！\n${target.name}に ${result.value}の ダメージ！\n毒に おかされた！`);
      this.playEnemyAttackEffect();
      this.updatePartyStatus();
      this.time.delayedCall(900, next);
      return;
    }

    // ── 通常攻撃 ──
    const result = calculateMonsterAttack(enemy.def, target, atkMod);
    if (result.evaded) {
      this.log(`${enemy.displayName}の こうげき！\n${target.name}は ひらりと かわした！`);
    } else if (result.isCritical) {
      // 敵の会心(痛恨の一撃): critical_hit/high_critical特性を持つ敵のみ発生。
      target.hp = Math.max(0, target.hp - result.value);
      this.log(`${enemy.displayName}の つうこんの いちげき！\n${target.name}は ${result.value}の ダメージを うけた！`);
      this.cameras.main.shake(300, 0.01);
      this.playEnemyAttackEffect();

      const reflectPct = getPhysicalReflectPct(target.equipment);
      if (reflectPct > 0) {
        const reflectDmg = Math.max(1, Math.floor(result.value * reflectPct));
        enemy.hp -= reflectDmg;
        this.updateHpDisplay();
        let msg = `${enemy.displayName}の つうこんの いちげき！\n${target.name}は ${result.value}の ダメージを うけた！\n${target.name}の よろいが こうげきを はねかえした！\n${enemy.displayName}に ${reflectDmg}の ダメージ！`;
        if (enemy.hp <= 0) msg += this.finishEnemy(enemy);
        this.log(msg);
      }
    } else {
      target.hp = Math.max(0, target.hp - result.value);
      this.log(`${enemy.displayName}の こうげき！\n${target.name}は ${result.value}の ダメージを うけた！`);
      this.playEnemyAttackEffect();

      // 物理反射装備(はぐれメタルの鎧「刃」等)を持つ場合、受けたダメージの一部を跳ね返す。
      const reflectPct = getPhysicalReflectPct(target.equipment);
      if (reflectPct > 0) {
        const reflectDmg = Math.max(1, Math.floor(result.value * reflectPct));
        enemy.hp -= reflectDmg;
        this.updateHpDisplay();
        let msg = `${enemy.displayName}の こうげき！\n${target.name}は ${result.value}の ダメージを うけた！\n${target.name}の よろいが こうげきを はねかえした！\n${enemy.displayName}に ${reflectDmg}の ダメージ！`;
        if (enemy.hp <= 0) msg += this.finishEnemy(enemy);
        this.log(msg);
      }
    }
    this.updatePartyStatus();
    this.time.delayedCall(900, next);
  }

  // マホカンタ系装備(spell_reflect_always/spell_reflect_low)による呪文反射判定。
  // 発動した場合は敵にダメージを跳ね返して true を返す(呼び出し側は本来の
  // ダメージ処理をスキップする)。damageはもし反射しなかった場合のダメージ量。
  private tryReflectSpell(enemy: EnemyInstance, target: PartyMember, damage: number, next: () => void): boolean {
    const chance = getSpellReflectChance(target.equipment);
    if (chance <= 0 || Math.random() >= chance) return false;
    enemy.hp -= damage;
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.flash(200, 120, 200, 255);
    this.updateHpDisplay();
    let msg = `${enemy.displayName}の じゅもん こうげき！\n${target.name}の マホカンタが じゅもんを はねかえした！\n${enemy.displayName}に ${damage}の ダメージ！`;
    if (enemy.hp <= 0) msg += this.finishEnemy(enemy);
    this.log(msg);
    this.updatePartyStatus();
    this.time.delayedCall(1000, next);
    return true;
  }

  // 攻撃呪文(magic_attack): 守備力を半分しか考慮しない魔法ダメージ。
  private enemyMagicAttack(enemy: EnemyInstance, target: PartyMember, next: () => void): void {
    const base = Math.floor(enemy.def.atk * 0.9);
    const defMult = getIncomingDamageMult(target.equipment, null, true);
    const dmg = Math.max(1, Math.floor((base - effectiveDef(target) / 6) * defMult) + Math.floor(Math.random() * 6));
    // マホカンタ系装備なら敵へ反射する。
    if (this.tryReflectSpell(enemy, target, dmg, next)) return;
    target.hp = Math.max(0, target.hp - dmg);
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.flash(180, 120, 40, 200);
    this.log(`${enemy.displayName}は じゅもんを となえた！\n${target.name}に ${dmg}の ダメージ！`);
    this.updatePartyStatus();
    this.time.delayedCall(900, next);
  }

  // ブレス攻撃(breath): 全員に属性ダメージ。
  private enemyBreathAttack(enemy: EnemyInstance, next: () => void): void {
    const element = (enemy.def.traits ?? []).includes('ice_element') ? 'ice' : (enemy.def.traits ?? []).includes('fire_element') ? 'fire' : null;
    const base = Math.floor(enemy.def.atk * 0.7);
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.shake(400, 0.008);
    this.cameras.main.flash(220, element === 'ice' ? 120 : 220, element === 'ice' ? 180 : 60, element === 'ice' ? 255 : 30);
    const lines = [`${enemy.displayName}は すさまじい ブレスを はいた！`];
    this.party.filter((m) => m.hp > 0).forEach((m) => {
      const defMult = getIncomingDamageMult(m.equipment, element, true);
      const dmg = Math.max(1, Math.floor((base - effectiveDef(m) / 8) * defMult) + Math.floor(Math.random() * 5));
      m.hp = Math.max(0, m.hp - dmg);
      lines.push(`${m.name}に ${dmg}の ダメージ！`);
    });
    this.log(lines.join('\n'));
    this.updatePartyStatus();
    this.time.delayedCall(1100, next);
  }

  // 暗黒攻撃(dark_attack): 単体に大ダメージ+確率で封印。
  private enemyDarkAttack(enemy: EnemyInstance, target: PartyMember, next: () => void): void {
    const base = Math.floor(enemy.def.atk * 1.1);
    const defMult = getIncomingDamageMult(target.equipment, 'dark', true);
    const dmg = Math.max(1, Math.floor((base / 2 - effectiveDef(target) / 6) * defMult) + Math.floor(Math.random() * 8));
    // マホカンタ系装備なら敵へ反射する(封印も付与されない)。
    if (this.tryReflectSpell(enemy, target, dmg, next)) return;
    target.hp = Math.max(0, target.hp - dmg);
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.flash(200, 60, 0, 90);
    let msg = `${enemy.displayName}の 暗黒の いちげき！\n${target.name}に ${dmg}の ダメージ！`;
    // 30%で封印(呪文を一定ターン使えなくする)。耐性装備で軽減。
    if (target.hp > 0 && Math.random() < 0.3 * statusResistMultiplier(target.equipment)) {
      target.tmpSilence = (target.tmpSilence ?? 0) + 3;
      msg += `\n${target.name}は じゅもんを ふうじられた！`;
    }
    this.log(msg);
    this.playEnemyAttackEffect();
    this.updatePartyStatus();
    this.time.delayedCall(1000, next);
  }

  // 究極攻撃(ultimate_attack): 全員に高ダメージ(最終ボス専用の大技)。
  private enemyUltimateAttack(enemy: EnemyInstance, next: () => void): void {
    const base = Math.floor(enemy.def.atk * 1.2);
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.shake(600, 0.012);
    this.cameras.main.flash(300, 255, 255, 255);
    const lines = [`${enemy.displayName}は 全ての 力を 解き放った！！`];
    this.party.filter((m) => m.hp > 0).forEach((m) => {
      const defMult = getIncomingDamageMult(m.equipment, null, true);
      const dmg = Math.max(1, Math.floor((base - effectiveDef(m) / 10) * defMult) + Math.floor(Math.random() * 10));
      m.hp = Math.max(0, m.hp - dmg);
      lines.push(`${m.name}に ${dmg}の ダメージ！`);
    });
    this.log(lines.join('\n'));
    this.updatePartyStatus();
    this.time.delayedCall(1300, next);
  }

  // 全体特殊攻撃(tsunami_attack/earthquake/mega_flare)の共通処理。
  // ブレス/ultimateと同系統の全体ダメージだが、技ごとに威力・属性・演出を変える。
  private enemyFullPartyAttack(
    enemy: EnemyInstance,
    next: () => void,
    opts: { name: string; verb: string; element: 'fire' | 'ice' | 'dark' | null; atkMult: number; defDiv: number; shake: number; flash: [number, number, number] },
  ): void {
    const base = Math.floor(enemy.def.atk * opts.atkMult);
    AudioManager.playSe(this, 'magic_cast');
    this.cameras.main.shake(500, opts.shake);
    this.cameras.main.flash(260, opts.flash[0], opts.flash[1], opts.flash[2]);
    const lines = [opts.verb];
    this.party.filter((m) => m.hp > 0).forEach((m) => {
      const defMult = getIncomingDamageMult(m.equipment, opts.element, true);
      const dmg = Math.max(1, Math.floor((base - effectiveDef(m) / opts.defDiv) * defMult) + Math.floor(Math.random() * 6));
      m.hp = Math.max(0, m.hp - dmg);
      lines.push(`${m.name}に ${dmg}の ダメージ！`);
    });
    this.log(lines.join('\n'));
    this.updatePartyStatus();
    this.time.delayedCall(1200, next);
  }

  // ── 表示更新 ──────────────────────────────────────────────────
  private updateHpDisplay(): void {
    this.enemies.forEach((enemy) => {
      if (enemy.dead) return;
      const ails: string[] = [];
      if (enemy.poisoned) ails.push('毒');
      if (enemy.tmpSleep > 0) ails.push('睡眠');
      if (enemy.tmpBlind > 0) ails.push('パニック');
      const tag = ails.length ? ` [${ails.join('/')}]` : '';
      enemy.hpText.setText(`HP ${Math.max(0, enemy.hp)}/${enemy.def.maxHp}${tag}`);
    });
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
    this.party.forEach((m, i) => {
      const text = this.partyCardTexts[i];
      if (!text) return;
      const dead = m.hp <= 0 ? '\n(戦闘不能)' : '';
      const mpPart = m.maxMp > 0 ? `\nMP${m.mp}/${m.maxMp}` : '';
      text.setText(`${m.name} Lv${m.level}\nHP${Math.max(0, m.hp)}/${m.maxHp}${mpPart}${dead}${this.statusTags(m)}`);
    });
  }

  private log(msg: string): void {
    this.logText.setText(msg);
    const fixedH = BattleScene.BOTTOM_BAND_H - 16;
    // コマンドメニューが閉じているとき（作戦コマンド選択後のメッセージ表示中）は
    // 右のコマンド窓の分まで横幅を広げてメッセージを見やすくする。
    const { width } = this.scale;
    const margin = BattleScene.MARGIN;
    const w = this.menuStack.length === 0
      ? width - margin * 2
      : this.messageAreaW;
    this.messageBg.setSize(w, fixedH);
    this.messageBg.setPosition(this.messageAreaX + w / 2, this.messageAreaBottom - fixedH / 2);
    this.logText.setFixedSize(w - 20, BattleScene.BOTTOM_BAND_H - 36);
    this.logText.setPosition(this.messageAreaX + 10, this.messageAreaBottom - fixedH + 10);
  }

  private onVictory(): void {
    this.clearMenu();
    const state = GameState.instance;

    // 全ての敵が逃走して戦場から去った場合(撃破ゼロ)。
    // 経験値・ゴールド・報酬・レベルアップは一切発生させず、「にげられた」で終了する。
    // (1体でも撃破していればescapedは全員trueにならないため、通常の勝利処理に進む)
    if (this.enemies.length > 0 && this.enemies.every((e) => e.escaped)) {
      this.updatePartyStatus();
      this.nextScene = () => {
        const st = GameState.instance;
        this.scene.start('Field', { mapId: st.currentMapId, x: st.posX, y: st.posY });
      };
      const msg = this.enemies.length === 1
        ? `${this.enemies[0].displayName}は にげてしまった……`
        : 'てきは みな にげてしまった……';
      this.showVictorySequence([msg], 0);
      return;
    }

    // 通常エンカウント(ボス以外)には進行段階に応じたゴールド倍率を掛け、
    // 装備更新ペースに収入を追従させる(economy.ts参照)。ボス戦は報酬が
    // 固定設計のため倍率を掛けない(全敵がboss/final_bossを持たない時のみ適用)。
    const isBossBattle = this.enemies.some((e) => {
      const t = e.def.traits ?? [];
      return t.includes('boss') || t.includes('final_boss');
    });
    if (!isBossBattle) {
      this.totalGold = Math.floor(this.totalGold * goldRewardMultiplier(state.flags));
    }
    // 装備による経験値/ゴールド増加(exp_up/gold_up)を反映する。
    this.totalExp = Math.floor(this.totalExp * partyRewardMult(this.party, 'exp_up'));
    this.totalGold = Math.floor(this.totalGold * partyRewardMult(this.party, 'gold_up'));
    state.gold += this.totalGold;
    state.exp += this.totalExp;

    // 単体戦は従来通り「を たおした！」と報酬を1メッセージにまとめる。
    // 複数戦では各撃破時(finishEnemy)に既に個別の撃破メッセージを出しているため、
    // ここでは合計の経験値/ゴールドのみ表示する。
    const messages: string[] =
      this.enemies.length === 1
        ? [`${this.primary.displayName}を たおした！\n${this.totalExp}の けいけんちと ${this.totalGold}Gを てにいれた！`]
        : [`${this.totalExp}の けいけんちと ${this.totalGold}Gを てにいれた！`];

    // 旧版と同じく、生存メンバー全員がモンスターの経験値をそれぞれ満額で受け取る
    // (均等分配ではない)。レベルアップは旧版のwhileループ(1度に複数回上がりうる)
    // をsrc/battle/leveling.tsへ移植したものをそのまま使う。
    const alive = this.party.filter((m) => m.hp > 0);
    for (const m of alive) {
      m.exp += this.totalExp;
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
    // 通常戦闘(ボス以外)のランダムアイテムドロップ(30%、価格で重み付け:
    // 薬草など安い消耗品は高確率、高額レアは低確率。src/battle/drops.ts)。
    if (!isBossBattle) {
      const dropId = rollEnemyDrop();
      const dropItem = dropId ? ITEMS[dropId] : undefined;
      const holder = state.party.find((m) => m.inventory.length < 8 && m.hp > 0);
      if (dropId && dropItem && holder) {
        holder.inventory.push(dropId);
        const who = this.enemies.length === 1 ? this.primary.displayName : 'てき';
        messages.push(`${who}は 『${dropItem.name}』を おとした！`);
      }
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
    // src/data/substories.ts参照。ボス戦は常に単体戦のためprimaryを使う。
    const primaryId = this.primary.def.id;
    messages.push(...handleBossVictorySQ(primaryId));

    // 偽王討伐編(index.html 15167〜15218行/12356〜12419行付近を移植)。
    // boss_maou(第1形態)撃破 → 中間演出 → boss_maou_final(第2形態)へ連続突入。
    // boss_maou_final撃破 → 長文ナレーション → flag_2nd_maou_cleared成立 →
    // 王城へ帰還(王に再度話しかけるとboss_gura_finalへ)。
    // boss_gura_final撃破 → 真エンディング → last_boss_defeated成立 → 自由行動へ。
    this.nextScene = () => {
      const st = GameState.instance;
      this.scene.start('Field', { mapId: st.currentMapId, x: st.posX, y: st.posY });
    };
    if (primaryId === 'boss_maou') {
      messages.push(
        '王の 面影は 崩れ落ちた……\nしかし……！',
        '『……よくぞ ここまで 来た……\n境界の 使者よ……\n……だが……まだ 終わりでは ない……！！\nこれが わしの 抱え続けた\n澱みの 姿……直視するがいい……！』',
        '面影の 奥から 黒い 靄が 溢れ出した……！\n十年分の 孤独と 恐れが\n形を 成していく……！！',
        '【澱みの 化身】が 現れた！！\nこれが ボルド王の 心の 奥に\n巣食い続けてきた 恐れの 姿——\n分断そのものが 凝り固まった 姿……！！'
      );
      this.nextScene = () => this.scene.start('Battle', { monsterId: 'boss_maou_final' });
    } else if (primaryId === 'boss_maou_final') {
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
    } else if (primaryId === 'boss_gura_final') {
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

import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MapRegistry } from '../data/MapRegistry';
import { isFieldLikeMapId, isSolidTile } from '../data/tileIds';
import { TILE } from '../data/tileIds';
import { getAtlasFrameIndex, pickTileVariant, TILE_ATLAS_KEY, TILE_ATLAS_TILE_SIZE } from '../render/TileTextures';
import { MONSTERS } from '../data/monsters';
import { isBossNpcId } from '../data/bosses';
import { isSubquestBattleNpc, SUBQUEST_BATTLES } from '../data/subquests';
import { AudioManager } from '../audio/AudioManager';
import { getItemShopStock, getWeaponShopStock, innPricePerPerson, isInnNpc, isPriestNpc, isShopNpc, isWeaponShopNpc } from '../data/shops';
import { equipItem } from '../battle/equip';
import { ITEMS } from '../data/items';
import { encodeSave, formatPassword, saveAdventureBook } from '../save/password';
import { isChestNpc, resolveChestReward } from '../data/chests';
import { SPELLS } from '../data/spells';
import { effectiveAtk, effectiveDef, walkRegen } from '../battle/stats';
import { reqExpForLevel } from '../data/growth';
import {
  checkMemoryFlash,
  checkSQ10Unlock,
  handleStoryChest,
  handleStoryNpcTalk,
  isDynamicStoryNpc,
  isStoryChestNpc,
  narrate2ndLoopTownNpc,
  narrateDarkGeneralGate,
  narrateDynamicStoryNpc,
  narrateEdenEntrance,
  narrateKing,
  narrateSecretTraveler,
  EDEN_SHOP_ITEM_IDS,
  SUBSTORIES,
} from '../data/substories';
import { getPostgameNpcs } from '../data/postgameNpcs';
import { getProgressDialogue } from '../data/npcProgressDialogue';
import { changeClass, otherJobs } from '../data/classChange';
import { BASE_FACING_RIGHT, extIdForJob, partyTextureKey } from '../data/partySprites';
import { decoDisplayScale, FLOOR_DECO_KEYS, PASSABLE_DECO_IDS } from '../data/decoAssets';
import { computeChokepoints } from '../data/chokepoints';
import { BET_OPTIONS, blackjackTotal, cardStr, evaluatePokerHand, handStr, newDeck } from '../data/casino';
import type { Card } from '../data/casino';
import { isSafeMapForWander, isWanderingNpc, randomWanderState, WANDER_CCW, WANDER_CW, WANDER_DIRS, WANDER_RADIUS } from '../data/npcWander';
import type { WanderState } from '../data/npcWander';
import { currentWorldPos, worldMapPos } from '../data/worldmap';
import { openExternalCasino } from '../casino/externalCasino';
import type { EquipmentSlots, FieldMapDef, ItemDef, PartyMember, SpellDef, TownNpc } from '../data/types';

const TILE_PX = 32;

interface SellEntry {
  owner: PartyMember;
  itemId: string;
  invIdx: number; // -1なら所持品ではなく装備スロット由来
  slot: keyof EquipmentSlots | null;
  item: ItemDef;
}

interface FieldSceneInitData {
  mapId?: string;
  x?: number;
  y?: number;
  showPrologue?: boolean;
}

// 旧版のdrawMap()は「移動先へ即座にpartyData.pos.x/yを書き換え、
// 描画は瞬間移動したものをそのまま表示する」設計で、これが
// カクカクした見た目の一因になっていた。
// ここではPhaserのTweenで見た目上の移動を滑らかに補間しつつ、
// ロジック上の現在地(GameState)は移動完了時にのみ確定させる。
//
// マップは public/data/maps.json (旧版を実機起動して取得した本物の
// マップデータ)をMapRegistry経由で参照する。1枚のプロトタイプ用サンプル
// マップだけを表示していた縦切り版と異なり、実際のマップは町で最大72x56
// マスあるため、カメラをプレイヤー追従にして画面外の描画コストを避ける。
export class FieldScene extends Phaser.Scene {
  private map!: FieldMapDef;
  // パーティ隊列(先頭=player、2〜4人目はfollowerSprites)。旧版の
  // displayOrder+moveHistory([i-1]番目の履歴座標を辿る)描画を移植したもの。
  private player!: Phaser.GameObjects.Sprite;
  private followerSprites: Phaser.GameObjects.Sprite[] = [];
  private deadMarks: (Phaser.GameObjects.Text | undefined)[] = [];
  private moveHistory: { x: number; y: number; dir: number }[] = [];
  private isMoving = false;
  private messageBox?: Phaser.GameObjects.Container;
  private stepsSinceEncounter = 0;
  // 巻物風ナレーション(プロローグ等)。旧版のbeginNarration()/typeMessage()を
  // 移植したもの(index.html 8701〜8760/18189〜18201行)。
  private pendingPrologue = false;
  private narrationImage?: Phaser.GameObjects.Image;
  private narrationText?: Phaser.GameObjects.Text;
  private narrationPages: string[] = [];
  private narrationPageIndex = 0;
  private narrationOnComplete?: () => void;

  constructor() {
    super('Field');
  }

  init(data: FieldSceneInitData): void {
    const state = GameState.instance;
    if (data.mapId) state.currentMapId = data.mapId;
    if (typeof data.x === 'number') state.posX = data.x;
    if (typeof data.y === 'number') state.posY = data.y;
    // PhaserはシーンをキーごとにインスタンスIDし直さず使い回すため、init()で
    // 明示的にリセットしない限り、会話中/ショップ中/装備メニュー中などの
    // UI状態が次回のcreate()に残ってしまう(例えば会話ボックスを開いたまま
    // 他マップへ強制遷移した場合、次のマップで古いNPCの会話が復活する)。
    // GameObject自体はPhaserのシーンシャットダウンで破棄されるが、それを指す
    // このシーンのフィールドは明示的にクリアする必要がある。
    this.isMoving = false;
    this.stepsSinceEncounter = 0;
    // moveHistoryは旧版もマップ読み込みのたびにリセットされる(隊列は新しい
    // マップに入った直後、全員が同じ位置から歩き出す)。
    this.moveHistory = [];
    this.pendingPrologue = !!data.showPrologue;
    this.narrationImage = undefined;
    this.narrationText = undefined;
    this.narrationPages = [];
    this.narrationPageIndex = 0;
    this.narrationOnComplete = undefined;
    this.activeNpc = undefined;
    this.activeNpcMessages = [];
    this.activeMessagePage = 0;
    this.onMessageClose = undefined;
    this.messageBox = undefined;
    this.messageText = undefined;
    this.messageBg = undefined;
    this.inShop = false;
    this.shopNpc = undefined;
    this.shopMode = 'top';
    this.shopStock = [];
    this.sellList = [];
    this.shopCursorIndex = 0;
    this.shopMessageBox = undefined;
    this.shopMessageText = undefined;
    this.shopTexts = [];
    this.listMenuOpen = false;
    this.listMenuLabels = [];
    this.listMenuCursor = 0;
    this.listMenuOnSelect = undefined;
    this.listMenuTexts = [];
    this.equipMenuOpen = false;
    this.equipStage = 'member';
    this.equipMemberIndex = 0;
    this.equipItemIndex = 0;
    this.equipResultBox = undefined;
    this.equipTexts = [];
    this.cardHoldOpen = false;
    this.cardHoldCards = [];
    this.cardHoldFlags = [];
    this.cardHoldCursor = 0;
    this.cardHoldOnConfirm = undefined;
    this.cardHoldTexts = [];
    this.worldMapOpen = false;
    this.worldMapObjects = [];
  }

  create(): void {
    const state = GameState.instance;
    const found = MapRegistry.get(state.currentMapId);
    if (!found) {
      // 旧版のCDN取得失敗時と同様、未知のマップIDでは進行不能になるため
      // 城下町エニシアへフォールバックする。
      console.warn(`[Field] マップが見つかりません: ${state.currentMapId} → map_town_01へフォールバック`);
      state.currentMapId = 'map_town_01';
      state.posX = 10;
      state.posY = 18;
    }
    this.map = MapRegistry.get(state.currentMapId)!;
    state.currentMapId = this.map.id; // エイリアス解決後の正規IDに揃える
    // 偽王討伐編クリア後に旧版が動的追加していた専用NPC(異世界の旅人/語り部の
    // 老婦/予言の修道女)。マップ本体は不変のレジストリ参照のため、対象が
    // あるときだけコピーして追加する(src/data/postgameNpcs.ts参照)。
    const extraNpcs = getPostgameNpcs(this.map.id);
    if (extraNpcs.length > 0) {
      this.map = { ...this.map, npcs: [...this.map.npcs, ...extraNpcs] };
    }
    AudioManager.playBgm(this, AudioManager.bgmKeyForMap(this.map.id));
    // レミト(ダンジョン脱出)の脱出先として、フィールドマップに来るたびに記録しておく
    // (旧版のpartyData.last_field_pos)。
    if (isFieldLikeMapId(this.map.id)) {
      state.lastFieldPos = { mapId: this.map.id, x: state.posX, y: state.posY };
    }

    this.drawMapTiles();
    this.drawNpcs();
    this.initNpcWander();

    const leaderExtId = extIdForJob(state.party[0]?.job ?? '勇者');
    this.player = this.add.sprite(
      state.posX * TILE_PX + TILE_PX / 2,
      state.posY * TILE_PX + TILE_PX / 2,
      partyTextureKey(leaderExtId, 'down')
    );
    this.followerSprites = [];
    this.deadMarks = [];
    for (let i = 1; i < state.party.length; i++) {
      const extId = extIdForJob(state.party[i]?.job ?? '勇者');
      this.followerSprites.push(this.add.sprite(0, 0, partyTextureKey(extId, 'down')));
    }
    this.renderPartySprites();

    const mapPxW = this.map.widthTiles * TILE_PX;
    const mapPxH = this.map.heightTiles * TILE_PX;
    this.cameras.main.setBounds(0, 0, mapPxW, mapPxH);
    this.cameras.main.startFollow(this.player, true, 0.18, 0.18);

    this.add
      .text(8, 8, this.map.name, { fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa', padding: { x: 6, y: 3 } })
      .setScrollFactor(0);
    this.add
      .text(this.scale.width - 8, 8, 'M: メニュー', { fontSize: '11px', color: '#a0c0ff', backgroundColor: '#000000aa', padding: { x: 6, y: 3 } })
      .setOrigin(1, 0)
      .setScrollFactor(0);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      // create()はマップ移動のたびに毎回呼ばれるため、以前の登録を消さずにonすると
      // 移動を繰り返すたびにキー入力が二重・三重に処理されてしまう(Phaserの
      // シーンインスタンスは使い回されるため)。毎回removeAllListenersしてから登録する。
      keyboard.removeAllListeners();
      keyboard.on(
        'keydown-UP',
        () => (this.listMenuOpen ? this.moveListMenu(-1) : this.inShop ? this.moveShopCursor(-1) : this.equipMenuOpen ? this.moveEquipCursor(-1) : this.tryMove(0, -1))
      );
      keyboard.on(
        'keydown-DOWN',
        () => (this.listMenuOpen ? this.moveListMenu(1) : this.inShop ? this.moveShopCursor(1) : this.equipMenuOpen ? this.moveEquipCursor(1) : this.tryMove(0, 1))
      );
      keyboard.on('keydown-LEFT', () => (this.cardHoldOpen ? this.moveCardHoldCursor(-1) : this.tryMove(-1, 0)));
      keyboard.on('keydown-RIGHT', () => (this.cardHoldOpen ? this.moveCardHoldCursor(1) : this.tryMove(1, 0)));
      keyboard.on(
        'keydown-ENTER',
        () =>
          this.narrationImage
            ? this.advanceNarration()
            : this.worldMapOpen
              ? this.closeWorldMap()
              : this.cardHoldOpen
                ? this.confirmCardHold()
                : this.listMenuOpen
                  ? this.confirmListMenu()
                  : this.inShop
                    ? this.confirmShopMenu()
                    : this.equipMenuOpen
                      ? this.confirmEquipMenu()
                      : this.interact()
      );
      keyboard.on(
        'keydown-SPACE',
        () =>
          this.narrationImage
            ? this.advanceNarration()
            : this.worldMapOpen
              ? this.closeWorldMap()
              : this.cardHoldOpen
                ? this.confirmCardHold()
                : this.listMenuOpen
                  ? this.confirmListMenu()
                  : this.inShop
                    ? this.confirmShopMenu()
                    : this.equipMenuOpen
                      ? this.confirmEquipMenu()
                      : this.interact()
      );
      keyboard.on('keydown-M', () => this.toggleFieldMenu());
      keyboard.on('keydown-ESC', () => {
        if (this.worldMapOpen) this.closeWorldMap();
        else if (this.equipMenuOpen) this.closeEquipMenu();
      });
    }

    // 偽王討伐編: 記憶回復パート。該当マップに初めて入場した際だけ回想を表示する
    // (src/data/substories.tsのcheckMemoryFlash()参照)。
    const memoryFlash = checkMemoryFlash(this.map.id);
    if (memoryFlash) this.showPlainMessage(memoryFlash);

    // 新規ゲーム開始直後のプロローグ(旧版index.html 18189〜18201行を移植)。
    if (this.pendingPrologue) {
      this.pendingPrologue = false;
      this.showPrologue();
    }
  }

  // 旧版のプロローグ(showChapterTitle("プロローグ","エニシア王国")+
  // beginNarration()〜endNarration())を移植したもの。
  private showPrologue(): void {
    const heroName = GameState.instance.party[0]?.name ?? 'ゆうしゃ';
    const pages = [
      '────── エニシア王国 ──────',
      'ボルド王の 治める この国は、高い 城壁と 閉ざされた 国境に 守られ、平穏だった。\n誰も 争いを 望まなかった。\nただ……ひとつだけ 誰も 口に しない ことが あった。',
      '国境の 外へ 出た 者は、二度と 戻らない。\n何百年も 前、世界は 一つに 繋がっていたと いう。\nだが 大いなる「分断」が 世界を 引き裂いて 以来\n隣国は 敵、外は 死の 世界だと 教えられてきた。',
      `${heroName}は 国境の 見張り台の そばで 育った 若者だった。\n旅立ちの 前夜……\n幼い頃から 世話に なった 老いた 門番が 小声で 囁いた。\n「……本当は 見た ことが あるんじゃ。\n壁の 向こうにも、同じように 笑う 人々が いるのを」`,
      '「いつか この目で 確かめる。\n────── 壁の 向こうに 何が あるのかを。」',
      '（──争いは、いつも「向こう」から 来ると 教えられて 育った。\nけれど、老いた 門番の 囁きだけが\nずっと 胸の 奥に 引っかかっていた。\nなら、恐れるべきは 向こう側じゃない。\n恐れるべきは、確かめもせずに 心を 閉ざす、\nこちら側の 弱さだ──）',
      '（怖くないと 言えば 嘘になる。\nそれでも──たとえ 幾度 拒まれても、笑われても、傷ついても。\nわたしは、人は 再び 手を 取り合えると、\n信じ続けると 決めた。\nそれが、この 旅で わたしが 持って行ける、\nたったひとつの 武器だから。）',
      `エニシアの 城下町に 戻った ${heroName}。\nボルド王が「境界の 使者」を 選ぶという 知らせが 届いた……`,
      'まずは この 城下町の 城へ 向かい、\nボルド王に 会おう。\n（メニューの「ちず」で いつでも 現在地を 確認できる）',
      `────── だが この旅の 果てに\n${heroName}を 待つのは\n世界を もう一度 繋ぎ直す、長い 長い 道のりだった ──────`,
    ];
    this.showChapterTitle('プロローグ', 'エニシア王国', () => this.showNarration(pages, () => {}));
  }

  // 旧版のshowChapterTitle()を移植(章タイトルを一瞬フラッシュ表示する演出)。
  private showChapterTitle(title: string, subtitle: string, onComplete: () => void): void {
    const { width, height } = this.scale;
    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0).setScrollFactor(0).setDepth(199);
    const titleText = this.add
      .text(width / 2, height * 0.44, title, { fontSize: '24px', color: '#f0d9a0', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(200)
      .setAlpha(0);
    const subText = this.add
      .text(width / 2, height * 0.44 + 30, subtitle, { fontSize: '12px', color: '#c8b088' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(200)
      .setAlpha(0);
    this.tweens.add({ targets: dim, fillAlpha: 0.75, duration: 400 });
    this.tweens.add({
      targets: [titleText, subText],
      alpha: 1,
      duration: 600,
      delay: 200,
      onComplete: () => {
        this.time.delayedCall(1300, () => {
          this.tweens.add({
            targets: [titleText, subText, dim],
            alpha: 0,
            duration: 500,
            onComplete: () => {
              titleText.destroy();
              subText.destroy();
              dim.destroy();
              onComplete();
            },
          });
        });
      },
    });
  }

  // 旧版の巻物風ナレーション(beginNarration()、西洋の古文書風の背景画像を
  // 全画面に敷きページ送りでメッセージを表示する演出)を移植したもの。
  private showNarration(pages: string[], onComplete: () => void): void {
    const { width, height } = this.scale;
    this.narrationPages = pages;
    this.narrationPageIndex = 0;
    this.narrationOnComplete = onComplete;
    this.narrationImage = this.add
      .image(width / 2, height / 2, 'narration_bg')
      .setScrollFactor(0)
      .setDepth(200)
      .setAlpha(0);
    const scale = Math.min(width / this.narrationImage.width, height / this.narrationImage.height);
    this.narrationImage.setScale(scale);
    // 旧版のCSS(bottom:16%; left:13%; width:74%; max-height:62%)では、
    // top未指定・bottom固定によりボックスは下端(84%)を基準に内容量に応じて
    // 上へ伸びる(中央固定ではない)。以前はY座標を額縁内側の中央(53%)に
    // 固定していたため、1〜4行程度の短いページでは上下に大きな空白ができ、
    // 「テキストが背景に対して少なくバランスが悪い」という指摘の原因になって
    // いた。旧版と同じくorigin(0.5,1)で下端(84%)を基準に上へ伸ばす形にする。
    this.narrationText = this.add
      .text(width / 2, height * 0.84, '', {
        fontSize: '15px',
        color: '#3a2a18',
        fontFamily: 'Georgia, serif',
        wordWrap: { width: width * 0.68 },
        lineSpacing: 10,
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(201)
      .setAlpha(0);
    this.tweens.add({ targets: [this.narrationImage, this.narrationText], alpha: 1, duration: 800 });
    this.renderNarrationPage();
  }

  private renderNarrationPage(): void {
    if (!this.narrationText) return;
    const hasMore = this.narrationPageIndex < this.narrationPages.length - 1;
    this.narrationText.setText(this.narrationPages[this.narrationPageIndex] + (hasMore ? '\n\n▼' : ''));
  }

  private advanceNarration(): void {
    if (this.narrationPageIndex < this.narrationPages.length - 1) {
      this.narrationPageIndex++;
      this.renderNarrationPage();
      return;
    }
    const img = this.narrationImage;
    const txt = this.narrationText;
    const cb = this.narrationOnComplete;
    this.narrationImage = undefined;
    this.narrationText = undefined;
    this.narrationOnComplete = undefined;
    this.tweens.add({
      targets: [img, txt],
      alpha: 0,
      duration: 500,
      onComplete: () => {
        img?.destroy();
        txt?.destroy();
        cb?.();
      },
    });
  }

  // 旧版のdrawProceduralTile()から移植したタイルチップを、1枚のTilemapLayerとして描画する。
  // (以前はマス数分のImage GameObjectを個別生成しており、町72x56=4032マス等の
  // 大きな実マップで顕著な描画/更新コストになっていた。Tilemapなら
  // GameObject1個で済み、画面外のカリングもPhaser側に任せられる)
  // 木(タイル17)の下地として使える「地面らしい」タイル種別。壁・水・溶岩等の
  // 通行不可/特殊タイルは下地候補から除外する。
  private static readonly GROUND_LIKE_TILES = new Set<number>([
    TILE.DESERT,
    TILE.CARPET,
    TILE.STONE_FLOOR,
    TILE.GRASS,
    TILE.TALL_GRASS,
    TILE.SAND,
    TILE.FOREST,
    TILE.MOUNTAIN,
  ]);

  // 単体の庭木(タイル17)は地面情報を持たない(1レイヤーの実マップデータ上は
  // 「木」というタイルIDしか無く、その下がどんな地面かは記録されていない)。
  // 一律に草地で塗りつぶすと、砂漠や洞窟等グラス以外の地形に生える木の周りまで
  // 強制的に緑になってしまう不具合があったため、隣接する実在の地面タイルを
  // 多数決で採用し、その地形に馴染む下地にする(周囲に地面らしいタイルが
  // 無い場合のみ、これまで通り草地にフォールバックする)。
  private resolveTreeGroundTile(x: number, y: number): number {
    const w = this.map.widthTiles;
    const h = this.map.heightTiles;
    const counts = new Map<number, number>();
    const offsets: [number, number][] = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    for (const [dx, dy] of offsets) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const neighborTile = this.map.tiles[ny][nx];
      if (!FieldScene.GROUND_LIKE_TILES.has(neighborTile)) continue;
      counts.set(neighborTile, (counts.get(neighborTile) ?? 0) + 1);
    }
    let best: number | null = null;
    let bestCount = 0;
    counts.forEach((count, tile) => {
      if (count > bestCount) {
        best = tile;
        bestCount = count;
      }
    });
    return best ?? TILE.GRASS;
  }

  private drawMapTiles(): void {
    const w = this.map.widthTiles;
    const h = this.map.heightTiles;
    const data: number[][] = [];
    for (let y = 0; y < h; y++) {
      const row: number[] = [];
      for (let x = 0; x < w; x++) {
        const tileId = this.map.tiles[y][x];
        // 単体の庭木(タイル17)は、地面タイル1枚として塗りつぶすと隣接タイルとの
        // 境界が不自然な縁取りになってしまう。旧版もこれは地面の上に立つ「物」
        // として扱っていた実データがあるため、地面自体は周囲の地形に合わせた
        // ものとして描き(resolveTreeGroundTile参照)、木そのものは
        // drawTreeOverlays() で実素材のスプライトとして上に重ねる
        // (タイルの置き換えではなく物としての上書き)。
        const baseTileId = tileId === TILE.TREE ? this.resolveTreeGroundTile(x, y) : tileId;
        row.push(getAtlasFrameIndex(baseTileId, pickTileVariant(x, y)));
      }
      data.push(row);
    }
    const tilemap = this.make.tilemap({ data, tileWidth: TILE_ATLAS_TILE_SIZE, tileHeight: TILE_ATLAS_TILE_SIZE });
    const tileset = tilemap.addTilesetImage('chips', TILE_ATLAS_KEY, TILE_ATLAS_TILE_SIZE, TILE_ATLAS_TILE_SIZE);
    if (tileset) tilemap.createLayer(0, tileset, 0, 0);
    this.drawTreeOverlays();
  }

  // タイル17(庭木)の位置に、実素材の木の画像(旧版のdeco/フォルダ、
  // src/data/decoAssets.ts参照)をタイル下端基準で重ねて表示する。
  private static readonly TREE_VARIANTS = ['deco_tree_oak_sm', 'deco_tree_oak_lg', 'deco_tree_pine_sm', 'deco_tree_pine_md', 'deco_tree_round'];
  private drawTreeOverlays(): void {
    const w = this.map.widthTiles;
    const h = this.map.heightTiles;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (this.map.tiles[y][x] !== TILE.TREE) continue;
        const variant = FieldScene.TREE_VARIANTS[pickTileVariant(x, y) % FieldScene.TREE_VARIANTS.length];
        const sprite = this.add.sprite(x * TILE_PX + TILE_PX / 2, y * TILE_PX + TILE_PX, variant);
        sprite.setOrigin(0.5, 1);
        const targetH = TILE_PX * 1.4;
        sprite.setScale(targetH / sprite.height);
        // depth=0(既定値)のままにする。メッセージウィンドウ等の画面固定UIは
        // 明示的なdepth指定を持たず「深度が同じなら生成順が後のものが手前」という
        // Phaserの規則に頼って常に最前面に出ている。木をdepth>0にすると、この
        // 前提が崩れてUIより木が手前に出てしまう(実際に発生した不具合)ため、
        // 深度は他のマップ上オブジェクトと揃え、生成順(NPC/パーティーより先)だけで
        // 手前/奥を決める。
      }
    }
  }

  // 旧版のdrawAnimatedNpcSprite()(index.html 8918行〜)が種別ごとに前/横/後の
  // 3方向実画像を持っていたのと同じ構成。前/後はそのまま、横(Side)は左向きの
  // 絵を右向き時に水平反転して使い回す(旧版と同じ、drawAnimatedNpcSprite内の
  // dir===3分岐)。
  private static readonly NPC_DIRECTIONAL_TYPES: Record<string, { front: string; side: string; back: string }> = {
    man: { front: 'npc_man_front', side: 'npc_man_side', back: 'npc_man_back' },
    woman: { front: 'npc_woman_front', side: 'npc_woman_side', back: 'npc_woman_back' },
    child: { front: 'npc_child_front', side: 'npc_child_side', back: 'npc_child_back' },
    town: { front: 'npc_town_front', side: 'npc_town_side', back: 'npc_town_back' },
    town_woman: { front: 'npc_town_woman_front', side: 'npc_town_woman_side', back: 'npc_town_woman_back' },
    elder: { front: 'npc_elder_front', side: 'npc_elder_side', back: 'npc_elder_back' },
    guard: { front: 'npc_guard_front', side: 'npc_guard_side', back: 'npc_guard_back' },
    king: { front: 'npc_king_front', side: 'npc_king_side', back: 'npc_king_back' },
    merchant: { front: 'npc_merchant_front', side: 'npc_merchant_side', back: 'npc_merchant_back' },
    innkeeper: { front: 'npc_innkeeper_front', side: 'npc_innkeeper_side', back: 'npc_innkeeper_back' },
    maid: { front: 'npc_maid_front', side: 'npc_maid_side', back: 'npc_maid_back' },
    maid_b: { front: 'npc_maid_b_front', side: 'npc_maid_b_side', back: 'npc_maid_b_back' },
    noble: { front: 'npc_noble_front', side: 'npc_noble_side', back: 'npc_noble_back' },
    noble_m: { front: 'npc_noble_m_front', side: 'npc_noble_m_side', back: 'npc_noble_m_back' },
    sage: { front: 'npc_sage_front', side: 'npc_sage_side', back: 'npc_sage_back' },
    vetsage: { front: 'npc_vetsage_front', side: 'npc_vetsage_side', back: 'npc_vetsage_back' },
  };

  // 大半のSide実画像は左向きに描かれている(右向き時に反転)が、以下の6種は
  // 実素材を1点ずつ目視確認した結果、素材自体が右向きに描かれていた
  // (右移動時は無反転、左移動時に反転が必要)。従来はelderのみが例外指定
  // されており、guard/king/merchant/maid/vetsageの5種が左右逆に表示される
  // 不具合があったため追加(2026-09-18)。パーティースプライトのBASE_FACING_RIGHT
  // と同じ考え方。
  private static readonly NPC_BASE_FACING_RIGHT = new Set(['elder', 'guard', 'king', 'merchant', 'maid', 'vetsage']);

  // 旧版の_decoMap(index.html 10661〜10725行)+個別の画像割り当て
  // (externalImages['decoXxxGQ']優先、index.html 1960〜2420行付近)が実際に
  // 使っている実素材との対応。旧版で実画像の割り当てが見つからなかったid
  // (obj_deco_dresser/obj_deco_gravestone/obj_deco_iron_fence等、キー自体は
  // _decoMapにあるが読み込み先が存在しない「死んだ参照」)はここに含めず、
  // 従来通りDecoTextures.tsの手続き生成にフォールバックする(実データに
  // 存在しないものを捏造しないため)。
  private static readonly DECO_REAL_IMAGE: Record<string, string> = {
    obj_deco_flower_s: 'deco_flower_wild_a',
    obj_deco_flower_m: 'deco_flower_bed_a',
    obj_deco_flower_l: 'deco_flower_bed_stone',
    obj_deco_statue_woman: 'deco_statue_woman',
    obj_deco_statue_knight: 'deco_statue_knight',
    obj_deco_statue_angel: 'deco_statue_angel',
    obj_deco_statue_lion: 'deco_statue_lion',
    obj_deco_fountain_l: 'deco_fountain_large',
    obj_deco_fountain_s: 'deco_fountain_large',
    obj_deco_well: 'deco_well_bucket',
    obj_deco_barrel: 'deco_barrel_a',
    obj_deco_lamp_post: 'deco_lamp_post',
    obj_deco_sign_inn: 'deco_sign_inn',
    obj_deco_sign_shop: 'deco_sign_board',
    obj_deco_sign_potion: 'deco_sign_potion',
    obj_deco_sign_shield: 'deco_sign_shield',
    obj_deco_vase: 'deco_vase_tall',
    obj_deco_rug_red: 'deco_rug_red',
    obj_deco_rug_blue: 'deco_rug_blue',
    obj_deco_bones: 'deco_bones_gq',
    obj_deco_stone_lantern: 'deco_stone_lantern_gq',
    obj_deco_banner: 'deco_banner_gq',
    obj_deco_market_awning_red: 'deco_market_awning_red_gq',
    obj_deco_market_awning_blue: 'deco_market_awning_blue_gq',
    obj_deco_flower_cart: 'deco_flower_cart_gq',
    obj_deco_crate: 'deco_crate_gq',
    obj_deco_weapon_rack: 'deco_weapon_rack_gq',
    obj_deco_armor_stand: 'deco_armor_stand_gq',
    obj_deco_fireplace: 'deco_fireplace_gq',
    obj_deco_rune_circle: 'deco_rune_circle_gq',
    obj_deco_arcane_orb: 'deco_arcane_orb_gq',
    obj_deco_gargoyle: 'deco_gargoyle_gq',
    obj_deco_stained_window: 'deco_stained_window_gq',
    obj_deco_bookshelf: 'deco_bookshelf_gq',
    obj_bookshelf: 'deco_bookshelf_gq',
    obj_bookshelf2: 'deco_bookshelf2_gq',
    obj_bed: 'deco_bed_gq',
    obj_bed_inn: 'deco_bed_gq',
    obj_herb_pot: 'deco_flower_pot_large',
    obj_counter: 'deco_counter_wood_gq',
    obj_parents_relic: 'deco_painting_portrait',
    // 旧版2026-09-17追加分(新規タイルシートの城内調度品11種)をそのまま移植。
    obj_deco_bench: 'deco_bench',
    obj_deco_painting_a: 'deco_painting_a',
    obj_deco_painting_b: 'deco_painting_b',
    obj_deco_painting_c: 'deco_painting_c',
    obj_deco_church_window: 'deco_church_window',
    obj_deco_magic_circle: 'deco_magic_circle',
    obj_deco_wardrobe_purple: 'deco_wardrobe_purple',
    obj_deco_flower_vase_tall: 'deco_flower_vase_tall',
    obj_deco_banquet_table: 'deco_banquet_table',
    obj_deco_chair_red: 'deco_chair_red',
    obj_deco_throne_chair_pair: 'deco_throne_chair_pair',
    // 実素材が読み込み済みなのに配線されておらず簡易プレースホルダーに
    // フォールバックしていた分を配線(2026-09-18、ユーザー報告)。
    obj_deco_rock_pile: 'deco_rock_pile',
    obj_deco_iron_fence: 'deco_fence_iron',
    obj_fountain: 'deco_fountain_large',
    obj_fountain_large: 'deco_fountain_large',
    obj_statue: 'deco_statue_bust',
    obj_deco_cave_skeleton: 'deco_cave_skeleton',
    obj_deco_ore_cart: 'deco_ore_cart',
    obj_deco_ore_cart_gem: 'deco_ore_cart_gem',
    obj_deco_coal_pile: 'deco_coal_pile',
    obj_deco_gravestone: 'deco_gravestone',
    obj_deco_jail_bars: 'deco_jail_bars',
    obj_deco_fruit_stall: 'deco_fruit_stall',
    obj_deco_sakura_tree: 'deco_sakura_tree',
    obj_deco_dresser: 'deco_dresser',
    obj_deco_camp_tent: 'deco_camp_tent',
    obj_deco_crystal_blue: 'deco_crystal_blue',
    obj_deco_crystal_torch: 'deco_crystal_torch',
    obj_deco_rowboat: 'deco_rowboat',
    obj_deco_food_cart: 'deco_food_cart',
    obj_deco_park_bench: 'deco_park_bench',
    obj_deco_forest_tree: 'deco_forest_tree',
    obj_deco_palm_grove: 'deco_palm_grove',
    obj_deco_pine_cluster: 'deco_pine_cluster',
    obj_deco_volcano_cone: 'deco_volcano_cone',
    obj_deco_ornate_floor: 'deco_ornate_floor',
    obj_deco_cave_mushroom: 'deco_cave_mushroom',
  };

  // NPCのidから見た目を決める。装飾/宝箱/神父/カジノ等は昔から静止した単一画像
  // (旧版でも方向別素材を持たない)、それ以外の「人物」は上のNPC_DIRECTIONAL_TYPES
  // にある前/横/後の実素材を使い、移動方向に応じて出し分ける
  // (旧版のdrawAnimatedNpcSprite()と同じ体験。以前は前向き1枚だけを使い回して
  // いたため、NPCが左右/上に歩いても表情が変わらず不自然だった)。
  private resolveNpcVisual(
    npc: TownNpc
  ): { type: string } | { key: string; tint?: number; scale?: number; person?: boolean; deco?: boolean } {
    const id = npc.id.toLowerCase();
    // DECO_REAL_IMAGEにあるものは、同名の手続き生成テクスチャが既に存在する
    // 場合でも実素材を優先する(以前は下のexists()判定に先に一致してしまい
    // 実素材へ切り替わらなかった)。
    // deco:true を付与することで drawNpcs() がデコ用スケール・下端基準で描画する
    // (床貼り付け型のラグ/魔法陣は除く)。
    const realKey = FieldScene.DECO_REAL_IMAGE[id];
    if (realKey) return { key: realKey, deco: !FLOOR_DECO_KEYS.has(realKey) };
    if (this.textures.exists(npc.id)) return { key: npc.id }; // npc_elder/npc_guard等、id自体がキーと一致
    // 採取可能アイテム(種/断章)は宝箱グラフィックで表示。
    if (id.startsWith('obj_seed_') || id.startsWith('obj_tome_')) {
      return { key: 'deco_treasure_chest' };
    }
    // 大型装飾の当たり判定確保専用マーカー(旧版でも何も描画しない)。
    if (id === 'obj_fill' || id === 'obj_statue_foot' || id === 'obj_flower_fill' || id === 'obj_fountain_fill' || id === 'obj_eden_entrance') {
      return { key: 'invisible' };
    }
    // 宝箱: 実素材(deco_treasure_chest、旧版のexternalImages['chestGQ']相当)が
    // 既にpublic/assets/deco/に存在し読み込み済みだったにも関わらず、手続き生成の
    // 簡易マーカー(makeChestTexture('obj_chest'))が使われていた不具合の修正
    // (2026-09-18、ユーザー報告「簡易グラフィックになってしまっているところ」)。
    if (id.includes('chest')) return { key: 'deco_treasure_chest' };
    if (
      id.startsWith('deco_') ||
      id.startsWith('obj_deco_') ||
      id.startsWith('obj_bookshelf')
    ) {
      return { key: 'obj_deco' };
    }
    // 神父(旧版のexternalImages['priest']、方向別素材を持たない単一の実画像)。
    // 縦長の肖像画(96x200、高さ/幅比2.08)のため、下のisTallDeco判定に
    // person:trueで除外を伝え、装飾用の縮小スケールが誤って適用されない
    // ようにする。
    if (id.includes('priest')) return { key: 'npc_priest', person: true };
    // 転職の神父(ダーマ神殿、npc_class_change)。旧版index.html 11422〜11428行では
    // 常にexternalImages['priest']をhue-rotate(150deg) saturate(2) brightness(1.2)
    // フィルタで描画しており、elder(老人)画像は一切使われない。BootScene.create()で
    // 同じCSS filterをCanvas 2Dで事前適用したnpc_priest_classchangeテクスチャを使う
    // (以前はPhaserのtintで近似していたが、色相回転を再現できず別物の茶色になって
    // いた不具合の修正、2026-09-18)。
    if (id === 'npc_class_change') return { key: 'npc_priest_classchange', person: true };
    if (id.includes('king')) return { type: 'king' };
    // 宮廷の熟練賢者(旧版のnpcVetSage)。「sage」を含む前に判定する。
    // archmage/spirit/hermit/oracle/ghost は神秘的な存在 → vetsage。
    if (id.includes('vetsage') || id.includes('vet_sage') || id.includes('archmage') || id.includes('spirit') || id.includes('hermit') || id.includes('oracle') || id.includes('ghost')) return { type: 'vetsage' };
    // 宮廷の賢者/助言者(旧版のnpcSage)。mage/monk/scholar も同系列。
    if (id.includes('advisor') || id.includes('sage') || id.includes('mage') || id.includes('monk') || id.includes('scholar')) return { type: 'sage' };
    // 貴族・宮廷書記官(旧版のnpcNoble/npcNobleM)。
    if (id.includes('noble')) return { type: id.includes('_m') || id.endsWith('m') ? 'noble_m' : 'noble' };
    // 侍女(旧版のnpcMaidA/npcMaidB)。
    if (id.includes('maid')) return { type: id.includes('_b') || id.endsWith('b') ? 'maid_b' : 'maid' };
    // knight/captain/herald/warden も兵士・衛兵として扱う。
    if (id.includes('guard') || id.includes('soldier') || id.includes('veteran') || id.includes('knight') || id.includes('captain') || id.includes('herald') || id.includes('warden')) return { type: 'guard' };
    // guide は道案内の老人 → elder。
    if (id.includes('elder') || id.includes('guide')) return { type: 'elder' };
    // 武器屋/バザール/市場の店主(旧版のexternalImages['weaponShop']、
    // drawLargeSpriteLocal()で通常の人物(48px)より大きい64pxで描画される)。
    // 「shop」を含むという理由だけで下のnpcMerchant(行商人)判定に落ちない
    // よう、item_shopより先に判定する。
    // npc_shop_weapon/npc_shop_armor のように語順が逆になっているIDも武器屋グラフィックを使う。
    // bazaar/market 系NPCは露天商・行商人なので merchant にフォールスルーさせる。
    if (id.includes('weapon_shop') || id.includes('shop_weapon') || id.includes('shop_armor') || id.includes('armor_shop') || id === 'npc_strong_weapon_shop') {
      return { key: 'npc_weapon_shop', scale: 64 / 48, person: true };
    }
    // 道具屋の店主(旧版のexternalImages['itemShop']、方向別素材を持たない
    // 単一の実画像)。
    if (id.includes('item_shop') || id.includes('shop') || id === 'npc_border_shop') {
      return { key: 'npc_item_shop', person: true };
    }
    // smith/bazaar/market/stall/trader も商人系グラフィックで表示。
    if (id.includes('merchant') || id.includes('smith') || id.includes('bazaar') || id.includes('market') || id.includes('stall') || id.includes('trader') || id.includes('peddler')) return { type: 'merchant' };
    if (id.includes('inn')) return { key: 'npc_innkeeper2', person: true };
    if (id.includes('child')) return { type: 'child' };
    if (id.includes('woman') || id.includes('girl')) return { type: 'woman' };
    if (id.includes('man') || id.includes('sailor') || id.includes('fisher') || id.includes('diver')) return { type: 'man' };
    // 碑文・扉・障壁・マーカー等の非人物オブジェクト → 非表示。
    if (id.includes('inscription') || id.includes('_marker') || id.includes('_door') || id.includes('_gate') || id.includes('throne_distant') || id.includes('_barrier') || id.includes('_seal') || id.includes('_spring')) {
      return { key: 'invisible' };
    }
    return { type: 'town' };
  }

  // 撃破済みボスNPCの識別キー(マップID+座標)。旧版はpartyData.flags経由で
  // 撃破済みNPCをcurrentMap.npcsから削除していた(delete currentMap.npcs[key])。
  // v3ではnpcリスト自体は不変のマップデータのため、代わりにこのキーで
  // 「表示・当たり判定・会話対象から除外する」形で同じ効果を再現する。
  private npcKey(npc: TownNpc): string {
    return `${this.map.id}:${npc.tileX},${npc.tileY}`;
  }

  private isNpcActive(npc: TownNpc): boolean {
    return !GameState.instance.isNpcDefeated(this.npcKey(npc));
  }

  private drawNpcs(): void {
    this.npcSpriteMap.clear();
    this.map.npcs.filter((npc) => this.isNpcActive(npc)).forEach((npc) => {
      const visual = this.resolveNpcVisual(npc);
      const texKey = 'type' in visual ? FieldScene.NPC_DIRECTIONAL_TYPES[visual.type].front : visual.key;
      const sprite = this.add.sprite(npc.tileX * TILE_PX + TILE_PX / 2, npc.tileY * TILE_PX + TILE_PX / 2, texKey);
      // 石像/本棚/街灯/井戸/垂れ幕等、タイルより縦長の装飾は旧版と同じく
      // 中央寄せではなく下端基準で配置する(地面から生えて見えるように)。
      // アスペクト比(高さ/幅)が明らかに縦長なテクスチャを判定基準にすることで、
      // 個々のid列挙に頼らず新しい装飾テクスチャを追加しても自動的に対応する。
      // ただし人物系(directional、またはkey指定でもperson:trueの神父/店主等)は
      // 常に人物用スケールを使う。宮廷賢者(160/98)や兵士(160/114)、神父
      // (96/200)等、縦長の肖像画に近い比率の実画像がこの判定に誤ってひっかかり、
      // 装飾用の小さいスケールで縮小表示されてしまう不具合があった。
      const isPerson = 'type' in visual || !!visual.person;
      // DECO_REAL_IMAGEから解決されたオブジェクト(deco:true)、または
      // 旧来の手続き生成デコ(npc.id==texKey でdeco_プレフィックス)は
      // 下端基準・DECO_SCALE_MAPのスケールで描画する。
      const isDecoObj =
        (!isPerson && 'deco' in visual && visual.deco) ||
        (!isPerson && npc.id.startsWith('deco_') && texKey === npc.id) ||
        (!isPerson && sprite.height > sprite.width * 1.3 && !('key' in visual && visual.person));
      if (isDecoObj) {
        const scale = decoDisplayScale(texKey);
        const targetH = TILE_PX * scale;
        sprite.setScale(targetH / sprite.height);
        sprite.setOrigin(0.5, 1);
        sprite.setPosition(npc.tileX * TILE_PX + TILE_PX / 2, npc.tileY * TILE_PX + TILE_PX);
      } else {
        // 人物系・床貼り付けデコは中央基準・キャラ相当スケール。
        // 武器屋の店主は旧版でも drawLargeSpriteLocal(64px)で描画されるため
        // visual.scale が指定されていればさらに掛け合わせる。
        const extraScale = ('type' in visual ? undefined : visual.scale) ?? 1;
        const scale = ((TILE_PX * 1.35) / sprite.height) * extraScale;
        sprite.setScale(scale);
      }
      if (!('type' in visual) && visual.tint !== undefined) sprite.setTint(visual.tint);
      sprite.setData('npc', npc);
      if ('type' in visual) sprite.setData('npcVisualType', visual.type);
      this.npcSpriteMap.set(npc, sprite);
    });
  }

  private isSolid(x: number, y: number): boolean {
    return isSolidTile(this.map.tiles[y][x], this.map.id);
  }

  // ── NPCの徘徊 ─────────────────────────────────────────────────
  // 旧版のinitNpcWander()/tickNpcWander()を移植したもの。町の住人が
  // ホーム地点から半径3マス以内をランダム/時計回り/反時計回りに歩き回る。
  private npcSpriteMap = new Map<TownNpc, Phaser.GameObjects.Sprite>();
  private wanderState = new Map<TownNpc, WanderState>();
  // マップの「関節点」(そこが塞がれると2つの領域が完全に分断されるタイル、
  // 例: 1マス幅の通路や戸口)の集合。徘徊NPCがここに居座ると通路が完全に
  // 通行不能になる不具合(2026-09-18、ユーザー報告)への対処として、
  // タイル形状のみ(NPC/装飾は無視)から一度だけ計算してキャッシュし、
  // tickNpcWander()のcanStep()で進入禁止にする。
  private chokepoints = new Set<string>();
  private chokepointsForMapId: string | null = null;

  private ensureChokepoints(): void {
    if (this.chokepointsForMapId === this.map.id) return;
    this.chokepointsForMapId = this.map.id;
    this.chokepoints = computeChokepoints(this.map.widthTiles, this.map.heightTiles, (x, y) => this.isSolid(x, y));
  }

  private initNpcWander(): void {
    this.wanderState.clear();
    if (!isSafeMapForWander(this.map.id)) return;
    this.ensureChokepoints();
    this.map.npcs.forEach((npc) => {
      if (!this.isNpcActive(npc) || !isWanderingNpc(npc.id)) return;
      this.wanderState.set(npc, randomWanderState(npc.tileX, npc.tileY));
    });
  }

  private tickNpcWander(): void {
    if (this.wanderState.size === 0) return;
    const state = GameState.instance;
    const canStep = (w: WanderState, x: number, y: number): boolean => {
      if (x < 1 || y < 1 || x >= this.map.widthTiles - 1 || y >= this.map.heightTiles - 1) return false;
      if (Math.abs(x - w.homeX) > WANDER_RADIUS || Math.abs(y - w.homeY) > WANDER_RADIUS) return false;
      if (this.isSolid(x, y)) return false;
      if (this.findExit(x, y)) return false;
      if (this.map.npcs.some((n) => this.isNpcActive(n) && !PASSABLE_DECO_IDS.has(n.id) && n.tileX === x && n.tileY === y)) return false;
      if (state.posX === x && state.posY === y) return false;
      // 隊列の2〜4人目(moveHistory)が今いるマスにもNPCが重なって歩いてしまう
      // (先頭以外の仲間とNPCがすり抜ける不具合)のを防ぐ。
      if (this.moveHistory.some((h) => h.x === x && h.y === y)) return false;
      // 通路の関節点(唯一の通り道)には進入しない(上のchokepoints参照)。
      if (this.chokepoints.has(`${x},${y}`)) return false;
      return true;
    };

    this.wanderState.forEach((w, npc) => {
      if (Math.random() < 0.5) return; // 50%でその歩数はスキップ(自然なランダム感)
      let moved: [number, number] | null = null;
      if (w.pattern === 'cw' || w.pattern === 'ccw') {
        const order = w.pattern === 'cw' ? WANDER_CW : WANDER_CCW;
        for (let tries = 0; tries < 4; tries++) {
          const [dx, dy] = order[w.dirIdx % 4];
          const nx = npc.tileX + dx;
          const ny = npc.tileY + dy;
          if (canStep(w, nx, ny)) {
            moved = [nx, ny];
            break;
          }
          w.dirIdx = (w.dirIdx + 1) % 4; // 突き当たり→次の向きへ
        }
      } else {
        const dirs = [...WANDER_DIRS].sort(() => Math.random() - 0.5);
        for (const [dx, dy] of dirs) {
          const nx = npc.tileX + dx;
          const ny = npc.tileY + dy;
          if (canStep(w, nx, ny)) {
            moved = [nx, ny];
            break;
          }
        }
      }
      if (!moved) return;
      const [nx, ny] = moved;
      const dx = nx - npc.tileX;
      const dy = ny - npc.tileY;
      npc.tileX = nx;
      npc.tileY = ny;
      const sprite = this.npcSpriteMap.get(npc);
      if (sprite) {
        // 旧版のdrawAnimatedNpcSprite()と同じく、移動方向に応じて前/横(反転)/後の
        // 実素材へ差し替える(以前は前向き1枚のまま歩いていた不具合の修正)。
        const visualType = sprite.getData('npcVisualType') as string | undefined;
        if (visualType) {
          const types = FieldScene.NPC_DIRECTIONAL_TYPES[visualType];
          const key = dy > 0 ? types.front : dy < 0 ? types.back : types.side;
          sprite.setTexture(key);
          const baseRight = FieldScene.NPC_BASE_FACING_RIGHT.has(visualType);
          sprite.setFlipX(baseRight ? dx < 0 : dx > 0);
          sprite.setScale((TILE_PX * 1.35) / sprite.frame.height);
        }
        this.tweens.add({
          targets: sprite,
          x: nx * TILE_PX + TILE_PX / 2,
          y: ny * TILE_PX + TILE_PX / 2,
          duration: 260,
          ease: 'Linear',
        });
      }
    });
  }

  private findExit(x: number, y: number) {
    return this.map.exits.find((e) => e.tileX === x && e.tileY === y);
  }

  // 旧版のdrawMap()内、パーティ隊列描画(先頭=partyData.pos、2〜4人目は
  // moveHistory[i-1]の座標を辿る、戦闘不能メンバーは⚰️表示、先頭には★)を
  // 移植したもの。移動のたびに(または向き変更のみの場合も)呼び出す。
  private renderPartySprites(): void {
    const state = GameState.instance;
    const party = state.party;
    const positions: { x: number; y: number; dir: number }[] = [{ x: state.posX, y: state.posY, dir: state.posDir }];
    for (let i = 1; i < party.length; i++) {
      positions.push(this.moveHistory[i - 1] ?? positions[0]);
    }

    party.forEach((member, i) => {
      const pos = positions[i];
      const sprite = i === 0 ? this.player : this.followerSprites[i - 1];
      if (!sprite) return;
      const px = pos.x * TILE_PX + TILE_PX / 2;
      const py = pos.y * TILE_PX + TILE_PX / 2;
      sprite.setPosition(px, py);

      if (member.hp <= 0) {
        sprite.setVisible(false);
        let mark = this.deadMarks[i];
        if (!mark) {
          mark = this.add.text(0, 0, '⚰️', { fontSize: '16px' }).setOrigin(0.5).setDepth(15);
          this.deadMarks[i] = mark;
        }
        mark.setPosition(px, py).setVisible(true);
        return;
      }
      this.deadMarks[i]?.setVisible(false);
      sprite.setVisible(true);

      const extId = extIdForJob(member.job);
      const isBaseRight = BASE_FACING_RIGHT.has(extId);
      let part: 'up' | 'down' | 'side' = 'down';
      let flip = false;
      if (pos.dir === 0) part = 'up';
      else if (pos.dir === 2) part = 'down';
      else {
        part = 'side';
        flip = isBaseRight ? pos.dir === 3 : pos.dir === 1;
      }
      const texKey = partyTextureKey(extId, part);
      if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
      sprite.setFlipX(flip);
      const scale = (TILE_PX * 1.35) / sprite.height;
      sprite.setScale(scale);
      sprite.setDepth(10 - i * 0.01); // 先頭ほど手前に描く
    });
  }

  private tryMove(dx: number, dy: number): void {
    if (this.isMoving || this.messageBox || this.inShop || this.equipMenuOpen || this.listMenuOpen || this.cardHoldOpen || this.worldMapOpen) return;
    const state = GameState.instance;
    // 旧版と同じく、壁にぶつかって進めない場合も向きだけは変わる。
    const dir = dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3;
    state.posDir = dir;
    const nx = state.posX + dx;
    const ny = state.posY + dy;
    if (nx < 0 || ny < 0 || nx >= this.map.widthTiles || ny >= this.map.heightTiles) {
      this.renderPartySprites();
      return;
    }
    if (this.isSolid(nx, ny) || this.map.npcs.some((n) => this.isNpcActive(n) && !PASSABLE_DECO_IDS.has(n.id) && n.tileX === nx && n.tileY === ny)) {
      this.renderPartySprites();
      return;
    }

    // 旧版のmoveHistory: 隊列の2〜4人目は「先頭がi人前にいた地点」を辿って
    // 歩く。移動する直前の(旧)位置を履歴の先頭に積む。
    this.moveHistory.unshift({ x: state.posX, y: state.posY, dir: state.posDir });
    if (this.moveHistory.length > this.followerSprites.length) this.moveHistory.length = this.followerSprites.length;

    this.isMoving = true;
    this.tweens.add({
      targets: this.player,
      x: nx * TILE_PX + TILE_PX / 2,
      y: ny * TILE_PX + TILE_PX / 2,
      duration: 140,
      ease: 'Linear',
      onComplete: () => {
        state.posX = nx;
        state.posY = ny;
        this.isMoving = false;
        this.renderPartySprites();

        const exit = this.findExit(nx, ny);
        if (exit) {
          AudioManager.playSe(this, 'stair');
          this.scene.start('Field', { mapId: exit.toMap, x: exit.toX, y: exit.toY });
          return;
        }
        this.applyWalkRegen();
        this.checkEncounter();
        this.tickNpcWander();
      },
    });
  }

  // 装備による歩行時MP/HP回復(しあわせのぼうし等 walk_mp_regen、hp_regen_walk)。
  private applyWalkRegen(): void {
    const state = GameState.instance;
    for (const m of state.party) {
      if (m.hp <= 0) continue;
      const { mp, hp } = walkRegen(m);
      if (mp > 0) m.mp = Math.min(m.maxMp, m.mp + mp);
      if (hp > 0) m.hp = Math.min(m.maxHp, m.hp + hp);
    }
  }

  private checkEncounter(): void {
    // 旧版はconvertMapData()で「安全なマップ(町/村/市場/城/祠等)」はencounters=[]、
    // それ以外(フィールド/ダンジョン等)はモンスタープールを持たせていた。
    // ここではタイル種別ではなく、そのマップ自体が「非安全(エンカウントあり)」かで判定する。
    const state = GameState.instance;
    if (state.toheroSteps > 0) {
      state.toheroSteps--;
      return;
    }
    const pool = this.map.encounterMonsterIds.filter((id) => MONSTERS[id]);
    if (pool.length === 0) return;
    this.stepsSinceEncounter++;
    // トヘロスの水/においぶくろ(旧版のenc_down/enc_up)による簡易的なエンカウント率調整。
    const boosted = state.encounterUpSteps > 0;
    if (boosted) state.encounterUpSteps--;
    const threshold = boosted ? 1 : 3;
    const chance = boosted ? 0.8 : 0.5;
    if (this.stepsSinceEncounter >= threshold && Math.random() < chance) {
      this.stepsSinceEncounter = 0;
      const monsterIds = this.rollEncounterGroup(pool);
      this.scene.start('Battle', { monsterIds });
    }
  }

  // 旧版のexecuteBattle()内、ランダムエンカウントの同時出現数決定ロジック
  // (index.html 16337〜16340行付近)を移植したもの。洞窟/ダンジョン系や
  // パーティーの最高レベルに応じて同時に現れる敵の数が増える。5体以上の
  // 前列/後列レイアウトは本移植では省略し、実用上ほとんどのプレイヤーが
  // 経験する範囲(最大4体)に簡略化している。
  private rollEncounterGroup(pool: string[]): string[] {
    const state = GameState.instance;
    const mapId = this.map.id;
    const isCave = mapId.includes('dungeon') || mapId.includes('cave');
    const isMid = mapId.includes('tower') || mapId.includes('desert');
    const isLate = mapId.includes('death') || mapId.includes('demon');
    const maxLv = Math.max(...state.party.map((m) => m.level));
    let maxEnemies = 1;
    if (isCave || maxLv >= 3) maxEnemies = 2;
    if (isMid || maxLv >= 6) maxEnemies = 3;
    if (isLate || maxLv >= 10) maxEnemies = 4;
    const count = Math.floor(Math.random() * maxEnemies) + 1;
    const ids: string[] = [];
    for (let i = 0; i < count; i++) ids.push(pool[Math.floor(Math.random() * pool.length)]);
    return ids;
  }

  private interact(): void {
    if (this.messageBox) {
      this.advanceOrCloseMessage();
      return;
    }
    const state = GameState.instance;
    // プレイヤーの向いている方向は今は考慮せず、隣接4マスのNPCを探す簡易実装。
    // 旧版は装飾オブジェクト(deco_*/obj_deco_*)自体が会話不可(checkAction()内で
    // npc.id.startsWith('deco_')なら即return)だったため、実NPCと装飾が同座標に
    // 隣接する密集した部屋(死の城3F等)では実NPCを優先する。
    const adjacent = this.map.npcs.filter(
      (n) => this.isNpcActive(n) && Math.abs(n.tileX - state.posX) + Math.abs(n.tileY - state.posY) === 1
    );
    const target = adjacent.find((n) => !n.id.startsWith('deco_') && !n.id.startsWith('obj_deco_')) ?? adjacent[0];
    if (!target) return;
    AudioManager.playSe(this, 'decision');
    // 話しかけられたNPCはプレイヤーの方を向く(旧版2026-09-17追加、checkAction()
    // 内のnpcFacingDir設定を移植)。徘徊移動時のテクスチャ差し替え(上のtickNpcWander()
    // 内、741行付近)と全く同じ式で、npc自身の移動方向の代わりにプレイヤーへの
    // 相対方向を使う。
    {
      const sprite = this.npcSpriteMap.get(target);
      const visualType = sprite?.getData('npcVisualType') as string | undefined;
      if (sprite && visualType) {
        const dx = state.posX - target.tileX;
        const dy = state.posY - target.tileY;
        const types = FieldScene.NPC_DIRECTIONAL_TYPES[visualType];
        const key = dy > 0 ? types.front : dy < 0 ? types.back : types.side;
        sprite.setTexture(key);
        const baseRight = FieldScene.NPC_BASE_FACING_RIGHT.has(visualType);
        sprite.setFlipX(baseRight ? dx < 0 : dx > 0);
        sprite.setScale((TILE_PX * 1.35) / sprite.frame.height);
      }
    }
    // 宝箱・宿屋は旧版のcheckAction()と同じく、NPCの定型セリフを介さず
    // 直接その場で処理する(宝箱は開封演出のみ、宿屋は動的な料金メッセージのため)。
    if (isStoryChestNpc(target.id)) {
      // サブクエスト専用の宝箱(封印の鍵/断章)は通常の抽選を経ず直接進行する。
      const key = this.npcKey(target);
      const result = handleStoryChest(target.id);
      if (result.consumed) state.markNpcDefeated(key);
      this.showPlainMessage(result.messages);
      return;
    }
    if (isDynamicStoryNpc(target.id)) {
      // 条件によって台詞が大きく変わるNPCは、静的な会話データを介さず
      // 実際の分岐ロジック(src/data/substories.ts)から直接メッセージを得る。
      this.showPlainMessage(narrateDynamicStoryNpc(target.id));
      return;
    }
    if (target.id === 'boss_dark_general') {
      const gate = narrateDarkGeneralGate();
      if (!gate.canFight) {
        this.showPlainMessage(gate.messages);
        return;
      }
      const key = this.npcKey(target);
      this.showPlainMessage(gate.messages, () => {
        this.scene.start('Battle', { monsterId: 'boss_dark_general', defeatKey: key });
      });
      return;
    }
    // 偽王討伐編: 城の王(状態によって初回謁見/進行ヒント/偽王正体明かし+
    // 最終決戦/真エンディング後の再訪と全く別内容になるため専用分岐)。
    // 訂正: 実際にプレイヤーが到達できるエニシア城は町から接続された
    // map_castle_01で、そこに実在する王のNPC idはnpc_gramnia_king(表示名
    // 「国王ボルド」)だった。map_castle_1fは町からの経路が一切存在しない
    // 孤立マップで、そこにある'npc_king'は実際には到達不能だったため、
    // 両方のidに反応するようにしておく。
    if (target.id === 'npc_king' || target.id === 'npc_gramnia_king') {
      const result = narrateKing();
      if (result.startFinalBattle) {
        this.showPlainMessage(result.messages, () => {
          AudioManager.stopBgm();
          this.scene.start('Battle', { monsterId: 'boss_gura_final' });
        });
      } else {
        this.showPlainMessage(result.messages);
      }
      return;
    }
    // 偽王討伐編: 異世界の旅人(sq_10)。
    if (target.id === 'npc_sub_2ndloop') {
      const gate = narrateSecretTraveler();
      if (!gate.canFight) {
        this.showPlainMessage(gate.messages);
        return;
      }
      const key = this.npcKey(target);
      this.showPlainMessage(gate.messages, () => {
        this.openListMenu(['はい', 'いいえ'], (idx) => {
          if (idx !== 0) {
            this.showPlainMessage(['【異世界の旅人】\n準備ができたら また 来るがいい。\nわしは 逃げも 隠れも せぬ。']);
            return;
          }
          this.scene.start('Battle', { monsterId: 'boss_secret_traveler', defeatKey: key });
        });
      });
      return;
    }
    // 偽王討伐編: 各町の専用NPC。フラグ未成立時はnullを返すので通常の
    // 静的会話(npcDialogue.ts)へフォールバックする。
    if (target.id === 'npc_2nd_survivor' || target.id === 'npc_2nd_village_elder' || target.id === 'npc_2nd_oracle') {
      const msgs = narrate2ndLoopTownNpc(target.id);
      if (msgs) {
        this.showPlainMessage(msgs);
        return;
      }
    }
    if (target.id === 'npc_class_change') {
      if (this.map.id === 'map_dharma_temple_north') state.flags.flag_dharma_north_visited = true;
      this.startClassChangeFlow();
      return;
    }
    // 隠れ里エデン(sq_09)への入口「かくし扉」。
    if (target.id === 'obj_eden_entrance') {
      const gate = narrateEdenEntrance();
      if (!gate.canEnter) {
        this.showPlainMessage(gate.messages);
        return;
      }
      this.showPlainMessage(gate.messages, () => {
        this.openListMenu(['はい', 'いいえ'], (idx) => {
          if (idx !== 0) return;
          this.scene.start('Field', { mapId: 'map_eden', x: 11, y: 13 });
        });
      });
      return;
    }
    if (target.id === 'npc_eden_shop') {
      this.startEdenShopFlow();
      return;
    }
    if (isChestNpc(target.id)) {
      this.openChest(target);
      return;
    }
    if (isInnNpc(target.id, target.name)) {
      this.startInnFlow(target);
      return;
    }
    if (target.id === 'npc_poker_dealer') {
      this.startPokerFlow();
      return;
    }
    if (target.id === 'npc_blackjack_dealer') {
      this.startBlackjackFlow();
      return;
    }
    if (target.id === 'npc_casino_bunny') {
      this.startCasinoFlow();
      return;
    }
    this.showMessage(target);
  }

  // ── カジノ(スロットゲーム) ────────────────────────────────────
  // 旧版のeventCasino()を移植したもの。旧版は外部UGCプラットフォームから
  // 実行時にゲームを取得してiframe埋め込みしていたが、v3では実際に配信
  // されていたゲーム本体をローカル資産化して同梱している
  // (詳細はsrc/casino/externalCasino.ts参照)。
  private startCasinoFlow(): void {
    this.showPlainMessage(['ようこそ 夢と欲望の カジノへ！\nあそんで いかれますか？'], () => {
      this.openListMenu(['はい', 'いいえ'], (idx) => {
        if (idx !== 0) {
          this.showPlainMessage(['またの おこしを おまちしております！']);
          return;
        }
        const state = GameState.instance;
        AudioManager.stopBgm();
        openExternalCasino(
          state.gold,
          (gold) => {
            state.gold = gold;
          },
          (finalGold) => {
            state.gold = finalGold;
            AudioManager.playBgm(this, AudioManager.bgmKeyForMap(this.map.id));
          }
        );
      });
    });
  }

  // ── 転職(職業) ────────────────────────────────────────────────
  // 旧版のnpc_class_change(転職の神父、ダーマ神殿)を移植したもの。
  // 誰の職業を変えるか→現在の職業表示→転職先選択→確認→結果、の流れを
  // src/data/classChange.tsの実データ・実ロジックのまま再現する。
  private startClassChangeFlow(): void {
    this.showPlainMessage(
      ['【転職の神父】\nここは 転職の ほこら。\n新たなる 道を あゆむものを 導く場所です。', 'だれの 職業を 変えますか？'],
      () => {
        this.openMemberSelectForClassChange();
      }
    );
  }

  private openMemberSelectForClassChange(): void {
    const state = GameState.instance;
    const labels = [...state.party.map((m) => m.name), 'やめる'];
    this.openListMenu(labels, (idx) => {
      if (idx < 0 || idx >= state.party.length) return;
      const member = state.party[idx];
      this.showPlainMessage([`今の ${member.name}の 職業は\n${member.job} です。`, 'どの 職業に 転職しますか？'], () => {
        this.openJobSelectForClassChange(member);
      });
    });
  }

  private openJobSelectForClassChange(member: PartyMember): void {
    const jobs = [...otherJobs(member.job), 'やめる'];
    this.openListMenu(jobs, (idx) => {
      if (idx < 0 || idx >= jobs.length - 1) return;
      const newJob = jobs[idx];
      this.showPlainMessage([`${newJob} に なりますか？`], () => {
        this.openListMenu(['はい', 'いいえ'], (yn) => {
          if (yn !== 0) {
            this.showPlainMessage(['それでは またの 機会に。']);
            return;
          }
          const result = changeClass(member, newJob);
          this.showPlainMessage([
            `${member.name}は ${newJob} に 生まれ変わった！`,
            `新しい 経験値は ${result.newExp}。レベルは ${result.newLevel} に なりました。`,
          ]);
        });
      });
    });
  }

  // ── 隠れ里エデン道具屋 ──────────────────────────────────────────
  // 旧版のnpc_eden_shop(index.html 13079〜13099行)を移植。世界樹の葉/
  // 魔法のせいすい/やくそう/毒消し草の4点を通常価格の1.5倍で売る固定品揃え。
  private startEdenShopFlow(): void {
    this.showPlainMessage(
      ['【エデン 道具屋】\nエデンで 作った 貴重な 品々です。\n王の 兵士の 目を くぐって 集めたものだから\n少し お高いですが……。'],
      () => this.renderEdenShopMenu()
    );
  }

  private renderEdenShopMenu(): void {
    const stock = EDEN_SHOP_ITEM_IDS.map((id) => ITEMS[id]).filter((item): item is ItemDef => !!item);
    const labels = [...stock.map((item) => `${item.name} ${Math.floor(item.price * 1.5)}G`), 'やめる'];
    this.openListMenu(labels, (idx) => {
      if (idx < 0 || idx >= stock.length) return;
      const item = stock[idx];
      const price = Math.floor(item.price * 1.5);
      const state = GameState.instance;
      if (state.gold < price) {
        this.showPlainMessage(['おかねが たりません！'], () => this.renderEdenShopMenu());
        return;
      }
      const target = state.party.find((m) => m.inventory.length < 8);
      if (!target) {
        this.showPlainMessage(['もちものが いっぱいです！'], () => this.renderEdenShopMenu());
        return;
      }
      state.gold -= price;
      target.inventory.push(item.id);
      AudioManager.playSe(this, 'decision');
      this.showPlainMessage([`${target.name}は ${item.name}を うけとった！`], () => this.renderEdenShopMenu());
    });
  }

  // ── 宝箱 ──────────────────────────────────────────────────────
  // 旧版のcheckAction()内、宝箱(obj_chest_*)を開けた際の処理を移植したもの。
  // 所持品に空きのあるメンバーへ渡し、空きがなければ開封済みにせず後で
  // 再挑戦できるようにする(旧版はマジックBOXへの退避もあるが、v3では未実装のため
  // 簡略化)。
  private openChest(npc: TownNpc): void {
    const key = this.npcKey(npc);
    const state = GameState.instance;
    const reward = resolveChestReward(npc.id);
    if (reward.gold) {
      state.gold += reward.gold;
      state.markNpcDefeated(key);
      this.showPlainMessage([`たからばこを あけた！\n${reward.gold}G を てにいれた！`]);
      return;
    }
    const item = reward.itemId ? ITEMS[reward.itemId] : undefined;
    if (!item || !reward.itemId) return;
    const holder = state.party.find((m) => m.inventory.length < 8 && m.hp > 0) ?? state.party.find((m) => m.inventory.length < 8);
    if (holder) {
      holder.inventory.push(reward.itemId);
      state.markNpcDefeated(key);
      this.showPlainMessage([`たからばこを あけた！\n『${item.name}』を てにいれた！`]);
    } else {
      this.showPlainMessage([`たからばこの 中に 『${item.name}』が 見える……\nしかし もちものが いっぱいだ！\nなくなく あきらめた。`]);
    }
  }

  // ── 宿屋 ──────────────────────────────────────────────────────
  // 旧版のeventInn()を移植したもの。マップIDごとの実料金でHP/MPを全回復する。
  private startInnFlow(npc: TownNpc): void {
    const state = GameState.instance;
    const alive = state.party.filter((m) => m.hp > 0);
    if (alive.length === 0) {
      this.showPlainMessage(['しかばね は とまれませんよ...']);
      return;
    }
    const price = innPricePerPerson(this.map.id);
    const cost = alive.length * price;
    this.showPlainMessage(
      [`【${npc.name}】\nたびの やどやへ ようこそ。\n１ぱく ひとり ${price}G です。\n（${alive.length}人で ${cost}G）\nおとまりに なりますか？`],
      () => {
        this.openListMenu(['はい', 'いいえ'], (idx) => {
          if (idx !== 0) {
            this.showPlainMessage(['またの おこしを おまちしております。']);
            return;
          }
          if (state.gold < cost) {
            this.showPlainMessage(['おかねが たりないようです。']);
            return;
          }
          state.gold -= cost;
          state.party.forEach((m) => {
            if (m.hp > 0) {
              m.hp = m.maxHp;
              m.mp = m.maxMp;
              // 旧版のeventInn()と同じく、宿泊で状態異常もすべて治る
              // (index.html 15630行付近: isPoisoned=falseを含む全快処理)。
              m.isPoisoned = false;
              m.tmpSleep = 0;
              m.tmpBlind = 0;
              m.tmpSilence = 0;
            }
          });
          AudioManager.playSe(this, 'inn');
          this.showPlainMessage(['おはようございます。\nHPとMPが ぜんかい しました！\nいってらっしゃいませ！']);
        });
      }
    );
  }

  // ── 神父/教会 ──────────────────────────────────────────────────
  // 旧版のeventPriest()のメニュー(おいのり(セーブ)/ふっかつのじゅもん/
  // いきかえらせる/やめる)を移植したもの。
  private openPriestMenu(npc: TownNpc): void {
    this.openListMenu(['おいのり(セーブ)', 'ふっかつのじゅもん', 'いきかえらせる', 'やめる'], (idx) => {
      const state = GameState.instance;
      if (idx === 0 || idx === 1) {
        if (idx === 0) {
          // 旧版のeventPriest()「おいのり(セーブ)」: この町をルーラの目的地として登録し、
          // キメラのつばさの帰還先としても記録する。
          state.rulaDestinations[state.currentMapId] = { x: state.posX, y: state.posY, name: this.map.name };
          state.lastSavePos = { mapId: state.currentMapId, x: state.posX, y: state.posY };
          checkSQ10Unlock();
          // 旧版のlocalStorage.setItem('gravity_quest_save', ...)を移植した
          // 「ぼうけんのしょ」。タイトル画面から同じ進行状況に復帰できる。
          saveAdventureBook();
        }
        const code = encodeSave();
        const formatted = formatPassword(code);
        try {
          navigator.clipboard?.writeText(code)?.catch(() => {
            /* クリップボードが使えない環境では無視 */
          });
        } catch {
          /* クリップボードが使えない環境では無視 */
        }
        const intro =
          idx === 0
            ? 'スマホに データを きろくしました。\nねんのため「ふっかつのじゅもん」も\nひかえて おくのじゃ。\n（自動でクリップボードにも\n　コピーしました）'
            : 'あなたの これまでの ぼうけんを\nひらがなの じゅもんに して おしえよう。\n（自動でクリップボードにも\n　コピーしました）';
        this.showPlainMessage([`【${npc.name}】\n${intro}`, formatted], () => this.openPriestMenu(npc));
      } else if (idx === 2) {
        const dead = state.party.filter((m) => m.hp <= 0);
        if (dead.length === 0) {
          this.showPlainMessage(['しんでいる なかまは いませんよ。'], () => this.openPriestMenu(npc));
          return;
        }
        this.openListMenu([...dead.map((m) => m.name), 'やめる'], (dIdx) => {
          if (dIdx >= dead.length) {
            this.openPriestMenu(npc);
            return;
          }
          const target = dead[dIdx];
          const cost = target.level * 10;
          this.showPlainMessage([`${target.name}を いきかえらせるには\n${cost}G かかりますが よろしいですか？`], () => {
            this.openListMenu(['はい', 'いいえ'], (yn) => {
              if (yn !== 0) {
                this.openPriestMenu(npc);
                return;
              }
              if (state.gold < cost) {
                this.showPlainMessage(['おかねが たりないようです。'], () => this.openPriestMenu(npc));
                return;
              }
              state.gold -= cost;
              target.hp = target.maxHp;
              target.isPoisoned = false;
              AudioManager.playSe(this, 'church');
              this.showPlainMessage([`${target.name}は いきかえった！`], () => this.openPriestMenu(npc));
            });
          });
        });
      } else {
        this.showPlainMessage(['かみの ごかごが あらんことを！']);
      }
    });
  }

  // 旧版は1回の会話でtypeMessage()を複数回呼び、複数ページのメッセージボックスを
  // 連続表示することが多い。ここではnpc.messagesをページ配列として1ページずつ
  // 表示し、Enterで次ページへ、最終ページでEnterすると会話を閉じる。
  private activeNpcMessages: string[] = [];
  private activeMessagePage = 0;
  private activeNpc?: TownNpc;
  private onMessageClose?: () => void;
  private messageText?: Phaser.GameObjects.Text;
  private messageBg?: Phaser.GameObjects.Rectangle;

  private createMessageBox(): void {
    const { width, height } = this.scale;
    const fixedH = Math.round(height * 0.25);
    this.messageBg = this.add.rectangle(0, 0, 0, 0, 0x000000, 0.85).setStrokeStyle(2, 0xffffff);
    this.messageText = this.add.text(0, 0, '', {
      fontSize: '13px',
      color: '#ffffff',
      lineSpacing: 4,
      wordWrap: { width: width - 48 },
    }).setFixedSize(width - 48, fixedH - 20);
    this.messageBox = this.add.container(0, 0, [this.messageBg, this.messageText]).setScrollFactor(0);
  }

  private showMessage(npc: TownNpc): void {
    // 進行対応NPC(街の老人・市民・吟遊詩人・子供等)は、ストーリー段階に応じた
    // 台詞を使う。対象外・該当段階の台詞が無ければ従来の固定会話(npc.messages)。
    const progress = getProgressDialogue(npc.id);
    this.activeNpcMessages = progress ?? npc.messages;
    this.activeMessagePage = 0;
    this.activeNpc = npc;
    this.onMessageClose = undefined;
    this.createMessageBox();
    this.renderCurrentPage();
  }

  // NPC台詞と紐づかない汎用メッセージ(宿屋の料金確認、宝箱の開封結果等)。
  // onCloseを渡すと、最終ページを閉じたタイミングで呼ばれる
  // (宿屋の「はい/いいえ」メニューを続けて開く、といった用途)。
  private showPlainMessage(pages: string[], onClose?: () => void): void {
    this.activeNpcMessages = pages;
    this.activeMessagePage = 0;
    this.activeNpc = undefined;
    this.onMessageClose = onClose;
    this.createMessageBox();
    this.renderCurrentPage();
  }

  // 実データは1ページ10行を超える長文もあり固定高さでは収まらないため、
  // ページごとの実際のテキスト高さに合わせてボックスの高さを可変にする
  // (画面の55%を上限にクランプ)。
  private renderCurrentPage(): void {
    if (!this.messageText || !this.messageBg) return;
    const hasMore = this.activeMessagePage < this.activeNpcMessages.length - 1;
    const body = this.activeNpcMessages[this.activeMessagePage];
    this.messageText.setText(body + (hasMore ? '\n▼' : ''));

    const { width, height } = this.scale;
    const fixedH = Math.round(height * 0.25);
    const boxY = height - fixedH / 2 - 8;
    this.messageBg.setPosition(width / 2, boxY).setSize(width - 16, fixedH);
    this.messageText.setPosition(24, boxY - fixedH / 2 + 10);
  }

  private advanceOrCloseMessage(): void {
    if (this.activeMessagePage < this.activeNpcMessages.length - 1) {
      this.activeMessagePage++;
      this.renderCurrentPage();
    } else if (this.activeNpc && isPriestNpc(this.activeNpc.id, this.activeNpc.name)) {
      // 神父/教会NPCの挨拶を閉じたところで旧版のeventPriest()と同じメニュー
      // (おいのり(セーブ)/ふっかつのじゅもん/いきかえらせる/やめる)を開く。
      const npc = this.activeNpc;
      this.closeMessage();
      this.openPriestMenu(npc);
    } else if (this.activeNpc && isSubquestBattleNpc(this.activeNpc.id)) {
      // サブクエストの戦闘イベント(大富豪カリバン救出/大魔導士ラムダスの試練等)。
      // NPC自身のidとは別の実際の戦闘モンスターidを使う点がボスと異なる。
      const npc = this.activeNpc;
      const battle = SUBQUEST_BATTLES[npc.id];
      const defeatKey = this.npcKey(npc);
      this.closeMessage();
      this.scene.start('Battle', { ...battle, defeatKey });
    } else if (this.activeNpc && isBossNpcId(this.activeNpc.id)) {
      // ボスNPCは名乗り台詞の最終ページを閉じたところで戦闘へ突入する
      // (旧版のcheckAction()内、台詞表示後にexecuteBattle()を呼ぶ流れと同じ)。
      const npc = this.activeNpc;
      const defeatKey = this.npcKey(npc);
      this.closeMessage();
      this.scene.start('Battle', { monsterId: npc.id, defeatKey });
    } else if (this.activeNpc && isShopNpc(this.activeNpc.id, this.activeNpc.name)) {
      // ショップNPCは挨拶台詞の最終ページを閉じたところで購入メニューを開く
      // (旧版のeventWeaponShop()/eventShop()と同じ流れ)。
      const npc = this.activeNpc;
      this.closeMessage();
      this.openShop(npc);
    } else if (this.activeNpc) {
      // それ以外の物語NPCは、挨拶を閉じたところでサブクエストの開始/進行/完了を
      // 判定する(該当しないNPCではhandleStoryNpcTalkは何もせずnullを返す)。
      const npc = this.activeNpc;
      this.closeMessage();
      const extra = handleStoryNpcTalk(npc.id);
      if (extra && extra.length > 0) this.showPlainMessage(extra);
    } else {
      this.closeMessage();
    }
  }

  // ── ショップ ──────────────────────────────────────────────────
  // 旧版のeventWeaponShop()/eventShop()(かう/うる/やめるのループメニュー)を
  // 移植したもの。誰が持つかの選択は省略し、所持数が8個未満の最初の
  // パーティメンバーへ自動的に入れる。
  private inShop = false;
  private shopNpc?: TownNpc;
  private shopMode: 'top' | 'buy' | 'sell' = 'top';
  private shopStock: ItemDef[] = [];
  private sellList: SellEntry[] = [];
  private shopTexts: Phaser.GameObjects.Text[] = [];
  private shopBg?: Phaser.GameObjects.Rectangle;
  private shopCursorIndex = 0;
  private shopMessageBox?: Phaser.GameObjects.Container;
  private shopMessageText?: Phaser.GameObjects.Text;

  private openShop(npc: TownNpc): void {
    this.shopNpc = npc;
    this.inShop = true;
    this.shopMode = 'top';
    this.shopCursorIndex = 0;
    this.renderShopMenu();
  }

  private buildSellList(): SellEntry[] {
    const entries: SellEntry[] = [];
    for (const m of GameState.instance.party) {
      m.inventory.forEach((itemId, invIdx) => {
        const item = ITEMS[itemId];
        if (item && item.type !== 'tool' && item.price > 0) entries.push({ owner: m, itemId, invIdx, slot: null, item });
      });
      (['weapon', 'armor', 'shield', 'helmet', 'accessory'] as const).forEach((slot) => {
        const itemId = m.equipment[slot];
        if (!itemId) return;
        const item = ITEMS[itemId];
        if (item && item.price > 0) entries.push({ owner: m, itemId, invIdx: -1, slot, item });
      });
    }
    return entries;
  }

  private shopLabels(): string[] {
    if (this.shopMode === 'top') return ['かう', 'うる', 'やめる'];
    if (this.shopMode === 'buy') return [...this.shopStock.map((it) => `${it.name} (${it.price}G)`), 'もどる'];
    return [
      ...this.sellList.map((s) => `${s.owner.name}: ${s.item.name}${s.slot ? '[装]' : ''} (${Math.floor(s.item.price / 2)}G)`),
      'もどる',
    ];
  }

  private renderShopMenu(): void {
    this.shopTexts.forEach((t) => t.destroy());
    this.shopBg?.destroy();
    const { width, height } = this.scale;
    const labels = this.shopLabels();
    const lineH = 22;
    const padX = 14;
    const padY = 10;
    const menuW = Math.min(width - 16, 260);
    const menuH = labels.length * lineH + padY * 2;
    const menuX = 8;
    const menuY = height - menuH - 8;
    this.shopBg = this.add
      .rectangle(menuX + menuW / 2, menuY + menuH / 2, menuW, menuH, 0x000000, 0.88)
      .setStrokeStyle(2, 0xffffff, 0.9)
      .setScrollFactor(0);
    this.shopTexts = labels.map((label, i) =>
      this.add
        .text(menuX + padX, menuY + padY + i * lineH, (i === this.shopCursorIndex ? '▶ ' : '　') + label, {
          fontSize: '14px',
          color: i === this.shopCursorIndex ? '#ffe080' : '#ffffff',
        })
        .setScrollFactor(0)
    );
  }

  private moveShopCursor(delta: number): void {
    if (this.shopMessageBox) return;
    const n = this.shopLabels().length;
    this.shopCursorIndex = (this.shopCursorIndex + delta + n) % n;
    this.renderShopMenu();
    AudioManager.playSe(this, 'cursor');
  }

  private confirmShopMenu(): void {
    if (this.shopMessageBox) {
      this.closeShopMessage();
      this.renderShopMenu();
      return;
    }
    AudioManager.playSe(this, 'decision');

    if (this.shopMode === 'top') {
      if (this.shopCursorIndex === 0) {
        const npc = this.shopNpc!;
        const state = GameState.instance;
        this.shopStock = isWeaponShopNpc(npc.id, npc.name)
          ? getWeaponShopStock(npc.id, this.map.id, state.flags, state.gold)
          : getItemShopStock(this.map.id, state.flags, state.gold);
        this.shopMode = 'buy';
        this.shopCursorIndex = 0;
        this.renderShopMenu();
      } else if (this.shopCursorIndex === 1) {
        this.sellList = this.buildSellList();
        this.shopMode = 'sell';
        this.shopCursorIndex = 0;
        this.renderShopMenu();
      } else {
        this.closeShop();
      }
      return;
    }

    if (this.shopMode === 'buy') {
      if (this.shopCursorIndex >= this.shopStock.length) {
        this.shopMode = 'top';
        this.shopCursorIndex = 0;
        this.renderShopMenu();
        return;
      }
      const item = this.shopStock[this.shopCursorIndex];
      const state = GameState.instance;
      if (state.gold < item.price) {
        this.showShopMessage('おかねが たりないようです。');
        return;
      }
      const buyer = state.party.find((m) => m.inventory.length < 8);
      if (!buyer) {
        this.showShopMessage('もちものが いっぱいのようです。');
        return;
      }
      state.gold -= item.price;
      buyer.inventory.push(item.id);
      this.showShopMessage(`${buyer.name}は ${item.name}を うけとった。`);
      return;
    }

    // shopMode === 'sell'
    if (this.shopCursorIndex >= this.sellList.length) {
      this.shopMode = 'top';
      this.shopCursorIndex = 0;
      this.renderShopMenu();
      return;
    }
    const sel = this.sellList[this.shopCursorIndex];
    const half = Math.floor(sel.item.price / 2);
    if (sel.slot) sel.owner.equipment[sel.slot] = null;
    else sel.owner.inventory.splice(sel.invIdx, 1);
    GameState.instance.gold += half;
    this.sellList = this.buildSellList();
    if (this.shopCursorIndex >= this.sellList.length) this.shopCursorIndex = Math.max(0, this.sellList.length - 1);
    this.showShopMessage(`${sel.item.name}を ${half}G で うった。`);
  }

  private showShopMessage(text: string): void {
    const { width, height } = this.scale;
    const bg = this.add.rectangle(width / 2, height - 45, width - 16, 70, 0x000000, 0.9).setStrokeStyle(2, 0xffffff);
    this.shopMessageText = this.add.text(24, height - 70, text, { fontSize: '13px', color: '#ffffff', lineSpacing: 4 });
    this.shopMessageBox = this.add.container(0, 0, [bg, this.shopMessageText]).setScrollFactor(0);
  }

  private closeShopMessage(): void {
    this.shopMessageBox?.destroy(true);
    this.shopMessageBox = undefined;
    this.shopMessageText = undefined;
  }

  private closeShop(): void {
    this.inShop = false;
    this.shopMode = 'top';
    this.shopNpc = undefined;
    this.shopStock = [];
    this.sellList = [];
    this.shopCursorIndex = 0;
    this.shopTexts.forEach((t) => t.destroy());
    this.shopTexts = [];
    this.shopBg?.destroy();
    this.shopBg = undefined;
    this.closeShopMessage();
  }

  private closeMessage(): void {
    this.messageBox?.destroy(true);
    this.messageBox = undefined;
    this.messageText = undefined;
    this.messageBg = undefined;
    this.activeNpcMessages = [];
    this.activeMessagePage = 0;
    this.activeNpc = undefined;
    const onClose = this.onMessageClose;
    this.onMessageClose = undefined;
    onClose?.();
  }

  // ── 汎用リストメニュー ────────────────────────────────────────
  // 旧版のselectMenu()に相当する、複数選択肢+コールバックの汎用メニュー。
  // 宿屋の「はい/いいえ」、神父のメニュー、蘇生対象選択などで共通利用する。
  private listMenuOpen = false;
  private listMenuLabels: string[] = [];
  private listMenuCursor = 0;
  private listMenuTexts: Phaser.GameObjects.Text[] = [];
  private listMenuBg?: Phaser.GameObjects.Rectangle;
  private listMenuOnSelect?: (index: number) => void;

  private openListMenu(labels: string[], onSelect: (index: number) => void): void {
    this.listMenuOpen = true;
    this.listMenuLabels = labels;
    this.listMenuCursor = 0;
    this.listMenuOnSelect = onSelect;
    this.renderListMenu();
  }

  private renderListMenu(): void {
    this.listMenuTexts.forEach((t) => t.destroy());
    this.listMenuBg?.destroy();
    const { width, height } = this.scale;
    const lineH = 22;
    const padX = 14;
    const padY = 10;
    const menuW = Math.min(width - 16, 220);
    const menuH = this.listMenuLabels.length * lineH + padY * 2;
    const menuX = 8;
    const menuY = height - menuH - 8;
    this.listMenuBg = this.add
      .rectangle(menuX + menuW / 2, menuY + menuH / 2, menuW, menuH, 0x000000, 0.88)
      .setStrokeStyle(2, 0xffffff, 0.9)
      .setScrollFactor(0);
    this.listMenuTexts = this.listMenuLabels.map((label, i) =>
      this.add
        .text(menuX + padX, menuY + padY + i * lineH, (i === this.listMenuCursor ? '▶ ' : '　') + label, {
          fontSize: '14px',
          color: i === this.listMenuCursor ? '#ffe080' : '#ffffff',
        })
        .setScrollFactor(0)
    );
  }

  private moveListMenu(delta: number): void {
    const n = this.listMenuLabels.length;
    if (n === 0) return;
    this.listMenuCursor = (this.listMenuCursor + delta + n) % n;
    this.renderListMenu();
    AudioManager.playSe(this, 'cursor');
  }

  private confirmListMenu(): void {
    AudioManager.playSe(this, 'decision');
    const idx = this.listMenuCursor;
    const onSelect = this.listMenuOnSelect;
    this.closeListMenu();
    onSelect?.(idx);
  }

  private closeListMenu(): void {
    this.listMenuOpen = false;
    this.listMenuTexts.forEach((t) => t.destroy());
    this.listMenuTexts = [];
    this.listMenuBg?.destroy();
    this.listMenuBg = undefined;
    this.listMenuOnSelect = undefined;
  }

  // ── カードのホールド選択(ポーカー) ────────────────────────────
  // 旧版の_pokerHoldSelect()(◀▶でカードを選び、Enterでホールド/解除、
  // 「ひく！」の位置でEnterすると確定)を移植した専用UI。
  private cardHoldOpen = false;
  private cardHoldCards: Card[] = [];
  private cardHoldFlags: boolean[] = [];
  private cardHoldCursor = 0;
  private cardHoldOnConfirm?: (held: boolean[]) => void;
  private cardHoldTexts: Phaser.GameObjects.Text[] = [];

  private openCardHoldMenu(cards: Card[], onConfirm: (held: boolean[]) => void): void {
    this.cardHoldOpen = true;
    this.cardHoldCards = cards;
    this.cardHoldFlags = [false, false, false, false, false];
    this.cardHoldCursor = 0;
    this.cardHoldOnConfirm = onConfirm;
    this.renderCardHoldMenu();
  }

  private renderCardHoldMenu(): void {
    this.cardHoldTexts.forEach((t) => t.destroy());
    const { height } = this.scale;
    const labels = this.cardHoldCards.map((c, i) => `${cardStr(c)} ${this.cardHoldFlags[i] ? '[HOLD]' : ''}`);
    labels.push('ひく！');
    const baseY = height - 24 - (labels.length + 1) * 18;
    this.cardHoldTexts = [
      this.add
        .text(24, baseY - 18, '◀▶で えらび、Enterで ホールド/かいじょ', { fontSize: '10px', color: '#a0c0ff' })
        .setScrollFactor(0),
      ...labels.map((label, i) =>
        this.add
          .text(24, baseY + i * 18, (i === this.cardHoldCursor ? '▶ ' : '　') + label, {
            fontSize: '13px',
            color: i === this.cardHoldCursor ? '#ffe080' : '#ffffff',
          })
          .setScrollFactor(0)
      ),
    ];
  }

  private moveCardHoldCursor(delta: number): void {
    const n = this.cardHoldCards.length + 1;
    this.cardHoldCursor = (this.cardHoldCursor + delta + n) % n;
    this.renderCardHoldMenu();
    AudioManager.playSe(this, 'cursor');
  }

  private confirmCardHold(): void {
    AudioManager.playSe(this, 'decision');
    if (this.cardHoldCursor >= this.cardHoldCards.length) {
      const held = this.cardHoldFlags;
      const onConfirm = this.cardHoldOnConfirm;
      this.closeCardHoldMenu();
      onConfirm?.(held);
      return;
    }
    this.cardHoldFlags[this.cardHoldCursor] = !this.cardHoldFlags[this.cardHoldCursor];
    AudioManager.playSe(this, 'cursor');
    this.renderCardHoldMenu();
  }

  private closeCardHoldMenu(): void {
    this.cardHoldOpen = false;
    this.cardHoldTexts.forEach((t) => t.destroy());
    this.cardHoldTexts = [];
    this.cardHoldOnConfirm = undefined;
  }

  // ── ポーカー館 ────────────────────────────────────────────────
  // 旧版のeventPoker()(ジャックス・オア・ベター方式のドローポーカー)を
  // そのまま移植したもの。
  private startPokerFlow(): void {
    this.showPlainMessage(
      [
        '【賭場の 胴元】\nようこそ、ポーカー館へ。\n「ジャックス・オア・ベター」の\nドローポーカーで 勝負しませんか？\n(Jペア 以上で 掛け金が 戻ります)',
      ],
      () => this.pokerMenuLoop()
    );
  }

  private pokerMenuLoop(): void {
    this.openListMenu(['あそぶ', 'やめる'], (idx) => {
      if (idx !== 0) {
        this.showPlainMessage(['【賭場の 胴元】\nまたの お越しを。']);
        return;
      }
      this.openListMenu([...BET_OPTIONS.map((b) => `${b}G 賭ける`), 'やめる'], (bi) => {
        if (bi >= BET_OPTIONS.length) {
          this.pokerMenuLoop();
          return;
        }
        const bet = BET_OPTIONS[bi];
        const state = GameState.instance;
        if (state.gold < bet) {
          this.showPlainMessage(['【賭場の 胴元】\nおや、おかねが 足りないようですね。'], () => this.pokerMenuLoop());
          return;
        }
        state.gold -= bet;
        AudioManager.playSe(this, 'decision');
        const deck = newDeck();
        const cards = deck.splice(0, 5);
        this.showPlainMessage([`【賭場の 胴元】\n${bet}G 賭けましたね。\nカードを 5まい くばります！`], () => {
          this.openCardHoldMenu(cards, (held) => {
            for (let i = 0; i < 5; i++) if (!held[i]) cards[i] = deck.shift()!;
            const result = evaluatePokerHand(cards);
            const handText = handStr(cards);
            if (result.mult >= 1) {
              const win = bet * result.mult;
              state.gold += win;
              AudioManager.playSe(this, result.mult >= 9 ? 'level_up' : 'heal');
              const msg =
                result.mult === 1
                  ? `${handText}\n「${result.name}」！\n掛け金の ${win}G が 戻ってきました。`
                  : `${handText}\n「${result.name}」！！\n${win}G を 獲得した！`;
              this.showPlainMessage([msg], () => this.pokerMenuLoop());
            } else {
              AudioManager.playSe(this, 'cancel');
              this.showPlainMessage([`${handText}\n残念、役なし……\n${bet}G を 失った。`], () => this.pokerMenuLoop());
            }
          });
        });
      });
    });
  }

  // ── ブラックジャック卓 ────────────────────────────────────────
  // 旧版のeventBlackjack()を移植したもの。
  private startBlackjackFlow(): void {
    this.showPlainMessage(
      [
        '【賭場の 案内人】\nようこそ、ブラックジャック卓へ。\n21を こえない 範囲で\nディーラーより 大きい 数を 出せば 勝ちです！\n(2枚で ぴったり21なら 大当たり)',
      ],
      () => this.blackjackMenuLoop()
    );
  }

  private blackjackMenuLoop(): void {
    this.openListMenu(['あそぶ', 'やめる'], (idx) => {
      if (idx !== 0) {
        this.showPlainMessage(['【賭場の 案内人】\nまたの お越しを。']);
        return;
      }
      this.openListMenu([...BET_OPTIONS.map((b) => `${b}G 賭ける`), 'やめる'], (bi) => {
        if (bi >= BET_OPTIONS.length) {
          this.blackjackMenuLoop();
          return;
        }
        const bet = BET_OPTIONS[bi];
        const state = GameState.instance;
        if (state.gold < bet) {
          this.showPlainMessage(['【賭場の 案内人】\nおや、おかねが 足りないようですね。'], () => this.blackjackMenuLoop());
          return;
        }
        state.gold -= bet;
        AudioManager.playSe(this, 'decision');
        this.blackjackRound(bet);
      });
    });
  }

  private blackjackRound(bet: number): void {
    const state = GameState.instance;
    const deck = newDeck();
    const player = [deck.shift()!, deck.shift()!];
    const dealer = [deck.shift()!, deck.shift()!];
    let playerTotal = blackjackTotal(player);
    const playerBlackjack = playerTotal === 21;

    const finish = (bust: boolean, currentBet: number) => {
      let dealerTotal = blackjackTotal(dealer);
      const dealerBlackjack = dealerTotal === 21;
      if (!bust) {
        while (!dealerBlackjack && dealerTotal < 17) {
          dealer.push(deck.shift()!);
          dealerTotal = blackjackTotal(dealer);
        }
      }
      let resultLabel: string;
      let payout: number;
      if (bust) {
        resultLabel = 'バースト……';
        payout = 0;
      } else if (playerBlackjack && !dealerBlackjack) {
        resultLabel = 'ブラックジャック！！';
        payout = Math.floor(currentBet * 2.5);
      } else if (dealerTotal > 21) {
        resultLabel = 'ディーラーが バースト！ 勝ち！';
        payout = currentBet * 2;
      } else if (playerTotal > dealerTotal) {
        resultLabel = '勝ち！';
        payout = currentBet * 2;
      } else if (playerTotal === dealerTotal) {
        resultLabel = '引き分け……';
        payout = currentBet;
      } else {
        resultLabel = '負け……';
        payout = 0;
      }
      if (payout > 0) state.gold += payout;
      AudioManager.playSe(this, payout > currentBet ? 'level_up' : payout === currentBet ? 'cursor' : 'cancel');
      const net = payout - currentBet;
      const netLine = net > 0 ? `${net}G を 獲得した！` : net === 0 ? `掛け金の ${currentBet}G が 戻ってきました。` : `${currentBet}G を 失った。`;
      this.showPlainMessage(
        [`ディーラー: ${handStr(dealer)} (${dealerTotal})\nあなた: ${handStr(player)} (${playerTotal})\n${resultLabel}\n${netLine}`],
        () => this.blackjackMenuLoop()
      );
    };

    if (playerBlackjack) {
      finish(false, bet);
      return;
    }

    let currentBet = bet;
    const turn = (firstTurn: boolean) => {
      const opts = ['ヒット', 'スタンド'];
      if (firstTurn && state.gold >= currentBet) opts.push('ダブルダウン');
      this.showPlainMessage([`ディーラー: ${cardStr(dealer[0])} ??\nあなた: ${handStr(player)} (${playerTotal})\nどうする？`], () => {
        this.openListMenu(opts, (idx) => {
          const choice = opts[idx];
          if (choice === 'ヒット') {
            player.push(deck.shift()!);
            playerTotal = blackjackTotal(player);
            if (playerTotal > 21) {
              finish(true, currentBet);
            } else {
              turn(false);
            }
          } else if (choice === 'ダブルダウン') {
            state.gold -= currentBet;
            currentBet *= 2;
            player.push(deck.shift()!);
            playerTotal = blackjackTotal(player);
            finish(playerTotal > 21, currentBet);
          } else {
            finish(false, currentBet);
          }
        });
      });
    };
    turn(true);
  }

  // ── フィールドのメインメニュー ────────────────────────────────
  // 旧版のopenMainMenu()(はなす/じゅもん/どうぐ/つよさ/ちず/ふしぎな台帳/
  // マジックBOX)のうち、はなす(通常の移動+話しかけで代替済み)以外の
  // 主要6項目(じゅもん/どうぐ/つよさ/そうび/ちず/台帳)を移植したもの。
  // マジックBOX(所持品の外部保管庫)は今回のスコープ外。
  private toggleFieldMenu(): void {
    if (this.messageBox || this.inShop || this.equipMenuOpen || this.isMoving || this.listMenuOpen) return;
    AudioManager.playSe(this, 'menu_open');
    this.openListMenu(['じゅもん', 'どうぐ', 'つよさ', 'そうび', 'ちず', '台帳', 'やめる'], (idx) => {
      if (idx === 0) this.openFieldSpellMenu();
      else if (idx === 1) this.openFieldItemMenu();
      else if (idx === 2) this.openStatusView();
      else if (idx === 3) this.toggleEquipMenu();
      else if (idx === 4) this.openWorldMap();
      else if (idx === 5) this.openSubstoryLedger();
    });
  }

  // ── ちず(ワールドマップ) ──────────────────────────────────────
  // 旧版のshowWorldMap()を移植したもの。一枚絵の世界地図(旧版がローカルに
  // 保持していた実画像)の上に現在地マーカーを重ねて表示する。
  private worldMapOpen = false;
  private worldMapObjects: Phaser.GameObjects.GameObject[] = [];

  private openWorldMap(): void {
    const { width, height } = this.scale;
    const state = GameState.instance;
    const pos = currentWorldPos(this.map.id, state.lastFieldPos?.mapId ?? null);
    const [px, py] = worldMapPos(pos.x, pos.y);

    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.85).setScrollFactor(0).setDepth(90);
    const title = this.add
      .text(width / 2, height * 0.08, 'せ か い ち ず', { fontSize: '14px', color: '#d0e8ff', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(91);

    const mapWidth = width * 0.85;
    const mapHeight = mapWidth * (755 / 800); // 旧版の実画像アスペクト比(800x755)
    const mapImg = this.add
      .image(width / 2, height * 0.46, 'worldmap')
      .setDisplaySize(mapWidth, mapHeight)
      .setScrollFactor(0)
      .setDepth(91);
    const imgTop = mapImg.y - mapImg.displayHeight / 2;
    const imgLeft = mapImg.x - mapImg.displayWidth / 2;
    const markerX = imgLeft + mapImg.displayWidth * (px / 100);
    const markerY = imgTop + mapImg.displayHeight * (py / 100);
    const marker = this.add.circle(markerX, markerY, 5, 0xff2222).setStrokeStyle(2, 0xffffff).setScrollFactor(0).setDepth(92);

    const legend = this.add
      .text(width / 2, height * 0.8, '● 現在地', { fontSize: '11px', color: '#ffb0b0' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(91);
    const hint = this.add
      .text(width / 2, height * 0.88, '▼ Enterで とじる', { fontSize: '11px', color: '#888888' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(91);

    this.worldMapObjects = [bg, title, mapImg, marker, legend, hint];
    this.worldMapOpen = true;
    AudioManager.playSe(this, 'decision');
  }

  private closeWorldMap(): void {
    this.worldMapObjects.forEach((o) => o.destroy());
    this.worldMapObjects = [];
    this.worldMapOpen = false;
    AudioManager.playSe(this, 'cancel');
  }

  // ── ふしぎな台帳 ──────────────────────────────────────────────
  // 旧版のopenSubstoryLedger()を移植したもの。15本のサブストーリーを
  // 一覧表示する(未着手は「？？？？？？？？」で伏せる)。選択肢はなく、
  // Enterで閉じるだけの一覧専用UI。
  private openSubstoryLedger(): void {
    AudioManager.playSe(this, 'window_open');
    const state = GameState.instance;
    const lines = SUBSTORIES.map((sq) => {
      const lv = state.getSQ(sq.id);
      const done = lv >= 99;
      const active = lv > 0 && !done;
      const icon = done ? '○' : active ? '…' : '？';
      const title = active || done ? sq.title : '？？？？？？？？';
      const hint = done ? sq.doneText : active ? sq.steps[lv] ?? '進行中…' : null;
      return hint ? `${icon} ${title}\n　${hint}` : `${icon} ${title}`;
    });
    const doneCount = SUBSTORIES.filter((s) => state.isSQDone(s.id)).length;
    const activeCount = SUBSTORIES.filter((s) => state.getSQ(s.id) > 0 && !state.isSQDone(s.id)).length;
    const footer = `クリア ${doneCount}/${SUBSTORIES.length}　進行中 ${activeCount}`;

    // 15本+ヘッダーを1画面に収めるのは難しいため、前半/後半の2ページに分けて表示する。
    const half = Math.ceil(lines.length / 2);
    const page1 = ['【ふしぎな 台帳】', ...lines.slice(0, half)].join('\n');
    const page2 = [...lines.slice(half), '', footer].join('\n');
    this.showPlainMessage([page1, page2]);
  }

  // ── じゅもん ──────────────────────────────────────────────────
  private openFieldSpellMenu(): void {
    const state = GameState.instance;
    this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (idx) => {
      if (idx >= state.party.length) return;
      const member = state.party[idx];
      if (member.hp <= 0) {
        this.showPlainMessage([`${member.name}は しんでいる！`]);
        return;
      }
      if (member.spells.length === 0) {
        this.showPlainMessage(['じゅもんを しらない！']);
        return;
      }
      this.openListMenu([...member.spells.map((sid) => SPELLS[sid]?.name ?? sid), 'やめる'], (sIdx) => {
        if (sIdx >= member.spells.length) return;
        const spell = SPELLS[member.spells[sIdx]];
        if (!spell) return;
        if (member.mp < spell.mp) {
          this.showPlainMessage(['MPが たりない！']);
          return;
        }
        this.castFieldSpell(member, spell);
      });
    });
  }

  // 旧版のopenMainMenu()内、じゅもん詠唱の分岐(heal/field系)を移植したもの。
  // 攻撃/補助呪文はフィールドでは使えない(旧版と同じ)。
  private castFieldSpell(caster: PartyMember, spell: SpellDef): void {
    const state = GameState.instance;

    if (spell.id === 'zaorn') {
      this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (idx) => {
        if (idx >= state.party.length) return;
        const target = state.party[idx];
        if (target.hp > 0) {
          this.showPlainMessage(['しかし なにも おこらなかった！']);
          return;
        }
        caster.mp -= spell.mp;
        target.hp = Math.floor(target.maxHp / 2);
        AudioManager.playSe(this, 'heal');
        this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\n${target.name}は いきかえった！`]);
      });
      return;
    }

    if (spell.type === 'heal' && spell.target === 'ally') {
      this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (idx) => {
        if (idx >= state.party.length) return;
        const target = state.party[idx];
        if (spell.id === 'kiari') {
          caster.mp -= spell.mp;
          AudioManager.playSe(this, 'heal');
          this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nとくに いじょうは なかった。`]);
          return;
        }
        if (target.hp <= 0) {
          this.showPlainMessage(['しんでいる なかまには きかない！']);
          return;
        }
        caster.mp -= spell.mp;
        const healAmount = spell.value >= 9999 ? target.maxHp - target.hp : spell.value;
        target.hp = Math.min(target.maxHp, target.hp + healAmount);
        AudioManager.playSe(this, 'heal');
        this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\n${target.name}の HPが かいふくした！`]);
      });
      return;
    }

    if (spell.type === 'heal' && spell.target === 'allies') {
      caster.mp -= spell.mp;
      AudioManager.playSe(this, 'heal');
      if (spell.id === 'behomara') {
        state.party.forEach((m) => {
          if (m.hp > 0) m.hp = m.maxHp;
        });
        this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nなかま ぜんいんの HPが かんぜんに かいふくした！`]);
      } else {
        state.party.forEach((m) => {
          if (m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + spell.value);
        });
        this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nなかま ぜんいんの HPが かいふくした！`]);
      }
      return;
    }

    if (spell.id === 'rula') {
      this.castRula(caster, spell);
      return;
    }
    if (spell.id === 'remito') {
      this.castRemito(caster, spell);
      return;
    }
    if (spell.id === 'tohero') {
      caster.mp -= spell.mp;
      state.toheroSteps = 100;
      AudioManager.playSe(this, 'magic_cast');
      this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nまものが ちかづかなくなった！`]);
      return;
    }
    if (spell.id === 'tramana') {
      caster.mp -= spell.mp;
      AudioManager.playSe(this, 'magic_cast');
      this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nダメージゾーンから みをまもる じゅもんを はった！`]);
      return;
    }

    this.showPlainMessage(['ここでは つかえない！']);
  }

  // 旧版のルーラ(訪問済みの町へのワープ)を移植。神父で「おいのり(セーブ)」した
  // 町がstate.rulaDestinationsに登録される(FieldScene.openPriestMenu参照)。
  private castRula(caster: PartyMember, spell: SpellDef): void {
    const mapId = this.map.id;
    if (mapId.includes('dungeon') || mapId.includes('tower') || mapId.includes('demon') || mapId.includes('shrine')) {
      this.showPlainMessage(['しかし ここでは つかえなかった。\nルーラは フィールドや まちで つかえます。']);
      return;
    }
    const state = GameState.instance;
    const destKeys = Object.keys(state.rulaDestinations);
    if (destKeys.length === 0) {
      this.showPlainMessage(['行ける場所が まだ ありません。\n神父のいる町を 訪れると\nルーラで 飛べるように なります！']);
      return;
    }
    this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nどこへ 飛びますか？`], () => {
      this.openListMenu([...destKeys.map((k) => state.rulaDestinations[k].name), 'やめる'], (idx) => {
        if (idx >= destKeys.length) return;
        const dest = state.rulaDestinations[destKeys[idx]];
        caster.mp -= spell.mp;
        AudioManager.playSe(this, 'magic_cast');
        this.scene.start('Field', { mapId: destKeys[idx], x: dest.x, y: dest.y });
      });
    });
  }

  // 旧版のレミト(ダンジョン脱出)を移植。直前にいたフィールドマップへ戻す。
  private castRemito(caster: PartyMember, spell: SpellDef): void {
    const mapId = this.map.id;
    const usable = mapId.includes('dungeon') || mapId.includes('cave') || mapId.includes('tower') || mapId.includes('demon') || mapId.includes('shrine');
    if (!usable) {
      this.showPlainMessage(['しかし ここでは つかえなかった。\nレミトは ダンジョンや たいせつな しせつの 中で つかえます。']);
      return;
    }
    const state = GameState.instance;
    const dest = state.lastFieldPos ?? { mapId: 'map_field_2_2', x: 23, y: 23 };
    caster.mp -= spell.mp;
    AudioManager.playSe(this, 'magic_cast');
    this.showPlainMessage([`${caster.name}は ${spell.name}を となえた！\nダンジョンから だしゅつした！`], () => {
      this.scene.start('Field', { mapId: dest.mapId, x: dest.x, y: dest.y });
    });
  }

  // ── どうぐ ────────────────────────────────────────────────────
  private openFieldItemMenu(): void {
    const state = GameState.instance;
    this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (idx) => {
      if (idx >= state.party.length) return;
      const owner = state.party[idx];
      if (owner.inventory.length === 0) {
        this.showPlainMessage(['なにも もっていない！']);
        return;
      }
      this.openListMenu([...owner.inventory.map((id) => ITEMS[id]?.name ?? id), 'やめる'], (iIdx) => {
        if (iIdx >= owner.inventory.length) return;
        this.useFieldItem(owner, iIdx);
      });
    });
  }

  // 旧版のopenMainMenu()内、どうぐ使用(つかう)の分岐をitem.effect別に移植したもの。
  private useFieldItem(owner: PartyMember, itemIndex: number): void {
    const state = GameState.instance;
    const itemId = owner.inventory[itemIndex];
    const item = ITEMS[itemId];
    if (!item) return;
    if (item.type !== 'tool' || item.effect === 'reveal' || item.effect === 'unlock' || item.effect === 'unlock_all') {
      this.showPlainMessage(['ここでは つかえない！']);
      return;
    }

    if (item.effect === 'warp_town') {
      const dest = state.lastSavePos;
      if (!dest) {
        this.showPlainMessage(['まだ セーブポイントが ありません。']);
        return;
      }
      owner.inventory.splice(itemIndex, 1);
      AudioManager.playSe(this, 'magic_cast');
      this.showPlainMessage([`${owner.name}は ${item.name}を つかった！\nまぶしい ひかりに つつまれ\nセーブポイントへ もどってきた！`], () => {
        this.scene.start('Field', { mapId: dest.mapId, x: dest.x, y: dest.y });
      });
      return;
    }
    if (item.effect === 'enc_down') {
      owner.inventory.splice(itemIndex, 1);
      state.toheroSteps = 100;
      AudioManager.playSe(this, 'magic_cast');
      this.showPlainMessage([`${owner.name}は ${item.name}を つかった！\nまものが ちかづかなくなった！`]);
      return;
    }
    if (item.effect === 'enc_up') {
      owner.inventory.splice(itemIndex, 1);
      state.encounterUpSteps = 100;
      AudioManager.playSe(this, 'magic_cast');
      this.showPlainMessage([`${owner.name}は ${item.name}を つかった！\nまものが よってきやすくなった……`]);
      return;
    }
    const statEffects: Record<string, { label: string; amount: number; hp?: boolean; mp?: boolean }> = {
      at_plus: { label: 'ちから', amount: 3 },
      def_plus: { label: 'まもり', amount: 3 },
      spd_plus: { label: 'すばやさ', amount: 3 },
      hp_plus: { label: 'さいだいHP', amount: 10, hp: true },
      mp_plus: { label: 'さいだいMP', amount: 5, mp: true },
      life_nut: { label: 'さいだいHP', amount: 30, hp: true },
    };
    const statEffect = item.effect ? statEffects[item.effect] : undefined;
    if (statEffect) {
      this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (tIdx) => {
        if (tIdx >= state.party.length) return;
        const target = state.party[tIdx];
        owner.inventory.splice(itemIndex, 1);
        AudioManager.playSe(this, 'heal');
        if (item.effect === 'at_plus') target.atk += statEffect.amount;
        else if (item.effect === 'def_plus') target.def += statEffect.amount;
        else if (item.effect === 'spd_plus') target.spd += statEffect.amount;
        else if (statEffect.hp) {
          target.maxHp += statEffect.amount;
          target.hp = Math.min(target.maxHp, target.hp + statEffect.amount);
        } else if (statEffect.mp) {
          target.maxMp += statEffect.amount;
          target.mp = Math.min(target.maxMp, target.mp + statEffect.amount);
        }
        this.showPlainMessage([`${target.name}の ${statEffect.label}が ${statEffect.amount} あがった！`]);
      });
      return;
    }

    this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (tIdx) => {
      if (tIdx >= state.party.length) return;
      const target = state.party[tIdx];
      if (item.effect === 'revive') {
        if (target.hp > 0) {
          this.showPlainMessage(['しかし なにも おこらなかった。']);
          return;
        }
        owner.inventory.splice(itemIndex, 1);
        target.hp = Math.floor(target.maxHp / 2);
        AudioManager.playSe(this, 'heal');
        this.showPlainMessage([`${target.name}は いきかえった！`]);
        return;
      }
      if (target.hp <= 0) {
        this.showPlainMessage(['しんでいる なかまには きかない！']);
        return;
      }
      owner.inventory.splice(itemIndex, 1);
      // 毒消し/マヒ治療系は通常の回復とは別の専用音(status_cure)を鳴らす
      // (index.html 16032〜16039行付近)。
      if (item.effect === 'cure_poison') {
        AudioManager.playSe(this, 'status_cure');
        target.isPoisoned = false;
        this.showPlainMessage([`${target.name}の どくが きえた！`]);
      } else if (item.effect === 'cure_paralyze') {
        AudioManager.playSe(this, 'status_cure');
        target.tmpSleep = 0;
        this.showPlainMessage([`${target.name}の マヒが なおった！`]);
      } else if (item.effect === 'mp_recovery') {
        AudioManager.playSe(this, 'heal');
        const mv = item.value ?? 15;
        target.mp = Math.min(target.maxMp, target.mp + mv);
        this.showPlainMessage([`${target.name}の MPが ${mv} かいふくした！`]);
      } else {
        AudioManager.playSe(this, 'heal');
        const hv = item.value ?? 30;
        target.hp = Math.min(target.maxHp, target.hp + hv);
        this.showPlainMessage([`${target.name}の HPが かいふくした！`]);
      }
    });
  }

  // ── つよさ ────────────────────────────────────────────────────
  private openStatusView(): void {
    const state = GameState.instance;
    this.openListMenu([...state.party.map((m) => m.name), 'やめる'], (idx) => {
      if (idx >= state.party.length) return;
      const m = state.party[idx];
      const nextReq = reqExpForLevel(m.level + 1);
      const eq = (id: string | null) => (id ? ITEMS[id]?.name ?? '？' : 'なし');
      const lines = [
        `${m.name}(${m.job}) Lv${m.level}`,
        `HP ${m.hp}/${m.maxHp}　MP ${m.mp}/${m.maxMp}`,
        `こうげき力 ${effectiveAtk(m)}　しゅびりょく ${effectiveDef(m)}　すばやさ ${m.spd}`,
        `つぎのレベルまで ${Math.max(0, nextReq - m.exp)}`,
        `武器:${eq(m.equipment.weapon)} 防具:${eq(m.equipment.armor)}`,
        `盾:${eq(m.equipment.shield)} 兜:${eq(m.equipment.helmet)} 装飾品:${eq(m.equipment.accessory)}`,
      ];
      this.showPlainMessage([lines.join('\n')], () => this.openStatusView());
    });
  }

  // ── 装備メニュー ──────────────────────────────────────────────
  // 旧版の「もちもの→そうび」フロー(キャラ選択→アイテム選択→そうび実行、
  // canEquip()による職業別の装備可否判定込み)を移植したもの。旧版はショップ内
  // だけでなくフィールド上の「もちもの」コマンドからも開けたため、v3では
  // フィールド上のメインメニュー(M)の「そうび」からいつでも開けるようにしている。
  private equipMenuOpen = false;
  private equipStage: 'member' | 'item' = 'member';
  private equipMemberIndex = 0;
  private equipItemIndex = 0;
  private equipTexts: Phaser.GameObjects.Text[] = [];
  private equipResultBox?: Phaser.GameObjects.Container;

  private toggleEquipMenu(): void {
    if (this.equipMenuOpen) {
      this.closeEquipMenu();
      return;
    }
    if (this.messageBox || this.inShop || this.isMoving || this.listMenuOpen) return;
    this.equipMenuOpen = true;
    this.equipStage = 'member';
    this.equipMemberIndex = 0;
    AudioManager.playSe(this, 'decision');
    this.renderEquipMenu();
  }

  private get equipMemberList(): PartyMember[] {
    return GameState.instance.party;
  }

  private renderEquipMenu(): void {
    this.equipTexts.forEach((t) => t.destroy());
    const { height } = this.scale;
    const labels =
      this.equipStage === 'member'
        ? [...this.equipMemberList.map((m) => `${m.name} (Lv${m.level})`), 'とじる']
        : [...this.currentEquipItems().map(({ item }) => `${item.name}`), 'もどる'];
    const cursor = this.equipStage === 'member' ? this.equipMemberIndex : this.equipItemIndex;
    const title = this.equipStage === 'member' ? 'だれの そうびを かえますか？' : `${this.equipMemberList[this.equipMemberIndex].name}の もちもの`;
    const baseY = height - 24 - labels.length * 18 - 20;
    this.equipTexts = [
      this.add.text(24, baseY - 20, title, { fontSize: '12px', color: '#a0c0ff' }).setScrollFactor(0),
      ...labels.map((label, i) =>
        this.add
          .text(24, baseY + i * 18, (i === cursor ? '▶ ' : '　') + label, {
            fontSize: '13px',
            color: i === cursor ? '#ffe080' : '#ffffff',
          })
          .setScrollFactor(0)
      ),
    ];
  }

  // 装備可能種別のみ一覧に出す(道具等は「そうび」対象外のため除外)。
  private currentEquipItems(): { itemIndex: number; item: ItemDef }[] {
    const member = this.equipMemberList[this.equipMemberIndex];
    const equipTypes = new Set(['weapon', 'armor', 'shield', 'helmet', 'accessory']);
    return member.inventory
      .map((id, itemIndex) => ({ itemIndex, item: ITEMS[id] }))
      .filter((e): e is { itemIndex: number; item: ItemDef } => !!e.item && equipTypes.has(e.item.type));
  }

  private moveEquipCursor(delta: number): void {
    if (this.equipResultBox) return;
    if (this.equipStage === 'member') {
      const n = this.equipMemberList.length + 1;
      this.equipMemberIndex = (this.equipMemberIndex + delta + n) % n;
    } else {
      const n = this.currentEquipItems().length + 1;
      this.equipItemIndex = (this.equipItemIndex + delta + n) % n;
    }
    this.renderEquipMenu();
    AudioManager.playSe(this, 'cursor');
  }

  private confirmEquipMenu(): void {
    if (this.equipResultBox) {
      this.equipResultBox.destroy(true);
      this.equipResultBox = undefined;
      this.renderEquipMenu();
      return;
    }
    AudioManager.playSe(this, 'decision');

    if (this.equipStage === 'member') {
      if (this.equipMemberIndex >= this.equipMemberList.length) {
        this.closeEquipMenu();
        return;
      }
      this.equipStage = 'item';
      this.equipItemIndex = 0;
      this.renderEquipMenu();
      return;
    }

    const items = this.currentEquipItems();
    if (this.equipItemIndex >= items.length) {
      this.equipStage = 'member';
      this.renderEquipMenu();
      return;
    }
    const member = this.equipMemberList[this.equipMemberIndex];
    const { itemIndex } = items[this.equipItemIndex];
    const result = equipItem(member, itemIndex);
    this.showEquipResult(result.message);
  }

  private showEquipResult(text: string): void {
    const { width, height } = this.scale;
    const bg = this.add.rectangle(width / 2, height - 55, width - 16, 90, 0x000000, 0.92).setStrokeStyle(2, 0xffffff);
    const t = this.add.text(24, height - 92, text, { fontSize: '12px', color: '#ffffff', lineSpacing: 4 });
    this.equipResultBox = this.add.container(0, 0, [bg, t]).setScrollFactor(0);
  }

  private closeEquipMenu(): void {
    this.equipMenuOpen = false;
    this.equipStage = 'member';
    this.equipTexts.forEach((t) => t.destroy());
    this.equipTexts = [];
    this.equipResultBox?.destroy(true);
    this.equipResultBox = undefined;
  }
}

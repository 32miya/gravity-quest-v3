import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { MapRegistry } from '../data/MapRegistry';
import { isSolidTile } from '../data/tileIds';
import { getAtlasFrameIndex, pickTileVariant, TILE_ATLAS_KEY, TILE_ATLAS_TILE_SIZE } from '../render/TileTextures';
import { MONSTERS } from '../data/monsters';
import type { FieldMapDef, TownNpc } from '../data/types';

const TILE_PX = 32;

interface FieldSceneInitData {
  mapId?: string;
  x?: number;
  y?: number;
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
  private player!: Phaser.GameObjects.Sprite;
  private isMoving = false;
  private messageBox?: Phaser.GameObjects.Container;
  private stepsSinceEncounter = 0;

  constructor() {
    super('Field');
  }

  init(data: FieldSceneInitData): void {
    const state = GameState.instance;
    if (data.mapId) state.currentMapId = data.mapId;
    if (typeof data.x === 'number') state.posX = data.x;
    if (typeof data.y === 'number') state.posY = data.y;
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

    this.drawMapTiles();
    this.drawNpcs();

    this.player = this.add.sprite(
      state.posX * TILE_PX + TILE_PX / 2,
      state.posY * TILE_PX + TILE_PX / 2,
      'player'
    );

    const mapPxW = this.map.widthTiles * TILE_PX;
    const mapPxH = this.map.heightTiles * TILE_PX;
    this.cameras.main.setBounds(0, 0, mapPxW, mapPxH);
    this.cameras.main.startFollow(this.player, true, 0.18, 0.18);

    this.add
      .text(8, 8, this.map.name, { fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa', padding: { x: 6, y: 3 } })
      .setScrollFactor(0);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      keyboard.on('keydown-UP', () => this.tryMove(0, -1));
      keyboard.on('keydown-DOWN', () => this.tryMove(0, 1));
      keyboard.on('keydown-LEFT', () => this.tryMove(-1, 0));
      keyboard.on('keydown-RIGHT', () => this.tryMove(1, 0));
      keyboard.on('keydown-ENTER', () => this.interact());
      keyboard.on('keydown-SPACE', () => this.interact());
    }
  }

  // 旧版のdrawProceduralTile()から移植したタイルチップを、1枚のTilemapLayerとして描画する。
  // (以前はマス数分のImage GameObjectを個別生成しており、町72x56=4032マス等の
  // 大きな実マップで顕著な描画/更新コストになっていた。Tilemapなら
  // GameObject1個で済み、画面外のカリングもPhaser側に任せられる)
  private drawMapTiles(): void {
    const w = this.map.widthTiles;
    const h = this.map.heightTiles;
    const data: number[][] = [];
    for (let y = 0; y < h; y++) {
      const row: number[] = [];
      for (let x = 0; x < w; x++) {
        row.push(getAtlasFrameIndex(this.map.tiles[y][x], pickTileVariant(x, y)));
      }
      data.push(row);
    }
    const tilemap = this.make.tilemap({ data, tileWidth: TILE_ATLAS_TILE_SIZE, tileHeight: TILE_ATLAS_TILE_SIZE });
    const tileset = tilemap.addTilesetImage('chips', TILE_ATLAS_KEY, TILE_ATLAS_TILE_SIZE, TILE_ATLAS_TILE_SIZE);
    if (tileset) tilemap.createLayer(0, tileset, 0, 0);
  }

  // NPCのidから見た目のテクスチャキーを決める。
  // 旧版はnpc.idの部分文字列マッチによる巨大なディスパッチ(drawAnimatedNpcSprite等)で
  // 種別ごとの実素材を出し分けていたが、ここではよく使われる主要な種別のみを
  // 本物のローカル素材にマッピングし、残りは宝箱/装飾/汎用NPCの簡易マーカーで代用する。
  private npcTextureKey(npc: TownNpc): string {
    const id = npc.id.toLowerCase();
    if (this.textures.exists(npc.id)) return npc.id; // npc_elder/npc_guard等、id自体がキーと一致
    if (id.includes('chest')) return 'obj_chest';
    if (
      id.startsWith('deco_') ||
      id.startsWith('obj_deco_') ||
      id === 'obj_counter' ||
      id === 'obj_bed' ||
      id.startsWith('obj_bookshelf')
    ) {
      return 'obj_deco';
    }
    if (id.includes('king')) return 'npc_king';
    if (id.includes('guard') || id.includes('soldier')) return 'npc_guard';
    if (id.includes('elder')) return 'npc_elder';
    if (id.includes('priest') || id.includes('sage')) return 'npc_elder';
    if (id.includes('merchant') || id.includes('shop')) return 'npc_merchant';
    if (id.includes('inn')) return 'npc_innkeeper';
    if (id.includes('child')) return 'npc_child';
    if (id.includes('woman')) return 'npc_woman';
    if (id.includes('man')) return 'npc_man';
    return 'npc_town';
  }

  private drawNpcs(): void {
    this.map.npcs.forEach((npc) => {
      const sprite = this.add.sprite(
        npc.tileX * TILE_PX + TILE_PX / 2,
        npc.tileY * TILE_PX + TILE_PX / 2,
        this.npcTextureKey(npc)
      );
      const scale = (TILE_PX * 0.9) / sprite.height;
      sprite.setScale(scale);
      sprite.setData('npc', npc);
    });
  }

  private isSolid(x: number, y: number): boolean {
    return isSolidTile(this.map.tiles[y][x], this.map.id);
  }

  private findExit(x: number, y: number) {
    return this.map.exits.find((e) => e.tileX === x && e.tileY === y);
  }

  private tryMove(dx: number, dy: number): void {
    if (this.isMoving || this.messageBox) return;
    const state = GameState.instance;
    const nx = state.posX + dx;
    const ny = state.posY + dy;
    if (nx < 0 || ny < 0 || nx >= this.map.widthTiles || ny >= this.map.heightTiles) return;
    if (this.isSolid(nx, ny)) return;
    if (this.map.npcs.some((n) => n.tileX === nx && n.tileY === ny)) return;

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

        const exit = this.findExit(nx, ny);
        if (exit) {
          this.scene.start('Field', { mapId: exit.toMap, x: exit.toX, y: exit.toY });
          return;
        }
        this.checkEncounter();
      },
    });
  }

  private checkEncounter(): void {
    // 旧版はconvertMapData()で「安全なマップ(町/村/市場/城/祠等)」はencounters=[]、
    // それ以外(フィールド/ダンジョン等)はモンスタープールを持たせていた。
    // ここではタイル種別ではなく、そのマップ自体が「非安全(エンカウントあり)」かで判定する。
    const pool = this.map.encounterMonsterIds.filter((id) => MONSTERS[id]);
    if (pool.length === 0) return;
    this.stepsSinceEncounter++;
    if (this.stepsSinceEncounter >= 3 && Math.random() < 0.5) {
      this.stepsSinceEncounter = 0;
      const monsterId = pool[Math.floor(Math.random() * pool.length)];
      this.scene.start('Battle', { monsterId });
    }
  }

  private interact(): void {
    if (this.messageBox) {
      this.closeMessage();
      return;
    }
    const state = GameState.instance;
    // プレイヤーの向いている方向は今は考慮せず、隣接4マスのNPCを探す簡易実装
    const target = this.map.npcs.find(
      (n) => Math.abs(n.tileX - state.posX) + Math.abs(n.tileY - state.posY) === 1
    );
    if (target) this.showMessage(target);
  }

  private showMessage(npc: TownNpc): void {
    const { width, height } = this.scale;
    const boxHeight = 70;
    const bg = this.add
      .rectangle(width / 2, height - boxHeight / 2 - 8, width - 16, boxHeight, 0x000000, 0.85)
      .setStrokeStyle(2, 0xffffff);
    const text = this.add.text(24, height - boxHeight - 8 + 10, `【${npc.name}】\n${npc.message}`, {
      fontSize: '13px',
      color: '#ffffff',
      lineSpacing: 4,
    });
    this.messageBox = this.add.container(0, 0, [bg, text]).setScrollFactor(0);
  }

  private closeMessage(): void {
    this.messageBox?.destroy(true);
    this.messageBox = undefined;
  }
}

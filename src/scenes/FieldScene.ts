import Phaser from 'phaser';
import { GameState } from '../state/GameState';
import { TOWN_ENISHIA } from '../data/maps';
import type { FieldMapDef, TownNpc } from '../data/types';

const TILE = 32;

// 旧版のdrawMap()は「移動先へ即座にpartyData.pos.x/yを書き換え、
// 描画は瞬間移動したものをそのまま表示する」設計で、これが
// カクカクした見た目の一因になっていた。
// ここではPhaserのTweenで見た目上の移動を滑らかに補間しつつ、
// ロジック上の現在地(GameState)は移動完了時にのみ確定させる。
export class FieldScene extends Phaser.Scene {
  private map!: FieldMapDef;
  private player!: Phaser.GameObjects.Sprite;
  private isMoving = false;
  private messageBox?: Phaser.GameObjects.Container;
  private stepsSinceEncounter = 0;

  constructor() {
    super('Field');
  }

  create(): void {
    const state = GameState.instance;
    this.map = TOWN_ENISHIA; // 縦切りプロトタイプでは町1つのみ対応

    this.drawMapTiles();
    this.drawNpcs();

    this.player = this.add.sprite(
      state.posX * TILE + TILE / 2,
      state.posY * TILE + TILE / 2,
      'player'
    );

    this.add.text(8, 8, this.map.name, { fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa', padding: { x: 6, y: 3 } });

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

  private drawMapTiles(): void {
    for (let y = 0; y < this.map.heightTiles; y++) {
      for (let x = 0; x < this.map.widthTiles; x++) {
        const solid = this.map.collision[y][x] === 1;
        const key = solid ? (this.isBuildingTile(x, y) ? 'tile_building' : 'tile_wall') : 'tile_floor';
        this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, key);
      }
    }
  }

  private isBuildingTile(x: number, y: number): boolean {
    // このプロトタイプでは中央付近の壁ブロックを「建物」として色分けする簡易判定
    return x >= 5 && x <= 6 && y >= 3 && y <= 4;
  }

  private drawNpcs(): void {
    this.map.npcs.forEach((npc) => {
      const sprite = this.add.sprite(npc.tileX * TILE + TILE / 2, npc.tileY * TILE + TILE / 2, 'npc');
      sprite.setData('npc', npc);
    });
  }

  private tryMove(dx: number, dy: number): void {
    if (this.isMoving || this.messageBox) return;
    const state = GameState.instance;
    const nx = state.posX + dx;
    const ny = state.posY + dy;
    if (nx < 0 || ny < 0 || nx >= this.map.widthTiles || ny >= this.map.heightTiles) return;
    if (this.map.collision[ny][nx] === 1) return;
    if (this.map.npcs.some((n) => n.tileX === nx && n.tileY === ny)) return;

    this.isMoving = true;
    this.tweens.add({
      targets: this.player,
      x: nx * TILE + TILE / 2,
      y: ny * TILE + TILE / 2,
      duration: 140,
      ease: 'Linear',
      onComplete: () => {
        state.posX = nx;
        state.posY = ny;
        this.isMoving = false;
        this.checkEncounter(nx);
      },
    });
  }

  private checkEncounter(x: number): void {
    // 町の右半分を「魔物ゾーン」とし、一定歩数ごとに一定確率で遭遇させる
    if (x < this.map.widthTiles / 2) return;
    this.stepsSinceEncounter++;
    if (this.stepsSinceEncounter >= 3 && Math.random() < 0.5) {
      this.stepsSinceEncounter = 0;
      this.scene.start('Battle', { monsterId: this.map.encounterMonsterIds[0] });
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
    const bg = this.add.rectangle(width / 2, height - boxHeight / 2 - 8, width - 16, boxHeight, 0x000000, 0.85)
      .setStrokeStyle(2, 0xffffff);
    const text = this.add.text(24, height - boxHeight - 8 + 10, `【${npc.name}】\n${npc.message}`, {
      fontSize: '13px',
      color: '#ffffff',
      lineSpacing: 4,
    });
    this.messageBox = this.add.container(0, 0, [bg, text]);
  }

  private closeMessage(): void {
    this.messageBox?.destroy(true);
    this.messageBox = undefined;
  }
}

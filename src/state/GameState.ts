import type { PartyMember, GameFlags } from '../data/types';

// 旧版の巨大なグローバル変数群(partyData/state/currentMap等、index.html内で
// 56個以上トップレベルで宣言されていた)を1つのクラスにまとめ、
// どこからでも書き換えられる「暗黙のグローバル」ではなく、
// GameState.instance を経由した明示的なアクセスに統一する。
export class GameState {
  private static _instance: GameState | null = null;

  party: PartyMember[] = [];
  gold = 0;
  exp = 0;
  flags: GameFlags = {};
  currentMapId = '';
  posX = 0;
  posY = 0;

  static get instance(): GameState {
    if (!this._instance) this._instance = new GameState();
    return this._instance;
  }

  startNewGame(heroName: string): void {
    this.party = [
      { name: heroName || 'ゆうしゃ', job: '勇者', level: 1, hp: 20, maxHp: 20, mp: 5, maxMp: 5, atk: 6, def: 4 },
    ];
    this.gold = 50;
    this.exp = 0;
    this.flags = {};
    // 旧版のrespawnPosデフォルト(map_town_01の(10,18))と同じ初期位置。
    this.currentMapId = 'map_town_01';
    this.posX = 10;
    this.posY = 18;
  }
}

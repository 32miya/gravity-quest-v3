import { createStartingParty } from '../data/party';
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

  // 撃破済みボスNPCの記録。`${mapId}:${tileX},${tileY}`のキーで管理する
  // (旧版はpartyData.flags['def_'+map+'_'+key]=trueで永続化していたが、
  // v3はセーブ機能が未実装のため今はこのセッション内メモリのみ)。
  private defeatedNpcKeys = new Set<string>();

  static get instance(): GameState {
    if (!this._instance) this._instance = new GameState();
    return this._instance;
  }

  startNewGame(heroName: string): void {
    // 旧版のdata-party(4人パーティ: 勇者/戦士/僧侶/魔法使い、実装備・実呪文込み)
    // をそのまま移植。src/data/party.ts参照。
    this.party = createStartingParty(heroName);
    this.gold = 50;
    this.exp = 0;
    this.flags = {};
    this.defeatedNpcKeys = new Set();
    // 旧版のrespawnPosデフォルト(map_town_01の(10,18))と同じ初期位置。
    this.currentMapId = 'map_town_01';
    this.posX = 10;
    this.posY = 18;
  }

  markNpcDefeated(key: string): void {
    this.defeatedNpcKeys.add(key);
  }

  isNpcDefeated(key: string): boolean {
    return this.defeatedNpcKeys.has(key);
  }
}

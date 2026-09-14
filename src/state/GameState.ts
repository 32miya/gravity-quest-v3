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
  // 向いている方向(0=上,1=右,2=下,3=左)。旧版のpartyData.dirに対応。
  // フィールド上のパーティ隊列描画(先頭以外のメンバーが後をついてくる
  // 表示)の向き判定に使う(src/scenes/FieldScene.ts参照)。
  posDir = 2;

  // ルーラ(テレポート呪文)の目的地一覧。旧版のpartyData.flags.rura_destinationsを
  // 移植したもの。神父で「おいのり(セーブ)」した町が登録される。
  rulaDestinations: Record<string, { x: number; y: number; name: string }> = {};
  // レミト(ダンジョン脱出)の脱出先。直前にいたフィールドマップの位置を記録する
  // (旧版のpartyData.last_field_pos)。
  lastFieldPos: { mapId: string; x: number; y: number } | null = null;
  // キメラのつばさの帰還先。神父で「おいのり(セーブ)」した位置を記録する
  // (旧版のpartyData.last_save_pos)。
  lastSavePos: { mapId: string; x: number; y: number } | null = null;
  // トヘロ/トヘロスの水によるエンカウント抑制の残り歩数(旧版のtohero_steps)。
  toheroSteps = 0;
  // においぶくろ等によるエンカウント増加の残り歩数(旧版のencounter_up_steps)。
  encounterUpSteps = 0;

  // 撃破済みボスNPCの記録。`${mapId}:${tileX},${tileY}`のキーで管理する
  // (旧版はpartyData.flags['def_'+map+'_'+key]=trueで永続化していたが、
  // v3はセーブ機能が未実装のため今はこのセッション内メモリのみ)。
  private defeatedNpcKeys = new Set<string>();

  static get instance(): GameState {
    if (!this._instance) this._instance = new GameState();
    return this._instance;
  }

  startNewGame(names?: string[]): void {
    // 旧版のdata-party(4人パーティ: 勇者/戦士/僧侶/魔法使い、実装備・実呪文込み)
    // をそのまま移植。src/data/party.ts参照。
    this.party = createStartingParty(names);
    this.gold = 50;
    this.exp = 0;
    this.flags = {};
    this.defeatedNpcKeys = new Set();
    // 旧版のrespawnPosデフォルト(map_town_01の(10,18))と同じ初期位置。
    this.currentMapId = 'map_town_01';
    this.posX = 10;
    this.posY = 18;
    this.posDir = 2;
    // 旧版は初回起動時に城下町エニシアを常にルーラ目的地として登録していた。
    this.rulaDestinations = { map_town_01: { x: 10, y: 18, name: '城下町エニシア' } };
    this.lastFieldPos = null;
    this.lastSavePos = null;
    this.toheroSteps = 0;
    this.encounterUpSteps = 0;
  }

  markNpcDefeated(key: string): void {
    this.defeatedNpcKeys.add(key);
  }

  isNpcDefeated(key: string): boolean {
    return this.defeatedNpcKeys.has(key);
  }

  // 旧版のgetSQ/setSQ/isSQDone/advanceSQ/startSQをそのまま移植したもの。
  // サブストーリー(sq_01〜sq_15)の進行段階をflagsに数値で保存する
  // (99になった時点で完了とみなす)。src/data/substories.ts参照。
  getSQ(id: string): number {
    const v = this.flags[id];
    return typeof v === 'number' ? v : 0;
  }

  setSQ(id: string, level: number): void {
    this.flags[id] = level;
  }

  isSQDone(id: string): boolean {
    return this.getSQ(id) >= 99;
  }

  advanceSQ(id: string, toStep: number): void {
    if (this.getSQ(id) < toStep && !this.isSQDone(id)) this.setSQ(id, toStep);
  }

  startSQ(id: string): void {
    if (this.getSQ(id) === 0) this.setSQ(id, 1);
  }
}

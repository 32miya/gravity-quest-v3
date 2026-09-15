import { GameState } from '../state/GameState';
import type { GameFlags, PartyMember } from '../data/types';

// 旧版のpackSaveData()/unpackSaveData()は、64種のかなテーブル・職業テーブル・
// マップIDテーブル等を使った完全なビットパッキング(DQ2方式・119文字)だったが、
// v3の内部データ構造(PartyMember等)は旧版と一致しないためビット単位の互換性に
// 意味が無い。ここでは同じ「ふっかつのじゅもん」という体験(進行状況を短い
// テキストへ変換し、コピーして後で貼り戻せる)をv3のデータ構造にそのまま
// JSON+Base64で実装している。
interface SaveSnapshot {
  v: 1;
  party: PartyMember[];
  gold: number;
  exp: number;
  flags: GameFlags;
  currentMapId: string;
  posX: number;
  posY: number;
  rulaDestinations?: Record<string, { x: number; y: number; name: string }>;
  lastSavePos?: { mapId: string; x: number; y: number } | null;
}

function toBase64Url(json: string): string {
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  return decodeURIComponent(escape(atob(padded)));
}

export function encodeSave(): string {
  const state = GameState.instance;
  const snapshot: SaveSnapshot = {
    v: 1,
    party: state.party,
    gold: state.gold,
    exp: state.exp,
    flags: state.flags,
    currentMapId: state.currentMapId,
    posX: state.posX,
    posY: state.posY,
    rulaDestinations: state.rulaDestinations,
    lastSavePos: state.lastSavePos,
  };
  return toBase64Url(JSON.stringify(snapshot));
}

// 5文字ごとに区切って表示する(旧版の「5文字区切り」の見た目を踏襲)。
export function formatPassword(code: string): string {
  return code.replace(/(.{5})/g, '$1 ').trim();
}

function applySnapshotJson(json: string): boolean {
  const snapshot = JSON.parse(json) as SaveSnapshot;
  if (snapshot.v !== 1 || !Array.isArray(snapshot.party) || snapshot.party.length === 0) return false;
  const state = GameState.instance;
  state.party = snapshot.party;
  state.gold = snapshot.gold;
  state.exp = snapshot.exp;
  state.flags = snapshot.flags ?? {};
  state.currentMapId = snapshot.currentMapId || 'map_town_01';
  state.posX = snapshot.posX ?? 10;
  state.posY = snapshot.posY ?? 18;
  state.rulaDestinations = snapshot.rulaDestinations ?? state.rulaDestinations;
  state.lastSavePos = snapshot.lastSavePos ?? state.lastSavePos;
  return true;
}

export function tryApplyPassword(code: string): boolean {
  try {
    const cleaned = code.replace(/\s+/g, '');
    return applySnapshotJson(fromBase64Url(cleaned));
  } catch {
    return false;
  }
}

// 旧版の「ぼうけんのしょ」(神父で「おいのり」した際にlocalStorageへ自動記録され、
// タイトル画面の「ぼうけんのしょ」からブラウザを閉じるまで— 実際にはlocalStorageの
// 性質上、消去しない限りその後も—読み込める仕組み、index.html該当のeventPriest()/
// タイトルループ実装)を移植したもの。データ形式はencodeSave()と共通のJSONを
// そのまま(パスワード用のBase64化はせず)保存する。
const LOCAL_SAVE_KEY = 'gq_v3_adventure_book';

function buildSnapshotJson(): string {
  const state = GameState.instance;
  const snapshot: SaveSnapshot = {
    v: 1,
    party: state.party,
    gold: state.gold,
    exp: state.exp,
    flags: state.flags,
    currentMapId: state.currentMapId,
    posX: state.posX,
    posY: state.posY,
    rulaDestinations: state.rulaDestinations,
    lastSavePos: state.lastSavePos,
  };
  return JSON.stringify(snapshot);
}

export function saveAdventureBook(): void {
  try {
    localStorage.setItem(LOCAL_SAVE_KEY, buildSnapshotJson());
  } catch {
    /* プライベートブラウジング等でlocalStorageが使えない環境では無視 */
  }
}

export function hasAdventureBook(): boolean {
  try {
    return !!localStorage.getItem(LOCAL_SAVE_KEY);
  } catch {
    return false;
  }
}

export function loadAdventureBook(): boolean {
  try {
    const json = localStorage.getItem(LOCAL_SAVE_KEY);
    if (!json) return false;
    return applySnapshotJson(json);
  } catch {
    return false;
  }
}

export function deleteAdventureBook(): void {
  try {
    localStorage.removeItem(LOCAL_SAVE_KEY);
  } catch {
    /* 無視 */
  }
}

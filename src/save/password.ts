import { GameState } from '../state/GameState';
import type { GameSnapshot } from '../state/GameState';

// 旧版のpackSaveData()/unpackSaveData()は、64種のかなテーブル・職業テーブル・
// マップIDテーブル等を使った完全なビットパッキング(DQ2方式・119文字)だったが、
// v3の内部データ構造(PartyMember等)は旧版と一致しないためビット単位の互換性に
// 意味が無い。ここでは同じ「ふっかつのじゅもん」という体験(進行状況を短い
// テキストへ変換し、コピーして後で貼り戻せる)をv3のデータ構造にそのまま
// JSON+Base64で実装している。
//
// セーブ対象は GameState.serialize() に一元化されており、撃破済みNPC・
// プレイヤーの向き・直前フィールド位置・エンカウント抑制/増加の残り歩数まで
// 全て含まれる(2026-12-14、セーブデータ不完全の指摘に対応)。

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
  return toBase64Url(JSON.stringify(GameState.instance.serialize()));
}

// 5文字ごとに区切って表示する(旧版の「5文字区切り」の見た目を踏襲)。
export function formatPassword(code: string): string {
  return code.replace(/(.{5})/g, '$1 ').trim();
}

// ロード時のデータ検証: JSONとしてパースでき、必須のパーティ配列を持つことを確認。
// v1〜v3の既知のバージョンのみ受け付ける(deserializeが欠損フィールドを補完する)。
function applySnapshotJson(json: string): boolean {
  const snapshot = JSON.parse(json) as GameSnapshot;
  if (!snapshot || ![1, 2, 3].includes(snapshot.v)) return false;
  return GameState.instance.deserialize(snapshot);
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
const LOCAL_SAVE_KEY = 'gq_v4_adventure_book';

export function saveAdventureBook(): void {
  try {
    localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(GameState.instance.serialize()));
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

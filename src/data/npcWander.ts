// 旧版のinitNpcWander()/tickNpcWander()を移植したもの。町のNPCが
// 徘徊(ランダム/時計回り/反時計回り)する演出。店・神父・宿屋・ボス・
// ゲート・サブクエストNPC等は固定して動かさない。

// 固定NPC: 王様・宿屋・武器屋/道具屋・神父(ユーザー指定)に加え、同種の
// 「カウンター型」機能NPC(カジノ受付・転職担当・商人)と「イベントに関係
// あるNPC」(ボス・ゲート/結界・サブクエスト進行役・ストーリー分岐NPC等)
// のみ固定。それ以外の雰囲気づけ用NPC(衛兵・廷臣・長老・幽霊等)は徘徊
// させる。旧版index.html _isWanderingNpc()の2026-09-17改訂をそのまま移植。
const FIXED_NPC_PATTERNS = [
  'shop', 'priest', 'church', 'inn', 'king', 'casino', 'bunny', 'merchant',
  'boss', 'gate', 'exit_guard', 'class_change',
  'sub_smith', 'sub_richman', 'sub_mage', 'sub_rumor', 'sub_2ndloop', 'story_',
  'npc_maou', 'npc_tower', 'npc_sky', 'npc_port',
  'dharma_monk', 'shrine_priestess', 'dragon_spirit', 'pirate_sailor',
  'guard_01', 'sky_guard',
  'obj_chest', 'obj_', 'deco_',
];

export function isWanderingNpc(id: string): boolean {
  if (!id) return false;
  return !FIXED_NPC_PATTERNS.some((f) => id.includes(f));
}

export function isSafeMapForWander(mapId: string): boolean {
  if (!mapId) return false;
  return (
    mapId.includes('town') ||
    mapId.includes('village') ||
    mapId.includes('market') ||
    (mapId.includes('castle') && !mapId.includes('demon') && !mapId.includes('death'))
  );
}

export type WanderPattern = 'random' | 'cw' | 'ccw';

export interface WanderState {
  homeX: number;
  homeY: number;
  pattern: WanderPattern;
  dirIdx: number;
}

const WANDER_PATTERNS: WanderPattern[] = ['random', 'cw', 'ccw'];

export function randomWanderState(x: number, y: number): WanderState {
  return {
    homeX: x,
    homeY: y,
    pattern: WANDER_PATTERNS[Math.floor(Math.random() * WANDER_PATTERNS.length)],
    dirIdx: Math.floor(Math.random() * 4),
  };
}

// 時計回り(上→右→下→左)/反時計回り(上→左→下→右)の巡回順。
export const WANDER_CW: [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const WANDER_CCW: [number, number][] = [
  [0, -1],
  [-1, 0],
  [0, 1],
  [1, 0],
];
export const WANDER_DIRS: [number, number][] = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];

export const WANDER_RADIUS = 3;

// 旧版のinitNpcWander()/tickNpcWander()を移植したもの。町のNPCが
// 徘徊(ランダム/時計回り/反時計回り)する演出。店・神父・宿屋・ボス・
// ゲート・サブクエストNPC等は固定して動かさない。

// 固定NPC(店・教会・宿・ボス・ゲート・サブクエスト等)の判定に使う
// id部分文字列の除外リスト。旧版の_isWanderingNpc()をそのまま移植。
const FIXED_NPC_PATTERNS = [
  'shop', 'priest', 'church', 'inn', 'boss', 'gate', 'casino', 'bunny',
  'sub_smith', 'sub_richman', 'sub_mage', 'sub_rumor', 'sub_2ndloop', 'class_change',
  'npc_port', 'dharma_monk', 'shrine_priestess', 'dragon_spirit',
  'story_', 'pirate_sailor', 'guard_01', 'sky_guard',
  'obj_chest', 'npc_tower', 'npc_maou', 'npc_sky', 'king',
  'obj_', 'deco_', 'merchant',
  'castle_guard', 'castle_soldier', 'throne_guard', 'exit_guard',
  'advisor_hall', 'court_noble', 'town_elder', '2nd_survivor', '2nd_village_elder', '2nd_oracle', 'gramnia',
  'estoria_queen', 'estoria_knight', 'estoria_herald', 'estoria_sage', 'estoria_soldier',
  'deserta_oracle', 'deserta_soldier', 'zarmo_knight', 'zarmo_sorceress',
  'north_ghost', 'north_sage_ghost', 'north_castle_ghost',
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

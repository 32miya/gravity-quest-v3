// 旧版(index.html)のタイルID体系をそのまま踏襲する。
// 理由: 将来的に旧版の81枚のフィールドマップデータ(タイルIDの配列)を
// そのままコピーして移植できるようにするため、ここで独自の番号を
// 振り直さない。
export const TILE = {
  DESERT: 0,
  WALL: 1,
  COUNTER: 2,
  YELLOW: 3,
  WALL2: 4,
  WATER: 5,
  PURPLE_A: 6,
  PURPLE_B: 7,
  WARP: 8,
  CARPET: 9,
  STONE_FLOOR: 10,
  GRASS: 11,
  TALL_GRASS: 12,
  SAND: 13,
  STAIRS_DOWN: 21,
  STAIRS_UP: 22,
  WHIRLPOOL: 23,
  FOREST: 19,
  MOUNTAIN: 20,
  HIGH_MOUNTAIN: 25,
  LAVA: 26,
} as const;

// 旧版 index.html 内で繰り返し使われている「通行不可タイル」の集合
// (コメント: "solid tiles = {1,2,4,5,15,16,17,18,19,20,25}")
export const SOLID_TILE_IDS = new Set<number>([1, 2, 4, 5, 15, 16, 17, 18, 19, 20, 25]);

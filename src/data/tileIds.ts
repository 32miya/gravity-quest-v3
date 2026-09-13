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
  CASTLE_WALL: 15,
  PILLAR: 16,
  TREE: 17,
  FLOWER_BED: 18,
} as const;

// 旧版のhandleFieldInput()内 solidTiles 定義をそのまま踏襲。
// 通行判定はマップ種別によって異なる:
// - フィールド/大海原(map_field_*, map_ocean_*)では森(19)・山(20)は「通行可能な地形」
//   (高山25・溶岩26のみ不可)。
// - それ以外(町・城・ダンジョン等)では森・山も装飾的な壁として扱われ通行不可になる。
// 旧版はさらに船所持時に水(5)も通行可能にするが、v3はまだ船を実装していないため未対応。
const SOLID_ALWAYS = [1, 2, 4, 5, 15, 16, 17, 18, 25, 26];
const SOLID_NON_FIELD_EXTRA = [19, 20];

export function isFieldLikeMapId(mapId: string): boolean {
  return /^map_field_/.test(mapId) || /^map_ocean_/.test(mapId);
}

export function isSolidTile(tileId: number, mapId: string): boolean {
  if (SOLID_ALWAYS.includes(tileId)) return true;
  if (!isFieldLikeMapId(mapId) && SOLID_NON_FIELD_EXTRA.includes(tileId)) return true;
  return false;
}

// 後方互換用(フィールド以外を前提にした一律判定が必要な箇所向け)
export const SOLID_TILE_IDS = new Set<number>([...SOLID_ALWAYS, ...SOLID_NON_FIELD_EXTRA]);

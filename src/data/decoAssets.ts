// 旧版のdeco/フォルダ(index.html 11634〜11673行が読み込む実際のローカル画像、
// 175枚)をそのまま移植したもの。npc.id(例: "deco_stone_block")からファイル名
// (deco_を除いた残り、例: "stone_block")への対応は旧版と完全に同じ規則
// (`'deco/' + npc.id.slice(5) + '.png'`)。
export const DECO_ASSET_NAMES = [
  'banner_crest', 'banner_cross', 'banner_gold', 'banner_heraldic',
  'barrel', 'barrel_a', 'barrel_b', 'barrel_c', 'barrel_cart', 'barrel_small',
  'bed_blue', 'bed_royal', 'bell_arch', 'bell_tower',
  'bookshelf_a', 'bookshelf_b', 'brazier', 'bridge_wood',
  'bush_flower', 'bush_lg', 'bush_round', 'bush_sm', 'bush_tiny', 'bush_trimmed',
  'cabinet', 'cabinet_a', 'cabinet_b',
  'candelabra_3', 'candelabra_floor', 'candelabra_gold', 'candelabra_lg', 'candelabra_silver', 'candelabra_tbl',
  'candle_pair', 'candle_single', 'candle_small', 'candle_stand_a', 'candle_stand_b', 'candle_tall', 'candle_tiny', 'candle_wall',
  'cart_barrel', 'chair_wood', 'chest_closed', 'chest_open', 'clock_grand', 'clock_tower', 'coin_pile',
  // 旧版のexternalImages['decoCounterGQ'](index.html 1989行、店の受付/道具棚/
  // 食卓等どのobj_counterでも共通で使う木目カウンター画像)。175枚のdeco/フォルダ
  // には含まれないため、images/フォルダの実画像を'counter_wood_gq'として追加した。
  'counter_wood_gq',
  'crate_stack', 'crate_wood', 'desk_wood', 'desk_writing', 'dock_platform',
  'door_iron', 'door_iron_gate', 'door_ornate', 'door_wood', 'door_wood_a', 'door_wood_b', 'door_wood_c',
  'fence_iron', 'fence_wood', 'fence_wood_a', 'fence_wood_b', 'fireplace',
  'flower_bed_a', 'flower_bed_b', 'flower_bed_stone', 'flower_box_a', 'flower_box_b', 'flower_box_c',
  'flower_corner', 'flower_garlic', 'flower_pot_large', 'flower_pot_lg', 'flower_pot_small',
  'flower_small_a', 'flower_small_b', 'flower_wild_a', 'flower_wild_b', 'flower_wild_c', 'flower_wild_d',
  'fountain_large', 'gem_pile', 'gold_coins', 'gong', 'grate_floor', 'grate_iron',
  'lamp_ornate', 'lamp_post', 'lantern_hang', 'lantern_hang_a', 'lantern_hang_b', 'lantern_hang_c', 'lantern_wall',
  'mirror_frame', 'mirror_round', 'nightstand',
  'painting_land', 'painting_landscape', 'painting_port', 'painting_portrait',
  'pillar_stone', 'plant_indoor', 'plant_pot', 'plant_pot_sm', 'pond_lily', 'pond_small', 'pot_flower',
  'rock_pile', 'rug_blue', 'rug_gold', 'rug_red',
  'sack', 'sconce_a', 'sconce_b', 'shield_wall',
  'sign_animal', 'sign_board', 'sign_boot', 'sign_inn', 'sign_potion', 'sign_shield',
  'statue_angel', 'statue_bust', 'statue_cross', 'statue_knight', 'statue_lion', 'statue_woman',
  'stone_block', 'stone_block_a', 'stone_block_b', 'stone_pillar', 'stone_pillar2', 'stone_tile',
  'stool', 'stool_wood', 'stream_water', 'swords_cross',
  'table_cloth', 'table_dining', 'table_round', 'table_side',
  'torch_brazier', 'torch_fire', 'torch_stand', 'treasure_chest', 'treasure_open',
  'tree_oak_group', 'tree_oak_lg', 'tree_oak_sm', 'tree_pine_group', 'tree_pine_lg', 'tree_pine_md', 'tree_pine_sm', 'tree_round',
  'vase_decor', 'vase_small', 'vase_tall', 'vase_town',
  'wall_mirror', 'wall_shield', 'wall_swords', 'waterfall', 'waterfall_pool', 'waterfall_rock',
  'well_bucket', 'well_fountain', 'well_small', 'well_stone',
  'window_flower', 'window_iron', 'window_stained', 'window_stone', 'window_wood',
] as const;

// 旧版のnpc.scale判定(index.html 11637行): エディタ指定のscaleが無い場合、
// 石柱系のみ既定で2倍サイズになる。
const PILLAR_IDS = new Set(['deco_pillar_stone', 'deco_stone_pillar2']);

export function decoDisplayScale(npcId: string): number {
  return PILLAR_IDS.has(npcId) ? 2.0 : 1.0;
}

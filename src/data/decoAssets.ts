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

// 旧版のexternalImages['decoXxxGQ'](index.html 1960〜2000行付近、AI生成の専用
// 装飾画像。175枚のdeco/フォルダとは別に、個々のオブジェクト用に用意されて
// いた実素材)。旧版は`externalImages[key+'GQ'] || externalImages[key]`の順で
// GQ版を優先していたため、ここでも同じ実画像をそのまま移植する。
export const EXTRA_DECO_ASSET_NAMES = [
  'counter_wood_gq', // decoCounterGQ(道具棚/フロント/食卓等、obj_counter全般)
  'bookshelf_gq', // decoBookshelfGQ(obj_bookshelf/obj_deco_bookshelf)
  'bookshelf2_gq', // decoBookshelf2GQ(obj_bookshelf2)
  'banner_gq', // decoBanner(obj_deco_banner)
  'stone_lantern_gq', // decoStoneLantern(obj_deco_stone_lantern)
  'bones_gq', // decoBones(obj_deco_bones)
  'bed_gq', // decoBedGQ(obj_bed/obj_bed_inn)
  'weapon_rack_gq', // decoWeaponRack(obj_deco_weapon_rack)
  'armor_stand_gq', // decoArmorStand(obj_deco_armor_stand)
  'fireplace_gq', // decoFireplaceGQ(obj_deco_fireplace)
  'market_awning_red_gq', // decoMarketAwningRed(obj_deco_market_awning_red)
  'market_awning_blue_gq', // decoMarketAwningBlue(obj_deco_market_awning_blue)
  'flower_cart_gq', // decoFlowerCart(obj_deco_flower_cart)
  'crate_gq', // decoCrate(obj_deco_crate)
  'rune_circle_gq', // decoRuneCircle(obj_deco_rune_circle)
  'arcane_orb_gq', // decoArcaneOrb(obj_deco_arcane_orb)
  'gargoyle_gq', // decoGargoyleGQ(obj_deco_gargoyle)
  'stained_window_gq', // decoStainedWindowGQ(obj_deco_stained_window)
  // 旧版2026-09-17追加分(新規タイルシートの城内調度品11種、index.html
  // c3755b7)をそのまま移植。
  'bench', // decoBench(obj_deco_bench)
  'painting_a', // decoPaintingA(obj_deco_painting_a)
  'painting_b', // decoPaintingB(obj_deco_painting_b)
  'painting_c', // decoPaintingC(obj_deco_painting_c)
  'church_window', // decoChurchWindow(obj_deco_church_window)
  'magic_circle', // decoMagicCircle(obj_deco_magic_circle、通行可能な床装飾)
  'wardrobe_purple', // decoWardrobePurple(obj_deco_wardrobe_purple)
  'flower_vase_tall', // decoFlowerVaseTall(obj_deco_flower_vase_tall)
  'banquet_table', // decoBanquetTable(obj_deco_banquet_table)
  'chair_red', // decoChairRed(obj_deco_chair_red)
  'throne_chair_pair', // decoThroneChairPair(obj_deco_throne_chair_pair)
  // 実素材が既にpublic/assets/deco/に存在し読み込み済みだったにも関わらず、
  // FieldScene.DECO_REAL_IMAGEに未登録で手続き生成の簡易プレースホルダーに
  // フォールバックしていた宝箱・洞窟/ダンジョン装飾・フィールド地形装飾等を
  // 実際に描画されるよう配線(2026-09-18、ユーザー報告「簡易グラフィックに
  // なってしまっているところ」)。洞窟系はいただいた写真素材からの新規切り出し。
  'treasure_chest', // obj_chest全般(既存素材、未配線だった)
  'cave_skeleton', // obj_deco_cave_skeleton
  'ore_cart', // obj_deco_ore_cart
  'ore_cart_gem', // obj_deco_ore_cart_gem
  'coal_pile', // obj_deco_coal_pile
  'gravestone', // obj_deco_gravestone
  'jail_bars', // obj_deco_jail_bars
  'fruit_stall', // obj_deco_fruit_stall
  'sakura_tree', // obj_deco_sakura_tree
  'dresser', // obj_deco_dresser
  'camp_tent', // obj_deco_camp_tent
  'crystal_blue', // obj_deco_crystal_blue
  'crystal_torch', // obj_deco_crystal_torch
  'rowboat', // obj_deco_rowboat
  'food_cart', // obj_deco_food_cart
  'park_bench', // obj_deco_park_bench
  'forest_tree', // obj_deco_forest_tree
  'palm_grove', // obj_deco_palm_grove
  'pine_cluster', // obj_deco_pine_cluster
  'volcano_cone', // obj_deco_volcano_cone
  'ornate_floor', // obj_deco_ornate_floor(通行可能な床装飾)
  'cave_mushroom', // obj_deco_cave_mushroom
] as const;

// 通行可能な装飾(床の模様等、旧版index.html 12058行のPASSABLE相当)。
// 魔法陣・神秘的な床模様は他の家具/壁掛け装飾と違い上を歩けるようにする。
export const PASSABLE_DECO_IDS = new Set(['obj_deco_magic_circle', 'obj_deco_ornate_floor']);

// テクスチャキー別のタイル倍率。decoDisplayScale(texKey) で引く。
// キャラ高さ = TILE_PX * 1.35 = 43px 相当を基準に設定。
const DECO_SCALE_MAP: Record<string, number> = {
  // ── 特大 (3.0 tiles = 96px): 大型石像・柱 ──
  deco_statue_knight: 3.0, deco_statue_hero: 3.0, deco_statue_hero_b: 3.0,
  deco_statue_woman: 3.0, deco_statue_angel: 2.5, deco_statue_bust: 2.5,
  deco_statue_lion: 2.5, deco_pillar_stone: 3.0, deco_stone_pillar2: 3.0,
  deco_gargoyle_gq: 2.5, deco_stained_window_gq: 2.5,
  // ── 大 (2.5 tiles = 80px): 街灯・噴水・井戸・垂れ幕 ──
  deco_lamp_post: 2.5, deco_fountain_large: 2.5, deco_well_bucket: 2.5,
  deco_well_fountain: 2.5, deco_well_small: 2.5, deco_well_stone: 2.5,
  deco_banner_gq: 2.5, deco_stone_lantern_gq: 2.5,
  deco_cave_skeleton: 2.5, deco_crystal_torch: 2.0,
  // ── 中 (2.0 tiles = 64px): 本棚・タンス・ベッド・テーブル・炉 ──
  deco_bookshelf_gq: 2.0, deco_bookshelf2_gq: 2.0,
  deco_bookshelf_a: 2.0, deco_bookshelf_b: 2.0,
  deco_wardrobe_purple: 2.0, deco_fireplace_gq: 2.0,
  deco_bed_gq: 2.0, deco_bed_blue: 2.0, deco_bed_royal: 2.0,
  deco_banquet_table: 2.0, deco_counter_wood_gq: 2.0,
  deco_throne_chair_pair: 2.0, deco_painting_portrait: 2.0,
  deco_painting_a: 2.0, deco_painting_b: 2.0, deco_painting_c: 2.0,
  deco_church_window: 2.0, deco_dresser: 2.0,
  deco_gravestone: 2.0, deco_fence_iron: 2.0, deco_jail_bars: 2.0,
  deco_camp_tent: 2.0, deco_rowboat: 2.0,
  // ── 小 (1.5 tiles = 48px): 樽・花瓶・ベンチ・椅子・看板・鍋 ──
  deco_barrel_a: 1.5, deco_vase_tall: 1.5, deco_bench: 1.5,
  deco_chair_red: 1.5, deco_crate_gq: 1.5,
  deco_sign_inn: 1.5, deco_sign_board: 1.5, deco_sign_potion: 1.5,
  deco_sign_shield: 1.5, deco_sign_animal: 1.5, deco_sign_boot: 1.5,
  deco_flower_pot_large: 1.5, deco_bones_gq: 1.5,
  deco_weapon_rack_gq: 1.5, deco_armor_stand_gq: 1.5,
  deco_ore_cart: 1.5, deco_ore_cart_gem: 1.5, deco_coal_pile: 1.5,
  deco_rock_pile: 1.5, deco_magic_circle: 1.5,
  deco_rune_circle_gq: 1.5, deco_arcane_orb_gq: 1.5,
  // ── 極小 (1.0 tile = 32px): 花・ラグ・床装飾（通行可能な平面オブジェクト）──
  deco_flower_wild_a: 1.0, deco_flower_bed_a: 1.0, deco_flower_bed_b: 1.0,
  deco_flower_bed_stone: 1.0, deco_flower_vase_tall: 1.2,
  deco_rug_red: 1.0, deco_rug_blue: 1.0, deco_ornate_floor: 1.0,
  deco_magic_circle_gq: 1.0, deco_food_cart: 1.5,
  deco_market_awning_red_gq: 1.5, deco_market_awning_blue_gq: 1.5,
  deco_fruit_stall: 1.5, deco_flower_cart_gq: 1.5,
  // ── 自然 (1.5-2.5): 木・岩・植物 ──
  deco_sakura_tree: 2.5, deco_forest_tree: 2.5, deco_palm_grove: 2.5,
  deco_pine_cluster: 2.5, deco_volcano_cone: 2.5,
  deco_cave_mushroom: 1.5, deco_crystal_blue: 2.0,
};

// 床貼り付け型（通行可能）は中央基準で描画するためここで識別する。
export const FLOOR_DECO_KEYS = new Set([
  'deco_rug_red', 'deco_rug_blue', 'deco_ornate_floor', 'deco_magic_circle',
]);

export function decoDisplayScale(texKey: string): number {
  return DECO_SCALE_MAP[texKey] ?? 2.0; // 未登録は 2 tiles をデフォルト
}

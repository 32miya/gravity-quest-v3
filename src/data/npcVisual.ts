import { FLOOR_DECO_KEYS } from './decoAssets';

// NPCのidから見た目(どのテクスチャ/方向別タイプで描画するか)を決める純粋ロジック。
// 元はFieldScene.resolveNpcVisual内に埋め込まれていたが、過去に何度もグラフィック
// 割り当てのバグ(店主が道具屋になる・家具が人物になる・石像が消える等)を修正して
// きた重要ロジックのため、純粋関数として切り出してテスト可能にした。
// Phaserのthis.textures.exists依存はhasTextureコールバックで注入する。

export type NpcVisual =
  | { type: string }
  | { key: string; tint?: number; scale?: number; person?: boolean; deco?: boolean };

// 旧版の_decoMap+個別画像割り当てが使う実素材との対応表。
// ここに無いidは手続き生成(DecoTextures.ts)やタイプ別描画にフォールバックする。
export const DECO_REAL_IMAGE: Record<string, string> = {
  obj_deco_flower_s: 'deco_flower_wild_a',
  obj_deco_flower_m: 'deco_flower_bed_a',
  obj_deco_flower_l: 'deco_flower_bed_stone',
  obj_deco_statue_woman: 'deco_statue_woman',
  obj_deco_statue_knight: 'deco_statue_knight',
  obj_deco_statue_angel: 'deco_statue_angel',
  obj_deco_statue_lion: 'deco_statue_lion',
  obj_deco_fountain_l: 'deco_fountain_large',
  obj_deco_fountain_s: 'deco_fountain_large',
  obj_deco_well: 'deco_well_bucket',
  obj_deco_barrel: 'deco_barrel_a',
  obj_deco_lamp_post: 'deco_lamp_post',
  obj_deco_sign_inn: 'deco_sign_inn',
  obj_deco_sign_shop: 'deco_sign_board',
  obj_deco_sign_potion: 'deco_sign_potion',
  obj_deco_sign_shield: 'deco_sign_shield',
  obj_deco_vase: 'deco_vase_tall',
  obj_deco_rug_red: 'deco_rug_red',
  obj_deco_rug_blue: 'deco_rug_blue',
  obj_deco_bones: 'deco_bones_gq',
  obj_deco_stone_lantern: 'deco_stone_lantern_gq',
  obj_deco_banner: 'deco_banner_gq',
  obj_deco_market_awning_red: 'deco_market_awning_red_gq',
  obj_deco_market_awning_blue: 'deco_market_awning_blue_gq',
  obj_deco_flower_cart: 'deco_flower_cart_gq',
  obj_deco_crate: 'deco_crate_gq',
  obj_deco_weapon_rack: 'deco_weapon_rack_gq',
  obj_deco_armor_stand: 'deco_armor_stand_gq',
  obj_deco_fireplace: 'deco_fireplace_gq',
  obj_deco_rune_circle: 'deco_rune_circle_gq',
  obj_deco_arcane_orb: 'deco_arcane_orb_gq',
  obj_deco_gargoyle: 'deco_gargoyle_gq',
  obj_deco_stained_window: 'deco_stained_window_gq',
  obj_deco_bookshelf: 'deco_bookshelf_gq',
  obj_bookshelf: 'deco_bookshelf_gq',
  obj_bookshelf2: 'deco_bookshelf2_gq',
  obj_bed: 'deco_bed_gq',
  obj_bed_inn: 'deco_bed_gq',
  obj_herb_pot: 'deco_flower_pot_large',
  obj_counter: 'deco_counter_wood_gq',
  obj_parents_relic: 'deco_painting_portrait',
  // 旧版2026-09-17追加分(新規タイルシートの城内調度品11種)。
  obj_deco_bench: 'deco_bench',
  obj_deco_painting_a: 'deco_painting_a',
  obj_deco_painting_b: 'deco_painting_b',
  obj_deco_painting_c: 'deco_painting_c',
  obj_deco_church_window: 'deco_church_window',
  obj_deco_magic_circle: 'deco_magic_circle',
  obj_deco_wardrobe_purple: 'deco_wardrobe_purple',
  obj_deco_flower_vase_tall: 'deco_flower_vase_tall',
  obj_deco_banquet_table: 'deco_banquet_table',
  obj_deco_chair_red: 'deco_chair_red',
  obj_deco_throne_chair_pair: 'deco_throne_chair_pair',
  // 実素材が読み込み済みなのに配線されていなかった分(2026-09-18)。
  obj_deco_rock_pile: 'deco_rock_pile',
  obj_deco_iron_fence: 'deco_fence_iron',
  obj_fountain: 'deco_fountain_large',
  obj_fountain_large: 'deco_fountain_large',
  obj_statue: 'deco_statue_bust',
  obj_deco_cave_skeleton: 'deco_cave_skeleton',
  obj_deco_ore_cart: 'deco_ore_cart',
  obj_deco_ore_cart_gem: 'deco_ore_cart_gem',
  obj_deco_coal_pile: 'deco_coal_pile',
  obj_deco_gravestone: 'deco_gravestone',
  obj_deco_jail_bars: 'deco_jail_bars',
  obj_deco_fruit_stall: 'deco_fruit_stall',
  obj_deco_sakura_tree: 'deco_sakura_tree',
  obj_deco_dresser: 'deco_dresser',
  obj_deco_camp_tent: 'deco_camp_tent',
  obj_deco_crystal_blue: 'deco_crystal_blue',
  obj_deco_crystal_torch: 'deco_crystal_torch',
  obj_deco_rowboat: 'deco_rowboat',
  obj_deco_food_cart: 'deco_food_cart',
  obj_deco_park_bench: 'deco_park_bench',
  obj_deco_forest_tree: 'deco_forest_tree',
  obj_deco_palm_grove: 'deco_palm_grove',
  obj_deco_pine_cluster: 'deco_pine_cluster',
  obj_deco_volcano_cone: 'deco_volcano_cone',
  obj_deco_ornate_floor: 'deco_ornate_floor',
  obj_deco_cave_mushroom: 'deco_cave_mushroom',
};

// NPCのidから見た目を決める。hasTextureは「そのidと同名のテクスチャが
// 読み込み済みか」を返すコールバック(FieldSceneではthis.textures.exists)。
export function resolveNpcVisual(npcId: string, hasTexture: (key: string) => boolean): NpcVisual {
  const id = npcId.toLowerCase();
  // DECO_REAL_IMAGEにあるものは実素材を最優先(deco:trueで下端基準描画、
  // ただし床貼り付け型のラグ/魔法陣は除く)。
  const realKey = DECO_REAL_IMAGE[id];
  if (realKey) return { key: realKey, deco: !FLOOR_DECO_KEYS.has(realKey) };
  if (hasTexture(npcId)) return { key: npcId }; // npc_elder/npc_guard等、id自体がキー
  // 採取可能アイテム(種/断章)は宝箱グラフィック。
  if (id.startsWith('obj_seed_') || id.startsWith('obj_tome_')) return { key: 'deco_treasure_chest' };
  // 大型装飾の当たり判定確保専用マーカー(何も描画しない)。
  if (id === 'obj_fill' || id === 'obj_statue_foot' || id === 'obj_flower_fill' || id === 'obj_fountain_fill' || id === 'obj_eden_entrance') {
    return { key: 'invisible' };
  }
  // 宝箱。
  if (id.includes('chest')) return { key: 'deco_treasure_chest' };
  if (id.startsWith('deco_') || id.startsWith('obj_deco_') || id.startsWith('obj_bookshelf')) {
    return { key: 'obj_deco' };
  }
  // 神父(方向別素材を持たない縦長の肖像画、person:trueで装飾縮小を回避)。
  if (id.includes('priest')) return { key: 'npc_priest', person: true };
  // 転職の神父(色相回転済みテクスチャ)。
  if (id === 'npc_class_change') return { key: 'npc_priest_classchange', person: true };
  if (id.includes('king')) return { type: 'king' };
  // archmage/spirit/hermit/oracle/ghost は神秘的な存在 → vetsage(sageより先)。
  if (id.includes('vetsage') || id.includes('vet_sage') || id.includes('archmage') || id.includes('spirit') || id.includes('hermit') || id.includes('oracle') || id.includes('ghost')) return { type: 'vetsage' };
  // 賢者/助言者。mage/monk/scholar も同系列。
  if (id.includes('advisor') || id.includes('sage') || id.includes('mage') || id.includes('monk') || id.includes('scholar')) return { type: 'sage' };
  if (id.includes('noble')) return { type: id.includes('_m') || id.endsWith('m') ? 'noble_m' : 'noble' };
  if (id.includes('maid')) return { type: id.includes('_b') || id.endsWith('b') ? 'maid_b' : 'maid' };
  // knight/captain/herald/warden も兵士・衛兵。
  if (id.includes('guard') || id.includes('soldier') || id.includes('veteran') || id.includes('knight') || id.includes('captain') || id.includes('herald') || id.includes('warden')) return { type: 'guard' };
  // guide は道案内の老人 → elder。
  if (id.includes('elder') || id.includes('guide')) return { type: 'elder' };
  // 武器屋/防具屋(語順逆のnpc_shop_weapon等も含む、item_shopより先に判定)。
  if (id.includes('weapon_shop') || id.includes('shop_weapon') || id.includes('shop_armor') || id.includes('armor_shop') || id === 'npc_strong_weapon_shop') {
    return { key: 'npc_weapon_shop', scale: 64 / 48, person: true };
  }
  // 道具屋。
  if (id.includes('item_shop') || id.includes('shop') || id === 'npc_border_shop') {
    return { key: 'npc_item_shop', person: true };
  }
  // smith/bazaar/market/stall/trader/peddler は商人系。
  if (id.includes('merchant') || id.includes('smith') || id.includes('bazaar') || id.includes('market') || id.includes('stall') || id.includes('trader') || id.includes('peddler')) return { type: 'merchant' };
  if (id.includes('inn')) return { key: 'npc_innkeeper2', person: true };
  if (id.includes('child')) return { type: 'child' };
  if (id.includes('woman') || id.includes('girl')) return { type: 'woman' };
  if (id.includes('man') || id.includes('sailor') || id.includes('fisher') || id.includes('diver')) return { type: 'man' };
  // 碑文・扉・障壁・マーカー等の非人物オブジェクト → 非表示。
  if (id.includes('inscription') || id.includes('_marker') || id.includes('_door') || id.includes('_gate') || id.includes('throne_distant') || id.includes('_barrier') || id.includes('_seal') || id.includes('_spring')) {
    return { key: 'invisible' };
  }
  return { type: 'town' };
}

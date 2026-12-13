import { ITEMS } from './items';
import type { ItemDef } from './types';

// 旧版の_GQ_RARE_CHEST_TABLEをそのまま移植。各隠しダンジョン固有の宝箱ID→
// そのダンジョンでしか手に入らないレアアイテムID(ショップに並ばないprice:0の
// 専用装備)の対応表。通常の抽選プールより先にこちらを優先する。
export const RARE_CHEST_TABLE: Record<string, string> = {
  obj_chest_ice_a: 'w25',
  obj_chest_ice_b: 'h07',
  obj_chest_ice_deep: 'h14',
  obj_chest_lava_a: 'w_fan_05',
  obj_chest_lava_b: 's15',
  obj_chest_lava_deep: 'a22',
  obj_chest_ancient_a: 'w_staff_14',
  obj_chest_ancient_b: 's16',
  obj_chest_east_a: 'w_staff_09',
  obj_chest_east_b: 'h13',
  obj_chest_shadow_a: 'w31',
  obj_chest_shadow_b: 'x08',
  obj_chest_ruin_a: 'w22',
  obj_chest_ruin_b: 'h10',
  obj_chest_sea_a: 'w12',
  obj_chest_sea_b: 'x06',
  obj_chest_dark_a: 'w14',
  obj_chest_dark_b: 'a23',
  obj_chest_crystal_a: 'w35',
  obj_chest_crystal_b: 'a20',
  obj_chest_abyss_a: 'w_spear_16',
  obj_chest_abyss_b: 'x10',
  obj_chest_magic_1f: 'w_spear_12',
  obj_chest_magic_2f: 's12',
  obj_chest_magic_2f_b: 'h15',
  obj_chest_magic_3f: 'x07',
  obj_chest_magic_3f_b: 'x11',
  obj_chest_darkspire_1f: 'w_grav_01',
  obj_chest_darkspire_2f: 'a_grav_01',
  obj_chest_darkspire_3f: 'h_grav_01',
  obj_chest_darkspire_3f_b: 's_grav_01',
};

// サブクエスト専用の特殊アイテム。旧版では通常の宝箱抽選プールから除外される。
const SQ_EXCLUDED_ITEM_IDS = new Set([
  'meteorite_fragment',
  'dragon_scale_red',
  'dragon_scale_blue',
  'dragon_scale_gold',
  'w_star_sword',
  'acc_star_bracelet',
  'a_sea_armor',
  'acc_sea_ring',
  'i_star_frag',
]);

export function isChestNpc(id: string): boolean {
  return id.includes('chest');
}

export interface ChestReward {
  itemId?: string;
  gold?: number;
}

// 宝箱IDに対して固定の報酬を返すテーブル。
// IDの意味をそのまま報酬に反映し、「開けたのに違うものが出た」問題を解消する。
export const FIXED_CHEST_TABLE: Record<string, ChestReward> = {
  obj_chest_gold_500:    { gold: 500 },
  obj_chest_seed_hp:     { itemId: 'i15' },   // たいりょくのたね
  obj_chest_seed_mp:     { itemId: 'i16' },   // まなのたね
  obj_chest_seed_speed:  { itemId: 'i13' },   // すばやさのたね
  obj_chest_seed_str:    { itemId: 'i12' },   // ちからのたね
  obj_chest_seed_def:    { itemId: 'i14' },   // まもりのたね
  obj_chest_seed_life:   { itemId: 'i17' },   // いのちのきのみ
  obj_chest_elixir:      { itemId: 'i05' },   // 世界樹の葉（全体最高の回復アイテム）
  obj_chest_rare_sword:  { itemId: 'w_star_sword' }, // 星砕きの剣
  obj_chest_star_frag:   { itemId: 'i_star_frag' },
  obj_chest_star_frag2:  { itemId: 'i_star_frag' },
  obj_chest_star_frag3:  { itemId: 'i_star_frag' },
  obj_chest_sea_armor:   { itemId: 'a_sea_armor' },     // 海竜の鎧
  obj_chest_sea_ring:    { itemId: 'acc_sea_ring' },    // 波濤の指輪
  obj_chest_pirate_a:    { gold: 2000 },
  obj_chest_pirate_b:    { itemId: 'acc_arc_grimoire' }, // アークの魔道書
  obj_chest_kagane_axe:  { itemId: 'w_kagane_axe' },   // 鉄嵐の斧
  obj_chest_king_gift_1: { itemId: 'w_arc_staff' },     // 大賢者アークの魔杖
  obj_chest_king_gift_2: { itemId: 'acc_star_bracelet' }, // 星降る腕輪
  obj_chest_king_gift_3: { itemId: 'x20' },             // 黄金のブローチ
  obj_chest_king_gift_4: { itemId: 'x19' },             // 知恵の書のペンダント
  obj_chest_king_gift_5: { gold: 10000 },
};

// 旧版のcheckAction()内、宝箱(obj_chest_*)を開けた際の抽選ロジックを移植。
// id に'weapon'を含む→武器(旧版の実装上、除外条件の都合でshieldも含む)、
// 'armor'を含む→防具/兜/装飾品、それ以外→道具から抽選する。
// 該当プールが空ならゴールド(50〜349G)を代わりに渡す。
export function resolveChestReward(npcId: string): ChestReward {
  // 1. 固定報酬テーブル（IDに意味が設定された宝箱）
  const fixed = FIXED_CHEST_TABLE[npcId];
  if (fixed) return fixed;

  // 2. ダンジョン固有のレア装備テーブル
  const rareId = RARE_CHEST_TABLE[npcId];
  if (rareId && ITEMS[rareId]) return { itemId: rareId };

  let pool: ItemDef[];
  if (npcId.includes('weapon')) {
    pool = Object.values(ITEMS).filter(
      (i) => i.type !== 'tool' && i.type !== 'armor' && i.type !== 'helmet' && i.type !== 'accessory' && i.price > 0 && !SQ_EXCLUDED_ITEM_IDS.has(i.id)
    );
  } else if (npcId.includes('armor')) {
    pool = Object.values(ITEMS).filter(
      (i) => (i.type === 'armor' || i.type === 'helmet' || i.type === 'accessory') && i.price > 0 && !SQ_EXCLUDED_ITEM_IDS.has(i.id)
    );
  } else {
    pool = Object.values(ITEMS).filter((i) => i.type === 'tool' && i.price > 0 && !SQ_EXCLUDED_ITEM_IDS.has(i.id));
  }

  if (pool.length > 0) {
    const item = pool[Math.floor(Math.random() * pool.length)];
    return { itemId: item.id };
  }
  return { gold: 50 + Math.floor(Math.random() * 300) };
}

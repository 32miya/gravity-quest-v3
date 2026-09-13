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

// 旧版のcheckAction()内、宝箱(obj_chest_*)を開けた際の抽選ロジックを移植。
// id に'weapon'を含む→武器(旧版の実装上、除外条件の都合でshieldも含む)、
// 'armor'を含む→防具/兜/装飾品、それ以外→道具から抽選する。
// 該当プールが空ならゴールド(50〜349G)を代わりに渡す。
export function resolveChestReward(npcId: string): ChestReward {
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

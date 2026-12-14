import { ITEMS } from './items';
import type { GameFlags, ItemDef } from './types';

// 旧版のeventWeaponShop()/eventShop()の品揃え選択ロジックを移植し、地域ごとの
// 特色(港町は水/海属性、雪国は氷耐性、砂漠は炎耐性、魔法都市は呪文補助、等)を
// 加えたもの。城下町エニシア(map_town_01/map_castle_01)はストーリー進行フラグ
// による段階的な価格上限解放、それ以外の地方の町は「所持金に応じた動的選択」に
// 加えて、その地域テーマに合う装備・アイテムを優先的に並べる。
const SQ_EXCL = new Set([
  'meteorite_fragment', 'dragon_scale_red', 'dragon_scale_blue', 'dragon_scale_gold',
  'w_star_sword', 'acc_star_bracelet', 'a_sea_armor', 'acc_sea_ring', 'i_star_frag',
]);

const ITEM_SHOP_STAPLES = ['i01', 'i02', 'i03', 'i05', 'i12', 'i13', 'i14', 'i15', 'i16', 'i17'];

// 地域テーマ: マップIDのキーワード → その地域で優先的に並ぶ装備のeffect/属性。
// 港町は水耐性、雪国は氷耐性、砂漠/火山は炎耐性、魔法都市は呪文補助。
interface RegionTheme {
  match: (mapId: string) => boolean;
  // 優先する装備のeffect名(武器屋の地域特色品)。
  equipEffects: string[];
  // 優先するアイテムID(道具屋の地域特産品)。
  itemIds: string[];
  label: string;
}

const REGION_THEMES: RegionTheme[] = [
  {
    label: '海・港',
    match: (m) => /port|coral|fishing|salmon|nord|harbor|sango/.test(m),
    equipEffects: ['water_resist', 'resist_ice'],
    itemIds: ['i08'], // トヘロスの水
  },
  {
    label: '雪・氷',
    match: (m) => /frost|snow|ice/.test(m),
    equipEffects: ['resist_ice'],
    itemIds: ['i06'], // まんげつそう(凍結・麻痺対策)
  },
  {
    label: '砂漠・火',
    match: (m) => /oasis|desert|deserta|lava|volcano/.test(m),
    equipEffects: ['resist_fire'],
    itemIds: ['i02'], // 毒消し草(砂漠の毒虫対策)
  },
  {
    label: '魔法都市',
    match: (m) => /estoria|rosalia|elfheim|magic/.test(m),
    equipEffects: ['spell_power_up', 'mp_regen', 'mp_cost_reduce'],
    itemIds: ['i03', 'i16'], // 魔法のせいすい・まなのたね
  },
];

function regionThemeFor(mapId: string): RegionTheme | null {
  return REGION_THEMES.find((t) => t.match(mapId)) ?? null;
}

function isMainTownOrCastle(mapId: string): boolean {
  return mapId.includes('town_01') || mapId.includes('castle_01');
}

export function getWeaponShopStock(npcId: string, mapId: string, flags: GameFlags, gold: number): ItemDef[] {
  const allEquip = Object.values(ITEMS)
    .filter((i) => i.price > 0 && !SQ_EXCL.has(i.id) && i.type !== 'tool')
    .sort((a, b) => a.price - b.price);

  let ids: string[];
  if (npcId === 'npc_strong_weapon_shop') {
    ids = allEquip.filter((i) => i.price >= 3000).map((i) => i.id).slice(-6);
  } else if (isMainTownOrCastle(mapId)) {
    let ceil = 500;
    if (flags.last_boss_defeated) ceil = Infinity;
    else if (flags.flag_2nd_maou_cleared) ceil = 20000;
    else if (flags.flag_mage_trial_cleared) ceil = 12000;
    else if (flags.flag_weapon_forged) ceil = 7000;
    else if (flags.flag_tower_cleared) ceil = 4000;
    else if (flags.flag_dungeon_cleared) ceil = 1500;
    ids = allEquip.filter((i) => i.price < ceil).map((i) => i.id).slice(-6);
  } else {
    const maxP = Math.max(200, gold * 1.5);
    let cands = allEquip.filter((i) => i.price <= maxP);
    if (cands.length === 0) cands = allEquip;
    // その地域のテーマに合う装備(買える価格帯)を先頭に優先配置する。
    const theme = regionThemeFor(mapId);
    const themed = theme
      ? cands.filter((i) => i.effect && theme.equipEffects.includes(i.effect)).map((i) => i.id)
      : [];
    const rest = cands.slice(-6).map((i) => i.id).filter((id) => !themed.includes(id));
    ids = [...themed.slice(0, 3), ...rest].slice(0, 6);
  }
  if (ids.length === 0) ids = allEquip.slice(0, 3).map((i) => i.id);
  return ids.map((id) => ITEMS[id]).filter((i): i is ItemDef => !!i);
}

export function getItemShopStock(mapId: string, flags: GameFlags, gold: number): ItemDef[] {
  const allTools = Object.values(ITEMS)
    .filter((i) => i.price > 0 && !SQ_EXCL.has(i.id) && i.type === 'tool')
    .sort((a, b) => a.price - b.price);

  let ids: string[];
  if (isMainTownOrCastle(mapId)) {
    let ceil = 250;
    if (flags.last_boss_defeated) ceil = Infinity;
    else if (flags.flag_2nd_maou_cleared) ceil = 5000;
    else if (flags.flag_mage_trial_cleared) ceil = 2000;
    else if (flags.flag_weapon_forged) ceil = 1000;
    else if (flags.flag_tower_cleared) ceil = 600;
    else if (flags.flag_dungeon_cleared) ceil = 350;
    const avail = allTools.filter((i) => i.price < ceil);
    const staples = avail.filter((i) => ITEM_SHOP_STAPLES.includes(i.id)).map((i) => i.id);
    const rotating = avail.filter((i) => !ITEM_SHOP_STAPLES.includes(i.id)).map((i) => i.id).slice(-5);
    ids = [...staples, ...rotating];
  } else {
    const maxP = Math.max(100, gold / 1.5);
    let cands = allTools.filter((i) => i.price <= maxP);
    if (cands.length === 0) cands = allTools;
    const staples = cands.filter((i) => ITEM_SHOP_STAPLES.includes(i.id)).map((i) => i.id);
    // その地域の特産アイテム(買える価格帯なら)を定番の次に並べる。
    const theme = regionThemeFor(mapId);
    const themed = theme
      ? cands.filter((i) => theme.itemIds.includes(i.id) && !staples.includes(i.id)).map((i) => i.id)
      : [];
    const rotating = cands
      .filter((i) => !ITEM_SHOP_STAPLES.includes(i.id) && !themed.includes(i.id))
      .map((i) => i.id)
      .slice(-5);
    ids = [...staples, ...themed, ...rotating];
  }
  if (ids.length === 0) ids = allTools.slice(0, 3).map((i) => i.id);
  return ids.map((id) => ITEMS[id]).filter((i): i is ItemDef => !!i);
}

export function isShopNpc(id: string, name: string): boolean {
  return (
    id.includes('weapon') ||
    id.includes('item') ||
    id.includes('bazaar') ||
    name.includes('武器屋') ||
    name.includes('道具屋') ||
    name.includes('防具屋')
  );
}

export function isWeaponShopNpc(id: string, name: string): boolean {
  return (
    id.includes('weapon') ||
    id.includes('bazaar') ||
    id.includes('market') ||
    id === 'npc_strong_weapon_shop' ||
    name.includes('武器屋') ||
    name.includes('防具屋')
  );
}

// 旧版のeventPriest()呼び出し判定(id/nameによる神父・教会NPCの検出)を移植。
export function isPriestNpc(id: string, name: string): boolean {
  return id.includes('priest') || id.includes('church') || name.includes('神父') || name.includes('神官');
}

// 旧版のeventInn()呼び出し判定(id/nameによる宿屋NPCの検出)を移植。
export function isInnNpc(id: string, name: string): boolean {
  return id.includes('inn') || name.includes('宿屋');
}

// 旧版のeventInn()内、マップIDのキーワードによる1泊あたりの料金テーブルをそのまま移植。
export function innPricePerPerson(mapId: string): number {
  if (
    mapId.includes('town_02') ||
    mapId.includes('village_02') ||
    mapId.includes('bazaar') ||
    mapId.includes('nord') ||
    mapId.includes('rosalia')
  )
    return 20;
  if (
    mapId.includes('town_03') ||
    mapId.includes('market_02') ||
    mapId.includes('desert') ||
    mapId.includes('mountain') ||
    mapId.includes('coral') ||
    mapId.includes('oasis') ||
    mapId.includes('elfheim')
  )
    return 30;
  if (mapId.includes('port') || mapId.includes('snow') || mapId.includes('frost') || mapId.includes('estoria_city')) return 40;
  if (mapId.includes('last') || mapId.includes('end') || mapId.includes('demon')) return 50;
  return 10;
}

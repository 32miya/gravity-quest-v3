import { ITEMS } from './items';
import type { GameFlags, ItemDef } from './types';

// 旧版のeventWeaponShop()/eventShop()の品揃え選択ロジックをそのまま移植。
// 実際にはマップIDごとに細かい価格帯の分岐があったが、v3ではストーリー進行
// フラグ(GameState.flags)がまだ実装されていないため、町下町エニシア
// (map_town_01/map_castle_01)向けの「フラグ未達成時のデフォルト価格帯」と、
// それ以外のマップ向けの「所持金に応じた動的選択」の2系統だけを移植している。
// 個別の町ごとの価格帯(ガルド村は中級品、フロストは最高級品、等)は
// 今回のスコープ外の今後の課題。
const SQ_EXCL = new Set([
  'meteorite_fragment', 'dragon_scale_red', 'dragon_scale_blue', 'dragon_scale_gold',
  'w_star_sword', 'acc_star_bracelet', 'a_sea_armor', 'acc_sea_ring', 'i_star_frag',
]);

const ITEM_SHOP_STAPLES = ['i01', 'i02', 'i03', 'i05', 'i12', 'i13', 'i14', 'i15', 'i16', 'i17'];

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
    ids = cands.slice(-6).map((i) => i.id);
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
    const rotating = cands.filter((i) => !ITEM_SHOP_STAPLES.includes(i.id)).map((i) => i.id).slice(-6);
    ids = [...staples, ...rotating];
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

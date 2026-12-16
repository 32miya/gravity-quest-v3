import { ITEMS } from '../data/items';
import { effectiveAtk, effectiveDef } from './stats';
import type { EquipmentSlots, ItemDef, PartyMember } from '../data/types';

// 旧版のcanEquip()をそのまま移植した職業別装備制限。武器種別/防具の重さ/
// 盾・兜の専用品判定を、名前の正規表現とidリストの両面から判定している。
// v3の初期パーティは4職(勇者/戦士/僧侶/魔法使い)のみだが、他7職の分岐も
// そのまま残してある(将来ダーマ神殿での転職に対応する際にそのまま使える)。
export function canEquip(member: PartyMember, item: ItemDef): boolean {
  const job = member.job || '';
  const type = item.type;
  const id = item.id || '';
  const name = item.name || '';

  if (job === 'ネコ') return true;
  if (type === 'accessory') return true;

  if (type === 'weapon') {
    const isSpear = id.startsWith('w_spear_') || /（槍）|ヤリ|スピア|ランス|さすまた|フォーク|ハルバード/.test(name);
    const isStaff = id.startsWith('w_staff_') || name.includes('（杖）') || ['w19', 'w25', 'w33', 'w36', 'w_2nd_06', 'w_2nd_07'].includes(id);
    const isClaw = /（爪）|ツメ|ピアス/.test(name) || ['w17', 'w30'].includes(id);
    const isWhip = /ムチ|（鞭）/.test(name) || ['w14', 'w32'].includes(id);
    const isAxe = /カナヅチ|かなづち|斧|鉄球/.test(name) || ['w13', 'w26', 'w27', 'w35'].includes(id);
    const isKnife = /ナイフ|（短剣）/.test(name) || id === 'w16';
    const isBow = /ボウ|（弓）/.test(name) || id === 'w08';
    const isClub = /（棒）|棒きれ|こんぼう/.test(name) || ['w01', 'w02'].includes(id);
    const isCard = /タロット|そろばん/.test(name) || ['w09', 'w22'].includes(id);
    const isFan = /（扇）/.test(name) || id.startsWith('w_fan_');

    if (isClub) return true;
    if (isSpear) return ['勇者', '戦士', '僧侶', 'パラディン'].includes(job);
    if (isStaff) return ['僧侶', '魔法使い', '賢者'].includes(job);
    if (isClaw) return ['パンダ', '忍者'].includes(job);
    if (isWhip) return ['踊り子', '魔法使い', '賢者'].includes(job);
    if (isAxe) return ['戦士', 'パラディン'].includes(job);
    if (isKnife) return ['忍者', '踊り子', '魔法使い', '賢者'].includes(job);
    if (isBow) return ['勇者', '戦士', '忍者'].includes(job);
    if (isCard) return ['勇者', '踊り子', '賢者'].includes(job);
    if (isFan) return ['踊り子', '賢者', '魔法使い'].includes(job);
    return ['勇者', '戦士', 'パラディン', 'サムライ', '忍者'].includes(job);
  }

  if (type === 'armor') {
    if (id === 'a05' || id === 'a_grav_01') return job === '勇者';
    if (id === 'a_2nd_01') return ['勇者', '戦士'].includes(job);
    if (id === 'a_2nd_02') return job === '戦士';
    if (id === 'a_2nd_03') return job === '僧侶';
    if (id === 'a_2nd_04') return job === '魔法使い';

    const isRobe =
      /法衣|ローブ|はごろも/.test(name) ||
      /服|ドレス|ビキニ|レオタード/.test(name) ||
      ['a01', 'a04', 'a07', 'a12', 'a17', 'a20', 'a22', 'a23', 'a24'].includes(id);
    const isHeavy =
      /ドラゴンメイル|あくまのよろい|厚手のよろい|刃のよろい|ミラーアーマー|メタルキング/.test(name) ||
      ['a03', 'a08', 'a09', 'a10', 'a15', 'a18', 'a19', 'a21', 'a26'].includes(id);

    if (isRobe) return ['魔法使い', '僧侶', '賢者', '踊り子', 'パンダ'].includes(job);
    if (isHeavy) return ['勇者', '戦士', 'パラディン'].includes(job);
    return !['魔法使い', '踊り子', 'パンダ'].includes(job);
  }

  if (type === 'shield') {
    if (['s03', 's15'].includes(id)) return job === '勇者';
    if (id === 's_grav_01') return ['勇者', 'パラディン'].includes(job);
    if (id === 's_2nd_01') return ['勇者', '戦士'].includes(job);
    if (id === 's_2nd_02') return job === '僧侶';
    if (id === 's_2nd_03') return ['魔法使い', '賢者'].includes(job);
    if (id === 's22') return ['魔法使い', '賢者'].includes(job);
    if (['魔法使い', '踊り子', 'パンダ'].includes(job)) return false;
    return true;
  }

  if (type === 'helmet') {
    if (id === 'h04') return job === '勇者';
    if (id === 'h_grav_01') return ['勇者', 'パラディン'].includes(job);
    if (id === 'h_2nd_01') return ['勇者', '戦士'].includes(job);
    if (id === 'h_2nd_02') return ['僧侶', '魔法使い', '賢者'].includes(job);
    const isHeavy = /かぶと|兜|てっかめん|グレートヘルム|メタルキング/.test(name) || ['h03', 'h05', 'h08', 'h12', 'h15'].includes(id);
    if (isHeavy) return ['勇者', '戦士', 'パラディン', 'サムライ'].includes(job);
    if (id === 'h11') return ['勇者', '戦士', '魔法使い', '賢者'].includes(job);
    return true;
  }

  return true;
}

// 転職後、変更後の職業が装備できなくなった装備品を外して所持品へ戻す。
// スロットは必ずnullにクリアし、所持品へは1回だけ戻す(複製しない)。
// 外した装備の名前リストを返す(転職確認画面/ログ表示に使う)。
// アクセサリは全職業が装備可能(canEquipが常にtrue)なので対象にならない。
export function unequipIncompatible(member: PartyMember): string[] {
  const slots: (keyof EquipmentSlots)[] = ['weapon', 'armor', 'shield', 'helmet', 'accessory'];
  const removed: string[] = [];
  for (const slot of slots) {
    const id = member.equipment[slot];
    if (!id) continue;
    const item = ITEMS[id];
    // データ上存在しないidは安全のためそのまま外して戻す。
    if (item && canEquip(member, item)) continue;
    member.equipment[slot] = null;
    member.inventory.push(id);
    removed.push(item?.name ?? id);
  }
  return removed;
}

export interface EquipResult {
  ok: boolean;
  message: string;
}

// 旧版の「そうび」実行部分をそのまま移植。装備種別のスロットへ入れ替え、
// 元の装備があれば所持品に戻す。効果は装備前後のこうげき力/しゅびりょくの
// 差分をメッセージに含める(すばやさ等の特殊効果は今回のスコープ外)。
export function equipItem(member: PartyMember, itemIndex: number): EquipResult {
  const itemId = member.inventory[itemIndex];
  const item = ITEMS[itemId];
  if (!item) return { ok: false, message: 'それは そうびできない！' };
  const slot = item.type as keyof EquipmentSlots;
  if (!['weapon', 'armor', 'shield', 'helmet', 'accessory'].includes(item.type)) {
    return { ok: false, message: 'それは そうびできない！' };
  }
  if (member.hp <= 0) return { ok: false, message: `${member.name}は しんでいる！` };
  if (!canEquip(member, item)) {
    return { ok: false, message: `${member.name}には そうびできない！\n${member.job}は この そうびひんを\nつかいこなせない。` };
  }

  const atkBefore = effectiveAtk(member);
  const defBefore = effectiveDef(member);
  const oldEquipId = member.equipment[slot];
  member.equipment[slot] = item.id;
  member.inventory.splice(itemIndex, 1);
  if (oldEquipId) member.inventory.push(oldEquipId);
  const atkAfter = effectiveAtk(member);
  const defAfter = effectiveDef(member);

  let msg = `${member.name}は ${item.name}を\nそうびした！`;
  if (atkAfter !== atkBefore) msg += `\nこうげき力　${atkBefore} → ${atkAfter}　(${atkAfter > atkBefore ? '+' : ''}${atkAfter - atkBefore})`;
  if (defAfter !== defBefore) msg += `\nしゅびりょく　${defBefore} → ${defAfter}　(${defAfter > defBefore ? '+' : ''}${defAfter - defBefore})`;
  return { ok: true, message: msg };
}

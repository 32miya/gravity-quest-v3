import type { ItemDef } from './types';

// 旧版のwindow.ITEM_DATABASE(全235件)を実機起動して取得したうち、
// 初期パーティ(data-party、後述のparty.ts参照)が実際に装備・所持している
// 10件のみを移植したもの。ショップでの売買や他の装備品はまだ未移植
// (別スコープの今後の課題)。
export const ITEMS: Record<string, ItemDef> = {
  "i01": { id: "i01", name: "やくそう（草）", type: "tool", price: 8, effect: "hp_recovery", value: 30, desc: "傷口に塗るとHPが30回復する。" },
  "w01": { id: "w01", name: "ひのきの棒きれ", type: "weapon", price: 10, power: 2, desc: "ただの棒。ないよりはマシ。" },
  "w02": { id: "w02", name: "こんぼう（棒）", type: "weapon", price: 30, power: 7, desc: "樫の木を削り出した武器。" },
  "w03": { id: "w03", name: "銅のつるぎ（剣）", type: "weapon", price: 100, power: 12, desc: "新米冒険者の定番装備。" },
  "w04": { id: "w04", name: "鉄のヤリ（槍）", type: "weapon", price: 350, power: 20, desc: "リーチが長く扱いやすい。" },
  "a01": { id: "a01", name: "布のふく", type: "armor", price: 30, power: 4, desc: "ただの服。防御力は低い。" },
  "a02": { id: "a02", name: "革のよろい", type: "armor", price: 150, power: 12, desc: "動物の皮をなめして作った鎧。" },
  "a03": { id: "a03", name: "鉄のよろい", type: "armor", price: 1200, power: 25, desc: "ずっしりと重いが守りは固い。" },
  "s01": { id: "s01", name: "皮のたて", type: "shield", price: 90, power: 4, desc: "" },
  "h01": { id: "h01", name: "皮のぼうし", type: "helmet", price: 65, power: 2, desc: "" },
};

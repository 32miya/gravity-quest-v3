import { ITEMS } from '../data/items';

// 通常戦闘のランダムアイテムドロップ。
// 勝利1回につきDROP_CHANCEの確率で1個ドロップし、どのアイテムになるかは
// 価格で重み付けした抽選で決める(安い消耗品・装備ほど高確率、高額レアほど低確率)。
// 価格0の非売品/クエスト品と、最高額(>=20000G)の最強装備は抽選から除外する。
export const DROP_CHANCE = 0.3;
const MAX_DROP_PRICE = 20000;

// 価格から抽選の重みを返す(安いほど大きい=出やすい)。
export function dropWeight(price: number): number {
  if (price <= 0 || price >= MAX_DROP_PRICE) return 0;
  if (price < 30) return 120; // 薬草などの激安消耗品: 最頻出
  if (price < 100) return 60;
  if (price < 500) return 24;
  if (price < 2000) return 8;
  if (price < 6000) return 3;
  return 1; // 6000〜20000G: ごく稀(レア)
}

export interface DropEntry {
  id: string;
  weight: number;
}

let cachedPool: DropEntry[] | null = null;

// ドロップ候補プール(重み付き)。ITEMSから一度だけ構築してキャッシュする。
export function dropPool(): DropEntry[] {
  if (cachedPool) return cachedPool;
  cachedPool = Object.values(ITEMS)
    .map((it) => ({ id: it.id, weight: dropWeight(it.price) }))
    .filter((e) => e.weight > 0);
  return cachedPool;
}

// 勝利時に呼ぶ。DROP_CHANCEで発生し、発生したら重み付き抽選で1アイテムのidを返す。
// 落ちなければnull。rngはテストで注入可能(既定Math.random)。
export function rollEnemyDrop(rng: () => number = Math.random): string | null {
  if (rng() >= DROP_CHANCE) return null;
  const pool = dropPool();
  if (pool.length === 0) return null;
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r < 0) return e.id;
  }
  return pool[pool.length - 1].id;
}

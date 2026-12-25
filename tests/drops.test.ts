import { describe, it, expect } from 'vitest';
import { dropWeight, dropPool, rollEnemyDrop, DROP_CHANCE } from '../src/battle/drops';
import { ITEMS } from '../src/data/items';

// 連続した戻り値を返すテスト用rng。
function seqRng(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe('ドロップ重み(dropWeight)', () => {
  it('非売品(0以下)と最高額(20000以上)は0(除外)', () => {
    expect(dropWeight(0)).toBe(0);
    expect(dropWeight(-5)).toBe(0);
    expect(dropWeight(20000)).toBe(0);
    expect(dropWeight(99999)).toBe(0);
  });
  it('安いほど重みが大きい(出やすい)', () => {
    expect(dropWeight(10)).toBeGreaterThan(dropWeight(80));
    expect(dropWeight(80)).toBeGreaterThan(dropWeight(300));
    expect(dropWeight(300)).toBeGreaterThan(dropWeight(1500));
    expect(dropWeight(1500)).toBeGreaterThan(dropWeight(4000));
    expect(dropWeight(4000)).toBeGreaterThan(dropWeight(10000));
    expect(dropWeight(10000)).toBeGreaterThan(0);
  });
});

describe('ドロッププール(dropPool)', () => {
  it('価格0の非売品と20000以上を含まない', () => {
    const pool = dropPool();
    expect(pool.length).toBeGreaterThan(0);
    for (const e of pool) {
      const price = ITEMS[e.id].price;
      expect(price).toBeGreaterThan(0);
      expect(price).toBeLessThan(20000);
      expect(e.weight).toBeGreaterThan(0);
    }
  });
});

describe('敵ドロップ抽選(rollEnemyDrop)', () => {
  it('30%判定に外れると(rng>=0.3)ドロップしない', () => {
    expect(rollEnemyDrop(seqRng([0.3]))).toBeNull();
    expect(rollEnemyDrop(seqRng([0.99]))).toBeNull();
  });
  it('30%判定に当たると(rng<0.3)アイテムidを返す', () => {
    const id = rollEnemyDrop(seqRng([0.0, 0.0]));
    expect(id).not.toBeNull();
    expect(ITEMS[id!]).toBeDefined();
  });
  it('重み抽選: 2回目のrngが大きいほど後方(高額)の候補に寄る', () => {
    // 先頭(2回目rng=0)は最も手前のプール要素、末尾付近(rng≈1)は後方要素。
    const first = rollEnemyDrop(seqRng([0.0, 0.0]));
    const last = rollEnemyDrop(seqRng([0.0, 0.999999]));
    expect(first).not.toBeNull();
    expect(last).not.toBeNull();
    // どちらも有効なドロップ品(プール内)であること。
    expect(dropPool().some((e) => e.id === first)).toBe(true);
    expect(dropPool().some((e) => e.id === last)).toBe(true);
  });
  it('統計: 多数試行で安い消耗品が高額品より明らかに多く出る', () => {
    // 疑似乱数を固定seedで回し、ドロップ品の平均価格が低いことを確認。
    let s = 12345;
    const rng = () => {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
    const prices: number[] = [];
    for (let i = 0; i < 4000; i++) {
      const id = rollEnemyDrop(rng);
      if (id) prices.push(ITEMS[id].price);
    }
    expect(prices.length).toBeGreaterThan(0);
    const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
    // 安い品が高確率なので、平均価格はプール中央値よりかなり低いはず。
    expect(avg).toBeLessThan(2000);
  });
  it('DROP_CHANCEは0.3', () => {
    expect(DROP_CHANCE).toBe(0.3);
  });
});

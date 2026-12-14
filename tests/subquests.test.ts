import { describe, it, expect } from 'vitest';
import { SUBSTORIES, getSubstory } from '../src/data/substories';
import { ITEMS } from '../src/data/items';

// サブクエストのデータ整合性を保証する。
// 評価で指摘された「報酬が存在しても完了できない」問題の一部を、
// 少なくとも報酬アイテムの実在と定義の健全性としてチェックする。

describe('サブストーリー定義の健全性', () => {
  it('15本すべて定義されている', () => {
    expect(SUBSTORIES).toHaveLength(15);
  });

  it('全サブクエストのIDが一意', () => {
    const ids = SUBSTORIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('全サブクエストの報酬アイテムが実在する(nullは除く)', () => {
    for (const sq of SUBSTORIES) {
      if (sq.reward) {
        expect(ITEMS[sq.reward], `${sq.id} reward=${sq.reward}`).toBeDefined();
      }
      if (sq.reward2) {
        expect(ITEMS[sq.reward2], `${sq.id} reward2=${sq.reward2}`).toBeDefined();
      }
    }
  });

  it('全サブクエストにタイトル・完了テキストがある', () => {
    for (const sq of SUBSTORIES) {
      expect(sq.title.length, sq.id).toBeGreaterThan(0);
      expect(sq.doneText.length, sq.id).toBeGreaterThan(0);
    }
  });

  it('getSubstoryでIDから引ける', () => {
    expect(getSubstory('sq_04')?.title).toBe('竜脈グラドス・五行の浄化');
    expect(getSubstory('sq_06')?.reward2).toBe('acc_star_bracelet');
    expect(getSubstory('存在しない')).toBeUndefined();
  });
});

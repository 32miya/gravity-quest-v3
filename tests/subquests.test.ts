import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SUBSTORIES, getSubstory } from '../src/data/substories';
import { ITEMS } from '../src/data/items';

// substories.tsのソースを読み、各sqに開始・完了トリガーが存在することを確認する
// (第5次指示書 項目3: 15本の進行検査のリグレッション防止)。
const SUBSTORIES_SRC = readFileSync(
  fileURLToPath(new URL('../src/data/substories.ts', import.meta.url)),
  'utf8'
);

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

describe('サブストーリー進行トリガーの存在(15本検査)', () => {
  const ids = SUBSTORIES.map((s) => s.id);

  it('全15本に開始トリガー(startSQ)がある', () => {
    for (const id of ids) {
      expect(SUBSTORIES_SRC.includes(`startSQ('${id}')`), `${id}の開始トリガー`).toBe(true);
    }
  });

  it('全15本に完了トリガー(grantSQReward)がある', () => {
    for (const id of ids) {
      expect(SUBSTORIES_SRC.includes(`grantSQReward('${id}')`), `${id}の完了トリガー`).toBe(true);
    }
  });

  it('ボス撃破で完了するsqは二重報酬ガード(isSQDone)がある', () => {
    // sq_01/sq_02/sq_07はhandleBossVictorySQでgrantSQRewardを呼ぶため、
    // isSQDoneガードで二重報酬を防いでいることを確認する。
    for (const id of ['sq_01', 'sq_02', 'sq_07']) {
      expect(SUBSTORIES_SRC.includes(`isSQDone('${id}')`), `${id}の二重報酬ガード`).toBe(true);
    }
  });
});

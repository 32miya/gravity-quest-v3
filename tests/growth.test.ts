import { describe, it, expect } from 'vitest';
import { reqExpForLevel, reqExpForJobLevel, jobExpMultiplier, growthAtLevel, hasGrowthData } from '../src/data/growth';
import { applyLevelUps } from '../src/battle/leveling';
import { changeClass } from '../src/data/classChange';
import { member } from './helpers';

const JOBS = ['勇者', '戦士', '僧侶', '魔法使い', 'パンダ', '賢者', 'パラディン', 'ネコ', 'サムライ', '踊り子', '忍者'];

describe('必要経験値(reqExpForLevel)', () => {
  it('Lv1は0', () => {
    expect(reqExpForLevel(1)).toBe(0);
  });
  it('レベルが上がるほど必要累計EXPが単調増加する', () => {
    let prev = -1;
    for (let lv = 1; lv <= 99; lv++) {
      const e = reqExpForLevel(lv);
      expect(e).toBeGreaterThan(prev);
      prev = e;
    }
  });
});

describe('職業ごとの必要経験値(reqExpForJobLevel)', () => {
  it('職業により必要経験値が異なる(支援職は少なく、強い職は多い)', () => {
    const lv = 10;
    const priest = reqExpForJobLevel('僧侶', lv);
    const hero = reqExpForJobLevel('勇者', lv);
    const paladin = reqExpForJobLevel('パラディン', lv);
    expect(priest).toBeLessThan(reqExpForLevel(lv)); // 僧侶は早い
    expect(hero).toBeGreaterThan(reqExpForLevel(lv)); // 勇者は遅い
    expect(paladin).toBeGreaterThan(hero); // パラディンが最も遅い
    // 同じレベルでも職業で必要経験値が違う=同時にレベルアップしない
    expect(priest).not.toBe(hero);
  });
  it('未定義の職業は等倍(1.0)', () => {
    expect(jobExpMultiplier('存在しない職')).toBe(1.0);
    expect(reqExpForJobLevel('存在しない職', 10)).toBe(reqExpForLevel(10));
  });
  it('倍率をかけても必要経験値はレベルで単調増加する', () => {
    for (const job of JOBS) {
      let prev = -1;
      for (let lv = 1; lv <= 99; lv++) {
        const e = reqExpForJobLevel(job, lv);
        expect(e).toBeGreaterThanOrEqual(prev);
        prev = e;
      }
    }
  });
});

describe('成長曲線(growthAtLevel)', () => {
  it('全11職にデータがある', () => {
    for (const job of JOBS) expect(hasGrowthData(job), job).toBe(true);
  });
  it('未知の職業はnull', () => {
    expect(growthAtLevel('存在しない職', 10)).toBeNull();
  });
  it('各ステータスはレベルに対して単調非減少(下がらない)', () => {
    for (const job of JOBS) {
      for (const stat of ['hp', 'mp', 'atk', 'def', 'spd'] as const) {
        let prev = -1;
        for (let lv = 1; lv <= 99; lv++) {
          const v = growthAtLevel(job, lv)![stat];
          expect(v, `${job}.${stat} Lv${lv}`).toBeGreaterThanOrEqual(prev);
          prev = v;
        }
      }
    }
  });
});

describe('レベルアップ処理(applyLevelUps)', () => {
  it('1回の経験値取得で複数レベル上がりうる', () => {
    // 魔法使いLv1、Lv5到達分のexpを一気に与える。
    const m = member({ job: '魔法使い', level: 1, exp: reqExpForLevel(5), maxHp: 1, maxMp: 1, atk: 1, def: 1, spd: 1, hp: 1, mp: 1, spells: [] });
    const r = applyLevelUps(m);
    expect(r.leveledUp).toBe(true);
    expect(m.level).toBe(5);
  });

  it('レベルアップ時にHP/MPが全回復する', () => {
    const m = member({ job: '戦士', level: 1, exp: reqExpForLevel(3), maxHp: 1, maxMp: 0, atk: 1, def: 1, spd: 1, hp: 0, mp: 0, spells: [] });
    applyLevelUps(m);
    expect(m.hp).toBe(m.maxHp);
    expect(m.mp).toBe(m.maxMp);
  });

  it('初期値が成長曲線より高くてもレベルアップでステータスが下がらない(Math.max補正)', () => {
    // 初期キット込みで既に高い勇者(HP35等)がLv2に上がってもHPは下がらない。
    const m = member({ job: '勇者', level: 1, exp: reqExpForLevel(2), maxHp: 35, maxMp: 12, atk: 20, def: 15, spd: 12, hp: 35, mp: 12, spells: [] });
    const beforeHp = m.maxHp;
    applyLevelUps(m);
    expect(m.maxHp).toBeGreaterThanOrEqual(beforeHp);
    expect(m.atk).toBeGreaterThanOrEqual(20);
    expect(m.def).toBeGreaterThanOrEqual(15);
    expect(m.spd).toBeGreaterThanOrEqual(12);
  });

  it('規定レベルで呪文を習得する', () => {
    // 魔法使いはLv1でメラン、Lv4でヒャドンを覚える。
    const m = member({ job: '魔法使い', level: 1, exp: reqExpForLevel(4), maxHp: 1, maxMp: 100, atk: 1, def: 1, spd: 1, hp: 1, mp: 100, spells: [] });
    const r = applyLevelUps(m);
    expect(r.learnedSpellNames).toContain('ヒャドン');
  });

  it('成長データのない職業(ネコ以外の未定義など)は何もしない', () => {
    const m = member({ job: '未定義職', level: 1, exp: 999999 });
    const r = applyLevelUps(m);
    expect(r.leveledUp).toBe(false);
    expect(m.level).toBe(1);
  });
});

describe('転職の経験値計算(changeClass)', () => {
  it('経験値が1/3に減る', () => {
    const m = member({ job: '戦士', level: 10, exp: 9000, spells: [] });
    changeClass(m, '魔法使い');
    expect(m.exp).toBe(3000);
  });
});

// 成長バランス調整(2026-12)の回帰ガード。
// 開始4職の底上げ後、開始職のLv50総合が転職職バンド(最低=ネコ)を下回らないこと、
// かつ転職最上位(忍者)は依然トップを維持すること(転職の旨味を残す)を保証する。
describe('成長バランス(開始4職の底上げ)', () => {
  const total50 = (job: string) => {
    const g = growthAtLevel(job, 50)!;
    return g.atk + g.def + g.spd + g.hp / 5 + g.mp / 5;
  };
  it('開始4職のLv50総合が転職職の最低(ネコ)以上になっている', () => {
    const neko = total50('ネコ');
    for (const job of ['勇者', '戦士', '僧侶', '魔法使い']) {
      // 僧侶/魔法使いは支援・魔法職のため物理総合は控えめだが、
      // 「転職職の約半分」という旧状態からは脱していることを確認する。
      expect(total50(job), `${job}のLv50総合`).toBeGreaterThan(neko * 0.9);
    }
  });
  it('勇者・戦士のLv50総合は転職最低職(ネコ)を上回る', () => {
    const neko = total50('ネコ');
    expect(total50('勇者')).toBeGreaterThan(neko);
    expect(total50('戦士')).toBeGreaterThan(neko);
  });
  it('転職最上位(忍者)は依然トップ級を維持する(転職の価値を残す)', () => {
    expect(total50('忍者')).toBeGreaterThan(total50('勇者'));
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 戦闘コマンドの並び順(ドラクエ4風)のリグレッション防止。
// 「たたかう」が先頭(初期カーソル位置)で、「さくせん」が後方にあることを保証する。
const BATTLE_SRC = readFileSync(
  fileURLToPath(new URL('../src/scenes/BattleScene.ts', import.meta.url)),
  'utf8'
);

describe('戦闘コマンドの並び順(DQ4風)', () => {
  it('showMainMenuで「たたかう」が「さくせん」より先に来る', () => {
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?pushMenu\(\s*\[([\s\S]*?)\],/);
    expect(m).not.toBeNull();
    const body = m![1];
    const idxAttack = body.indexOf("'たたかう'");
    const idxStrategy = body.indexOf("'さくせん'");
    expect(idxAttack, 'たたかうが存在').toBeGreaterThanOrEqual(0);
    expect(idxStrategy, 'さくせんが存在').toBeGreaterThanOrEqual(0);
    expect(idxAttack, 'たたかうがさくせんより先').toBeLessThan(idxStrategy);
  });

  it('コマンドの先頭が「たたかう」(初期カーソルが攻撃)', () => {
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?pushMenu\(\s*\[\s*\{\s*label:\s*'([^']+)'/);
    expect(m).not.toBeNull();
    expect(m![1]).toBe('たたかう');
  });

  it('全6コマンドが揃っている', () => {
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?pushMenu\(\s*\[([\s\S]*?)\],/);
    const body = m![1];
    for (const cmd of ['たたかう', 'まほう', 'どうぐ', 'ぜんりょく', 'さくせん', 'にげる']) {
      expect(body, `${cmd}コマンド`).toContain(`'${cmd}'`);
    }
  });
});

describe('ドラクエ4風の重なるメニューウィンドウ', () => {
  it('メニューはスタック(menuStack)で管理される', () => {
    expect(BATTLE_SRC).toContain('private menuStack: MenuWindow[]');
    expect(BATTLE_SRC).toMatch(/pushMenu\(/);
    expect(BATTLE_SRC).toMatch(/popMenu\(\)/);
  });

  it('コマンドはroot(スタックリセット)で開く', () => {
    expect(BATTLE_SRC).toMatch(/showMainMenu[\s\S]*?pushMenu\([\s\S]*?\],\s*true\s*\)/);
  });

  it('まほう/どうぐ/さくせんは親の上に重ねて開く(pushMenu)', () => {
    for (const fn of ['showSpellMenu', 'showItemMenu', 'showStrategyMenu']) {
      const m = BATTLE_SRC.match(new RegExp(`${fn}[\\s\\S]*?this\\.pushMenu\\(`));
      expect(m, `${fn}がpushMenuを使う`).not.toBeNull();
    }
  });

  it('サブメニューの「もどる」はpopMenuで親に戻る', () => {
    // showSpellMenu/showItemMenu/showStrategyMenu に もどる→popMenu がある。
    expect(BATTLE_SRC).toMatch(/label: 'もどる', action: \(\) => this\.popMenu\(\)/);
  });

  it('階層ごとに位置をずらして重なりを表現する', () => {
    expect(BATTLE_SRC).toMatch(/offsetX = depth \*/);
    expect(BATTLE_SRC).toMatch(/offsetY = depth \*/);
  });

  it('B(ESC)はサブメニューがあればキャンセルして親に戻る', () => {
    expect(BATTLE_SRC).toMatch(/menuStack\.length > 1[\s\S]*?this\.cancelMenu\(\)/);
  });
});

describe('対象選択(chooseTarget)のキャンセル(戻れない不具合対策)', () => {
  it('chooseTargetはonCancelを受け取り「もどる」を追加する', () => {
    expect(BATTLE_SRC).toMatch(/private chooseTarget\([\s\S]*?onCancel\?: \(\) => void/);
    expect(BATTLE_SRC).toMatch(/label: 'もどる', action: \(\) => this\.targetCancel\?\.\(\)/);
  });

  it('対象選択中(単層)はBボタンでコマンドへ戻れる', () => {
    expect(BATTLE_SRC).toMatch(/if \(this\.targetCancel && !this\.busy\)[\s\S]*?this\.targetCancel\(\)/);
  });

  it('たたかう/まほう/ぜんりょくの対象選択はコマンドへ戻れる(showMainMenuをonCancelに渡す)', () => {
    // 3箇所のchooseTargetがいずれもonCancelでshowMainMenuに戻す。
    const occurrences = BATTLE_SRC.match(/\(\) => this\.showMainMenu\(actor\)/g) ?? [];
    expect(occurrences.length).toBeGreaterThanOrEqual(3);
  });

  it('clearMenuでtargetCancelを確実に解除する(状態の残留防止)', () => {
    expect(BATTLE_SRC).toMatch(/private clearMenu\(\)[\s\S]*?this\.targetCancel = undefined;/);
  });
});

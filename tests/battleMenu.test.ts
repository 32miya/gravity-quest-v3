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
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?setMenu\(\[([\s\S]*?)\]\);/);
    expect(m).not.toBeNull();
    const body = m![1];
    const idxAttack = body.indexOf("'たたかう'");
    const idxStrategy = body.indexOf("'さくせん'");
    expect(idxAttack, 'たたかうが存在').toBeGreaterThanOrEqual(0);
    expect(idxStrategy, 'さくせんが存在').toBeGreaterThanOrEqual(0);
    expect(idxAttack, 'たたかうがさくせんより先').toBeLessThan(idxStrategy);
  });

  it('コマンドの先頭が「たたかう」(初期カーソルが攻撃)', () => {
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?setMenu\(\[\s*\{\s*label:\s*'([^']+)'/);
    expect(m).not.toBeNull();
    expect(m![1]).toBe('たたかう');
  });

  it('全6コマンドが揃っている', () => {
    const m = BATTLE_SRC.match(/showMainMenu[\s\S]*?setMenu\(\[([\s\S]*?)\]\);/);
    const body = m![1];
    for (const cmd of ['たたかう', 'まほう', 'どうぐ', 'ぜんりょく', 'さくせん', 'にげる']) {
      expect(body, `${cmd}コマンド`).toContain(`'${cmd}'`);
    }
  });
});

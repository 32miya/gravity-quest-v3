import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// つよさ(ステータス)画面のレイアウト仕様のリグレッション防止。
// 画面中央の専用ウィンドウに、DQ4風の項目で表示することを保証する。
const FIELD_SRC = readFileSync(
  fileURLToPath(new URL('../src/scenes/FieldScene.ts', import.meta.url)),
  'utf8'
);

describe('つよさ画面(DQ4風・画面中央)', () => {
  it('専用のステータスウィンドウ(showStatusWindow)がある', () => {
    expect(FIELD_SRC).toContain('private showStatusWindow(');
    expect(FIELD_SRC).toContain('private closeStatusWindow(');
    expect(FIELD_SRC).toContain('private statusWindowOpen');
  });

  it('ウィンドウを画面中央に配置する', () => {
    // 背景矩形を width/2, height/2 (cx, cy) に置く。
    expect(FIELD_SRC).toMatch(/const cx = width \/ 2;\s*const cy = height \/ 2;/);
    expect(FIELD_SRC).toMatch(/\.rectangle\(cx, cy, winW, winH/);
  });

  it('DQ4風の項目が揃っている', () => {
    for (const item of ['ちから', 'すばやさ', 'みのまもり', 'こうげき力', 'しゅびりょく', 'けいけんち', 'つぎのレベルまで', 'そうび']) {
      expect(FIELD_SRC, `${item}の項目`).toContain(`'${item}'`);
    }
  });

  it('ラベルと値を2カラム(ラベル左・値右揃え)で表示する', () => {
    expect(FIELD_SRC).toMatch(/labelX = cx - winW \/ 2/);
    expect(FIELD_SRC).toMatch(/valueX = cx \+ winW \/ 2/);
    expect(FIELD_SRC).toMatch(/\.setOrigin\(1, 0\)/); // 値を右揃え
  });

  it('A/B(Enter/ESC)でステータスウィンドウを閉じられる', () => {
    expect(FIELD_SRC).toMatch(/statusWindowOpen\s*\n?\s*\?\s*this\.closeStatusWindow\(\)/);
    expect(FIELD_SRC).toMatch(/if \(this\.statusWindowOpen\) this\.closeStatusWindow\(\)/);
  });

  it('ステータス表示中は移動を無効化する', () => {
    expect(FIELD_SRC).toMatch(/this\.statusWindowOpen\) return;/);
  });
});

describe('つよさ画面の仲間切り替え(◀▶/←→)', () => {
  it('switchStatusMemberで前後のメンバーに切り替える(循環)', () => {
    expect(FIELD_SRC).toContain('private switchStatusMember(');
    // (index + dir + n) % n で負方向も循環すること。
    expect(FIELD_SRC).toMatch(/this\.statusMemberIndex \+ dir \+ n\) % n/);
  });

  it('←→キーはステータス表示中にメンバー切り替えへ割り当てられる', () => {
    expect(FIELD_SRC).toMatch(/keydown-LEFT[\s\S]*?this\.statusWindowOpen \? this\.switchStatusMember\(-1\)/);
    expect(FIELD_SRC).toMatch(/keydown-RIGHT[\s\S]*?this\.statusWindowOpen \? this\.switchStatusMember\(1\)/);
  });

  it('複数人いるとき名前の左右に◀▶を表示する', () => {
    expect(FIELD_SRC).toMatch(/canSwitch \? `◀ \$\{m\.name\} ▶`/);
  });

  it('1人のときは切り替えしない(no-op)', () => {
    expect(FIELD_SRC).toMatch(/if \(n <= 1\) return;/);
  });

  it('閉じたときにメンバー選択リストを再表示しない(A/Bで確実に閉じる)', () => {
    // closeStatusWindow本体がopenStatusViewを呼ぶと、A/Bで閉じても即リストが
    // 再表示され「閉じられない」不具合になる。本体にopenStatusViewが無いこと。
    const m = FIELD_SRC.match(/private closeStatusWindow\(\): void \{[\s\S]*?\n  \}/);
    expect(m, 'closeStatusWindow本体').not.toBeNull();
    expect(m![0]).not.toContain('openStatusView');
    expect(m![0]).toContain('this.statusWindowOpen = false');
  });
});

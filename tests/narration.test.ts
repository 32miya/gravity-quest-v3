import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// プロローグ等の巻物ナレーションのフェード演出・レイアウト仕様のリグレッション防止。
// (Phaserシーン依存で直接ユニットテストしにくいため、実機はPlaywrightで確認済み。
//  ここは仕様の消失を防ぐソース走査の番犬。)
const FIELD_SRC = readFileSync(
  fileURLToPath(new URL('../src/scenes/FieldScene.ts', import.meta.url)),
  'utf8'
);

describe('巻物ナレーションの演出仕様', () => {
  it('▼が本文とは別オブジェクト(narrationArrow)である', () => {
    expect(FIELD_SRC).toContain('private narrationArrow?');
    // 本文に▼を連結していないこと(本文の中央配置を保つため)。
    expect(FIELD_SRC).not.toMatch(/setText\([^)]*\+\s*\(hasMore\s*\?\s*'\\n\\n▼'/);
  });

  it('フェード演出中は二重送りを防ぐ(narrationBusy)', () => {
    expect(FIELD_SRC).toContain('private narrationBusy');
    expect(FIELD_SRC).toMatch(/if \(this\.narrationBusy\) return;/);
  });

  it('ページ切り替えがフェードアウト→フェードインで行われる', () => {
    // advanceNarration内で alpha:0 のtweenの後にページ更新→alpha:1 のtweenがある。
    expect(FIELD_SRC).toMatch(/advanceNarration[\s\S]*?alpha: 0[\s\S]*?this\.narrationPageIndex\+\+[\s\S]*?alpha: 1/);
  });

  it('プロローグは巻物に収まるよう複数ページに分割されている', () => {
    // showPrologue のページ配列が十分な数(分割後)あること。
    const m = FIELD_SRC.match(/showPrologue\(\)[\s\S]*?const pages = \[([\s\S]*?)\];/);
    expect(m).not.toBeNull();
    const pageCount = (m![1].match(/,\s*\n/g) ?? []).length;
    expect(pageCount, 'プロローグのページ数(分割後)').toBeGreaterThanOrEqual(12);
  });
});

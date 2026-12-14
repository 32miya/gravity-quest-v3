import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Aボタン(Enter)のフィールド操作仕様のリグレッション防止。
// 「操作対象が無い場合はフィールドメニューを開く」「B(ESC)でメニューを閉じる」
// という入力仕様がFieldScene.tsに実装されていることをソース走査で保証する。
// (interact()はPhaserシーン依存で直接ユニットテストしにくいため、
//  実機動作はPlaywrightで別途確認済み。ここは仕様の消失を防ぐ最小限の番犬。)
const FIELD_SRC = readFileSync(
  fileURLToPath(new URL('../src/scenes/FieldScene.ts', import.meta.url)),
  'utf8'
);

describe('フィールド入力仕様(Aボタン/Bボタン)', () => {
  it('Enter(A)はinteract()経由で処理される', () => {
    expect(FIELD_SRC).toContain("keyboard.on(\n        'keydown-ENTER'");
    expect(FIELD_SRC).toContain('this.interact()');
  });

  it('interact()は操作対象が無いときフィールドメニューを開く', () => {
    // !target のとき toggleFieldMenu() を呼ぶ分岐が存在すること。
    const m = FIELD_SRC.match(/if \(!target\) \{[\s\S]*?this\.toggleFieldMenu\(\);[\s\S]*?return;/);
    expect(m, '操作対象なし時のメニュー起動').not.toBeNull();
  });

  it('フィールドメニューに仕様通りの項目がある', () => {
    expect(FIELD_SRC).toContain("openListMenu(['じゅもん', 'どうぐ', 'つよさ', 'そうび', 'ちず', '台帳', 'やめる']");
  });

  it('ESC(B)でフィールドメニュー(listMenu)を閉じられる', () => {
    expect(FIELD_SRC).toMatch(/keydown-ESC[\s\S]*?this\.listMenuOpen\) this\.closeListMenu\(\)/);
  });

  it('Mキーでもフィールドメニューを開ける(PCユーザー向けに維持)', () => {
    expect(FIELD_SRC).toContain("keyboard.on('keydown-M', () => this.toggleFieldMenu())");
  });
});

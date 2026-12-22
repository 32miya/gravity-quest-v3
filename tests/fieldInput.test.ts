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

  it('ESC(B)でフィールドメニュー(listMenu)を1枚閉じて親に戻れる', () => {
    expect(FIELD_SRC).toMatch(/keydown-ESC[\s\S]*?this\.listMenuOpen\) this\.popListMenu\(\)/);
  });

  it('Mキーでもフィールドメニューを開ける(PCユーザー向けに維持)', () => {
    expect(FIELD_SRC).toContain("keyboard.on('keydown-M', () => this.toggleFieldMenu())");
  });
});

describe('フィールドメニューの重なるウィンドウ(DQ4風)', () => {
  it('リストメニューはスタック(listMenuStack)で管理される', () => {
    expect(FIELD_SRC).toContain('private listMenuStack: ListMenuWindow[]');
    expect(FIELD_SRC).toMatch(/private popListMenu\(\)/);
  });

  it('openListMenuは親の上に重ねて開く(階層オフセット)', () => {
    expect(FIELD_SRC).toMatch(/const depth = this\.listMenuStack\.length/);
    expect(FIELD_SRC).toMatch(/depth \* 36/);
    expect(FIELD_SRC).toMatch(/depth \* 16/);
  });

  it('listMenuOpenはスタックの有無で判定(既存参照を維持)', () => {
    expect(FIELD_SRC).toMatch(/get listMenuOpen\(\): boolean \{\s*return this\.listMenuStack\.length > 0/);
  });

  it('選択でサブを開けば重ね、開かなければ全閉じ', () => {
    // confirmListMenuで深さ不変ならcloseListMenu(全閉じ)する判定がある。
    expect(FIELD_SRC).toMatch(/const depthBefore = this\.listMenuStack\.length;[\s\S]*?menu\.onSelect\(idx\);[\s\S]*?this\.closeListMenu\(\)/);
  });

  it('背後のウィンドウは薄く表示して重なりを示す', () => {
    expect(FIELD_SRC).toMatch(/isActive \? 0\.9 : 0\.78/);
  });
});

describe('そうびコマンドのウィンドウ起動(回帰)', () => {
  it('toggleEquipMenuの早期returnガードにlistMenuOpenを含めない', () => {
    // フィールドメニューの「そうび」選択はlistMenuが開いたまま呼ばれるため、
    // listMenuOpenをguardに入れると装備ウィンドウが開けなくなる(今回のバグ)。
    const m = FIELD_SRC.match(/private toggleEquipMenu\(\)[\s\S]*?this\.renderEquipMenu\(\);/);
    expect(m, 'toggleEquipMenu本体').not.toBeNull();
    const body = m![0];
    expect(body).toMatch(/if \(this\.messageBox \|\| this\.inShop \|\| this\.isMoving\) return;/);
    expect(body).not.toMatch(/\|\| this\.listMenuOpen\) return;/);
  });

  it('親のフィールドメニューを閉じてから装備ウィンドウを開く', () => {
    const m = FIELD_SRC.match(/private toggleEquipMenu\(\)[\s\S]*?this\.renderEquipMenu\(\);/);
    expect(m![0]).toMatch(/if \(this\.listMenuOpen\) this\.closeListMenu\(\);/);
  });
});

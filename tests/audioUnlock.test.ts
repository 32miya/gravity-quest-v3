import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// BGM/SEが鳴らない不具合(AudioContextがsuspendedのまま)の再発防止。
// main.tsに「初回ユーザー操作でAudioContextをresume/unlockする」処理が
// 存在することをソース走査で保証する。
const MAIN_SRC = readFileSync(
  fileURLToPath(new URL('../src/main.ts', import.meta.url)),
  'utf8'
);

describe('音声アンロック(main.ts)', () => {
  it('AudioContextのresumeを呼ぶ処理がある', () => {
    expect(MAIN_SRC).toMatch(/context\.state === 'suspended'/);
    expect(MAIN_SRC).toMatch(/context\.resume\(\)/);
  });

  it('Phaserのsound.unlock()を呼ぶ処理がある', () => {
    expect(MAIN_SRC).toMatch(/sm\.unlock\(\)/);
  });

  it('複数の入力イベントでアンロックを試みる', () => {
    for (const ev of ['pointerdown', 'touchstart', 'keydown', 'click']) {
      expect(MAIN_SRC, `${ev}でのアンロック登録`).toContain(`'${ev}'`);
    }
    expect(MAIN_SRC).toContain('window.addEventListener(ev, resumeAudio)');
  });

  it('{once:true}で自己消滅させない(毎回試みる)', () => {
    // onceオプション付きで登録していないこと(v2の自己消滅不具合の回避)。
    expect(MAIN_SRC).not.toMatch(/resumeAudio.*\{\s*once:\s*true/);
  });
});

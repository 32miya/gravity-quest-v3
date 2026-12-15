import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// BGM/SEが鳴らない不具合(AudioContextがsuspendedのまま)の再発防止。
// 初回ユーザー操作でAudioContextをresume/unlockし、中断中のBGMを再生し直す
// 処理が存在することをソース走査で保証する。
// (アンロックの実装はAudioManager.unlockAndResumeBgm、呼び出しはmain.ts)
const MAIN_SRC = readFileSync(fileURLToPath(new URL('../src/main.ts', import.meta.url)), 'utf8');
const AUDIO_SRC = readFileSync(fileURLToPath(new URL('../src/audio/AudioManager.ts', import.meta.url)), 'utf8');

describe('音声アンロック', () => {
  it('AudioManagerにContextのresume処理がある', () => {
    expect(AUDIO_SRC).toMatch(/context\.state === 'suspended'/);
    expect(AUDIO_SRC).toMatch(/context\.resume\(\)/);
  });

  it('Phaserのsound.unlock()を呼ぶ処理がある', () => {
    expect(AUDIO_SRC).toMatch(/sm\.unlock\(\)/);
  });

  it('中断中のBGMを再生し直す処理がある', () => {
    expect(AUDIO_SRC).toContain('unlockAndResumeBgm');
    expect(AUDIO_SRC).toMatch(/bgm && !bgm\.isPlaying/);
  });

  it('main.tsが複数の入力イベントでアンロックを呼ぶ', () => {
    for (const ev of ['pointerdown', 'touchstart', 'keydown', 'click']) {
      expect(MAIN_SRC, `${ev}でのアンロック登録`).toContain(`'${ev}'`);
    }
    expect(MAIN_SRC).toContain('AudioManager.unlockAndResumeBgm()');
    expect(MAIN_SRC).toContain('window.addEventListener(ev, resumeAudio)');
  });

  it('{once:true}で自己消滅させない(毎回試みる)', () => {
    expect(MAIN_SRC).not.toMatch(/resumeAudio.*\{\s*once:\s*true/);
  });
});

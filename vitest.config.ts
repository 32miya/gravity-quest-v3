import { defineConfig } from 'vitest/config';

// ロジック層(src/battle, src/data, src/state, src/save)のユニットテスト用設定。
// Phaserに依存しない純粋ロジックのみを対象とする。password.tsがbtoa/atob/
// localStorageを使うためjsdom環境を既定にする。
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    // Phaser本体やシーン(src/scenes)はブラウザAPI/WebGLに依存するため対象外。
  },
});

import { defineConfig } from 'vitest/config';

// ロジック層(src/battle, src/data, src/state, src/save)のユニットテスト用設定。
// Phaserに依存しない純粋ロジックのみを対象とする。
// btoa/atobはNodeグローバルで利用可能、localStorageを使う関数(saveAdventureBook等)は
// テスト対象外のため、node環境で十分(jsdom+undiciはNode20で不安定だったため不使用)。
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Phaser本体やシーン(src/scenes)はブラウザAPI/WebGLに依存するため対象外。
  },
});

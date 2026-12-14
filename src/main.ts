import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { FieldScene } from './scenes/FieldScene';
import { BattleScene } from './scenes/BattleScene';
import { initVirtualGamepad } from './ui/gamepad';
import { initVolumeControl } from './ui/volumeControl';

// ゲームの論理サイズは480x720。Phaser.Scale.FITがCSS表示サイズを画面に合わせる
// (全iPhoneサイズでキャンバスと仮想コントローラーが重複せず収まることを確認済み)。
// 高解像度端末での内部解像度引き上げ(width/heightのdpr倍化)は全シーンの
// レイアウト座標系の作り直しが必要でレイアウト崩壊リスクが高いため見送り、
// 代わりにantialias/roundPixelsで拡大時の描画品質を確保する。UIフォントは
// 可読性のため大きめに設定済み(2026-12-14、iPhone表示検査)。
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 480,
  height: 720,
  backgroundColor: '#000000',
  pixelArt: false,
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // 名前入力・ふっかつのじゅもん入力用のテキストボックス(src/ui/textInputModal.ts)を
  // ゲーム画面の中央に表示するため、Phaser標準のDOM要素機能を使う。
  dom: {
    createContainer: true,
  },
  scene: [BootScene, TitleScene, FieldScene, BattleScene],
});

// 旧版の仮想コントローラー(画面下部のD-pad/A・Bボタン)を移植したもの。
initVirtualGamepad();
initVolumeControl();

import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { FieldScene } from './scenes/FieldScene';
import { BattleScene } from './scenes/BattleScene';
import { initVirtualGamepad } from './ui/gamepad';
import { initVolumeControl } from './ui/volumeControl';
import { AudioManager } from './audio/AudioManager';

// ゲームの論理サイズは480x720。Phaser.Scale.FITがCSS表示サイズを画面に合わせる
// (全iPhoneサイズでキャンバスと仮想コントローラーが重複せず収まることを確認済み)。
// 高解像度端末での内部解像度引き上げ(width/heightのdpr倍化)は全シーンの
// レイアウト座標系の作り直しが必要でレイアウト崩壊リスクが高いため見送り、
// 代わりにantialias/roundPixelsで拡大時の描画品質を確保する。UIフォントは
// 可読性のため大きめに設定済み(2026-12-14、iPhone表示検査)。
const game = new Phaser.Game({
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

// 開発時のみ、E2E/手動デバッグ用にgameインスタンスをwindowへ露出する
// (戦闘レイアウト確認等でシーンを直接起動できるようにする)。
// 本番ビルド(import.meta.env.DEV===false)では露出しない。
if (import.meta.env.DEV) {
  (window as unknown as { __GAME__?: Phaser.Game }).__GAME__ = game;
}

// ブラウザの自動再生ポリシーにより、ユーザー操作があるまでWebAudioの
// AudioContextはsuspended(停止)状態で、そのままではBGM/SEが一切鳴らない。
// Phaser標準のアンロックは、タッチが仮想コントローラー等のcanvas外HTML要素で
// 発生する環境(特にiOS Safari)では効かないことがあるため、最初のユーザー操作で
// 明示的にContextをresume + Phaserのsound.unlock() + 中断中BGMの再生を行う
// (AudioManager.unlockAndResumeBgm。タイトルBGMは最初の操作より前にplay()
//  されるため、アンロックだけでは鳴らず再生し直しが要る)。
// {once:true}で登録すると、アンロックが必要になる前の操作で自己消滅して以降
// 鳴らなくなる不具合(旧版v2の教訓)があるため、onceにせず毎回軽く試みる。
// (AudioManagerが内部にsoundManager参照を持つためgameインスタンスは参照不要。)
const resumeAudio = (): void => AudioManager.unlockAndResumeBgm();
(['pointerdown', 'touchstart', 'keydown', 'click'] as const).forEach((ev) =>
  window.addEventListener(ev, resumeAudio)
);

// 旧版の仮想コントローラー(画面下部のD-pad/A・Bボタン)を移植したもの。
initVirtualGamepad();
initVolumeControl();

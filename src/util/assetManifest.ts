// 単一HTMLビルド(npm run build:single)専用のアセット解決レイヤー。
// 通常のnpm run dev/buildでは常に空のマニフェストを使い、public/配下から
// 相対パスで読み込む従来通りの挙動に一切影響しない。
//
// '@generated/assetManifest' はvite.config.tsのresolve.aliasで、通常時は
// このファイルと同じ空実装(src/util/emptyAssetManifest.ts)を指し、
// SINGLE_FILE=1でのビルド時のみscripts/generate-single-file-manifest.mjsが
// 生成した.singlefile-build/assetManifest.ts(gitignore対象、数十MBの
// data:URIを含む)に差し替わる。
//
// 当初はPhaser.Loader.LoaderPlugin.prototype.image/audio/jsonを1回だけ
// 差し替える方式を試したが、これらのメソッドはプロトタイプではなく
// LoaderPlugin初期化時にインスタンスごとへ遅延登録される(Phaser内部の
// FileTypesManager方式)ため、事前パッチが効かなかった(実機検証で確認済み)。
// そのため、this.load.image/audio/json等の個々の呼び出し箇所で直接
// assetUrl()をかける方式に変更している(BootScene.ts/AudioManager.ts/
// externalCasino.ts参照)。
import { ASSET_MANIFEST } from '@generated/assetManifest';

// this.load.image/audio/json等にそのまま渡していた相対パス文字列
// (例: 'assets/deco/bench.png')をラップする。マニフェストに該当エントリが
// あればdata:URIへ差し替え、無ければ元のパスをそのまま返す(通常ビルドは
// マニフェストが空なので常にこちら)。
export function assetUrl(path: string): string {
  return ASSET_MANIFEST[path] ?? path;
}

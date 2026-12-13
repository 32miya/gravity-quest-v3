import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';

const dirname = import.meta.dirname;

// SINGLE_FILE=1 npm run build:single でのみ有効になる、完全自己完結型の
// 単一HTML出力モード。通常のnpm run dev/buildはこのファイルが存在しない
// のと同じ挙動(publicからの相対パス読み込み・複数ファイル出力)のまま。
//
// 65MB超のアセットをdata:URIとして埋め込むため、通常のVite資産パイプライン
// (build.assetsInlineLimit)は使わない。public/配下のファイルはVite的には
// 常にそのままdist/へコピーされる「素通し」対象で、build.assetsInlineLimit
// の対象にならないため。代わりに、実行時にthis.load.image/audio/json等へ
// 渡す相対パス文字列をsrc/util/assetManifest.tsのassetUrl()でラップし、
// scripts/generate-single-file-manifest.mjsがビルド前に生成する
// data:URIマニフェスト(.singlefile-build/assetManifest.ts、下のaliasが
// 差し替える)経由で解決する。
const isSingleFile = process.env.SINGLE_FILE === '1';
// VITE_BASE=/gravity-quest-v3/ を指定するとGitHub Pages用のベースパスになる。
// npm run dev はデフォルト(/)のまま動作し、GitHub Actions側でのみ設定する。
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  resolve: {
    alias: {
      '@generated/assetManifest': isSingleFile
        ? path.resolve(dirname, '.singlefile-build/assetManifest.ts')
        : path.resolve(dirname, 'src/util/emptyAssetManifest.ts'),
    },
  },
  build: isSingleFile
    ? {
        outDir: 'dist-single',
        // 85MB超のdata:URIを含む単一チャンクになるため、通常のサイズ警告は無意味。
        chunkSizeWarningLimit: 200000,
        assetsInlineLimit: 100000000,
      }
    : undefined,
  plugins: isSingleFile ? [viteSingleFile({ useRecommendedBuildConfig: true })] : [],
});

#!/usr/bin/env node
// npm run build:single の前段で実行する。public/配下の全ファイル(65MB超の
// 画像/音声、1MBのmaps.json等)をdata:URIへbase64変換し、実行時にthis.load.
// image/audio/json等へ渡すのと全く同じ相対パス文字列(例: 'assets/deco/
// bench.png')をキーにしたマニフェストを.singlefile-build/assetManifest.ts
// として生成する。vite.config.tsのSINGLE_FILE=1時のみ、このファイルが
// '@generated/assetManifest'のエイリアス先になる(src/util/assetManifest.ts
// 参照)。
//
// 特殊対応: public/assets/casino/graler.html(カジノのスロットゲーム本体)は
// 自身の内部でも/assets/casino/images/*.pngをルート相対パスで参照している。
// blob:経由のiframeやfile://では解決できないため、先にこのファイル自身の
// 参照もdata:URIへ埋め込んでから、その結果をgraler.html自体のマニフェスト
// エントリにする(二重埋め込み)。

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(ROOT, '.singlefile-build');
const OUT_FILE = path.join(OUT_DIR, 'assetManifest.ts');

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
};

function mimeFor(filePath) {
  return MIME_BY_EXT[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
}

function toDataUri(filePath) {
  const buf = readFileSync(filePath);
  return `data:${mimeFor(filePath)};base64,${buf.toString('base64')}`;
}

function walk(dir, base, out) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, base, out);
    } else {
      const rel = path.relative(base, full).split(path.sep).join('/');
      out.push(rel);
    }
  }
}

console.log('[generate-single-file-manifest] walking public/ ...');
const allRelPaths = [];
walk(PUBLIC_DIR, PUBLIC_DIR, allRelPaths);
console.log(`[generate-single-file-manifest] found ${allRelPaths.length} files`);

const manifest = {};

// 1. カジノHTML: 自身が参照する/assets/casino/images/*.pngを先にdata:URI化して
//    テキスト置換してから、その結果自体をdata:URI化する。
const CASINO_HTML_REL = 'assets/casino/graler.html';
const casinoHtmlPath = path.join(PUBLIC_DIR, CASINO_HTML_REL);
let casinoHtml = readFileSync(casinoHtmlPath, 'utf8');
const casinoImagesDir = path.join(PUBLIC_DIR, 'assets/casino/images');
let casinoImageReplacements = 0;
for (const imgName of readdirSync(casinoImagesDir)) {
  const imgAbsPath = path.join(casinoImagesDir, imgName);
  const rootRelRef = `/assets/casino/images/${imgName}`;
  const dataUri = toDataUri(imgAbsPath);
  const before = casinoHtml.length;
  casinoHtml = casinoHtml.split(rootRelRef).join(dataUri);
  if (casinoHtml.length !== before) casinoImageReplacements++;
}
console.log(`[generate-single-file-manifest] casino: inlined ${casinoImageReplacements} internal image refs`);
manifest[CASINO_HTML_REL] = `data:text/html;base64,${Buffer.from(casinoHtml, 'utf8').toString('base64')}`;

// 2. それ以外の全ファイルをそのままdata:URI化(カジノHTML自身は上で処理済みなのでスキップ)。
for (const rel of allRelPaths) {
  if (rel === CASINO_HTML_REL) continue;
  manifest[rel] = toDataUri(path.join(PUBLIC_DIR, rel));
}

const totalBytes = Object.values(manifest).reduce((sum, uri) => sum + uri.length, 0);
console.log(`[generate-single-file-manifest] manifest entries: ${Object.keys(manifest).length}, approx ${(totalBytes / 1024 / 1024).toFixed(1)}MB of data:URI text`);

mkdirSync(OUT_DIR, { recursive: true });
const header = `// 自動生成ファイル(scripts/generate-single-file-manifest.mjsが生成、コミットしない)。\nexport const ASSET_MANIFEST: Record<string, string> = {\n`;
const body = Object.entries(manifest)
  .map(([key, uri]) => `  ${JSON.stringify(key)}: ${JSON.stringify(uri)},`)
  .join('\n');
const footer = `\n};\n`;
writeFileSync(OUT_FILE, header + body + footer, 'utf8');
console.log(`[generate-single-file-manifest] wrote ${OUT_FILE}`);

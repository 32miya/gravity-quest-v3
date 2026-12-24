// ワールド(フィールド)上に城スプライトを重ねる配置データ。
// 各フィールドマップの「城への入口タイル」に合わせて、城スプライトの
// 足元中央(origin 0.5,1)をそのタイルへ置き、城は上方向(北)へ伸びる。
//
// 入口座標は public/data/maps.json の exits(toMapが城)から特定したもの:
//   map_field_0_0 (40,43) -> map_castle_north     (氷結城ノルド)
//   map_field_6_0 (18,26) -> map_castle_kagane    (白銅城カガネ)
//   map_field_7_0 (22,18) -> map_castle_zarmo     (ザーモの氷墓)
//   map_field_8_4 (22,22) -> map_castle_estoria   (木宮エストリア)
//   map_field_3_7 (22,22) -> map_castle_deserta   (炎陽城デセルタ)
// ※魔王城(map_field_4_4)・死の城(map_field_north_2)・エニシア城(町)は
//   入口がマップ上端(城が画面外)のため、別途の配置調整が必要で今回は未対応。

export interface CastleOverlay {
  key: string; // BootSceneでloadした城画像のテクスチャキー
  tileX: number;
  tileY: number;
  scale?: number; // 省略時1(素材の実寸)
}

// 【フィールド配置は一旦撤去】
// 城への入口はすべて単なる「階段タイル(21)」で、フィールド側に城の footprint が無い。
// そこへ3/4視点の大きな城スプライトを重ねると、周囲の水・山・砂にはみ出して浮いて見え、
// 階段(実際の侵入口)と城の絵がズレる(ユーザー報告:「城のグラフィックと侵入場所が違う」)。
// そのため現状は配置なし。城素材(public/assets/castles)と描画機構は残してあるので、
// ワールドマップ(ちず)上のアイコン表示や入場時の一枚絵など、トップダウン地形と
// 競合しない見せ方で今後活用する。
export const CASTLE_OVERLAYS: Record<string, CastleOverlay[]> = {};

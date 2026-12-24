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

export const CASTLE_OVERLAYS: Record<string, CastleOverlay[]> = {
  map_field_0_0: [{ key: 'castle_nord', tileX: 40, tileY: 43 }],
  map_field_6_0: [{ key: 'castle_kagane', tileX: 18, tileY: 26 }],
  map_field_7_0: [{ key: 'castle_zamo', tileX: 22, tileY: 18 }],
  map_field_8_4: [{ key: 'castle_estoria', tileX: 22, tileY: 22 }],
  map_field_3_7: [{ key: 'castle_deserta', tileX: 22, tileY: 22 }],
};

// 旧版のshowWorldMap()/_gqWorldMapPos()/getCurrentWorldPos()を移植したもの。
// 一枚絵の世界地図(旧版がローカルに保持していた実画像、CDN非依存)上に、
// 各map_field_X_Yグリッド座標を逆距離加重(IDW)補間でマッピングする。

// グリッド座標(gx,gy) → 世界地図の画像上の位置(%)の対応表。
export const WM_ANCHORS: Record<string, [number, number]> = {
  '2,2': [50, 44], '0,0': [9, 8], '7,0': [87, 8], '6,0': [68, 24], '8,4': [93, 35],
  '3,7': [53, 71], '4,4': [89, 63], '4,0': [50, 18], '5,3': [65, 30], '2,6': [70, 78],
  '0,4': [9, 33], '8,0': [95, 22], '8,3': [91, 47], '5,5': [58, 55], '3,6': [37, 65],
  '5,7': [63, 85], '1,8': [13, 87], '0,6': [20, 75], '8,8': [85, 87], '2,3': [46, 52],
  '3,0': [60, 12], '1,3': [36, 48], '4,1': [66, 30], '5,0': [32, 10], '6,1': [37, 18],
  '8,2': [85, 40], '6,3': [73, 32], '7,5': [80, 43], '4,6': [40, 68], '6,7': [60, 90],
  '1,6': [22, 75], '0,7': [8, 58], '2,8': [12, 87], '1,1': [40, 15],
};

// グリッド座標(gx,gy)に対応する画像上の位置(%)を求める。アンカーに無い座標は
// 周辺アンカーからの逆距離加重(IDW)補間で近似する(旧版と同じ式)。
export function worldMapPos(gx: number, gy: number): [number, number] {
  const key = `${gx},${gy}`;
  const exact = WM_ANCHORS[key];
  if (exact) return exact;
  let sumW = 0;
  let sumX = 0;
  let sumY = 0;
  for (const k of Object.keys(WM_ANCHORS)) {
    const [axStr, ayStr] = k.split(',');
    const ax = Number(axStr);
    const ay = Number(ayStr);
    const d = Math.hypot(gx - ax, gy - ay);
    const w = 1 / Math.pow(Math.max(d, 0.15), 2);
    const [ax2, ay2] = WM_ANCHORS[k];
    sumW += w;
    sumX += w * ax2;
    sumY += w * ay2;
  }
  return [sumX / sumW, sumY / sumW];
}

// 旧版のgetCurrentWorldPos()を移植。map_field_X_Y形式でない場所(町・ダンジョン等)は
// 大まかな地方グリッド座標にフォールバックする。
export function currentWorldPos(mapId: string, lastFieldMapId: string | null): { x: number; y: number } {
  if (!mapId) return { x: 2, y: 2 };
  const fieldMatch = mapId.match(/^map_field_(\d+)_(\d+)/);
  if (fieldMatch) return { x: Number(fieldMatch[1]), y: Number(fieldMatch[2]) };
  if (mapId.startsWith('map_ocean_')) {
    const lastMatch = lastFieldMapId?.match(/^map_field_(\d+)_(\d+)/);
    if (lastMatch) return { x: Number(lastMatch[1]), y: Number(lastMatch[2]) };
    return { x: 2, y: 2 };
  }
  if (mapId.includes('castle_north')) return { x: 0, y: 0 };
  if (mapId.includes('town') || mapId.includes('castle')) return { x: 2, y: 2 };
  if (mapId.includes('dungeon') || mapId.includes('cave')) return { x: 2, y: 0 };
  if (mapId.includes('shrine')) return { x: 2, y: 3 };
  if (mapId.includes('nord') || mapId.includes('north')) return { x: 5, y: 0 };
  if (mapId.includes('south') || mapId.includes('coral')) return { x: 6, y: 7 };
  if (mapId.includes('east') || mapId.includes('estoria')) return { x: 7, y: 4 };
  if (mapId.includes('frost') || mapId.includes('west')) return { x: 1, y: 6 };
  return { x: 2, y: 2 };
}

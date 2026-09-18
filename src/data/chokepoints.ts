// 徘徊NPC(npcWander.ts)がマップの「唯一の通路」に居座って通行不能にしてしまう
// 不具合(2026-09-18、ユーザー報告)への対処。タイルのみ(NPC/装飾は無視)を対象に
// グラフの関節点(articulation point)を求め、そこを塞がれると連結性が壊れる
// タイルの集合を返す。徘徊移動(tickNpcWander())はこの集合に含まれるタイルへは
// 進入しないようにする。関節点はタイルの静的な形状だけで決まるため、マップごとに
// 一度計算してキャッシュすれば十分(装飾の設置状況が変わっても再計算は不要)。
export function computeChokepoints(
  width: number,
  height: number,
  isBlocked: (x: number, y: number) => boolean
): Set<string> {
  const idx = (x: number, y: number) => y * width + x;
  const disc = new Int32Array(width * height).fill(-1);
  const low = new Int32Array(width * height).fill(-1);
  const isArticulation = new Uint8Array(width * height);
  let timer = 0;
  const DIRS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  // 再帰DFSはグリッドが大きい場合にスタックオーバーフローしうるため、
  // 明示スタックによる反復DFSで実装する。
  for (let sy = 0; sy < height; sy++) {
    for (let sx = 0; sx < width; sx++) {
      if (isBlocked(sx, sy) || disc[idx(sx, sy)] !== -1) continue;
      // frame: [x, y, parentX, parentY, neighborIdx, childCount]
      const stack: [number, number, number, number, number, number][] = [[sx, sy, -1, -1, 0, 0]];
      disc[idx(sx, sy)] = low[idx(sx, sy)] = timer++;
      while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        const [x, y, px, py, dirStart] = frame;
        let advanced = false;
        for (let di = dirStart; di < 4; di++) {
          frame[4] = di + 1;
          const [dx, dy] = DIRS[di];
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || isBlocked(nx, ny)) continue;
          if (nx === px && ny === py) continue; // 親へは戻らない(多重辺は同一の親エッジのみ除外)
          if (disc[idx(nx, ny)] === -1) {
            disc[idx(nx, ny)] = low[idx(nx, ny)] = timer++;
            frame[5]++; // childCount(ルートの関節点判定用)
            stack.push([nx, ny, x, y, 0, 0]);
            advanced = true;
            break;
          } else {
            low[idx(x, y)] = Math.min(low[idx(x, y)], disc[idx(nx, ny)]);
          }
        }
        if (advanced) continue;
        // xの子の探索が終わった → 親へ低リンクを伝播し、関節点判定
        stack.pop();
        if (px >= 0) {
          low[idx(px, py)] = Math.min(low[idx(px, py)], low[idx(x, y)]);
          const parentIsRoot = stack.length === 1 && stack[0][0] === px && stack[0][1] === py;
          if (!parentIsRoot && low[idx(x, y)] >= disc[idx(px, py)]) {
            isArticulation[idx(px, py)] = 1;
          }
          if (parentIsRoot && stack[0][5] > 1) {
            isArticulation[idx(px, py)] = 1;
          }
        }
      }
    }
  }

  const result = new Set<string>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isArticulation[idx(x, y)]) result.add(`${x},${y}`);
    }
  }
  return result;
}

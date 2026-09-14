import { TILE } from './tileIds';
import { GameState } from '../state/GameState';
import { MapRegistry } from './MapRegistry';

// 旧版のexecuteBattle()内のバトル背景解決ロジック(index.html 16256〜16279行)を
// そのまま移植したもの。マップ種別(城下町/砂漠/洞窟/塔・祠/雪原/森/海上/山)や
// 偽王討伐編の特殊ケース、最終決戦の専用背景まで、実際に使われている
// 分岐条件をここに集約する。日照(昼夜)による森背景の切り替えは、v3には
// まだ昼夜サイクル自体が実装されていないため、常に昼(forest_day)を使う。
const SNOW_BATTLE_MAP_IDS = [
  'field_0_5',
  'field_0_6',
  'field_0_7',
  'field_0_8',
  'field_1_5',
  'field_1_6',
  'field_1_7',
  'field_1_8',
  'field_2_5',
  'field_2_6',
  'field_2_7',
  'field_2_8',
];

// 旧版のif(fixedEnemies){ if(fixedEnemies.some(id => id.includes('demon') || ... )) }相当。
// スクリプトされたボス戦(defeatKey/固定敵)のみ対象とし、ランダムエンカウントには適用しない。
function isDemonCastleBoss(monster: { id: string; name: string }): boolean {
  return (
    monster.id.includes('demon') ||
    monster.id.includes('maou') ||
    monster.id.includes('_final') ||
    monster.name.includes('グラ王')
  );
}

export function resolveBattleBgKey(monster: { id: string; name: string }, isFixedEncounter: boolean): string {
  const state = GameState.instance;
  const mapId = state.currentMapId || '';

  if (isFixedEncounter && isDemonCastleBoss(monster)) return 'final';

  // 偽王討伐編: グラ城・城下エニシアは魔王城と同じバトル背景
  if (
    state.flags.flag_2nd_maou_cleared &&
    !state.flags.last_boss_defeated &&
    (mapId.includes('town_01') || (mapId.includes('castle_01') && !mapId.includes('demon')))
  ) {
    return 'demon';
  }

  const isSnowMap = SNOW_BATTLE_MAP_IDS.some((s) => mapId.includes(s));

  if (mapId.includes('demon') || mapId.includes('death') || mapId.includes('maou')) return 'demon';
  if (mapId.includes('dungeon') || mapId.includes('cave')) return 'dungeon';
  if (mapId.includes('tower') || mapId.includes('shrine')) return 'tower';

  if (/^map_field_\d+_\d+$/.test(mapId)) {
    const map = MapRegistry.get(mapId);
    const tile = map ? map.tiles[state.posY]?.[state.posX] : undefined;
    if (isSnowMap && (tile === TILE.GRASS || tile === TILE.TALL_GRASS || tile === TILE.DESERT)) return 'snow';
    if (tile === TILE.WATER) return 'sea';
    if (tile === TILE.DESERT) return 'desert';
    if (tile === TILE.TALL_GRASS) return 'forest_day';
    if (tile === TILE.MOUNTAIN) return 'mountain';
    return 'default';
  }
  if (isSnowMap) return 'snow';
  if (mapId.includes('desert') || mapId.includes('sabaku') || mapId.startsWith('map_field_4_')) return 'desert';
  if (mapId.includes('mountain') || mapId === 'map_field_north_2') return 'mountain';
  return 'default';
}

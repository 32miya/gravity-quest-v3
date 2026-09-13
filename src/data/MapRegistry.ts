import type { FieldMapDef, RawMapFile } from './types';

// 旧版を実機起動して集めた本物のマップデータ(public/data/maps.json)を
// 一度だけ読み込み、FieldMapDefへ変換してキャッシュするレジストリ。
// NPCの「message」は旧版では巨大なid文字列マッチのディスパッチ(数千行)が
// 個別に台詞を持たせている構造で、それ自体は別スコープの移植作業のため、
// ここでは name から生成する仮メッセージで代用する。
class MapRegistryImpl {
  private raw: RawMapFile | null = null;
  private cache = new Map<string, FieldMapDef>();

  setRawData(raw: RawMapFile): void {
    this.raw = raw;
    this.cache.clear();
  }

  has(mapId: string): boolean {
    return !!this.raw && (mapId in this.raw || this.resolveAlias(mapId) !== null);
  }

  // 旧版のloadExternalData()と同じ緩いID解決(map_接頭辞の有無を吸収する)
  private resolveAlias(mapId: string): string | null {
    if (!this.raw) return null;
    if (this.raw[mapId]) return mapId;
    if (this.raw['map_' + mapId]) return 'map_' + mapId;
    if (mapId.startsWith('map_') && this.raw[mapId.slice(4)]) return mapId.slice(4);
    return null;
  }

  get(mapId: string): FieldMapDef | null {
    if (!this.raw) return null;
    const resolved = this.resolveAlias(mapId) ?? (this.raw[mapId] ? mapId : null);
    if (!resolved) return null;
    const cached = this.cache.get(resolved);
    if (cached) return cached;

    const entry = this.raw[resolved];
    const def: FieldMapDef = {
      id: entry.id,
      name: entry.name,
      widthTiles: entry.width,
      heightTiles: entry.height,
      tiles: entry.tiles,
      npcs: entry.npcs.map((n) => ({
        id: n.id,
        name: n.name,
        tileX: n.tileX,
        tileY: n.tileY,
        message: '……。',
      })),
      exits: entry.exits,
      encounterMonsterIds: entry.encounters,
    };
    this.cache.set(resolved, def);
    return def;
  }
}

export const MapRegistry = new MapRegistryImpl();

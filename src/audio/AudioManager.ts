import Phaser from 'phaser';
import { isFieldLikeMapId } from '../data/tileIds';

// 旧版のAudioManager/updateBGM()を移植したもの。旧版はBGM/SEとも全てローカル
// 音源(audio/配下、CDN非依存)だったため、そのまま同じファイルを使える。
// BGMはファイルサイズが大きい(数百KB〜5MB)ため、起動時に全曲まとめて
// プリロードするとスマホ回線で最初の読み込みが重くなる。そのためSEのみ
// BootSceneで一括プリロードし、BGMは必要になったシーンでその場読み込みする
// (Phaserのload.audio()はpreload()以外の任意のタイミングでも呼べる)。
const BGM_FILES: Record<string, string> = {
  title: 'bgm_title.mp3',
  town: 'bgm_town.mp3',
  castle: 'bgm_castle.mp3',
  demon_castle: 'bgm_demon_castle.mp3',
  market: 'bgm_market.mp3',
  dungeon: 'bgm_dungeon.mp3',
  tower: 'bgm_tower.mp3',
  field_early: 'bgm_field_early.mp3',
  field_late: 'bgm_field_late.mp3',
  battle_normal: 'bgm_battle_normal.mp3',
  battle_boss: 'bgm_battle_boss.mp3',
  battle_final: 'bgm_battle_final.mp3',
  game_over: 'bgm_game_over.mp3',
  ending: 'bgm_ending.mp3',
};

export const SE_FILES: Record<string, string> = {
  cursor: 'se_cursor.mp3',
  decision: 'se_decision.mp3',
  cancel: 'se_cancel.mp3',
  level_up: 'se_level_up.mp3',
  magic_cast: 'se_magic_cast.mp3',
  heal: 'se_heal.mp3',
  magic_heal: 'se_magic_heal_2.mp3',
  stair: 'se_stair.mp3',
  inn: 'se_inn.mp3',
  church: 'se_church.mp3',
  poison: 'se_poison.mp3',
};

class AudioManagerImpl {
  private currentBgmKey: string | null = null;
  private currentBgm: Phaser.Sound.BaseSound | null = null;
  private loadingBgmKey: string | null = null;

  preloadSe(scene: Phaser.Scene): void {
    Object.entries(SE_FILES).forEach(([key, file]) => scene.load.audio('se_' + key, `assets/audio/${file}`));
  }

  playSe(scene: Phaser.Scene, key: string): void {
    if (!scene.cache.audio.exists('se_' + key)) return;
    scene.sound.play('se_' + key, { volume: 0.7 });
  }

  // 旧版のupdateBGM()のマップ種別判定をそのまま移植(祠だけは対応する音源
  // ファイルが手元に無いため、近い雰囲気のdungeonへフォールバックしている)。
  bgmKeyForMap(mapId: string): string {
    if (mapId.includes('eden')) return 'town';
    if (mapId.includes('castle')) {
      if (mapId.includes('demon') || mapId.includes('death')) return 'demon_castle';
      return 'castle';
    }
    if (mapId.includes('town') || mapId.includes('village')) return 'town';
    if (mapId.includes('market') || mapId.includes('bazaar')) return 'market';
    if (mapId.includes('shrine')) return 'dungeon';
    if (
      mapId.includes('dungeon') ||
      mapId.includes('cave') ||
      mapId.includes('ruin') ||
      mapId.includes('temple') ||
      mapId.includes('fortress') ||
      mapId.includes('darkspire')
    ) {
      return 'dungeon';
    }
    if (mapId.includes('tower')) return 'tower';
    if (isFieldLikeMapId(mapId)) {
      return mapId.includes('death') || mapId.includes('demon') ? 'field_late' : 'field_early';
    }
    return 'field_early';
  }

  playBgm(scene: Phaser.Scene, key: string): void {
    if (this.currentBgmKey === key || this.loadingBgmKey === key) return;
    const soundKey = 'bgm_' + key;
    const file = BGM_FILES[key];
    if (!file) return;

    if (scene.cache.audio.exists(soundKey)) {
      this.reallyPlay(scene, key, soundKey);
      return;
    }
    this.loadingBgmKey = key;
    scene.load.audio(soundKey, `assets/audio/${file}`);
    scene.load.once(`filecomplete-audio-${soundKey}`, () => {
      this.loadingBgmKey = null;
      // ロード完了までの間に別のBGM要求で上書きされていたら再生しない
      if (this.currentBgmKey !== key) this.reallyPlay(scene, key, soundKey);
    });
    if (!scene.load.isLoading()) scene.load.start();
  }

  private reallyPlay(scene: Phaser.Scene, key: string, soundKey: string): void {
    this.currentBgm?.stop();
    this.currentBgmKey = key;
    this.currentBgm = scene.sound.add(soundKey, { loop: true, volume: 0.4 });
    this.currentBgm.play();
  }

  stopBgm(): void {
    this.currentBgm?.stop();
    this.currentBgmKey = null;
  }
}

export const AudioManager = new AudioManagerImpl();

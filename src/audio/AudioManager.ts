import Phaser from 'phaser';
import { isFieldLikeMapId } from '../data/tileIds';
import { assetUrl } from '../util/assetManifest';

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
  // 旧版のSOUND_DATABASE.se(index.html 714〜747行)には実在するが、
  // これまでのセッションでは未移植だった20件。呪文詠唱時の属性別SE選択
  // (index.html 2632〜2645行のupdateMagicEffect相当)・メニュー/台帳を
  // 開いた時の効果音・状態異常治療アイテムの専用音として使用する。
  menu_open: 'se_menu_open.mp3',
  window_open: 'se_window_open.mp3',
  magic_fire: 'se_magic_fire.mp3',
  magic_ice_1: 'se_magic_ice_1.mp3',
  magic_ice_2: 'se_magic_ice_2.mp3',
  magic_ice_3: 'se_magic_ice_3.mp3',
  magic_lightning_1: 'se_magic_lightning_1.mp3',
  magic_lightning_2: 'se_magic_lightning_2.mp3',
  magic_lightning_3: 'se_magic_lightning_3.mp3',
  magic_lightning_4: 'se_magic_lightning_4.mp3',
  magic_dark: 'se_magic_dark.mp3',
  magic_holy: 'se_magic_holy.mp3',
  magic_wind: 'se_magic_wind.mp3',
  magic_explosion: 'se_magic_explosion.mp3',
  magic_heal_1: 'se_magic_heal_1.mp3',
  magic_heal_3: 'se_magic_heal_3.mp3',
  status_cure: 'se_status_cure.mp3',
  magic_reflect: 'se_magic_reflect.mp3',
  hp_drain: 'se_hp_drain.mp3',
  buff: 'se_buff.mp3',
};

// 呪文詠唱時の属性別SE選択(index.html 2632〜2645行を移植)。
// tier(1〜4、強さの目安)によって同系統内で異なる音を鳴らす呪文がある
// (氷/雷/回復)。旧版のtier判定式(value/mp/id末尾の正規表現)もそのまま移植。
function spellTier(spell: { id: string; mp: number; value: number }): number {
  const { id, mp, value } = spell;
  if (value >= 200 || mp >= 28 || /zun$|zoma$|mahyado|gon$|kuro$|naz$|zaorn$|deinn$|min$|ultima/.test(id)) return 4;
  if (value >= 100 || mp >= 16 || /ra$|zon$|behoma$|behoima$|begirama$/.test(id)) return 3;
  if (value >= 40 || mp >= 7 || /mi$|ma$|daruko|darko|behoimi$|imi$/.test(id)) return 2;
  return 1;
}

export function spellCastSeKey(spell: { id: string; type: string; target: string; element: string; mp: number; value: number }): string | null {
  const { id, type, target, element } = spell;
  const tier = spellTier(spell);
  if (element === 'fire' || id.includes('mera')) return 'magic_fire';
  if (element === 'ice' || id.includes('hya')) return `magic_ice_${Math.min(3, tier)}`;
  if (element === 'lightning' || id.includes('gira') || id.includes('begi')) return `magic_lightning_${tier}`;
  if (element === 'wind' || id.includes('bagi')) return 'magic_wind';
  if (id.includes('io') || element === 'explosion') return 'magic_explosion';
  if (id.includes('doru') || id.includes('dol') || element === 'dark') return 'magic_dark';
  if (type === 'heal' || /hoi|beho|zaorn|kiari|shana/.test(id) || (id.includes('zao') && !id.includes('zaorn'))) return `magic_heal_${Math.min(3, tier)}`;
  if (element === 'light' && type === 'attack') return 'magic_holy';
  if (type === 'support' && (target === 'ally' || target === 'allies')) return 'buff';
  if (type === 'attack' || type === 'support') return 'magic_cast';
  return null;
}

class AudioManagerImpl {
  private currentBgmKey: string | null = null;
  private currentBgm: Phaser.Sound.BaseSound | null = null;
  private loadingBgmKey: string | null = null;
  // 旧版のAudioManager.masterVolume/isMuted+仮想コントローラーの音量スライダー
  // (index.html #volume-slider、value=0.7が既定)を移植したもの。Phaserの
  // サウンドマネージャーはゲーム全体で単一インスタンスのため、ここで
  // volume/muteを一括制御すれば全SE/BGMに反映される。
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;
  private masterVolume = 0.7;
  private muted = false;

  private captureSoundManager(scene: Phaser.Scene): void {
    if (!this.soundManager) {
      this.soundManager = scene.sound;
      this.soundManager.volume = this.masterVolume;
      this.soundManager.mute = this.muted;
    }
  }

  // ブラウザの自動再生ポリシーで停止(suspended)しているWebAudioのContextを
  // 再開し、Phaserのサウンドロックを解除する。さらに、ロック中にplayBgm()が
  // 呼ばれて実際には鳴っていなかったBGMを再生し直す(タイトルBGM等は最初の
  // ユーザー操作より前にplay()されるため、アンロックしただけでは鳴らないため)。
  // main.tsが最初のユーザー操作(pointerdown/touchstart/keydown/click)で呼ぶ。
  unlockAndResumeBgm(): void {
    const sm = this.soundManager as (Phaser.Sound.BaseSoundManager & {
      context?: AudioContext;
      unlock?: () => void;
    }) | null;
    if (!sm) return;
    if (sm.context && sm.context.state === 'suspended') {
      void sm.context.resume();
    }
    if (typeof sm.unlock === 'function') sm.unlock();
    // ロック中にplay()したが鳴っていないBGMを再生し直す。
    const bgm = this.currentBgm;
    if (bgm && !bgm.isPlaying) {
      bgm.play({ loop: true, volume: 0.4 });
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = volume;
    if (this.soundManager) this.soundManager.volume = volume;
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.soundManager) this.soundManager.mute = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  preloadSe(scene: Phaser.Scene): void {
    this.captureSoundManager(scene);
    Object.entries(SE_FILES).forEach(([key, file]) => scene.load.audio('se_' + key, assetUrl(`assets/audio/${file}`)));
  }

  // 再生の直前にContextがsuspendedなら念のためresumeを試みる
  // (初回アンロック後は常にrunningなので実質何もしないが、保険)。
  private ensureContextRunning(scene: Phaser.Scene): void {
    const sm = scene.sound as Phaser.Sound.BaseSoundManager & { context?: AudioContext };
    if (sm.context && sm.context.state === 'suspended') void sm.context.resume();
  }

  playSe(scene: Phaser.Scene, key: string): void {
    if (!scene.cache.audio.exists('se_' + key)) return;
    this.ensureContextRunning(scene);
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
    scene.load.audio(soundKey, assetUrl(`assets/audio/${file}`));
    scene.load.once(`filecomplete-audio-${soundKey}`, () => {
      this.loadingBgmKey = null;
      // ロード完了までの間に別のBGM要求で上書きされていたら再生しない
      if (this.currentBgmKey !== key) this.reallyPlay(scene, key, soundKey);
    });
    if (!scene.load.isLoading()) scene.load.start();
  }

  private reallyPlay(scene: Phaser.Scene, key: string, soundKey: string): void {
    this.ensureContextRunning(scene);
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

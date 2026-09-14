import { AudioManager } from '../audio/AudioManager';

// 旧版のtoggleVolume()/closeVolumeSlider()/#volume-slider inputハンドラ
// (index.html該当箇所)を移植したもの。ミュートボタンはスライダーの
// 表示/非表示を切り替えるだけで、実際の音量/ミュート状態はスライダーの
// input操作で決まる(値0で🔇、0.5以下で🔉、それ以外は🔊)。
export function initVolumeControl(): void {
  const muteBtn = document.getElementById('btn-mute');
  const container = document.getElementById('volume-slider-container');
  const slider = document.getElementById('volume-slider') as HTMLInputElement | null;
  if (!muteBtn || !container || !slider) return;

  slider.value = String(AudioManager.getMasterVolume());

  const toggleSlider = (e: Event) => {
    e.preventDefault();
    container.style.display = container.style.display === 'block' ? 'none' : 'block';
  };
  muteBtn.addEventListener('mousedown', toggleSlider);
  muteBtn.addEventListener('touchstart', toggleSlider, { passive: false });

  const applyVolume = (val: number) => {
    AudioManager.setMasterVolume(val);
    AudioManager.setMuted(val === 0);
    muteBtn.textContent = val === 0 ? '🔇' : val <= 0.5 ? '🔉' : '🔊';
  };
  slider.addEventListener('input', () => applyVolume(parseFloat(slider.value)));
  applyVolume(parseFloat(slider.value));

  document.addEventListener('mousedown', (e) => {
    if (container.style.display === 'block' && !container.contains(e.target as Node) && e.target !== muteBtn) {
      container.style.display = 'none';
    }
  });
  document.addEventListener('touchstart', (e) => {
    if (container.style.display === 'block' && !container.contains(e.target as Node) && e.target !== muteBtn) {
      container.style.display = 'none';
    }
  });
}

import Phaser from 'phaser';

// 旧版のshowCustomDialog('prompt', ...)はブラウザ標準のwindow.prompt()ではなく
// 自前のモーダルウィンドウ(ゲーム画面中央に表示される#dialog-overlay)だった。
// v3は名前入力/ふっかつのじゅもん入力の両方をwindow.prompt()で代用していたが、
// ブラウザ全体の中央に出るためゲーム画面(レターボックス時は中央より小さい
// 領域)とずれて見える不具合があった。PhaserのDOM要素機能でゲーム画面基準の
// 中央に確実に表示されるモーダルを実装する。
export function showTextInputModal(
  scene: Phaser.Scene,
  message: string,
  defaultValue = '',
  maxLength?: number
): Promise<string | null> {
  return new Promise((resolve) => {
    const { width, height } = scene.scale;

    const container = document.createElement('div');
    container.style.cssText = `
      width: ${Math.round(width * 0.82)}px;
      background: rgba(10, 10, 20, 0.95);
      border: 2px solid #ffe080;
      border-radius: 10px;
      padding: 18px 20px;
      box-sizing: border-box;
      font-family: sans-serif;
      display: flex;
      flex-direction: column;
      gap: 12px;
      pointer-events: auto;
    `;

    const msgEl = document.createElement('div');
    msgEl.textContent = message;
    msgEl.style.cssText = `
      color: #ffffff;
      font-size: 14px;
      white-space: pre-line;
      text-align: center;
      line-height: 1.5;
    `;
    container.appendChild(msgEl);

    const input = document.createElement('input');
    input.type = 'text';
    input.value = defaultValue;
    if (maxLength) input.maxLength = maxLength;
    input.style.cssText = `
      font-size: 16px;
      padding: 8px 10px;
      border-radius: 6px;
      border: 1px solid #ffe080;
      background: #ffffff;
      color: #000000;
      text-align: center;
      box-sizing: border-box;
      width: 100%;
    `;
    container.appendChild(input);

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display: flex; gap: 10px; justify-content: center;';
    const okBtn = document.createElement('button');
    okBtn.textContent = 'けってい';
    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = 'やめる';
    [okBtn, cancelBtn].forEach((btn) => {
      btn.style.cssText = `
        font-size: 14px;
        padding: 8px 18px;
        border-radius: 6px;
        border: 1px solid #ffffff;
        background: rgba(255,255,255,0.15);
        color: #ffffff;
        cursor: pointer;
      `;
    });
    btnRow.appendChild(okBtn);
    btnRow.appendChild(cancelBtn);
    container.appendChild(btnRow);

    const dom = scene.add.dom(width / 2, height / 2, container).setDepth(1000);

    const finish = (value: string | null) => {
      dom.destroy();
      resolve(value);
    };

    okBtn.addEventListener('click', () => finish(input.value));
    cancelBtn.addEventListener('click', () => finish(null));
    input.addEventListener('keydown', (e) => {
      // PhaserのSceneキーボードリスナーへ矢印キー等が伝播して裏でカーソルが
      // 動いてしまわないよう、モーダル操作中は伝播を止める。
      e.stopPropagation();
      if (e.key === 'Enter') finish(input.value);
      else if (e.key === 'Escape') finish(null);
    });

    input.focus();
    input.select();
  });
}

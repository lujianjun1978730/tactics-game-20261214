// Mouse and keyboard input, translated into tile clicks and commands.
import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import { BUTTONS, W, H } from './render.js';

export function attachInput(canvas, handlers) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (W / rect.width),
      y: (event.clientY - rect.top) * (H / rect.height),
    };
  }

  function tileAt(px, py) {
    const x = Math.floor((px - BOARD_X) / TILE);
    const y = Math.floor((py - BOARD_Y) / TILE);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  }

  function buttonAt(px, py) {
    const panelX = 896;
    const w = W - panelX - 28;
    const by = BOARD_Y + ROWS * TILE - 118;
    if (py < by || py > by + 46) return null;
    for (let i = 0; i < BUTTONS.length; i++) {
      const bx = panelX + 18 + i * ((w - 36) / 3);
      const bw = (w - 48) / 3;
      if (px >= bx && px <= bx + bw) return BUTTONS[i].id;
    }
    return null;
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    handlers.onHover(tileAt(p.x, p.y));
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => {
    const p = toCanvas(event);
    const button = buttonAt(p.x, p.y);
    if (button) { handlers.onButton(button); return; }
    const tile = tileAt(p.x, p.y);
    if (tile) handlers.onTile(tile.x, tile.y);
    else handlers.onAnyClick();
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    handlers.onKey(key);
  });
}

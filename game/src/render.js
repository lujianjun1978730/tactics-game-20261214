// Canvas rendering: painted board, distinct unit silhouettes, range
// overlays that never hide the board, turn-order strip and side panel.
import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TERRAIN, TILE } from './config.js';
import { abilityRange, previewAttack } from './combat.js';
import { activeUnit, inRange, reachableTiles, terrainAt, threatTiles, unitAt } from './world.js';
import { tileHash } from './random.js';

export const W = 1280;
export const H = 800;
const PANEL_X = 896;

export function tileCenter(x, y) {
  return [BOARD_X + x * TILE + TILE / 2, BOARD_Y + y * TILE + TILE / 2];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state, x, y) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const ch = state.map[y][x];
  const checker = (x + y) % 2 === 0;
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  if (ch === '~') { grad.addColorStop(0, '#3d7ea6'); grad.addColorStop(1, '#2c5f82'); }
  else if (ch === '#') { grad.addColorStop(0, '#8d8578'); grad.addColorStop(1, '#6f675c'); }
  else if (ch === 'F') { grad.addColorStop(0, checker ? '#4a7a44' : '#43703e'); grad.addColorStop(1, '#3a6336'); }
  else if (ch === 'H') { grad.addColorStop(0, '#9a8a5e'); grad.addColorStop(1, '#7d6f4a'); }
  else if (ch === '*') { grad.addColorStop(0, '#a89a7c'); grad.addColorStop(1, '#8a7c60'); }
  else { grad.addColorStop(0, checker ? '#6da356' : '#649a4f'); grad.addColorStop(1, checker ? '#5c8f49' : '#558544'); }
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  // Seeded speckles so the meadow is not flat colour.
  ctx.fillStyle = 'rgba(255,255,240,0.10)';
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const sy = py + 6 + tileHash(y, x, i + 9) * (TILE - 12);
    ctx.fillRect(sx, sy, 3, 2);
  }

  if (ch === 'F') {
    for (const [ox, oy, s] of [[22, 30, 1], [50, 22, 0.8], [38, 52, 0.9]]) {
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(px + ox - 2, py + oy + 12 * s, 4, 8 * s);
      ctx.fillStyle = '#2e5c33';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 18 * s);
      ctx.lineTo(px + ox + 14 * s, py + oy + 14 * s);
      ctx.lineTo(px + ox - 14 * s, py + oy + 14 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a7340';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 18 * s);
      ctx.lineTo(px + ox + 8 * s, py + oy + 6 * s);
      ctx.lineTo(px + ox - 8 * s, py + oy + 6 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(60,48,28,0.55)';
    ctx.lineWidth = 3;
    for (const r of [26, 17, 9]) {
      ctx.beginPath();
      ctx.arc(px + TILE / 2, py + TILE * 0.72, r, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 14);
    ctx.lineTo(px + TILE / 2 + 7, py + 26);
    ctx.lineTo(px + TILE / 2 - 7, py + 26);
    ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    ctx.strokeStyle = 'rgba(220,240,255,0.5)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 22 + tileHash(x, y, i) * 6;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 8) {
        const yy = wy + Math.sin((wx + x * 30 + i * 17) / 9) * 3;
        if (wx === 0) ctx.moveTo(px + wx, yy); else ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
  } else if (ch === '#') {
    ctx.fillStyle = '#7a7264';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 62); ctx.lineTo(px + 30, py + 18);
    ctx.lineTo(px + 48, py + 40); ctx.lineTo(px + 62, py + 62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#948b7a';
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 18); ctx.lineTo(px + 40, py + 34);
    ctx.lineTo(px + 26, py + 40);
    ctx.closePath(); ctx.fill();
  } else if (ch === '*') {
    ctx.strokeStyle = '#6e6046';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 8, py + 8, TILE - 16, TILE - 16);
    ctx.fillStyle = '#6e6046';
    for (const [cx, cy] of [[8, 8], [TILE - 16, 8], [8, TILE - 16], [TILE - 16, TILE - 16]]) {
      ctx.fillRect(px + cx, py + cy, 8, 8);
    }
    ctx.fillStyle = '#c8402e';
    ctx.beginPath();
    ctx.moveTo(px + TILE / 2, py + 16);
    ctx.lineTo(px + TILE / 2 + 16, py + 22);
    ctx.lineTo(px + TILE / 2, py + 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a3f2c';
    ctx.fillRect(px + TILE / 2 - 1.5, py + 14, 3, 34);
  }
  ctx.strokeStyle = 'rgba(30,45,25,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// One silhouette per class: cloak colour, headgear and weapon all differ.
function drawUnit(ctx, state, u, time) {
  const [cx0, cy0] = tileCenter(u.px, u.py);
  const shake = u.shake > 0 ? Math.sin(time * 60) * 3 * u.shake : 0;
  const cx = cx0 + shake;
  const isActive = state.activeId === u.id;
  const bob = isActive ? Math.sin(time * 5) * 2.5 : 0;
  const cy = cy0 + bob;
  const c = CLASSES[u.cls];

  // Side ring + active halo.
  ctx.beginPath();
  ctx.ellipse(cx, cy + 26, 24, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fill();
  ctx.lineWidth = isActive ? 4 : 2.5;
  ctx.strokeStyle = isActive ? '#ffd75e' : u.side === 'party' ? '#57b6ff' : '#ff6b5e';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 26, 24, 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  const grey = u.acted && u.side === 'party' && !isActive;
  ctx.save();
  if (grey) ctx.globalAlpha = 0.55;

  if (u.cls === 'wolf') {
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.ellipse(cx, cy + 8, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 22, cy - 2, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 16, cy - 8); ctx.lineTo(cx + 20, cy - 18); ctx.lineTo(cx + 24, cy - 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c.color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 22, cy + 2); ctx.lineTo(cx - 32, cy - 8); ctx.stroke();
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(cx + 26, cy - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx + 28, cy + 2); ctx.lineTo(cx + 31, cy + 7); ctx.lineTo(cx + 25, cy + 5);
    ctx.closePath(); ctx.fill();
  } else {
    // Cloak / body.
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy + 26);
    ctx.quadraticCurveTo(cx - 17, cy - 6, cx - 8, cy - 12);
    ctx.lineTo(cx + 8, cy - 12);
    ctx.quadraticCurveTo(cx + 17, cy - 6, cx + 15, cy + 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.trim;
    ctx.fillRect(cx - 15, cy + 20, 30, 4);
    // Head.
    ctx.fillStyle = u.side === 'enemy' && u.cls !== 'acolyte' ? '#a8b06a' : '#f0c8a0';
    ctx.beginPath(); ctx.arc(cx, cy - 20, 10, 0, Math.PI * 2); ctx.fill();
    // Eyes.
    ctx.fillStyle = '#2a2118';
    ctx.beginPath(); ctx.arc(cx - 3.5, cy - 20, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 3.5, cy - 20, 1.6, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#d9dee6'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    if (u.cls === 'knight' || u.cls === 'warlord') {
      // Plumed helm + sword + shield.
      ctx.fillStyle = u.cls === 'warlord' ? '#3a3f4a' : '#9fb2c8';
      ctx.beginPath(); ctx.arc(cx, cy - 23, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = u.cls === 'warlord' ? '#c8402e' : '#57b6ff';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 34); ctx.quadraticCurveTo(cx + 12, cy - 38, cx + 14, cy - 28);
      ctx.quadraticCurveTo(cx + 6, cy - 30, cx, cy - 28);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 14, cy + 6); ctx.lineTo(cx + 26, cy - 16); ctx.stroke();
      ctx.fillStyle = u.cls === 'warlord' ? '#6e2430' : '#3e6fb0';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 8); ctx.lineTo(cx - 12, cy - 8);
      ctx.lineTo(cx - 12, cy + 10); ctx.lineTo(cx - 18, cy + 18); ctx.lineTo(cx - 24, cy + 10);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.trim; ctx.lineWidth = 2; ctx.stroke();
    } else if (u.cls === 'archer' || u.cls === 'skirmisher') {
      // Hood + bow.
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(cx, cy - 22, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx + 16, cy - 2, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 16 + Math.cos(-1.25) * 17, cy - 2 + Math.sin(-1.25) * 17);
      ctx.lineTo(cx + 16 + Math.cos(1.25) * 17, cy - 2 + Math.sin(1.25) * 17);
      ctx.stroke();
    } else if (u.cls === 'mage' || u.cls === 'acolyte') {
      // Pointed hat + staff with orb.
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 26); ctx.lineTo(cx + 3, cy - 48); ctx.lineTo(cx + 13, cy - 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.trim;
      ctx.fillRect(cx - 14, cy - 28, 28, 4);
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx + 17, cy + 24); ctx.lineTo(cx + 17, cy - 22); ctx.stroke();
      ctx.fillStyle = u.cls === 'mage' ? '#ffb84d' : '#b79ce0';
      ctx.beginPath(); ctx.arc(cx + 17, cy - 27, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(cx + 15, cy - 29, 2, 0, Math.PI * 2); ctx.fill();
    } else if (u.cls === 'cleric') {
      // Circlet + mace.
      ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - 24, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx + 14, cy + 10); ctx.lineTo(cx + 22, cy - 10); ctx.stroke();
      ctx.fillStyle = '#d9dee6';
      ctx.beginPath(); ctx.arc(cx + 23, cy - 14, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6dd';
      ctx.fillRect(cx - 2, cy - 6, 4, 14);
      ctx.fillRect(cx - 6, cy - 2, 12, 4);
    } else if (u.cls === 'scout') {
      // Cap + twin daggers.
      ctx.fillStyle = c.color;
      ctx.beginPath(); ctx.arc(cx, cy - 24, 11, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 11, cy - 25, 26, 3.5);
      ctx.beginPath(); ctx.moveTo(cx - 13, cy + 4); ctx.lineTo(cx - 24, cy - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 13, cy + 4); ctx.lineTo(cx + 24, cy - 8); ctx.stroke();
    } else if (u.cls === 'brute') {
      // Horned helm + axe.
      ctx.fillStyle = '#4a4038';
      ctx.beginPath(); ctx.arc(cx, cy - 23, 11, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(cx - 10, cy - 26); ctx.quadraticCurveTo(cx - 20, cy - 30, cx - 19, cy - 38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 10, cy - 26); ctx.quadraticCurveTo(cx + 20, cy - 30, cx + 19, cy - 38); ctx.stroke();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 15, cy + 16); ctx.lineTo(cx + 24, cy - 14); ctx.stroke();
      ctx.fillStyle = '#b8c0cc';
      ctx.beginPath();
      ctx.moveTo(cx + 24, cy - 20); ctx.quadraticCurveTo(cx + 38, cy - 12, cx + 30, cy - 2);
      ctx.lineTo(cx + 22, cy - 6);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();

  if (u.flash > 0) {
    ctx.globalAlpha = Math.min(0.7, u.flash * 2.4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 24, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (u.stunned) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦ ✦', cx, cy - 44);
  }
  // HP bar + name for heroes.
  const bw = 46;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(cx - bw / 2 - 1, cy + 30, bw + 2, 8);
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#6fce62' : frac > 0.25 ? '#f0c75e' : '#ff6b5e';
  ctx.fillRect(cx - bw / 2, cy + 31, bw * frac, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, cx, cy + 38);
}

function drawOverlays(ctx, state, time) {
  const u = activeUnit(state);
  if (!u || u.side !== 'party' || state.anim) return;
  const pulse = 0.16 + Math.sin(time * 4) * 0.05;
  if (state.mode === 'move' && !u.moved) {
    const reach = reachableTiles(state, u);
    ctx.fillStyle = `rgba(87,182,255,${pulse + 0.08})`;
    for (const node of reach.values()) {
      if (node.x === u.x && node.y === u.y) continue;
      ctx.fillRect(BOARD_X + node.x * TILE + 2, BOARD_Y + node.y * TILE + 2, TILE - 4, TILE - 4);
    }
    ctx.fillStyle = 'rgba(220,240,255,0.85)';
    for (const node of reach.values()) {
      if (node.x === u.x && node.y === u.y) continue;
      const [cx, cy] = tileCenter(node.x, node.y);
      ctx.beginPath(); ctx.arc(cx, cy + 24, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.mode === 'attack' || state.mode === 'ability' || (state.mode === 'move' && u.moved)) {
    const isAbility = state.mode === 'ability';
    const range = isAbility ? abilityRange(u) : null;
    const tiles = threatTiles(state, u, range);
    const healMode = isAbility && u.cls === 'cleric';
    ctx.fillStyle = healMode ? `rgba(110,220,130,${pulse + 0.1})` : `rgba(255,90,70,${pulse + 0.08})`;
    for (const t of tiles) {
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
    ctx.strokeStyle = healMode ? '#7ee08a' : '#ff8a76';
    ctx.lineWidth = 2;
    for (const t of tiles) {
      const occ = unitAt(state, t.x, t.y);
      const valid = occ && (healMode ? occ.side === 'party' : occ.side === 'enemy');
      if (valid || (isAbility && u.cls === 'mage')) {
        ctx.strokeRect(BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    // Fireball blast preview around the hovered tile.
    if (isAbility && u.cls === 'mage' && state.hover) {
      ctx.fillStyle = 'rgba(255,150,50,0.4)';
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = state.hover.x + dx, y = state.hover.y + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
  }
  // Hover / keyboard cursor.
  const cur = state.hover || state.cursor;
  if (cur) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + cur.x * TILE + 1.5, BOARD_Y + cur.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
}

function drawTurnStrip(ctx, state) {
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Round ${state.round}`, BOARD_X, 34);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#cfd9c8';
  ctx.fillText('Turn order →', BOARD_X + 86, 34);
  const ids = state.queue.slice(0, 12);
  ids.forEach((id, i) => {
    const u = state.units.find((x) => x.id === id);
    if (!u) return;
    const x = BOARD_X + 176 + i * 54, y = 8;
    const isActive = i === 0;
    ctx.fillStyle = isActive ? '#ffd75e' : u.side === 'party' ? '#2c4a6e' : '#6e2c28';
    roundRect(ctx, x, y, 48, 40, 7); ctx.fill();
    ctx.strokeStyle = isActive ? '#fff6dd' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = isActive ? 2.5 : 1;
    ctx.stroke();
    ctx.fillStyle = CLASSES[u.cls].color;
    ctx.beginPath(); ctx.arc(x + 24, y + 15, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = isActive ? '#3a2c10' : '#fff';
    ctx.font = 'bold 10.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(u.side === 'party' ? u.name : CLASSES[u.cls].title.split(' ').pop(), x + 24, y + 36);
    ctx.font = 'bold 9px Georgia, serif';
    ctx.fillText(`${u.hp}`, x + 24, y + 18.5);
  });
}

export const BUTTONS = [
  { id: 'attack', label: '⚔ Attack', key: '1' },
  { id: 'ability', label: '✦ Ability', key: '2' },
  { id: 'wait', label: '⧗ Wait', key: 'W' },
];

function drawPanel(ctx, state, time) {
  const x = PANEL_X, w = W - PANEL_X - 28;
  ctx.fillStyle = 'rgba(24,30,24,0.92)';
  roundRect(ctx, x, BOARD_Y, w, ROWS * TILE, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,94,0.4)';
  ctx.lineWidth = 1.5; ctx.stroke();

  let y = BOARD_Y + 30;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f0c75e';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(state.def.name, x + 18, y);
  y += 22;
  ctx.fillStyle = '#cfd9c8';
  ctx.font = '13.5px Georgia, serif';
  wrapText(ctx, state.def.objective, x + 18, y, w - 36, 18);
  y += 44;

  const u = activeUnit(state);
  const hoverUnit = state.hover ? unitAt(state, state.hover.x, state.hover.y) : null;
  const focus = hoverUnit || u;
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = c.color;
    roundRect(ctx, x + 18, y - 18, 44, 44, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(focus.name[0], x + 40, y + 11);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(focus.name, x + 74, y + 2);
    ctx.font = '13.5px Georgia, serif';
    ctx.fillStyle = focus.side === 'party' ? '#57b6ff' : '#ff8a76';
    ctx.fillText(`${c.title} · ${focus.side === 'party' ? 'Your banner' : 'Enemy'}`, x + 74, y + 21);
    y += 44;
    const t = terrainAt(state, focus.x, focus.y);
    ctx.fillStyle = '#e6ecd9';
    ctx.font = '14.5px Georgia, serif';
    const rows = [
      `HP ${focus.hp}/${focus.maxHp}    ATK ${focus.atk}${focus.magic ? ' (magic)' : ''}    DEF ${focus.def}`,
      `Move ${focus.move}    Range ${focus.range[0]}–${focus.range[1]}    Speed ${focus.spd}`,
      `Standing on: ${t ? t.name : '—'}${t && t.evade ? ` (+${t.evade}% evade)` : ''}${t && t.def ? ` (+${t.def} def)` : ''}`,
    ];
    for (const row of rows) { ctx.fillText(row, x + 18, y); y += 21; }
    if (focus.side === 'party') {
      ctx.fillStyle = '#f0c75e';
      ctx.font = 'bold 14.5px Georgia, serif';
      ctx.fillText(`✦ ${c.ability}`, x + 18, y + 2);
      ctx.fillStyle = '#cfd9c8';
      ctx.font = '13px Georgia, serif';
      wrapText(ctx, c.abilityText, x + 18, y + 21, w - 36, 17);
      y += 58;
    } else y += 8;
  }

  // Damage preview when hovering a foe the active hero can strike.
  if (u && u.side === 'party' && hoverUnit && hoverUnit.side === 'enemy' &&
      (state.mode === 'attack' || state.mode === 'ability' || state.mode === 'move')) {
    const isAbility = state.mode === 'ability';
    const range = isAbility ? abilityRange(u) : null;
    const reachable = inRange(state, u, u.x, u.y, hoverUnit, range);
    ctx.fillStyle = 'rgba(110,36,48,0.55)';
    roundRect(ctx, x + 18, y - 16, w - 36, 74, 9); ctx.fill();
    ctx.strokeStyle = '#ff8a76'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 15px Georgia, serif';
    if (reachable && isAbility && u.cls === 'mage') {
      ctx.fillText('Fireball: blast damage to everyone in the 3×3.', x + 30, y + 8);
      ctx.font = '13px Georgia, serif';
      ctx.fillStyle = '#ffd9d2';
      ctx.fillText('No hit roll, no counterattack. Friends burn too!', x + 30, y + 30);
      ctx.fillText('Click to unleash.', x + 30, y + 49);
    } else if (reachable) {
      const opts = isAbility && u.cls === 'archer' ? { ignoreDef: true, ignoreCover: true }
        : isAbility && u.cls === 'scout' ? { bonus: 6 }
        : isAbility && u.cls === 'knight' ? { bonus: -2 } : {};
      const p = previewAttack(state, u, hoverUnit, opts);
      ctx.fillText(`Preview: ${p.hit}% to hit · ${p.dmg} dmg · 10% crit`, x + 30, y + 8);
      ctx.font = '13px Georgia, serif';
      ctx.fillStyle = '#ffd9d2';
      ctx.fillText(p.dmg >= hoverUnit.hp ? 'That blow would finish them!'
        : p.counter ? `They will counter if they survive.${p.flank ? ' Flanked: +2 dmg.' : ''}`
        : `No counterattack from that range.${p.flank ? ' Flanked: +2 dmg.' : ''}`, x + 30, y + 30);
      ctx.fillText('Click to strike.', x + 30, y + 49);
    } else {
      ctx.fillText('Out of range — move closer first.', x + 30, y + 8);
      ctx.font = '13px Georgia, serif';
      ctx.fillText(`Range ${range ? `${range[0]}–${range[1]}` : `${u.range[0]}–${u.range[1]}`}` +
        `${terrainAt(state, u.x, u.y)?.high ? ' (+1 from high ground)' : ''}.`, x + 30, y + 30);
    }
    y += 70;
  }

  // Action buttons.
  if (u && u.side === 'party' && state.mode !== 'over') {
    BUTTONS.forEach((b, i) => {
      const bx = x + 18 + i * ((w - 36) / 3);
      const bw = (w - 48) / 3;
      const by = BOARD_Y + ROWS * TILE - 118;
      const selected = (b.id === 'attack' && state.mode === 'attack') ||
        (b.id === 'ability' && state.mode === 'ability');
      ctx.fillStyle = selected ? '#f0c75e' : '#33402f';
      roundRect(ctx, bx, by, bw, 46, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,221,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = selected ? '#3a2c10' : '#fff6dd';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.id === 'ability' ? `✦ ${CLASSES[u.cls].ability.split(' ')[0]}` : b.label, bx + bw / 2, by + 21);
      ctx.font = '11px Georgia, serif';
      ctx.fillText(`key ${b.key}`, bx + bw / 2, by + 38);
      ctx.textAlign = 'left';
    });
  }

  // Battle log.
  const logY = BOARD_Y + ROWS * TILE - 58;
  ctx.fillStyle = '#9fb294';
  ctx.font = '12.5px Georgia, serif';
  state.log.slice(-3).forEach((line, i) => {
    ctx.fillText(line.length > 52 ? `${line.slice(0, 52)}…` : line, x + 18, logY + i * 17);
  });
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawBanner(ctx, state) {
  if (state.bannerT <= 0) return;
  const alpha = Math.min(1, state.bannerT);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(18,22,16,0.78)';
  const bw = 620, bh = 84;
  const bx = BOARD_X + (COLS * TILE - bw) / 2, by = BOARD_Y + 210;
  roundRect(ctx, bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner, bx + bw / 2, by + 40);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#cfd9c8';
  ctx.fillText(state.def.objective, bx + bw / 2, by + 66);
  ctx.globalAlpha = 1;
}

function drawEndScreen(ctx, state, campaign) {
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  ctx.fillRect(0, 0, W, H);
  const bw = 640, bh = 430;
  const bx = (W - bw) / 2, by = (H - bh) / 2;
  ctx.fillStyle = '#1d261c';
  roundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'center';
  const won = campaign.result === 'victory';
  ctx.fillStyle = won ? '#ffd75e' : '#ff8a76';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? '⚑ VICTORY' : 'The banner falls…', W / 2, by + 84);
  ctx.fillStyle = '#e6ecd9';
  ctx.font = '17px Georgia, serif';
  ctx.fillText(won
    ? 'The crossing is held and the warlord’s camp is broken.'
    : 'The raiders hold the river. Regroup and try again.', W / 2, by + 122);
  const s = campaign.stats;
  const rows = [
    ['Enemies defeated', s.kills],
    ['Damage dealt', s.damage],
    ['Healing done', s.healed],
    ['Heroes lost', s.losses],
    ['Rounds fought', campaign.rounds],
  ];
  ctx.font = '18px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const ry = by + 176 + i * 34;
    ctx.textAlign = 'left'; ctx.fillStyle = '#cfd9c8';
    ctx.fillText(label, bx + 130, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = '#fff6dd';
    ctx.fillText(`${value}`, bx + bw - 130, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c75e';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`Grade ${campaign.grade}`, W / 2, by + bh - 66);
  ctx.fillStyle = '#cfd9c8';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Press R or click to play again · H for help', W / 2, by + bh - 32);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(12,16,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  const bw = 760, bh = 560;
  const bx = (W - bw) / 2, by = (H - bh) / 2;
  ctx.fillStyle = '#1d261c';
  roundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#f0c75e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('⚑ Ember Banner — how to play', bx + 44, by + 58);
  ctx.fillStyle = '#e6ecd9';
  ctx.font = '16.5px Georgia, serif';
  const lines = [
    'Five heroes, two battles. Units act in speed order — the strip',
    'at the top is the turn order. On a hero’s turn: click a blue tile',
    'to move, then click a red foe to attack, or press 2 for their',
    'ability. Hover any foe to preview hit chance and damage.',
    '',
    'Terrain matters: pinewood gives +20% evade, high ground +1',
    'range for archers and mages, the old fort heals its holder,',
    'and the river can only be crossed at the ford. Stand an ally',
    'beside a foe to flank it (+2 damage; Pip’s Flank Strike +6).',
    '',
    'Bram stuns · Wren pierces cover · Sera’s fireball blasts 3×3',
    '(friends included!) · Milo mends · Pip runs far and fast.',
    'Survivors carry their wounds into Battle 2 — keep Milo busy.',
    '',
    'Keys: arrows + Enter · 1 attack · 2 ability · W wait',
    'H help · M mute · R restart.  Click anywhere to close.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, bx + 44, by + 104 + i * 27));
}

export function draw(ctx, state, ui) {
  const time = ui.time;
  // Backdrop: dusk gradient with distant hills.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2a3a2e');
  grad.addColorStop(0.55, '#22301f');
  grad.addColorStop(1, '#182214');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(240,199,94,0.10)';
  ctx.beginPath(); ctx.arc(1180, 66, 90, 0, Math.PI * 2); ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('⚑ EMBER BANNER', BOARD_X, 76);
  ctx.fillStyle = '#cfd9c8';
  ctx.font = '14px Georgia, serif';
  ctx.fillText(state.message || '', BOARD_X + 300, 76);

  drawTurnStrip(ctx, state);

  // Board frame + tiles.
  ctx.fillStyle = '#141c12';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, state, x, y);
  drawOverlays(ctx, state, time);

  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, state, u, time);

  // Floating combat text.
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
    ctx.font = 'bold 19px Georgia, serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,14,10,0.8)';
    const yy = cy - 46 - f.t * 34;
    ctx.strokeText(f.text, cx, yy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, yy);
    ctx.globalAlpha = 1;
  }

  drawPanel(ctx, state, time);
  drawBanner(ctx, state);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa382';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Click blue tile to move · click red foe to attack · 1 attack · 2 ability · W wait · H help · M mute · R restart',
    BOARD_X, H - 22);
  ctx.textAlign = 'right';
  ctx.fillText(`Enemies left: ${state.units.filter((u) => u.alive && u.side === 'enemy').length}` +
    ` · Heroes standing: ${state.units.filter((u) => u.alive && u.side === 'party').length}`,
    BOARD_X + COLS * TILE, H - 22);

  if (ui.campaign) drawEndScreen(ctx, state, ui.campaign);
  if (ui.help) drawHelp(ctx);
}

export { TERRAIN };

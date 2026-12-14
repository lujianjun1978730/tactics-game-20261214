// Ember Banner — campaign flow, animation loop and player commands.
// Five heroes fight two battles; wounds carry over, the grade is earned.
import { planEnemyTurn, resolveEnemyAttack } from './ai.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { abilityRange, strike, useAbility } from './combat.js';
import { BATTLES } from './config.js';
import { attachInput } from './input.js';
import { draw } from './render.js';
import { applyShot } from './shots.js';
import {
  activeUnit, advanceTurn, beginActivation, inRange, log, newBattle,
  pathTo, reachableTiles, unitAt,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

const ui = { time: 0, help: false, campaign: null };
let battleIndex = shot === 'warlord' || shot === 'end' ? 1 : 0;
let campaignStats = { kills: 0, damage: 0, healed: 0, losses: 0 };
let campaignRounds = 0;
let state = newBattle(battleIndex, seed);
beginActivation(state);
if (shot) {
  const campaign = { result: null, stats: campaignStats, rounds: 0, grade: '—' };
  applyShot(state, shot, campaign);
  if (shot === 'end') ui.campaign = campaign;
}

function gradeFor(stats, rounds, won) {
  if (!won) return '—';
  let score = 100 - stats.losses * 22 - Math.max(0, rounds - 9) * 3;
  score += Math.min(10, Math.floor(stats.healed / 12));
  if (score >= 92) return 'S';
  if (score >= 78) return 'A';
  if (score >= 60) return 'B';
  if (score >= 42) return 'C';
  return 'D';
}

function finishBattle() {
  campaignRounds += state.round;
  for (const k of Object.keys(campaignStats)) campaignStats[k] += state.stats[k];
  if (state.result === 'victory' && battleIndex + 1 < BATTLES.length) {
    const carry = {};
    // Survivors carry their wounds; the fallen are dragged back at 6 HP.
    for (const u of state.units) if (u.side === 'party') carry[u.name] = u.alive ? u.hp : 6;
    battleIndex += 1;
    state = newBattle(battleIndex, seed + battleIndex * 101, carry);
    log(state, 'The party presses on, wounds and all…');
    beginActivation(state);
    sfx.turn();
    return;
  }
  const won = state.result === 'victory';
  ui.campaign = {
    result: state.result,
    stats: { ...campaignStats },
    rounds: campaignRounds,
    grade: gradeFor(campaignStats, campaignRounds, won),
  };
  if (won) sfx.victory(); else sfx.defeat();
}

function restart() {
  battleIndex = 0;
  campaignStats = { kills: 0, damage: 0, healed: 0, losses: 0 };
  campaignRounds = 0;
  ui.campaign = null;
  ui.help = false;
  state = newBattle(0, seed + ((Math.random() * 100000) | 0));
  beginActivation(state);
}

// Walk a unit along a path with a simple tween, then run `done`.
function animateMove(unit, path, done) {
  if (!path || path.length <= 1) {
    unit.x = path?.[0]?.x ?? unit.x;
    unit.y = path?.[0]?.y ?? unit.y;
    unit.px = unit.x; unit.py = unit.y;
    done();
    return;
  }
  sfx.move();
  state.anim = { unit, path, step: 0, t: 0, done };
}

function endActivation() {
  const u = activeUnit(state);
  if (u) { u.acted = true; u.moved = true; }
  state.pending.push({ kind: 'advance', delay: 0.55 });
  if (state.mode !== 'over') state.mode = 'enemy';
}

function runEnemyTurn() {
  const u = activeUnit(state);
  if (!u || u.side !== 'enemy' || state.anim) return;
  const plan = planEnemyTurn(state, u);
  animateMove(u, plan.path, () => {
    if (plan.target) resolveEnemyAttack(state, u, plan.target);
    else log(state, `${u.name} advances.`);
    endActivation();
  });
}

function playerTile(x, y) {
  if (ui.help) { ui.help = false; return; }
  if (ui.campaign) { restart(); return; }
  const u = activeUnit(state);
  if (!u || u.side !== 'party' || state.anim || state.mode === 'over') return;
  state.cursor = { x, y };
  const target = unitAt(state, x, y);

  if (state.mode === 'ability') {
    const range = abilityRange(u);
    if (inRange(state, u, u.x, u.y, { x, y }, range) && useAbility(state, u, x, y)) {
      endActivation();
    } else {
      state.message = 'That tile is not a valid ability target.';
      sfx.select();
    }
    return;
  }

  // Clicking a foe in range attacks, from move mode or attack mode alike.
  if (target && target.side === 'enemy') {
    if (inRange(state, u, u.x, u.y, target)) {
      strike(state, u, target);
      endActivation();
    } else {
      state.message = `${target.name} is out of range — move closer, then strike.`;
      sfx.select();
    }
    return;
  }

  if (state.mode === 'move' && !u.moved) {
    const reach = reachableTiles(state, u);
    if (reach.has(`${x},${y}`) && (x !== u.x || y !== u.y)) {
      const path = pathTo(reach, x, y);
      u.moved = true;
      animateMove(u, path, () => {
        state.mode = 'attack';
        state.message = `${u.name} moved — now attack (1), use ${'ability'} (2), or wait (W).`;
      });
      return;
    }
  }
  if (target && target.side === 'party') {
    state.message = `${target.name}: ${target.hp}/${target.maxHp} HP.`;
  }
  sfx.select();
}

function playerButton(id) {
  if (ui.help) { ui.help = false; return; }
  if (ui.campaign) { restart(); return; }
  const u = activeUnit(state);
  if (!u || u.side !== 'party' || state.anim) return;
  if (id === 'attack') {
    state.mode = state.mode === 'attack' ? 'move' : 'attack';
    state.message = state.mode === 'attack'
      ? 'Attack: click a red foe in range.' : `${u.name}'s turn.`;
  } else if (id === 'ability') {
    state.mode = state.mode === 'ability' ? 'move' : 'ability';
    state.message = state.mode === 'ability'
      ? `Ability: click a highlighted target tile.` : `${u.name}'s turn.`;
  } else if (id === 'wait') {
    log(state, `${u.name} waits, watching the field.`);
    endActivation();
    return;
  }
  sfx.select();
}

attachInput(canvas, {
  onHover(tile) { state.hover = tile; },
  onTile: playerTile,
  onButton: playerButton,
  onAnyClick() {
    if (ui.help) ui.help = false;
    else if (ui.campaign) restart();
  },
  onKey(key) {
    if (key === 'h') { ui.help = !ui.help; return; }
    if (key === 'm') { setMuted(!isMuted()); return; }
    if (key === 'r') { restart(); return; }
    if (ui.help || ui.campaign) return;
    const c = state.cursor;
    if (key === 'arrowleft') c.x = Math.max(0, c.x - 1);
    else if (key === 'arrowright') c.x = Math.min(10, c.x + 1);
    else if (key === 'arrowup') c.y = Math.max(0, c.y - 1);
    else if (key === 'arrowdown') c.y = Math.min(7, c.y + 1);
    else if (key === 'enter' || key === ' ') playerTile(c.x, c.y);
    else if (key === '1') playerButton('attack');
    else if (key === '2') playerButton('ability');
    else if (key === 'w') playerButton('wait');
    state.hover = { ...c };
  },
});

let last = performance.now();
let enemyTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  for (const u of state.units) {
    if (u.flash > 0) u.flash -= dt;
    if (u.shake > 0) u.shake -= dt;
  }
  state.floaters = state.floaters.filter((f) => (f.t += dt) < 1.2);

  if (state.anim) {
    const a = state.anim;
    a.t += dt * 5.2;
    const from = a.path[a.step];
    const to = a.path[a.step + 1];
    if (to) {
      const k = Math.min(1, a.t);
      a.unit.px = from.x + (to.x - from.x) * k;
      a.unit.py = from.y + (to.y - from.y) * k;
      if (k >= 1) { a.step += 1; a.t = 0; }
    }
    if (a.step >= a.path.length - 1) {
      const end = a.path[a.path.length - 1];
      a.unit.x = end.x; a.unit.y = end.y;
      a.unit.px = end.x; a.unit.py = end.y;
      const done = a.done;
      state.anim = null;
      done();
    }
  } else if (state.pending.length) {
    const p = state.pending[0];
    p.delay -= dt;
    if (p.delay <= 0) {
      state.pending.shift();
      if (state.mode === 'over') finishBattle();
      else {
        advanceTurn(state);
        if (state.mode === 'over') finishBattle();
        else if (activeUnit(state)?.side === 'party') sfx.turn();
      }
    }
  } else if (!shot && state.mode === 'enemy' && activeUnit(state)?.side === 'enemy') {
    enemyTimer += dt;
    if (enemyTimer > 0.45) {
      enemyTimer = 0;
      runEnemyTurn();
    }
  }
  draw(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: scripted playthroughs drive the same commands a player uses.
window.__ember = {
  get state() { return state; },
  get campaign() { return ui.campaign; },
  tile: playerTile,
  button: playerButton,
  restart,
};

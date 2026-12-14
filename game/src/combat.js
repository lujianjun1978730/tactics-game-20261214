// Combat resolution: hit chance, damage preview, abilities, counters.
import { CLASSES } from './config.js';
import { addFloater, checkEnd, inRange, log, manhattan, terrainAt, unitAt } from './world.js';
import { sfx } from './audio.js';

// An ally standing beside the target grants a flanking bonus.
export function isFlanked(state, attacker, target) {
  return state.units.some((u) => u.alive && u.side === attacker.side &&
    u.id !== attacker.id && manhattan(u, target) === 1);
}

// The numbers the preview panel shows before the player commits.
export function previewAttack(state, attacker, target, opts = {}) {
  const t = terrainAt(state, target.x, target.y);
  const evade = opts.ignoreCover ? 0 : (t ? t.evade : 0);
  const hit = Math.max(35, Math.min(100, 92 - evade));
  let def = target.def + (t ? t.def : 0);
  if (opts.ignoreDef) def = 0;
  else if (attacker.magic) def = Math.floor(def / 2);
  let dmg = attacker.atk - def;
  if (isFlanked(state, attacker, target)) dmg += 2;
  if (opts.bonus) dmg += opts.bonus;
  dmg = Math.max(1, dmg);
  const counter = !opts.noCounter && target.alive &&
    inRange(state, target, target.x, target.y, attacker);
  return { hit, dmg, crit: 10, counter, flank: isFlanked(state, attacker, target) };
}

function applyDamage(state, source, target, amount, label) {
  target.hp -= amount;
  target.flash = 0.25;
  target.shake = 0.3;
  addFloater(state, target.x, target.y, label || `-${amount}`, '#ff6b5e');
  if (source && source.side === 'party') state.stats.damage += amount;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    log(state, `${target.name} falls!`);
    addFloater(state, target.x, target.y, 'DOWN', '#ffd75e');
    sfx.death();
    if (target.side === 'enemy') state.stats.kills += 1;
    else state.stats.losses += 1;
  }
}

// One strike with hit roll, crit roll and an optional counterattack.
// Returns a short narration line for the log.
export function strike(state, attacker, target, opts = {}) {
  const p = previewAttack(state, attacker, target, opts);
  const roll = state.rng() * 100;
  sfx.swing();
  if (roll >= p.hit) {
    const why = terrainAt(state, target.x, target.y)?.name === 'Pinewood'
      ? 'the pines swallow the blow' : 'it goes wide';
    addFloater(state, target.x, target.y, 'MISS', '#cfd9e6');
    sfx.miss();
    log(state, `${attacker.name} attacks ${target.name} — miss, ${why}.`);
    return { hit: false };
  }
  const crit = state.rng() * 100 < p.crit;
  const dmg = crit ? Math.round(p.dmg * 1.6) : p.dmg;
  if (crit) sfx.crit(); else sfx.hit();
  applyDamage(state, attacker, target, dmg, crit ? `CRIT -${dmg}` : `-${dmg}`);
  log(state, `${attacker.name} hits ${target.name} for ${dmg}${crit ? ' (critical!)' : ''}` +
    `${p.flank ? ' — flanked' : ''}.`);
  if (opts.stun && target.alive) {
    target.stunned = true;
    addFloater(state, target.x, target.y, 'STUNNED', '#ffd75e');
    log(state, `${target.name} is stunned by the shield slam!`);
  }
  if (p.counter && target.alive && !opts.noCounter) {
    const cp = previewAttack(state, target, attacker, { noCounter: true });
    if (state.rng() * 100 < cp.hit) {
      const cdmg = Math.max(1, Math.round(cp.dmg * 0.7));
      applyDamage(state, target, attacker, cdmg);
      log(state, `${target.name} counters for ${cdmg}.`);
    } else {
      addFloater(state, attacker.x, attacker.y, 'MISS', '#cfd9e6');
      log(state, `${target.name}'s counter misses.`);
    }
  }
  checkEnd(state);
  return { hit: true, dmg, crit };
}

// Class abilities, aimed at a tile. Returns true when the action is spent.
export function useAbility(state, unit, tx, ty) {
  const target = unitAt(state, tx, ty);
  switch (unit.cls) {
    case 'knight':
      if (!target || target.side === unit.side) return false;
      strike(state, unit, target, { stun: true, bonus: -2 });
      return true;
    case 'archer':
      if (!target || target.side === unit.side) return false;
      strike(state, unit, target, { ignoreDef: true, ignoreCover: true });
      return true;
    case 'scout': {
      if (!target || target.side === unit.side) return false;
      const bonus = isFlanked(state, unit, target) ? 6 : 0;
      strike(state, unit, target, { bonus });
      return true;
    }
    case 'cleric': {
      if (!target || target.side !== unit.side || target.hp >= target.maxHp) return false;
      const healed = Math.min(15, target.maxHp - target.hp);
      target.hp += healed;
      state.stats.healed += healed;
      addFloater(state, target.x, target.y, `+${healed}`, '#7ee08a');
      log(state, `${unit.name} mends ${target.name} for ${healed}.`);
      sfx.heal();
      return true;
    }
    case 'mage': {
      // Fireball: everyone in the 3×3 blast takes magic damage, no counters.
      sfx.fire();
      let any = false;
      for (const u of state.units) {
        if (!u.alive || Math.abs(u.x - tx) > 1 || Math.abs(u.y - ty) > 1) continue;
        any = true;
        const dmg = Math.max(2, unit.atk - Math.floor(u.def / 2) - 2);
        applyDamage(state, unit, u, dmg, `-${dmg}`);
      }
      log(state, any
        ? `${unit.name}'s fireball erupts!`
        : `${unit.name}'s fireball scorches empty ground.`);
      checkEnd(state);
      return true;
    }
    default:
      return false;
  }
}

// Which tiles an ability may be aimed at, for overlay + input validation.
export function abilityRange(unit) {
  switch (unit.cls) {
    case 'archer': return [2, 4];
    case 'mage': return [2, 3];
    case 'cleric': return [0, 2];
    default: return [1, 1];
  }
}

export function abilityName(unit) {
  return CLASSES[unit.cls].ability;
}

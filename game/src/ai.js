// Enemy AI: pick the best reachable attack, else advance on the party.
// Wolves and skirmishers hunt the weakest hero; brutes and the warlord
// charge the nearest; the acolyte keeps its distance and hexes from range.
import { previewAttack, strike } from './combat.js';
import {
  distanceField, inRange, manhattan, pathTo, reachableTiles, terrainAt,
} from './world.js';

function scoreAttack(state, unit, target, fromX, fromY) {
  const ghost = { ...unit, x: fromX, y: fromY };
  const p = previewAttack(state, ghost, target);
  let score = p.dmg * (p.hit / 100);
  if (p.dmg >= target.hp) score += 40; // finishing blow
  score += (target.maxHp - target.hp) * 0.15; // focus the wounded
  if (target.cls === 'cleric' || target.cls === 'mage') score += 4;
  const t = terrainAt(state, fromX, fromY);
  if (t) score += t.evade * 0.05 + t.def; // prefer cover
  if (p.counter) score -= 3;
  return score;
}

// Decide one enemy activation. Returns {path, target|null} — main.js
// animates the walk, then resolves the strike.
export function planEnemyTurn(state, unit) {
  const heroes = state.units.filter((u) => u.alive && u.side === 'party');
  if (!heroes.length) return { path: [{ x: unit.x, y: unit.y }], target: null };
  const reach = reachableTiles(state, unit);

  let best = null;
  for (const node of reach.values()) {
    for (const hero of heroes) {
      if (!inRange(state, unit, node.x, node.y, hero)) continue;
      // Ranged enemies avoid standing next to a hero when they can shoot.
      let score = scoreAttack(state, unit, hero, node.x, node.y);
      if (unit.range[1] > 1 && manhattan(node, hero) === 1) score -= 6;
      if (!best || score > best.score) best = { score, node, hero };
    }
  }
  if (best) {
    return { path: pathTo(reach, best.node.x, best.node.y), target: best.hero };
  }

  // No attack in reach: move to the reachable tile closest (by true path
  // distance) to the chosen prey, preferring cover on ties.
  const prey = (unit.cls === 'wolf' || unit.cls === 'skirmisher')
    ? heroes.reduce((a, b) => (a.hp <= b.hp ? a : b))
    : heroes.reduce((a, b) => (manhattan(unit, a) <= manhattan(unit, b) ? a : b));
  const field = distanceField(state, { ...unit, x: prey.x, y: prey.y, side: 'enemy' });
  let bestNode = { x: unit.x, y: unit.y };
  let bestScore = Infinity;
  for (const node of reach.values()) {
    const d = field.get(`${node.x},${node.y}`);
    if (d == null) continue;
    const t = terrainAt(state, node.x, node.y);
    const score = d - (t ? t.evade * 0.02 + t.def * 0.3 : 0);
    if (score < bestScore) { bestScore = score; bestNode = node; }
  }
  return { path: pathTo(reach, bestNode.x, bestNode.y), target: null };
}

export function resolveEnemyAttack(state, unit, target) {
  if (target && target.alive && unit.alive &&
      inRange(state, unit, unit.x, unit.y, target)) {
    strike(state, unit, target);
  }
}

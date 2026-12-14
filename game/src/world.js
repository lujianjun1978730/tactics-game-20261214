// Battle state: units, turn order, movement ranges and pathfinding.
import { BATTLES, CLASSES, COLS, PARTY, ROWS, TERRAIN } from './config.js';
import { makeRng } from './random.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    spd: c.spd, range: c.range, magic: c.magic,
    moved: false, acted: false, stunned: false, alive: true,
    px: x, py: y, flash: 0, shake: 0,
  };
}

export function newBattle(index, seed, carryHp = null) {
  const def = BATTLES[index];
  const units = [];
  PARTY.forEach(([cls, name], i) => {
    const [x, y] = def.party[i];
    const u = makeUnit(cls, name, 'party', x, y);
    if (carryHp && carryHp[name] != null) u.hp = Math.max(1, carryHp[name]);
    units.push(u);
  });
  for (const [cls, x, y] of def.enemies) {
    units.push(makeUnit(cls, CLASSES[cls].title, 'enemy', x, y));
  }
  const state = {
    battleIndex: index, def, map: def.map, units,
    round: 1, queue: [], activeId: null,
    mode: 'move', // move | attack | ability | enemy | over
    hover: null, cursor: { x: 1, y: 3 },
    log: [], floaters: [], anim: null, pending: [],
    rng: makeRng(seed), seed,
    stats: { kills: 0, damage: 0, healed: 0, losses: 0 },
    result: null, banner: def.name, bannerT: 2.4,
    message: def.objective,
  };
  startRound(state);
  return state;
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[state.map[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function activeUnit(state) {
  return state.units.find((u) => u.id === state.activeId) || null;
}

// Turn order: fastest first, party wins ties. The queue is rebuilt each
// round; stunned units keep their slot but lose the activation.
export function startRound(state) {
  state.queue = state.units
    .filter((u) => u.alive)
    .sort((a, b) => b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === 'party' ? -1 : 1))
    .map((u) => u.id);
  for (const u of state.units) { u.moved = false; u.acted = false; }
}

export function advanceTurn(state) {
  state.queue.shift();
  state.activeId = null;
  if (checkEnd(state)) return;
  if (state.queue.length === 0) {
    state.round += 1;
    startRound(state);
    // The old fort mends whoever holds it at the round's turn.
    for (const u of state.units) {
      const t = terrainAt(state, u.x, u.y);
      if (u.alive && t && t.heal && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + t.heal);
        addFloater(state, u.x, u.y, `+${t.heal}`, '#7ee08a');
      }
    }
    log(state, `— Round ${state.round} —`);
  }
  beginActivation(state);
}

export function beginActivation(state) {
  while (state.queue.length) {
    const u = state.units.find((x) => x.id === state.queue[0]);
    if (!u || !u.alive) { state.queue.shift(); continue; }
    state.activeId = u.id;
    state.cursor = { x: u.x, y: u.y };
    if (u.stunned) {
      u.stunned = false;
      log(state, `${u.name} is stunned and loses the turn!`);
      addFloater(state, u.x, u.y, 'STUNNED', '#ffd75e');
      state.pending.push({ kind: 'advance', delay: 0.8 });
      state.mode = 'enemy';
      return;
    }
    state.mode = u.side === 'party' ? 'move' : 'enemy';
    state.message = u.side === 'party'
      ? `${u.name}'s turn — move, then attack or use ${CLASSES[u.cls].ability}.`
      : `${u.name} is moving…`;
    return;
  }
  advanceTurn(state);
}

export function checkEnd(state) {
  const party = state.units.some((u) => u.alive && u.side === 'party');
  const enemy = state.units.some((u) => u.alive && u.side === 'enemy');
  if (party && enemy) return false;
  state.mode = 'over';
  state.result = party ? 'victory' : 'defeat';
  return true;
}

// Dijkstra over terrain costs; occupied tiles block, allies may be passed
// through but not stopped on. Returns Map key "x,y" -> {cost, prev}.
export function reachableTiles(state, unit) {
  const dist = new Map();
  const startKey = `${unit.x},${unit.y}`;
  dist.set(startKey, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      const t = terrainAt(state, x, y);
      if (!t || !isFinite(t.cost)) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const key = `${x},${y}`;
      const old = dist.get(key);
      if (!old || cost < old.cost) {
        dist.set(key, { x, y, cost, prev: `${cur.x},${cur.y}` });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Cannot stop on an occupied tile (except own start).
  for (const [key, node] of dist) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ.id !== unit.id) dist.delete(key);
  }
  return dist;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(`${x},${y}`);
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.prev ? reach.get(node.prev) : null;
  }
  return path;
}

// Full-map distances ignoring move points (enemy AI approach planning).
export function distanceField(state, unit) {
  const dist = new Map([[`${unit.x},${unit.y}`, 0]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      const t = terrainAt(state, x, y);
      if (!t || !isFinite(t.cost)) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      const key = `${x},${y}`;
      if (dist.get(key) == null || cost < dist.get(key)) {
        dist.set(key, cost);
        frontier.push({ x, y, cost });
      }
    }
  }
  return dist;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Attack range from a tile, with the high-ground bonus for ranged units.
export function rangeFrom(state, unit, x, y) {
  const t = terrainAt(state, x, y);
  const bonus = t && t.high && unit.range[1] > 1 ? 1 : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

export function inRange(state, unit, fromX, fromY, target, rangeOverride = null) {
  const [lo, hi] = rangeOverride || rangeFrom(state, unit, fromX, fromY);
  const d = Math.abs(fromX - target.x) + Math.abs(fromY - target.y);
  return d >= lo && d <= hi;
}

// Tiles a unit could strike from where it stands (for the red overlay).
export function threatTiles(state, unit, rangeOverride = null) {
  const [lo, hi] = rangeOverride || rangeFrom(state, unit, unit.x, unit.y);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, t: 0 });
}

// Deterministic screenshot presets (?shot=cover|fireball|warlord|end).
// Each arranges a real mid-battle position through the same state the
// game itself uses, so screenshots are honest renders of play.
import { log } from './world.js';

function place(state, name, x, y, hp = null) {
  const u = state.units.find((unit) => unit.name === name) ||
    state.units.find((unit) => unit.cls === name);
  if (!u) return null;
  u.x = x; u.y = y; u.px = x; u.py = y;
  if (hp != null) u.hp = hp;
  return u;
}

function setQueue(state, first) {
  const rest = state.units
    .filter((u) => u.alive && u.id !== first.id)
    .sort((a, b) => b.spd - a.spd)
    .map((u) => u.id);
  state.queue = [first.id, ...rest];
  state.activeId = first.id;
  state.cursor = { x: first.x, y: first.y };
}

export function applyShot(state, shot, campaign) {
  state.bannerT = 0;
  if (shot === 'cover') {
    // Round 2 at the ford: Wren has moved up, her move tiles and the
    // skirmisher in range show movement, range and the damage preview.
    state.round = 2;
    place(state, 'Bram', 4, 3, 31);
    place(state, 'Wren', 4, 2, 23);
    place(state, 'Sera', 3, 5, 21);
    place(state, 'Milo', 3, 4, 25);
    place(state, 'Pip', 5, 4, 19);
    place(state, 'skirmisher', 7, 2, 14);
    place(state, 'brute', 8, 3, 26);
    place(state, 'wolf', 7, 5, 15);
    place(state, 'acolyte', 9, 1, 17);
    const wren = state.units.find((u) => u.name === 'Wren');
    setQueue(state, wren);
    state.mode = 'move';
    state.hover = { x: 7, y: 2 };
    state.message = "Wren's turn — blue tiles are her move, hover a foe for the preview.";
    log(state, 'Pip darts across the ford and stabs the wolf for 8.');
    log(state, 'The brute lumbers toward Bram, axe raised.');
    log(state, "— Round 2 —");
  } else if (shot === 'fireball') {
    // Sera aims a fireball at the clustered raiders on the far bank.
    state.round = 3;
    place(state, 'Bram', 5, 3, 24);
    place(state, 'Wren', 4, 1, 17);
    place(state, 'Sera', 5, 5, 21);
    place(state, 'Milo', 4, 4, 25);
    place(state, 'Pip', 6, 6, 12);
    place(state, 'brute', 7, 4, 21);
    place(state, 'skirmisher', 8, 5, 18);
    place(state, 'wolf', 7, 5, 9);
    place(state, 'acolyte', 9, 3, 17);
    const sera = state.units.find((u) => u.name === 'Sera');
    sera.moved = true;
    setQueue(state, sera);
    state.mode = 'ability';
    state.hover = { x: 7, y: 4 };
    state.message = "Sera's fireball — the orange blast catches everyone in 3×3.";
    log(state, 'Bram shield-slams the brute — stunned!');
    log(state, 'Wren pierces the acolyte for 10 through the pines.');
  } else if (shot === 'warlord') {
    // Battle 2: the party faces Warlord Grath in his camp.
    state.round = 2;
    place(state, 'Bram', 5, 3, 28);
    place(state, 'Wren', 4, 2, 20);
    place(state, 'Sera', 4, 5, 15);
    place(state, 'Milo', 3, 4, 22);
    place(state, 'Pip', 6, 5, 18);
    place(state, 'warlord', 8, 3, 44);
    place(state, 'brute', 7, 2, 26);
    place(state, 'acolyte', 9, 4, 17);
    place(state, 'wolf', 7, 5, 13);
    const bram = state.units.find((u) => u.name === 'Bram');
    setQueue(state, bram);
    state.mode = 'move';
    state.hover = { x: 8, y: 3 };
    state.message = "Bram's turn — Warlord Grath holds the fort. Flank him!";
    log(state, 'Milo mends Sera for 15.');
    log(state, 'Grath bellows a war cry across the camp.');
  } else if (shot === 'end') {
    state.round = 6;
    place(state, 'Bram', 7, 3, 18);
    place(state, 'Wren', 6, 2, 14);
    place(state, 'Sera', 6, 5, 9);
    place(state, 'Milo', 5, 4, 20);
    place(state, 'Pip', 8, 4, 11);
    for (const u of state.units) if (u.side === 'enemy') u.alive = false;
    state.mode = 'over';
    state.result = 'victory';
    campaign.result = 'victory';
    campaign.stats = { kills: 13, damage: 214, healed: 58, losses: 0 };
    campaign.rounds = 11;
    campaign.grade = 'A';
    state.message = 'The banner stands over a quiet field.';
  }
  return state;
}

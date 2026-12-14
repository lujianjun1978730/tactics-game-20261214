// Ember Banner — board, terrain and unit-class definitions.
export const COLS = 11;
export const ROWS = 8;
export const TILE = 76;
export const BOARD_X = 36;
export const BOARD_Y = 104;

// Terrain: move cost to enter, evasion (hit-chance penalty for attackers),
// defence bonus, and whether ranged units gain +1 range standing on it.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, evade: 0, def: 0, high: false },
  F: { name: 'Pinewood', cost: 2, evade: 20, def: 1, high: false },
  H: { name: 'High ground', cost: 2, evade: 10, def: 1, high: true },
  '~': { name: 'River', cost: Infinity, evade: 0, def: 0, high: false },
  '#': { name: 'Crags', cost: Infinity, evade: 0, def: 0, high: false },
  '*': { name: 'Old fort', cost: 1, evade: 15, def: 2, high: false, heal: 4 },
};

// Two battles: the river crossing, then the warlord's camp. Enemies are
// placed by class key; the party always deploys on the west edge.
export const BATTLES = [
  {
    name: 'Battle 1 — The River Crossing',
    objective: 'Defeat every raider. The ford is the only way across.',
    map: [
      '..F...~..F.',
      '.F..H.~....',
      '....F.~.F..',
      '..H........',
      '......~..#.',
      '.F....~....',
      '....*.~.H..',
      '..F...~..F.',
    ],
    party: [[1, 1], [1, 3], [0, 4], [1, 5], [2, 6]],
    enemies: [
      ['brute', 8, 2], ['brute', 9, 5], ['skirmisher', 7, 3],
      ['skirmisher', 8, 6], ['acolyte', 9, 1], ['wolf', 7, 5],
    ],
  },
  {
    name: 'Battle 2 — The Warlord’s Camp',
    objective: 'Break the camp and bring down Warlord Grath.',
    map: [
      '.F....#..F.',
      '....F....H.',
      '..H...FF...',
      '......*....',
      '.F....FF.#.',
      '....H......',
      '..F....F...',
      '....#....F.',
    ],
    party: [[1, 1], [1, 3], [0, 4], [1, 5], [2, 6]],
    enemies: [
      ['warlord', 9, 3], ['brute', 8, 2], ['brute', 8, 5],
      ['skirmisher', 7, 1], ['skirmisher', 7, 6], ['acolyte', 10, 4],
      ['wolf', 6, 4],
    ],
  },
];

// Unit classes. range is [min, max] in Manhattan tiles; spd sets the turn
// order; ability is the class's special action (one per activation).
export const CLASSES = {
  knight: {
    title: 'Knight', hp: 40, atk: 12, def: 5, move: 4, spd: 5,
    range: [1, 1], magic: false, color: '#3e6fb0', trim: '#cfd9e6',
    ability: 'Shield Slam', abilityText: 'Strike and stun: the foe skips its next turn.',
  },
  archer: {
    title: 'Archer', hp: 26, atk: 11, def: 2, move: 5, spd: 8,
    range: [2, 3], magic: false, color: '#4d8a4a', trim: '#e8d9a0',
    ability: 'Piercing Shot', abilityText: 'Range 2–4, ignores defence and pinewood cover.',
  },
  mage: {
    title: 'Mage', hp: 23, atk: 13, def: 1, move: 4, spd: 6,
    range: [1, 2], magic: true, color: '#7a4fa3', trim: '#f0c75e',
    ability: 'Fireball', abilityText: 'Blast a 3×3 area at range 2–3. Hurts everyone in it.',
  },
  cleric: {
    title: 'Cleric', hp: 28, atk: 8, def: 2, move: 5, spd: 7,
    range: [1, 1], magic: true, color: '#c8b06a', trim: '#fff6dd',
    ability: 'Mend', abilityText: 'Heal an ally within 2 tiles for 15 HP.',
  },
  scout: {
    title: 'Scout', hp: 28, atk: 10, def: 3, move: 7, spd: 10,
    range: [1, 1], magic: false, color: '#b06a3e', trim: '#ffe1b8',
    ability: 'Flank Strike', abilityText: '+6 damage when an ally stands beside the target.',
  },
  brute: {
    title: 'Raider Brute', hp: 28, atk: 9, def: 3, move: 4, spd: 4,
    range: [1, 1], magic: false, color: '#8a3b34', trim: '#e0b0a0',
    ability: 'Cleave', abilityText: '',
  },
  skirmisher: {
    title: 'Skirmisher', hp: 18, atk: 7, def: 1, move: 6, spd: 9,
    range: [1, 2], magic: false, color: '#96502e', trim: '#f2cf9e',
    ability: 'Javelin', abilityText: '',
  },
  acolyte: {
    title: 'Dark Acolyte', hp: 17, atk: 10, def: 0, move: 4, spd: 6,
    range: [1, 2], magic: true, color: '#4a3a5e', trim: '#b79ce0',
    ability: 'Hex Bolt', abilityText: '',
  },
  wolf: {
    title: 'War Wolf', hp: 16, atk: 8, def: 1, move: 8, spd: 11,
    range: [1, 1], magic: false, color: '#5e5a66', trim: '#d8d4e2',
    ability: 'Lunge', abilityText: '',
  },
  warlord: {
    title: 'Warlord Grath', hp: 46, atk: 12, def: 4, move: 5, spd: 7,
    range: [1, 1], magic: false, color: '#6e2430', trim: '#f0c75e',
    ability: 'War Cry', abilityText: '',
  },
};

export const PARTY = [
  ['knight', 'Bram'], ['archer', 'Wren'], ['mage', 'Sera'],
  ['cleric', 'Milo'], ['scout', 'Pip'],
];

# Ember Banner — a turn-based tactics game

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lujianjun1978730/tactics-game-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/lujianjun1978730/tactics-game-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

An entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five heroes hold a river crossing against raiders, then break the
warlord's camp. Units act in speed order — the strip at the top is the
turn order. On a hero's turn, click a blue tile to move, then strike a
red foe or use their ability; hovering a foe previews hit chance,
damage, crit and whether they will counter. Terrain decides fights:
pinewood grants +20% evade, high ground +1 range for archers and mages,
the old fort heals its holder each round, and the river can only be
crossed at the ford. Flank a foe with an ally beside it for +2 damage.

The party: **Bram** the knight (Shield Slam stuns), **Wren** the archer
(Piercing Shot ignores defence and cover), **Sera** the mage (Fireball
blasts a 3×3 — friends included), **Milo** the cleric (Mend heals 15),
and **Pip** the scout (fast, Flank Strike +6). Wounds carry into the
second battle, and the campaign ends with a grade from S to D. The enemy
AI hunts wounded heroes, focuses your cleric and mage, and takes cover.

## How to play

- **Mouse**: click a blue tile to move, click a red foe to attack,
  buttons (or keys **1** / **2** / **W**) for attack, ability, wait.
- **Keyboard**: arrows move the cursor, **Enter** confirms,
  **H** help, **M** mute, **R** restart.
- All art is drawn in code and all sound is synthesized with WebAudio —
  static files, no network requests, no external assets.

## Run it

```sh
node serve.ts          # serves game/ — open the printed address
```

Or serve `game/` with any static file server and open `game/index.html`.
Deterministic screenshot presets: `?shot=cover|fireball|warlord|end&seed=N`.

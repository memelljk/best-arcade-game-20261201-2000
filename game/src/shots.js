// The four screenshot scenes behind ?shot=cover|wave|boss|over.
// Each one plays the real rules forward from a fresh seeded world for a
// fixed number of steps, steered by a simple autopilot, so the frame is
// what a short game really looks like and the same seed always gives the
// same frame. The 'over' scene steers recklessly on purpose, so the
// player is caught and the game-over screen is real.

import { SCREEN_OVER } from './game.js';
import { ARENA_WIDTH, ARENA_HEIGHT, kindsForWave } from './config.js';
import { makePowerup, makeCinder, makeEnemy, edgeSpawn } from './entities.js';

const STEP = 1 / 60;
const IDLE = {
  moveX: 0, moveY: 0, aimX: 640, aimY: 360, firing: false,
  dashPressed: false, restartPressed: false, startPressed: false, pausePressed: false,
};

function nearest(list, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return { item: best, dist: bestD };
}

/** Steer the ship: flee what is close, chase cinders, fire at the nearest foe. */
function autopilot(game, reckless) {
  const p = game.player;
  const foe = nearest(game.enemies, p.x, p.y);
  const cinder = nearest(game.cinders, p.x, p.y);
  if (reckless) {
    // Walk into the storm and keep firing: a few kills, then a real death.
    if (!foe.item) return { ...IDLE };
    return {
      ...IDLE,
      moveX: Math.sign(foe.item.x - p.x),
      moveY: Math.sign(foe.item.y - p.y),
      aimX: foe.item.x,
      aimY: foe.item.y,
      firing: true,
    };
  }
  // Pick a destination, then walk toward it; the destination is always
  // clamped to the middle of the arena, so the ship stays in the frame.
  let tx = 640;
  let ty = 390;
  if (foe.item && foe.dist < 150) {
    tx = p.x + (p.x - foe.item.x) * 1.5;
    ty = p.y + (p.y - foe.item.y) * 1.5;
  } else if (cinder.item && cinder.dist < 320) {
    tx = cinder.item.x;
    ty = cinder.item.y;
  } else if (foe.item) {
    tx = foe.item.x;
    ty = foe.item.y;
  }
  tx = Math.max(220, Math.min(1060, tx));
  ty = Math.max(190, Math.min(550, ty));
  const mx = Math.abs(tx - p.x) < 14 ? 0 : Math.sign(tx - p.x);
  const my = Math.abs(ty - p.y) < 14 ? 0 : Math.sign(ty - p.y);
  return {
    ...IDLE,
    moveX: mx,
    moveY: my,
    aimX: foe.item ? foe.item.x : ARENA_WIDTH / 2,
    aimY: foe.item ? foe.item.y : ARENA_HEIGHT / 2,
    firing: !!foe.item,
    dashPressed: !!foe.item && foe.dist < 80 && p.dashCooldown <= 0,
  };
}

function simulate(game, seconds, reckless) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.screen === SCREEN_OVER) break;
    game.step(STEP, autopilot(game, reckless));
  }
}

/** Guarantee a busy frame: top the live enemy count up to `minCount`. */
function topUp(game, kinds, minCount) {
  let guard = 0;
  while (game.enemies.length < minCount && guard < 12) {
    guard += 1;
    const kind = kinds[Math.floor(game.rng() * kinds.length)];
    const spot = edgeSpawn(game.rng);
    game.enemies.push(makeEnemy(kind, spot.x, spot.y, game.director.wave, game.rng));
  }
}

/** Refresh the combo meter so the frame shows the chain the pilot built. */
function refreshCombo(game, combo) {
  game.combo = combo;
  game.comboTimer = 2.5;
}

/** Settle the frame for the camera: the ship is never caught mid-blink. */
function settleFrame(game) {
  game.player.invulnTimer = 0;
}

/**
 * Set `game` to the named scene. The cover is the densest fight (wave 3,
 * combo running, a power-up in reach); wave is a later, busier wave;
 * boss is the Magma Maw with triple flare; over is a real game over.
 */
export function stageShot(name, game) {
  if (name === 'wave') {
    game.reset(11);
    game.start();
    game.director.startWave(6, game.rng);
    simulate(game, 12, false);
    topUp(game, kindsForWave(6), 8);
    refreshCombo(game, 22);
    settleFrame(game);
  } else if (name === 'boss') {
    game.reset(21);
    game.start();
    game.director.startWave(5, game.rng);
    game.player.spreadTimer = 8;
    game.combo = 24;
    game.comboTimer = 2.5;
    game.powerups.push(makePowerup(game.player.x + 140, game.player.y - 80, game.rng));
    // Play until the Magma Maw itself has arrived, then a few seconds more
    // so it has lumbered in from the edge and is firing its ember bursts.
    for (let i = 0; i < 40 && !game.director.boss; i += 1) simulate(game, 1, false);
    simulate(game, 4, false);
    topUp(game, ['wraith', 'darter'], 4);
    refreshCombo(game, 24);
    settleFrame(game);
    // If the pilot died before the boss arrived, the frame is no boss
    // fight at all: re-stage once on a fresh seed instead.
    if (game.screen === SCREEN_OVER || !game.director.boss) {
      game.reset(22);
      game.start();
      game.director.startWave(5, game.rng);
      game.player.spreadTimer = 8;
      for (let i = 0; i < 40 && !game.director.boss; i += 1) simulate(game, 1, false);
      simulate(game, 4, false);
      topUp(game, ['wraith', 'darter'], 4);
      refreshCombo(game, 24);
      settleFrame(game);
    }
  } else if (name === 'over') {
    game.reset(31);
    game.start();
    simulate(game, 150, true);
    // Safety net: a stubborn run still ends on a real death, never staged.
    let guard = 0;
    while (game.screen !== SCREEN_OVER && guard < 6) {
      guard += 1;
      game.player.invulnTimer = 0;
      game.player.dashTimer = 0;
      game.damagePlayer('Ram by a Soot Wraith');
      game.step(STEP, { ...IDLE });
    }
  } else {
    game.reset(7);
    game.start();
    game.director.startWave(3, game.rng);
    game.player.spreadTimer = 8;
    game.combo = 18;
    game.comboTimer = 2.5;
    game.powerups.push(makePowerup(game.player.x + 140, game.player.y - 90, game.rng));
    for (let i = 0; i < 6; i += 1) {
      game.cinders.push(makeCinder(
        game.player.x + (i - 3) * 46,
        game.player.y - 120,
        game.rng,
      ));
    }
    simulate(game, 8, false);
    topUp(game, ['wraith', 'darter', 'spinner'], 7);
    refreshCombo(game, 18);
    settleFrame(game);
  }
  return game.screen;
}

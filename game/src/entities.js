// Factories and movement for everything that flies, drifts or explodes
// in the arena. Pure data plus one update each; the rules (score, damage,
// waves) live in game.js, the drawing in render.js.

import {
  ARENA_WIDTH, ARENA_HEIGHT, HUD_HEIGHT, BULLET_SPEED, ENEMIES,
  POWERUP_KEYS, POWERUPS,
} from './config.js';
import { range, pick, weightedPick } from './random.js';

export function makePlayer() {
  return {
    x: ARENA_WIDTH / 2,
    y: ARENA_HEIGHT / 2 + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: 14,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: 0,
    invulnTimer: 0,
    shield: false,
    magnetTimer: 0,
    rapidTimer: 0,
    spreadTimer: 0,
    trail: [],
  };
}

export function makeEnemy(kind, x, y, wave, rng) {
  const def = ENEMIES[kind];
  const speedJitter = range(rng, 0.85, 1.2) + Math.min(0.5, wave * 0.02);
  const enemy = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: def.radius,
    hp: kind === 'boss' ? def.hp + wave * 25 : def.hp + (wave >= 8 && kind !== 'wraith' ? 1 : 0),
    maxHp: 0,
    speed: def.speed * speedJitter,
    angle: rng() * Math.PI * 2,
    spin: range(rng, -2.2, 2.2),
    t: range(rng, 0, 10),
    zigPhase: range(rng, 0, Math.PI * 2),
    orbitDir: rng() < 0.5 ? 1 : -1,
    burstTimer: 2,
    spawnTimer: 5,
    grazeTimer: 0,
    flash: 0,
    dead: false,
  };
  enemy.maxHp = enemy.hp;
  return enemy;
}

/** Pick a spawn point just outside one edge of the arena. */
export function edgeSpawn(rng) {
  const side = Math.floor(rng() * 4);
  const margin = 30;
  if (side === 0) return { x: range(rng, 0, ARENA_WIDTH), y: -margin };
  if (side === 1) return { x: ARENA_WIDTH + margin, y: range(rng, HUD_HEIGHT, ARENA_HEIGHT) };
  if (side === 2) return { x: range(rng, 0, ARENA_WIDTH), y: ARENA_HEIGHT + margin };
  return { x: -margin, y: range(rng, HUD_HEIGHT, ARENA_HEIGHT) };
}

export function makeBullet(x, y, angle, friendly) {
  return {
    x, y,
    vx: Math.cos(angle) * BULLET_SPEED,
    vy: Math.sin(angle) * BULLET_SPEED,
    radius: 5,
    friendly,
    life: 1.6,
    dead: false,
  };
}

export function makeEmberShot(x, y, angle) {
  return {
    x, y,
    vx: Math.cos(angle) * 190,
    vy: Math.sin(angle) * 190,
    radius: 7,
    friendly: false,
    life: 5,
    dead: false,
  };
}

export function makeCinder(x, y, rng) {
  return {
    x, y,
    vx: range(rng, -40, 40),
    vy: range(rng, -70, -20),
    radius: 8,
    t: range(rng, 0, Math.PI * 2),
    life: 9,
    dead: false,
  };
}

export function makePowerup(x, y, rng) {
  const entries = POWERUP_KEYS.map((key) => ({ key, weight: POWERUPS[key].weight }));
  return {
    kind: weightedPick(rng, entries),
    x, y,
    vx: 0,
    vy: 26,
    radius: 16,
    t: range(rng, 0, Math.PI * 2),
    life: 10,
    dead: false,
  };
}

export function makeParticle(x, y, color, count, rng, speed) {
  const parts = [];
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const v = range(rng, speed * 0.3, speed);
    parts.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      radius: range(rng, 2, 5),
      color,
      life: range(rng, 0.35, 0.8),
      maxLife: 0.8,
      dead: false,
    });
  }
  return parts;
}

export function makePopup(x, y, text, color, big) {
  return { x, y, text, color, big: !!big, life: 1.1, maxLife: 1.1, dead: false };
}

/**
 * Steer one enemy for a frame. Wraiths chase, darters zig-zag in,
 * spinners circle the player at range, mites drift in slowly, and the
 * boss lumbers in while its timers (in game.js) fire its attacks.
 */
export function updateEnemy(enemy, dt, player, rng) {
  const def = ENEMIES[enemy.kind];
  enemy.t += dt;
  if (enemy.flash > 0) enemy.flash -= dt;
  if (enemy.grazeTimer > 0) enemy.grazeTimer -= dt;

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (enemy.kind === 'wraith') {
    enemy.vx = nx * enemy.speed;
    enemy.vy = ny * enemy.speed;
    enemy.angle = Math.atan2(dy, dx);
  } else if (enemy.kind === 'darter') {
    const zig = Math.sin(enemy.t * 5 + enemy.zigPhase) * 0.9;
    const px = -ny * zig;
    const py = nx * zig;
    enemy.vx = (nx + px) * enemy.speed;
    enemy.vy = (ny + py) * enemy.speed;
    enemy.angle = Math.atan2(enemy.vy, enemy.vx);
  } else if (enemy.kind === 'spinner') {
    const orbit = 210;
    const radial = dist - orbit;
    const tangent = enemy.orbitDir;
    enemy.vx = nx * radial * 1.4 + -ny * tangent * enemy.speed;
    enemy.vy = ny * radial * 1.4 + nx * tangent * enemy.speed;
    enemy.angle += enemy.spin * dt;
  } else if (enemy.kind === 'splitter') {
    enemy.vx = nx * enemy.speed + Math.sin(enemy.t * 2) * 30;
    enemy.vy = ny * enemy.speed + Math.cos(enemy.t * 1.7) * 30;
    enemy.angle += dt * 0.8;
  } else if (enemy.kind === 'boss') {
    enemy.vx = nx * enemy.speed;
    enemy.vy = ny * enemy.speed;
    enemy.angle = Math.atan2(dy, dx);
    enemy.burstTimer -= dt;
    enemy.spawnTimer -= dt;
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  // Stray enemies drift back inside instead of vanishing off-screen.
  if (enemy.x < -60) enemy.x = -60;
  if (enemy.x > ARENA_WIDTH + 60) enemy.x = ARENA_WIDTH + 60;
  if (enemy.y < HUD_HEIGHT - 60) enemy.y = HUD_HEIGHT - 60;
  if (enemy.y > ARENA_HEIGHT + 60) enemy.y = ARENA_HEIGHT + 60;
  return def;
}

/** Move a bullet or a cinder one frame; returns false when it is spent. */
export function updateBullet(bullet, dt) {
  bullet.x += bullet.vx * dt;
  bullet.y += bullet.vy * dt;
  bullet.life -= dt;
  if (bullet.life <= 0) return false;
  if (bullet.x < -20 || bullet.x > ARENA_WIDTH + 20 || bullet.y < HUD_HEIGHT - 20 || bullet.y > ARENA_HEIGHT + 20) return false;
  return true;
}

export function updateCinder(cinder, dt, player, magnet) {
  cinder.t += dt;
  cinder.life -= dt;
  const dx = player.x - cinder.x;
  const dy = player.y - cinder.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (magnet && dist < 280) {
    const pull = 620 * (1 - dist / 300);
    cinder.vx += (dx / dist) * pull * dt * 4;
    cinder.vy += (dy / dist) * pull * dt * 4;
  } else {
    cinder.vx *= 1 - 1.6 * dt;
    cinder.vy *= 1 - 1.6 * dt;
    cinder.vy += Math.sin(cinder.t * 2) * 12 * dt;
  }
  cinder.x += cinder.vx * dt;
  cinder.y += cinder.vy * dt;
  return cinder.life > 0;
}

export function updatePowerup(powerup, dt) {
  powerup.t += dt;
  powerup.y += powerup.vy * dt;
  powerup.life -= dt;
  if (powerup.y > ARENA_HEIGHT - 40) powerup.vy = -14;
  if (powerup.y < HUD_HEIGHT + 40) powerup.vy = 14;
  return powerup.life > 0;
}

export function updateParticle(part, dt) {
  part.x += part.vx * dt;
  part.y += part.vy * dt;
  part.vx *= 1 - 2.2 * dt;
  part.vy *= 1 - 2.2 * dt;
  part.life -= dt;
  return part.life > 0;
}

export function updatePopup(popup, dt) {
  popup.y -= 42 * dt;
  popup.life -= dt;
  return popup.life > 0;
}

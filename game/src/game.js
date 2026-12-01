// Cinder Surge — the game itself: screens, scoring, combo, collisions,
// death causes, and the fixed-step update the screenshots replay.
// Rendering lives in render.js, spawning in waves.js, movement in entities.js.

import {
  ARENA_WIDTH, ARENA_HEIGHT, HUD_HEIGHT, PLAYER_SPEED, PLAYER_RADIUS,
  PLAYER_FIRE_INTERVAL, PLAYER_RAPID_FIRE_INTERVAL,
  DASH_SPEED, DASH_TIME, DASH_COOLDOWN, HIT_INVULN_TIME, COMBO_WINDOW,
  COMBO_PER_MULTIPLIER, MAX_MULTIPLIER, GRAZE_MIN_DISTANCE,
  GRAZE_MAX_DISTANCE, GRAZE_SCORE, CINDER_SCORE, POWERUP_DROP_CHANCE,
  MAGNET_TIME, RAPID_TIME, SPREAD_TIME,
  ENEMIES, POWERUPS,
} from './config.js';
import { makeRng, range, chance } from './random.js';
import {
  makePlayer, makeEnemy, makeBullet, makeEmberShot, makeCinder,
  makePowerup, makeParticle, makePopup, updateEnemy, updateBullet,
  updateCinder, updatePowerup, updateParticle, updatePopup,
} from './entities.js';
import { WaveDirector } from './waves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const STEP = 1 / 60;

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.rng = makeRng(1);
    this.best = 0;
    this.time = 0;
    this.reset(1);
  }

  reset(seed) {
    this.rng = makeRng(seed);
    this.screen = SCREEN_TITLE;
    this.paused = false;
    this.score = 0;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.kills = 0;
    this.grazes = 0;
    this.cindersEaten = 0;
    this.player = makePlayer();
    this.enemies = [];
    this.bullets = [];
    this.enemyBullets = [];
    this.cinders = [];
    this.powerups = [];
    this.particles = [];
    this.popups = [];
    this.director = new WaveDirector();
    this.deathCause = '';
    this.lastHit = '';
    this.lastHitTimer = 0;
    this.shake = 0;
    this.flash = 0;
    this.waveBonus = 0;
    this.stars = [];
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({
        x: this.rng() * ARENA_WIDTH,
        y: HUD_HEIGHT + this.rng() * (ARENA_HEIGHT - HUD_HEIGHT),
        r: range(this.rng, 0.6, 2.2),
        tw: range(this.rng, 0, Math.PI * 2),
      });
    }
    this.motes = [];
    for (let i = 0; i < 26; i += 1) {
      this.motes.push({
        x: this.rng() * ARENA_WIDTH,
        y: this.rng() * ARENA_HEIGHT,
        s: range(this.rng, 6, 22),
        a: range(this.rng, 0.05, 0.16),
      });
    }
  }

  get multiplier() {
    return Math.min(MAX_MULTIPLIER, 1 + Math.floor(this.combo / COMBO_PER_MULTIPLIER));
  }

  get wave() {
    return this.director.wave;
  }

  start() {
    this.screen = SCREEN_PLAY;
    this.director.startWave(1, this.rng);
    this.sound.startMusic();
  }

  /** One fixed step. `c` carries the frame's controls (see main.js). */
  step(dt, c) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.lastHitTimer > 0) this.lastHitTimer -= dt;
    this.updateParticles(dt);
    this.updatePopups(dt);

    if (this.screen === SCREEN_TITLE) {
      this.driftMotes(dt);
      if (c.startPressed) this.start();
      return;
    }
    if (this.screen === SCREEN_OVER) {
      this.driftMotes(dt);
      if (c.restartPressed || c.startPressed) {
        this.reset(this.seedForNextRun());
        this.start();
      }
      return;
    }
    // SCREEN_PLAY
    if (c.restartPressed) {
      this.reset(this.seedForNextRun());
      this.start();
      return;
    }
    if (c.pausePressed) {
      this.paused = !this.paused;
      return;
    }
    if (this.paused) return;
    this.updatePlay(dt, c);
  }

  /** The next run re-seeds from the clock so replays differ; shots pin it. */
  seedForNextRun() {
    return (Date.now() % 2147483647) || 7;
  }

  driftMotes(dt) {
    for (const mote of this.motes) {
      mote.y -= mote.s * dt;
      if (mote.y < HUD_HEIGHT - 10) {
        mote.y = ARENA_HEIGHT + 10;
        mote.x = this.rng() * ARENA_WIDTH;
      }
    }
  }

  updatePlay(dt, c) {
    const p = this.player;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    for (const key of ['magnetTimer', 'rapidTimer', 'spreadTimer', 'invulnTimer', 'dashCooldown']) {
      if (p[key] > 0) p[key] -= dt;
    }

    // --- movement & dash ---
    const mx = c.moveX;
    const my = c.moveY;
    const moving = mx !== 0 || my !== 0;
    if (c.dashPressed && p.dashCooldown <= 0 && p.dashTimer <= 0 && moving) {
      const len = Math.hypot(mx, my);
      p.dashX = mx / len;
      p.dashY = my / len;
      p.dashTimer = DASH_TIME;
      p.dashCooldown = DASH_COOLDOWN;
      p.invulnTimer = Math.max(p.invulnTimer, DASH_TIME + 0.1);
      this.sound.dash();
      this.burst(p.x, p.y, '#7dd3fc', 8, 160);
    }
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashX * DASH_SPEED;
      p.vy = p.dashY * DASH_SPEED;
    } else {
      const tx = mx * PLAYER_SPEED;
      const ty = my * PLAYER_SPEED;
      p.vx += (tx - p.vx) * Math.min(1, dt * 14);
      p.vy += (ty - p.vy) * Math.min(1, dt * 14);
    }
    p.x = Math.max(PLAYER_RADIUS + 6, Math.min(ARENA_WIDTH - PLAYER_RADIUS - 6, p.x + p.vx * dt));
    p.y = Math.max(HUD_HEIGHT + PLAYER_RADIUS + 6, Math.min(ARENA_HEIGHT - PLAYER_RADIUS - 6, p.y + p.vy * dt));
    p.angle = Math.atan2(c.aimY - p.y, c.aimX - p.x);
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.pop();

    // --- firing toward the mouse ---
    p.fireTimer -= dt;
    if (c.firing && p.fireTimer <= 0) {
      const interval = p.rapidTimer > 0 ? PLAYER_RAPID_FIRE_INTERVAL : PLAYER_FIRE_INTERVAL;
      p.fireTimer = interval;
      const spread = p.spreadTimer > 0 ? [-0.19, 0, 0.19] : [0];
      for (const off of spread) {
        this.bullets.push(makeBullet(
          p.x + Math.cos(p.angle) * 20,
          p.y + Math.sin(p.angle) * 20,
          p.angle + off,
          true,
        ));
      }
      this.sound.shoot();
    }

    // --- waves ---
    const event = this.director.update(dt, this);
    if (event === 'boss') {
      this.sound.bossRoar();
      this.shake = 14;
      this.popups.push(makePopup(ARENA_WIDTH / 2, 180, 'THE MAGMA MAW', '#ff4081', true));
    }

    // --- enemies ---
    for (const enemy of this.enemies) {
      updateEnemy(enemy, dt, p, this.rng);
      if (enemy.kind === 'boss') this.updateBossAttacks(enemy, dt);
    }

    // --- bullets ---
    for (const bullet of this.bullets) {
      if (!updateBullet(bullet, dt)) {
        bullet.dead = true;
        continue;
      }
      if (!bullet.friendly) continue;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.x - bullet.x;
        const dy = enemy.y - bullet.y;
        const rr = enemy.radius + bullet.radius;
        if (dx * dx + dy * dy < rr * rr) {
          bullet.dead = true;
          enemy.hp -= 1;
          enemy.flash = 0.09;
          enemy.x += bullet.vx * 0.004;
          enemy.y += bullet.vy * 0.004;
          this.burst(bullet.x, bullet.y, '#67e8f9', 3, 120);
          if (enemy.hp <= 0) this.killEnemy(enemy);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);

    for (const shot of this.enemyBullets) {
      if (!updateBullet(shot, dt)) {
        shot.dead = true;
        continue;
      }
      const dx = p.x - shot.x;
      const dy = p.y - shot.y;
      const rr = p.radius + shot.radius - 2;
      if (dx * dx + dy * dy < rr * rr) {
        shot.dead = true;
        this.damagePlayer('Ember burst from the Magma Maw');
      }
    }
    this.enemyBullets = this.enemyBullets.filter((b) => !b.dead);

    // --- enemies vs player, and grazes ---
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const dx = p.x - enemy.x;
      const dy = p.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      const rr = p.radius + enemy.radius;
      if (dist < rr) {
        this.damagePlayer(ENEMIES[enemy.kind].death);
        if (enemy.kind !== 'boss') {
          enemy.dead = true;
          this.burst(enemy.x, enemy.y, ENEMIES[enemy.kind].color, 10, 200);
        }
        continue;
      }
      if (dist > GRAZE_MIN_DISTANCE && dist < GRAZE_MAX_DISTANCE && enemy.grazeTimer <= 0) {
        enemy.grazeTimer = 1;
        this.grazes += 1;
        this.addScore(GRAZE_SCORE, enemy.x, enemy.y, `GRAZE +${GRAZE_SCORE * this.multiplier}`, true);
        this.sound.graze();
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);

    // --- cinders & power-ups ---
    const magnet = p.magnetTimer > 0;
    for (const cinder of this.cinders) {
      if (!updateCinder(cinder, dt, p, magnet)) {
        cinder.dead = true;
        continue;
      }
      const dx = p.x - cinder.x;
      const dy = p.y - cinder.y;
      if (dx * dx + dy * dy < (p.radius + cinder.radius + 6) ** 2) {
        cinder.dead = true;
        this.cindersEaten += 1;
        this.bumpCombo();
        this.score += CINDER_SCORE * this.multiplier;
        this.sound.pickup(this.combo);
      }
    }
    this.cinders = this.cinders.filter((c) => !c.dead);

    for (const powerup of this.powerups) {
      if (!updatePowerup(powerup, dt)) {
        powerup.dead = true;
        continue;
      }
      const dx = p.x - powerup.x;
      const dy = p.y - powerup.y;
      if (dx * dx + dy * dy < (p.radius + powerup.radius + 6) ** 2) {
        powerup.dead = true;
        this.applyPowerup(powerup.kind);
      }
    }
    this.powerups = this.powerups.filter((u) => !u.dead);

    // --- wave clear ---
    if (this.director.waveCleared(this.enemies.length)) {
      this.waveBonus = 100 * this.director.wave;
      this.score += this.waveBonus;
      this.popups.push(makePopup(
        ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 40,
        `WAVE ${this.director.wave} CLEAR  +${this.waveBonus}`, '#ffd740', true,
      ));
      this.sound.waveClear();
      this.director.startIntermission(2.5);
    }
    this.driftMotes(dt);
  }

  updateBossAttacks(boss, dt) {
    if (boss.burstTimer <= 0) {
      boss.burstTimer = 2.3;
      const count = 10;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + boss.t * 0.3;
        this.enemyBullets.push(makeEmberShot(boss.x, boss.y, angle));
      }
      this.sound.shoot();
    }
    if (boss.spawnTimer <= 0) {
      boss.spawnTimer = 6;
      for (let i = 0; i < 2; i += 1) {
        this.enemies.push(makeEnemy('wraith', boss.x + range(this.rng, -50, 50), boss.y + range(this.rng, -50, 50), this.director.wave, this.rng));
      }
    }
  }

  bumpCombo() {
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
  }

  /** Add `base * multiplier` points; a popup names the award when asked. */
  addScore(base, x, y, label, popup) {
    const value = base * this.multiplier;
    this.score += value;
    if (popup) this.popups.push(makePopup(x, y - 18, label, '#ffffff', false));
  }

  killEnemy(enemy) {
    enemy.dead = true;
    const def = ENEMIES[enemy.kind];
    this.kills += 1;
    this.bumpCombo();
    this.addScore(def.score, enemy.x, enemy.y, `+${def.score * this.multiplier}`, true);
    this.burst(enemy.x, enemy.y, def.color, enemy.kind === 'boss' ? 46 : 16, enemy.kind === 'boss' ? 320 : 240);
    this.sound.explode(enemy.kind === 'boss');
    if (enemy.kind === 'boss') {
      this.director.boss = null;
      this.shake = 18;
      this.popups.push(makePopup(ARENA_WIDTH / 2, 240, 'MAGMA MAW DOWN!', '#ff4081', true));
      for (let i = 0; i < 8; i += 1) {
        this.cinders.push(makeCinder(
          enemy.x + range(this.rng, -60, 60),
          enemy.y + range(this.rng, -60, 60),
          this.rng,
        ));
      }
      this.powerups.push(makePowerup(enemy.x, enemy.y, this.rng));
    } else {
      const cinderCount = enemy.kind === 'splitter' ? 3 : 1 + (chance(this.rng, 0.35) ? 1 : 0);
      for (let i = 0; i < cinderCount; i += 1) {
        this.cinders.push(makeCinder(enemy.x, enemy.y, this.rng));
      }
      if (chance(this.rng, POWERUP_DROP_CHANCE)) {
        this.powerups.push(makePowerup(enemy.x, enemy.y, this.rng));
      }
      if (enemy.kind === 'splitter') {
        for (let i = 0; i < 2; i += 1) {
          const mite = makeEnemy('wraith', enemy.x + (i === 0 ? -24 : 24), enemy.y, this.director.wave, this.rng);
          this.enemies.push(mite);
        }
      }
    }
  }

  applyPowerup(kind) {
    const p = this.player;
    const def = POWERUPS[kind];
    if (kind === 'shield') p.shield = true;
    else if (kind === 'magnet') p.magnetTimer = MAGNET_TIME;
    else if (kind === 'rapid') p.rapidTimer = RAPID_TIME;
    else if (kind === 'spread') p.spreadTimer = SPREAD_TIME;
    else if (kind === 'heart') this.lives = Math.min(5, this.lives + 1);
    this.popups.push(makePopup(p.x, p.y - 30, def.name, def.color, true));
    this.sound.powerup();
    this.burst(p.x, p.y, def.color, 14, 220);
  }

  damagePlayer(cause) {
    const p = this.player;
    if (p.invulnTimer > 0 || p.dashTimer > 0 || this.screen !== SCREEN_PLAY) return;
    if (p.shield) {
      p.shield = false;
      p.invulnTimer = 1;
      this.popups.push(makePopup(p.x, p.y - 30, 'SHIELD DOWN!', '#40c4ff', true));
      this.sound.hit();
      this.burst(p.x, p.y, '#40c4ff', 18, 260);
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.lastHit = cause;
    this.lastHitTimer = 3;
    this.shake = 16;
    this.flash = 0.7;
    this.sound.hit();
    this.burst(p.x, p.y, '#ff5252', 26, 320);
    p.invulnTimer = HIT_INVULN_TIME;
    if (this.lives <= 0) {
      this.deathCause = cause;
      this.screen = SCREEN_OVER;
      if (this.score > this.best) this.best = this.score;
      this.sound.gameOver();
      this.sound.stopMusic();
    }
  }

  burst(x, y, color, count, speed) {
    this.particles.push(...makeParticle(x, y, color, count, this.rng, speed));
  }

  updateParticles(dt) {
    this.particles = this.particles.filter((part) => updateParticle(part, dt));
  }

  updatePopups(dt) {
    this.popups = this.popups.filter((popup) => updatePopup(popup, dt));
  }

  /** Advance the live game by one fixed step; used by the main loop. */
  fixedStep(c) {
    this.step(STEP, c);
  }
}

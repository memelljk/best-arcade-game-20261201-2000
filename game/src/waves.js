// The wave director: what each wave fields, when it spawns, and when the
// Magma Maw shows up. It only decides spawns; game.js owns the arrays.

import { kindsForWave, isBossWave, waveEnemyCount, spawnInterval } from './config.js';
import { pick } from './random.js';
import { edgeSpawn, makeEnemy } from './entities.js';

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.queue = [];
    this.spawnTimer = 0;
    this.spawned = 0;
    this.total = 0;
    this.bossSpawned = false;
    this.boss = null;
    this.betweenWaves = false;
    this.betweenTimer = 0;
    this.banner = '';
    this.bannerTimer = 0;
  }

  startWave(wave, rng) {
    this.wave = wave;
    this.queue = [];
    const count = waveEnemyCount(wave);
    const kinds = kindsForWave(wave);
    for (let i = 0; i < count; i += 1) {
      // Early spawns stay easy; the nasty kinds join as the queue drains.
      const pool = i < 3 ? ['wraith'] : kinds;
      this.queue.push(pick(rng, pool));
    }
    this.total = count;
    this.spawned = 0;
    this.spawnTimer = 0.4;
    this.bossSpawned = false;
    this.boss = null;
    this.betweenWaves = false;
    this.banner = isBossWave(wave) ? `WAVE ${wave} — THE MAGMA MAW` : `WAVE ${wave}`;
    this.bannerTimer = 2.2;
    return this.banner;
  }

  startIntermission(seconds) {
    this.betweenWaves = true;
    this.betweenTimer = seconds;
    this.banner = '';
  }

  /**
   * Spawn due enemies into `game.enemies`. Returns 'boss' the frame the
   * boss arrives so game.js can roar and shake the screen.
   */
  update(dt, game) {
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.betweenWaves) {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) {
        this.betweenWaves = false;
        this.startWave(this.wave + 1, game.rng);
      }
      return null;
    }
    if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const kind = this.queue.shift();
        const spot = edgeSpawn(game.rng);
        game.enemies.push(makeEnemy(kind, spot.x, spot.y, this.wave, game.rng));
        this.spawned += 1;
        this.spawnTimer = spawnInterval(this.wave, this.spawned, this.total);
      }
    } else if (isBossWave(this.wave) && !this.bossSpawned && game.enemies.length < 4) {
      const spot = edgeSpawn(game.rng);
      const boss = makeEnemy('boss', spot.x, spot.y, this.wave, game.rng);
      game.enemies.push(boss);
      this.boss = boss;
      this.bossSpawned = true;
      return 'boss';
    }
    return null;
  }

  /** True when nothing is left to spawn, nothing is left alive, and the boss (if any) is gone. */
  waveCleared(enemiesAlive) {
    return !this.betweenWaves && this.queue.length === 0 && enemiesAlive === 0 && !this.boss;
  }
}

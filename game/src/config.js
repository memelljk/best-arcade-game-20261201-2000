// Cinder Surge — tuning constants and the enemy / power-up tables.
// One place for every number the game balances on, so a tweak never
// means hunting through the update code.

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const HUD_HEIGHT = 72;

export const PLAYER_RADIUS = 14;
export const PLAYER_SPEED = 340;
export const PLAYER_FIRE_INTERVAL = 0.15;
export const PLAYER_RAPID_FIRE_INTERVAL = 0.07;
export const BULLET_SPEED = 640;
export const BULLET_RADIUS = 5;
export const DASH_SPEED = 950;
export const DASH_TIME = 0.18;
export const DASH_COOLDOWN = 2.2;
export const HIT_INVULN_TIME = 1.6;

export const COMBO_WINDOW = 2.5;
export const COMBO_PER_MULTIPLIER = 6;
export const MAX_MULTIPLIER = 8;

export const GRAZE_MIN_DISTANCE = 34;
export const GRAZE_MAX_DISTANCE = 62;
export const GRAZE_SCORE = 25;

export const CINDER_SCORE = 10;
export const POWERUP_DROP_CHANCE = 0.14;
export const POWERUP_LIFETIME = 10;
export const MAGNET_TIME = 7;
export const RAPID_TIME = 8;
export const SPREAD_TIME = 8;

/** Enemy kinds, keyed by id. `score` is the base kill value before the combo multiplier. */
export const ENEMIES = {
  wraith: {
    name: 'Soot Wraith',
    radius: 18,
    speed: 95,
    hp: 1,
    score: 50,
    color: '#b388ff',
    dark: '#5e35b1',
    death: 'Ram by a Soot Wraith',
  },
  darter: {
    name: 'Spark Darter',
    radius: 14,
    speed: 235,
    hp: 1,
    score: 100,
    color: '#ff5252',
    dark: '#b71c1c',
    death: 'Caught by a Spark Darter',
  },
  spinner: {
    name: 'Ember Spinner',
    radius: 20,
    speed: 105,
    hp: 2,
    score: 150,
    color: '#ffab40',
    dark: '#e65100',
    death: 'Clipped by an Ember Spinner',
  },
  splitter: {
    name: 'Cinder Mite',
    radius: 24,
    speed: 62,
    hp: 2,
    score: 150,
    color: '#69f0ae',
    dark: '#00c853',
    death: 'Swallowed by a Cinder Mite',
  },
  boss: {
    name: 'Magma Maw',
    radius: 64,
    speed: 48,
    hp: 130,
    score: 2000,
    color: '#ff4081',
    dark: '#880e4f',
    death: 'Devoured by the Magma Maw',
  },
};

/** Which kinds a wave may spawn, by wave number. Boss waves are every 5th. */
export function kindsForWave(wave) {
  const kinds = ['wraith'];
  if (wave >= 2) kinds.push('darter');
  if (wave >= 3) kinds.push('spinner');
  if (wave >= 4) kinds.push('splitter');
  return kinds;
}

export function isBossWave(wave) {
  return wave % 5 === 0;
}

/** How many ordinary enemies a wave fields, before the boss. */
export function waveEnemyCount(wave) {
  return 5 + wave * 3;
}

/** Seconds between spawns at the start of a wave; it tightens as the wave goes on. */
export function spawnInterval(wave, spawned, total) {
  const base = Math.max(0.28, 0.85 - wave * 0.05);
  return base * (1 - (spawned / Math.max(1, total)) * 0.35);
}

export const POWERUPS = {
  shield: { name: 'AEGIS SHIELD', color: '#40c4ff', letter: 'S', weight: 25 },
  magnet: { name: 'CINDER MAGNET', color: '#ffd740', letter: 'M', weight: 20 },
  rapid: { name: 'RAPID KINDLE', color: '#ff6e40', letter: 'R', weight: 25 },
  spread: { name: 'TRIPLE FLARE', color: '#ea80fc', letter: 'T', weight: 25 },
  heart: { name: 'EXTRA LIFE', color: '#ff5252', letter: '+', weight: 5 },
};

export const POWERUP_KEYS = Object.keys(POWERUPS);

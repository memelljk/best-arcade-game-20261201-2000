// Cinder Surge — boot and the fixed-step loop. The arena is a fixed
// 1280x720 logical space, scaled to the window; ?shot=cover|wave|boss|over
// stages one deterministic screenshot scene instead of the live game.

import { Game } from './game.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const ARENA_WIDTH = 1280;
const ARENA_HEIGHT = 720;
const STEP = 1 / 60;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

// Errors are collected where a headless check can read them back.
window.__gameErrors = [];
window.addEventListener('error', (event) => {
  window.__gameErrors.push(String(event.message || event.error || 'error'));
});
window.addEventListener('unhandledrejection', (event) => {
  window.__gameErrors.push(String(event.reason || 'rejection'));
});

function fitCanvas() {
  const scale = Math.min(window.innerWidth / ARENA_WIDTH, window.innerHeight / ARENA_HEIGHT);
  const w = Math.floor(ARENA_WIDTH * scale);
  const h = Math.floor(ARENA_HEIGHT * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - w) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - h) / 2)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const sound = new SoundBank();
const input = new Input(canvas);
input.onFirstGesture = () => sound.resume();
const game = new Game(sound);
window.__game = game;

function controlsFromInput() {
  return {
    moveX: input.moveX(),
    moveY: input.moveY(),
    aimX: input.mouseX,
    aimY: input.mouseY,
    firing: input.firing,
    dashPressed: input.wasPressed('ShiftLeft') || input.wasPressed('ShiftRight'),
    restartPressed: input.wasPressed('KeyR'),
    startPressed: input.wasPressed('Enter') || input.wasPressed('Space') || input.wasClicked(),
    pausePressed: input.wasPressed('KeyP'),
  };
}

function announce() {
  if (!status) return;
  if (game.screen === 'over') {
    status.textContent = `Game over. Final score ${game.score}. ${game.deathCause} Press R to restart.`;
  } else if (game.screen === 'play') {
    status.textContent = `Score ${game.score}, wave ${game.wave}, lives ${game.lives}.`;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;

if (shot) {
  // Screenshot mode: no audio, one staged frame, then hold it still.
  sound.enabled = false;
  stageShot(shot, game);
  draw(ctx, game, { x: input.mouseX, y: input.mouseY });
  announce();
  window.__shotReady = true;
} else {
  game.reset(seed);
  let last = performance.now();
  let acc = 0;
  let announcedAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      if (input.wasPressed('KeyM')) sound.toggleMute();
      game.step(STEP, controlsFromInput());
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;
    draw(ctx, game, { x: input.mouseX, y: input.mouseY });
    input.endFrame();
    if (now - announcedAt > 1000) {
      announcedAt = now;
      announce();
    }
  }
  requestAnimationFrame(frame);
}

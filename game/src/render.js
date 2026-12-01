// Cinder Surge — everything drawn: the furnace arena, the ships, the
// HUD (score on top, lives in a corner, wave number), and the title and
// game-over screens. No assets: every sprite is drawn from primitives.

import {
  ARENA_WIDTH, ARENA_HEIGHT, HUD_HEIGHT, ENEMIES, POWERUPS,
} from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './game.js';

const FONT_DISPLAY = '"Arial Black", Arial, sans-serif';
const FONT_BODY = 'Arial, sans-serif';

function fmt(n) {
  return n.toLocaleString('en-US');
}

export function draw(ctx, game, mouse) {
  ctx.save();
  if (game.shake > 0.5) {
    const s = game.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx, game);
  if (game.screen === SCREEN_TITLE) {
    drawTitle(ctx, game);
  } else {
    drawCinders(ctx, game);
    drawPowerups(ctx, game);
    drawEnemies(ctx, game);
    drawBullets(ctx, game);
    drawPlayer(ctx, game);
    drawParticles(ctx, game);
    drawPopups(ctx, game);
    drawHud(ctx, game);
    if (game.screen === SCREEN_PLAY && mouse) drawCrosshair(ctx, mouse);
    if (game.director.bannerTimer > 0 && game.director.banner) drawBanner(ctx, game);
    if (game.paused) drawPaused(ctx);
    if (game.screen === SCREEN_OVER) drawGameOver(ctx, game);
  }
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 60, ${game.flash * 0.32})`;
    ctx.fillRect(-20, -20, ARENA_WIDTH + 40, ARENA_HEIGHT + 40);
  }
  ctx.restore();
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  grad.addColorStop(0, '#160a24');
  grad.addColorStop(0.55, '#1d0b1e');
  grad.addColorStop(1, '#2b0f0a');
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, ARENA_WIDTH + 40, ARENA_HEIGHT + 40);

  // Twinkling starfield.
  for (const star of game.stars) {
    const a = 0.25 + 0.55 * Math.abs(Math.sin(game.time * 1.4 + star.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  ctx.globalAlpha = 1;

  // Slowly rising ember motes.
  for (const mote of game.motes) {
    ctx.globalAlpha = mote.a;
    ctx.fillStyle = '#ff9e40';
    ctx.beginPath();
    ctx.arc(mote.x, mote.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Arena floor grid, faint.
  ctx.strokeStyle = 'rgba(255, 158, 64, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < ARENA_WIDTH; x += 80) {
    ctx.moveTo(x, HUD_HEIGHT);
    ctx.lineTo(x, ARENA_HEIGHT);
  }
  for (let y = HUD_HEIGHT + 80; y < ARENA_HEIGHT; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
  }
  ctx.stroke();

  // Furnace glow along the floor.
  const floor = ctx.createLinearGradient(0, ARENA_HEIGHT - 90, 0, ARENA_HEIGHT);
  floor.addColorStop(0, 'rgba(255, 110, 40, 0)');
  floor.addColorStop(1, 'rgba(255, 110, 40, 0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA_HEIGHT - 90, ARENA_WIDTH, 90);
}

function drawPlayer(ctx, game) {
  const p = game.player;
  if (game.screen !== SCREEN_PLAY) return;
  const blink = p.invulnTimer > 0 && Math.floor(game.time * 14) % 2 === 0;
  if (blink) return;

  // Engine trail.
  for (let i = 0; i < p.trail.length; i += 1) {
    const t = p.trail[i];
    const a = (1 - i / p.trail.length) * 0.35;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ff9e40';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 9 - i * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.shadowColor = '#ffb347';
  ctx.shadowBlur = 18;
  // Hull: a bold ember dart.
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff6e40';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#1d0b1e';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Shield ring.
  if (p.shield) {
    ctx.strokeStyle = 'rgba(64, 196, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26 + Math.sin(game.time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Dash cooldown pip under the ship.
  if (p.dashCooldown > 0) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.fillRect(p.x - 14, p.y + 24, 28, 4);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(p.x - 14, p.y + 24, 28 * (1 - p.dashCooldown / 2.2), 4);
  }
}

function drawEnemies(ctx, game) {
  for (const e of game.enemies) {
    const def = ENEMIES[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 16;
    if (e.kind === 'wraith') {
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      for (let i = 0; i <= 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        const r = e.radius * (1 + 0.14 * Math.sin(a * 3 + game.time * 4));
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1d0b1e';
      ctx.beginPath();
      ctx.arc(-6, -4, 3.4, 0, Math.PI * 2);
      ctx.arc(6, -4, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'darter') {
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(-12, -11);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'spinner') {
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1d0b1e';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : def.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.cos(a) * e.radius;
        const y = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1d0b1e';
      ctx.beginPath();
      ctx.arc(-7, -4, 3, 0, Math.PI * 2);
      ctx.arc(7, -4, 3, 0, Math.PI * 2);
      ctx.arc(0, 7, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boss') {
      // The Magma Maw: a huge spiked maw with a glowing gullet.
      ctx.rotate(e.angle);
      ctx.fillStyle = flash ? '#ffffff' : def.dark;
      ctx.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const r = i % 2 === 0 ? e.radius : e.radius * 0.82;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      const jaw = 0.5 + 0.3 * Math.sin(game.time * 3);
      ctx.fillStyle = '#1d0b1e';
      ctx.beginPath();
      ctx.moveTo(e.radius * 0.55, 0);
      ctx.arc(0, 0, e.radius * 0.55, -jaw, jaw);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(e.radius * 0.28, 0, 10 + Math.sin(game.time * 6) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.45, -e.radius * 0.35, 6, 0, Math.PI * 2);
      ctx.arc(-e.radius * 0.45, e.radius * 0.35, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d0b1e';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.45, -e.radius * 0.35, 2.6, 0, Math.PI * 2);
      ctx.arc(-e.radius * 0.45, e.radius * 0.35, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Boss health bar, always on top.
    if (e.kind === 'boss') {
      const w = 260;
      const x = ARENA_WIDTH / 2 - w / 2;
      const y = HUD_HEIGHT + 14;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(x - 4, y - 4, w + 8, 18);
      ctx.fillStyle = '#3d0a1e';
      ctx.fillRect(x, y, w, 10);
      ctx.fillStyle = '#ff4081';
      ctx.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT_BODY}`;
      ctx.textAlign = 'center';
      ctx.fillText('MAGMA MAW', ARENA_WIDTH / 2, y + 26);
    }
  }
}

function drawBullets(ctx, game) {
  for (const b of game.bullets) {
    ctx.save();
    ctx.shadowColor = '#67e8f9';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const b of game.enemyBullets) {
    ctx.save();
    ctx.shadowColor = '#ff4081';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff80ab';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + Math.sin(game.time * 8) * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawCinders(ctx, game) {
  for (const c of game.cinders) {
    const pulse = 1 + 0.25 * Math.sin(c.t * 6);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.PI / 4);
    ctx.shadowColor = '#ffd740';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffd740';
    const s = c.radius * pulse;
    ctx.fillRect(-s / 1.4, -s / 1.4, s * 1.4, s * 1.4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff8e1';
    ctx.fillRect(-s / 3, -s / 3, s / 1.5, s / 1.5);
    ctx.restore();
  }
}

function drawPowerups(ctx, game) {
  for (const u of game.powerups) {
    const def = POWERUPS[u.kind];
    const blink = u.life < 3 && Math.floor(game.time * 8) % 2 === 0;
    if (blink) continue;
    const bob = Math.sin(u.t * 3) * 4;
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(10, 8, 20, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = `bold 18px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.letter, 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, game) {
  for (const part of game.particles) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, game) {
  for (const popup of game.popups) {
    const a = Math.max(0, popup.life / popup.maxLife);
    ctx.globalAlpha = a;
    ctx.font = popup.big ? `bold 26px ${FONT_DISPLAY}` : `bold 16px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText(popup.text, popup.x, popup.y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, game) {
  // Top bar.
  ctx.fillStyle = 'rgba(8, 5, 18, 0.82)';
  ctx.fillRect(0, 0, ARENA_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#ff6e40';
  ctx.fillRect(0, HUD_HEIGHT - 3, ARENA_WIDTH, 3);

  // Lives, top-left: ship icons + count.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT_BODY}`;
  ctx.fillText('LIVES', 20, 18);
  for (let i = 0; i < Math.max(0, game.lives); i += 1) {
    const x = 30 + i * 30;
    const y = 46;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (game.player.shield) {
    ctx.fillStyle = '#40c4ff';
    ctx.font = `bold 12px ${FONT_BODY}`;
    ctx.fillText('SHIELD', 20, 66);
  }

  // Score, top-centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd740';
  ctx.font = `bold 34px ${FONT_DISPLAY}`;
  ctx.fillText(fmt(game.score), ARENA_WIDTH / 2, 26);
  ctx.fillStyle = '#b0a8c8';
  ctx.font = `bold 12px ${FONT_BODY}`;
  ctx.fillText('SCORE', ARENA_WIDTH / 2, 52);

  // Combo meter under the score.
  if (game.combo > 1) {
    const w = 150;
    const x = ARENA_WIDTH / 2 - w / 2 - 52;
    const y = 60;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = game.multiplier >= 5 ? '#ff4081' : '#ffab40';
    ctx.fillRect(x, y, w * (game.comboTimer / 2.5), 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 14px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.fillText(`COMBO x${game.multiplier}`, x + w + 10, y + 3);
    ctx.textAlign = 'center';
  }

  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 13px ${FONT_BODY}`;
  ctx.fillText('WAVE', ARENA_WIDTH - 20, 18);
  ctx.fillStyle = '#ffab40';
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(String(Math.max(1, game.wave)), ARENA_WIDTH - 20, 44);

  // Active power-up timers, bottom-left.
  const p = game.player;
  const chips = [];
  if (p.magnetTimer > 0.5) chips.push(['MAGNET', p.magnetTimer, '#ffd740']);
  if (p.rapidTimer > 0.5) chips.push(['RAPID', p.rapidTimer, '#ff6e40']);
  if (p.spreadTimer > 0.5) chips.push(['TRIPLE', p.spreadTimer, '#ea80fc']);
  chips.forEach(([label, t, color], i) => {
    const y = ARENA_HEIGHT - 18 - i * 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(14, y - 9, 118, 18);
    ctx.fillStyle = color;
    ctx.fillRect(14, y - 9, 118 * Math.max(0, t / 8), 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT_BODY}`;
    ctx.fillText(`${label} ${Math.ceil(t)}s`, 20, y);
  });

  // Dash hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = p.dashCooldown <= 0 ? '#7dd3fc' : 'rgba(255, 255, 255, 0.35)';
  ctx.font = `bold 12px ${FONT_BODY}`;
  ctx.fillText(p.dashCooldown <= 0 ? 'SHIFT — DASH READY' : 'SHIFT — DASH…', ARENA_WIDTH - 20, ARENA_HEIGHT - 18);

  // Last hit reason, briefly near the bottom so it never collides with
  // the boss health bar or the wave banner at the top.
  if (game.lastHitTimer > 0 && game.screen === SCREEN_PLAY) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, game.lastHitTimer);
    ctx.fillStyle = '#ff8a80';
    ctx.font = `bold 15px ${FONT_BODY}`;
    ctx.fillText(game.lastHit, ARENA_WIDTH / 2, ARENA_HEIGHT - 48);
    ctx.globalAlpha = 1;
  }
}

function drawCrosshair(ctx, mouse) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(mouse.x - 15, mouse.y);
  ctx.lineTo(mouse.x - 6, mouse.y);
  ctx.moveTo(mouse.x + 6, mouse.y);
  ctx.lineTo(mouse.x + 15, mouse.y);
  ctx.moveTo(mouse.x, mouse.y - 15);
  ctx.lineTo(mouse.x, mouse.y - 6);
  ctx.moveTo(mouse.x, mouse.y + 6);
  ctx.lineTo(mouse.x, mouse.y + 15);
  ctx.stroke();
  ctx.restore();
}

function drawBanner(ctx, game) {
  const a = Math.min(1, game.director.bannerTimer);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = `bold 44px ${FONT_DISPLAY}`;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineWidth = 8;
  ctx.strokeText(game.director.banner, ARENA_WIDTH / 2, 150);
  ctx.fillStyle = '#ffd740';
  ctx.fillText(game.director.banner, ARENA_WIDTH / 2, 150);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 44px ${FONT_DISPLAY}`;
  ctx.fillText('PAUSED', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 10);
  ctx.font = `bold 16px ${FONT_BODY}`;
  ctx.fillText('Press P to resume — R restarts instantly', ARENA_WIDTH / 2, ARENA_HEIGHT / 2 + 30);
}

function drawTitle(ctx, game) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd740';
  ctx.font = `bold 84px ${FONT_DISPLAY}`;
  ctx.shadowColor = '#ff6e40';
  ctx.shadowBlur = 34;
  ctx.fillText('CINDER', ARENA_WIDTH / 2, 250);
  ctx.fillText('SURGE', ARENA_WIDTH / 2, 340);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${FONT_BODY}`;
  ctx.fillText('Ride the ember storm. Chain the cinders. Survive the Maw.', ARENA_WIDTH / 2, 392);

  const lines = [
    'WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK / SPACE — fire',
    'SHIFT — dash through danger      R — instant restart      P — pause      M — mute',
    'Chain kills and cinders to raise your combo up to x8.',
    'Graze an enemy for +25. Boss every 5th wave. Good luck, Kindler.',
  ];
  ctx.fillStyle = '#cfc8e0';
  ctx.font = `16px ${FONT_BODY}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, ARENA_WIDTH / 2, 448 + i * 28);
  });

  const pulse = 0.7 + 0.3 * Math.sin(game.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffab40';
  ctx.font = `bold 26px ${FONT_DISPLAY}`;
  ctx.fillText('ENTER OR CLICK TO START', ARENA_WIDTH / 2, 596);
  ctx.globalAlpha = 1;

  if (game.best > 0) {
    ctx.fillStyle = '#b0a8c8';
    ctx.font = `bold 15px ${FONT_BODY}`;
    ctx.fillText(`BEST SCORE  ${fmt(game.best)}`, ARENA_WIDTH / 2, 640);
  }
  ctx.fillStyle = '#8a84a0';
  ctx.font = `13px ${FONT_BODY}`;
  ctx.fillText('An original arcade game — art and sound made in code, nothing downloaded.', ARENA_WIDTH / 2, 690);
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(8, 2, 10, 0.78)';
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5252';
  ctx.font = `bold 72px ${FONT_DISPLAY}`;
  ctx.shadowColor = '#ff1744';
  ctx.shadowBlur = 30;
  ctx.fillText('GAME OVER', ARENA_WIDTH / 2, 210);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffb3ab';
  ctx.font = `bold 20px ${FONT_BODY}`;
  ctx.fillText(game.deathCause || 'The ember storm got you.', ARENA_WIDTH / 2, 258);

  ctx.fillStyle = '#ffd740';
  ctx.font = `bold 56px ${FONT_DISPLAY}`;
  ctx.fillText(fmt(game.score), ARENA_WIDTH / 2, 348);
  ctx.fillStyle = '#b0a8c8';
  ctx.font = `bold 14px ${FONT_BODY}`;
  ctx.fillText('FINAL SCORE', ARENA_WIDTH / 2, 382);

  const stats = [
    `WAVE REACHED  ${Math.max(1, game.wave)}`,
    `KILLS  ${game.kills}`,
    `GRAZES  ${game.grazes}`,
    `CINDERS  ${game.cindersEaten}`,
    `BEST  ${fmt(Math.max(game.best, game.score))}`,
  ];
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 17px ${FONT_BODY}`;
  stats.forEach((line, i) => {
    ctx.fillText(line, ARENA_WIDTH / 2, 430 + i * 30);
  });

  const pulse = 0.7 + 0.3 * Math.sin(game.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `bold 24px ${FONT_DISPLAY}`;
  ctx.fillText('PRESS R FOR INSTANT RESTART', ARENA_WIDTH / 2, 620);
  ctx.globalAlpha = 1;
}

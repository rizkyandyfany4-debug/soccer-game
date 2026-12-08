// Neon Street Soccer 3v3 — every pixel the game draws, on one canvas.
// Arena, crowd, striped pitch, goals, players, ball trail, scoreboard,
// meters, and the how-to / goal / full-time screens.

import {
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CONTROLS,
  GOAL_CELEBRATION_SECONDS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  HYPE_MAX,
  MATCH_SECONDS,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  TEAMS,
} from './config.js';
import { clamp } from './rng.js';

const CROWD_COLORS = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f43', '#a55eea', '#fd9644'];

// A crowd dot with a fixed seat and a cheering phase, seeded at build time.
export function buildCrowd(rng) {
  const dots = [];
  const rows = [
    { y0: 26, y1: 92, x0: 40, x1: CANVAS_WIDTH - 40 },
    { y0: 648, y1: 700, x0: 40, x1: CANVAS_WIDTH - 40 },
  ];
  for (const row of rows) {
    for (let y = row.y0; y <= row.y1; y += 15) {
      for (let x = row.x0; x <= row.x1; x += 13) {
        dots.push({
          x: x + (rng() - 0.5) * 8,
          y: y + (rng() - 0.5) * 6,
          r: 3 + rng() * 2.5,
          color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawText(ctx, text, x, y, size, color, weight = 'bold', align = 'center') {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawArena(ctx, game) {
  // Dark arena bowl behind everything.
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  grad.addColorStop(0, '#0d1b2e');
  grad.addColorStop(1, '#0a1220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Floodlight glow.
  const glow = ctx.createRadialGradient(CANVAS_WIDTH / 2, 340, 60, CANVAS_WIDTH / 2, 340, 620);
  glow.addColorStop(0, 'rgba(120, 200, 255, 0.10)');
  glow.addColorStop(1, 'rgba(120, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // The crowd, bouncing with the cheer level.
  const cheer = game.crowdCheer;
  for (const dot of game.crowd) {
    const bounce = Math.abs(Math.sin(game.time * 7 + dot.phase)) * cheer * 9;
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.55 + cheer * 0.45;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPitch(ctx) {
  // Apron around the pitch.
  ctx.fillStyle = '#0e2f1a';
  roundRect(ctx, PITCH.x - 26, PITCH.y - 26, PITCH.width + 52, PITCH.height + 52, 14);
  ctx.fill();
  // Mowed stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#279a43';
    ctx.fillRect(PITCH.x + (PITCH.width / stripes) * i, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y);
  ctx.lineTo(PITCH_CENTER_X, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes.
  for (const left of [true, false]) {
    const boxX = left ? PITCH.x : PITCH.x + PITCH.width - 150;
    ctx.strokeRect(boxX, PITCH_CENTER_Y - 110, 150, 220);
    const sixX = left ? PITCH.x : PITCH.x + PITCH.width - 60;
    ctx.strokeRect(sixX, PITCH_CENTER_Y - 60, 60, 120);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 105 : PITCH.x + PITCH.width - 105, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = left ? PITCH.x : PITCH.x + PITCH.width;
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const left of [true, false]) {
    const x = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
    const y = PITCH_CENTER_Y - GOAL_MOUTH / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + (GOAL_MOUTH / 4) * i);
      ctx.lineTo(x + GOAL_DEPTH, y + (GOAL_MOUTH / 4) * i);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (GOAL_DEPTH / 2) * i, y);
      ctx.lineTo(x + (GOAL_DEPTH / 2) * i, y + GOAL_MOUTH);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.width, y);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, y + GOAL_MOUTH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + GOAL_MOUTH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + GOAL_MOUTH);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width, y + GOAL_MOUTH);
    ctx.stroke();
  }
}

function drawBall(ctx, game) {
  const ball = game.ball;
  // Motion trail: older ghosts fade out.
  for (let i = ball.trail.length - 1; i >= 1; i--) {
    const p = ball.trail[i];
    const alpha = (1 - i / ball.trail.length) * 0.35;
    ctx.fillStyle = ball.superShot ? `rgba(255, 210, 63, ${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, BALL_RADIUS * (1 - i / ball.trail.length) + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_RADIUS + 5, BALL_RADIUS, BALL_RADIUS * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself: white with black patches, reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 4, ball.y + 3, 2, 0, Math.PI * 2);
  ctx.fill();
  if (ball.superShot) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPlayers(ctx, game) {
  for (const player of game.players) {
    const team = TEAMS[player.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + PLAYER_RADIUS + 3, PLAYER_RADIUS, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring and arrow.
    if (player === game.controlledPlayer) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(game.time * 6) * 3;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 16 + bob);
      ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 26 + bob);
      ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 26 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Kit circle.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Shirt number.
    drawText(ctx, String(player.num), player.x, player.y + 1, 13, '#ffffff');
    // Stamina ring for the controlled player: a thin arc that drains.
    if (player === game.controlledPlayer) {
      ctx.strokeStyle = player.stamina < 25 ? '#ff5b5b' : '#7CFC9A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, game) {
  const w = 560;
  const h = 60;
  const x = CANVAS_WIDTH / 2 - w / 2;
  const y = 12;
  ctx.fillStyle = 'rgba(5, 12, 24, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  drawText(ctx, TEAMS[0].short, x + 62, y + h / 2, 26, TEAMS[0].color);
  drawText(ctx, String(game.score[0]), x + 148, y + h / 2, 34, '#ffffff');
  drawText(ctx, '-', x + 208, y + h / 2, 30, '#9fb3cc');
  drawText(ctx, String(game.score[1]), x + 268, y + h / 2, 34, '#ffffff');
  drawText(ctx, TEAMS[1].short, x + 348, y + h / 2, 26, TEAMS[1].color);
  // Divider, then the clock inside the same box.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 408, y + 12);
  ctx.lineTo(x + 408, y + h - 12);
  ctx.stroke();
  drawText(ctx, formatClock(game.clock), x + 484, y + h / 2, 26, '#ffffff');
}

function drawHypeMeter(ctx, game) {
  const w = 300;
  const h = 16;
  const x = CANVAS_WIDTH / 2 - w / 2;
  const y = 96;
  // Dark backing so the label and bar read over the crowd.
  ctx.fillStyle = 'rgba(5, 12, 24, 0.85)';
  roundRect(ctx, x - 20, y - 18, w + 40, h + 26, 9);
  ctx.fill();
  const ready = game.hype >= HYPE_MAX;
  const label = ready ? '⚡ SUPER SHOT READY — press SPACE!' : `HYPE ${Math.floor(game.hype)} / ${HYPE_MAX} — fill it for a SUPER SHOT`;
  drawText(ctx, label, CANVAS_WIDTH / 2, y - 8, ready ? 14 : 12, ready ? '#ffd23f' : '#cfe0f5');
  ctx.fillStyle = '#22344f';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const filled = (game.hype / HYPE_MAX) * w;
  if (filled > 0) {
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#ff9f43');
    grad.addColorStop(1, '#ffd23f');
    ctx.fillStyle = grad;
    roundRect(ctx, x, y, filled, h, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
}

function drawHowTo(ctx, game) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawText(ctx, 'NEON STREET SOCCER', CANVAS_WIDTH / 2, 118, 58, '#ffd23f');
  drawText(ctx, '3 v 3  •  2:00  •  first to outscore the Bolts', CANVAS_WIDTH / 2, 162, 22, '#ffffff');
  drawText(
    ctx,
    'TWIST: passes, shots on target and goals fill your HYPE meter — at 100, your next shot is a',
    CANVAS_WIDTH / 2,
    208,
    19,
    '#cfe0f5',
  );
  drawText(ctx, 'SUPER SHOT: faster, curving, and almost unstoppable. Sprint drains stamina — spend it wisely.', CANVAS_WIDTH / 2, 234, 19, '#cfe0f5');
  // Controls table.
  const boxX = CANVAS_WIDTH / 2 - 330;
  const boxY = 268;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, boxX, boxY, 660, CONTROLS.length * 40 + 24, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, boxX, boxY, 660, CONTROLS.length * 40 + 24, 14);
  ctx.stroke();
  CONTROLS.forEach((row, i) => {
    const y = boxY + 34 + i * 40;
    drawText(ctx, row.keys, boxX + 24, y, 19, '#ffd23f', 'bold', 'left');
    drawText(ctx, row.action, boxX + 300, y, 19, '#ffffff', 'normal', 'left');
  });
  drawText(ctx, 'You control the gold-ringed Striker — the game auto-switches to the teammate nearest the ball.', CANVAS_WIDTH / 2, 566, 18, '#9fb3cc');
  const pulse = 0.65 + Math.sin(game.time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  drawText(ctx, '▶  PRESS ENTER OR CLICK TO KICK OFF  ◀', CANVAS_WIDTH / 2, 616, 26, '#ffd23f');
  ctx.globalAlpha = 1;
  drawText(ctx, 'JAKARTA STRIKERS  vs  BANDUNG BOLTS', CANVAS_WIDTH / 2, 664, 18, '#ffffff');
}

function drawGoalBanner(ctx, game) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.45)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const team = TEAMS[game.lastGoalTeam];
  const scale = game.goalTimer > GOAL_CELEBRATION_SECONDS - 0.25 ? 1 + (GOAL_CELEBRATION_SECONDS - game.goalTimer) * 1.2 : 1;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 300);
  ctx.scale(scale, scale);
  drawText(ctx, 'GOAL!', 0, 0, 110, team.color);
  ctx.restore();
  drawText(ctx, `${team.name} score — ${game.score[0]} : ${game.score[1]}`, CANVAS_WIDTH / 2, 392, 30, '#ffffff');
  if (game.lastGoalSuper) {
    drawText(ctx, '⚡ SUPER SHOT — unstoppable! ⚡', CANVAS_WIDTH / 2, 436, 24, '#ffd23f');
  }
  drawText(ctx, 'The crowd goes wild!', CANVAS_WIDTH / 2, 478, 20, '#cfe0f5');
}

function drawFullTime(ctx, game) {
  ctx.fillStyle = 'rgba(4, 10, 20, 0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawText(ctx, 'FULL TIME', CANVAS_WIDTH / 2, 150, 64, '#ffd23f');
  drawText(ctx, `${TEAMS[0].name}   ${game.score[0]}  —  ${game.score[1]}   ${TEAMS[1].name}`, CANVAS_WIDTH / 2, 240, 34, '#ffffff');
  let verdict;
  if (game.score[0] > game.score[1]) verdict = '🏆 JAKARTA STRIKERS WIN THE STREET!';
  else if (game.score[0] < game.score[1]) verdict = 'BANDUNG BOLTS take it — run it back!';
  else verdict = 'A DEAD-HEAT DRAW — nobody owns the street yet!';
  drawText(ctx, verdict, CANVAS_WIDTH / 2, 306, 26, '#ffffff');
  drawText(ctx, `Goals: ${game.scorers.length === 0 ? 'none — a goalless street classic' : game.scorers.join('  •  ')}`, CANVAS_WIDTH / 2, 360, 19, '#cfe0f5');
  drawText(ctx, `Your HYPE peaked at ${Math.floor(game.peakHype)} / ${HYPE_MAX}  •  ${game.shotsTaken} shots, ${game.passesCompleted} passes completed`, CANVAS_WIDTH / 2, 398, 18, '#9fb3cc');
  const pulse = 0.65 + Math.sin(game.time * 4) * 0.35;
  ctx.globalAlpha = pulse;
  drawText(ctx, '▶  PRESS R OR CLICK TO PLAY AGAIN  ◀', CANVAS_WIDTH / 2, 480, 26, '#ffd23f');
  ctx.globalAlpha = 1;
  drawText(ctx, 'Thanks for playing Neon Street Soccer 3v3', CANVAS_WIDTH / 2, 540, 18, '#9fb3cc');
}

function drawMatchHint(ctx, game) {
  if (game.state !== 'play') return;
  drawText(ctx, 'SPACE shoot  •  X pass  •  SHIFT sprint  •  click to shoot at the cursor', CANVAS_WIDTH / 2, 712, 15, 'rgba(255,255,255,0.75)');
}

// One frame: arena, pitch, players, ball, HUD, then the state overlay.
export function drawScene(ctx, game) {
  ctx.save();
  if (game.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawArena(ctx, game);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, game);
  drawBall(ctx, game);
  drawParticles(ctx, game);
  ctx.restore();
  drawScoreboard(ctx, game);
  drawHypeMeter(ctx, game);
  drawMatchHint(ctx, game);
  if (game.state === 'howto') drawHowTo(ctx, game);
  if (game.state === 'goal') drawGoalBanner(ctx, game);
  if (game.state === 'end') drawFullTime(ctx, game);
}

export { MATCH_SECONDS };

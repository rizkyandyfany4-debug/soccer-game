// Neon Street Soccer 3v3 — ball and player movement, collisions, kicks, goals.
// Pure movement math: no rendering, no input, no state machine.

import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PASS_SPEED,
  PITCH,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  POSSESSION_LOCK_SECONDS,
  SHOT_SPEED,
  SUPER_SHOT_SPEED,
} from './config.js';
import { clamp, distance } from './rng.js';

export function goalLineX(teamAttackingRight) {
  return teamAttackingRight ? PITCH.x + PITCH.width : PITCH.x;
}

// Keep a player inside the pitch (players never enter the net area).
export function clampPlayerToPitch(player) {
  player.x = clamp(player.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
  player.y = clamp(player.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
}

// Move a player by a direction vector at a speed for one step.
export function movePlayer(player, dirX, dirY, speed, dt) {
  player.x += dirX * speed * dt;
  player.y += dirY * speed * dt;
  if (dirX !== 0 || dirY !== 0) {
    player.facingX = dirX;
    player.facingY = dirY;
  }
  clampPlayerToPitch(player);
}

// A loose ball rolls with friction and bounces off the pitch walls, except
// through a goal mouth, where it crosses the line. Returns 'home' | 'away'
// when a goal is scored, or null.
export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // A super shot curves: the spin bends the ball while it flies.
  if (ball.spin !== 0) {
    const perpX = -ball.vy;
    const perpY = ball.vx;
    const len = Math.max(1, Math.sqrt(perpX * perpX + perpY * perpY));
    ball.vx += (perpX / len) * ball.spin * dt;
    ball.vy += (perpY / len) * ball.spin * dt;
    ball.spin *= Math.exp(-1.2 * dt);
  }
  // Rolling friction.
  const damp = Math.exp(-0.9 * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < 8) ball.vx = 0;
  if (Math.abs(ball.vy) < 8) ball.vy = 0;

  // Record the trail for the motion blur the render draws.
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.pop();

  const inMouth = Math.abs(ball.y - PITCH_CENTER_Y) < GOAL_MOUTH / 2;
  if (ball.x < PITCH.x) {
    if (inMouth) {
      // Into the left net: stop at the back of the net, and it is a goal.
      if (ball.x < PITCH.x - GOAL_DEPTH + 2) {
        ball.x = PITCH.x - GOAL_DEPTH + 2;
        ball.vx = Math.max(0, ball.vx);
      }
      return 'away'; // crossed the left line: away (blue) scores
    }
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.width) {
    if (inMouth) {
      // Into the right net: stop at the back of the net, and it is a goal.
      if (ball.x > PITCH.x + PITCH.width + GOAL_DEPTH - 2) {
        ball.x = PITCH.x + PITCH.width + GOAL_DEPTH - 2;
        ball.vx = Math.min(0, ball.vx);
      }
      return 'home'; // crossed the right line: home (red) scores
    }
    ball.x = PITCH.x + PITCH.width;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.height - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// A player traps a loose ball: it becomes theirs and follows their feet.
export function tryTrapBall(ball, player, now) {
  if (ball.owner) return false;
  if (now < ball.freeUntil) return false;
  if (distance(ball.x, ball.y, player.x, player.y) > PLAYER_RADIUS + BALL_RADIUS + 6) return false;
  ball.owner = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.spin = 0;
  ball.lastTouch = player;
  return true;
}

// The ball rides just ahead of its owner's feet while dribbled.
export function dribbleBall(ball, owner) {
  const fx = owner.facingX || (owner.team === 0 ? 1 : -1);
  const fy = owner.facingY || 0;
  ball.x = owner.x + fx * (PLAYER_RADIUS + BALL_RADIUS + 2);
  ball.y = owner.y + fy * (PLAYER_RADIUS + BALL_RADIUS + 2);
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.pop();
}

// Shoot toward a point. A super shot is faster, curves, and shakes the screen.
export function shootBall(ball, fromX, fromY, targetX, targetY, superShot) {
  const angle = Math.atan2(targetY - fromY, targetX - fromX);
  const speed = superShot ? SUPER_SHOT_SPEED : SHOT_SPEED;
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.spin = superShot ? 260 : 0;
  ball.freeUntil = 0;
  ball.hypeCounted = false;
  ball.trail = [{ x: fromX, y: fromY }];
}

// Pass to a teammate, leading them slightly along their movement.
export function passBall(ball, fromPlayer, teammate) {
  const leadX = teammate.x + (teammate.vx || 0) * 0.25;
  const leadY = teammate.y + (teammate.vy || 0) * 0.25;
  const angle = Math.atan2(leadY - fromPlayer.y, leadX - fromPlayer.x);
  ball.owner = null;
  ball.vx = Math.cos(angle) * PASS_SPEED;
  ball.vy = Math.sin(angle) * PASS_SPEED;
  ball.spin = 0;
  ball.freeUntil = 0;
  ball.hypeCounted = false;
  ball.intendedReceiver = teammate;
  ball.trail = [{ x: fromPlayer.x, y: fromPlayer.y }];
}

// How long until the ball, on its current path, reaches a point.
export function timeToReach(ball, x, y) {
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed < 20) return Infinity;
  return distance(ball.x, ball.y, x, y) / speed;
}

export function possessionLockUntil(now) {
  return now + POSSESSION_LOCK_SECONDS;
}

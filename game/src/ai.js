// Neon Street Soccer 3v3 — the brains of the five players you do not control.
// Teammates support the attack, opponents press, mark and shoot. Every
// decision is a small readable rule, driven by who owns the ball.

import { PITCH, PITCH_CENTER_X, PITCH_CENTER_Y, SHOOT_RANGE } from './config.js';
import { angleTo, clamp, distance } from './rng.js';

// Where each role stands when the team sets up: striker high, mid central,
// defender goalside. Shifted toward the ball so the shape stays alive.
export function formationAnchor(player, ball) {
  const attackingRight = player.team === 0;
  const goalX = attackingRight ? PITCH.x + PITCH.width : PITCH.x;
  const ownGoalX = attackingRight ? PITCH.x : PITCH.x + PITCH.width;
  const ballPull = 0.25;
  const midX = PITCH_CENTER_X + (ball.x - PITCH_CENTER_X) * ballPull;
  if (player.role === 'striker') {
    return {
      x: goalX + (attackingRight ? -190 : 190) + (ball.x - PITCH_CENTER_X) * 0.3,
      y: PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.55,
    };
  }
  if (player.role === 'mid') {
    return { x: midX, y: PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.6 };
  }
  return {
    x: ownGoalX + (attackingRight ? 150 : -150) + (ball.x - PITCH_CENTER_X) * 0.2,
    y: PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.45,
  };
}

// The goal an attacker aims at, with a little vertical spread so shots vary.
export function attackGoalPoint(player, rng) {
  const goalX = player.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  const spread = (rng ? rng() - 0.5 : 0) * 70;
  return { x: goalX, y: PITCH_CENTER_Y + spread };
}

// One AI decision per frame: where to run, and whether to shoot or pass.
// Returns { moveX, moveY, shoot, pass }.
export function decideAiMove(player, game, rng) {
  const ball = game.ball;
  const myTeam = game.players.filter((p) => p.team === player.team);
  const myGoalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const attackX = player.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  const decision = { moveX: 0, moveY: 0, shoot: false, pass: false };

  const steerToward = (tx, ty, strength = 1) => {
    const d = distance(player.x, player.y, tx, ty);
    if (d < 4) return;
    decision.moveX = ((tx - player.x) / d) * strength;
    decision.moveY = ((ty - player.y) / d) * strength;
  };

  const owner = ball.owner;
  const iOwnIt = owner === player;
  const myTeamOwnsIt = owner && owner.team === player.team;
  const ballIsLoose = !owner;

  if (iOwnIt) {
    // Dribble at the goal; shoot when close, pass when a defender closes in.
    const distToGoal = distance(player.x, player.y, attackX, PITCH_CENTER_Y);
    const nearestOpponent = nearestOpponentTo(player, game);
    const pressured = nearestOpponent && distance(player.x, player.y, nearestOpponent.x, nearestOpponent.y) < 55;
    if (distToGoal < SHOOT_RANGE && game.now > player.shootCooldownUntil) {
      decision.shoot = true;
      return decision;
    }
    if (pressured && game.now > player.passCooldownUntil) {
      const mate = bestPassTarget(player, myTeam);
      if (mate) {
        decision.pass = true;
        player.passTarget = mate;
        return decision;
      }
    }
    // Dribble toward goal, veering away from the nearest opponent.
    let tx = attackX;
    let ty = PITCH_CENTER_Y + Math.sin(game.now * 1.3 + player.num) * 60;
    if (nearestOpponent) {
      const away = angleTo(nearestOpponent.x, nearestOpponent.y, player.x, player.y);
      tx = player.x + Math.cos(away) * 60 + (attackX - player.x) * 0.4;
      ty = player.y + Math.sin(away) * 60;
    }
    steerToward(tx, ty);
    return decision;
  }

  if (myTeamOwnsIt) {
    // Support: run into space ahead of the ball carrier.
    const anchor = formationAnchor(player, ball);
    const ahead = owner.team === 0 ? 90 : -90;
    steerToward(anchor.x + ahead * 0.6, anchor.y, 0.85);
    return decision;
  }

  if (ballIsLoose) {
    // The closest player on each side chases the loose ball; the rest hold shape.
    const closest = closestTeammateToBall(myTeam, ball);
    if (closest === player) {
      steerToward(ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15);
    } else {
      const anchor = formationAnchor(player, ball);
      steerToward(anchor.x, anchor.y, 0.8);
    }
    return decision;
  }

  // The opponents have it: press with the nearest player, others go goalside.
  const closest = closestTeammateToBall(myTeam, ball);
  if (closest === player) {
    steerToward(ball.x, ball.y);
    player.pressing = true;
  } else {
    player.pressing = false;
    const anchor = formationAnchor(player, ball);
    // Drop between the ball and our own goal.
    const gx = clamp(myGoalX + (ball.x - myGoalX) * 0.45, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    steerToward((anchor.x + gx) / 2, anchor.y, 0.85);
  }
  return decision;
}

export function nearestOpponentTo(player, game) {
  let best = null;
  let bestDist = Infinity;
  for (const other of game.players) {
    if (other.team === player.team) continue;
    const d = distance(player.x, player.y, other.x, other.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}

export function closestTeammateToBall(teamPlayers, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of teamPlayers) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// The teammate most worth passing to: ahead of the ball, open, in a lane.
export function bestPassTarget(player, teamPlayers) {
  let best = null;
  let bestScore = -Infinity;
  const forward = player.team === 0 ? 1 : -1;
  for (const mate of teamPlayers) {
    if (mate === player) continue;
    const ahead = (mate.x - player.x) * forward;
    const dist = distance(player.x, player.y, mate.x, mate.y);
    if (dist < 40 || dist > 520) continue;
    const score = ahead * 1.4 - dist * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

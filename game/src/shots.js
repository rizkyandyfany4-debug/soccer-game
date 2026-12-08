// Neon Street Soccer 3v3 — deterministic screenshot scenes.
// ?shot=start|play|goal|end&seed=N sets the game up exactly the same way
// every run, so the four screenshots are reproducible byte for byte.

import { GOAL_CELEBRATION_SECONDS, MATCH_SECONDS, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { mulberry32, randomRange } from './rng.js';

// Run the live simulation for a fixed number of steps with scripted input:
// the controlled player dribbles right toward goal while the AI plays around
// them, so the play shot shows a real mid-game moment, not a posed still.
export function simulateLivePlay(game, steps, rng) {
  // Scripted attack: the striker dribbles up-right on a sprint, a defender
  // closing on their shoulder — a real mid-game moment, caught before the
  // first press can win the ball (the kickoff protection covers the opening).
  game.input.pressKeys(['KeyD', 'KeyW']);
  for (let i = 0; i < steps; i++) {
    if (i === 20) game.input.pressKeys(['ShiftLeft']);
    // Advance the match clock exactly as the live frame loop does, so the
    // kickoff protection and the AI cooldowns behave the same as in play.
    game.now += 1 / 60;
    game.update(1 / 60);
  }
  game.input.releaseAllKeys();
}

export function applyShotScene(game, shot, seed) {
  const rng = mulberry32(seed);
  game.frozen = true;
  game.time = 1.234; // fixed animation time: crowd, pulses and trails never vary
  game.shake = 0;
  game.crowdCheer = 0.25;

  if (shot === 'start') {
    game.state = 'howto';
    game.resetMatch(rng);
    return;
  }

  if (shot === 'play') {
    game.state = 'play';
    game.resetMatch(rng);
    game.score = [1, 0];
    game.clock = 72; // 1:12 left, mid-match
    game.hype = 64;
    game.scorers = ['JKT #7 (12\')'];
    // Play live from the kickoff shape for just under a second: the striker
    // is driving at goal with a defender on their shoulder, ball at their feet.
    game.kickoffPositions(rng, true);
    simulateLivePlay(game, 55, rng);
    return;
  }

  if (shot === 'goal') {
    game.state = 'goal';
    game.resetMatch(rng);
    game.score = [2, 0];
    game.clock = 58;
    game.hype = 100;
    game.lastGoalTeam = 0;
    game.lastGoalSuper = true;
    game.goalTimer = GOAL_CELEBRATION_SECONDS - 0.9; // banner mid-pop
    game.crowdCheer = 1;
    game.scorers = ['JKT #7 (12\')', 'JKT #10 (31\')'];
    // The ball is in the right-hand net, the scorer wheels away, confetti falls.
    game.ball.x = PITCH.x + PITCH.width + 14;
    game.ball.y = PITCH_CENTER_Y - 8;
    game.ball.vx = 0;
    game.ball.vy = 0;
    game.ball.owner = null;
    game.ball.superShot = true;
    game.ball.trail = [
      { x: PITCH.x + PITCH.width - 40, y: PITCH_CENTER_Y + 14 },
      { x: PITCH.x + PITCH.width - 110, y: PITCH_CENTER_Y + 30 },
      { x: PITCH.x + PITCH.width - 190, y: PITCH_CENTER_Y + 44 },
    ];
    const scorer = game.players[0];
    scorer.x = PITCH.x + PITCH.width - 220;
    scorer.y = PITCH_CENTER_Y - 90;
    const keeper = game.players[5];
    keeper.x = PITCH.x + PITCH.width - 60;
    keeper.y = PITCH_CENTER_Y + 80;
    game.spawnConfetti(rng, 90);
    for (const p of game.particles) {
      p.y = PITCH.y + rng() * 200;
      p.x = PITCH_CENTER_X + (rng() - 0.5) * 700;
    }
    return;
  }

  if (shot === 'end') {
    game.state = 'end';
    game.resetMatch(rng);
    game.score = [3, 2];
    game.clock = 0;
    game.hype = 100;
    game.peakHype = 100;
    game.shotsTaken = 14;
    game.passesCompleted = 23;
    game.crowdCheer = 0.6;
    game.scorers = ['JKT #7 (12\')', 'JKT #10 (31\')', 'BDG #9 (44\')', 'BDG #8 (57\')', 'JKT #7 (78\')'];
    // Final whistle scene: players scattered where the match ended.
    for (const player of game.players) {
      player.x = PITCH.x + 100 + rng() * (PITCH.width - 200);
      player.y = PITCH.y + 50 + rng() * (PITCH.height - 100);
    }
    game.ball.x = PITCH_CENTER_X + 120;
    game.ball.y = PITCH_CENTER_Y - 60;
    game.ball.vx = 0;
    game.ball.vy = 0;
    return;
  }

  // Unknown ?shot=: fall back to the how-to screen.
  game.state = 'howto';
  game.resetMatch(rng);
}

export function randomJitter(rng, amount) {
  return randomRange(rng, -amount, amount);
}

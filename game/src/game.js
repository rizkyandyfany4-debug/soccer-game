// Neon Street Soccer 3v3 — the match itself: state machine, clock, scoring,
// stamina, the HYPE meter, pressing and stealing, kickoffs and restarts.

import {
  GOAL_CELEBRATION_SECONDS,
  GOAL_MOUTH,
  HYPE_GOAL,
  HYPE_MAX,
  HYPE_PASS,
  HYPE_SHOT_ON_TARGET,
  HYPE_STEAL,
  MATCH_SECONDS,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  SPRINT_MULTIPLIER,
  STAMINA_DRAIN_PER_SECOND,
  STAMINA_REGEN_PER_SECOND,
  TEAMS,
  WALK_SPEED,
} from './config.js';
import { applyShotScene } from './shots.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { buildCrowd, drawScene } from './render.js';
import { attackGoalPoint, bestPassTarget, decideAiMove, nearestOpponentTo } from './ai.js';
import { dribbleBall, passBall, possessionLockUntil, shootBall, tryTrapBall, updateBall } from './physics.js';
import { clamp, distance, mulberry32, randomRange } from './rng.js';

const CONFETTI_COLORS = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#f7f7f7', '#ff9f43', '#a55eea'];

function makePlayer(team, role, num) {
  return {
    team,
    role,
    num,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facingX: team === 0 ? 1 : -1,
    facingY: 0,
    stamina: 100,
    pressing: false,
    pressTime: 0,
    shootCooldownUntil: 0,
    passCooldownUntil: 0,
    passTarget: null,
  };
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.input.attach();
    this.sounds = new SoundBank();
    this.input.onFirstGesture = () => this.sounds.ensureAudioContext();
    this.rng = mulberry32(20261207);
    this.crowd = buildCrowd(mulberry32(777));
    this.state = 'howto';
    this.time = 0;
    this.now = 0;
    this.frozen = false;
    this.shake = 0;
    this.crowdCheer = 0.15;
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.hype = 0;
    this.peakHype = 0;
    this.shotsTaken = 0;
    this.passesCompleted = 0;
    this.scorers = [];
    this.lastGoalTeam = 0;
    this.lastGoalSuper = false;
    this.goalTimer = 0;
    this.particles = [];
    this.ball = {
      x: PITCH_CENTER_X,
      y: PITCH_CENTER_Y,
      vx: 0,
      vy: 0,
      spin: 0,
      owner: null,
      lastTouch: null,
      intendedReceiver: null,
      freeUntil: 0,
      trail: [],
      superShot: false,
    };
    this.players = [
      makePlayer(0, 'striker', TEAMS[0].kitNumbers[0]),
      makePlayer(0, 'mid', TEAMS[0].kitNumbers[1]),
      makePlayer(0, 'defender', TEAMS[0].kitNumbers[2]),
      makePlayer(1, 'striker', TEAMS[1].kitNumbers[0]),
      makePlayer(1, 'mid', TEAMS[1].kitNumbers[1]),
      makePlayer(1, 'defender', TEAMS[1].kitNumbers[2]),
    ];
    this.controlledPlayer = this.players[0];
    this.resetMatch(this.rng);
    this.readShotParams();
  }

  readShotParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      const shot = params.get('shot');
      if (!shot) return;
      const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
      applyShotScene(this, shot, seed);
    } catch (err) {
      // No query params (or none we understand): the how-to screen stands.
    }
  }

  resetMatch(rng) {
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.hype = 0;
    this.peakHype = 0;
    this.shotsTaken = 0;
    this.passesCompleted = 0;
    this.scorers = [];
    this.particles = [];
    this.crowdCheer = 0.15;
    this.shake = 0;
    this.ball.x = PITCH_CENTER_X;
    this.ball.y = PITCH_CENTER_Y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.spin = 0;
    this.ball.owner = null;
    this.ball.lastTouch = null;
    this.ball.intendedReceiver = null;
    this.ball.freeUntil = 0;
    this.ball.trail = [];
    this.ball.superShot = false;
    this.kickoffPositions(rng || this.rng, false);
  }

  // Kickoff shape: home on the left of centre, away on the right, striker
  // on the ball. `keepBall` skips re-centring the ball (shot scenes place it).
  kickoffPositions(rng, keepBall) {
    const spots = [
      { x: PITCH_CENTER_X - 60, y: PITCH_CENTER_Y }, // home striker
      { x: PITCH_CENTER_X - 220, y: PITCH_CENTER_Y - 130 }, // home mid
      { x: PITCH.x + 170, y: PITCH_CENTER_Y + 110 }, // home defender
      { x: PITCH_CENTER_X + 60, y: PITCH_CENTER_Y - 40 }, // away striker
      { x: PITCH_CENTER_X + 220, y: PITCH_CENTER_Y + 130 }, // away mid
      { x: PITCH.x + PITCH.width - 170, y: PITCH_CENTER_Y - 110 }, // away defender
    ];
    this.players.forEach((player, i) => {
      player.x = spots[i].x;
      player.y = spots[i].y;
      player.vx = 0;
      player.vy = 0;
      player.stamina = 100;
      player.pressing = false;
      player.pressTime = 0;
      player.facingX = player.team === 0 ? 1 : -1;
      player.facingY = 0;
    });
    if (!keepBall) {
      this.ball.x = PITCH_CENTER_X;
      this.ball.y = PITCH_CENTER_Y;
      this.ball.owner = this.players[0];
      this.ball.vx = 0;
      this.ball.vy = 0;
    }
    // A second of protection after kickoff: nobody can be mugged for the
    // ball the instant play restarts.
    this.ball.freeUntil = this.now + 1.0;
    this.controlledPlayer = this.players[0];
  }

  start() {
    let last = performance.now();
    let reportedError = false;
    const frame = (now) => {
      const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
      last = now;
      try {
        if (!this.frozen) {
          this.time += dt;
          this.now += dt;
          this.update(dt);
        }
        drawScene(this.ctx, this);
      } catch (err) {
        // One bad frame must never freeze the match: report it once and keep going.
        if (!reportedError) {
          reportedError = true;
          console.error('Neon Street Soccer frame error:', err);
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // --- scoring ----------------------------------------------------------

  addHype(amount) {
    this.hype = clamp(this.hype + amount, 0, HYPE_MAX);
    this.peakHype = Math.max(this.peakHype, this.hype);
  }

  spawnConfetti(rng, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: PITCH_CENTER_X + randomRange(rng, -420, 420),
        y: PITCH.y + randomRange(rng, -40, 60),
        vx: randomRange(rng, -40, 40),
        vy: randomRange(rng, 30, 120),
        size: 5 + rng() * 6,
        color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
        life: 1.6 + rng() * 0.8,
      });
    }
  }

  scoreGoal(team, wasSuper) {
    this.score[team] += 1;
    this.lastGoalTeam = team;
    this.lastGoalSuper = wasSuper;
    const minute = Math.max(1, Math.ceil(MATCH_SECONDS - this.clock));
    const scorer = this.ball.lastTouch;
    const label = scorer ? `${TEAMS[team].short} #${scorer.num} (${minute}')` : `${TEAMS[team].short} (${minute}')`;
    this.scorers.push(label);
    if (team === 0) this.addHype(HYPE_GOAL);
    this.crowdCheer = 1;
    this.shake = 10;
    this.spawnConfetti(this.rng, 110);
    this.sounds.playGoalCheer();
    this.state = 'goal';
    this.goalTimer = GOAL_CELEBRATION_SECONDS;
    this.ball.owner = null;
  }

  // --- shooting / passing ------------------------------------------------

  shootControlledPlayer() {
    const player = this.controlledPlayer;
    if (this.ball.owner !== player) return;
    const superShot = this.hype >= HYPE_MAX;
    const goal = attackGoalPoint(player, this.rng);
    const aimY = goal.y + (this.input.isDown('KeyW') || this.input.isDown('ArrowUp') ? -34 : 0)
      + (this.input.isDown('KeyS') || this.input.isDown('ArrowDown') ? 34 : 0);
    shootBall(this.ball, player.x, player.y, goal.x, aimY, superShot);
    this.ball.superShot = superShot;
    this.ball.lastTouch = player;
    this.shotsTaken += 1;
    if (superShot) {
      this.hype = 0;
      this.shake = 12;
      this.crowdCheer = Math.min(1, this.crowdCheer + 0.4);
    }
    this.sounds.playKick(superShot);
    player.shootCooldownUntil = this.now + 0.6;
  }

  shootAiPlayer(player) {
    const goal = attackGoalPoint(player, this.rng);
    shootBall(this.ball, player.x, player.y, goal.x, goal.y, false);
    this.ball.superShot = false;
    this.ball.lastTouch = player;
    this.shotsTaken += 1;
    this.sounds.playKick(false);
    player.shootCooldownUntil = this.now + 1.2;
  }

  passFrom(player) {
    const myTeam = this.players.filter((p) => p.team === player.team);
    const target = player.passTarget || bestPassTarget(player, myTeam);
    if (!target) return false;
    passBall(this.ball, player, target);
    this.ball.lastTouch = player;
    this.passesCompleted += 1;
    if (player.team === 0) this.addHype(HYPE_PASS);
    this.sounds.playPass();
    player.passCooldownUntil = this.now + 0.8;
    player.passTarget = null;
    return true;
  }

  // --- the controlled player ---------------------------------------------

  updateControlledPlayer(dt) {
    const player = this.controlledPlayer;
    const move = this.input.moveVector();
    const sprinting = this.input.isSprinting() && player.stamina > 0 && (move.x !== 0 || move.y !== 0);
    const speed = WALK_SPEED * (sprinting ? SPRINT_MULTIPLIER : 1);
    player.x += move.x * speed * dt;
    player.y += move.y * speed * dt;
    if (move.x !== 0 || move.y !== 0) {
      player.facingX = move.x;
      player.facingY = move.y;
    }
    player.x = clamp(player.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
    player.y = clamp(player.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
    if (sprinting) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SECOND * dt);
    else player.stamina = Math.min(100, player.stamina + STAMINA_REGEN_PER_SECOND * dt);

    // The controlled player auto-switches to the home player nearest the ball
    // whenever the ball changes hands.
    const home = this.players.filter((p) => p.team === 0);
    if (this.ball.owner && this.ball.owner.team === 0) {
      this.controlledPlayer = this.ball.owner;
    } else if (!this.ball.owner || this.ball.owner.team === 1) {
      let best = home[0];
      let bestDist = Infinity;
      for (const p of home) {
        const d = distance(p.x, p.y, this.ball.x, this.ball.y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      this.controlledPlayer = best;
    }

    if (this.input.isShootPressed() && this.ball.owner === player && this.now > player.shootCooldownUntil) {
      this.shootControlledPlayer();
    }
    if (this.input.isPassPressed() && this.ball.owner === player && this.now > player.passCooldownUntil) {
      this.passFrom(player);
    }
    const click = this.input.consumeClick();
    if (click && this.ball.owner === player && this.now > player.shootCooldownUntil) {
      const superShot = this.hype >= HYPE_MAX;
      shootBall(this.ball, player.x, player.y, click.x, click.y, superShot);
      this.ball.superShot = superShot;
      this.ball.lastTouch = player;
      this.shotsTaken += 1;
      if (superShot) {
        this.hype = 0;
        this.shake = 12;
      }
      this.sounds.playKick(superShot);
      player.shootCooldownUntil = this.now + 0.6;
    }
  }

  // --- AI players ---------------------------------------------------------

  updateAiPlayer(player, dt) {
    const decision = decideAiMove(player, this, this.rng);
    const speed = WALK_SPEED * 0.92;
    player.x += decision.moveX * speed * dt;
    player.y += decision.moveY * speed * dt;
    if (decision.moveX !== 0 || decision.moveY !== 0) {
      player.facingX = decision.moveX;
      player.facingY = decision.moveY;
    }
    player.x = clamp(player.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.width - PLAYER_RADIUS);
    player.y = clamp(player.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.height - PLAYER_RADIUS);
    player.stamina = Math.min(100, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
    if (decision.shoot && this.ball.owner === player) this.shootAiPlayer(player);
    if (decision.pass && this.ball.owner === player) this.passFrom(player);
  }

  // --- pressing / stealing -------------------------------------------------

  updatePressing(dt) {
    const owner = this.ball.owner;
    if (!owner) return;
    for (const player of this.players) {
      if (player.team === owner.team) continue;
      const d = distance(player.x, player.y, owner.x, owner.y);
      if (d < PLAYER_RADIUS * 2 + 4) {
        player.pressTime += dt;
        if (player.pressTime >= 0.45 && this.now > this.ball.freeUntil) {
          // The press wins the ball: a steal, and the stealer's team gains hype.
          this.ball.owner = player;
          this.ball.lastTouch = player;
          this.ball.freeUntil = possessionLockUntil(this.now);
          if (player.team === 0) this.addHype(HYPE_STEAL);
          player.pressTime = 0;
          this.sounds.playPass();
        }
      } else {
        player.pressTime = 0;
      }
    }
  }

  // --- main update ----------------------------------------------------------

  update(dt) {
    // Decay crowd excitement and screen shake.
    this.crowdCheer = Math.max(0.12, this.crowdCheer - dt * 0.12);
    this.shake = Math.max(0, this.shake - dt * 26);

    // Confetti always falls.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < PITCH.y + PITCH.height + 40);

    if (this.state === 'howto') {
      const click = this.input.consumeClick();
      if (click || this.input.isDown('Enter') || this.input.isDown('Space')) {
        this.sounds.playClick();
        this.sounds.playWhistle(false);
        this.resetMatch(this.rng);
        this.state = 'play';
      }
      return;
    }

    if (this.state === 'goal') {
      this.goalTimer -= dt;
      updateBall(this.ball, dt);
      if (this.goalTimer <= 0) {
        if (this.clock <= 0) {
          this.state = 'end';
          this.sounds.playWhistle(true);
        } else {
          this.kickoffPositions(this.rng, false);
          this.state = 'play';
        }
      }
      return;
    }

    if (this.state === 'end') {
      const click = this.input.consumeClick();
      if (click || this.input.isDown('KeyR') || this.input.isDown('Enter')) {
        this.sounds.playClick();
        this.resetMatch(this.rng);
        this.state = 'play';
      }
      return;
    }

    // state === 'play'
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = 'end';
      this.sounds.playWhistle(true);
      return;
    }

    this.updateControlledPlayer(dt);
    for (const player of this.players) {
      if (player === this.controlledPlayer) continue;
      this.updateAiPlayer(player, dt);
    }

    // The ball: dribbled, loose, or trapped.
    if (this.ball.owner) {
      dribbleBall(this.ball, this.ball.owner);
    } else {
      const scored = updateBall(this.ball, dt);
      if (scored) {
        const wasSuper = this.ball.superShot;
        this.scoreGoal(scored === 'home' ? 0 : 1, wasSuper);
        return;
      }
      // A shot on target (heading into the goal mouth) feeds the hype meter.
      if (this.ball.lastTouch && this.ball.lastTouch.team === 0 && this.ball.vx > 300) {
        const headingToGoal = this.ball.x > PITCH.x + PITCH.width - 260
          && Math.abs(this.ball.y - PITCH_CENTER_Y) < GOAL_MOUTH / 2;
        if (headingToGoal && !this.ball.hypeCounted) {
          this.ball.hypeCounted = true;
          this.addHype(HYPE_SHOT_ON_TARGET);
        }
      }
      if (Math.abs(this.ball.vx) < 300) this.ball.hypeCounted = false;
      for (const player of this.players) {
        if (tryTrapBall(this.ball, player, this.now)) {
          if (this.ball.intendedReceiver === player) {
            this.ball.intendedReceiver = null;
            if (player.team === 0) this.addHype(HYPE_PASS);
          }
          break;
        }
      }
    }

    this.updatePressing(dt);

    // Keep players from standing on top of each other.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        const d = distance(a.x, a.y, b.x, b.y);
        const min = PLAYER_RADIUS * 2;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = (b.x - a.x) / d;
          const ny = (b.y - a.y) / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  // --- test hooks (used by the playtest driver, not by the game) -----------
  debugPlaceBall(x, y) {
    this.ball.owner = null;
    this.ball.x = x;
    this.ball.y = y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.trail = [];
  }

  debugGiveBallToControlled() {
    this.ball.owner = this.controlledPlayer;
    this.ball.vx = 0;
    this.ball.vy = 0;
  }

  debugState() {
    return {
      state: this.state,
      score: [...this.score],
      clock: Math.round(this.clock * 10) / 10,
      hype: Math.round(this.hype),
      ball: { x: Math.round(this.ball.x), y: Math.round(this.ball.y), owner: this.ball.owner ? `#${this.ball.owner.num} team${this.ball.owner.team}` : null },
      controlled: `#${this.controlledPlayer.num}`,
    };
  }
}

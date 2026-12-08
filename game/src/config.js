// Neon Street Soccer 3v3 — shared constants: pitch, teams, rules, tuning.
// Every number the game uses lives here so the match can be tuned in one place.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits inside the arena stands.
export const PITCH = { x: 90, y: 140, width: 1100, height: 470 };
export const PITCH_CENTER_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTER_Y = PITCH.y + PITCH.height / 2;
export const GOAL_MOUTH = 120; // height of the goal opening, in pixels
export const GOAL_DEPTH = 26; // how far the net sticks out past the line

export const MATCH_SECONDS = 120; // a 2:00 match
export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 225; // px per second
export const SPRINT_MULTIPLIER = 1.45;
export const STAMINA_DRAIN_PER_SECOND = 30;
export const STAMINA_REGEN_PER_SECOND = 14;
export const SHOT_SPEED = 640;
export const SUPER_SHOT_SPEED = 1020;
export const PASS_SPEED = 540;
export const SHOOT_RANGE = 330; // AI shoots inside this distance to goal
export const PRESS_STEAL_SECONDS = 0.45; // pressing this long wins the ball
export const POSSESSION_LOCK_SECONDS = 0.3; // no instant re-steal after a touch

// Hype meter: the twist. Passes, shots on target and goals fill it; at 100 the
// next shot is a SUPER SHOT — faster, curving, with a trail and a screen shake.
export const HYPE_PASS = 10;
export const HYPE_SHOT_ON_TARGET = 12;
export const HYPE_GOAL = 35;
export const HYPE_STEAL = 8;
export const HYPE_MAX = 100;

export const GOAL_CELEBRATION_SECONDS = 2.4;

// Two original street teams. Home attacks the right-hand goal.
export const TEAMS = [
  {
    name: 'JAKARTA STRIKERS',
    short: 'JKT',
    color: '#e63b3b',
    dark: '#8f1d1d',
    trim: '#ffd23f',
    kitNumbers: [7, 10, 4],
  },
  {
    name: 'BANDUNG BOLTS',
    short: 'BDG',
    color: '#2f7de1',
    dark: '#174a8f',
    trim: '#ffffff',
    kitNumbers: [9, 8, 5],
  },
];

export const CONTROLS = [
  { keys: 'W A S D / Arrows', action: 'Move your player' },
  { keys: 'SPACE', action: 'Shoot (aim with movement keys)' },
  { keys: 'X', action: 'Pass to a teammate' },
  { keys: 'SHIFT', action: 'Sprint (drains stamina)' },
  { keys: 'Mouse click', action: 'Shoot toward the click' },
  { keys: 'ENTER / R', action: 'Kick off / play again' },
];

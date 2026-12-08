// Staged screenshot scenes behind ?shot=cover|play|goal|end. Each one
// builds a fresh world, sets a real match state the game itself can
// reach, and steps the simulation briefly so shirts and ball sit
// naturally — the frames are the game's own render, never a mock-up.

import { FIELD } from './config.js';
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';

const P = FIELD.pitch;

function place(world, team, slot, fx, fy) {
  const p = world.players[team * 5 + slot];
  p.x = P.x + fx * P.w;
  p.y = P.y + fy * P.h;
  p.face = team === 0 ? 0 : Math.PI;
  return p;
}

function setClock(world, minutesShown, home, away) {
  world.elapsed = (minutesShown / 90) * 90; // 90 real seconds map to 90:00
  world.score[0] = home;
  world.score[1] = away;
}

export function stageShot(world, name) {
  const ball = world.ball;
  if (name === 'cover') {
    world.phase = PHASE_TITLE;
    setClock(world, 0, 0, 0);
    return 'Kickoff at the harbour: Teal Harbor and Coral City line up under the floodlights, scoreboard at 0-0 and the clock at 00:00.';
  }
  if (name === 'play') {
    world.phase = PHASE_PLAY;
    setClock(world, 37.4, 1, 0);
    world.shots[0] = 3; world.shots[1] = 2;
    // Harbor on the break: the forward carries, two shirts run ahead.
    const carrier = place(world, 0, 4, 0.66, 0.46);
    carrier.face = 0;
    place(world, 0, 3, 0.76, 0.30);
    place(world, 0, 1, 0.38, 0.30);
    place(world, 0, 2, 0.34, 0.68);
    place(world, 0, 0, 0.05, 0.50);
    place(world, 1, 4, 0.55, 0.60);
    place(world, 1, 3, 0.70, 0.55);
    place(world, 1, 1, 0.84, 0.34);
    place(world, 1, 2, 0.86, 0.66);
    const gk = place(world, 1, 0, 0.95, 0.46);
    gk.face = Math.PI;
    ball.owner = carrier;
    ball.x = carrier.x + 19; ball.y = carrier.y;
    world.active = carrier;
    return 'Mid-match: Harbor lead 1-0 at 37:24, their forward carrying the ball at the Coral defence with runners ahead of him.';
  }
  if (name === 'goal') {
    world.phase = PHASE_GOAL;
    setClock(world, 68.2, 2, 1);
    world.shots[0] = 6; world.shots[1] = 4;
    world.lastScorer = 0;
    world.phaseTimer = 2.0;
    const scorer = place(world, 0, 4, 0.90, 0.50);
    scorer.face = 0;
    place(world, 0, 3, 0.80, 0.36);
    place(world, 0, 1, 0.45, 0.30);
    place(world, 0, 2, 0.42, 0.70);
    place(world, 0, 0, 0.05, 0.50);
    place(world, 1, 4, 0.62, 0.62);
    place(world, 1, 3, 0.72, 0.40);
    place(world, 1, 1, 0.88, 0.30);
    place(world, 1, 2, 0.84, 0.72);
    const gk = place(world, 1, 0, 0.965, 0.60);
    gk.face = Math.PI;
    ball.owner = null;
    ball.x = P.x + P.w + 1; ball.y = P.y + P.h / 2;
    ball.vx = 0; ball.vy = 0;
    world.active = scorer;
    return 'Goal: the Harbor forward has just beaten the Coral keeper to make it 2-1 at 68:12, the ball in the net and the GOAL banner up.';
  }
  if (name === 'end') {
    world.phase = PHASE_END;
  setClock(world, 90, 2, 1);
  world.shots[0] = 7; world.shots[1] = 5;
  place(world, 0, 4, 0.58, 0.44);
  place(world, 0, 3, 0.48, 0.58);
  place(world, 1, 4, 0.66, 0.55);
  ball.owner = null;
  ball.x = P.x + P.w * 0.60; ball.y = P.y + P.h * 0.52;
  ball.vx = 0; ball.vy = 0;
    return 'Full time: Harbor win 2-1, the end panel shows the final score, the shot counts and the play-again prompt.';
  }
  return 'Unknown shot name: the kickoff frame is shown instead.';
}

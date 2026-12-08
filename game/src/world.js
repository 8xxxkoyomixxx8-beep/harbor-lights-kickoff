// The match simulation: two five-a-side teams on one pitch, a loose ball
// with real friction, dribbling, passing, shooting, goalkeepers, goals,
// kickoffs and a clock that ends the match. Pure state and stepping — the
// renderer only reads this, and the input layer only writes intents in.

import { BALL, FIELD, FORMATION, MATCH, PLAYER } from './config.js';
import { angleTo, clamp, dist, range } from './random.js';

const P = FIELD.pitch;
export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_END = 'end';

export function pitchGoalY() {
  return { top: P.y + P.h / 2 - FIELD.goalMouth / 2, bottom: P.y + P.h / 2 + FIELD.goalMouth / 2 };
}

export function attackGoalX(team) {
  // Team 0 attacks the right goal, team 1 attacks the left goal.
  return team === 0 ? P.x + P.w : P.x;
}

export function ownGoalX(team) {
  return team === 0 ? P.x : P.x + P.w;
}

function makePlayer(team, slot, rng) {
  const f = FORMATION[slot];
  const homeX = team === 0 ? P.x + f.fx * P.w : P.x + (1 - f.fx) * P.w;
  const homeY = P.y + f.fy * P.h;
  return {
    team, slot, role: f.role,
    number: [1, 4, 5, 8, 9][slot],
    x: homeX, y: homeY, vx: 0, vy: 0,
    homeX, homeY,
    face: team === 0 ? 0 : Math.PI,
    cooldown: 0,
    decision: range(rng, 0, 0.4),
    stamina: 1,
  };
}

export function createWorld(rng) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer(team, slot, rng));
  }
  const world = {
    rng,
    players,
    ball: { x: P.x + P.w / 2, y: P.y + P.h / 2, vx: 0, vy: 0, owner: null, lastTouch: 0 },
    phase: PHASE_TITLE,
    paused: false,
    elapsed: 0,
    score: [0, 0],
    shots: [0, 0],
    phaseTimer: 0,
    lastScorer: null,
    active: players[8], // the human starts on team 0's forward (index 3+5? fixed below)
    kickoffTeam: 0,
    events: [],
  };
  world.active = players[4]; // team 0 forward wears the human's boots first
  resetKickoff(world, 0);
  return world;
}

export function resetKickoff(world, teamWithBall) {
  const { ball, players } = world;
  for (const p of players) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.cooldown = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
  }
  ball.x = P.x + P.w / 2; ball.y = P.y + P.h / 2; ball.vx = 0; ball.vy = 0;
  const taker = players.find((p) => p.team === teamWithBall && p.role === 'MF')
    || players.find((p) => p.team === teamWithBall);
  taker.x = ball.x + (teamWithBall === 0 ? -16 : 16);
  taker.y = ball.y;
  ball.owner = taker;
  ball.lastTouch = teamWithBall;
  world.kickoffTeam = teamWithBall;
  if (world.active && world.active.team !== 0) world.active = world.players[4];
}

export function clockText(world) {
  const shown = clamp(world.elapsed / MATCH.seconds, 0, 1) * MATCH.clockMinutes * 60;
  const m = Math.floor(shown / 60);
  const s = Math.floor(shown % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function resultText(world) {
  if (world.score[0] > world.score[1]) return 'TEAL HARBOR WIN';
  if (world.score[0] < world.score[1]) return 'CORAL CITY WIN';
  return 'HONOURS EVEN — A DRAW';
}

function nearestPlayer(world, team, x, y, except) {
  let best = null; let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== team || p === except) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function kickBall(world, kicker, angle, speed, isShot) {
  const { ball } = world;
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.lastTouch = kicker.team;
  kicker.cooldown = PLAYER.kickCooldown;
  if (isShot) world.shots[kicker.team] += 1;
  world.events.push({ type: isShot ? 'shot' : 'kick', power: clamp(speed / BALL.shotSpeed, 0.3, 1) });
}

function passTo(world, kicker, target) {
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const d = Math.max(30, dist(kicker.x, kicker.y, tx, ty));
  kickBall(world, kicker, angleTo(kicker.x, kicker.y, tx, ty), clamp(d * 1.9, 260, BALL.passSpeed), false);
}

function shootAtGoal(world, kicker) {
  const gy = pitchGoalY();
  const aimY = clamp(kicker.y + range(world.rng, -34, 34), gy.top + 12, gy.bottom - 12);
  kickBall(world, kicker, angleTo(kicker.x, kicker.y, attackGoalX(kicker.team), aimY), BALL.shotSpeed, true);
}

function dribbleWith(world, carrier, dt) {
  const { ball } = world;
  const tx = carrier.x + Math.cos(carrier.face) * BALL.dribbleOffset;
  const ty = carrier.y + Math.sin(carrier.face) * BALL.dribbleOffset;
  ball.x += (tx - ball.x) * Math.min(1, dt * 18);
  ball.y += (ty - ball.y) * Math.min(1, dt * 18);
  ball.vx = carrier.vx; ball.vy = carrier.vy;
}

function movePlayer(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) { p.vx *= 0.6; p.vy *= 0.6; return; }
  const step = Math.min(d, speed * dt);
  const a = angleTo(p.x, p.y, tx, ty);
  p.x += Math.cos(a) * step;
  p.y += Math.sin(a) * step;
  p.vx = Math.cos(a) * speed; p.vy = Math.sin(a) * speed;
  p.face = a;
}

function keepOnPitch(p) {
  p.x = clamp(p.x, P.x + PLAYER.radius, P.x + P.w - PLAYER.radius);
  p.y = clamp(p.y, P.y + PLAYER.radius, P.y + P.h - PLAYER.radius);
}

function aiControl(world, p, dt, human) {
  const { ball } = world;
  const myGoalX = ownGoalX(p.team);
  const theirGoalX = attackGoalX(p.team);
  const goalY = P.y + P.h / 2;
  p.decision -= dt;

  if (ball.owner === p) {
    // Carrier: run at goal; shoot in range; pass when a marker closes in.
    const dGoal = dist(p.x, p.y, theirGoalX, goalY);
    const marker = nearestPlayer(world, 1 - p.team, p.x, p.y, null);
    const pressure = marker ? dist(p.x, p.y, marker.x, marker.y) : 999;
    movePlayer(p, theirGoalX, goalY + Math.sin(p.slot * 2.1) * 46, PLAYER.aiWalk, dt);
    if (p.cooldown <= 0 && p.decision <= 0) {
      if (dGoal < 300) { shootAtGoal(world, p); p.decision = 0.5; return; }
      if (pressure < 52) {
        const mate = world.players
          .filter((q) => q.team === p.team && q !== p)
          .sort((a, b) => Math.abs(theirGoalX - a.x) - Math.abs(theirGoalX - b.x))[0];
        if (mate) { passTo(world, p, mate); p.decision = 0.45; return; }
      }
      p.decision = 0.18;
    }
    return;
  }

  if (p.role === 'GK') {
    // The keeper shadows the ball's height from the goal line.
    const gx = myGoalX + (p.team === 0 ? 20 : -20);
    const gy = clamp(ball.y, goalY - FIELD.goalMouth / 2 + 14, goalY + FIELD.goalMouth / 2 - 14);
    movePlayer(p, gx, gy, PLAYER.goalieWalk, dt);
    if (ball.owner && ball.owner.team !== p.team && p.cooldown <= 0
      && dist(p.x, p.y, ball.x, ball.y) < PLAYER.reach + 8) {
      const mate = nearestPlayer(world, p.team, P.x + P.w / 2, goalY, p);
      if (mate) passTo(world, p, mate);
    }
    return;
  }

  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;
  const chaseRank = world.players
    .filter((q) => q.team === p.team && q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
    .indexOf(p);
  if ((loose || !teamHasBall) && chaseRank < 2 && p !== human) {
    movePlayer(p, ball.x, ball.y, PLAYER.aiWalk * (chaseRank === 0 ? 1.04 : 0.9), dt);
    return;
  }
  if (teamHasBall && p !== human) {
    // Make a run toward the attacking third, wide of the carrier.
    const push = p.team === 0 ? 120 : -120;
    movePlayer(p, clamp(p.homeX + push, P.x + 20, P.x + P.w - 20), p.homeY + Math.sin(world.elapsed * 0.7 + p.slot) * 18, PLAYER.aiWalk * 0.72, dt);
    return;
  }
  // Otherwise hold the shape, shifted a little toward the ball.
  movePlayer(p, p.homeX + (ball.x - (P.x + P.w / 2)) * 0.16, p.homeY + (ball.y - goalY) * 0.2, PLAYER.aiWalk * 0.66, dt);
}

function claimLooseBall(world) {
  const { ball } = world;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 330) return; // a struck ball flies past boots until it slows
  for (const p of world.players) {
    if (p.cooldown > 0) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.reach) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.vx = 0; ball.vy = 0;
      if (p.team === 0) world.active = p; // the human takes over the carrier
      return;
    }
  }
}

function stepBall(world, dt) {
  const { ball } = world;
  if (ball.owner) { dribbleWith(world, ball.owner, dt); return; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(BALL.friction, dt);
  ball.vx *= damp; ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }
  const gy = pitchGoalY();
  // Goals: the mouth is open; everywhere else the frame and walls bounce.
  if (ball.x < P.x - 6 && ball.y > gy.top && ball.y < gy.bottom) return scoreGoal(world, 1);
  if (ball.x > P.x + P.w + 6 && ball.y > gy.top && ball.y < gy.bottom) return scoreGoal(world, 0);
  if (ball.x < P.x + BALL.radius && !(ball.y > gy.top && ball.y < gy.bottom)) {
    ball.x = P.x + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.55; world.events.push({ type: 'bounce' });
  }
  if (ball.x > P.x + P.w - BALL.radius && !(ball.y > gy.top && ball.y < gy.bottom)) {
    ball.x = P.x + P.w - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.55; world.events.push({ type: 'bounce' });
  }
  if (ball.y < P.y + BALL.radius) { ball.y = P.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; world.events.push({ type: 'bounce' }); }
  if (ball.y > P.y + P.h - BALL.radius) { ball.y = P.y + P.h - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; world.events.push({ type: 'bounce' }); }
  return null;
}

function scoreGoal(world, team) {
  world.score[team] += 1;
  world.lastScorer = team;
  world.phase = PHASE_GOAL;
  world.phaseTimer = MATCH.goalPause;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.owner = null;
  world.events.push({ type: 'goal', team });
}

export function humanKick(world, aimAngle, shoot) {
  const carrier = world.ball.owner;
  if (!carrier || carrier.team !== 0 || carrier.cooldown > 0) return false;
  if (shoot) {
    if (aimAngle === null || aimAngle === undefined) shootAtGoal(world, carrier);
    else kickBall(world, carrier, aimAngle, BALL.shotSpeed, true);
  } else {
    // Pass to the team-mate nearest the aim (or the most forward if no aim).
    const mates = world.players.filter((q) => q.team === 0 && q !== carrier);
    let target;
    if (aimAngle === null || aimAngle === undefined) {
      target = mates.sort((a, b) => b.x - a.x)[0];
    } else {
      target = mates.sort((a, b) => {
        const aa = Math.abs(Math.atan2(Math.sin(angleTo(carrier.x, carrier.y, a.x, a.y) - aimAngle), Math.cos(angleTo(carrier.x, carrier.y, a.x, a.y) - aimAngle)));
        const bb = Math.abs(Math.atan2(Math.sin(angleTo(carrier.x, carrier.y, b.x, b.y) - aimAngle), Math.cos(angleTo(carrier.x, carrier.y, b.x, b.y) - aimAngle)));
        return aa - bb;
      })[0];
    }
    if (target) passTo(world, carrier, target);
  }
  world.events.push({ type: 'kick', power: 0.8 });
  return true;
}

export function switchActive(world) {
  const { ball } = world;
  const candidates = world.players.filter((p) => p.team === 0 && p.role !== 'GK');
  candidates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (candidates[0] && candidates[0] !== world.active) world.active = candidates[0];
}

export function stepWorld(world, human, dt) {
  world.events.length = 0;
  if (world.phase === PHASE_GOAL) {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.elapsed >= MATCH.seconds) { world.phase = PHASE_END; world.events.push({ type: 'fulltime' }); }
      else { world.phase = PHASE_PLAY; resetKickoff(world, 1 - world.lastScorer); }
    }
    return;
  }
  if (world.phase !== PHASE_PLAY || world.paused) return;
  world.elapsed += dt;
  if (world.elapsed >= MATCH.seconds) {
    world.elapsed = MATCH.seconds;
    if (!world.ball.owner || world.phase === PHASE_PLAY) {
      // Let a ball already flying finish its flight before the whistle.
      if (Math.hypot(world.ball.vx, world.ball.vy) < 40) {
        world.phase = PHASE_END; world.events.push({ type: 'fulltime' }); return;
      }
    }
  }
  for (const p of world.players) p.cooldown = Math.max(0, p.cooldown - dt);

  // The human's player first, so a held direction always moves the marker.
  const you = world.active;
  if (you && you.team === 0) {
    if (human.moveX || human.moveY) {
      const len = Math.hypot(human.moveX, human.moveY) || 1;
      const speed = human.sprint ? PLAYER.sprint : PLAYER.walk;
      const tx = you.x + (human.moveX / len) * 40;
      const ty = you.y + (human.moveY / len) * 40;
      movePlayer(you, tx, ty, speed, dt);
      if (world.ball.owner === you) { /* dribbling keeps the facing from movePlayer */ }
    } else { you.vx *= 0.5; you.vy *= 0.5; }
  }
  for (const p of world.players) {
    if (p === you) continue;
    aiControl(world, p, dt, you);
  }
  // Gentle separation so shirts never fully overlap.
  for (let i = 0; i < world.players.length; i += 1) {
    for (let j = i + 1; j < world.players.length; j += 1) {
      const a = world.players[i]; const b = world.players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0.01 && d < PLAYER.radius * 1.7) {
        const push = (PLAYER.radius * 1.7 - d) / 2;
        const ang = angleTo(b.x, b.y, a.x, a.y);
        a.x += Math.cos(ang) * push; a.y += Math.sin(ang) * push;
        b.x -= Math.cos(ang) * push; b.y -= Math.sin(ang) * push;
      }
    }
  }
  for (const p of world.players) keepOnPitch(p);
  stepBall(world, dt);
  claimLooseBall(world);
}

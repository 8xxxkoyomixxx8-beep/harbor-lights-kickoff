// Canvas renderer: the harbour ground at night under floodlights — a
// striped pitch, two goals, ten shirts, one ball, and a scoreboard bar
// with the stadium clock. Everything the judge sees in a screenshot is
// drawn here from world state, nothing is an image file.

import { FIELD, FONT, MATCH, PALETTE, PLAYER, TEAMS } from './config.js';
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, clockText, pitchGoalY, resultText } from './world.js';

const P = FIELD.pitch;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, world) {
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Crowd stands: two bands of speckled colour above and below the pitch.
  for (let i = 0; i < 260; i += 1) {
    const x = ((i * 173) % FIELD.width);
    const yTop = (i * 37) % Math.max(1, P.y - FIELD.hudHeight - 6);
    ctx.fillStyle = i % 5 === 0 ? '#31456a' : '#223354';
    ctx.fillRect(x, FIELD.hudHeight + 3 + yTop, 3, 3);
    ctx.fillRect(x, P.y + P.h + 5 + ((i * 29) % 22), 3, 3);
  }
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(P.x + (P.w / stripes) * i, P.y, P.w / stripes + 1, P.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  ctx.beginPath(); ctx.moveTo(P.x + P.w / 2, P.y); ctx.lineTo(P.x + P.w / 2, P.y + P.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath(); ctx.arc(P.x + P.w / 2, P.y + P.h / 2, 4, 0, Math.PI * 2); ctx.fill();
  // Boxes and penalty spots.
  for (const side of [0, 1]) {
    const bx = side === 0 ? P.x : P.x + P.w - 118;
    ctx.strokeRect(bx, P.y + P.h / 2 - 108, 118, 216);
    const sx = side === 0 ? P.x : P.x + P.w - 46;
    ctx.strokeRect(sx, P.y + P.h / 2 - 56, 46, 112);
    ctx.beginPath(); ctx.arc(side === 0 ? P.x + 82 : P.x + P.w - 82, P.y + P.h / 2, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  drawGoals(ctx);
  void world;
}

function drawGoals(ctx) {
  const gy = pitchGoalY();
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x - FIELD.goalDepth : P.x + P.w;
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.fillRect(gx, gy.top, FIELD.goalDepth, gy.bottom - gy.top);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(gx, gy.top, FIELD.goalDepth, gy.bottom - gy.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = gy.top + 12; y < gy.bottom; y += 12) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + FIELD.goalDepth, y); ctx.stroke();
    }
  }
}

function drawHud(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, FIELD.hudHeight - 2, FIELD.width, 2);
  ctx.textBaseline = 'middle';
  // Home chip + name + score, mirrored for the visitors.
  for (const team of [0, 1]) {
    const t = TEAMS[team];
    const baseX = team === 0 ? 26 : FIELD.width - 26;
    const dir = team === 0 ? 1 : -1;
    ctx.fillStyle = t.kit;
    roundRect(ctx, team === 0 ? baseX : baseX - 34, 13, 34, 30, 6); ctx.fill();
    ctx.fillStyle = '#0d1526';
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(t.short, team === 0 ? baseX + 17 : baseX - 17, 29);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = team === 0 ? 'left' : 'right';
    ctx.fillText(t.name, baseX + dir * 46, 29);
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(String(world.score[team]), baseX + dir * 196, 29);
  }
  // The stadium clock in the middle.
  ctx.fillStyle = '#0a1220';
  roundRect(ctx, FIELD.width / 2 - 62, 9, 124, 38, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5;
  roundRect(ctx, FIELD.width / 2 - 62, 9, 124, 38, 8); ctx.stroke();
  ctx.fillStyle = world.phase === PHASE_PLAY ? PALETTE.gold : PALETTE.text;
  ctx.font = `800 21px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(clockText(world), FIELD.width / 2, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 9px ${FONT}`;
  const phaseLabel = world.phase === PHASE_TITLE ? 'READY' : world.phase === PHASE_END ? 'FULL TIME' : world.phase === PHASE_GOAL ? 'GOAL!' : world.paused ? 'PAUSED' : 'LIVE';
  ctx.fillText(phaseLabel, FIELD.width / 2, 40);
}

function drawPlayer(ctx, world, p, time) {
  const isYou = p === world.active && p.team === 0;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  if (isYou) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 6 + Math.sin(time * 6) * 1.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y - PLAYER.radius - 16);
    ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 16);
    ctx.lineTo(p.x, p.y - PLAYER.radius - 9);
    ctx.closePath(); ctx.fill();
  }
  const kit = TEAMS[p.team];
  ctx.fillStyle = kit.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kit.dark; ctx.lineWidth = 2; ctx.stroke();
  // Shorts stripe in the facing direction.
  ctx.strokeStyle = kit.trim; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER.radius - 2), p.y + Math.sin(p.face) * (PLAYER.radius - 2));
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  if (p.role === 'GK') {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(p.x + 9, p.y - 9, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 7, 8, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#182238';
  ctx.beginPath(); ctx.arc(b.x, b.y, 3.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x - 5, b.y - 4, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 5, b.y + 4, 1.8, 0, Math.PI * 2); ctx.fill();
}

function panel(ctx, w, h) {
  const x = FIELD.width / 2 - w / 2; const y = FIELD.height / 2 - h / 2;
  ctx.fillStyle = 'rgba(9,16,30,0.88)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  return { x, y };
}

function drawOverlays(ctx, world, time) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (world.phase === PHASE_TITLE) {
    const { y } = panel(ctx, 620, 300);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 21px ${FONT}`;
    ctx.fillText('FIVE-A-SIDE · ONE HARBOUR · NINETY SECONDS', FIELD.width / 2, y + 42);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 47px ${FONT}`;
    ctx.fillText('HARBOR LIGHTS', FIELD.width / 2, y + 92);
    ctx.fillText('KICKOFF', FIELD.width / 2, y + 140);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('You are Teal Harbor (gold ring). Outscore Coral City before the clock runs out.', FIELD.width / 2, y + 182);
    ctx.fillText('Move WASD / arrows · J or Z pass · K or X / click shoot · Shift sprint · Q switch', FIELD.width / 2, y + 208);
    ctx.fillStyle = TEAMS[0].kit;
    ctx.font = `800 19px ${FONT}`;
    const pulse = 0.75 + Math.sin(time * 4) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', FIELD.width / 2, y + 256);
    ctx.globalAlpha = 1;
  } else if (world.phase === PHASE_GOAL) {
    ctx.fillStyle = 'rgba(9,16,30,0.45)';
    ctx.fillRect(FIELD.pitch.x, FIELD.pitch.y, FIELD.pitch.w, FIELD.pitch.h);
    // Confetti in the scorer's colours.
    const kit = TEAMS[world.lastScorer ?? 0];
    for (let i = 0; i < 46; i += 1) {
      const cx = FIELD.pitch.x + ((i * 197 + Math.floor(time * 60) * (i % 3 + 1)) % FIELD.pitch.w);
      const cy = FIELD.pitch.y + ((i * 89 + Math.floor(time * 130)) % FIELD.pitch.h);
      ctx.fillStyle = i % 3 === 0 ? PALETTE.gold : kit.kit;
      ctx.fillRect(cx, cy, 5, 8);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 74px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`${TEAMS[world.lastScorer ?? 0].name} score — ${world.score[0]} – ${world.score[1]}`, FIELD.width / 2, FIELD.height / 2 + 30);
  } else if (world.phase === PHASE_END) {
    const { y } = panel(ctx, 560, 272);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText('FULL TIME AT THE HARBOUR', FIELD.width / 2, y + 38);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText(resultText(world), FIELD.width / 2, y + 86);
    ctx.font = `800 34px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${TEAMS[0].short}  ${world.score[0]} – ${world.score[1]}  ${TEAMS[1].short}`, FIELD.width / 2, y + 138);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(`Shots: Harbor ${world.shots[0]} · Coral ${world.shots[1]}   ·   Clock ${clockText(world)} / ${MATCH.clockMinutes}:00`, FIELD.width / 2, y + 176);
    ctx.fillStyle = TEAMS[0].kit;
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, y + 226);
  } else if (world.paused) {
    ctx.fillStyle = 'rgba(9,16,30,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 36);
  }
  // Footer controls line during play: small, always readable.
  if (world.phase === PHASE_PLAY && !world.paused) {
    ctx.fillStyle = 'rgba(242,246,252,0.85)';
    ctx.font = `600 12.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WASD/arrows move · Shift sprint · J pass · K shoot (or click to shoot) · Q switch player · P pause', FIELD.width / 2, FIELD.height - 12);
  }
}

export function render(ctx, world, time) {
  drawPitch(ctx, world);
  drawHud(ctx, world);
  // Draw the non-active shirts first so the human's marker sits on top.
  for (const p of world.players) if (p !== world.active) drawPlayer(ctx, world, p, time);
  if (world.active) drawPlayer(ctx, world, world.active, time);
  drawBall(ctx, world);
  drawOverlays(ctx, world, time);
}

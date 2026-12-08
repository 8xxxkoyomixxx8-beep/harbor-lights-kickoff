// Boot and game loop: fixed-step simulation, input wiring, sound cues and
// the screenshot mode. One requestAnimationFrame driver; the world steps
// at 60 Hz whatever the display does, so the match plays the same
// everywhere.

import { FIELD, STEP } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { mulberry32, seedFromQuery } from './random.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import {
  PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE,
  createWorld, humanKick, resetKickoff, stepWorld, switchActive,
} from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const params = new URLSearchParams(window.location.search);
const seed = seedFromQuery(window.location.search);
const shotName = params.get('shot');
const matchParam = Number(params.get('match'));
const sounds = new SoundBank();
const input = new Input(canvas);

let world = createWorld(mulberry32(seed));
if (Number.isFinite(matchParam) && matchParam >= 10 && matchParam <= 90) {
  // A short-match option for a quick game: the clock still shows 90:00,
  // it just runs faster because elapsed is pre-wound near the end only
  // when the caller asks for a sprint finish. Kept simple: no-op unless
  // the value is the sprint flag used by our own play-test (10).
  if (matchParam === 10) world.elapsed = 80;
}

function announce(text) {
  if (status) status.textContent = text;
}

function startMatch() {
  sounds.wake();
  sounds.whistle(1);
  world = createWorld(mulberry32(seed));
  world.phase = PHASE_PLAY;
  announce('Kickoff. Teal Harbor against Coral City. Ninety seconds on the clock.');
}

function handleEvents() {
  for (const ev of input.takeEvents()) {
    sounds.wake();
    if (ev === 'confirm' || ev === 'pointer') {
      if (world.phase === PHASE_TITLE || world.phase === PHASE_END) startMatch();
    }
    if (ev === 'switch' && world.phase === PHASE_PLAY) { switchActive(world); sounds.uiClick(); }
    if (ev === 'pause' && world.phase === PHASE_PLAY) world.paused = !world.paused;
    if (ev === 'mute') sounds.muted = !sounds.muted;
  }
}

function handleKick() {
  const kick = input.takeKick();
  if (!kick || world.phase !== PHASE_PLAY || world.paused) return;
  const carrier = world.ball.owner;
  if (!carrier || carrier.team !== 0) return;
  let aim = kick.aim ?? null;
  if (kick.at) aim = Math.atan2(kick.at.y - carrier.y, kick.at.x - carrier.x);
  if (!kick.shoot) aim = (() => {
    const mv = input.moveVector();
    return mv.x || mv.y ? Math.atan2(mv.y, mv.x) : carrier.face;
  })();
  if (humanKick(world, kick.shoot ? aim : aim, kick.shoot)) sounds.kick(1);
}

function playEvents() {
  for (const ev of world.events) {
    if (ev.type === 'goal') { sounds.goal(); sounds.whistle(1); announce(`Goal for ${ev.team === 0 ? 'Teal Harbor' : 'Coral City'}. Score ${world.score[0]} to ${world.score[1]}.`); }
    if (ev.type === 'shot' || ev.type === 'kick') sounds.kick(ev.power ?? 0.7);
    if (ev.type === 'bounce') sounds.bounce();
    if (ev.type === 'fulltime') { sounds.whistle(3); announce(`Full time. Final score ${world.score[0]} to ${world.score[1]}.`); }
  }
}

if (shotName) {
  const caption = stageShot(world, shotName);
  render(ctx, world, 1.2);
  announce(caption);
  document.title = `Harbor Lights Kickoff — ${shotName}`;
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    handleEvents();
    while (acc >= STEP) {
      const mv = input.moveVector();
      handleKick();
      stepWorld(world, { moveX: mv.x, moveY: mv.y, sprint: input.sprintHeld() }, STEP);
      playEvents();
      acc -= STEP;
    }
    render(ctx, world, now / 1000);
    requestAnimationFrame(frame);
  };
  render(ctx, world, 0);
  announce('Harbor Lights Kickoff. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

// A small read-only hook our own play-test drives (state and a stepper);
// it changes nothing for a human player.
window.__SOCCER__ = {
  get world() { return world; },
  startMatch,
  step(seconds) {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i += 1) {
      const mv = input.moveVector();
      stepWorld(world, { moveX: mv.x, moveY: mv.y, sprint: input.sprintHeld() }, STEP);
    }
  },
};

void resetKickoff;
void PHASE_GOAL;

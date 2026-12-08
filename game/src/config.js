// Harbor Lights Kickoff — every tuning number and colour in one place.
// The playfield is a fixed 960x600 logical canvas; the renderer scales it
// to the window, so no rule below depends on the real screen size.

export const FIELD = {
  width: 960,
  height: 600,
  hudHeight: 56,
  pitch: { x: 36, y: 74, w: 888, h: 490 },
  goalDepth: 16,
  goalMouth: 148,
};

export const STEP = 1 / 60;

/** A match lasts 90 real seconds; the stadium clock shows 90:00 for it. */
export const MATCH = { seconds: 90, clockMinutes: 90, goalPause: 2.4 };

export const PLAYER = {
  radius: 13,
  walk: 238,
  sprint: 322,
  aiWalk: 218,
  goalieWalk: 252,
  reach: 21,
  kickCooldown: 0.28,
};

export const BALL = {
  radius: 8,
  friction: 0.62,
  dribbleOffset: 19,
  passSpeed: 430,
  shotSpeed: 640,
  maxSpeed: 700,
};

export const TEAMS = [
  { name: 'Teal Harbor', short: 'HAR', kit: '#19c2b8', trim: '#e8fffc', dark: '#0b6e68' },
  { name: 'Coral City', short: 'COR', kit: '#f2607a', trim: '#fff0f2', dark: '#8f2438' },
];

export const PALETTE = {
  night: '#0d1526',
  stand: '#16233c',
  standLight: '#1e3050',
  grassA: '#2e9e57',
  grassB: '#279550',
  line: 'rgba(255,255,255,0.88)',
  panel: '#101d33',
  panelEdge: '#2c4a73',
  text: '#f2f6fc',
  muted: '#9db2cc',
  gold: '#ffd34d',
  shadow: 'rgba(4,10,20,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Formation templates as fractions of the pitch (x from own goal, y). */
export const FORMATION = [
  { role: 'GK', fx: 0.045, fy: 0.50 },
  { role: 'DF', fx: 0.24, fy: 0.28 },
  { role: 'DF', fx: 0.24, fy: 0.72 },
  { role: 'MF', fx: 0.44, fy: 0.50 },
  { role: 'FW', fx: 0.62, fy: 0.42 },
];

// Keyboard and mouse input: a small live state the simulation reads each
// step, plus edge-triggered queues for kicks, switches and pauses so a
// tap is never lost between frames.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.kickQueue = [];
    this.events = [];
    const key = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
    window.addEventListener('keydown', (e) => {
      const k = key(e);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys.has(k)) {
        if (k === 'j' || k === 'z') this.kickQueue.push({ shoot: false });
        if (k === 'k' || k === 'x') this.kickQueue.push({ shoot: true, aim: null });
        if (k === 'q' || k === 'Tab') this.events.push('switch');
        if (k === 'p') this.events.push('pause');
        if (k === 'Enter') this.events.push('confirm');
        if (k === 'm') this.events.push('mute');
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(key(e)));
    window.addEventListener('blur', () => this.keys.clear());
    const toLogical = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * 960,
        y: ((e.clientY - r.top) / r.height) * 600,
      };
    };
    canvas.addEventListener('pointermove', (e) => { this.mouse = { ...this.mouse, ...toLogical(e) }; });
    canvas.addEventListener('pointerdown', (e) => {
      const at = toLogical(e);
      this.mouse = { x: at.x, y: at.y, down: true };
      this.kickQueue.push({ shoot: true, aim: Math.atan2(at.y - 0, at.x - 0), at });
      this.events.push('pointer');
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  moveVector() {
    const k = this.keys;
    let x = 0; let y = 0;
    if (k.has('a') || k.has('ArrowLeft')) x -= 1;
    if (k.has('d') || k.has('ArrowRight')) x += 1;
    if (k.has('w') || k.has('ArrowUp')) y -= 1;
    if (k.has('s') || k.has('ArrowDown')) y += 1;
    return { x, y };
  }

  sprintHeld() {
    return this.keys.has('Shift');
  }

  takeKick() {
    return this.kickQueue.shift() || null;
  }

  takeEvents() {
    const out = this.events.slice();
    this.events.length = 0;
    return out;
  }
}

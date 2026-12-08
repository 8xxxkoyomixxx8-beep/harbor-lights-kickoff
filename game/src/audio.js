// Synthesised WebAudio sounds: no audio files, no network. A tiny bank of
// oscillators and filtered noise makes the kick thump, the referee's
// whistle, the goal chime and the full-time triple blast. Browsers only
// allow sound after a gesture, so the context wakes on the first input.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain, freq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power = 1) {
    this.tone(120, 0.09, 'sine', 0.22 * power, 45);
    this.noise(0.05, 0.08 * power, 900);
  }

  bounce() {
    this.tone(210, 0.05, 'triangle', 0.07, 140);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i += 1) {
      setTimeout(() => {
        this.tone(2350, 0.16, 'square', 0.045, 2250);
        this.noise(0.14, 0.03, 2400);
      }, i * 210);
    }
  }

  goal() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.14), i * 95));
    this.noise(0.7, 0.05, 1600);
  }

  uiClick() {
    this.tone(660, 0.06, 'triangle', 0.08, 520);
  }
}

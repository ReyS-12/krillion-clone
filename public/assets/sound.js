/* Tiny WebAudio bleeps. No audio files, no network, no autoplay. */

export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (!this.enabled && this.ctx) {
      this.ctx.suspend?.();
    }
  }

  ensure() {
    if (!this.enabled) return null;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.55;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(frequency, duration = 0.08, options = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const {
      type = "square",
      volume = 0.035,
      delay = 0,
      slideTo = null,
    } = options;
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  click() {
    this.tone(520, 0.045, { volume: 0.022 });
  }

  tick() {
    this.tone(1100, 0.035, { type: "triangle", volume: 0.025 });
  }

  reject() {
    this.tone(150, 0.09, { type: "sawtooth", volume: 0.03, slideTo: 100 });
  }

  accept(points = 30) {
    const base = points >= 85 ? 392 : points >= 60 ? 330 : 262;
    this.tone(base, 0.09, { type: "square", volume: 0.03 });
    this.tone(base * 1.26, 0.09, { type: "square", volume: 0.026, delay: 0.08 });
    this.tone(base * 1.5, 0.14, { type: "triangle", volume: 0.03, delay: 0.16 });
    if (points >= 85) {
      this.tone(base * 2, 0.18, { type: "triangle", volume: 0.022, delay: 0.26 });
    }
  }

  timeout() {
    this.tone(240, 0.12, { type: "sawtooth", volume: 0.025, slideTo: 150 });
    this.tone(150, 0.18, { type: "sawtooth", volume: 0.022, delay: 0.12, slideTo: 90 });
  }

  descend() {
    this.tone(280, 0.5, { type: "sine", volume: 0.02, slideTo: 70 });
    this.tone(420, 0.4, { type: "triangle", volume: 0.012, delay: 0.08, slideTo: 110 });
  }

  finish(score = 0) {
    const notes = score >= 500
      ? [262, 330, 392, 523, 659]
      : score >= 300
        ? [262, 330, 392, 523]
        : [220, 262, 330];
    notes.forEach((note, index) => {
      this.tone(note, 0.13, {
        type: "triangle",
        volume: 0.03,
        delay: index * 0.1,
      });
    });
  }

  surface() {
    this.tone(180, 0.28, { type: "sine", volume: 0.02, slideTo: 420 });
  }
}

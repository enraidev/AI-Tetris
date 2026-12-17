// Procedural Web Audio API Synth Engine (Tetris Effect inspired ASMR / Neon Audio)
// Reliable browser autoplay unlock + crisp, audible synth SFX

const PENTATONIC_HZ = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
];

export class SoundEngine {
  constructor(onStateChange = null) {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.68;
    this.onStateChange = onStateChange;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);

      this.ctx.onstatechange = () => {
        this.onStateChange?.(this.isUnlocked(), this.muted);
      };
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        this.onStateChange?.(this.isUnlocked(), this.muted);
      }).catch(() => {});
    } else {
      this.onStateChange?.(this.isUnlocked(), this.muted);
    }
  }

  unlock() {
    this.init();
  }

  isUnlocked() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    this.onStateChange?.(this.isUnlocked(), this.muted);
  }

  toggleMute() {
    this.init();
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playRotate();
    }
    return this.muted;
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      return false;
    }
    return this.ctx.state === 'running';
  }

  playMove() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, t);
    osc.frequency.exponentialRampToValueAtTime(210, t + 0.04);

    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  playRotate() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.exponentialRampToValueAtTime(740, t + 0.06);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  playHardDrop() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Punchy sub-bass thud
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(170, t);
    sub.frequency.exponentialRampToValueAtTime(45, t + 0.15);

    subGain.gain.setValueAtTime(0.45, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(t);
    sub.stop(t + 0.18);

    // Crisp glass tap
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(980, t);
    click.frequency.exponentialRampToValueAtTime(310, t + 0.045);

    clickGain.gain.setValueAtTime(0.18, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

    click.connect(clickGain);
    clickGain.connect(this.master);
    click.start(t);
    click.stop(t + 0.06);
  }

  playLineClear(count = 1, combo = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const baseIdx = Math.min(PENTATONIC_HZ.length - 4, Math.max(0, combo));

    const notes =
      count >= 4
        ? [0, 2, 4, 5, 7]
        : count === 3
        ? [0, 2, 4, 5]
        : count === 2
        ? [0, 2, 4]
        : [0, 2];

    notes.forEach((offset, i) => {
      const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, baseIdx + offset)];
      const start = t + i * 0.05;
      const dur = count >= 4 ? 0.6 : 0.38;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = count >= 4 ? 'sawtooth' : 'triangle';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(count >= 4 ? 2800 : 2000, start);
      filter.frequency.exponentialRampToValueAtTime(480, start + dur);

      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(count >= 4 ? 0.24 : 0.22, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  playLevelUp() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const start = t + i * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  }

  playGameOver() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [392, 329.63, 261.63, 196].forEach((freq, i) => {
      const start = t + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, start);

      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }
}

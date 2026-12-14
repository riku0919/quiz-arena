// Web Audio API を使った軽量シンセ効果音エンジン

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', volume = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(620, 0.07, 'triangle', 0.12);
  }

  join() {
    this.playTone(523.25, 0.1, 'sine', 0.12, 0);
    this.playTone(659.25, 0.14, 'sine', 0.12, 0.08);
  }

  tick() {
    this.playTone(880, 0.06, 'sine', 0.09);
  }

  countdown() {
    this.playTone(440, 0.12, 'triangle', 0.15);
  }

  go() {
    this.playTone(880, 0.25, 'triangle', 0.18);
  }

  buzzer() {
    this.playTone(1046.5, 0.08, 'square', 0.14, 0);
    this.playTone(1318.5, 0.22, 'triangle', 0.18, 0.06);
  }

  correct() {
    this.playTone(587.33, 0.11, 'sine', 0.16, 0);
    this.playTone(880, 0.24, 'sine', 0.18, 0.09);
  }

  wrong() {
    this.playTone(220, 0.18, 'sawtooth', 0.11, 0);
    this.playTone(175, 0.28, 'sawtooth', 0.11, 0.14);
  }

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, i === notes.length - 1 ? 0.55 : 0.14, 'triangle', 0.16, i * 0.11);
    });
  }
}

export const sound = new SoundEngine();

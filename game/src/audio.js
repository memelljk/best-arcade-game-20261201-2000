// All sound is synthesized with WebAudio: short oscillator blips and
// filtered noise bursts. No audio files, no network, nothing to load.
// Every call is guarded, so a browser without audio (or a headless one)
// simply stays silent instead of throwing.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.enabled = true;
  }

  /** Create the context on the first user gesture; callers check nothing. */
  ensure() {
    if (!this.enabled || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    this.ensure();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  shoot() {
    this.tone(880, 0.07, 'square', 0.08, 320);
  }

  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1600);
    this.tone(big ? 160 : 220, 0.3, 'sawtooth', 0.16, 40);
  }

  pickup(combo) {
    const step = Math.min(combo, 12);
    this.tone(520 * Math.pow(1.059, step), 0.09, 'sine', 0.14);
  }

  graze() {
    this.tone(1320, 0.06, 'triangle', 0.1, 1760);
  }

  powerup() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.12, 'triangle', 0.14), i * 55);
    });
  }

  hit() {
    this.noise(0.35, 0.45, 700);
    this.tone(110, 0.4, 'sawtooth', 0.2, 30);
  }

  dash() {
    this.noise(0.14, 0.16, 3200);
  }

  bossRoar() {
    this.tone(70, 0.9, 'sawtooth', 0.3, 45);
    this.noise(0.7, 0.25, 500);
  }

  gameOver() {
    [392, 311, 233, 175].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.35, 'triangle', 0.16), i * 170);
    });
  }

  waveClear() {
    [523, 659, 784].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.1, 'square', 0.08), i * 70);
    });
  }

  /** A slow two-bar bass pulse, scheduled ahead so it never drifts. */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [55, 55, 65.41, 49, 55, 55, 82.41, 73.42];
    this.musicStep = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const freq = bass[this.musicStep % bass.length];
      this.musicStep += 1;
      this.tone(freq, 0.42, 'triangle', 0.07);
      if (this.musicStep % 4 === 0) this.tone(freq * 2, 0.1, 'sine', 0.03);
    }, 260);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

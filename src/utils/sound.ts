export type MusicIntensity = 'normal' | 'frenzy' | 'boss';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean = false;
  private musicMuted: boolean = false;
  private volume: number = 0.85;
  private vibrationEnabled: boolean = true;
  private lastShotTime: number = 0;

  private musicTimer: number | null = null;
  private musicStep: number = 0;
  private musicIntensity: MusicIntensity = 'normal';
  private musicPlaying: boolean = false;
  private isBackgrounded: boolean = false;

  constructor() {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const handleLeave = () => this.handleAppBackground();
      const handleReturn = () => this.handleAppForeground();

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.handleAppBackground();
        } else {
          this.handleAppForeground();
        }
      });
      window.addEventListener('pagehide', handleLeave);
      window.addEventListener('blur', handleLeave);
      window.addEventListener('pageshow', handleReturn);
      window.addEventListener('focus', handleReturn);
    }
  }

  private handleAppBackground() {
    this.isBackgrounded = true;
    this.clearMusicLoop();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  private handleAppForeground() {
    if (typeof document !== 'undefined' && document.hidden) return;
    this.isBackgrounded = false;
    if (this.musicPlaying && !this.musicMuted) {
      this.ensureContext();
      this.scheduleMusicLoop();
    }
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (muted) {
      this.clearMusicLoop();
    } else if (this.musicPlaying && !this.isBackgrounded) {
      this.scheduleMusicLoop();
    }
  }

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  setVibrationEnabled(enabled: boolean) {
    this.vibrationEnabled = enabled;
  }

  vibrate(pattern: number | number[]) {
    if (!this.vibrationEnabled || this.isBackgrounded || typeof navigator === 'undefined') return;
    if (typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore environments without vibration permission
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.isBackgrounded) return null;
    if (typeof document !== 'undefined' && document.hidden) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    } else if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private getContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001 || this.isBackgrounded) return null;
    return this.ensureContext();
  }

  private clearMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusicLoop() {
    this.clearMusicLoop();
    if (!this.musicPlaying || this.musicMuted || this.isBackgrounded || typeof window === 'undefined') return;

    const stepMs =
      this.musicIntensity === 'frenzy'
        ? 110
        : this.musicIntensity === 'boss'
        ? 118
        : 136;

    // Driving A-minor / C-major space synthwave progression
    const bassPattern = [
      110, 110, 220, 110, 110, 110, 196, 110,
      98, 98, 196, 98, 130.81, 130.81, 146.83, 164.81,
    ];
    const arpPattern = [
      440, 523.25, 659.25, 880, 659.25, 523.25, 587.33, 659.25,
      392, 493.88, 587.33, 783.99, 523.25, 659.25, 783.99, 987.77,
    ];

    this.musicTimer = window.setInterval(() => {
      if (this.musicMuted || !this.musicPlaying) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const step = this.musicStep % 16;
      this.musicStep = (this.musicStep + 1) % 16;
      const now = ctx.currentTime;

      // Bass synth pulse on every 8th/16th groove
      const bassFreq = bassPattern[step];
      const bassOsc = ctx.createOscillator();
      const bassFilter = ctx.createBiquadFilter();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sawtooth';
      bassOsc.frequency.setValueAtTime(
        this.musicIntensity === 'boss' ? bassFreq * 0.89 : bassFreq,
        now
      );
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(
        this.musicIntensity === 'frenzy' ? 520 : 380,
        now
      );
      bassGain.gain.setValueAtTime(0.042, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.getOutputNode(ctx));
      bassOsc.start(now);
      bassOsc.stop(now + 0.12);

      // Punchy kick on quarter beats (0, 4, 8, 12)
      if (step % 4 === 0) {
        const kickOsc = ctx.createOscillator();
        const kickGain = ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(118, now);
        kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
        kickGain.gain.setValueAtTime(0.075, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        kickOsc.connect(kickGain);
        kickGain.connect(this.getOutputNode(ctx));
        kickOsc.start(now);
        kickOsc.stop(now + 0.1);
      }

      // Bright arpeggio lead during Frenzy / Boss, or sparse accents in normal
      const playLead =
        this.musicIntensity !== 'normal' || step % 2 === 0;
      if (playLead) {
        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = this.musicIntensity === 'frenzy' ? 'square' : 'triangle';
        const leadMult = this.musicIntensity === 'frenzy' ? 1.5 : 1.0;
        leadOsc.frequency.setValueAtTime(arpPattern[step] * leadMult, now);
        leadGain.gain.setValueAtTime(
          this.musicIntensity === 'normal' ? 0.018 : 0.028,
          now
        );
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
        leadOsc.connect(leadGain);
        leadGain.connect(this.getOutputNode(ctx));
        leadOsc.start(now);
        leadOsc.stop(now + 0.1);
      }
    }, stepMs);
  }

  startMusic(intensity: MusicIntensity = 'normal') {
    this.musicIntensity = intensity;
    this.musicPlaying = true;
    this.ensureContext();
    this.scheduleMusicLoop();
  }

  setMusicIntensity(intensity: MusicIntensity) {
    if (this.musicIntensity === intensity) return;
    this.musicIntensity = intensity;
    if (this.musicPlaying && !this.musicMuted) {
      this.scheduleMusicLoop();
    }
  }

  stopMusic() {
    this.musicPlaying = false;
    this.clearMusicLoop();
  }

  playShot(pitchBase = 560) {
    const nowMs = performance.now();
    if (nowMs - this.lastShotTime < 55) return;
    this.lastShotTime = nowMs;

    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchBase, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.075);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playExplosion(large = false) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = large ? 0.35 : 0.16;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(large ? 620 : 950, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(large ? 0.22 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    noise.start(now);
  }

  playPowerUp() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.09, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.12);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.13);
    });
  }

  playShipSwap() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playSpecial() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.35);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playHit() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playAchievement() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.1, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.24);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.25);
    });
  }

  playBossWarning() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.24].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now + offset);
      osc.frequency.linearRampToValueAtTime(170, now + offset + 0.18);
      gain.gain.setValueAtTime(0.1, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.19);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  }

  playEliteAlert() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 660].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.08, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.14);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.15);
    });
  }

  playFrenzy() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.055, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.15);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.16);
    });
  }
}

export const soundEngine = new ArcadeAudio();

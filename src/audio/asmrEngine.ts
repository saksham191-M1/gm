export type MaterialSound = 'soft' | 'wood' | 'ceramic' | 'crystal';

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

// Playful comical tuba/brass oompah + bouncy melody inspired by Dr. Hathi's lighthearted theme
const BGM_BASS_HZ = [116.54, 174.61, 116.54, 174.61, 130.81, 174.61, 130.81, 174.61];
const BGM_LEAD_HZ = [349.23, 0, 392.0, 440.0, 466.16, 440.0, 392.0, 349.23];

class AsmrAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private sfxVolume = 0.75;
  private ambientVolume = 0.35;
  private ambientEnabled = false;
  private bgmEnabled = true;

  private eatBuffer: AudioBuffer | null = null;
  private hurtBuffer: AudioBuffer | null = null;
  private gameOverBuffer: AudioBuffer | null = null;
  private clipsRequested = false;
  private lastEatClipAt = 0;

  private noteIndex = 0;
  private lastCollectAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmEnabled ? 0.16 : 0;
      this.bgmGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && !this.clipsRequested) {
      this.clipsRequested = true;
      void this.loadClip(ctx, '/sfx-hathi-start.mp3').then((buf) => {
        if (buf) this.eatBuffer = buf;
      });
      void this.loadClip(ctx, '/sfx-hathi-end.mp3').then((buf) => {
        if (buf) this.hurtBuffer = buf;
      });
      void this.loadClip(ctx, '/sfx-gameover-meme.mp3').then((buf) => {
        if (buf) this.gameOverBuffer = buf;
      });
    }
    if (ctx && this.bgmEnabled && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  private async loadClip(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  private playBufferClip(ctx: AudioContext, buf: AudioBuffer, gainLevel: number): void {
    if (!this.sfxGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gainLevel;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(ctx.currentTime);
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setBgm(enabled: boolean): void {
    this.bgmEnabled = enabled;
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;

    this.bgmGain.gain.setTargetAtTime(enabled ? 0.16 : 0, ctx.currentTime, 0.15);
    if (enabled && this.bgmTimer === null) {
      this.startBgmLoop();
    } else if (!enabled && this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop(): void {
    if (typeof window === 'undefined' || this.bgmTimer !== null) return;
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.bgmStep % BGM_BASS_HZ.length;
      this.bgmStep += 1;

      // Playful tuba "oompah" bass note
      const bassHz = BGM_BASS_HZ[idx];
      if (bassHz > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(bassHz, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);

        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }

      // Quirky comedy brass/marimba lead hook
      const leadHz = BGM_LEAD_HZ[idx];
      if (leadHz > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(leadHz, now + 0.04);

        g.gain.setValueAtTime(0.001, now + 0.04);
        g.gain.linearRampToValueAtTime(0.18, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now + 0.04);
        osc.stop(now + 0.27);
      }
    }, 340);
  }

  public setAmbient(enabled: boolean, vol = this.ambientVolume): void {
    this.ambientEnabled = enabled;
    this.ambientVolume = Math.max(0, Math.min(1, vol));
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain) return;

    if (enabled && !this.ambientSource) {
      this.startAmbientRain(ctx);
    }

    const target = enabled ? this.ambientVolume * 0.28 : 0;
    this.ambientGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private startAmbientRain(ctx: AudioContext): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1150;

    src.connect(filter);
    if (this.ambientGain) {
      filter.connect(this.ambientGain);
    }
    src.start();
    this.ambientSource = src;
  }

  private playCrunchNoise(ctx: AudioContext, delaySec: number, freqHz: number, gainPeak: number): void {
    if (!this.sfxGain) return;
    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqHz, now);
    filter.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5, 0.09);
  }

  public playCollect(material: MaterialSound): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;

    const now = ctx.currentTime;
    if (this.eatBuffer && now - this.lastEatClipAt > 0.22) {
      this.lastEatClipAt = now;
      this.playBufferClip(ctx, this.eatBuffer, 0.72);
    }
    if (now - this.lastCollectAt > 1.35) {
      this.noteIndex = 0;
    } else {
      this.noteIndex = (this.noteIndex + 1) % PENTATONIC_HZ.length;
    }
    this.lastCollectAt = now;

    const baseFreq = PENTATONIC_HZ[this.noteIndex];

    if (material === 'soft') {
      // Juicy ASMR "nom / gulp" + soft bloop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 0.55, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.09);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (material === 'wood') {
      // Crispy ASMR samosa/jalebi/dosa double-crunch + warm marimba tap
      this.playCrunchNoise(ctx, 0, 2100, 0.75);
      this.playCrunchNoise(ctx, 0.055, 2600, 0.55);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 0.72, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + 0.1);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
    } else {
      // Ceramic / crystal: delicate chime + gentle munch
      this.playCrunchNoise(ctx, 0.02, 1600, 0.35);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.sfxGain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.44);
      osc2.stop(now + 0.44);
    }
  }

  public playBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGameOverMeme(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    if (this.gameOverBuffer) {
      this.playBufferClip(ctx, this.gameOverBuffer, 0.92);
      return;
    }
    this.playHurt();
  }

  public playHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    if (this.hurtBuffer) {
      this.playBufferClip(ctx, this.hurtBuffer, 0.9);
      return;
    }
    const now = ctx.currentTime;
    // Iconic comical TMKOC-style low tuba/trombone "wah-wah-wah" descent
    const notes = [
      { freq: 233.08, drop: 207.65, start: 0, dur: 0.16 },
      { freq: 207.65, drop: 185.0, start: 0.17, dur: 0.16 },
      { freq: 185.0, drop: 123.47, start: 0.34, dur: 0.34 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t0 = now + n.start;
      osc.frequency.setValueAtTime(n.freq, t0);
      osc.frequency.exponentialRampToValueAtTime(n.drop, t0 + n.dur);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  }

  public playLevelUp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.65);
      osc.connect(gain);
      if (this.sfxGain) gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.68);
    });
  }

  public playBoardClear(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.sfxVolume <= 0.01) return;
    const now = ctx.currentTime;
    const arpeggio = [523.25, 659.25, 783.99, 1046.5];
    arpeggio.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.15, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.9);
      osc.connect(gain);
      if (this.sfxGain) gain.connect(this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + 0.95);
    });
  }
}

export const asmrEngine = new AsmrAudioEngine();

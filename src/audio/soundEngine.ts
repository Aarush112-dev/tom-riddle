import { EnvironmentPresetId, SoundSettings } from '../types/diary';

class DiarySoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private musicTimer: number | null = null;
  private settings: SoundSettings = {
    masterMuted: true,
    masterVolume: 0.6,
    ambientVolume: 0.5,
    writingVolume: 0.65,
    effectsVolume: 0.6,
    musicVolume: 0.32,
  };
  private currentEnv: EnvironmentPresetId = 'candlelit-study';
  private lastScratchAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.settings.masterMuted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.settings.ambientVolume * 0.22;
      this.ambientGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.musicVolume * 0.16;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public updateSettings(next: SoundSettings, env?: EnvironmentPresetId) {
    this.settings = next;
    if (env) this.currentEnv = env;

    if (next.masterMuted) {
      this.stopLoops();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.ambientGain || !this.musicGain) return;

    this.masterGain.gain.setTargetAtTime(next.masterVolume, ctx.currentTime, 0.08);
    this.ambientGain.gain.setTargetAtTime(next.ambientVolume * 0.22, ctx.currentTime, 0.12);
    this.musicGain.gain.setTargetAtTime(next.musicVolume * 0.16, ctx.currentTime, 0.12);

    if (!this.ambientSource && next.ambientVolume > 0.02) {
      this.startAmbientLoop();
    }
    if (!this.musicTimer && next.musicVolume > 0.02) {
      this.startMusicLoop();
    } else if (this.musicTimer && next.musicVolume <= 0.02) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.5;
    }
    return buffer;
  }

  private startAmbientLoop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain || this.ambientSource) return;

    const source = ctx.createBufferSource();
    source.buffer = this.createNoiseBuffer(ctx, 4);
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      this.currentEnv === 'slytherin-common-room'
        ? 180
        : this.currentEnv === 'hogwarts-library'
          ? 340
          : 260;
    filter.Q.value = 1.4;

    source.connect(filter);
    filter.connect(this.ambientGain);
    source.start();
    this.ambientSource = source;
  }

  private startMusicLoop() {
    if (this.musicTimer) return;
    // Sparse nocturnal minor harmonic notes (D minor / Dorian)
    const notes = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 329.63, 261.63];
    let step = 0;
    const playNote = () => {
      if (this.settings.masterMuted || this.settings.musicVolume <= 0.02) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.musicGain) return;

      const freq = notes[step % notes.length];
      step++;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.35, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 2.9);
    };

    playNote();
    this.musicTimer = window.setInterval(playNote, 3200);
  }

  private stopLoops() {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // ignore
      }
      this.ambientSource.disconnect();
      this.ambientSource = null;
    }
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playDiaryOpen() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.8);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.25);
    filter.frequency.exponentialRampToValueAtTime(140, now + 0.75);

    const gain = ctx.createGain();
    const vol = this.settings.effectsVolume * 0.42;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.78);
  }

  public playPageTurn() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(850, now + 0.38);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    const vol = this.settings.effectsVolume * 0.34;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.42);
  }

  public playQuillScratch() {
    if (this.settings.masterMuted || this.settings.writingVolume <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - this.lastScratchAt < 55) return;
    this.lastScratchAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createBufferSource();
    osc.buffer = this.createNoiseBuffer(ctx, 0.08);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600 + Math.random() * 900;
    filter.Q.value = 3.5;

    const gain = ctx.createGain();
    const vol = this.settings.writingVolume * 0.16;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playInkShimmer() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    [440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      const gain = ctx.createGain();
      const vol = this.settings.effectsVolume * 0.08;
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(vol, now + idx * 0.08 + 0.15);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.4);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 1.5);
    });
  }

  public playCeremonyChime() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    // Warm rising Lydian/harmonic arpeggio for House & Wand awakening
    [293.66, 440.0, 554.37, 659.25, 880.0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      const gain = ctx.createGain();
      const vol = this.settings.effectsVolume * (0.09 - idx * 0.01);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.02, vol), now + idx * 0.09 + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.9);

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 2.0);
    });
  }

  public playBanquetApplause() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    // Layered filtered applause bursts simulating a cheering Great Hall table
    for (let i = 0; i < 16; i++) {
      const offset = (i * 0.11) + (Math.random() * 0.05);
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.14);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950 + Math.random() * 1100;
      filter.Q.value = 1.2;

      const gain = ctx.createGain();
      const vol = this.settings.effectsVolume * (0.14 + Math.random() * 0.08);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(vol, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now + offset);
      src.stop(now + offset + 0.13);
    }
  }

  public playDormEntrance() {
    if (this.settings.masterMuted || this.settings.effectsVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 1.1);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.45);
    filter.frequency.exponentialRampToValueAtTime(160, now + 1.0);

    const gain = ctx.createGain();
    const vol = this.settings.effectsVolume * 0.3;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.08);
  }

  public dispose() {
    this.stopLoops();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundEngine = new DiarySoundEngine();

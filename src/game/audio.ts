import { ElementType, FusionId, Rarity } from "./types";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;
  private lastBonkTime = 0;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== "running") return null;
    return this.ctx;
  }

  public playSpell(el: ElementType): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (el === "fire") {
      this.playNoise(ctx, now, 0.22, 650, 180, 0.22, "bandpass");
      this.playTone(ctx, now, 0.18, "sawtooth", 210, 68, 0.16);
    } else if (el === "lightning") {
      this.playTone(ctx, now, 0.14, "sawtooth", 920, 260, 0.14);
      this.playTone(ctx, now + 0.03, 0.1, "square", 1450, 420, 0.09);
      this.playNoise(ctx, now, 0.12, 3200, 1200, 0.14, "highpass");
    } else {
      this.playTone(ctx, now, 0.2, "triangle", 1180, 1760, 0.14);
      this.playTone(ctx, now + 0.02, 0.16, "sine", 780, 1240, 0.1);
      this.playNoise(ctx, now, 0.14, 4200, 2400, 0.08, "highpass");
    }
  }

  public playFusion(fusion: FusionId): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (fusion === "plasma_storm") {
      this.playNoise(ctx, now, 0.55, 1800, 140, 0.34, "bandpass");
      this.playTone(ctx, now, 0.45, "sawtooth", 160, 42, 0.28);
      this.playTone(ctx, now + 0.04, 0.3, "square", 1100, 240, 0.16);
      this.playTone(ctx, now + 0.12, 0.26, "sawtooth", 760, 190, 0.14);
    } else if (fusion === "thermal_shatter") {
      this.playTone(ctx, now, 0.16, "triangle", 1400, 2200, 0.18);
      this.playNoise(ctx, now + 0.09, 0.5, 2200, 120, 0.34, "lowpass");
      this.playTone(ctx, now + 0.1, 0.42, "sawtooth", 180, 38, 0.3);
    } else {
      this.playTone(ctx, now, 0.5, "triangle", 520, 240, 0.22);
      this.playTone(ctx, now + 0.04, 0.42, "sawtooth", 880, 310, 0.16);
      this.playNoise(ctx, now, 0.45, 2800, 900, 0.2, "bandpass");
    }
  }

  public playBonk(intensity = 1): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBonkTime < 0.06) return;
    this.lastBonkTime = now;
    const pitch = 290 + Math.random() * 140;
    const vol = Math.min(0.24, 0.13 * intensity);
    // Comical hollow bonk + subtle boing drop
    this.playTone(ctx, now, 0.11, "triangle", pitch, pitch * 0.42, vol);
    this.playTone(ctx, now + 0.015, 0.09, "sine", pitch * 1.45, pitch * 0.72, vol * 0.65);
  }

  public playThud(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBonkTime < 0.05) return;
    this.lastBonkTime = now;
    this.playTone(ctx, now, 0.12, "sine", 165, 55, 0.22);
    this.playNoise(ctx, now, 0.08, 420, 140, 0.14, "lowpass");
  }

  public playYeet(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 0.2, "sine", 240, 720, 0.14);
    this.playNoise(ctx, now, 0.16, 800, 2400, 0.1, "bandpass");
  }

  public playBuddyPop(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 0.14, "triangle", 320, 680, 0.15);
  }

  public playHit(crit = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, crit ? 0.14 : 0.08, "triangle", crit ? 520 : 280, 85, crit ? 0.18 : 0.1);
    if (crit) {
      this.playTone(ctx, now + 0.02, 0.12, "sine", 980, 1320, 0.12);
    }
  }

  public playDodge(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playNoise(ctx, now, 0.16, 1200, 320, 0.18, "bandpass");
    this.playTone(ctx, now, 0.13, "sine", 340, 160, 0.12);
  }

  public playPlayerHurt(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 0.2, "sawtooth", 150, 52, 0.22);
    this.playNoise(ctx, now, 0.15, 500, 150, 0.16, "lowpass");
  }

  public playLootDrop(rarity: Rarity): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (rarity === "legendary") {
      this.playTone(ctx, now, 0.3, "triangle", 523.25, 523.25, 0.22);
      this.playTone(ctx, now + 0.1, 0.34, "triangle", 659.25, 659.25, 0.24);
      this.playTone(ctx, now + 0.2, 0.55, "sine", 1046.5, 1046.5, 0.28);
    } else if (rarity === "rare") {
      this.playTone(ctx, now, 0.22, "triangle", 587.33, 587.33, 0.18);
      this.playTone(ctx, now + 0.08, 0.28, "sine", 880, 880, 0.2);
    } else {
      this.playTone(ctx, now, 0.16, "sine", 660, 740, 0.12);
    }
  }

  public playBossSpawn(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 0.75, "sawtooth", 110, 48, 0.28);
    this.playTone(ctx, now + 0.08, 0.65, "triangle", 165, 72, 0.2);
    this.playNoise(ctx, now, 0.6, 400, 110, 0.22, "lowpass");
  }

  public playVictory(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(ctx, now + idx * 0.1, 0.38, "triangle", n, n, 0.2);
    });
  }

  public playEquip(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.playTone(ctx, now, 0.1, "triangle", 440, 660, 0.14);
  }

  private playTone(
    ctx: AudioContext,
    start: number,
    duration: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    volume: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
    }
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    start: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    volume: number,
    filterType: BiquadFilterType
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(start);
    src.stop(start + duration + 0.02);
  }
}

export const sound = new SoundEngine();

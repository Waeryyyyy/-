/**
 * 基于 Web Audio API 的 8-bit 复古合成音效引擎（零外部音频依赖，带异常安全保护）
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 1;
  private lastPlayTimes = new Map<string, number>();

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
  }

  public getVolume(): number {
    return this.volume;
  }

  private canPlay(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.lastPlayTimes.get(key) ?? 0;
    if (now - last < minIntervalMs) return false;
    this.lastPlayTimes.set(key, now);
    return true;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const safeStart = Math.max(20, freqStart);
      const safeEnd = Math.max(20, freqEnd);
      osc.type = type;
      osc.frequency.setValueAtTime(safeStart, now);
      if (safeEnd !== safeStart) {
        osc.frequency.exponentialRampToValueAtTime(safeEnd, now + duration);
      }

      const effectiveVol = volume * this.volume;
      if (effectiveVol <= 0.0005) return;
      gain.gain.setValueAtTime(Math.max(0.001, effectiveVol), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // 忽略高频并发下的音频节点异常
    }
  }

  public playHit(): void {
    if (!this.canPlay('hit', 45)) return;
    this.playTone(220, 90, 0.06, 'square', 0.05);
  }

  public playShoot(): void {
    if (!this.canPlay('shoot', 70)) return;
    this.playTone(540, 260, 0.07, 'triangle', 0.05);
  }

  public playLightning(): void {
    if (!this.canPlay('lightning', 120)) return;
    this.playTone(880, 140, 0.18, 'sawtooth', 0.07);
  }

  public playNova(): void {
    if (!this.canPlay('nova', 160)) return;
    this.playTone(180, 55, 0.24, 'sawtooth', 0.09);
  }

  public playGem(): void {
    if (!this.canPlay('gem', 40)) return;
    const pitch = 680 + Math.random() * 180;
    this.playTone(pitch, pitch * 1.28, 0.07, 'sine', 0.06);
  }

  public playPlayerHurt(): void {
    if (!this.canPlay('hurt', 180)) return;
    this.playTone(160, 60, 0.2, 'sawtooth', 0.12);
  }

  public playLevelUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = ctx.currentTime + idx * 0.07;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.08, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.14);
      });
    } catch {
      // 忽略音频异常
    }
  }

  public playChest(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const start = ctx.currentTime + idx * 0.06;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.1, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.18);
      });
    } catch {
      // 忽略音频异常
    }
  }
}

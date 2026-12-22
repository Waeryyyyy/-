/**
 * 复古 16-bit Web Audio 音效与氛围音引擎（零外部音频依赖）
 * 架构：SFX / UI / Ambience 分总线 -> MasterGain (dB 平方曲线) -> DynamicsCompressor 防削波 -> 输出
 */
export type AudioScene = 'lobby' | 'dungeon' | 'boss' | 'paused' | 'cat_den';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // 末日古教团低频环境氛围音节点
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private currentScene: AudioScene = 'lobby';

  private muted = false;
  private volume = 1;
  private lastPlayTimes = new Map<string, number>();

  /** 平方曲线映射 0..1 滑块至线性增益（更符合人耳对分贝的感知） */
  private computeMasterGainValue(): number {
    if (this.muted) return 0;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.volume) ? this.volume : 1));
    return clamped * clamped;
  }

  private ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.setupBusGraph(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * 搭建音频混音总线与防爆音压限器
   */
  private setupBusGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.14, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.computeMasterGainValue(), ctx.currentTime);

    const sfx = ctx.createGain();
    sfx.gain.setValueAtTime(0.95, ctx.currentTime);

    const ui = ctx.createGain();
    ui.gain.setValueAtTime(0.75, ctx.currentTime);

    const ambience = ctx.createGain();
    ambience.gain.setValueAtTime(0.04, ctx.currentTime);

    sfx.connect(master);
    ui.connect(master);
    ambience.connect(master);
    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.compressor = compressor;
    this.masterGain = master;
    this.sfxGain = sfx;
    this.uiGain = ui;
    this.ambienceGain = ambience;

    // 预生成 1 秒白噪声缓冲供打击/爆炸/碎裂/挥砍复用
    const sampleCount = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    this.startAmbienceDrone(ctx);
  }

  /**
   * 低频暗黑无人机氛围层（随营地/地牢/Boss 切换柔和改变频率与亮度）
   */
  private startAmbienceDrone(ctx: AudioContext): void {
    if (!this.ambienceGain || this.droneOscA) return;
    try {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, ctx.currentTime);
      filter.Q.setValueAtTime(1.8, ctx.currentTime);

      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(55, ctx.currentTime); // A1

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(82.41, ctx.currentTime); // E2 五度微失谐

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(this.ambienceGain);

      oscA.start();
      oscB.start();

      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.droneFilter = filter;
      this.applySceneAmbience(this.currentScene);
    } catch {
      // 忽略旧浏览器音频节点限制
    }
  }

  private applySceneAmbience(scene: AudioScene): void {
    if (!this.ctx || !this.ambienceGain || !this.droneFilter || !this.droneOscA || !this.droneOscB) return;
    const now = this.ctx.currentTime;
    const t = now + 0.35;
    if (scene === 'boss') {
      this.droneOscA.frequency.linearRampToValueAtTime(49.0, t); // G1 压迫感
      this.droneOscB.frequency.linearRampToValueAtTime(73.42, t); // D2
      this.droneFilter.frequency.linearRampToValueAtTime(240, t);
      this.ambienceGain.gain.linearRampToValueAtTime(0.065, t);
    } else if (scene === 'dungeon') {
      this.droneOscA.frequency.linearRampToValueAtTime(55.0, t);
      this.droneOscB.frequency.linearRampToValueAtTime(82.41, t);
      this.droneFilter.frequency.linearRampToValueAtTime(175, t);
      this.ambienceGain.gain.linearRampToValueAtTime(0.042, t);
    } else if (scene === 'cat_den') {
      // 幻梦猫窝：温柔大调暖音（八音盒般的轻柔呼噜感）
      this.droneOscA.frequency.linearRampToValueAtTime(130.81, t); // C3
      this.droneOscB.frequency.linearRampToValueAtTime(196.0, t); // G3
      this.droneFilter.frequency.linearRampToValueAtTime(340, t);
      this.ambienceGain.gain.linearRampToValueAtTime(0.032, t);
    } else if (scene === 'paused') {
      this.droneFilter.frequency.linearRampToValueAtTime(100, t);
      this.ambienceGain.gain.linearRampToValueAtTime(0.015, t);
    } else {
      // 营地温暖克制
      this.droneOscA.frequency.linearRampToValueAtTime(65.41, t); // C2
      this.droneOscB.frequency.linearRampToValueAtTime(98.0, t); // G2
      this.droneFilter.frequency.linearRampToValueAtTime(135, t);
      this.ambienceGain.gain.linearRampToValueAtTime(0.028, t);
    }
  }

  public setScene(scene: AudioScene): void {
    if (this.currentScene === scene) return;
    this.currentScene = scene;
    this.applySceneAmbience(scene);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGainValue(), this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGainValue(), this.ctx.currentTime, 0.02);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  /** 轻微降低环境音（如升级/Boss 大爆炸时突出瞬态冲击） */
  public duckAmbience(durationSec = 0.25): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const target = this.currentScene === 'boss' ? 0.065 : this.currentScene === 'dungeon' ? 0.042 : 0.028;
    this.ambienceGain.gain.cancelScheduledValues(now);
    this.ambienceGain.gain.setValueAtTime(this.ambienceGain.gain.value, now);
    this.ambienceGain.gain.linearRampToValueAtTime(0.008, now + 0.02);
    this.ambienceGain.gain.linearRampToValueAtTime(target, now + durationSec);
  }

  private canPlay(key: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.lastPlayTimes.get(key) ?? 0;
    if (now - last < minIntervalMs) return false;
    this.lastPlayTimes.set(key, now);
    return true;
  }

  private randJitter(spread = 0.08): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    bus: 'sfx' | 'ui' = 'sfx',
    delaySec = 0
  ): void {
    if (this.muted || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = bus === 'ui' ? this.uiGain : this.sfxGain;
    if (!dest) return;

    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const safeStart = Math.max(20, freqStart);
      const safeEnd = Math.max(20, freqEnd);
      osc.type = type;
      osc.frequency.setValueAtTime(safeStart, start);
      if (safeEnd !== safeStart) {
        osc.frequency.exponentialRampToValueAtTime(safeEnd, start + duration);
      }

      const safeVol = Math.max(0.001, volume);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(safeVol, start + Math.min(0.008, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(dest);

      osc.start(start);
      osc.stop(start + duration + 0.01);
    } catch {
      // 忽略高频并发下的音频节点异常
    }
  }

  /**
   * 播放滤波噪声瞬态（让受击、挥砍、爆炸、木箱碎裂具备真实质地）
   */
  private playNoise(
    duration: number,
    filterFreqStart: number,
    filterFreqEnd: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
    q = 1.6,
    delaySec = 0
  ): void {
    if (this.muted || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.sfxGain) return;

    try {
      const start = ctx.currentTime + delaySec;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(60, filterFreqStart), start);
      if (filterFreqEnd !== filterFreqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterFreqEnd), start + duration);
      }
      filter.Q.setValueAtTime(q, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.001, volume), start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      src.start(start, Math.random() * 0.5, duration + 0.02);
      src.stop(start + duration + 0.02);
    } catch {
      // 忽略噪声节点异常
    }
  }

  public playHit(): void {
    if (!this.canPlay('hit', 42)) return;
    const j = this.randJitter(0.12);
    this.playTone(215 * j, 82 * j, 0.055, 'square', 0.055);
    this.playNoise(0.045, 1600 * j, 620, 0.06, 'bandpass', 1.8);
  }

  public playCrit(): void {
    if (!this.canPlay('crit', 55)) return;
    const j = this.randJitter(0.09);
    this.playTone(340 * j, 120 * j, 0.085, 'sawtooth', 0.075);
    this.playTone(880 * j, 1320 * j, 0.07, 'triangle', 0.055, 'sfx', 0.012);
    this.playNoise(0.065, 2400 * j, 750, 0.095, 'highpass', 1.2);
  }

  public playKill(isBoss = false): void {
    if (!this.canPlay(isBoss ? 'kill_boss' : 'kill', isBoss ? 80 : 45)) return;
    const j = this.randJitter(0.1);
    if (isBoss) {
      this.duckAmbience(0.65);
      this.playTone(130, 34, 0.48, 'sawtooth', 0.16);
      this.playNoise(0.42, 950, 140, 0.2, 'lowpass', 1.4);
      this.playTone(440, 880, 0.26, 'triangle', 0.09, 'sfx', 0.08);
      this.playTone(659.25, 1318.5, 0.34, 'triangle', 0.08, 'sfx', 0.18);
    } else {
      this.playTone(185 * j, 58 * j, 0.11, 'triangle', 0.085);
      this.playNoise(0.08, 1200 * j, 280, 0.09, 'lowpass', 1.5);
    }
  }

  public playShoot(): void {
    if (!this.canPlay('shoot', 68)) return;
    const j = this.randJitter(0.1);
    this.playTone(540 * j, 245 * j, 0.068, 'triangle', 0.05);
    this.playNoise(0.032, 2200 * j, 1100, 0.032, 'highpass', 1.0);
  }

  public playDash(): void {
    if (!this.canPlay('dash', 100)) return;
    this.playNoise(0.12, 1600, 420, 0.08, 'bandpass', 1.4);
    this.playTone(280, 140, 0.09, 'sine', 0.045);
  }

  public playCrateBreak(): void {
    if (!this.canPlay('crate', 60)) return;
    const j = this.randJitter(0.14);
    this.playNoise(0.1, 1300 * j, 340, 0.11, 'bandpass', 1.1);
    this.playTone(160 * j, 65, 0.08, 'square', 0.05);
  }

  public playLightning(): void {
    if (!this.canPlay('lightning', 110)) return;
    const j = this.randJitter(0.08);
    this.playTone(880 * j, 140 * j, 0.18, 'sawtooth', 0.065);
    this.playNoise(0.15, 3200, 680, 0.075, 'bandpass', 2.2);
  }

  public playNova(): void {
    if (!this.canPlay('nova', 140)) return;
    this.duckAmbience(0.28);
    this.playTone(175, 48, 0.28, 'sawtooth', 0.1);
    this.playNoise(0.22, 1100, 180, 0.14, 'lowpass', 1.3);
  }

  public playGem(): void {
    if (!this.canPlay('gem', 40)) return;
    const pitch = 680 + Math.random() * 190;
    this.playTone(pitch, pitch * 1.28, 0.075, 'sine', 0.06, 'ui');
  }

  public playCoin(): void {
    if (!this.canPlay('coin', 45)) return;
    const j = this.randJitter(0.06);
    this.playTone(987.77 * j, 1318.5 * j, 0.09, 'square', 0.045, 'ui');
  }

  public playUiClick(): void {
    if (!this.canPlay('ui_click', 40)) return;
    this.playTone(420, 560, 0.04, 'triangle', 0.04, 'ui');
  }

  public playPortal(): void {
    if (!this.canPlay('portal', 200)) return;
    this.playTone(220, 660, 0.28, 'sine', 0.075, 'ui');
    this.playTone(330, 990, 0.32, 'triangle', 0.05, 'ui', 0.06);
  }

  public playPlayerHurt(): void {
    if (!this.canPlay('hurt', 160)) return;
    this.duckAmbience(0.26);
    this.playTone(165, 52, 0.22, 'sawtooth', 0.125);
    this.playNoise(0.14, 900, 220, 0.14, 'lowpass', 1.4);
  }

  public playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    this.duckAmbience(0.35);
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, 0.15, 'square', 0.068, 'ui', idx * 0.07);
    });
  }

  public playChest(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.02, 0.18, 'triangle', 0.09, 'ui', idx * 0.06);
    });
  }

  /** 供调试或自动测试读取当前输出总线状态 */
  public getAudioStatus(): { initialized: boolean; state: string; hasCompressor: boolean; scene: AudioScene } {
    return {
      initialized: this.ctx !== null,
      state: this.ctx ? this.ctx.state : 'uninitialized',
      hasCompressor: this.compressor !== null,
      scene: this.currentScene
    };
  }
}

/**
 * 程序化复古 16-bit 音效与自适应配乐引擎 V2（零外部音频依赖）
 *
 * 混音架构：
 *   SFX (Dry + 18% ReverbSend) ─┐
 *   UI  (Dry + 22% ReverbSend) ─┼─► MasterGain (平方 dB 曲线) ─► DynamicsCompressor (-14dB) ─► 输出
 *   BGM (Dry + 32% ReverbSend) ─┤     (经 BGM 低通滤波，暂停/弹窗时柔和压暗)
 *   ReverbSend ─► ConvolverNode (1.45s 立体声石窟脉冲响应) ─► ReverbReturn ─► MasterGain
 */
export type AudioScene = 'lobby' | 'dungeon' | 'boss' | 'paused' | 'cat_den';
export type ShootSoundStyle = 'sword_wave' | 'ranger_arrow' | 'arcane_tear' | 'enemy';

interface SeqPattern {
  bpm: number;
  melody: number[]; // MIDI 音高，0 为休止
  bass: number[]; // MIDI 音高，0 为休止
  kick?: number[]; // 1 触发底鼓
  hat?: number[]; // 1 触发轻踩镲
  leadType: OscillatorType;
  leadGain: number;
  leadDecay: number;
  bassGain: number;
  filterCutoff: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 四套不同情绪与节拍的程序化 16 步复古芯片配乐
const BGM_PATTERNS: Record<Exclude<AudioScene, 'paused'>, SeqPattern> = {
  // 星烬营地：温暖孤寂的末日篝火鲁特琴分解和弦 (Am - F - C - G)
  lobby: {
    bpm: 78,
    melody: [69, 0, 72, 76, 65, 0, 69, 72, 60, 0, 64, 67, 67, 0, 71, 74],
    bass: [45, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0],
    leadType: 'triangle',
    leadGain: 0.048,
    leadDecay: 0.42,
    bassGain: 0.042,
    filterCutoff: 1100
  },
  // 冷板岩地牢：阴郁推进感的复古石窟探险律动 (Dm)
  dungeon: {
    bpm: 102,
    melody: [62, 0, 65, 0, 69, 0, 67, 65, 64, 0, 62, 0, 57, 0, 60, 62],
    bass: [38, 0, 38, 0, 41, 0, 41, 0, 43, 0, 43, 0, 36, 0, 38, 0],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    leadType: 'triangle',
    leadGain: 0.036,
    leadDecay: 0.24,
    bassGain: 0.055,
    filterCutoff: 950
  },
  // 关底 Boss 战：134 BPM 紧迫暗黑脉冲 (Am 疾走)
  boss: {
    bpm: 134,
    melody: [57, 0, 64, 65, 64, 60, 59, 0, 57, 0, 67, 65, 64, 62, 60, 59],
    bass: [33, 33, 0, 33, 33, 33, 0, 36, 35, 35, 0, 35, 38, 38, 36, 35],
    kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    leadType: 'sawtooth',
    leadGain: 0.026,
    leadDecay: 0.14,
    bassGain: 0.068,
    filterCutoff: 1380
  },
  // 粉色棉花糖猫猫房：软萌治愈的 F 大调八音盒五声摇篮曲
  cat_den: {
    bpm: 92,
    melody: [77, 0, 81, 84, 81, 0, 79, 0, 77, 0, 74, 77, 79, 0, 81, 0],
    bass: [53, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0, 52, 0, 0, 0],
    leadType: 'sine',
    leadGain: 0.052,
    leadDecay: 0.52,
    bassGain: 0.032,
    filterCutoff: 2200
  }
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private reverbInput: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private seqTimer: number | null = null;
  private seqStep = 0;
  private currentScene: AudioScene = 'lobby';
  private activeMusicScene: Exclude<AudioScene, 'paused'> = 'lobby';

  // 连拾经验宝石音阶递增状态
  private gemCombo = 0;
  private lastGemAt = 0;

  private muted = false;
  private musicMuted = false;
  private volume = 1;
  private lastPlayTimes = new Map<string, number>();

  /** 平方曲线映射 0..1 滑块至线性增益（贴合人耳对分贝的感知） */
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
   * 数学合成立体声石窟混响脉冲响应（1.45s 自然指数衰减，零外部音频文件）
   */
  private createReverbImpulse(ctx: AudioContext, durationSec = 1.45, decay = 2.9): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.52;
      }
    }
    return buffer;
  }

  private setupBusGraph(ctx: AudioContext): void {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(16, ctx.currentTime);
    compressor.ratio.setValueAtTime(5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.16, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.computeMasterGainValue(), ctx.currentTime);

    // 立体声混响发送/返回总线
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(1, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createReverbImpulse(ctx, 1.45, 2.9);
    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.setValueAtTime(2800, ctx.currentTime);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.32, ctx.currentTime);

    reverbInput.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(reverbReturn);
    reverbReturn.connect(master);

    const sfx = ctx.createGain();
    sfx.gain.setValueAtTime(0.95, ctx.currentTime);
    const sfxSend = ctx.createGain();
    sfxSend.gain.setValueAtTime(0.18, ctx.currentTime);
    sfx.connect(master);
    sfx.connect(sfxSend);
    sfxSend.connect(reverbInput);

    const ui = ctx.createGain();
    ui.gain.setValueAtTime(0.8, ctx.currentTime);
    const uiSend = ctx.createGain();
    uiSend.gain.setValueAtTime(0.26, ctx.currentTime);
    ui.connect(master);
    ui.connect(uiSend);
    uiSend.connect(reverbInput);

    const bgmFilter = ctx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.setValueAtTime(1100, ctx.currentTime);
    bgmFilter.Q.setValueAtTime(0.8, ctx.currentTime);

    const bgm = ctx.createGain();
    bgm.gain.setValueAtTime(this.musicMuted ? 0 : 0.72, ctx.currentTime);
    const bgmSend = ctx.createGain();
    bgmSend.gain.setValueAtTime(0.36, ctx.currentTime);
    bgmFilter.connect(bgm);
    bgm.connect(master);
    bgm.connect(bgmSend);
    bgmSend.connect(reverbInput);

    master.connect(compressor);
    compressor.connect(ctx.destination);

    this.compressor = compressor;
    this.masterGain = master;
    this.sfxGain = sfx;
    this.uiGain = ui;
    this.bgmGain = bgm;
    this.bgmFilter = bgmFilter;
    this.reverbInput = reverbInput;

    // 预生成 1 秒白噪声缓冲供分层 Foley / 鼓点 / 打击复用
    const sampleCount = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    this.startSequencer();
  }

  /**
   * 驱动四场景自适应复古芯片配乐（随场景即时切换旋律、节拍与滤波亮度）
   */
  private startSequencer(): void {
    if (this.seqTimer !== null) return;
    const scheduleNext = () => {
      const pattern = BGM_PATTERNS[this.activeMusicScene];
      const stepMs = (60 / pattern.bpm / 2) * 1000; // 八分音符步进

      if (this.ctx && this.ctx.state === 'running' && !this.muted && !this.musicMuted && this.volume > 0.01) {
        this.playBgmStep(this.ctx, pattern, this.seqStep);
        this.seqStep = (this.seqStep + 1) % pattern.melody.length;
      }

      this.seqTimer = window.setTimeout(scheduleNext, Math.max(90, stepMs));
    };
    scheduleNext();
  }

  private playBgmStep(ctx: AudioContext, pat: SeqPattern, step: number): void {
    if (!this.bgmFilter) return;
    const now = ctx.currentTime;
    const isPaused = this.currentScene === 'paused';
    const levelScale = isPaused ? 0.35 : 1;

    // 1. 主旋律拨弦/八音盒
    const mNote = pat.melody[step];
    if (mNote > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = pat.leadType;
      const freq = midiToFreq(mNote);
      osc.frequency.setValueAtTime(freq, now);
      // 柔和的拨弦/八音盒起音与自然衰减
      const peak = pat.leadGain * levelScale;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + pat.leadDecay);
      osc.connect(gain);
      gain.connect(this.bgmFilter);
      osc.start(now);
      osc.stop(now + pat.leadDecay + 0.02);

      // 猫猫房八音盒额外叠加高八度晶莹泛音
      if (this.activeMusicScene === 'cat_den') {
        const bell = ctx.createOscillator();
        const bGain = ctx.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq * 2, now);
        bGain.gain.setValueAtTime(0.0005, now);
        bGain.gain.linearRampToValueAtTime(peak * 0.28, now + 0.006);
        bGain.gain.exponentialRampToValueAtTime(0.0005, now + pat.leadDecay * 0.72);
        bell.connect(bGain);
        bGain.connect(this.bgmFilter);
        bell.start(now);
        bell.stop(now + pat.leadDecay);
      }
    }

    // 2. 低音行走线
    const bNote = pat.bass[step];
    if (bNote > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.activeMusicScene === 'boss' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(bNote), now);
      const peak = pat.bassGain * levelScale;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + (this.activeMusicScene === 'boss' ? 0.16 : 0.38));
      osc.connect(gain);
      gain.connect(this.bgmFilter);
      osc.start(now);
      osc.stop(now + 0.42);
    }

    // 3. 地牢/Boss 轻微节奏打击乐
    if (!isPaused && pat.kick?.[step]) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(118, now);
      kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      kGain.gain.setValueAtTime(this.activeMusicScene === 'boss' ? 0.09 : 0.055, now);
      kGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      kick.connect(kGain);
      kGain.connect(this.bgmFilter);
      kick.start(now);
      kick.stop(now + 0.14);
    }
    if (!isPaused && pat.hat?.[step] && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6200, now);
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(this.activeMusicScene === 'boss' ? 0.016 : 0.01, now);
      hGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.04);
      src.connect(hp);
      hp.connect(hGain);
      hGain.connect(this.bgmFilter);
      src.start(now, Math.random() * 0.4, 0.05);
      src.stop(now + 0.05);
    }
  }

  public setScene(scene: AudioScene): void {
    if (this.currentScene === scene) return;
    this.currentScene = scene;
    if (scene !== 'paused') {
      this.activeMusicScene = scene;
      this.seqStep = 0;
    }
    if (this.ctx && this.bgmFilter) {
      const targetCutoff = scene === 'paused' ? 360 : BGM_PATTERNS[this.activeMusicScene].filterCutoff;
      this.bgmFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.18);
    }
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

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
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

  /** 大事件瞬间压低配乐突出冲击感（Sidechain-like Ducking） */
  public duckAmbience(durationSec = 0.28): void {
    if (!this.ctx || !this.bgmGain || this.musicMuted) return;
    const now = this.ctx.currentTime;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    this.bgmGain.gain.linearRampToValueAtTime(0.72, now + durationSec);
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
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), start);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
      }
      const safeVol = Math.max(0.001, volume);
      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(safeVol, start + Math.min(0.008, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // 忽略高频并发音频节点异常
    }
  }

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
      gain.gain.exponentialRampToValueAtTime(0.0008, start + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      src.start(start, Math.random() * 0.5, duration + 0.02);
      src.stop(start + duration + 0.02);
    } catch {
      // 忽略噪声节点异常
    }
  }

  /** 分层受击反馈：低频胸腔冲量 + 带通脆裂瞬态 */
  public playHit(): void {
    if (!this.canPlay('hit', 42)) return;
    const j = this.randJitter(0.11);
    this.playTone(148 * j, 48, 0.075, 'triangle', 0.11);
    this.playNoise(0.055, 1900 * j, 580, 0.075, 'bandpass', 2.0);
  }

  /** 暴击：厚重冲量 + 清脆双金属泛音叮鸣 */
  public playCrit(): void {
    if (!this.canPlay('crit', 55)) return;
    const j = this.randJitter(0.08);
    this.playTone(170 * j, 52, 0.11, 'sawtooth', 0.11);
    this.playTone(987 * j, 1480 * j, 0.095, 'triangle', 0.07, 'sfx', 0.01);
    this.playNoise(0.075, 2800 * j, 920, 0.105, 'highpass', 1.3);
  }

  /** 击杀：普通怪闷爆碎裂；精英/Boss 低音重锤 + 古铜管钟和弦 */
  public playKill(isBoss = false): void {
    if (!this.canPlay(isBoss ? 'kill_boss' : 'kill', isBoss ? 80 : 45)) return;
    const j = this.randJitter(0.1);
    if (isBoss) {
      this.duckAmbience(0.85);
      this.playTone(110, 30, 0.6, 'sawtooth', 0.18);
      this.playNoise(0.5, 1000, 130, 0.22, 'lowpass', 1.2);
      // 荣耀钟琴尾韵 (A4 - C#5 - E5 - A5)
      [440, 554.37, 659.25, 880].forEach((f, idx) => {
        this.playTone(f, f * 1.005, 0.45, 'triangle', 0.085, 'ui', 0.08 + idx * 0.075);
      });
    } else {
      this.playTone(165 * j, 48 * j, 0.12, 'triangle', 0.105);
      this.playNoise(0.09, 1400 * j, 260, 0.095, 'lowpass', 1.4);
    }
  }

  /** Boss 破防转阶段：沉重丧钟警鸣 */
  public playBossBreak(): void {
    if (!this.canPlay('boss_break', 180)) return;
    this.duckAmbience(0.55);
    this.playTone(220, 196, 0.55, 'triangle', 0.13);
    this.playTone(440, 415, 0.42, 'sine', 0.07, 'sfx', 0.01);
    this.playNoise(0.28, 1200, 220, 0.14, 'lowpass', 1.2);
  }

  /** 按武器流派区分的立体发射音效 */
  public playShoot(style: ShootSoundStyle = 'arcane_tear'): void {
    const key = `shoot_${style}`;
    if (!this.canPlay(key, 62)) return;
    const j = this.randJitter(0.09);

    if (style === 'sword_wave') {
      // 圣银重剑破风：低沉风声 + 短促冷铁轻鸣
      this.playNoise(0.085, 1100 * j, 340, 0.075, 'bandpass', 1.3);
      this.playTone(320 * j, 150 * j, 0.09, 'triangle', 0.068);
      this.playTone(1240 * j, 760 * j, 0.045, 'sine', 0.025, 'sfx', 0.008);
    } else if (style === 'ranger_arrow') {
      // 鸦羽短弓：弦震 + 羽毛破空
      this.playTone(280 * j, 110 * j, 0.06, 'sawtooth', 0.042);
      this.playNoise(0.06, 3600 * j, 1200, 0.06, 'highpass', 1.1);
    } else if (style === 'enemy') {
      // 敌方骨弹：低沉阴冷微闷声，清晰与主角区分
      this.playTone(260 * j, 130 * j, 0.065, 'square', 0.028);
      this.playNoise(0.04, 900 * j, 400, 0.03, 'lowpass', 1.5);
    } else {
      // 索菲亚秘法星泪：清透空灵水滴铃鸣
      this.playTone(620 * j, 420 * j, 0.075, 'sine', 0.055);
      this.playTone(1240 * j, 960 * j, 0.05, 'triangle', 0.022, 'sfx', 0.01);
    }
  }

  /** 可爱俏皮的双段弯音猫叫（合成「喵呜~」） */
  public playCatMeow(): void {
    if (!this.canPlay('meow', 450)) return;
    const j = this.randJitter(0.06);
    this.playTone(540 * j, 760 * j, 0.09, 'triangle', 0.048, 'ui');
    this.playTone(760 * j, 490 * j, 0.14, 'triangle', 0.042, 'ui', 0.085);
    this.playTone(1080 * j, 1320 * j, 0.07, 'sine', 0.018, 'ui', 0.01);
  }

  /** 猫扑技能：轻巧「喵呜！」+ 肉垫震地「扑哒！」 */
  public playCatPounce(): void {
    if (!this.canPlay('pounce', 160)) return;
    this.playCatMeow();
    this.playTone(185, 62, 0.14, 'sine', 0.11, 'sfx', 0.06);
    this.playNoise(0.11, 1400, 320, 0.095, 'lowpass', 1.4, 0.06);
  }

  public playDash(): void {
    if (!this.canPlay('dash', 100)) return;
    this.playNoise(0.13, 1800, 380, 0.085, 'bandpass', 1.3);
    this.playTone(250, 115, 0.09, 'sine', 0.05);
  }

  public playCrateBreak(): void {
    if (!this.canPlay('crate', 60)) return;
    const j = this.randJitter(0.12);
    this.playNoise(0.085, 1600 * j, 420, 0.11, 'bandpass', 1.1);
    this.playNoise(0.095, 980 * j, 240, 0.08, 'lowpass', 1.2, 0.035);
    this.playTone(145 * j, 58, 0.08, 'triangle', 0.065);
  }

  public playLightning(): void {
    if (!this.canPlay('lightning', 110)) return;
    const j = this.randJitter(0.08);
    this.playTone(920 * j, 120 * j, 0.2, 'sawtooth', 0.068);
    this.playNoise(0.18, 3600, 520, 0.095, 'bandpass', 2.1);
    this.playTone(110, 48, 0.18, 'sine', 0.09);
  }

  public playNova(): void {
    if (!this.canPlay('nova', 140)) return;
    this.duckAmbience(0.32);
    this.playTone(150, 40, 0.32, 'sawtooth', 0.11);
    this.playNoise(0.26, 1250, 160, 0.15, 'lowpass', 1.3);
    this.playTone(440, 220, 0.18, 'triangle', 0.04, 'sfx', 0.02);
  }

  /** 连拾经验宝石：五声音阶一路清脆爬升，越捡越爽！ */
  public playGem(): void {
    if (!this.canPlay('gem', 38)) return;
    const now = performance.now();
    if (now - this.lastGemAt < 1100) {
      this.gemCombo = Math.min(7, this.gemCombo + 1);
    } else {
      this.gemCombo = 0;
    }
    this.lastGemAt = now;
    const pentatonic = [72, 74, 76, 79, 81, 84, 86, 88]; // C5..E6
    const freq = midiToFreq(pentatonic[this.gemCombo]);
    this.playTone(freq, freq * 1.03, 0.09, 'sine', 0.065, 'ui');
    this.playTone(freq * 2, freq * 2.02, 0.06, 'triangle', 0.02, 'ui', 0.01);
  }

  /** 双跳铜币叮当声 */
  public playCoin(): void {
    if (!this.canPlay('coin', 45)) return;
    const j = this.randJitter(0.05);
    this.playTone(1318.5 * j, 1318.5 * j, 0.06, 'sine', 0.05, 'ui');
    this.playTone(1760 * j, 1760 * j, 0.14, 'triangle', 0.045, 'ui', 0.045);
  }

  public playUiClick(): void {
    if (!this.canPlay('ui_click', 40)) return;
    this.playTone(360, 520, 0.045, 'triangle', 0.038, 'ui');
  }

  public playPortal(): void {
    if (!this.canPlay('portal', 200)) return;
    this.duckAmbience(0.45);
    [220, 330, 440, 659.25].forEach((f, idx) => {
      this.playTone(f, f * 1.25, 0.34, idx % 2 === 0 ? 'sine' : 'triangle', 0.055, 'ui', idx * 0.055);
    });
  }

  public playPlayerHurt(): void {
    if (!this.canPlay('hurt', 160)) return;
    this.duckAmbience(0.3);
    this.playTone(150, 44, 0.24, 'sawtooth', 0.13);
    this.playNoise(0.16, 860, 180, 0.15, 'lowpass', 1.3);
  }

  /** 升级和弦琶音（C5 - E5 - G5 - C6 温暖教堂铃音） */
  public playLevelUp(): void {
    this.duckAmbience(0.5);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq, 0.26, 'triangle', 0.075, 'ui', idx * 0.075);
      this.playTone(freq * 2, freq * 2, 0.18, 'sine', 0.024, 'ui', idx * 0.075);
    });
  }

  /** 开宝箱惊喜乐句 */
  public playChest(): void {
    this.duckAmbience(0.38);
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, idx) => {
      this.playTone(freq, freq * 1.01, 0.24, 'triangle', 0.08, 'ui', idx * 0.055);
    });
  }

  /** 供调试或自动测试读取当前混音总线状态 */
  public getAudioStatus(): {
    initialized: boolean;
    state: string;
    hasCompressor: boolean;
    hasReverb: boolean;
    scene: AudioScene;
    musicMuted: boolean;
  } {
    return {
      initialized: this.ctx !== null,
      state: this.ctx ? this.ctx.state : 'uninitialized',
      hasCompressor: this.compressor !== null,
      hasReverb: this.reverbInput !== null,
      scene: this.currentScene,
      musicMuted: this.musicMuted
    };
  }
}

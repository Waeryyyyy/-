/**
 * 温润复古 16-bit 音效与自适应配乐引擎 V3
 * 核心升级：
 *   1. 引入 maximilianfeix/plinkfx (MIT + CC0 1.0) 物理合成引擎与 35 个经响度测量的精调 CC0 音效（4 变体自动轮换）
 *   2. 主总线新增专业「温暖化 EQ」：+3.5dB@140Hz 低频暖度 / -6.5dB@3100Hz 刺耳削减 / 3600Hz 模拟磁带低通卷降
 *   3. 四场景自适应温暖 BGM（全正弦/三角波、中低音域、无锯齿无高八度尖刺）+ 真实 fireLoop 篝火 / windLoop 幽风底噪
 */
import { render } from './plinkfx/synth';
import type { Sound } from './plinkfx/types';
import {
  arrowHit,
  block,
  bowTwang,
  catMeow,
  chestOpen,
  clickSoft,
  coinBag,
  coinSoft,
  crateBreak,
  doorHeavy,
  enemyDie,
  explosionSmall,
  fireball,
  fireLoop,
  gameOver,
  gem,
  heal,
  hit,
  hitHeavy,
  hitLight,
  hurt,
  key,
  levelUp,
  lightning,
  magicMissile,
  pause,
  save,
  sparkle,
  swordHit,
  teleport,
  thunderFar,
  unpause,
  victory,
  whoosh,
  windLoop
} from './plinkfx/selectedSounds';

export type AudioScene = 'lobby' | 'dungeon' | 'boss' | 'paused' | 'cat_den';
export type ShootSoundStyle = 'sword_wave' | 'ranger_arrow' | 'arcane_tear' | 'enemy';
export type ExternalBgmKey = 'lobby' | 'dungeon_1' | 'dungeon_2' | 'dungeon_3' | 'boss_s9' | 'boss_s10';
export type ExternalBgmManifest = Partial<Record<ExternalBgmKey, boolean | string | string[]>>;

const EXTERNAL_BGM_CANDIDATES: Record<ExternalBgmKey, string[]> = {
  lobby: ['./audio/bgm_lobby.ogg', './audio/bgm_lobby.mp3'],
  dungeon_1: ['./audio/bgm_act1.ogg', './audio/bgm_act1.mp3'],
  dungeon_2: ['./audio/bgm_act2.ogg', './audio/bgm_act2.mp3'],
  dungeon_3: ['./audio/bgm_act3.ogg', './audio/bgm_act3.mp3'],
  boss_s9: ['./audio/bgm_boss_s9.ogg', './audio/bgm_boss_s9.mp3'],
  boss_s10: ['./audio/bgm_boss_s10.ogg', './audio/bgm_boss_s10.mp3']
};

const EXTERNAL_CROSSFADE_SEC = 0.8;
const EXTERNAL_PRELOAD_DELAY_MS = 1200;
const EXTERNAL_BOSS_BOOST_GAIN = 1.14;
const EXTERNAL_BOSS_SHELF_DB = 3.5;
const EXTERNAL_PAUSED_CUTOFF_HZ = 1100;

const NEXT_EXTERNAL_BGM_KEY: Partial<Record<ExternalBgmKey, ExternalBgmKey>> = {
  lobby: 'dungeon_1',
  dungeon_1: 'dungeon_2',
  dungeon_2: 'dungeon_3',
  dungeon_3: 'boss_s9',
  boss_s9: 'boss_s10'
};

interface SeqPattern {
  bpm: number;
  melody: number[]; // 控制在中低温暖音域（不超过 MIDI 74 / 587Hz）
  bass: number[];
  kick?: number[];
  leadGain: number;
  leadDecay: number;
  bassGain: number;
  filterCutoff: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 全程采用温暖三角波/正弦波与低通滤波，彻底消除尖锐刺耳高频
const BGM_PATTERNS: Record<Exclude<AudioScene, 'paused'>, SeqPattern> = {
  // 星烬营地：温暖孤寂的废墟篝火木琴/鲁特琴（Am - F - C - G）
  lobby: {
    bpm: 74,
    melody: [57, 0, 60, 64, 53, 0, 57, 60, 55, 0, 60, 64, 59, 0, 62, 60],
    bass: [45, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0],
    leadGain: 0.042,
    leadDecay: 0.56,
    bassGain: 0.048,
    filterCutoff: 780
  },
  // 冷板岩地牢：沉稳幽暗石窟低音行走（Dm）
  dungeon: {
    bpm: 96,
    melody: [50, 0, 53, 0, 57, 0, 55, 53, 52, 0, 50, 0, 48, 0, 50, 0],
    bass: [38, 0, 38, 0, 41, 0, 41, 0, 43, 0, 43, 0, 36, 0, 38, 0],
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    leadGain: 0.036,
    leadDecay: 0.36,
    bassGain: 0.058,
    filterCutoff: 680
  },
  // 关底 Boss 战：厚重压迫的 126 BPM 深渊脉冲（不用刺耳锯齿，靠低音鼓点拉满张力）
  boss: {
    bpm: 126,
    melody: [45, 0, 52, 53, 52, 48, 47, 0, 45, 0, 55, 53, 52, 50, 48, 47],
    bass: [33, 33, 0, 33, 33, 33, 0, 36, 35, 35, 0, 35, 38, 38, 36, 35],
    kick: [1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    leadGain: 0.044,
    leadDecay: 0.24,
    bassGain: 0.072,
    filterCutoff: 880
  },
  // 粉色棉花糖猫猫房：柔糯治愈的 F 大调暖八音盒摇篮曲
  cat_den: {
    bpm: 86,
    melody: [65, 0, 69, 72, 69, 0, 67, 0, 65, 0, 62, 65, 67, 0, 69, 0],
    bass: [53, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0, 52, 0, 0, 0],
    leadGain: 0.046,
    leadDecay: 0.62,
    bassGain: 0.034,
    filterCutoff: 1280
  }
};

// V1.5 3 幕差异化地牢配乐与 S9 双神终局 Boss 战脉动变体（全正弦/三角波低通，避免刺耳高频）
const ACT_DUNGEON_PATTERNS: Record<1 | 2 | 3, SeqPattern> = {
  // 第一幕（S1~S3）沉钟修道院 / 圣骸回廊：沉稳石窟低音行走（Dm）
  1: BGM_PATTERNS.dungeon,
  // 第二幕（S4~S6）潮汐海窟 / 虫茧裂隙：略潮湿摇曳的 102 BPM 海潮和声（Em）
  2: {
    bpm: 102,
    melody: [52, 0, 55, 59, 0, 57, 55, 0, 50, 0, 54, 57, 0, 55, 52, 0],
    bass: [40, 0, 0, 40, 43, 0, 43, 0, 38, 0, 0, 38, 42, 0, 40, 0],
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    leadGain: 0.035,
    leadDecay: 0.44,
    bassGain: 0.056,
    filterCutoff: 610
  },
  // 第三幕（S7~S9）虚空星域 / 穹顶圣殿：冷冽空灵的 108 BPM 星轨脉冲（Cm）
  3: {
    bpm: 108,
    melody: [48, 0, 55, 0, 51, 0, 54, 55, 56, 0, 55, 0, 51, 50, 48, 0],
    bass: [36, 0, 36, 0, 43, 0, 41, 0, 39, 0, 39, 0, 38, 0, 36, 0],
    kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    leadGain: 0.038,
    leadDecay: 0.34,
    bassGain: 0.062,
    filterCutoff: 760
  }
};

// S9 双神终局 Boss 战：134 BPM 深渊双神脉动（叠加苍白雷心跳）
const FINAL_BOSS_PATTERN: SeqPattern = {
  bpm: 134,
  melody: [45, 52, 48, 53, 52, 47, 50, 48, 45, 55, 53, 52, 56, 55, 52, 47],
  bass: [33, 33, 33, 0, 36, 36, 35, 0, 33, 33, 38, 0, 40, 38, 36, 35],
  kick: [1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0],
  leadGain: 0.045,
  leadDecay: 0.22,
  bassGain: 0.076,
  filterCutoff: 960
};

// V1.6 第 10 层隐藏终章「裂穹盲主 · 瓦尔戈斯」：142 BPM 苍白雷霆史诗终局（温暖三角/正弦低通，零刺耳锯齿）
const VALGOTH_FINALE_PATTERN: SeqPattern = {
  bpm: 142,
  melody: [48, 55, 51, 56, 55, 51, 50, 55, 48, 58, 56, 55, 60, 56, 55, 50],
  bass: [36, 36, 0, 36, 39, 39, 0, 39, 32, 32, 0, 34, 36, 36, 35, 34],
  kick: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1],
  leadGain: 0.048,
  leadDecay: 0.2,
  bassGain: 0.08,
  filterCutoff: 1020
};

interface CachedSound {
  buffers: AudioBuffer[];
  lastVariant: number;
  lastStartMs: number;
  voices: AudioBufferSourceNode[];
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private externalBgmShelf: BiquadFilterNode | null = null;
  private externalBgmFilter: BiquadFilterNode | null = null;
  private externalBgmGain: GainNode | null = null;
  private ambGain: GainNode | null = null;
  private reverbInput: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private soundCache = new WeakMap<Sound, CachedSound>();
  private activeAmbKind: 'fire' | 'wind' | null = null;
  private activeAmbSource: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

  private seqTimer: number | null = null;
  private seqStep = 0;
  private currentScene: AudioScene = 'lobby';
  private activeMusicScene: Exclude<AudioScene, 'paused'> = 'lobby';
  private currentStageNumber = 1;
  private currentAct: 1 | 2 | 3 = 1;

  private gemCombo = 0;
  private lastGemAt = 0;

  private muted = false;
  private musicMuted = false;
  private volume = 1;
  private bgmVolume = 0.78;
  private sfxVolume = 1.0;
  private lastPlayTimes = new Map<string, number>();

  // 外部高品 BGM 加载器状态（仅在显式配置或存在 manifest 时激活，平时 0 次 404）
  private externalBgmEnabled = false;
  private externalManifest: ExternalBgmManifest | null = null;
  private externalManifestLoaded = false;
  private externalManifestPromise: Promise<ExternalBgmManifest | null> | null = null;
  private externalBufferCache = new Map<ExternalBgmKey, AudioBuffer | null>();
  private externalLoadingPromises = new Map<ExternalBgmKey, Promise<AudioBuffer | null>>();
  private activeExternalKey: ExternalBgmKey | null = null;
  private activeExternalSource: AudioBufferSourceNode | null = null;
  private activeExternalGain: GainNode | null = null;
  private preloadTimer: number | null = null;
  private lastScheduledPreloadKey: ExternalBgmKey | null = null;

  private computeMasterGainValue(): number {
    if (this.muted) return 0;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.volume) ? this.volume : 1));
    return clamped * clamped;
  }

  private computeBgmGainValue(): number {
    if (this.musicMuted) return 0;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.bgmVolume) ? this.bgmVolume : 0.78));
    return 0.72 * clamped;
  }

  private computeSfxGainValue(): number {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.sfxVolume) ? this.sfxVolume : 1));
    return 0.9 * clamped;
  }

  private computeUiGainValue(): number {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.sfxVolume) ? this.sfxVolume : 1));
    return 0.76 * clamped;
  }

  private computeAmbGainValue(): number {
    if (this.musicMuted) return 0;
    const clamped = Math.max(0, Math.min(1, Number.isFinite(this.bgmVolume) ? this.bgmVolume : 0.78));
    const base = this.activeAmbKind === 'fire' ? 0.085 : this.activeAmbKind === 'wind' ? 0.05 : 0;
    return base * clamped;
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

  private createWarmReverbImpulse(ctx: AudioContext, durationSec = 1.35, decay = 3.2): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        // 简单一阶低通平滑脉冲，消除明亮刺耳金属混响
        const white = Math.random() * 2 - 1;
        prev = prev * 0.62 + white * 0.38;
        const env = Math.pow(1 - i / length, decay);
        data[i] = prev * env * 0.45;
      }
    }
    return buffer;
  }

  private setupBusGraph(ctx: AudioContext): void {
    // 专业温暖化 EQ 链：丰润低频 + 削平 3.1kHz 刺耳鼻音 + 模拟磁带高频柔切
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.setValueAtTime(145, ctx.currentTime);
    lowShelf.gain.setValueAtTime(3.5, ctx.currentTime);

    const harshCut = ctx.createBiquadFilter();
    harshCut.type = 'peaking';
    harshCut.frequency.setValueAtTime(3100, ctx.currentTime);
    harshCut.Q.setValueAtTime(1.1, ctx.currentTime);
    harshCut.gain.setValueAtTime(-6.5, ctx.currentTime);

    const tapeLP = ctx.createBiquadFilter();
    tapeLP.type = 'lowpass';
    tapeLP.frequency.setValueAtTime(3600, ctx.currentTime);
    tapeLP.Q.setValueAtTime(0.65, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.computeMasterGainValue(), ctx.currentTime);

    // 温暖石窟立体声混响发送/返回
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(1, ctx.currentTime);
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createWarmReverbImpulse(ctx, 1.35, 3.2);
    const reverbLP = ctx.createBiquadFilter();
    reverbLP.type = 'lowpass';
    reverbLP.frequency.setValueAtTime(1800, ctx.currentTime);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.28, ctx.currentTime);
    reverbInput.connect(convolver).connect(reverbLP).connect(reverbReturn).connect(lowShelf);

    const sfx = ctx.createGain();
    sfx.gain.setValueAtTime(this.computeSfxGainValue(), ctx.currentTime);
    const sfxSend = ctx.createGain();
    sfxSend.gain.setValueAtTime(0.14, ctx.currentTime);
    sfx.connect(lowShelf);
    sfx.connect(sfxSend).connect(reverbInput);

    const ui = ctx.createGain();
    ui.gain.setValueAtTime(this.computeUiGainValue(), ctx.currentTime);
    const uiSend = ctx.createGain();
    uiSend.gain.setValueAtTime(0.2, ctx.currentTime);
    ui.connect(lowShelf);
    ui.connect(uiSend).connect(reverbInput);

    const bgmFilter = ctx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.setValueAtTime(780, ctx.currentTime);
    bgmFilter.Q.setValueAtTime(0.7, ctx.currentTime);
    const bgm = ctx.createGain();
    bgm.gain.setValueAtTime(this.computeBgmGainValue(), ctx.currentTime);
    const bgmSend = ctx.createGain();
    bgmSend.gain.setValueAtTime(0.32, ctx.currentTime);
    bgmFilter.connect(bgm);
    bgm.connect(lowShelf);
    bgm.connect(bgmSend).connect(reverbInput);

    // 外置成品 BGM 独立直通总线：旁路合成器专用的 3.6kHz 低通、3.1kHz 削峰与额外石窟混响，保留完整管弦空气感
    const externalBgmShelf = ctx.createBiquadFilter();
    externalBgmShelf.type = 'lowshelf';
    externalBgmShelf.frequency.setValueAtTime(150, ctx.currentTime);
    externalBgmShelf.gain.setValueAtTime(0, ctx.currentTime);

    const externalBgmFilter = ctx.createBiquadFilter();
    externalBgmFilter.type = 'lowpass';
    externalBgmFilter.frequency.setValueAtTime(20000, ctx.currentTime);
    externalBgmFilter.Q.setValueAtTime(0.7, ctx.currentTime);

    const externalBgmGain = ctx.createGain();
    externalBgmGain.gain.setValueAtTime(this.computeBgmGainValue(), ctx.currentTime);
    externalBgmShelf.connect(externalBgmFilter).connect(externalBgmGain).connect(master);

    const amb = ctx.createGain();
    amb.gain.setValueAtTime(this.computeAmbGainValue(), ctx.currentTime);
    amb.connect(lowShelf);

    lowShelf.connect(harshCut).connect(tapeLP).connect(master).connect(compressor).connect(ctx.destination);

    this.compressor = compressor;
    this.masterGain = master;
    this.sfxGain = sfx;
    this.uiGain = ui;
    this.bgmGain = bgm;
    this.bgmFilter = bgmFilter;
    this.externalBgmShelf = externalBgmShelf;
    this.externalBgmFilter = externalBgmFilter;
    this.externalBgmGain = externalBgmGain;
    this.ambGain = amb;
    this.reverbInput = reverbInput;

    this.startSequencer();
    this.syncAmbientLoop();
  }

  private getPlinkBuffer(ctx: AudioContext, sound: Sound, variant: number): AudioBuffer {
    let entry = this.soundCache.get(sound);
    if (!entry) {
      entry = { buffers: [], lastVariant: -1, lastStartMs: -9999, voices: [] };
      this.soundCache.set(sound, entry);
    }
    if (!entry.buffers[variant]) {
      const pcm = render(sound, { sampleRate: ctx.sampleRate, seed: variant });
      const buf = ctx.createBuffer(1, pcm.length, ctx.sampleRate);
      buf.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
      entry.buffers[variant] = buf;
    }
    return entry.buffers[variant];
  }

  /**
   * 播放精调 CC0 plinkfx 音效（4 变体不重样 + 冷却防堆叠 + 最多 4 声部保护混音）
   */
  private playPlink(
    sound: Sound,
    opts: { volume?: number; rate?: number; bus?: 'sfx' | 'ui'; cooldownMs?: number; maxVoices?: number } = {}
  ): void {
    if (this.muted || this.volume <= 0.001 || this.sfxVolume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dest = opts.bus === 'ui' ? this.uiGain : this.sfxGain;
    if (!dest) return;

    try {
      let entry = this.soundCache.get(sound);
      if (!entry) {
        entry = { buffers: [], lastVariant: -1, lastStartMs: -9999, voices: [] };
        this.soundCache.set(sound, entry);
      }
      const nowMs = performance.now();
      const cooldown = opts.cooldownMs ?? 38;
      if (nowMs - entry.lastStartMs < cooldown) return;
      entry.lastStartMs = nowMs;

      // 4 个微变体轮换且不连续重复
      let v = Math.floor(Math.random() * 4);
      if (v === entry.lastVariant) v = (v + 1) % 4;
      entry.lastVariant = v;

      const buf = this.getPlinkBuffer(ctx, sound, v);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.45, Math.min(2.0, opts.rate ?? 1));

      const g = ctx.createGain();
      g.gain.value = Math.max(0.01, Math.min(1.5, opts.volume ?? 0.55));
      src.connect(g).connect(dest);

      const maxVoices = opts.maxVoices ?? 4;
      while (entry.voices.length >= maxVoices) {
        const old = entry.voices.shift();
        try {
          old?.stop();
        } catch {
          // 忽略已结束节点
        }
      }
      entry.voices.push(src);
      src.onended = () => {
        const idx = entry!.voices.indexOf(src);
        if (idx !== -1) entry!.voices.splice(idx, 1);
      };
      src.start();
    } catch {
      // 忽略高频并发音频异常
    }
  }

  /**
   * 同步场景环境底噪循环（营地：真实柴火噼啪 fireLoop；地牢/Boss：石窟微风 windLoop）
   * 切换时执行 ~0.6s 交叉淡化，营造「离开安全营火、步入冷冽地牢」的听觉过渡
   */
  private syncAmbientLoop(): void {
    if (!this.ctx || !this.ambGain) return;
    const desired: 'fire' | 'wind' | null =
      this.activeMusicScene === 'lobby'
        ? 'fire'
        : this.activeMusicScene === 'cat_den'
        ? null
        : 'wind';

    if (desired === this.activeAmbKind) return;
    this.activeAmbKind = desired;

    const now = this.ctx.currentTime;
    const prev = this.activeAmbSource;
    this.activeAmbSource = null;
    if (prev) {
      try {
        prev.gain.gain.cancelScheduledValues(now);
        prev.gain.gain.setValueAtTime(Math.max(0.0001, prev.gain.gain.value), now);
        prev.gain.gain.linearRampToValueAtTime(0.0001, now + 0.65);
        prev.src.stop(now + 0.72);
        prev.src.onended = () => {
          try {
            prev.src.disconnect();
            prev.gain.disconnect();
          } catch {
            // 忽略断开异常
          }
        };
      } catch {
        // 忽略已停止节点
      }
    }
    if (!desired) return;

    try {
      const src = this.ctx.createBufferSource();
      const voiceGain = this.ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      src.buffer = this.getPlinkBuffer(this.ctx, desired === 'fire' ? fireLoop : windLoop, 0);
      src.loop = true;
      src.connect(voiceGain);
      voiceGain.connect(this.ambGain);
      this.ambGain.gain.setTargetAtTime(this.computeAmbGainValue(), now, 0.25);
      voiceGain.gain.linearRampToValueAtTime(1.0, now + 0.55);
      src.start(now);
      this.activeAmbSource = { src, gain: voiceGain };
    } catch {
      // 忽略底噪启动异常
    }
  }

  private getActivePattern(): SeqPattern {
    if (this.activeMusicScene === 'dungeon') {
      return ACT_DUNGEON_PATTERNS[this.currentAct];
    }
    if (this.activeMusicScene === 'boss') {
      if (this.currentStageNumber >= 10) return VALGOTH_FINALE_PATTERN;
      if (this.currentStageNumber >= 9) return FINAL_BOSS_PATTERN;
    }
    return BGM_PATTERNS[this.activeMusicScene];
  }

  private resolveExternalBgmKey(): ExternalBgmKey | null {
    if (this.activeMusicScene === 'lobby') return 'lobby';
    if (this.activeMusicScene === 'dungeon') {
      return this.currentAct === 3 ? 'dungeon_3' : this.currentAct === 2 ? 'dungeon_2' : 'dungeon_1';
    }
    if (this.activeMusicScene === 'boss') {
      if (this.currentStageNumber >= 10) return 'boss_s10';
      if (this.currentStageNumber >= 9) return 'boss_s9';
      // S1~S8 Boss 战无缝沿用当前幕成品音轨，配合 Boss 增压层避免退回合成器的质感落差
      return this.currentAct === 3 ? 'dungeon_3' : this.currentAct === 2 ? 'dungeon_2' : 'dungeon_1';
    }
    return null;
  }

  private isMidBossBoostActive(): boolean {
    return this.activeMusicScene === 'boss' && this.currentStageNumber < 9;
  }

  private computeExternalTrackTargetLevel(): number {
    if (this.currentScene === 'paused') return 0.32;
    return this.isMidBossBoostActive() ? EXTERNAL_BOSS_BOOST_GAIN : 1;
  }

  private syncExternalBgmTone(immediate = false): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const isPaused = this.currentScene === 'paused';
    const targetShelfDb = !isPaused && this.isMidBossBoostActive() ? EXTERNAL_BOSS_SHELF_DB : 0;
    const targetCutoff = isPaused ? EXTERNAL_PAUSED_CUTOFF_HZ : 20000;
    const targetLevel = this.computeExternalTrackTargetLevel();

    if (this.externalBgmShelf) {
      if (immediate) this.externalBgmShelf.gain.setValueAtTime(targetShelfDb, now);
      else this.externalBgmShelf.gain.setTargetAtTime(targetShelfDb, now, 0.2);
    }
    if (this.externalBgmFilter) {
      if (immediate) this.externalBgmFilter.frequency.setValueAtTime(targetCutoff, now);
      else this.externalBgmFilter.frequency.setTargetAtTime(targetCutoff, now, 0.22);
    }
    if (this.activeExternalGain) {
      if (immediate) this.activeExternalGain.gain.setValueAtTime(targetLevel, now);
      else this.activeExternalGain.gain.setTargetAtTime(targetLevel, now, 0.16);
    }
  }

  private getInlineExternalManifest(): ExternalBgmManifest | null {
    if (typeof window === 'undefined') return null;
    const raw = (window as unknown as { __EMBER_BGM_MANIFEST__?: ExternalBgmManifest }).__EMBER_BGM_MANIFEST__;
    return raw && typeof raw === 'object' ? raw : null;
  }

  public setExternalBgmManifest(manifest: ExternalBgmManifest | null): void {
    this.externalManifest = manifest;
    this.externalManifestLoaded = true;
    this.externalBgmEnabled = Boolean(manifest);
    this.syncExternalBgm();
  }

  public enableExternalBgm(enable = true): void {
    this.externalBgmEnabled = enable;
    if (!enable) {
      this.fadeOutActiveExternalTrack();
      return;
    }
    this.syncExternalBgm();
  }

  private async ensureExternalManifest(): Promise<ExternalBgmManifest | null> {
    const inline = this.getInlineExternalManifest();
    if (inline) {
      this.externalManifest = inline;
      this.externalManifestLoaded = true;
      return inline;
    }
    if (!this.externalBgmEnabled) return null;
    if (this.externalManifestLoaded) return this.externalManifest;
    if (!this.externalManifestPromise) {
      this.externalManifestPromise = (async () => {
        try {
          const res = await fetch('./audio/manifest.json', { cache: 'no-cache' });
          if (!res.ok) return null;
          const ct = res.headers.get('content-type') ?? '';
          if (!ct.includes('json')) return null;
          const parsed = (await res.json()) as ExternalBgmManifest;
          return parsed && typeof parsed === 'object' ? parsed : null;
        } catch {
          return null;
        } finally {
          this.externalManifestLoaded = true;
        }
      })();
    }
    this.externalManifest = await this.externalManifestPromise;
    return this.externalManifest;
  }

  private fadeOutActiveExternalTrack(): void {
    const src = this.activeExternalSource;
    const gain = this.activeExternalGain;
    this.activeExternalSource = null;
    this.activeExternalGain = null;
    this.activeExternalKey = null;
    if (!src || !gain || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + EXTERNAL_CROSSFADE_SEC);
      src.stop(now + EXTERNAL_CROSSFADE_SEC + 0.04);
    } catch {
      // 忽略已停止音轨
    }
  }

  private playExternalBuffer(key: ExternalBgmKey, buffer: AudioBuffer): void {
    if (!this.ctx || !this.externalBgmShelf) return;
    if (this.resolveExternalBgmKey() !== key) return;
    if (this.activeExternalKey === key && this.activeExternalSource) {
      this.syncExternalBgmTone();
      return;
    }

    this.fadeOutActiveExternalTrack();
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const trackGain = this.ctx.createGain();
      const targetLevel = this.computeExternalTrackTargetLevel();
      trackGain.gain.setValueAtTime(0.0001, now);
      trackGain.gain.linearRampToValueAtTime(targetLevel, now + EXTERNAL_CROSSFADE_SEC);
      src.connect(trackGain).connect(this.externalBgmShelf);
      src.start(now);
      this.activeExternalSource = src;
      this.activeExternalGain = trackGain;
      this.activeExternalKey = key;
      this.syncExternalBgmTone();
    } catch {
      // 回退合成音序器
    }
  }

  private async loadExternalBuffer(key: ExternalBgmKey, manifest: ExternalBgmManifest): Promise<AudioBuffer | null> {
    if (this.externalBufferCache.has(key)) {
      return this.externalBufferCache.get(key) ?? null;
    }
    const inflight = this.externalLoadingPromises.get(key);
    if (inflight) {
      return inflight;
    }
    if (!this.ctx) return null;
    const entry = manifest[key];
    if (!entry) {
      this.externalBufferCache.set(key, null);
      return null;
    }
    const candidates =
      entry === true
        ? EXTERNAL_BGM_CANDIDATES[key]
        : typeof entry === 'string'
        ? [entry]
        : Array.isArray(entry)
        ? entry.filter((u): u is string => typeof u === 'string' && u.length > 0)
        : [];
    if (candidates.length === 0) {
      this.externalBufferCache.set(key, null);
      return null;
    }
    const task = (async (): Promise<AudioBuffer | null> => {
      let sawNetworkError = false;
      const probeWithHead = candidates.length > 1;
      try {
        for (const url of candidates) {
          try {
            if (probeWithHead) {
              const head = await fetch(url, { method: 'HEAD' });
              const headCt = (head.headers.get('content-type') ?? '').toLowerCase();
              if (!head.ok || (headCt && !headCt.includes('audio') && !headCt.includes('octet-stream'))) continue;
            }
            const res = await fetch(url);
            const ct = (res.headers.get('content-type') ?? '').toLowerCase();
            if (!res.ok || (ct && !ct.includes('audio') && !ct.includes('octet-stream'))) continue;
            const arr = await res.arrayBuffer();
            if (!this.ctx) return null;
            const decoded = await this.ctx.decodeAudioData(arr);
            this.externalBufferCache.set(key, decoded);
            return decoded;
          } catch {
            sawNetworkError = true;
            // 尝试下一个候选格式
          }
        }
        if (!sawNetworkError && this.ctx) {
          this.externalBufferCache.set(key, null);
        }
        return null;
      } finally {
        this.externalLoadingPromises.delete(key);
      }
    })();
    this.externalLoadingPromises.set(key, task);
    return task;
  }

  /** 公开预加载接口：在营地/跨幕空闲时提前下载并解码下一首成品 BGM（离线单文件无 manifest 时零请求早退） */
  public async preload(key: ExternalBgmKey): Promise<void> {
    if (!this.ctx) return;
    const hasInline = Boolean(this.getInlineExternalManifest());
    if (!hasInline && !this.externalBgmEnabled) return;
    if (this.externalBufferCache.has(key)) return;
    const manifest = await this.ensureExternalManifest();
    if (!manifest) return;
    await this.loadExternalBuffer(key, manifest);
  }

  private scheduleNextBgmPreload(currentKey: ExternalBgmKey): void {
    const nextKey = NEXT_EXTERNAL_BGM_KEY[currentKey];
    if (!nextKey || this.externalBufferCache.has(nextKey) || this.externalLoadingPromises.has(nextKey)) return;
    if (this.lastScheduledPreloadKey === nextKey && this.preloadTimer !== null) return;
    if (this.preloadTimer !== null) {
      window.clearTimeout(this.preloadTimer);
      this.preloadTimer = null;
    }
    this.lastScheduledPreloadKey = nextKey;
    this.preloadTimer = window.setTimeout(() => {
      this.preloadTimer = null;
      if (this.resolveExternalBgmKey() !== currentKey) return;
      void this.preload(nextKey);
    }, EXTERNAL_PRELOAD_DELAY_MS);
  }

  private syncExternalBgm(): void {
    if (!this.ctx || !this.externalBgmShelf) return;
    const key = this.resolveExternalBgmKey();
    if (!key) {
      this.fadeOutActiveExternalTrack();
      return;
    }
    if (this.activeExternalKey === key && this.activeExternalGain) {
      this.syncExternalBgmTone();
      this.scheduleNextBgmPreload(key);
      return;
    }
    const hasInline = Boolean(this.getInlineExternalManifest());
    if (!hasInline && !this.externalBgmEnabled) return;
    void this.ensureExternalManifest().then(async (manifest) => {
      if (this.resolveExternalBgmKey() !== key) return;
      if (!manifest) {
        this.fadeOutActiveExternalTrack();
        return;
      }
      const buf = await this.loadExternalBuffer(key, manifest);
      if (this.resolveExternalBgmKey() !== key) return;
      if (buf) {
        this.playExternalBuffer(key, buf);
        this.scheduleNextBgmPreload(key);
      } else if (this.activeExternalKey !== key) {
        this.fadeOutActiveExternalTrack();
      }
    });
  }

  private isExternalTrackActive(): boolean {
    const desired = this.resolveExternalBgmKey();
    return Boolean(desired && this.activeExternalKey === desired && this.activeExternalSource);
  }

  private startSequencer(): void {
    if (this.seqTimer !== null) return;
    const scheduleNext = () => {
      const pattern = this.getActivePattern();
      const stepMs = (60 / pattern.bpm / 2) * 1000;
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.muted &&
        !this.musicMuted &&
        this.volume > 0.01 &&
        this.bgmVolume > 0.01 &&
        !this.isExternalTrackActive()
      ) {
        this.playBgmStep(this.ctx, pattern, this.seqStep);
        this.seqStep = (this.seqStep + 1) % pattern.melody.length;
      }
      this.seqTimer = window.setTimeout(scheduleNext, Math.max(95, stepMs));
    };
    scheduleNext();
  }

  private playBgmStep(ctx: AudioContext, pat: SeqPattern, step: number): void {
    if (!this.bgmFilter) return;
    const now = ctx.currentTime;
    const isPaused = this.currentScene === 'paused';
    const levelScale = isPaused ? 0.32 : 1;

    const mNote = pat.melody[step];
    if (mNote > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      // 彻底去除锯齿/方波，统一用温润三角波/正弦波
      osc.type = this.activeMusicScene === 'cat_den' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(mNote), now);
      const peak = pat.leadGain * levelScale;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + pat.leadDecay);
      osc.connect(gain).connect(this.bgmFilter);
      osc.start(now);
      osc.stop(now + pat.leadDecay + 0.03);
    }

    const bNote = pat.bass[step];
    if (bNote > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(bNote), now);
      const peak = pat.bassGain * levelScale;
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + (this.activeMusicScene === 'boss' ? 0.22 : 0.45));
      osc.connect(gain).connect(this.bgmFilter);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    if (!isPaused && pat.kick?.[step]) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(104, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.13);
      kGain.gain.setValueAtTime(this.activeMusicScene === 'boss' ? 0.095 : 0.055, now);
      kGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);
      kick.connect(kGain).connect(this.bgmFilter);
      kick.start(now);
      kick.stop(now + 0.16);
    }
  }

  public setStageContext(stageNumber: number): void {
    const clamped = Math.max(1, Math.floor(stageNumber || 1));
    const prevStage = this.currentStageNumber;
    this.currentStageNumber = clamped;
    const nextAct: 1 | 2 | 3 = clamped >= 7 ? 3 : clamped >= 4 ? 2 : 1;
    if (nextAct !== this.currentAct) {
      this.currentAct = nextAct;
      if (this.activeMusicScene === 'dungeon' && this.ctx && this.bgmFilter && this.currentScene !== 'paused') {
        this.bgmFilter.frequency.setTargetAtTime(this.getActivePattern().filterCutoff, this.ctx.currentTime, 0.25);
      }
    }
    if (prevStage !== clamped) {
      this.syncExternalBgm();
    }
  }

  public setScene(scene: AudioScene): void {
    if (this.currentScene === scene) return;
    this.currentScene = scene;
    if (scene !== 'paused') {
      this.activeMusicScene = scene;
      this.seqStep = 0;
      this.syncAmbientLoop();
    }
    if (this.ctx && this.bgmFilter) {
      const targetCutoff = scene === 'paused' ? 320 : this.getActivePattern().filterCutoff;
      this.bgmFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.22);
    }
    this.syncExternalBgm();
  }

  public unlockAudio(): void {
    this.ensureContext();
    this.syncExternalBgm();
  }

  public unlock(): void {
    this.unlockAudio();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGainValue(), this.ctx.currentTime, 0.025);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.computeBgmGainValue(), this.ctx.currentTime, 0.06);
    }
    if (this.ctx && this.externalBgmGain) {
      this.externalBgmGain.gain.setTargetAtTime(this.computeBgmGainValue(), this.ctx.currentTime, 0.06);
    }
    if (this.ctx && this.ambGain) {
      this.ambGain.gain.setTargetAtTime(this.computeAmbGainValue(), this.ctx.currentTime, 0.08);
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGainValue(), this.ctx.currentTime, 0.025);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.78));
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.computeBgmGainValue(), this.ctx.currentTime, 0.04);
    }
    if (this.ctx && this.externalBgmGain) {
      this.externalBgmGain.gain.setTargetAtTime(this.computeBgmGainValue(), this.ctx.currentTime, 0.04);
    }
    if (this.ctx && this.ambGain) {
      this.ambGain.gain.setTargetAtTime(this.computeAmbGainValue(), this.ctx.currentTime, 0.06);
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 1));
    if (this.ctx && this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.computeSfxGainValue(), this.ctx.currentTime, 0.03);
    }
    if (this.ctx && this.uiGain) {
      this.uiGain.gain.setTargetAtTime(this.computeUiGainValue(), this.ctx.currentTime, 0.03);
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public duckAmbience(durationSec = 0.3): void {
    if (!this.ctx || !this.bgmGain || this.musicMuted) return;
    const now = this.ctx.currentTime;
    const targetBgm = this.computeBgmGainValue();
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain.gain.linearRampToValueAtTime(targetBgm * 0.33, now + 0.03);
    this.bgmGain.gain.linearRampToValueAtTime(targetBgm, now + durationSec);
    if (this.externalBgmGain) {
      this.externalBgmGain.gain.cancelScheduledValues(now);
      this.externalBgmGain.gain.setValueAtTime(this.externalBgmGain.gain.value, now);
      this.externalBgmGain.gain.linearRampToValueAtTime(targetBgm * 0.33, now + 0.03);
      this.externalBgmGain.gain.linearRampToValueAtTime(targetBgm, now + durationSec);
    }
  }

  private canPlay(keyName: string, minIntervalMs: number): boolean {
    const now = performance.now();
    const last = this.lastPlayTimes.get(keyName) ?? 0;
    if (now - last < minIntervalMs) return false;
    this.lastPlayTimes.set(keyName, now);
    return true;
  }

  // === 全部采用 plinkfx 物理合成 CC0 音效（4 变体轮换、温润耐听）===

  public playHit(style: 'default' | 'sword' | 'arrow' = 'default'): void {
    if (style === 'sword') {
      this.playPlink(swordHit, { volume: 0.28, rate: 0.94, cooldownMs: 48 });
    } else if (style === 'arrow') {
      this.playPlink(arrowHit, { volume: 0.3, rate: 0.96, cooldownMs: 44 });
    } else {
      this.playPlink(hit, { volume: 0.34, rate: 0.92, cooldownMs: 44 });
    }
  }

  public playBlock(): void {
    this.playPlink(block, { volume: 0.38, rate: 0.95, cooldownMs: 70 });
  }

  public playCrit(): void {
    this.playPlink(hitHeavy, { volume: 0.44, rate: 0.94, cooldownMs: 55 });
  }

  public playKill(isBoss = false): void {
    if (isBoss) {
      this.duckAmbience(0.9);
      this.playPlink(thunderFar, { volume: 0.55, rate: 0.85, cooldownMs: 120 });
      this.playPlink(victory, { volume: 0.42, bus: 'ui', cooldownMs: 120 });
    } else {
      this.playPlink(enemyDie, { volume: 0.24, rate: 0.88, cooldownMs: 55 });
    }
  }

  public playBossBreak(): void {
    this.duckAmbience(0.55);
    this.playPlink(thunderFar, { volume: 0.5, rate: 0.78, cooldownMs: 200 });
    this.playPlink(doorHeavy, { volume: 0.38, rate: 0.88, cooldownMs: 200 });
  }

  public playShoot(style: ShootSoundStyle = 'arcane_tear'): void {
    if (style === 'sword_wave') {
      this.playPlink(whoosh, { volume: 0.32, rate: 0.95, cooldownMs: 75 });
    } else if (style === 'ranger_arrow') {
      this.playPlink(bowTwang, { volume: 0.34, rate: 1.0, cooldownMs: 70 });
    } else if (style === 'enemy') {
      this.playPlink(hitLight, { volume: 0.16, rate: 0.72, cooldownMs: 90 });
    } else {
      this.playPlink(magicMissile, { volume: 0.24, rate: 0.82, cooldownMs: 75 });
    }
  }

  public playCatMeow(): void {
    if (!this.canPlay('meow', 420)) return;
    this.playPlink(catMeow, { volume: 0.36, rate: 0.96, bus: 'ui', cooldownMs: 400 });
  }

  public playCatPounce(): void {
    this.playPlink(catMeow, { volume: 0.32, rate: 1.04, bus: 'ui', cooldownMs: 180 });
    this.playPlink(hit, { volume: 0.34, rate: 0.84, cooldownMs: 180 });
  }

  public playDash(): void {
    this.playPlink(whoosh, { volume: 0.3, rate: 1.1, cooldownMs: 110 });
  }

  public playCrateBreak(): void {
    this.playPlink(crateBreak, { volume: 0.44, rate: 0.96, cooldownMs: 60 });
  }

  public playLightning(): void {
    this.playPlink(lightning, { volume: 0.34, rate: 0.96, cooldownMs: 120 });
  }

  public playExplosion(): void {
    this.playPlink(explosionSmall, { volume: 0.38, rate: 0.94, cooldownMs: 90 });
  }

  public playSparkle(): void {
    this.playPlink(sparkle, { volume: 0.32, rate: 0.92, bus: 'ui', cooldownMs: 140 });
  }

  /** V2.7 余烬坊镀金淬炼（×1.35）：厚重铁砧敲击 + 圣金铜钟泛音 */
  public playGildForge(): void {
    this.duckAmbience(0.45);
    this.playPlink(block, { volume: 0.44, rate: 0.86, bus: 'ui', cooldownMs: 160 });
    this.playPlink(sparkle, { volume: 0.34, rate: 1.02, bus: 'ui', cooldownMs: 160 });
    this.playToneSweep(587.3, 880.0, 0.38, 'triangle', 0.14, 180, 'gild_forge_chime');
  }

  public playNova(): void {
    this.duckAmbience(0.32);
    this.playPlink(fireball, { volume: 0.42, rate: 0.88, cooldownMs: 150 });
  }

  /** 连拾经验宝石：温和中音区五声阶微升（限制最高倍率 1.16 杜绝刺耳高音！） */
  public playGem(): void {
    if (!this.canPlay('gem', 45)) return;
    const now = performance.now();
    this.gemCombo = now - this.lastGemAt < 1100 ? Math.min(6, this.gemCombo + 1) : 0;
    this.lastGemAt = now;
    const rates = [0.70, 0.76, 0.82, 0.90, 0.96, 1.04, 1.12];
    this.playPlink(gem, { volume: 0.24, rate: rates[this.gemCombo], bus: 'ui', cooldownMs: 40 });
  }

  public playCoin(): void {
    this.playPlink(coinSoft, { volume: 0.28, rate: 0.84, bus: 'ui', cooldownMs: 50 });
  }

  public playCoinBag(): void {
    this.playPlink(coinBag, { volume: 0.34, rate: 0.92, bus: 'ui', cooldownMs: 120 });
  }

  public playGameOver(): void {
    this.duckAmbience(1.1);
    this.playPlink(gameOver, { volume: 0.42, rate: 0.95, bus: 'ui', cooldownMs: 300 });
  }

  public playUiClick(): void {
    this.playPlink(clickSoft, { volume: 0.32, bus: 'ui', cooldownMs: 40 });
  }

  public playPortal(): void {
    this.duckAmbience(0.42);
    this.playPlink(teleport, { volume: 0.38, rate: 0.88, bus: 'ui', cooldownMs: 220 });
  }

  public playPlayerHurt(): void {
    this.duckAmbience(0.3);
    this.playPlink(hurt, { volume: 0.42, rate: 0.82, cooldownMs: 180 });
  }

  public playLevelUp(): void {
    this.duckAmbience(0.48);
    this.playPlink(levelUp, { volume: 0.38, rate: 0.88, bus: 'ui', cooldownMs: 200 });
  }

  public playChest(): void {
    this.duckAmbience(0.38);
    this.playPlink(chestOpen, { volume: 0.44, rate: 0.92, bus: 'ui', cooldownMs: 180 });
  }

  public playHeal(): void {
    this.playPlink(heal, { volume: 0.34, rate: 0.9, bus: 'ui', cooldownMs: 120 });
  }

  public playKeyPickup(): void {
    this.playPlink(key, { volume: 0.34, rate: 0.86, bus: 'ui', cooldownMs: 100 });
  }

  public playSave(): void {
    this.playPlink(save, { volume: 0.3, rate: 0.9, bus: 'ui', cooldownMs: 150 });
  }

  public playPause(paused: boolean): void {
    this.playPlink(paused ? pause : unpause, { volume: 0.28, bus: 'ui', cooldownMs: 80 });
  }

  // === V1.5 新怪物 / Boss / 瓦尔戈斯苍白雷霆专属物理合成音效 ===

  /** 硫磺火激光 / 扫射 / 风车射线蓄力或发射音 */
  public playLaserBeam(charging = false): void {
    if (charging) {
      this.playToneSweep(220, 480, 0.36, 'triangle', 0.14, 240, 'laser_charge');
    } else {
      this.duckAmbience(0.28);
      this.playToneSweep(520, 145, 0.34, 'triangle', 0.2, 180, 'laser_fire');
      this.playPlink(whoosh, { volume: 0.28, rate: 0.72, cooldownMs: 180 });
    }
  }

  /** 潜渊噬土虫下潜 / 破土声 */
  public playBurrow(emerge = false): void {
    if (emerge) {
      this.playPlink(crateBreak, { volume: 0.36, rate: 0.74, cooldownMs: 160 });
      this.playToneSweep(95, 210, 0.22, 'sine', 0.18, 160, 'burrow_out');
    } else {
      this.playToneSweep(185, 68, 0.26, 'triangle', 0.15, 160, 'burrow_in');
    }
  }

  /** 黑铁盾骑 / 逆星铜卫金属盾反叮声 */
  public playShieldReflect(): void {
    this.playToneSweep(660, 990, 0.12, 'triangle', 0.15, 95, 'shield_reflect');
    this.playPlink(block, { volume: 0.42, rate: 1.24, cooldownMs: 90 });
  }

  /** 忘却梦蛾吞弹蓄能低沉嗡鸣 */
  public playAbsorb(): void {
    this.playToneSweep(180, 320, 0.24, 'sine', 0.16, 180, 'absorb');
  }

  /** 溺潮歌姬双缺口推进潮墙拍岸声 */
  public playTideWave(): void {
    this.duckAmbience(0.42);
    this.playToneSweep(130, 56, 0.48, 'sine', 0.22, 320, 'tide_wave');
    this.playPlink(whoosh, { volume: 0.34, rate: 0.56, cooldownMs: 320 });
  }

  /** 双生束缚棱镜断链脆裂声 */
  public playLinkBreak(): void {
    this.playToneSweep(740, 260, 0.18, 'triangle', 0.16, 140, 'link_break');
    this.playPlink(sparkle, { volume: 0.28, rate: 0.78, cooldownMs: 140 });
  }

  /** 母神星骸护膜碎裂声（玻璃/结晶爆裂） */
  public playWardBreak(): void {
    this.duckAmbience(0.65);
    this.playPlink(crateBreak, { volume: 0.46, rate: 1.18, cooldownMs: 220 });
    this.playPlink(sparkle, { volume: 0.42, rate: 1.12, bus: 'ui', cooldownMs: 220 });
    this.playToneSweep(880, 210, 0.42, 'triangle', 0.18, 220, 'ward_break');
  }

  /** 裂穹盲主 · 瓦尔戈斯苍白神雷低频轰雷 */
  public playValgothThunder(): void {
    this.duckAmbience(0.55);
    this.playPlink(thunderFar, { volume: 0.62, rate: 0.68, cooldownMs: 180 });
    this.playPlink(lightning, { volume: 0.46, rate: 0.76, cooldownMs: 180 });
    this.playToneSweep(140, 42, 0.44, 'sine', 0.24, 180, 'valgoth_boom');
  }

  // === V1.6 第 10 层「雷狱穹顶」终章专属音效 ===

  /** 古铜避雷柱导雷充能共鸣（铜钟清响 + 升频电弧） */
  public playPylonCharge(): void {
    this.playToneSweep(310, 620, 0.32, 'triangle', 0.16, 180, 'pylon_charge');
    this.playPlink(sparkle, { volume: 0.36, rate: 1.04, bus: 'ui', cooldownMs: 180 });
  }

  /** 瓦尔戈斯 P2/P3 苍白雷狱风暴蓄能轰鸣 */
  public playSkybreakStorm(): void {
    this.duckAmbience(0.65);
    this.playPlink(thunderFar, { volume: 0.58, rate: 0.6, cooldownMs: 320 });
    this.playToneSweep(120, 48, 0.62, 'sine', 0.22, 320, 'skybreak_storm');
  }

  /** 双神皆陨 · 破晓黎明温暖宏大钟鸣 */
  public playTrueDawnBell(): void {
    this.duckAmbience(1.4);
    this.playPlink(victory, { volume: 0.46, rate: 0.94, bus: 'ui', cooldownMs: 400 });
    this.playToneSweep(261.6, 261.6, 1.2, 'sine', 0.18, 400, 'dawn_c');
    this.playToneSweep(329.6, 329.6, 1.15, 'triangle', 0.11, 400, 'dawn_e');
    this.playToneSweep(392.0, 523.2, 1.3, 'sine', 0.12, 400, 'dawn_g');
  }

  /** 轻量化温润正弦/三角扫频工具（经 sfxGain -> 温暖化 EQ 总线，杜绝刺耳锯齿） */
  private playToneSweep(
    startHz: number,
    endHz: number,
    durationSec: number,
    wave: 'sine' | 'triangle',
    peakGain: number,
    cooldownMs: number,
    cooldownKey: string
  ): void {
    if (this.muted || this.volume <= 0.01) return;
    if (!this.canPlay(cooldownKey, cooldownMs)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(Math.max(30, startHz), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endHz), now + durationSec);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + durationSec);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // 忽略高频并发音频异常
    }
  }

  public getAudioStatus(): {
    initialized: boolean;
    state: string;
    hasCompressor: boolean;
    hasReverb: boolean;
    scene: AudioScene;
    musicMuted: boolean;
    ambient: string | null;
  } {
    return {
      initialized: this.ctx !== null,
      state: this.ctx ? this.ctx.state : 'uninitialized',
      hasCompressor: this.compressor !== null,
      hasReverb: this.reverbInput !== null,
      scene: this.currentScene,
      musicMuted: this.musicMuted,
      ambient: this.activeAmbKind
    };
  }
}

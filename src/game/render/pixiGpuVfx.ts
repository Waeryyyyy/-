import { Container, Sprite, Texture } from 'pixi.js';
import type { ParticleInstance } from '../types';

export interface WebGLCameraTransform {
  camX: number;
  camY: number;
  camOffsetY: number;
  scale: number;
  viewW: number;
  viewH: number;
}

export interface GpuEmitterPoint {
  x: number;
  y: number;
  /** 发光主色（0xRRGGBB） */
  color: number;
  /** 辉光半径（世界像素） */
  radius: number;
  /** 辉光强度 0.2 ~ 1.2 */
  intensity?: number;
  /** 是否持续向上飘散火星/星屑 */
  sparks?: boolean;
  /** 火焰抖动相位种子 */
  seed?: number;
}

interface AmbientMote {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  baseAlpha: number;
  colorIndex: number;
}

const MAX_COMBAT_SPRITES = 420;
const MAX_EMITTER_HALOS = 24;
const SPARKS_PER_EMITTER = 5;
const MAX_EMITTER_SPARKS = MAX_EMITTER_HALOS * SPARKS_PER_EMITTER;
const AMBIENT_MOTE_COUNT = 68;

const THEME_PALETTES: Record<string, number[]> = {
  lobby: [0xffb85c, 0xff7b29, 0xffe49e, 0x6ce8ff],
  crypt: [0xffc46b, 0xff8c38, 0xe8b054, 0xffe29a],
  ossuary: [0x9bf4ff, 0x62d4ff, 0xd9fbff, 0x70b8ff],
  abyss: [0xff6b2b, 0xffa63d, 0xff3b4e, 0xffd275],
  rift: [0x8ff7ff, 0xb88cff, 0x6be0ff, 0xff9ce6],
  cat_den: [0xffc4dc, 0xffe6a3, 0xff9ec4, 0xffffff]
};

function parseCssColorToHex(color: string): number {
  if (!color) return 0xffffff;
  if (color.startsWith('#')) {
    const raw = color.slice(1);
    if (raw.length === 3) {
      const r = parseInt(raw[0] + raw[0], 16);
      const g = parseInt(raw[1] + raw[1], 16);
      const b = parseInt(raw[2] + raw[2], 16);
      return (r << 16) | (g << 8) | b;
    }
    const parsed = parseInt(raw.slice(0, 6), 16);
    return Number.isNaN(parsed) ? 0xffffff : parsed;
  }
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    const r = Math.min(255, parseInt(m[1], 10));
    const g = Math.min(255, parseInt(m[2], 10));
    const b = Math.min(255, parseInt(m[3], 10));
    return (r << 16) | (g << 8) | b;
  }
  return 0xffffff;
}

function createSoftGlowTexture(): Texture {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.82)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.28)');
    grad.addColorStop(0.76, 'rgba(255,255,255,0.06)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  return Texture.from(c);
}

function createSparkStreakTexture(): Texture {
  const w = 64;
  const h = 20;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(1, h / w);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.86)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.20)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return Texture.from(c);
}

function createRingTexture(): Texture {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, half * 0.62, half, half, half);
    grad.addColorStop(0.0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.72, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.fill();
  }
  return Texture.from(c);
}

/**
 * PixiJS 原生 GPU 加法特效层（PC 高画质版）
 * - 世界坐标锚定的火盆/提灯/星门体积光晕 + 持续上升摇曳的炽热火星
 * - 对象池零 GC 渲染战斗火花、余烬、冲击光环与斩击十字高光（全 GPU `add` 混合）
 * - 主题飘浮氛围微尘/冰晶/星屑，与冷暖暗场光照融为一体
 */
export class PixiGpuVfxLayer {
  public readonly container = new Container();

  private glowTex: Texture;
  private streakTex: Texture;
  private ringTex: Texture;
  private emitterHalos: Sprite[] = [];
  private emitterSparks: Sprite[] = [];
  private combatPool: Sprite[] = [];
  private ambientSprites: Sprite[] = [];
  private ambientMotes: AmbientMote[] = [];
  private colorCache = new Map<string, number>();
  private lastNowSec = 0;

  constructor() {
    this.glowTex = createSoftGlowTexture();
    this.streakTex = createSparkStreakTexture();
    this.ringTex = createRingTexture();

    // 1. 世界光源发射器光晕池（火盆、商铺提灯、营火、星门、祭坛水晶）
    for (let i = 0; i < MAX_EMITTER_HALOS; i++) {
      const sp = new Sprite(this.glowTex);
      sp.anchor.set(0.5);
      sp.blendMode = 'add';
      sp.visible = false;
      this.emitterHalos.push(sp);
      this.container.addChild(sp);
    }

    // 2. 发射器上升火星/星屑池
    for (let i = 0; i < MAX_EMITTER_SPARKS; i++) {
      const sp = new Sprite(this.glowTex);
      sp.anchor.set(0.5);
      sp.blendMode = 'add';
      sp.visible = false;
      this.emitterSparks.push(sp);
      this.container.addChild(sp);
    }

    // 3. 战斗高能粒子池
    for (let i = 0; i < MAX_COMBAT_SPRITES; i++) {
      const sp = new Sprite(this.glowTex);
      sp.anchor.set(0.5);
      sp.blendMode = 'add';
      sp.visible = false;
      this.combatPool.push(sp);
      this.container.addChild(sp);
    }

    // 4. 全屏氛围微尘/冰晶/星屑池
    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const sp = new Sprite(this.glowTex);
      sp.anchor.set(0.5);
      sp.blendMode = 'add';
      sp.visible = true;
      this.ambientSprites.push(sp);
      this.container.addChild(sp);

      this.ambientMotes.push({
        nx: (i * 0.61803398875) % 1,
        ny: ((i * 0.38196601125) + 0.13) % 1,
        vx: ((i % 7) - 3) * 0.006,
        vy: -(0.013 + (i % 5) * 0.0055),
        size: 5 + (i % 4) * 3.8,
        phase: i * 1.37,
        speed: 1.6 + (i % 4) * 0.6,
        baseAlpha: 0.22 + (i % 3) * 0.09,
        colorIndex: i % 4
      });
    }
  }

  private getHex(color: string): number {
    let hex = this.colorCache.get(color);
    if (hex === undefined) {
      hex = parseCssColorToHex(color);
      if (this.colorCache.size > 128) this.colorCache.clear();
      this.colorCache.set(color, hex);
    }
    return hex;
  }

  public static isGpuHandledParticle(pt: ParticleInstance): boolean {
    const kind = pt.kind ?? 'pixel';
    return (
      Boolean(pt.additive) ||
      kind === 'spark' ||
      kind === 'ember' ||
      kind === 'ring' ||
      kind === 'slash_mark'
    );
  }

  public update(
    particles: ParticleInstance[],
    camera: WebGLCameraTransform,
    theme: string,
    isCatDen: boolean,
    nowSec: number,
    emitters?: GpuEmitterPoint[],
    balancedMode = false
  ): void {
    const dt = this.lastNowSec > 0 ? Math.min(0.05, Math.max(0, nowSec - this.lastNowSec)) : 0.016;
    this.lastNowSec = nowSec;

    const halfW = camera.viewW * 0.5;
    const halfH = camera.viewH * 0.5 + camera.camOffsetY;
    const scale = camera.scale;
    const sparksPerEmitter = balancedMode ? 2 : SPARKS_PER_EMITTER;
    const moteCap = balancedMode ? Math.floor(AMBIENT_MOTE_COUNT * 0.5) : AMBIENT_MOTE_COUNT;
    const combatCap = balancedMode ? 180 : MAX_COMBAT_SPRITES;

    // 1. 更新世界坐标火盆/灯笼/星门 GPU 光晕 + 上升火星
    let haloUsed = 0;
    let sparkUsed = 0;
    if (emitters && emitters.length > 0) {
      for (let i = 0; i < emitters.length && haloUsed < MAX_EMITTER_HALOS; i++) {
        const em = emitters[i];
        const sx = halfW + (em.x - camera.camX) * scale;
        const sy = halfH + (em.y - camera.camY) * scale;
        const rPx = em.radius * scale;
        if (sx < -rPx || sx > camera.viewW + rPx || sy < -rPx || sy > camera.viewH + rPx) {
          continue;
        }

        const seed = em.seed ?? i * 2.31;
        const flicker = 0.92 + Math.sin(nowSec * 8.5 + seed) * 0.05 + Math.sin(nowSec * 15.7 + seed * 1.7) * 0.03;
        const halo = this.emitterHalos[haloUsed++];
        halo.x = sx;
        halo.y = sy;
        halo.width = rPx * 2.0 * flicker;
        halo.height = rPx * 1.72 * flicker;
        halo.tint = em.color;
        halo.alpha = Math.min(0.42, (em.intensity ?? 0.65) * 0.34 * flicker);
        halo.visible = true;

        if (em.sparks) {
          for (let s = 0; s < sparksPerEmitter && sparkUsed < MAX_EMITTER_SPARKS; s++) {
            const cycle = ((nowSec * (0.48 + (s % 3) * 0.14) + seed * 0.37 + s * 0.21) % 1 + 1) % 1;
            const rise = cycle * (34 + (s % 3) * 14) * scale;
            const sway = Math.sin(nowSec * (3.2 + s) + seed + s * 1.9) * (6 + s * 2.2) * scale * cycle;
            const sp = this.emitterSparks[sparkUsed++];
            const sz = (5.5 - cycle * 3.5) * Math.max(0.85, scale * 0.85);
            sp.x = sx + sway + (s - 2) * 3.2 * scale;
            sp.y = sy - 6 * scale - rise;
            sp.width = sz;
            sp.height = sz * 1.35;
            sp.tint = cycle < 0.35 ? 0xfff0a8 : em.color;
            sp.alpha = Math.sin(cycle * Math.PI) * 0.92;
            sp.visible = true;
          }
        }
      }
    }

    for (let i = haloUsed; i < MAX_EMITTER_HALOS; i++) {
      if (!this.emitterHalos[i].visible) break;
      this.emitterHalos[i].visible = false;
    }
    for (let i = sparkUsed; i < MAX_EMITTER_SPARKS; i++) {
      if (!this.emitterSparks[i].visible) break;
      this.emitterSparks[i].visible = false;
    }

    // 2. 主题氛围 GPU 飘浮微尘 / 火星 / 冰晶 / 星屑
    const paletteKey = isCatDen ? 'cat_den' : theme;
    const palette = THEME_PALETTES[paletteKey] ?? THEME_PALETTES.crypt;
    const isFallingSnow = paletteKey === 'ossuary';

    for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
      const sp = this.ambientSprites[i];
      if (i >= moteCap) {
        sp.visible = false;
        continue;
      }
      sp.visible = true;
      const m = this.ambientMotes[i];
      const vy = isFallingSnow ? Math.abs(m.vy) * 1.15 : m.vy;
      m.nx = (m.nx + (m.vx + Math.sin(nowSec * 0.9 + m.phase) * 0.0045) * dt + 1) % 1;
      m.ny = (m.ny + vy * dt + 1) % 1;

      const pulse = 0.55 + 0.45 * Math.sin(nowSec * m.speed + m.phase);
      const sx = m.nx * camera.viewW;
      const sy = m.ny * camera.viewH;
      const diameter = m.size * (0.78 + pulse * 0.45);

      sp.x = sx;
      sp.y = sy;
      sp.width = diameter;
      sp.height = diameter;
      sp.tint = palette[m.colorIndex % palette.length];
      sp.alpha = m.baseAlpha * (0.45 + pulse * 0.78);
    }

    // 3. 战斗高能粒子（定向火花 / 斩击十字 / 冲击光环 / 重力余烬 / 加法光点）
    let used = 0;
    for (let i = 0; i < particles.length && used < combatCap; i++) {
      const pt = particles[i];
      if (!PixiGpuVfxLayer.isGpuHandledParticle(pt)) continue;

      const ratio = Math.max(0, pt.life / Math.max(0.0001, pt.maxLife));
      if (ratio <= 0.005) continue;

      const sx = halfW + (pt.x - camera.camX) * scale;
      const sy = halfH + (pt.y - camera.camY) * scale;
      if (sx < -120 || sx > camera.viewW + 120 || sy < -120 || sy > camera.viewH + 120) {
        continue;
      }

      const kind = pt.kind ?? 'pixel';
      const hex = this.getHex(pt.color);

      if (kind === 'spark') {
        const sp = this.combatPool[used++];
        const len = Math.max(9, (pt.length ?? 11) * (0.45 + ratio * 0.98) * scale);
        const thickness = Math.max(3.8, pt.size * (0.95 + ratio * 1.15) * scale);
        sp.texture = this.streakTex;
        sp.x = sx;
        sp.y = sy;
        sp.rotation = Math.atan2(pt.vy, pt.vx);
        sp.width = len * 1.75;
        sp.height = thickness * 2.0;
        sp.tint = hex;
        sp.alpha = Math.min(1, ratio * 1.35);
        sp.visible = true;
      } else if (kind === 'ring') {
        const sp = this.combatPool[used++];
        const progress = 1 - ratio;
        const radius = Math.max(
          4,
          (pt.maxRadius ?? 28) * (0.25 + 0.75 * (1 - (1 - progress) * (1 - progress))) * scale
        );
        sp.texture = this.ringTex;
        sp.x = sx;
        sp.y = sy;
        sp.rotation = 0;
        sp.width = radius * 2.2;
        sp.height = radius * 2.2;
        sp.tint = hex;
        sp.alpha = Math.min(1, ratio * 0.94);
        sp.visible = true;
      } else if (kind === 'slash_mark') {
        const arm = Math.max(9, pt.size * (0.88 + (1 - ratio) * 0.7) * scale);
        const angle = pt.angle ?? 0;

        const spMain = this.combatPool[used++];
        spMain.texture = this.streakTex;
        spMain.x = sx;
        spMain.y = sy;
        spMain.rotation = angle;
        spMain.width = arm * 2.95;
        spMain.height = Math.max(4.5, arm * 0.46 * ratio);
        spMain.tint = hex;
        spMain.alpha = Math.min(1, ratio * 1.4);
        spMain.visible = true;

        if (used < MAX_COMBAT_SPRITES) {
          const spCross = this.combatPool[used++];
          spCross.texture = this.streakTex;
          spCross.x = sx;
          spCross.y = sy;
          spCross.rotation = angle + Math.PI * 0.5;
          spCross.width = arm * 1.65;
          spCross.height = Math.max(3.5, arm * 0.36 * ratio);
          spCross.tint = 0xffffff;
          spCross.alpha = Math.min(1, ratio * 1.15);
          spCross.visible = true;
        }
      } else if (kind === 'ember') {
        const sp = this.combatPool[used++];
        const d = Math.max(5.5, pt.size * (1.85 + ratio * 1.45) * scale);
        sp.texture = this.glowTex;
        sp.x = sx;
        sp.y = sy;
        sp.rotation = 0;
        sp.width = d;
        sp.height = d;
        sp.tint = hex;
        sp.alpha = Math.min(1, ratio * 1.2);
        sp.visible = true;
      } else {
        const sp = this.combatPool[used++];
        const d = Math.max(5, pt.size * 2.2 * scale);
        sp.texture = this.glowTex;
        sp.x = sx;
        sp.y = sy;
        sp.rotation = 0;
        sp.width = d;
        sp.height = d;
        sp.tint = hex;
        sp.alpha = Math.min(0.96, ratio * 1.1);
        sp.visible = true;
      }
    }

    for (let i = used; i < MAX_COMBAT_SPRITES; i++) {
      const sp = this.combatPool[i];
      if (!sp.visible) break;
      sp.visible = false;
    }
  }

  public destroy(): void {
    this.container.destroy({ children: true });
    this.glowTex.destroy(true);
    this.streakTex.destroy(true);
    this.ringTex.destroy(true);
    this.emitterHalos = [];
    this.emitterSparks = [];
    this.combatPool = [];
    this.ambientSprites = [];
  }
}

/**
 * V2.2 怪物与 Boss 精灵统一后期管线（spriteGrade）
 * - 批次色温/饱和度/亮度一次性离屏烘焙缓存（零每帧 filter 开销）
 * - 双层椭圆接地接触阴影 + 暖羊皮受击闪光与挤压参数
 * - 零随机调用、DOM 安全检测、ctx.save/restore 严格闭合
 */

export type SpriteBatchId = 'early' | 'late_r8' | 'v15' | 'v16' | 'v22_hd';

export interface SpriteGradeConfig {
  sat: number;
  bright: number;
  contrast: number;
  tintHex: string;
  tintAlpha: number;
}

export const BATCH_GRADE_TABLE: Record<SpriteBatchId, SpriteGradeConfig> = {
  early: { sat: 0.82, bright: 0.90, contrast: 1.02, tintHex: '#df7e38', tintAlpha: 0.08 },
  late_r8: { sat: 0.94, bright: 0.95, contrast: 1.08, tintHex: '#8fd4de', tintAlpha: 0.05 },
  v15: { sat: 0.92, bright: 0.96, contrast: 1.04, tintHex: '#151319', tintAlpha: 0.03 },
  v16: { sat: 1.0, bright: 1.0, contrast: 1.02, tintHex: '#8fd4de', tintAlpha: 0.03 },
  v22_hd: { sat: 0.98, bright: 0.98, contrast: 1.04, tintHex: '#b8924e', tintAlpha: 0.02 }
};

export const HIT_FLASH_WARM_HEX = '#f5ebdc';

const LATE_R8_IDS = new Set<string>([
  'drowned_acolyte',
  'silk_skeleton',
  'brass_sentinel',
  'tide_choirist',
  'prism_eye',
  'dream_moth',
  'boss_warden',
  'boss_reaper',
  'boss_eye',
  'boss_sirena',
  'boss_mara',
  'boss_august',
  'boss_chorus',
  'boss_mother'
]);

const V15_IDS = new Set<string>(['burrow_worm', 'tether_prism']);
const V22_HD_IDS = new Set<string>(['slime', 'bat', 'skeleton', 'knight', 'acolyte', 'dream_moth', 'mirror_warden', 'gulper_sac', 'mine_weaver', 'effigy_binder', 'boss_bell', 'boss_vesper', 'boss_orig_bell']);

export function getEnemyBatch(enemyId: string, hasV22Override = false): SpriteBatchId {
  if (hasV22Override || V22_HD_IDS.has(enemyId)) return 'v22_hd';
  if (enemyId === 'boss_valgoth') return 'v16';
  if (V15_IDS.has(enemyId)) return 'v15';
  if (LATE_R8_IDS.has(enemyId)) return 'late_r8';
  return 'early';
}

const MAX_CACHE_ENTRIES = 160;
const gradedCache = new Map<string, HTMLCanvasElement>();

function getSourceDims(source: HTMLCanvasElement | HTMLImageElement): { w: number; h: number } {
  if ('naturalWidth' in source) {
    return { w: source.naturalWidth || source.width, h: source.naturalHeight || source.height };
  }
  return { w: source.width, h: source.height };
}

/** 离屏一次性烘焙调色 + 微染缓存（无 DOM 环境安全原样返回） */
export function getGradedSpriteCanvas(
  source: HTMLCanvasElement | HTMLImageElement,
  cacheKey: string,
  batch: SpriteBatchId
): HTMLCanvasElement | HTMLImageElement {
  if (typeof document === 'undefined') return source;
  const key = `${batch}:${cacheKey}`;
  const existing = gradedCache.get(key);
  if (existing) {
    // 简易 LRU：刷新命中项到队尾
    gradedCache.delete(key);
    gradedCache.set(key, existing);
    return existing;
  }

  const { w, h } = getSourceDims(source);
  if (w <= 0 || h <= 0) return source;

  const grade = BATCH_GRADE_TABLE[batch];
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return source;

  octx.save();
  try {
    octx.filter = `saturate(${grade.sat}) brightness(${grade.bright}) contrast(${grade.contrast})`;
  } catch {
    // 旧环境忽略 filter，保留微染层
  }
  octx.drawImage(source, 0, 0, w, h);
  try {
    octx.filter = 'none';
  } catch {
    // 忽略
  }

  if (grade.tintAlpha > 0) {
    octx.globalCompositeOperation = 'source-atop';
    octx.globalAlpha = grade.tintAlpha;
    octx.fillStyle = grade.tintHex;
    octx.fillRect(0, 0, w, h);
  }
  octx.restore();

  if (gradedCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = gradedCache.keys().next().value;
    if (oldestKey !== undefined) {
      gradedCache.delete(oldestKey);
    }
  }
  gradedCache.set(key, off);
  return off;
}

/** 双层椭圆接地接触阴影（消除地面怪/漂浮怪的“贴纸漂浮感”） */
export function drawGroundedShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opts?: { floating?: boolean; hoverOffset?: number; boss?: boolean }
): void {
  const floating = Boolean(opts?.floating);
  const hoverOffset = opts?.hoverOffset ?? 0;
  const bossScale = opts?.boss ? 1.12 : 1.0;

  // 漂浮怪阴影下移 +10px，并随悬停高度缩放到 0.55~0.85
  const heightNorm = Math.min(1, Math.max(0, Math.abs(hoverOffset) / 14));
  const floatScale = floating ? 0.85 - heightNorm * 0.3 : 1.0;
  const shadowY = y + (floating ? 10 : 0);
  const r = Math.max(4, radius * bossScale * floatScale);

  ctx.save();
  ctx.fillStyle = floating ? 'rgba(12, 9, 16, 0.22)' : 'rgba(12, 9, 16, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x, shadowY, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = floating ? 'rgba(10, 8, 14, 0.38)' : 'rgba(10, 8, 14, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, shadowY, r * 0.62, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 受击挤压弹性回归（峰值 1.14 × 0.88 → 1.0 × 1.0） */
export function getHitSquashScale(hitSquashTimer: number, maxDur = 0.08): { sx: number; sy: number } {
  if (hitSquashTimer <= 0 || maxDur <= 0) {
    return { sx: 1, sy: 1 };
  }
  const t = Math.min(1, Math.max(0, hitSquashTimer / maxDur));
  // 缓出回归，首帧即达峰值挤压
  const ease = t * t;
  return {
    sx: 1 + 0.14 * ease,
    sy: 1 - 0.12 * ease
  };
}

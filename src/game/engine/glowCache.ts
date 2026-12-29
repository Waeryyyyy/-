/**
 * V1.5 离屏径向光晕缓存（glowCache.ts）
 * 目的：消除 Canvas 2D 热路径每帧重复调用 ctx.createRadialGradient(...) 导致的 GC 抖动与性能开销。
 * 用法：drawCachedGlow(ctx, x, y, radius, color, alpha?)
 */

const MAX_CACHE_ENTRIES = 96;
const glowSpriteCache = new Map<string, HTMLCanvasElement>();

/** 解析常见 #RRGGBB 或 rgb/rgba 颜色为 r,g,b */
function parseRgb(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith('#')) {
    const hex = c.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16) || 255,
        parseInt(hex[1] + hex[1], 16) || 255,
        parseInt(hex[2] + hex[2], 16) || 255
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16) || 0,
        parseInt(hex.slice(2, 4), 16) || 0,
        parseInt(hex.slice(4, 6), 16) || 0
      ];
    }
  }
  const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    return [Number(m[1]) || 0, Number(m[2]) || 0, Number(m[3]) || 0];
  }
  return [255, 224, 150];
}

/** 获取指定颜色与量化半径的离屏径向光晕精灵（自动 LRU 控容） */
export function getGlowSprite(color: string, radius: number, midStop = 0.5): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const qRadius = Math.max(8, Math.min(256, Math.round(radius / 4) * 4));
  const qMid = Math.round(midStop * 10) / 10;
  const key = `${color}|${qRadius}|${qMid}`;
  const cached = glowSpriteCache.get(key);
  if (cached) return cached;

  if (glowSpriteCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = glowSpriteCache.keys().next().value;
    if (oldestKey !== undefined) glowSpriteCache.delete(oldestKey);
  }

  const size = qRadius * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const gctx = canvas.getContext('2d');
  if (!gctx) return null;

  const [r, g, b] = parseRgb(color);
  const grad = gctx.createRadialGradient(qRadius, qRadius, 0, qRadius, qRadius, qRadius);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(qMid, `rgba(${r}, ${g}, ${b}, 0.42)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);

  glowSpriteCache.set(key, canvas);
  return canvas;
}

/** 在指定坐标绘制缓存径向光晕（零每帧 Gradient 分配） */
export function drawCachedGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 0.65,
  midStop = 0.5
): void {
  if (radius <= 1 || alpha <= 0.005) return;
  const sprite = getGlowSprite(color, radius, midStop);
  if (!sprite) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = prevAlpha;
}

/** 在指定坐标绘制缓存环形光晕（内空外淡，用于护盾/预警环） */
export function drawCachedRingGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 0.55
): void {
  drawCachedGlow(ctx, x, y, radius, color, alpha, 0.7);
}

/**
 * 精品独立游戏级 2D 大气光影与接触阴影工具
 * 采用物理逆平方衰减（Inverse-Square Falloff）+ screen/lighter 混色 + 色温过渡：
 * 彻底消除生硬同心圆贴纸感，让火光、提灯、门洞溢光与传送门星涡自然融入暗黑石砖。
 */

export interface SteppedLightOptions {
  /** 兼容旧参数（已升级为连续物理逆平方多段渐变，保留签名以兼容所有调用点） */
  steps?: number;
  /** 外围空气散射增强系数（0~0.35） */
  softRimAlpha?: number;
  /** 是否在光源中心叠加柔和高光火心 */
  drawCore?: boolean;
  /** 中心高光核半径比例（相对总半径） */
  coreRatio?: number;
  /** 垂直压扁比例（如地面受光椭圆可用 0.55~0.85，默认 1） */
  squashY?: number;
  /** 混色模式（默认 'screen'，柔和提亮暗部不泛白；局部强辉光可用 'lighter'） */
  blendMode?: 'screen' | 'lighter';
}

const rgbCache = new Map<string, [number, number, number]>();
const hexToRgbCache = new Map<string, string>();

function parseRgb(rgb: string): [number, number, number] {
  const cached = rgbCache.get(rgb);
  if (cached) return cached;
  const parts = rgb.split(',');
  const r = Math.max(0, Math.min(255, Math.round(Number(parts[0]) || 255)));
  const g = Math.max(0, Math.min(255, Math.round(Number(parts[1]) || 200)));
  const b = Math.max(0, Math.min(255, Math.round(Number(parts[2]) || 120)));
  const parsed: [number, number, number] = [r, g, b];
  rgbCache.set(rgb, parsed);
  return parsed;
}

/** 将 #rrggbb 十六进制颜色转换为 'r, g, b' 字符串（带缓存，零每帧分配） */
export function hexToRgbStr(hex: string): string {
  const cached = hexToRgbCache.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  let result = '230, 188, 106';
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      result = `${r}, ${g}, ${b}`;
    }
  }
  hexToRgbCache.set(hex, result);
  return result;
}

const LIGHT_STAMP_SIZE = 128;
const CORE_STAMP_SIZE = 64;
const SHADOW_STAMP_SIZE = 128;
const MAX_STAMP_CACHE = 64;

const lightStampCache = new Map<string, HTMLCanvasElement>();
const coreStampCache = new Map<string, HTMLCanvasElement>();
let contactShadowStamp: HTMLCanvasElement | null = null;

function createOffscreenCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function getLightStamp(r: number, g: number, b: number): HTMLCanvasElement | null {
  const key = `${r},${g},${b}`;
  const cached = lightStampCache.get(key);
  if (cached) return cached;

  const canvas = createOffscreenCanvas(LIGHT_STAMP_SIZE);
  if (!canvas) return null;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  const half = LIGHT_STAMP_SIZE / 2;
  const hotR = Math.min(255, Math.round(r + (255 - r) * 0.42));
  const hotG = Math.min(255, Math.round(g + (248 - g) * 0.34));
  const hotB = Math.min(255, Math.round(b + (228 - b) * 0.22));
  const tailR = Math.round(r * 0.84);
  const tailG = Math.round(g * 0.72);
  const tailB = Math.round(b * 0.76);

  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${hotR}, ${hotG}, ${hotB}, 1)`);
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.66)`);
  grad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, 0.27)`);
  grad.addColorStop(0.7, `rgba(${tailR}, ${tailG}, ${tailB}, 0.075)`);
  grad.addColorStop(1, `rgba(${tailR}, ${tailG}, ${tailB}, 0)`);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, LIGHT_STAMP_SIZE, LIGHT_STAMP_SIZE);

  if (lightStampCache.size >= MAX_STAMP_CACHE) {
    const firstKey = lightStampCache.keys().next().value;
    if (firstKey !== undefined) lightStampCache.delete(firstKey);
  }
  lightStampCache.set(key, canvas);
  return canvas;
}

function getCoreStamp(r: number, g: number, b: number): HTMLCanvasElement | null {
  const key = `${r},${g},${b}`;
  const cached = coreStampCache.get(key);
  if (cached) return cached;

  const canvas = createOffscreenCanvas(CORE_STAMP_SIZE);
  if (!canvas) return null;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  const half = CORE_STAMP_SIZE / 2;
  const hotR = Math.min(255, Math.round(r + (255 - r) * 0.42));
  const hotG = Math.min(255, Math.round(g + (248 - g) * 0.34));
  const hotB = Math.min(255, Math.round(b + (228 - b) * 0.22));

  const grad = sctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 248, 228, 1)');
  grad.addColorStop(0.45, `rgba(${hotR}, ${hotG}, ${hotB}, 0.42)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, CORE_STAMP_SIZE, CORE_STAMP_SIZE);

  if (coreStampCache.size >= MAX_STAMP_CACHE) {
    const firstKey = coreStampCache.keys().next().value;
    if (firstKey !== undefined) coreStampCache.delete(firstKey);
  }
  coreStampCache.set(key, canvas);
  return canvas;
}

function getContactShadowStamp(): HTMLCanvasElement | null {
  if (contactShadowStamp) return contactShadowStamp;
  const canvas = createOffscreenCanvas(SHADOW_STAMP_SIZE);
  if (!canvas) return null;
  const sctx = canvas.getContext('2d');
  if (!sctx) return null;

  const half = SHADOW_STAMP_SIZE / 2;
  const grad = sctx.createRadialGradient(half, half, half * 0.1, half, half, half);
  grad.addColorStop(0, 'rgba(4, 5, 10, 1)');
  grad.addColorStop(0.58, 'rgba(5, 6, 12, 0.54)');
  grad.addColorStop(1, 'rgba(5, 6, 12, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, SHADOW_STAMP_SIZE, SHADOW_STAMP_SIZE);
  contactShadowStamp = canvas;
  return canvas;
}

/**
 * 绘制自然物理衰减的点光源光晕（Inverse-Square Atmospheric Light Pool）
 * 使用离屏印章缓存替代每帧 createRadialGradient 分配，保持像素级一致观感的同时大幅降低 CPU/GC 开销。
 */
export function drawSteppedLightPool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: string,
  maxAlpha: number,
  options: SteppedLightOptions = {}
): void {
  if (radius <= 1 || maxAlpha <= 0.002) return;
  const squashY = options.squashY ?? 1;
  const softRimBoost = Math.min(0.28, Math.max(0, options.softRimAlpha ?? 0));
  const [r, g, b] = parseRgb(rgb);

  // screen 混色在深色石砖上比 source-over 更通透，适当克制峰值避免发白
  const peak = Math.min(0.72, maxAlpha * 0.92 + softRimBoost * 0.35);
  const outerR = radius * (softRimBoost > 0.01 ? 1.14 : 1.04);
  const outerRy = outerR * squashY;

  const prevAlpha = ctx.globalAlpha;
  const prevComp = ctx.globalCompositeOperation;
  const prevSmooth = ctx.imageSmoothingEnabled;

  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = options.blendMode ?? 'screen';

  const lightStamp = getLightStamp(r, g, b);
  if (lightStamp) {
    ctx.globalAlpha = prevAlpha * peak;
    ctx.drawImage(lightStamp, x - outerR, y - outerRy, outerR * 2, outerRy * 2);
  }

  // 可选中心火心柔光核（使用柔和径向叠加而非硬边圆片）
  if (options.drawCore) {
    const coreR = Math.max(5, radius * (options.coreRatio ?? 0.14) * 1.55);
    const coreRy = coreR * squashY;
    const corePeak = Math.min(0.55, maxAlpha * 0.9);
    const coreStamp = getCoreStamp(r, g, b);
    if (coreStamp) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = prevAlpha * corePeak;
      ctx.drawImage(coreStamp, x - coreR, y - coreRy, coreR * 2, coreRy * 2);
    }
  }

  ctx.globalAlpha = prevAlpha;
  ctx.globalCompositeOperation = prevComp;
  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * 绘制柔和羽化的接触阴影（Contact Shadow）
 * 复用预烘焙离屏柔化阴影印章，避免每帧每个实体触发 save/restore + createRadialGradient。
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.46
): void {
  if (rx <= 1 || ry <= 1 || alpha <= 0.002) return;
  const stamp = getContactShadowStamp();
  if (!stamp) return;
  const prevAlpha = ctx.globalAlpha;
  const prevSmooth = ctx.imageSmoothingEnabled;
  const drawRx = rx * 1.18;
  const drawRy = ry * 1.18;
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = prevAlpha * Math.min(0.85, alpha);
  ctx.drawImage(stamp, x + 1.5 - drawRx, y + 1 - drawRy, drawRx * 2, drawRy * 2);
  ctx.globalAlpha = prevAlpha;
  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * 绘制房间拱门内的纵深阴影通道与投射到地面的定向光束（Door Light Spill）
 * 替代廉价的纯色发光矩形框，让门洞呈现真实的深邃感与溢出地面的微光
 */
export function drawDoorArchInteriorAndSpill(
  ctx: CanvasRenderingContext2D,
  dir: 'up' | 'down' | 'left' | 'right',
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
  colorHex: string,
  isOpen: boolean,
  nowSec: number,
  phase = 0
): void {
  const rgb = hexToRgbStr(colorHex);
  const [r, g, b] = parseRgb(rgb);
  const breath = 0.88 + Math.sin(nowSec * 2.6 + phase) * 0.12;
  const cx = innerX + innerW * 0.5;
  const cy = innerY + innerH * 0.5;

  ctx.save();

  // 1. 门洞内部深邃走廊渐变（外侧极暗、内门槛处微亮，立体感远胜纯色矩形）
  let depthGrad: CanvasGradient;
  if (dir === 'up') {
    depthGrad = ctx.createLinearGradient(cx, innerY, cx, innerY + innerH);
  } else if (dir === 'down') {
    depthGrad = ctx.createLinearGradient(cx, innerY + innerH, cx, innerY);
  } else if (dir === 'left') {
    depthGrad = ctx.createLinearGradient(innerX, cy, innerX + innerW, cy);
  } else {
    depthGrad = ctx.createLinearGradient(innerX + innerW, cy, innerX, cy);
  }
  depthGrad.addColorStop(0, isOpen ? '#04060a' : '#120509');
  depthGrad.addColorStop(0.55, isOpen ? '#0a0d16' : '#210912');
  depthGrad.addColorStop(
    1,
    `rgba(${r}, ${g}, ${b}, ${((isOpen ? 0.22 : 0.26) * breath).toFixed(3)})`
  );
  ctx.fillStyle = depthGrad;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // 2. 投射到房间地砖的梯形柔光溢射（screen 混色，紧贴门槛自然散开）
  ctx.globalCompositeOperation = 'screen';
  const spillLen = isOpen ? 56 : 36;
  const spread = isOpen ? 24 : 14;
  const spillAlpha = (isOpen ? 0.19 : 0.16) * breath;

  let sx = cx;
  let sy = cy;
  let ex = cx;
  let ey = cy;
  ctx.beginPath();
  if (dir === 'up') {
    sy = innerY + innerH;
    ey = sy + spillLen;
    ctx.moveTo(innerX + 2, sy);
    ctx.lineTo(innerX + innerW - 2, sy);
    ctx.lineTo(innerX + innerW + spread, ey);
    ctx.lineTo(innerX - spread, ey);
  } else if (dir === 'down') {
    sy = innerY;
    ey = sy - spillLen;
    ctx.moveTo(innerX + 2, sy);
    ctx.lineTo(innerX + innerW - 2, sy);
    ctx.lineTo(innerX + innerW + spread, ey);
    ctx.lineTo(innerX - spread, ey);
  } else if (dir === 'left') {
    sx = innerX + innerW;
    ex = sx + spillLen;
    ctx.moveTo(sx, innerY + 2);
    ctx.lineTo(sx, innerY + innerH - 2);
    ctx.lineTo(ex, innerY + innerH + spread);
    ctx.lineTo(ex, innerY - spread);
  } else {
    sx = innerX;
    ex = sx - spillLen;
    ctx.moveTo(sx, innerY + 2);
    ctx.lineTo(sx, innerY + innerH - 2);
    ctx.lineTo(ex, innerY + innerH + spread);
    ctx.lineTo(ex, innerY - spread);
  }
  ctx.closePath();

  const spillGrad = ctx.createLinearGradient(sx, sy, ex, ey);
  spillGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${spillAlpha.toFixed(3)})`);
  spillGrad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${(spillAlpha * 0.42).toFixed(3)})`);
  spillGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = spillGrad;
  ctx.fill();

  // 3. 门槛石沿微弱反光边线（勾勒出石门槛的受光质感）
  ctx.globalCompositeOperation = 'lighter';
  const rimGrad =
    dir === 'up' || dir === 'down'
      ? ctx.createLinearGradient(innerX, sy, innerX + innerW, sy)
      : ctx.createLinearGradient(sx, innerY, sx, innerY + innerH);
  rimGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
  rimGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${(0.34 * breath).toFixed(3)})`);
  rimGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (dir === 'up' || dir === 'down') {
    ctx.moveTo(innerX + 4, sy);
    ctx.lineTo(innerX + innerW - 4, sy);
  } else {
    ctx.moveTo(sx, innerY + 4);
    ctx.lineTo(sx, innerY + innerH - 4);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制拱顶石镶嵌切面宝石与克制星芒（替代生硬圆点贴纸）
 */
export function drawKeystoneGem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  colorHex: string,
  nowSec: number,
  phase = 0
): void {
  const rgb = hexToRgbStr(colorHex);
  const pulse = 0.82 + Math.sin(nowSec * 3.4 + phase) * 0.18;

  ctx.save();
  ctx.translate(x, y);

  // 极克制的宝石外晕
  drawSteppedLightPool(ctx, 0, 0, 13 * pulse, rgb, 0.24 * pulse, {
    blendMode: 'lighter'
  });

  // 暗色石座底托
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.moveTo(0, -4.6);
  ctx.lineTo(3.8, 0);
  ctx.lineTo(0, 4.6);
  ctx.lineTo(-3.8, 0);
  ctx.closePath();
  ctx.fill();

  // 菱形切面宝石本体
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.moveTo(0, -3.4);
  ctx.lineTo(2.7, 0);
  ctx.lineTo(0, 3.4);
  ctx.lineTo(-2.7, 0);
  ctx.closePath();
  ctx.fill();

  // 左上受光高光点 + 极细十字星芒
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = 'rgba(255, 252, 240, 0.9)';
  ctx.fillRect(-1, -2, 1.5, 1.5);

  const arm = 5.5 * pulse;
  ctx.strokeStyle = `rgba(255, 250, 236, ${(0.42 * pulse).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-arm, 0);
  ctx.lineTo(arm, 0);
  ctx.moveTo(0, -arm * 1.1);
  ctx.lineTo(0, arm * 1.1);
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制战斗封门时的暗铁锻造闸门与猩红符文封印（替代廉价红线条与黄方块）
 */
export function drawCombatDoorSeal(
  ctx: CanvasRenderingContext2D,
  dir: 'up' | 'down' | 'left' | 'right',
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
  nowSec: number,
  phase = 0
): void {
  const cx = innerX + innerW * 0.5;
  const cy = innerY + innerH * 0.5;
  const pulse = 0.8 + Math.sin(nowSec * 3.8 + phase) * 0.2;
  const isHorizDoor = dir === 'up' || dir === 'down';

  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX + 1, innerY + 1, innerW - 2, innerH - 2);
  ctx.clip();

  // 1. 铁栅后方的暗红结界幽雾（克制透出，不铺满死红矩形）
  const mistGrad = ctx.createRadialGradient(cx, cy, 3, cx, cy, Math.max(innerW, innerH) * 0.65);
  mistGrad.addColorStop(0, `rgba(220, 38, 72, ${(0.28 * pulse).toFixed(3)})`);
  mistGrad.addColorStop(0.65, `rgba(110, 16, 36, ${(0.18 * pulse).toFixed(3)})`);
  mistGrad.addColorStop(1, 'rgba(18, 6, 12, 0.25)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(innerX + 1, innerY + 1, innerW - 2, innerH - 2);

  // 2. 暗色锻铁栅栏（带投影、冷铁高光与微弱红光反射）
  if (isHorizDoor) {
    const spacing = 12;
    for (let bx = innerX + 7; bx < innerX + innerW - 5; bx += spacing) {
      ctx.fillStyle = 'rgba(4, 5, 10, 0.72)';
      ctx.fillRect(bx + 2, innerY + 1, 4, innerH - 2);
      ctx.fillStyle = '#202533';
      ctx.fillRect(bx, innerY + 1, 4.5, innerH - 2);
      ctx.fillStyle = '#4e5b74';
      ctx.fillRect(bx + 0.8, innerY + 1, 1.2, innerH - 2);
      ctx.fillStyle = `rgba(255, 76, 106, ${(0.28 * pulse).toFixed(3)})`;
      ctx.fillRect(bx + 3.4, innerY + 1, 1, innerH - 2);
    }
    // 锻铁铆钉横梁
    ctx.fillStyle = '#0d1018';
    ctx.fillRect(innerX + 1, cy - 4.5, innerW - 2, 9);
    ctx.fillStyle = '#2a3042';
    ctx.fillRect(innerX + 1, cy - 3.2, innerW - 2, 6.4);
    ctx.fillStyle = '#5a6884';
    ctx.fillRect(innerX + 1, cy - 3.2, innerW - 2, 1.1);
    for (let rx = innerX + 9; rx < innerX + innerW - 7; rx += 12) {
      ctx.fillStyle = '#73829e';
      ctx.fillRect(rx, cy - 1, 2, 2);
    }
  } else {
    const spacing = 12;
    for (let by = innerY + 7; by < innerY + innerH - 5; by += spacing) {
      ctx.fillStyle = 'rgba(4, 5, 10, 0.72)';
      ctx.fillRect(innerX + 1, by + 2, innerW - 2, 4);
      ctx.fillStyle = '#202533';
      ctx.fillRect(innerX + 1, by, innerW - 2, 4.5);
      ctx.fillStyle = '#4e5b74';
      ctx.fillRect(innerX + 1, by + 0.8, innerW - 2, 1.2);
      ctx.fillStyle = `rgba(255, 76, 106, ${(0.28 * pulse).toFixed(3)})`;
      ctx.fillRect(innerX + 1, by + 3.4, innerW - 2, 1);
    }
    // 锻铁铆钉竖梁
    ctx.fillStyle = '#0d1018';
    ctx.fillRect(cx - 4.5, innerY + 1, 9, innerH - 2);
    ctx.fillStyle = '#2a3042';
    ctx.fillRect(cx - 3.2, innerY + 1, 6.4, innerH - 2);
    ctx.fillStyle = '#5a6884';
    ctx.fillRect(cx - 3.2, innerY + 1, 1.1, innerH - 2);
    for (let ry = innerY + 9; ry < innerY + innerH - 7; ry += 12) {
      ctx.fillStyle = '#73829e';
      ctx.fillRect(cx - 1, ry, 2, 2);
    }
  }

  // 3. 沿铁梁蔓延的猩红封印能量丝
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamSpan = (isHorizDoor ? innerW : innerH) * 0.36;
  const beamGrad = isHorizDoor
    ? ctx.createLinearGradient(cx - beamSpan, cy, cx + beamSpan, cy)
    : ctx.createLinearGradient(cx, cy - beamSpan, cx, cy + beamSpan);
  beamGrad.addColorStop(0, 'rgba(255, 58, 92, 0)');
  beamGrad.addColorStop(0.5, `rgba(255, 68, 102, ${(0.58 * pulse).toFixed(3)})`);
  beamGrad.addColorStop(1, 'rgba(255, 58, 92, 0)');
  ctx.strokeStyle = beamGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (isHorizDoor) {
    ctx.moveTo(cx - beamSpan, cy);
    ctx.lineTo(cx + beamSpan, cy);
  } else {
    ctx.moveTo(cx, cy - beamSpan);
    ctx.lineTo(cx, cy + beamSpan);
  }
  ctx.stroke();
  ctx.restore();

  // 4. 中央暗铁菱形锁印 + 呼吸猩红符文核
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0b0d14';
  ctx.beginPath();
  ctx.moveTo(0, -8.5);
  ctx.lineTo(8.5, 0);
  ctx.lineTo(0, 8.5);
  ctx.lineTo(-8.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#525f7a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  drawSteppedLightPool(ctx, 0, 0, 11 * pulse, '255, 82, 114', 0.56 * pulse, {
    drawCore: true,
    coreRatio: 0.25,
    blendMode: 'lighter'
  });

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#ff4769';
  ctx.beginPath();
  ctx.moveTo(0, -4.4);
  ctx.lineTo(4.4, 0);
  ctx.lineTo(0, 4.4);
  ctx.lineTo(-4.4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe5ec';
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);

  ctx.restore();
}

/**
 * 绘制已开启门洞的引导徽记：
 * - 未探索未知房间：用流动微雾 + 悬浮银蓝星芒罗盘纹章，彻底取代廉价的 '?' 文本
 * - 隐藏密室：神秘紫辉星眼纹章
 * - 特殊房间（首领/宝箱/商店/祭坛等）：暗黑金属浮雕底托 + 轻盈浮动徽标
 */
export function drawDoorWayfinderEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  mode: 'unexplored' | 'secret' | 'special',
  iconText: string,
  frameColor: string,
  nowSec: number,
  phase = 0
): void {
  const bob = Math.sin(nowSec * 2.4 + phase) * 1.6;
  const pulse = 0.82 + Math.sin(nowSec * 2.8 + phase) * 0.18;
  const rgb = hexToRgbStr(mode === 'unexplored' ? '#9bc2ea' : frameColor);

  ctx.save();
  ctx.translate(cx, cy + bob);

  if (mode === 'unexplored') {
    // 1. 门洞内柔和银蓝微雾（复用离屏光晕印章，零每帧渐变分配）
    const drift = Math.sin(nowSec * 1.4 + phase) * 4;
    drawSteppedLightPool(ctx, drift * 0.5, 0, 18, '154, 192, 232', 0.28 * pulse, {
      blendMode: 'screen'
    });

    // 2. 极细双层菱形星图框
    ctx.strokeStyle = `rgba(184, 212, 244, ${(0.34 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.lineTo(8.5, 0);
    ctx.lineTo(0, 8.5);
    ctx.lineTo(-8.5, 0);
    ctx.closePath();
    ctx.stroke();

    // 3. 中央四芒探索星标
    ctx.globalCompositeOperation = 'lighter';
    const arm = 5.4 * (0.92 + pulse * 0.12);
    ctx.fillStyle = `rgba(218, 236, 255, ${(0.82 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -arm);
    ctx.lineTo(1.5, -1.5);
    ctx.lineTo(arm, 0);
    ctx.lineTo(1.5, 1.5);
    ctx.lineTo(0, arm);
    ctx.lineTo(-1.5, 1.5);
    ctx.lineTo(-arm, 0);
    ctx.lineTo(-1.5, -1.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -1, 2, 2);

    ctx.restore();
    return;
  }

  if (mode === 'secret') {
    // 秘境/隐藏房：紫辉星眼菱形纹章
    drawSteppedLightPool(ctx, 0, 0, 17 * pulse, rgb, 0.28 * pulse, { blendMode: 'screen' });
    ctx.fillStyle = 'rgba(12, 8, 24, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(220, 140, 255, ${(0.72 * pulse).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 神秘星眼轮廓
    ctx.strokeStyle = '#f0ccff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-5.5, 0);
    ctx.quadraticCurveTo(0, -4.5, 5.5, 0);
    ctx.quadraticCurveTo(0, 4.5, -5.5, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  // 特殊房间（首领/宝箱/商店/圣坛/上锁等）：暗黑纹章底托 + 单色哥特矢量符印（零系统彩色 Emoji）
  drawSteppedLightPool(ctx, 0, 0, 16 * pulse, rgb, 0.24 * pulse, { blendMode: 'screen' });
  ctx.fillStyle = 'rgba(14, 11, 20, 0.84)';
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = frameColor;
  ctx.globalAlpha = 0.72 * pulse;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.globalAlpha = 1;

  drawDoorSpecialGlyph(ctx, iconText, frameColor);

  ctx.restore();
}

/** 门拱暗黑哥特单色矢量符印（彻底替代系统彩色 Emoji） */
function drawDoorSpecialGlyph(ctx: CanvasRenderingContext2D, key: string, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.35;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (key === 'lock' || key === '🔒') {
    ctx.beginPath();
    ctx.arc(0, -2.5, 2.8, Math.PI, 0);
    ctx.stroke();
    ctx.fillRect(-3.8, -1.5, 7.6, 5.8);
    ctx.fillStyle = '#0e0b14';
    ctx.fillRect(-0.8, 0.3, 1.6, 2.6);
  } else if (key === 'boss' || key === '☠') {
    ctx.beginPath();
    ctx.arc(0, -1.2, 4.2, Math.PI, 0);
    ctx.lineTo(3.2, 2.2);
    ctx.lineTo(2, 2.2);
    ctx.lineTo(2, 4.2);
    ctx.lineTo(-2, 4.2);
    ctx.lineTo(-2, 2.2);
    ctx.lineTo(-3.2, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0e0b14';
    ctx.fillRect(-2.1, -1.8, 1.5, 1.6);
    ctx.fillRect(0.6, -1.8, 1.5, 1.6);
  } else if (key === 'cursed' || key === '⚠') {
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(5, 4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(-0.7, -1.6, 1.4, 3);
    ctx.fillRect(-0.7, 2.1, 1.4, 1.3);
  } else if (key === 'vault' || key === '⛓') {
    ctx.strokeRect(-4.2, -3.8, 8.4, 7.6);
    ctx.beginPath();
    ctx.moveTo(-1.4, -3.8);
    ctx.lineTo(-1.4, 3.8);
    ctx.moveTo(1.4, -3.8);
    ctx.lineTo(1.4, 3.8);
    ctx.stroke();
  } else if (key === 'treasure' || key === '🎁') {
    ctx.strokeRect(-4.6, -2.8, 9.2, 6.8);
    ctx.beginPath();
    ctx.moveTo(-4.6, -0.4);
    ctx.lineTo(4.6, -0.4);
    ctx.stroke();
    ctx.fillRect(-1.2, -1.6, 2.4, 2.6);
  } else if (key === 'shrine' || key === '🍖') {
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 4.6);
    ctx.moveTo(-3.6, -1.4);
    ctx.lineTo(3.6, -1.4);
    ctx.moveTo(-2.6, 4.6);
    ctx.lineTo(2.6, 4.6);
    ctx.stroke();
  } else if (key === 'altar' || key === '🕯') {
    ctx.fillRect(-2, -1.2, 4, 5.6);
    ctx.beginPath();
    ctx.moveTo(0, -5.6);
    ctx.quadraticCurveTo(2.6, -2.8, 0, -1.4);
    ctx.quadraticCurveTo(-2.6, -2.8, 0, -5.6);
    ctx.fill();
  } else if (key === 'cat_den' || key === '🐾') {
    ctx.beginPath();
    ctx.ellipse(0, 1.8, 3.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [tx, ty] of [[-3.4, -1.6], [-1.2, -3.6], [1.2, -3.6], [3.4, -1.6]]) {
      ctx.beginPath();
      ctx.arc(tx, ty, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === 'shop' || key === '$') {
    ctx.beginPath();
    ctx.arc(0, 0, 4.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(-1.4, -1.4, 2.8, 2.8);
  } else {
    ctx.font = '900 11px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(key || '?', 0, 0.5);
  }
  ctx.restore();
}

/**
 * 绘制精品暗黑奇幻风传送门星涡（用于营地地牢传送门 & 首领层级传送门）
 * 彻底告别廉价的粗线条旋转加载圆环，改用深空渐变、柔光气旋与漂浮星尘
 */
export function drawEtherealPortalVortex(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  primaryRgb: string,
  accentRgb: string,
  nowSec: number,
  options: {
    /** 地面溢光投射 Y 偏移（相对于传送门中心） */
    groundSpillOffsetY?: number;
    /** 地面溢光半径 */
    groundSpillRadius?: number;
    /** 星尘粒子数量 */
    moteCount?: number;
  } = {}
): void {
  const pulse = 0.92 + Math.sin(nowSec * 2.8) * 0.08;
  const [pr, pg, pb] = parseRgb(primaryRgb);
  const [ar, ag, ab] = parseRgb(accentRgb);

  ctx.save();

  // 1. 投射在门前石阶/地砖上的柔和地面光池
  if (options.groundSpillOffsetY !== undefined) {
    drawSteppedLightPool(
      ctx,
      x,
      y + options.groundSpillOffsetY,
      (options.groundSpillRadius ?? rx * 2.2) * pulse,
      primaryRgb,
      0.24 * pulse,
      { squashY: 0.38 }
    );
  }

  // 2. 传送门整体柔光外晕（screen 混色，不遮盖石门雕刻细节）
  drawSteppedLightPool(ctx, x, y, Math.max(rx, ry) * 1.65 * pulse, primaryRgb, 0.28 * pulse, {
    squashY: ry / Math.max(1, rx),
    softRimAlpha: 0.08
  });

  ctx.translate(x, y);

  // 3. 多层缓慢呼吸的星云气旋瓣（复用离屏光晕印章，零热路径渐变分配）
  const squashY = ry / Math.max(1, rx);
  for (let i = 0; i < 3; i++) {
    const ang = nowSec * (0.55 + i * 0.22) * (i % 2 === 0 ? 1 : -1) + i * 2.1;
    const ox = Math.cos(ang) * rx * 0.22;
    const oy = Math.sin(ang) * ry * 0.22;
    const lobeR = Math.max(rx, ry) * (0.68 - i * 0.12) * pulse;
    const isAccent = i === 1;
    const rgbStr = isAccent ? `${ar}, ${ag}, ${ab}` : `${pr}, ${pg}, ${pb}`;
    drawSteppedLightPool(ctx, ox, oy, lobeR, rgbStr, 0.34 - i * 0.05, {
      squashY,
      blendMode: 'lighter'
    });
  }
  ctx.globalCompositeOperation = 'lighter';

  // 4. 极细渐隐的能量流丝（1.0~1.3px，带首尾透明过渡，取代生硬的 3px 加载圈）
  const drawWispArc = (
    radiusX: number,
    radiusY: number,
    startAng: number,
    span: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    width: number
  ) => {
    const segs = 10;
    ctx.lineCap = 'round';
    ctx.lineWidth = width;
    for (let s = 0; s < segs; s++) {
      const t0 = s / segs;
      const t1 = (s + 1) / segs;
      const env = Math.sin(((t0 + t1) * 0.5) * Math.PI);
      const a0 = startAng + t0 * span;
      const a1 = startAng + t1 * span;
      ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * env).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, a0, a1);
      ctx.stroke();
    }
  };

  drawWispArc(rx * 0.82, ry * 0.82, nowSec * 1.15, Math.PI * 1.15, pr, pg, pb, 0.42, 1.35);
  drawWispArc(rx * 0.82, ry * 0.82, nowSec * 1.15 + Math.PI, Math.PI * 0.85, ar, ag, ab, 0.3, 1.1);
  drawWispArc(rx * 0.52, ry * 0.52, -nowSec * 1.65, Math.PI * 1.05, 255, 244, 224, 0.34, 1.0);

  // 5. 柔和星核微光（离屏印章）
  const coreR = Math.min(rx, ry) * 0.48 * pulse;
  drawSteppedLightPool(ctx, 0, 0, coreR, `${pr}, ${pg}, ${pb}`, 0.56, {
    drawCore: true,
    coreRatio: 0.32,
    blendMode: 'lighter'
  });

  // 6. 缓慢升腾并平滑淡入淡出的星尘微粒
  const moteCount = options.moteCount ?? 8;
  for (let i = 0; i < moteCount; i++) {
    const life = (nowSec * (0.28 + (i % 3) * 0.08) + i * 0.173) % 1;
    const env = Math.sin(life * Math.PI);
    const mx = Math.sin(nowSec * 1.4 + i * 2.3) * rx * 0.56;
    const my = ry * 0.72 - life * ry * 1.55;
    const size = i % 3 === 0 ? 2.2 : 1.5;
    const useAccent = i % 2 === 1;
    ctx.fillStyle = useAccent
      ? `rgba(${ar}, ${ag}, ${ab}, ${(env * 0.78).toFixed(3)})`
      : `rgba(240, 252, 255, ${(env * 0.82).toFixed(3)})`;
    ctx.fillRect(mx - size * 0.5, my - size * 0.5, size, size);
  }

  ctx.restore();
}

/**
 * 绘制克制的四角暮雾暗角，引导视线聚拢到房间中心与角色周边
 */
export function drawAmbientVignette(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  rgb = '4, 6, 11',
  edgeAlpha = 0.58
): void {
  const cx = viewW * 0.5;
  const cy = viewH * 0.5;
  const innerR = Math.min(viewW, viewH) * 0.34;
  const outerR = Math.hypot(cx, cy) * 1.04;
  const fogGrad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  fogGrad.addColorStop(0, `rgba(${rgb}, 0)`);
  fogGrad.addColorStop(0.68, `rgba(${rgb}, ${(edgeAlpha * 0.28).toFixed(3)})`);
  fogGrad.addColorStop(1, `rgba(${rgb}, ${edgeAlpha.toFixed(3)})`);
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, 0, viewW, viewH);
}

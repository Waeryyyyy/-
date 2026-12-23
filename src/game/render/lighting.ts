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

/**
 * 绘制自然物理衰减的点光源光晕（Inverse-Square Atmospheric Light Pool）
 * 保留 drawSteppedLightPool 导出名以无缝升级全游戏所有火把、提灯、火盆、篝火与道具光源。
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

  // 色温微调：中心偏炽热暖白，中段呈现本色，外围略微加深饱和度以贴合暗黑氛围
  const hotR = Math.min(255, Math.round(r + (255 - r) * 0.42));
  const hotG = Math.min(255, Math.round(g + (248 - g) * 0.34));
  const hotB = Math.min(255, Math.round(b + (228 - b) * 0.22));
  const tailR = Math.round(r * 0.84);
  const tailG = Math.round(g * 0.72);
  const tailB = Math.round(b * 0.76);

  // screen 混色在深色石砖上比 source-over 更通透，适当克制峰值避免发白
  const peak = Math.min(0.72, maxAlpha * 0.92 + softRimBoost * 0.35);
  const outerR = radius * (softRimBoost > 0.01 ? 1.14 : 1.04);

  ctx.save();
  ctx.translate(x, y);
  if (squashY !== 1) ctx.scale(1, squashY);

  ctx.globalCompositeOperation = options.blendMode ?? 'screen';
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, outerR);
  grad.addColorStop(0, `rgba(${hotR}, ${hotG}, ${hotB}, ${peak.toFixed(3)})`);
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, ${(peak * 0.66).toFixed(3)})`);
  grad.addColorStop(0.42, `rgba(${r}, ${g}, ${b}, ${(peak * 0.27).toFixed(3)})`);
  grad.addColorStop(0.7, `rgba(${tailR}, ${tailG}, ${tailB}, ${(peak * 0.075).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${tailR}, ${tailG}, ${tailB}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fill();

  // 可选中心火心柔光核（使用柔和径向叠加而非硬边圆片）
  if (options.drawCore) {
    const coreR = Math.max(5, radius * (options.coreRatio ?? 0.14) * 1.55);
    const corePeak = Math.min(0.55, maxAlpha * 0.9);
    ctx.globalCompositeOperation = 'lighter';
    const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
    coreGrad.addColorStop(0, `rgba(255, 248, 228, ${corePeak.toFixed(3)})`);
    coreGrad.addColorStop(0.45, `rgba(${hotR}, ${hotG}, ${hotB}, ${(corePeak * 0.42).toFixed(3)})`);
    coreGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 绘制柔和羽化的接触阴影（Contact Shadow）
 * 模拟左上主光源的轻微偏移与脚底环境光遮蔽（AO），无生硬椭圆边缘
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.46
): void {
  if (rx <= 1 || ry <= 1) return;
  ctx.save();
  ctx.translate(x + 1.5, y + 1);
  ctx.scale(1, ry / rx);
  const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx * 1.18);
  grad.addColorStop(0, `rgba(4, 5, 10, ${Math.min(0.85, alpha).toFixed(3)})`);
  grad.addColorStop(0.58, `rgba(5, 6, 12, ${(alpha * 0.54).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(5, 6, 12, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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

  // 3. 多层缓慢呼吸的星云气旋瓣（柔和径向梯度叠加，无生硬线条边界）
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const ang = nowSec * (0.55 + i * 0.22) * (i % 2 === 0 ? 1 : -1) + i * 2.1;
    const ox = Math.cos(ang) * rx * 0.22;
    const oy = Math.sin(ang) * ry * 0.22;
    const lobeR = Math.max(rx, ry) * (0.68 - i * 0.12) * pulse;
    const isAccent = i === 1;
    const lr = isAccent ? ar : pr;
    const lg = isAccent ? ag : pg;
    const lb = isAccent ? ab : pb;
    const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, lobeR);
    grad.addColorStop(0, `rgba(${lr}, ${lg}, ${lb}, ${(0.26 - i * 0.04).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${lr}, ${lg}, ${lb}, ${(0.09 - i * 0.015).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${lr}, ${lg}, ${lb}, 0)`);
    ctx.save();
    ctx.scale(1, ry / Math.max(1, rx));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ox, oy * (rx / Math.max(1, ry)), lobeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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

  // 5. 柔和星核微光
  const coreR = Math.min(rx, ry) * 0.42 * pulse;
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
  coreGrad.addColorStop(0, 'rgba(255, 252, 242, 0.62)');
  coreGrad.addColorStop(0.42, `rgba(${pr}, ${pg}, ${pb}, 0.24)`);
  coreGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0)`);
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();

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

/**
 * 离散像素光影与接触阴影工具
 * 对照 pixelcore 法则：光源应呈现克制的阶梯受光池而非生硬的软雾贴纸感，
 * 关键物件与角色统一带左上受光偏移的接触阴影，增强空间落脚感。
 */

export interface SteppedLightOptions {
  /** 离散受光层数（默认 3 层，复古 16-bit 风格清晰且无塑料雾感） */
  steps?: number;
  /** 外围最柔和的空气散射比例（0~0.3，克制使用以保持像素硬朗度） */
  softRimAlpha?: number;
  /** 是否在光源中心点缀极小暖亮核 */
  drawCore?: boolean;
  /** 中心核半径比例（相对总半径） */
  coreRatio?: number;
  /** 垂直压扁比例（如地面受光椭圆可用 0.72~0.85，默认 1） */
  squashY?: number;
}

/**
 * 绘制离散色阶受光池（Stepped Light Pool）
 * 替代全线性软 createRadialGradient，让光晕在冷板岩地砖上读起来更像真实 16-bit 像素光照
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
  const steps = Math.max(2, Math.min(5, options.steps ?? 3));
  const squashY = options.squashY ?? 1;
  const softRimAlpha = options.softRimAlpha ?? 0;

  ctx.save();
  ctx.translate(x, y);
  if (squashY !== 1) ctx.scale(1, squashY);

  // 可选极克制空气散射底晕（避免色带边过于生硬）
  if (softRimAlpha > 0.002) {
    const rim = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.12);
    rim.addColorStop(0, `rgba(${rgb}, ${softRimAlpha.toFixed(3)})`);
    rim.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // 从外向内叠加离散像素色阶环（每层透明度按二次方递增，自然聚拢至火心）
  for (let i = 0; i < steps; i++) {
    const t = 1 - i / steps; // 外层 1 -> 内层 1/steps
    const r = radius * (0.28 + 0.72 * t);
    const layerWeight = (i + 1) / steps;
    const alpha = (maxAlpha / steps) * (0.45 + 0.85 * layerWeight * layerWeight);
    ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.85, alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, Math.round(r), 0, Math.PI * 2);
    ctx.fill();
  }

  if (options.drawCore) {
    const coreR = Math.max(3, Math.round(radius * (options.coreRatio ?? 0.14)));
    ctx.fillStyle = `rgba(255, 244, 214, ${Math.min(0.5, maxAlpha * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 绘制统一左上主光源偏移的双层接触阴影（Contact Shadow）
 * 外层环境遮蔽更淡更大，内层紧贴脚底更深更实
 */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.44
): void {
  if (rx <= 1 || ry <= 1) return;
  ctx.save();
  // 外层柔和环境遮蔽（略向右下偏移，模拟左上主光）
  ctx.fillStyle = `rgba(6, 7, 12, ${(alpha * 0.52).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 1, rx * 1.12, ry * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // 内层紧贴脚底实影
  ctx.fillStyle = `rgba(4, 5, 9, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 0.78, ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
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

/**
 * 独立渲染模块：地面危险区域、毒液洼地、燃烧火线与警示法阵
 * 从 GameEngine.ts 拆出，降低主引擎体积并保持零每帧多余分配
 */

export interface RenderableHazard {
  uid: number;
  kind: 'poison_pool' | 'ember_trail' | 'doom_blast' | string;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

export function renderGroundHazards(
  ctx: CanvasRenderingContext2D,
  hazards: readonly RenderableHazard[],
  nowSec: number
): void {
  for (const h of hazards) {
    ctx.save();
    if (h.kind === 'ember_trail') {
      // 友方燃烧火线：橙红余烬地面 + 跳动的小火苗
      const fade = Math.min(1, h.timer / 0.6);
      ctx.globalAlpha = 0.22 + fade * 0.45;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y + 2, h.radius, h.radius * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      const flick = (nowSec * 9 + h.uid) % 1;
      ctx.globalAlpha = fade * (1 - flick);
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(h.x + Math.sin(h.uid) * 6, h.y - flick * 8, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (h.kind === 'poison_pool') {
      const fade = Math.min(1, h.timer / 0.8);
      const rx = h.radius;
      const ry = h.radius * 0.66;
      const pulse = 1 + Math.sin(nowSec * 4.5 + h.uid) * 0.03;
      ctx.translate(h.x, h.y + 4);

      // 柔和毒雾外晕（去调试椭圆硬边感）
      const mistGrad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.18);
      mistGrad.addColorStop(0, `rgba(38, 178, 118, ${(0.34 * fade).toFixed(3)})`);
      mistGrad.addColorStop(0.7, `rgba(18, 92, 68, ${(0.22 * fade).toFixed(3)})`);
      mistGrad.addColorStop(1, 'rgba(10, 42, 34, 0)');
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();

      // 有机不规则液态轮廓（12 控制点随 uid 偏移起伏）
      const drawBlob = (sx: number, sy: number, wobble: number) => {
        ctx.beginPath();
        const pts = 12;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const n =
            1 +
            Math.sin(a * 3 + h.uid * 1.3 + nowSec * 1.8) * wobble +
            Math.cos(a * 5 - h.uid * 0.7) * (wobble * 0.55);
          const px = Math.cos(a) * rx * sx * pulse * n;
          const py = Math.sin(a) * ry * sy * pulse * n;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // 深墨绿腐液底层 + 暗影边缘
      ctx.globalAlpha = fade * 0.84;
      drawBlob(1.0, 1.0, 0.08);
      ctx.fillStyle = '#0c2e26';
      ctx.fill();

      // 中层毒液酸池（柔和湿润光泽）
      ctx.globalAlpha = fade * 0.88;
      drawBlob(0.84, 0.82, 0.07);
      ctx.fillStyle = '#156b4d';
      ctx.fill();

      // 内层荧光酸液核心（清晰可读危险边界，但不刺眼）
      ctx.globalAlpha = fade * 0.56;
      drawBlob(0.56, 0.52, 0.09);
      ctx.fillStyle = '#38d39a';
      ctx.fill();

      // 多颗翻涌气泡与高光点
      for (let bi = 0; bi < 3; bi++) {
        const bp = (nowSec * (1.8 + bi * 0.45) + h.uid * 0.6 + bi * 0.37) % 1;
        const bx = Math.sin(h.uid * 2.1 + bi * 2.4) * rx * 0.45;
        const by = Math.cos(h.uid * 1.7 + bi * 2.9) * ry * 0.36 - bp * 4;
        const br = 1.6 + Math.sin(bp * Math.PI) * (2.6 + bi * 0.6);
        ctx.globalAlpha = fade * Math.sin(bp * Math.PI) * 0.85;
        ctx.fillStyle = '#1e8d65';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b4ffe0';
        ctx.beginPath();
        ctx.arc(bx - br * 0.3, by - br * 0.3, Math.max(0.8, br * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    const progress = Math.max(0, Math.min(1, 1 - h.timer / Math.max(0.01, h.maxTimer)));
    const isDoom = h.kind === 'doom_blast';
    const rgb = isDoom ? '196, 114, 255' : '255, 148, 52';
    ctx.translate(h.x, h.y);
    // 柔和径向警示圈 + 内扩充能
    const fillGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, h.radius);
    fillGrad.addColorStop(0, `rgba(${rgb}, ${(0.08 + progress * 0.22).toFixed(3)})`);
    fillGrad.addColorStop(0.85, `rgba(${rgb}, ${(0.22 + progress * 0.26).toFixed(3)})`);
    fillGrad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(${rgb}, ${(0.20 + progress * 0.24).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * progress, 0, Math.PI * 2);
    ctx.fill();

    // 虚线古铜/霓虹外环 + 旋转刻痕（清晰且有仪式感）
    ctx.strokeStyle = isDoom ? 'rgba(220, 148, 255, 0.82)' : 'rgba(255, 186, 88, 0.82)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, h.radius, nowSec * 1.4, nowSec * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

/**
 * 渲染小怪头顶复古凹槽微血条（仅受伤时显示，带受击瞬间暖白残影）
 */
export function renderEnemyMicroHpBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  hp: number,
  maxHp: number,
  isElite: boolean,
  isFlashing: boolean
): void {
  if (hp >= maxHp || maxHp <= 0) return;
  const bw = Math.max(26, Math.round(radius * 2.15));
  const bx = Math.round(x - bw / 2);
  const by = Math.round(y - radius - 18);
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  ctx.fillStyle = 'rgba(6, 9, 13, 0.92)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
  ctx.fillStyle = 'rgba(34, 24, 28, 0.85)';
  ctx.fillRect(bx, by, bw, 4);
  if (isFlashing) {
    ctx.fillStyle = 'rgba(255, 236, 188, 0.88)';
    ctx.fillRect(bx, by, Math.min(bw, bw * pct + 3), 4);
  }
  ctx.fillStyle = isElite ? '#e6bc5a' : '#d93d5a';
  ctx.fillRect(bx, by, Math.max(2, bw * pct), 4);
  ctx.fillStyle = isElite ? '#fff1b8' : '#ff8aa0';
  ctx.fillRect(bx, by, Math.max(2, bw * pct), 1);
}

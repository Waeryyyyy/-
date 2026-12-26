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
      // 友方燃烧火线：不规则焦炭余烬裂纹底垫 + 摇曳立体火焰舌 + 上升余烬火星（零 Math.random）
      const fade = Math.min(1, h.timer / 0.6);
      const rx = h.radius;
      const ry = h.radius * 0.62;
      const pulse = 0.92 + Math.sin(nowSec * 7.5 + h.uid * 1.3) * 0.08;
      ctx.translate(h.x, h.y + 2);

      // 不规则有机焦地轮廓 helper
      const drawPatch = (sx: number, sy: number, wobble: number) => {
        ctx.beginPath();
        const pts = 10;
        for (let i = 0; i <= pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const n =
            1 +
            Math.sin(a * 3 + h.uid * 1.7) * wobble +
            Math.cos(a * 4 - h.uid * 0.9 + nowSec * 1.4) * (wobble * 0.45);
          const px = Math.cos(a) * rx * sx * n;
          const py = Math.sin(a) * ry * sy * n;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      // (a) 焦黑余烬底层阴影与热晕
      ctx.globalAlpha = fade * 0.62;
      drawPatch(1.06, 1.06, 0.11);
      ctx.fillStyle = '#180c08';
      ctx.fill();

      const emberGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.25);
      emberGrad.addColorStop(0, `rgba(255, 118, 28, ${(0.52 * fade * pulse).toFixed(3)})`);
      emberGrad.addColorStop(0.55, `rgba(196, 48, 12, ${(0.34 * fade).toFixed(3)})`);
      emberGrad.addColorStop(1, 'rgba(90, 16, 4, 0)');
      ctx.save();
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = emberGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // (b) 暗红熔岩灰烬内核
      ctx.globalAlpha = fade * 0.58;
      drawPatch(0.76, 0.72, 0.13);
      ctx.fillStyle = '#a82c0c';
      ctx.fill();

      // (c) 3 道相位错开的摇曳水滴状立体火焰舌
      ctx.globalCompositeOperation = 'lighter';
      for (let fi = 0; fi < 3; fi++) {
        const ang = h.uid * 1.9 + fi * 2.1;
        const fx = Math.cos(ang) * rx * 0.34;
        const fy = Math.sin(ang) * ry * 0.28;
        const fh = (10 + (fi === 1 ? 6 : 3)) * fade * (0.82 + Math.sin(nowSec * 14 + fi * 2.3 + h.uid) * 0.22);
        const fw = (4.2 + (fi === 1 ? 1.4 : 0.4)) * fade;
        const sway = Math.sin(nowSec * 12 + fi * 1.7 + h.uid) * 2.6;

        // 外焰橙红
        ctx.globalAlpha = fade * 0.74;
        ctx.fillStyle = '#ff6b1a';
        ctx.beginPath();
        ctx.moveTo(fx - fw, fy + 1);
        ctx.quadraticCurveTo(fx - fw * 0.9, fy - fh * 0.55, fx + sway, fy - fh);
        ctx.quadraticCurveTo(fx + fw * 0.9, fy - fh * 0.55, fx + fw, fy + 1);
        ctx.closePath();
        ctx.fill();

        // 内芯金白
        ctx.globalAlpha = fade * 0.86;
        ctx.fillStyle = '#ffe999';
        ctx.beginPath();
        ctx.moveTo(fx - fw * 0.46, fy + 1);
        ctx.quadraticCurveTo(fx - fw * 0.4, fy - fh * 0.36, fx + sway * 0.55, fy - fh * 0.62);
        ctx.quadraticCurveTo(fx + fw * 0.4, fy - fh * 0.36, fx + fw * 0.46, fy + 1);
        ctx.closePath();
        ctx.fill();
      }

      // (d) 3 粒上升余烬火星
      for (let k = 0; k < 3; k++) {
        const sp = (nowSec * (1.25 + k * 0.32) + h.uid * 0.37 + k * 0.33) % 1;
        const sx = Math.sin(h.uid * 2.4 + k * 2.2) * rx * 0.52 + Math.sin(nowSec * 6 + k) * 2.5;
        const sy = -sp * (14 + k * 4);
        ctx.globalAlpha = fade * Math.sin(sp * Math.PI) * 0.88;
        ctx.fillStyle = k === 0 ? '#fff4b8' : '#ffae42';
        ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
      }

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
    const coreColor = isDoom ? '#f0c4ff' : '#ffe6a3';
    const rimColor = isDoom ? 'rgba(220, 148, 255, 0.85)' : 'rgba(255, 178, 72, 0.85)';
    const lateWarn = progress > 0.78 ? (progress - 0.78) / 0.22 : 0;
    ctx.translate(h.x, h.y);

    // (a) 柔和热浪/裂隙警示底晕
    const fillGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, h.radius);
    fillGrad.addColorStop(0, `rgba(${rgb}, ${(0.06 + progress * 0.16).toFixed(3)})`);
    fillGrad.addColorStop(0.75, `rgba(${rgb}, ${(0.18 + progress * 0.24).toFixed(3)})`);
    fillGrad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius, 0, Math.PI * 2);
    ctx.fill();

    // (b) 向外扩张的充能光波边（空心渐变环取代廉价实心橙盘）
    const waveR = Math.max(3, h.radius * progress);
    const waveGrad = ctx.createRadialGradient(0, 0, Math.max(1, waveR * 0.58), 0, 0, waveR);
    waveGrad.addColorStop(0, `rgba(${rgb}, 0)`);
    waveGrad.addColorStop(0.86, `rgba(${rgb}, ${(0.32 + progress * 0.28).toFixed(3)})`);
    waveGrad.addColorStop(1, `rgba(255, 240, 200, ${(0.22 + lateWarn * 0.5).toFixed(3)})`);
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.arc(0, 0, waveR, 0, Math.PI * 2);
    ctx.fill();

    // (c) 分段哥特铭文外弧（4 段旋转 + 尾迹渐隐）
    ctx.strokeStyle = lateWarn > 0 ? coreColor : rimColor;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2 + lateWarn * 1.2;
    const baseSpin = nowSec * (isDoom ? -1.35 : 1.15) + h.uid * 0.5;
    for (let i = 0; i < 4; i++) {
      const a0 = baseSpin + (i * Math.PI) / 2;
      ctx.globalAlpha = 0.65 + lateWarn * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius, a0, a0 + Math.PI * 0.34);
      ctx.stroke();
    }

    // (d) 4 枚随进度从外向内收束的菱形危险刻痕
    const markerR = h.radius * (1.06 - progress * 0.14);
    ctx.fillStyle = coreColor;
    ctx.globalAlpha = 0.55 + progress * 0.4;
    for (let i = 0; i < 4; i++) {
      const a = baseSpin + (i * Math.PI) / 2 + Math.PI * 0.17;
      const mx = Math.cos(a) * markerR;
      const my = Math.sin(a) * markerR;
      const sz = 2.6 + lateWarn * 1.2;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * sz, my + Math.sin(a) * sz);
      ctx.lineTo(mx - Math.sin(a) * sz * 0.7, my + Math.cos(a) * sz * 0.7);
      ctx.lineTo(mx - Math.cos(a) * sz, my - Math.sin(a) * sz);
      ctx.lineTo(mx + Math.sin(a) * sz * 0.7, my - Math.cos(a) * sz * 0.7);
      ctx.closePath();
      ctx.fill();
    }

    // (e) 爆前最后 22% 闪现白金预警细环，给足精准闪避反应窗口
    if (lateWarn > 0) {
      ctx.strokeStyle = '#fff6d6';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = lateWarn * 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * (0.98 - lateWarn * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    }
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

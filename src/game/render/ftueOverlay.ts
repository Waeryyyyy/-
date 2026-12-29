import type { RoomData } from '../types';

/**
 * 零文字互动引导绘制辅助（FTUE Overlay）
 * - 营地首入（runsPlayed === 0）：在御毯上铺设呼吸式金色残烬脚印指向北翼传送门，一进地牢永久消失；
 * - 首战清房后：在已开启且未上锁的出口大门内侧画柔和呼吸光箭，无需阅读文字教程；
 * - 瓦尔戈斯避雷柱：未触发期间柔和脉动提示可「引雷劈柱」。
 * 全部确定性渲染，零裸随机调用，ctx.save/restore 严格成对闭合。
 */

/** 营地首入：从出生点优雅绕开大营火引向北翼传送门的柔和残烬脚印与微光箭纹 */
export function renderCampFirstRunPath(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  nowSec: number,
  reduceFlash = false,
  curveBiasX = 0
): void {
  const steps = 8;
  const midX = (fromX + toX) * 0.5 + curveBiasX;
  const midY = (fromY + toY) * 0.5 + 36;
  const quadPos = (t: number): [number, number] => {
    const mt = 1 - t;
    return [
      mt * mt * fromX + 2 * mt * t * midX + t * t * toX,
      mt * mt * fromY + 2 * mt * t * midY + t * t * toY
    ];
  };
  const pulseBase = reduceFlash ? 0.28 : 0.56;

  ctx.save();
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.45) / steps;
    const [bx, by] = quadPos(t);
    const [nx, ny] = quadPos(Math.min(1, t + 0.03));
    const angle = Math.atan2(ny - by, nx - bx);
    const wave = 0.5 + 0.5 * Math.sin(nowSec * 3.6 - i * 0.68);
    const alpha = 0.14 + pulseBase * Math.pow(wave, 1.8);
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    const sideOffset = (i % 2 === 0 ? -1 : 1) * 9;
    const px = bx + perpX * sideOffset;
    const py = by + perpY * sideOffset;

    ctx.save();
    ctx.translate(Math.round(px), Math.round(py));
    ctx.rotate(angle + Math.PI / 2);
    ctx.globalAlpha = alpha;

    // 柔和暖金脚印光点
    ctx.fillStyle = '#e6c67c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0be';
    ctx.beginPath();
    ctx.ellipse(0, -1, 2.1, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 传送门前方的柔和双层向上箭纹（低频呼吸，绝不刺眼）
  const chevWave = Math.sin(nowSec * 3.2) * 3.5;
  ctx.translate(Math.round(toX), Math.round(toY + chevWave));
  ctx.strokeStyle = '#f2d38a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let j = 0; j < 2; j++) {
    const yOff = j * 11;
    const a = (reduceFlash ? 0.24 : 0.48) * (j === 0 ? 1 : 0.6) * (0.72 + 0.28 * Math.sin(nowSec * 4 - j));
    ctx.globalAlpha = a;
    ctx.lineWidth = j === 0 ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, yOff + 6);
    ctx.lineTo(0, yOff - 5);
    ctx.lineTo(12, yOff + 6);
    ctx.stroke();
  }
  ctx.restore();
}

/** 首战/起点房清完后，在已开启且未锁的大门内侧绘制柔和呼吸导向光箭 */
export function renderExitDoorGuides(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  nowSec: number,
  reduceFlash = false
): void {
  const halfW = room.width / 2;
  const halfH = room.height / 2;
  const bob = Math.sin(nowSec * 4.1) * 4.5;
  const alpha = (reduceFlash ? 0.26 : 0.56) * (0.68 + 0.32 * Math.sin(nowSec * 3.5));

  const doors: Array<{ active: boolean; x: number; y: number; rot: number }> = [
    { active: Boolean(room.doors.up), x: 0, y: -halfH + 46 - bob, rot: -Math.PI / 2 },
    { active: Boolean(room.doors.down), x: 0, y: halfH - 46 + bob, rot: Math.PI / 2 },
    { active: Boolean(room.doors.left), x: -halfW + 46 - bob, y: 0, rot: Math.PI },
    { active: Boolean(room.doors.right), x: halfW - 46 + bob, y: 0, rot: 0 }
  ];

  ctx.save();
  ctx.strokeStyle = '#f0cf80';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of doors) {
    if (!d.active) continue;
    ctx.save();
    ctx.translate(Math.round(d.x), Math.round(d.y));
    ctx.rotate(d.rot);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(6, 0);
    ctx.lineTo(-6, 10);
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-14, 7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** 瓦尔戈斯避雷柱待机引导：柔和雷青虚环提示可将落雷/射线引向柱体 */
export function renderValgothPylonHint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  nowSec: number,
  reduceFlash = false
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4.4);
  const r = 24 + pulse * 8;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.globalAlpha = (reduceFlash ? 0.2 : 0.46) * (0.55 + pulse * 0.45);
  ctx.strokeStyle = '#8ef8ff';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.ellipse(0, 4, r, r * 0.58, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#e8fcff';
  ctx.font = '700 10px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚡ 引雷', 0, -34 - pulse * 3);
  ctx.restore();
}

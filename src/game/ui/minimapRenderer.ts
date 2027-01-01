/**
 * V2.2 暗铁星盘 / 古羊皮卷风格小地图与 Tab 全图渲染器
 * - 复用 gothicIcons.ts 的 drawGothicRoomGlyph 绘制锋利矢量房间印章
 * - 零随机调用、ctx.save/restore 严格闭合
 */
import { drawGothicRoomGlyph } from './gothicIcons';

export interface MinimapRoomEntry {
  key: string;
  gx: number;
  gy: number;
  type: string;
  visited: boolean;
  revealed: boolean;
  cleared: boolean;
  isCurrent: boolean;
  hiddenType?: boolean;
  locked?: boolean;
  hasPortal?: boolean;
  neighbors?: Array<{ gx: number; gy: number }>;
}

export interface GothicMinimapOptions {
  rooms: MinimapRoomEntry[];
  width: number;
  height: number;
  expanded?: boolean;
  nowSec?: number;
  titleText?: string;
}

const ROOM_GLYPH_COLOR: Record<string, string> = {
  boss: '#c9404a',
  vault: '#c86bff',
  shop: '#e6c275',
  cat_den: '#f0b37e',
  altar: '#8fd4de',
  shrine: '#8fd4de',
  observatory: '#8fd4de',
  treasure: '#e6c275',
  secret: '#b4a5d6',
  cursed: '#9e2b33'
};

function drawAstrolabeCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  len: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + dx * len, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * len);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x + dx * 3.5, y + dy * 3.5, 1.3, 0, Math.PI * 2);
  ctx.fill();
}

export function renderGothicMinimap(
  ctx: CanvasRenderingContext2D,
  opts: GothicMinimapOptions
): void {
  const { rooms, width: w, height: h, expanded = false, nowSec = 0, titleText } = opts;
  ctx.save();

  // 1. 暗玄武岩 / 古羊皮径向渐晕底板
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  bg.addColorStop(0, '#1b171f');
  bg.addColorStop(1, '#120f16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 微弱斜向纸纹划痕
  ctx.save();
  ctx.strokeStyle = 'rgba(221, 208, 184, 0.035)';
  ctx.lineWidth = 1;
  const step = expanded ? 18 : 12;
  ctx.beginPath();
  for (let i = -h; i < w + h; i += step) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.55, h);
  }
  ctx.stroke();
  ctx.restore();

  // 2. 大地图专属：淡金星盘罗盘玫瑰与 N/E/S/W 刻度
  if (expanded) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const cr = Math.min(w, h) * 0.41;
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 146, 78, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, cr * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '700 10px "EmberSerif", Georgia, serif';
    ctx.fillStyle = 'rgba(230, 194, 117, 0.46)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - cr - 10);
    ctx.fillText('S', cx, cy + cr + 10);
    ctx.fillText('W', cx - cr - 11, cy);
    ctx.fillText('E', cx + cr + 11, cy);
    ctx.restore();
  }

  // 3. 计算可见房间包围盒并映射坐标
  const visible = rooms.filter((r) => r.visited || r.revealed || r.isCurrent);
  if (visible.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < visible.length; i++) {
      const r = visible[i];
      if (r.gx < minX) minX = r.gx;
      if (r.gx > maxX) maxX = r.gx;
      if (r.gy < minY) minY = r.gy;
      if (r.gy > maxY) maxY = r.gy;
    }

    const spanX = Math.max(1, maxX - minX + 1);
    const spanY = Math.max(1, maxY - minY + 1);
    const padX = expanded ? 36 : 12;
    const padY = expanded ? 36 : 11;
    const availW = Math.max(24, w - padX * 2);
    const availH = Math.max(24, h - padY * 2);
    const cell = Math.min(expanded ? 62 : 28, Math.min(availW / spanX, availH / spanY));
    const roomW = cell * 0.78;
    const roomH = cell * 0.58;

    const centerGX = (minX + maxX) * 0.5;
    const centerGY = (minY + maxY) * 0.5;
    const toScreenX = (gx: number): number => w * 0.5 + (gx - centerGX) * cell;
    const toScreenY = (gy: number): number => h * 0.5 + (gy - centerGY) * cell;

    const byCoord = new Map<string, MinimapRoomEntry>();
    for (let i = 0; i < visible.length; i++) {
      byCoord.set(`${visible[i].gx},${visible[i].gy}`, visible[i]);
    }

    // 3.1 绘制淡金虚线/铜钉连接门道
    ctx.save();
    for (let i = 0; i < visible.length; i++) {
      const r = visible[i];
      if (!r.neighbors) continue;
      const sx = toScreenX(r.gx);
      const sy = toScreenY(r.gy);
      for (let j = 0; j < r.neighbors.length; j++) {
        const nb = r.neighbors[j];
        const target = byCoord.get(`${nb.gx},${nb.gy}`);
        if (!target) continue;
        // 避免重复绘制
        if (target.gx < r.gx || (target.gx === r.gx && target.gy < r.gy)) continue;
        const tx = toScreenX(target.gx);
        const ty = toScreenY(target.gy);
        const bothKnown = r.visited && target.visited;
        ctx.strokeStyle = bothKnown ? 'rgba(230, 194, 117, 0.72)' : 'rgba(221, 208, 184, 0.42)';
        ctx.lineWidth = expanded ? 2.2 : 1.4;
        ctx.setLineDash(bothKnown ? [] : [2.5, 2.5]);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // 铜钉中点
        if (expanded && bothKnown) {
          ctx.fillStyle = '#b8924e';
          ctx.beginPath();
          ctx.arc((sx + tx) * 0.5, (sy + ty) * 0.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 3.2 绘制房间格与专属印章
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4.5);
    for (let i = 0; i < visible.length; i++) {
      const r = visible[i];
      const cx = toScreenX(r.gx);
      const cy = toScreenY(r.gy);
      const rx = cx - roomW * 0.5;
      const ry = cy - roomH * 0.5;

      // 未探索相邻房间的柔和迷雾暗晕（清晰可见位置，不剧透未知房型）
      if (!r.visited && !r.isCurrent) {
        ctx.fillStyle = r.locked ? 'rgba(66, 48, 34, 0.85)' : 'rgba(46, 40, 60, 0.84)';
        ctx.fillRect(rx, ry, roomW, roomH);
        ctx.strokeStyle = r.locked ? 'rgba(230, 194, 117, 0.78)' : 'rgba(221, 208, 184, 0.55)';
        ctx.lineWidth = expanded ? 1.5 : 1.1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, roomW - 1, roomH - 1);
      } else {
        // 已探索房间：高对比温润石青 / 古铜底色（未清偏深紫警告、已清偏亮青灰）
        ctx.fillStyle = r.isCurrent
          ? 'rgba(230, 194, 117, 0.36)'
          : r.type === 'boss'
          ? 'rgba(138, 32, 42, 0.62)'
          : r.cleared
          ? 'rgba(92, 108, 122, 0.78)'
          : 'rgba(64, 52, 78, 0.88)';
        ctx.fillRect(rx, ry, roomW, roomH);
        ctx.strokeStyle = r.isCurrent
          ? '#ffe4a3'
          : r.type === 'boss'
          ? 'rgba(232, 92, 102, 0.85)'
          : r.cleared
          ? 'rgba(184, 146, 78, 0.72)'
          : 'rgba(221, 208, 184, 0.58)';
        ctx.lineWidth = r.isCurrent ? (expanded ? 2.2 : 1.6) : 1.1;
        ctx.strokeRect(rx + 0.5, ry + 0.5, roomW - 1, roomH - 1);
      }

      // 特殊房间专属哥特印章（未踏足且隐藏类型的相邻房仅绘浅色问号）
      const glyphColor = ROOM_GLYPH_COLOR[r.type];
      if (r.locked && !r.visited) {
        const lw = Math.max(5, Math.min(roomW, roomH) * 0.44);
        ctx.fillStyle = '#f2d28b';
        ctx.fillRect(cx - lw * 0.5, cy - lw * 0.15, lw, lw * 0.65);
        ctx.strokeStyle = '#f2d28b';
        ctx.lineWidth = Math.max(1, lw * 0.18);
        ctx.beginPath();
        ctx.arc(cx, cy - lw * 0.18, lw * 0.3, Math.PI, 0);
        ctx.stroke();
      } else if (!r.visited && !r.isCurrent && r.hiddenType) {
        ctx.fillStyle = 'rgba(235, 224, 200, 0.78)';
        ctx.font = `700 ${expanded ? 13 : 9.5}px "EmberSerif", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', cx, cy + 0.5);
      } else if (glyphColor && (r.visited || r.revealed || r.isCurrent)) {
        const glyphSize = Math.max(9, Math.min(roomW, roomH) * 0.82);
        drawGothicRoomGlyph(ctx, r.type, cx, cy, glyphSize, glyphColor);
      } else if (r.hasPortal && r.visited) {
        drawGothicRoomGlyph(ctx, 'secret', cx, cy, Math.max(9, Math.min(roomW, roomH) * 0.72), '#8fd4de');
      }

      // 当前房：脉冲鎏金菱形准星与外光环
      if (r.isCurrent) {
        const ringR = Math.max(roomW, roomH) * (0.62 + pulse * 0.08);
        ctx.strokeStyle = `rgba(230, 194, 117, ${(0.35 + pulse * 0.4).toFixed(3)})`;
        ctx.lineWidth = expanded ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ringR);
        ctx.lineTo(cx + ringR, cy);
        ctx.lineTo(cx, cy + ringR);
        ctx.lineTo(cx - ringR, cy);
        ctx.closePath();
        ctx.stroke();

        if (!glyphColor) {
          ctx.fillStyle = '#e6c275';
          ctx.beginPath();
          ctx.arc(cx, cy, expanded ? 3.2 : 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 4. 锻铁黄铜双边框 + 四角古铜星盘刻度角饰
  ctx.strokeStyle = '#262124';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);

  ctx.strokeStyle = 'rgba(184, 146, 78, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(4.5, 4.5, w - 9, h - 9);

  const cornerLen = expanded ? 18 : 9;
  ctx.strokeStyle = '#e6c275';
  ctx.fillStyle = '#e6c275';
  ctx.lineWidth = expanded ? 1.8 : 1.2;
  drawAstrolabeCorner(ctx, 4.5, 4.5, 1, 1, cornerLen);
  drawAstrolabeCorner(ctx, w - 4.5, 4.5, -1, 1, cornerLen);
  drawAstrolabeCorner(ctx, 4.5, h - 4.5, 1, -1, cornerLen);
  drawAstrolabeCorner(ctx, w - 4.5, h - 4.5, -1, -1, cornerLen);

  // 可选大地图标题
  if (expanded && titleText) {
    ctx.font = '700 12px "EmberSerif", "Noto Sans SC", serif';
    ctx.fillStyle = '#ddd0b8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(titleText, 16, 12);
  }

  ctx.restore();
}

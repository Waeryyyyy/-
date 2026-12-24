import type { ObstacleBox, RoomData } from '../types';
import { drawContactShadow, drawSteppedLightPool } from './lighting';

const WALL_THICKNESS = 44;
const DOOR_HALF_WIDTH = 42;

/**
 * 幻梦猫窝专属柔和粉彩墙体与地面色调（与冷板岩地牢形成极强温暖反差）
 */
export const CAT_DEN_VOID_BG = '#261420';

/**
 * 绘制蓬松多层粉色棉花糖云朵垫
 */
function drawMarshmallowCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  nowSec: number,
  phase: number,
  tint: 'pink' | 'cream' | 'peach' = 'pink'
): void {
  const breathe = 1 + Math.sin(nowSec * 2.1 + phase) * 0.03;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * breathe, scale * (2 - breathe));

  // 柔和莓粉落地影
  ctx.fillStyle = 'rgba(130, 62, 92, 0.24)';
  ctx.beginPath();
  ctx.ellipse(2, 11, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  const colors =
    tint === 'cream'
      ? { edge: '#d998ad', base: '#ffe7ee', mid: '#fff5f8', hi: '#ffffff' }
      : tint === 'peach'
      ? { edge: '#cf8098', base: '#ffb8ca', mid: '#ffd7e0', hi: '#fff1f4' }
      : { edge: '#c97191', base: '#f7a1bc', mid: '#ffc5d7', hi: '#ffeef3' };

  const puffs: Array<[number, number, number]> = [
    [-18, 2, 12],
    [18, 2, 12],
    [-10, -6, 13],
    [10, -6, 13],
    [0, -9, 15],
    [0, 3, 14]
  ];

  // 外轮廓莓粉描边
  ctx.fillStyle = colors.edge;
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py + 1.5, r + 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 主棉花糖底色
  ctx.fillStyle = colors.base;
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 蓬松浅粉中层
  ctx.fillStyle = colors.mid;
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(px - 1, py - 2, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }
  // 糖霜奶油高光点
  ctx.fillStyle = colors.hi;
  ctx.beginPath();
  ctx.arc(-5, -13, 4.5, 0, Math.PI * 2);
  ctx.arc(6, -10, 3.2, 0, Math.PI * 2);
  ctx.arc(-15, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // 撒几颗彩虹/莓果小糖针
  ctx.fillStyle = '#fff0a8';
  ctx.fillRect(-10, -2, 3, 1.8);
  ctx.fillStyle = '#ff6b9d';
  ctx.fillRect(8, -1, 3, 1.8);
  ctx.fillStyle = '#a8e6ff';
  ctx.fillRect(0, -14, 3, 1.8);

  ctx.restore();
}

/**
 * 绘制双色粉白旋转棉花糖卷（立式可爱摆件）
 */
function drawMarshmallowSwirl(ctx: CanvasRenderingContext2D, x: number, y: number, r = 10): void {
  drawContactShadow(ctx, x, y + r * 0.85, r * 0.9, r * 0.38, 0.24);
  ctx.save();
  ctx.translate(x, y);
  // 外圈
  ctx.fillStyle = '#c97191';
  ctx.beginPath();
  ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
  ctx.fill();
  // 白底
  ctx.fillStyle = '#fff3f6';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // 粉色糖纹扇瓣
  ctx.fillStyle = '#ff9ebc';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, i * ((Math.PI * 2) / 3), i * ((Math.PI * 2) / 3) + 0.95);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.3, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制精致的小爱心（飘浮气泡/地毯装饰共用）
 */
function drawPixelHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.fillStyle = color;
  const s = size;
  ctx.fillRect(-s * 1.5, -s * 1.2, s * 1.3, s * 1.2);
  ctx.fillRect(s * 0.2, -s * 1.2, s * 1.3, s * 1.2);
  ctx.fillRect(-s * 1.8, -s * 0.4, s * 3.6, s * 1.2);
  ctx.fillRect(-s * 1.2, s * 0.6, s * 2.4, s * 0.9);
  ctx.fillRect(-s * 0.5, s * 1.3, s * 1.0, s * 0.6);
  ctx.restore();
}

/**
 * 绘制毛绒猫爪小脚印地毯印花
 */
function drawPawPrint(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 3, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [px, py] of [
    [-5.5, -2.5],
    [-2, -5.2],
    [2, -5.2],
    [5.5, -2.5]
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 绘制一只独立风格的可爱小猫（支持多种毛色与打盹/摇尾/扑球/眨眼姿态）
 */
function drawCozyKitten(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fur: 'white' | 'calico' | 'tabby' | 'black' | 'orange',
  nowSec: number,
  opts: {
    phase?: number;
    sleeping?: boolean;
    facing?: 1 | -1;
    bow?: boolean;
    playingBall?: boolean;
    heartBubble?: boolean;
  } = {}
): void {
  const phase = opts.phase ?? 0;
  const facing = opts.facing ?? 1;
  const bob = opts.sleeping ? Math.sin(nowSec * 2.0 + phase) * 1.1 : Math.abs(Math.sin(nowSec * 4.2 + phase)) * 2.2;
  const tailWag = Math.sin(nowSec * (opts.sleeping ? 1.8 : 6.2) + phase) * (opts.sleeping ? 3 : 6);

  const pal =
    fur === 'white'
      ? { body: '#fff8fa', shade: '#f0d8e0', earIn: '#ff9ebc', stripe: '#f2cad7', outline: '#8c5368' }
      : fur === 'calico'
      ? { body: '#fff6ee', shade: '#e8d4c5', earIn: '#ff9ebc', stripe: '#e69454', outline: '#6e4552' }
      : fur === 'tabby'
      ? { body: '#c4b19b', shade: '#9e8870', earIn: '#f29eb6', stripe: '#544337', outline: '#4f3540' }
      : fur === 'black'
      ? { body: '#3b2e3d', shade: '#241b28', earIn: '#ff8fb0', stripe: '#1e1522', outline: '#1a111d' }
      : { body: '#f7b267', shade: '#de9048', earIn: '#ff9ebc', stripe: '#c96f2e', outline: '#753f3a' };

  drawContactShadow(ctx, x, y + 11, 14, 5.5, 0.25);

  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(facing, 1);

  // 摇曳的小尾巴
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 5);
  ctx.quadraticCurveTo(-19, -1 + tailWag * 0.4, -17, -9 + tailWag * 0.65);
  ctx.stroke();
  ctx.strokeStyle = pal.body;
  ctx.lineWidth = 4;
  ctx.stroke();

  if (opts.sleeping) {
    // 蜷成一团的软糯毛球睡姿
    ctx.fillStyle = pal.outline;
    ctx.beginPath();
    ctx.ellipse(0, 3, 13.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.ellipse(0, 2.5, 11.8, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // 身体花纹
    if (fur === 'calico') {
      ctx.fillStyle = '#5c4640';
      ctx.beginPath();
      ctx.arc(-5, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e69454';
      ctx.beginPath();
      ctx.arc(4, -1, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (fur === 'tabby' || fur === 'orange') {
      ctx.fillStyle = pal.stripe;
      ctx.fillRect(-5, -3, 2.5, 6);
      ctx.fillRect(0, -4, 2.5, 7);
    }
    // 垂耳与闭眼
    ctx.fillStyle = pal.outline;
    ctx.fillRect(3, -8, 5, 5);
    ctx.fillRect(9, -6, 5, 5);
    ctx.fillStyle = pal.body;
    ctx.fillRect(4, -7, 3, 4);
    ctx.fillRect(10, -5, 3, 4);
    ctx.fillStyle = pal.earIn;
    ctx.fillRect(5, -6, 1.8, 2.2);
    ctx.fillStyle = pal.outline;
    ctx.fillRect(6, 1, 3.5, 1.4); // 睡眼弧线
    ctx.fillStyle = '#ff8fb0';
    ctx.fillRect(5.5, 3, 2.5, 1.6); // 粉腮红
  } else {
    // 坐姿毛绒身体
    ctx.fillStyle = pal.outline;
    ctx.fillRect(-10, -1, 20, 13);
    ctx.fillStyle = pal.body;
    ctx.fillRect(-8.5, 0.5, 17, 10);
    ctx.fillStyle = pal.shade;
    ctx.fillRect(-8.5, 8, 17, 2.5);
    // 身体花纹
    if (fur === 'calico') {
      ctx.fillStyle = '#5c4640';
      ctx.fillRect(-7, 2, 5, 5);
      ctx.fillStyle = '#e69454';
      ctx.fillRect(2, 3, 5, 4);
    } else if (fur === 'tabby' || fur === 'orange') {
      ctx.fillStyle = pal.stripe;
      ctx.fillRect(-6, 2, 2.5, 6);
      ctx.fillRect(3.5, 2, 2.5, 6);
    }
    // 小白爪
    ctx.fillStyle = '#fff5f7';
    ctx.fillRect(-6, 9, 4, 2.5);
    ctx.fillRect(2, 9, 4, 2.5);

    // 圆乎乎的大脑袋
    ctx.fillStyle = pal.outline;
    ctx.fillRect(-10.5, -13.5, 21, 14);
    ctx.fillStyle = pal.body;
    ctx.fillRect(-9, -12, 18, 11);
    // 尖尖三角耳朵
    ctx.fillStyle = pal.outline;
    ctx.fillRect(-10, -18, 6, 6);
    ctx.fillRect(4, -18, 6, 6);
    ctx.fillStyle = pal.body;
    ctx.fillRect(-8.5, -16.5, 4, 5);
    ctx.fillRect(4.5, -16.5, 4, 5);
    ctx.fillStyle = pal.earIn;
    ctx.fillRect(-7.5, -15, 2.4, 3);
    ctx.fillRect(5.2, -15, 2.4, 3);
    // 额头花纹
    if (fur === 'tabby' || fur === 'orange') {
      ctx.fillStyle = pal.stripe;
      ctx.fillRect(-4, -11.5, 2, 4);
      ctx.fillRect(-0.8, -12, 1.8, 4.5);
      ctx.fillRect(2.2, -11.5, 2, 4);
    } else if (fur === 'calico') {
      ctx.fillStyle = '#e69454';
      ctx.fillRect(-8.5, -12, 6, 4.5);
      ctx.fillStyle = '#5c4640';
      ctx.fillRect(3.5, -12, 5.5, 4);
    }
    // 眼睛（周期眨眼）
    const blinking = Math.sin(nowSec * 1.9 + phase * 3.1) > 0.94;
    if (blinking) {
      ctx.fillStyle = fur === 'black' ? '#ffe082' : pal.outline;
      ctx.fillRect(-6.5, -6.5, 3.8, 1.4);
      ctx.fillRect(2.8, -6.5, 3.8, 1.4);
    } else {
      ctx.fillStyle = fur === 'black' ? '#ffe082' : '#241822';
      ctx.fillRect(-6, -8, 3.2, 3.8);
      ctx.fillRect(3, -8, 3.2, 3.8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-5.6, -7.8, 1.4, 1.4);
      ctx.fillRect(3.4, -7.8, 1.4, 1.4);
    }
    // 粉红小鼻子与腮红
    ctx.fillStyle = '#ff85ad';
    ctx.fillRect(-1.2, -4.5, 2.4, 1.8);
    ctx.fillStyle = 'rgba(255, 130, 173, 0.58)';
    ctx.fillRect(-8, -4.2, 2.8, 1.8);
    ctx.fillRect(5.2, -4.2, 2.8, 1.8);

    // 可选粉色蝴蝶结
    if (opts.bow) {
      ctx.fillStyle = '#ff6b9d';
      ctx.fillRect(-6, -15.5, 4, 3);
      ctx.fillRect(-1, -15.5, 4, 3);
      ctx.fillStyle = '#ffd6e5';
      ctx.fillRect(-2.5, -15, 2.2, 2.2);
    }
  }
  ctx.restore();

  // 玩粉色毛线球动画
  if (opts.playingBall) {
    const bx = x + facing * 19 + Math.sin(nowSec * 4.5 + phase) * 3;
    const by = y + 8;
    ctx.strokeStyle = '#ff85ad';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + facing * 9, y + 6);
    ctx.quadraticCurveTo(x + facing * 14, y + 14, bx, by);
    ctx.stroke();
    ctx.fillStyle = '#b85075';
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff99bd';
    ctx.beginPath();
    ctx.arc(bx - 1, by - 1, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 漂浮 Zzz 睡眠气泡
  if (opts.sleeping) {
    const zShift = (nowSec * 12 + phase * 5) % 20;
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, 1 - zShift / 22);
    ctx.font = '900 10px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#fff5f8';
    ctx.fillText('z', x + 12 + zShift * 0.25, y - 10 - zShift);
    if (zShift > 6) {
      ctx.font = '900 8px "Noto Sans SC", sans-serif';
      ctx.fillText('Z', x + 17 + zShift * 0.3, y - 4 - zShift * 0.8);
    }
    ctx.restore();
  }

  // 偶尔飘出粉色小爱心
  if (opts.heartBubble && Math.sin(nowSec * 1.4 + phase) > 0.35) {
    const hRise = ((nowSec * 14 + phase * 7) % 18);
    ctx.save();
    ctx.globalAlpha = Math.max(0.2, 1 - hRise / 18);
    drawPixelHeart(ctx, x, y - 24 - hRise, 2.2, '#ff6b9d');
    ctx.restore();
  }
}

/**
 * 绘制草莓牛奶小碟
 */
function drawMilkSaucer(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  drawContactShadow(ctx, x, y + 3, 12, 5.5, 0.2);
  ctx.fillStyle = '#d989a4';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5f8';
  ctx.beginPath();
  ctx.ellipse(x, y, 9.5, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc7d9';
  ctx.beginPath();
  ctx.ellipse(x, y, 6.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 3, y - 1.5, 3, 1.5);
}

/**
 * 绘制粉色梦境猫猫房的软垫格地板 + 棉花糖云堆 + 可爱小猫群
 */
export function renderCatDenFloorAndProps(ctx: CanvasRenderingContext2D, room: RoomData, nowSec: number): void {
  const hw = room.width / 2;
  const hh = room.height / 2;

  // 1. 柔和樱粉 + 奶油桃粉软垫棋盘格地板
  const tile = 40;
  for (let y = -hh; y < hh; y += tile) {
    for (let x = -hw; x < hw; x += tile) {
      const ix = Math.floor((x + hw) / tile);
      const iy = Math.floor((y + hh) / tile);
      const isAlt = (ix + iy) % 2 === 0;
      ctx.fillStyle = isAlt ? '#e8c4d1' : '#deb2c2';
      ctx.fillRect(x, y, Math.min(tile, hw - x), Math.min(tile, hh - y));
      // 柔和圆点针脚（降低亮白反光，让白色小猫与拾取文字更清晰）
      ctx.fillStyle = isAlt ? 'rgba(255, 244, 248, 0.24)' : 'rgba(196, 118, 146, 0.22)';
      ctx.fillRect(x + 19, y + 19, 3, 3);
    }
  }

  // 2. 中心超大软萌粉色棉花糖圆形毛绒地毯
  ctx.fillStyle = 'rgba(204, 108, 144, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 152, 98, 0, 0, Math.PI * 2);
  ctx.fill();
  // 花瓣波浪外缘
  ctx.fillStyle = '#ffbfd3';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 124, Math.sin(a) * 76 + 2, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffe5ee';
  ctx.beginPath();
  ctx.ellipse(0, 2, 128, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff9ebc';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 2, 108, 64, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. 通向四扇门的可爱粉白猫爪脚印小径
  const pawCol = 'rgba(214, 114, 150, 0.45)';
  if (room.doors.down) {
    for (let i = 0; i < 4; i++) {
      drawPawPrint(ctx, i % 2 === 0 ? -12 : 12, 108 + i * 32, 0, pawCol);
    }
  }
  if (room.doors.up) {
    for (let i = 0; i < 4; i++) {
      drawPawPrint(ctx, i % 2 === 0 ? -12 : 12, -104 - i * 32, 0, pawCol);
    }
  }
  if (room.doors.left) {
    for (let i = 0; i < 4; i++) {
      drawPawPrint(ctx, -158 - i * 38, i % 2 === 0 ? -10 : 10, -Math.PI / 2, pawCol);
    }
  }
  if (room.doors.right) {
    for (let i = 0; i < 4; i++) {
      drawPawPrint(ctx, 158 + i * 38, i % 2 === 0 ? -10 : 10, Math.PI / 2, pawCol);
    }
  }

  // 4. 满屋子蓬松粉色棉花糖云海（与蜡烛 ±190,±130、礼盒 ±231,0 及四向门洞完全错开！）
  drawMarshmallowCloud(ctx, -266, -170, 1.25, nowSec, 0.2, 'pink');
  drawMarshmallowCloud(ctx, 266, -170, 1.22, nowSec, 1.4, 'cream');
  drawMarshmallowCloud(ctx, -266, 168, 1.26, nowSec, 2.7, 'peach');
  drawMarshmallowCloud(ctx, 266, 168, 1.22, nowSec, 4.1, 'pink');
  drawMarshmallowCloud(ctx, -108, -108, 0.92, nowSec, 0.9, 'cream');
  drawMarshmallowCloud(ctx, 114, 118, 0.94, nowSec, 3.3, 'peach');
  // 额外铺满角落与边缘的软萌棉花糖小云朵
  drawMarshmallowCloud(ctx, -98, 158, 0.85, nowSec, 1.9, 'pink');
  drawMarshmallowCloud(ctx, 108, -162, 0.88, nowSec, 2.4, 'peach');
  drawMarshmallowCloud(ctx, 276, -68, 0.78, nowSec, 0.6, 'cream');
  drawMarshmallowCloud(ctx, -276, 72, 0.78, nowSec, 4.7, 'pink');
  drawMarshmallowCloud(ctx, 198, -196, 0.68, nowSec, 3.1, 'cream');
  drawMarshmallowCloud(ctx, -196, 198, 0.68, nowSec, 5.2, 'pink');

  // 旋转棉花糖卷与草莓牛奶碟
  drawMarshmallowSwirl(ctx, -150, 42, 11);
  drawMarshmallowSwirl(ctx, 154, -52, 10);
  drawMarshmallowSwirl(ctx, 74, -92, 9);
  drawMarshmallowSwirl(ctx, -64, 96, 9);
  drawMilkSaucer(ctx, -126, 86);
  drawMilkSaucer(ctx, 146, -158);
  drawMilkSaucer(ctx, 156, 154);

  // 零星小花与爱心贴花
  drawPixelHeart(ctx, -64, -148, 3, 'rgba(255, 122, 168, 0.48)');
  drawPixelHeart(ctx, 74, 164, 3, 'rgba(255, 122, 168, 0.48)');
  drawPixelHeart(ctx, 218, 72, 2.6, 'rgba(255, 122, 168, 0.42)');
  drawPixelHeart(ctx, -218, -74, 2.6, 'rgba(255, 122, 168, 0.42)');

  // 5. 6 只毛色各异、完全不被遮挡的可爱小猫伙伴！
  drawCozyKitten(ctx, -264, -180, 'white', nowSec, { phase: 0.4, sleeping: true, facing: 1 });
  drawCozyKitten(ctx, 264, -180, 'calico', nowSec, { phase: 1.8, facing: -1, heartBubble: true });
  drawCozyKitten(ctx, -264, 156, 'tabby', nowSec, { phase: 2.5, facing: 1, playingBall: true });
  drawCozyKitten(ctx, 264, 156, 'black', nowSec, { phase: 3.9, facing: -1, bow: true, heartBubble: true });
  drawCozyKitten(ctx, -108, -118, 'orange', nowSec, { phase: 5.1, sleeping: true, facing: -1 });
  drawCozyKitten(ctx, 114, 108, 'white', nowSec, { phase: 2.1, facing: -1, bow: true, heartBubble: true });

  // 6. 柔和的暖粉内墙投影（营造 cozy 小屋包裹感）
  const shadowColor = 'rgba(186, 100, 134, 0.16)';
  ctx.fillStyle = shadowColor;
  ctx.fillRect(-hw, -hh, room.width, 16);
  ctx.fillRect(-hw, hh - 10, room.width, 10);
  ctx.fillRect(-hw, -hh, 14, room.height);
  ctx.fillRect(hw - 14, -hh, 14, room.height);
}

/**
 * 绘制粉色奶油糖果小屋墙壁、波浪蕾丝裙边与暖黄串灯
 */
export function renderCatDenWallsAndStringLights(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  nowSec: number
): void {
  const hw = room.width / 2;
  const hh = room.height / 2;
  const wt = WALL_THICKNESS;

  // 外墙草莓奶油主色
  ctx.fillStyle = '#c46c8e';
  ctx.fillRect(-hw - wt, -hh - wt, room.width + wt * 2, wt);
  ctx.fillRect(-hw - wt, hh, room.width + wt * 2, wt);
  ctx.fillRect(-hw - wt, -hh, wt, room.height);
  ctx.fillRect(hw, -hh, wt, room.height);

  // 顶面柔粉奶油夹心层
  ctx.fillStyle = '#e89bb7';
  ctx.fillRect(-hw - wt + 4, -hh - wt + 4, room.width + wt * 2 - 8, wt - 18);
  ctx.fillRect(-hw - wt + 4, hh + 6, room.width + wt * 2 - 8, wt - 12);
  ctx.fillRect(-hw - wt + 4, -hh, wt - 10, room.height);
  ctx.fillRect(hw + 6, -hh, wt - 10, room.height);

  // 北墙奶油立面 + 糖霜竖条纹壁纸
  ctx.fillStyle = '#ffd6e5';
  ctx.fillRect(-hw, -hh - 18, room.width, 18);
  ctx.fillStyle = '#ffc2d8';
  for (let x = -hw; x < hw; x += 24) {
    ctx.fillRect(x, -hh - 18, 8, 18);
  }
  // 北墙下沿波浪糖霜花边
  ctx.fillStyle = '#fff5f8';
  for (let x = -hw + 8; x < hw; x += 16) {
    ctx.beginPath();
    ctx.arc(x, -hh - 18, 6, 0, Math.PI);
    ctx.fill();
  }

  // 四角奶白蝴蝶结木柱装饰
  for (const [cx, cy] of [
    [-hw - wt / 2, -hh - wt / 2],
    [hw + wt / 2, -hh - wt / 2],
    [-hw - wt / 2, hh + wt / 2],
    [hw + wt / 2, hh + wt / 2]
  ]) {
    ctx.fillStyle = '#ffbfd3';
    ctx.fillRect(cx - 10, cy - 10, 20, 20);
    ctx.fillStyle = '#fff5f8';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.fillStyle = '#ff6b9d';
    ctx.fillRect(cx - 3, cy - 3, 6, 6);
  }

  // 门拱下方温暖毛绒门垫
  ctx.fillStyle = '#ffb0c9';
  if (room.doors.up) ctx.fillRect(-DOOR_HALF_WIDTH + 4, -hh, DOOR_HALF_WIDTH * 2 - 8, 10);
  if (room.doors.down) ctx.fillRect(-DOOR_HALF_WIDTH + 4, hh - 10, DOOR_HALF_WIDTH * 2 - 8, 10);
  if (room.doors.left) ctx.fillRect(-hw, -DOOR_HALF_WIDTH + 4, 10, DOOR_HALF_WIDTH * 2 - 8);
  if (room.doors.right) ctx.fillRect(hw - 10, -DOOR_HALF_WIDTH + 4, 10, DOOR_HALF_WIDTH * 2 - 8);

  // 北墙垂挂发光暖粉/奶油串灯（避开北门正上方）
  const segments: Array<[number, number]> = room.doors.up
    ? [
        [-hw + 20, -DOOR_HALF_WIDTH - 14],
        [DOOR_HALF_WIDTH + 14, hw - 20]
      ]
    : [[-hw + 20, hw - 20]];

  for (const [sx, ex] of segments) {
    ctx.strokeStyle = '#9c4e6d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, -hh - 28);
    ctx.quadraticCurveTo((sx + ex) / 2, -hh - 6, ex, -hh - 28);
    ctx.stroke();

    const bulbs = Math.max(3, Math.floor((ex - sx) / 48));
    for (let i = 1; i <= bulbs; i++) {
      const t = i / (bulbs + 1);
      const bx = sx + (ex - sx) * t;
      const by = (1 - t) * (1 - t) * (-hh - 28) + 2 * (1 - t) * t * (-hh - 6) + t * t * (-hh - 28);
      const twinkle = 0.78 + Math.sin(nowSec * 3.8 + i * 1.7 + bx * 0.03) * 0.22;
      const isPink = i % 2 === 0;
      drawSteppedLightPool(
        ctx,
        bx,
        by + 3,
        18 * twinkle,
        isPink ? '255, 168, 200' : '255, 232, 168',
        0.26 * twinkle,
        { steps: 2 }
      );
      ctx.fillStyle = isPink ? '#ffbad2' : '#fff0b8';
      ctx.beginPath();
      ctx.arc(bx, by + 3, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * 将猫猫房里的障碍物替换为粉色棉花糖墩 / 草莓粉暖烛台 / 蝴蝶结礼盒（碰撞盒不变）
 */
export function renderCatDenObstacle(ctx: CanvasRenderingContext2D, box: ObstacleBox, nowSec: number): void {
  const x = box.x - box.w / 2;
  const y = box.y - box.h / 2;

  if (box.kind === 'brazier') {
    const flicker = 0.9 + Math.sin(nowSec * 6.5 + box.x * 0.1) * 0.1;
    // 柔暖粉金光晕
    drawSteppedLightPool(ctx, box.x, box.y - 2, 62 * flicker, '255, 198, 214', 0.32 * flicker, {
      steps: 3,
      softRimAlpha: 0.08
    });
    drawContactShadow(ctx, box.x, box.y + 13, 18, 8, 0.25);
    // 奶油陶瓷烛台碗
    ctx.fillStyle = '#c46c8e';
    ctx.fillRect(x + 4, y + 6, box.w - 8, box.h - 10);
    ctx.fillStyle = '#fff5f8';
    ctx.fillRect(x + 6, y + 8, box.w - 12, box.h - 14);
    ctx.fillStyle = '#ff9ebc';
    ctx.fillRect(x + 6, y + box.h - 14, box.w - 12, 5);
    // 草莓粉香薰蜡烛芯与暖黄火苗
    ctx.fillStyle = '#ffd1e1';
    ctx.fillRect(box.x - 5, y + 2, 10, 12);
    ctx.fillStyle = '#ff9e4a';
    ctx.beginPath();
    ctx.ellipse(box.x, y - 2, 4.5, 6.5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8c7';
    ctx.beginPath();
    ctx.ellipse(box.x, y - 1, 2.3, 3.8 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (box.kind === 'crate') {
    if (box.hitFlashTimer && box.hitFlashTimer > 0) {
      ctx.fillStyle = '#fff5f8';
      ctx.fillRect(x, y, box.w, box.h);
      return;
    }
    // 草莓奶油蝴蝶结礼物盒（可打破掉落好东西！）
    drawContactShadow(ctx, box.x, box.y + box.h * 0.42, box.w * 0.5, 8, 0.24);
    ctx.fillStyle = '#b85c80';
    ctx.fillRect(x - 1, y - 1, box.w + 2, box.h + 2);
    ctx.fillStyle = '#ffd1e1';
    ctx.fillRect(x + 1, y + 1, box.w - 2, box.h - 9);
    ctx.fillStyle = '#f2a2bc';
    ctx.fillRect(x + 1, y + box.h - 8, box.w - 2, 7);
    // 十字粉色丝带
    ctx.fillStyle = '#ff5e96';
    ctx.fillRect(box.x - 3, y + 1, 6, box.h - 2);
    ctx.fillRect(x + 1, box.y - 4, box.w - 2, 5);
    // 顶部可爱小蝴蝶结
    ctx.fillStyle = '#ff85b3';
    ctx.fillRect(box.x - 8, y - 4, 6, 5);
    ctx.fillRect(box.x + 2, y - 4, 6, 5);
    ctx.fillStyle = '#fff5f8';
    ctx.fillRect(box.x - 2, y - 3, 4, 4);
  } else {
    // 若以后有 pillar，也画成巨型双层棉花糖墩
    drawMarshmallowCloud(ctx, box.x, box.y, 1.15, nowSec, box.x * 0.05, 'pink');
  }
}

/**
 * 幻梦猫窝专属中央超大粉色棉花糖云窝（取代深褐柳条筐，全屋粉嫩统一）
 */
export function renderCatDenCenterNest(ctx: CanvasRenderingContext2D, x: number, y: number, nowSec: number): void {
  drawMarshmallowCloud(ctx, x, y + 6, 1.85, nowSec, 0.0, 'pink');
  drawMarshmallowCloud(ctx, x, y + 2, 1.38, nowSec, 1.1, 'cream');
  drawMilkSaucer(ctx, x + 52, y + 12);
  // 粉色小毛线球
  ctx.save();
  ctx.strokeStyle = '#ff6b9d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 46, y + 14);
  ctx.quadraticCurveTo(x - 36, y + 24, x - 24, y + 16);
  ctx.stroke();
  ctx.fillStyle = '#c45880';
  ctx.beginPath();
  ctx.arc(x - 50, y + 12, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9ebc';
  ctx.beginPath();
  ctx.arc(x - 51.2, y + 10.6, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 渲染猫猫房空气里飘浮的樱花瓣、粉色糖霜星屑与小爱心
 */
export function renderCatDenAmbientParticles(ctx: CanvasRenderingContext2D, room: RoomData, nowSec: number): void {
  const hw = room.width / 2;
  const hh = room.height / 2;
  for (let i = 0; i < 24; i++) {
    const px = -hw + ((i * 73 + nowSec * (8 + (i % 4) * 3) + Math.sin(nowSec * 1.6 + i) * 14) % room.width);
    const py = -hh + ((((i * 53 + nowSec * (11 + (i % 3) * 4)) % room.height) + room.height) % room.height);
    const alpha = 0.45 + Math.sin(nowSec * 2.5 + i * 1.2) * 0.25;
    ctx.save();
    ctx.globalAlpha = Math.max(0.18, alpha);
    if (i % 6 === 0) {
      drawPixelHeart(ctx, px, py, 2.0, '#ff85b3');
    } else if (i % 3 === 0) {
      ctx.fillStyle = '#fff8fa';
      ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
    } else {
      ctx.translate(Math.round(px), Math.round(py));
      ctx.rotate(nowSec * 0.9 + i);
      ctx.fillStyle = '#ffadc8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

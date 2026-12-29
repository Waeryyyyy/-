import { getCampV4Image, type CampV4Kind } from '../assets/campV4Assets';
import { drawPixelSprite } from '../assets/pixelSprites';
import {
  CAMP_CAMPFIRE,
  CAMP_HERO_SEATS,
  CAMP_SPAWN,
  CAMP_SPOTS,
  CAMP_WALKABLE_RECTS,
  CAMP_WORLD_BOUNDS
} from '../config/campLayout';
import { renderCampFirstRunPath } from './ftueOverlay';
import { HERO_CONFIGS } from '../config/weapons';
import type {
  CatCompanionState,
  CatVariant,
  FloatingText,
  HeroConfig,
  LobbyInteractPrompt,
  MetaSaveData,
  ParticleInstance,
  PlayerState,
  ProjectileInstance,
  RunSaveData
} from '../types';
import {
  drawAmbientVignette,
  drawContactShadow,
  drawEtherealPortalVortex,
  drawSteppedLightPool
} from './lighting';
import { PixiGpuVfxLayer } from './pixiGpuVfx';

function drawCampV4(
  ctx: CanvasRenderingContext2D,
  key: CampV4Kind,
  centerX: number,
  bottomY: number,
  drawW: number,
  drawH?: number
): boolean {
  const img = getCampV4Image(key);
  if (!img) return false;
  const h = drawH ?? Math.round((img.naturalHeight / img.naturalWidth) * drawW);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, Math.round(centerX - drawW / 2), Math.round(bottomY - h), Math.round(drawW), Math.round(h));
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/** 确定性伪随机（杜绝热路径每帧闪烁与裸 Math.random） */
function detRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** 离线烘焙烟熏玄武岩石板无缝地砖（暖黑曜石色盘，对齐 V1.7 / V1.8 UI） */
function getSanctuaryBasaltTile(): HTMLCanvasElement {
  const size = 192;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d')!;
  octx.fillStyle = '#141112';
  octx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  const shades = ['#251f1e', '#2b2422', '#201b1b', '#2e2623', '#1d1919', '#27211f'];

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offsetX;
      const by = r * bh;
      const seed = r * 31 + (c + 2) * 17;
      const base = shades[Math.floor(detRand(seed) * shades.length)];
      // 主石板（留 2px 深缝）
      octx.fillStyle = base;
      octx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      // 顶沿微弱风化亮边 + 底沿厚重暗边
      octx.fillStyle = 'rgba(210, 186, 152, 0.065)';
      octx.fillRect(bx + 2, by + 1, bw - 4, 2);
      octx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      octx.fillRect(bx + 1, by + bh - 3, bw - 2, 2);
      // 细微石纹肌理点与风化微斑
      for (let k = 0; k < 5; k++) {
        const px = bx + 3 + detRand(seed + k * 7) * (bw - 6);
        const py = by + 3 + detRand(seed + k * 13) * (bh - 6);
        octx.fillStyle = k % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(186,158,120,0.05)';
        octx.fillRect(Math.round(px), Math.round(py), 2 + Math.floor(detRand(seed + k) * 3), 2);
      }
      // 偶发石缝暗苔点
      if (detRand(seed + 99) > 0.72) {
        octx.fillStyle = 'rgba(72, 82, 56, 0.24)';
        octx.fillRect(Math.round(bx + 1 + detRand(seed + 11) * 10), by + 1, 5, 2);
      }
    }
  }
  return off;
}

export interface CampDummyLike {
  x: number;
  y: number;
  flash: number;
  wobble: number;
  tag?: 'base' | 'armor' | 'aoe';
}

export interface CampTouchStickLike {
  touchId: number;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

export interface CampRenderState {
  ctx: CanvasRenderingContext2D;
  viewW: number;
  viewH: number;
  worldScale: number;
  camOffsetY: number;
  camX: number;
  camY: number;
  groundPatterns: Map<string, CanvasPattern>;
  metaSave: MetaSaveData;
  selectedHeroId: string;
  selectedCatVariant: CatVariant;
  player: PlayerState;
  cat: CatCompanionState;
  lobbyDummies: CampDummyLike[];
  projectiles: ProjectileInstance[];
  particles: ParticleInstance[];
  floatingTexts: FloatingText[];
  currentLobbyPrompt: LobbyInteractPrompt | null;
  lobbyModalOpen: boolean;
  settingsPreviewActive: boolean;
  mouseInside: boolean;
  mouseFiring: boolean;
  mouseScreenX: number;
  mouseScreenY: number;
  isTouchMode: boolean;
  moveStick: CampTouchStickLike | null;
  aimStick: CampTouchStickLike | null;
  heroAimActive: boolean;
  heroMuzzleAngle: number;
  heroMuzzleFlash: number;
  heroRecoil: number;
  heroSwingSign: number;
  skipVignette?: boolean;
  hasSavedRun: () => RunSaveData | null;
  getHeroConfig: () => HeroConfig;
  getStickAnchors: () => { moveX: number; moveY: number; aimX: number; aimY: number };
  shouldShowSticks: () => boolean;
  renderDetailedWalls: (
    ctx: CanvasRenderingContext2D,
    roomW: number,
    roomH: number,
    wallPal: unknown,
    nowSec: number,
    skipNorthTorchX?: number[]
  ) => void;
  renderPixelFlame: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    nowSec: number,
    seed: number,
    variant?: 'fire' | 'soul'
  ) => void;
  renderHeroEntity: (
    ctx: CanvasRenderingContext2D,
    opts: {
      hero: HeroConfig;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: number;
      aimAngle: number;
      isAiming: boolean;
      recoil: number;
      swingSign: number;
      muzzleFlash: number;
      muzzleAngle: number;
      animTimer: number;
      hitFlash: boolean;
      scale: number;
      nowSec: number;
      showRing?: boolean;
      ringColor?: string;
      isPlayer?: boolean;
    }
  ) => void;
  renderCatEntity: (
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: number;
      variant: CatVariant;
      animTimer: number;
      scale: number;
      nowSec: number;
      pouncing?: boolean;
      speechText?: string | null;
      blinkPhase?: number;
    }
  ) => void;
  renderVirtualStick: (
    ctx: CanvasRenderingContext2D,
    stick: CampTouchStickLike | null,
    defaultX: number,
    defaultY: number,
    label: string,
    knobColor: string,
    ringFill: string
  ) => void;
}

/** 暗黑哥特八角斜切锻铁铜边铭牌（告别圆角胶囊） */
function drawWorldLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSize = 11,
  sub?: boolean
): void {
  ctx.save();
  ctx.font = `700 ${fontSize}px "EmberSerif", "Songti SC", "Noto Sans SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const padX = sub ? 8 : 10;
  const pillW = tw + padX * 2;
  const pillH = fontSize + 9;
  const rx = Math.round(x - pillW / 2);
  const ry = Math.round(y - pillH / 2);
  const ch = 4;

  ctx.beginPath();
  ctx.moveTo(rx + ch, ry);
  ctx.lineTo(rx + pillW - ch, ry);
  ctx.lineTo(rx + pillW, ry + ch);
  ctx.lineTo(rx + pillW, ry + pillH - ch);
  ctx.lineTo(rx + pillW - ch, ry + pillH);
  ctx.lineTo(rx + ch, ry + pillH);
  ctx.lineTo(rx, ry + pillH - ch);
  ctx.lineTo(rx, ry + ch);
  ctx.closePath();

  ctx.fillStyle = sub ? 'rgba(18, 14, 15, 0.78)' : 'rgba(14, 11, 12, 0.88)';
  ctx.fill();
  ctx.strokeStyle = sub ? 'rgba(143, 110, 63, 0.42)' : 'rgba(202, 162, 92, 0.62)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#070506';
  ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), Math.round(y) + 0.5);
  ctx.restore();
}

/** 渲染营地柳条羊皮猫窝（供其它模块复用） */
export function renderCatNestProp(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  drawContactShadow(ctx, 2, 12, 44, 18, 0.56);
  if (!drawCampV4(ctx, 'camp_cat_nest', 4, 24, 96)) {
    ctx.fillStyle = '#3d2a1d';
    ctx.beginPath();
    ctx.ellipse(0, 2, 38, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d695a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** L0：悬崖深渊长夜天幕、破云微星与哥特远景尖塔群 */
function drawAbyssBackdrop(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, camX: number, camY: number, nowSec: number): void {
  const skyGrad = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.24,
    viewH * 0.08,
    viewW * 0.5,
    viewH * 0.58,
    Math.max(viewW, viewH) * 0.85
  );
  skyGrad.addColorStop(0, '#1e161b');
  skyGrad.addColorStop(0.45, '#120e11');
  skyGrad.addColorStop(1, '#080607');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // 远景微微视差的破晓冷星与残灰
  const px = -camX * 0.06;
  const py = -camY * 0.05;
  for (let i = 0; i < 64; i++) {
    const sx = ((detRand(i * 3.1) * (viewW + 240) + px) % (viewW + 240) + (viewW + 240)) % (viewW + 240) - 120;
    const sy = ((detRand(i * 7.7) * (viewH * 0.72) + py) % (viewH * 0.72) + viewH * 0.72) % (viewH * 0.72);
    const twinkle = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(nowSec * (1.2 + detRand(i) * 2.2) + i));
    const sz = detRand(i * 11.3) > 0.82 ? 2 : 1.2;
    ctx.fillStyle = detRand(i * 5.3) > 0.78 ? `rgba(226, 190, 118, ${twinkle * 0.75})` : `rgba(205, 196, 184, ${twinkle * 0.48})`;
    ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
  }

  // 远景哥特废墟尖塔剪影（极低对比，拉出“悬崖古修道院”景深）
  ctx.save();
  const spireParallax = -camX * 0.14;
  ctx.fillStyle = '#0e0a0d';
  const baseLineY = viewH * 0.78 - camY * 0.06;
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  ctx.lineTo(0, baseLineY);
  const towers: Array<[number, number, number]> = [
    [0.06, 95, 42],
    [0.14, 155, 34],
    [0.24, 78, 56],
    [0.36, 128, 30],
    [0.64, 118, 32],
    [0.75, 168, 44],
    [0.86, 102, 52],
    [0.95, 138, 38]
  ];
  for (const [ratio, h, w] of towers) {
    const tx = ratio * viewW + spireParallax;
    ctx.lineTo(tx - w * 0.7, baseLineY);
    ctx.lineTo(tx - w * 0.42, baseLineY - h * 0.56);
    ctx.lineTo(tx, baseLineY - h);
    ctx.lineTo(tx + w * 0.42, baseLineY - h * 0.56);
    ctx.lineTo(tx + w * 0.7, baseLineY);
  }
  ctx.lineTo(viewW, baseLineY);
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  // 尖塔窗口幽微暖光点（暗示长夜中零星余烬）
  for (let i = 0; i < towers.length; i++) {
    const [ratio, h] = towers[i];
    if (i % 2 === 1) continue;
    const tx = ratio * viewW + spireParallax;
    const glow = 0.28 + Math.sin(nowSec * 1.9 + i * 2) * 0.12;
    ctx.fillStyle = `rgba(218, 128, 54, ${glow})`;
    ctx.fillRect(Math.round(tx - 1.5), Math.round(baseLineY - h * 0.46), 3, 7);
  }

  // 底部缓慢翻涌的深渊雾霭（淡暗灰褐 + 微弱余烬熏红）
  const mistDrift = Math.sin(nowSec * 0.28) * 32;
  const mistGrad = ctx.createLinearGradient(0, viewH * 0.62, 0, viewH);
  mistGrad.addColorStop(0, 'rgba(18, 12, 13, 0)');
  mistGrad.addColorStop(0.55, 'rgba(34, 22, 20, 0.28)');
  mistGrad.addColorStop(1, 'rgba(56, 26, 18, 0.46)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(-40 + mistDrift, viewH * 0.62, viewW + 80, viewH * 0.38);
  ctx.restore();
}

/** 锻铁立体火盆（带铁架、煤炭与动态像素火舌） */
function drawIronBrazier(
  ctx: CanvasRenderingContext2D,
  camp: CampRenderState,
  x: number,
  y: number,
  nowSec: number,
  seed: number,
  flicker: number,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawSteppedLightPool(ctx, 0, 0, 62 * flicker, '232, 138, 48', 0.20 * flicker, {
    steps: 3,
    softRimAlpha: 0.05,
    squashY: 0.85
  });
  drawContactShadow(ctx, 0, 10, 16, 7, 0.55);
  // 铁足与托盘
  ctx.fillStyle = '#0c090a';
  ctx.fillRect(-10, -4, 20, 14);
  ctx.fillStyle = '#38302d';
  ctx.fillRect(-8, -2, 16, 10);
  ctx.fillStyle = '#8f6e3f';
  ctx.fillRect(-10, -5, 20, 3);
  ctx.fillRect(-7, 7, 14, 2);
  // 红热炉炭
  ctx.fillStyle = '#a83c1c';
  ctx.beginPath();
  ctx.ellipse(0, -4, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  camp.renderPixelFlame(ctx, 0, -10, 0.42, nowSec, seed, 'fire');
  ctx.restore();
}

/** 立体哥特石柱 / 残破柱头 */
function drawGothicPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  broken = false
): void {
  ctx.save();
  ctx.translate(x, y);
  drawContactShadow(ctx, 2, 6, 22, 10, 0.55);
  // 底座阶石
  ctx.fillStyle = '#0c090a';
  ctx.fillRect(-18, -8, 36, 16);
  ctx.fillStyle = '#3a312c';
  ctx.fillRect(-16, -6, 32, 12);
  ctx.fillStyle = '#5c4e43';
  ctx.fillRect(-15, -6, 30, 3);
  // 柱身（左右明暗面 + 竖槽凹痕）
  const shaftH = broken ? Math.round(h * 0.62) : h;
  ctx.fillStyle = '#0b0809';
  ctx.fillRect(-14, -shaftH - 4, 28, shaftH + 2);
  ctx.fillStyle = '#2d2623';
  ctx.fillRect(-12, -shaftH - 2, 24, shaftH);
  ctx.fillStyle = '#473c35';
  ctx.fillRect(-12, -shaftH - 2, 9, shaftH);
  ctx.fillStyle = '#1b1615';
  ctx.fillRect(6, -shaftH - 2, 6, shaftH);
  // 纵向石棱
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(-4, -shaftH, 2, shaftH - 2);
  ctx.fillRect(2, -shaftH, 2, shaftH - 2);
  // 顶帽（完整柱头带古铜箍 / 断柱呈现锯齿裂面）
  if (broken) {
    ctx.fillStyle = '#5a4d43';
    ctx.beginPath();
    ctx.moveTo(-12, -shaftH - 2);
    ctx.lineTo(-4, -shaftH - 11);
    ctx.lineTo(3, -shaftH - 5);
    ctx.lineTo(10, -shaftH - 9);
    ctx.lineTo(12, -shaftH - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-17, -shaftH - 12, 34, 11);
    ctx.fillStyle = '#4f4339';
    ctx.fillRect(-15, -shaftH - 10, 30, 7);
    ctx.fillStyle = '#8f6e3f';
    ctx.fillRect(-15, -shaftH - 3, 30, 2);
    ctx.fillStyle = 'rgba(230, 198, 134, 0.25)';
    ctx.fillRect(-15, -shaftH - 10, 28, 2);
  }
  ctx.restore();
}

/**
 * 描画四处「待重建」预留叙事设施（现在丰满圣庭故事感，未来热插拔直接点亮！）
 */
function drawReservedProp(
  ctx: CanvasRenderingContext2D,
  kind: 'library' | 'cat_shrine' | 'forge' | 'blueprint',
  x: number,
  y: number,
  nowSec = 0,
  flicker = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  drawContactShadow(ctx, 2, 12, 34, 13, 0.48);

  if (kind === 'forge') {
    // V1.9 正式点亮：东翼「淬烬铁匠铺」红热锻造炉 + 暖橙炉光 + 铁砧锻锤
    drawSteppedLightPool(ctx, 0, -2, 86 * flicker, '240, 122, 42', 0.28 * flicker, {
      steps: 4,
      softRimAlpha: 0.06,
      squashY: 0.84
    });
    // 锻炉烟囱与炉体
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-10, -44, 20, 20);
    ctx.fillStyle = '#2d2523';
    ctx.fillRect(-8, -42, 16, 18);
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-26, -26, 52, 38);
    ctx.fillStyle = '#332926';
    ctx.fillRect(-24, -24, 48, 34);
    ctx.fillStyle = '#52423c';
    ctx.fillRect(-24, -24, 48, 6);
    ctx.fillStyle = '#8f6e3f';
    ctx.fillRect(-24, -24, 48, 2);
    // 拱形炽热炉膛 + 翻涌火舌
    ctx.fillStyle = '#1d0b08';
    ctx.beginPath();
    ctx.arc(0, -4, 13, Math.PI, 0);
    ctx.lineTo(13, 6);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d94c1a';
    ctx.beginPath();
    ctx.arc(0, 1, 9, Math.PI, 0);
    ctx.lineTo(9, 6);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();
    const sway = Math.sin(nowSec * 10) * 2.2;
    ctx.fillStyle = '#f5b44c';
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.quadraticCurveTo(-5, -8, sway, -12 - Math.cos(nowSec * 13) * 2);
    ctx.quadraticCurveTo(5, -8, 6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(-2, -2, 4, 6);
    // 烟囱升腾余烬火星
    for (let k = 0; k < 3; k++) {
      const p = (nowSec * 0.7 + k * 0.33) % 1;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = k === 0 ? '#ffd884' : '#ff7b2b';
      ctx.fillRect(Math.round(Math.sin(nowSec * 4 + k * 2) * 5), Math.round(-44 - p * 22), 2.5, 2.5);
      ctx.restore();
    }
    // 铁砧与斜置锻锤
    ctx.fillStyle = '#0d0b0b';
    ctx.fillRect(14, 3, 20, 10);
    ctx.fillStyle = '#5c5552';
    ctx.fillRect(16, 4, 16, 5);
    ctx.fillStyle = '#998e86';
    ctx.fillRect(13, 2, 20, 3);
    drawWorldLabel(ctx, '⚒ 淬烬铁匠铺', 0, -56, '#f4b872', 10.5);
  } else if (kind === 'blueprint') {
    // 蒙尘青铜制图案桌 + 展开蓝图卷
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-24, -14, 48, 24);
    ctx.fillStyle = '#3b2b20';
    ctx.fillRect(-22, -12, 44, 20);
    ctx.fillStyle = '#5c4433';
    ctx.fillRect(-22, -12, 44, 4);
    // 展开的褪色青灰蓝图纸
    ctx.fillStyle = '#2d454a';
    ctx.fillRect(-15, -9, 30, 14);
    ctx.strokeStyle = 'rgba(168, 212, 216, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-12, -6, 12, 8);
    ctx.beginPath();
    ctx.arc(8, -2, 4, 0, Math.PI * 2);
    ctx.stroke();
    drawWorldLabel(ctx, '禁械蓝图坊 · 待重建', 0, -30, '#8fb8bf', 9.5, true);
  } else if (kind === 'cat_shrine') {
    // V1.9 正式点亮：西翼「猫神祈愿龛」双暖桃烛火 + 鎏金小铃 + 祈愿石碗
    const pulse = 0.8 + Math.sin(nowSec * 3.4) * 0.2;
    drawSteppedLightPool(ctx, 0, -4, 72 * flicker, '244, 172, 160', 0.24 * pulse, {
      steps: 4,
      softRimAlpha: 0.05,
      squashY: 0.86
    });
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-20, -24, 40, 36);
    ctx.fillStyle = '#473c38';
    ctx.fillRect(-18, -22, 36, 32);
    ctx.fillStyle = '#a8844c';
    ctx.fillRect(-18, -22, 36, 2);
    // 猫耳尖顶石雕（金箔描边）
    ctx.fillStyle = '#473c38';
    ctx.beginPath();
    ctx.moveTo(-15, -22);
    ctx.lineTo(-10, -34);
    ctx.lineTo(-3, -22);
    ctx.moveTo(3, -22);
    ctx.lineTo(10, -34);
    ctx.lineTo(15, -22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 198, 134, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // 暖绯内龛 + 发光小金铃
    ctx.fillStyle = '#24171a';
    ctx.fillRect(-10, -13, 20, 17);
    const bellBob = Math.sin(nowSec * 3.2) * 1.6;
    ctx.fillStyle = '#e8c468';
    ctx.beginPath();
    ctx.arc(0, -5 + bellBob, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cf';
    ctx.fillRect(-1.5, -7 + bellBob, 2, 2);
    // 两侧点燃的祈愿小烛
    for (const cx of [-21, 21]) {
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(cx - 2, -2, 4, 9);
      ctx.fillStyle = '#ff9c6e';
      ctx.beginPath();
      ctx.arc(cx, -5 + Math.sin(nowSec * 9 + cx) * 0.8, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff2c4';
      ctx.fillRect(cx - 1, -6, 2, 2);
    }
    // 供品鱼干小碟
    ctx.fillStyle = '#a87d62';
    ctx.fillRect(-6, 6, 12, 4);
    ctx.fillStyle = '#d9b574';
    ctx.fillRect(-4, 5, 8, 2);
    drawWorldLabel(ctx, '🐾 猫神祈愿龛', 0, -48, '#f5c2c6', 10.5);
  } else {
    // 废墟残卷木架（覆旧帆布）
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-20, -28, 40, 38);
    ctx.fillStyle = '#3a291f';
    ctx.fillRect(-18, -26, 36, 34);
    ctx.fillStyle = '#201815';
    ctx.fillRect(-14, -21, 28, 8);
    ctx.fillRect(-14, -9, 28, 8);
    // 零散羊皮卷轴
    ctx.fillStyle = '#bfa988';
    ctx.fillRect(-11, -18, 8, 3);
    ctx.fillRect(2, -6, 9, 3);
    // 覆角旧白麻布
    ctx.fillStyle = 'rgba(176, 164, 146, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-18, -26);
    ctx.lineTo(4, -26);
    ctx.lineTo(-6, -12);
    ctx.lineTo(-18, -8);
    ctx.closePath();
    ctx.fill();
    drawWorldLabel(ctx, '残卷阅览阁 · 待重建', 0, -42, '#bfb09a', 9.5, true);
  }
  ctx.restore();
}

/** 实体「星烬死斗石碑」（南翼西侧，走近按 [E] 直开十连战誓约） */
function drawBossRushMonolith(ctx: CanvasRenderingContext2D, x: number, y: number, nowSec: number, flicker: number): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.72 + Math.sin(nowSec * 3.1) * 0.28;
  drawSteppedLightPool(ctx, 0, 2, 82 * flicker, '172, 108, 224', 0.22 * pulse, {
    steps: 4,
    softRimAlpha: 0.05,
    squashY: 0.82
  });
  drawContactShadow(ctx, 2, 14, 34, 13, 0.6);

  // 碎裂黑曜石基台
  ctx.fillStyle = '#0a0709';
  ctx.beginPath();
  ctx.ellipse(0, 8, 30, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2433';
  ctx.beginPath();
  ctx.ellipse(0, 5, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // 尖碑本体（略斜古拙断刃轮廓）
  ctx.fillStyle = '#0b080d';
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-13, -44);
  ctx.lineTo(-3, -62);
  ctx.lineTo(11, -46);
  ctx.lineTo(15, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#261e2b';
  ctx.beginPath();
  ctx.moveTo(-13, 2);
  ctx.lineTo(-10, -42);
  ctx.lineTo(-2, -57);
  ctx.lineTo(9, -44);
  ctx.lineTo(12, 2);
  ctx.closePath();
  ctx.fill();
  // 侧面微亮刃缘与发光裂纹符印
  ctx.fillStyle = '#473652';
  ctx.beginPath();
  ctx.moveTo(-13, 2);
  ctx.lineTo(-10, -42);
  ctx.lineTo(-2, -57);
  ctx.lineTo(-2, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(206, 152, 255, ${0.65 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-1, -46);
  ctx.lineTo(-1, -10);
  ctx.moveTo(-8, -32);
  ctx.lineTo(6, -32);
  ctx.stroke();

  // 顶部斜插断剑残骸
  ctx.save();
  ctx.translate(4, -52);
  ctx.rotate(0.28);
  ctx.fillStyle = '#8f6e3f';
  ctx.fillRect(-7, -2, 14, 3);
  ctx.fillStyle = '#3b2f2a';
  ctx.fillRect(-1.5, -11, 3, 9);
  ctx.restore();

  drawWorldLabel(ctx, '⚔ 星烬死斗石碑', 0, -76, '#d9bdff', 11);
  ctx.restore();
}

/**
 * 渲染「残钟圣所 · 十字星庭」开放式暗黑哥特营地大厅（1800×1240 悬崖多翼庭院）
 */
export function renderCampLobby(camp: CampRenderState): void {
  const ctx = camp.ctx;
  ctx.imageSmoothingEnabled = false;
  const nowSec = performance.now() / 1000;
  const flicker = 0.88 + Math.sin(nowSec * 9) * 0.12;

  // L0: 悬崖深渊天幕、星屑、远景尖塔剪影与雾霭
  drawAbyssBackdrop(ctx, camp.viewW, camp.viewH, camp.camX, camp.camY, nowSec);

  ctx.save();
  ctx.translate(camp.viewW / 2, camp.viewH / 2 + camp.camOffsetY);
  ctx.scale(camp.worldScale, camp.worldScale);
  ctx.translate(Math.round(-camp.camX), Math.round(-camp.camY));

  // 确保暖玄武岩石板纹理已离线缓存（零每帧生成）
  let basaltPattern = camp.groundPatterns.get('sanctuary_basalt');
  if (!basaltPattern) {
    const created = ctx.createPattern(getSanctuaryBasaltTile(), 'repeat');
    if (created) {
      camp.groundPatterns.set('sanctuary_basalt', created);
      basaltPattern = created;
    }
  }

  // L1: 五翼十字石台厚重悬崖断层（让整个圣庭从“纸盒”变成“绝壁上的古修道院”）
  const cliffDepth = 56;
  for (const rect of CAMP_WALKABLE_RECTS) {
    // 外阴影晕染
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(rect.x - 10, rect.y + 8, rect.w + 20, rect.h + cliffDepth + 14);
    // 三层峭壁断层立面
    ctx.fillStyle = '#1d1716';
    ctx.fillRect(rect.x - 3, rect.y + rect.h - 4, rect.w + 6, cliffDepth * 0.45);
    ctx.fillStyle = '#130f10';
    ctx.fillRect(rect.x - 1, rect.y + rect.h + cliffDepth * 0.42, rect.w + 2, cliffDepth * 0.58);
    // 峭壁纵向石隙纹
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    for (let cx = rect.x + 28; cx < rect.x + rect.w - 20; cx += 54) {
      ctx.fillRect(cx, rect.y + rect.h, 3, cliffDepth * 0.85);
      ctx.fillStyle = 'rgba(130, 96, 62, 0.12)';
      ctx.fillRect(cx + 3, rect.y + rect.h, 2, cliffDepth * 0.4);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    }
  }

  // L2: 铺设烟熏玄武岩五翼地面
  for (const rect of CAMP_WALKABLE_RECTS) {
    ctx.fillStyle = basaltPattern ?? '#231d1c';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    // 石台外沿微亮倒角（强化十字八角轮廓层次）
    ctx.strokeStyle = 'rgba(143, 110, 63, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
  }
  // 内部拼接缝以柔和阴影晕盖，确保五翼一体无缝
  ctx.fillStyle = basaltPattern ?? '#231d1c';
  ctx.fillRect(-320, -280, 640, 50);
  ctx.fillRect(-420, -200, 50, 400);
  ctx.fillRect(370, -200, 50, 400);
  ctx.fillRect(-370, 230, 740, 50);

  // L2.1 中央圣火圆坛：八角古铜星象拼花环
  ctx.save();
  ctx.translate(CAMP_CAMPFIRE.x, CAMP_CAMPFIRE.y + 10);
  ctx.strokeStyle = 'rgba(168, 130, 72, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 228, 148, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(143, 110, 63, 0.18)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 142, 92, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 38);
    ctx.lineTo(Math.cos(a) * 224, Math.sin(a) * 145);
    ctx.stroke();
  }
  ctx.restore();

  // L2.2 西翼暖木藏书与猫庐地毯
  ctx.fillStyle = 'rgba(66, 42, 28, 0.36)';
  ctx.fillRect(-750, -172, 336, 344);
  ctx.strokeStyle = 'rgba(164, 122, 72, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-744, -166, 324, 332);

  // L2.3 东翼星烬祭坛同心炼金圆阵
  ctx.save();
  ctx.translate(565, -4);
  ctx.fillStyle = 'rgba(20, 15, 14, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 110, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202, 162, 92, 0.36)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 102, 72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(116, 178, 184, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 76, 52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // L2.4 南翼演武场独立夯土沙石校场
  ctx.fillStyle = 'rgba(84, 62, 42, 0.42)';
  ctx.fillRect(42, 282, 294, 210);
  ctx.strokeStyle = 'rgba(138, 104, 62, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 282, 294, 210);
  // 地面枯草与断箭碎屑
  for (let i = 0; i < 12; i++) {
    const gx = 62 + detRand(i * 19.3) * 254;
    const gy = 298 + detRand(i * 23.7) * 176;
    ctx.fillStyle = i % 3 === 0 ? '#8c6e46' : '#4f3a29';
    ctx.fillRect(Math.round(gx), Math.round(gy), 8, 2);
  }

  // L2.5 北翼三阶宽阔审判长阶高台（y: -270..-240）
  for (let s = 0; s < 3; s++) {
    const sy = -246 - s * 10;
    ctx.fillStyle = s === 2 ? '#362d29' : s === 1 ? '#2b2421' : '#221c1a';
    ctx.fillRect(-130, sy - 10, 260, 10);
    ctx.fillStyle = 'rgba(218, 184, 126, 0.16)';
    ctx.fillRect(-130, sy - 10, 260, 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(-130, sy - 2, 260, 2);
  }

  // 绯红古铜金边御毯（自北翼主门直贯中央与南翼，带暗金流苏收边与炉坛衔接）
  const drawCarpetStrip = (x: number, y: number, w: number, h: number, fringeBottom = false, fringeTop = false) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - 2, y, w + 4, h);
    ctx.fillStyle = '#4c141c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#6b1d27';
    ctx.fillRect(x + 9, y, w - 18, h);
    ctx.fillStyle = '#c4964c';
    ctx.fillRect(x + 5, y, 2.5, h);
    ctx.fillRect(x + w - 7.5, y, 2.5, h);
    ctx.fillStyle = '#4f1219';
    ctx.fillRect(x + 2, y, 3, h);
    ctx.fillRect(x + w - 5, y, 3, h);
    // 毯面暗金菱纹与十字星点
    ctx.strokeStyle = 'rgba(226, 186, 108, 0.38)';
    ctx.lineWidth = 1.4;
    for (let dy = y + 28; dy < y + h - 22; dy += 54) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2, dy - 16);
      ctx.lineTo(x + w / 2 + 24, dy);
      ctx.lineTo(x + w / 2, dy + 16);
      ctx.lineTo(x + w / 2 - 24, dy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(226, 186, 108, 0.45)';
      ctx.fillRect(x + w / 2 - 2, dy - 2, 4, 4);
    }
    if (fringeTop) {
      ctx.fillStyle = '#c4964c';
      ctx.fillRect(x, y, w, 3);
      for (let fx = x + 4; fx < x + w - 4; fx += 8) {
        ctx.fillStyle = '#9c7335';
        ctx.fillRect(fx, y - 5, 3, 5);
      }
    }
    if (fringeBottom) {
      ctx.fillStyle = '#c4964c';
      ctx.fillRect(x, y + h - 3, w, 3);
      for (let fx = x + 4; fx < x + w - 4; fx += 8) {
        ctx.fillStyle = '#9c7335';
        ctx.fillRect(fx, y + h, 3, 6);
      }
    }
  };
  drawCarpetStrip(-68, -408, 136, 336, false, false);
  drawCarpetStrip(-68, 2, 136, 266, true, false);
  // 东西长廊实织暗绯金边横毯（彻底去除悬浮半透明红框感）
  const drawCrossCarpet = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.fillRect(x, y - 2, w, h + 4);
    ctx.fillStyle = '#47151c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#621d26';
    ctx.fillRect(x, y + 7, w, h - 14);
    ctx.fillStyle = '#b48a46';
    ctx.fillRect(x, y + 4, w, 2);
    ctx.fillRect(x, y + h - 6, w, 2);
    ctx.strokeStyle = 'rgba(222, 182, 106, 0.32)';
    ctx.lineWidth = 1.2;
    for (let dx = x + 28; dx < x + w - 20; dx += 52) {
      ctx.beginPath();
      ctx.moveTo(dx - 12, y + h / 2);
      ctx.lineTo(dx, y + h / 2 - 9);
      ctx.lineTo(dx + 12, y + h / 2);
      ctx.lineTo(dx, y + h / 2 + 9);
      ctx.closePath();
      ctx.stroke();
    }
  };
  drawCrossCarpet(-456, -24, 240, 48);
  drawCrossCarpet(216, -24, 240, 48);

  // L3: 北翼宏伟教堂石墙 + 三扇彩绘高窗斜投苍金光束
  ctx.fillStyle = '#181414';
  ctx.fillRect(-338, -568, 676, 62);
  ctx.fillStyle = '#2b2422';
  ctx.fillRect(-338, -562, 676, 48);
  ctx.fillStyle = '#8f6e3f';
  ctx.fillRect(-338, -514, 676, 3);
  ctx.fillStyle = 'rgba(226, 190, 118, 0.14)';
  ctx.fillRect(-338, -562, 676, 4);

  // 三扇尖拱彩绘玫瑰窗 + 斜射柔和光柱（低透明 additive 梯形）
  for (const wx of [-195, 0, 195]) {
    const ww = wx === 0 ? 52 : 34;
    const wh = wx === 0 ? 44 : 34;
    const wy = -524;
    ctx.fillStyle = wx === 0 ? 'rgba(116, 212, 226, 0.28)' : 'rgba(226, 178, 102, 0.2)';
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy);
    ctx.lineTo(wx - ww / 2, wy - wh * 0.55);
    ctx.quadraticCurveTo(wx, wy - wh * 1.15, wx + ww / 2, wy - wh * 0.55);
    ctx.lineTo(wx + ww / 2, wy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c5334';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 向下斜洒的柔和星光光幕（增强圣堂神圣空气感）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rayGrad = ctx.createLinearGradient(wx, wy, wx + 32, wy + 290);
    if (wx === 0) {
      rayGrad.addColorStop(0, 'rgba(126, 224, 236, 0.22)');
      rayGrad.addColorStop(0.5, 'rgba(126, 224, 236, 0.08)');
      rayGrad.addColorStop(1, 'rgba(126, 224, 236, 0)');
    } else {
      rayGrad.addColorStop(0, 'rgba(232, 190, 116, 0.14)');
      rayGrad.addColorStop(0.5, 'rgba(232, 190, 116, 0.05)');
      rayGrad.addColorStop(1, 'rgba(232, 190, 116, 0)');
    }
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(wx - ww * 0.45, wy);
    ctx.lineTo(wx + ww * 0.45, wy);
    ctx.lineTo(wx + ww * 1.85 + 32, wy + 286);
    ctx.lineTo(wx - ww * 1.05 + 14, wy + 286);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 战旗挂饰
  for (const bx of [-102, 102, -286, 286]) {
    if (!drawCampV4(ctx, 'camp_banner', bx, -478, 44)) {
      ctx.fillStyle = '#5c1822';
      ctx.fillRect(bx - 12, -514, 24, 34);
    }
  }

  // 外围关键转角立体哥特石柱与断柱
  const pillars: Array<[number, number, number, boolean]> = [
    [-324, -502, 74, false],
    [324, -502, 74, false],
    [-398, -258, 60, false],
    [398, -258, 60, false],
    [-398, 252, 54, true],
    [398, 252, 54, true],
    [-770, -200, 62, true],
    [-770, 200, 52, true],
    [770, -200, 62, false],
    [770, 200, 52, true],
    [-372, 512, 48, true],
    [372, 512, 48, true]
  ];
  for (const [px, py, ph, broken] of pillars) {
    drawGothicPillar(ctx, px, py, ph, broken);
  }

  // 沿东西与北阶布置古铜锻铁火盆
  drawIronBrazier(ctx, camp, -112, -272, nowSec, 1.2, flicker, 1.0);
  drawIronBrazier(ctx, camp, 112, -272, nowSec, 2.5, flicker, 1.0);
  drawIronBrazier(ctx, camp, -340, -120, nowSec, 3.8, flicker, 0.92);
  drawIronBrazier(ctx, camp, 340, -120, nowSec, 4.7, flicker, 0.92);
  drawIronBrazier(ctx, camp, -340, 120, nowSec, 5.4, flicker, 0.85);
  drawIronBrazier(ctx, camp, 340, 120, nowSec, 6.2, flicker, 0.85);
  drawIronBrazier(ctx, camp, 205, 300, nowSec, 7.1, flicker, 0.84);

  // L4: 核心建筑与 12 件 V4 高清道具 + 4 处「待重建」叙事槽位
  // —— 北翼：三门并立 ——
  const portalNew = CAMP_SPOTS.portal_new;
  drawContactShadow(ctx, portalNew.x, portalNew.y + 30, 74, 22, 0.58);
  if (drawCampV4(ctx, 'camp_portal', portalNew.x, portalNew.y + 42, 134)) {
    drawEtherealPortalVortex(ctx, portalNew.x, portalNew.y - 16, 29, 36, '104, 212, 222', '230, 188, 106', nowSec, {
      groundSpillOffsetY: 54,
      groundSpillRadius: 88,
      moteCount: 11
    });
    drawWorldLabel(ctx, '地牢传送门（走入开战）', portalNew.x, portalNew.y - 98, '#f0cb78', 11.5);
  }

  // 左翼：裂隙之门
  const portalRift = CAMP_SPOTS.portal_rift;
  const riftUnlocked = Boolean(camp.metaSave.act1Cleared);
  ctx.save();
  ctx.translate(portalRift.x, portalRift.y);
  drawContactShadow(ctx, 0, 22, 46, 15, 0.52);
  ctx.fillStyle = '#0c090a';
  ctx.beginPath();
  ctx.moveTo(-40, 20);
  ctx.lineTo(-40, -18);
  ctx.quadraticCurveTo(0, -68, 40, -18);
  ctx.lineTo(40, 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = riftUnlocked ? '#3a224d' : '#262126';
  ctx.beginPath();
  ctx.moveTo(-34, 18);
  ctx.lineTo(-34, -15);
  ctx.quadraticCurveTo(0, -58, 34, -15);
  ctx.lineTo(34, 18);
  ctx.closePath();
  ctx.fill();
  if (riftUnlocked) {
    drawEtherealPortalVortex(ctx, 0, -10, 24, 26, '196, 128, 255', '230, 188, 106', nowSec, {
      groundSpillOffsetY: 28,
      groundSpillRadius: 56,
      moteCount: 7
    });
  } else {
    // 锻铁封锁十字链
    ctx.strokeStyle = '#6c5a46';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.lineTo(26, 12);
    ctx.moveTo(26, -24);
    ctx.lineTo(-26, 12);
    ctx.stroke();
    ctx.fillStyle = '#8f6e3f';
    ctx.fillRect(-7, -11, 14, 12);
  }
  ctx.restore();
  drawWorldLabel(
    ctx,
    riftUnlocked ? (camp.metaSave.act2Cleared ? '裂隙之门 · 第 4/7 层' : '裂隙之门 · 第 4 层') : '裂隙之门（封印中）',
    portalRift.x,
    portalRift.y - 68,
    riftUnlocked ? '#d8b4ff' : '#9c90a0',
    10.5
  );

  // 右翼：时空回溯裂隙（有存档时亮起青铜日晷）
  const portalResume = CAMP_SPOTS.portal_resume;
  if (camp.hasSavedRun()) {
    drawContactShadow(ctx, portalResume.x, portalResume.y + 18, 42, 16, 0.52);
    if (drawCampV4(ctx, 'camp_sundial', portalResume.x, portalResume.y + 38, 86)) {
      drawSteppedLightPool(ctx, portalResume.x, portalResume.y - 2, 42 * flicker, '112, 224, 212', 0.2 * flicker, {
        steps: 3,
        softRimAlpha: 0.05
      });
    }
    drawWorldLabel(ctx, '时空回溯 · 继续战局', portalResume.x, portalResume.y - 54, '#8de8dc', 10.5);
  } else {
    ctx.save();
    ctx.translate(portalResume.x, portalResume.y);
    ctx.fillStyle = 'rgba(20, 16, 16, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(143, 110, 63, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawWorldLabel(ctx, '回溯台（无战局存档）', portalResume.x, portalResume.y - 22, '#8b7d6e', 9.5, true);
  }

  // —— 西翼：藏书与猫庐 ——
  const archive = CAMP_SPOTS.archive;
  drawCampV4(ctx, 'camp_bookshelf', -575, -158, 66);
  drawCampV4(ctx, 'camp_bookshelf', -498, -158, 56);
  drawContactShadow(ctx, archive.x, archive.y + 24, 48, 14, 0.55);
  const crystalBob = Math.sin(nowSec * 3.8) * 2.5;
  if (drawCampV4(ctx, 'camp_desk', archive.x, archive.y + 40, 102)) {
    drawSteppedLightPool(ctx, archive.x + 20, archive.y - 16 + crystalBob, 28 * flicker, '143, 230, 232', 0.18 * flicker, {
      steps: 3,
      softRimAlpha: 0.04
    });
    ctx.fillStyle = '#92eef0';
    ctx.beginPath();
    ctx.moveTo(archive.x + 22, archive.y - 30 + crystalBob);
    ctx.lineTo(archive.x + 28, archive.y - 22 + crystalBob);
    ctx.lineTo(archive.x + 22, archive.y - 14 + crystalBob);
    ctx.lineTo(archive.x + 16, archive.y - 22 + crystalBob);
    ctx.closePath();
    ctx.fill();
  }
  drawWorldLabel(ctx, '冒险日志与圣卷存档', archive.x, archive.y - 68, '#f0deb8', 11);

  const catNest = CAMP_SPOTS.cat_nest;
  renderCatNestProp(ctx, catNest.x, catNest.y + 2);
  const idleCatVariant: CatVariant = camp.selectedCatVariant === 'classic_tabby' ? 'orange_tabby' : 'classic_tabby';
  camp.renderCatEntity(ctx, {
    x: catNest.x,
    y: catNest.y - 5,
    vx: 0,
    vy: 0,
    facing: 1,
    variant: idleCatVariant,
    animTimer: nowSec * 1.4,
    scale: 2.05,
    nowSec,
    blinkPhase: 2.1
  });
  drawWorldLabel(ctx, '暖心猫窝 · 切换花色', catNest.x, catNest.y - 56, '#f7dfd0', 10.5);

  drawReservedProp(ctx, 'library', CAMP_SPOTS.reserved_library.x, CAMP_SPOTS.reserved_library.y, nowSec, flicker);
  drawReservedProp(ctx, 'cat_shrine', CAMP_SPOTS.reserved_cat_shrine.x, CAMP_SPOTS.reserved_cat_shrine.y, nowSec, flicker);

  // —— 东翼：星烬祭坛与工坊预留区 ——
  const altar = CAMP_SPOTS.altar;
  const shardBob = Math.sin(nowSec * 3.4) * 3.2;
  drawSteppedLightPool(ctx, altar.x, altar.y, 92 * flicker, '222, 180, 102', 0.24 * flicker, {
    steps: 4,
    softRimAlpha: 0.06,
    squashY: 0.84
  });
  drawContactShadow(ctx, altar.x, altar.y + 26, 56, 18, 0.56);
  if (drawCampV4(ctx, 'camp_altar', altar.x, altar.y + 38, 114)) {
    const coreY = altar.y - 24 + shardBob;
    ctx.strokeStyle = 'rgba(230, 188, 106, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(altar.x, coreY, 22, 7.5, nowSec * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(altar.x, coreY - 14);
    ctx.lineTo(altar.x + 8, coreY);
    ctx.lineTo(altar.x, coreY + 14);
    ctx.lineTo(altar.x - 8, coreY);
    ctx.closePath();
    ctx.fill();
  }
  drawWorldLabel(ctx, `星烬祭坛 · 魂晶 ${camp.metaSave.shards}`, altar.x, altar.y - 72, '#f2cc7c', 11.5);
  drawCampV4(ctx, 'camp_barrels', 482, -148, 78);
  drawReservedProp(ctx, 'forge', CAMP_SPOTS.reserved_forge.x, CAMP_SPOTS.reserved_forge.y, nowSec, flicker);
  drawReservedProp(ctx, 'blueprint', CAMP_SPOTS.reserved_blueprint.x, CAMP_SPOTS.reserved_blueprint.y, nowSec, flicker);

  // —— 中央：八角锻铁大营火 ——
  const fx = CAMP_CAMPFIRE.x;
  const fy = CAMP_CAMPFIRE.y;
  drawSteppedLightPool(ctx, fx, fy, 235 * flicker, '232, 138, 52', 0.34 * flicker, {
    steps: 4,
    softRimAlpha: 0.08,
    squashY: 0.82
  });
  // 八角石砌地炉基座
  ctx.fillStyle = '#0c090a';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 16, 52, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2522';
  ctx.beginPath();
  ctx.ellipse(fx, fy + 12, 46, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f6e3f';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (drawCampV4(ctx, 'camp_campfire', fx, fy + 32, 102)) {
    const sw1 = Math.sin(nowSec * 9.5) * 3.8;
    const sw2 = Math.cos(nowSec * 12.2 + 1.1) * 2.6;
    const drawTongue = (ox: number, oy: number, w: number, h: number, sway: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(fx + ox - w, fy + oy);
      ctx.quadraticCurveTo(fx + ox - w * 0.9, fy + oy - h * 0.55, fx + ox + sway, fy + oy - h);
      ctx.quadraticCurveTo(fx + ox + w * 0.9, fy + oy - h * 0.55, fx + ox + w, fy + oy);
      ctx.closePath();
      ctx.fill();
    };
    drawTongue(0, 0, 12, 26 + Math.sin(nowSec * 11) * 3, sw1 * 0.85, '#b84218');
    drawTongue(0, 0, 7.5, 19 + Math.cos(nowSec * 14) * 2.5, sw2 * 0.6, '#e89835');
    drawTongue(0, 0, 4, 11 + Math.sin(nowSec * 16) * 1.5, sw1 * 0.4, '#f9e3ac');
  }

  // —— 三位英雄围火坐席（从单一事实源 CAMP_HERO_SEATS 读取）——
  for (const seat of CAMP_HERO_SEATS) {
    const cfg = HERO_CONFIGS.find((h) => h.id === seat.heroId) ?? HERO_CONFIGS[0];
    // 石雕圆墩坐垫
    ctx.fillStyle = '#0d0a0a';
    ctx.beginPath();
    ctx.ellipse(seat.x, seat.y + 18, 18, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3629';
    ctx.beginPath();
    ctx.ellipse(seat.x, seat.y + 16, 15, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9c7858';
    ctx.beginPath();
    ctx.ellipse(seat.x, seat.y + 14, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const isActive = camp.selectedHeroId === seat.heroId;
    if (isActive) {
      ctx.strokeStyle = '#e6c67c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 16, 22, 10.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawWorldLabel(ctx, `${seat.name}（出战中）`, seat.x, seat.y - 26, '#f0d080', 10.5);
    } else {
      camp.renderHeroEntity(ctx, {
        hero: cfg,
        x: seat.x,
        y: seat.y,
        vx: 0,
        vy: 0,
        facing: seat.x > 0 ? -1 : 1,
        aimAngle: seat.x > 0 ? Math.PI - 0.25 : 0.25,
        isAiming: false,
        recoil: 0,
        swingSign: 1,
        muzzleFlash: 0,
        muzzleAngle: 0,
        animTimer: 0,
        hitFlash: false,
        scale: 2.38,
        nowSec
      });
      drawWorldLabel(ctx, seat.name, seat.x, seat.y - 46, '#e2d6c0', 10.5);
    }
  }

  // —— 南翼：星烬死斗石碑 & 演武场 3 座试剑木桩 ——
  drawBossRushMonolith(ctx, CAMP_SPOTS.boss_rush.x, CAMP_SPOTS.boss_rush.y, nowSec, flicker);
  drawCampV4(ctx, 'camp_supply', -312, 476, 78);
  drawCampV4(ctx, 'camp_weapon_rack', 322, 344, 68);

  for (const d of camp.lobbyDummies) {
    const tilt = d.wobble > 0 ? Math.sin(d.wobble * 45) * 0.18 : 0;
    const isFlashing = d.flash > 0;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(tilt);
    drawContactShadow(ctx, 0, 20, 17, 7, 0.54);
    drawCampV4(ctx, 'camp_dummy', 0, 24, 54);
    if (d.tag === 'armor') {
      // 铁甲标靶：胸甲古铜盾环标识
      ctx.strokeStyle = 'rgba(206, 174, 112, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isFlashing) {
      const fAlpha = Math.min(0.75, (d.flash / 0.1) * 0.75);
      ctx.strokeStyle = `rgba(240, 198, 112, ${fAlpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -4, 18 + (1 - d.flash / 0.1) * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (d.tag === 'base') drawWorldLabel(ctx, '白板', d.x, d.y - 38, '#d8cbb4', 9, true);
    else if (d.tag === 'armor') drawWorldLabel(ctx, '重甲 (-30%)', d.x, d.y - 38, '#e2be76', 9, true);
    else if (d.tag === 'aoe') drawWorldLabel(ctx, '群伤', d.x, d.y - 38, '#9ac5cc', 9, true);
  }
  drawWorldLabel(ctx, '演武场 · 自由试招', 186, 266, '#e8dac0', 10.5);

  // L4.5: 首次入庭无字脚印引导（仅 runsPlayed === 0 时右侧轻弧绕过八角大营火指向北翼主门，出征一次永久消失）
  if ((camp.metaSave.runsPlayed ?? 0) === 0 && !camp.lobbyModalOpen) {
    renderCampFirstRunPath(
      ctx,
      CAMP_SPAWN.x + 10,
      CAMP_SPAWN.y - 26,
      CAMP_SPOTS.portal_new.x,
      CAMP_SPOTS.portal_new.y + 76,
      nowSec,
      false,
      148
    );
  }

  // L5: 贴地交互微光石印（自动读取单一事实源 CAMP_SPOTS）
  if (camp.currentLobbyPrompt) {
    const def = CAMP_SPOTS[camp.currentLobbyPrompt.spotId];
    if (def) {
      const accent = camp.currentLobbyPrompt.accentColor;
      const pulse = 0.78 + Math.sin(nowSec * 4.2) * 0.22;
      const expand = Math.sin(nowSec * 3.6) * 2.5;
      const rx = def.ringRx + expand;
      const ry = def.ringRy + expand * 0.4;

      ctx.save();
      ctx.translate(def.ringX, def.ringY);
      const poolGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.25);
      poolGrad.addColorStop(0, accent);
      poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalAlpha = (def.isPortal ? 0.26 : 0.2) * pulse;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = accent;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) {
        const baseA = i * (Math.PI / 2) + Math.PI / 4 + Math.sin(nowSec * 1.2) * 0.06;
        ctx.globalAlpha = (0.5 + 0.34 * pulse) * (i % 2 === 0 ? 1 : 0.85);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, baseA - 0.36, baseA + 0.36);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 伴生猫与主角本体
  camp.renderCatEntity(ctx, {
    x: camp.cat.x,
    y: camp.cat.y,
    vx: camp.cat.vx,
    vy: camp.cat.vy,
    facing: camp.cat.facing,
    variant: camp.cat.variant,
    animTimer: camp.cat.animTimer,
    scale: 2.18,
    nowSec,
    pouncing: camp.cat.pounceTimer > 0,
    speechText: camp.cat.speechText,
    blinkPhase: 0.7
  });

  const hero = camp.getHeroConfig();
  camp.renderHeroEntity(ctx, {
    hero,
    x: camp.player.x,
    y: camp.player.y,
    vx: camp.player.vx,
    vy: camp.player.vy,
    facing: camp.player.facing,
    aimAngle: camp.player.aimAngle,
    isAiming: camp.heroAimActive,
    recoil: camp.heroRecoil,
    swingSign: camp.heroSwingSign,
    muzzleFlash: camp.heroMuzzleFlash,
    muzzleAngle: camp.heroMuzzleAngle,
    animTimer: camp.player.animTimer,
    hitFlash: false,
    scale: 2.48,
    nowSec,
    showRing: true,
    ringColor: 'rgba(226, 190, 118, 0.38)',
    isPlayer: true
  });

  // 弹幕、粒子、飘字
  for (const p of camp.projectiles) {
    drawPixelSprite(ctx, p.spriteId, p.x, p.y, p.scale, false, false, p.angle);
  }
  for (const pt of camp.particles) {
    if (camp.skipVignette && PixiGpuVfxLayer.isGpuHandledParticle(pt)) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const ft of camp.floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `900 ${Math.round(13 * ft.scale)}px "Noto Sans SC", sans-serif`;
    ctx.fillStyle = '#090708';
    ctx.fillText(ft.text, Math.round(ft.x) + 1.5, Math.round(ft.y) + 1.5);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;

  // L6: 轻柔飘升的世界空间余烬微粒（让整个十字庭院鲜活呼吸）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 24; i++) {
    const p = (nowSec * (0.09 + detRand(i * 4.3) * 0.08) + detRand(i * 9.1)) % 1;
    const wx = CAMP_WORLD_BOUNDS.minX + 120 + detRand(i * 13.7) * (CAMP_WORLD_BOUNDS.width - 240) + Math.sin(nowSec * 0.9 + i) * 28;
    const wy = CAMP_WORLD_BOUNDS.maxY - p * CAMP_WORLD_BOUNDS.height;
    const a = Math.sin(p * Math.PI) * 0.45;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 198, 108, ${a})` : `rgba(218, 118, 48, ${a})`;
    ctx.fillRect(Math.round(wx), Math.round(wy), 2.5, 2.5);
  }
  ctx.restore();

  // 翼区地标微铭（置于横毯上方干净石板，绝不压毯纹）
  drawWorldLabel(ctx, '← 西翼 · 藏书猫庐', -336, -42, 'rgba(222, 198, 152, 0.85)', 9.5, true);
  drawWorldLabel(ctx, '东翼 · 祭坛工坊 →', 336, -42, 'rgba(222, 198, 152, 0.85)', 9.5, true);
  drawWorldLabel(ctx, '↓ 南翼 · 死斗碑与演武场', 0, 214, 'rgba(222, 198, 152, 0.85)', 9.5, true);

  ctx.restore();

  // 屏幕空间氛围暗角
  if (!camp.skipVignette) {
    drawAmbientVignette(ctx, camp.viewW, camp.viewH, '8, 5, 6', 0.42);
  }

  // 鼠标准星
  if (!camp.isTouchMode && camp.mouseInside && !camp.lobbyModalOpen && !camp.settingsPreviewActive) {
    const mx = Math.round(camp.mouseScreenX);
    const my = Math.round(camp.mouseScreenY);
    const cr = camp.mouseFiring ? 11 : 8;
    ctx.save();
    ctx.strokeStyle = camp.mouseFiring ? '#ffe066' : 'rgba(226, 190, 118, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my, cr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - cr - 4, my);
    ctx.lineTo(mx - cr + 2, my);
    ctx.moveTo(mx + cr - 2, my);
    ctx.lineTo(mx + cr + 4, my);
    ctx.moveTo(mx, my - cr - 4);
    ctx.lineTo(mx, my - cr + 2);
    ctx.moveTo(mx, my + cr - 2);
    ctx.lineTo(mx, my + cr + 4);
    ctx.stroke();
    ctx.restore();
  }

  // 触屏双摇杆
  if (camp.shouldShowSticks() && !camp.lobbyModalOpen) {
    const anchors = camp.getStickAnchors();
    camp.renderVirtualStick(ctx, camp.moveStick, anchors.moveX, anchors.moveY, '移动', '#e6c67c', 'rgba(230, 198, 124, 0.14)');
    camp.renderVirtualStick(ctx, camp.aimStick, anchors.aimX, anchors.aimY, '瞄准', '#e28c54', 'rgba(226, 140, 84, 0.14)');
  }
}

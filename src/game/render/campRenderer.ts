import { getCampV23Image, type CampV23Id } from '../assets/campV23Assets';
import { getCampV4Image, type CampV4Kind } from '../assets/campV4Assets';
import { getV24PropImage, type V24PropId } from '../assets/v24PropsAssets';
import { drawPixelSprite } from '../assets/pixelSprites';
import {
  CAMP_CAMPFIRE,
  CAMP_HERO_SEATS,
  CAMP_SPAWN,
  CAMP_SPOTS,
  CAMP_WALKABLE_RECTS,
  CAMP_WORLD_BOUNDS
} from '../config/campLayout';
import { drawCachedGlow } from '../engine/glowCache';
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
  drawEtherealPortalVortex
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

function drawCampV23(
  ctx: CanvasRenderingContext2D,
  id: CampV23Id,
  centerX: number,
  bottomY: number,
  drawW: number,
  drawH?: number
): boolean {
  const img = getCampV23Image(id);
  if (!img) return false;
  const h = drawH ?? Math.round((img.naturalHeight / img.naturalWidth) * drawW);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, Math.round(centerX - drawW / 2), Math.round(bottomY - h), Math.round(drawW), Math.round(h));
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

function drawCampV24(
  ctx: CanvasRenderingContext2D,
  id: V24PropId,
  centerX: number,
  bottomY: number,
  drawW: number,
  drawH?: number
): boolean {
  const img = getV24PropImage(id);
  if (!img) return false;
  const h = drawH ?? Math.round((img.naturalHeight / img.naturalWidth) * drawW);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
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
  octx.fillStyle = '#231d1b';
  octx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;
  // V2.3b 提亮至温润暮色暖砂玄武岩（托出深铁描边建筑，久看不累）
  const shades = ['#443a35', '#4c413b', '#3d3430', '#52463f', '#38302c', '#483d37'];

  for (let r = 0; r < rows; r++) {
    const offsetX = r % 2 === 0 ? 0 : bw / 2;
    for (let c = -1; c <= cols; c++) {
      const bx = c * bw + offsetX;
      const by = r * bh;
      const seed = r * 31 + (c + 2) * 17;
      const base = shades[Math.floor(detRand(seed) * shades.length)];
      // 主石板（留 2px 暖褐深缝）
      octx.fillStyle = base;
      octx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      // 顶沿风化受光亮边 + 底沿柔和暗边
      octx.fillStyle = 'rgba(232, 208, 174, 0.13)';
      octx.fillRect(bx + 2, by + 1, bw - 4, 2);
      octx.fillStyle = 'rgba(18, 13, 12, 0.22)';
      octx.fillRect(bx + 1, by + bh - 3, bw - 2, 2);
      // 细微石纹肌理点与风化微斑
      for (let k = 0; k < 5; k++) {
        const px = bx + 3 + detRand(seed + k * 7) * (bw - 6);
        const py = by + 3 + detRand(seed + k * 13) * (bh - 6);
        octx.fillStyle = k % 2 === 0 ? 'rgba(16,12,11,0.12)' : 'rgba(220,194,154,0.09)';
        octx.fillRect(Math.round(px), Math.round(py), 2 + Math.floor(detRand(seed + k) * 3), 2);
      }
      // 偶发石缝暗苔点
      if (detRand(seed + 99) > 0.72) {
        octx.fillStyle = 'rgba(88, 102, 70, 0.28)';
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
function drawAbyssBackdrop(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  camY: number,
  nowSec: number,
  trinityTone?: 'dawn_grey' | 'half_dawn' | null
): void {
  const skyGrad = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.24,
    viewH * 0.08,
    viewW * 0.5,
    viewH * 0.58,
    Math.max(viewW, viewH) * 0.85
  );
  if (trinityTone === 'dawn_grey') {
    skyGrad.addColorStop(0, '#5a6674');
    skyGrad.addColorStop(0.45, '#343d47');
    skyGrad.addColorStop(1, '#1d2227');
  } else if (trinityTone === 'half_dawn') {
    skyGrad.addColorStop(0, '#4d5b73');
    skyGrad.addColorStop(0.45, '#2d3747');
    skyGrad.addColorStop(1, '#1b202b');
  } else {
    skyGrad.addColorStop(0, '#352831');
    skyGrad.addColorStop(0.45, '#211a1f');
    skyGrad.addColorStop(1, '#141013');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // V4.6 终局破晓顶部极淡冷灰晨雾带（仅三位一体结局后浮现）
  if (trinityTone === 'dawn_grey' || trinityTone === 'half_dawn') {
    const mistGrad = ctx.createLinearGradient(0, 0, 0, viewH * 0.42);
    const mistAlpha = trinityTone === 'dawn_grey' ? 0.22 : 0.13;
    mistGrad.addColorStop(0, `rgba(216, 224, 232, ${mistAlpha})`);
    mistGrad.addColorStop(0.55, `rgba(176, 190, 206, ${(mistAlpha * 0.42).toFixed(3)})`);
    mistGrad.addColorStop(1, 'rgba(176, 190, 206, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 0, viewW, viewH * 0.42);
  }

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

  // 远景哥特废墟尖塔剪影（柔和暮雾景深）
  ctx.save();
  const spireParallax = -camX * 0.14;
  ctx.fillStyle = '#1c151a';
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

  // 底部缓慢翻涌的暮色雾霭（温润暗棕褐 + 柔和余烬暖红）
  const mistDrift = Math.sin(nowSec * 0.28) * 32;
  const mistGrad = ctx.createLinearGradient(0, viewH * 0.62, 0, viewH);
  mistGrad.addColorStop(0, 'rgba(30, 22, 22, 0)');
  mistGrad.addColorStop(0.55, 'rgba(54, 36, 32, 0.28)');
  mistGrad.addColorStop(1, 'rgba(86, 46, 30, 0.36)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(-40 + mistDrift, viewH * 0.62, viewW + 80, viewH * 0.38);
  ctx.restore();
}

/** 锻铁三脚火盆（优先 HD 贴图；兜底圆润哥特弧足、镂空盆肋、平滑双层光晕与飘升火星/暖烟） */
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

  // V2.3 双层呼吸平滑暖琥珀地光（严格使用第 6 参数 alpha，零硬边色带）
  const calmFlicker = 0.92 + Math.sin(nowSec * 3.1 + seed * 1.7) * 0.06 + (flicker - 0.88) * 0.35;
  ctx.save();
  ctx.scale(1, 0.78);
  drawCachedGlow(ctx, 0, 4, 88 * calmFlicker, '#DF7E38', 0.28 * calmFlicker, 0.46);
  drawCachedGlow(ctx, 0, 2, 42 * calmFlicker, '#FFCE80', 0.36 * calmFlicker, 0.42);
  ctx.restore();

  drawContactShadow(ctx, 1, 11, 17, 7, 0.56);

  if (!drawCampV23(ctx, 'camp_brazier', 0, 14, 34)) {
    // 1. 三脚锻铁弧足
    ctx.strokeStyle = '#120e0f';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.quadraticCurveTo(-11, 6, -12, 12);
    ctx.moveTo(6, 1);
    ctx.quadraticCurveTo(11, 6, 12, 12);
    ctx.moveTo(0, 3);
    ctx.lineTo(0, 13);
    ctx.stroke();

    ctx.strokeStyle = '#4a3d37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.quadraticCurveTo(-10.5, 6, -11.5, 11.5);
    ctx.moveTo(6, 1);
    ctx.quadraticCurveTo(10.5, 6, 11.5, 11.5);
    ctx.moveTo(0, 3);
    ctx.lineTo(0, 12.5);
    ctx.stroke();

    // 2. 铸铁弧腹火盆与镂空肋条
    ctx.fillStyle = '#0c090a';
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.quadraticCurveTo(-11, 7, 0, 8.5);
    ctx.quadraticCurveTo(11, 7, 13, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2d2522';
    ctx.beginPath();
    ctx.moveTo(-11, -4);
    ctx.quadraticCurveTo(-9.5, 5.2, 0, 6.6);
    ctx.quadraticCurveTo(9.5, 5.2, 11, -4);
    ctx.closePath();
    ctx.fill();

    // 盆腹左侧受光高光与铸铁肋条
    ctx.strokeStyle = '#57483e';
    ctx.lineWidth = 1.4;
    for (const rx of [-6, -2, 2, 6]) {
      ctx.beginPath();
      ctx.moveTo(rx * 1.4, -3.5);
      ctx.quadraticCurveTo(rx * 0.9, 2.5, rx * 0.35, 5.8);
      ctx.stroke();
    }

    // 3. 暗金箍环与盆沿
    ctx.strokeStyle = '#8f6e3f';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -4, 12, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c89d58';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -4.6, 10.5, 2.8, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();

    // 4. 呼吸红热木炭层
    ctx.fillStyle = '#52190c';
    ctx.beginPath();
    ctx.ellipse(0, -4, 9.6, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    const emberPulse = 0.72 + Math.sin(nowSec * 4.5 + seed) * 0.24;
    ctx.fillStyle = `rgba(222, 86, 28, ${emberPulse.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(-2.5, -4, 4.2, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(3, -3.8, 3.2, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 206, 122, ${(0.65 * emberPulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, -4.2, 3.2, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. 多层柔化火焰（底部柔和光芯 + 像素火舌）
  drawCachedGlow(ctx, 0, -10, 18 * calmFlicker, '#FFCE80', 0.28 * calmFlicker, 0.4);
  const sw = Math.sin(nowSec * 6.8 + seed * 2.1) * 1.6;
  ctx.fillStyle = 'rgba(208, 76, 24, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.quadraticCurveTo(-5, -13, sw, -18 - Math.cos(nowSec * 8 + seed) * 2);
  ctx.quadraticCurveTo(5, -13, 6, -4);
  ctx.closePath();
  ctx.fill();
  camp.renderPixelFlame(ctx, 0, -10, 0.36, nowSec, seed, 'fire');

  // 6. 1 缕极淡暖烟
  const smokePhase = (nowSec * 0.32 + detRand(seed + 17)) % 1;
  const smokeX = Math.sin(nowSec * 1.6 + seed) * 4.5 * smokePhase;
  const smokeY = -18 - smokePhase * 22;
  ctx.save();
  ctx.globalAlpha = Math.sin(smokePhase * Math.PI) * 0.14;
  ctx.fillStyle = '#d4c3b0';
  ctx.beginPath();
  ctx.ellipse(smokeX, smokeY, 4 + smokePhase * 5, 2.5 + smokePhase * 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. 3 粒确定性飘升火星（零 Math.random）
  for (let i = 0; i < 3; i++) {
    const rSeed = seed * 13 + i * 29;
    const p = (nowSec * (0.42 + detRand(rSeed) * 0.22) + detRand(rSeed + 5)) % 1;
    const sx = (detRand(rSeed + 9) - 0.5) * 12 + Math.sin(nowSec * 3.8 + i * 2.3 + seed) * 3.2;
    const sy = -9 - p * (22 + detRand(rSeed + 11) * 14);
    const alpha = Math.sin(p * Math.PI) * 0.85;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i === 0 ? '#FFE4A0' : i === 1 ? '#FFAE52' : '#DF7E38';
    ctx.beginPath();
    ctx.arc(sx, sy, i === 0 ? 1.5 : 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** 立体哥特石柱 / 残破柱头（倒角台基、凹槽柱身、铜环箍、碎石屑与 11 点钟暖光右下斜影） */
function drawGothicPillar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  broken = false
): void {
  ctx.save();
  ctx.translate(x, y);
  const shaftH = broken ? Math.round(h * 0.62) : h;

  // 11 点钟暖光 → 右下投射斜长影
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 10, 0.42)';
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(14, -4);
  ctx.lineTo(14 + Math.round(shaftH * 0.46), Math.round(shaftH * 0.22) + 4);
  ctx.lineTo(Math.round(shaftH * 0.36) - 6, Math.round(shaftH * 0.22) + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawContactShadow(ctx, 2, 6, 23, 10, 0.56);

  // 倒角阶石台基
  ctx.fillStyle = '#0c090a';
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(-16, -9);
  ctx.lineTo(16, -9);
  ctx.lineTo(20, -4);
  ctx.lineTo(20, 7);
  ctx.lineTo(-20, 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#362d28';
  ctx.fillRect(-17, -5, 34, 10);
  ctx.fillStyle = '#5a4c42';
  ctx.beginPath();
  ctx.moveTo(-18, -5);
  ctx.lineTo(-15, -8);
  ctx.lineTo(15, -8);
  ctx.lineTo(18, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(224, 186, 132, 0.16)';
  ctx.fillRect(-15, -8, 22, 1.5);

  // 柱身（三面受光 + 凹槽竖棱 + 石纹横缝）
  ctx.fillStyle = '#0b0809';
  ctx.fillRect(-14, -shaftH - 4, 28, shaftH + 2);
  ctx.fillStyle = '#2d2623';
  ctx.fillRect(-12, -shaftH - 2, 24, shaftH);
  // 左侧 11 点钟暖石受光面
  ctx.fillStyle = '#4f4239';
  ctx.fillRect(-12, -shaftH - 2, 8, shaftH);
  ctx.fillStyle = 'rgba(228, 186, 128, 0.14)';
  ctx.fillRect(-12, -shaftH - 2, 2, shaftH);
  // 右侧冷暗背光面
  ctx.fillStyle = '#191414';
  ctx.fillRect(6, -shaftH - 2, 6, shaftH);

  // 凹槽竖棱
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fillRect(-5, -shaftH + 1, 2, shaftH - 4);
  ctx.fillRect(0, -shaftH + 1, 2, shaftH - 4);
  ctx.fillRect(4, -shaftH + 1, 1.5, shaftH - 4);
  // 石块水平接缝
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(-12, -Math.round(shaftH * 0.48), 24, 1.5);
  if (shaftH > 40) {
    ctx.fillRect(-12, -Math.round(shaftH * 0.78), 24, 1.5);
  }

  // 古铜抱箍
  const bandY = -Math.round(shaftH * 0.32);
  ctx.fillStyle = '#7c5d33';
  ctx.fillRect(-13, bandY, 26, 3.5);
  ctx.fillStyle = '#c89d58';
  ctx.fillRect(-12, bandY, 13, 1.5);

  // 顶帽（完整柱头带古铜饰线 / 断柱呈现锯齿裂面与散落碎石屑）
  if (broken) {
    ctx.fillStyle = '#5a4d43';
    ctx.beginPath();
    ctx.moveTo(-12, -shaftH - 2);
    ctx.lineTo(-6, -shaftH - 12);
    ctx.lineTo(-1, -shaftH - 6);
    ctx.lineTo(5, -shaftH - 11);
    ctx.lineTo(12, -shaftH - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a695b';
    ctx.beginPath();
    ctx.moveTo(-11, -shaftH - 2);
    ctx.lineTo(-6, -shaftH - 12);
    ctx.lineTo(-3, -shaftH - 7);
    ctx.closePath();
    ctx.fill();

    // 柱脚碎石屑
    const chips: ReadonlyArray<[number, number, number, number]> = [
      [-23, 6, 5, 3],
      [21, 5, 4, 2.5],
      [15, 11, 3.5, 2]
    ];
    for (const [cx, cy, cw, ch] of chips) {
      ctx.fillStyle = '#151112';
      ctx.fillRect(cx - 1, cy - 1, cw + 2, ch + 2);
      ctx.fillStyle = '#4e4239';
      ctx.fillRect(cx, cy, cw, ch);
    }
  } else {
    ctx.fillStyle = '#0c090a';
    ctx.fillRect(-18, -shaftH - 13, 36, 12);
    ctx.fillStyle = '#4d4137';
    ctx.fillRect(-16, -shaftH - 11, 32, 8);
    ctx.fillStyle = '#6e5e50';
    ctx.fillRect(-16, -shaftH - 11, 18, 3);
    ctx.fillStyle = '#8f6e3f';
    ctx.fillRect(-16, -shaftH - 3, 32, 2.5);
    ctx.fillStyle = 'rgba(235, 202, 138, 0.34)';
    ctx.fillRect(-15, -shaftH - 11, 28, 1.5);
  }
  ctx.restore();
}

/**
 * 描画四处设施（优先绘制 getCampV23Image HD 贴图；兜底精雕多层暗黑哥特轮廓）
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
  drawContactShadow(ctx, 2, 12, 36, 14, 0.5);

  if (kind === 'forge') {
    const calmFlicker = 0.92 + Math.sin(nowSec * 3.8 + 1.1) * 0.06 + (flicker - 0.88) * 0.3;
    ctx.save();
    ctx.scale(1, 0.78);
    drawCachedGlow(ctx, 0, 2, 98 * calmFlicker, '#DF7E38', 0.28 * calmFlicker, 0.45);
    drawCachedGlow(ctx, 0, 0, 48 * calmFlicker, '#FFCE80', 0.34 * calmFlicker, 0.42);
    ctx.restore();

    if (!drawCampV23(ctx, 'camp_forge', 0, 18, 72)) {
      // 哥特石砌斜坡烟囱与锻炉体
      ctx.fillStyle = '#0c090a';
      ctx.beginPath();
      ctx.moveTo(-12, -52);
      ctx.lineTo(12, -52);
      ctx.lineTo(15, -26);
      ctx.lineTo(-15, -26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2d2523';
      ctx.fillRect(-10, -50, 20, 24);
      ctx.fillStyle = '#4a3d37';
      ctx.fillRect(-10, -50, 7, 24);
      ctx.fillStyle = '#8f6e3f';
      ctx.fillRect(-13, -52, 26, 3);

      // 拱肩锻炉主基台（阶梯石基 + 铁皮铆钉带）
      ctx.fillStyle = '#0c090a';
      ctx.beginPath();
      ctx.moveTo(-30, 12);
      ctx.lineTo(-27, -26);
      ctx.lineTo(27, -26);
      ctx.lineTo(30, 12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#2b2321';
      ctx.beginPath();
      ctx.moveTo(-27, 10);
      ctx.lineTo(-24, -24);
      ctx.lineTo(24, -24);
      ctx.lineTo(27, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#473934';
      ctx.fillRect(-24, -24, 16, 34);
      ctx.strokeStyle = '#8f6e3f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-25, -24);
      ctx.lineTo(25, -24);
      ctx.moveTo(-26, -12);
      ctx.lineTo(26, -12);
      ctx.stroke();

      // 尖拱炽热炉膛 + 多层翻涌火舌
      ctx.fillStyle = '#180907';
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(-14, -4);
      ctx.quadraticCurveTo(-12, -16, 0, -18);
      ctx.quadraticCurveTo(12, -16, 14, -4);
      ctx.lineTo(14, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#6f5432';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#c83f15';
      ctx.beginPath();
      ctx.moveTo(-10, 7);
      ctx.quadraticCurveTo(-9, -6, 0, -9);
      ctx.quadraticCurveTo(9, -6, 10, 7);
      ctx.closePath();
      ctx.fill();
      const sway = Math.sin(nowSec * 8.2) * 2;
      ctx.fillStyle = '#f2a840';
      ctx.beginPath();
      ctx.moveTo(-6, 6);
      ctx.quadraticCurveTo(-5, -5, sway, -12 - Math.cos(nowSec * 11) * 2);
      ctx.quadraticCurveTo(5, -5, 6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.ellipse(sway * 0.4, 2, 2.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 铸铁羊角铁砧与斜倚锻锤
      ctx.fillStyle = '#0d0b0c';
      ctx.beginPath();
      ctx.moveTo(15, 13);
      ctx.lineTo(18, 4);
      ctx.lineTo(31, 4);
      ctx.lineTo(34, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5c5552';
      ctx.beginPath();
      ctx.moveTo(14, 4);
      ctx.lineTo(33, 4);
      ctx.lineTo(38, 1);
      ctx.lineTo(31, 0);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a89c92';
      ctx.fillRect(15, 0, 17, 1.8);
      // 锻锤柄与锤头
      ctx.strokeStyle = '#6c4d35';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(29, -9);
      ctx.stroke();
      ctx.fillStyle = '#474240';
      ctx.fillRect(26, -11, 7, 4);
    }

    // 烟囱升腾余烬火星（确定性）
    for (let k = 0; k < 3; k++) {
      const p = (nowSec * 0.6 + detRand(k * 19 + 3)) % 1;
      ctx.save();
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = k === 0 ? '#FFE4A0' : '#DF7E38';
      ctx.beginPath();
      ctx.arc(-8 + Math.sin(nowSec * 3.4 + k * 2.1) * 4, -68 - p * 22, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawWorldLabel(ctx, '淬烬铁匠铺', 0, -78, '#f4b872', 10.5);
  } else if (kind === 'blueprint') {
    ctx.save();
    ctx.scale(1, 0.78);
    drawCachedGlow(ctx, 0, 0, 74, '#7CB6C2', 0.22, 0.48);
    ctx.restore();

    if (!drawCampV23(ctx, 'camp_blueprint', 0, 18, 68)) {
      // 锻铁支脚与胡桃木斜案
      ctx.strokeStyle = '#120e0f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, 10);
      ctx.lineTo(-18, -8);
      ctx.moveTo(22, 10);
      ctx.lineTo(18, -8);
      ctx.stroke();
      ctx.strokeStyle = '#5c4b3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-21, 9);
      ctx.lineTo(-17.5, -7);
      ctx.moveTo(21, 9);
      ctx.lineTo(17.5, -7);
      ctx.stroke();

      // 案面与铜边包角
      ctx.fillStyle = '#0c090a';
      ctx.beginPath();
      ctx.moveTo(-28, 1);
      ctx.lineTo(-24, -18);
      ctx.lineTo(24, -18);
      ctx.lineTo(28, 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b2b20';
      ctx.beginPath();
      ctx.moveTo(-25, -1);
      ctx.lineTo(-22, -16);
      ctx.lineTo(22, -16);
      ctx.lineTo(25, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8f6e3f';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 展开的青灰星械蓝图纸与几何刻度
      ctx.fillStyle = '#253f46';
      ctx.beginPath();
      ctx.moveTo(-18, -3);
      ctx.lineTo(-15, -14);
      ctx.lineTo(16, -14);
      ctx.lineTo(18, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(154, 218, 224, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(6, -8.5, 4.2, 0, Math.PI * 2);
      ctx.moveTo(-12, -11);
      ctx.lineTo(-1, -11);
      ctx.moveTo(-12, -8);
      ctx.lineTo(-3, -8);
      ctx.moveTo(-12, -5.5);
      ctx.lineTo(-5, -5.5);
      ctx.stroke();

      // 黄铜镇纸
      ctx.fillStyle = '#c89d58';
      ctx.fillRect(-19, -14.5, 3, 4);
      ctx.fillRect(15, -5.5, 3, 4);
    }
    drawWorldLabel(ctx, '禁械蓝图坊 · 待重建', 0, -62, '#8fb8bf', 9.5, true);
  } else if (kind === 'cat_shrine') {
    const pulse = 0.85 + Math.sin(nowSec * 3.1) * 0.15;
    ctx.save();
    ctx.scale(1, 0.8);
    drawCachedGlow(ctx, 0, 0, 82 * pulse, '#F0A898', 0.22 * pulse, 0.46);
    drawCachedGlow(ctx, 0, -4, 36 * pulse, '#FFE0B2', 0.26 * pulse, 0.42);
    ctx.restore();

    if (!drawCampV23(ctx, 'camp_cat_shrine', 0, 18, 54)) {
      // 双层石龛台座
      ctx.fillStyle = '#0c090a';
      ctx.fillRect(-25, 4, 50, 10);
      ctx.fillStyle = '#3c3230';
      ctx.fillRect(-23, 5, 46, 7);
      ctx.fillStyle = '#5c4e48';
      ctx.fillRect(-22, 5, 44, 2);

      // 尖拱猫耳神龛石体
      ctx.fillStyle = '#0c090a';
      ctx.beginPath();
      ctx.moveTo(-21, 5);
      ctx.lineTo(-21, -24);
      ctx.lineTo(-14, -40);
      ctx.lineTo(-6, -28);
      ctx.lineTo(6, -28);
      ctx.lineTo(14, -40);
      ctx.lineTo(21, -24);
      ctx.lineTo(21, 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#403532';
      ctx.beginPath();
      ctx.moveTo(-18, 4);
      ctx.lineTo(-18, -22);
      ctx.lineTo(-13, -36);
      ctx.lineTo(-5, -26);
      ctx.lineTo(5, -26);
      ctx.lineTo(13, -36);
      ctx.lineTo(18, -22);
      ctx.lineTo(18, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 190, 126, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 深绯绒布内龛与鎏金悬铃
      ctx.fillStyle = '#241418';
      ctx.beginPath();
      ctx.moveTo(-11, 3);
      ctx.lineTo(-11, -12);
      ctx.quadraticCurveTo(0, -23, 11, -12);
      ctx.lineTo(11, 3);
      ctx.closePath();
      ctx.fill();

      const bellBob = Math.sin(nowSec * 3.0) * 1.4;
      ctx.strokeStyle = '#c89d58';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -10 + bellBob);
      ctx.stroke();
      ctx.fillStyle = '#e8c468';
      ctx.beginPath();
      ctx.arc(0, -6 + bellBob, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(-1.4, -7.4 + bellBob, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // 两侧暖烛（平滑微光）
      for (const cx of [-25, 25]) {
        drawCachedGlow(ctx, cx, -6, 16, '#FFBA7A', 0.25 * pulse, 0.4);
        ctx.fillStyle = '#e8dcc8';
        ctx.fillRect(cx - 2, -3, 4, 10);
        ctx.fillStyle = '#ff9c6e';
        ctx.beginPath();
        ctx.ellipse(cx, -5 + Math.sin(nowSec * 7 + cx) * 0.6, 2.5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5d4';
        ctx.fillRect(cx - 1, -6, 2, 2);
      }

      // 供品鱼干石碗
      ctx.fillStyle = '#6f5348';
      ctx.beginPath();
      ctx.ellipse(0, 8, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9b574';
      ctx.beginPath();
      ctx.ellipse(0, 7, 4.8, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawWorldLabel(ctx, '猫神祈愿龛', 0, -80, '#f5c2c6', 10.5);
  } else {
    ctx.save();
    ctx.scale(1, 0.8);
    drawCachedGlow(ctx, 0, -2, 72, '#D8B074', 0.22, 0.46);
    ctx.restore();

    if (!drawCampV23(ctx, 'camp_library', 0, 18, 52)) {
      // 哥特尖顶橡木书阁（石 plinth + 双层卷轴格 + 雕花顶冠 + 旧亚麻防尘巾）
      ctx.fillStyle = '#0c090a';
      ctx.beginPath();
      ctx.moveTo(-22, 11);
      ctx.lineTo(-22, -29);
      ctx.lineTo(0, -37);
      ctx.lineTo(22, -29);
      ctx.lineTo(22, 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#36261d';
      ctx.beginPath();
      ctx.moveTo(-19, 9);
      ctx.lineTo(-19, -27);
      ctx.lineTo(0, -34);
      ctx.lineTo(19, -27);
      ctx.lineTo(19, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8f6e3f';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 深陷书格
      ctx.fillStyle = '#1b1412';
      ctx.fillRect(-15, -22, 30, 9);
      ctx.fillRect(-15, -10, 30, 9);
      ctx.fillRect(-15, 2, 30, 5);

      // 羊皮卷轴与火漆残册
      const scrolls: ReadonlyArray<[number, number, string]> = [
        [-12, -18, '#c8b28e'],
        [-3, -19, '#9e3a3f'],
        [4, -18, '#b8a07a'],
        [-11, -6, '#b8a07a'],
        [1, -7, '#4c656e'],
        [8, -6, '#c8b28e']
      ];
      for (const [sx, sy, sc] of scrolls) {
        ctx.fillStyle = sc;
        ctx.fillRect(sx, sy, 6.5, 4);
      }

      // 披挂在书架左上角的旧麻布
      ctx.fillStyle = 'rgba(182, 170, 152, 0.56)';
      ctx.beginPath();
      ctx.moveTo(-20, -28);
      ctx.lineTo(2, -33);
      ctx.lineTo(-4, -16);
      ctx.lineTo(-19, -11);
      ctx.closePath();
      ctx.fill();
    }
    drawWorldLabel(ctx, '残卷阅览阁 · 待重建', 0, -78, '#bfb09a', 9.5, true);
  }
  ctx.restore();
}

/** 实体「星烬死斗石碑」（优先 HD 贴图；兜底多层黑曜石刃碑 + 暗紫绯红平滑脉动光晕） */
function drawBossRushMonolith(ctx: CanvasRenderingContext2D, x: number, y: number, nowSec: number, flicker: number): void {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 0.78 + Math.sin(nowSec * 2.8) * 0.22;
  const calmFlicker = 0.94 + (flicker - 0.88) * 0.25;

  // 平滑暗紫绯红脉动底晕（零硬边色带）
  ctx.save();
  ctx.scale(1, 0.78);
  drawCachedGlow(ctx, 0, 4, 96 * calmFlicker, '#AC6CE0', 0.24 * pulse, 0.45);
  drawCachedGlow(ctx, 0, 2, 48 * calmFlicker, '#C9404A', 0.2 * pulse, 0.42);
  ctx.restore();

  drawContactShadow(ctx, 2, 14, 34, 13, 0.62);

  if (!drawCampV23(ctx, 'camp_monolith', 0, 18, 50)) {
    // 阶梯碎裂黑曜石基台
    ctx.fillStyle = '#0a0709';
    ctx.beginPath();
    ctx.ellipse(0, 9, 32, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a2130';
    ctx.beginPath();
    ctx.ellipse(0, 6, 27, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(176, 132, 224, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 尖碑本体（三棱削面 + 倒角肩台 + 裂纹符印）
    ctx.fillStyle = '#0b080d';
    ctx.beginPath();
    ctx.moveTo(-18, 5);
    ctx.lineTo(-15, -42);
    ctx.lineTo(-8, -56);
    ctx.lineTo(-1, -67);
    ctx.lineTo(9, -54);
    ctx.lineTo(14, -40);
    ctx.lineTo(17, 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#251d2b';
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.lineTo(-12, -41);
    ctx.lineTo(-6, -53);
    ctx.lineTo(-1, -62);
    ctx.lineTo(7, -51);
    ctx.lineTo(11, -39);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();

    // 左侧受光棱面
    ctx.fillStyle = '#473652';
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.lineTo(-12, -41);
    ctx.lineTo(-6, -53);
    ctx.lineTo(-1, -62);
    ctx.lineTo(-1, 3);
    ctx.closePath();
    ctx.fill();

    // 束碑古铜箍带
    ctx.fillStyle = '#7c5d33';
    ctx.fillRect(-14, -14, 28, 3.5);
    ctx.fillRect(-12, -38, 24, 3);
    ctx.fillStyle = '#c89d58';
    ctx.fillRect(-13, -14, 13, 1.5);
    ctx.fillRect(-11, -38, 11, 1.5);

    // 发光裂纹十字符印
    ctx.strokeStyle = `rgba(218, 152, 255, ${(0.72 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-1, -48);
    ctx.lineTo(-1, -10);
    ctx.moveTo(-9, -32);
    ctx.lineTo(7, -32);
    ctx.stroke();

    // 顶部斜插断剑残骸
    ctx.save();
    ctx.translate(4, -52);
    ctx.rotate(0.28);
    ctx.fillStyle = '#8f6e3f';
    ctx.fillRect(-7, -2, 14, 3);
    ctx.fillStyle = '#4c4448';
    ctx.fillRect(-1.5, -13, 3, 11);
    ctx.restore();
  }

  // 上浮微光紫屑（确定性）
  for (let i = 0; i < 4; i++) {
    const p = (nowSec * (0.34 + i * 0.08) + detRand(i * 41 + 7)) % 1;
    const sx = (detRand(i * 17 + 3) - 0.5) * 32 + Math.sin(nowSec * 2.4 + i) * 4;
    const sy = -8 - p * 54;
    ctx.save();
    ctx.globalAlpha = Math.sin(p * Math.PI) * 0.72;
    ctx.fillStyle = i % 2 === 0 ? '#D9BDFF' : '#FF7898';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawWorldLabel(ctx, '星烬死斗石碑', 0, -86, '#d9bdff', 11);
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

  // L0: 悬崖深渊天幕、星屑、远景尖塔剪影与雾霭（V4.1 混沌终局完成后浮现灰白/灰蓝晨光回响）
  const trinityEnds = camp.metaSave.trinityEndings ?? [];
  const trinityTone: 'dawn_grey' | 'half_dawn' | null = trinityEnds.includes('true_seventh_chime')
    ? 'dawn_grey'
    : trinityEnds.includes('cat_hearth_keep')
    ? 'half_dawn'
    : null;
  drawAbyssBackdrop(ctx, camp.viewW, camp.viewH, camp.camX, camp.camY, nowSec, trinityTone);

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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(rect.x - 10, rect.y + 8, rect.w + 20, rect.h + cliffDepth + 14);
    // 三层峭壁断层立面
    ctx.fillStyle = '#312824';
    ctx.fillRect(rect.x - 3, rect.y + rect.h - 4, rect.w + 6, cliffDepth * 0.45);
    ctx.fillStyle = '#231c1a';
    ctx.fillRect(rect.x - 1, rect.y + rect.h + cliffDepth * 0.42, rect.w + 2, cliffDepth * 0.58);
    // 峭壁纵向石隙纹
    ctx.fillStyle = 'rgba(18, 12, 11, 0.38)';
    for (let cx = rect.x + 28; cx < rect.x + rect.w - 20; cx += 54) {
      ctx.fillRect(cx, rect.y + rect.h, 3, cliffDepth * 0.85);
      ctx.fillStyle = 'rgba(180, 140, 96, 0.18)';
      ctx.fillRect(cx + 3, rect.y + rect.h, 2, cliffDepth * 0.4);
      ctx.fillStyle = 'rgba(18, 12, 11, 0.38)';
    }
  }

  // L2: 铺设温润暮色暖玄武岩五翼地面
  for (const rect of CAMP_WALKABLE_RECTS) {
    ctx.fillStyle = basaltPattern ?? '#403632';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    // 石台外沿微亮倒角（强化十字八角轮廓层次）
    ctx.strokeStyle = 'rgba(186, 148, 92, 0.48)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
  }
  // 内部拼接缝以柔和阴影晕盖，确保五翼一体无缝
  ctx.fillStyle = basaltPattern ?? '#403632';
  ctx.fillRect(-320, -280, 640, 50);
  ctx.fillRect(-420, -200, 50, 400);
  ctx.fillRect(370, -200, 50, 400);
  ctx.fillRect(-370, 230, 740, 50);

  // L2.0 五翼柔和暮光环境补光（复用 drawCachedGlow，让四翼与 6 件新建筑清澈舒朗）
  ctx.save();
  ctx.scale(1, 0.78);
  drawCachedGlow(ctx, 0, -20 / 0.78, 360, '#C9A47C', 0.14, 0.52);
  drawCachedGlow(ctx, -580, 0, 250, '#D4B086', 0.16, 0.52);
  drawCachedGlow(ctx, 580, 0, 250, '#C4B496', 0.15, 0.52);
  drawCachedGlow(ctx, 0, 360 / 0.78, 290, '#B89B84', 0.15, 0.52);
  drawCachedGlow(ctx, 0, -350 / 0.78, 270, '#9FBCC8', 0.12, 0.52);
  ctx.restore();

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
  ctx.fillStyle = 'rgba(96, 64, 44, 0.42)';
  ctx.fillRect(-750, -172, 336, 344);
  ctx.strokeStyle = 'rgba(196, 150, 92, 0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-744, -166, 324, 332);

  // L2.3 东翼星烬祭坛同心炼金圆阵
  ctx.save();
  ctx.translate(565, -4);
  ctx.fillStyle = 'rgba(42, 32, 28, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 110, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(222, 180, 108, 0.46)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 102, 72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(136, 200, 206, 0.32)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 76, 52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // L2.4 南翼演武场独立夯土沙石校场
  ctx.fillStyle = 'rgba(116, 88, 60, 0.48)';
  ctx.fillRect(42, 282, 294, 210);
  ctx.strokeStyle = 'rgba(176, 136, 84, 0.56)';
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 282, 294, 210);
  // 地面枯草与断箭碎屑
  for (let i = 0; i < 12; i++) {
    const gx = 62 + detRand(i * 19.3) * 254;
    const gy = 298 + detRand(i * 23.7) * 176;
    ctx.fillStyle = i % 3 === 0 ? '#a88758' : '#6c5139';
    ctx.fillRect(Math.round(gx), Math.round(gy), 8, 2);
  }

  // L2.5 北翼三阶宽阔审判长阶高台（y: -270..-240）
  for (let s = 0; s < 3; s++) {
    const sy = -246 - s * 10;
    ctx.fillStyle = s === 2 ? '#544740' : s === 1 ? '#463b35' : '#39302c';
    ctx.fillRect(-130, sy - 10, 260, 10);
    ctx.fillStyle = 'rgba(232, 198, 138, 0.24)';
    ctx.fillRect(-130, sy - 10, 260, 2);
    ctx.fillStyle = 'rgba(16, 12, 11, 0.34)';
    ctx.fillRect(-130, sy - 2, 260, 2);
  }

  // 绯红古铜金边御毯（自北翼主门直贯中央与南翼，带暗金流苏收边与炉坛衔接）
  const drawCarpetStrip = (x: number, y: number, w: number, h: number, fringeBottom = false, fringeTop = false) => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(x - 2, y, w + 4, h);
    ctx.fillStyle = '#5d1923';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#80232f';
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(x, y - 2, w, h + 4);
    ctx.fillStyle = '#571b23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#75222d';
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
  ctx.fillStyle = '#2d2523';
  ctx.fillRect(-338, -568, 676, 62);
  ctx.fillStyle = '#4a3f3a';
  ctx.fillRect(-338, -562, 676, 48);
  ctx.fillStyle = '#b0894e';
  ctx.fillRect(-338, -514, 676, 3);
  ctx.fillStyle = 'rgba(238, 206, 138, 0.22)';
  ctx.fillRect(-338, -562, 676, 4);

  // 三扇尖拱彩绘玫瑰窗 + 斜射柔和光柱（低透明 additive 梯形）
  for (const wx of [-195, 0, 195]) {
    const ww = wx === 0 ? 52 : 34;
    const wh = wx === 0 ? 44 : 34;
    const wy = -524;
    ctx.fillStyle = wx === 0 ? 'rgba(136, 224, 236, 0.36)' : 'rgba(236, 194, 118, 0.28)';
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
      rayGrad.addColorStop(0, 'rgba(146, 232, 242, 0.28)');
      rayGrad.addColorStop(0.5, 'rgba(146, 232, 242, 0.11)');
      rayGrad.addColorStop(1, 'rgba(146, 232, 242, 0)');
    } else {
      rayGrad.addColorStop(0, 'rgba(240, 200, 128, 0.20)');
      rayGrad.addColorStop(0.5, 'rgba(240, 200, 128, 0.08)');
      rayGrad.addColorStop(1, 'rgba(240, 200, 128, 0)');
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

  // 左翼：裂隙之门（V2.4 黑曜石符文尖拱贴图 + 程序化兜底）
  const portalRift = CAMP_SPOTS.portal_rift;
  const riftUnlocked = Boolean(camp.metaSave.act1Cleared);
  drawContactShadow(ctx, portalRift.x, portalRift.y + 26, 48, 16, 0.56);
  const hasRiftImg = Boolean(getV24PropImage('camp_rift_gate'));
  if (hasRiftImg) {
    // 门洞背后铺柔和暗影底，贴合微斜透视内腔（绝不溢出石柱外侧）
    ctx.save();
    ctx.translate(portalRift.x, portalRift.y);
    ctx.fillStyle = riftUnlocked ? 'rgba(42, 22, 58, 0.8)' : 'rgba(18, 14, 22, 0.78)';
    ctx.beginPath();
    ctx.moveTo(-24, 22);
    ctx.lineTo(-24, -20);
    ctx.quadraticCurveTo(-5, -54, 15, -20);
    ctx.lineTo(15, 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (riftUnlocked) {
      drawEtherealPortalVortex(ctx, portalRift.x - 4, portalRift.y - 10, 18, 25, '196, 128, 255', '230, 188, 106', nowSec, {
        groundSpillOffsetY: 38,
        groundSpillRadius: 62,
        moteCount: 8
      });
    }
    drawCampV24(ctx, 'camp_rift_gate', portalRift.x, portalRift.y + 38, 92);
    if (!riftUnlocked) {
      // 锻铁封锁十字链与古铜封印扣（精准收于石柱内壁之间）
      ctx.save();
      ctx.translate(portalRift.x - 5, portalRift.y - 6);
      ctx.strokeStyle = 'rgba(20, 14, 12, 0.7)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-16, -15);
      ctx.lineTo(16, 14);
      ctx.moveTo(16, -15);
      ctx.lineTo(-16, 14);
      ctx.stroke();
      ctx.strokeStyle = '#7e684e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, -15);
      ctx.lineTo(16, 14);
      ctx.moveTo(16, -15);
      ctx.lineTo(-16, 14);
      ctx.stroke();
      ctx.fillStyle = '#33241c';
      ctx.strokeStyle = '#b8924e';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-5, -6, 10, 11);
      ctx.strokeRect(-5, -6, 10, 11);
      ctx.restore();
    }
    drawWorldLabel(
      ctx,
      riftUnlocked ? (camp.metaSave.act2Cleared ? '裂隙之门 · 第 4/7 层' : '裂隙之门 · 第 4 层') : '裂隙之门（封印中）',
      portalRift.x,
      portalRift.y - 96,
      riftUnlocked ? '#d8b4ff' : '#a99cad',
      10.5
    );
  } else {
    ctx.save();
    ctx.translate(portalRift.x, portalRift.y);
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
  }

  // 右翼：时空回溯裂隙（有存档时亮起青铜日晷；无存档时展示 V2.4 八角古石日晷空座）
  const portalResume = CAMP_SPOTS.portal_resume;
  if (camp.hasSavedRun()) {
    drawContactShadow(ctx, portalResume.x, portalResume.y + 18, 42, 16, 0.52);
    if (drawCampV4(ctx, 'camp_sundial', portalResume.x, portalResume.y + 38, 86)) {
      const sundialCalm = 0.92 + Math.sin(nowSec * 2.8) * 0.08;
      drawCachedGlow(ctx, portalResume.x, portalResume.y - 2, 48 * sundialCalm, '#70E0D4', 0.24 * sundialCalm, 0.46);
    }
    drawWorldLabel(ctx, '时空回溯 · 继续战局', portalResume.x, portalResume.y - 54, '#8de8dc', 10.5);
  } else {
    drawContactShadow(ctx, portalResume.x, portalResume.y + 18, 42, 15, 0.46);
    if (drawCampV24(ctx, 'camp_sundial_base', portalResume.x, portalResume.y + 30, 86)) {
      drawWorldLabel(ctx, '回溯台（无战局存档）', portalResume.x, portalResume.y - 34, '#a69684', 9.5, true);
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
  }

  // —— 西翼：藏书与猫庐 ——
  const archive = CAMP_SPOTS.archive;
  drawCampV4(ctx, 'camp_bookshelf', -575, -158, 66);
  drawCampV4(ctx, 'camp_bookshelf', -498, -158, 56);
  drawContactShadow(ctx, archive.x, archive.y + 24, 48, 14, 0.55);
  const crystalBob = Math.sin(nowSec * 3.8) * 2.5;
  if (drawCampV4(ctx, 'camp_desk', archive.x, archive.y + 40, 102)) {
    const crystalCalm = 0.9 + Math.sin(nowSec * 3.2) * 0.1;
    drawCachedGlow(ctx, archive.x + 22, archive.y - 22 + crystalBob, 34 * crystalCalm, '#8FE6E8', 0.22 * crystalCalm, 0.44);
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
  const nestPulse = 0.92 + Math.sin(nowSec * 2.4) * 0.08;
  ctx.save();
  ctx.scale(1, 0.78);
  drawCachedGlow(ctx, catNest.x, (catNest.y + 4) / 0.78, 76 * nestPulse, '#E8A45E', 0.2 * nestPulse, 0.46);
  drawCachedGlow(ctx, catNest.x, (catNest.y + 2) / 0.78, 36 * nestPulse, '#FFE0B2', 0.18 * nestPulse, 0.42);
  ctx.restore();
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
  const altarPulse = 0.92 + Math.sin(nowSec * 2.6) * 0.08;
  ctx.save();
  ctx.scale(1, 0.82);
  drawCachedGlow(ctx, altar.x, altar.y / 0.82, 112 * altarPulse, '#DEB466', 0.24 * altarPulse, 0.46);
  drawCachedGlow(ctx, altar.x, (altar.y - 12) / 0.82, 58 * altarPulse, '#8FE6E8', 0.2 * altarPulse, 0.44);
  ctx.restore();
  drawContactShadow(ctx, altar.x, altar.y + 26, 56, 18, 0.56);
  if (drawCampV4(ctx, 'camp_altar', altar.x, altar.y + 38, 114)) {
    const coreY = altar.y - 24 + shardBob;
    drawCachedGlow(ctx, altar.x, coreY, 26 * altarPulse, '#8FE6E8', 0.26 * altarPulse, 0.4);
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

  // —— 中央：八角锻铁大营火（平滑多层暖珀光海）——
  const fx = CAMP_CAMPFIRE.x;
  const fy = CAMP_CAMPFIRE.y;
  const campCalm = 0.93 + Math.sin(nowSec * 3.0) * 0.05 + (flicker - 0.88) * 0.28;
  ctx.save();
  ctx.scale(1, 0.8);
  drawCachedGlow(ctx, fx, fy / 0.8, 310 * campCalm, '#DF7E38', 0.28 * campCalm, 0.48);
  drawCachedGlow(ctx, fx, fy / 0.8, 165 * campCalm, '#F2A84B', 0.26 * campCalm, 0.44);
  drawCachedGlow(ctx, fx, (fy - 4) / 0.8, 76 * campCalm, '#FFE4A0', 0.28 * campCalm, 0.4);
  ctx.restore();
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
      // V2.3 圣所石印底座（十字星纹 + 古铜外环 + 柔微底晕）
      const sealPulse = 0.85 + Math.sin(nowSec * 2.2) * 0.15;
      ctx.save();
      ctx.translate(seat.x, seat.y + 16);
      drawCachedGlow(ctx, 0, 0, 28, '#D9B26A', 0.18 * sealPulse, 0.48);
      ctx.strokeStyle = '#8f6e3f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 11.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(230, 198, 124, ${(0.78 * sealPulse).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20.5, 9.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      // 十字星纹刻痕
      ctx.strokeStyle = `rgba(242, 214, 148, ${(0.55 * sealPulse).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(17, 0);
      ctx.moveTo(0, -7.8);
      ctx.lineTo(0, 7.8);
      ctx.moveTo(-8, -3.8);
      ctx.lineTo(8, 3.8);
      ctx.moveTo(-8, 3.8);
      ctx.lineTo(8, -3.8);
      ctx.stroke();
      // 4 枚古铜铆钉刻度点
      ctx.fillStyle = '#e6c67c';
      for (const [rx, ry] of [[-24, 0], [24, 0], [0, -11.2], [0, 11.2]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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

  // L5: 贴地交互微光石印（改用离屏 drawCachedGlow，消除热路径 createRadialGradient）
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
      ctx.save();
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalCompositeOperation = 'lighter';
      drawCachedGlow(ctx, 0, 0, rx * 1.25, accent, (def.isPortal ? 0.26 : 0.2) * pulse, 0.46);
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

  // 屏幕空间轻柔暖褐氛围暗角（不再压暗四翼建筑，久看舒适）
  if (!camp.skipVignette) {
    drawAmbientVignette(ctx, camp.viewW, camp.viewH, '24, 17, 16', 0.16);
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

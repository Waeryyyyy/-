import { getCampV4Image, type CampV4Kind } from '../assets/campV4Assets';
import {
  drawPixelSprite,
  getGroundTileCanvas,
  THEME_WALL_PALETTES,
  type ThemeWallPalette
} from '../assets/pixelSprites';
import { HERO_CONFIGS } from '../config/weapons';
import { PixiGpuVfxLayer } from './pixiGpuVfx';
import type {
  CatCompanionState,
  CatVariant,
  FloatingText,
  HeroConfig,
  LobbyInteractPrompt,
  LobbySpotId,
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

export interface CampDummyLike {
  x: number;
  y: number;
  flash: number;
  wobble: number;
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
    wallPal: ThemeWallPalette,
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

function drawWorldLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSize = 11
): void {
  ctx.save();
  ctx.font = `800 ${fontSize}px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const padX = 7;
  const pillW = tw + padX * 2;
  const pillH = fontSize + 7;
  const rx = Math.round(x - pillW / 2);
  const ry = Math.round(y - pillH / 2);
  ctx.fillStyle = 'rgba(10, 14, 19, 0.78)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, pillW, pillH, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(199, 162, 88, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#07090d';
  ctx.fillText(text, Math.round(x) + 1, Math.round(y) + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, Math.round(x), Math.round(y) + 0.5);
  ctx.restore();
}

/**
 * 渲染营地柳条羊皮猫窝（含粗陶土碗、焦鱼干与旧毛线球）
 */
export function renderCatNestProp(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    // 落地阴影
    ctx.fillStyle = 'rgba(6, 10, 14, 0.56)';
    ctx.beginPath();
    ctx.ellipse(2, 10, 42, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    if (drawCampV4(ctx, 'camp_cat_nest', 4, 24, 92)) {
      ctx.restore();
      return;
    }
    // 垫在柳条筐下的暗褐磨损旧麻布毯
    ctx.fillStyle = 'rgba(42, 34, 28, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-2, 4, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // 暗褐柳条编织圆筐（深沉做旧，告别鲜艳糖果色）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(0, 3, 39, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#402c1e';
    ctx.beginPath();
    ctx.ellipse(0, 2, 37, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#634631';
    ctx.beginPath();
    ctx.ellipse(0, -1, 35, 18.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a684a';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // 内部温暖旧羊皮灰褐毛毯（末世里唯一柔软的小角落）
    ctx.fillStyle = '#5c4b41';
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d695a';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 25, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5a38e';
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 18, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 粗陶土碗 + 烤焦小鱼干（替换亮蓝塑料碗）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(42, 8, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f3c30';
    ctx.beginPath();
    ctx.ellipse(42, 7.5, 8.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d624d';
    ctx.beginPath();
    ctx.ellipse(42, 5.5, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(42, 5.5, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4a36e';
    ctx.fillRect(38, 4, 8, 2.4);
    ctx.fillStyle = '#8c6e42';
    ctx.fillRect(36, 3.5, 2.5, 3.5);
    ctx.fillRect(45.5, 3, 2, 4);
    // 低饱和暗绯旧毛线球 + 拖出细线
    ctx.strokeStyle = '#9e4e59';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-36, 11);
    ctx.quadraticCurveTo(-28, 20, -19, 16);
    ctx.stroke();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.arc(-40, 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e242e';
    ctx.beginPath();
    ctx.arc(-40, 10.5, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8c3846';
    ctx.beginPath();
    ctx.arc(-41, 9.2, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c48f96';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-43.5, 8);
    ctx.lineTo(-37.5, 12);
    ctx.moveTo(-42.5, 12);
    ctx.lineTo(-38, 7.5);
    ctx.stroke();
    ctx.restore();
}

/**
 * 渲染末日废墟最后幸存地星烬营地大厅
 */
export function renderCampLobby(camp: CampRenderState): void {
    const ctx = camp.ctx;
    ctx.imageSmoothingEnabled = false;
    const wallPal = THEME_WALL_PALETTES.crypt;
    const nowSec = performance.now() / 1000;
    const flicker = 0.88 + Math.sin(nowSec * 9) * 0.12;

    ctx.fillStyle = wallPal.voidBg;
    ctx.fillRect(0, 0, camp.viewW, camp.viewH);

    const lobbyW = 920;
    const lobbyH = 600;
    const hw = lobbyW / 2;
    const hh = lobbyH / 2;

    ctx.save();
    ctx.translate(camp.viewW / 2, camp.viewH / 2 + camp.camOffsetY);
    ctx.scale(camp.worldScale, camp.worldScale);
    ctx.translate(Math.round(-camp.camX), Math.round(-camp.camY));

    // 1. 营地石砖地面
    let pattern = camp.groundPatterns.get('crypt');
    if (!pattern) {
      const created = ctx.createPattern(getGroundTileCanvas('crypt'), 'repeat');
      if (created) {
        camp.groundPatterns.set('crypt', created);
        pattern = created;
      }
    }
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(-hw, -hh, lobbyW, lobbyH);
    }

    // 1.5 末日废墟焦土、深邃裂地断缝、坍塌瓦砾堆、尖木桩防线与枯黄荒草（最后的幸存地气质）
    // 多层柔和不规则灰烬薄斑（去生硬大黑椭圆感）
    const ashPatches = [
      { x: -120, y: 120, rx: 115, ry: 48, r: 0.18, c: 'rgba(14, 18, 22, 0.22)' },
      { x: -85, y: 100, rx: 68, ry: 34, r: -0.25, c: 'rgba(18, 17, 15, 0.18)' },
      { x: 195, y: 40, rx: 105, ry: 42, r: -0.14, c: 'rgba(16, 18, 20, 0.20)' },
      { x: -320, y: -140, rx: 92, ry: 44, r: 0.22, c: 'rgba(20, 19, 18, 0.22)' },
      { x: 330, y: -120, rx: 88, ry: 38, r: -0.18, c: 'rgba(12, 16, 20, 0.20)' }
    ];
    for (const ap of ashPatches) {
      ctx.save();
      ctx.translate(ap.x, ap.y);
      ctx.rotate(ap.r);
      ctx.fillStyle = ap.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, ap.rx, ap.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 柔和石板风化微裂纹（双层冷暗蚀刻 + 细微高光，告别生硬纯黑折线）
    const drawCrack = (pts: Array<[number, number]>) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(8, 12, 16, 0.44)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(92, 112, 126, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + 1, y + 1.2) : ctx.lineTo(x + 1, y + 1.2)));
      ctx.stroke();
      ctx.restore();
    };
    drawCrack([[-390, -20], [-348, -14], [-318, 8]]);
    drawCrack([[142, 148], [176, 134], [206, 142]]);
    drawCrack([[-126, 188], [-96, 174], [-68, 182]]);
    drawCrack([[214, -84], [248, -72], [274, -76]]);
    // 四角坍塌碎石瓦砾堆
    const rubbleClusters = [
      { cx: -420, cy: -210, s: 1 },
      { cx: 418, cy: -185, s: 0.9 },
      { cx: -425, cy: 145, s: 1.05 },
      { cx: 422, cy: 235, s: 0.95 },
      { cx: -145, cy: -268, s: 0.75 },
      { cx: 295, cy: -275, s: 0.8 }
    ];
    for (const rc of rubbleClusters) {
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(rc.cx - 16 * rc.s, rc.cy - 6 * rc.s, 32 * rc.s, 14 * rc.s);
      ctx.fillStyle = '#33404b';
      ctx.fillRect(rc.cx - 14 * rc.s, rc.cy - 5 * rc.s, 14 * rc.s, 9 * rc.s);
      ctx.fillStyle = '#495866';
      ctx.fillRect(rc.cx - 12 * rc.s, rc.cy - 5 * rc.s, 10 * rc.s, 3 * rc.s);
      ctx.fillStyle = '#29333c';
      ctx.fillRect(rc.cx + 2 * rc.s, rc.cy - 3 * rc.s, 12 * rc.s, 9 * rc.s);
      ctx.fillStyle = '#586978';
      ctx.fillRect(rc.cx - 3 * rc.s, rc.cy - 10 * rc.s, 9 * rc.s, 7 * rc.s);
    }
    // 东西两侧真·幸存者斜刺拒马防线（交叉木桩 + 绑麻绳横梁，告别一排棕色小方块）
    for (const side of [-1, 1]) {
      for (const cy of [-62, 72]) {
        const bx = side * 428;
        ctx.fillStyle = 'rgba(6, 10, 14, 0.48)';
        ctx.beginPath();
        ctx.ellipse(bx, cy + 20, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // 纵横木梁
        ctx.strokeStyle = '#0c1015';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(bx, cy - 22);
        ctx.lineTo(bx, cy + 22);
        ctx.stroke();
        ctx.strokeStyle = '#523826';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, cy - 22);
        ctx.lineTo(bx, cy + 22);
        ctx.stroke();
        // 三根交叉斜尖木刺指向外侧
        for (const oy of [-14, 0, 14]) {
          ctx.strokeStyle = '#0c1015';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(bx - side * 12, cy + oy - 4);
          ctx.lineTo(bx + side * 16, cy + oy + 4);
          ctx.stroke();
          ctx.strokeStyle = '#6e4c34';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(bx - side * 12, cy + oy - 4);
          ctx.lineTo(bx + side * 14, cy + oy + 3.5);
          ctx.stroke();
          // 浅色削尖木刺端
          ctx.fillStyle = '#b59472';
          ctx.fillRect(bx + side * 12 - 1, cy + oy + 2, 3, 2.5);
        }
        // 麻绳交叉绑结
        ctx.fillStyle = '#a8906d';
        ctx.fillRect(bx - 2, cy - 16, 4, 3);
        ctx.fillRect(bx - 2, cy - 2, 4, 3);
        ctx.fillRect(bx - 2, cy + 12, 4, 3);
      }
    }
    // 枯黄/灰苔荒草与散落旧残页
    const tufts: Array<[number, number]> = [
      [-155, 82], [-345, -145], [148, 228], [345, -92], [-72, -165], [182, 42], [-290, 165], [220, 210]
    ];
    for (const [gx, gy] of tufts) {
      ctx.fillStyle = '#4f5438';
      ctx.fillRect(gx - 4, gy, 2, 5);
      ctx.fillRect(gx, gy - 2, 2, 7);
      ctx.fillRect(gx + 3, gy + 1, 2, 4);
      ctx.fillStyle = '#7d7850';
      ctx.fillRect(gx, gy - 2, 2, 2);
    }
    for (const [px, py, rot] of [[-125, -45, 0.3], [140, 118, -0.4], [-310, 88, 0.6], [70, 200, -0.2]]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-6, -4, 12, 9);
      ctx.fillStyle = '#c4b69c';
      ctx.fillRect(-5, -3, 10, 7);
      ctx.fillStyle = '#70624c';
      ctx.fillRect(-3, -1, 6, 1);
      ctx.fillRect(-3, 1, 4, 1);
      ctx.restore();
    }

    // 2. 立体石砌营地城墙、壁挂火把、干枯藤蔓与残破战旗
    camp.renderDetailedWalls(ctx, lobbyW, lobbyH, wallPal, nowSec, [0, 155, -145]);

    // 墙面自然垂落的干枯灰绿藤蔓（末日风蚀感）
    const drawIvy = (ix: number, iy: number, len: number) => {
      for (let k = 0; k < len; k++) {
        const lx = ix + Math.sin(k * 1.4 + ix) * 3;
        const ly = iy + k * 7;
        ctx.fillStyle = '#1f261f';
        ctx.fillRect(lx - 4, ly, 8, 6);
        ctx.fillStyle = k % 2 === 0 ? '#3a4233' : '#57573f';
        ctx.fillRect(lx - 3, ly, 6, 4);
        if (k % 3 === 0) {
          ctx.fillStyle = '#7a7052';
          ctx.fillRect(lx - 2, ly, 3, 2);
        }
      }
    };
    drawIvy(-370, -hh - 14, 5);
    drawIvy(-165, -hh - 16, 4);
    drawIvy(220, -hh - 16, 5);
    drawIvy(352, -hh - 14, 4);

    // 北墙褪色撕裂的暗绯旧战旗（优先 V4 精绘）
    for (const bx of [-110, 108]) {
      if (drawCampV4(ctx, 'camp_banner', bx, -hh + 22, 42)) continue;
      ctx.fillStyle = 'rgba(6, 10, 14, 0.45)';
      ctx.fillRect(bx - 12, -hh - 18, 26, 36);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(bx - 14, -hh - 22, 28, 34);
      ctx.fillStyle = '#5c412d';
      ctx.fillRect(bx - 16, -hh - 23, 32, 4);
      ctx.fillStyle = '#a88a54';
      ctx.fillRect(bx - 17, -hh - 23, 3, 4);
      ctx.fillRect(bx + 14, -hh - 23, 3, 4);
      ctx.fillStyle = '#3b1822';
      ctx.fillRect(bx - 12, -hh - 19, 24, 26);
      ctx.fillStyle = '#5e2432';
      ctx.fillRect(bx - 9, -hh - 17, 18, 20);
      // 暗金残缺星烬十字
      ctx.fillStyle = '#b89150';
      ctx.fillRect(bx - 2, -hh - 13, 4, 13);
      ctx.fillRect(bx - 6, -hh - 8, 12, 3.5);
      // 撕裂破损底角
      ctx.fillStyle = '#3b1822';
      ctx.fillRect(bx - 12, -hh + 7, 7, 8);
      ctx.fillRect(bx + 5, -hh + 7, 7, 6);
      ctx.fillStyle = '#1b242c';
      ctx.fillRect(bx - 2, -hh + 2, 5, 6);
    }

    // 墙角精雕营地设施（拱顶修道院经架 / 立体透视木桶堆 / 锻铁武器盾牌架 / 破损补给箱与麻袋）
    // 左上角：哥特尖拱修道院旧经架 (-415, -248)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-415, -230, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (drawCampV4(ctx, 'camp_bookshelf', -415, -222, 58)) {
      drawSteppedLightPool(ctx, -415, -264, 34 * flicker, '255, 198, 96', 0.16 * flicker, {
        steps: 3,
        softRimAlpha: 0.04
      });
    } else {
    const drawBookArch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(-444 + inset, -232);
      ctx.lineTo(-444 + inset, -270);
      ctx.quadraticCurveTo(-415, -294 + inset, -386 - inset, -270);
      ctx.lineTo(-386 - inset, -232);
      ctx.closePath();
    };
    ctx.fillStyle = '#0c1015';
    drawBookArch(-2);
    ctx.fill();
    ctx.fillStyle = '#3d2b20';
    drawBookArch(0);
    ctx.fill();
    ctx.strokeStyle = '#6e523d';
    ctx.lineWidth = 1.5;
    drawBookArch(1);
    ctx.stroke();
    ctx.fillStyle = '#1b1410';
    ctx.fillRect(-438, -268, 46, 12);
    ctx.fillRect(-438, -252, 46, 13);
    // 木隔板与倾斜歪倒古卷
    ctx.fillStyle = '#52392b';
    ctx.fillRect(-440, -255, 50, 3);
    ctx.fillRect(-440, -239, 50, 3);
    const bookCols = ['#5e2a34', '#3b4a59', '#3f5247', '#8c7250', '#4a3d4f', '#6b4e38'];
    for (let i = 0; i < 6; i++) {
      if (i === 2) continue;
      ctx.save();
      ctx.translate(-434 + i * 7.2, -256);
      if (i === 4) ctx.rotate(0.24);
      ctx.fillStyle = bookCols[i];
      ctx.fillRect(0, -10 - (i % 2) * 2, 5, 10 + (i % 2) * 2);
      ctx.fillStyle = 'rgba(230, 188, 106, 0.25)';
      ctx.fillRect(1, -9, 1.2, 8);
      ctx.restore();
      ctx.save();
      ctx.translate(-434 + i * 7.2, -240);
      if (i === 1) ctx.rotate(-0.2);
      ctx.fillStyle = bookCols[(i + 3) % 6];
      ctx.fillRect(0, -9 - ((i + 1) % 2) * 2, 5, 9 + ((i + 1) % 2) * 2);
      ctx.restore();
    }
    // 右角细蛛网 + 顶檐滴蜡微火 + 地上摊开残书
    ctx.strokeStyle = 'rgba(214, 207, 194, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-396, -267);
    ctx.lineTo(-389, -260);
    ctx.moveTo(-392, -267);
    ctx.lineTo(-389, -264);
    ctx.stroke();
    ctx.fillStyle = '#d9cfbc';
    ctx.fillRect(-434, -281, 4, 6);
    camp.renderPixelFlame(ctx, -432, -285, 0.34, nowSec, 3.2, 'fire');
    ctx.fillStyle = '#c4b69c';
    ctx.fillRect(-409, -230, 14, 5);
    ctx.fillStyle = '#70624c';
    ctx.fillRect(-402, -230, 1.5, 5);
    }

    // 右上角：立体透视铁箍酒桶堆 + 地面黄铜提灯 (408, -242)
    const barrelShadow = () => {
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(408, -220, 36, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    barrelShadow();
    if (drawCampV4(ctx, 'camp_barrels', 406, -214, 78)) {
      drawSteppedLightPool(ctx, 424, -248, 38 * flicker, '235, 190, 96', 0.24 * flicker, {
        steps: 3,
        softRimAlpha: 0.06
      });
    } else {
    const drawBarrel = (bx: number, by: number, scale = 1) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(2, 13, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#4f3524';
      ctx.beginPath();
      ctx.roundRect(-9.5, -9, 19, 20, 5);
      ctx.fill();
      // 竖木板明暗条纹
      ctx.fillStyle = '#6e4c34';
      ctx.fillRect(-7, -8, 4, 18);
      ctx.fillStyle = '#3b271a';
      ctx.fillRect(3, -8, 4, 18);
      // 顶盖椭圆木面
      ctx.fillStyle = '#7d5a3f';
      ctx.beginPath();
      ctx.ellipse(0, -9, 9.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b271a';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 上下锻铁箍圈与铆钉
      ctx.fillStyle = '#39424a';
      ctx.fillRect(-10, -4, 20, 2.8);
      ctx.fillRect(-10, 5, 20, 2.8);
      ctx.fillStyle = '#8c7250';
      ctx.fillRect(-6, -3.5, 2, 1.8);
      ctx.fillRect(4, 5.5, 2, 1.8);
      ctx.restore();
    };
    drawBarrel(394, -238, 0.96);
    drawBarrel(421, -234, 1.02);
    drawBarrel(407, -258, 0.92);
    // 桶旁地面小黄铜风灯（离散阶梯受光池）
    drawSteppedLightPool(ctx, 382, -222, 30 * flicker, '230, 188, 106', 0.24 * flicker, {
      steps: 3,
      softRimAlpha: 0.06
    });
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(378, -227, 8, 10);
    ctx.fillStyle = '#8c7250';
    ctx.fillRect(379, -226, 6, 2);
    ctx.fillRect(379, -219, 6, 2);
    ctx.fillStyle = '#e8c474';
    ctx.fillRect(380, -224, 4, 5);
    }

    // 右下角：A 字锻铁武器架 + 锈重剑 / 长柄缚布矛 / 暗绯残十字鸢形盾 (404, 162)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(404, 174, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!drawCampV4(ctx, 'camp_weapon_rack', 404, 182, 66)) {
    // 锻铁 A 字横架
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(382, 172);
    ctx.lineTo(388, 138);
    ctx.moveTo(426, 172);
    ctx.lineTo(420, 138);
    ctx.moveTo(380, 158);
    ctx.lineTo(428, 158);
    ctx.stroke();
    ctx.strokeStyle = '#4e5861';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(382, 172);
    ctx.lineTo(388, 138);
    ctx.moveTo(426, 172);
    ctx.lineTo(420, 138);
    ctx.moveTo(380, 158);
    ctx.lineTo(428, 158);
    ctx.stroke();
    // 斜靠锈重剑
    ctx.save();
    ctx.translate(392, 154);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-2.5, -18, 5, 32);
    ctx.fillStyle = '#9aa8b3';
    ctx.fillRect(-1.5, -17, 3, 24);
    ctx.fillStyle = '#c7a258';
    ctx.fillRect(-5, 6, 10, 2.5);
    ctx.fillStyle = '#4f3524';
    ctx.fillRect(-1.5, 8.5, 3, 6);
    ctx.restore();
    // 斜靠长柄铁矛（绑暗绯布条）
    ctx.save();
    ctx.translate(403, 152);
    ctx.rotate(0.14);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-1.8, -20, 3.6, 38);
    ctx.fillStyle = '#6e4c34';
    ctx.fillRect(-1, -13, 2, 30);
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(3, -13);
    ctx.lineTo(-3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8c3242';
    ctx.fillRect(-2, -13, 4, 2.5);
    ctx.restore();
    // 裂纹铁包边鸢形盾（绘暗绯残十字）
    ctx.save();
    ctx.translate(418, 158);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9, -8);
    ctx.lineTo(7, 4);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fillStyle = '#0c1015';
    ctx.fill();
    ctx.fillStyle = '#36414a';
    ctx.scale(0.84, 0.86);
    ctx.fill();
    ctx.strokeStyle = '#9e8254';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7d2836';
    ctx.fillRect(-1.8, -7, 3.6, 15);
    ctx.fillRect(-6, -2, 12, 3);
    ctx.restore();
    }

    // 左下角：斜木筋破损补给箱与束口灰褐麻袋 (-405, 225)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-408, 238, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!drawCampV4(ctx, 'camp_supply', -408, 244, 74)) {
    // 立体补给箱（顶面透视 + 斜木筋交叉）
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-432, 206, 36, 32);
    ctx.fillStyle = '#402b1e';
    ctx.fillRect(-430, 217, 32, 19);
    ctx.fillStyle = '#63432d';
    ctx.fillRect(-430, 208, 32, 10);
    ctx.strokeStyle = '#8a684a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-428, 219);
    ctx.lineTo(-400, 234);
    ctx.moveTo(-400, 219);
    ctx.lineTo(-428, 234);
    ctx.stroke();
    ctx.strokeStyle = '#7d623b';
    ctx.strokeRect(-429, 209, 30, 26);
    // 鼓囊囊的束口旧麻袋
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(-384, 227, 13.5, 11.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e6050';
    ctx.beginPath();
    ctx.ellipse(-384, 228, 12, 10, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9e8e78';
    ctx.beginPath();
    ctx.ellipse(-386, 225, 9, 6.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d3a2c';
    ctx.fillRect(-388, 216, 8, 2.5);
    ctx.fillStyle = '#7d6a54';
    ctx.fillRect(-389, 212, 10, 4);
    }

    // 3. 残破烧焦的暗绯旧长幡步道（彻底告别崭新皇家红地毯，边缘撕裂并沾满灰烬斑痕）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-78, -244);
    ctx.lineTo(78, -244);
    ctx.lineTo(82, -180);
    ctx.lineTo(72, -110);
    ctx.lineTo(84, -30);
    ctx.lineTo(75, 42);
    ctx.lineTo(70, 86);
    ctx.lineTo(48, 78);
    ctx.lineTo(26, 90);
    ctx.lineTo(-4, 79);
    ctx.lineTo(-34, 92);
    ctx.lineTo(-56, 76);
    ctx.lineTo(-78, 86);
    ctx.lineTo(-73, 20);
    ctx.lineTo(-82, -55);
    ctx.lineTo(-74, -145);
    ctx.closePath();
    ctx.fillStyle = '#331720';
    ctx.fill();
    ctx.strokeStyle = '#7d623b';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 内层磨损暗纹布面与残存古铜菱纹
    ctx.clip();
    ctx.fillStyle = '#471e29';
    ctx.fillRect(-68, -238, 136, 326);
    // 织金双边暗纹与柔和磨损落灰（移除原先突兀的纯黑大椭圆块）
    ctx.strokeStyle = 'rgba(199, 162, 88, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-58, -238, 116, 326);
    ctx.strokeStyle = 'rgba(184, 145, 80, 0.22)';
    ctx.lineWidth = 1.6;
    for (let ry = -195; ry <= 45; ry += 60) {
      ctx.beginPath();
      ctx.moveTo(0, ry - 20);
      ctx.lineTo(32, ry);
      ctx.lineTo(0, ry + 20);
      ctx.lineTo(-32, ry);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = 'rgba(199, 162, 88, 0.12)';
      ctx.beginPath();
      ctx.arc(0, ry, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // 细微柔和落灰梯度（自然融入冷灰石砖）
    const wearSpots: Array<[number, number, number]> = [
      [-36, -98, 24],
      [34, 12, 26],
      [8, -158, 22]
    ];
    for (const [wx, wy, wr] of wearSpots) {
      const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, wr);
      wg.addColorStop(0, 'rgba(12, 16, 22, 0.28)');
      wg.addColorStop(1, 'rgba(12, 16, 22, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // 步道两侧细高锻铁三爪风烛台（滴蜡白梗 + 暖琥珀微光）
    for (const [lx, ly] of [[-102, -160], [102, -156], [-98, -26], [104, -34]]) {
      drawSteppedLightPool(ctx, lx, ly - 10, 40 * flicker, '235, 180, 96', 0.24 * flicker, {
        steps: 3,
        softRimAlpha: 0.06
      });
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 8, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#39424a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly + 7);
      ctx.lineTo(lx, ly + 3);
      ctx.lineTo(lx + 5, ly + 7);
      ctx.moveTo(lx, ly + 4);
      ctx.lineTo(lx, ly - 7);
      ctx.stroke();
      ctx.fillStyle = '#9e8254';
      ctx.fillRect(lx - 4, ly - 8, 8, 2);
      ctx.fillStyle = '#ece2cd';
      ctx.fillRect(lx - 2, ly - 14, 4, 6);
      camp.renderPixelFlame(ctx, lx, ly - 17, 0.28, nowSec, lx * 0.1 + ly * 0.05, 'fire');
    }

    // 4. 北侧地牢传送门（哥特尖拱门廊 + 虚空星涡）
    drawContactShadow(ctx, 0, -214, 66, 20, 0.54);
    if (drawCampV4(ctx, 'camp_portal', 0, -206, 118)) {
      // 门洞深空星涡 + 门前石阶溢光（替代生硬旋转圆圈）
      drawEtherealPortalVortex(ctx, 0, -258, 25, 32, '104, 212, 222', '230, 188, 106', nowSec, {
        groundSpillOffsetY: 48,
        groundSpillRadius: 76,
        moteCount: 9
      });
      drawWorldLabel(ctx, '地牢传送门（走入开战）', 0, -352, '#f0cb78', 11.5);
    } else {
    // 门前弧形半圆双层符文石阶
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, -214, 68, 22, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(0, -222, 64, 20, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#2d3842';
    ctx.beginPath();
    ctx.ellipse(0, -222, 60, 17, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#5c6b78';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -222, 58, 15.5, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.fillStyle = '#3b4854';
    ctx.beginPath();
    ctx.ellipse(0, -222, 46, 11.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#a88a54';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -222, 43, 9.5, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // 哥特尖拱石门外轮廓（厚重立体石框）
    const drawGothicArch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(-62 + inset, -220);
      ctx.lineTo(-62 + inset, -256);
      ctx.quadraticCurveTo(-56 + inset, -296 + inset * 0.6, 0, -312 + inset * 0.85);
      ctx.quadraticCurveTo(56 - inset, -296 + inset * 0.6, 62 - inset, -256);
      ctx.lineTo(62 - inset, -220);
      ctx.closePath();
    };
    ctx.fillStyle = '#0a0e13';
    drawGothicArch(-3);
    ctx.fill();
    ctx.fillStyle = '#37444f';
    drawGothicArch(0);
    ctx.fill();
    ctx.strokeStyle = '#6e5a44';
    ctx.lineWidth = 2;
    drawGothicArch(1);
    ctx.stroke();

    // 放射状拱券楔石（voussoirs）
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const ang = Math.PI + t * Math.PI;
      const rx = Math.cos(ang) * 46;
      const ry = -256 + Math.sin(ang) * 40 - Math.sin(t * Math.PI) * 8;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#495866' : '#3a4752';
      ctx.strokeStyle = '#141a20';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-7, -6, 14, 12);
      ctx.strokeRect(-7, -6, 14, 12);
      ctx.fillStyle = 'rgba(230, 188, 106, 0.25)';
      ctx.fillRect(-5, -5, 10, 2);
      ctx.restore();
    }

    // 尖拱内门洞（深邃星空虚空）
    ctx.fillStyle = '#070a0f';
    drawGothicArch(17);
    ctx.fill();
    ctx.strokeStyle = '#a88a54';
    ctx.lineWidth = 1.8;
    drawGothicArch(17);
    ctx.stroke();

    // 门洞内部柔光星涡 + 浮升幽光粒子
    ctx.save();
    drawGothicArch(18);
    ctx.clip();
    drawEtherealPortalVortex(ctx, 0, -254, 28, 36, '104, 212, 222', '230, 188, 106', nowSec, {
      moteCount: 8
    });
    for (let i = 0; i < 6; i++) {
      const py = -224 - ((nowSec * 18 + i * 14) % 72);
      const px = Math.sin(nowSec * 2.2 + i * 1.7) * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(143, 230, 232, 0.7)' : 'rgba(230, 188, 106, 0.65)';
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    ctx.restore();

    // 两侧雕槽石柱 + 柱头柱础 + 垂挂小铁链
    for (const side of [-1, 1]) {
      const px = side * 52;
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(px - 10, -270, 20, 52);
      ctx.fillStyle = '#33404b';
      ctx.fillRect(px - 8, -266, 16, 44);
      ctx.fillStyle = '#586a78';
      ctx.fillRect(px - 6, -266, 4, 44);
      ctx.fillStyle = '#141a20';
      ctx.fillRect(px + 1, -266, 2, 44);
      // 柱头与柱础（古铜包环）
      ctx.fillStyle = '#8c7250';
      ctx.fillRect(px - 11, -270, 22, 5);
      ctx.fillRect(px - 11, -222, 22, 5);
      ctx.fillStyle = '#c7a258';
      ctx.fillRect(px - 10, -269, 20, 1.5);
      // 柱顶铸铁火碗与魂火
      ctx.fillStyle = '#1c242b';
      ctx.beginPath();
      ctx.arc(px, -272, 7, 0, Math.PI);
      ctx.fill();
      camp.renderPixelFlame(ctx, px, -276, 0.5, nowSec, side < 0 ? 1.1 : 2.7, 'soul');
    }

    // 拱顶尖塔楔石徽记（菱形古铜印 + 冰青核心）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(0, -320);
    ctx.lineTo(11, -307);
    ctx.lineTo(0, -294);
    ctx.lineTo(-11, -307);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8c7250';
    ctx.beginPath();
    ctx.moveTo(0, -317);
    ctx.lineTo(8.5, -307);
    ctx.lineTo(0, -297);
    ctx.lineTo(-8.5, -307);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(0, -312);
    ctx.lineTo(4, -307);
    ctx.lineTo(0, -302);
    ctx.lineTo(-4, -307);
    ctx.closePath();
    ctx.fill();

    ctx.font = '900 12px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#e6bc6a';
    ctx.textAlign = 'center';
    ctx.fillText('地牢传送门（走入开战）', 0, -326);
    }

    // 5. 若存在未完成战局，显示青铜日晷时空回溯裂隙（12刻度 + 双指针 + 微光）
    if (camp.hasSavedRun()) {
      const rx = 155;
      const ry = -238;
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 10, 38, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      if (drawCampV4(ctx, 'camp_sundial', rx, ry + 32, 78)) {
        drawSteppedLightPool(ctx, rx, ry - 4, 34 * flicker, '143, 230, 232', 0.16 * flicker, {
          steps: 3,
          softRimAlpha: 0.04
        });
      } else {
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.arc(rx, ry, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#20303a';
      ctx.beginPath();
      ctx.arc(rx, ry, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9e8254';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 29, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.strokeStyle = i % 3 === 0 ? '#e6bc6a' : 'rgba(143, 230, 232, 0.45)';
        ctx.lineWidth = i % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(a) * 23, ry + Math.sin(a) * 23);
        ctx.lineTo(rx + Math.cos(a) * 28, ry + Math.sin(a) * 28);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5f9e95';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 18, -nowSec * 2.2, -nowSec * 2.2 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#e6bc6a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(-nowSec * 1.4) * 12, ry + Math.sin(-nowSec * 1.4) * 12);
      ctx.stroke();
      ctx.fillStyle = '#ece5d8';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
      }
      drawWorldLabel(ctx, '继续上次冒险', rx, -281, '#9be0d4', 11);
    }

    // 5b. 北墙左侧 (-145, -238)：R3「裂隙之门」（与右侧时空回溯对称）
    {
      const lx = -145;
      const ly = -238;
      const unlocked = Boolean(camp.metaSave.act1Cleared);
      ctx.save();
      // 门前投影
      ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 12, 36, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // 像素感石拱底座与拱框
      ctx.fillStyle = unlocked ? '#1b1329' : '#121318';
      ctx.beginPath();
      ctx.arc(lx, ly, 33, Math.PI, 0);
      ctx.lineTo(lx + 33, ly + 16);
      ctx.lineTo(lx - 33, ly + 16);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = unlocked ? '#b584ff' : '#4a4858';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lx, ly, 31, Math.PI, 0);
      ctx.lineTo(lx + 31, ly + 15);
      ctx.lineTo(lx - 31, ly + 15);
      ctx.closePath();
      ctx.stroke();

      // 外环暗金纹边
      ctx.strokeStyle = unlocked ? 'rgba(230, 198, 124, 0.78)' : 'rgba(110, 104, 126, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, Math.PI, 0);
      ctx.stroke();

      if (unlocked) {
        // 已解锁：深渊紫金星辉微旋光幕 + 漂浮星尘
        drawSteppedLightPool(ctx, lx, ly - 2, 36 * flicker, '190, 118, 255', 0.2 * flicker, {
          steps: 3,
          softRimAlpha: 0.05
        });
        drawEtherealPortalVortex(ctx, lx, ly - 1, 22, 24, '182, 110, 255', '238, 198, 112', nowSec, {
          groundSpillOffsetY: 16,
          groundSpillRadius: 24,
          moteCount: 6
        });
        // 确定性漂浮星尘粒子（零 Math.random）
        for (let i = 0; i < 6; i++) {
          const phase = nowSec * 1.6 + i * 1.05;
          const px = lx + Math.cos(phase * 1.1 + i) * (15 + (i % 3) * 5);
          const py = ly + 6 - ((nowSec * 14 + i * 7) % 34);
          const alpha = 0.45 + 0.45 * Math.sin(phase * 2.1);
          ctx.fillStyle = i % 2 === 0 ? `rgba(244, 212, 134, ${alpha.toFixed(2)})` : `rgba(214, 162, 255, ${alpha.toFixed(2)})`;
          ctx.fillRect(Math.round(px), Math.round(py), 2.5, 2.5);
        }
      } else {
        // 未解锁：暗沉内腔 + 黯淡锁印徽记
        ctx.fillStyle = '#0a0b10';
        ctx.beginPath();
        ctx.arc(lx, ly, 23, Math.PI, 0);
        ctx.lineTo(lx + 23, ly + 13);
        ctx.lineTo(lx - 23, ly + 13);
        ctx.closePath();
        ctx.fill();
        // 交叉封印纹
        ctx.strokeStyle = 'rgba(130, 118, 156, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx - 14, ly - 10);
        ctx.lineTo(lx + 14, ly + 10);
        ctx.moveTo(lx + 14, ly - 10);
        ctx.lineTo(lx - 14, ly + 10);
        ctx.stroke();
        // 居中锁印
        ctx.strokeStyle = '#7e7496';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lx, ly - 4, 5, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = '#5c5472';
        ctx.fillRect(lx - 7, ly - 4, 14, 11);
        ctx.fillStyle = '#181520';
        ctx.fillRect(lx - 1.5, ly - 1, 3, 5);
      }
      ctx.restore();
      drawWorldLabel(ctx, unlocked ? '裂隙之门 · 第4层' : '裂隙之门 (封印)', lx, -281, unlocked ? '#d8a6ff' : '#8d84a6', 11);
    }

    // 6. 左上角：胡桃木弧形腿抄经存档桌 (-250, -200) — 读经架 / 古铜烛台 / 绕金环存档晶石
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-250, -176, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    const crystalBob = Math.sin(nowSec * 3.8) * 2.5;
    if (drawCampV4(ctx, 'camp_desk', -250, -160, 94)) {
      drawSteppedLightPool(ctx, -230, -214 + crystalBob, 26 * flicker, '143, 230, 232', 0.16 * flicker, {
        steps: 3,
        softRimAlpha: 0.04
      });
      ctx.fillStyle = 'rgba(143, 230, 232, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-228, -226 + crystalBob);
      ctx.lineTo(-222, -218 + crystalBob);
      ctx.lineTo(-228, -210 + crystalBob);
      ctx.lineTo(-234, -218 + crystalBob);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 12px "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#d6cfc2';
      drawWorldLabel(ctx, '冒险日志与存档', -250, -260, '#ecdcb8', 11);
    } else {
    // 旧圆木凳
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(-250, -167, 11, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#63432d';
    ctx.beginPath();
    ctx.ellipse(-250, -169, 9.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 桌腿支撑（有透视镂空，告别整块死板矩形）
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-284, -196, 10, 20);
    ctx.fillRect(-226, -196, 10, 20);
    ctx.fillStyle = '#402a1d';
    ctx.fillRect(-282, -195, 6, 17);
    ctx.fillRect(-224, -195, 6, 17);
    ctx.fillRect(-276, -184, 52, 3);
    // 桌面主体（圆角倒边透视木板）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.roundRect(-290, -222, 80, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#66432e';
    ctx.beginPath();
    ctx.roundRect(-288, -220, 76, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#8a6244';
    ctx.fillRect(-285, -220, 70, 3);
    // 暗青斜垂桌旗（古铜流苏）
    ctx.fillStyle = '#1b3d45';
    ctx.fillRect(-261, -219, 22, 30);
    ctx.fillStyle = '#275963';
    ctx.fillRect(-259, -219, 18, 24);
    ctx.fillStyle = '#c7a258';
    ctx.fillRect(-261, -191, 22, 2);
    // 斜木读经架 + 翻开羊皮经卷 + 羽毛笔墨水瓶
    ctx.save();
    ctx.translate(-270, -208);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-11, -9, 22, 17);
    ctx.fillStyle = '#d9cfbc';
    ctx.fillRect(-10, -8, 20, 15);
    ctx.fillStyle = '#a39682';
    ctx.fillRect(-1, -8, 2, 15);
    ctx.fillStyle = '#9e2a3b';
    ctx.fillRect(-1, 5, 2, 5);
    ctx.fillStyle = '#4a3122';
    ctx.fillRect(-8, -5, 5, 1.5);
    ctx.fillRect(-8, -2, 4, 1.5);
    ctx.fillRect(3, -5, 5, 1.5);
    ctx.restore();
    ctx.fillStyle = '#1c242b';
    ctx.fillRect(-255, -207, 5, 6);
    ctx.fillStyle = '#ece5d8';
    ctx.fillRect(-253, -216, 2, 9);
    // 桌边小蜡台
    ctx.fillStyle = '#ece2cd';
    ctx.fillRect(-282, -225, 3, 5);
    camp.renderPixelFlame(ctx, -280.5, -227, 0.28, nowSec, 2.1, 'fire');
    // 浮空冰青棱面存档水晶（外绕细金环）
    ctx.fillStyle = 'rgba(143, 230, 232, 0.2)';
    ctx.beginPath();
    ctx.arc(-230, -208 + crystalBob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 162, 88, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-230, -208 + crystalBob, 12, 4.5, nowSec * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(-230, -220 + crystalBob);
    ctx.lineTo(-222, -208 + crystalBob);
    ctx.lineTo(-230, -196 + crystalBob);
    ctx.lineTo(-238, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f9ea8';
    ctx.beginPath();
    ctx.moveTo(-230, -218 + crystalBob);
    ctx.lineTo(-224, -208 + crystalBob);
    ctx.lineTo(-230, -198 + crystalBob);
    ctx.lineTo(-236, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(-230, -216 + crystalBob);
    ctx.lineTo(-226, -208 + crystalBob);
    ctx.lineTo(-230, -206 + crystalBob);
    ctx.lineTo(-234, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(-232, -213 + crystalBob, 2.5, 4);
    ctx.font = '700 12px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#d6cfc2';
    ctx.fillText('冒险日志与存档', -250, -236);
    }

    // 7. 右上角：真正的八角三层切角星烬祭坛 (255, -190) + 符文星碑 + 双环古铜星仪
    const ax = 255;
    const ay = -190;
    const shardBob = Math.sin(nowSec * 3.4) * 3.2;
    const coreY = ay - 14 + shardBob;
    drawSteppedLightPool(ctx, ax, ay, 76 * flicker, '214, 174, 98', 0.22 * flicker, {
      steps: 3,
      softRimAlpha: 0.06,
      squashY: 0.86
    });
    if (drawCampV4(ctx, 'camp_altar', ax, ay + 34, 98)) {
      ctx.strokeStyle = 'rgba(230, 188, 106, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(ax, coreY - 8, 19, 6.5, nowSec * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#8fe6e8';
      ctx.beginPath();
      ctx.moveTo(ax, coreY - 21);
      ctx.lineTo(ax + 7, coreY - 8);
      ctx.lineTo(ax, coreY + 5);
      ctx.lineTo(ax - 7, coreY - 8);
      ctx.closePath();
      ctx.fill();
      ctx.font = '700 12px "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#e6c67c';
      drawWorldLabel(ctx, `星烬祭坛 · 魂晶 ${camp.metaSave.shards}`, ax, ay - 62, '#f0cb78', 11);
    } else {
    const drawOctagon = (cx: number, cy: number, r: number, flatY = 0.82) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * flatY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // 地面放射星阵与 8 枚刻纹石碑节点
    ctx.strokeStyle = 'rgba(184, 145, 80, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ax, ay, 54, 44, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + nowSec * 0.12;
      const sx = ax + Math.cos(a) * 52;
      const sy = ay + Math.sin(a) * 42;
      ctx.fillStyle = i % 2 === 0 ? '#c7a258' : '#6fb8c2';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // 三层八角切角石台 + 阴影
    ctx.fillStyle = 'rgba(6, 10, 14, 0.52)';
    drawOctagon(ax, ay + 6, 46);
    ctx.fill();
    ctx.fillStyle = '#0c1015';
    drawOctagon(ax, ay, 44);
    ctx.fill();
    ctx.fillStyle = '#2d3740';
    drawOctagon(ax, ay - 2, 41);
    ctx.fill();
    ctx.strokeStyle = '#5c6b78';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#3b4854';
    drawOctagon(ax, ay - 5, 32);
    ctx.fill();
    ctx.strokeStyle = '#8c7250';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#182129';
    drawOctagon(ax, ay - 8, 22);
    ctx.fill();
    ctx.strokeStyle = '#c7a258';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 四角细铁烛台与跳跃火苗
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const cx = ax + Math.cos(a) * 38;
      const cy = ay - 4 + Math.sin(a) * 30;
      ctx.fillStyle = '#ece5d8';
      ctx.fillRect(cx - 2, cy - 5, 4, 7);
      camp.renderPixelFlame(ctx, cx, cy - 8, 0.24, nowSec, i * 1.4, 'fire');
    }

    // 浮空双环斜向古铜星仪 + 棱面晶簇核心
    ctx.strokeStyle = 'rgba(230, 188, 106, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(ax, coreY, 22, 7.5, nowSec * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(143, 230, 232, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ax, coreY, 19, 6.5, -nowSec * 1.1 + 1.1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 17);
    ctx.lineTo(ax + 10, coreY);
    ctx.lineTo(ax, coreY + 17);
    ctx.lineTo(ax - 10, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f7f87';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 14);
    ctx.lineTo(ax + 7.5, coreY);
    ctx.lineTo(ax, coreY + 14);
    ctx.lineTo(ax - 7.5, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 12);
    ctx.lineTo(ax + 4.5, coreY);
    ctx.lineTo(ax, coreY + 2);
    ctx.lineTo(ax - 4.5, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(ax - 1.5, coreY - 8, 3, 5);
    ctx.fillStyle = '#e6c67c';
    ctx.fillText(`星烬祭坛 (魂晶 ${camp.metaSave.shards})`, ax, ay - 46);
    }

    // 8. 左侧：末日石砌大营火 (-245, -15) — 扁圆灰石灶 + 交叉焦柴 + 摇曳多层火舌 + 铁三角炖锅
    const campX = -245;
    const campY = -15;
    drawSteppedLightPool(ctx, campX, campY, 192 * flicker, '228, 138, 56', 0.34 * flicker, {
      steps: 4,
      softRimAlpha: 0.09,
      squashY: 0.84
    });

    const sw1 = Math.sin(nowSec * 9.5) * 3.5;
    const sw2 = Math.cos(nowSec * 12.2 + 1.1) * 2.5;
    const drawTongue = (ox: number, oy: number, w: number, h: number, sway: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(campX + ox - w, campY + oy);
      ctx.quadraticCurveTo(campX + ox - w * 0.9, campY + oy - h * 0.55, campX + ox + sway, campY + oy - h);
      ctx.quadraticCurveTo(campX + ox + w * 0.9, campY + oy - h * 0.55, campX + ox + w, campY + oy);
      ctx.closePath();
      ctx.fill();
    };

    if (drawCampV4(ctx, 'camp_campfire', campX, campY + 34, 88)) {
      drawTongue(0, 2, 10, 22 + Math.sin(nowSec * 11) * 3, sw1 * 0.8, '#b84218');
      drawTongue(0, 2, 6.5, 16 + Math.cos(nowSec * 14) * 2.5, sw2 * 0.6, '#e89835');
      drawTongue(0, 2, 3.5, 9 + Math.sin(nowSec * 16) * 1.5, sw1 * 0.4, '#f7dea0');
      for (let k = 0; k < 2; k++) {
        const sp = (nowSec * 0.75 + k * 0.5) % 1;
        ctx.save();
        ctx.globalAlpha = (1 - sp) * 0.34;
        ctx.fillStyle = '#d9d6cf';
        ctx.beginPath();
        ctx.arc(campX + Math.sin(nowSec * 2.5 + k * 2) * 3.5, campY - 22 - sp * 18, 2.2 + sp * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
    // 一旁斜叠的劈柴堆（带浅木年轮断面）
    for (const [lx, ly, ang] of [[-294, -18, -0.35], [-288, -10, 0.12], [-290, -15, -0.08]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-10, -4, 20, 8);
      ctx.fillStyle = '#4d3324';
      ctx.fillRect(-9, -3, 18, 6);
      ctx.fillStyle = '#704c36';
      ctx.fillRect(-9, -3, 16, 2.5);
      ctx.fillStyle = '#c49d74';
      ctx.beginPath();
      ctx.ellipse(8, 0, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 圆形炭灰焦坑阴影
    ctx.fillStyle = 'rgba(6, 9, 13, 0.65)';
    ctx.beginPath();
    ctx.ellipse(campX, campY + 3, 33, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // 深色灰烬底坑
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(campX, campY + 1, 25, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241c1a';
    ctx.beginPath();
    ctx.ellipse(campX, campY, 19, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 9 块自然扁平椭圆灰石（高低错落围成真实石灶，彻底告别正方块积木！）
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI * 2) / 9 + 0.15;
      const sx = campX + Math.cos(a) * 25;
      const sy = campY + Math.sin(a) * 18;
      const rw = 8.5 + (i % 3) * 1.4;
      const rh = 6 + (i % 2) * 1.2;
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1.5, rw + 1.5, rh + 1.5, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#4d565e' : '#3d454d';
      ctx.beginPath();
      ctx.ellipse(sx, sy, rw, rh, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(195, 200, 195, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sx - 1.5, sy - 1.8, rw * 0.55, rh * 0.42, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 炭火余烬红光底垫
    ctx.fillStyle = `rgba(215, 76, 22, ${0.42 + Math.sin(nowSec * 6) * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(campX, campY + 1, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 根斜向交叉焦炭枯柴 + 发红碳尖
    const logs: Array<[number, number, number]> = [
      [-1.5, 2, -0.58],
      [1.5, 2, 0.62],
      [0, -1, 0.14],
      [-1, -2, -2.75]
    ];
    for (const [ox, oy, ang] of logs) {
      ctx.save();
      ctx.translate(campX + ox, campY + oy);
      ctx.rotate(ang);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-15, -3.5, 30, 7);
      ctx.fillStyle = '#33221a';
      ctx.fillRect(-14, -2.5, 28, 5);
      ctx.fillStyle = '#573a29';
      ctx.fillRect(-13, -2.5, 19, 2);
      ctx.fillStyle = '#c74c20';
      ctx.fillRect(6, -1.5, 5, 3);
      ctx.restore();
    }

    // 柔和摇曳多层火舌（暗橙外焰 -> 琥珀中焰 -> 暖白金芯）
    drawTongue(0, 1, 13, 28 + Math.sin(nowSec * 11) * 3, sw1, '#b84218');
    drawTongue(-6, 2, 7, 17 + Math.cos(nowSec * 10) * 2.5, sw2 * 0.8, '#d46822');
    drawTongue(7, 2, 6.5, 15 + Math.sin(nowSec * 13) * 2, -sw2 * 0.7, '#d46822');
    drawTongue(0, 1, 8.5, 21 + Math.cos(nowSec * 14) * 2.5, sw2 * 0.7, '#e89835');
    drawTongue(0, 1, 4.5, 12 + Math.sin(nowSec * 16) * 1.5, sw1 * 0.4, '#f7dea0');

    // 右上方铁三角架 + 挂钩铁链 + 深灰圆肚铸铁炖锅（不挡火芯！）
    const potX = campX + 34;
    const potY = campY - 6;
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(potX - 16, potY + 18);
    ctx.lineTo(potX, potY - 18);
    ctx.lineTo(potX + 16, potY + 18);
    ctx.stroke();
    ctx.strokeStyle = '#4e5861';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(potX - 16, potY + 18);
    ctx.lineTo(potX, potY - 18);
    ctx.lineTo(potX + 16, potY + 18);
    ctx.stroke();
    // 垂挂细链
    ctx.strokeStyle = '#737d85';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(potX, potY - 17);
    ctx.lineTo(potX, potY - 4);
    ctx.stroke();
    // 铸铁圆肚锅与微温炖汤
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.arc(potX, potY + 3, 10.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#262d33';
    ctx.beginPath();
    ctx.arc(potX, potY + 3, 8.8, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#404b54';
    ctx.beginPath();
    ctx.ellipse(potX, potY + 3, 9.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b57435';
    ctx.beginPath();
    ctx.ellipse(potX, potY + 3, 6.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // 柔和飘散白蒸汽
    for (let k = 0; k < 2; k++) {
      const sp = (nowSec * 0.75 + k * 0.5) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - sp) * 0.35;
      ctx.fillStyle = '#d9d6cf';
      ctx.beginPath();
        ctx.arc(potX + Math.sin(nowSec * 2.5 + k * 2) * 3.5, potY - 2 - sp * 18, 2.2 + sp * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    const heroSeats: Array<{ config: HeroConfig; x: number; y: number; name: string }> = [
      { config: HERO_CONFIGS[0], x: -335, y: -85, name: '艾伦 · 守夜人' },
      { config: HERO_CONFIGS[1], x: -335, y: 45, name: '琳 · 斥候' },
      { config: HERO_CONFIGS[2], x: -245, y: 115, name: '索菲亚 · 抄经僧' }
    ];
    for (const seat of heroSeats) {
      // 英雄脚下的复古圆木墩坐垫（带年轮木心）
      ctx.fillStyle = '#110c1e';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 18, 17, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#522c1f';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 17, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c28b63';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 15, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5036';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 15, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const isActive = camp.selectedHeroId === seat.config.id;
      if (isActive) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(seat.x, seat.y + 17, 21, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        drawWorldLabel(ctx, `${seat.name}（出战中）`, seat.x, seat.y - 30, '#ffe066', 10.5);
      } else {
        camp.renderHeroEntity(ctx, {
          hero: seat.config,
          x: seat.x,
          y: seat.y,
          vx: 0,
          vy: 0,
          facing: 1,
          aimAngle: 0.25,
          isAiming: false,
          recoil: 0,
          swingSign: 1,
          muzzleFlash: 0,
          muzzleAngle: 0,
          animTimer: 0,
          hitFlash: false,
          scale: 2.35,
          nowSec
        });
        drawWorldLabel(ctx, seat.name, seat.x, seat.y - 46, '#d9e0ea', 10.5);
      }
    }

    // 9. 左下：编织圆竹篮暖心猫窝 (-210, 210)
    renderCatNestProp(ctx, -210, 212);
    const idleCatVariant: CatVariant =
      camp.selectedCatVariant === 'classic_tabby' ? 'orange_tabby' : 'classic_tabby';
    camp.renderCatEntity(ctx, {
      x: -210,
      y: 205,
      vx: 0,
      vy: 0,
      facing: 1,
      variant: idleCatVariant,
      animTimer: nowSec * 1.4,
      scale: 2.0,
      nowSec,
      blinkPhase: 2.1
    });
    drawWorldLabel(ctx, '猫窝 · 切换伙伴花色', -210, 152, '#f7e5c6', 10.5);

    // 10. 右下：末日废墟训练土坪 + 捆草破麻布试剑假人（彻底告别游乐场白红黄靶子与虚线椭圆！）
    ctx.fillStyle = 'rgba(26, 22, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(285, 130, 56, 86, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // 地面散落的枯草碎屑与断箭
    ctx.fillStyle = '#7a6847';
    ctx.fillRect(248, 122, 6, 2);
    ctx.fillRect(316, 148, 7, 2);
    ctx.fillRect(264, 202, 8, 2);
    ctx.fillStyle = '#4a3122';
    ctx.fillRect(304, 102, 11, 2);
    ctx.fillStyle = '#7d3440';
    ctx.fillRect(313, 101, 3, 4);

    for (const d of camp.lobbyDummies) {
      const tilt = d.wobble > 0 ? Math.sin(d.wobble * 45) * 0.18 : 0;
      const isFlashing = d.flash > 0;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(tilt);

      // 统一左上主光偏移双层接触阴影
      drawContactShadow(ctx, 0, 20, 16, 6.5, 0.52);

      if (drawCampV4(ctx, 'camp_dummy', 0, 24, 52)) {
        if (isFlashing) {
          const fAlpha = Math.min(0.72, (d.flash / 0.1) * 0.72);
          ctx.strokeStyle = `rgba(230, 188, 106, ${fAlpha})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, -4, 18 + (1 - d.flash / 0.1) * 8, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      // 粗壮十字木桩底座与斜撑
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-4, -14, 8, 34);
      ctx.fillRect(-16, -6, 32, 6);
      ctx.fillRect(-12, 16, 24, 5);
      ctx.fillStyle = '#523826';
      ctx.fillRect(-3, -12, 6, 31);
      ctx.fillRect(-14, -5, 28, 4);
      ctx.fillRect(-10, 17, 20, 3);
      ctx.fillStyle = '#75533a';
      ctx.fillRect(-2, -12, 2, 29);

      // 捆扎麻布稻草躯干（圆润梯形轮廓 + 交叉麻绳 + 剑痕）
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.roundRect(-11, -9, 22, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#7a6549';
      ctx.beginPath();
      ctx.roundRect(-9.5, -7.5, 19, 19, 5);
      ctx.fill();
      ctx.fillStyle = '#998260';
      ctx.beginPath();
      ctx.roundRect(-8, -7, 10, 16, 4);
      ctx.fill();
      // 束紧麻绳圈
      ctx.strokeStyle = '#3d2c1e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.lineTo(9, -1);
      ctx.moveTo(-9, 6);
      ctx.lineTo(9, 6);
      ctx.stroke();
      // 胸口斜砍剑痕
      ctx.strokeStyle = '#291e17';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-5, -4);
      ctx.lineTo(5, 4);
      ctx.moveTo(4, -5);
      ctx.lineTo(-2, 1);
      ctx.stroke();

      // 顶部微歪的裂纹锈铁旧头盔 + 破旧暗绯布条
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.arc(0, -14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#474f57';
      ctx.beginPath();
      ctx.arc(0, -14, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e7880';
      ctx.beginPath();
      ctx.arc(-2, -16, 4, 0, Math.PI * 2);
      ctx.fill();
      // 头盔眼缝与破布条
      ctx.fillStyle = '#14191f';
      ctx.fillRect(-5, -14, 10, 2.2);
      ctx.fillStyle = '#7d2836';
      ctx.fillRect(-6, -18, 12, 2.5);
      ctx.fillRect(4, -17, 5, 2.2);
      // 躯干斜插的破旧箭矢
      ctx.fillStyle = '#523826';
      ctx.fillRect(5, -2, 9, 1.8);
      ctx.fillStyle = '#8c3242';
      ctx.fillRect(12, -3.5, 3, 4.5);

      // 受击反馈：贴合假人轮廓的柔和暖白高光与微金冲击环
      if (isFlashing) {
        const fAlpha = Math.min(0.72, (d.flash / 0.1) * 0.72);
        ctx.fillStyle = `rgba(245, 232, 200, ${fAlpha})`;
        ctx.beginPath();
        ctx.roundRect(-9.5, -7.5, 19, 19, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(230, 188, 106, ${fAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 1, 14 + (1 - d.flash / 0.1) * 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawWorldLabel(ctx, '试剑假人 · 自由试射', 285, 22, '#e8dac0', 10.5);

    // 11. 若当前靠近某个互动区域，绘制贴合地面的暗黑哥特微光石印与角标符文（告别悬浮硬线大圆圈）
    if (camp.currentLobbyPrompt) {
      const targetMap: Record<LobbySpotId, { x: number; y: number; rx: number; ry: number; isPortal?: boolean }> = {
        hero_knight: { x: -335, y: -67, rx: 28, ry: 11 },
        hero_ranger: { x: -335, y: 63, rx: 28, ry: 11 },
        hero_mage: { x: -245, y: 133, rx: 28, ry: 11 },
        cat_nest: { x: -210, y: 222, rx: 40, ry: 16 },
        archive: { x: -250, y: -178, rx: 40, ry: 16 },
        altar: { x: 255, y: -168, rx: 40, ry: 16 },
        portal_new: { x: 0, y: -198, rx: 48, ry: 16, isPortal: true },
        portal_resume: { x: 155, y: -196, rx: 38, ry: 13, isPortal: true },
        portal_rift: { x: -145, y: -196, rx: 38, ry: 13, isPortal: true }
      };
      const target = targetMap[camp.currentLobbyPrompt.spotId];
      const accent = camp.currentLobbyPrompt.accentColor;
      const pulse = 0.78 + Math.sin(nowSec * 4.2) * 0.22;
      const expand = Math.sin(nowSec * 3.6) * 2.5;
      const rx = target.rx + expand;
      const ry = target.ry + expand * 0.4;

      ctx.save();
      ctx.translate(target.x, target.y);

      // (a) 贴合石阶/地面的柔和径向微光溢池（不遮挡传送门黑洞漩涡本体）
      const poolGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.25);
      poolGrad.addColorStop(0, accent);
      poolGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.scale(1, ry / Math.max(1, rx));
      ctx.globalAlpha = (target.isPortal ? 0.24 : 0.2) * pulse;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // (b) 4 段首尾渐隐的古铜/星辉细铭文弧（取代 360° 死板整圆）
      ctx.strokeStyle = accent;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.6;
      const arcSpan = 0.72;
      for (let i = 0; i < 4; i++) {
        const baseA = i * (Math.PI / 2) + Math.PI / 4 + Math.sin(nowSec * 1.2) * 0.06;
        ctx.globalAlpha = (0.48 + 0.34 * pulse) * (i % 2 === 0 ? 1 : 0.85);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, baseA - arcSpan * 0.5, baseA + arcSpan * 0.5);
        ctx.stroke();
      }

      // (c) 左右/前后 4 枚微小星辉菱形锚点，清晰指引交互焦点且融入哥特气质
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.75 * pulse;
      const anchors = [
        [rx * 1.04, 0, 3.2],
        [-rx * 1.04, 0, 3.2],
        [0, ry * 1.08, 2.4],
        [0, -ry * 1.08, 2.4]
      ];
      for (const [ax, ay, sz] of anchors) {
        ctx.beginPath();
        ctx.moveTo(ax, ay - sz);
        ctx.lineTo(ax + sz * 0.9, ay);
        ctx.lineTo(ax, ay + sz);
        ctx.lineTo(ax - sz * 0.9, ay);
        ctx.closePath();
        ctx.fill();
      }

      // (d) 传送门专属：门前两侧缓缓升起的 4 颗微弱星尘火星，强化空间引力感而不突兀
      if (target.isPortal) {
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 4; k++) {
          const p = (nowSec * 0.65 + k * 0.25) % 1;
          const side = k % 2 === 0 ? -1 : 1;
          const mx = side * (target.rx * (0.68 - p * 0.28)) + Math.sin(nowSec * 3.1 + k * 1.9) * 3;
          const my = -6 - p * 38;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.65;
          ctx.beginPath();
          ctx.arc(mx, my, 1.4 + (1 - p) * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // 12. 玩家与狸花猫伙伴（复用共用灵动渲染器）
    camp.renderCatEntity(ctx, {
      x: camp.cat.x,
      y: camp.cat.y,
      vx: camp.cat.vx,
      vy: camp.cat.vy,
      facing: camp.cat.facing,
      variant: camp.cat.variant,
      animTimer: camp.cat.animTimer,
      scale: 2.15,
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
      scale: 2.45,
      nowSec,
      showRing: true,
      ringColor: 'rgba(123, 245, 255, 0.35)',
      isPlayer: true
    });

    // 13. 大厅试射弹幕、粒子与木桩飘字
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
    ctx.font = '900 13px "Press Start 2P", "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    for (const ft of camp.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(ft.x), Math.round(ft.y));
      ctx.scale(ft.scale, ft.scale);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(7, 9, 13, 0.92)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    // 13.5 末日灰烬雪与篝火上升暖火星 + 幽冷暮雾暗角（强冷暖宿命感）
    for (let i = 0; i < 24; i++) {
      const ashX = -460 + ((((i * 91 + nowSec * (11 + (i % 4) * 3.5)) % 920) + 920) % 920);
      const ashY = -300 + ((((i * 67 + nowSec * (14 + (i % 3) * 5)) % 600) + 600) % 600);
      const isWarm = i % 5 === 0;
      ctx.globalAlpha = isWarm ? 0.45 : 0.28 + Math.sin(nowSec * 2 + i) * 0.12;
      ctx.fillStyle = isWarm ? '#e8a85a' : '#b8c0c7';
      ctx.fillRect(Math.round(ashX), Math.round(ashY), isWarm ? 2 : 3, 2);
    }
    ctx.globalAlpha = 1;
    // 篝火升腾暖橙火星
    for (let i = 0; i < 8; i++) {
      const fx = -245 + Math.sin(nowSec * 2.6 + i * 1.9) * 18;
      const fy = -18 - ((nowSec * 26 + i * 15) % 96);
      ctx.globalAlpha = Math.max(0, 1 - ((-18 - fy) / 96)) * 0.8;
      ctx.fillStyle = i % 2 === 0 ? '#e8c474' : '#e88b45';
      ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 末日冷灰暮雾暗角（WebGL 接管时由 GPU 着色器统一渲染，避免双重暗角）
    if (!camp.skipVignette) {
      drawAmbientVignette(ctx, camp.viewW, camp.viewH, '6, 10, 14', 0.50);
    }

    // 14. 桌面准星或移动端双摇杆
    if (!camp.lobbyModalOpen && camp.mouseInside && !camp.isTouchMode) {
      const mx = Math.round(camp.mouseScreenX);
      const my = Math.round(camp.mouseScreenY);
      ctx.save();
      ctx.strokeStyle = camp.mouseFiring ? '#ffe066' : 'rgba(123, 245, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = camp.mouseFiring ? '#ffe066' : '#ffffff';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
      ctx.restore();
    }

    if ((!camp.lobbyModalOpen || camp.settingsPreviewActive) && camp.shouldShowSticks()) {
      const a = camp.getStickAnchors();
      camp.renderVirtualStick(
        ctx,
        camp.moveStick,
        a.moveX,
        a.moveY,
        '移动',
        'rgba(123, 245, 255, 0.8)',
        'rgba(123, 245, 255, 0.25)'
      );
      camp.renderVirtualStick(
        ctx,
        camp.aimStick,
        a.aimX,
        a.aimY,
        '射击',
        'rgba(255, 209, 102, 0.88)',
        'rgba(255, 110, 102, 0.28)'
      );
    }
}

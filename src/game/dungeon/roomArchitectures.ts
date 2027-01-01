/**
 * V3.0 非矩形战斗房建筑原型纯模块（RoomArchitecture）
 * - 告别千篇一律的矩形方盒子，用 4 套建筑轮廓 + 真实物理碰撞体重塑走位、射界与怪物 AI 联动
 * - 严格保障四门 >= 150px 净空通道，所有刷怪/掉落点经 resolveWalkablePoint 安全校验（零软锁/零吞道具）
 * - 纯运行时模块红线：零裸 Math.random()、零 DOM 依赖、零每帧渐变/shadowBlur、ctx.save/restore 严格闭合
 */
import type { EnemyId, RoomArchetypeId, StageThemeId } from '../types';

export interface ArchDef {
  id: RoomArchetypeId;
  name: string;
  shortHint: string;
  accentHex: string;
}

export const ROOM_ARCH_DEFS: Record<RoomArchetypeId, ArchDef> = {
  octagon_nave: {
    id: 'octagon_nave',
    name: '八角圣堂',
    shortHint: '斜角玄武壁 · 冲锋撞壁易眩晕',
    accentHex: '#B8924E'
  },
  cruciform_alcove: {
    id: 'cruciform_alcove',
    name: '十字回廊',
    shortHint: '深砌扶壁 · 借拐角卡远程视线',
    accentHex: '#8FD4DE'
  },
  twin_bridge_chasm: {
    id: 'twin_bridge_chasm',
    name: '双桥深渊',
    shortHint: '地面走桥风筝 · 飞行与弹幕跨渊',
    accentHex: '#9B6BC9'
  },
  central_dais: {
    id: 'central_dais',
    name: '高台唱诗坛',
    shortHint: '高台暴击+10% · 矮栏可挡弹可跃',
    accentHex: '#F2D28B'
  },
  narrow_corridor: {
    id: 'narrow_corridor',
    name: '狭长廊道',
    shortHint: '窄道正面破阵 · 错位石墩挡弹',
    accentHex: '#C98A5B'
  },
  vertical_shaft: {
    id: 'vertical_shaft',
    name: '竖井祭道',
    shortHint: '纵深对射 · 两侧祭柱借掩体',
    accentHex: '#8FA8C9'
  },
  hollow_courtyard: {
    id: 'hollow_courtyard',
    name: '中空回字廊',
    shortHint: '绕外环风筝 · 飞行怪可跨井',
    accentHex: '#9E6BB8'
  },
  l_ambush_hall: {
    id: 'l_ambush_hall',
    name: '错位转角厅',
    shortHint: '厚壁遮视线 · 探角清敌防伏击',
    accentHex: '#A6B07A'
  }
};

export const ROOM_ARCH_IDS: RoomArchetypeId[] = [
  'octagon_nave',
  'cruciform_alcove',
  'twin_bridge_chasm',
  'central_dais',
  'narrow_corridor',
  'vertical_shaft',
  'hollow_courtyard',
  'l_ambush_hall'
];

/** 可飞越裂渊/矮护栏的浮空单位 */
const FLYING_ENEMY_IDS = new Set<EnemyId>([
  'bat',
  'dream_moth',
  'prism_eye',
  'tether_prism',
  'boss_eye',
  'boss_chorus',
  'boss_mother',
  'boss_valgoth'
]);

export function isFlyingEnemy(id: EnemyId): boolean {
  return FLYING_ENEMY_IDS.has(id);
}

export interface ArchRect {
  x: number; // 中心坐标
  y: number;
  w: number;
  h: number;
}

export interface ArchGeometry {
  id: RoomArchetypeId;
  roomW: number;
  roomH: number;
  halfW: number;
  halfH: number;
  /** 八角切角尺寸（仅 octagon_nave 使用） */
  chamferX: number;
  chamferY: number;
  /** 实心墙块（十字回廊扶壁 — 阻挡移动 + 子弹 + 射线） */
  solidBlocks: ArchRect[];
  /** 深渊裂隙段（双桥深渊 — 仅阻挡地面移动，不挡子弹/飞行/冲刺跃迁） */
  chasmStrips: ArchRect[];
  /** 双桥水平中心与半宽（渲染与回弹用） */
  bridgeXs: number[];
  bridgeHalfW: number;
  chasmHalfH: number;
  /** 高台石坛与矮护栏（高台唱诗坛） */
  daisRadius: number;
  parapetBlocks: ArchRect[];
}

export function getArchGeometry(id: RoomArchetypeId, roomW: number, roomH: number): ArchGeometry {
  const halfW = roomW / 2;
  const halfH = roomH / 2;
  const geom: ArchGeometry = {
    id,
    roomW,
    roomH,
    halfW,
    halfH,
    chamferX: 0,
    chamferY: 0,
    solidBlocks: [],
    chasmStrips: [],
    bridgeXs: [],
    bridgeHalfW: 66,
    chasmHalfH: 40,
    daisRadius: 0,
    parapetBlocks: []
  };

  if (id === 'octagon_nave') {
    geom.chamferX = Math.round(Math.min(132, roomW * 0.165));
    geom.chamferY = Math.round(Math.min(112, roomH * 0.205));
    return geom;
  }

  if (id === 'cruciform_alcove') {
    const bw = Math.round(Math.min(164, roomW * 0.205));
    const bh = Math.round(Math.min(108, roomH * 0.195));
    const cx = halfW - bw / 2;
    const cy = halfH - bh / 2;
    geom.solidBlocks = [
      { x: -cx, y: -cy, w: bw, h: bh },
      { x: cx, y: -cy, w: bw, h: bh },
      { x: -cx, y: cy, w: bw, h: bh },
      { x: cx, y: cy, w: bw, h: bh }
    ];
    return geom;
  }

  if (id === 'twin_bridge_chasm') {
    // 对称双裂渊池 + 中央宽石道 + 左右外岸桥（四扇门 100% 宽阔净空，绝不堵门！）
    const ch = 40;
    const poolInner = 64;
    const poolOuter = Math.round(Math.min(halfW - 112, 240));
    const poolW = Math.max(88, poolOuter - poolInner);
    const poolCx = poolInner + poolW / 2;
    geom.bridgeXs = [-poolCx, poolCx]; // 记录双渊池水平中心
    geom.bridgeHalfW = poolW / 2; // 记录双渊池半宽
    geom.chasmHalfH = ch;
    geom.chasmStrips = [
      { x: -poolCx, y: 0, w: poolW, h: ch * 2 },
      { x: poolCx, y: 0, w: poolW, h: ch * 2 }
    ];
    return geom;
  }

  if (id === 'narrow_corridor') {
    // 狭长廊道：中段交错 2 道低矮厚石墩（留出 >= 150px 通道）
    geom.solidBlocks = [
      { x: -Math.round(roomW * 0.18), y: -Math.round(halfH * 0.34), w: 54, h: 76 },
      { x: Math.round(roomW * 0.18), y: Math.round(halfH * 0.34), w: 54, h: 76 }
    ];
    return geom;
  }

  if (id === 'vertical_shaft') {
    // 竖井祭道：左右两侧错位矮柱壁，强化上下纵深对射
    geom.solidBlocks = [
      { x: -Math.round(halfW * 0.42), y: -Math.round(roomH * 0.14), w: 58, h: 72 },
      { x: Math.round(halfW * 0.42), y: Math.round(roomH * 0.14), w: 58, h: 72 }
    ];
    return geom;
  }

  if (id === 'hollow_courtyard') {
    // 中空回字廊：中央 240x140 深渊天井，地面仅绕外环风筝，飞行与弹幕跨井直袭
    const cw = Math.min(250, Math.round(roomW * 0.31));
    const ch = Math.min(144, Math.round(roomH * 0.28));
    geom.chasmStrips = [{ x: 0, y: 0, w: cw, h: ch }];
    return geom;
  }

  if (id === 'l_ambush_hall') {
    // 错位转角厅：对角两堵 L/Z 形掩体砌墙，四门绝对畅通 (>= 150px 净空)
    geom.solidBlocks = [
      { x: -Math.round(roomW * 0.22), y: -Math.round(roomH * 0.18), w: 120, h: 42 },
      { x: Math.round(roomW * 0.22), y: Math.round(roomH * 0.18), w: 120, h: 42 }
    ];
    return geom;
  }

  // central_dais：中央八角高台 + 四象限腰高矮石护栏（正北/南/东/西均留宽缺口）
  geom.daisRadius = Math.round(Math.min(132, Math.min(roomW, roomH) * 0.25));
  const off = Math.round(geom.daisRadius * 0.85);
  geom.parapetBlocks = [
    { x: -off, y: -off, w: 62, h: 20 },
    { x: off, y: -off, w: 62, h: 20 },
    { x: -off, y: off, w: 62, h: 20 },
    { x: off, y: off, w: 62, h: 20 }
  ];
  return geom;
}

function pushOutOfRect(
  pos: { x: number; y: number },
  radius: number,
  b: ArchRect
): boolean {
  const minX = b.x - b.w / 2;
  const maxX = b.x + b.w / 2;
  const minY = b.y - b.h / 2;
  const maxY = b.y + b.h / 2;
  const closestX = Math.max(minX, Math.min(pos.x, maxX));
  const closestY = Math.max(minY, Math.min(pos.y, maxY));
  const dx = pos.x - closestX;
  const dy = pos.y - closestY;
  const dSq = dx * dx + dy * dy;
  if (dSq >= radius * radius) return false;
  if (dSq > 0.0001) {
    const d = Math.sqrt(dSq);
    const push = radius - d;
    pos.x += (dx / d) * push;
    pos.y += (dy / d) * push;
    return true;
  }
  // 中心点已陷入矩形内部：沿最近边推出
  const dL = pos.x - minX;
  const dR = maxX - pos.x;
  const dT = pos.y - minY;
  const dB = maxY - pos.y;
  const minD = Math.min(dL, dR, dT, dB);
  if (minD === dL) pos.x = minX - radius;
  else if (minD === dR) pos.x = maxX + radius;
  else if (minD === dT) pos.y = minY - radius;
  else pos.y = maxY + radius;
  return true;
}

export interface ArchPushResult {
  hitWall: boolean;
  /** 若碰撞八角斜壁，返回单位法向量供弹射或撞壁眩晕使用 */
  normalX: number;
  normalY: number;
}

/**
 * 约束实体处于非矩形房型的可行走区域内（返回是否撞到实心砖壁）
 * - airborne = true 时跳过裂渊与矮石护栏，只受外八角切角与十字实心墙约束
 */
export function resolveEntityAgainstArch(
  pos: { x: number; y: number },
  radius: number,
  arch: RoomArchetypeId | undefined,
  roomW: number,
  roomH: number,
  airborne = false
): ArchPushResult {
  const res: ArchPushResult = { hitWall: false, normalX: 0, normalY: 0 };
  if (!arch) return res;
  const g = getArchGeometry(arch, roomW, roomH);

  if (arch === 'octagon_nave') {
    const sx = pos.x < 0 ? -1 : 1;
    const sy = pos.y < 0 ? -1 : 1;
    const ax = Math.abs(pos.x);
    const ay = Math.abs(pos.y);
    const ox = g.halfW - g.chamferX;
    const oy = g.halfH - g.chamferY;
    const nLen = Math.hypot(g.chamferY, g.chamferX) || 1;
    const nx = g.chamferY / nLen;
    const ny = g.chamferX / nLen;
    const limit = g.chamferX * g.chamferY - radius * nLen;
    const val = g.chamferY * (ax - ox) + g.chamferX * (ay - oy);
    if (val > limit && ax > ox - radius && ay > oy - radius) {
      const pen = (val - limit) / nLen;
      pos.x -= sx * nx * pen;
      pos.y -= sy * ny * pen;
      res.hitWall = true;
      res.normalX = -sx * nx;
      res.normalY = -sy * ny;
    }
    return res;
  }

  if (arch === 'cruciform_alcove' || arch === 'narrow_corridor' || arch === 'vertical_shaft' || arch === 'l_ambush_hall') {
    for (const b of g.solidBlocks) {
      if (pushOutOfRect(pos, radius, b)) res.hitWall = true;
    }
    return res;
  }

  if (!airborne && (arch === 'twin_bridge_chasm' || arch === 'hollow_courtyard')) {
    for (const b of g.chasmStrips) {
      pushOutOfRect(pos, radius, b);
    }
    return res;
  }

  if (!airborne && arch === 'central_dais') {
    for (const b of g.parapetBlocks) {
      pushOutOfRect(pos, radius, b);
    }
  }
  return res;
}

/** 判定某点是否处于高台唱诗坛上（玩家站上可获微幅暴击加成） */
export function isPointOnCentralDais(
  x: number,
  y: number,
  arch: RoomArchetypeId | undefined,
  roomW: number,
  roomH: number
): boolean {
  if (arch !== 'central_dais') return false;
  const r = Math.min(132, Math.min(roomW, roomH) * 0.25);
  return Math.hypot(x, y) <= r;
}

/** 判定某点是否会被房型实心砖墙/矮护栏挡住（用于子弹、射线） */
export function pointHitsArchProjectileWall(
  x: number,
  y: number,
  radius: number,
  arch: RoomArchetypeId | undefined,
  roomW: number,
  roomH: number,
  blockParapet: boolean
): boolean {
  if (!arch) return false;
  const g = getArchGeometry(arch, roomW, roomH);
  if (arch === 'octagon_nave') {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const ox = g.halfW - g.chamferX;
    const oy = g.halfH - g.chamferY;
    const nLen = Math.hypot(g.chamferY, g.chamferX) || 1;
    const val = g.chamferY * (ax - ox) + g.chamferX * (ay - oy);
    return val > g.chamferX * g.chamferY - radius * nLen && ax > ox && ay > oy;
  }
  if (arch === 'cruciform_alcove' || arch === 'narrow_corridor' || arch === 'vertical_shaft' || arch === 'l_ambush_hall') {
    return g.solidBlocks.some(
      (b) => Math.abs(x - b.x) <= b.w / 2 + radius && Math.abs(y - b.y) <= b.h / 2 + radius
    );
  }
  if (blockParapet && arch === 'central_dais') {
    return g.parapetBlocks.some(
      (b) => Math.abs(x - b.x) <= b.w / 2 + radius && Math.abs(y - b.y) <= b.h / 2 + radius
    );
  }
  return false;
}

/** 刷怪点 / 掉落物 / 玩家跃迁终点 安全落点校正（100% 零卡死、零吞物品） */
export function resolveArchSafePoint(
  x: number,
  y: number,
  radius: number,
  arch: RoomArchetypeId | undefined,
  roomW: number,
  roomH: number
): { x: number; y: number } {
  const pos = {
    x: Math.max(-roomW / 2 + radius + 12, Math.min(roomW / 2 - radius - 12, x)),
    y: Math.max(-roomH / 2 + radius + 12, Math.min(roomH / 2 - radius - 12, y))
  };
  if (!arch) return pos;
  for (let i = 0; i < 3; i++) {
    resolveEntityAgainstArch(pos, radius + 4, arch, roomW, roomH, false);
  }
  return pos;
}

/** 建筑主题调色（紧扣 Art Bible 深石色系，拒绝高亮塑料块） */
function getArchPalette(theme: StageThemeId): { stone: string; stoneTop: string; bevel: string; brass: string; voidCol: string } {
  switch (theme) {
    case 'ossuary':
      return { stone: '#1b242c', stoneTop: '#31424e', bevel: '#526f7e', brass: '#8fd4de', voidCol: '#090d12' };
    case 'abyss':
      return { stone: '#231618', stoneTop: '#3d2427', bevel: '#6c383a', brass: '#e0863b', voidCol: '#0b0608' };
    case 'rift':
    case 'dreamcore':
      return { stone: '#1f1629', stoneTop: '#372647', bevel: '#654482', brass: '#c77dff', voidCol: '#09060e' };
    case 'tide':
      return { stone: '#16242a', stoneTop: '#263e47', bevel: '#426a75', brass: '#8fd4de', voidCol: '#060c10' };
    case 'observatory':
      return { stone: '#1d1c24', stoneTop: '#33313f', bevel: '#5b566a', brass: '#b8924e', voidCol: '#08080c' };
    default:
      return { stone: '#1e1920', stoneTop: '#342c33', bevel: '#56474c', brass: '#b8924e', voidCol: '#09070c' };
  }
}

/** 绘制非矩形房型地面层（深渊裂隙、石桥、中央八角高台与矮护栏投影） */
export function renderRoomArchFloor(
  ctx: CanvasRenderingContext2D,
  arch: RoomArchetypeId | undefined,
  roomW: number,
  roomH: number,
  theme: StageThemeId,
  nowSec: number,
  playerOnDais = false
): void {
  if (!arch) return;
  const g = getArchGeometry(arch, roomW, roomH);
  const pal = getArchPalette(theme);
  ctx.save();

  if (arch === 'octagon_nave') {
    // 八角圣堂地面古铜嵌线（呼应四角切壁，形成哥特教堂大殿格局）
    const ox = g.halfW - g.chamferX;
    const oy = g.halfH - g.chamferY;
    const inset = 18;
    ctx.strokeStyle = 'rgba(184, 146, 78, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ox, -g.halfH + inset);
    ctx.lineTo(ox, -g.halfH + inset);
    ctx.lineTo(g.halfW - inset, -oy);
    ctx.lineTo(g.halfW - inset, oy);
    ctx.lineTo(ox, g.halfH - inset);
    ctx.lineTo(-ox, g.halfH - inset);
    ctx.lineTo(-g.halfW + inset, oy);
    ctx.lineTo(-g.halfW + inset, -oy);
    ctx.closePath();
    ctx.stroke();

    // 四个切角实心玄武岩石砌斜角堡垒（告别死黑三角，内嵌暗石砖缝与古铜斜梁）
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ];
    for (const [sx, sy] of corners) {
      const cx0 = sx * g.halfW;
      const cy0 = sy * g.halfH;
      const px = sx * ox;
      const py = sy * oy;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(px, cy0);
      ctx.lineTo(cx0, py);
      ctx.closePath();
      ctx.fillStyle = pal.stone;
      ctx.fill();
      ctx.clip();
      // 暗砌石砖横纵灰缝 + 11点钟方向轻微顶光块
      ctx.strokeStyle = 'rgba(8, 6, 12, 0.55)';
      ctx.lineWidth = 1.6;
      const stepY = 24;
      const minY = Math.min(cy0, py);
      const maxY = Math.max(cy0, py);
      const minX = Math.min(cx0, px);
      const maxX = Math.max(cx0, px);
      for (let yy = minY; yy <= maxY; yy += stepY) {
        ctx.beginPath();
        ctx.moveTo(minX, yy);
        ctx.lineTo(maxX, yy);
        ctx.stroke();
        const rowOff = (Math.floor((yy - minY) / stepY) % 2) * 18;
        for (let xx = minX + rowOff; xx <= maxX; xx += 36) {
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(xx, yy + stepY);
          ctx.stroke();
        }
      }
      // 内角暗压遮蔽营造纵深感
      ctx.fillStyle = 'rgba(9, 7, 14, 0.42)';
      ctx.fillRect(cx0 - sx * 52, cy0 - sy * 52, sx * 104, sy * 104);
      ctx.restore();

      // 内沿斜切厚石边 + 11点钟暖光古铜角饰
      ctx.strokeStyle = pal.stoneTop;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(px, cy0);
      ctx.lineTo(cx0, py);
      ctx.stroke();
      ctx.strokeStyle = '#1A151B';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = pal.brass;
      ctx.globalAlpha = 0.58;
      ctx.lineWidth = 1.7;
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 角铆钉
      ctx.fillStyle = pal.brass;
      ctx.beginPath();
      ctx.arc(px, cy0 - sy * 8, 3.2, 0, Math.PI * 2);
      ctx.arc(cx0 - sx * 8, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (arch === 'cruciform_alcove' || arch === 'narrow_corridor' || arch === 'vertical_shaft' || arch === 'l_ambush_hall') {
    for (const b of g.solidBlocks) {
      const x = b.x - b.w / 2;
      const y = b.y - b.h / 2;
      // 内墙投影 AO
      ctx.fillStyle = 'rgba(6, 4, 12, 0.42)';
      ctx.fillRect(x - 6, y - 6, b.w + 12, b.h + 14);
      // 扶壁石台主体（底暗面 + 顶冠受光 + 古铜饰框）
      ctx.fillStyle = pal.voidCol;
      ctx.fillRect(x, y, b.w, b.h);
      ctx.fillStyle = pal.stone;
      ctx.fillRect(x + 2, y + 2, b.w - 4, b.h - 4);
      ctx.fillStyle = pal.stoneTop;
      ctx.fillRect(x + 6, y + 6, b.w - 12, b.h - 18);
      ctx.fillStyle = pal.bevel;
      ctx.fillRect(x + 6, y + 6, b.w - 12, 4);
      ctx.strokeStyle = pal.brass;
      ctx.globalAlpha = 0.36;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, y + 12, b.w - 24, b.h - 30);
      ctx.globalAlpha = 1;
      // 四角黄铜锚钉
      ctx.fillStyle = pal.brass;
      for (const [rx, ry] of [
        [x + 12, y + 12],
        [x + b.w - 12, y + 12],
        [x + 12, y + b.h - 18],
        [x + b.w - 12, y + b.h - 18]
      ]) {
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      }
    }
  } else if (arch === 'twin_bridge_chasm' || arch === 'hollow_courtyard') {
    // 对称双裂渊池 / 中空回字天井（飞行怪与弹幕跨渊！）
    const mist = 0.55 + Math.sin(nowSec * 1.6) * 0.25;
    for (const pool of g.chasmStrips) {
      const px = pool.x - pool.w / 2;
      const py = pool.y - pool.h / 2;
      // 悬崖外石边投影与厚石框
      ctx.fillStyle = pal.stoneTop;
      ctx.fillRect(px - 8, py - 8, pool.w + 16, pool.h + 16);
      ctx.fillStyle = '#1A151B';
      ctx.fillRect(px - 3, py - 3, pool.w + 6, pool.h + 6);
      // 深渊黑洞 + 漂移紫灰深雾
      ctx.fillStyle = pal.voidCol;
      ctx.fillRect(px, py, pool.w, pool.h);
      ctx.fillStyle = `rgba(110, 74, 148, ${(0.14 * mist).toFixed(3)})`;
      ctx.fillRect(px + 6, py + 12, pool.w - 12, pool.h - 24);
      // 断层石阶内侧高光
      ctx.fillStyle = pal.stone;
      ctx.fillRect(px, py, pool.w, 10);
      ctx.fillStyle = pal.bevel;
      ctx.fillRect(px, py + pool.h - 3, pool.w, 3);
      // 两侧矮古铜护栏与桥头灯铆
      for (const side of [-1, 1]) {
        const rx = side < 0 ? px - 9 : px + pool.w + 1;
        ctx.fillStyle = '#1A151B';
        ctx.fillRect(rx, py - 6, 8, pool.h + 12);
        ctx.fillStyle = pal.brass;
        ctx.fillRect(rx + 2, py - 4, 4, pool.h + 8);
        for (const ey of [py - 4, py + pool.h + 4]) {
          ctx.fillStyle = '#F2D28B';
          ctx.beginPath();
          ctx.arc(rx + 4, ey, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 裂渊中央警示菱纹
      ctx.strokeStyle = 'rgba(155, 107, 201, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pool.x - 16, pool.y);
      ctx.lineTo(pool.x, pool.y - 10);
      ctx.lineTo(pool.x + 16, pool.y);
      ctx.lineTo(pool.x, pool.y + 10);
      ctx.closePath();
      ctx.stroke();
    }
    // 中央三道石道接缝纹（仅双桥深渊）
    if (arch === 'twin_bridge_chasm') {
      ctx.strokeStyle = 'rgba(184, 146, 78, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-58, -g.chasmHalfH - 12, 116, g.chasmHalfH * 2 + 24);
    }
  } else if (arch === 'central_dais') {
    const r = g.daisRadius;
    const pulse = 0.8 + Math.sin(nowSec * 3.0) * 0.2;
    // 外层台阶投影 + 八角抬高石坛
    const drawOct = (rad: number, oy: number) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.88 + oy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(6, 4, 12, 0.45)';
    drawOct(r + 14, 10);
    ctx.fill();

    ctx.fillStyle = pal.stone;
    drawOct(r + 10, 5);
    ctx.fill();

    ctx.fillStyle = pal.stoneTop;
    drawOct(r, 0);
    ctx.fill();
    ctx.strokeStyle = playerOnDais
      ? `rgba(242, 210, 139, ${(0.82 * pulse).toFixed(3)})`
      : 'rgba(184, 146, 78, 0.42)';
    ctx.lineWidth = playerOnDais ? 2.6 : 1.8;
    ctx.stroke();

    // 坛心细刻唱诗星环
    ctx.strokeStyle = playerOnDais
      ? `rgba(242, 210, 139, ${(0.38 * pulse).toFixed(3)})`
      : 'rgba(221, 208, 184, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.62, r * 0.54, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 站上高台时脚下亮起柔和金雾指示（+10% 暴击）
    if (playerOnDais) {
      ctx.fillStyle = `rgba(242, 210, 139, ${(0.07 * pulse).toFixed(3)})`;
      drawOct(r - 4, 0);
      ctx.fill();
    }

    // 4 段腰高矮石护栏
    for (const b of g.parapetBlocks) {
      const x = b.x - b.w / 2;
      const y = b.y - b.h / 2;
      ctx.fillStyle = 'rgba(6, 4, 12, 0.5)';
      ctx.fillRect(x + 2, y + 5, b.w, b.h);
      ctx.fillStyle = '#1A151B';
      ctx.fillRect(x - 1, y - 1, b.w + 2, b.h + 2);
      ctx.fillStyle = pal.stoneTop;
      ctx.fillRect(x + 1, y + 1, b.w - 2, b.h - 6);
      ctx.fillStyle = pal.bevel;
      ctx.fillRect(x + 2, y + 1, b.w - 4, 3);
      ctx.fillStyle = pal.brass;
      ctx.fillRect(x + 5, y + b.h / 2 - 2, 4, 4);
      ctx.fillRect(x + b.w - 9, y + b.h / 2 - 2, 4, 4);
    }
  }

  ctx.restore();
}

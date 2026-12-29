import type { LobbySpotId, ObstacleBox } from '../types';

export interface CampRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface CampSpotDef {
  spotId: LobbySpotId;
  x: number;
  y: number;
  radius: number;
  /** 地面交互符文圈偏移与椭圆半径 */
  ringX: number;
  ringY: number;
  ringRx: number;
  ringRy: number;
  isPortal?: boolean;
  reserved?: boolean;
  label?: string;
  actionText?: string;
  accentColor?: string;
  toastText?: string;
}

export interface CampLightDef {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  squashY?: number;
  emitterColor?: number;
  emitterRadius?: number;
  emitterIntensity?: number;
  seed?: number;
}

export interface CampDummyDef {
  x: number;
  y: number;
  tag: 'base' | 'armor' | 'aoe';
}

/** 整体庭院世界边界（供摄像机漫游与远景绘制） */
export const CAMP_WORLD_BOUNDS = {
  minX: -900,
  maxX: 900,
  minY: -620,
  maxY: 620,
  width: 1800,
  height: 1240
} as const;

/** 玩家初始出生点（中央圣火下方绯红御毯，一睁眼直面篝火与北翼主门） */
export const CAMP_SPAWN = {
  x: 0,
  y: 96
} as const;

/**
 * 「残钟圣所 · 十字星庭」五翼无缝拼接可行走石台
 * - 面积约原 920×600 方盒的 3.1 倍有效石面 + 1800×1240 开放悬崖远景
 */
export const CAMP_WALKABLE_RECTS: CampRect[] = [
  { id: 'center_plaza', x: -410, y: -270, w: 820, h: 540, label: '中央圣火圆坛' },
  { id: 'north_chancel', x: -330, y: -510, w: 660, h: 270, label: '北翼 · 审判长阶' },
  { id: 'west_cloister', x: -780, y: -210, w: 400, h: 420, label: '西翼 · 藏书猫庐' },
  { id: 'east_sanctum', x: 380, y: -210, w: 400, h: 420, label: '东翼 · 祭坛工坊' },
  { id: 'south_yard', x: -380, y: 240, w: 760, h: 280, label: '南翼 · 残破演武场' }
];

/** 中央八角锻铁大营火坐标 */
export const CAMP_CAMPFIRE = { x: 0, y: -44 } as const;

/** 三位英雄围火坐席（北侧开放朝向主门与圣坛） */
export const CAMP_HERO_SEATS = [
  { heroId: 'knight' as const, spotId: 'hero_knight' as const, x: -178, y: -22, name: '艾伦 · 守夜人', accent: '#7bf5ff' },
  { heroId: 'ranger' as const, spotId: 'hero_ranger' as const, x: 178, y: -22, name: '琳 · 斥候', accent: '#44f5ad' },
  { heroId: 'mage' as const, spotId: 'hero_mage' as const, x: -136, y: 128, name: '索菲亚 · 抄经僧', accent: '#dc8cff' }
];

/** 南翼演武场 3 座试剑木桩（白板 / 重甲 / 群伤标靶） */
export const CAMP_DUMMY_DEFS: CampDummyDef[] = [
  { x: 135, y: 342, tag: 'base' },
  { x: 235, y: 386, tag: 'armor' },
  { x: 135, y: 446, tag: 'aoe' }
];

/** 营地全部实体碰撞盒（篝火台 / 圣卷桌 / 星烬祭坛 / 死斗碑 / 3 木桩 / 待重建底座） */
export const CAMP_OBSTACLES: ObstacleBox[] = [
  { x: CAMP_CAMPFIRE.x, y: CAMP_CAMPFIRE.y, w: 48, h: 44, kind: 'brazier' },
  { x: -575, y: -110, w: 54, h: 36, kind: 'crate' },
  { x: 565, y: -10, w: 58, h: 48, kind: 'pillar' },
  { x: -205, y: 375, w: 36, h: 32, kind: 'pillar' },
  { x: 135, y: 342, w: 30, h: 30, kind: 'crate' },
  { x: 235, y: 386, w: 30, h: 30, kind: 'crate' },
  { x: 135, y: 446, w: 30, h: 30, kind: 'crate' },
  // 四处待重建预留设施底座
  { x: -712, y: -106, w: 40, h: 32, kind: 'crate' },
  { x: -712, y: 108, w: 38, h: 32, kind: 'pillar' },
  { x: 705, y: -112, w: 44, h: 36, kind: 'brazier' },
  { x: 705, y: 108, w: 44, h: 34, kind: 'crate' }
];

/** 营地全部可交互点单一事实源 */
export const CAMP_SPOTS: Record<LobbySpotId, CampSpotDef> = {
  hero_knight: {
    spotId: 'hero_knight',
    x: -178,
    y: -22,
    radius: 58,
    ringX: -178,
    ringY: -4,
    ringRx: 28,
    ringRy: 11
  },
  hero_ranger: {
    spotId: 'hero_ranger',
    x: 178,
    y: -22,
    radius: 58,
    ringX: 178,
    ringY: -4,
    ringRx: 28,
    ringRy: 11
  },
  hero_mage: {
    spotId: 'hero_mage',
    x: -136,
    y: 128,
    radius: 58,
    ringX: -136,
    ringY: 146,
    ringRx: 28,
    ringRy: 11
  },
  archive: {
    spotId: 'archive',
    x: -575,
    y: -110,
    radius: 70,
    ringX: -575,
    ringY: -86,
    ringRx: 44,
    ringRy: 16
  },
  cat_nest: {
    spotId: 'cat_nest',
    x: -575,
    y: 112,
    radius: 66,
    ringX: -575,
    ringY: 124,
    ringRx: 44,
    ringRy: 17
  },
  altar: {
    spotId: 'altar',
    x: 565,
    y: -10,
    radius: 76,
    ringX: 565,
    ringY: 14,
    ringRx: 48,
    ringRy: 18
  },
  portal_new: {
    spotId: 'portal_new',
    x: 0,
    y: -435,
    radius: 72,
    ringX: 0,
    ringY: -386,
    ringRx: 52,
    ringRy: 17,
    isPortal: true
  },
  portal_rift: {
    spotId: 'portal_rift',
    x: -195,
    y: -415,
    radius: 66,
    ringX: -195,
    ringY: -374,
    ringRx: 40,
    ringRy: 14,
    isPortal: true
  },
  portal_resume: {
    spotId: 'portal_resume',
    x: 195,
    y: -415,
    radius: 66,
    ringX: 195,
    ringY: -374,
    ringRx: 40,
    ringRy: 14,
    isPortal: true
  },
  boss_rush: {
    spotId: 'boss_rush',
    x: -205,
    y: 375,
    radius: 68,
    ringX: -205,
    ringY: 396,
    ringRx: 42,
    ringRy: 15,
    label: '星烬死斗石碑（十连战重塑）',
    actionText: '选择誓约并开启死斗',
    accentColor: '#c9a6ff'
  },
  reserved_library: {
    spotId: 'reserved_library',
    x: -712,
    y: -106,
    radius: 56,
    ringX: -712,
    ringY: -86,
    ringRx: 34,
    ringRy: 13,
    reserved: true,
    label: '废墟残架（待重建 · 残卷阅览阁）',
    actionText: '查看规划',
    accentColor: '#a69986',
    toastText: '📜 圣卷残页阅览阁尚未重修，待后续版本开启'
  },
  reserved_cat_shrine: {
    spotId: 'reserved_cat_shrine',
    x: -712,
    y: 108,
    radius: 62,
    ringX: -712,
    ringY: 128,
    ringRx: 38,
    ringRy: 14,
    reserved: false,
    label: '猫神祈愿龛（每日免费赐福）',
    actionText: '祈愿三/四选一猫神赐福',
    accentColor: '#f2a4ae'
  },
  reserved_forge: {
    spotId: 'reserved_forge',
    x: 705,
    y: -112,
    radius: 66,
    ringX: 705,
    ringY: -88,
    ringRx: 42,
    ringRy: 15,
    reserved: false,
    label: '淬烬铁匠铺（武器淬炼与铭刻）',
    actionText: '打开锻炉淬炼铭刻',
    accentColor: '#f09446'
  },
  reserved_blueprint: {
    spotId: 'reserved_blueprint',
    x: 705,
    y: 108,
    radius: 56,
    ringX: 705,
    ringY: 128,
    ringRx: 36,
    ringRy: 14,
    reserved: true,
    label: '蒙尘案桌（待重建 · 禁械蓝图坊）',
    actionText: '查看规划',
    accentColor: '#8ab4bc',
    toastText: '⚙ 蓝图坊尚待整理，未来可研读高阶禁械改造'
  }
};

/** 营地 PixiJS 动态光源与火星发射器单一配置（上限 <= 14，为弹幕光留余量） */
export const CAMP_LIGHTS: CampLightDef[] = [
  // 中央八角大营火（暖橙主灯）
  { x: 0, y: -44, radius: 410, r: 1.0, g: 0.56, b: 0.18, intensity: 1.56, squashY: 0.84, emitterColor: 0xff8a2b, emitterRadius: 150, emitterIntensity: 1.2, seed: 1.1 },
  // 北翼主传送门（苍青星辉）
  { x: 0, y: -435, radius: 280, r: 0.36, g: 0.86, b: 0.98, intensity: 1.32, squashY: 0.86, emitterColor: 0x5aeaff, emitterRadius: 120, emitterIntensity: 1.0, seed: 2.3 },
  // 西翼圣卷案台（冷青水晶微光）
  { x: -575, y: -110, radius: 195, r: 0.52, g: 0.86, b: 0.95, intensity: 0.95, squashY: 0.88, emitterColor: 0x70e8ff, emitterRadius: 74, emitterIntensity: 0.72, seed: 3.5 },
  // 西翼猫窝（暖桃炉灯）
  { x: -575, y: 112, radius: 175, r: 1.0, g: 0.68, b: 0.42, intensity: 0.82, squashY: 0.9, seed: 4.1 },
  // 东翼星烬祭坛（琥珀金辉）
  { x: 565, y: -10, radius: 245, r: 1.0, g: 0.74, b: 0.32, intensity: 1.22, squashY: 0.86, emitterColor: 0xffc44d, emitterRadius: 96, emitterIntensity: 0.92, seed: 5.2 },
  // 南翼死斗石碑（幽紫雷烬）
  { x: -205, y: 375, radius: 190, r: 0.68, g: 0.46, b: 0.98, intensity: 0.96, squashY: 0.86, emitterColor: 0xb982ff, emitterRadius: 76, emitterIntensity: 0.76, seed: 6.4 },
  // 北翼石阶两侧 & 中央御毯两对锻铁火盆
  { x: -112, y: -272, radius: 155, r: 1.0, g: 0.66, b: 0.28, intensity: 0.92, squashY: 0.88, emitterColor: 0xffa838, emitterRadius: 58, emitterIntensity: 0.68, seed: 7.1 },
  { x: 112, y: -272, radius: 155, r: 1.0, g: 0.66, b: 0.28, intensity: 0.92, squashY: 0.88, emitterColor: 0xffa838, emitterRadius: 58, emitterIntensity: 0.68, seed: 7.9 },
  { x: -340, y: -120, radius: 145, r: 1.0, g: 0.64, b: 0.26, intensity: 0.82, squashY: 0.88, seed: 8.4 },
  { x: 340, y: -120, radius: 145, r: 1.0, g: 0.64, b: 0.26, intensity: 0.82, squashY: 0.88, seed: 9.2 },
  // 演武场标靶角暖灯
  { x: 205, y: 300, radius: 160, r: 1.0, g: 0.66, b: 0.30, intensity: 0.80, squashY: 0.88, seed: 9.8 },
  // V1.9 点亮：东翼淬烬铁匠铺暖红锻炉光
  { x: 705, y: -112, radius: 225, r: 1.0, g: 0.48, b: 0.16, intensity: 1.24, squashY: 0.84, emitterColor: 0xff7b28, emitterRadius: 88, emitterIntensity: 0.92, seed: 10.6 },
  // V1.9 点亮：西翼猫神祈愿龛暖桃烛光
  { x: -712, y: 108, radius: 175, r: 1.0, g: 0.72, b: 0.64, intensity: 0.96, squashY: 0.88, emitterColor: 0xffc0b4, emitterRadius: 62, emitterIntensity: 0.68, seed: 11.4 }
];

/** 判断一点（按内缩半径）是否位于五翼石台任意一块可行走矩形内 */
export function isPointInsideCamp(x: number, y: number, radius = 0): boolean {
  for (const rect of CAMP_WALKABLE_RECTS) {
    if (
      x >= rect.x + radius &&
      x <= rect.x + rect.w - radius &&
      y >= rect.y + radius &&
      y <= rect.y + rect.h - radius
    ) {
      return true;
    }
  }
  return false;
}

/**
 * 将角色坐标平滑夹持进「十字星庭」五翼联合可行走区域内：
 * - 若已在任意一翼内直接原样返回；
 * - 否则投影至距离最近的内缩矩形边界点，绝不卡墙或飞出悬崖。
 */
export function clampPointToCamp(x: number, y: number, radius: number): { x: number; y: number } {
  if (isPointInsideCamp(x, y, radius)) {
    return { x, y };
  }
  let bestX = x;
  let bestY = y;
  let bestDistSq = Infinity;
  for (const rect of CAMP_WALKABLE_RECTS) {
    const minX = rect.x + radius;
    const maxX = rect.x + rect.w - radius;
    const minY = rect.y + radius;
    const maxY = rect.y + rect.h - radius;
    const cx = Math.max(minX, Math.min(maxX, x));
    const cy = Math.max(minY, Math.min(maxY, y));
    const dx = x - cx;
    const dy = y - cy;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = cx;
      bestY = cy;
    }
  }
  return { x: bestX, y: bestY };
}

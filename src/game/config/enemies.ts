import type { EnemyConfig, EnemyId } from '../types';

/**
 * 怪物数值配置表
 */
export const ENEMY_CONFIGS: Record<EnemyId, EnemyConfig> = {
  slime: {
    id: 'slime',
    name: '毒液史莱姆',
    spriteFrames: ['slime_0', 'slime_1'],
    baseHp: 28,
    speed: 68,
    damage: 10,
    radius: 15,
    scale: 2.3,
    xpValue: 6,
    knockbackResist: 0.1
  },
  bat: {
    id: 'bat',
    name: '暗夜血蝠',
    spriteFrames: ['bat_0', 'bat_1'],
    baseHp: 24,
    speed: 108,
    damage: 10,
    radius: 14,
    scale: 2.2,
    xpValue: 8,
    knockbackResist: 0.08
  },
  skeleton: {
    id: 'skeleton',
    name: '骸骨射手',
    spriteFrames: ['skeleton_0', 'skeleton_1'],
    baseHp: 48,
    speed: 82,
    damage: 12,
    radius: 15,
    scale: 2.3,
    xpValue: 13,
    knockbackResist: 0.28
  },
  knight: {
    id: 'knight',
    name: '黑铁盾骑',
    spriteFrames: ['knight_0', 'knight_1'],
    baseHp: 145,
    speed: 74,
    damage: 18,
    radius: 20,
    scale: 2.5,
    xpValue: 28,
    knockbackResist: 0.72
  },
  // [PLACEHOLDER · 待试玩] 辅助怪：不主动进攻，靠光环减伤与周期治疗逼迫玩家优先处理
  acolyte: {
    id: 'acolyte',
    name: '执灯侍僧',
    spriteFrames: ['acolyte_0', 'acolyte_1'],
    baseHp: 40,
    speed: 96,
    damage: 8,
    radius: 14,
    scale: 2.3,
    xpValue: 16,
    knockbackResist: 0.05
  },
  boss_bell: {
    id: 'boss_bell',
    name: '司钟修道士 · 莫尔斯',
    spriteFrames: ['boss_bell_0', 'boss_bell_1'],
    baseHp: 2100,
    speed: 78,
    damage: 18,
    radius: 30,
    scale: 3.3,
    xpValue: 180,
    knockbackResist: 0.88,
    isBoss: true
  },
  boss_warden: {
    id: 'boss_warden',
    name: '寒霜圣骸领主 · 维克托',
    spriteFrames: ['boss_warden_0', 'boss_warden_1'],
    baseHp: 3600,
    speed: 88,
    damage: 21,
    radius: 32,
    scale: 3.45,
    xpValue: 220,
    knockbackResist: 0.92,
    isBoss: true
  },
  boss_reaper: {
    id: 'boss_reaper',
    name: '深渊死神 · 卡尔萨斯',
    spriteFrames: ['boss_reaper_0', 'boss_reaper_1'],
    baseHp: 6200,
    speed: 100,
    damage: 24,
    radius: 34,
    scale: 3.6,
    xpValue: 260,
    knockbackResist: 0.94,
    isBoss: true
  },
  boss_eye: {
    id: 'boss_eye',
    name: '尤格之瞳 · 裂隙投影',
    spriteFrames: ['boss_eye_0', 'boss_eye_1'],
    baseHp: 9200,
    speed: 108,
    damage: 28,
    radius: 36,
    scale: 3.7,
    xpValue: 360,
    knockbackResist: 0.96,
    isBoss: true
  },
  boss_sirena: {
    id: 'boss_sirena',
    name: '溺海唱诗长 · 塞壬娜',
    spriteFrames: ['boss_sirena_0', 'boss_sirena_1'],
    baseHp: 12800,
    speed: 104,
    damage: 29,
    radius: 35,
    scale: 3.7,
    xpValue: 420,
    knockbackResist: 0.96,
    isBoss: true
  },
  boss_mara: {
    id: 'boss_mara',
    name: '茧壳织梦者 · 玛拉',
    spriteFrames: ['boss_mara_0', 'boss_mara_1'],
    baseHp: 16500,
    speed: 108,
    damage: 31,
    radius: 35,
    scale: 3.7,
    xpValue: 500,
    knockbackResist: 0.96,
    isBoss: true
  },
  boss_august: {
    id: 'boss_august',
    name: '铁律观测者 · 奥古斯特残影',
    spriteFrames: ['boss_august_0', 'boss_august_1'],
    baseHp: 20500,
    speed: 112,
    damage: 33,
    radius: 36,
    scale: 3.8,
    xpValue: 600,
    knockbackResist: 0.97,
    isBoss: true
  },
  boss_chorus: {
    id: 'boss_chorus',
    name: '无瞳圣歌 · 八目共鸣体',
    spriteFrames: ['boss_chorus_0', 'boss_chorus_1'],
    baseHp: 25000,
    speed: 106,
    damage: 35,
    radius: 38,
    scale: 3.8,
    xpValue: 720,
    knockbackResist: 0.97,
    isBoss: true
  },
  boss_mother: {
    id: 'boss_mother',
    name: '尤格之瞳 · 沉眠母神本体',
    spriteFrames: ['boss_mother_0', 'boss_mother_1'],
    baseHp: 34000,
    speed: 98,
    damage: 38,
    radius: 42,
    scale: 4.1,
    xpValue: 1200,
    knockbackResist: 0.98,
    isBoss: true
  },
  boss_valgoth: {
    id: 'boss_valgoth',
    name: '裂穹盲主 · 瓦尔戈斯',
    spriteFrames: ['boss_mother_0', 'boss_mother_1'],
    baseHp: 29500,
    speed: 112,
    damage: 42,
    radius: 44,
    scale: 4.2,
    xpValue: 1800,
    knockbackResist: 0.99,
    isBoss: true
  },
  boss_vesper: {
    id: 'boss_vesper',
    name: '未落晚钟 · 韦斯珀',
    spriteFrames: ['boss_august_0', 'boss_august_1'],
    baseHp: 13800,
    speed: 96,
    damage: 36,
    radius: 38,
    scale: 3.9,
    xpValue: 960,
    knockbackResist: 0.97,
    isBoss: true
  },
  boss_orig_bell: {
    id: 'boss_orig_bell',
    name: '三联圣骸 · 司夜原钟',
    spriteFrames: ['boss_mother_0', 'boss_mother_1'],
    baseHp: 21500,
    speed: 82,
    damage: 40,
    radius: 46,
    scale: 4.4,
    xpValue: 1600,
    knockbackResist: 0.99,
    isBoss: true
  },
  drowned_acolyte: {
    id: 'drowned_acolyte',
    name: '溺海颂灯僧',
    spriteFrames: ['drowned_acolyte_0', 'drowned_acolyte_1'],
    baseHp: 58,
    speed: 92,
    damage: 10,
    radius: 15,
    scale: 2.4,
    xpValue: 22,
    knockbackResist: 0.08,
    isBoss: false
  },
  silk_skeleton: {
    id: 'silk_skeleton',
    name: '茧丝弩骨',
    spriteFrames: ['silk_skeleton_0', 'silk_skeleton_1'],
    baseHp: 64,
    speed: 80,
    damage: 13,
    radius: 15,
    scale: 2.4,
    xpValue: 24,
    knockbackResist: 0.30,
    isBoss: false
  },
  brass_sentinel: {
    id: 'brass_sentinel',
    name: '逆星铜卫',
    spriteFrames: ['brass_sentinel_0', 'brass_sentinel_1'],
    baseHp: 175,
    speed: 70,
    damage: 20,
    radius: 21,
    scale: 2.6,
    xpValue: 38,
    knockbackResist: 0.78,
    isBoss: false
  },
  tide_choirist: {
    id: 'tide_choirist',
    name: '潮歌水妖',
    spriteFrames: ['tide_choirist_0', 'tide_choirist_1'],
    baseHp: 78,
    speed: 84,
    damage: 14,
    radius: 16,
    scale: 2.55,
    xpValue: 30,
    knockbackResist: 0.25,
    isBoss: false
  },
  prism_eye: {
    id: 'prism_eye',
    name: '棱镜观测眼',
    spriteFrames: ['prism_eye_0', 'prism_eye_1'],
    baseHp: 88,
    speed: 58,
    damage: 18,
    radius: 17,
    scale: 2.5,
    xpValue: 36,
    knockbackResist: 0.45,
    isBoss: false
  },
  dream_moth: {
    id: 'dream_moth',
    name: '忘却梦蛾',
    spriteFrames: ['dream_moth_0', 'dream_moth_1'],
    baseHp: 96,
    speed: 94,
    damage: 15,
    radius: 16,
    scale: 2.6,
    xpValue: 40,
    knockbackResist: 0.22,
    isBoss: false
  },
  burrow_worm: {
    id: 'burrow_worm',
    name: '潜渊噬土虫',
    spriteFrames: ['slime_0', 'slime_1'],
    baseHp: 62,
    speed: 78,
    damage: 14,
    radius: 16,
    scale: 2.35,
    xpValue: 24,
    knockbackResist: 0.4,
    isBoss: false
  },
  tether_prism: {
    id: 'tether_prism',
    name: '裂隙双生柱',
    spriteFrames: ['prism_eye_0', 'prism_eye_1'],
    baseHp: 72,
    speed: 62,
    damage: 15,
    radius: 16,
    scale: 2.3,
    xpValue: 30,
    knockbackResist: 0.5,
    isBoss: false
  },
  mirror_warden: {
    id: 'mirror_warden',
    name: '镜面反弹盾卫',
    spriteFrames: ['knight_0', 'knight_1'],
    baseHp: 82,
    speed: 74,
    damage: 14,
    radius: 17,
    scale: 2.55,
    xpValue: 32,
    knockbackResist: 0.65,
    isBoss: false
  },
  gulper_sac: {
    id: 'gulper_sac',
    name: '吞弹肥囊怪',
    spriteFrames: ['slime_0', 'slime_1'],
    baseHp: 74,
    speed: 68,
    damage: 13,
    radius: 18,
    scale: 2.5,
    xpValue: 30,
    knockbackResist: 0.45,
    isBoss: false
  },
  mine_weaver: {
    id: 'mine_weaver',
    name: '拖线布雷蛛',
    spriteFrames: ['silk_skeleton_0', 'silk_skeleton_1'],
    baseHp: 56,
    speed: 108,
    damage: 13,
    radius: 15,
    scale: 2.35,
    xpValue: 26,
    knockbackResist: 0.18,
    isBoss: false
  },
  effigy_binder: {
    id: 'effigy_binder',
    name: '替死纸偶师',
    spriteFrames: ['acolyte_0', 'acolyte_1'],
    baseHp: 52,
    speed: 78,
    damage: 10,
    radius: 15,
    scale: 2.4,
    xpValue: 34,
    knockbackResist: 0.12,
    isBoss: false
  }
};

export interface StageEncounterConfig {
  enemyCountMin: number;
  enemyCountMax: number;
  hpMultiplier: number;
  pool: Array<{ id: EnemyId; weight: number }>;
  bossConfig: {
    id: EnemyId;
    name: string;
    hp: number;
    scale: number;
    radius: number;
    adds: EnemyId[];
  };
}

/**
 * 按地牢层数动态生成战斗房怪物池与关底 Boss 配置
 */
export function getStageEncounterConfig(stageNumber: number): StageEncounterConfig {
  const scaleFactor = 1 + (stageNumber - 1) * 0.45;

  if (stageNumber === 1) {
    return {
      enemyCountMin: 6,
      enemyCountMax: 10,
      hpMultiplier: 1.08,
      pool: [
        { id: 'slime', weight: 5 },
        { id: 'bat', weight: 4 },
        { id: 'skeleton', weight: 3 }
      ],
      bossConfig: {
        id: 'boss_bell',
        name: '司钟修道士 · 莫尔斯',
        hp: 2100,
        scale: 3.3,
        radius: 30,
        adds: ['slime', 'bat']
      }
    };
  }

  if (stageNumber === 2) {
    return {
      enemyCountMin: 8,
      enemyCountMax: 13,
      hpMultiplier: 1.58,
      pool: [
        { id: 'bat', weight: 4 },
        { id: 'skeleton', weight: 4 },
        { id: 'knight', weight: 3 },
        { id: 'burrow_worm', weight: 2 },
        { id: 'acolyte', weight: 1 }
      ],
      bossConfig: {
        id: 'boss_warden',
        name: '寒霜圣骸领主 · 维克托',
        hp: 3600,
        scale: 3.45,
        radius: 32,
        adds: ['skeleton', 'bat']
      }
    };
  }

  if (stageNumber === 3) {
    return {
      enemyCountMin: 11,
      enemyCountMax: 16,
      hpMultiplier: scaleFactor * 1.15,
    pool: [
      { id: 'bat', weight: 3 },
      { id: 'skeleton', weight: 4 },
      { id: 'knight', weight: 4 },
      { id: 'mine_weaver', weight: 3 },
      { id: 'burrow_worm', weight: 2 },
      { id: 'acolyte', weight: 1 }
    ],
    bossConfig: {
      id: 'boss_reaper',
        name: '深渊死神 · 卡尔萨斯',
        hp: 6200,
        scale: 3.6,
        radius: 34,
        adds: ['skeleton', 'knight']
      }
    };
  }

  if (stageNumber === 4) {
    return {
      enemyCountMin: 12,
      enemyCountMax: 16,
      hpMultiplier: scaleFactor * 1.48,
      pool: [
        { id: 'bat', weight: 2 },
        { id: 'skeleton', weight: 4 },
        { id: 'knight', weight: 3 },
        { id: 'mirror_warden', weight: 2 },
        { id: 'burrow_worm', weight: 2 },
        { id: 'prism_eye', weight: 2 },
        { id: 'acolyte', weight: 1 }
      ],
      bossConfig: {
        id: 'boss_eye',
        name: '尤格之瞳 · 裂隙投影',
        hp: 9200,
        scale: 3.7,
        radius: 36,
        adds: ['skeleton', 'knight']
      }
    };
  }

  if (stageNumber === 5) {
    return {
      enemyCountMin: 14,
      enemyCountMax: 19,
      hpMultiplier: scaleFactor * 1.58,
      pool: [
        { id: 'drowned_acolyte', weight: 3 },
        { id: 'tide_choirist', weight: 4 },
        { id: 'gulper_sac', weight: 3 },
        { id: 'tether_prism', weight: 2 },
        { id: 'skeleton', weight: 3 },
        { id: 'knight', weight: 3 },
        { id: 'bat', weight: 2 }
      ],
      bossConfig: {
        id: 'boss_sirena',
        name: '溺海唱诗长 · 塞壬娜',
        hp: 12800,
        scale: 3.7,
        radius: 35,
        adds: ['drowned_acolyte', 'tide_choirist']
      }
    };
  }

  if (stageNumber === 6) {
    return {
      enemyCountMin: 13,
      enemyCountMax: 17,
      hpMultiplier: scaleFactor * 1.68,
      pool: [
        { id: 'silk_skeleton', weight: 4 },
        { id: 'mine_weaver', weight: 3 },
        { id: 'gulper_sac', weight: 2 },
        { id: 'burrow_worm', weight: 2 },
        { id: 'tide_choirist', weight: 3 },
        { id: 'drowned_acolyte', weight: 2 },
        { id: 'knight', weight: 3 }
      ],
      bossConfig: {
        id: 'boss_mara',
        name: '茧壳织梦者 · 玛拉',
        hp: 16500,
        scale: 3.7,
        radius: 35,
        adds: ['silk_skeleton', 'tide_choirist']
      }
    };
  }

  if (stageNumber === 7) {
    return {
      enemyCountMin: 13,
      enemyCountMax: 17,
      hpMultiplier: scaleFactor * 1.78,
      pool: [
        { id: 'brass_sentinel', weight: 3 },
        { id: 'mirror_warden', weight: 3 },
        { id: 'effigy_binder', weight: 2 },
        { id: 'prism_eye', weight: 3 },
        { id: 'tether_prism', weight: 2 },
        { id: 'silk_skeleton', weight: 3 },
        { id: 'acolyte', weight: 2 }
      ],
      bossConfig: {
        id: 'boss_august',
        name: '铁律观测者 · 奥古斯特残影',
        hp: 20500,
        scale: 3.8,
        radius: 36,
        adds: ['brass_sentinel', 'prism_eye']
      }
    };
  }

  if (stageNumber === 8) {
    return {
      enemyCountMin: 13,
      enemyCountMax: 18,
      hpMultiplier: scaleFactor * 1.88,
      pool: [
        { id: 'prism_eye', weight: 3 },
        { id: 'dream_moth', weight: 4 },
        { id: 'effigy_binder', weight: 2 },
        { id: 'tether_prism', weight: 2 },
        { id: 'brass_sentinel', weight: 3 },
        { id: 'drowned_acolyte', weight: 2 }
      ],
      bossConfig: {
        id: 'boss_chorus',
        name: '无瞳圣歌 · 八目共鸣体',
        hp: 25000,
        scale: 3.8,
        radius: 38,
        adds: ['prism_eye', 'dream_moth']
      }
    };
  }

  if (stageNumber === 9) {
    return {
      enemyCountMin: 16,
      enemyCountMax: 22,
      hpMultiplier: scaleFactor * 1.98,
      pool: [
        { id: 'dream_moth', weight: 4 },
        { id: 'prism_eye', weight: 4 },
        { id: 'mirror_warden', weight: 2 },
        { id: 'effigy_binder', weight: 2 },
        { id: 'brass_sentinel', weight: 3 },
        { id: 'silk_skeleton', weight: 2 },
        { id: 'drowned_acolyte', weight: 2 }
      ],
      bossConfig: {
        id: 'boss_mother',
        name: '尤格之瞳 · 沉眠母神本体',
        hp: 34000,
        scale: 4.1,
        radius: 42,
        adds: ['dream_moth', 'prism_eye']
      }
    };
  }

  if (stageNumber === 10) {
    return {
      enemyCountMin: 1,
      enemyCountMax: 1,
      hpMultiplier: scaleFactor * 1.4,
      pool: [{ id: 'prism_eye', weight: 1 }],
      bossConfig: {
        id: 'boss_valgoth',
        name: '裂穹盲主 · 瓦尔戈斯',
        hp: 29500,
        scale: 4.2,
        radius: 44,
        adds: []
      }
    };
  }

  const endlessMod = stageNumber % 3;
  return {
    enemyCountMin: Math.min(18, 9 + stageNumber),
    enemyCountMax: Math.min(24, 14 + stageNumber),
    hpMultiplier: scaleFactor * 1.26,
    pool: [
      { id: 'drowned_acolyte', weight: 2 },
      { id: 'silk_skeleton', weight: 3 },
      { id: 'brass_sentinel', weight: 3 },
      { id: 'mirror_warden', weight: 2 },
      { id: 'gulper_sac', weight: 2 },
      { id: 'mine_weaver', weight: 2 },
      { id: 'effigy_binder', weight: 2 },
      { id: 'tide_choirist', weight: 3 },
      { id: 'prism_eye', weight: 3 },
      { id: 'dream_moth', weight: 3 },
      { id: 'knight', weight: 2 },
      { id: 'bat', weight: 2 }
    ],
    bossConfig: endlessMod === 0
      ? {
          id: 'boss_mara',
          name: `茧壳织梦者 · 织梦回响 (${stageNumber}层)`,
          hp: Math.round(6800 + (stageNumber - 6) * 1750),
          scale: 3.7,
          radius: 35,
          adds: ['silk_skeleton', 'tide_choirist']
        }
      : endlessMod === 1
        ? {
            id: 'boss_sirena',
            name: `溺海唱诗长 · 深潮回响 (${stageNumber}层)`,
            hp: Math.round(6800 + (stageNumber - 6) * 1750),
            scale: 3.7,
            radius: 35,
            adds: ['drowned_acolyte', 'tide_choirist']
          }
        : {
            id: 'boss_eye',
            name: `尤格之瞳 · 深潮显形 (${stageNumber}层)`,
            hp: Math.round(6800 + (stageNumber - 6) * 1750),
            scale: 3.7,
            radius: 36,
            adds: ['prism_eye', 'dream_moth']
          }
  };
}

/**
 * 战斗房怪物组合的站位方式
 * cover：躲在石柱/木箱后面（射手巢）；edge：贴墙远端；flank：左右两翼；scatter：随机散布
 */
export type PlacementKind = 'cover' | 'edge' | 'flank' | 'scatter';

export interface EncounterGroup {
  id: EnemyId;
  count: number;
  placement: PlacementKind;
}

export interface EncounterRecipe {
  id: string;
  minStage: number;
  groups: EncounterGroup[];
}

/**
 * 手写的怪物组合（替代纯随机抽怪），让每种掩体布局都有针对性的站位压力
 * 数量为 [PLACEHOLDER · 待试玩]，假设：单间房 15~35 秒清完
 */
export const ENCOUNTER_RECIPES: EncounterRecipe[] = [
  { id: 'sniper_nest', minStage: 1, groups: [{ id: 'skeleton', count: 2, placement: 'cover' }, { id: 'slime', count: 4, placement: 'scatter' }] },
  { id: 'bat_swarm', minStage: 1, groups: [{ id: 'bat', count: 5, placement: 'edge' }, { id: 'slime', count: 2, placement: 'scatter' }] },
  { id: 'wax_tide', minStage: 1, groups: [{ id: 'slime', count: 6, placement: 'edge' }, { id: 'bat', count: 2, placement: 'flank' }] },
  // 第 1 层就让玩家见到「执灯侍僧」，尽早建立「先打辅助」的目标优先级
  { id: 'novice_rite', minStage: 1, groups: [{ id: 'acolyte', count: 1, placement: 'cover' }, { id: 'skeleton', count: 1, placement: 'cover' }, { id: 'slime', count: 3, placement: 'scatter' }] },
  { id: 'shield_line', minStage: 2, groups: [{ id: 'knight', count: 2, placement: 'flank' }, { id: 'skeleton', count: 2, placement: 'cover' }, { id: 'bat', count: 2, placement: 'edge' }] },
  { id: 'lantern_rite', minStage: 2, groups: [{ id: 'acolyte', count: 1, placement: 'cover' }, { id: 'knight', count: 1, placement: 'flank' }, { id: 'skeleton', count: 2, placement: 'cover' }] },
  { id: 'mixed_hunt', minStage: 3, groups: [{ id: 'acolyte', count: 1, placement: 'cover' }, { id: 'skeleton', count: 3, placement: 'cover' }, { id: 'knight', count: 2, placement: 'flank' }, { id: 'bat', count: 2, placement: 'edge' }] },
  // R8 第二幕~第三幕专属遭遇配方（[R8 Balance] 适度加厚至 8~10 只拉开中后期节奏层次）
  { id: 'tidal_choir', minStage: 5, groups: [{ id: 'drowned_acolyte', count: 2, placement: 'cover' }, { id: 'tide_choirist', count: 2, placement: 'flank' }, { id: 'skeleton', count: 2, placement: 'cover' }, { id: 'bat', count: 2, placement: 'edge' }] },
  { id: 'cocoon_ambush', minStage: 6, groups: [{ id: 'silk_skeleton', count: 3, placement: 'cover' }, { id: 'tide_choirist', count: 2, placement: 'edge' }, { id: 'knight', count: 2, placement: 'flank' }, { id: 'drowned_acolyte', count: 1, placement: 'cover' }] },
  { id: 'prism_crossfire', minStage: 7, groups: [{ id: 'prism_eye', count: 3, placement: 'edge' }, { id: 'brass_sentinel', count: 2, placement: 'flank' }, { id: 'silk_skeleton', count: 3, placement: 'cover' }, { id: 'acolyte', count: 1, placement: 'cover' }] },
  { id: 'belfry_vigil', minStage: 8, groups: [{ id: 'dream_moth', count: 3, placement: 'flank' }, { id: 'prism_eye', count: 3, placement: 'edge' }, { id: 'brass_sentinel', count: 2, placement: 'flank' }, { id: 'drowned_acolyte', count: 1, placement: 'cover' }] },
  { id: 'dream_choir', minStage: 9, groups: [{ id: 'dream_moth', count: 4, placement: 'scatter' }, { id: 'prism_eye', count: 3, placement: 'edge' }, { id: 'brass_sentinel', count: 2, placement: 'flank' }, { id: 'drowned_acolyte', count: 1, placement: 'cover' }] }
];

export interface StageModifier {
  id: string;
  name: string;
  desc: string;
}

/**
 * 无尽模式挑战规则：首次通关后，第 4 层起每层随机生效一条
 */
export const ENDLESS_MODIFIERS: StageModifier[] = [
  { id: 'elite_surge', name: '精英横行', desc: '出现精英守卫的概率翻倍' },
  { id: 'frenzy', name: '狂潮', desc: '魔物移动速度 +15%' },
  { id: 'no_mercy', name: '无情', desc: '魔物伤害 +25%' },
  { id: 'ironhide', name: '铁壁', desc: '魔物生命 +25%' }
];

/**
 * V4.1 生态位配额刷怪器（混沌模式 C1-C5 跨幕全随机混编）
 * 严格按「前排肉盾 / 远程弹幕 / 机动突袭 / 机制辅助」配额抽选，杜绝全屏盾墙或治疗永动机
 */
const CHAOS_ROLE_FRONTLINE: EnemyId[] = ['knight', 'brass_sentinel', 'mirror_warden'];
const CHAOS_ROLE_RANGED: EnemyId[] = ['skeleton', 'silk_skeleton', 'tide_choirist', 'prism_eye', 'gulper_sac'];
const CHAOS_ROLE_SKIRMISHER: EnemyId[] = ['slime', 'bat', 'dream_moth', 'burrow_worm', 'mine_weaver'];
const CHAOS_ROLE_SUPPORT: EnemyId[] = ['acolyte', 'drowned_acolyte', 'tether_prism', 'effigy_binder'];

export function buildChaosRoomRoster(
  chaosStage: number,
  rngNext: () => number
): Array<{ id: EnemyId; placement: PlacementKind }> {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rngNext() * arr.length)] ?? arr[0];
  const out: Array<{ id: EnemyId; placement: PlacementKind }> = [];
  const frontCount = chaosStage >= 4 ? 2 : 1;
  const rangedCount = Math.min(4, 2 + Math.floor(chaosStage / 2));
  const skirmCount = Math.min(4, 2 + Math.floor((chaosStage + 1) / 2));
  const supportCount = chaosStage >= 2 ? 1 : 0;

  for (let i = 0; i < frontCount; i++) {
    out.push({ id: pick(CHAOS_ROLE_FRONTLINE), placement: 'flank' });
  }
  for (let i = 0; i < rangedCount; i++) {
    out.push({ id: pick(CHAOS_ROLE_RANGED), placement: i % 2 === 0 ? 'cover' : 'edge' });
  }
  for (let i = 0; i < skirmCount; i++) {
    out.push({ id: pick(CHAOS_ROLE_SKIRMISHER), placement: 'scatter' });
  }
  for (let i = 0; i < supportCount; i++) {
    out.push({ id: pick(CHAOS_ROLE_SUPPORT), placement: 'cover' });
  }
  return out;
}

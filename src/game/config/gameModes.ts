/**
 * V4.0a 双模式架构配置（剧情巡礼 Story + 随机轮回 Random）
 * - 解锁方案 α：通关第一幕（S3）解锁基础随机模式；全通 S10 解锁终局混沌双词缀与裂穹混池
 * - Boss × Arena 解耦混搭矩阵 + 10 条真机制词缀（改变实战策略，零新增贴图负担）
 * - 5 拍无阻塞场景教学定义（ftue_flags 持久化销账，老手自然触发即消失）
 */
import type { EnemyId, MetaSaveData, StageThemeId } from '../types';

export type GameModeId = 'story' | 'random';

export type FtueFlagId =
  | 'move'
  | 'dash'
  | 'pounce'
  | 'relic'
  | 'sanity'
  | 'room_ward_totem'
  | 'room_blackout_brazier'
  | 'room_bounty_mark'
  | 'room_linked_twins'
  | 'boss_ward'
  | 'build_drawer';

export interface FtueBeatDef {
  id: FtueFlagId;
  title: string;
  hint: string;
  touchHint: string;
}

export const FTUE_BEATS: Record<FtueFlagId, FtueBeatDef> = {
  move: {
    id: 'move',
    title: '移动与攻击',
    hint: 'WASD 移动 · 方向键/鼠标射击（试着走位避开敌人）',
    touchHint: '拖动左摇杆移动 · 右摇杆/自动瞄准射击'
  },
  dash: {
    id: 'dash',
    title: '闪避 / 主动技',
    hint: '按 Shift 或右键释放英雄主动技 / 闪避冲锋',
    touchHint: '点右下角主动技能钮释放闪避 / 职业技'
  },
  pounce: {
    id: 'pounce',
    title: '猫扑清弹',
    hint: '弹幕逼近时按 Space 狸花猫扑出清除敌弹',
    touchHint: '弹幕逼近时点右下角「猫扑」清除敌弹'
  },
  relic: {
    id: 'relic',
    title: '唯一遗物 & 镀金',
    hint: '所有遗物皆为唯一机制（不升阶不重复）· 余烬坊可镀金 ×1.35',
    touchHint: '所有遗物皆为唯一机制（不升阶不重复）· 余烬坊可镀金 ×1.35'
  },
  sanity: {
    id: 'sanity',
    title: '心智与小鱼干',
    hint: '心智偏低时按 C 喂猫稳住心神，防止古神低语反噬',
    touchHint: '心智偏低时点右下角「鱼干」喂猫稳住心神'
  },
  room_ward_totem: {
    id: 'room_ward_totem',
    title: '护盾骨碑',
    hint: '新机制：先打碎场地骨碑，解除全房怪减伤并短暂眩晕',
    touchHint: '新机制：先打碎场地骨碑，解除全房怪减伤并短暂眩晕'
  },
  room_blackout_brazier: {
    id: 'room_blackout_brazier',
    title: '熄灯暗幕',
    hint: '新机制：靠近或射击冷金萤光铜盆，全部点亮驱散暗幕',
    touchHint: '新机制：靠近或射击冷金萤光铜盆，全部点亮驱散暗幕'
  },
  room_bounty_mark: {
    id: 'room_bounty_mark',
    title: '悬赏首杀',
    hint: '新机制：优先击杀金标悬赏怪，赢取双倍余烬与回温',
    touchHint: '新机制：优先击杀金标悬赏怪，赢取双倍余烬与回温'
  },
  room_linked_twins: {
    id: 'room_linked_twins',
    title: '双生锁链',
    hint: '新机制：红链双怪靠近会减伤回血，击杀其一触发断链反噬',
    touchHint: '新机制：红链双怪靠近会减伤回血，击杀其一触发断链反噬'
  },
  boss_ward: {
    id: 'boss_ward',
    title: '首领剧场护壳',
    hint: '首领自带护壳减伤 · 解开房间剧场机制破防可大幅提速',
    touchHint: '首领自带护壳减伤 · 解开房间剧场机制破防可大幅提速'
  },
  build_drawer: {
    id: 'build_drawer',
    title: '构筑抽屉',
    hint: '点左上角「构筑」或按 B 可展开已持遗物、联动与誓约详情',
    touchHint: '点左上角「构筑」可展开已持遗物、联动与誓约详情'
  }
};

export function getFtueBeatHint(id: FtueFlagId, isTouch: boolean): string {
  const def = FTUE_BEATS[id];
  return isTouch ? def.touchHint : def.hint;
}

export type BossMutatorId =
  | 'echo_bell'
  | 'frost_wake'
  | 'mirror_phase'
  | 'haste_pulse'
  | 'twin_volley'
  | 'volatile_adds'
  | 'gravity_tug'
  | 'ward_cycle'
  | 'ember_brand'
  | 'chaos_arena';

export interface BossMutatorDef {
  id: BossMutatorId;
  name: string;
  shortDesc: string;
  color: string;
  chaosOnly?: boolean;
}

export const BOSS_MUTATOR_DEFS: Record<BossMutatorId, BossMutatorDef> = {
  echo_bell: {
    id: 'echo_bell',
    name: '铜钟回响',
    shortDesc: '周期震出小型破钟震波环',
    color: '#F2D28B'
  },
  frost_wake: {
    id: 'frost_wake',
    name: '凛冬余迹',
    shortDesc: '移动身后每隔数秒留下寒霜迟缓圈',
    color: '#8FD4DE'
  },
  mirror_phase: {
    id: 'mirror_phase',
    name: '镜相折跃',
    shortDesc: '半血与残血时闪现换位并留虚影弹',
    color: '#D8B4FE'
  },
  haste_pulse: {
    id: 'haste_pulse',
    name: '失律加速',
    shortDesc: '低于半血时移速与攻频周期性提升',
    color: '#E0863B'
  },
  twin_volley: {
    id: 'twin_volley',
    name: '双生齐射',
    shortDesc: '周期额外向玩家两侧齐射 2 枚追击弹',
    color: '#ffbe55'
  },
  volatile_adds: {
    id: 'volatile_adds',
    name: '爆裂随从',
    shortDesc: '击败随从原地引发微型预警爆环',
    color: '#D94E45'
  },
  gravity_tug: {
    id: 'gravity_tug',
    name: '星渊牵引',
    shortDesc: '每 7s 轻微拉扯玩家向 Boss 靠拢',
    color: '#C77DFF'
  },
  ward_cycle: {
    id: 'ward_cycle',
    name: '周期护膜',
    shortDesc: '每 10s 张开 2.5s 减伤护膜',
    color: '#7bf5ff'
  },
  ember_brand: {
    id: 'ember_brand',
    name: '余烬烙印',
    shortDesc: '每 5.5s 在脚下落下预警火圈',
    color: '#ff8a5b'
  },
  chaos_arena: {
    id: 'chaos_arena',
    name: '裂界异变',
    shortDesc: '终局混沌：强行扭曲剧场与双词缀压制',
    color: '#ff5c93',
    chaosOnly: true
  }
};

export const NORMAL_BOSS_MUTATOR_IDS: BossMutatorId[] = [
  'echo_bell',
  'frost_wake',
  'mirror_phase',
  'haste_pulse',
  'twin_volley',
  'volatile_adds',
  'gravity_tug',
  'ward_cycle',
  'ember_brand'
];

export const RANDOM_BOSS_POOL: EnemyId[] = [
  'boss_bell',
  'boss_warden',
  'boss_reaper',
  'boss_eye',
  'boss_sirena',
  'boss_mara',
  'boss_august',
  'boss_chorus',
  'boss_mother'
];

export const RANDOM_THEME_POOL: StageThemeId[] = [
  'crypt',
  'ossuary',
  'abyss',
  'rift',
  'tide',
  'cocoon',
  'observatory',
  'belfry',
  'dreamcore'
];

export const RANDOM_MAX_STAGE = 5;
export const CHAOS_MAX_STAGE = 7;

export const CHAOS_STAGE_NAMES: Record<number, string> = {
  1: '第一声 · 错位轮回',
  2: '第二声 · 逆潮骨廊',
  3: '第三声 · 断齿残影',
  4: '第四声 · 失序钟腹',
  5: '第五声 · 裂界余响',
  6: '第六声 · 逆蜡回廊',
  7: '第七声 · 钟腔合缝'
};

/** 方案 α：通关第一幕（S3）或老档有任意胜利/结局记录即解锁基础随机模式 */
export function isRandomModeUnlocked(save: MetaSaveData | null | undefined): boolean {
  if (!save) return false;
  if ((save.bestStage ?? 0) >= 4) return true;
  if ((save.victories ?? 0) >= 1) return true;
  if ((save.endingsUnlocked?.length ?? 0) > 0) return true;
  if ((save.maxAscensionCleared ?? 0) >= 1) return true;
  const acts = save.heroBestAct;
  if (acts && Object.values(acts).some((v) => (v ?? 0) >= 1)) return true;
  return false;
}

/** 终局混沌解锁：全通 S10（或结局/星蚀通关）后开启双词缀 + 裂界异变 */
export function isChaosTierUnlocked(save: MetaSaveData | null | undefined): boolean {
  if (!save) return false;
  if ((save.bestStage ?? 0) >= 10) return true;
  if ((save.victories ?? 0) >= 1) return true;
  if ((save.maxAscensionCleared ?? 0) >= 1) return true;
  if ((save.endingsUnlocked?.length ?? 0) > 0) return true;
  return false;
}

/**
 * Boss × Arena 解耦混搭矩阵：
 * 剔除少数视觉/体验冲突组合，保证每组跨界剧场都有有趣的空间解谜与清晰反制
 */
const ARENA_COMPAT_OVERRIDES: Partial<Record<EnemyId, EnemyId[]>> = {
  boss_eye: ['boss_eye', 'boss_bell', 'boss_warden', 'boss_reaper', 'boss_mother'], // 凝视扫射保留可挡视线的地标
  boss_sirena: ['boss_sirena', 'boss_bell', 'boss_warden', 'boss_august', 'boss_chorus', 'boss_mother']
};

export interface RandomBossEncounterPlan {
  bossId: EnemyId;
  arenaBossId: EnemyId;
  mutators: BossMutatorId[];
  arenaTag: string;
}

const ARENA_SHORT_NAMES: Partial<Record<EnemyId, string>> = {
  boss_bell: '悬钟圣堂',
  boss_warden: '融霜火狱',
  boss_reaper: '魂瓮祭坛',
  boss_eye: '日晷方尖阵',
  boss_sirena: '潮汐水道',
  boss_mara: '织机丝网',
  boss_august: '发条齿轮环',
  boss_chorus: '谐波符阵',
  boss_mother: '蚀锚星盘'
};

export function rollRandomBossEncounter(
  bossId: EnemyId,
  chaosUnlocked: boolean,
  rngNext: () => number
): RandomBossEncounterPlan {
  const compat = ARENA_COMPAT_OVERRIDES[bossId] ?? RANDOM_BOSS_POOL;
  const arenaBossId = compat[Math.floor(rngNext() * compat.length)] ?? bossId;
  const pool = [...NORMAL_BOSS_MUTATOR_IDS];
  const pickOne = (): BossMutatorId => {
    const idx = Math.floor(rngNext() * pool.length);
    return pool.splice(idx, 1)[0] ?? 'echo_bell';
  };
  const mutators: BossMutatorId[] = [pickOne()];
  if (chaosUnlocked && rngNext() < 0.65) {
    mutators.push(pickOne());
  }
  const tagParts = [ARENA_SHORT_NAMES[arenaBossId] ?? '异界剧场'];
  if (arenaBossId !== bossId) tagParts.push('跨界混搭');
  return {
    bossId,
    arenaBossId,
    mutators,
    arenaTag: tagParts.join(' · ')
  };
}

/** 确定性打乱随机模式 S1~S9 Boss 轮替顺序（确保同局 9 层零重复） */
export function buildRandomBossOrder(rngNext: () => number): EnemyId[] {
  const arr = [...RANDOM_BOSS_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rngNext() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

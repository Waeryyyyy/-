import type { MetaSaveData, MetaTalentId, RunSaveData } from '../types';

const META_STORAGE_KEY = 'ember_survivors_meta_v1';
const RUN_STORAGE_KEY = 'ember_survivors_run_v1';

export interface MetaTalentConfig {
  id: MetaTalentId;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  description: string;
}

/**
 * 局外永久成长天赋配置（星烬祭坛）
 */
export const META_TALENT_CONFIGS: MetaTalentConfig[] = [
  {
    id: 'meta_hp',
    name: '不屈体魄',
    maxLevel: 5,
    baseCost: 15,
    costStep: 15,
    description: '每级永久提升初始最大生命值 +15'
  },
  {
    id: 'meta_might',
    name: '星烬淬火',
    maxLevel: 5,
    baseCost: 20,
    costStep: 20,
    description: '每级永久提升全弹幕伤害 +8%'
  },
  {
    id: 'meta_speed',
    name: '轻灵步法',
    maxLevel: 5,
    baseCost: 15,
    costStep: 15,
    description: '每级永久提升移动速度 +5%'
  },
  {
    id: 'meta_xp',
    name: '智慧启迪',
    maxLevel: 5,
    baseCost: 18,
    costStep: 18,
    description: '每级永久提升经验获取 +12%'
  },
  {
    id: 'meta_cat',
    name: '猫猫亲密度',
    maxLevel: 5,
    baseCost: 18,
    costStep: 18,
    description: '每级提升狸花猫初始爪弹伤害 +20% 与拾取范围 +15'
  }
];

export function getDefaultMetaSave(): MetaSaveData {
  return {
    version: 1,
    shards: 0,
    totalKills: 0,
    bestTimeSeconds: 0,
    bestLevel: 1,
    bestStage: 1,
    victories: 0,
    runsPlayed: 0,
    talents: {
      meta_hp: 0,
      meta_might: 0,
      meta_speed: 0,
      meta_xp: 0,
      meta_cat: 0
    },
    discoveredItems: [],
    discoveredPages: [],
    unlocks: []
  };
}

/**
 * 读取局外永久档案（含容错降级）
 */
export function loadMetaSave(): MetaSaveData {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return getDefaultMetaSave();
    const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
    const def = getDefaultMetaSave();
    return {
      version: 1,
      shards: Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(parsed.shards!)) : 0,
      totalKills: Number.isFinite(parsed.totalKills) ? Math.max(0, Math.floor(parsed.totalKills!)) : 0,
      bestTimeSeconds: Number.isFinite(parsed.bestTimeSeconds) ? Math.max(0, parsed.bestTimeSeconds!) : 0,
      bestLevel: Number.isFinite(parsed.bestLevel) ? Math.max(1, Math.floor(parsed.bestLevel!)) : 1,
      bestStage: Number.isFinite(parsed.bestStage) ? Math.max(1, Math.floor(parsed.bestStage!)) : 1,
      victories: Number.isFinite(parsed.victories) ? Math.max(0, Math.floor(parsed.victories!)) : 0,
      runsPlayed: Number.isFinite(parsed.runsPlayed) ? Math.max(0, Math.floor(parsed.runsPlayed!)) : 0,
      talents: {
        ...def.talents,
        ...(parsed.talents ?? {})
      },
      discoveredItems: Array.isArray(parsed.discoveredItems) ? parsed.discoveredItems : [],
      discoveredPages: Array.isArray(parsed.discoveredPages) ? parsed.discoveredPages : [],
      unlocks: Array.isArray(parsed.unlocks) ? parsed.unlocks.filter((u) => typeof u === 'string') : []
    };
  } catch {
    return getDefaultMetaSave();
  }
}

export function saveMetaData(data: MetaSaveData): void {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function getTalentUpgradeCost(cfg: MetaTalentConfig, currentLevel: number): number {
  return cfg.baseCost + currentLevel * cfg.costStep;
}

/**
 * 保存当前进行中的战局存档
 */
export function saveRunData(data: RunSaveData): boolean {
  try {
    localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/**
 * 读取未结束的战局存档
 */
export function loadRunData(): RunSaveData | null {
  try {
    const raw = localStorage.getItem(RUN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RunSaveData;
    if (!parsed || parsed.version !== 1 || !parsed.player || !parsed.cat || !parsed.stage) {
      return null;
    }
    if (parsed.player.hp <= 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRunData(): void {
  try {
    localStorage.removeItem(RUN_STORAGE_KEY);
  } catch {
    // 忽略存储异常
  }
}

export function clearAllSaves(): void {
  try {
    localStorage.removeItem(META_STORAGE_KEY);
    localStorage.removeItem(RUN_STORAGE_KEY);
  } catch {
    // 忽略存储异常
  }
}

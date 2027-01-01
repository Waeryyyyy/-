import type { CatBlessingId, GameSettings, HeroWeaponId, MetaSaveData, MetaTalentId, RunSaveData, SaveSlotId, UpgradeItemId, WeaponEngraveId } from '../types';

const META_STORAGE_KEY = 'ember_survivors_meta_v1';
const META_BACKUP_KEY = 'ember_survivors_meta_backup_v1';
const RUN_STORAGE_KEY_NORMAL = 'ember_survivors_run_v1';
const RUN_STORAGE_KEY_DAILY = 'ember_survivors_run_daily_v1';
const SETTINGS_STORAGE_KEY = 'ember_survivors_settings_v1';

let metaRecoveredFromBackup = false;

/** 消费一次“主档异常并已从备份槽自动恢复”的状态标志，供 UI 弹 Toast 提示 */
export function consumeMetaBackupRecovered(): boolean {
  if (!metaRecoveredFromBackup) return false;
  metaRecoveredFromBackup = false;
  return true;
}

function getRunStorageKey(slot: SaveSlotId = 'normal'): string {
  return slot === 'daily' ? RUN_STORAGE_KEY_DAILY : RUN_STORAGE_KEY_NORMAL;
}

function isValidRunSaveData(parsed: unknown): parsed is RunSaveData {
  if (!parsed || typeof parsed !== 'object') return false;
  const data = parsed as RunSaveData;
  if (data.version !== 1 && data.version !== 2) return false;
  if (!data.player || !data.cat || !data.stage) return false;
  if (typeof data.player.hp !== 'number' || !Number.isFinite(data.player.hp) || data.player.hp <= 0) return false;
  return true;
}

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
    baseCost: 24,
    costStep: 24,
    description: '每级永久提升初始最大生命值 +15'
  },
  {
    id: 'meta_might',
    name: '星烬淬火',
    maxLevel: 5,
    baseCost: 32,
    costStep: 32,
    description: '每级永久提升全弹幕伤害 +8%'
  },
  {
    id: 'meta_speed',
    name: '轻灵步法',
    maxLevel: 5,
    baseCost: 24,
    costStep: 24,
    description: '每级永久提升移动速度 +5%'
  },
  {
    id: 'meta_xp',
    name: '智慧启迪',
    maxLevel: 5,
    baseCost: 29,
    costStep: 29,
    description: '每级永久提升经验获取 +12%'
  },
  {
    id: 'meta_cat',
    name: '猫猫亲密度',
    maxLevel: 5,
    baseCost: 29,
    costStep: 29,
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
    unlocks: [],
    techBlueprints: 0,
    techLevels: {},
    act1Cleared: false,
    act2Cleared: false,
    observatorySpared: null,
    endingsUnlocked: [],
    catPetCount: 0,
    weaponLevels: {},
    metaVersion: 2,
    catDenVisits: 0,
    shrineInteractions: 0,
    shrineBloodSacrifices: 0,
    flawlessRoomsCleared: 0,
    cursedRoomsCleared: 0,
    maxAscensionCleared: 0,
    heroBestAct: {},
    heroVictories: {},
    heroMaxAscension: {},
    bossRushClears: 0,
    bestBossRushSec: 0,
    bestBossRush10Sec: 0,
    weaponEngravings: {},
    activeCatBlessing: null,
    randomRunsPlayed: 0,
    randomVictories: 0,
    randomBestStage: 0,
    ftueFlags: [],
    chaosClearCount: 0,
    vesperDefeated: false,
    trinityEndings: [],
    discoveredReversePages: []
  };
}

function parseMetaSaveRaw(raw: string): MetaSaveData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<MetaSaveData> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const def = getDefaultMetaSave();
    const safeTechLevels: Partial<Record<UpgradeItemId, number>> = {};
    if (parsed.techLevels && typeof parsed.techLevels === 'object') {
      for (const [k, v] of Object.entries(parsed.techLevels)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          safeTechLevels[k as UpgradeItemId] = Math.max(0, Math.min(3, Math.floor(v)));
        }
      }
    }
    const safeWeaponLevels: Partial<Record<'knight' | 'ranger' | 'mage', number>> = {};
    if (parsed.weaponLevels && typeof parsed.weaponLevels === 'object') {
      for (const hid of ['knight', 'ranger', 'mage'] as const) {
        const rawLv = parsed.weaponLevels[hid];
        if (typeof rawLv === 'number' && Number.isFinite(rawLv)) {
          safeWeaponLevels[hid] = Math.max(0, Math.min(5, Math.floor(rawLv)));
        }
      }
    }
    const bestStage = Number.isFinite(parsed.bestStage) ? Math.max(1, Math.floor(parsed.bestStage!)) : 1;
    const victories = Number.isFinite(parsed.victories) ? Math.max(0, Math.floor(parsed.victories!)) : 0;
    const act1Cleared = typeof parsed.act1Cleared === 'boolean' ? parsed.act1Cleared : false;
    const act2Cleared = typeof parsed.act2Cleared === 'boolean' ? parsed.act2Cleared : false;
    const unlocks = Array.isArray(parsed.unlocks) ? parsed.unlocks.filter((u) => typeof u === 'string') : [];
    const prevMetaVer = Number.isFinite(parsed.metaVersion) ? Math.floor(parsed.metaVersion!) : 1;
    // V1.3 旧档自动回填：按历史推进进度补齐对应 Tier 1~3 解锁，不破坏老玩家已有体验
    if (prevMetaVer < 2) {
      const addU = (id: string) => {
        if (!unlocks.includes(id)) unlocks.push(id);
      };
      if (bestStage >= 2) addU('slay_stage1_boss');
      if (bestStage >= 3) {
        addU('slay_warden');
        addU('clear_stage2');
      }
      if (act1Cleared || bestStage >= 4) addU('act1_clear');
      if (bestStage >= 5) addU('slay_stage4_boss');
      if (bestStage >= 6) addU('slay_stage5_boss');
      if (act2Cleared || bestStage >= 7) addU('act2_clear');
      if (victories > 0) addU('first_victory');
    }
    const safeNonNegInt = (v: unknown): number =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
    const safeHeroMap = (raw: unknown, maxVal: number): Partial<Record<'knight' | 'ranger' | 'mage', number>> => {
      const out: Partial<Record<'knight' | 'ranger' | 'mage', number>> = {};
      if (raw && typeof raw === 'object') {
        for (const hid of ['knight', 'ranger', 'mage'] as const) {
          const v = (raw as Record<string, unknown>)[hid];
          if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
            out[hid] = Math.min(maxVal, Math.floor(v));
          }
        }
      }
      return out;
    };
    const safeWeaponEngravings: Partial<Record<HeroWeaponId, WeaponEngraveId>> = {};
    if (parsed.weaponEngravings && typeof parsed.weaponEngravings === 'object') {
      for (const hid of ['knight', 'ranger', 'mage'] as const) {
        const val = parsed.weaponEngravings[hid];
        if (val === 'keen' || val === 'ember' || val === 'storm') {
          safeWeaponEngravings[hid] = val;
        }
      }
    }
    const rawBlessing = parsed.activeCatBlessing;
    const safeCatBlessing: CatBlessingId | null =
      rawBlessing === 'soft_paw' || rawBlessing === 'fish_sense' || rawBlessing === 'cat_eye' || rawBlessing === 'nine_lives'
        ? rawBlessing
        : null;

    return {
      version: 1,
      shards: Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(parsed.shards!)) : 0,
      totalKills: Number.isFinite(parsed.totalKills) ? Math.max(0, Math.floor(parsed.totalKills!)) : 0,
      bestTimeSeconds: Number.isFinite(parsed.bestTimeSeconds) ? Math.max(0, parsed.bestTimeSeconds!) : 0,
      bestLevel: Number.isFinite(parsed.bestLevel) ? Math.max(1, Math.floor(parsed.bestLevel!)) : 1,
      bestStage,
      victories,
      runsPlayed: Number.isFinite(parsed.runsPlayed) ? Math.max(0, Math.floor(parsed.runsPlayed!)) : 0,
      talents: {
        ...def.talents,
        ...(parsed.talents ?? {})
      },
      discoveredItems: Array.isArray(parsed.discoveredItems) ? parsed.discoveredItems : [],
      discoveredPages: Array.isArray(parsed.discoveredPages) ? parsed.discoveredPages : [],
      unlocks,
      techBlueprints: Number.isFinite(parsed.techBlueprints) ? Math.max(0, Math.floor(parsed.techBlueprints!)) : 0,
      techLevels: safeTechLevels,
      act1Cleared,
      act2Cleared,
      observatorySpared: typeof parsed.observatorySpared === 'boolean' ? parsed.observatorySpared : null,
      endingsUnlocked: Array.isArray(parsed.endingsUnlocked)
        ? parsed.endingsUnlocked.filter((e) => typeof e === 'string')
        : [],
      catPetCount: Number.isFinite(parsed.catPetCount) ? Math.max(0, Math.floor(parsed.catPetCount!)) : 0,
      weaponLevels: safeWeaponLevels,
      metaVersion: 2,
      catDenVisits: safeNonNegInt(parsed.catDenVisits),
      shrineInteractions: safeNonNegInt(parsed.shrineInteractions),
      shrineBloodSacrifices: safeNonNegInt(parsed.shrineBloodSacrifices),
      flawlessRoomsCleared: safeNonNegInt(parsed.flawlessRoomsCleared),
      cursedRoomsCleared: safeNonNegInt(parsed.cursedRoomsCleared),
      maxAscensionCleared: Math.min(5, safeNonNegInt(parsed.maxAscensionCleared)),
      heroBestAct: safeHeroMap(parsed.heroBestAct, 3),
      heroVictories: safeHeroMap(parsed.heroVictories, 9999),
      heroMaxAscension: safeHeroMap(parsed.heroMaxAscension, 5),
      bossRushClears: safeNonNegInt(parsed.bossRushClears),
      bestBossRushSec: Number.isFinite(parsed.bestBossRushSec) && parsed.bestBossRushSec! > 0 ? parsed.bestBossRushSec! : 0,
      bestBossRush10Sec: Number.isFinite(parsed.bestBossRush10Sec) && parsed.bestBossRush10Sec! > 0 ? parsed.bestBossRush10Sec! : 0,
      weaponEngravings: safeWeaponEngravings,
      activeCatBlessing: safeCatBlessing,
      randomRunsPlayed: safeNonNegInt(parsed.randomRunsPlayed),
      randomVictories: safeNonNegInt(parsed.randomVictories),
      randomBestStage: safeNonNegInt(parsed.randomBestStage),
      ftueFlags: Array.isArray(parsed.ftueFlags)
        ? parsed.ftueFlags.filter((f): f is string => typeof f === 'string')
        : [],
      chaosClearCount: safeNonNegInt(parsed.chaosClearCount),
      vesperDefeated: Boolean(parsed.vesperDefeated),
      trinityEndings: Array.isArray(parsed.trinityEndings)
        ? parsed.trinityEndings.filter((e): e is string => typeof e === 'string')
        : [],
      discoveredReversePages: Array.isArray(parsed.discoveredReversePages)
        ? parsed.discoveredReversePages.filter((p): p is string => typeof p === 'string')
        : []
    };
  } catch {
    return null;
  }
}

/**
 * 读取局外永久档案（含坏档自动回滚备份槽）
 */
export function loadMetaSave(): MetaSaveData {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = parseMetaSaveRaw(raw);
      if (parsed) return parsed;
      // 主档损坏或非合法 JSON：尝试从轮转备份槽自动恢复
      const backupRaw = localStorage.getItem(META_BACKUP_KEY);
      if (backupRaw) {
        const recovered = parseMetaSaveRaw(backupRaw);
        if (recovered) {
          metaRecoveredFromBackup = true;
          try {
            localStorage.setItem(META_STORAGE_KEY, backupRaw);
          } catch {
            // 忽略写回异常
          }
          return recovered;
        }
      }
    }
    return getDefaultMetaSave();
  } catch {
    return getDefaultMetaSave();
  }
}

export function saveMetaData(data: MetaSaveData): void {
  try {
    const prevRaw = localStorage.getItem(META_STORAGE_KEY);
    if (prevRaw && prevRaw.trim().length > 0 && parseMetaSaveRaw(prevRaw)) {
      localStorage.setItem(META_BACKUP_KEY, prevRaw);
    }
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function getTalentUpgradeCost(cfg: MetaTalentConfig, currentLevel: number): number {
  return cfg.baseCost + currentLevel * cfg.costStep;
}

/**
 * 保存当前进行中的战局存档到指定槽位
 */
export function saveRunData(data: RunSaveData, slot: SaveSlotId = 'normal'): boolean {
  try {
    const payload: RunSaveData = { ...data, slot };
    localStorage.setItem(getRunStorageKey(slot), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * 读取指定槽位未结束的战局存档（兼容 version 1 / 2，严禁伪造中间态）
 */
export function loadRunData(slot: SaveSlotId = 'normal'): RunSaveData | null {
  try {
    const raw = localStorage.getItem(getRunStorageKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!isValidRunSaveData(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * 读取全部双槽战局存档
 */
export function loadAllRunSlots(): { normal: RunSaveData | null; daily: RunSaveData | null } {
  return {
    normal: loadRunData('normal'),
    daily: loadRunData('daily')
  };
}

export function clearRunData(slot: SaveSlotId = 'normal'): void {
  try {
    localStorage.removeItem(getRunStorageKey(slot));
  } catch {
    // 忽略存储异常
  }
}

export function clearAllRunSlots(): void {
  try {
    localStorage.removeItem(RUN_STORAGE_KEY_NORMAL);
    localStorage.removeItem(RUN_STORAGE_KEY_DAILY);
  } catch {
    // 忽略存储异常
  }
}

export function clearAllSaves(): void {
  try {
    localStorage.removeItem(META_STORAGE_KEY);
    localStorage.removeItem(META_BACKUP_KEY);
    localStorage.removeItem(RUN_STORAGE_KEY_NORMAL);
    localStorage.removeItem(RUN_STORAGE_KEY_DAILY);
    metaRecoveredFromBackup = false;
  } catch {
    // 忽略存储异常
  }
}

export function getDefaultSettings(): GameSettings {
  return {
    version: 1,
    zoomMultiplier: 1.0,
    graphicsQuality: 'auto',
    reduceFlash: false,
    screenShake: 1.0,
    showDamageNumbers: true,
    slotsMode: 'auto',
    hudOpacity: 0.96,
    stickMode: 'auto',
    stickBehavior: 'follow',
    swapSticks: false,
    stickMarginX: 64,
    stickMarginY: 62,
    stickScale: 1.0,
    stickOpacity: 0.48,
    skillOffsetX: 0,
    skillOffsetY: 0,
    skillScale: 1.0,
    haptics: true,
    muted: false,
    volume: 1.0,
    musicVolume: 0.78,
    sfxVolume: 1.0
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

/** 读取玩家自定义设置（带安全范围钳制） */
export function loadSettings(): GameSettings {
  const def = getDefaultSettings();
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<GameSettings>;
    return {
      version: 1,
      zoomMultiplier: clampNum(p.zoomMultiplier, 0.5, 1.35, def.zoomMultiplier),
      graphicsQuality:
        p.graphicsQuality === 'high' ||
        p.graphicsQuality === 'balanced' ||
        p.graphicsQuality === 'low' ||
        p.graphicsQuality === 'auto'
          ? p.graphicsQuality
          : 'auto',
      reduceFlash: typeof p.reduceFlash === 'boolean' ? p.reduceFlash : false,
      screenShake: clampNum(p.screenShake, 0, 1.2, def.screenShake),
      showDamageNumbers: typeof p.showDamageNumbers === 'boolean' ? p.showDamageNumbers : def.showDamageNumbers,
      slotsMode: p.slotsMode === 'expanded' || p.slotsMode === 'hidden' || p.slotsMode === 'auto' ? p.slotsMode : def.slotsMode,
      hudOpacity: clampNum(p.hudOpacity, 0.5, 1.0, def.hudOpacity),
      stickMode: p.stickMode === 'always' || p.stickMode === 'hidden' || p.stickMode === 'auto' ? p.stickMode : def.stickMode,
      stickBehavior: p.stickBehavior === 'fixed' || p.stickBehavior === 'follow' ? p.stickBehavior : def.stickBehavior,
      swapSticks: typeof p.swapSticks === 'boolean' ? p.swapSticks : def.swapSticks,
      stickMarginX: clampNum(p.stickMarginX, 38, 160, def.stickMarginX),
      stickMarginY: clampNum(p.stickMarginY, 38, 170, def.stickMarginY),
      stickScale: clampNum(p.stickScale, 0.75, 1.35, def.stickScale),
      stickOpacity: clampNum(p.stickOpacity, 0.2, 0.95, def.stickOpacity),
      skillOffsetX: clampNum(p.skillOffsetX, 0, 280, def.skillOffsetX),
      skillOffsetY: clampNum(p.skillOffsetY, 0, 200, def.skillOffsetY),
      skillScale: clampNum(p.skillScale, 0.8, 1.25, def.skillScale),
      haptics: typeof p.haptics === 'boolean' ? p.haptics : def.haptics,
      muted: typeof p.muted === 'boolean' ? p.muted : def.muted,
      musicMuted: typeof p.musicMuted === 'boolean' ? p.musicMuted : false,
      volume: clampNum(p.volume, 0, 1, def.volume),
      musicVolume: clampNum(p.musicVolume, 0, 1, def.musicVolume ?? 0.78),
      sfxVolume: clampNum(p.sfxVolume, 0, 1, def.sfxVolume ?? 1.0)
    };
  } catch {
    return def;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 忽略存储异常
  }
}

/** 导出全部存档（永久档案 + 双槽战局 + 设置）为 JSON 文本 */
export function exportSaveBundle(): string {
  const payload = {
    app: 'ember-survivors',
    exportedAt: new Date().toISOString(),
    meta: loadMetaSave(),
    run: loadRunData('normal'),
    runDaily: loadRunData('daily'),
    settings: loadSettings()
  };
  return JSON.stringify(payload);
}

/** 导入 JSON 存档包并写入 localStorage（兼容旧版单槽 { run } 与新版双槽 { run, runDaily }） */
export function importSaveBundle(jsonText: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(jsonText.trim()) as {
      app?: string;
      meta?: MetaSaveData;
      run?: RunSaveData | null;
      runDaily?: RunSaveData | null;
      settings?: GameSettings;
    };
    if (!parsed || parsed.app !== 'ember-survivors' || !parsed.meta) {
      return { ok: false, message: '存档格式无效：请粘贴从本游戏导出的完整存档文本。' };
    }
    saveMetaData(parsed.meta);
    if (isValidRunSaveData(parsed.run)) {
      saveRunData(parsed.run, 'normal');
    }
    if (isValidRunSaveData(parsed.runDaily)) {
      saveRunData(parsed.runDaily, 'daily');
    }
    if (parsed.settings && parsed.settings.version === 1) {
      saveSettings(parsed.settings);
    }
    return { ok: true, message: '✅ 存档已导入！刷新或重开界面后立即生效。' };
  } catch {
    return { ok: false, message: '解析失败：存档文本可能被截断或格式损坏。' };
  }
}

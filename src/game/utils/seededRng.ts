/**
 * 确定性伪随机数工具（FNV-1a 字符串哈希 + Mulberry32）
 * 用于肉鸽单局种子（Run Seed）与子种子隔离，确保同一种子复现完全相同的地牢结构
 */

export interface SeededRng {
  /** 返回 [0, 1) 浮点数 */
  next: () => number;
  /** 返回 [min, max) 浮点数 */
  range: (min: number, max: number) => number;
  /** 返回 [min, max] 含端点整数 */
  int: (min: number, max: number) => number;
  /** 以概率 p 返回 true */
  chance: (p: number) => boolean;
  /** 从非空数组等概率抽取一项 */
  pick: <T>(arr: readonly T[]) => T;
  /** Fisher-Yates 原地洗牌并返回新数组 */
  shuffle: <T>(arr: readonly T[]) => T[];
  /** 基于当前种子与标签派生独立子 RNG，避免消耗影响其他系统 */
  fork: (salt: string | number) => SeededRng;
}

/**
 * FNV-1a 32-bit 哈希，保证跨刷新/跨设备结果完全一致
 */
export function hashSeed(input: string | number): number {
  const str = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * 创建基于 Mulberry32 的确定性伪随机数生成器
 */
export function createSeededRng(seedInput: string | number): SeededRng {
  const baseSeed = typeof seedInput === 'number' ? seedInput >>> 0 : hashSeed(seedInput);
  let state = baseSeed === 0 ? 0x9e3779b9 : baseSeed;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => min + next() * (max - min);

  const int = (min: number, max: number): number => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const chance = (p: number): boolean => next() < p;

  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)];

  const shuffle = <T>(arr: readonly T[]): T[] => {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  };

  const fork = (salt: string | number): SeededRng => createSeededRng(hashSeed(`${baseSeed}:${salt}`));

  return { next, range, int, chance, pick, shuffle, fork };
}

const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * 生成简洁易读、易口述分享的 8 位种子码（如 K7M3-P9QX，不含易混淆 0/O/1/I）
 */
export function generateRunSeed(): string {
  let out = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) out += '-';
    out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  }
  return out;
}

/**
 * 获取今日挑战固定种子（按 UTC 日期，全球玩家同日同图）
 */
export function getDailySeed(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `DAY-${y}${m}${d}`;
}

/**
 * 规范化用户输入的种子字符串（去空格、转大写、限长）
 */
export function normalizeSeedInput(raw: string | undefined | null): string {
  if (!raw) return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
}

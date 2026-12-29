/**
 * V1.5 五层定向构筑抽卡引擎（从 GameEngine.ts 无损抽出）
 * 职责：
 *   1. 四态协同提示计算（ready > missing > maxed > active）
 *   2. 誓约流派权重计算
 *   3. 五层定向加权（协同临门、已持有深化、软上限防散件、残血防御兜底、跳过衰减）
 *   4. Efraimidis-Spirakis 确定性加权三槽位抽样与重随去重
 *
 * 严格约束：纯函数 + 只读上下文，不依赖 GameEngine，绝不使用裸 Math.random()。
 */
import type { ItemArchetype, UpgradeItemId, UpgradeOption, VowId } from '../types';
import {
  SYNERGY_CONFIGS,
  UPGRADE_ITEM_CONFIGS,
  UPGRADE_ITEM_IDS,
  VOW_CONFIGS
} from '../config/weapons';

export interface DraftRngLike {
  next(): number;
}

export interface DraftContext {
  upgrades: Record<UpgradeItemId, number>;
  activeSynergyIds: readonly string[];
  activeVowId: VowId;
  bannedArchetype: ItemArchetype | null;
  lastOfferedItemIds: ReadonlySet<UpgradeItemId>;
  itemSkipCounts: Partial<Record<UpgradeItemId, number>>;
  hp: number;
  maxHp: number;
  playerLevel: number;
  isReroll: boolean;
  isItemUnlocked: (id: UpgradeItemId) => boolean;
}

export const DEFENSIVE_RESCUE_IDS: ReadonlySet<UpgradeItemId> = new Set<UpgradeItemId>([
  'vitality',
  'iron_bastion',
  'hearth_charm',
  'cat_collar',
  'moon_seal'
]);

/** 计算三选一卡片的四态精简协同提示（优先级：拿即激活 ready > 差件提示 missing > 满阶 maxed > 已激活 active） */
export function computeSynergyHint(
  itemId: UpgradeItemId,
  upgrades: Record<UpgradeItemId, number>,
  activeSynergyIds: readonly string[]
): UpgradeOption['synergyHint'] {
  let missingHint: UpgradeOption['synergyHint'] = undefined;
  let maxedHint: UpgradeOption['synergyHint'] = undefined;
  let activeHint: UpgradeOption['synergyHint'] = undefined;
  const nextLv = (upgrades[itemId] ?? 0) + 1;

  for (const syn of SYNERGY_CONFIGS) {
    if (!syn.requires.some((r) => r.id === itemId)) continue;
    const alreadyActive =
      activeSynergyIds.includes(syn.id) ||
      syn.requires.every((r) => (upgrades[r.id] ?? 0) >= r.level);
    if (alreadyActive) {
      const allMaxed = syn.requires.every((r) => {
        const lv = r.id === itemId ? nextLv : upgrades[r.id] ?? 0;
        return lv >= UPGRADE_ITEM_CONFIGS[r.id].maxLevel;
      });
      if (allMaxed) {
        if (!maxedHint) {
          maxedHint = { text: `★ 满阶共鸣「${syn.name}」`, state: 'maxed' };
        }
      } else if (!activeHint) {
        activeHint = { text: `✓ 已激活「${syn.name}」`, state: 'active' };
      }
      continue;
    }
    const unmetAfterPick = syn.requires.filter(
      (r) => (r.id === itemId ? nextLv : upgrades[r.id] ?? 0) < r.level
    );
    if (unmetAfterPick.length === 0) {
      return { text: `✨ 拿即激活「${syn.name}」`, state: 'ready' };
    }
    if (!missingHint) {
      const missingCfg = UPGRADE_ITEM_CONFIGS[unmetAfterPick[0].id];
      if (missingCfg) {
        missingHint = { text: `🔗 差【${missingCfg.name}】激活「${syn.name}」`, state: 'missing' };
      }
    }
  }
  return missingHint ?? maxedHint ?? activeHint;
}

/** V2.0 温和誓约权重（打破四大线路死板套餐，主归属 ×1.6，副标签 ×1.25，克制流派 ×0.85） */
export function getVowItemWeight(itemId: UpgradeItemId, activeVowId: VowId): number {
  const vow = VOW_CONFIGS[activeVowId];
  const cfg = UPGRADE_ITEM_CONFIGS[itemId];
  if (!vow || !cfg) return 1;
  let w = 1;
  if (cfg.archetype && vow.boostedArchetypes.includes(cfg.archetype)) {
    w *= 1.6;
  } else if (cfg.tags?.some((t) => vow.boostedArchetypes.includes(t))) {
    w *= 1.25;
  }
  if (cfg.archetype && vow.reducedArchetypes?.includes(cfg.archetype)) {
    w *= 0.85;
  }
  return w;
}

/** Efraimidis-Spirakis 确定性加权抽样（单次选出最高 key 的未占用项） */
export function pickWeightedOption(
  candidates: readonly UpgradeOption[],
  usedIds: ReadonlySet<string>,
  calcWeight: (opt: UpgradeOption) => number,
  rng: DraftRngLike
): UpgradeOption | null {
  let best: UpgradeOption | null = null;
  let bestKey = -1;
  for (const opt of candidates) {
    if (usedIds.has(opt.id)) continue;
    const w = calcWeight(opt);
    const u = Math.max(1e-6, rng.next());
    const key = Math.pow(u, 1 / w);
    if (key > bestKey) {
      bestKey = key;
      best = opt;
    }
  }
  return best;
}

/** 生成三选一遗物选项（五层定向构筑 + 重随去重 + 全满级烤鱼干兜底） */
export function generateDirectedUpgradeOptions(ctx: DraftContext, rng: DraftRngLike): UpgradeOption[] {
  const eligibleIds: UpgradeItemId[] = [];
  let uniqueOwned = 0;
  for (const id of UPGRADE_ITEM_IDS) {
    const curLv = ctx.upgrades[id];
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    if (curLv > 0) uniqueOwned += 1;
    if (curLv >= cfg.maxLevel) continue;
    if (!ctx.isItemUnlocked(id)) continue;
    // V1.3 观测之誓硬戒律：完全禁止拾取诅咒类遗物
    if (ctx.activeVowId === 'observatory' && cfg.category === 'curse') continue;
    eligibleIds.push(id);
  }

  // R4 今日星象禁流派过滤 + V1.4 重随去重过滤
  const nonBannedIds = ctx.bannedArchetype
    ? eligibleIds.filter((id) => UPGRADE_ITEM_CONFIGS[id].archetype !== ctx.bannedArchetype)
    : eligibleIds;
  const basePool = nonBannedIds.length >= 3 ? nonBannedIds : eligibleIds;
  const rerollFiltered =
    ctx.isReroll && ctx.lastOfferedItemIds.size > 0
      ? basePool.filter((id) => !ctx.lastOfferedItemIds.has(id))
      : basePool;
  const poolIds = rerollFiltered.length >= 3 ? rerollFiltered : basePool;

  const allOptions: UpgradeOption[] = poolIds.map((id) => {
    const curLv = ctx.upgrades[id];
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    const categoryLabel =
      cfg.category === 'tech'
        ? '禁械·科技'
        : cfg.category === 'tear_mod'
        ? '机制改造'
        : cfg.category === 'curse'
        ? '双刃剑·诅咒'
        : cfg.category === 'companion'
        ? '伙伴强化'
        : '数值强化';
    return {
      id: `item_${id}`,
      kind: 'item',
      itemId: id,
      title: cfg.name,
      icon: cfg.icon,
      categoryLabel,
      category: cfg.category,
      isCurse: cfg.category === 'curse',
      currentLevel: curLv,
      nextLevel: curLv + 1,
      isNew: curLv === 0,
      description: cfg.summary,
      pros: cfg.pros,
      cons: cfg.cons,
      lore: cfg.lore,
      synergyHint: computeSynergyHint(id, ctx.upgrades, ctx.activeSynergyIds)
    };
  });

  const hpRatio = ctx.hp / Math.max(1, ctx.maxHp);
  const needDefensiveRescue = hpRatio < 0.7 || eligibleIds.length >= 30;
  const isEarly = ctx.playerLevel <= 5;
  const isLate = ctx.playerLevel >= 12;
  const vowBoosts = ctx.activeVowId !== 'none' ? VOW_CONFIGS[ctx.activeVowId].boostedArchetypes : [];

  const calcWeight = (opt: UpgradeOption, ignoreVow = false): number => {
    const id = opt.itemId!;
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    const curLv = opt.currentLevel;
    let w = ignoreVow ? 1 : getVowItemWeight(id, ctx.activeVowId);
    // 1. 协同加权（适度保留惊喜感，不再强行喂饭）
    if (opt.synergyHint?.state === 'ready') w *= 2.2;
    else if (opt.synergyHint?.state === 'missing') w *= 1.35;
    // 2. 已持有深化（放宽软上限，后期依然能摸到改变战局的新机制）
    if (curLv > 0) {
      w *= isLate ? 2.0 : isEarly ? 1.2 : 1.65;
      if (curLv === cfg.maxLevel - 1) w *= 1.2;
    } else if (uniqueOwned >= 9 && opt.synergyHint?.state !== 'ready') {
      w *= 0.55;
    } else if (uniqueOwned >= 7 && opt.synergyHint?.state !== 'ready') {
      w *= 0.75;
    }
    // 3. 防御/续航残血兜底
    if (needDefensiveRescue && DEFENSIVE_RESCUE_IDS.has(id)) {
      w *= 1.75;
    }
    // 4. 跳过衰减（玩家连续跳过某件遗物后权重按 0.65^skip 衰减）
    const skips = ctx.itemSkipCounts[id] ?? 0;
    if (skips > 0) w *= Math.pow(0.65, skips);
    return Math.max(0.08, w);
  };

  const picked: UpgradeOption[] = [];
  const usedIds = new Set<string>();
  const take = (opt: UpgradeOption | null): void => {
    if (!opt || usedIds.has(opt.id)) return;
    usedIds.add(opt.id);
    picked.push(opt);
  };

  // 槽位 1（灵活倾向槽）：残血 <=55% 优先保命；否则 70% 权重倾向、30% 完全全池盲抽
  if (hpRatio <= 0.55) {
    take(
      pickWeightedOption(
        allOptions.filter((o) => o.itemId && DEFENSIVE_RESCUE_IDS.has(o.itemId)),
        usedIds,
        (o) => calcWeight(o),
        rng
      )
    );
  } else if (vowBoosts.length > 0 && rng.next() < 0.7) {
    take(
      pickWeightedOption(
        allOptions,
        usedIds,
        (o) => calcWeight(o),
        rng
      )
    );
  } else {
    take(pickWeightedOption(allOptions, usedIds, (o) => calcWeight(o, true), rng));
  }
  if (picked.length < 1) {
    take(pickWeightedOption(allOptions, usedIds, (o) => calcWeight(o), rng));
  }

  // 槽位 2（深化/共鸣槽）：25% 概率混入跨流派机制卡，其余优先已持有或协同组件
  const wantCrossMod = rng.next() < 0.25;
  const crossModPool = allOptions.filter((o) => !usedIds.has(o.id) && o.category === 'tear_mod' && o.currentLevel === 0);
  const deepeningPool = allOptions.filter(
    (o) =>
      !usedIds.has(o.id) &&
      (o.currentLevel > 0 || o.synergyHint?.state === 'ready' || o.synergyHint?.state === 'missing')
  );
  if (wantCrossMod && crossModPool.length > 0) {
    take(pickWeightedOption(crossModPool, usedIds, (o) => calcWeight(o, true), rng));
  } else if (deepeningPool.length > 0) {
    take(pickWeightedOption(deepeningPool, usedIds, (o) => calcWeight(o), rng));
  } else {
    take(pickWeightedOption(allOptions, usedIds, (o) => calcWeight(o), rng));
  }

  // 槽位 3（野生狂想盲盒槽）：全程优先未持有机制/跨流派新卡，完全无视誓约加权！
  const wildPool = allOptions.filter(
    (o) =>
      !usedIds.has(o.id) &&
      o.currentLevel === 0 &&
      (o.category === 'tear_mod' || o.category === 'tech' || o.category === 'companion' || o.category === 'curse')
  );
  take(
    pickWeightedOption(
      wildPool.length > 0 ? wildPool : allOptions,
      usedIds,
      (o) => calcWeight(o, true) * (o.currentLevel === 0 ? 1.8 : 1),
      rng
    )
  );

  while (picked.length < 3) {
    const next = pickWeightedOption(allOptions, usedIds, (o) => calcWeight(o, true), rng);
    if (!next) break;
    take(next);
  }

  // 轻量洗牌（保持位置新鲜感）
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }

  while (picked.length < 3) {
    picked.push({
      id: `heal_${picked.length}`,
      kind: 'heal',
      title: '美味烤鱼干',
      icon: 'meat',
      categoryLabel: '生命恢复',
      currentLevel: 0,
      nextLevel: 1,
      isNew: false,
      description: '所有道具已满级！立即回复 40% 最大生命值。',
      pros: '立刻回复 40% 最大生命值'
    });
  }

  return picked;
}

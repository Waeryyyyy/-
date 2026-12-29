/**
 * V1.5 战斗元素状态与雷霆遗物效应系统（从 GameEngine.ts 无损抽出）
 * 职责：
 *   1. 感电叠层（0.25s ICD、4 层引雷柱 + 焦土雷爆协同）
 *   2. 裂穹瞬影（2.2s 嘲讽查询、0.6s 贯通电弧线-圆命中 + 炸毛电扑协同）
 *   3. 双极雷核持续电弧（双端存活、穿线无视护盾与吞弹）+ 裂穹雷狱（禁械电塔免费锚点）
 *   4. 盲主雷印周期天罚 + 月蚀雷罚协同（回血 + 感电 + 免反噬扣心智）
 *   5. 敌人感电 / 易伤 / 星痕 / 灼烧状态每帧步进
 *
 * 严格约束：不依赖 GameEngine，零循环依赖，严禁使用裸 Math.random()。
 */
import type { EnemyInstance } from '../types';

export interface CombatRngLike {
  next(): number;
}

export interface PylonAnchorRef {
  x: number;
  y: number;
  life: number;
}

export interface StormAfterimageInstance {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  radius: number;
  damage: number;
  arcFired: boolean;
  arcDelay: number;
}

export interface BipolarArcInstance {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
  maxTimer: number;
  color: string;
  isPersistent?: boolean;
  uid1?: number;
  uid2?: number;
  /** 裂穹雷狱协同：以活跃禁械电塔为免费锚点 */
  pylonAnchor?: PylonAnchorRef;
  tickTimer?: number;
  dps?: number;
}

export interface ShockStackContext {
  lightningRodLevel: number;
  voltCapacitorLevel: number;
  emberBurstLevel: number;
  weaponBaseDamage: number;
  hasCinderThunder: boolean;
  onCinderThunder: (enemy: EnemyInstance, pillarDmg: number, emberLv: number) => void;
  onTriggerValgothPillar: (tx: number, ty: number, damage: number, radius: number, isDivineBrand: boolean, applyShockParalyze: boolean) => void;
}

export interface AfterimageUpdateContext {
  playerX: number;
  playerY: number;
  enemies: readonly EnemyInstance[];
  hasCatThunderPounce: boolean;
  onDamageEnemy: (enemy: EnemyInstance, dmg: number, srcX: number, srcY: number, kb: number, isCrit: boolean, ignoreShield: boolean, ignoreWard: boolean) => void;
  onApplyShock: (enemy: EnemyInstance, stacks: number, baseDamage: number) => void;
  onCatThunderPounce: (target: EnemyInstance, arcStartX: number, arcStartY: number) => void;
  onSpawnParticles: (x: number, y: number, color: string, count: number, speed: number) => void;
  onPlayLightning: () => void;
}

export interface BipolarArcUpdateContext {
  enemies: readonly EnemyInstance[];
  pylons: readonly PylonAnchorRef[];
  hasStormPrismCage: boolean;
  bipolarLevel: number;
  voltCapacitorLevel: number;
  weaponBaseDamage: number;
  onDamageEnemy: (enemy: EnemyInstance, dmg: number, srcX: number, srcY: number, kb: number, isCrit: boolean, ignoreShield: boolean, ignoreWard: boolean) => void;
  onApplyShock: (enemy: EnemyInstance, stacks: number, baseDamage: number) => void;
}

export interface ValgothBrandState {
  timer: number;
  procCount: number;
}

export interface ValgothBrandUpdateContext {
  brandLevel: number;
  voltCapacitorLevel: number;
  weaponBaseDamage: number;
  playerX: number;
  playerY: number;
  playerMaxHp: number;
  playerSanity: number;
  isPlaying: boolean;
  enemies: readonly EnemyInstance[];
  hasEclipseThunder: boolean;
  onTriggerValgothPillar: (tx: number, ty: number, damage: number, radius: number, isDivineBrand: boolean, applyShockParalyze: boolean) => void;
  onEclipseThunderBonus: (target: EnemyInstance) => void;
  onSpawnBacklashHazard: (x: number, y: number, damage: number) => void;
}

/** 构造确定性苍白雷柱折线段 */
export function buildLightningSegments(tx: number, ty: number, rng: CombatRngLike): Array<{ x: number; y: number }> {
  const segments: Array<{ x: number; y: number }> = [];
  const topY = ty - 220;
  for (let s = 0; s <= 6; s++) {
    const t = s / 6;
    segments.push({
      x: tx + (s === 6 ? 0 : (rng.next() - 0.5) * 20),
      y: topY + (ty - topY) * t
    });
  }
  return segments;
}

/** 叠加感电层数（0.25s ICD，满 4 层劈落苍白引雷柱，引燃目标触发焦土雷爆） */
export function applyEnemyShockStack(enemy: EnemyInstance, stacks: number, ctx: ShockStackContext): void {
  if (enemy.hp <= 0 || stacks <= 0) return;
  if ((enemy.shockIcd ?? 0) > 0) return;
  enemy.shockIcd = 0.25;
  enemy.shockTimer = 4.0;
  enemy.shockStacks = (enemy.shockStacks ?? 0) + stacks;
  if (enemy.shockStacks >= 4) {
    enemy.shockStacks = 0;
    enemy.shockVulnTimer = 1.2;
    const rodLv = Math.max(1, ctx.lightningRodLevel);
    const voltMult = 1 + ctx.voltCapacitorLevel * 0.22;
    const baseRatio = enemy.isBoss ? 0.45 : 0.65;
    const lvScale = 1 + 0.18 * (rodLv - 1);
    const pillarDmg = Math.max(16, Math.round(ctx.weaponBaseDamage * baseRatio * lvScale * voltMult));
    if (ctx.hasCinderThunder && (enemy.burnTimer ?? 0) > 0) {
      enemy.burnTimer = 0;
      ctx.onCinderThunder(enemy, pillarDmg, Math.max(2, ctx.emberBurstLevel));
    }
    ctx.onTriggerValgothPillar(enemy.x, enemy.y, pillarDmg, 64, false, true);
  }
}

/** 查询 260px 内最近的嘲讽雷影（严格排除 Boss、虫卵、潜地/预警期怪物） */
export function findTauntAfterimage(
  enemy: EnemyInstance,
  afterimages: readonly StormAfterimageInstance[],
  maxDist = 260
): { x: number; y: number } | null {
  if (
    afterimages.length === 0 ||
    enemy.isBoss ||
    enemy.isEgg ||
    enemy.aiState === 'burrow' ||
    enemy.aiState === 'burrow_warn'
  ) {
    return null;
  }
  let bestDist = maxDist;
  let tauntImg: { x: number; y: number } | null = null;
  for (const img of afterimages) {
    const td = Math.hypot(img.x - enemy.x, img.y - enemy.y);
    if (td < bestDist) {
      bestDist = td;
      tauntImg = img;
    }
  }
  return tauntImg;
}

/** 每帧更新裂穹瞬影：0.6s 发射贯通电弧（线-圆判定 + 1 层感电）并触发「炸毛电扑」协同 */
export function updateStormAfterimages(
  afterimages: StormAfterimageInstance[],
  bipolarArcs: BipolarArcInstance[],
  dt: number,
  ctx: AfterimageUpdateContext
): void {
  for (let i = afterimages.length - 1; i >= 0; i--) {
    const img = afterimages[i];
    img.timer -= dt;
    if (!img.arcFired && img.maxTimer - img.timer >= img.arcDelay) {
      img.arcFired = true;
      const px = ctx.playerX;
      const py = ctx.playerY;
      const ldx = px - img.x;
      const ldy = py - img.y;
      const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
      let pounceCandidate: EnemyInstance | null = null;

      for (const e of [...ctx.enemies]) {
        if (e.hp <= 0) continue;
        const t = Math.max(0, Math.min(1, ((e.x - img.x) * ldx + (e.y - img.y) * ldy) / lenSq));
        const cx = img.x + ldx * t;
        const cy = img.y + ldy * t;
        const segDist = Math.hypot(e.x - cx, e.y - cy);
        if (segDist <= 18 + e.radius) {
          ctx.onDamageEnemy(e, img.damage, img.x, img.y, 90, false, true, false);
          ctx.onApplyShock(e, 1, img.damage);
        }
        // V1.5 协同「炸毛电扑」：筛选电弧路径附近或末端（主角周围 240px）最高血量非潜地/非卵目标
        if (
          ctx.hasCatThunderPounce &&
          e.hp > 0 &&
          !e.isEgg &&
          e.aiState !== 'burrow' &&
          e.aiState !== 'burrow_warn'
        ) {
          const nearEnd = Math.hypot(e.x - px, e.y - py) <= 240;
          const nearPath = segDist <= 90 + e.radius;
          if (nearEnd || nearPath) {
            if (!pounceCandidate || e.hp > pounceCandidate.hp) {
              pounceCandidate = e;
            }
          }
        }
      }

      bipolarArcs.push({
        x1: img.x,
        y1: img.y,
        x2: px,
        y2: py,
        timer: 0.34,
        maxTimer: 0.34,
        color: '#d8f6ff',
        isPersistent: false
      });
      ctx.onSpawnParticles(img.x, img.y, '#c9f2ff', 8, 130);
      ctx.onPlayLightning();

      if (ctx.hasCatThunderPounce && pounceCandidate && pounceCandidate.hp > 0) {
        ctx.onCatThunderPounce(pounceCandidate, img.x, img.y);
      }
    }
    if (img.timer <= 0) {
      ctx.onSpawnParticles(img.x, img.y, '#9ff5ff', 6, 95);
      afterimages.splice(i, 1);
    }
  }
}

/** 弹幕命中时建立或刷新敌怪双端持续电弧（敌对电弧上限 2 条，超限替换最早一条） */
export function upsertEnemyBipolarArc(
  bipolarArcs: BipolarArcInstance[],
  enemy: EnemyInstance,
  enemies: readonly EnemyInstance[],
  dps: number,
  hasStormPrismCage: boolean
): EnemyInstance | null {
  let arcTarget: EnemyInstance | null = null;
  let bestD = 220;
  for (const other of enemies) {
    if (other.uid === enemy.uid || other.hp <= 0) continue;
    if (other.aiState === 'burrow' || other.aiState === 'burrow_warn') continue;
    const od = Math.hypot(other.x - enemy.x, other.y - enemy.y);
    if (od < bestD) {
      bestD = od;
      arcTarget = other;
    }
  }
  if (!arcTarget) return null;

  const existing = bipolarArcs.find(
    (a) =>
      a.isPersistent &&
      !a.pylonAnchor &&
      ((a.uid1 === enemy.uid && a.uid2 === arcTarget!.uid) ||
        (a.uid1 === arcTarget!.uid && a.uid2 === enemy.uid))
  );
  if (existing) {
    existing.timer = 2.6;
    existing.maxTimer = 2.6;
    existing.dps = dps;
    existing.color = hasStormPrismCage ? '#e0b8ff' : '#8ffaff';
  } else {
    const enemyArcIndices: number[] = [];
    for (let ai = 0; ai < bipolarArcs.length; ai++) {
      if (bipolarArcs[ai].isPersistent && !bipolarArcs[ai].pylonAnchor) {
        enemyArcIndices.push(ai);
      }
    }
    if (enemyArcIndices.length >= 2) {
      bipolarArcs.splice(enemyArcIndices[0], 1);
    }
    bipolarArcs.push({
      x1: enemy.x,
      y1: enemy.y,
      x2: arcTarget.x,
      y2: arcTarget.y,
      timer: 2.6,
      maxTimer: 2.6,
      color: hasStormPrismCage ? '#e0b8ff' : '#8ffaff',
      isPersistent: true,
      uid1: enemy.uid,
      uid2: arcTarget.uid,
      tickTimer: 0.01,
      dps
    });
  }
  if (hasStormPrismCage && !arcTarget.isBoss) {
    arcTarget.paralyzeTimer = Math.max(arcTarget.paralyzeTimer ?? 0, 0.6);
  }
  return arcTarget;
}

/** 每帧更新双极持续电弧 + 裂穹雷狱电塔免费锚点电弧（无视正面盾与吞弹，任一端失效即销毁） */
export function updateBipolarArcsAndPylonCages(
  bipolarArcs: BipolarArcInstance[],
  dt: number,
  ctx: BipolarArcUpdateContext
): void {
  // V1.5 协同「裂穹雷狱」：活跃禁械电塔作为双极雷核免费锚点，自动与 260px 内敌怪拉出持续高压电弧（上限 2 条）
  if (ctx.hasStormPrismCage && ctx.pylons.length > 0 && ctx.enemies.length > 0) {
    const voltMult = 1 + ctx.voltCapacitorLevel * 0.22;
    const bipolarLv = Math.max(1, ctx.bipolarLevel);
    const pylonArcDps = Math.max(
      14,
      Math.round(ctx.weaponBaseDamage * 0.45 * (1 + 0.2 * (bipolarLv - 1)) * voltMult)
    );
    let activePylonArcCount = 0;
    for (const a of bipolarArcs) {
      if (a.isPersistent && a.pylonAnchor) activePylonArcCount++;
    }
    for (const pylon of ctx.pylons) {
      if (pylon.life <= 0) continue;
      if (activePylonArcCount >= 2) break;
      const alreadyLinked = bipolarArcs.some((a) => a.isPersistent && a.pylonAnchor === pylon);
      if (alreadyLinked) continue;

      let bestTarget: EnemyInstance | null = null;
      let bestDist = 260;
      for (const e of ctx.enemies) {
        if (e.hp <= 0 || e.aiState === 'burrow' || e.aiState === 'burrow_warn') continue;
        const d = Math.hypot(e.x - pylon.x, e.y - pylon.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = e;
        }
      }
      if (bestTarget) {
        bipolarArcs.push({
          x1: pylon.x,
          y1: pylon.y - 12,
          x2: bestTarget.x,
          y2: bestTarget.y,
          timer: 2.6,
          maxTimer: 2.6,
          color: '#e0b8ff',
          isPersistent: true,
          pylonAnchor: pylon,
          uid2: bestTarget.uid,
          tickTimer: 0.01,
          dps: pylonArcDps
        });
        activePylonArcCount++;
        ctx.onApplyShock(bestTarget, 1, pylonArcDps);
        if (!bestTarget.isBoss) {
          bestTarget.paralyzeTimer = Math.max(bestTarget.paralyzeTimer ?? 0, 0.6);
        }
      }
    }
  }

  for (let i = bipolarArcs.length - 1; i >= 0; i--) {
    const arc = bipolarArcs[i];
    arc.timer -= dt;
    if (arc.isPersistent) {
      if (arc.pylonAnchor) {
        const pylon = arc.pylonAnchor;
        const e2 = ctx.enemies.find((e) => e.uid === arc.uid2 && e.hp > 0);
        const pylonStillActive = pylon.life > 0 && ctx.pylons.includes(pylon);
        const inRange = e2 ? Math.hypot(e2.x - pylon.x, e2.y - pylon.y) <= 300 : false;
        if (!pylonStillActive || !e2 || !inRange || arc.timer <= 0) {
          bipolarArcs.splice(i, 1);
          continue;
        }
        const ax = pylon.x;
        const ay = pylon.y - 12;
        arc.x1 = ax;
        arc.y1 = ay;
        arc.x2 = e2.x;
        arc.y2 = e2.y;
        arc.tickTimer = (arc.tickTimer ?? 0) - dt;
        if (arc.tickTimer <= 0) {
          arc.tickTimer = 0.25;
          const tickDmg = Math.max(4, Math.round((arc.dps ?? 16) * 0.25));
          const ldx = e2.x - ax;
          const ldy = e2.y - ay;
          const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
          for (const e of [...ctx.enemies]) {
            if (e.hp <= 0) continue;
            let hit = e.uid === e2.uid;
            if (!hit) {
              const t = Math.max(0, Math.min(1, ((e.x - ax) * ldx + (e.y - ay) * ldy) / lenSq));
              const cx = ax + ldx * t;
              const cy = ay + ldy * t;
              hit = Math.hypot(e.x - cx, e.y - cy) <= 14 + e.radius;
            }
            if (hit) {
              ctx.onDamageEnemy(e, tickDmg, (ax + e2.x) * 0.5, (ay + e2.y) * 0.5, 0, false, true, false);
            }
          }
        }
      } else {
        const e1 = ctx.enemies.find((e) => e.uid === arc.uid1 && e.hp > 0);
        const e2 = ctx.enemies.find((e) => e.uid === arc.uid2 && e.hp > 0);
        if (!e1 || !e2 || arc.timer <= 0) {
          bipolarArcs.splice(i, 1);
          continue;
        }
        arc.x1 = e1.x;
        arc.y1 = e1.y;
        arc.x2 = e2.x;
        arc.y2 = e2.y;
        arc.tickTimer = (arc.tickTimer ?? 0) - dt;
        if (arc.tickTimer <= 0) {
          arc.tickTimer = 0.25;
          const tickDmg = Math.max(4, Math.round((arc.dps ?? 16) * 0.25));
          const ldx = e2.x - e1.x;
          const ldy = e2.y - e1.y;
          const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
          for (const e of [...ctx.enemies]) {
            if (e.hp <= 0) continue;
            let hit = e.uid === e1.uid || e.uid === e2.uid;
            if (!hit) {
              const t = Math.max(0, Math.min(1, ((e.x - e1.x) * ldx + (e.y - e1.y) * ldy) / lenSq));
              const cx = e1.x + ldx * t;
              const cy = e1.y + ldy * t;
              hit = Math.hypot(e.x - cx, e.y - cy) <= 14 + e.radius;
            }
            if (hit) {
              ctx.onDamageEnemy(e, tickDmg, (e1.x + e2.x) * 0.5, (e1.y + e2.y) * 0.5, 0, false, true, false);
            }
          }
        }
      }
    } else if (arc.timer <= 0) {
      bipolarArcs.splice(i, 1);
    }
  }
}

/** 每帧更新盲主雷印：6.5s 周期天罚 + 每第 3 次/低 San 反噬副雷 + 月蚀雷罚协同 */
export function updateValgothBrand(
  dt: number,
  state: ValgothBrandState,
  ctx: ValgothBrandUpdateContext
): void {
  if (ctx.brandLevel <= 0 || !ctx.isPlaying || ctx.enemies.length === 0) return;
  state.timer += dt;
  if (state.timer < 6.5) return;
  state.timer = 0;
  state.procCount += 1;

  let target: EnemyInstance | null = null;
  for (const e of ctx.enemies) {
    if (e.hp <= 0) continue;
    if (!target || e.isBoss || (!target.isBoss && e.hp > target.hp)) {
      target = e;
    }
  }
  if (!target) return;

  const voltMult = 1 + ctx.voltCapacitorLevel * 0.22;
  const brandDmg = Math.max(
    36,
    Math.round(ctx.weaponBaseDamage * 1.6 * (1 + 0.35 * (ctx.brandLevel - 1)) * voltMult)
  );
  ctx.onTriggerValgothPillar(target.x, target.y, brandDmg, 76, true, false);
  if (ctx.hasEclipseThunder) {
    ctx.onEclipseThunderBonus(target);
  }
  if (state.procCount % 3 === 0 || ctx.playerSanity < 40) {
    const backlashDmg = Math.max(10, Math.round(ctx.playerMaxHp * 0.1));
    ctx.onSpawnBacklashHazard(ctx.playerX, ctx.playerY, backlashDmg);
  }
}

/** 每帧步进敌人感电、感电易伤、星痕与灼烧状态 */
export function updateEnemyElementalStatuses(
  enemies: readonly EnemyInstance[],
  dt: number,
  onBurnTick: (enemy: EnemyInstance, tickDamage: number) => void
): void {
  for (const e of [...enemies]) {
    if (e.hp <= 0) continue;
    if ((e.shockIcd ?? 0) > 0) e.shockIcd = Math.max(0, (e.shockIcd ?? 0) - dt);
    if ((e.shockTimer ?? 0) > 0) {
      e.shockTimer = Math.max(0, (e.shockTimer ?? 0) - dt);
      if (e.shockTimer <= 0) e.shockStacks = 0;
    }
    if ((e.shockVulnTimer ?? 0) > 0) e.shockVulnTimer = Math.max(0, (e.shockVulnTimer ?? 0) - dt);
    if ((e.starMarkTimer ?? 0) > 0) e.starMarkTimer = Math.max(0, (e.starMarkTimer ?? 0) - dt);
    if ((e.burnTimer ?? 0) > 0) {
      const prevSec = Math.floor((e.burnTimer ?? 0) * 2);
      e.burnTimer = Math.max(0, (e.burnTimer ?? 0) - dt);
      const nextSec = Math.floor((e.burnTimer ?? 0) * 2);
      if (nextSec < prevSec && (e.burnDps ?? 0) > 0) {
        onBurnTick(e, Math.max(2, Math.round((e.burnDps ?? 6) * 0.5)));
      }
    }
  }
}

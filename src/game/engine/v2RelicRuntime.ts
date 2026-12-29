/**
 * V2.0 十件跨流派零门槛机制道具运行时与渲染模块（V2.0.1 实测精修版）
 * 设计铁律：
 *   - 每一件道具在普通战斗房（5~13 只怪 / 12~25s）与 Boss 房（1 只 Boss）中都必须稳定、高频、直观生效
 *   - 零裸 Math.random()、零 DOM 依赖、ctx.save()/ctx.restore() 严格成对闭合
 *   - 零自伤陷阱（击杀奖励绝不反炸玩家）
 *
 * 十件机制道具：
 *   1. inverse_bell  逆鸣丧钟（每第 3 次射击震出音浪钟环，弹反敌弹伤敌）
 *   2. living_candle 活体烛台（每 1 杀或 Boss 房每 8 射立起不碎蜡烛挡弹吐火舌，满 4 根齐爆焚渊火雨，无自伤）
 *   3. fire_moth     窃火飞蛾（每第 2 次射击放出追吃敌弹膨胀自爆的小火蛾）
 *   4. magnet_watch  磁铁怀表（自动每 6/5/4s 张开 2.2s 移动减速磁环，或停步 0.25s 近弹即开；结束震偏敌弹，不罚站）
 *   5. echo_coin     回声铜币（每 6/5/4 次射击自动在准星前方抛币，打中必爆 3 发追踪金弹；暴击/技能击杀额外赠币）
 *   6. split_cloak   折影斗篷（主动技/猫扑留 2.5s 真正嘲讽敌怪并大范围挡弹假身，到期爆星屑并击退）
 *   7. bone_anklet   骨铃脚环（累计移动 260px 敲响脚下震波击退+微霜减速）
 *   8. mirror_shard  碎镜棱角（子弹撞墙/石柱折射并 +25% 伤）
 *   9. ember_scythe  余烬收割镰（命中附带轻灼烧 + 非 Boss ≤18% HP 斩杀，斩杀/异常/机关击杀爆出追击弧光）
 *  10. mime_mask     哑剧面具（进战斗房及每 7/5.5s 复刻已持机制道具；无其他新件时保底发射 5 发追踪星屑）
 */
import type { UpgradeItemId } from '../types';

export interface V2RelicEnemyRef {
  uid: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  isBoss?: boolean;
}

export interface V2RelicProjRef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color?: string;
}

export interface V2RelicCallbacks {
  damageEnemy: (uid: number, dmg: number, color: string, slowSec?: number, label?: string, kb?: number) => void;
  damagePlayer: (dmg: number, sourceLabel: string) => void;
  spawnPlayerShot: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    dmg: number,
    radius: number,
    color: string,
    homing?: number
  ) => void;
  floatText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  playSfx: (kind: 'bell' | 'coin' | 'moth' | 'boom' | 'cloak' | 'anklet' | 'scythe' | 'mime') => void;
  addTrauma: (amount: number) => void;
}

interface BellWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  gildMult: number;
  damage: number;
  hitUids: Set<number>;
}

interface CandleEntity {
  x: number;
  y: number;
  lit: boolean;
  relightCd: number;
  shootCd: number;
  phase: number;
}

interface CandleBoomTelegraph {
  x: number;
  y: number;
  timer: number;
  damage: number;
  radius: number;
}

interface FireRainOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  damageEnemy: number;
}

interface MothEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  fed: number;
  phase: number;
  dmgMult: number;
}

interface EchoCoin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  phase: number;
  dmgMult: number;
}

interface CloakDecoy {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  hp: number;
  maxHp: number;
  dmg: number;
}

interface ScytheArc {
  x: number;
  y: number;
  tx: number;
  ty: number;
  life: number;
  maxLife: number;
}

export const V2_MECHANIC_RELIC_IDS: ReadonlySet<UpgradeItemId> = new Set<UpgradeItemId>([
  'inverse_bell',
  'living_candle',
  'fire_moth',
  'magnet_watch',
  'echo_coin',
  'split_cloak',
  'bone_anklet',
  'mirror_shard',
  'ember_scythe',
  'mime_mask'
]);

const MAX_CANDLES = 4;
const CANDLE_SHOT_INTERVAL_BOSS = 8;
const CANDLE_RELIGHT_SEC = 2.0;
const MAX_MOTHS = 12;
const MAX_COINS = 6;
const MAX_DECOYS = 3;
const MAGNET_PULSE_DURATION = 2.2;
const DECOY_BLOCK_RADIUS = 26;

export class V2RelicRuntime {
  private fireCount = 0;
  private candleShotAcc = 0;
  private moveDistAcc = 0;
  private idleSec = 0;
  private magnetCooldown = 2.2; // 进战 2.2s 即触发首轮减速磁环，不让玩家干等
  private magnetPulseTimer = 0;
  private mimeTimer = 7.0;
  private mimeCycleIdx = 0;
  private lastPickedMechRelic: UpgradeItemId | null = null;
  private gildedIds: ReadonlySet<UpgradeItemId> = new Set();
  private animTime = 0;

  public setGildedIds(ids: ReadonlySet<UpgradeItemId>): void {
    this.gildedIds = ids;
  }

  private getGildMult(id: UpgradeItemId): number {
    return this.gildedIds.has(id) ? 1.35 : 1;
  }

  private bellWaves: BellWave[] = [];
  private candles: CandleEntity[] = [];
  private candleBooms: CandleBoomTelegraph[] = [];
  private fireOrbs: FireRainOrb[] = [];
  private moths: MothEntity[] = [];
  private coins: EchoCoin[] = [];
  private decoys: CloakDecoy[] = [];
  private scytheArcs: ScytheArc[] = [];
  private ankletWaves: Array<{ x: number; y: number; r: number; maxR: number; life: number; maxLife: number }> = [];

  public resetRun(): void {
    this.fireCount = 0;
    this.candleShotAcc = 0;
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.magnetCooldown = 2.2;
    this.magnetPulseTimer = 0;
    this.mimeTimer = 7.0;
    this.mimeCycleIdx = 0;
    this.lastPickedMechRelic = null;
    this.clearRoom();
  }

  public clearRoom(): void {
    this.bellWaves = [];
    this.candles = [];
    this.candleBooms = [];
    this.fireOrbs = [];
    this.moths = [];
    this.coins = [];
    this.decoys = [];
    this.scytheArcs = [];
    this.ankletWaves = [];
    this.candleShotAcc = 0;
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.magnetCooldown = 2.2;
    this.magnetPulseTimer = 0;
    this.mimeTimer = 7.0;
  }

  public recordRelicPicked(id: UpgradeItemId): void {
    if (id !== 'mime_mask' && V2_MECHANIC_RELIC_IDS.has(id)) {
      this.lastPickedMechRelic = id;
    }
  }

  public getLastPickedMechRelic(): UpgradeItemId | null {
    return this.lastPickedMechRelic;
  }

  public setLastPickedMechRelic(id: UpgradeItemId | null): void {
    this.lastPickedMechRelic = id;
  }

  public getDecoyTarget(): { x: number; y: number } | null {
    if (this.decoys.length === 0) return null;
    const d = this.decoys[this.decoys.length - 1];
    return { x: d.x, y: d.y };
  }

  public getMirrorShardBounces(lv: number): number {
    return lv > 0 ? lv : 0;
  }

  /** 移动脉冲或危急停步均会开启减速磁环（不再罚站冲突荒雷之誓） */
  public isSlowFieldActive(magnetLv: number): boolean {
    return magnetLv > 0 && this.magnetPulseTimer > 0;
  }

  /** V2.1 协同支持：在四烛齐爆或金钟弹雨中触发额外派生效果 */
  public spawnCrimsonFedMoths(px: number, py: number, count: number, dmgMult: number, rng: () => number): void {
    for (let k = 0; k < count; k++) {
      if (this.moths.length >= MAX_MOTHS) this.moths.shift();
      const ang = (k * Math.PI * 2) / Math.max(1, count) + rng() * 0.5;
      this.moths.push({
        x: px + Math.cos(ang) * 16,
        y: py + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 260,
        vy: Math.sin(ang) * 260,
        life: 4.5,
        fed: 3,
        phase: rng() * Math.PI * 2,
        dmgMult
      });
    }
  }

  /** 返回敌弹速度乘数（Lv1=0.60 / Lv2=0.55 / Lv3=0.50） */
  public getSlowFactor(magnetLv: number): number {
    if (magnetLv <= 0 || this.magnetPulseTimer <= 0) return 1;
    return Math.max(0.45, 0.65 - magnetLv * 0.05);
  }

  public getSlowFieldRadius(magnetLv: number): number {
    return 190 + Math.max(0, magnetLv - 1) * 25;
  }

  /** 进新战斗房触发「哑剧面具」免费开场复刻 */
  public onEnterCombatRoom(
    upgrades: Record<UpgradeItemId, number>,
    px: number,
    py: number,
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks
  ): void {
    this.clearRoom();
    const mimeLv = upgrades.mime_mask ?? 0;
    if (mimeLv <= 0) return;
    this.mimeTimer = mimeLv >= 2 ? 5.5 : 7.0;
    this.triggerMimeCast(upgrades, px, py, baseDmg, rng, cb);
  }

  private triggerMimeCast(
    upgrades: Record<UpgradeItemId, number>,
    px: number,
    py: number,
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks
  ): void {
    const mimeLv = upgrades.mime_mask ?? 0;
    if (mimeLv <= 0) return;
    const ownedPool: UpgradeItemId[] = (
      ['inverse_bell', 'fire_moth', 'echo_coin', 'split_cloak', 'living_candle', 'bone_anklet'] as UpgradeItemId[]
    ).filter((id) => (upgrades[id] ?? 0) > 0);

    cb.playSfx('mime');
    cb.floatText(px, py - 50, '🎭 哑剧复刻!', '#e6c8ff', 1.08);
    const triggers = mimeLv >= 2 ? 2 : 1;

    for (let t = 0; t < triggers; t++) {
      if (ownedPool.length === 0) {
        // 先拿到哑剧面具时绝不做白板：保底射出 5 发追踪星屑
        const dmg = Math.max(12, Math.round(baseDmg * 0.85 * this.getGildMult('mime_mask')));
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5 + rng() * 0.4;
          cb.spawnPlayerShot(px, py, Math.cos(a) * 390, Math.sin(a) * 390, dmg, 6.5, '#e6c8ff', 6.0);
        }
        continue;
      }
      const target =
        t === 0 && this.lastPickedMechRelic && ownedPool.includes(this.lastPickedMechRelic)
          ? this.lastPickedMechRelic
          : ownedPool[this.mimeCycleIdx++ % ownedPool.length];
      if (target === 'inverse_bell') {
        this.spawnBellWave(px, py, Math.max(1, upgrades.inverse_bell ?? 1), baseDmg, cb);
      } else if (target === 'fire_moth') {
        this.spawnMoth(px, py, rng() * Math.PI * 2, Math.max(1, upgrades.fire_moth ?? 1), rng);
      } else if (target === 'echo_coin') {
        const ang = rng() * Math.PI * 2;
        this.spawnEchoCoin(px + Math.cos(ang) * 90, py + Math.sin(ang) * 65, Math.max(1, upgrades.echo_coin ?? 1), 0, 0);
      } else if (target === 'split_cloak') {
        this.spawnDecoy(px + (t === 0 ? -26 : 26), py, Math.max(1, upgrades.split_cloak ?? 1), baseDmg, cb);
      } else if (target === 'living_candle') {
        this.plantCandle(px + (rng() - 0.5) * 64, py + (rng() - 0.5) * 44, upgrades.living_candle ?? 1, baseDmg, rng, cb);
      } else if (target === 'bone_anklet') {
        this.spawnAnkletWave(px, py, Math.max(1, upgrades.bone_anklet ?? 1), baseDmg, [], cb);
      }
    }
  }

  /** 主武器每次射击回调（不替换主攻，仅叠加触发逆鸣丧钟 / 窃火飞蛾 / 主动抛币 / Boss 房点烛） */
  public onPlayerFire(
    upgrades: Record<UpgradeItemId, number>,
    px: number,
    py: number,
    aimAngle: number,
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks,
    isBossRoom = false
  ): void {
    this.fireCount += 1;
    const bellLv = upgrades.inverse_bell ?? 0;
    if (bellLv > 0 && this.fireCount % 4 === 0) {
      this.spawnBellWave(px, py, bellLv, baseDmg, cb);
    }
    const mothLv = upgrades.fire_moth ?? 0;
    if (mothLv > 0 && this.fireCount % 3 === 0) {
      this.spawnMoth(px, py, aimAngle, mothLv, rng);
      cb.playSfx('moth');
    }
    const coinLv = upgrades.echo_coin ?? 0;
    if (coinLv > 0) {
      const coinEvery = 8; // 全唯一制平衡收束（原 6 射偏超模）
      if (this.fireCount % coinEvery === 0) {
        // 主动向准星前方 105px 抛出悬浮铜币（轻微侧偏便于跟弹或主动点射）
        const side = this.fireCount % 2 === 0 ? 1 : -1;
        const perp = aimAngle + side * 0.16;
        const cx = px + Math.cos(perp) * 105;
        const cy = py + Math.sin(perp) * 105;
        this.spawnEchoCoin(cx, cy, coinLv, Math.cos(aimAngle) * 28, Math.sin(aimAngle) * 28);
        cb.playSfx('coin');
      }
    }
    const candleLv = upgrades.living_candle ?? 0;
    if (candleLv > 0 && isBossRoom) {
      this.candleShotAcc += 1;
      if (this.candleShotAcc >= CANDLE_SHOT_INTERVAL_BOSS) {
        this.candleShotAcc = 0;
        const ox = px + Math.cos(aimAngle) * 56 + (rng() - 0.5) * 24;
        const oy = py + Math.sin(aimAngle) * 56 + (rng() - 0.5) * 24;
        this.plantCandle(ox, oy, candleLv, baseDmg, rng, cb);
      }
    }
  }

  /** 主动技或猫扑冲刺回调：折影斗篷留假身 */
  public onDashOrSkill(
    upgrades: Record<UpgradeItemId, number>,
    px: number,
    py: number,
    baseDmg: number,
    cb: V2RelicCallbacks
  ): void {
    const cloakLv = upgrades.split_cloak ?? 0;
    if (cloakLv > 0) {
      this.spawnDecoy(px, py, cloakLv, baseDmg, cb);
    }
  }

  private plantCandle(
    x: number,
    y: number,
    candleLv: number,
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks
  ): void {
    this.candles.push({ x, y, lit: true, relightCd: 0, shootCd: 0.75, phase: rng() * Math.PI * 2 });
    if (this.candles.length >= MAX_CANDLES) {
      const dmg = Math.max(20, Math.round(baseDmg * (1.45 + (candleLv - 1) * 0.35) * this.getGildMult('living_candle')));
      // 4 根蜡烛同时立起引爆预告（无自伤，纯高燃清场！）
      for (const c of this.candles) {
        this.candleBooms.push({ x: c.x, y: c.y, timer: 0.45, damage: dmg, radius: 88 });
      }
      this.candles = [];
      cb.floatText(x, y - 30, '🕯 四烛齐爆!', '#ffbe55', 1.24);
    }
  }

  /** 击杀敌人回调：活体烛台（1 杀即立）/ 回声铜币（暴击或技能额外赠币）/ 余烬收割镰 */
  public onEnemyKilled(
    upgrades: Record<UpgradeItemId, number>,
    ex: number,
    ey: number,
    isCritOrSkill: boolean,
    isStatusOrEnvKill: boolean,
    enemies: V2RelicEnemyRef[],
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks
  ): void {
    const candleLv = upgrades.living_candle ?? 0;
    if (candleLv > 0) {
      this.plantCandle(ex, ey, candleLv, baseDmg, rng, cb);
    }

    const coinLv = upgrades.echo_coin ?? 0;
    if (coinLv > 0 && isCritOrSkill) {
      this.spawnEchoCoin(ex, ey, coinLv, (rng() - 0.5) * 30, (rng() - 0.5) * 30);
    }

    const scytheLv = upgrades.ember_scythe ?? 0;
    if (scytheLv > 0 && isStatusOrEnvKill) {
      const searchR = 300 + (scytheLv - 1) * 60;
      let target: V2RelicEnemyRef | null = null;
      let bestHp = Infinity;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - ex, e.y - ey) <= searchR && e.hp < bestHp) {
          bestHp = e.hp;
          target = e;
        }
      }
      if (target) {
        const dmg = Math.max(22, Math.round(baseDmg * (1.5 + (scytheLv - 1) * 0.35) * this.getGildMult('ember_scythe')));
        this.scytheArcs.push({ x: ex, y: ey, tx: target.x, ty: target.y, life: 0.24, maxLife: 0.24 });
        cb.damageEnemy(target.uid, dmg, '#ffd166', 0, '收割!');
        cb.playSfx('scythe');
      }
    }
  }

  /** 检查玩家子弹是否打中「回声铜币」，命中则分裂 3 发（金钟弹雨协同 5 发）高伤追踪金弹 */
  public tryHitEchoCoin(
    px: number,
    py: number,
    projDmg: number,
    enemies: V2RelicEnemyRef[],
    cb: V2RelicCallbacks,
    isGoldenBellRain = false,
    gildMult = 1
  ): boolean {
    if (this.coins.length === 0) return false;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (Math.hypot(px - c.x, py - c.y) <= 28) {
        this.coins.splice(i, 1);
        cb.playSfx('coin');
        cb.floatText(
          c.x,
          c.y - 16,
          isGoldenBellRain ? '叮! 金钟五连!' : '叮! 三分金弹',
          '#ffe066',
          isGoldenBellRain ? 1.18 : 1.08
        );
        cb.addTrauma(0.11);
        let baseAng = 0;
        let bestScore = Infinity;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          const score = e.isBoss ? d * 0.65 : d;
          if (score < bestScore) {
            bestScore = score;
            baseAng = Math.atan2(e.y - c.y, e.x - c.x);
          }
        }
        const splitDmg = Math.max(16, Math.round(projDmg * 0.95 * c.dmgMult * gildMult));
        const offsets = isGoldenBellRain ? [-0.42, -0.21, 0, 0.21, 0.42] : [-0.28, 0, 0.28];
        for (const off of offsets) {
          const a = baseAng + off;
          cb.spawnPlayerShot(c.x, c.y, Math.cos(a) * 520, Math.sin(a) * 520, splitDmg, 7.5, '#ffe066', 7.5);
        }
        return true;
      }
    }
    return false;
  }

  private spawnBellWave(px: number, py: number, lv: number, baseDmg: number, cb: V2RelicCallbacks): void {
    const g = this.getGildMult('inverse_bell');
    this.bellWaves.push({
      x: px,
      y: py,
      radius: 16,
      maxRadius: 118 * (1 + (lv - 1) * 0.16),
      life: 0.3,
      maxLife: 0.3,
      gildMult: g,
      damage: Math.max(12, Math.round(baseDmg * (0.72 + (lv - 1) * 0.25) * g)),
      hitUids: new Set()
    });
    cb.playSfx('bell');
  }

  private spawnAnkletWave(
    px: number,
    py: number,
    lv: number,
    baseDmg: number,
    enemies: V2RelicEnemyRef[],
    cb: V2RelicCallbacks
  ): void {
    const g = this.getGildMult('bone_anklet');
    const maxR = 115 + (lv - 1) * 16;
    this.ankletWaves.push({ x: px, y: py, r: 16, maxR, life: 0.28, maxLife: 0.28 });
    const dmg = Math.max(14, Math.round(baseDmg * (1.15 + (lv - 1) * 0.25) * g));
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - px, e.y - py) <= maxR + e.radius) {
        cb.damageEnemy(e.uid, dmg, '#8ffaff', 1.4, '骨铃!', 190);
      }
    }
    cb.playSfx('anklet');
  }

  private spawnMoth(px: number, py: number, angle: number, lv: number, rng: () => number): void {
    if (this.moths.length >= MAX_MOTHS) this.moths.shift();
    const ang = angle + (rng() - 0.5) * 0.45;
    const spd = 205 + (lv - 1) * 28;
    this.moths.push({
      x: px + Math.cos(ang) * 14,
      y: py + Math.sin(ang) * 14,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 5.5,
      fed: 0,
      phase: rng() * Math.PI * 2,
      dmgMult: (1 + (lv - 1) * 0.28) * this.getGildMult('fire_moth')
    });
  }

  private spawnEchoCoin(x: number, y: number, lv: number, vx: number, vy: number): void {
    if (this.coins.length >= MAX_COINS) this.coins.shift();
    this.coins.push({
      x,
      y,
      vx,
      vy,
      life: 4.5 + (lv - 1) * 1.2,
      phase: 0,
      dmgMult: 1 + (lv - 1) * 0.25
    });
  }

  private spawnDecoy(px: number, py: number, lv: number, baseDmg: number, cb: V2RelicCallbacks): void {
    if (this.decoys.length >= MAX_DECOYS) this.decoys.shift();
    const g = this.getGildMult('split_cloak');
    const maxHp = Math.round((3 + lv * 2) * g);
    this.decoys.push({
      x: px,
      y: py,
      life: 2.5,
      maxLife: 2.5,
      hp: maxHp,
      maxHp,
      dmg: Math.max(22, Math.round(baseDmg * (1.5 + (lv - 1) * 0.4) * g))
    });
    cb.playSfx('cloak');
  }

  private deflectNearbyProjectiles(
    px: number,
    py: number,
    rad: number,
    enemyProjectiles: V2RelicProjRef[],
    cb: V2RelicCallbacks
  ): void {
    let deflected = false;
    for (const ep of enemyProjectiles) {
      if (Math.hypot(ep.x - px, ep.y - py) <= rad) {
        const outAng = Math.atan2(ep.y - py, ep.x - px);
        const spd = Math.hypot(ep.vx, ep.vy) || 180;
        ep.vx = Math.cos(outAng) * spd * 1.15;
        ep.vy = Math.sin(outAng) * spd * 1.15;
        deflected = true;
      }
    }
    if (deflected) {
      cb.floatText(px, py - 34, '⌚ 磁偏!', '#9ff5ff', 0.96);
    }
  }

  /** 每帧更新全部 10 件机制道具实体；返回需要从 enemyProjectiles 删除的索引（降序） */
  public update(
    dt: number,
    roomW: number,
    roomH: number,
    px: number,
    py: number,
    movedDist: number,
    _playerInvuln: boolean,
    upgrades: Record<UpgradeItemId, number>,
    baseDmg: number,
    enemies: V2RelicEnemyRef[],
    enemyProjectiles: V2RelicProjRef[],
    cb: V2RelicCallbacks,
    isCombatActive = true,
    rng: () => number = () => 0.5,
    opts?: { hasInfernoMothSea?: boolean; hasBorrowedSoul?: boolean; gildedIds?: ReadonlySet<UpgradeItemId> }
  ): number[] {
    if (opts?.gildedIds) this.gildedIds = opts.gildedIds;
    this.animTime += dt;
    const toRemove = new Set<number>();

    // 1. 骨铃脚环：累计奔跑距离触发震波
    const ankletLv = upgrades.bone_anklet ?? 0;
    if (ankletLv > 0 && movedDist > 0.2) {
      this.moveDistAcc += movedDist;
      const threshold = Math.max(180, 230 - (ankletLv - 1) * 32);
      if (this.moveDistAcc >= threshold) {
        this.moveDistAcc -= threshold;
        this.spawnAnkletWave(px, py, ankletLv, baseDmg, enemies, cb);
      }
    }

    // 2. 磁铁怀表：自动周期脉冲 + 危急近弹快速开启（不罚站，不冲突荒雷之誓）
    const magnetLv = upgrades.magnet_watch ?? 0;
    if (magnetLv > 0) {
      const isIdle = movedDist < 0.8;
      if (isIdle) this.idleSec += dt;
      else this.idleSec = 0;

      if (this.magnetPulseTimer > 0) {
        this.magnetPulseTimer -= dt;
        if (this.magnetPulseTimer <= 0) {
          this.magnetPulseTimer = 0;
          this.magnetCooldown = Math.max(4.0, 7.0 - magnetLv); // Lv1=6s, Lv2=5s, Lv3=4s
          this.deflectNearbyProjectiles(px, py, this.getSlowFieldRadius(magnetLv), enemyProjectiles, cb);
        }
      } else if (isCombatActive) {
        this.magnetCooldown -= dt;
        const nearThreat =
          this.idleSec >= 0.25 &&
          enemyProjectiles.some((ep) => Math.hypot(ep.x - px, ep.y - py) <= 140);
        if (this.magnetCooldown <= 0 || nearThreat) {
          this.magnetPulseTimer = MAGNET_PULSE_DURATION * this.getGildMult('magnet_watch');
          this.magnetCooldown = Math.max(4.0, 7.0 - magnetLv);
          cb.floatText(px, py - 34, '⌚ 时滞磁环!', '#9ff5ff', 0.96);
          cb.playSfx('anklet');
        }
      }
    }

    // 3. 哑剧面具：战斗中周期性免费复刻（进房首触之外每 7s/5.5s 再触一次）
    const mimeLv = upgrades.mime_mask ?? 0;
    if (mimeLv > 0 && isCombatActive && enemies.length > 0) {
      this.mimeTimer -= dt;
      if (this.mimeTimer <= 0) {
        this.mimeTimer = (mimeLv >= 2 ? 5.5 : 7.0) / this.getGildMult('mime_mask');
        this.triggerMimeCast(upgrades, px, py, baseDmg, rng, cb);
      }
    }

    // 4. 逆鸣丧钟扩散波：伤敌 + 反甩敌弹
    for (let i = this.bellWaves.length - 1; i >= 0; i--) {
      const bw = this.bellWaves[i];
      bw.life -= dt;
      const t = 1 - Math.max(0, bw.life / bw.maxLife);
      bw.radius = 16 + (bw.maxRadius - 16) * t;
      for (const e of enemies) {
        if (e.hp <= 0 || bw.hitUids.has(e.uid)) continue;
        if (Math.hypot(e.x - bw.x, e.y - bw.y) <= bw.radius + e.radius) {
          bw.hitUids.add(e.uid);
          cb.damageEnemy(e.uid, bw.damage, '#fff3b0', 0, '震鸣!');
        }
      }
      let reflectedThisTick = 0;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        if (reflectedThisTick >= 3) break;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - bw.x, ep.y - bw.y) <= bw.radius + ep.radius) {
          toRemove.add(pi);
          reflectedThisTick++;
          let ang = Math.atan2(-ep.vy, -ep.vx);
          let bestD = Infinity;
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const d = Math.hypot(e.x - ep.x, e.y - ep.y);
            if (d < bestD) {
              bestD = d;
              ang = Math.atan2(e.y - ep.y, e.x - ep.x);
            }
          }
          cb.spawnPlayerShot(
            ep.x,
            ep.y,
            Math.cos(ang) * 460,
            Math.sin(ang) * 460,
            Math.max(12, Math.round(ep.damage * 1.15 * bw.gildMult)),
            Math.max(7, ep.radius + 2),
            '#fff3b0',
            0
          );
        }
      }
      if (bw.life <= 0) this.bellWaves.splice(i, 1);
    }

    // 5. 活体烛台：不碎掩体（挡弹后熄灭 2s 重燃）+ 自动吐火舌 + 四烛齐爆（无自伤）
    const candleLv = upgrades.living_candle ?? 0;
    for (let i = this.candles.length - 1; i >= 0; i--) {
      const c = this.candles[i];
      c.phase += dt * 6;
      if (!c.lit) {
        c.relightCd -= dt;
        if (c.relightCd <= 0) {
          c.lit = true;
          c.shootCd = 0.65;
        }
        continue;
      }
      let blocked = false;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - c.x, ep.y - c.y) <= ep.radius + 18) {
          toRemove.add(pi);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        c.lit = false;
        c.relightCd = CANDLE_RELIGHT_SEC;
        continue;
      }
      c.shootCd -= dt;
      if (c.shootCd <= 0 && enemies.length > 0) {
        c.shootCd = Math.max(1.0, 1.75 - (candleLv - 1) * 0.25);
        let nearest: V2RelicEnemyRef | null = null;
        let bd = 320;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          if (d < bd) {
            bd = d;
            nearest = e;
          }
        }
        if (nearest) {
          const ang = Math.atan2(nearest.y - c.y, nearest.x - c.x);
          cb.spawnPlayerShot(
            c.x,
            c.y,
            Math.cos(ang) * 400,
            Math.sin(ang) * 400,
            Math.max(12, Math.round(baseDmg * (0.65 + (candleLv - 1) * 0.2))),
            6.5,
            '#ff9e42',
            0
          );
        }
      }
    }

    for (let i = this.candleBooms.length - 1; i >= 0; i--) {
      const b = this.candleBooms[i];
      b.timer -= dt;
      if (b.timer <= 0) {
        this.candleBooms.splice(i, 1);
        cb.playSfx('boom');
        cb.addTrauma(0.32);
        const candleGild = opts?.gildedIds?.has('living_candle') ? 1.35 : 1;
        // 协同「焚渊蛾海」：四烛齐爆额外孵化 2 只饱食肥蛾追爆敌人！
        if (opts?.hasInfernoMothSea && this.candleBooms.length === 0) {
          this.spawnCrimsonFedMoths(b.x, b.y, 2, candleGild, rng);
          cb.floatText(b.x, b.y - 34, '🔥🦋 焚渊蛾海!', '#ff7b54', 1.2);
        }
        // 原地 AoE 爆破 + 2 枚追踪火球（纯伤敌，零自伤！）
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + e.radius) {
            cb.damageEnemy(
              e.uid,
              Math.round(b.damage * candleGild),
              '#ff8a3d',
              0,
              opts?.hasBorrowedSoul ? '借尸焚渊!' : '焚渊!',
              220
            );
          }
        }
        for (let k = 0; k < 2; k++) {
          const a = k * Math.PI + this.animTime;
          this.fireOrbs.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 260,
            vy: Math.sin(a) * 260,
            radius: 8.5,
            life: 1.4,
            damageEnemy: Math.round(b.damage * 0.65)
          });
        }
      }
    }

    const hw = roomW / 2 - 12;
    const hh = roomH / 2 - 12;
    for (let i = this.fireOrbs.length - 1; i >= 0; i--) {
      const o = this.fireOrbs[i];
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;
      let hit = Math.abs(o.x) > hw || Math.abs(o.y) > hh || o.life <= 0;
      if (!hit) {
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - o.x, e.y - o.y) <= o.radius + e.radius) {
            cb.damageEnemy(e.uid, o.damageEnemy, '#ff8a3d', 0);
            hit = true;
            break;
          }
        }
      }
      if (hit) this.fireOrbs.splice(i, 1);
    }

    // 6. 窃火飞蛾：优先吞敌弹膨胀，再撞爆敌人
    for (let i = this.moths.length - 1; i >= 0; i--) {
      const m = this.moths[i];
      m.life -= dt;
      m.phase += dt * 16;
      let tx = m.x + m.vx;
      let ty = m.y + m.vy;
      let chaseProjIdx = -1;
      let bd = 240;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        const d = Math.hypot(ep.x - m.x, ep.y - m.y);
        if (d < bd) {
          bd = d;
          chaseProjIdx = pi;
          tx = ep.x;
          ty = ep.y;
        }
      }
      let targetEnemy: V2RelicEnemyRef | null = null;
      if (chaseProjIdx < 0) {
        let ed = Infinity;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - m.x, e.y - m.y);
          if (d < ed) {
            ed = d;
            targetEnemy = e;
            tx = e.x;
            ty = e.y;
          }
        }
      }
      const dx = tx - m.x;
      const dy = ty - m.y;
      const dist = Math.hypot(dx, dy) || 1;
      const spd = 250 + m.fed * 18;
      m.vx += ((dx / dist) * spd - m.vx) * Math.min(1, dt * 8);
      m.vy += ((dy / dist) * spd - m.vy) * Math.min(1, dt * 8);
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      if (chaseProjIdx >= 0) {
        const ep = enemyProjectiles[chaseProjIdx];
        if (Math.hypot(ep.x - m.x, ep.y - m.y) <= ep.radius + 14 + m.fed * 1.5) {
          toRemove.add(chaseProjIdx);
          m.fed = Math.min(4, m.fed + 1);
          m.life = Math.max(m.life, 3.0);
        }
      }
      let exploded = m.life <= 0;
      if (!exploded && targetEnemy && Math.hypot(targetEnemy.x - m.x, targetEnemy.y - m.y) <= targetEnemy.radius + 12 + m.fed * 2) {
        const dmg = Math.round(18 * (1 + m.fed * 0.28) * m.dmgMult);
        cb.damageEnemy(targetEnemy.uid, dmg, m.fed >= 2 ? '#ff6b4a' : '#ffbe55', 0, m.fed >= 2 ? '肥蛾爆!' : undefined);
        if (m.fed >= 2) cb.addTrauma(0.14);
        exploded = true;
      }
      if (exploded) this.moths.splice(i, 1);
    }

    // 7. 回声铜币物理阻尼与过期（贴墙自动回弹留在场地内）
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.x = Math.max(-hw + 20, Math.min(hw - 20, c.x + c.vx * dt));
      c.y = Math.max(-hh + 20, Math.min(hh - 20, c.y + c.vy * dt));
      c.vx *= Math.exp(-5.0 * dt);
      c.vy *= Math.exp(-5.0 * dt);
      c.phase += dt * 7;
      c.life -= dt;
      if (c.life <= 0) this.coins.splice(i, 1);
    }

    // 8. 折影斗篷假身大范围挡弹 + 到期爆星屑击退
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.life -= dt;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - d.x, ep.y - d.y) <= ep.radius + DECOY_BLOCK_RADIUS) {
          toRemove.add(pi);
          d.hp -= 1;
          if (d.hp <= 0) break;
        }
      }
      if (d.life <= 0 || d.hp <= 0) {
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - d.x, e.y - d.y) <= 120 + e.radius) {
            cb.damageEnemy(e.uid, d.dmg, '#a8e6ff', 0, '星屑!', 220);
          }
        }
        this.decoys.splice(i, 1);
      }
    }

    // 9. 装饰性余烬弧光与骨铃波纹衰减
    for (let i = this.scytheArcs.length - 1; i >= 0; i--) {
      this.scytheArcs[i].life -= dt;
      if (this.scytheArcs[i].life <= 0) this.scytheArcs.splice(i, 1);
    }
    for (let i = this.ankletWaves.length - 1; i >= 0; i--) {
      const w = this.ankletWaves[i];
      w.life -= dt;
      w.r = 16 + (w.maxR - 16) * (1 - Math.max(0, w.life / w.maxLife));
      if (w.life <= 0) this.ankletWaves.splice(i, 1);
    }

    return Array.from(toRemove).sort((a, b) => b - a);
  }

  public renderFloor(ctx: CanvasRenderingContext2D, px: number, py: number, magnetLv: number): void {
    ctx.save();
    // 磁铁怀表减速磁环
    if (this.isSlowFieldActive(magnetLv)) {
      const rad = this.getSlowFieldRadius(magnetLv);
      ctx.strokeStyle = 'rgba(130, 235, 255, 0.48)';
      ctx.fillStyle = 'rgba(90, 200, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // 折影斗篷嘲讽脉冲环
    for (const d of this.decoys) {
      const pulse = 0.72 + Math.sin(this.animTime * 9) * 0.25;
      ctx.strokeStyle = `rgba(140, 224, 255, ${(0.34 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(d.x, d.y, DECOY_BLOCK_RADIUS + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // 骨铃震波
    for (const w of this.ankletWaves) {
      const a = Math.max(0, w.life / w.maxLife);
      ctx.strokeStyle = `rgba(143, 250, 255, ${a * 0.72})`;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 逆鸣丧钟波
    for (const bw of this.bellWaves) {
      const a = Math.max(0, bw.life / bw.maxLife);
      ctx.strokeStyle = `rgba(255, 243, 176, ${a * 0.85})`;
      ctx.lineWidth = 4 * a + 1.5;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 四烛齐爆 0.45s 预警环
    for (const b of this.candleBooms) {
      const p = 1 - Math.max(0, b.timer / 0.45);
      ctx.fillStyle = `rgba(255, 130, 52, ${(0.12 + p * 0.24).toFixed(3)})`;
      ctx.strokeStyle = `rgba(255, 214, 112, ${(0.65 + p * 0.35).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 26 + p * (b.radius - 26), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderEntities(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // 活体烛台（熄灭期间变灰暗烛芯提示正在重燃）
    for (const c of this.candles) {
      ctx.fillStyle = c.lit ? '#f2e8cf' : '#7b7470';
      ctx.fillRect(c.x - 4.5, c.y - 12, 9, 16);
      if (c.lit) {
        const flick = Math.sin(c.phase) * 1.6;
        ctx.fillStyle = '#ff9e2c';
        ctx.beginPath();
        ctx.arc(c.x + flick * 0.4, c.y - 15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.arc(c.x, c.y - 15, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#3c3735';
        ctx.fillRect(c.x - 1, c.y - 15, 2, 3);
      }
    }
    // 窃火飞蛾
    for (const m of this.moths) {
      const sz = 4.5 + m.fed * 1.6;
      const wing = Math.sin(m.phase) * sz * 0.9;
      ctx.fillStyle = m.fed >= 2 ? '#ff6b4a' : '#ffcf5c';
      ctx.beginPath();
      ctx.ellipse(m.x - sz * 0.8, m.y, sz * 0.9, Math.max(2, Math.abs(wing)), -0.3, 0, Math.PI * 2);
      ctx.ellipse(m.x + sz * 0.8, m.y, sz * 0.9, Math.max(2, Math.abs(wing)), 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(m.x, m.y, Math.max(2, sz * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    // 回声铜币（放大闪光圈，一眼可辨可射）
    for (const c of this.coins) {
      const rx = Math.max(3, Math.abs(Math.cos(c.phase)) * 10);
      ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 4, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 4 + Math.sin(c.phase * 0.7) * 3, rx, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 折影斗篷假身（含耐久点指示）
    for (const d of this.decoys) {
      const a = Math.max(0.32, d.life / d.maxLife);
      ctx.fillStyle = `rgba(140, 220, 255, ${(a * 0.58).toFixed(3)})`;
      ctx.strokeStyle = `rgba(220, 248, 255, ${(a * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const pipW = 4;
      const gap = 2;
      const totalW = d.maxHp * pipW + (d.maxHp - 1) * gap;
      for (let k = 0; k < Math.min(d.maxHp, 9); k++) {
        ctx.fillStyle = k < d.hp ? '#a8f0ff' : 'rgba(255,255,255,0.18)';
        ctx.fillRect(d.x - totalW / 2 + k * (pipW + gap), d.y - 26, pipW, 3);
      }
    }
    // 焚渊火雨追踪弹
    for (const o of this.fireOrbs) {
      ctx.fillStyle = 'rgba(255, 96, 36, 0.88)';
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    // 收割弧光
    for (const s of this.scytheArcs) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.strokeStyle = `rgba(255, 209, 102, ${a})`;
      ctx.lineWidth = 3.5 * a + 1;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.tx, s.ty);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * V2.0 十件跨流派零门槛机制道具运行时与渲染模块（V2.0.1 实测精修版）
 * 设计铁律：
 *   - 每一件道具在普通战斗房（5~13 只怪 / 12~25s）与 Boss 房（1 只 Boss）中都必须稳定、高频、直观生效
 *   - 零裸 Math.random()、零 DOM 依赖、ctx.save()/ctx.restore() 严格成对闭合
 *   - 零自伤陷阱（击杀奖励绝不反炸玩家）
 *
 * 十件机制道具：
 *   1. inverse_bell  逆鸣丧钟（每第 3 次射击震出音浪钟环，弹反敌弹伤敌）
 *   2. living_candle 活体烛台（每 1 杀或 Boss 房每 14 射立起不碎蜡烛挡弹吐火舌，单根驻留 10s，满 4 根齐爆焚渊火雨，无自伤）
 *   3. fire_moth     窃火飞蛾（每第 5 次射击放出追吃敌弹膨胀自爆的小火蛾，同屏上限 3）
 *   4. magnet_watch  磁铁怀表（仅当 180px 内存在敌弹威胁时触发 1.8s 时滞磁环，冷却 9.5s，减速 32% 并震偏）
 *   5. echo_coin     回声铜币（每 10 次射击自动在准星前方抛币，打中分裂 2 发追踪金弹；暴击/技能击杀另赠[1.8s CD]）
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
    homing?: number,
    visualStyle?: 'bell_reflect' | 'candle_flame' | 'coin_split' | 'mime_star'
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
  life: number;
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
const CANDLE_SHOT_INTERVAL_BOSS = 14;
const CANDLE_LIFETIME_SEC = 10.0;
const CANDLE_RELIGHT_SEC = 2.0;
const ECHO_COIN_KILL_CD = 1.8;
const MAX_MOTHS = 3;
const MAX_COINS = 4;
const MAX_DECOYS = 2;
const MAGNET_PULSE_DURATION = 1.8;
const DECOY_BLOCK_RADIUS = 26;

export class V2RelicRuntime {
  private fireCount = 0;
  private candleShotAcc = 0;
  private echoCoinKillCd = 0;
  private moveDistAcc = 0;
  private idleSec = 0;
  private magnetCooldown = 9.5; // V4.4 收敛：仅近弹威胁时响应
  private magnetPulseTimer = 0;
  private mimeTimer = 11.0;
  private mimeRoomUses = 0;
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
  private mimeWaves: Array<{ x: number; y: number; life: number; maxLife: number }> = [];

  public resetRun(): void {
    this.fireCount = 0;
    this.candleShotAcc = 0;
    this.echoCoinKillCd = 0;
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.magnetCooldown = 9.5;
    this.magnetPulseTimer = 0;
    this.mimeTimer = 11.0;
    this.mimeRoomUses = 0;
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
    this.mimeWaves = [];
    this.candleShotAcc = 0;
    this.echoCoinKillCd = 0;
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.magnetCooldown = 9.5;
    this.magnetPulseTimer = 0;
    this.mimeTimer = 11.0;
    this.mimeRoomUses = 0;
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

  /** 返回敌弹速度乘数（V4.4 收束为 32% 减速） */
  public getSlowFactor(magnetLv: number): number {
    if (magnetLv <= 0 || this.magnetPulseTimer <= 0) return 1;
    return 0.68;
  }

  public getSlowFieldRadius(magnetLv: number): number {
    return 180 + Math.max(0, magnetLv - 1) * 20;
  }

  /** 进新战斗房重置「哑剧面具」计数（V4.4 取消进房白嫖瞬发，改为战斗中周期复刻） */
  public onEnterCombatRoom(
    upgrades: Record<UpgradeItemId, number>,
    _px: number,
    _py: number,
    _baseDmg: number,
    _rng: () => number,
    _cb: V2RelicCallbacks
  ): void {
    this.clearRoom();
    if ((upgrades.mime_mask ?? 0) <= 0) return;
    this.mimeTimer = 11.0;
    this.mimeRoomUses = 0;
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
    this.mimeWaves.push({ x: px, y: py, life: 0.85, maxLife: 0.85 });
    const triggers = mimeLv >= 2 ? 2 : 1;

    for (let t = 0; t < triggers; t++) {
      if (ownedPool.length === 0) {
        // 先拿到哑剧面具时绝不做白板：保底射出 3 发追踪星屑（V4.4 收敛 5→3）
        const dmg = Math.max(12, Math.round(baseDmg * 0.85 * this.getGildMult('mime_mask')));
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3 + rng() * 0.4;
          cb.spawnPlayerShot(px, py, Math.cos(a) * 390, Math.sin(a) * 390, dmg, 6.5, '#9ff5ff', 6.0, 'mime_star');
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
    if (bellLv > 0 && this.fireCount % 5 === 0) {
      this.spawnBellWave(px, py, bellLv, baseDmg, cb);
    }
    const mothLv = upgrades.fire_moth ?? 0;
    if (mothLv > 0 && this.fireCount % 5 === 0) {
      this.spawnMoth(px, py, aimAngle, mothLv, rng);
      cb.playSfx('moth');
    }
    const coinLv = upgrades.echo_coin ?? 0;
    if (coinLv > 0) {
      const coinEvery = 10; // V4.4 去割草收束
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
    this.candles.push({ x, y, lit: true, relightCd: 0, shootCd: 0.75, life: CANDLE_LIFETIME_SEC, phase: rng() * Math.PI * 2 });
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
    if (coinLv > 0 && isCritOrSkill && this.echoCoinKillCd <= 0) {
      this.echoCoinKillCd = ECHO_COIN_KILL_CD;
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
          isGoldenBellRain ? '叮! 金钟五连!' : '叮! 双分金弹',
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
        const splitDmg = Math.max(14, Math.round(projDmg * 0.9 * c.dmgMult * gildMult));
        const offsets = isGoldenBellRain ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.18, 0.18];
        for (const off of offsets) {
          const a = baseAng + off;
          cb.spawnPlayerShot(c.x, c.y, Math.cos(a) * 520, Math.sin(a) * 520, splitDmg, 7.0, '#ffe89c', 7.5, 'coin_split');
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
    if (this.echoCoinKillCd > 0) this.echoCoinKillCd = Math.max(0, this.echoCoinKillCd - dt);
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
          this.magnetCooldown = 9.5;
          this.deflectNearbyProjectiles(px, py, this.getSlowFieldRadius(magnetLv), enemyProjectiles, cb);
        }
      } else if (isCombatActive) {
        this.magnetCooldown -= dt;
        const nearThreat = enemyProjectiles.some((ep) => Math.hypot(ep.x - px, ep.y - py) <= 180);
        if (this.magnetCooldown <= 0 && nearThreat) {
          this.magnetPulseTimer = MAGNET_PULSE_DURATION * this.getGildMult('magnet_watch');
          this.magnetCooldown = 9.5;
          cb.floatText(px, py - 34, '⌚ 时滞磁环!', '#9ff5ff', 0.96);
          cb.playSfx('anklet');
        }
      }
    }

    // 3. 哑剧面具（V4.4 收敛）：每 11s 复刻 1 次，单房上限 3 次
    const mimeLv = upgrades.mime_mask ?? 0;
    if (mimeLv > 0 && isCombatActive && enemies.length > 0 && this.mimeRoomUses < 3) {
      this.mimeTimer -= dt;
      if (this.mimeTimer <= 0) {
        this.mimeTimer = 11.0 / this.getGildMult('mime_mask');
        this.mimeRoomUses += 1;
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
            Math.max(6.5, ep.radius + 1),
            '#a8f5ff',
            0,
            'bell_reflect'
          );
        }
      }
      if (bw.life <= 0) this.bellWaves.splice(i, 1);
    }

    // 5. 活体烛台：不碎掩体（单根驻留 10s，挡弹后熄灭 2s 重燃）+ 自动吐火舌 + 四烛齐爆（无自伤）
    const candleLv = upgrades.living_candle ?? 0;
    for (let i = this.candles.length - 1; i >= 0; i--) {
      const c = this.candles[i];
      c.phase += dt * 6;
      c.life -= dt;
      if (c.life <= 0) {
        this.candles.splice(i, 1);
        continue;
      }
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
            6.2,
            '#ffd97d',
            0,
            'candle_flame'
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
        // 原地 AoE 爆破 + 2 枚追踪火球（纯伤敌，零自伤；b.damage 在 plantCandle 已乘过一次镀金，此处禁二次相乘）
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) <= b.radius + e.radius) {
            cb.damageEnemy(
              e.uid,
              Math.round(b.damage),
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
    for (let i = this.mimeWaves.length - 1; i >= 0; i--) {
      this.mimeWaves[i].life -= dt;
      if (this.mimeWaves[i].life <= 0) this.mimeWaves.splice(i, 1);
    }

    return Array.from(toRemove).sort((a, b) => b - a);
  }

  public renderFloor(ctx: CanvasRenderingContext2D, px: number, py: number, magnetLv: number): void {
    ctx.save();
    // 1. 磁铁怀表：暗青罗盘双环 + 12 刻度 + 逆转古铜表针 + 向内收拢磁弧
    if (this.isSlowFieldActive(magnetLv)) {
      const rad = this.getSlowFieldRadius(magnetLv);
      const gildedMagnet = this.gildedIds.has('magnet_watch');
      const pulseRatio = Math.max(0, Math.min(1, this.magnetPulseTimer / MAGNET_PULSE_DURATION));
      const fadeIn = Math.min(1, (1 - pulseRatio) * 7 + 0.35);
      const alphaBase = Math.min(1, pulseRatio * 2.4) * fadeIn;
      const ringCol = gildedMagnet ? '224, 190, 112' : '143, 212, 222';

      // 内底微晕（纯半透明同心层，零每帧渐变）
      ctx.fillStyle = `rgba(92, 168, 188, ${(0.045 * alphaBase).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(143, 212, 222, ${(0.03 * alphaBase).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // 外虚线磁环与内细实线表盘环
      ctx.strokeStyle = `rgba(${ringCol}, ${(0.62 * alphaBase).toFixed(3)})`;
      ctx.lineWidth = gildedMagnet ? 2.4 : 2.0;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(px, py, rad, this.animTime * 0.45, this.animTime * 0.45 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = `rgba(184, 146, 78, ${(0.48 * alphaBase).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, rad - 8, 0, Math.PI * 2);
      ctx.stroke();

      // 12 枚罗马表盘刻度（强化 12/3/6/9 主刻度的辨识度）
      for (let i = 0; i < 12; i++) {
        const ang = (i * Math.PI) / 6;
        const isCardinal = i % 3 === 0;
        const rIn = rad - (isCardinal ? 20 : 12);
        const rOut = rad - 2;
        ctx.strokeStyle = isCardinal
          ? `rgba(242, 224, 184, ${(0.78 * alphaBase).toFixed(3)})`
          : `rgba(${ringCol}, ${(0.48 * alphaBase).toFixed(3)})`;
        ctx.lineWidth = isCardinal ? 2.6 : 1.3;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(ang) * rIn, py + Math.sin(ang) * rIn);
        ctx.lineTo(px + Math.cos(ang) * rOut, py + Math.sin(ang) * rOut);
        ctx.stroke();
      }

      // 逆转古铜时/分表针（提亮并加骨白针尖）
      const handAng = -this.animTime * 1.9;
      const hx1 = px + Math.cos(handAng) * (rad * 0.58);
      const hy1 = py + Math.sin(handAng) * (rad * 0.58);
      ctx.strokeStyle = `rgba(242, 210, 139, ${(0.62 * alphaBase).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(hx1, hy1);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 246, 222, ${(0.72 * alphaBase).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(hx1, hy1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(143, 212, 222, ${(0.54 * alphaBase).toFixed(3)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(handAng * 0.25 + 1.1) * (rad * 0.36), py + Math.sin(handAng * 0.25 + 1.1) * (rad * 0.36));
      ctx.stroke();

      // 4 枚向内收拢的磁力引弧（含端珠）
      const pull = (this.animTime * 0.9) % 1;
      const pullR = rad * (0.92 - pull * 0.4);
      const pullA = Math.sin(pull * Math.PI) * 0.58 * alphaBase;
      ctx.strokeStyle = `rgba(216, 244, 250, ${pullA.toFixed(3)})`;
      ctx.lineWidth = 2.0;
      for (let i = 0; i < 4; i++) {
        const baseA = i * (Math.PI / 2) + this.animTime * 0.65;
        ctx.beginPath();
        ctx.arc(px, py, pullR, baseA - 0.28, baseA + 0.28);
        ctx.stroke();
        ctx.fillStyle = `rgba(216, 244, 250, ${pullA.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px + Math.cos(baseA) * pullR, py + Math.sin(baseA) * pullR, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 折影斗篷嘲讽菱形涟漪（地面阵位提示）
    for (const d of this.decoys) {
      const lifeA = Math.max(0.25, Math.min(1, d.life / d.maxLife));
      const pulse = 0.78 + Math.sin(this.animTime * 8) * 0.22;
      const rr = DECOY_BLOCK_RADIUS + 10;
      const gildedCloak = this.gildedIds.has('split_cloak');
      ctx.fillStyle = `rgba(48, 86, 128, ${(0.08 * lifeA).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y + 4, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = gildedCloak
        ? `rgba(224, 190, 112, ${(0.44 * pulse * lifeA).toFixed(3)})`
        : `rgba(143, 212, 222, ${(0.38 * pulse * lifeA).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(d.x, d.y + 4, rr, -this.animTime * 1.2, -this.animTime * 1.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // 4 枚微菱角方位标
      ctx.fillStyle = `rgba(216, 244, 250, ${(0.46 * pulse * lifeA).toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const ang = i * (Math.PI / 2) + Math.PI / 4;
        const cx = d.x + Math.cos(ang) * rr;
        const cy = d.y + 4 + Math.sin(ang) * rr;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 3);
        ctx.lineTo(cx + 3, cy);
        ctx.lineTo(cx, cy + 3);
        ctx.lineTo(cx - 3, cy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. 骨铃脚环：双层霜青裂冰震环 + 8 向短距骨刺芒线
    const gildedAnklet = this.gildedIds.has('bone_anklet');
    for (const w of this.ankletWaves) {
      const a = Math.max(0, w.life / w.maxLife);
      // 淡霜内晕
      ctx.fillStyle = `rgba(143, 212, 222, ${(a * 0.08).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
      // 外主霜环
      ctx.strokeStyle = `rgba(216, 244, 250, ${(a * 0.78).toFixed(3)})`;
      ctx.lineWidth = 2.6 * a + 0.8;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      // 偏相内骨环
      ctx.strokeStyle = gildedAnklet
        ? `rgba(224, 190, 112, ${(a * 0.62).toFixed(3)})`
        : `rgba(143, 212, 222, ${(a * 0.48).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(6, w.r - 7), 0, Math.PI * 2);
      ctx.stroke();
      // 8 向碎骨冰刺芒线
      const spikeLen = 7 + 5 * (1 - a);
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + (1 - a) * 0.25;
        const r0 = Math.max(4, w.r - spikeLen * 0.6);
        const r1 = w.r + spikeLen * 0.55;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(221, 208, 184, ${(a * 0.75).toFixed(3)})`
          : `rgba(143, 212, 222, ${(a * 0.6).toFixed(3)})`;
        ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(w.x + Math.cos(ang) * r0, w.y + Math.sin(ang) * r0);
        ctx.lineTo(w.x + Math.cos(ang) * r1, w.y + Math.sin(ang) * r1);
        ctx.stroke();
      }
    }

    // 4. 逆鸣丧钟：双层偏相古铜金音浪环 + 8 枚放射音纹刻痕 + 镀金外辉
    for (const bw of this.bellWaves) {
      const a = Math.max(0, bw.life / bw.maxLife);
      const isGild = bw.gildMult > 1;
      // 暖铜微晕
      ctx.fillStyle = `rgba(184, 146, 78, ${(a * 0.08).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.radius, 0, Math.PI * 2);
      ctx.fill();
      // 深墨衬边（压暗地面保持古铜锐利）
      ctx.strokeStyle = `rgba(26, 21, 27, ${(a * 0.52).toFixed(3)})`;
      ctx.lineWidth = 6 * a + 2;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.radius, 0, Math.PI * 2);
      ctx.stroke();
      // 主古铜金环
      ctx.strokeStyle = `rgba(242, 210, 139, ${(a * 0.9).toFixed(3)})`;
      ctx.lineWidth = 3 * a + 1.2;
      ctx.beginPath();
      ctx.arc(bw.x, bw.y, bw.radius, 0, Math.PI * 2);
      ctx.stroke();
      // 偏相内音浪环
      if (bw.radius > 14) {
        ctx.strokeStyle = `rgba(184, 146, 78, ${(a * 0.58).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bw.x, bw.y, bw.radius - 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 镀金外细亮环
      if (isGild) {
        ctx.strokeStyle = `rgba(255, 240, 194, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(bw.x, bw.y, bw.radius + 7, this.animTime * 2, this.animTime * 2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // 8 枚放射音纹刻痕
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rIn = Math.max(8, bw.radius - 13);
        const rOut = bw.radius + 5;
        ctx.strokeStyle = `rgba(221, 208, 184, ${(a * 0.7).toFixed(3)})`;
        ctx.lineWidth = isGild ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.moveTo(bw.x + Math.cos(ang) * rIn, bw.y + Math.sin(ang) * rIn);
        ctx.lineTo(bw.x + Math.cos(ang) * rOut, bw.y + Math.sin(ang) * rOut);
        ctx.stroke();
      }
    }

    // 5. 四烛齐爆：待爆蜡烛赤金连线 + 十字星焰法阵 + 收缩预警内环
    if (this.candleBooms.length > 1) {
      const linkP = 1 - Math.max(0, this.candleBooms[0].timer / 0.45);
      ctx.strokeStyle = `rgba(224, 134, 59, ${(0.28 + linkP * 0.5).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      for (let i = 0; i < this.candleBooms.length; i++) {
        const aB = this.candleBooms[i];
        const bB = this.candleBooms[(i + 1) % this.candleBooms.length];
        ctx.moveTo(aB.x, aB.y);
        ctx.lineTo(bB.x, bB.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const b of this.candleBooms) {
      const p = 1 - Math.max(0, b.timer / 0.45);
      const curR = b.radius;
      const innerR = Math.max(8, curR * (1 - p * 0.85));
      // 友军暖金炼金阵（彻底告别像敌方 doom_blast 的赤红危险圈）
      ctx.fillStyle = `rgba(242, 210, 139, ${(0.08 + p * 0.14).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + Math.PI / 8;
        const vx = b.x + Math.cos(ang) * curR;
        const vy = b.y + Math.sin(ang) * curR;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      // 虚线圣金外框 + 旋转内收缩金菱
      ctx.strokeStyle = `rgba(255, 232, 160, ${(0.58 + p * 0.34).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255, 248, 224, ${(0.62 + p * 0.32).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const ang = p * 0.78 + (i * Math.PI) / 2;
        const vx = b.x + Math.cos(ang) * innerR;
        const vy = b.y + Math.sin(ang) * innerR;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.stroke();
      // 十字星焰法阵（随引爆旋转微收）
      const rot = p * 0.78;
      ctx.strokeStyle = `rgba(255, 224, 148, ${(0.45 + p * 0.5).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const ang = rot + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(ang) * 6, b.y + Math.sin(ang) * 6);
        ctx.lineTo(b.x + Math.cos(ang) * (curR * 0.88), b.y + Math.sin(ang) * (curR * 0.88));
        ctx.stroke();
      }
      // 中心炼金菱形爆星核（替代实心靶心圆球）
      const starR = 7 + p * 8;
      const coreR = 2.6 + p * 2.2;
      ctx.fillStyle = `rgba(224, 134, 59, ${(0.38 + p * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, starR * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 246, 222, ${(0.62 + p * 0.38).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = rot + (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? starR : coreR;
        const sx = b.x + Math.cos(ang) * rr;
        const sy = b.y + Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // 6. 哑剧面具复刻扩散弧环（幽紫戏剧双面纹 + 眉眼菱芒）
    for (const mw of this.mimeWaves) {
      const a = Math.max(0, mw.life / mw.maxLife);
      const r = 18 + (1 - a) * 86;
      ctx.strokeStyle = `rgba(124, 240, 255, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(mw.x, mw.y, r, 0.28, Math.PI - 0.28);
      ctx.stroke();
      ctx.strokeStyle = `rgba(235, 250, 255, ${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mw.x, mw.y, r, Math.PI + 0.28, Math.PI * 2 - 0.28);
      ctx.stroke();
      // 内侧细影弧（友军冰青星纹分层）
      if (r > 24) {
        ctx.strokeStyle = `rgba(143, 212, 222, ${(a * 0.34).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(mw.x, mw.y, r - 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // 左右面具眼孔菱星
      ctx.fillStyle = `rgba(235, 212, 255, ${(a * 0.92).toFixed(3)})`;
      for (const sgn of [-1, 1]) {
        const mx = mw.x + sgn * r * 0.98;
        const my = mw.y;
        const sz = 4.6 * a + 1.5;
        ctx.beginPath();
        ctx.moveTo(mx, my - sz);
        ctx.lineTo(mx + sz * 0.65, my);
        ctx.lineTo(mx, my + sz);
        ctx.lineTo(mx - sz * 0.65, my);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  public renderEntities(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // 1. 活体烛台：接地影 + 古铜托盘 + 融蜡滴痕 + 三层摇曳泪滴火苗 + 柔润暖晕 / 熄灭重燃弧
    const gildedCandle = this.gildedIds.has('living_candle');
    for (const c of this.candles) {
      const fading = c.life < 1.5;
      const flickerA = fading ? 0.45 + 0.45 * Math.abs(Math.sin(this.animTime * 18)) : 1;
      ctx.save();
      ctx.globalAlpha = flickerA;
      // 接地暗影
      ctx.fillStyle = 'rgba(10, 8, 14, 0.45)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 6, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 点燃时的同心层柔润暖晕（零每帧渐变）
      if (c.lit) {
        const glowPulse = 0.88 + Math.sin(c.phase * 1.3) * 0.12;
        ctx.fillStyle = `rgba(224, 134, 59, ${(0.09 * glowPulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 16, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(242, 210, 139, ${(0.14 * glowPulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 16, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // 古铜烛盘底座（含深墨外轮廓）
      ctx.fillStyle = '#1A151B';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 4.5, 9.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gildedCandle ? '#D9B15F' : '#96743E';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 3.5, 8.2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2D28B';
      ctx.beginPath();
      ctx.ellipse(c.x - 1.5, c.y + 2.6, 3.5, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();

      // 蜡柱主体（左上 11 点钟暖光，深墨描边）
      ctx.fillStyle = '#1A151B';
      ctx.fillRect(c.x - 5.5, c.y - 12.5, 11, 16.5);
      ctx.fillStyle = c.lit ? '#DDD0B8' : '#6A6362';
      ctx.fillRect(c.x - 4.2, c.y - 11.2, 8.4, 14.5);
      ctx.fillStyle = c.lit ? '#F5EFE1' : '#857E7B';
      ctx.fillRect(c.x - 4.2, c.y - 11.2, 3.2, 14.5);
      // 血蜡滴痕
      ctx.fillStyle = c.lit ? '#9E2B33' : '#4E2E32';
      ctx.fillRect(c.x - 2.6, c.y - 11.2, 2.2, 5.5);
      ctx.fillRect(c.x + 1.4, c.y - 11.2, 1.9, 8);
      ctx.beginPath();
      ctx.arc(c.x + 2.3, c.y - 2.8, 1.4, 0, Math.PI * 2);
      ctx.fill();

      if (c.lit) {
        // 烛芯
        ctx.fillStyle = '#1A151B';
        ctx.fillRect(c.x - 0.8, c.y - 14, 1.6, 3.2);
        // 三层摇曳泪滴火苗
        const sway = Math.sin(c.phase) * 1.9;
        const tall = 10 + Math.cos(c.phase * 1.7) * 1.6;
        // 外炽绯橙焰
        ctx.fillStyle = '#D96432';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - 13);
        ctx.quadraticCurveTo(c.x - 5.6, c.y - 16.5, c.x + sway, c.y - 13 - tall);
        ctx.quadraticCurveTo(c.x + 5.6, c.y - 16.5, c.x, c.y - 13);
        ctx.closePath();
        ctx.fill();
        // 中暖金焰
        ctx.fillStyle = '#F2C166';
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - 13.5);
        ctx.quadraticCurveTo(c.x - 3.2, c.y - 16.5, c.x + sway * 0.65, c.y - 13 - tall * 0.72);
        ctx.quadraticCurveTo(c.x + 3.2, c.y - 16.5, c.x, c.y - 13.5);
        ctx.closePath();
        ctx.fill();
        // 内骨白热核
        ctx.fillStyle = '#FFF6DE';
        ctx.beginPath();
        ctx.ellipse(c.x + sway * 0.25, c.y - 16, 1.5, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 熄灭：余烬灰芯 + 居中细腻重燃进度弧环
        ctx.fillStyle = '#3A3234';
        ctx.fillRect(c.x - 1, c.y - 14.2, 2, 3.4);
        const relightP = 1 - Math.max(0, Math.min(1, c.relightCd / CANDLE_RELIGHT_SEC));
        ctx.strokeStyle = 'rgba(26, 21, 27, 0.55)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 13.5, 8.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#E0863B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 13.5, 8.8, -Math.PI / 2, -Math.PI / 2 + relightP * Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 窃火飞蛾：双层半透明前/后翅 + 暗墨翅脉 + 触角 + 尾迹余烬 + 饱食绯红炽环
    for (const m of this.moths) {
      const sz = 5.2 + m.fed * 1.5;
      const isFed = m.fed >= 2;
      const isGild = m.dmgMult > 1;
      const moveAng = Math.atan2(m.vy, m.vx);
      const flap = 0.58 + Math.sin(m.phase) * 0.42;

      // 尾迹余烬粒（沿速度反向偏移）
      for (let t = 1; t <= 2; t++) {
        const tx = m.x - Math.cos(moveAng) * (t * 7 + 3);
        const ty = m.y - Math.sin(moveAng) * (t * 7 + 3) + Math.sin(m.phase * 0.4 + t) * 2;
        ctx.fillStyle = isFed
          ? `rgba(217, 78, 69, ${(0.42 / t).toFixed(3)})`
          : `rgba(224, 154, 72, ${(0.38 / t).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.max(1.2, (3.2 - t * 0.8) + m.fed * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      // 饱食圣金双细环（友军辨识度：绝不使用绯红敌警圈）
      if (isFed) {
        const hp = 0.74 + Math.sin(m.phase * 0.6) * 0.22;
        ctx.strokeStyle = `rgba(255, 224, 128, ${(0.62 * hp).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(m.x, m.y, sz * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(242, 210, 139, ${(0.1 * hp).toFixed(3)})`;
        ctx.fill();
        ctx.stroke();
      }

      // 后翅（暖金琥珀）
      ctx.fillStyle = isFed ? 'rgba(214, 162, 74, 0.86)' : 'rgba(150, 108, 62, 0.78)';
      ctx.strokeStyle = isGild ? '#F2D28B' : '#1A151B';
      ctx.lineWidth = 1;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(m.x + sgn * sz * 0.55, m.y + sz * 0.36, sz * 0.62 * flap, sz * 0.48, sgn * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 前翅（双层渐变感 + 翅斑）
      ctx.fillStyle = isFed ? 'rgba(224, 102, 74, 0.92)' : 'rgba(236, 194, 102, 0.92)';
      ctx.strokeStyle = isGild ? '#FFF0C2' : '#1A151B';
      ctx.lineWidth = 1.1;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(m.x + sgn * sz * 0.88, m.y - sz * 0.14, sz * 0.95 * flap, sz * 0.58, sgn * -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 翅面骨白微斑
        ctx.fillStyle = '#FFF3D1';
        ctx.beginPath();
        ctx.arc(m.x + sgn * sz * 0.92 * flap, m.y - sz * 0.18, Math.max(1.1, sz * 0.17), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isFed ? 'rgba(224, 102, 74, 0.92)' : 'rgba(236, 194, 102, 0.92)';
      }

      // 虫身与触角
      ctx.strokeStyle = '#1A151B';
      ctx.lineWidth = 1;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(m.x + sgn * 1.2, m.y - sz * 0.35);
        ctx.quadraticCurveTo(m.x + sgn * sz * 0.5, m.y - sz * 1.05, m.x + sgn * sz * 0.85, m.y - sz * 0.82);
        ctx.stroke();
      }
      ctx.fillStyle = '#1A151B';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, Math.max(2, sz * 0.32), Math.max(3, sz * 0.62), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF6DE';
      ctx.beginPath();
      ctx.arc(m.x, m.y - sz * 0.25, Math.max(1.4, sz * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 回声铜币：接地影 + 旋转双层方孔古铜厚币 + 十字星芒（一眼识别可射爆）
    for (const c of this.coins) {
      const bob = Math.sin(c.phase * 0.7) * 3;
      const cy = c.y - 6 + bob;
      const spin = Math.cos(c.phase);
      const rx = Math.max(2.6, Math.abs(spin) * 10.5);
      const ry = 10.5;
      const isGild = c.dmgMult > 1;

      // 地面接触影
      ctx.fillStyle = 'rgba(10, 8, 14, 0.4)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 8, Math.max(4, rx * 0.85), 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 暖金定位微环
      ctx.fillStyle = isGild ? 'rgba(242, 210, 139, 0.16)' : 'rgba(184, 146, 78, 0.12)';
      ctx.beginPath();
      ctx.arc(c.x, cy, 15.5, 0, Math.PI * 2);
      ctx.fill();

      // 厚边阴影面
      ctx.fillStyle = '#6E5023';
      ctx.strokeStyle = '#1A151B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(c.x + (spin >= 0 ? 1.8 : -1.8), cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 正面古铜金面
      ctx.fillStyle = isGild ? '#F2D28B' : '#D4A857';
      ctx.strokeStyle = '#FFF3D1';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(c.x, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 中央方孔（透出暗底并带高光边，辨识度拉满）
      if (rx > 4.2) {
        const hw = Math.max(1.8, rx * 0.34);
        const hh = 3.4;
        ctx.fillStyle = '#1A151B';
        ctx.fillRect(c.x - hw, cy - hh, hw * 2, hh * 2);
        ctx.strokeStyle = '#FFF0C2';
        ctx.lineWidth = 0.9;
        ctx.strokeRect(c.x - hw, cy - hh, hw * 2, hh * 2);
      }

      // 十字星芒闪光（右上角随相位闪烁）
      const spark = 0.55 + Math.sin(c.phase * 1.4) * 0.45;
      const sx = c.x + 7.5;
      const sy = cy - 8.5;
      const sl = (isGild ? 7.5 : 5.5) * spark;
      ctx.strokeStyle = '#FFF8E0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - sl, sy);
      ctx.lineTo(sx + sl, sy);
      ctx.moveTo(sx, sy - sl);
      ctx.lineTo(sx, sy + sl);
      ctx.stroke();
    }

    // 4. 折影斗篷假身：接地影 + 尖角哥特斗篷剪影 + 幽暗兜帽骨白眼 + 菱形护盾符珠
    const gildedCloak = this.gildedIds.has('split_cloak');
    for (const d of this.decoys) {
      const a = Math.max(0.35, Math.min(1, d.life / d.maxLife));
      const floatY = Math.sin(this.animTime * 5 + d.x) * 2.2;
      const by = d.y + floatY;
      // 接地黑影
      ctx.fillStyle = `rgba(10, 8, 14, ${(0.45 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y + 11, 13, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 飘散残影尾（两道暗青半透明）
      for (let t = 1; t <= 2; t++) {
        const sway = Math.sin(this.animTime * 6 + t * 1.8) * 3.5;
        ctx.fillStyle = `rgba(92, 168, 198, ${(0.18 * a / t).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(d.x - 10 + sway, by + 6);
        ctx.lineTo(d.x + 10 + sway, by + 6);
        ctx.lineTo(d.x + sway * 1.4, by + 16 + t * 3);
        ctx.closePath();
        ctx.fill();
      }

      // 哥特尖角斗篷剪影
      const edgeCol = gildedCloak ? `rgba(242, 210, 139, ${(0.9 * a).toFixed(3)})` : `rgba(143, 212, 222, ${(0.88 * a).toFixed(3)})`;
      ctx.fillStyle = `rgba(28, 34, 54, ${(0.86 * a).toFixed(3)})`;
      ctx.strokeStyle = edgeCol;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(d.x, by - 21); // 尖兜帽顶
      ctx.quadraticCurveTo(d.x - 10, by - 14, d.x - 13, by - 2);
      ctx.lineTo(d.x - 16, by + 9); // 左角下摆
      ctx.quadraticCurveTo(d.x - 6, by + 5, d.x, by + 11);
      ctx.quadraticCurveTo(d.x + 6, by + 5, d.x + 16, by + 9); // 右角下摆
      ctx.lineTo(d.x + 13, by - 2);
      ctx.quadraticCurveTo(d.x + 10, by - 14, d.x, by - 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 兜帽内深渊阴影 + 两颗微光骨白眼
      ctx.fillStyle = `rgba(12, 10, 18, ${(0.92 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, by - 10.5, 5.8, 6.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = gildedCloak ? `rgba(255, 240, 194, ${a.toFixed(3)})` : `rgba(216, 244, 250, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x - 2.3, by - 10.5, 1.45, 0, Math.PI * 2);
      ctx.arc(d.x + 2.3, by - 10.5, 1.45, 0, Math.PI * 2);
      ctx.fill();

      // 菱形护盾符珠指示器（取代生硬方块血条）
      const count = Math.min(d.maxHp, 7);
      const gap = 6.5;
      const startX = d.x - ((count - 1) * gap) / 2;
      const pipY = by - 27;
      for (let k = 0; k < count; k++) {
        const px = startX + k * gap;
        const alive = k < d.hp;
        ctx.fillStyle = alive ? (gildedCloak ? '#F2D28B' : '#9FE6F2') : 'rgba(26, 21, 27, 0.55)';
        ctx.strokeStyle = alive ? '#1A151B' : 'rgba(221, 208, 184, 0.25)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(px, pipY - 2.8);
        ctx.lineTo(px + 2.4, pipY);
        ctx.lineTo(px, pipY + 2.8);
        ctx.lineTo(px - 2.4, pipY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. 焚渊火雨追踪弹：锐利圣金菱刃（友军形态，绝不与敌方红圆球混淆）
    for (const o of this.fireOrbs) {
      const ang = Math.atan2(o.vy, o.vx);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(ang);
      // 柔和金白尾流
      ctx.fillStyle = 'rgba(255, 224, 130, 0.34)';
      ctx.beginPath();
      ctx.moveTo(o.radius * 0.6, 0);
      ctx.lineTo(-o.radius * 2.5, -o.radius * 0.55);
      ctx.lineTo(-o.radius * 2.1, 0);
      ctx.lineTo(-o.radius * 2.5, o.radius * 0.55);
      ctx.closePath();
      ctx.fill();
      // 主暖金菱形火矢
      ctx.fillStyle = '#F2C166';
      ctx.beginPath();
      ctx.moveTo(o.radius * 1.35, 0);
      ctx.lineTo(0, -o.radius * 0.78);
      ctx.lineTo(-o.radius * 1.05, 0);
      ctx.lineTo(0, o.radius * 0.78);
      ctx.closePath();
      ctx.fill();
      // 亮白热芯
      ctx.fillStyle = '#FFFDF0';
      ctx.beginPath();
      ctx.moveTo(o.radius * 0.85, 0);
      ctx.lineTo(0, -o.radius * 0.38);
      ctx.lineTo(-o.radius * 0.52, 0);
      ctx.lineTo(0, o.radius * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. 余烬收割镰：尖收双贝塞尔新月弯镰刀面（中饱满、两端锐尖）+ 骨白刃锋 + 十字溅星
    const gildedScythe = this.gildedIds.has('ember_scythe');
    for (const s of this.scytheArcs) {
      const a = Math.max(0, s.life / s.maxLife);
      const mx = (s.x + s.tx) * 0.5;
      const my = (s.y + s.ty) * 0.5;
      const dx = s.tx - s.x;
      const dy = s.ty - s.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bow = Math.min(36, Math.max(16, len * 0.32));
      const thickness = (gildedScythe ? 14 : 11.5) * (0.65 + 0.35 * a);
      const outerCx = mx + nx * (bow + thickness);
      const outerCy = my + ny * (bow + thickness);
      const innerCx = mx + nx * (bow - thickness * 0.35);
      const innerCy = my + ny * (bow - thickness * 0.35);

      // 外星金/镀金刀背光晕（友军圣金清白语义，彻底区分敌方紫镰）
      ctx.fillStyle = gildedScythe
        ? `rgba(255, 226, 138, ${(a * 0.56).toFixed(3)})`
        : `rgba(224, 184, 102, ${(a * 0.52).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(outerCx + nx * 3.5, outerCy + ny * 3.5, s.tx, s.ty);
      ctx.quadraticCurveTo(innerCx - nx * 1.5, innerCy - ny * 1.5, s.x, s.y);
      ctx.closePath();
      ctx.fill();

      // 主古铜暖金月牙刃体
      ctx.fillStyle = gildedScythe
        ? `rgba(248, 222, 152, ${(a * 0.92).toFixed(3)})`
        : `rgba(232, 184, 98, ${(a * 0.88).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(outerCx, outerCy, s.tx, s.ty);
      ctx.quadraticCurveTo(innerCx + nx * 2.2, innerCy + ny * 2.2, s.x, s.y);
      ctx.closePath();
      ctx.fill();

      // 内锐骨白刃锋线
      ctx.strokeStyle = `rgba(255, 248, 224, ${a.toFixed(3)})`;
      ctx.lineWidth = 1.6 * a + 0.5;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.quadraticCurveTo(outerCx - nx * 1.2, outerCy - ny * 1.2, s.tx, s.ty);
      ctx.stroke();

      // 目标终点尖锐十字斩星
      const sl = 7 + 7 * a;
      ctx.fillStyle = `rgba(255, 248, 224, ${(a * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(s.tx, s.ty - sl);
      ctx.lineTo(s.tx + 2.1, s.ty - 2.1);
      ctx.lineTo(s.tx + sl, s.ty);
      ctx.lineTo(s.tx + 2.1, s.ty + 2.1);
      ctx.lineTo(s.tx, s.ty + sl);
      ctx.lineTo(s.tx - 2.1, s.ty + 2.1);
      ctx.lineTo(s.tx - sl, s.ty);
      ctx.lineTo(s.tx - 2.1, s.ty - 2.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

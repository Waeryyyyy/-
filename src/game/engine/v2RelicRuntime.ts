/**
 * V2.0 十件跨流派零门槛机制道具运行时与渲染模块（纯净无 DOM、零裸 Math.random()、ctx.save/restore 严格闭合）
 * 包含：
 *   1. inverse_bell  逆鸣丧钟（每第 3 次攻击额外放苍白音浪钟环弹反敌弹）
 *   2. living_candle 活体烛台（每杀 3 只怪立蜡烛挡弹吐火舌，满 8 根 0.45s 预警爆出焚渊火雨）
 *   3. fire_moth     窃火飞蛾（每第 2 次射击放出追吃敌弹膨胀自爆的小火蛾）
 *   4. magnet_watch  磁铁怀表（静止 > 0.55s，180px 内敌弹减速 35%；迈步震偏）
 *   5. echo_coin     回声铜币（暴击/技能击杀弹出铜币，打中分裂 3 发追踪金弹）
 *   6. split_cloak   折影斗篷（主动技/猫扑留 2.5s 嘲讽挡弹假身，到期爆星屑）
 *   7. bone_anklet   骨铃脚环（累计移动 260px 敲响脚下震波击退+微霜减速）
 *   8. mirror_shard  碎镜棱角（子弹撞墙/石柱折射增伤，直接提供等级查询）
 *   9. ember_scythe  余烬收割镰（异常/机关击杀爆出追击弧光）
 *  10. mime_mask     哑剧面具（进新战斗房复刻上一件新获机制道具的免费开场触发）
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
  damageEnemy: (uid: number, dmg: number, color: string, slowSec?: number, label?: string) => void;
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
  damage: number;
  hitUids: Set<number>;
}

interface CandleEntity {
  x: number;
  y: number;
  shootCd: number;
  phase: number;
}

interface CandleBoomTelegraph {
  x: number;
  y: number;
  timer: number;
  dmgMult: number;
}

interface FireRainOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  damageEnemy: number;
  damagePlayer: number;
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

const MAX_CANDLES = 8;
const MAX_MOTHS = 12;
const MAX_COINS = 6;
const MAX_DECOYS = 3;

export class V2RelicRuntime {
  private fireCount = 0;
  private killCountForCandle = 0;
  private moveDistAcc = 0;
  private idleSec = 0;
  private wasInSlowField = false;
  private lastPickedMechRelic: UpgradeItemId | null = null;
  private animTime = 0;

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
    this.killCountForCandle = 0;
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.wasInSlowField = false;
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
    this.moveDistAcc = 0;
    this.idleSec = 0;
    this.wasInSlowField = false;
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

  public isSlowFieldActive(magnetLv: number): boolean {
    return magnetLv > 0 && this.idleSec >= 0.55;
  }

  public getSlowFieldRadius(magnetLv: number): number {
    return 180 + Math.max(0, magnetLv - 1) * 24;
  }

  /** 进新战斗房触发「哑剧面具」免费复刻 */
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
    if (mimeLv <= 0 || !this.lastPickedMechRelic) return;
    const target = this.lastPickedMechRelic;
    const triggers = mimeLv >= 2 ? 2 : 1;
    cb.playSfx('mime');
    cb.floatText(px, py - 52, '🎭 哑剧复刻!', '#e6c8ff', 1.12);
    for (let t = 0; t < triggers; t++) {
      if (target === 'inverse_bell') {
        this.spawnBellWave(px, py, Math.max(1, upgrades.inverse_bell ?? 1), baseDmg, cb);
      } else if (target === 'fire_moth') {
        this.spawnMoth(px, py, rng() * Math.PI * 2, Math.max(1, upgrades.fire_moth ?? 1), rng);
      } else if (target === 'echo_coin') {
        this.spawnEchoCoin(px + (rng() - 0.5) * 80, py - 40 + (rng() - 0.5) * 40, Math.max(1, upgrades.echo_coin ?? 1), rng);
      } else if (target === 'split_cloak') {
        this.spawnDecoy(px + (t === 0 ? -24 : 24), py, Math.max(1, upgrades.split_cloak ?? 1), baseDmg, cb);
      } else if (target === 'living_candle') {
        this.candles.push({ x: px + (rng() - 0.5) * 60, y: py + (rng() - 0.5) * 40, shootCd: 0.9, phase: rng() * 6.28 });
      } else {
        this.spawnBellWave(px, py, 1, baseDmg * 0.9, cb);
      }
    }
  }

  /** 主武器每次射击回调（不替换主攻，仅叠加触发逆鸣丧钟与窃火飞蛾） */
  public onPlayerFire(
    upgrades: Record<UpgradeItemId, number>,
    px: number,
    py: number,
    aimAngle: number,
    baseDmg: number,
    rng: () => number,
    cb: V2RelicCallbacks
  ): void {
    this.fireCount += 1;
    const bellLv = upgrades.inverse_bell ?? 0;
    if (bellLv > 0 && this.fireCount % 3 === 0) {
      this.spawnBellWave(px, py, bellLv, baseDmg, cb);
    }
    const mothLv = upgrades.fire_moth ?? 0;
    if (mothLv > 0 && this.fireCount % 2 === 0) {
      this.spawnMoth(px, py, aimAngle, mothLv, rng);
      cb.playSfx('moth');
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

  /** 击杀敌人回调：活体烛台 / 回声铜币 / 余烬收割镰 */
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
      this.killCountForCandle += 1;
      if (this.killCountForCandle >= 3) {
        this.killCountForCandle = 0;
        this.candles.push({ x: ex, y: ey, shootCd: 1.2, phase: rng() * Math.PI * 2 });
        if (this.candles.length >= MAX_CANDLES) {
          this.candles = [];
          const dmgMult = 1 + (candleLv - 1) * 0.25;
          this.candleBooms.push({ x: ex, y: ey, timer: 0.45, dmgMult });
          cb.floatText(ex, ey - 28, '🕯 八烛焚渊预警!', '#ffbe55', 1.2);
        }
      }
    }

    const coinLv = upgrades.echo_coin ?? 0;
    if (coinLv > 0 && isCritOrSkill) {
      this.spawnEchoCoin(ex, ey, coinLv, rng);
    }

    const scytheLv = upgrades.ember_scythe ?? 0;
    if (scytheLv > 0 && isStatusOrEnvKill) {
      const searchR = 260 + (scytheLv - 1) * 60;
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
        const dmg = Math.max(18, Math.round(baseDmg * (1.3 + (scytheLv - 1) * 0.28)));
        this.scytheArcs.push({ x: ex, y: ey, tx: target.x, ty: target.y, life: 0.24, maxLife: 0.24 });
        cb.damageEnemy(target.uid, dmg, '#ffd166', 0, '收割!');
        cb.playSfx('scythe');
      }
    }
  }

  /** 检查玩家子弹是否打中「回声铜币」，命中则分裂 3 发追踪金弹 */
  public tryHitEchoCoin(
    px: number,
    py: number,
    projDmg: number,
    enemies: V2RelicEnemyRef[],
    cb: V2RelicCallbacks
  ): boolean {
    if (this.coins.length === 0) return false;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (Math.hypot(px - c.x, py - c.y) <= 20) {
        this.coins.splice(i, 1);
        cb.playSfx('coin');
        cb.floatText(c.x, c.y - 16, '叮! 三分金弹', '#ffe066', 1.05);
        cb.addTrauma(0.1);
        let baseAng = 0;
        let bestDist = Infinity;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          if (d < bestDist) {
            bestDist = d;
            baseAng = Math.atan2(e.y - c.y, e.x - c.x);
          }
        }
        const splitDmg = Math.max(12, Math.round(projDmg * 0.85 * c.dmgMult));
        for (const off of [-0.28, 0, 0.28]) {
          const a = baseAng + off;
          cb.spawnPlayerShot(c.x, c.y, Math.cos(a) * 490, Math.sin(a) * 490, splitDmg, 7, '#ffe066', 6.5);
        }
        return true;
      }
    }
    return false;
  }

  private spawnBellWave(px: number, py: number, lv: number, baseDmg: number, cb: V2RelicCallbacks): void {
    this.bellWaves.push({
      x: px,
      y: py,
      radius: 16,
      maxRadius: 118 * (1 + (lv - 1) * 0.16),
      life: 0.3,
      maxLife: 0.3,
      damage: Math.max(12, Math.round(baseDmg * (0.9 + (lv - 1) * 0.25))),
      hitUids: new Set()
    });
    cb.playSfx('bell');
  }

  private spawnMoth(px: number, py: number, angle: number, lv: number, rng: () => number): void {
    if (this.moths.length >= MAX_MOTHS) this.moths.shift();
    const ang = angle + (rng() - 0.5) * 0.45;
    const spd = 200 + (lv - 1) * 28;
    this.moths.push({
      x: px + Math.cos(ang) * 14,
      y: py + Math.sin(ang) * 14,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 5.5,
      fed: 0,
      phase: rng() * Math.PI * 2,
      dmgMult: 1 + (lv - 1) * 0.28
    });
  }

  private spawnEchoCoin(x: number, y: number, lv: number, rng: () => number): void {
    if (this.coins.length >= MAX_COINS) this.coins.shift();
    const ang = rng() * Math.PI * 2;
    this.coins.push({
      x,
      y,
      vx: Math.cos(ang) * 65,
      vy: Math.sin(ang) * 65,
      life: 5.5 + (lv - 1) * 1.5,
      phase: rng() * Math.PI * 2,
      dmgMult: 1 + (lv - 1) * 0.25
    });
  }

  private spawnDecoy(px: number, py: number, lv: number, baseDmg: number, cb: V2RelicCallbacks): void {
    if (this.decoys.length >= MAX_DECOYS) this.decoys.shift();
    this.decoys.push({
      x: px,
      y: py,
      life: 2.5,
      maxLife: 2.5,
      hp: 2 + lv,
      dmg: Math.max(18, Math.round(baseDmg * (1.2 + (lv - 1) * 0.3)))
    });
    cb.playSfx('cloak');
  }

  /** 每帧更新全部 10 件机制道具实体；返回需要从 enemyProjectiles 删除的索引（降序） */
  public update(
    dt: number,
    roomW: number,
    roomH: number,
    px: number,
    py: number,
    movedDist: number,
    playerInvuln: boolean,
    upgrades: Record<UpgradeItemId, number>,
    baseDmg: number,
    enemies: V2RelicEnemyRef[],
    enemyProjectiles: V2RelicProjRef[],
    cb: V2RelicCallbacks
  ): number[] {
    this.animTime += dt;
    const toRemove = new Set<number>();

    // 1. 骨铃脚环：累计奔跑距离触发震波
    const ankletLv = upgrades.bone_anklet ?? 0;
    if (ankletLv > 0 && movedDist > 0.2) {
      this.moveDistAcc += movedDist;
      const threshold = Math.max(180, 260 - (ankletLv - 1) * 32);
      if (this.moveDistAcc >= threshold) {
        this.moveDistAcc -= threshold;
        const maxR = 110 + (ankletLv - 1) * 15;
        this.ankletWaves.push({ x: px, y: py, r: 16, maxR, life: 0.28, maxLife: 0.28 });
        const dmg = Math.max(14, Math.round(baseDmg * (0.85 + (ankletLv - 1) * 0.25)));
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - px, e.y - py) <= maxR + e.radius) {
            cb.damageEnemy(e.uid, dmg, '#8ffaff', 1.4, '骨铃!');
          }
        }
        cb.playSfx('anklet');
      }
    }

    // 2. 磁铁怀表：静止减速敌弹，迈步瞬间震偏
    const magnetLv = upgrades.magnet_watch ?? 0;
    if (magnetLv > 0) {
      const isIdle = movedDist < 0.8;
      if (isIdle) {
        this.idleSec += dt;
      } else {
        if (this.wasInSlowField && enemyProjectiles.length > 0) {
          const rad = this.getSlowFieldRadius(magnetLv);
          for (const ep of enemyProjectiles) {
            if (Math.hypot(ep.x - px, ep.y - py) <= rad) {
              const outAng = Math.atan2(ep.y - py, ep.x - px);
              const spd = Math.hypot(ep.vx, ep.vy) || 180;
              ep.vx = Math.cos(outAng) * spd * 1.1;
              ep.vy = Math.sin(outAng) * spd * 1.1;
            }
          }
          cb.floatText(px, py - 32, '⌚ 磁偏!', '#9ff5ff', 0.95);
        }
        this.idleSec = 0;
      }
      this.wasInSlowField = this.idleSec >= 0.55;
    }

    // 3. 逆鸣丧钟扩散波：伤敌 + 震停并反甩敌弹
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
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - bw.x, ep.y - bw.y) <= bw.radius + ep.radius) {
          toRemove.add(pi);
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
            Math.max(22, Math.round(ep.damage * 2.2)),
            Math.max(7, ep.radius + 2),
            '#fff3b0',
            0
          );
        }
      }
      if (bw.life <= 0) this.bellWaves.splice(i, 1);
    }

    // 4. 活体烛台：挡敌弹 + 自动吐火舌；满 8 根引爆带 0.45s 预警
    const candleLv = upgrades.living_candle ?? 0;
    for (let i = this.candles.length - 1; i >= 0; i--) {
      const c = this.candles[i];
      c.phase += dt * 6;
      c.shootCd -= dt;
      let blocked = false;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - c.x, ep.y - c.y) <= ep.radius + 14) {
          toRemove.add(pi);
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.candles.splice(i, 1);
        continue;
      }
      if (c.shootCd <= 0 && enemies.length > 0) {
        c.shootCd = Math.max(1.2, 2.1 - (candleLv - 1) * 0.25);
        let nearest: V2RelicEnemyRef | null = null;
        let bd = 290;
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
          cb.spawnPlayerShot(c.x, c.y, Math.cos(ang) * 380, Math.sin(ang) * 380, Math.max(10, Math.round(baseDmg * 0.55)), 6, '#ff9e42', 0);
        }
      }
    }

    for (let i = this.candleBooms.length - 1; i >= 0; i--) {
      const b = this.candleBooms[i];
      b.timer -= dt;
      if (b.timer <= 0) {
        this.candleBooms.splice(i, 1);
        cb.playSfx('boom');
        cb.addTrauma(0.5);
        cb.floatText(b.x, b.y - 24, '🔥 八烛焚渊!', '#ff8a3d', 1.3);
        for (let k = 0; k < 14; k++) {
          const a = (k * Math.PI * 2) / 14;
          this.fireOrbs.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(a) * 230,
            vy: Math.sin(a) * 230,
            radius: 9,
            life: 2.0,
            damageEnemy: Math.round(80 * b.dmgMult),
            damagePlayer: 10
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
      if (!hit && !playerInvuln && Math.hypot(px - o.x, py - o.y) <= o.radius + 12) {
        cb.damagePlayer(o.damagePlayer, '焚渊火雨!');
        hit = true;
      }
      if (hit) this.fireOrbs.splice(i, 1);
    }

    // 5. 窃火飞蛾：优先吞敌弹膨胀，再撞爆敌人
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
        if (Math.hypot(ep.x - m.x, ep.y - m.y) <= ep.radius + 13 + m.fed * 1.5) {
          toRemove.add(chaseProjIdx);
          m.fed = Math.min(6, m.fed + 1);
          m.life = Math.max(m.life, 3.0);
        }
      }
      let exploded = m.life <= 0;
      if (!exploded && targetEnemy && Math.hypot(targetEnemy.x - m.x, targetEnemy.y - m.y) <= targetEnemy.radius + 12 + m.fed * 2) {
        const dmg = Math.round(26 * (1 + m.fed * 0.55) * m.dmgMult);
        cb.damageEnemy(targetEnemy.uid, dmg, m.fed >= 2 ? '#ff6b4a' : '#ffbe55', 0, m.fed >= 2 ? '肥蛾爆!' : undefined);
        if (m.fed >= 2) cb.addTrauma(0.14);
        exploded = true;
      }
      if (exploded) this.moths.splice(i, 1);
    }

    // 6. 回声铜币物理阻尼与过期
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.x = Math.max(-hw + 16, Math.min(hw - 16, c.x + c.vx * dt));
      c.y = Math.max(-hh + 16, Math.min(hh - 16, c.y + c.vy * dt));
      c.vx *= Math.exp(-4.5 * dt);
      c.vy *= Math.exp(-4.5 * dt);
      c.phase += dt * 7;
      c.life -= dt;
      if (c.life <= 0) this.coins.splice(i, 1);
    }

    // 7. 折影斗篷假身挡弹与到期爆星屑
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i];
      d.life -= dt;
      for (let pi = 0; pi < enemyProjectiles.length; pi++) {
        if (toRemove.has(pi)) continue;
        const ep = enemyProjectiles[pi];
        if (Math.hypot(ep.x - d.x, ep.y - d.y) <= ep.radius + 16) {
          toRemove.add(pi);
          d.hp -= 1;
          if (d.hp <= 0) break;
        }
      }
      if (d.life <= 0 || d.hp <= 0) {
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - d.x, e.y - d.y) <= 105 + e.radius) {
            cb.damageEnemy(e.uid, d.dmg, '#a8e6ff', 0, '星屑!');
          }
        }
        this.decoys.splice(i, 1);
      }
    }

    // 8. 装饰性余烬弧光与骨铃波纹衰减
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
    // 磁铁怀表静止减速圈
    if (this.isSlowFieldActive(magnetLv)) {
      const rad = this.getSlowFieldRadius(magnetLv);
      ctx.strokeStyle = 'rgba(130, 235, 255, 0.42)';
      ctx.fillStyle = 'rgba(90, 200, 255, 0.06)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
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
    // 八烛焚渊 0.45s 预警环
    for (const b of this.candleBooms) {
      const p = 1 - Math.max(0, b.timer / 0.45);
      ctx.fillStyle = `rgba(255, 110, 48, ${0.14 + p * 0.22})`;
      ctx.strokeStyle = `rgba(255, 200, 100, ${0.7 + p * 0.3})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 40 + p * 75, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderEntities(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // 蜡烛
    for (const c of this.candles) {
      ctx.fillStyle = '#f2e8cf';
      ctx.fillRect(c.x - 4, c.y - 12, 8, 16);
      const flick = Math.sin(c.phase) * 1.6;
      ctx.fillStyle = '#ff9e2c';
      ctx.beginPath();
      ctx.arc(c.x + flick * 0.4, c.y - 15, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 15, 2, 0, Math.PI * 2);
      ctx.fill();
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
    // 回声铜币
    for (const c of this.coins) {
      const rx = Math.max(2.5, Math.abs(Math.cos(c.phase)) * 8.5);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#fff5c2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y - 4 + Math.sin(c.phase * 0.7) * 3, rx, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 折影斗篷假身
    for (const d of this.decoys) {
      const a = Math.max(0.25, d.life / d.maxLife);
      ctx.fillStyle = `rgba(140, 220, 255, ${a * 0.55})`;
      ctx.strokeStyle = `rgba(220, 248, 255, ${a * 0.85})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(d.x, d.y - 4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 火雨弹
    for (const o of this.fireOrbs) {
      ctx.fillStyle = 'rgba(255, 96, 36, 0.85)';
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

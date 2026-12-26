import { getTechSpriteImage } from '../assets/techV4Assets';
import { getAbyssSprite } from './eldritchSystem';
import type { EnemyInstance } from '../types';

export interface TechPylon {
  uid: number;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface TechGravityWell {
  uid: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface TechEmpRing {
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

export interface TechRailBeam {
  points: Array<{ x: number; y: number }>;
  width: number;
  life: number;
  maxLife: number;
  collapsed?: boolean;
  ember?: boolean;
  overcharged?: boolean;
}

export interface TechMetaMults {
  pylon?: number;
  rail?: number;
  gravity?: number;
  emp?: number;
  drone?: number;
}

export interface RailBeamMods {
  multishot?: number;
  ricochet?: number;
  homing?: number;
  ember?: number;
  chainBolt?: number;
  heavyCaliber?: number;
  piercing?: number;
  critChance?: number;
  chargeRatio?: number;
  metaMult?: number;
  roomHalfW?: number;
  roomHalfH?: number;
  rngFn?: () => number;
  onSpawnEmberTrail?: (x: number, y: number, dmg: number) => void;
  onTriggerChain?: (e: EnemyInstance, dmg: number) => void;
}

export interface TechDroneShot {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
}

/**
 * 逆星科技 · 禁械遗物独立运行时模块（V4.8）
 * 包含 6 种差异化玩法机制：电弧信标布阵 / 电磁蓄能磁轨 / 奇点引力锚 / 断咒EMP脉冲 / 浮游观测机弱点标记 / 超频散热芯
 */
export class TechSystem {
  public pylons: TechPylon[] = [];
  public gravityWells: TechGravityWell[] = [];
  public empRings: TechEmpRing[] = [];
  public railBeams: TechRailBeam[] = [];
  public droneShots: TechDroneShot[] = [];
  public markedEnemyIds = new Map<number, number>(); // uid -> 剩余易伤秒数
  public empStunTimer = 0; // 全局侍僧光环瘫痪倒计时

  public railCharge = 0; // 0 ~ 1（停火时充能，开火瞬间消耗）
  public volleyCount = 0;
  private pylonDeployTimer = 0;
  private droneFireTimers: number[] = [0.2, 0.5];
  private uidSeq = 1;

  public reset(): void {
    this.pylons.length = 0;
    this.gravityWells.length = 0;
    this.empRings.length = 0;
    this.railBeams.length = 0;
    this.droneShots.length = 0;
    this.markedEnemyIds.clear();
    this.empStunTimer = 0;
    this.railCharge = 0;
    this.volleyCount = 0;
    this.pylonDeployTimer = 0;
    this.droneFireTimers = [0.2, 0.5];
  }

  public getMarkedDamageMult(enemyUid: number): number {
    return (this.markedEnemyIds.get(enemyUid) ?? 0) > 0 ? 1.25 : 1.0;
  }

  public isAcolyteAuraSuppressed(): boolean {
    return this.empStunTimer > 0;
  }

  public deployPylon(x: number, y: number, level: number): void {
    if (level <= 0) return;
    const maxCount = Math.min(4, 1 + level);
    while (this.pylons.length >= maxCount) {
      this.pylons.shift();
    }
    this.pylons.push({
      uid: this.uidSeq++,
      x,
      y,
      life: 11 + level * 2.5,
      maxLife: 11 + level * 2.5,
      tickTimer: 0.1
    });
  }

  public spawnGravityWell(x: number, y: number, level: number): void {
    if (level <= 0) return;
    while (this.gravityWells.length >= 2) {
      this.gravityWells.shift();
    }
    this.gravityWells.push({
      uid: this.uidSeq++,
      x,
      y,
      radius: 105 + level * 26,
      life: 2.6 + level * 0.7,
      maxLife: 2.6 + level * 0.7,
      tickTimer: 0.1
    });
  }

  public triggerEmp(
    x: number,
    y: number,
    level: number,
    enemyProjectiles: Array<{ x: number; y: number }>,
    enemies: EnemyInstance[],
    onHitEnemy: (e: EnemyInstance, dmg: number) => void,
    metaMult = 1
  ): void {
    if (level <= 0) return;
    const radius = (155 + level * 52) * (1 + (metaMult - 1) * 0.35);
    this.empRings.push({
      x,
      y,
      maxRadius: radius,
      life: 0.42,
      maxLife: 0.42
    });
    this.empStunTimer = Math.max(this.empStunTimer, 1.8 + level * 0.7);
    const rSq = radius * radius;
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = enemyProjectiles[i];
      const dx = ep.x - x;
      const dy = ep.y - y;
      if (dx * dx + dy * dy <= rSq) {
        enemyProjectiles.splice(i, 1);
      }
    }
    const empDmg = Math.round((14 + level * 10) * metaMult);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= rSq) {
        e.hitFlashTimer = Math.max(e.hitFlashTimer, 0.12);
        onHitEnemy(e, empDmg);
      }
    }
  }

  /** 是否已装备任意「禁械·科技」遗物（用于解锁独立禁械主动技按钮） */
  public static hasAnyTechRelic(u: {
    tesla_pylon?: number;
    rail_capacitor?: number;
    gravity_well?: number;
    emp_pulse?: number;
    drone_turret?: number;
    overclock_core?: number;
  }): boolean {
    return (
      (u.tesla_pylon ?? 0) > 0 ||
      (u.rail_capacitor ?? 0) > 0 ||
      (u.gravity_well ?? 0) > 0 ||
      (u.emp_pulse ?? 0) > 0 ||
      (u.drone_turret ?? 0) > 0 ||
      (u.overclock_core ?? 0) > 0
    );
  }

  /**
   * 独立禁械主动技能「逆星脉冲」（Q 键 / 独立按钮触发）
   * 根据玩家当前已装备的科技遗物即时联动释放组合效果
   */
  public triggerActiveTechPulse(
    px: number,
    py: number,
    aimAngle: number,
    baseDamage: number,
    levels: {
      pylon: number;
      rail: number;
      gravity: number;
      emp: number;
      drone: number;
      overclock: number;
    },
    enemies: EnemyInstance[],
    enemyProjectiles: Array<{ x: number; y: number }>,
    clampPos: (x: number, y: number) => { x: number; y: number },
    onHitEnemy: (e: EnemyInstance, dmg: number) => void,
    metaMults?: TechMetaMults
  ): string[] {
    const triggered: string[] = [];
    const empMeta = metaMults?.emp ?? 1;
    const droneMeta = metaMults?.drone ?? 1;
    const empRadius = levels.emp > 0 ? 215 + levels.emp * 55 : 155;
    this.empRings.push({
      x: px,
      y: py,
      maxRadius: empRadius,
      life: 0.44,
      maxLife: 0.44
    });

    const stunDur = levels.emp > 0 ? 2.4 + levels.emp * 0.9 : 1.0;
    this.empStunTimer = Math.max(this.empStunTimer, stunDur);

    const rSq = empRadius * empRadius;
    if (levels.emp > 0) {
      triggered.push('EMP断咒');
      for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        const ep = enemyProjectiles[i];
        if ((ep.x - px) * (ep.x - px) + (ep.y - py) * (ep.y - py) <= rSq) {
          enemyProjectiles.splice(i, 1);
        }
      }
    } else {
      // 基础逆星脉冲也能清掉贴身敌弹
      const clearSq = 120 * 120;
      for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        const ep = enemyProjectiles[i];
        if ((ep.x - px) * (ep.x - px) + (ep.y - py) * (ep.y - py) <= clearSq) {
          enemyProjectiles.splice(i, 1);
        }
      }
    }

    const pulseDmg = Math.round((16 + levels.emp * 14 + levels.overclock * 8) * empMeta);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - px;
      const dy = e.y - py;
      if (dx * dx + dy * dy <= rSq) {
        e.hitFlashTimer = Math.max(e.hitFlashTimer, 0.12);
        if (!e.isBoss && levels.emp > 0) {
          e.aiState = 'recover';
          e.aiTimer = Math.max(e.aiTimer ?? 0, 0.65);
        }
        onHitEnemy(e, pulseDmg);
      }
    }

    if (levels.pylon > 0) {
      this.deployPylon(px, py + 8, levels.pylon);
      triggered.push('电弧布阵');
    }
    if (levels.gravity > 0) {
      const target = clampPos(px + Math.cos(aimAngle) * 155, py + Math.sin(aimAngle) * 155);
      this.spawnGravityWell(target.x, target.y, levels.gravity);
      triggered.push('奇点投锚');
    }
    if (levels.rail > 0) {
      this.railCharge = 1.0;
      triggered.push('磁轨满充');
    }
    if (levels.drone > 0) {
      this.fireDroneSalvoAtTarget(px, py, levels.drone, baseDamage, enemies, onHitEnemy, droneMeta);
      triggered.push('观测齐射');
    }
    return triggered;
  }

  /** 计算蓄能炮激光轨迹（含最多 2 次墙壁折射，瞄准预览与实弹共享同一套几何计算） */
  public computeRailAimPath(
    px: number,
    py: number,
    angle: number,
    roomHalfW: number,
    roomHalfH: number,
    ricochetLv: number,
    maxLength = 620
  ): Array<{ x: number; y: number }> {
    const margin = 16;
    const hw = Math.max(60, roomHalfW - margin);
    const hh = Math.max(60, roomHalfH - margin);
    const maxBounces = Math.max(0, Math.min(2, Math.floor(ricochetLv)));

    let cx = px + Math.cos(angle) * 14;
    let cy = py + Math.sin(angle) * 14;
    cx = Math.max(-hw + 1, Math.min(hw - 1, cx));
    cy = Math.max(-hh + 1, Math.min(hh - 1, cy));
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    let remaining = maxLength;
    const pts: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];

    for (let bounce = 0; bounce <= maxBounces && remaining > 4; bounce++) {
      let tHit = remaining;
      let hitVertical = false;
      let hitHorizontal = false;

      if (Math.abs(dx) > 1e-5) {
        const tx = dx > 0 ? (hw - cx) / dx : (-hw - cx) / dx;
        if (tx > 0.5 && tx < tHit) {
          tHit = tx;
          hitVertical = true;
          hitHorizontal = false;
        }
      }
      if (Math.abs(dy) > 1e-5) {
        const ty = dy > 0 ? (hh - cy) / dy : (-hh - cy) / dy;
        if (ty > 0.5 && ty < tHit) {
          tHit = ty;
          hitVertical = false;
          hitHorizontal = true;
        } else if (ty > 0.5 && Math.abs(ty - tHit) < 0.5) {
          hitHorizontal = true;
        }
      }

      cx += dx * tHit;
      cy += dy * tHit;
      pts.push({ x: cx, y: cy });
      remaining -= tHit;

      if (!hitVertical && !hitHorizontal) break;
      if (bounce < maxBounces) {
        if (hitVertical) dx = -dx;
        if (hitHorizontal) dy = -dy;
      } else {
        break;
      }
    }
    return pts;
  }

  /** 追踪/猫眼折射折线：将主光束在保持起终点的基础上向附近敌人柔滑折弯 */
  private applyHomingBend(
    basePts: Array<{ x: number; y: number }>,
    homingLv: number,
    enemies: EnemyInstance[]
  ): Array<{ x: number; y: number }> {
    if (homingLv <= 0 || basePts.length < 2) return basePts;
    const alive = enemies.filter((e) => e.hp > 0);
    if (alive.length === 0) return basePts;

    const p0 = basePts[0];
    const p1 = basePts[1];
    const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (segLen < 60) return basePts;

    const maxPull = Math.min(115, 58 + homingLv * 24);
    let bestEnemy: EnemyInstance | null = null;
    let bestScore = Infinity;
    for (const e of alive) {
      const d = pointToSegmentDist(e.x, e.y, p0.x, p0.y, p1.x, p1.y);
      const distFromOrigin = Math.hypot(e.x - p0.x, e.y - p0.y);
      if (d <= maxPull + e.radius && distFromOrigin >= 36 && distFromOrigin <= segLen + 40) {
        const score = d + distFromOrigin * 0.15;
        if (score < bestScore) {
          bestScore = score;
          bestEnemy = e;
        }
      }
    }
    if (!bestEnemy) return basePts;

    const bendStrength = Math.min(0.88, 0.55 + homingLv * 0.15);
    const mx = p0.x + (p1.x - p0.x) * 0.45;
    const my = p0.y + (p1.y - p0.y) * 0.45;
    const ctrlX = mx + (bestEnemy.x - mx) * bendStrength;
    const ctrlY = my + (bestEnemy.y - my) * bendStrength;
    const curved: Array<{ x: number; y: number }> = [p0];
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const inv = 1 - t;
      curved.push({
        x: inv * inv * p0.x + 2 * inv * t * ctrlX + t * t * p1.x,
        y: inv * inv * p0.y + 2 * inv * t * ctrlY + t * t * p1.y
      });
    }
    for (let k = 2; k < basePts.length; k++) {
      curved.push(basePts[k]);
    }
    return curved;
  }

  public fireRailBeam(
    px: number,
    py: number,
    angle: number,
    level: number,
    baseDamage: number,
    hasSingularitySynergy: boolean,
    enemies: EnemyInstance[],
    onHitEnemy: (e: EnemyInstance, dmg: number, isCrit: boolean, nx: number, ny: number) => void,
    mods?: RailBeamMods
  ): { hitCount: number; overcharged: boolean } {
    const chargeRaw = mods?.chargeRatio ?? 1;
    const chargeClamped = Math.max(0.22, Math.min(1, chargeRaw));
    const normCharge = (chargeClamped - 0.22) / (1 - 0.22);
    const chargeScale = 0.55 + normCharge * 0.8; // 0.55x ~ 1.35x
    const overcharged = chargeClamped >= 0.98;

    const multishot = Math.max(0, mods?.multishot ?? 0);
    const ricochet = Math.max(0, Math.min(2, mods?.ricochet ?? 0));
    const homing = Math.max(0, mods?.homing ?? 0);
    const ember = Math.max(0, mods?.ember ?? 0);
    const chainBolt = Math.max(0, mods?.chainBolt ?? 0);
    const heavyCaliber = Math.max(0, mods?.heavyCaliber ?? 0);
    const piercing = Math.max(0, mods?.piercing ?? 0);
    const critChance = Math.max(0, mods?.critChance ?? 0);
    const metaMult = mods?.metaMult ?? 1;
    const roomHalfW = mods?.roomHalfW ?? 520;
    const roomHalfH = mods?.roomHalfH ?? 340;
    const rngFn = mods?.rngFn ?? (() => 0.5);

    const beamCount = 1 + multishot;
    const fanStep = beamCount === 2 ? 0.085 : 0.1;
    const startAngleOffset = -((beamCount - 1) * fanStep) / 2;
    const maxLength = 580 + piercing * 55;
    const halfW = (13 + level * 4.5 + heavyCaliber * 5.5) * (0.72 + normCharge * 0.48);
    const multiBeamDmgFactor = beamCount > 1 ? Math.pow(0.86, Math.min(3, beamCount - 1)) : 1;
    const dmgBase = Math.round(
      baseDamage *
        (2.05 + level * 0.6 + heavyCaliber * 0.35 + piercing * 0.14) *
        chargeScale *
        metaMult *
        multiBeamDmgFactor
    );

    const hitEnemyUids = new Set<number>();
    let totalHits = 0;

    for (let bIdx = 0; bIdx < beamCount; bIdx++) {
      const beamAngle = angle + startAngleOffset + bIdx * fanStep;
      const rawPts = this.computeRailAimPath(px, py, beamAngle, roomHalfW, roomHalfH, ricochet, maxLength);
      const pts = this.applyHomingBend(rawPts, homing, enemies);
      const beamDx = Math.cos(beamAngle);
      const beamDy = Math.sin(beamAngle);

      let collapsed = false;
      // 协同「奇点磁轨炮」：磁轨穿入任意奇点时引发全范围虚空坍缩！
      if (hasSingularitySynergy && this.gravityWells.length > 0) {
        for (let i = this.gravityWells.length - 1; i >= 0; i--) {
          const w = this.gravityWells[i];
          let touchesWell = false;
          for (let s = 0; s < pts.length - 1; s++) {
            if (pointToSegmentDist(w.x, w.y, pts[s].x, pts[s].y, pts[s + 1].x, pts[s + 1].y) <= w.radius * 0.62) {
              touchesWell = true;
              break;
            }
          }
          if (touchesWell) {
            collapsed = true;
            const blastR = w.radius * 1.45;
            this.empRings.push({ x: w.x, y: w.y, maxRadius: blastR, life: 0.5, maxLife: 0.5 });
            for (const e of enemies) {
              if (e.hp <= 0) continue;
              const ed = Math.hypot(e.x - w.x, e.y - w.y);
              if (ed <= blastR) {
                const enx = ed > 0.1 ? (e.x - w.x) / ed : beamDx;
                const eny = ed > 0.1 ? (e.y - w.y) / ed : beamDy;
                onHitEnemy(e, Math.round(dmgBase * 0.95), true, enx, eny);
                totalHits++;
              }
            }
            this.gravityWells.splice(i, 1);
          }
        }
      }

      this.railBeams.push({
        points: pts,
        width: halfW * 2,
        life: overcharged ? 0.38 : 0.3,
        maxLife: overcharged ? 0.38 : 0.3,
        collapsed,
        ember: ember > 0,
        overcharged
      });

      // 炽焰联动：沿激光路径落下一串友方余烬火带
      if (ember > 0 && mods?.onSpawnEmberTrail) {
        const emberDmg = Math.max(4, Math.round(dmgBase * (0.18 + ember * 0.06)));
        let accum = 48;
        let placed = 0;
        for (let s = 0; s < pts.length - 1 && placed < 5; s++) {
          const ax = pts[s].x;
          const ay = pts[s].y;
          const bx = pts[s + 1].x;
          const by = pts[s + 1].y;
          const slen = Math.hypot(bx - ax, by - ay);
          if (slen < 1) continue;
          let dist = accum;
          while (dist <= slen && placed < 5) {
            const ratio = dist / slen;
            mods.onSpawnEmberTrail(ax + (bx - ax) * ratio, ay + (by - ay) * ratio, emberDmg);
            placed++;
            dist += 88;
          }
          accum = Math.max(24, dist - slen);
        }
      }

      for (const e of enemies) {
        if (e.hp <= 0) continue;
        let minD = Infinity;
        let hitNx = beamDx;
        let hitNy = beamDy;
        for (let s = 0; s < pts.length - 1; s++) {
          const ax = pts[s].x;
          const ay = pts[s].y;
          const bx = pts[s + 1].x;
          const by = pts[s + 1].y;
          const d = pointToSegmentDist(e.x, e.y, ax, ay, bx, by);
          if (d < minD) {
            minD = d;
            const slen = Math.hypot(bx - ax, by - ay) || 1;
            hitNx = (bx - ax) / slen;
            hitNy = (by - ay) / slen;
          }
        }
        if (minD <= halfW + e.radius) {
          const isRepeatBeamHit = hitEnemyUids.has(e.uid);
          hitEnemyUids.add(e.uid);
          const isCrit = overcharged || rngFn() < critChance;
          const finalDmg = Math.round(dmgBase * (isRepeatBeamHit ? 0.55 : 1) * (isCrit && !overcharged ? 1.45 : 1));
          onHitEnemy(e, finalDmg, isCrit, hitNx, hitNy);
          totalHits++;
          if (chainBolt > 0 && !isRepeatBeamHit && mods?.onTriggerChain) {
            mods.onTriggerChain(e, Math.round(finalDmg * (0.45 + chainBolt * 0.15)));
          }
        }
      }
    }

    this.railCharge = 0;
    return { hitCount: totalHits, overcharged };
  }

  public fireDroneSalvoAtTarget(
    px: number,
    py: number,
    droneLv: number,
    baseDamage: number,
    enemies: EnemyInstance[],
    onHitEnemy: (e: EnemyInstance, dmg: number) => void,
    metaMult = 1
  ): void {
    const alive = enemies.filter((e) => e.hp > 0);
    if (alive.length === 0) return;
    alive.sort((a, b) => {
      const pa = (a.configId === 'acolyte' || a.configId === 'drowned_acolyte' ? 10000 : 0) + a.hp;
      const pb = (b.configId === 'acolyte' || b.configId === 'drowned_acolyte' ? 10000 : 0) + b.hp;
      return pb - pa;
    });
    const shots = Math.min(3, alive.length);
    for (let i = 0; i < shots; i++) {
      const t = alive[i];
      this.markedEnemyIds.set(t.uid, 3.6);
      this.droneShots.push({
        x1: px - 22,
        y1: py - 24,
        x2: t.x,
        y2: t.y,
        life: 0.24,
        maxLife: 0.24
      });
      onHitEnemy(t, Math.round(baseDamage * (0.65 + droneLv * 0.2) * metaMult));
    }
  }

  public update(
    dt: number,
    nowSec: number,
    inCombat: boolean,
    isFiring: boolean,
    px: number,
    py: number,
    baseDamage: number,
    levels: {
      pylon: number;
      rail: number;
      gravity: number;
      drone: number;
      hasCoilGridSynergy: boolean;
    },
    enemies: EnemyInstance[],
    enemyProjectiles: Array<{ x: number; y: number; vx: number; vy: number }>,
    onArcHit: (e: EnemyInstance, dmg: number, stun: boolean) => void,
    onDroneHit: (e: EnemyInstance, dmg: number) => void,
    metaMults?: TechMetaMults
  ): void {
    const pylonMeta = metaMults?.pylon ?? 1;
    const gravityMeta = metaMults?.gravity ?? 1;
    const droneMeta = metaMults?.drone ?? 1;
    if (this.empStunTimer > 0) this.empStunTimer = Math.max(0, this.empStunTimer - dt);

    // 易伤标记衰减
    for (const [uid, t] of this.markedEnemyIds) {
      if (t - dt <= 0) this.markedEnemyIds.delete(uid);
      else this.markedEnemyIds.set(uid, t - dt);
    }

    // 电磁蓄能炮已改为长按蓄力、松手发射（由 GameEngine 主动驱动 railCharge）
    if (levels.rail <= 0) {
      this.railCharge = 0;
    }

    // 战斗中周期部署电弧信标
    if (inCombat && levels.pylon > 0 && isFiring) {
      this.pylonDeployTimer -= dt;
      if (this.pylonDeployTimer <= 0) {
        this.pylonDeployTimer = Math.max(2.4, 4.2 - levels.pylon * 0.5);
        this.deployPylon(px, py + 6, levels.pylon);
      }
    }

    // 更新电弧信标生命周期与切割伤害
    for (let i = this.pylons.length - 1; i >= 0; i--) {
      const p = this.pylons[i];
      p.life -= dt;
      p.tickTimer -= dt;
      if (p.tickTimer <= 0) {
        p.tickTimer = 0.28;
        const linkDmg = Math.round(
          (12 + levels.pylon * 6) * (levels.hasCoilGridSynergy ? 1.45 : 1) * pylonMeta
        );
        // 与下一座信标连线（若只有 1 座则与玩家连线）
        const next = this.pylons.length > 1 ? this.pylons[(i + 1) % this.pylons.length] : { x: px, y: py };
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          const dist = pointToSegmentDist(e.x, e.y, p.x, p.y - 12, next.x, next.y - 12);
          if (dist <= e.radius + 14) {
            onArcHit(e, linkDmg, levels.hasCoilGridSynergy);
          }
        }
      }
      if (p.life <= 0) this.pylons.splice(i, 1);
    }

    // 更新奇点引力锚（吸附敌人与敌方弹幕）
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const w = this.gravityWells[i];
      w.life -= dt;
      w.tickTimer -= dt;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const dx = w.x - e.x;
        const dy = w.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d > 6 && d < w.radius) {
          const pull = (e.isBoss ? 48 : 135) * (1 - d / w.radius) * dt;
          e.x += (dx / d) * pull;
          e.y += (dy / d) * pull;
        }
      }
      for (const ep of enemyProjectiles) {
        const dx = w.x - ep.x;
        const dy = w.y - ep.y;
        const d = Math.hypot(dx, dy);
        if (d > 4 && d < w.radius * 0.92) {
          ep.vx += (dx / d) * 280 * dt;
          ep.vy += (dy / d) * 280 * dt;
        }
      }
      if (w.tickTimer <= 0) {
        w.tickTimer = 0.4;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - w.x, e.y - w.y) <= w.radius * 0.55) {
            onArcHit(e, Math.round((7 + levels.gravity * 4) * gravityMeta), false);
          }
        }
      }
      if (w.life <= 0) this.gravityWells.splice(i, 1);
    }

    // 浮游观测机编队自动索敌与弱点标记
    if (inCombat && levels.drone > 0) {
      const droneCount = levels.drone >= 3 ? 2 : 1;
      for (let d = 0; d < droneCount; d++) {
        this.droneFireTimers[d] = (this.droneFireTimers[d] ?? 0.3) - dt;
        if (this.droneFireTimers[d] <= 0) {
          this.droneFireTimers[d] = Math.max(0.45, 0.95 - levels.drone * 0.14);
          let target: EnemyInstance | null = null;
          let bestScore = -1;
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const dist = Math.hypot(e.x - px, e.y - py);
            if (dist > 440) continue;
            const score = (e.configId === 'acolyte' ? 5000 : 0) + (e.isBoss ? 1200 : 0) + e.hp - dist * 0.5;
            if (score > bestScore) {
              bestScore = score;
              target = e;
            }
          }
          if (target) {
            const ang = nowSec * 1.9 + d * Math.PI;
            const dx = px + Math.cos(ang) * 34;
            const dy = py - 20 + Math.sin(ang) * 14;
            this.markedEnemyIds.set(target.uid, 3.2);
            this.droneShots.push({
              x1: dx,
              y1: dy,
              x2: target.x,
              y2: target.y,
              life: 0.18,
              maxLife: 0.18
            });
            onDroneHit(target, Math.round(baseDamage * (0.42 + levels.drone * 0.12) * droneMeta));
          }
        }
      }
    }

    // 衰减一次性光效
    for (let i = this.empRings.length - 1; i >= 0; i--) {
      this.empRings[i].life -= dt;
      if (this.empRings[i].life <= 0) this.empRings.splice(i, 1);
    }
    for (let i = this.railBeams.length - 1; i >= 0; i--) {
      this.railBeams[i].life -= dt;
      if (this.railBeams[i].life <= 0) this.railBeams.splice(i, 1);
    }
    for (let i = this.droneShots.length - 1; i >= 0; i--) {
      this.droneShots[i].life -= dt;
      if (this.droneShots[i].life <= 0) this.droneShots.splice(i, 1);
    }
  }

  public renderBackLayer(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    nowSec: number
  ): void {
    // 1. 奇点引力锚
    // 1. V5.0 重制版「奇点引力锚」黑洞特效（多层深渊暗井 + 反向旋转黄铜星轨 + 吸积盘涡旋 + 24颗向心坍缩星尘 + 纯黑事件视界光子环）
    const singImg = getAbyssSprite('singularity');
    for (const w of this.gravityWells) {
      const age = w.maxLife - w.life;
      const enter = Math.min(1, age / 0.24);
      const enterEase = 1 - (1 - enter) * (1 - enter);
      const fade = Math.min(1, w.life / 0.45);
      const scalePop = age < 0.24 ? 0.35 + 0.65 * enterEase : w.life < 0.25 ? 0.55 + 0.45 * (w.life / 0.25) : 1;
      const r = w.radius * scalePop;
      const eventR = Math.max(10, Math.min(20, r * 0.19));

      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.globalAlpha = fade;

      // (a) 空间凹陷深渊引力井暗影（更柔和宽广的径向过渡，自然融进暗黑哥特石板，无边缘截断）
      const wellGrad = ctx.createRadialGradient(0, 0, eventR * 0.5, 0, 0, r * 1.18);
      wellGrad.addColorStop(0, 'rgba(2, 2, 8, 0.96)');
      wellGrad.addColorStop(0.28, 'rgba(16, 12, 38, 0.72)');
      wellGrad.addColorStop(0.58, 'rgba(26, 56, 108, 0.28)');
      wellGrad.addColorStop(0.84, 'rgba(18, 36, 76, 0.08)');
      wellGrad.addColorStop(1, 'rgba(16, 32, 68, 0)');
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();

      // (b) 渐隐流动的引力波弧带（替代生硬虚线分段圆框与三角芒刺）
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let band = 0; band < 3; band++) {
        const bandR = r * (0.64 + band * 0.13);
        const speed = (band % 2 === 0 ? -0.7 : 0.55) + band * 0.12;
        const baseA = nowSec * speed + w.uid * 1.7 + band * 2.094;
        const span = 1.1 + Math.sin(nowSec * 1.8 + band * 2.1 + w.uid) * 0.25;
        const segs = 14;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const tm = (t0 + t1) * 0.5;
          const fadeA = Math.sin(tm * Math.PI);
          const a0 = baseA + t0 * span;
          const a1 = baseA + t1 * span;
          const wob0 = Math.sin(t0 * Math.PI * 2 + nowSec * 2.4 + band) * 2.2;
          const wob1 = Math.sin(t1 * Math.PI * 2 + nowSec * 2.4 + band) * 2.2;
          const color =
            band === 0
              ? `rgba(112, 224, 255, ${(0.28 * fadeA).toFixed(3)})`
              : band === 1
                ? `rgba(176, 128, 255, ${(0.22 * fadeA).toFixed(3)})`
                : `rgba(232, 194, 118, ${(0.24 * fadeA).toFixed(3)})`;
          ctx.strokeStyle = color;
          ctx.lineWidth = (1.1 + (2 - band) * 0.45) * (0.45 + 0.55 * fadeA);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * (bandR + wob0), Math.sin(a0) * (bandR + wob0));
          ctx.lineTo(Math.cos(a1) * (bandR + wob1), Math.sin(a1) * (bandR + wob1));
          ctx.stroke();
        }
      }
      // 4 枚随引力涟漪轻轻呼吸的细小星屑点（非硬边几何三角）
      for (let k = 0; k < 4; k++) {
        const ka = -nowSec * 0.65 + w.uid + k * Math.PI * 0.5;
        const kr = r * (0.78 + Math.sin(nowSec * 2.2 + k) * 0.04);
        const kx = Math.cos(ka) * kr;
        const ky = Math.sin(ka) * kr;
        const kg = ctx.createRadialGradient(kx, ky, 0, kx, ky, 5);
        kg.addColorStop(0, 'rgba(245, 220, 152, 0.72)');
        kg.addColorStop(0.45, 'rgba(130, 228, 255, 0.3)');
        kg.addColorStop(1, 'rgba(130, 228, 255, 0)');
        ctx.fillStyle = kg;
        ctx.beginPath();
        ctx.arc(kx, ky, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // (c) 高速旋转的吸积盘（优先叠加 V5.0 高清 singularity_disk 贴图，未就绪则绘 6 条螺旋能量丝带）
      if (singImg) {
        ctx.save();
        ctx.rotate(nowSec * 2.8 + w.uid);
        const diskSize = r * 1.56;
        ctx.drawImage(singImg, -diskSize * 0.5, -diskSize * 0.5, diskSize, diskSize);
        ctx.restore();
      } else {
        ctx.save();
        ctx.rotate(nowSec * 2.6 + w.uid);
        ctx.globalCompositeOperation = 'lighter';
        for (let arm = 0; arm < 6; arm++) {
          const baseA = (arm / 6) * Math.PI * 2;
          ctx.strokeStyle = arm % 2 === 0 ? 'rgba(92, 224, 255, 0.42)' : 'rgba(176, 112, 255, 0.36)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const t = s / 12;
            const sr = eventR * 1.05 + t * (r * 0.66 - eventR);
            const sa = baseA + t * 2.2;
            const sx = Math.cos(sa) * sr;
            const sy = Math.sin(sa) * sr;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // (d) 24 颗沿对数螺旋向中心高速坍缩的引力星尘粒子
      ctx.save();
      for (let i = 0; i < 24; i++) {
        const phase = (nowSec * (1.2 + (i % 4) * 0.25) + i * 0.41 + w.uid * 0.13) % 1;
        const dist = (1 - phase) * r * 0.92 + eventR * 0.9;
        const ang = i * 2.39996 + (1 - phase) * 2.8 - nowSec * 1.4;
        const px0 = Math.cos(ang) * dist;
        const py0 = Math.sin(ang) * dist;
        const tailAng = ang - 0.18;
        const tx = Math.cos(tailAng) * (dist + 6);
        const ty = Math.sin(tailAng) * (dist + 6);
        const pa = Math.sin(phase * Math.PI);
        ctx.strokeStyle = i % 3 === 0 ? `rgba(232, 198, 114, ${(0.65 * pa).toFixed(3)})` : i % 2 === 0 ? `rgba(128, 240, 255, ${(0.72 * pa).toFixed(3)})` : `rgba(196, 134, 255, ${(0.68 * pa).toFixed(3)})`;
        ctx.lineWidth = 1.4 + (i % 2) * 0.8;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px0, py0);
        ctx.stroke();
      }
      ctx.restore();

      // (e) 最中心深邃纯黑事件视界与柔和双弧引力透镜光子环（去除硬实线圆框）
      const pulse = 1 + Math.sin(nowSec * 11 + w.uid) * 0.06;
      const haloGrad = ctx.createRadialGradient(0, 0, eventR * 0.78, 0, 0, eventR * 2.05 * pulse);
      haloGrad.addColorStop(0, 'rgba(196, 248, 255, 0.92)');
      haloGrad.addColorStop(0.24, 'rgba(104, 196, 255, 0.55)');
      haloGrad.addColorStop(0.58, 'rgba(148, 86, 245, 0.22)');
      haloGrad.addColorStop(1, 'rgba(120, 68, 220, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, eventR * 2.05 * pulse, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(0, 0, eventR * 0.55, 0, 0, eventR * 1.12);
      coreGrad.addColorStop(0, 'rgba(2, 3, 8, 1)');
      coreGrad.addColorStop(0.76, 'rgba(4, 5, 12, 0.98)');
      coreGrad.addColorStop(1, 'rgba(4, 5, 12, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, eventR * 1.12, 0, Math.PI * 2);
      ctx.fill();

      // 柔和旋转的双层渐隐透镜高光弧
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let h = 0; h < 2; h++) {
        const ha = nowSec * (h === 0 ? 2.2 : -1.7) + w.uid + h * Math.PI;
        const hr = eventR + 0.8 + h * 1.6;
        const hSegs = 8;
        for (let s = 0; s < hSegs; s++) {
          const t0 = s / hSegs;
          const t1 = (s + 1) / hSegs;
          const fa = Math.sin(((t0 + t1) * 0.5) * Math.PI);
          ctx.strokeStyle =
            h === 0
              ? `rgba(218, 250, 255, ${(0.8 * fa).toFixed(3)})`
              : `rgba(232, 188, 255, ${(0.45 * fa).toFixed(3)})`;
          ctx.lineWidth = (h === 0 ? 1.8 : 1.1) * (0.4 + 0.6 * fa);
          ctx.beginPath();
          ctx.arc(0, 0, hr, ha + t0 * 1.65, ha + t1 * 1.65);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.restore();
    }

    // 2. 电弧信标连线（高压电弧链：优先从高清塔顶玻璃球心引出）
    if (this.pylons.length > 0) {
      const hasPylonSprite = getTechSpriteImage('pylon') !== null;
      const arcOffsetY = hasPylonSprite ? 36 : 12;
      ctx.save();
      for (let i = 0; i < this.pylons.length; i++) {
        const a = this.pylons[i];
        const b =
          this.pylons.length > 1 ? this.pylons[(i + 1) % this.pylons.length] : { x: px, y: py };
        const bOffsetY = this.pylons.length > 1 ? arcOffsetY : 12;
        drawLightningArc(ctx, a.x, a.y - arcOffsetY, b.x, b.y - bOffsetY, nowSec, a.uid);
      }
      ctx.restore();
    }

    // 3. 黄铜电弧信标塔本体（优先高清 128×128 哥特特斯拉精灵，未就绪回退几何绘制）
    const pylonImg = getTechSpriteImage('pylon');
    for (const p of this.pylons) {
      const fade = Math.min(1, p.life / 0.8);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(8, 12, 18, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 4, pylonImg ? 18 : 13, pylonImg ? 6 : 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (pylonImg) {
        const pulse = 1 + Math.sin(nowSec * 14 + p.uid) * 0.16;
        ctx.fillStyle = 'rgba(86, 224, 255, 0.24)';
        ctx.beginPath();
        ctx.arc(0, -36, 13 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(pylonImg, -27, -49, 54, 54);
      } else {
        // 底座与黄铜塔身（兜底）
        ctx.fillStyle = '#2d3744';
        ctx.fillRect(-9, -4, 18, 8);
        ctx.fillStyle = '#b08a4c';
        ctx.fillRect(-5, -18, 10, 14);
        ctx.fillStyle = '#d9b56e';
        ctx.fillRect(-3, -17, 2.5, 12);
        ctx.fillStyle = '#364454';
        ctx.fillRect(-7, -14, 14, 3);
        // 顶部钴蓝电容球
        const pulse = 1 + Math.sin(nowSec * 14 + p.uid) * 0.16;
        ctx.fillStyle = 'rgba(86, 224, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(0, -21, 9 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9ef4ff';
        ctx.beginPath();
        ctx.arc(0, -21, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. EMP 反古神脉冲环
    for (const r of this.empRings) {
      const t = 1 - r.life / r.maxLife;
      const rad = r.maxRadius * (0.12 + 0.88 * (1 - (1 - t) * (1 - t)));
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = '#6cf2ff';
      ctx.lineWidth = 5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 198, 114, 0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(4, rad - 8), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** 蓄能炮实时蓄力瞄准引导线（脚下蓄力环 + 激光虚线轨迹 + 墙壁折射预览 + 终点光点） */
  public renderRailAimGuide(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    aimAngle: number,
    roomHalfW: number,
    roomHalfH: number,
    ricochetLv: number,
    nowSec: number,
    hasEmber = false
  ): void {
    if (this.railCharge <= 0.02) return;
    const ready = this.railCharge >= 0.98;
    const canFire = this.railCharge >= 0.22;
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 16);
    const pts = this.computeRailAimPath(px, py, aimAngle, roomHalfW, roomHalfH, ricochetLv, 600);

    ctx.save();
    // 1. 激光瞄准虚线与折射预览
    if (pts.length >= 2) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const guideColor = ready
        ? hasEmber
          ? `rgba(255, 198, 92, ${0.72 + pulse * 0.24})`
          : `rgba(128, 248, 255, ${0.72 + pulse * 0.24})`
        : canFire
          ? hasEmber
            ? 'rgba(255, 152, 74, 0.52)'
            : 'rgba(92, 212, 255, 0.52)'
          : 'rgba(130, 196, 232, 0.28)';
      ctx.strokeStyle = guideColor;
      ctx.lineWidth = ready ? 2.6 + pulse * 0.9 : 1.6;
      ctx.setLineDash(ready ? [10, 6] : [7, 7]);
      ctx.lineDashOffset = -nowSec * (ready ? 64 : 36);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // 折射点与终点光点
      for (let i = 1; i < pts.length; i++) {
        const isEnd = i === pts.length - 1;
        ctx.fillStyle = ready ? (hasEmber ? '#ffe39a' : '#d8fcff') : '#8ae4ff';
        ctx.globalAlpha = isEnd ? (ready ? 0.95 : 0.7) : 0.78;
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, isEnd ? (ready ? 4.4 + pulse * 1.4 : 3) : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 脚下蓄力进度环
    ctx.globalAlpha = 1;
    ctx.translate(px, py + 4);
    ctx.strokeStyle = ready
      ? hasEmber
        ? '#ffd17a'
        : '#8ffaff'
      : canFire
        ? 'rgba(116, 224, 255, 0.78)'
        : 'rgba(116, 224, 255, 0.42)';
    ctx.lineWidth = ready ? 2.8 : 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.railCharge));
    ctx.stroke();
    if (ready) {
      ctx.fillStyle = hasEmber ? 'rgba(255, 168, 72, 0.18)' : 'rgba(122, 244, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, 22 + Math.sin(nowSec * 14) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public renderFrontLayer(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    droneLv: number,
    _railLv: number,
    nowSec: number,
    enemies: EnemyInstance[]
  ): void {
    // 1. 磁轨贯通光束（支持多段折射/追踪折线 + 炽焰/过载/坍缩配色 + 高清星芒）
    const flareImg = getTechSpriteImage('flare');
    for (const b of this.railBeams) {
      if (b.points.length < 2) continue;
      const a = Math.max(0, b.life / b.maxLife);
      const outerColor = b.collapsed ? '#c698ff' : b.ember ? '#ff6a2b' : b.overcharged ? '#4ee4ff' : '#32c8ff';
      const coreColor = b.collapsed ? '#f6e8ff' : b.ember ? '#fff2b8' : '#eefcff';
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = a * (b.overcharged ? 0.56 : 0.42);
      ctx.strokeStyle = outerColor;
      ctx.lineWidth = b.width * (b.overcharged ? 1.62 : 1.42) * a;
      ctx.beginPath();
      ctx.moveTo(b.points[0].x, b.points[0].y);
      for (let i = 1; i < b.points.length; i++) {
        ctx.lineTo(b.points[i].x, b.points[i].y);
      }
      ctx.stroke();
      ctx.globalAlpha = a * 0.96;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = Math.max(2, b.width * (b.overcharged ? 0.42 : 0.34) * a);
      ctx.beginPath();
      ctx.moveTo(b.points[0].x, b.points[0].y);
      for (let i = 1; i < b.points.length; i++) {
        ctx.lineTo(b.points[i].x, b.points[i].y);
      }
      ctx.stroke();

      const p0 = b.points[0];
      const p1 = b.points[1];
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      ctx.translate(p0.x, p0.y);
      ctx.rotate(ang);
      if (flareImg && !b.ember) {
        const size = Math.round((b.overcharged ? 72 : 58) + 38 * a);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, a * 1.05);
        ctx.drawImage(flareImg, -size * 0.5, -size * 0.5, size, size);
      } else {
        ctx.globalAlpha = a * 0.95;
        ctx.fillStyle = coreColor;
        const starLong = (b.overcharged ? 36 : 28) * a + 10;
        const starWide = (b.overcharged ? 20 : 16) * a + 6;
        ctx.beginPath();
        ctx.moveTo(-starLong * 0.45, 0);
        ctx.lineTo(0, -3.6 * a - 1);
        ctx.lineTo(starLong, 0);
        ctx.lineTo(0, 3.6 * a + 1);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -starWide);
        ctx.lineTo(3.2 * a + 1, 0);
        ctx.lineTo(0, starWide);
        ctx.lineTo(-3.2 * a - 1, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. 浮游观测机激光
    for (const s of this.droneShots) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = '#6ce8ff';
      ctx.lineWidth = 2.6 * a;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.strokeStyle = '#f2fcff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 4. 悬浮黄铜棱镜观测机本体（优先高清 128×128 蝠翼浑天仪精灵，未就绪回退几何绘制）
    if (droneLv > 0) {
      const droneImg = getTechSpriteImage('drone');
      const count = droneLv >= 3 ? 2 : 1;
      for (let d = 0; d < count; d++) {
        const ang = nowSec * 1.9 + d * Math.PI;
        const dx = px + Math.cos(ang) * 34;
        const dy = py - 22 + Math.sin(ang) * 12 + Math.sin(nowSec * 5 + d) * 3;
        ctx.save();
        ctx.translate(dx, dy);
        if (droneImg) {
          const glow = 1 + Math.sin(nowSec * 9 + d) * 0.12;
          ctx.fillStyle = 'rgba(92, 228, 255, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, 12 * glow, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(droneImg, -19, -19, 38, 38);
        } else {
          // 黄铜菱形机翼（兜底）
          ctx.fillStyle = '#0e1620';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(10, 0);
          ctx.lineTo(0, 10);
          ctx.lineTo(-10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#cfa75d';
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(8, 0);
          ctx.lineTo(0, 8);
          ctx.lineTo(-8, 0);
          ctx.closePath();
          ctx.fill();
          // 钴蓝观测核心
          ctx.fillStyle = '#18384f';
          ctx.beginPath();
          ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#8ef8ff';
          ctx.beginPath();
          ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 5. 弱点解析准星标记（受击 +25% 伤害）
    if (this.markedEnemyIds.size > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(116, 240, 255, 0.82)';
      ctx.lineWidth = 1.5;
      for (const e of enemies) {
        if (e.hp <= 0 || !this.markedEnemyIds.has(e.uid)) continue;
        const r = e.radius + 7 + Math.sin(nowSec * 10 + e.uid) * 1.5;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(e.x - r - 4, e.y);
        ctx.lineTo(e.x - r + 4, e.y);
        ctx.moveTo(e.x + r - 4, e.y);
        ctx.lineTo(e.x + r + 4, e.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function drawLightningArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  nowSec: number,
  seed: number
): void {
  const segs = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = Math.sin(nowSec * 42 + seed * 3.1 + i * 2.7) * 7;
    const nx = -(y2 - y1);
    const ny = x2 - x1;
    const nLen = Math.hypot(nx, ny) || 1;
    ctx.lineTo(x1 + (x2 - x1) * t + (nx / nLen) * jitter, y1 + (y2 - y1) * t + (ny / nLen) * jitter);
  }
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = 'rgba(72, 212, 255, 0.42)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#d6faff';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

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
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  life: number;
  maxLife: number;
  collapsed?: boolean;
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
    onHitEnemy: (e: EnemyInstance, dmg: number) => void
  ): void {
    if (level <= 0) return;
    const radius = 155 + level * 52;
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
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= rSq) {
        e.hitFlashTimer = Math.max(e.hitFlashTimer, 0.12);
        onHitEnemy(e, 14 + level * 10);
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
    onHitEnemy: (e: EnemyInstance, dmg: number) => void
  ): string[] {
    const triggered: string[] = [];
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

    const pulseDmg = Math.round(16 + levels.emp * 14 + levels.overclock * 8);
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
      this.fireDroneSalvoAtTarget(px, py, levels.drone, baseDamage, enemies, onHitEnemy);
      triggered.push('观测齐射');
    }
    return triggered;
  }

  public fireRailBeam(
    px: number,
    py: number,
    angle: number,
    level: number,
    baseDamage: number,
    hasSingularitySynergy: boolean,
    enemies: EnemyInstance[],
    onHitEnemy: (e: EnemyInstance, dmg: number, isCrit: boolean, nx: number, ny: number) => void
  ): void {
    const length = 540;
    const x2 = px + Math.cos(angle) * length;
    const y2 = py + Math.sin(angle) * length;
    const halfW = 14 + level * 5;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const dmg = Math.round(baseDamage * (2.2 + level * 0.65));

    let collapsed = false;
    // 协同「奇点磁轨炮」：磁轨穿入任意奇点时引发全范围虚空坍缩！
    if (hasSingularitySynergy && this.gravityWells.length > 0) {
      for (let i = this.gravityWells.length - 1; i >= 0; i--) {
        const w = this.gravityWells[i];
        const dist = pointToSegmentDist(w.x, w.y, px, py, x2, y2);
        if (dist <= w.radius * 0.62) {
          collapsed = true;
          const blastR = w.radius * 1.45;
          this.empRings.push({ x: w.x, y: w.y, maxRadius: blastR, life: 0.5, maxLife: 0.5 });
          for (const e of enemies) {
            if (e.hp <= 0) continue;
            const ed = Math.hypot(e.x - w.x, e.y - w.y);
            if (ed <= blastR) {
              const enx = ed > 0.1 ? (e.x - w.x) / ed : dx;
              const eny = ed > 0.1 ? (e.y - w.y) / ed : dy;
              onHitEnemy(e, Math.round(dmg * 0.95), true, enx, eny);
            }
          }
          this.gravityWells.splice(i, 1);
        }
      }
    }

    this.railBeams.push({
      x1: px + dx * 12,
      y1: py + dy * 12,
      x2,
      y2,
      width: halfW * 2,
      life: 0.34,
      maxLife: 0.34,
      collapsed
    });

    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = pointToSegmentDist(e.x, e.y, px, py, x2, y2);
      if (d <= halfW + e.radius) {
        onHitEnemy(e, dmg, true, dx, dy);
      }
    }
    this.railCharge = 0;
  }

  public fireDroneSalvoAtTarget(
    px: number,
    py: number,
    droneLv: number,
    baseDamage: number,
    enemies: EnemyInstance[],
    onHitEnemy: (e: EnemyInstance, dmg: number) => void
  ): void {
    const alive = enemies.filter((e) => e.hp > 0);
    if (alive.length === 0) return;
    alive.sort((a, b) => {
      const pa = (a.configId === 'acolyte' ? 10000 : 0) + a.hp;
      const pb = (b.configId === 'acolyte' ? 10000 : 0) + b.hp;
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
      onHitEnemy(t, Math.round(baseDamage * (0.65 + droneLv * 0.2)));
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
    onDroneHit: (e: EnemyInstance, dmg: number) => void
  ): void {
    if (this.empStunTimer > 0) this.empStunTimer = Math.max(0, this.empStunTimer - dt);

    // 易伤标记衰减
    for (const [uid, t] of this.markedEnemyIds) {
      if (t - dt <= 0) this.markedEnemyIds.delete(uid);
      else this.markedEnemyIds.set(uid, t - dt);
    }

    // 磁轨电容蓄能（停火自动充能，0.55s 满格）
    if (levels.rail > 0) {
      if (!isFiring) {
        this.railCharge = Math.min(1, this.railCharge + dt / 0.55);
      }
    } else {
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
          (12 + levels.pylon * 6) * (levels.hasCoilGridSynergy ? 1.45 : 1)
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
            onArcHit(e, 7 + levels.gravity * 4, false);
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
            onDroneHit(target, Math.round(baseDamage * (0.42 + levels.drone * 0.12)));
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

      // (a) 空间凹陷深渊引力井暗影（自然融进暗黑哥特石板）
      const wellGrad = ctx.createRadialGradient(0, 0, eventR * 0.6, 0, 0, r * 1.08);
      wellGrad.addColorStop(0, 'rgba(2, 2, 8, 0.96)');
      wellGrad.addColorStop(0.32, 'rgba(18, 12, 42, 0.66)');
      wellGrad.addColorStop(0.68, 'rgba(28, 72, 132, 0.22)');
      wellGrad.addColorStop(1, 'rgba(16, 40, 88, 0)');
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
      ctx.fill();

      // (b) 缓慢反向旋转的外层暗金黄铜蚀刻星轨环
      ctx.save();
      ctx.rotate(-nowSec * 0.9 + w.uid);
      ctx.strokeStyle = 'rgba(218, 180, 102, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // 4 枚黄铜星盘刻度芒刺
      ctx.fillStyle = 'rgba(232, 198, 114, 0.72)';
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI * 0.5);
        ctx.beginPath();
        ctx.moveTo(r * 0.78, -2.2);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(r * 0.78, 2.2);
        ctx.closePath();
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

      // (e) 最中心锐利纯黑事件视界与炽亮光子环（Photon Ring）
      const pulse = 1 + Math.sin(nowSec * 11 + w.uid) * 0.06;
      const haloGrad = ctx.createRadialGradient(0, 0, eventR * 0.85, 0, 0, eventR * 1.9 * pulse);
      haloGrad.addColorStop(0, 'rgba(182, 248, 255, 0.95)');
      haloGrad.addColorStop(0.28, 'rgba(104, 196, 255, 0.62)');
      haloGrad.addColorStop(0.65, 'rgba(154, 88, 255, 0.24)');
      haloGrad.addColorStop(1, 'rgba(120, 68, 220, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, eventR * 1.9 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#03040a';
      ctx.beginPath();
      ctx.arc(0, 0, eventR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 250, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, eventR + 0.8, 0, Math.PI * 2);
      ctx.stroke();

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

  public renderFrontLayer(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    droneLv: number,
    railLv: number,
    nowSec: number,
    enemies: EnemyInstance[]
  ): void {
    // 1. 电磁磁轨蓄满提示环（围绕主角脚下）
    if (railLv > 0 && this.railCharge > 0.12) {
      ctx.save();
      ctx.translate(px, py + 4);
      const ready = this.railCharge >= 0.99;
      ctx.strokeStyle = ready ? '#8ffaff' : 'rgba(116, 224, 255, 0.55)';
      ctx.lineWidth = ready ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.railCharge);
      ctx.stroke();
      if (ready) {
        ctx.fillStyle = 'rgba(122, 244, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(0, 0, 22 + Math.sin(nowSec * 14) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. 磁轨贯通光束（含发射端高清十字星芒贴图，未就绪回退几何星芒）
    const flareImg = getTechSpriteImage('flare');
    for (const b of this.railBeams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.globalAlpha = a * 0.42;
      ctx.strokeStyle = b.collapsed ? '#c698ff' : '#32c8ff';
      ctx.lineWidth = b.width * 1.45 * a;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = a * 0.96;
      ctx.strokeStyle = '#e8fbff';
      ctx.lineWidth = Math.max(2, b.width * 0.34 * a);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      const ang = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
      ctx.translate(b.x1, b.y1);
      ctx.rotate(ang);
      if (flareImg) {
        const size = Math.round(58 + 38 * a);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(1, a * 1.05);
        ctx.drawImage(flareImg, -size * 0.5, -size * 0.5, size, size);
      } else {
        ctx.globalAlpha = a * 0.95;
        ctx.fillStyle = b.collapsed ? '#f3dcff' : '#e8fbff';
        const starLong = 28 * a + 10;
        const starWide = 16 * a + 6;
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

/**
 * V4.1 三位一体终局双新古神专属运行时模块（纯模块：零裸 Math.random、零 DOM、ctx.save/restore 严格闭合）
 * - boss_vesper（C6 逆蜡回廊）：未落晚钟 · 韦斯珀（倒淌蜡屑、缺齿齿轮波、半血 4s 逆蜡回溯）
 * - boss_orig_bell（C7 钟腔合缝）：三联圣骸 · 司夜原钟（钟壁八目 -> 钟锤引雷柱 -> 悬架合流三阶段）
 */
import type { EnemyInstance, EnemyProjectile } from '../types';

export interface TrinityArenaCallbacks {
  spawnEnemyProjectile: (
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    kind: EnemyProjectile['style'],
    radius?: number
  ) => void;
  spawnHazard: (
    kind: 'poison_pool' | 'doom_blast' | 'shock_ring' | 'wax_pool',
    x: number,
    y: number,
    radius: number,
    damage: number,
    duration: number
  ) => void;
  damageBoss: (amount: number, label: string) => void;
  addNova: (x: number, y: number, maxRadius: number, color: string, timer?: number) => void;
  addFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  triggerAlert: (text: string) => void;
  playBreakSfx: () => void;
  playSparkleSfx: () => void;
}

interface RewindProjSnap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  kind: EnemyProjectile['style'];
}

interface RewindFrame {
  t: number;
  projs: RewindProjSnap[];
}

export interface TrinityCopperPillar {
  x: number;
  y: number;
  charge: number;
  cooldown: number;
}

export class TrinityBossRuntime {
  public activeBossId: 'boss_vesper' | 'boss_orig_bell' | null = null;
  private clock = 0;
  private attackTimer = 2.2;
  private patternIdx = 0;
  private phaseTag: 1 | 2 | 3 = 1;
  private vesperRewindDone = false;
  private rewindVisualTimer = 0;
  private rewindRing: RewindFrame[] = [];
  private rewindSnapAcc = 0;
  private bellCountdownTimer = 0;
  private bellStrokeCount = 0;
  public pillars: TrinityCopperPillar[] = [];
  private pillarStrikePending: Array<{ x: number; y: number; timer: number; pillarIdx: number }> = [];
  private roomW = 920;
  private roomH = 540;

  public reset(): void {
    this.activeBossId = null;
    this.clock = 0;
    this.attackTimer = 2.2;
    this.patternIdx = 0;
    this.phaseTag = 1;
    this.vesperRewindDone = false;
    this.rewindVisualTimer = 0;
    this.rewindRing = [];
    this.rewindSnapAcc = 0;
    this.bellCountdownTimer = 0;
    this.bellStrokeCount = 0;
    this.pillars = [];
    this.pillarStrikePending = [];
  }

  public initForBoss(bossId: 'boss_vesper' | 'boss_orig_bell', width: number, height: number): void {
    this.reset();
    this.activeBossId = bossId;
    this.roomW = width;
    this.roomH = height;
    if (bossId === 'boss_orig_bell') {
      const rx = Math.min(260, width * 0.3);
      const ry = Math.min(135, height * 0.25);
      this.pillars = [
        { x: -rx, y: -ry * 0.35, charge: 0, cooldown: 0 },
        { x: rx, y: -ry * 0.35, charge: 0, cooldown: 0 },
        { x: 0, y: ry * 0.85, charge: 0, cooldown: 0 }
      ];
      this.bellCountdownTimer = 14;
    }
  }

  public getPhaseTag(): 1 | 2 | 3 {
    return this.phaseTag;
  }

  public getRewindFlash(): number {
    return Math.min(1, this.rewindVisualTimer / 1.1);
  }

  public getSeventhChimeRatio(): number {
    if (this.activeBossId !== 'boss_orig_bell' || this.phaseTag < 3) return 0;
    return Math.max(0, Math.min(1, 1 - this.bellCountdownTimer / 11));
  }

  public update(
    dt: number,
    boss: EnemyInstance | null,
    playerX: number,
    playerY: number,
    enemyProjectiles: EnemyProjectile[],
    cb: TrinityArenaCallbacks
  ): void {
    if (!boss || boss.hp <= 0) {
      return;
    }
    if (boss.configId !== 'boss_vesper' && boss.configId !== 'boss_orig_bell') {
      return;
    }
    if (this.activeBossId !== boss.configId) {
      this.initForBoss(boss.configId, this.roomW, this.roomH);
    }

    this.clock += dt;
    if (this.rewindVisualTimer > 0) this.rewindVisualTimer = Math.max(0, this.rewindVisualTimer - dt);
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);

    if (boss.configId === 'boss_vesper') {
      this.updateVesper(dt, boss, hpRatio, playerX, playerY, enemyProjectiles, cb);
    } else {
      this.updateOrigBell(dt, boss, hpRatio, playerX, playerY, cb);
    }
  }

  private updateVesper(
    dt: number,
    boss: EnemyInstance,
    hpRatio: number,
    playerX: number,
    playerY: number,
    enemyProjectiles: EnemyProjectile[],
    cb: TrinityArenaCallbacks
  ): void {
    // 持续记录最近 4 秒敌弹轨迹，供 50% 逆蜡回溯
    this.rewindSnapAcc += dt;
    if (this.rewindSnapAcc >= 0.25) {
      this.rewindSnapAcc = 0;
      const snap = enemyProjectiles.slice(0, 28).map((p) => ({
        x: p.x,
        y: p.y,
        vx: -p.vx * 0.72,
        vy: -p.vy * 0.72,
        damage: Math.max(8, Math.round(p.damage * 0.85)),
        radius: p.radius,
        kind: p.style
      }));
      this.rewindRing.push({ t: this.clock, projs: snap });
      if (this.rewindRing.length > 16) this.rewindRing.shift();
    }

    // 半血触发一次「逆蜡回溯」（玩家血量与位置绝不受伤害回溯！）
    if (!this.vesperRewindDone && hpRatio <= 0.5) {
      this.vesperRewindDone = true;
      this.phaseTag = 2;
      this.rewindVisualTimer = 1.25;
      cb.playBreakSfx();
      cb.addNova(boss.x, boss.y, 260, '#DDD0B8', 0.55);
      cb.addFloatingText(boss.x, boss.y - boss.radius - 20, '逆蜡回溯!', '#F2D28B', 1.25);
      const oldFrame = this.rewindRing[0];
      if (oldFrame) {
        for (const rp of oldFrame.projs.slice(0, 14)) {
          const ang = Math.atan2(rp.vy, rp.vx);
          cb.spawnEnemyProjectile(rp.x, rp.y, ang, Math.hypot(rp.vx, rp.vy) || 140, rp.damage, 'orb', rp.radius);
        }
      }
      // 刷新 2 圈倒淌蜡泪减速域，留出喘息与走位节奏
      cb.spawnHazard('wax_pool', -140, 0, 58, Math.round(boss.damage * 0.35), 4.5);
      cb.spawnHazard('wax_pool', 140, 0, 58, Math.round(boss.damage * 0.35), 4.5);
      boss.aiCooldown = 1.8;
    }

    this.attackTimer -= dt;
    if (this.attackTimer > 0) return;
    const isP2 = hpRatio <= 0.5;
    this.attackTimer = isP2 ? 2.5 : 3.2;
    this.patternIdx = (this.patternIdx + 1) % 3;

    if (this.patternIdx === 0) {
      // 缺齿齿轮扇形波：故意留出 1 道缺口（对应第七齿缺损）
      const count = isP2 ? 12 : 10;
      const missingSlot = Math.floor(this.clock * 1.7) % count;
      const baseAng = Math.atan2(playerY - boss.y, playerX - boss.x);
      for (let i = 0; i < count; i++) {
        if (i === missingSlot || i === (missingSlot + 1) % count) continue;
        const ang = baseAng + (i * Math.PI * 2) / count;
        cb.spawnEnemyProjectile(boss.x, boss.y, ang, isP2 ? 195 : 168, Math.round(boss.damage * 0.72), 'orb', 7.2);
      }
      cb.addFloatingText(boss.x, boss.y - boss.radius - 12, '缺齿轮波', '#DDD0B8', 0.95);
    } else if (this.patternIdx === 1) {
      // 左右双钟摆铁锤交叉冲击波
      cb.spawnHazard('shock_ring', boss.x - 110, boss.y + 30, 88, Math.round(boss.damage * 0.8), 0.95);
      cb.spawnHazard('shock_ring', boss.x + 110, boss.y + 30, 88, Math.round(boss.damage * 0.8), 0.95);
    } else {
      // 倒淌蜡泪追踪圈（逼迫走位换区）
      cb.spawnHazard('wax_pool', playerX, playerY, 54, Math.round(boss.damage * 0.42), 4.2);
      const aim = Math.atan2(playerY - boss.y, playerX - boss.x);
      for (let k = -1; k <= 1; k++) {
        cb.spawnEnemyProjectile(boss.x, boss.y, aim + k * 0.24, 210, Math.round(boss.damage * 0.68), 'frost', 6.8);
      }
    }
  }

  private updateOrigBell(
    dt: number,
    boss: EnemyInstance,
    hpRatio: number,
    playerX: number,
    playerY: number,
    cb: TrinityArenaCallbacks
  ): void {
    const nextPhase: 1 | 2 | 3 = hpRatio <= 0.33 ? 3 : hpRatio <= 0.66 ? 2 : 1;
    if (nextPhase !== this.phaseTag) {
      this.phaseTag = nextPhase;
      this.attackTimer = 1.6;
      cb.playBreakSfx();
      if (nextPhase === 2) {
        cb.addNova(boss.x, boss.y, 240, '#8FD4DE', 0.5);
        cb.triggerAlert('[铜针炸裂声] 钟锤归位 —— 引雷柱已苏醒');
      } else if (nextPhase === 3) {
        this.bellCountdownTimer = 11;
        cb.addNova(boss.x, boss.y, 280, '#F2D28B', 0.6);
        cb.triggerAlert('[巨铜合缝声] 三骸咬死 —— 第七声将落');
      }
    }

    // 铜柱冷却与玩家靠近引雷倒灌反制（P2/P3 核心爽感！）
    for (let i = 0; i < this.pillars.length; i++) {
      const p = this.pillars[i];
      if (p.cooldown > 0) p.cooldown = Math.max(0, p.cooldown - dt);
    }
    for (let i = this.pillarStrikePending.length - 1; i >= 0; i--) {
      const st = this.pillarStrikePending[i];
      st.timer -= dt;
      if (st.timer <= 0) {
        this.pillarStrikePending.splice(i, 1);
        const nearPillar = Math.hypot(st.x - this.pillars[st.pillarIdx].x, st.y - this.pillars[st.pillarIdx].y) <= 85;
        if (nearPillar && this.pillars[st.pillarIdx].cooldown <= 0) {
          // 倒灌成功！重创钟体并破防眩晕 1.4s
          this.pillars[st.pillarIdx].cooldown = 7.5;
          const bonus = Math.round(boss.maxHp * 0.085);
          cb.damageBoss(bonus, '雷针倒灌!');
          boss.paralyzeTimer = Math.max(boss.paralyzeTimer ?? 0, 1.4);
          boss.shockVulnTimer = Math.max(boss.shockVulnTimer ?? 0, 3.0);
          cb.addNova(this.pillars[st.pillarIdx].x, this.pillars[st.pillarIdx].y, 140, '#7bf5ff', 0.42);
          cb.playSparkleSfx();
        } else {
          cb.spawnHazard('doom_blast', st.x, st.y, 64, Math.round(boss.damage * 0.85), 0.16);
        }
      }
    }

    // P3 第七声钟响压迫节奏
    if (this.phaseTag === 3) {
      this.bellCountdownTimer -= dt;
      if (this.bellCountdownTimer <= 0) {
        this.bellStrokeCount += 1;
        this.bellCountdownTimer = 11;
        cb.addNova(boss.x, boss.y, 320, '#F2D28B', 0.55);
        cb.spawnHazard('shock_ring', boss.x, boss.y, 165, Math.round(boss.damage * 0.82), 0.9);
        cb.addFloatingText(boss.x, boss.y - boss.radius - 20, `第 ${Math.min(7, 6 + this.bellStrokeCount)} 声!`, '#ffe28a', 1.2);
      }
    }

    this.attackTimer -= dt;
    if (this.attackTimer > 0) return;
    this.patternIdx = (this.patternIdx + 1) % 3;

    if (this.phaseTag === 1) {
      // P1 钟壁 · 八目湿冷星环（南侧留空缝对应第九眼缺口）
      this.attackTimer = 2.9;
      const base = Math.PI * 0.5;
      for (let i = 0; i < 8; i++) {
        const ang = base + ((i + 0.5) * Math.PI * 2) / 8;
        if (Math.abs(Math.sin(ang - Math.PI * 0.5)) < 0.22 && Math.sin(ang) > 0) continue;
        cb.spawnEnemyProjectile(boss.x, boss.y, ang, 172, Math.round(boss.damage * 0.72), 'acoustic', 7.4);
      }
    } else if (this.phaseTag === 2) {
      // P2 钟锤 · 瓦尔戈斯落雷引针
      this.attackTimer = 2.75;
      if (this.patternIdx === 0 || this.patternIdx === 1) {
        let bestIdx = 0;
        let bestD = Infinity;
        for (let i = 0; i < this.pillars.length; i++) {
          const d = Math.hypot(playerX - this.pillars[i].x, playerY - this.pillars[i].y);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        this.pillarStrikePending.push({ x: playerX, y: playerY, timer: 1.05, pillarIdx: bestIdx });
        cb.spawnHazard('doom_blast', playerX, playerY, 58, 0, 1.05);
      } else {
        const aim = Math.atan2(playerY - boss.y, playerX - boss.x);
        for (let k = -2; k <= 2; k++) {
          cb.spawnEnemyProjectile(boss.x, boss.y, aim + k * 0.2, 200, Math.round(boss.damage * 0.68), 'frost', 7.0);
        }
      }
    } else {
      // P3 悬架合流 · 缺齿环 + 蜡泪 + 引雷压迫
      this.attackTimer = 2.45;
      if (this.patternIdx === 0) {
        const aim = Math.atan2(playerY - boss.y, playerX - boss.x);
        const count = 11;
        for (let i = 0; i < count; i++) {
          if (i === 5) continue;
          cb.spawnEnemyProjectile(boss.x, boss.y, aim + (i * Math.PI * 2) / count, 186, Math.round(boss.damage * 0.72), 'orb', 7.0);
        }
      } else if (this.patternIdx === 1) {
        cb.spawnHazard('wax_pool', playerX, playerY, 56, Math.round(boss.damage * 0.4), 3.8);
        cb.spawnHazard('doom_blast', boss.x, boss.y, 120, Math.round(boss.damage * 0.78), 0.9);
      } else {
        let bestIdx = 0;
        let bestD = Infinity;
        for (let i = 0; i < this.pillars.length; i++) {
          const d = Math.hypot(playerX - this.pillars[i].x, playerY - this.pillars[i].y);
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        this.pillarStrikePending.push({ x: playerX, y: playerY, timer: 1.0, pillarIdx: bestIdx });
        cb.spawnHazard('doom_blast', playerX, playerY, 60, 0, 1.0);
      }
    }
  }

  public renderFloor(ctx: CanvasRenderingContext2D, nowSec: number, width: number, height: number): void {
    if (!this.activeBossId) return;
    ctx.save();
    if (this.activeBossId === 'boss_vesper') {
      // 逆蜡回廊：暗铜同心缺齿表盘 + 倒升蜡屑
      const r = Math.min(width, height) * 0.34;
      ctx.strokeStyle = 'rgba(184, 146, 78, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.22, Math.PI * 2 - 0.14);
      ctx.stroke();

      // 十二时辰铜齿（刻意缺第 7 齿）
      for (let i = 0; i < 12; i++) {
        if (i === 6) continue;
        const a = (i * Math.PI * 2) / 12 - Math.PI * 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
        ctx.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
        ctx.strokeStyle = 'rgba(221, 208, 184, 0.32)';
        ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
        ctx.stroke();
      }
      // 倒升脏白蜡屑（确定性三角函数，零随机）
      for (let i = 0; i < 16; i++) {
        const px = Math.sin(i * 4.37) * (width * 0.36);
        const py = height * 0.38 - ((nowSec * (24 + (i % 4) * 9) + i * 51) % (height * 0.76));
        ctx.fillStyle = 'rgba(221, 208, 184, 0.38)';
        ctx.fillRect(px - 1.5, py - 2.5, 3, 5);
      }
      // 回溯闪屏暖白环
      if (this.rewindVisualTimer > 0) {
        ctx.strokeStyle = `rgba(242, 210, 139, ${(this.rewindVisualTimer * 0.6).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.25 - this.rewindVisualTimer * 0.45), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (this.activeBossId === 'boss_orig_bell') {
      // 钟腔合缝：三层咬合同心巨环 + 最南侧第九眼窝橘红炉火光缝
      const r = Math.min(width, height) * 0.36;
      ctx.strokeStyle = this.phaseTag >= 3 ? 'rgba(242, 210, 139, 0.45)' : 'rgba(143, 212, 222, 0.3)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(158, 43, 51, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      // 南侧空缺（第九眼窝漏出微弱炉火光缝）
      ctx.fillStyle = `rgba(232, 138, 62, ${(0.24 + 0.1 * Math.sin(nowSec * 3.8)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, r * 0.98, 18, 0, Math.PI * 2);
      ctx.fill();

      // P3 第七声收拢圆环
      if (this.phaseTag >= 3) {
        const ratio = this.getSeventhChimeRatio();
        ctx.strokeStyle = `rgba(255, 226, 138, ${(0.25 + ratio * 0.55).toFixed(3)})`;
        ctx.lineWidth = 2 + ratio * 3;
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.06 - ratio * 0.38), 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3 根古铜引雷柱（P2/P3 亮起青蓝电弧环提示可引雷倒灌）
      for (const p of this.pillars) {
        const ready = this.phaseTag >= 2 && p.cooldown <= 0;
        ctx.fillStyle = '#252026';
        ctx.strokeStyle = ready ? '#7bf5ff' : 'rgba(184, 146, 78, 0.52)';
        ctx.lineWidth = ready ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (ready) {
          ctx.strokeStyle = `rgba(123, 245, 255, ${(0.28 + 0.25 * Math.sin(nowSec * 5)).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 28, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}

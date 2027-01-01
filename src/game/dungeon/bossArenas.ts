/**
 * V3.0 S1~S9 九大 Boss 专属剧场地形与机关反制纯模块（BossArenaRuntime）
 * 对标 S10 Valgoth 避雷柱竞技场，彻底终结「4 根死板石柱 + 2 个木箱」方盒子 Boss 房：
 *   - S1 boss_bell   司钟修道士：3 座悬吊青铜共鸣钟架（引破钟冲击波/冲锋撞响 → 金色反震破甲 4s 受击+25%）
 *   - S2 boss_warden 寒霜圣骸领主：4 座融霜火盆（站火盆旁清寒意，诱冲锋穿焰 → 蒸汽眩晕 1.5s）
 *   - S3 boss_reaper 深渊死神：4 座雕石魂瓮（抢先击碎阻断死神收割加速，引发绯红反噬并掉心智光球）
 *   - S4 boss_eye    尤格投影：3 座日晷方尖碑（投射真实锥形暗影遮蔽硫磺凝视激光，影内获暴击+18%）
 *   - S5 boss_sirena 溺潮歌姬：2 条下沉潮汐水道（涨潮期暗流漂移，守中央干燥石台稳输出）
 *   - S6 boss_mara   茧壳织梦者：4 台黄铜织机纺锤（拉出绯红绊丝，射断/猫扑斩断发光纺锤 → 失衡接地 3s）
 *   - S7 boss_august 逆星观测者：2 道反向旋转发条齿轮环 + 中央擒纵轴芯（诱重击撞轴芯 → 卡死齿轮停弹幕 3.5s）
 *   - S8 boss_chorus 八目共鸣体：3 枚调谐音律符阵（站圈 0.8s 反相折返眼束反伤 Boss + 星盘谐波渲染）
 *   - S9 boss_mother 沉眠母神：4 座碎裂星盘蚀锚（高降临度外环碎裂，踩充能蚀锚触发庇护清弹脉波）
 *
 * 红线：零裸 Math.random()、零 DOM 依赖、零每帧渐变/shadowBlur、ctx.save/restore 严格闭合
 */
import type { EnemyId, EnemyInstance, TidePhase } from '../types';

export interface ArenaLandmark {
  id: number;
  x: number;
  y: number;
  kind: 'bell' | 'brazier' | 'urn' | 'obelisk' | 'spindle' | 'sigil' | 'anchor';
  active: boolean;
  hp: number;
  maxHp: number;
  cooldown: number;
  charge: number; // 用于调谐符阵 0..0.8s 或火盆重燃
  flash: number;
  phase: number;
}

export interface ArenaCounterWave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface ArenaBeamLink {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface BossArenaCallbacks {
  damageBoss: (boss: EnemyInstance, dmg: number, label: string, color: string, stunSec?: number, vulnSec?: number) => void;
  healBoss?: (boss: EnemyInstance, amount: number, label: string) => void;
  damagePlayer?: (amount: number, srcX: number, srcY: number, label?: string) => void;
  applyPlayerSlow?: (durationSec: number) => void;
  healSanity: (amount: number, label: string) => void;
  clearEnemyBullets: (cx: number, cy: number, radius: number) => void;
  applyPlayerDrift: (dx: number, dy: number) => void;
  floatText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  playSfx: (kind: 'bell' | 'boom' | 'break' | 'sparkle' | 'ice' | 'stun') => void;
  addTrauma: (amount: number) => void;
}

export interface BossArenaUpdateCtx {
  dt: number;
  roomW: number;
  roomH: number;
  playerX: number;
  playerY: number;
  playerRadius: number;
  boss: EnemyInstance | null;
  tidePhase: TidePhase;
  alignment: number;
  enemyProjectiles: Array<{ x: number; y: number; vx: number; vy: number; radius: number }>;
  playerProjectiles: Array<{ x: number; y: number; radius: number }>;
  cb: BossArenaCallbacks;
}

/** 仅 S1~S9 九位 Boss 使用本剧场模块；S10 由 valgothArena.ts 独立负责 */
const ARENA_BOSS_IDS = new Set<EnemyId>([
  'boss_bell',
  'boss_warden',
  'boss_reaper',
  'boss_eye',
  'boss_sirena',
  'boss_mara',
  'boss_august',
  'boss_chorus',
  'boss_mother'
]);

export function hasBespokeBossArena(bossId: EnemyId): boolean {
  return ARENA_BOSS_IDS.has(bossId);
}

export class BossArenaRuntime {
  public activeBossId: EnemyId | null = null;
  public landmarks: ArenaLandmark[] = [];
  public waves: ArenaCounterWave[] = [];
  public beams: ArenaBeamLink[] = [];
  public animTime = 0;

  /** 实时战术增益标记（由 GameEngine 读取） */
  public playerInShadowCone = false;
  public playerNearLitBrazier = false;
  public bossVulnerableTimer = 0;
  public bossJamTurretTimer = 0;
  public silkWebBroken = false;
  public silkBreakCd = 0;
  public anchorPulseCd = 0;
  public reaperUrnHealCd = 5.5;
  public silkTripCd = 0;
  public wardenChillTimer = 0;
  public shadowConeAngle = 0;
  public shadowSourceBoss: { x: number; y: number } | null = null;

  public reset(): void {
    this.activeBossId = null;
    this.landmarks = [];
    this.waves = [];
    this.beams = [];
    this.animTime = 0;
    this.playerInShadowCone = false;
    this.playerNearLitBrazier = false;
    this.bossVulnerableTimer = 0;
    this.bossJamTurretTimer = 0;
    this.silkWebBroken = false;
    this.silkBreakCd = 0;
    this.anchorPulseCd = 0;
    this.reaperUrnHealCd = 5.5;
    this.silkTripCd = 0;
    this.wardenChillTimer = 0;
    this.shadowSourceBoss = null;
  }

  public initForBoss(bossId: EnemyId, roomW: number, roomH: number): void {
    this.reset();
    if (!ARENA_BOSS_IDS.has(bossId)) return;
    this.activeBossId = bossId;
    const hw = roomW / 2;
    const hh = roomH / 2;

    if (bossId === 'boss_bell') {
      // 3 座悬吊青铜共鸣钟架（等边三角）
      const coords: Array<[number, number]> = [
        [0, -Math.round(hh * 0.56)],
        [-Math.round(hw * 0.54), Math.round(hh * 0.42)],
        [Math.round(hw * 0.54), Math.round(hh * 0.42)]
      ];
      coords.forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'bell', active: true, hp: 999, maxHp: 999, cooldown: 0, charge: 0, flash: 0, phase: i * 2.1 });
      });
    } else if (bossId === 'boss_warden') {
      // 4 座融霜火盆
      const cx = Math.round(hw * 0.52);
      const cy = Math.round(hh * 0.48);
      ([[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]] as Array<[number, number]>).forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'brazier', active: true, hp: 999, maxHp: 999, cooldown: 0, charge: 0, flash: 0, phase: i * 1.6 });
      });
    } else if (bossId === 'boss_reaper') {
      // 4 座雕石魂瓮
      const cx = Math.round(hw * 0.58);
      const cy = Math.round(hh * 0.52);
      ([[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]] as Array<[number, number]>).forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'urn', active: true, hp: 55, maxHp: 55, cooldown: 0, charge: 0, flash: 0, phase: i * 1.4 });
      });
    } else if (bossId === 'boss_eye') {
      // 3 座日晷裂隙方尖碑
      const coords: Array<[number, number]> = [
        [-Math.round(hw * 0.46), -Math.round(hh * 0.25)],
        [Math.round(hw * 0.46), -Math.round(hh * 0.25)],
        [0, Math.round(hh * 0.46)]
      ];
      coords.forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'obelisk', active: true, hp: 140, maxHp: 140, cooldown: 0, charge: 0, flash: 0, phase: i * 2.0 });
      });
    } else if (bossId === 'boss_mara') {
      // 4 台黄铜织机纺锤
      const cx = Math.round(hw * 0.62);
      const cy = Math.round(hh * 0.46);
      ([[-cx, -cy], [cx, -cy], [cx, cy], [-cx, cy]] as Array<[number, number]>).forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'spindle', active: true, hp: 46, maxHp: 46, cooldown: 0, charge: 0, flash: 0, phase: i * 1.1 });
      });
    } else if (bossId === 'boss_chorus') {
      // 3 枚调谐音律符阵
      const coords: Array<[number, number]> = [
        [-Math.round(hw * 0.56), 0],
        [Math.round(hw * 0.56), 0],
        [0, Math.round(hh * 0.55)]
      ];
      coords.forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'sigil', active: true, hp: 999, maxHp: 999, cooldown: 0, charge: 0, flash: 0, phase: i * 2.1 });
      });
    } else if (bossId === 'boss_mother') {
      // 4 座碎裂星盘蚀锚
      const cx = Math.round(hw * 0.56);
      const cy = Math.round(hh * 0.48);
      ([[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]] as Array<[number, number]>).forEach(([x, y], i) => {
        this.landmarks.push({ id: i, x, y, kind: 'anchor', active: true, hp: 999, maxHp: 999, cooldown: 0, charge: 0, flash: 0, phase: i * 1.57 });
      });
    }
    // boss_sirena（潮汐水道）与 boss_august（反向发条齿轮环）为纯粹地面动态场域，不依赖地标数组
  }

  /** 是否应该阻挡玩家/敌人穿过（仅方尖碑与完好魂瓮/纺锤/钟架有小型实心底座，避免卡死） */
  public getSolidColliders(): Array<{ x: number; y: number; w: number; h: number; kind: 'pillar' }> {
    const out: Array<{ x: number; y: number; w: number; h: number; kind: 'pillar' }> = [];
    for (const lm of this.landmarks) {
      if (!lm.active) continue;
      if (lm.kind === 'obelisk') out.push({ x: lm.x, y: lm.y, w: 36, h: 36, kind: 'pillar' });
      else if (lm.kind === 'bell') out.push({ x: lm.x, y: lm.y, w: 30, h: 30, kind: 'pillar' });
    }
    return out;
  }

  /** 玩家子弹击中可破坏地标（魂瓮 / 纺锤）时的交互判定 */
  public hitLandmarkAt(
    px: number,
    py: number,
    projRadius: number,
    damage: number,
    boss: EnemyInstance | null,
    cb: BossArenaCallbacks
  ): boolean {
    if (!this.activeBossId) return false;
    for (const lm of this.landmarks) {
      if (!lm.active) continue;
      if (lm.kind !== 'urn' && lm.kind !== 'spindle') continue;
      if (Math.hypot(px - lm.x, py - lm.y) > 22 + projRadius) continue;

      lm.hp -= damage;
      lm.flash = 0.14;
      if (lm.hp <= 0) {
        lm.active = false;
        lm.cooldown = 14.0;
        if (lm.kind === 'urn') {
          this.waves.push({ x: lm.x, y: lm.y, r: 12, maxR: 120, life: 0.45, maxLife: 0.45, color: '#D94E45' });
          cb.healSanity(12, '魂瓮碎裂 +12 心智');
          cb.playSfx('break');
          cb.addTrauma(0.24);
          if (boss && boss.hp > 0) {
            const backlash = Math.round(boss.maxHp * 0.05);
            this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#D94E45', life: 0.42, maxLife: 0.42, width: 5 });
            cb.damageBoss(boss, backlash, '魂瓮反噬!', '#ff6b6b', boss.aiState === 'dash' ? 1.6 : 0.6, 4.0);
          }
        } else if (lm.kind === 'spindle') {
          this.silkBreakCd = 5.0;
          this.waves.push({ x: lm.x, y: lm.y, r: 12, maxR: 145, life: 0.48, maxLife: 0.48, color: '#F2D28B' });
          cb.playSfx('break');
          cb.addTrauma(0.28);
          if (boss && boss.hp > 0) {
            const snapDmg = Math.round(boss.maxHp * 0.05);
            this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#F2D28B', life: 0.48, maxLife: 0.48, width: 5.5 });
            cb.damageBoss(boss, snapDmg, '断丝坠落!', '#ffd166', 2.6, 4.5);
          }
        }
      }
      return true;
    }
    return false;
  }

  /** 外部通知：Boss 在某位置释放冲击波/重击（用于触发钟架共鸣 / 齿轮卡死） */
  public onBossShockwave(x: number, y: number, radius: number, boss: EnemyInstance, cb: BossArenaCallbacks): void {
    if (this.activeBossId === 'boss_bell') {
      for (const lm of this.landmarks) {
        if (lm.kind !== 'bell' || !lm.active || lm.cooldown > 0) continue;
        if (Math.hypot(lm.x - x, lm.y - y) <= radius + 42) {
          lm.cooldown = 7.5;
          lm.flash = 0.5;
          this.bossVulnerableTimer = Math.max(this.bossVulnerableTimer, 5.0);
          this.waves.push({ x: lm.x, y: lm.y, r: 16, maxR: 215, life: 0.55, maxLife: 0.55, color: '#F2D28B' });
          this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#FFF0C2', life: 0.5, maxLife: 0.5, width: 6 });
          cb.clearEnemyBullets(lm.x, lm.y, 175);
          cb.playSfx('bell');
          cb.addTrauma(0.34);
          cb.damageBoss(boss, Math.round(boss.maxHp * 0.055), '共鸣破甲 ×1.45!', '#ffe066', 1.5, 5.0);
          break;
        }
      }
    } else if (this.activeBossId === 'boss_august') {
      if (Math.hypot(x, y) <= 84 && this.bossJamTurretTimer <= 0) {
        this.bossJamTurretTimer = 4.5;
        this.waves.push({ x: 0, y: 0, r: 14, maxR: 185, life: 0.5, maxLife: 0.5, color: '#8FD4DE' });
        cb.clearEnemyBullets(0, 0, 180);
        cb.playSfx('stun');
        cb.addTrauma(0.32);
        cb.damageBoss(boss, Math.round(boss.maxHp * 0.055), '齿轮卡死 ×1.45!', '#8FD4DE', 2.4, 4.5);
      }
    }
  }

  /** 存活魂瓮数量（S3 死神联结加速与回血） */
  public getActiveUrnCount(): number {
    if (this.activeBossId !== 'boss_reaper') return 0;
    let c = 0;
    for (const lm of this.landmarks) {
      if (lm.kind === 'urn' && lm.active) c++;
    }
    return c;
  }

  /** S3 存活魂瓮带来的死神速度加成 */
  public getBossSpeedBonusMult(): number {
    const urns = this.getActiveUrnCount();
    return urns > 0 ? 1 + urns * 0.06 : 1;
  }

  /** V4.5 真实剧场护壳/破防倍率：硬莽受护壳减伤，解开剧场机关后转为 1.45× 破甲易伤！ */
  public getBossDamageTakenMult(bossId?: EnemyId, tidePhase?: TidePhase, wardActive?: boolean): number {
    if (this.bossVulnerableTimer > 0) return 1.45;
    const id = bossId ?? this.activeBossId;
    if (id === 'boss_bell') return 0.72;
    if (id === 'boss_warden') return 0.72;
    if (id === 'boss_reaper') {
      const urns = this.getActiveUrnCount();
      return urns > 0 ? Math.max(0.62, 1 - urns * 0.085) : 1.08;
    }
    if (id === 'boss_eye') {
      // 站进日晷方尖碑锥形暗影内：无视瞳膜并享受反击增伤
      return this.playerInShadowCone ? 1.25 : 0.65;
    }
    if (id === 'boss_sirena') {
      return tidePhase === 'ebb' ? 1.25 : 0.70;
    }
    if (id === 'boss_mara') {
      const spindles = this.landmarks.filter((l) => l.kind === 'spindle' && l.active).length;
      return this.silkBreakCd > 0 ? 1.35 : spindles > 0 ? 0.68 : 1.05;
    }
    if (id === 'boss_august') {
      return this.bossJamTurretTimer > 0 ? 1.45 : 0.66;
    }
    if (id === 'boss_chorus') {
      return 0.66;
    }
    if (id === 'boss_mother') {
      return wardActive ? 0.50 : 0.85;
    }
    return 1;
  }

  /** 当前剧场破防提示文案（渲染到 Boss 血条副标签，让玩家一眼懂机制） */
  public getArenaHintLabel(tidePhase?: TidePhase, wardActive?: boolean): string {
    if (!this.activeBossId) return '';
    if (this.bossVulnerableTimer > 0) {
      return `破防易伤 ×1.45 (${this.bossVulnerableTimer.toFixed(1)}s)`;
    }
    if (this.activeBossId === 'boss_bell') return '钟壳减伤 · 引波撞钟架破甲';
    if (this.activeBossId === 'boss_warden') return '冰甲减伤 · 诱冲火盆蒸汽眩晕';
    if (this.activeBossId === 'boss_reaper') {
      const u = this.getActiveUrnCount();
      return u > 0 ? `魂瓮联结 ×${u} · 速碎魂瓮断回血` : '魂瓮已碎 · 死神虚弱';
    }
    if (this.activeBossId === 'boss_eye') {
      return this.playerInShadowCone ? '暗影反击中 · 暴击+22%' : '瞳膜减伤 · 入碑影破膜躲射线';
    }
    if (this.activeBossId === 'boss_sirena') {
      return tidePhase === 'ebb' ? '落潮破膜 · 全力输出' : '潮声护膜 · 穿水墙等落潮';
    }
    if (this.activeBossId === 'boss_mara') {
      return this.silkBreakCd > 0 ? '蛛网撕裂 · 易伤坠地' : '绊丝危险 · 射断发光纺锤';
    }
    if (this.activeBossId === 'boss_august') {
      return this.bossJamTurretTimer > 0 ? '齿轮卡死 · 弹幕停摆' : '发条装甲 · 诱撞中央轴芯';
    }
    if (this.activeBossId === 'boss_chorus') return '谐波护壳 · 踩符阵 0.7s 逆流';
    if (this.activeBossId === 'boss_mother') {
      return wardActive ? '星骸护膜 -50% · 踩蚀锚震碎' : '护膜已破 · 趁势猛攻';
    }
    return '';
  }

  public getPlayerCritBonus(): number {
    return this.playerInShadowCone ? 0.22 : 0;
  }

  public update(ctx: BossArenaUpdateCtx): void {
    if (!this.activeBossId) return;
    const { dt, roomW, roomH, playerX, playerY, boss, cb } = ctx;
    this.animTime += dt;
    this.playerInShadowCone = false;
    this.playerNearLitBrazier = false;
    if (this.bossVulnerableTimer > 0) this.bossVulnerableTimer = Math.max(0, this.bossVulnerableTimer - dt);
    if (this.bossJamTurretTimer > 0) this.bossJamTurretTimer = Math.max(0, this.bossJamTurretTimer - dt);
    if (this.silkBreakCd > 0) this.silkBreakCd = Math.max(0, this.silkBreakCd - dt);
    if (this.anchorPulseCd > 0) this.anchorPulseCd = Math.max(0, this.anchorPulseCd - dt);
    if (this.silkTripCd > 0) this.silkTripCd = Math.max(0, this.silkTripCd - dt);

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.life -= dt;
      w.r = 14 + (w.maxR - 14) * (1 - Math.max(0, w.life / w.maxLife));
      if (w.life <= 0) this.waves.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }

    for (const lm of this.landmarks) {
      if (lm.flash > 0) lm.flash = Math.max(0, lm.flash - dt);
      if (lm.cooldown > 0) {
        lm.cooldown = Math.max(0, lm.cooldown - dt);
        if (lm.cooldown === 0 && !lm.active && (lm.kind === 'brazier' || lm.kind === 'urn' || lm.kind === 'spindle' || lm.kind === 'anchor')) {
          lm.active = true;
          lm.hp = lm.maxHp;
        }
      }
    }

    if (!boss || boss.hp <= 0) return;

    // 各 Boss 剧场核心实时交互
    if (this.activeBossId === 'boss_bell') {
      // 莫尔斯冲锋直接撞钟架同样触发反震破甲
      if (boss.aiState === 'dash') {
        for (const lm of this.landmarks) {
          if (lm.kind !== 'bell' || lm.cooldown > 0) continue;
          if (Math.hypot(boss.x - lm.x, boss.y - lm.y) <= boss.radius + 36) {
            this.onBossShockwave(boss.x, boss.y, 90, boss, cb);
            break;
          }
        }
      }
    } else if (this.activeBossId === 'boss_warden') {
      // 维克托冰火蒸汽交互：火盆旁清寒；维克托冲锋穿过火盆触发蒸汽眩晕 1.5s
      for (const lm of this.landmarks) {
        if (lm.kind !== 'brazier' || !lm.active) continue;
        if (Math.hypot(playerX - lm.x, playerY - lm.y) <= 95) {
          this.playerNearLitBrazier = true;
        }
        if (boss.aiState === 'dash' && Math.hypot(boss.x - lm.x, boss.y - lm.y) <= boss.radius + 34 && lm.cooldown <= 0) {
          lm.active = false;
          lm.cooldown = 10.0;
          this.waves.push({ x: lm.x, y: lm.y, r: 16, maxR: 150, life: 0.5, maxLife: 0.5, color: '#D8F4FA' });
          cb.playSfx('ice');
          cb.addTrauma(0.28);
          cb.damageBoss(boss, Math.round(boss.maxHp * 0.055), '蒸汽破防 ×1.45!', '#8FD4DE', 1.8, 5.0);
        }
      }
      // 寒霜逼人：长时间远离火盆挂轻缓霜迟，鼓励围绕火盆游走诱撞
      if (!this.playerNearLitBrazier) {
        this.wardenChillTimer += dt;
        if (this.wardenChillTimer >= 3.2) {
          this.wardenChillTimer = 0;
          cb.applyPlayerSlow?.(0.95);
          cb.floatText(playerX, playerY - 28, '寒意侵骨 · 靠火盆', '#9fd8f0', 0.88);
        }
      } else {
        this.wardenChillTimer = Math.max(0, this.wardenChillTimer - dt * 2.2);
      }
    } else if (this.activeBossId === 'boss_reaper') {
      // S3 存活魂瓮真联结：每 5.5s 按存活魂瓮数量给死神缓慢回血
      const urns = this.getActiveUrnCount();
      if (urns > 0) {
        this.reaperUrnHealCd -= dt;
        if (this.reaperUrnHealCd <= 0) {
          this.reaperUrnHealCd = 5.5;
          const healAmt = Math.round(boss.maxHp * 0.014 * urns);
          if (healAmt > 0 && boss.hp < boss.maxHp) {
            for (const lm of this.landmarks) {
              if (lm.kind === 'urn' && lm.active) {
                this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#D94E45', life: 0.45, maxLife: 0.45, width: 3.5 });
              }
            }
            cb.healBoss?.(boss, healAmt, `魂瓮汲生 +${healAmt}`);
          }
        }
      }
    } else if (this.activeBossId === 'boss_mara') {
      // S6 绯红绊丝真实碰撞：未撕裂且触碰红线时造成伤害与粘丝减速
      if (this.silkBreakCd <= 0 && this.silkTripCd <= 0) {
        const activeSpindles = this.landmarks.filter((l) => l.active);
        if (activeSpindles.length >= 2) {
          for (let i = 0; i < activeSpindles.length; i++) {
            const a = activeSpindles[i];
            const b = activeSpindles[(i + 1) % activeSpindles.length];
            const abx = b.x - a.x;
            const aby = b.y - a.y;
            const lenSq = Math.max(1, abx * abx + aby * aby);
            const t = Math.max(0, Math.min(1, ((playerX - a.x) * abx + (playerY - a.y) * aby) / lenSq));
            const cx = a.x + abx * t;
            const cy = a.y + aby * t;
            if (Math.hypot(playerX - cx, playerY - cy) <= 13) {
              this.silkTripCd = 2.0;
              cb.applyPlayerSlow?.(1.1);
              cb.damagePlayer?.(Math.max(8, Math.round(boss.damage * 0.42)), cx, cy, '绊丝割伤!');
              cb.addTrauma(0.18);
              break;
            }
          }
        }
      }
    } else if (this.activeBossId === 'boss_eye') {
      // 3 座方尖碑投射远离 Boss 的锥形暗影带，影内获 +18% 暴击加成
      this.shadowSourceBoss = { x: boss.x, y: boss.y };
      for (const lm of this.landmarks) {
        if (lm.kind !== 'obelisk' || !lm.active) continue;
        const bx = lm.x - boss.x;
        const by = lm.y - boss.y;
        const bLen = Math.hypot(bx, by) || 1;
        const ux = bx / bLen;
        const uy = by / bLen;
        const px = playerX - lm.x;
        const py = playerY - lm.y;
        const proj = px * ux + py * uy;
        const perp = Math.abs(px * -uy + py * ux);
        if (proj > 12 && proj < 190 && perp < 24 + proj * 0.24) {
          this.playerInShadowCone = true;
        }
      }
    } else if (this.activeBossId === 'boss_sirena') {
      // 南北两条下沉潮汐水道：涨潮期施加轻柔横向暗流漂移（中央干燥石道安全！）
      const hw = roomW / 2;
      const bandTop = -roomH * 0.34;
      const bandBot = roomH * 0.34;
      const inUpper = playerY < bandTop + 42 && playerY > -roomH / 2 + 12;
      const inLower = playerY > bandBot - 42 && playerY < roomH / 2 - 12;
      if ((inUpper || inLower) && ctx.tidePhase !== 'ebb') {
        const strength = ctx.tidePhase === 'high' ? 68 : 34;
        const dir = inUpper ? 1 : -1;
        if (Math.abs(playerX) < hw - 28) {
          cb.applyPlayerDrift(dir * strength * dt, 0);
        }
      }
    } else if (this.activeBossId === 'boss_august') {
      // 反向旋转发条齿轮环轻柔旋转漂移
      const distC = Math.hypot(playerX, playerY);
      if (distC > 95 && distC < 168) {
        const ang = Math.atan2(playerY, playerX);
        const tangentSpd = 38 * dt;
        cb.applyPlayerDrift(-Math.sin(ang) * tangentSpd, Math.cos(ang) * tangentSpd);
      } else if (distC >= 168 && distC < 240) {
        const ang = Math.atan2(playerY, playerX);
        const tangentSpd = -32 * dt;
        cb.applyPlayerDrift(-Math.sin(ang) * tangentSpd, Math.cos(ang) * tangentSpd);
      }
      // 冲锋经过中央轴芯卡死齿轮
      if (boss.aiState === 'dash' && Math.hypot(boss.x, boss.y) <= 68 && this.bossJamTurretTimer <= 0) {
        this.onBossShockwave(0, 0, 72, boss, cb);
      }
    } else if (this.activeBossId === 'boss_chorus') {
      // 调谐音律符阵：站圈 0.8s 触发反相谐波折返反伤 Boss
      for (const lm of this.landmarks) {
        if (lm.kind !== 'sigil' || lm.cooldown > 0) continue;
        const inSigil = Math.hypot(playerX - lm.x, playerY - lm.y) <= 44;
        if (inSigil) {
          lm.charge = Math.min(0.7, lm.charge + dt);
          if (lm.charge >= 0.7) {
            lm.charge = 0;
            lm.cooldown = 8.5;
            lm.flash = 0.6;
            this.waves.push({ x: lm.x, y: lm.y, r: 16, maxR: 200, life: 0.55, maxLife: 0.55, color: '#D8B4FE' });
            this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#F2D28B', life: 0.55, maxLife: 0.55, width: 6 });
            cb.clearEnemyBullets(lm.x, lm.y, 145);
            cb.playSfx('sparkle');
            cb.addTrauma(0.32);
            cb.damageBoss(boss, Math.round(boss.maxHp * 0.06), '谐波逆流 ×1.45!', '#e6c8ff', 1.5, 4.5);
          }
        } else {
          lm.charge = Math.max(0, lm.charge - dt * 0.6);
        }
      }
    } else if (this.activeBossId === 'boss_mother') {
      // 碎裂星盘蚀锚：踩上充能蚀锚触发庇护清弹脉波
      for (const lm of this.landmarks) {
        if (lm.kind !== 'anchor' || !lm.active || lm.cooldown > 0) continue;
        if (Math.hypot(playerX - lm.x, playerY - lm.y) <= 42 && this.anchorPulseCd <= 0) {
          lm.cooldown = 12.0;
          lm.active = false;
          lm.flash = 0.65;
          this.anchorPulseCd = 4.0;
          this.waves.push({ x: lm.x, y: lm.y, r: 18, maxR: 220, life: 0.55, maxLife: 0.55, color: '#8FD4DE' });
          cb.clearEnemyBullets(lm.x, lm.y, 260);
          boss.wardActive = false;
          this.beams.push({ x1: lm.x, y1: lm.y, x2: boss.x, y2: boss.y, color: '#8FD4DE', life: 0.55, maxLife: 0.55, width: 5.5 });
          cb.playSfx('sparkle');
          cb.addTrauma(0.3);
          cb.damageBoss(boss, Math.round(boss.maxHp * 0.045), '蚀锚破膜 ×1.45!', '#8FD4DE', 1.2, 4.5);
        }
      }
    }
  }

  /** 渲染 Boss 专属剧场地面层（零每帧渐变、暗黑哥特建筑语法） */
  public renderFloor(
    ctx: CanvasRenderingContext2D,
    roomW: number,
    roomH: number,
    boss: EnemyInstance | null,
    tidePhase: TidePhase,
    alignment: number
  ): void {
    if (!this.activeBossId) return;
    const hw = roomW / 2;
    const hh = roomH / 2;
    const t = this.animTime;
    ctx.save();

    if (this.activeBossId === 'boss_bell') {
      // S1 大圣堂三角铜声共振地面铭线
      ctx.strokeStyle = 'rgba(184, 146, 78, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      this.landmarks.forEach((lm, idx) => {
        if (idx === 0) ctx.moveTo(lm.x, lm.y);
        else ctx.lineTo(lm.x, lm.y);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 210, 139, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 10, 128, 0, Math.PI * 2);
      ctx.stroke();
      // 待机青铜钟架轻微共鸣提示圈（无文字也能秒懂可引冲击波敲响）
      for (const lm of this.landmarks) {
        if (lm.cooldown > 0) continue;
        const bp = 0.72 + Math.sin(t * 3.2 + lm.phase) * 0.28;
        ctx.strokeStyle = `rgba(242, 210, 139, ${(0.28 * bp).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (this.activeBossId === 'boss_warden') {
      // S2 寒霜十字冰槽地板
      ctx.fillStyle = 'rgba(143, 212, 222, 0.08)';
      ctx.fillRect(-hw + 32, -26, roomW - 64, 52);
      ctx.fillRect(-26, -hh + 32, 52, roomH - 64);
      for (const lm of this.landmarks) {
        if (!lm.active) continue;
        const p = 0.85 + Math.sin(t * 4 + lm.phase) * 0.14;
        ctx.fillStyle = `rgba(224, 134, 59, ${(0.08 * p).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, 92, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(242, 210, 139, ${(0.32 * p).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (this.activeBossId === 'boss_reaper') {
      // S3 深渊死神：引魂血铭线连接四角魂瓮与中央幽冥祭环
      ctx.strokeStyle = 'rgba(158, 43, 51, 0.34)';
      ctx.lineWidth = 2;
      for (const lm of this.landmarks) {
        if (!lm.active) continue;
        ctx.beginPath();
        ctx.moveTo(lm.x, lm.y);
        ctx.lineTo(0, 0);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(199, 125, 255, 0.24)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(158, 43, 51, 0.34)';
        ctx.lineWidth = 2;
      }
      ctx.strokeStyle = 'rgba(158, 43, 51, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(221, 208, 184, 0.14)';
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (this.activeBossId === 'boss_sirena') {
      // S5 南北两条下沉潮汐水道 + 中央干燥石道（含排水石阶纹）
      const bandTop = -roomH * 0.34;
      const bandBot = roomH * 0.34;
      const waterA = tidePhase === 'high' ? 0.34 : tidePhase === 'rising' ? 0.24 : 0.14;
      for (const [cy, dir] of [[bandTop, 1], [bandBot, -1]] as Array<[number, number]>) {
        ctx.fillStyle = `rgba(26, 78, 98, ${waterA.toFixed(3)})`;
        ctx.fillRect(-hw + 14, cy - 38, roomW - 28, 76);
        ctx.strokeStyle = 'rgba(143, 212, 222, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-hw + 14, cy - 38, roomW - 28, 76);
        // 流动暗流波纹线
        ctx.strokeStyle = 'rgba(216, 244, 250, 0.34)';
        ctx.lineWidth = 1.6;
        for (let i = -3; i <= 3; i++) {
          const offset = ((t * 58 * dir + i * 110) % (roomW - 80));
          const wx = offset > (hw - 40) ? offset - (roomW - 80) : offset < -(hw - 40) ? offset + (roomW - 80) : offset;
          ctx.beginPath();
          ctx.moveTo(wx - 22, cy + (i % 2 === 0 ? -12 : 12));
          ctx.lineTo(wx + 22, cy + (i % 2 === 0 ? -12 : 12));
          ctx.stroke();
        }
      }
      // 中央干燥高台石道边框与古铜排水格栅
      ctx.strokeStyle = 'rgba(184, 146, 78, 0.42)';
      ctx.lineWidth = 2;
      const deckY = bandTop + 48;
      const deckH = (bandBot - 48) - deckY;
      ctx.strokeRect(-hw + 24, deckY, roomW - 48, deckH);
      ctx.strokeStyle = 'rgba(143, 212, 222, 0.14)';
      ctx.lineWidth = 1.2;
      for (let gx = -hw + 120; gx <= hw - 120; gx += 120) {
        ctx.beginPath();
        ctx.moveTo(gx, deckY + 8);
        ctx.lineTo(gx, deckY + deckH - 8);
        ctx.stroke();
      }
    } else if (this.activeBossId === 'boss_mara') {
      // S6 绯红织机蛛丝绊线 + 暗紫放射蛛网底纹 + 丝结高亮
      ctx.strokeStyle = 'rgba(158, 92, 128, 0.14)';
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 260, Math.sin(a) * 190);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, 120, 86, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (this.silkBreakCd <= 0) {
        const activeSpindles = this.landmarks.filter((l) => l.active);
        const pulse = 0.65 + Math.sin(t * 6) * 0.25;
        ctx.strokeStyle = `rgba(217, 78, 69, ${pulse.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 5]);
        for (let i = 0; i < activeSpindles.length; i++) {
          const a = activeSpindles[i];
          const b = activeSpindles[(i + 1) % activeSpindles.length];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = '#F2D28B';
        for (let i = 0; i < activeSpindles.length; i++) {
          const a = activeSpindles[i];
          const b = activeSpindles[(i + 1) % activeSpindles.length];
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          ctx.beginPath();
          ctx.moveTo(mx, my - 5);
          ctx.lineTo(mx + 5, my);
          ctx.lineTo(mx, my + 5);
          ctx.lineTo(mx - 5, my);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (this.activeBossId === 'boss_august') {
      // S7 反向旋转发条齿轮环 + 中央擒纵轴芯
      const jammed = this.bossJamTurretTimer > 0;
      const drawGear = (rad: number, teeth: number, rot: number, alpha: number) => {
        ctx.strokeStyle = jammed ? `rgba(143, 212, 222, ${alpha})` : `rgba(184, 146, 78, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1.8;
        for (let i = 0; i < teeth; i++) {
          const ang = rot + (i * Math.PI * 2) / teeth;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (rad - 8), Math.sin(ang) * (rad - 8));
          ctx.lineTo(Math.cos(ang) * (rad + 8), Math.sin(ang) * (rad + 8));
          ctx.stroke();
        }
      };
      drawGear(132, 16, jammed ? 0 : t * 0.45, 0.34);
      drawGear(202, 24, jammed ? 0 : -t * 0.28, 0.26);
      // 中央擒纵轴芯
      ctx.fillStyle = jammed ? 'rgba(143, 212, 222, 0.14)' : 'rgba(184, 146, 78, 0.1)';
      ctx.strokeStyle = jammed ? 'rgba(216, 244, 250, 0.72)' : 'rgba(242, 210, 139, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.activeBossId === 'boss_eye' && boss && boss.hp > 0) {
      // S4 日晷方尖碑锥形暗影带（真实掩体视觉化！）
      for (const lm of this.landmarks) {
        if (!lm.active) continue;
        const bx = lm.x - boss.x;
        const by = lm.y - boss.y;
        const ang = Math.atan2(by, bx);
        const len = 185;
        const halfSpread = 0.24;
        ctx.fillStyle = 'rgba(10, 8, 16, 0.48)';
        ctx.beginPath();
        ctx.moveTo(lm.x, lm.y);
        ctx.lineTo(lm.x + Math.cos(ang - halfSpread) * len, lm.y + Math.sin(ang - halfSpread) * len);
        ctx.lineTo(lm.x + Math.cos(ang + halfSpread) * len, lm.y + Math.sin(ang + halfSpread) * len);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(221, 208, 184, 0.2)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    } else if (this.activeBossId === 'boss_mother' && alignment >= 40) {
      // S9 高降临度八角星盘裂隙圈 + 四蚀锚引力连弧（贴合八角墙，绝不穿墙）
      const cx = Math.min(132, roomW * 0.165);
      const cy = Math.min(112, roomH * 0.205);
      const inset = 36;
      const ox = hw - cx - inset * 0.45;
      const oy = hh - cy - inset * 0.45;
      ctx.strokeStyle = `rgba(199, 125, 255, ${(0.28 + (alignment / 100) * 0.3).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(-ox, -hh + inset);
      ctx.lineTo(ox, -hh + inset);
      ctx.lineTo(hw - inset, -oy);
      ctx.lineTo(hw - inset, oy);
      ctx.lineTo(ox, hh - inset);
      ctx.lineTo(-ox, hh - inset);
      ctx.lineTo(-hw + inset, oy);
      ctx.lineTo(-hw + inset, -oy);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      // 四座蚀锚之间的淡青引力圆
      ctx.strokeStyle = 'rgba(143, 212, 222, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, hw * 0.56, hh * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 地面互动地标：调谐符阵 / 蚀锚
    for (const lm of this.landmarks) {
      if (lm.kind === 'sigil') {
        const ready = lm.cooldown <= 0;
        const prog = lm.charge / 0.8;
        ctx.fillStyle = ready ? 'rgba(155, 107, 201, 0.14)' : 'rgba(26, 21, 32, 0.35)';
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ready ? '#D8B4FE' : 'rgba(168, 158, 150, 0.35)';
        ctx.lineWidth = ready ? 2.2 : 1.2;
        ctx.stroke();
        if (prog > 0) {
          ctx.strokeStyle = '#F2D28B';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(lm.x, lm.y, 38, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
          ctx.stroke();
        }
        // 中央星芒音纹
        ctx.strokeStyle = ready ? '#F2D28B' : 'rgba(168, 158, 150, 0.3)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(lm.x - 10, lm.y);
        ctx.lineTo(lm.x + 10, lm.y);
        ctx.moveTo(lm.x, lm.y - 10);
        ctx.lineTo(lm.x, lm.y + 10);
        ctx.stroke();
      } else if (lm.kind === 'anchor') {
        const ready = lm.active && lm.cooldown <= 0;
        ctx.fillStyle = ready ? 'rgba(143, 212, 222, 0.14)' : 'rgba(26, 21, 32, 0.3)';
        ctx.beginPath();
        ctx.arc(lm.x, lm.y, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ready ? '#8FD4DE' : 'rgba(168, 158, 150, 0.28)';
        ctx.lineWidth = ready ? 2.2 : 1.2;
        ctx.stroke();
        // 碎裂星盘内菱
        ctx.beginPath();
        ctx.moveTo(lm.x, lm.y - 16);
        ctx.lineTo(lm.x + 12, lm.y);
        ctx.lineTo(lm.x, lm.y + 16);
        ctx.lineTo(lm.x - 12, lm.y);
        ctx.closePath();
        ctx.stroke();
      }
    }

    // 反制冲击波
    for (const w of this.waves) {
      const a = Math.max(0, w.life / w.maxLife);
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = a * 0.85;
      ctx.lineWidth = 4 * a + 1.2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /** 渲染立体地标实体层（钟架/火盆/魂瓮/方尖碑/纺锤）与反制连线 + Boss 八目共鸣体星盘 */
  public renderProps(ctx: CanvasRenderingContext2D, boss: EnemyInstance | null): void {
    if (!this.activeBossId) return;
    const t = this.animTime;
    ctx.save();

    for (const lm of this.landmarks) {
      if (lm.kind === 'sigil' || lm.kind === 'anchor') continue;
      const x = lm.x;
      const y = lm.y;

      // 接地接触影
      ctx.fillStyle = 'rgba(10, 8, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(x, y + 12, 19, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (lm.kind === 'bell') {
        const ready = lm.cooldown <= 0;
        const sway = lm.flash > 0 ? Math.sin(t * 48) * 5 : Math.sin(t * 1.8 + lm.phase) * 1.5;
        // 铁架拱门
        ctx.strokeStyle = '#1A151B';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x - 16, y + 12);
        ctx.lineTo(x - 14, y - 22);
        ctx.lineTo(x + 14, y - 22);
        ctx.lineTo(x + 16, y + 12);
        ctx.stroke();
        ctx.strokeStyle = ready ? '#B8924E' : '#58504A';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        // 悬吊青铜小钟
        ctx.fillStyle = lm.flash > 0 ? '#FFF0C2' : ready ? '#D9B15F' : '#6D655E';
        ctx.strokeStyle = '#1A151B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + sway - 6, y - 16);
        ctx.quadraticCurveTo(x + sway - 10, y - 2, x + sway - 13, y + 4);
        ctx.lineTo(x + sway + 13, y + 4);
        ctx.quadraticCurveTo(x + sway + 10, y - 2, x + sway + 6, y - 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (lm.kind === 'brazier') {
        ctx.fillStyle = '#1A151B';
        ctx.fillRect(x - 13, y - 2, 26, 15);
        ctx.fillStyle = '#4B4448';
        ctx.fillRect(x - 11, y, 22, 11);
        ctx.fillStyle = lm.active ? '#E0863B' : '#3A3A44';
        ctx.beginPath();
        ctx.ellipse(x, y - 2, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (lm.active) {
          const fl = 12 + Math.sin(t * 10 + lm.phase) * 3;
          ctx.fillStyle = '#D96432';
          ctx.beginPath();
          ctx.moveTo(x - 7, y - 3);
          ctx.quadraticCurveTo(x, y - fl - 8, x + 7, y - 3);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#FFF3D1';
          ctx.beginPath();
          ctx.arc(x, y - 8, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (lm.kind === 'urn' && lm.active) {
        // 放大 1.3× 雕石魂瓮 + 暗金基座
        ctx.fillStyle = '#241B28';
        ctx.fillRect(x - 16, y + 6, 32, 8);
        ctx.fillStyle = lm.flash > 0 ? '#FFF6DE' : '#4A3142';
        ctx.strokeStyle = '#D94E45';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y - 6, 15, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1A151B';
        ctx.fillRect(x - 8, y - 26, 16, 6);
        ctx.fillStyle = '#B8924E';
        ctx.fillRect(x - 10, y - 28, 20, 3);
        ctx.fillStyle = '#C77DFF';
        ctx.beginPath();
        ctx.arc(x, y - 7, 5.5 + Math.sin(t * 6 + lm.phase) * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5E6FF';
        ctx.beginPath();
        ctx.arc(x - 1.5, y - 8.5, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (lm.kind === 'obelisk' && lm.active) {
        ctx.fillStyle = '#1A151B';
        ctx.beginPath();
        ctx.moveTo(x, y - 38);
        ctx.lineTo(x + 14, y - 10);
        ctx.lineTo(x + 15, y + 12);
        ctx.lineTo(x - 15, y + 12);
        ctx.lineTo(x - 14, y - 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#3C3648';
        ctx.beginPath();
        ctx.moveTo(x, y - 35);
        ctx.lineTo(x + 11, y - 9);
        ctx.lineTo(x + 12, y + 10);
        ctx.lineTo(x - 12, y + 10);
        ctx.lineTo(x - 11, y - 9);
        ctx.closePath();
        ctx.fill();
        // 中央发光日晷缝隙
        ctx.fillStyle = '#F2D28B';
        ctx.fillRect(x - 1.5, y - 24, 3, 22);
      } else if (lm.kind === 'spindle' && lm.active) {
        ctx.fillStyle = lm.flash > 0 ? '#FFF6DE' : '#96743E';
        ctx.strokeStyle = '#1A151B';
        ctx.lineWidth = 1.6;
        ctx.fillRect(x - 10, y - 20, 20, 32);
        ctx.strokeRect(x - 10, y - 20, 20, 32);
        ctx.fillStyle = '#9E2B33';
        ctx.fillRect(x - 8, y - 12, 16, 16);
        ctx.fillStyle = '#F2D28B';
        ctx.fillRect(x - 13, y - 22, 26, 4);
        ctx.fillRect(x - 13, y + 10, 26, 4);
      }
    }

    // 反制连线
    for (const b of this.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a * 0.9;
      ctx.lineWidth = b.width * a + 1;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // S8 八目共鸣体程序化星盘谐波升级（连接 3 枚调谐符阵，引导玩家踩圈反伤）
    if (this.activeBossId === 'boss_chorus' && boss && boss.hp > 0) {
      const cx = boss.x;
      const cy = boss.y - 26;
      for (const lm of this.landmarks) {
        if (lm.kind !== 'sigil' || lm.cooldown > 0) continue;
        const charging = lm.charge > 0;
        ctx.strokeStyle = charging ? 'rgba(242, 210, 139, 0.56)' : 'rgba(199, 125, 255, 0.16)';
        ctx.lineWidth = charging ? 2.4 : 1.1;
        ctx.setLineDash(charging ? [] : [8, 10]);
        ctx.beginPath();
        ctx.moveTo(lm.x, lm.y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = 'rgba(242, 210, 139, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, t * 0.7, t * 0.7 + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(199, 125, 255, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, 62, -t * 0.55, -t * 0.55 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // 8 道向心谐波连接丝线 + 节点眼芒
      for (let i = 0; i < 8; i++) {
        const ang = t * 0.65 + (i * Math.PI * 2) / 8;
        const ex = cx + Math.cos(ang) * 52;
        const ey = cy + Math.sin(ang) * 52;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(242, 210, 139, 0.32)' : 'rgba(199, 125, 255, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.fillStyle = '#FFF0C2';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

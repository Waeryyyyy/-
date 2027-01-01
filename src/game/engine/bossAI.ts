import type { BossEchoId, EnemyId, EnemyInstance, RoomData, TelegraphHazard, TidePhase } from '../types';
import type { SeededRng } from '../utils/seededRng';

export interface BossAIHazardInput {
  kind: TelegraphHazard['kind'];
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  damage: number;
  timer: number;
  maxTimer: number;
  triggered: boolean;
}

export interface BossAIContext {
  dt: number;
  nowSecSim: number;
  elapsedSeconds: number;
  room: RoomData;
  halfW: number;
  halfH: number;
  playerX: number;
  playerY: number;
  playerRadius: number;
  playerInvulnTimer: number;
  bossEchoes: BossEchoId[];
  tidePhase: TidePhase;
  alignment: number;
  enemiesCount: number;
  combatRng: SeededRng;
  spawnHazard: (kind: TelegraphHazard['kind'], x: number, y: number, radius: number, damage: number, duration: number) => void;
  pushHazard: (hazard: BossAIHazardInput) => void;
  spawnRoomEnemyAt: (
    configId: EnemyId,
    x: number,
    y: number,
    hpScale: number,
    isElite: boolean,
    room: RoomData
  ) => EnemyInstance | null;
  spawnEnemyProjectile: (
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    kind: 'bone' | 'orb' | 'scythe' | 'frost' | 'silk' | 'acoustic' | 'stardust',
    radius: number
  ) => void;
  castPrismRay: (x: number, y: number, angle: number, maxDist: number, room: RoomData) => { x: number; y: number };
  damagePlayer: (amount: number, srcX: number, srcY: number) => void;
  applyPlayerTideSlow: (duration: number) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  sayCat: (text: string) => void;
  playBossBreak: () => void;
  playNova: () => void;
  playShootEnemy: () => void;
  playLaserBeam: (charging: boolean) => void;
  playTideWave: () => void;
  /** V1.6 第 10 层雷狱穹顶竞技场联动回调 */
  valgoth?: {
    onBossJavelinLine: (x1: number, y1: number, x2: number, y2: number) => void;
    onBossStrikeAt: (x: number, y: number, radius: number) => void;
    spawnBipolarOrbs: (baseAngle: number) => void;
    startGridStorm: (damage: number) => void;
    startTempest: (activeSec: number, dmgPerTick: number) => void;
    resetCycleCounter: () => void;
    hasActiveTempest: () => boolean;
    hasActiveBipolarOrbs: () => boolean;
    getNearestIdlePylon: () => { x: number; y: number } | null;
  };
}

export interface AIMoveResult {
  moveX: number;
  moveY: number;
}

/**
 * V1.5 P0-3 抽离的九大 Boss 独立招式状态机
 * 包含 boss_sweep / boss_windmill / boss_wave / 跨层回响 / 双古神对撞护膜，零循环依赖。
 */
export function updateBossAI(
  e: EnemyInstance,
  state: NonNullable<EnemyInstance['aiState']>,
  dx: number,
  dy: number,
  nx: number,
  ny: number,
  effSpeed: number,
  ctx: BossAIContext
): AIMoveResult {
  let moveX = 0;
  let moveY = 0;
  const { dt, room, halfW, halfH, nowSecSim } = ctx;
  const hasBellEcho = ctx.bossEchoes.includes('bell_echo');
  const hasFrostEcho = ctx.bossEchoes.includes('warden_frost');
  const hpRatio = e.hp / Math.max(1, e.maxHp);
  const inP2 = hpRatio < 0.55;

  if (state === 'chase') {
    moveX = nx * effSpeed;
    moveY = ny * effSpeed;
    e.facing = dx >= 0 ? 1 : -1;
    e.shieldAngle = Math.atan2(dy, dx);

    if ((e.aiCooldown ?? 0) <= 0) {
      const pCount = inP2 ? 4 : 3;
      const pattern = (e.bossPatternIdx ?? 0) % pCount;
      e.bossPatternIdx = (e.bossPatternIdx ?? 0) + 1;
      e.aimDirX = nx;
      e.aimDirY = ny;

      if (e.configId === 'boss_bell') {
        // S1 司钟修道士·莫尔斯：破钟声波环 + 8向蜡泪与熔蜡池 + 召唤史莱姆
        if (pattern === 0) {
          ctx.spawnHazard('shock_ring', e.x, e.y, inP2 ? 132 : 118, e.damage * 0.85, 0.72);
          if (inP2) ctx.spawnHazard('wax_pool', ctx.playerX, ctx.playerY, 58, e.damage * 0.48, 4.5);
          e.aiState = 'recover';
          e.aiTimer = 0.65;
          e.aiCooldown = 2.9;
          ctx.playBossBreak();
          ctx.spawnFloatingText(e.x, e.y - 36, '当——! 裂钟震荡', '#ffe066', 1.15);
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.55;
          e.aiCooldown = 3.0;
        } else if (pattern === 2) {
          ctx.spawnHazard('wax_pool', ctx.playerX + 24, ctx.playerY - 16, 56, e.damage * 0.45, 4.2);
          if (ctx.enemiesCount < 6) {
            ctx.spawnRoomEnemyAt('slime', e.x - 42, e.y + 18, 1.0, false, room);
            ctx.spawnRoomEnemyAt('slime', e.x + 42, e.y + 18, 1.0, false, room);
          }
          e.aiCooldown = inP2 ? 2.5 : 3.1;
        } else {
          // P2 专属：三连渐扩丧钟环 + 追点熔蜡
          ctx.spawnHazard('shock_ring', e.x, e.y, 110, e.damage * 0.85, 0.65);
          ctx.spawnHazard('shock_ring', e.x, e.y, 178, e.damage * 0.85, 1.05);
          ctx.spawnHazard('wax_pool', ctx.playerX, ctx.playerY, 60, e.damage * 0.5, 4.5);
          ctx.playBossBreak();
          ctx.spawnFloatingText(e.x, e.y - 38, '丧钟三连!', '#ffe066', 1.18);
          e.aiState = 'recover';
          e.aiTimer = 0.72;
          e.aiCooldown = 2.55;
        }
      } else if (e.configId === 'boss_warden') {
        // S2 寒霜圣骸领主·维克托：冰盾重冲（可诱撞柱）+ 冰霜十字弹 + 霜爆/十字冰轨
        if (pattern === 0) {
          e.aiState = 'windup';
          e.aiTimer = 0.68;
          e.aiCooldown = 3.3;
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.52;
          e.aiCooldown = 2.9;
        } else if (pattern === 2) {
          ctx.spawnHazard('doom_blast', ctx.playerX, ctx.playerY, 62, e.damage * 0.88, 0.95);
          if (inP2) {
            ctx.pushHazard({
              kind: 'boss_rail_line',
              x: -halfW + 16,
              y: ctx.playerY,
              x2: halfW - 16,
              y2: ctx.playerY,
              radius: 16,
              damage: e.damage * 0.85,
              timer: 0.85,
              maxTimer: 0.85,
              triggered: false
            });
          }
          if (hasBellEcho) {
            ctx.spawnHazard('shock_ring', e.x, e.y, 108, e.damage * 0.72, 0.68);
            ctx.spawnFloatingText(e.x, e.y - 36, '裂钟回响!', '#ffe066', 1.1);
          }
          if (inP2 && ctx.enemiesCount < 6) {
            ctx.spawnRoomEnemyAt('skeleton', e.x - 48, e.y + 18, 1.0, false, room);
          }
          e.aiCooldown = inP2 ? 2.35 : 2.9;
        } else {
          // P2 专属：双十字冰轨锁阵 + 紧接冲锋（可诱撞火盆！）
          ctx.pushHazard({ kind: 'boss_rail_line', x: -halfW + 16, y: ctx.playerY, x2: halfW - 16, y2: ctx.playerY, radius: 16, damage: e.damage * 0.88, timer: 0.85, maxTimer: 0.85, triggered: false });
          ctx.pushHazard({ kind: 'boss_rail_line', x: ctx.playerX, y: -halfH + 16, x2: ctx.playerX, y2: halfH - 16, radius: 16, damage: e.damage * 0.88, timer: 0.85, maxTimer: 0.85, triggered: false });
          ctx.spawnFloatingText(e.x, e.y - 40, '十字冰刑 · 引撞火盆!', '#8FD4DE', 1.16);
          e.aiState = 'windup';
          e.aiTimer = 0.75;
          e.aiCooldown = 2.65;
        }
      } else if (e.configId === 'boss_reaper') {
        // S3 深渊死神·卡尔萨斯：镰刀弹幕 + 厄运连爆 + 跨层双回响 + 死镰十字射线
        if (pattern === 0) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.58;
          e.aiCooldown = 3.0;
        } else if (pattern === 1) {
          for (let k = 0; k < 3; k++) {
            const ox = (ctx.combatRng.next() - 0.5) * 95;
            const oy = (ctx.combatRng.next() - 0.5) * 95;
            ctx.spawnHazard('doom_blast', ctx.playerX + ox, ctx.playerY + oy, 56, e.damage * 0.9, 0.95 + k * 0.24);
          }
          if (hpRatio < 0.66 && hasBellEcho) {
            ctx.spawnHazard('shock_ring', e.x, e.y, 125, e.damage * 0.8, 0.75);
            ctx.spawnFloatingText(e.x, e.y - 42, '唤醒 · 司钟回响!', '#ffe066', 1.15);
          }
          e.aiCooldown = 2.9;
          ctx.sayCat('喵!快躲紫圈!');
        } else if (pattern === 2) {
          if (ctx.enemiesCount < 7) {
            ctx.spawnRoomEnemyAt('skeleton', e.x + 55, e.y, 1.0, false, room);
          }
          if (hpRatio < 0.35 && hasFrostEcho) {
            for (let s = 0; s < 8; s++) {
              ctx.spawnEnemyProjectile(e.x, e.y, (s * Math.PI) / 4, 210, e.damage * 0.75, 'frost', 7.5);
            }
            ctx.spawnFloatingText(e.x, e.y - 42, '唤醒 · 圣骸寒印!', '#7bf5ff', 1.15);
          }
          if (inP2) {
            const ang = Math.atan2(dy, dx);
            ctx.pushHazard({
              kind: 'boss_rail_line',
              x: e.x,
              y: e.y,
              x2: e.x + Math.cos(ang) * 520,
              y2: e.y + Math.sin(ang) * 520,
              radius: 18,
              damage: e.damage * 0.9,
              timer: 0.85,
              maxTimer: 0.85,
              triggered: false
            });
          }
          e.aiState = 'windup';
          e.aiTimer = 0.62;
          e.aiCooldown = inP2 ? 2.45 : 3.1;
        } else {
          // P2 专属：十字死镰封锁线 + 四环厄运爆
          const a0 = Math.atan2(dy, dx);
          for (let k = 0; k < 4; k++) {
            const a = a0 + (k * Math.PI) / 2;
            ctx.pushHazard({ kind: 'boss_rail_line', x: e.x, y: e.y, x2: e.x + Math.cos(a) * 560, y2: e.y + Math.sin(a) * 560, radius: 17, damage: e.damage * 0.88, timer: 0.88, maxTimer: 0.88, triggered: false });
          }
          ctx.spawnHazard('doom_blast', ctx.playerX, ctx.playerY, 64, e.damage * 0.9, 1.0);
          ctx.spawnFloatingText(e.x, e.y - 42, '四界死镰!', '#dc8cff', 1.18);
          e.aiState = 'recover';
          e.aiTimer = 0.8;
          e.aiCooldown = 2.5;
        }
      } else if (e.configId === 'boss_eye') {
        // S4 尤格之瞳·裂隙投影：扫射硫磺激光 + 反向星海 + 双束交汇凝视
        if (pattern === 0) {
          e.aiState = 'boss_sweep';
          e.aiTimer = 1.65;
          e.prismAimAngle = Math.atan2(dy, dx) - 0.85;
          e.bossSweepDir = e.uid % 2 === 0 ? 1 : -1;
          e.aiCooldown = 3.4;
          ctx.playLaserBeam(true);
          ctx.spawnFloatingText(e.x, e.y - 42, '👁 硫磺凝视扫射!', '#ff6b81', 1.15);
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.52;
          e.aiCooldown = 2.7;
        } else if (pattern === 2) {
          const a0 = Math.atan2(dy, dx);
          for (const off of [-0.32, 0.32]) {
            ctx.pushHazard({
              kind: 'boss_rail_line',
              x: e.x,
              y: e.y,
              x2: e.x + Math.cos(a0 + off) * 580,
              y2: e.y + Math.sin(a0 + off) * 580,
              radius: 18,
              damage: e.damage * 0.88,
              timer: 0.85,
              maxTimer: 0.85,
              triggered: false
            });
          }
          e.aiState = 'recover';
          e.aiTimer = 0.85;
          e.aiCooldown = inP2 ? 2.3 : 2.9;
        } else {
          // P2 专属：三束剪刀硫磺射线 + 反相星海（迫使躲进方尖碑暗影！）
          const a0 = Math.atan2(dy, dx);
          for (const off of [-0.42, 0, 0.42]) {
            ctx.pushHazard({ kind: 'boss_rail_line', x: e.x, y: e.y, x2: e.x + Math.cos(a0 + off) * 640, y2: e.y + Math.sin(a0 + off) * 640, radius: 18, damage: e.damage * 0.92, timer: 0.92, maxTimer: 0.92, triggered: false });
          }
          for (let s = 0; s < 10; s++) {
            ctx.spawnEnemyProjectile(e.x, e.y, a0 + (s * Math.PI * 2) / 10, 198, e.damage * 0.72, 'stardust', 7.2);
          }
          ctx.spawnFloatingText(e.x, e.y - 46, '三瞳裁决 · 快入碑影!', '#ff4769', 1.2);
          e.aiState = 'recover';
          e.aiTimer = 0.9;
          e.aiCooldown = 2.5;
        }
      } else if (e.configId === 'boss_sirena') {
        // S5 溺潮歌姬·塞壬娜：带双安全缺口的横向推进潮墙 + 歌咏星环 + 溺潮漩涡
        if (pattern === 0) {
          e.aiState = 'boss_wave';
          e.aiTimer = 2.4;
          e.bossWaveDir = ctx.playerX >= 0 ? 1 : -1;
          e.bossWaveX = e.bossWaveDir > 0 ? -halfW + 18 : halfW - 18;
          e.bossWaveGap1 = -halfH * 0.45 + (ctx.combatRng.next() - 0.5) * 60;
          e.bossWaveGap2 = halfH * 0.45 + (ctx.combatRng.next() - 0.5) * 60;
          e.aiCooldown = 3.6;
          ctx.playTideWave();
          ctx.spawnFloatingText(e.x, e.y - 42, '🌊 溺潮水墙! ↗穿缺口', '#5ee0ff', 1.15);
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.52;
          e.aiCooldown = 2.8;
        } else if (pattern === 2) {
          ctx.spawnHazard('doom_blast', ctx.playerX, ctx.playerY, 64, e.damage * 0.85, 0.92);
          ctx.spawnHazard('shock_ring', e.x, e.y, 132, e.damage * 0.72, 0.65);
          e.aiState = 'recover';
          e.aiTimer = 0.75;
          e.aiCooldown = inP2 ? 2.25 : 2.7;
        } else {
          // P2 专属：反向涌潮 + 漩涡追击
          e.aiState = 'boss_wave';
          e.aiTimer = 2.2;
          e.bossWaveDir = ctx.playerX >= 0 ? -1 : 1;
          e.bossWaveX = e.bossWaveDir > 0 ? -halfW + 18 : halfW - 18;
          e.bossWaveGap1 = -halfH * 0.3 + (ctx.combatRng.next() - 0.5) * 45;
          e.bossWaveGap2 = halfH * 0.3 + (ctx.combatRng.next() - 0.5) * 45;
          ctx.spawnHazard('doom_blast', ctx.playerX, ctx.playerY, 60, e.damage * 0.85, 1.0);
          ctx.playTideWave();
          ctx.spawnFloatingText(e.x, e.y - 44, '逆潮狂歌!', '#f038ff', 1.2);
          e.aiCooldown = 2.85;
        }
      } else if (e.configId === 'boss_mara') {
        // S6 噬梦织茧主·玛拉：产下 2 枚琥珀虫卵 + 茧丝十字封锁线 + 毒潭翼斩
        if (pattern === 0) {
          if (ctx.enemiesCount < 10) {
            for (const sx of [-54, 54]) {
              const egg = ctx.spawnRoomEnemyAt('slime', e.x + sx, e.y + 24, 0.35, false, room);
              if (egg) {
                egg.isEgg = true;
                egg.eggTimer = 3.6;
                egg.speed = 0;
                egg.radius = 13;
              }
            }
            ctx.spawnFloatingText(e.x, e.y - 42, '🥚 织茧产卵! 先清卵!', '#ffbe55', 1.15);
          }
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.52;
          e.aiCooldown = 3.1;
        } else if (pattern === 1) {
          ctx.pushHazard({
            kind: 'boss_rail_line',
            x: -halfW + 16,
            y: ctx.playerY,
            x2: halfW - 16,
            y2: ctx.playerY,
            radius: 16,
            damage: e.damage * 0.85,
            timer: 0.85,
            maxTimer: 0.85,
            triggered: false
          });
          ctx.pushHazard({
            kind: 'boss_rail_line',
            x: ctx.playerX,
            y: -halfH + 16,
            x2: ctx.playerX,
            y2: halfH - 16,
            radius: 16,
            damage: e.damage * 0.85,
            timer: 0.85,
            maxTimer: 0.85,
            triggered: false
          });
          e.aiState = 'recover';
          e.aiTimer = 0.9;
          e.aiCooldown = 3.0;
        } else if (pattern === 2) {
          e.aiState = 'windup';
          e.aiTimer = 0.58;
          e.aiCooldown = inP2 ? 2.25 : 2.8;
        } else {
          // P2 专属：毒茧连爆 + 扇形茧针齐射
          const a0 = Math.atan2(dy, dx);
          for (let k = -2; k <= 2; k++) {
            ctx.spawnEnemyProjectile(e.x, e.y, a0 + k * 0.18, 228, e.damage * 0.78, 'silk', 7.2);
          }
          for (let p = 0; p < 3; p++) {
            const ang = a0 + (p * Math.PI * 2) / 3;
            ctx.spawnHazard('poison_pool', ctx.playerX + Math.cos(ang) * 46, ctx.playerY + Math.sin(ang) * 46, 62, e.damage * 0.55, 4.4);
          }
          ctx.spawnFloatingText(e.x, e.y - 42, '蚀梦丝雨!', '#ff2e63', 1.18);
          e.aiState = 'recover';
          e.aiTimer = 0.78;
          e.aiCooldown = 2.4;
        }
      } else if (e.configId === 'boss_august') {
        // S7 逆星观测者·奥古斯特：精密星轨棋盘网格 + 扇形电弧齐射 + 磁轨冲刺
        if (pattern === 0) {
          const cols = inP2 ? [-160, 0, 160] : [-120, 120];
          const rows = inP2 ? [-110, 110] : [0];
          for (const cx of cols) {
            ctx.pushHazard({
              kind: 'boss_rail_line',
              x: cx,
              y: -halfH + 16,
              x2: cx,
              y2: halfH - 16,
              radius: 16,
              damage: e.damage * 0.86,
              timer: 0.9,
              maxTimer: 0.9,
              triggered: false
            });
          }
          for (const ry of rows) {
            ctx.pushHazard({
              kind: 'boss_rail_line',
              x: -halfW + 16,
              y: ry,
              x2: halfW - 16,
              y2: ry,
              radius: 16,
              damage: e.damage * 0.86,
              timer: 0.9,
              maxTimer: 0.9,
              triggered: false
            });
          }
          ctx.spawnFloatingText(e.x, e.y - 42, '🔭 星轨坐标网格!', '#7bf5ff', 1.15);
          e.aiState = 'recover';
          e.aiTimer = 0.95;
          e.aiCooldown = 3.2;
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.5;
          e.aiCooldown = 2.7;
        } else if (pattern === 2) {
          e.aiState = 'windup';
          e.aiTimer = 0.56;
          e.aiCooldown = inP2 ? 2.25 : 2.8;
        } else {
          // P2 专属：双拍棋盘闪击 + 中心诱撞提示
          for (const off of [-140, 0, 140]) {
            ctx.pushHazard({ kind: 'boss_rail_line', x: -halfW + 16, y: off, x2: halfW - 16, y2: off, radius: 16, damage: e.damage * 0.88, timer: 0.9, maxTimer: 0.9, triggered: false });
          }
          for (const off of [-180, 180]) {
            ctx.pushHazard({ kind: 'boss_rail_line', x: off, y: -halfH + 16, x2: off, y2: halfH - 16, radius: 16, damage: e.damage * 0.88, timer: 1.05, maxTimer: 1.05, triggered: false });
          }
          ctx.spawnFloatingText(e.x, e.y - 42, '星律锁盘!', '#7bf5ff', 1.18);
          e.aiState = 'recover';
          e.aiTimer = 0.88;
          e.aiCooldown = 2.55;
        }
      } else if (e.configId === 'boss_chorus') {
        // S8 八目共鸣体·星海合唱：四臂旋转风车射线 + 双环错位星海 + 四向厄运圈
        if (pattern === 0) {
          e.aiState = 'boss_windmill';
          e.aiTimer = 2.2;
          e.prismAimAngle = 0;
          e.bossSweepDir = e.uid % 2 === 0 ? 1 : -1;
          e.aiCooldown = 3.6;
          ctx.playLaserBeam(true);
          ctx.spawnFloatingText(e.x, e.y - 42, '✦ 八目风车射线!', '#dc8cff', 1.15);
        } else if (pattern === 1) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.52;
          e.aiCooldown = 2.8;
        } else if (pattern === 2) {
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + nowSecSim;
            ctx.spawnHazard('doom_blast', ctx.playerX + Math.cos(a) * 52, ctx.playerY + Math.sin(a) * 52, 56, e.damage * 0.88, 0.95 + k * 0.16);
          }
          e.aiState = 'recover';
          e.aiTimer = 0.95;
          e.aiCooldown = inP2 ? 2.3 : 2.9;
        } else {
          // P2 专属：逆转风车加速 + 音刃环
          e.aiState = 'boss_windmill';
          e.aiTimer = 2.4;
          e.prismAimAngle = Math.PI * 0.25;
          e.bossSweepDir = -(e.bossSweepDir ?? 1);
          for (let s = 0; s < 10; s++) {
            ctx.spawnEnemyProjectile(e.x, e.y, (s * Math.PI * 2) / 10, 186, e.damage * 0.72, 'acoustic', 7.4);
          }
          ctx.playLaserBeam(true);
          ctx.spawnFloatingText(e.x, e.y - 44, '逆转和声 · 踩符阵逆流!', '#f038ff', 1.2);
          e.aiCooldown = 2.9;
        }
      } else if (e.configId === 'boss_valgoth') {
        // V1.6 S10 裂穹盲主·瓦尔戈斯：P1(100~68%) / P2(68~35%) / P3(35~0%) 九招三阶段状态机
        const valgothTier = hpRatio > 0.68 ? 1 : hpRatio > 0.35 ? 2 : 3;
        // 每 3 招大循环重置一次逆流反制上限（最多 2 根避雷柱反制）
        if (pattern === 0) ctx.valgoth?.resetCycleCounter();
        const firePaleJavelin = () => {
          const ang = Math.atan2(dy, dx);
          const tx = e.x + Math.cos(ang) * 760;
          const ty = e.y + Math.sin(ang) * 760;
          ctx.pushHazard({
            kind: 'boss_rail_line',
            x: e.x,
            y: e.y,
            x2: tx,
            y2: ty,
            radius: 18,
            damage: e.damage * 0.92,
            timer: 0.9,
            maxTimer: 0.9,
            triggered: false
          });
          ctx.playLaserBeam(true);
          ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 苍白掷戟！引向避雷柱！', '#9cf6ff', 1.18);
          e.aiState = 'recover';
          e.aiTimer = 1.15;
          e.aiCooldown = 2.5;
        };

        if (valgothTier === 1) {
          if (pattern === 0) {
            firePaleJavelin();
          } else if (pattern === 1) {
            // 落雷九宫：5 枚 R=68 落雷圈（0.95s 预警），1 枚偏置靠近 idle 避雷柱供引导反制（爆炸瞬间判定导雷）
            const idlePylon = ctx.valgoth?.getNearestIdlePylon();
            if (idlePylon) {
              ctx.spawnHazard('doom_blast', idlePylon.x + 18, idlePylon.y - 12, 68, e.damage * 0.82, 0.95);
            }
            for (let k = 0; k < 4; k++) {
              const a = (k * Math.PI) / 2 + nowSecSim * 0.7;
              const sx = Math.max(-halfW + 76, Math.min(halfW - 76, ctx.playerX + Math.cos(a) * 148));
              const sy = Math.max(-halfH + 76, Math.min(halfH - 76, ctx.playerY + Math.sin(a) * 148));
              ctx.spawnHazard('doom_blast', sx, sy, 68, e.damage * 0.82, 0.95);
            }
            ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 落雷九宫！', '#9cf6ff', 1.15);
            e.aiState = 'recover';
            e.aiTimer = 1.2;
            e.aiCooldown = 2.6;
          } else {
            // 雷翼横扫
            e.aiState = 'windup';
            e.aiTimer = 0.9;
            e.aiCooldown = 2.7;
            ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 雷翼横扫！', '#ffe066', 1.15);
          }
        } else if (valgothTier === 2) {
          if (pattern === 0 && ctx.valgoth && !ctx.valgoth.hasActiveBipolarOrbs()) {
            ctx.valgoth.spawnBipolarOrbs(nowSecSim);
            ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 雷极双子球！击破断链！', '#7bf5ff', 1.22);
            e.aiState = 'recover';
            e.aiTimer = 1.1;
            e.aiCooldown = 2.8;
          } else if (pattern === 1 && ctx.valgoth) {
            ctx.valgoth.startGridStorm(Math.round(e.damage * 0.86));
            ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 十字雷网棋盘！', '#9cf6ff', 1.2);
            e.aiState = 'recover';
            e.aiTimer = 1.25;
            e.aiCooldown = 2.9;
          } else if (ctx.valgoth && !ctx.valgoth.hasActiveTempest()) {
            ctx.valgoth.startTempest(1.6, Math.max(10, Math.round(e.damage * 0.42)));
            ctx.spawnFloatingText(e.x, e.y - 50, '🌩 反噬引渡！进金铜庇护圈！', '#ffe066', 1.28);
            e.aiState = 'recover';
            e.aiTimer = 2.0;
            e.aiCooldown = 3.6;
          } else {
            firePaleJavelin();
          }
        } else {
          // P3（35%~0%）· 以神弑神 · 苍白黎明
          if (pattern === 0) {
            e.aiState = 'shoot_windup';
            e.aiTimer = 0.9;
            e.aiCooldown = 2.6;
            ctx.spawnFloatingText(e.x, e.y - 46, '⚡ 苍白弧刃三连斩！', '#fff0a8', 1.22);
          } else if (pattern === 1) {
            const idlePylon = ctx.valgoth?.getNearestIdlePylon();
            if (idlePylon) {
              ctx.spawnHazard('doom_blast', idlePylon.x + 14, idlePylon.y, 64, e.damage * 0.85, 0.95);
            }
            for (let wave = 0; wave < 3; wave++) {
              for (let k = 0; k < 3; k++) {
                const a = (k * Math.PI * 2) / 3 + wave * 0.85 + nowSecSim * 0.5;
                const sx = Math.max(-halfW + 72, Math.min(halfW - 72, ctx.playerX + Math.cos(a) * 142));
                const sy = Math.max(-halfH + 72, Math.min(halfH - 72, ctx.playerY + Math.sin(a) * 142));
                ctx.spawnHazard('doom_blast', sx, sy, 62, e.damage * 0.85, 0.95 + wave * 0.42);
              }
            }
            ctx.spawnFloatingText(e.x, e.y - 48, '👁 盲眼天罚风暴！', '#fff0a8', 1.24);
            e.aiState = 'recover';
            e.aiTimer = 1.45;
            e.aiCooldown = 2.9;
          } else if (ctx.valgoth && !ctx.valgoth.hasActiveTempest()) {
            ctx.valgoth.startTempest(1.8, Math.max(12, Math.round(e.damage * 0.46)));
            ctx.spawnFloatingText(e.x, e.y - 50, '☀ 终末雷狱 · 破晓审问！', '#fff0a8', 1.3);
            e.aiState = 'recover';
            e.aiTimer = 2.2;
            e.aiCooldown = 3.8;
          } else {
            firePaleJavelin();
          }
        }
      } else {
        // S9 沉眠母神·尤格本体：周期升起星骸护膜（可被盲主苍白雷柱震碎！）+ 双轴星轨 + 硫磺扫射 + 星海狂潮
        if (!e.wardActive && (e.bossPatternIdx ?? 0) % 3 === 1) {
          e.wardActive = true;
          ctx.spawnFloatingText(e.x, e.y - 48, '🌌 母神星骸护膜升起!', '#dc8cff', 1.2);
        }
        if (pattern === 0) {
          e.aiState = 'shoot_windup';
          e.aiTimer = 0.5;
          e.aiCooldown = 2.6;
        } else if (pattern === 1) {
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI * 2) / 3 + nowSecSim;
            ctx.spawnHazard('doom_blast', ctx.playerX + Math.cos(a) * 54, ctx.playerY + Math.sin(a) * 54, 58, e.damage * 0.9, 0.95 + k * 0.18);
          }
          const ang = Math.atan2(dy, dx);
          ctx.pushHazard({
            kind: 'boss_rail_line',
            x: e.x,
            y: e.y,
            x2: e.x + Math.cos(ang) * 620,
            y2: e.y + Math.sin(ang) * 620,
            radius: 20,
            damage: e.damage * 0.92,
            timer: 0.9,
            maxTimer: 0.9,
            triggered: false
          });
          e.aiState = 'recover';
          e.aiTimer = 0.9;
          e.aiCooldown = 2.9;
        } else if (pattern === 2) {
          e.aiState = 'boss_sweep';
          e.aiTimer = 1.75;
          e.prismAimAngle = Math.atan2(dy, dx) - 0.9;
          e.bossSweepDir = (e.bossPatternIdx ?? 0) % 2 === 0 ? 1 : -1;
          e.aiCooldown = inP2 ? 2.55 : 3.3;
          ctx.playLaserBeam(true);
        } else {
          // P2 专属：星骸护膜重凝 + 四重交叉裁决线 + 高密度母神星海
          e.wardActive = true;
          const a0 = Math.atan2(dy, dx);
          for (let k = 0; k < 4; k++) {
            const a = a0 + (k * Math.PI) / 2 + 0.39;
            ctx.pushHazard({ kind: 'boss_rail_line', x: e.x, y: e.y, x2: e.x + Math.cos(a) * 660, y2: e.y + Math.sin(a) * 660, radius: 19, damage: e.damage * 0.94, timer: 0.92, maxTimer: 0.92, triggered: false });
          }
          for (let s = 0; s < 14; s++) {
            ctx.spawnEnemyProjectile(e.x, e.y, a0 + (s * Math.PI * 2) / 14, 196, e.damage * 0.78, 'stardust', 7.8);
          }
          ctx.spawnFloatingText(e.x, e.y - 48, '母神重凝护膜 · 快踩蚀锚!', '#ff4769', 1.24);
          e.aiState = 'recover';
          e.aiTimer = 0.85;
          e.aiCooldown = 2.65;
        }
      }
    }
  } else if (state === 'boss_sweep') {
    // V1.4 Boss 硫磺激光扫射：前 0.65s 预警，后 1.0~1.1s 缓慢扫射 110°（被石柱遮挡截断）
    const curTimer = e.aiTimer ?? 0;
    if (curTimer <= 1.05 && curTimer + dt > 1.05) {
      ctx.playLaserBeam(false);
    }
    if (curTimer <= 1.05) {
      e.prismAimAngle = (e.prismAimAngle ?? 0) + (e.bossSweepDir ?? 1) * dt * 1.45;
      const endPt = ctx.castPrismRay(e.x, e.y, e.prismAimAngle, 780, room);
      if (ctx.playerInvulnTimer <= 0) {
        const ldx = endPt.x - e.x;
        const ldy = endPt.y - e.y;
        const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
        const t = Math.max(0, Math.min(1, ((ctx.playerX - e.x) * ldx + (ctx.playerY - e.y) * ldy) / lenSq));
        const px = e.x + ldx * t;
        const py = e.y + ldy * t;
        if (Math.hypot(ctx.playerX - px, ctx.playerY - py) < 16 + ctx.playerRadius * 0.45) {
          ctx.damagePlayer(Math.max(10, Math.round(e.damage * 0.88)), px, py);
        }
      }
    }
    if (curTimer <= 0) {
      e.aiState = 'recover';
      e.aiTimer = 1.05;
    }
  } else if (state === 'boss_windmill') {
    // V1.4 S8 八目共鸣体四臂风车旋转射线（前 0.65s 预警，后 1.55s 缓慢旋转，四象限留足走位空间）
    const curTimer = e.aiTimer ?? 0;
    if (curTimer <= 1.55 && curTimer + dt > 1.55) {
      ctx.playLaserBeam(false);
    }
    if (curTimer <= 1.55) {
      e.prismAimAngle = (e.prismAimAngle ?? 0) + (e.bossSweepDir ?? 1) * dt * 0.82;
      if (ctx.playerInvulnTimer <= 0) {
        for (let arm = 0; arm < 4; arm++) {
          const ang = (e.prismAimAngle ?? 0) + (arm * Math.PI) / 2;
          const endPt = ctx.castPrismRay(e.x, e.y, ang, 640, room);
          const ldx = endPt.x - e.x;
          const ldy = endPt.y - e.y;
          const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
          const t = Math.max(0, Math.min(1, ((ctx.playerX - e.x) * ldx + (ctx.playerY - e.y) * ldy) / lenSq));
          const px = e.x + ldx * t;
          const py = e.y + ldy * t;
          if (Math.hypot(ctx.playerX - px, ctx.playerY - py) < 14 + ctx.playerRadius * 0.4) {
            ctx.damagePlayer(Math.max(10, Math.round(e.damage * 0.82)), px, py);
            break;
          }
        }
      }
    }
    if (curTimer <= 0) {
      e.aiState = 'recover';
      e.aiTimer = 1.0;
    }
  } else if (state === 'boss_wave') {
    // V1.4 S5 溺潮歌姬双缺口推进潮墙（前 0.5s 预警，随后匀速推进）
    const curTimer = e.aiTimer ?? 0;
    if (curTimer <= 1.9) {
      const waveSpd = (room.width - 36) / 1.9;
      e.bossWaveX = (e.bossWaveX ?? -halfW) + (e.bossWaveDir ?? 1) * waveSpd * dt;
      if (Math.abs(ctx.playerX - (e.bossWaveX ?? 0)) < 18 + ctx.playerRadius * 0.5 && ctx.playerInvulnTimer <= 0) {
        const inGap1 = Math.abs(ctx.playerY - (e.bossWaveGap1 ?? -100)) < 54;
        const inGap2 = Math.abs(ctx.playerY - (e.bossWaveGap2 ?? 100)) < 54;
        if (!inGap1 && !inGap2) {
          ctx.damagePlayer(Math.max(10, Math.round(e.damage * 0.85)), e.bossWaveX, ctx.playerY);
          ctx.applyPlayerTideSlow(1.4);
        }
      }
    }
    if (curTimer <= 0) {
      e.aiState = 'recover';
      e.aiTimer = 0.95;
    }
  } else if (state === 'windup') {
    e.facing = (e.aimDirX ?? 1) >= 0 ? 1 : -1;
    e.shieldAngle = Math.atan2(e.aimDirY ?? 0, e.aimDirX ?? 1);
    if ((e.aiTimer ?? 0) <= 0) {
      e.aiState = 'dash';
      e.aiTimer = 0.48;
      ctx.playNova();
    }
  } else if (state === 'dash') {
    moveX = (e.aimDirX ?? nx) * effSpeed * 3.6;
    moveY = (e.aimDirY ?? ny) * effSpeed * 3.6;
    if ((e.aiTimer ?? 0) <= 0) {
      e.aiState = 'recover';
      e.aiTimer = e.configId === 'boss_valgoth' ? 1.35 : 0.85;
      ctx.spawnHazard('shock_ring', e.x, e.y, 82, e.damage * 0.72, 0.28);
      if (e.configId === 'boss_valgoth') {
        const backX = -(e.aimDirX ?? nx);
        const backY = -(e.aimDirY ?? ny);
        ctx.spawnHazard('doom_blast', e.x + backX * 72, e.y + backY * 72, 56, e.damage * 0.76, 0.85);
        ctx.spawnHazard('doom_blast', e.x + backX * 150, e.y + backY * 150, 56, e.damage * 0.76, 0.95);
      }
    }
  } else if (state === 'shoot_windup') {
    if ((e.aiTimer ?? 0) <= 0) {
      const baseAng = Math.atan2(dy, dx);
      if (e.configId === 'boss_eye') {
        for (let s = 0; s < 14; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 14;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 215, e.damage * 0.75, 'scythe', 7.5);
          ctx.spawnEnemyProjectile(e.x, e.y, ang + 0.22, 160, e.damage * 0.65, 'orb', 6.5);
        }
      } else if (e.configId === 'boss_sirena') {
        const choirCount = ctx.tidePhase === 'high' ? 14 : 10;
        const spiralSpin = (ctx.elapsedSeconds % 1.4) * 0.45;
        for (let s = 0; s < choirCount; s++) {
          const ang = baseAng + (s * Math.PI * 2) / choirCount + spiralSpin;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 195, e.damage * 0.72, 'frost', 7.2);
        }
        for (let k = -2; k <= 2; k++) {
          ctx.spawnEnemyProjectile(e.x, e.y, baseAng + k * 0.22, 230, e.damage * 0.76, 'orb', 6.8);
        }
        ctx.spawnHazard('shock_ring', e.x, e.y, 128, e.damage * 0.7, 0.55);
      } else if (e.configId === 'boss_mara') {
        const wingSpin = (ctx.elapsedSeconds % 1.8) * 0.6;
        for (let s = 0; s < 12; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 12 + wingSpin;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 188, e.damage * 0.74, 'orb', 7.2);
        }
        ctx.spawnHazard('poison_pool', ctx.playerX + 28, ctx.playerY - 18, 66, e.damage * 0.52, 4.2);
        ctx.spawnHazard('poison_pool', ctx.playerX - 28, ctx.playerY + 22, 66, e.damage * 0.52, 4.2);
        ctx.spawnHazard('shock_ring', e.x, e.y, 134, e.damage * 0.72, 0.55);
      } else if (e.configId === 'boss_august') {
        // 逆星观测者：十字精密星轨 + 扇形电弧齐射
        for (let s = 0; s < 12; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 12;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 224, e.damage * 0.76, 'orb', 7.4);
        }
        for (let k = -2; k <= 2; k++) {
          ctx.spawnEnemyProjectile(e.x, e.y, baseAng + k * 0.14, 260, e.damage * 0.78, 'scythe', 7.0);
        }
        ctx.spawnHazard('shock_ring', e.x, e.y, 146, e.damage * 0.74, 0.52);
      } else if (e.configId === 'boss_chorus') {
        // 八目共鸣体：双环错位星海弹幕 + 震荡音波
        const spin = (ctx.elapsedSeconds % 2.4) * 0.7;
        for (let s = 0; s < 16; s++) {
          const ang = (s * Math.PI * 2) / 16 + spin;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, s % 2 === 0 ? 210 : 172, e.damage * 0.75, 'orb', 7.5);
        }
        ctx.spawnHazard('shock_ring', e.x, e.y, 162, e.damage * 0.76, 0.55);
      } else if (e.configId === 'boss_mother') {
        // 沉眠母神本体：降临度反转（>=50% 半醒狂潮 16 弹密集，低降临深眠 10 弹舒缓）
        const highAlign = ctx.alignment >= 50;
        const count = highAlign ? 16 : 10;
        const spd = highAlign ? 232 : 184;
        const spin = (ctx.elapsedSeconds % 3.0) * (highAlign ? 0.95 : 0.45);
        for (let s = 0; s < count; s++) {
          const ang = baseAng + (s * Math.PI * 2) / count + spin;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, spd, e.damage * 0.78, s % 4 === 0 ? 'scythe' : 'orb', 8.0);
        }
        if (highAlign) {
          ctx.spawnHazard('shock_ring', ctx.playerX, ctx.playerY, 92, e.damage * 0.7, 0.65);
        }
      } else if (e.configId === 'boss_reaper') {
        for (let s = 0; s < 12; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 12;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 215, e.damage * 0.75, 'scythe', 7.5);
        }
      } else if (e.configId === 'boss_valgoth') {
        // P3 苍白弧刃三连斩：3 层交错 110° 苍白镰刃弧波（留足 250° 侧后安全区）
        for (let ring = 0; ring < 3; ring++) {
          const count = 5;
          const arcSpan = (110 * Math.PI) / 180;
          const spd = 248 + ring * 34;
          const offset = (ring - 1) * 0.14;
          for (let k = 0; k < count; k++) {
            const ang = baseAng + offset - arcSpan * 0.5 + (arcSpan * k) / (count - 1);
            ctx.spawnEnemyProjectile(e.x, e.y, ang, spd, e.damage * 0.78, k % 2 === 0 ? 'scythe' : 'frost', 8.2);
          }
        }
        ctx.spawnHazard('shock_ring', e.x, e.y, 124, e.damage * 0.72, 0.55);
      } else if (e.configId === 'boss_warden') {
        for (let s = 0; s < 10; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 10;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 200, e.damage * 0.72, 'frost', 7.5);
        }
      } else {
        for (let s = 0; s < 8; s++) {
          const ang = baseAng + (s * Math.PI * 2) / 8;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 180, e.damage * 0.72, 'orb', 7.0);
        }
      }
      ctx.playShootEnemy();
      e.aiState = 'recover';
      e.aiTimer = 0.52;
    }
  } else if (state === 'recover') {
    if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
  }

  return { moveX, moveY };
}

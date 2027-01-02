import type { EnemyId, EnemyInstance, RoomData, TelegraphHazard, TidePhase } from '../types';
import type { SeededRng } from '../utils/seededRng';
import type { AIMoveResult } from './bossAI';

export interface EnemyAIContext {
  dt: number;
  room: RoomData;
  halfW: number;
  halfH: number;
  playerX: number;
  playerY: number;
  playerRadius: number;
  playerInvulnTimer: number;
  enemies: EnemyInstance[];
  acolyteAuraRadius: number;
  isTideStage: boolean;
  tidePhase: TidePhase;
  isAcolyteAuraSuppressed: boolean;
  alignment: number;
  combatRng: SeededRng;
  spawnHazard: (kind: TelegraphHazard['kind'], x: number, y: number, radius: number, damage: number, duration: number) => void;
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
  pushNova: (x: number, y: number, maxRadius: number, duration: number, color: string) => void;
  pushTideWave: (x: number, y: number, maxRadius: number, duration: number) => void;
  pushPrismBeam: (x1: number, y1: number, x2: number, y2: number, duration: number, damage: number) => void;
  castPrismRay: (x: number, y: number, angle: number, maxDist: number, room: RoomData) => { x: number; y: number };
  damagePlayer: (amount: number, srcX: number, srcY: number) => void;
  spawnParticles: (x: number, y: number, color: string, count: number, speed: number) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  addShake: (duration: number, intensity: number) => void;
  playNova: () => void;
  playShootEnemy: () => void;
  playSparkle: () => void;
  playLaserBeam: (charging: boolean) => void;
  playBurrow: (emerge: boolean) => void;
  playAbsorb: () => void;
  onTetherLinkBreak: (x: number, y: number, reason: 'cc' | 'death') => void;
}

/**
 * V1.5 P0-3 抽离的全部小怪 AI（零循环依赖）：
 * bat / skeleton / acolyte / knight / drowned_acolyte / silk_skeleton / brass_sentinel /
 * tide_choirist / prism_eye / burrow_worm / tether_prism / dream_moth / isEgg / slime & spiderling。
 */
export function updateEnemyAI(
  e: EnemyInstance,
  state: NonNullable<EnemyInstance['aiState']>,
  dx: number,
  dy: number,
  dist: number,
  nx: number,
  ny: number,
  effSpeed: number,
  ctx: EnemyAIContext
): AIMoveResult {
  let moveX = 0;
  let moveY = 0;
  const { dt, room, halfW, halfH } = ctx;

  if (e.configId === 'bat') {
    // === 血蝠：悬停蓄力红线预警 → 高速俯冲 ===
    if (state === 'chase') {
      moveX = nx * effSpeed;
      moveY = ny * effSpeed;
      e.facing = dx >= 0 ? 1 : -1;
      if (dist < 260 && dist > 60 && (e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.55;
        e.aimDirX = nx;
        e.aimDirY = ny;
        e.aiCooldown = 2.8 + ctx.combatRng.next() * 1.1;
      }
    } else if (state === 'windup') {
      moveX = -nx * 18;
      moveY = -ny * 18;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'dash';
        e.aiTimer = 0.34;
      }
    } else if (state === 'dash') {
      moveX = (e.aimDirX ?? nx) * effSpeed * 3.1;
      moveY = (e.aimDirY ?? ny) * effSpeed * 3.1;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.5;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'skeleton') {
    // === 骸骨射手：保持中距离游走 + 蓄力发射可躲骨弹 ===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 225) {
        moveX = nx * effSpeed;
        moveY = ny * effSpeed;
      } else if (dist < 130) {
        moveX = -nx * effSpeed * 0.85;
        moveY = -ny * effSpeed * 0.85;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.55 * strafeSign;
        moveY = nx * effSpeed * 0.55 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0 && dist < 380) {
        e.aiState = 'shoot_windup';
        e.aiTimer = 0.52;
        e.aimDirX = nx;
        e.aimDirY = ny;
        e.aiCooldown = 2.4 + ctx.combatRng.next() * 0.9;
      }
    } else if (state === 'shoot_windup') {
      if ((e.aiTimer ?? 0) <= 0) {
        const baseAng = Math.atan2(e.aimDirY ?? ny, e.aimDirX ?? nx);
        const shots = e.isElite ? [-0.22, 0, 0.22] : [0];
        for (const off of shots) {
          ctx.spawnEnemyProjectile(e.x, e.y - 2, baseAng + off, 235, e.damage * 0.9, 'bone', 6.2);
        }
        ctx.playShootEnemy();
        e.aiState = 'recover';
        e.aiTimer = 0.4;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'acolyte') {
    // === 执灯侍僧：不主动进攻，与玩家保持距离；周期性为周围魔物治疗 ===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'recover' || state === 'windup') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    } else {
      if (dist < 230) {
        moveX = -nx * effSpeed;
        moveY = -ny * effSpeed;
      } else if (dist > 360) {
        moveX = nx * effSpeed * 0.7;
        moveY = ny * effSpeed * 0.7;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.45 * strafeSign;
        moveY = nx * effSpeed * 0.45 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0) {
        e.aiCooldown = 5.5;
        let healed = 0;
        e.healTargetUid = undefined;
        for (const ally of [...ctx.enemies]) {
          if (ally === e || ally.hp <= 0 || ally.isBoss || ally.configId === 'acolyte') continue;
          if (Math.hypot(ally.x - e.x, ally.y - e.y) <= ctx.acolyteAuraRadius) {
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, Math.round(ally.maxHp * 0.07)));
            if (!e.healTargetUid) e.healTargetUid = ally.uid;
            healed++;
          }
        }
        ctx.pushNova(e.x, e.y, ctx.acolyteAuraRadius, 0.3, '#44f5ad');
        e.aiState = 'windup';
        e.aiTimer = 0.55;
        if (healed > 0) {
          ctx.spawnFloatingText(e.x, e.y - e.radius - 12, `祝祷 +${healed}`, '#44f5ad', 0.95);
        }
      }
    }
  } else if (e.configId === 'knight') {
    // === V1.4 黑铁盾骑：110° 举盾反弹姿态 <-> 蓄力盾冲震地 ===
    if (state === 'chase') {
      moveX = nx * effSpeed;
      moveY = ny * effSpeed;
      e.facing = dx >= 0 ? 1 : -1;
      e.shieldAngle = Math.atan2(dy, dx);
      if (dist < 260 && dist > 65 && (e.aiCooldown ?? 0) <= 0) {
        e.bossPatternIdx = ((e.bossPatternIdx ?? 0) + 1) % 2;
        if (e.bossPatternIdx === 1) {
          e.aiState = 'shield_reflect';
          e.aiTimer = 1.45;
          e.aiCooldown = 2.6;
        } else {
          e.aiState = 'windup';
          e.aiTimer = 0.68;
          e.aimDirX = nx;
          e.aimDirY = ny;
          e.aiCooldown = 3.6 + ctx.combatRng.next() * 0.8;
        }
      }
    } else if (state === 'shield_reflect') {
      moveX = nx * effSpeed * 0.45;
      moveY = ny * effSpeed * 0.45;
      e.shieldAngle = Math.atan2(dy, dx);
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.55;
        e.aimDirX = nx;
        e.aimDirY = ny;
      }
    } else if (state === 'windup') {
      e.shieldAngle = Math.atan2(e.aimDirY ?? dy, e.aimDirX ?? dx);
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'dash';
        e.aiTimer = 0.42;
        ctx.playNova();
      }
    } else if (state === 'dash') {
      moveX = (e.aimDirX ?? nx) * effSpeed * 3.4;
      moveY = (e.aimDirY ?? ny) * effSpeed * 3.4;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.88;
        ctx.spawnHazard('shock_ring', e.x, e.y, 58, e.damage * 0.65, 0.26);
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'drowned_acolyte') {
    // === 溺海颂灯僧（第 5 层潮汐变体）===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'recover' || state === 'windup') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    } else {
      if (dist < 220) {
        moveX = -nx * effSpeed;
        moveY = -ny * effSpeed;
      } else if (dist > 345) {
        moveX = nx * effSpeed * 0.72;
        moveY = ny * effSpeed * 0.72;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.45 * strafeSign;
        moveY = nx * effSpeed * 0.45 * strafeSign;
      }
      const isEbb = ctx.isTideStage && ctx.tidePhase === 'ebb';
      const isHigh = ctx.isTideStage ? ctx.tidePhase === 'high' : true;
      const auraR = isHigh ? 175 : ctx.acolyteAuraRadius;
      if (!isEbb && !ctx.isAcolyteAuraSuppressed && (e.aiCooldown ?? 0) <= 0) {
        e.aiCooldown = 5.5;
        let healed = 0;
        for (const ally of [...ctx.enemies]) {
          if (ally === e || ally.hp <= 0 || ally.isBoss || ally.configId === 'acolyte' || ally.configId === 'drowned_acolyte') continue;
          if (Math.hypot(ally.x - e.x, ally.y - e.y) <= auraR) {
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, Math.round(ally.maxHp * 0.06)));
            healed++;
          }
        }
        ctx.pushNova(e.x, e.y, auraR, 0.3, '#5ee0ff');
        e.aiState = 'windup';
        e.aiTimer = 0.5;
        if (healed > 0) {
          ctx.spawnFloatingText(e.x, e.y - e.radius - 12, `潮祷 +${healed}`, '#5ee0ff', 0.92);
        }
      }
      if (isHigh && !ctx.isAcolyteAuraSuppressed) {
        e.waveCooldown = (e.waveCooldown ?? 2.2) - dt;
        if (e.waveCooldown <= 0) {
          e.waveCooldown = 4.2;
          ctx.pushTideWave(e.x, e.y, 175, 1.05);
          ctx.playShootEnemy();
        }
      }
    }
  } else if (e.configId === 'silk_skeleton') {
    // === 茧丝弩骨（第 6 层茧变体）：双发琥珀茧丝箭 + 每 2 轮产琥珀虫卵 ===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 250) {
        moveX = nx * effSpeed;
        moveY = ny * effSpeed;
      } else if (dist < 145) {
        moveX = -nx * effSpeed * 0.85;
        moveY = -ny * effSpeed * 0.85;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.55 * strafeSign;
        moveY = nx * effSpeed * 0.55 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0 && dist < 400) {
        e.aiState = 'shoot_windup';
        e.aiTimer = 0.65;
        e.aimDirX = nx;
        e.aimDirY = ny;
        e.aiCooldown = 2.6 + ctx.combatRng.next() * 0.8;
      }
    } else if (state === 'shoot_windup') {
      if ((e.aiTimer ?? 0) <= 0) {
        const baseAng = Math.atan2(e.aimDirY ?? ny, e.aimDirX ?? nx);
        const offsets = e.isElite ? [-0.15, 0, 0.15] : [-0.11, 0.11];
        for (const off of offsets) {
          ctx.spawnEnemyProjectile(e.x, e.y - 2, baseAng + off, 225, e.damage * 0.88, 'silk', 6.2);
        }
        e.bossPatternIdx = (e.bossPatternIdx ?? 0) + 1;
        if (e.bossPatternIdx % 2 === 0 && ctx.enemies.length < 14) {
          const egg = ctx.spawnRoomEnemyAt('slime', e.x + (ctx.combatRng.next() - 0.5) * 34, e.y + 16, 0.28, false, room);
          if (egg) {
            egg.isEgg = true;
            egg.eggTimer = 3.5;
            egg.speed = 0;
            egg.radius = 12;
          }
        }
        ctx.playShootEnemy();
        e.aiState = 'recover';
        e.aiTimer = 0.42;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'brass_sentinel') {
    // === 逆星铜卫（第 7 层观星台变体）===
    if (state === 'chase') {
      moveX = nx * effSpeed;
      moveY = ny * effSpeed;
      e.facing = dx >= 0 ? 1 : -1;
      e.shieldAngle = Math.atan2(dy, dx);
      if (dist < 240 && dist > 65 && (e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.72;
        e.aimDirX = nx;
        e.aimDirY = ny;
        e.aiCooldown = 3.8 + ctx.combatRng.next() * 0.8;
      }
    } else if (state === 'windup') {
      e.shieldAngle = Math.atan2(e.aimDirY ?? dy, e.aimDirX ?? dx);
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'dash';
        e.aiTimer = 0.38;
        ctx.playNova();
      }
    } else if (state === 'dash') {
      moveX = (e.aimDirX ?? nx) * effSpeed * 3.1;
      moveY = (e.aimDirY ?? ny) * effSpeed * 3.1;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.95;
        ctx.spawnHazard('shock_ring', e.x, e.y, 62, e.damage * 0.65, 0.28);
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'tide_choirist') {
    // === 潮歌水妖：0.85s 咏唱前摇 → 带 ~70° 安全缺口的 8 弹慢速声波环 ===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 240) {
        moveX = nx * effSpeed;
        moveY = ny * effSpeed;
      } else if (dist < 130) {
        moveX = -nx * effSpeed * 0.8;
        moveY = -ny * effSpeed * 0.8;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.6 * strafeSign;
        moveY = nx * effSpeed * 0.6 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'chant_windup';
        e.aiTimer = 0.85;
        e.aiCooldown = 3.8 + ctx.combatRng.next() * 0.5;
      }
    } else if (state === 'chant_windup') {
      if ((e.aiTimer ?? 0) <= 0) {
        const gapRad = 1.22;
        const toPlayer = Math.atan2(dy, dx);
        const gapCenter = dist < 155 ? toPlayer + (ctx.combatRng.next() - 0.5) * 0.35 : ctx.combatRng.next() * Math.PI * 2;
        const startAng = gapCenter + gapRad / 2;
        const arcSpan = Math.PI * 2 - gapRad;
        const tideMult = ctx.isTideStage ? (ctx.tidePhase === 'ebb' ? 0.85 : ctx.tidePhase === 'high' ? 1.15 : 1) : 1;
        const projSpeed = 148 * tideMult;
        for (let s = 0; s < 8; s++) {
          const ang = startAng + (s / 7) * arcSpan;
          ctx.spawnEnemyProjectile(e.x, e.y, ang, projSpeed, e.damage * 0.88, 'acoustic', 6.8);
        }
        ctx.playShootEnemy();
        e.aiState = 'recover';
        e.aiTimer = 0.45;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'prism_eye') {
    // === 棱镜观测眼：前 0.75s 慢速追踪 + 后 0.25s 锁定 → 0.52s 掩体截断硫磺激光 ===
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 265) {
        moveX = nx * effSpeed;
        moveY = ny * effSpeed;
      } else if (dist < 145) {
        moveX = -nx * effSpeed * 0.7;
        moveY = -ny * effSpeed * 0.7;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.5 * strafeSign;
        moveY = nx * effSpeed * 0.5 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'laser_aim';
        e.aiTimer = 1.0;
        e.prismLockTimer = 1.0;
        e.prismAimAngle = Math.atan2(dy, dx);
        e.aiCooldown = 3.7 + ctx.combatRng.next() * 0.5;
        ctx.playLaserBeam(true);
      }
    } else if (state === 'laser_aim') {
      if ((e.aiTimer ?? 0) > 0.25) {
        const targetAng = Math.atan2(dy, dx);
        let diff = targetAng - (e.prismAimAngle ?? targetAng);
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = dt * 1.05;
        e.prismAimAngle = (e.prismAimAngle ?? targetAng) + Math.max(-maxTurn, Math.min(maxTurn, diff));
      }
      if ((e.aiTimer ?? 0) <= 0) {
        const aimAng = e.prismAimAngle ?? Math.atan2(dy, dx);
        const endPt = ctx.castPrismRay(e.x, e.y, aimAng, 820, room);
        ctx.pushPrismBeam(e.x, e.y, endPt.x, endPt.y, 0.52, e.damage);
        ctx.playLaserBeam(false);
        ctx.addShake(0.12, 3.2);
        e.aiState = 'laser_fire';
        e.aiTimer = 0.52;
      }
    } else if (state === 'laser_fire') {
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.6;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.configId === 'burrow_worm') {
    // === V1.4 钻地蠕虫：露头 2.2s → 潜地无敌 1.1s → 地面裂纹预警 0.7s → 破土四向弹 + 1.3s 僵直 ===
    if (state === 'chase') {
      moveX = nx * effSpeed * 0.65;
      moveY = ny * effSpeed * 0.65;
      e.facing = dx >= 0 ? 1 : -1;
      if ((e.aiCooldown ?? 0) <= 0) {
        let tx = e.x;
        let ty = e.y;
        for (let attempt = 0; attempt < 10; attempt++) {
          const ang = ctx.combatRng.next() * Math.PI * 2;
          const r = 110 + ctx.combatRng.next() * 65;
          const cx = Math.max(-halfW + 42, Math.min(halfW - 42, ctx.playerX + Math.cos(ang) * r));
          const cy = Math.max(-halfH + 42, Math.min(halfH - 42, ctx.playerY + Math.sin(ang) * r));
          const blocked = room.obstacles.some((b) => Math.abs(cx - b.x) < b.w / 2 + 22 && Math.abs(cy - b.y) < b.h / 2 + 22);
          if (!blocked) {
            tx = cx;
            ty = cy;
            break;
          }
        }
        e.burrowTargetX = tx;
        e.burrowTargetY = ty;
        e.aiState = 'burrow';
        e.aiTimer = 1.1;
        e.aiCooldown = 4.2;
        ctx.playBurrow(false);
        ctx.spawnParticles(e.x, e.y, '#9c7a56', 10, 110);
      }
    } else if (state === 'burrow') {
      if ((e.aiTimer ?? 0) <= 0) {
        e.x = e.burrowTargetX ?? e.x;
        e.y = e.burrowTargetY ?? e.y;
        e.aiState = 'burrow_warn';
        e.aiTimer = 0.7;
      }
    } else if (state === 'burrow_warn') {
      if ((e.aiTimer ?? 0) <= 0) {
        const baseAng = Math.atan2(ctx.playerY - e.y, ctx.playerX - e.x);
        for (let s = 0; s < 4; s++) {
          ctx.spawnEnemyProjectile(e.x, e.y, baseAng + (s * Math.PI) / 2, 185, e.damage * 0.78, 'bone', 6.2);
        }
        ctx.spawnParticles(e.x, e.y, '#d6b286', 14, 140);
        ctx.playBurrow(true);
        e.aiState = 'recover';
        e.aiTimer = 1.3;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'chase';
        e.aiCooldown = 2.2;
      }
    }
  } else if (e.configId === 'tether_prism') {
    // === V1.4 双生束缚棱镜：成对拉起激光封锁线，击破或硬控任一端立即断链 ===
    const partner = ctx.enemies.find((other) => other.uid === e.tetherPartnerUid && other.hp > 0);
    const wasActiveOrWindup = e.tetherActive || state === 'windup' || state === 'laser_fire';
    e.tetherActive = false;
    if (!partner) {
      if (e.tetherPartnerUid !== undefined) {
        e.tetherPartnerUid = undefined;
        ctx.onTetherLinkBreak(e.x, e.y, 'death');
      }
      // 搭档阵亡后退化为缓慢游走单发射击
      moveX = nx * effSpeed * 0.6;
      moveY = ny * effSpeed * 0.6;
      if ((e.aiCooldown ?? 0) <= 0) {
        e.aiCooldown = 2.4;
        ctx.spawnEnemyProjectile(e.x, e.y, Math.atan2(dy, dx), 195, e.damage * 0.8, 'orb', 6.5);
      }
    } else {
      const pDist = Math.hypot(partner.x - e.x, partner.y - e.y);
      const strafeSign = e.uid < partner.uid ? 1 : -1;
      const eitherCc =
        Boolean(e.stunned || partner.stunned) ||
        (e.paralyzeTimer ?? 0) > 0 ||
        (partner.paralyzeTimer ?? 0) > 0;
      moveX =
        (-ny * 0.55 * strafeSign +
          (pDist > 260 ? ((partner.x - e.x) / pDist) * 0.5 : pDist < 140 ? (-(partner.x - e.x) / Math.max(1, pDist)) * 0.5 : 0)) *
        effSpeed;
      moveY =
        (nx * 0.55 * strafeSign +
          (pDist > 260 ? ((partner.y - e.y) / pDist) * 0.5 : pDist < 140 ? (-(partner.y - e.y) / Math.max(1, pDist)) * 0.5 : 0)) *
        effSpeed;
      if (eitherCc) {
        if (wasActiveOrWindup && e.uid < partner.uid) {
          ctx.onTetherLinkBreak((e.x + partner.x) * 0.5, (e.y + partner.y) * 0.5, 'cc');
        }
        e.aiState = 'recover';
        e.aiTimer = Math.max(e.aiTimer ?? 0, 0.35);
        e.tetherActive = false;
      } else if (e.uid > partner.uid) {
        // 从端跟随主端同步预警/发射/冷却状态，避免双端脱节或单端硬控不断链
        e.aiState = partner.aiState;
        e.aiTimer = partner.aiTimer;
        e.tetherActive = partner.tetherActive;
      } else if (state === 'chase' && (e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.7;
        e.aiCooldown = 3.8;
        ctx.playLaserBeam(true);
      } else if (state === 'windup') {
        if ((e.aiTimer ?? 0) <= 0) {
          e.aiState = 'laser_fire';
          e.aiTimer = 1.55;
          ctx.playLaserBeam(false);
        }
      } else if (state === 'laser_fire') {
        e.tetherActive = true;
        if (ctx.playerInvulnTimer <= 0) {
          const ldx = partner.x - e.x;
          const ldy = partner.y - e.y;
          const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
          const t = Math.max(0, Math.min(1, ((ctx.playerX - e.x) * ldx + (ctx.playerY - e.y) * ldy) / lenSq));
          const px = e.x + ldx * t;
          const py = e.y + ldy * t;
          if (Math.hypot(ctx.playerX - px, ctx.playerY - py) < 12 + ctx.playerRadius * 0.45) {
            ctx.damagePlayer(Math.max(8, Math.round(e.damage * 0.85)), px, py);
          }
        }
        if ((e.aiTimer ?? 0) <= 0) {
          e.aiState = 'recover';
          e.aiTimer = 0.75;
        }
      } else if (state === 'recover') {
        if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
      }
    }
  } else if (e.configId === 'dream_moth') {
    // === V1.4 忘却梦蛾：吸弹反击护盾窗口（停火奖励）+ 0.55s 瞬移预警 + 降临度双态 ===
    const highAlign = ctx.alignment >= 50;
    const mothSpeed = effSpeed * (highAlign ? 1.18 : 1.0);
    e.facing = dx >= 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 220) {
        moveX = nx * mothSpeed;
        moveY = ny * mothSpeed;
      } else if (dist < 120) {
        moveX = -nx * mothSpeed * 0.85;
        moveY = -ny * mothSpeed * 0.85;
      } else {
        const strafeSign = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * mothSpeed * 0.72 * strafeSign;
        moveY = nx * mothSpeed * 0.72 * strafeSign;
      }
      e.waveCooldown = (e.waveCooldown ?? 2.0) - dt;
      if (e.waveCooldown <= 0 && dist < 380) {
        e.waveCooldown = highAlign ? 2.5 : 3.2;
        const baseAng = Math.atan2(dy, dx);
        const spd = highAlign ? 192 : 162;
        for (const off of [-0.24, 0, 0.24]) {
          ctx.spawnEnemyProjectile(e.x, e.y, baseAng + off, spd, e.damage * 0.85, 'stardust', 6.4);
        }
        ctx.playShootEnemy();
      }
      if ((e.aiCooldown ?? 0) <= 0) {
        e.absorbCount = 0;
        e.aiState = 'absorb_bullets';
        e.aiTimer = 0.9;
        e.aiCooldown = (highAlign ? 3.8 : 4.6) + ctx.combatRng.next() * 0.5;
        ctx.playAbsorb();
      }
    } else if (state === 'absorb_bullets') {
      if ((e.aiTimer ?? 0) <= 0) {
        const absorbed = e.absorbCount ?? 0;
        const postAng = Math.atan2(ctx.playerY - e.y, ctx.playerX - e.x);
        if (absorbed > 0) {
          const count = Math.min(6, 2 + absorbed);
          for (let k = 0; k < count; k++) {
            const off = (k - (count - 1) / 2) * 0.2;
            ctx.spawnEnemyProjectile(e.x, e.y, postAng + off, 205, e.damage * 0.82, 'stardust', 6.6);
          }
          ctx.spawnFloatingText(e.x, e.y - 28, `吸弹反击 ×${absorbed}!`, '#dc8cff', 0.95);
        }
        let bx = e.x;
        let by = e.y;
        for (let attempt = 0; attempt < 10; attempt++) {
          const candX = (ctx.combatRng.next() * 2 - 1) * (halfW - 38);
          const candY = (ctx.combatRng.next() * 2 - 1) * (halfH - 38);
          if (Math.hypot(candX - ctx.playerX, candY - ctx.playerY) < 95) continue;
          const insideBox = room.obstacles.some(
            (b) => Math.abs(candX - b.x) < b.w / 2 + e.radius + 6 && Math.abs(candY - b.y) < b.h / 2 + e.radius + 6
          );
          if (insideBox) continue;
          bx = candX;
          by = candY;
          break;
        }
        e.blinkTargetX = bx;
        e.blinkTargetY = by;
        e.aiState = 'blink_windup';
        e.aiTimer = 0.55;
      }
    } else if (state === 'blink_windup') {
      if ((e.aiTimer ?? 0) <= 0) {
        ctx.spawnParticles(e.x, e.y, '#d28cff', 8, 120);
        e.x = e.blinkTargetX ?? e.x;
        e.y = e.blinkTargetY ?? e.y;
        ctx.spawnParticles(e.x, e.y, '#ffe89c', 10, 130);
        ctx.playSparkle();
        const postAng = Math.atan2(ctx.playerY - e.y, ctx.playerX - e.x);
        const spd = highAlign ? 196 : 166;
        for (const off of [-0.24, 0, 0.24]) {
          ctx.spawnEnemyProjectile(e.x, e.y, postAng + off, spd, e.damage * 0.85, 'stardust', 6.4);
        }
        e.aiState = 'recover';
        e.aiTimer = 0.35;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) e.aiState = 'chase';
    }
  } else if (e.isEgg) {
    // === V1.4 琥珀虫卵：3.5s 倒计时后孵化为高速小蛛 ===
    e.eggTimer = (e.eggTimer ?? 3.5) - dt;
    if (e.eggTimer <= 0) {
      e.isEgg = false;
      e.isSpiderling = true;
      e.speed = 148;
      e.radius = 11;
      ctx.spawnParticles(e.x, e.y, '#ffbe55', 8, 110);
      ctx.spawnFloatingText(e.x, e.y - 18, '孵化!', '#ffbe55', 0.85);
    }
  } else if (e.configId === 'mirror_warden') {
    // === V4.6 镜面反弹盾卫：正面弧镜反弹 + 蓄力盾冲（撞柱/撞壁碎镜） ===
    e.mirrorBrokenTimer = Math.max(0, (e.mirrorBrokenTimer ?? 0) - dt);
    const toPlayer = Math.atan2(dy, dx);
    if (state === 'chase') {
      e.shieldAngle = toPlayer;
      e.facing = dx >= 0 ? 1 : -1;
      const moveMult = (e.mirrorBrokenTimer ?? 0) > 0 ? 0.92 : 0.72;
      if (dist > 74) {
        moveX = nx * effSpeed * moveMult;
        moveY = ny * effSpeed * moveMult;
      }
      if ((e.aiCooldown ?? 0) <= 0 && dist < 290 && dist > 60 && (e.mirrorBrokenTimer ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.68;
        e.aimDirX = nx;
        e.aimDirY = ny;
        e.shieldAngle = toPlayer;
        e.aiCooldown = 3.5 + ctx.combatRng.next() * 0.8;
        ctx.spawnParticles(e.x + nx * 14, e.y + ny * 14, '#9E2B33', 6, 90);
      }
    } else if (state === 'windup') {
      e.facing = (e.aimDirX ?? nx) >= 0 ? 1 : -1;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'dash';
        e.aiTimer = 0.42;
        ctx.playShootEnemy();
      }
    } else if (state === 'dash') {
      const dashSpd = effSpeed * 3.15;
      moveX = (e.aimDirX ?? nx) * dashSpd;
      moveY = (e.aimDirY ?? ny) * dashSpd;
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 0.9;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'chase';
      }
    }
  } else if (e.configId === 'gulper_sac') {
    // === V4.6 吞弹肥囊怪：周期鼓囊吸弹（吸满5发触发8向猩红喷爆；侧背/穿透可破囊暴击） ===
    const toPlayer = Math.atan2(dy, dx);
    if (state === 'chase') {
      e.facing = dx >= 0 ? 1 : -1;
      e.shieldAngle = toPlayer;
      if (dist > 240) {
        moveX = nx * effSpeed * 0.85;
        moveY = ny * effSpeed * 0.85;
      } else if (dist < 125) {
        moveX = -nx * effSpeed * 0.72;
        moveY = -ny * effSpeed * 0.72;
      } else {
        const strafe = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.52 * strafe;
        moveY = nx * effSpeed * 0.52 * strafe;
      }
      e.waveCooldown = (e.waveCooldown ?? 2.3) - dt;
      if (e.waveCooldown <= 0 && dist < 350) {
        e.waveCooldown = 2.6 + ctx.combatRng.next() * 0.6;
        ctx.spawnEnemyProjectile(e.x, e.y, toPlayer, 168, e.damage * 0.9, 'orb', 6.8);
        ctx.playShootEnemy();
      }
      if ((e.aiCooldown ?? 0) <= 0 && dist < 340) {
        e.absorbCount = 0;
        e.shieldAngle = toPlayer;
        e.aiState = 'absorb_bullets';
        e.aiTimer = 2.0;
        e.aiCooldown = 4.6 + ctx.combatRng.next() * 0.8;
        ctx.playAbsorb();
      }
    } else if (state === 'absorb_bullets') {
      const absorbed = e.absorbCount ?? 0;
      if (absorbed >= 5) {
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + (e.shieldAngle ?? 0);
          ctx.spawnEnemyProjectile(e.x, e.y, ang, 195, e.damage * 0.92, 'orb', 6.8);
        }
        ctx.pushNova(e.x, e.y, 72, 0.32, '#9E2B33');
        ctx.spawnParticles(e.x, e.y, '#9E2B33', 14, 165);
        ctx.spawnFloatingText(e.x, e.y - 26, '🩸 饱囊喷爆!', '#ff6b7a', 1.05);
        ctx.playNova();
        e.absorbCount = 0;
        e.aiState = 'recover';
        e.aiTimer = 0.85;
      } else if ((e.aiTimer ?? 0) <= 0) {
        if (absorbed >= 2) {
          for (let k = 0; k < absorbed; k++) {
            const off = (k - (absorbed - 1) / 2) * 0.24;
            ctx.spawnEnemyProjectile(e.x, e.y, toPlayer + off, 182, e.damage * 0.8, 'orb', 6.2);
          }
          ctx.playShootEnemy();
        }
        e.absorbCount = 0;
        e.aiState = 'recover';
        e.aiTimer = 1.25;
      }
    } else if (state === 'recover') {
      if ((e.aiTimer ?? 0) <= 0) {
        e.aiState = 'chase';
      }
    }
  } else if (e.configId === 'mine_weaver') {
    // === V4.6 拖线布雷蛛：绕场游走并在路径拖落可被玩家子弹点爆的猩红丝雷 ===
    const toPlayer = Math.atan2(dy, dx);
    e.facing = dx >= 0 ? 1 : -1;
    const strafeSign = e.uid % 2 === 0 ? 1 : -1;
    if (state === 'chase') {
      if (dist > 230) {
        moveX = (nx * 0.65 - ny * 0.76 * strafeSign) * effSpeed;
        moveY = (ny * 0.65 + nx * 0.76 * strafeSign) * effSpeed;
      } else if (dist < 130) {
        moveX = (-nx * 0.72 - ny * 0.69 * strafeSign) * effSpeed;
        moveY = (-ny * 0.72 + nx * 0.69 * strafeSign) * effSpeed;
      } else {
        moveX = -ny * effSpeed * 0.96 * strafeSign;
        moveY = nx * effSpeed * 0.96 * strafeSign;
      }
      if ((e.aiCooldown ?? 0) <= 0) {
        e.aiState = 'windup';
        e.aiTimer = 0.35;
        e.aiCooldown = 2.8 + ctx.combatRng.next() * 0.7;
      }
    } else if (state === 'windup') {
      moveX = -ny * effSpeed * 0.35 * strafeSign;
      moveY = nx * effSpeed * 0.35 * strafeSign;
      if ((e.aiTimer ?? 0) <= 0) {
        ctx.spawnHazard('silk_mine', e.x, e.y, 26, Math.round(e.damage * 1.15), 7.5);
        ctx.spawnParticles(e.x, e.y, '#9E2B33', 6, 85);
        if (dist < 360) {
          ctx.spawnEnemyProjectile(e.x, e.y, toPlayer, 185, e.damage * 0.78, 'silk', 5.8);
          ctx.playShootEnemy();
        }
        e.aiState = 'chase';
      }
    } else {
      e.aiState = 'chase';
    }
  } else if (e.configId === 'effigy_binder') {
    // === V4.6 替死纸偶师：绯线链接高血量/精英友军提供 55% 减伤（受 0.35 联合下限保护），自身阵亡反噬目标 ===
    e.facing = dx >= 0 ? 1 : -1;
    let linked = e.effigyTargetUid !== undefined
      ? ctx.enemies.find((other) => other.uid === e.effigyTargetUid && other.hp > 0 && !other.isBoss && other.configId !== 'effigy_binder')
      : undefined;
    if (linked && Math.hypot(linked.x - e.x, linked.y - e.y) > 390) {
      linked = undefined;
      e.effigyTargetUid = undefined;
    }
    if (!linked) {
      let best: EnemyInstance | null = null;
      let bestScore = -1;
      for (const other of ctx.enemies) {
        if (other.uid === e.uid || other.hp <= 0 || other.isBoss || other.configId === 'effigy_binder') continue;
        const dOther = Math.hypot(other.x - e.x, other.y - e.y);
        if (dOther > 340) continue;
        const score = other.maxHp * (other.isElite ? 1.5 : 1) - dOther * 0.35;
        if (score > bestScore) {
          bestScore = score;
          best = other;
        }
      }
      if (best) {
        e.effigyTargetUid = best.uid;
        linked = best;
      } else {
        e.effigyTargetUid = undefined;
      }
    }

    // 站位：远离玩家，略微靠拢被庇护目标
    if (dist < 185) {
      moveX = -nx * effSpeed * 0.95;
      moveY = -ny * effSpeed * 0.95;
    } else if (linked) {
      const ldx = linked.x - e.x;
      const ldy = linked.y - e.y;
      const ld = Math.hypot(ldx, ldy) || 1;
      if (ld > 210) {
        moveX = (ldx / ld) * effSpeed * 0.85;
        moveY = (ldy / ld) * effSpeed * 0.85;
      } else {
        const strafe = e.uid % 2 === 0 ? 1 : -1;
        moveX = -ny * effSpeed * 0.45 * strafe;
        moveY = nx * effSpeed * 0.45 * strafe;
      }
    } else if (dist > 300) {
      moveX = nx * effSpeed * 0.65;
      moveY = ny * effSpeed * 0.65;
    }

    e.waveCooldown = (e.waveCooldown ?? 3.2) - dt;
    if (e.waveCooldown <= 0 && dist < 340) {
      e.waveCooldown = 3.4 + ctx.combatRng.next() * 0.8;
      ctx.spawnEnemyProjectile(e.x, e.y, Math.atan2(dy, dx), 152, e.damage * 0.8, 'orb', 5.6);
      ctx.playShootEnemy();
    }
  } else {
    // === 毒液史莱姆 / 孵化小蛛：追击 ===
    moveX = nx * effSpeed;
    moveY = ny * effSpeed;
    e.facing = dx >= 0 ? 1 : -1;
  }

  return { moveX, moveY };
}

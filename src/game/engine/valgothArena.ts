import type { EnemyInstance } from '../types';
import { V16_VALGOTH_URIS } from '../assets/v16Assets';
import { drawCachedGlow, drawCachedRingGlow } from './glowCache';

export type ValgothPylonState = 'idle' | 'charged' | 'overloaded';

export interface ValgothPylon {
  id: number;
  x: number;
  y: number;
  state: ValgothPylonState;
  timer: number;
  maxTimer: number;
  pulsePhase: number;
}

export interface ValgothBipolarOrb {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  hitFlash: number;
}

export interface ValgothBipolarPair {
  orbs: [ValgothBipolarOrb, ValgothBipolarOrb];
  angle: number;
  orbitRadius: number;
  timer: number;
  maxTimer: number;
  telegraphTimer: number;
  damageTick: number;
  damage: number;
}

export interface ValgothGridStorm {
  xs: number[];
  ys: number[];
  lineWidth: number;
  telegraphTimer: number;
  maxTelegraph: number;
  activeTimer: number;
  maxActive: number;
  damage: number;
  hitTick: number;
}

export interface ValgothTempest {
  precursorTimer: number;
  precursorPylonId: number | null;
  warningTimer: number;
  maxWarning: number;
  activeTimer: number;
  maxActive: number;
  tickTimer: number;
  damagePerTick: number;
  stormPlayed: boolean;
}

export interface ValgothCounterBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
  maxTimer: number;
  color: string;
  width: number;
}

export interface ValgothArenaHooks {
  damagePlayer: (amount: number, srcX: number, srcY: number) => void;
  shiftSanity: (delta: number) => void;
  applyBossCounterDamage: (
    boss: EnemyInstance,
    trueDmgRatio: number,
    vulnDuration: number,
    stunDuration: number,
    isBacklashBonus: boolean
  ) => void;
  spawnFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  spawnParticles: (x: number, y: number, color: string, count: number, speed: number) => void;
  triggerHitStop: (ms: number) => void;
  addShake: (duration: number, intensity: number) => void;
  playPylonCharge: () => void;
  playSkybreakStorm: () => void;
}

export interface ValgothArenaState {
  active: boolean;
  pylons: ValgothPylon[];
  bipolarPair: ValgothBipolarPair | null;
  gridStorm: ValgothGridStorm | null;
  tempest: ValgothTempest | null;
  counterBeams: ValgothCounterBeam[];
  cycleCounterCount: number;
  sanityTickAccum: number;
  dawnFxTimer: number;
  dawnFxMax: number;
  bossPhaseTier: 1 | 2 | 3;
}

export const VALGOTH_ARENA_WIDTH = 1040;
export const VALGOTH_ARENA_HEIGHT = 680;
export const VALGOTH_PYLON_SANCTUARY_RADIUS = 120;
export const VALGOTH_PYLON_CHARGED_SEC = 5.5;
export const VALGOTH_PYLON_OVERLOAD_SEC = 6.5;

const PYLON_COORDS: ReadonlyArray<[number, number]> = [
  [-270, -165],
  [270, -165],
  [-270, 165],
  [270, 165]
];

let cachedPylonImg: HTMLImageElement | null = null;
let cachedSealImg: HTMLImageElement | null = null;

function ensureValgothArenaSprites(): { pylon: HTMLImageElement | null; seal: HTMLImageElement | null } {
  if (typeof Image === 'undefined') return { pylon: null, seal: null };
  if (!cachedPylonImg) {
    cachedPylonImg = new Image();
    cachedPylonImg.src = V16_VALGOTH_URIS.pylonProp;
  }
  if (!cachedSealImg) {
    cachedSealImg = new Image();
    cachedSealImg.src = V16_VALGOTH_URIS.floorSeal;
  }
  return { pylon: cachedPylonImg, seal: cachedSealImg };
}

export function createValgothArenaState(): ValgothArenaState {
  return {
    active: false,
    pylons: PYLON_COORDS.map(([x, y], idx) => ({
      id: idx,
      x,
      y,
      state: 'idle',
      timer: 0,
      maxTimer: 1,
      pulsePhase: idx * 1.57
    })),
    bipolarPair: null,
    gridStorm: null,
    tempest: null,
    counterBeams: [],
    cycleCounterCount: 0,
    sanityTickAccum: 0,
    dawnFxTimer: 0,
    dawnFxMax: 2.2,
    bossPhaseTier: 1
  };
}

export function resetValgothArena(arena: ValgothArenaState, active: boolean): void {
  arena.active = active;
  arena.bipolarPair = null;
  arena.gridStorm = null;
  arena.tempest = null;
  arena.counterBeams = [];
  arena.cycleCounterCount = 0;
  arena.sanityTickAccum = 0;
  arena.dawnFxTimer = 0;
  arena.bossPhaseTier = 1;
  for (let i = 0; i < arena.pylons.length; i++) {
    const p = arena.pylons[i];
    p.state = 'idle';
    p.timer = 0;
    p.maxTimer = 1;
  }
}

export function resetValgothPylonsToIdle(arena: ValgothArenaState): void {
  arena.cycleCounterCount = 0;
  for (const p of arena.pylons) {
    p.state = 'idle';
    p.timer = 0;
    p.maxTimer = 1;
  }
}

export function isInsideChargedSanctuary(arena: ValgothArenaState, x: number, y: number): boolean {
  for (const p of arena.pylons) {
    if (p.state === 'charged' && Math.hypot(x - p.x, y - p.y) <= VALGOTH_PYLON_SANCTUARY_RADIUS) {
      return true;
    }
  }
  return false;
}

/** 充能单根避雷柱并向瓦尔戈斯发射「逆流雷戟」（普通 4.5% maxHp / 盲主反噬转导 5.2% maxHp） */
export function chargePylonAndCounter(
  arena: ValgothArenaState,
  pylon: ValgothPylon,
  boss: EnemyInstance | null,
  isBacklashBonus: boolean,
  forceWithoutCounterLimit: boolean,
  hooks: ValgothArenaHooks
): boolean {
  if (!arena.active) return false;
  if (pylon.state === 'charged') return false;

  pylon.state = 'charged';
  pylon.timer = VALGOTH_PYLON_CHARGED_SEC;
  pylon.maxTimer = VALGOTH_PYLON_CHARGED_SEC;
  hooks.playPylonCharge();
  hooks.spawnParticles(pylon.x, pylon.y - 18, '#ffe066', 18, 175);

  const canFireCounter = forceWithoutCounterLimit || isBacklashBonus || arena.cycleCounterCount < 2;
  if (boss && boss.hp > 0 && canFireCounter) {
    if (!isBacklashBonus) arena.cycleCounterCount += 1;
    const ratio = isBacklashBonus ? 0.052 : 0.045;
    const vulnSec = isBacklashBonus ? 4.5 : 4.0;
    const stunSec = 1.4;
    arena.counterBeams.push({
      x1: pylon.x,
      y1: pylon.y - 26,
      x2: boss.x,
      y2: boss.y - 12,
      timer: 0.42,
      maxTimer: 0.42,
      color: isBacklashBonus ? '#fff3a8' : '#7bf5ff',
      width: isBacklashBonus ? 11 : 8
    });
    hooks.applyBossCounterDamage(boss, ratio, vulnSec, stunSec, isBacklashBonus);
    hooks.triggerHitStop(60);
    hooks.addShake(0.18, 6.5);
    hooks.spawnFloatingText(
      pylon.x,
      pylon.y - 44,
      isBacklashBonus ? '⚡ 借雷弑主！逆流雷罚！' : '⚡ 避雷柱充能 · 逆流雷戟！',
      '#ffe066',
      1.28
    );
  } else {
    hooks.spawnFloatingText(pylon.x, pylon.y - 40, '🛡 避雷柱充能 · 庇护圈展开', '#ffd166', 1.12);
  }
  return true;
}

/** 检测 Boss 雷戟/落雷是否劈中任意 idle 避雷柱 */
export function tryTriggerPylonByBossHit(
  arena: ValgothArenaState,
  x: number,
  y: number,
  hitRadius: number,
  boss: EnemyInstance | null,
  hooks: ValgothArenaHooks
): boolean {
  if (!arena.active) return false;
  let best: ValgothPylon | null = null;
  let bestDist = hitRadius;
  for (const p of arena.pylons) {
    if (p.state !== 'idle') continue;
    const d = Math.hypot(x - p.x, y - p.y);
    if (d <= bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return false;
  return chargePylonAndCounter(arena, best, boss, false, false, hooks);
}

/** 线-圆检测 Boss 贯通雷戟是否擦过任意 idle 避雷柱 */
export function tryTriggerPylonByBossLine(
  arena: ValgothArenaState,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  boss: EnemyInstance | null,
  hooks: ValgothArenaHooks
): boolean {
  if (!arena.active) return false;
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1) return false;
  for (const p of arena.pylons) {
    if (p.state !== 'idle') continue;
    const t = Math.max(0, Math.min(1, ((p.x - x1) * vx + (p.y - y1) * vy) / lenSq));
    const px = x1 + vx * t;
    const py = y1 + vy * t;
    if (Math.hypot(p.x - px, p.y - py) <= 58) {
      return chargePylonAndCounter(arena, p, boss, false, false, hooks);
    }
  }
  return false;
}

/** 盲主雷印（valgoth_brand）反噬副雷落点引向避雷柱：免扣血免扣 San，触发 5.2% maxHp 逆流雷罚！ */
export function interceptValgothBacklash(
  arena: ValgothArenaState,
  playerX: number,
  playerY: number,
  boss: EnemyInstance | null,
  hooks: ValgothArenaHooks
): boolean {
  if (!arena.active) return false;
  let best: ValgothPylon | null = null;
  let bestDist = 68;
  for (const p of arena.pylons) {
    if (p.state !== 'idle') continue;
    const d = Math.hypot(playerX - p.x, playerY - p.y);
    if (d <= bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (!best) return false;
  return chargePylonAndCounter(arena, best, boss, true, true, hooks);
}

/** P2 招式 D：召唤雷极双子球（每颗 4.5% Boss maxHp，旋转光栅 0.42 rad/s） */
export function spawnValgothBipolarOrbs(arena: ValgothArenaState, boss: EnemyInstance, baseAngle: number): void {
  const orbHp = Math.max(260, Math.round(boss.maxHp * 0.045));
  const orbitR = 205;
  const ox1 = Math.cos(baseAngle) * orbitR;
  const oy1 = Math.sin(baseAngle) * orbitR;
  arena.bipolarPair = {
    orbs: [
      { id: 1, x: ox1, y: oy1, hp: orbHp, maxHp: orbHp, radius: 22, hitFlash: 0 },
      { id: 2, x: -ox1, y: -oy1, hp: orbHp, maxHp: orbHp, radius: 22, hitFlash: 0 }
    ],
    angle: baseAngle,
    orbitRadius: orbitR,
    timer: 10.0,
    maxTimer: 10.0,
    telegraphTimer: 0.95,
    damageTick: 0,
    damage: Math.round(boss.damage * 0.65)
  };
}

/** 玩家弹幕/AoE 命中雷极双子球；任一球破损立即断链并令 Boss 失衡 1.2s */
export function damageValgothBipolarOrbs(
  arena: ValgothArenaState,
  x: number,
  y: number,
  hitRadius: number,
  dmg: number,
  boss: EnemyInstance | null,
  hooks: ValgothArenaHooks
): boolean {
  const pair = arena.bipolarPair;
  if (!arena.active || !pair || pair.telegraphTimer > 0) return false;
  for (const orb of pair.orbs) {
    if (orb.hp <= 0) continue;
    if (Math.hypot(x - orb.x, y - orb.y) <= orb.radius + hitRadius) {
      orb.hp -= dmg;
      orb.hitFlash = 0.12;
      if (orb.hp <= 0) {
        hooks.spawnParticles(orb.x, orb.y, '#9cf6ff', 22, 190);
        hooks.playPylonCharge();
        hooks.triggerHitStop(55);
        hooks.addShake(0.16, 5.5);
        hooks.spawnFloatingText(orb.x, orb.y - 28, '⚡ 雷极断链！Boss 失衡！', '#9cf6ff', 1.25);
        if (boss && boss.hp > 0) {
          boss.stunned = true;
          boss.aiState = 'recover';
          boss.aiTimer = Math.max(boss.aiTimer ?? 0, 1.2);
          boss.hitFlashTimer = 0.18;
        }
        arena.bipolarPair = null;
      }
      return true;
    }
  }
  return false;
}

/** P2 招式 E：十字雷网棋盘（2 横 2 纵 44px 雷栅，1.05s 预警 -> 0.45s 通电） */
export function startValgothGridStorm(arena: ValgothArenaState, damage: number): void {
  arena.gridStorm = {
    xs: [-175, 175],
    ys: [-115, 115],
    lineWidth: 44,
    telegraphTimer: 1.05,
    maxTelegraph: 1.05,
    activeTimer: 0.45,
    maxActive: 0.45,
    damage,
    hitTick: 0
  };
}

/** P2/P3 全屏雷暴（零必吃伤兜底：无 charged 柱时自动先劈活最近一根柱子） */
export function startValgothTempest(
  arena: ValgothArenaState,
  activeDuration: number,
  damagePerTick: number,
  playerX: number,
  playerY: number
): void {
  const hasCharged = arena.pylons.some((p) => p.state === 'charged' && p.timer >= 2.2);
  let precursorPylonId: number | null = null;
  if (!hasCharged) {
    let best: ValgothPylon | null = null;
    let bestDist = Infinity;
    for (const p of arena.pylons) {
      const d = Math.hypot(playerX - p.x, playerY - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (best) {
      precursorPylonId = best.id;
    }
  }
  arena.tempest = {
    precursorTimer: precursorPylonId !== null ? 0.9 : 0,
    precursorPylonId,
    warningTimer: 1.8,
    maxWarning: 1.8,
    activeTimer: activeDuration,
    maxActive: activeDuration,
    tickTimer: 0,
    damagePerTick,
    stormPlayed: false
  };
}

export function triggerValgothDawnFx(arena: ValgothArenaState): void {
  arena.dawnFxTimer = arena.dawnFxMax;
  arena.bipolarPair = null;
  arena.gridStorm = null;
  arena.tempest = null;
}

export function updateValgothArena(
  arena: ValgothArenaState,
  dt: number,
  playerX: number,
  playerY: number,
  playerRadius: number,
  _boss: EnemyInstance | null,
  hooks: ValgothArenaHooks
): void {
  if (arena.dawnFxTimer > 0) {
    arena.dawnFxTimer = Math.max(0, arena.dawnFxTimer - dt);
  }
  if (!arena.active) return;

  // 1. 更新 4 根古铜避雷柱状态机与庇护圈回心智
  let playerInSanctuary = false;
  for (const p of arena.pylons) {
    p.pulsePhase += dt * 3.2;
    if (p.state === 'charged') {
      p.timer -= dt;
      if (Math.hypot(playerX - p.x, playerY - p.y) <= VALGOTH_PYLON_SANCTUARY_RADIUS) {
        playerInSanctuary = true;
      }
      if (p.timer <= 0) {
        p.state = 'overloaded';
        p.timer = VALGOTH_PYLON_OVERLOAD_SEC;
        p.maxTimer = VALGOTH_PYLON_OVERLOAD_SEC;
      }
    } else if (p.state === 'overloaded') {
      p.timer -= dt;
      if (p.timer <= 0) {
        p.state = 'idle';
        p.timer = 0;
      }
    }
  }
  if (playerInSanctuary) {
    arena.sanityTickAccum += dt;
    if (arena.sanityTickAccum >= 0.5) {
      arena.sanityTickAccum -= 0.5;
      hooks.shiftSanity(1); // +2 San/s
    }
  } else {
    arena.sanityTickAccum = 0;
  }

  // 2. 更新逆流雷戟光束残影
  for (let i = arena.counterBeams.length - 1; i >= 0; i--) {
    arena.counterBeams[i].timer -= dt;
    if (arena.counterBeams[i].timer <= 0) {
      arena.counterBeams.splice(i, 1);
    }
  }

  // 3. 更新雷极双子球与旋转光栅
  const pair = arena.bipolarPair;
  if (pair) {
    for (const orb of pair.orbs) {
      if (orb.hitFlash > 0) orb.hitFlash = Math.max(0, orb.hitFlash - dt);
    }
    if (pair.telegraphTimer > 0) {
      pair.telegraphTimer = Math.max(0, pair.telegraphTimer - dt);
    } else {
      pair.timer -= dt;
      pair.angle += 0.42 * dt;
      const cos = Math.cos(pair.angle);
      const sin = Math.sin(pair.angle);
      pair.orbs[0].x = cos * pair.orbitRadius;
      pair.orbs[0].y = sin * pair.orbitRadius;
      pair.orbs[1].x = -cos * pair.orbitRadius;
      pair.orbs[1].y = -sin * pair.orbitRadius;

      pair.damageTick -= dt;
      if (pair.damageTick <= 0 && !playerInSanctuary) {
        const [a, b] = pair.orbs;
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const lenSq = Math.max(1, vx * vx + vy * vy);
        const t = Math.max(0, Math.min(1, ((playerX - a.x) * vx + (playerY - a.y) * vy) / lenSq));
        const px = a.x + vx * t;
        const py = a.y + vy * t;
        if (Math.hypot(playerX - px, playerY - py) <= playerRadius + 14) {
          pair.damageTick = 0.45;
          hooks.damagePlayer(pair.damage, px, py);
        }
      }
      if (pair.timer <= 0) {
        arena.bipolarPair = null;
      }
    }
  }

  // 4. 更新十字雷网棋盘
  const grid = arena.gridStorm;
  if (grid) {
    if (grid.telegraphTimer > 0) {
      grid.telegraphTimer -= dt;
    } else {
      grid.activeTimer -= dt;
      grid.hitTick -= dt;
      if (grid.hitTick <= 0 && !playerInSanctuary) {
        const halfLine = grid.lineWidth * 0.5 + playerRadius * 0.7;
        const hitX = grid.xs.some((lx) => Math.abs(playerX - lx) <= halfLine);
        const hitY = grid.ys.some((ly) => Math.abs(playerY - ly) <= halfLine);
        if (hitX || hitY) {
          grid.hitTick = 0.35;
          hooks.damagePlayer(grid.damage, playerX, playerY);
        }
      }
      if (grid.activeTimer <= 0) {
        arena.gridStorm = null;
      }
    }
  }

  // 5. 更新全屏雷暴（零必吃伤兜底）
  const temp = arena.tempest;
  if (temp) {
    if (temp.precursorTimer > 0) {
      temp.precursorTimer -= dt;
      if (temp.precursorTimer <= 0 && temp.precursorPylonId !== null) {
        const targetPylon = arena.pylons[temp.precursorPylonId];
        if (targetPylon) {
          targetPylon.state = 'charged';
          targetPylon.timer = Math.max(VALGOTH_PYLON_CHARGED_SEC, temp.warningTimer + temp.activeTimer + 0.8);
          targetPylon.maxTimer = targetPylon.timer;
          hooks.playPylonCharge();
          hooks.spawnParticles(targetPylon.x, targetPylon.y - 16, '#ffe066', 16, 160);
          hooks.spawnFloatingText(targetPylon.x, targetPylon.y - 42, '🛡 避雷庇护圈已激活！快进圈！', '#ffe066', 1.25);
        }
        temp.precursorPylonId = null;
      }
    } else if (temp.warningTimer > 0) {
      temp.warningTimer -= dt;
      if (temp.warningTimer <= 0 && !temp.stormPlayed) {
        temp.stormPlayed = true;
        hooks.playSkybreakStorm();
        hooks.addShake(0.35, 7);
      }
    } else {
      temp.activeTimer -= dt;
      temp.tickTimer -= dt;
      if (temp.tickTimer <= 0) {
        temp.tickTimer = 0.38;
        if (!playerInSanctuary) {
          hooks.damagePlayer(temp.damagePerTick, playerX, playerY - 40);
        }
      }
      if (temp.activeTimer <= 0) {
        arena.tempest = null;
      }
    }
  }
}

/** 渲染第 10 层地板圣印、庇护圈、十字雷网、全屏雷暴与 P3 无瞳虚影 */
export function renderValgothArenaFloor(
  ctx: CanvasRenderingContext2D,
  arena: ValgothArenaState,
  halfW: number,
  halfH: number,
  nowSec: number
): void {
  if (!arena.active) return;
  const { seal } = ensureValgothArenaSprites();
  const isP3 = arena.bossPhaseTier >= 3;

  ctx.save();
  // 1. 中央裂穹盲眼地板圣印
  const sealSize = 310;
  const sealPulse = 0.32 + Math.sin(nowSec * 2.4) * 0.08;
  drawCachedGlow(ctx, 0, 0, isP3 ? 210 : 175, isP3 ? '#ffe699' : '#7bf5ff', isP3 ? 0.28 : 0.2);
  if (seal && seal.complete && seal.naturalWidth > 0) {
    ctx.globalAlpha = isP3 ? sealPulse + 0.16 : sealPulse;
    ctx.drawImage(seal, -sealSize / 2, -sealSize / 2, sealSize, sealSize);
  }
  ctx.globalAlpha = 1;

  // 2. P3 上空半透明无瞳盲眼虚影
  if (isP3) {
    ctx.save();
    ctx.globalAlpha = 0.16 + Math.sin(nowSec * 3.1) * 0.05;
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -140, 128, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-88, -140);
    ctx.lineTo(88, -140);
    ctx.stroke();
    ctx.restore();
  }

  // 3. 避雷柱庇护圈（charged 态 R=120px）与全屏风暴前兆导雷指示
  for (const p of arena.pylons) {
    if (p.state === 'charged') {
      const ratio = Math.max(0, Math.min(1, p.timer / Math.max(0.1, p.maxTimer)));
      drawCachedRingGlow(ctx, p.x, p.y, VALGOTH_PYLON_SANCTUARY_RADIUS, '#ffd166', 0.34);
      ctx.beginPath();
      ctx.arc(p.x, p.y, VALGOTH_PYLON_SANCTUARY_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 118, 0.13)';
      ctx.fill();
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // 剩余时间弧
      ctx.beginPath();
      ctx.arc(p.x, p.y, VALGOTH_PYLON_SANCTUARY_RADIUS - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      ctx.strokeStyle = '#fff8d6';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (arena.tempest && arena.tempest.precursorPylonId === p.id && arena.tempest.precursorTimer > 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44 + Math.sin(nowSec * 16) * 6, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // 4. 十字雷网棋盘
  const grid = arena.gridStorm;
  if (grid) {
    const isWarning = grid.telegraphTimer > 0;
    const progress = isWarning ? 1 - grid.telegraphTimer / grid.maxTelegraph : 1;
    ctx.save();
    for (const lx of grid.xs) {
      if (isWarning) {
        ctx.fillStyle = `rgba(156, 246, 255, ${0.12 + progress * 0.16})`;
        ctx.fillRect(lx - grid.lineWidth / 2, -halfH, grid.lineWidth, halfH * 2);
        ctx.strokeStyle = '#9cf6ff';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(lx, -halfH);
        ctx.lineTo(lx, halfH);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(180, 248, 255, 0.55)';
        ctx.fillRect(lx - grid.lineWidth / 2, -halfH, grid.lineWidth, halfH * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx - 6, -halfH, 12, halfH * 2);
      }
    }
    for (const ly of grid.ys) {
      if (isWarning) {
        ctx.fillStyle = `rgba(156, 246, 255, ${0.12 + progress * 0.16})`;
        ctx.fillRect(-halfW, ly - grid.lineWidth / 2, halfW * 2, grid.lineWidth);
        ctx.strokeStyle = '#9cf6ff';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(-halfW, ly);
        ctx.lineTo(halfW, ly);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(180, 248, 255, 0.55)';
        ctx.fillRect(-halfW, ly - grid.lineWidth / 2, halfW * 2, grid.lineWidth);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-halfW, ly - 6, halfW * 2, 12);
      }
    }
    ctx.restore();
  }

  // 5. 全屏雷暴预警暗幕与爆发苍白电幕
  const temp = arena.tempest;
  if (temp) {
    if (temp.precursorTimer <= 0 && temp.warningTimer > 0) {
      const ratio = 1 - temp.warningTimer / temp.maxWarning;
      ctx.fillStyle = `rgba(10, 22, 46, ${0.16 + ratio * 0.24})`;
      ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
    } else if (temp.precursorTimer <= 0 && temp.activeTimer > 0) {
      const flicker = 0.22 + Math.abs(Math.sin(nowSec * 28)) * 0.14;
      ctx.fillStyle = `rgba(184, 244, 255, ${flicker})`;
      ctx.fillRect(-halfW, -halfH, halfW * 2, halfH * 2);
    }
  }

  ctx.restore();
}

/** 渲染 4 根古铜避雷柱、雷极双子球与逆流雷戟光束 */
export function renderValgothArenaProps(
  ctx: CanvasRenderingContext2D,
  arena: ValgothArenaState,
  nowSec: number
): void {
  if (!arena.active) return;
  const { pylon: pylonImg } = ensureValgothArenaSprites();

  ctx.save();
  // 1. 4 根古铜避雷柱
  for (const p of arena.pylons) {
    const drawSize = 68;
    if (p.state === 'charged') {
      drawCachedGlow(ctx, p.x, p.y - 16, 46, '#ffe066', 0.65);
    } else if (p.state === 'idle') {
      drawCachedGlow(ctx, p.x, p.y - 16, 26, '#9cf6ff', 0.25 + Math.sin(p.pulsePhase) * 0.1);
    }
    if (pylonImg && pylonImg.complete && pylonImg.naturalWidth > 0) {
      ctx.save();
      if (p.state === 'overloaded') {
        ctx.globalAlpha = 0.52;
      }
      ctx.drawImage(pylonImg, p.x - drawSize / 2, p.y - drawSize * 0.65, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.fillStyle = p.state === 'charged' ? '#ffd166' : p.state === 'overloaded' ? '#5c6470' : '#b8864b';
      ctx.fillRect(p.x - 10, p.y - 34, 20, 44);
    }
    // 过载冷却环
    if (p.state === 'overloaded') {
      const cdRatio = Math.max(0, Math.min(1, p.timer / Math.max(0.1, p.maxTimer)));
      ctx.beginPath();
      ctx.arc(p.x, p.y + 8, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cdRatio));
      ctx.strokeStyle = '#9aa8ba';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // 2. 雷极双子球与旋转光栅
  const pair = arena.bipolarPair;
  if (pair) {
    const [a, b] = pair.orbs;
    ctx.save();
    if (pair.telegraphTimer > 0) {
      ctx.strokeStyle = 'rgba(156, 246, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 9;
      ctx.globalAlpha = 0.48;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();

    for (const orb of pair.orbs) {
      drawCachedGlow(ctx, orb.x, orb.y, 34, '#7bf5ff', 0.55);
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
      ctx.fillStyle = orb.hitFlash > 0 ? '#ffffff' : '#1f3b5c';
      ctx.fill();
      ctx.strokeStyle = '#9cf6ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      // 血条
      const hpPct = Math.max(0, Math.min(1, orb.hp / Math.max(1, orb.maxHp)));
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(orb.x - 18, orb.y - orb.radius - 10, 36, 4);
      ctx.fillStyle = '#7bf5ff';
      ctx.fillRect(orb.x - 18, orb.y - orb.radius - 10, 36 * hpPct, 4);
    }
  }

  // 3. 逆流雷戟光束
  for (const beam of arena.counterBeams) {
    const alpha = Math.max(0, Math.min(1, beam.timer / Math.max(0.05, beam.maxTimer)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = beam.color;
    ctx.lineWidth = beam.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    const midX = (beam.x1 + beam.x2) * 0.5 + Math.sin(nowSec * 45) * 14;
    const midY = (beam.y1 + beam.y2) * 0.5 + Math.cos(nowSec * 45) * 14;
    ctx.lineTo(midX, midY);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, beam.width * 0.35);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/** 击杀瓦尔戈斯瞬间的温暖金白「破晓余晖」屏幕渐亮演出 */
export function renderValgothDawnOverlay(
  ctx: CanvasRenderingContext2D,
  arena: ValgothArenaState,
  canvasW: number,
  canvasH: number
): void {
  if (arena.dawnFxTimer <= 0) return;
  const t = arena.dawnFxTimer / Math.max(0.1, arena.dawnFxMax);
  const alpha = Math.sin(t * Math.PI) * 0.58;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.fillStyle = `rgba(255, 240, 178, ${alpha.toFixed(3)})`;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.restore();
}

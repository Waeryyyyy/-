/**
 * V2.0 六大活体古神惩罚系统（HauntSystem）
 * - 全确定性随机源（统一由调用方传入 rng: () => number）
 * - 每个 Canvas 渲染方法 ctx.save() / ctx.restore() 严格成对闭合
 * - 零宿主/渲染容器依赖，纯 TypeScript 状态与渲染模块
 */

export type HauntId =
  | 'haunt_hunter_cat'      // 贪食影猫：1.8s 扑杀残血怪，但 4.5s 无击杀反咬玩家 -10 HP
  | 'haunt_statue'          // 背视石像：瞄准夹角 <= 45° 定格，背对则 175px/s 猛冲撞伤 14
  | 'haunt_weeping_candle'  // 泣血烛奴：缓慢跟随的移动白蜡烛，挡 1 发敌弹后冷却 5s 重燃，每 3.6s 朝玩家喷 1 枚慢速熔岩球(伤 11)，路径灼烧近身小怪
  | 'haunt_shadow_moth'     // 盗影蛾群：玩家静止 > 1.5s 时脚边钻出 2 只暗紫飞蛾扑向玩家，闪开后 1.4s 自爆重创周围敌怪(伤 48)
  | 'haunt_tolling_debt'    // 断钟余震：每 12s 敲钟在玩家当前脚下生成直径 110px 预警红环(0.9s 后砸落)，敌怪吃 95 真伤+硬直，玩家未躲开吃 16 伤
  | 'haunt_jealous_gaze';   // 窥视之眼：每次触发 onResourcePickup()，墙边亮 0.8s 预警细线后射出穿透光束（敌我通吃：敌 70 / 玩家 14）

export interface HauntDef {
  id: HauntId;
  name: string;
  color: string;
  shortRule: string;
}

export const HAUNT_DEFS: Record<HauntId, HauntDef> = {
  haunt_hunter_cat: {
    id: 'haunt_hunter_cat',
    name: '贪食影猫',
    color: '#c77dff',
    shortRule: '自动扑杀残血怪，4.5s 未击杀反噬自身'
  },
  haunt_statue: {
    id: 'haunt_statue',
    name: '背视石像',
    color: '#dce4f0',
    shortRule: '直视即定身，背对时高速猛冲撞击'
  },
  haunt_weeping_candle: {
    id: 'haunt_weeping_candle',
    name: '泣血烛奴',
    color: '#ff8a5b',
    shortRule: '替挡敌弹并灼怪，每 3.6s 喷熔岩球'
  },
  haunt_shadow_moth: {
    id: 'haunt_shadow_moth',
    name: '盗影蛾群',
    color: '#a855f7',
    shortRule: '静止 1.5s 钻出双蛾，闪开后自爆伤敌'
  },
  haunt_tolling_debt: {
    id: 'haunt_tolling_debt',
    name: '断钟余震',
    color: '#ff4d6d',
    shortRule: '开战4s首敲、此后每7s落红环，敌我皆吃重锤'
  },
  haunt_jealous_gaze: {
    id: 'haunt_jealous_gaze',
    name: '窥视之眼',
    color: '#ffd166',
    shortRule: '拾取资源引墙边预警激光，敌我通吃'
  }
};

export const HAUNT_IDS: HauntId[] = [
  'haunt_hunter_cat',
  'haunt_statue',
  'haunt_weeping_candle',
  'haunt_shadow_moth',
  'haunt_tolling_debt',
  'haunt_jealous_gaze'
];

export const MAX_ACTIVE_HAUNTS = 2;

export interface HauntEnemyRef {
  uid: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  isBoss?: boolean;
}

export interface HauntProjRef {
  x: number;
  y: number;
  radius: number;
}

export interface HauntCallbacks {
  damageEnemy: (uid: number, dmg: number, labelColor: string, text?: string, stunSec?: number) => void;
  damagePlayer: (dmg: number, sourceLabel: string) => void;
  floatText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  playSfx: (kind: 'bite' | 'bell' | 'beam' | 'boom' | 'purify') => void;
  addTrauma: (amount: number) => void;
}

export interface HauntUpdateCtx {
  dt: number;
  roomW: number;
  roomH: number;
  playerX: number;
  playerY: number;
  playerMoving: boolean;
  playerAimAngle: number;
  playerInvuln: boolean;
  isCombatActive: boolean;
  enemies: HauntEnemyRef[];
  enemyProjectiles: HauntProjRef[]; // 只读；返回降序需删除敌弹索引
  rng: () => number;
  callbacks: HauntCallbacks;
}

export interface HauntHudItem {
  id: HauntId;
  name: string;
  color: string;
  timerText?: string;
  urgent?: boolean;
  suppressed?: boolean;
}

interface StatueState {
  active: boolean;
  x: number;
  y: number;
  frozen: boolean;
  hitCd: number;
}

interface WeepingCandleState {
  active: boolean;
  x: number;
  y: number;
  lit: boolean;
  relightCd: number;
  spitCd: number;
  burnCd: number;
  phase: number;
}

interface LavaOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

interface ShadowMoth {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  armed: boolean;
  hitPlayer: boolean;
  phase: number;
}

interface TollingRing {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
}

interface GazeBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  warnTimer: number;
  maxWarn: number;
  flashTimer: number;
  maxFlash: number;
  fired: boolean;
}

const HUNTER_CAT_MAX_TIMER = 4.5;
const STATUE_FREEZE_HALF_ANGLE = 0.78; // ~45°
const STATUE_CHASE_SPEED = 175;
const CANDLE_FOLLOW_SPEED = 66;
const CANDLE_RELIGHT_SEC = 5.0;
const CANDLE_SPIT_SEC = 3.6;
const MOTH_IDLE_TRIGGER = 1.5;
const MOTH_FUSE_SEC = 1.4;
const TOLLING_FIRST_DELAY_SEC = 4.0;
const TOLLING_INTERVAL_SEC = 7.0;
const TOLLING_WARN_SEC = 0.9;
const TOLLING_RADIUS = 48; // 直径 96px，节奏更紧凑且更易走位躲开
const GAZE_WARN_SEC = 0.8;
const GAZE_FLASH_SEC = 0.24;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeAngleDiff(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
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
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export class HauntSystem {
  public activeHaunts: HauntId[] = [];
  public suppressedThisRoom = false;

  private hunterCatTimer = HUNTER_CAT_MAX_TIMER;
  private hunterCatDashCd = 1.8;
  private hunterCatAngle = 0;

  private statue: StatueState | null = null;
  private candle: WeepingCandleState | null = null;
  private lavaOrbs: LavaOrb[] = [];

  private idleTimer = 0;
  private shadowMoths: ShadowMoth[] = [];

  private tollingCd = TOLLING_FIRST_DELAY_SEC;
  private tollingRings: TollingRing[] = [];
  private tollingImpactFlashes: Array<{ x: number; y: number; radius: number; timer: number; maxTimer: number }> = [];

  private gazeBeams: GazeBeam[] = [];
  private animTime = 0;

  public resetRun(): void {
    this.activeHaunts = [];
    this.suppressedThisRoom = false;
    this.clearRoomEntities();
    this.hunterCatTimer = HUNTER_CAT_MAX_TIMER;
    this.hunterCatDashCd = 1.8;
    this.hunterCatAngle = 0;
    this.idleTimer = 0;
    this.tollingCd = TOLLING_FIRST_DELAY_SEC;
    this.animTime = 0;
  }

  public restore(ids: HauntId[]): void {
    this.resetRun();
    if (!Array.isArray(ids)) return;
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!HAUNT_DEFS[id]) continue;
      if (this.activeHaunts.includes(id)) continue;
      if (this.activeHaunts.length >= MAX_ACTIVE_HAUNTS) break;
      this.activeHaunts.push(id);
    }
  }

  public getIds(): HauntId[] {
    return [...this.activeHaunts];
  }

  public has(id: HauntId): boolean {
    return this.activeHaunts.includes(id);
  }

  public addHaunt(id: HauntId): boolean {
    if (!HAUNT_DEFS[id]) return false;
    if (this.activeHaunts.includes(id)) return false;
    if (this.activeHaunts.length >= MAX_ACTIVE_HAUNTS) return false;
    this.activeHaunts.push(id);
    if (id === 'haunt_hunter_cat') {
      this.hunterCatTimer = HUNTER_CAT_MAX_TIMER;
      this.hunterCatDashCd = 1.8;
    } else if (id === 'haunt_tolling_debt') {
      this.tollingCd = TOLLING_FIRST_DELAY_SEC;
    }
    return true;
  }

  public addRandomHaunt(rng: () => number): HauntId | null {
    if (this.activeHaunts.length >= MAX_ACTIVE_HAUNTS) return null;
    const pool = HAUNT_IDS.filter((id) => !this.activeHaunts.includes(id));
    if (pool.length === 0) return null;
    const pick = pool[Math.floor(rng() * pool.length)] ?? pool[0];
    return this.addHaunt(pick) ? pick : null;
  }

  public purifyOldest(): HauntId | null {
    if (this.activeHaunts.length === 0) return null;
    const removed = this.activeHaunts.shift() ?? null;
    if (removed === 'haunt_statue') this.statue = null;
    if (removed === 'haunt_weeping_candle') {
      this.candle = null;
      this.lavaOrbs = [];
    }
    if (removed === 'haunt_shadow_moth') {
      this.shadowMoths = [];
      this.idleTimer = 0;
    }
    if (removed === 'haunt_tolling_debt') {
      this.tollingRings = [];
      this.tollingImpactFlashes = [];
    }
    if (removed === 'haunt_jealous_gaze') {
      this.gazeBeams = [];
    }
    return removed;
  }

  public suppressForCurrentRoom(): boolean {
    if (this.activeHaunts.length === 0 || this.suppressedThisRoom) return false;
    this.suppressedThisRoom = true;
    this.clearRoomEntities();
    return true;
  }

  private clearRoomEntities(): void {
    this.statue = null;
    this.candle = null;
    this.lavaOrbs = [];
    this.shadowMoths = [];
    this.tollingRings = [];
    this.tollingImpactFlashes = [];
    this.gazeBeams = [];
    this.idleTimer = 0;
  }

  public enterRoom(
    isCombatRoom: boolean,
    roomW: number,
    roomH: number,
    rng: () => number
  ): void {
    this.suppressedThisRoom = false;
    this.clearRoomEntities();
    if (!isCombatRoom || this.activeHaunts.length === 0) return;

    this.hunterCatTimer = HUNTER_CAT_MAX_TIMER;
    this.hunterCatDashCd = 1.6;
    this.tollingCd = TOLLING_FIRST_DELAY_SEC;

    if (this.has('haunt_statue')) {
      const signX = rng() < 0.5 ? -1 : 1;
      const signY = rng() < 0.5 ? -1 : 1;
      const sx = signX * Math.max(115, Math.min(roomW * 0.36, roomW / 2 - 64));
      const sy = signY * Math.max(85, Math.min(roomH * 0.32, roomH / 2 - 64));
      this.statue = {
        active: true,
        x: sx,
        y: sy,
        frozen: false,
        hitCd: 0
      };
    }

    if (this.has('haunt_weeping_candle')) {
      this.candle = {
        active: true,
        x: clamp((rng() - 0.5) * 140, -roomW / 2 + 64, roomW / 2 - 64),
        y: clamp((rng() - 0.5) * 90, -roomH / 2 + 64, roomH / 2 - 64),
        lit: true,
        relightCd: 0,
        spitCd: CANDLE_SPIT_SEC,
        burnCd: 0.45,
        phase: rng() * Math.PI * 2
      };
    }
  }

  public onEnemyKilled(): void {
    if (this.has('haunt_hunter_cat')) {
      this.hunterCatTimer = HUNTER_CAT_MAX_TIMER;
    }
  }

  public onResourcePickup(
    px: number,
    py: number,
    roomW: number,
    roomH: number,
    rng: () => number
  ): void {
    if (this.suppressedThisRoom || !this.has('haunt_jealous_gaze')) return;

    const halfW = roomW / 2 - 18;
    const halfH = roomH / 2 - 18;
    const side = Math.floor(rng() * 4);
    let x1 = 0;
    let y1 = 0;
    if (side === 0) {
      x1 = -halfW;
      y1 = clamp(py + (rng() - 0.5) * 60, -halfH, halfH);
    } else if (side === 1) {
      x1 = halfW;
      y1 = clamp(py + (rng() - 0.5) * 60, -halfH, halfH);
    } else if (side === 2) {
      x1 = clamp(px + (rng() - 0.5) * 80, -halfW, halfW);
      y1 = -halfH;
    } else {
      x1 = clamp(px + (rng() - 0.5) * 80, -halfW, halfW);
      y1 = halfH;
    }

    const dx = px - x1;
    const dy = py - y1;
    const len = Math.hypot(dx, dy) || 1;
    const beamLen = Math.hypot(roomW, roomH) + 80;
    const x2 = x1 + (dx / len) * beamLen;
    const y2 = y1 + (dy / len) * beamLen;

    this.gazeBeams.push({
      x1,
      y1,
      x2,
      y2,
      warnTimer: GAZE_WARN_SEC,
      maxWarn: GAZE_WARN_SEC,
      flashTimer: GAZE_FLASH_SEC,
      maxFlash: GAZE_FLASH_SEC,
      fired: false
    });
  }

  public update(ctx: HauntUpdateCtx): number[] {
    const {
      dt,
      roomW,
      roomH,
      playerX,
      playerY,
      playerMoving,
      playerAimAngle,
      playerInvuln,
      isCombatActive,
      enemies,
      enemyProjectiles,
      rng,
      callbacks
    } = ctx;

    this.animTime += dt;
    if (this.suppressedThisRoom || this.activeHaunts.length === 0) return [];

    const removedProj = new Set<number>();

    // 1. 贪食影猫：1.8s 扑杀残血怪，4.5s 无击杀反咬玩家 -10 HP
    if (this.has('haunt_hunter_cat')) {
      this.hunterCatAngle += dt * 2.55;
      if (isCombatActive && enemies.length > 0) {
        this.hunterCatTimer = Math.max(0, this.hunterCatTimer - dt);
        this.hunterCatDashCd -= dt;
        if (this.hunterCatDashCd <= 0) {
          this.hunterCatDashCd = 1.8;
          const prey = this.findLowestHpEnemy(enemies);
          if (prey) {
            callbacks.damageEnemy(prey.uid, 38, '#c77dff', '影猫扑杀');
            callbacks.floatText(prey.x, prey.y - 24, '🐾 影猫撕咬', '#d980ff', 0.92);
          }
        }
        if (this.hunterCatTimer <= 0) {
          this.hunterCatTimer = HUNTER_CAT_MAX_TIMER;
          if (!playerInvuln) {
            callbacks.damagePlayer(10, '贪食影猫');
          }
          callbacks.playSfx('bite');
          callbacks.addTrauma(0.24);
          callbacks.floatText(playerX, playerY - 34, '😼 影猫饥噬 -10', '#d980ff', 1.1);
        }
      }
    }

    // 2. 背视石像：瞄准夹角 <= 45° 定格，背对则 175px/s 猛冲撞伤 14
    if (this.statue && this.statue.active && isCombatActive) {
      const st = this.statue;
      if (st.hitCd > 0) st.hitCd = Math.max(0, st.hitCd - dt);

      const angleToStatue = Math.atan2(st.y - playerY, st.x - playerX);
      st.frozen = normalizeAngleDiff(angleToStatue, playerAimAngle) <= STATUE_FREEZE_HALF_ANGLE;

      if (!st.frozen) {
        const dx = playerX - st.x;
        const dy = playerY - st.y;
        const dist = Math.hypot(dx, dy) || 1;
        st.x = clamp(st.x + (dx / dist) * STATUE_CHASE_SPEED * dt, -roomW / 2 + 34, roomW / 2 - 34);
        st.y = clamp(st.y + (dy / dist) * STATUE_CHASE_SPEED * dt, -roomH / 2 + 34, roomH / 2 - 34);

        if (st.hitCd <= 0 && dist < 26) {
          if (!playerInvuln) {
            callbacks.damagePlayer(14, '背视石像');
          }
          callbacks.playSfx('bite');
          callbacks.addTrauma(0.28);
          callbacks.floatText(playerX, playerY - 36, '🗿 背视重撞 -14', '#dce4f0', 1.1);
          st.x = clamp(st.x - (dx / dist) * 66, -roomW / 2 + 34, roomW / 2 - 34);
          st.y = clamp(st.y - (dy / dist) * 66, -roomH / 2 + 34, roomH / 2 - 34);
          st.hitCd = 1.1;
        }
      }
    }

    // 3. 泣血烛奴：慢速跟随白蜡烛，挡 1 发敌弹后冷却 5s 重燃，每 3.6s 喷慢速熔岩球(伤 11)，路径灼烧小怪
    if (this.candle && this.candle.active && isCombatActive) {
      const c = this.candle;
      c.phase += dt * 7.2;

      const dx = playerX - c.x;
      const dy = playerY - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 58) {
        c.x = clamp(c.x + (dx / dist) * CANDLE_FOLLOW_SPEED * dt, -roomW / 2 + 32, roomW / 2 - 32);
        c.y = clamp(c.y + (dy / dist) * CANDLE_FOLLOW_SPEED * dt, -roomH / 2 + 32, roomH / 2 - 32);
      }

      if (c.lit) {
        // 挡 1 发敌弹
        for (let pIdx = 0; pIdx < enemyProjectiles.length; pIdx++) {
          if (removedProj.has(pIdx)) continue;
          const ep = enemyProjectiles[pIdx];
          if (Math.hypot(ep.x - c.x, ep.y - c.y) <= 17 + ep.radius) {
            removedProj.add(pIdx);
            c.lit = false;
            c.relightCd = CANDLE_RELIGHT_SEC;
            callbacks.floatText(c.x, c.y - 20, '🕯 烛火熄灭', '#ffd6a5', 0.88);
            break;
          }
        }

        // 路径灼烧近身小怪
        c.burnCd -= dt;
        if (c.lit && c.burnCd <= 0) {
          c.burnCd = 0.55;
          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const e = enemies[eIdx];
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - c.x, e.y - c.y) <= 34 + e.radius) {
              callbacks.damageEnemy(e.uid, 12, '#ff8a5b', '烛灼');
            }
          }
        }

        // 每 3.6s 朝玩家喷 1 枚慢速熔岩球(伤 11)
        c.spitCd -= dt;
        if (c.lit && c.spitCd <= 0) {
          c.spitCd = CANDLE_SPIT_SEC;
          const spd = 155;
          this.lavaOrbs.push({
            x: c.x,
            y: c.y - 8,
            vx: (dx / dist) * spd,
            vy: (dy / dist) * spd,
            radius: 9,
            life: 4.0
          });
        }
      } else {
        c.relightCd -= dt;
        if (c.relightCd <= 0) {
          c.lit = true;
          c.spitCd = CANDLE_SPIT_SEC * 0.65;
          callbacks.floatText(c.x, c.y - 20, '🕯 烛奴重燃', '#ff9f68', 0.9);
        }
      }
    }

    // 熔岩球更新
    const halfW = roomW / 2 - 14;
    const halfH = roomH / 2 - 14;
    for (let i = this.lavaOrbs.length - 1; i >= 0; i--) {
      const orb = this.lavaOrbs[i];
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
      let remove = orb.life <= 0 || Math.abs(orb.x) > halfW || Math.abs(orb.y) > halfH;
      if (!remove && !playerInvuln && Math.hypot(playerX - orb.x, playerY - orb.y) <= orb.radius + 13) {
        callbacks.damagePlayer(11, '泣血熔岩球');
        remove = true;
      }
      if (remove) {
        this.lavaOrbs.splice(i, 1);
      }
    }

    // 4. 盗影蛾群：静止 > 1.5s 脚边钻出 2 只暗紫飞蛾扑向玩家，闪开后 1.4s 自爆重创敌怪(伤 48)
    if (this.has('haunt_shadow_moth') && isCombatActive) {
      if (!playerMoving) {
        this.idleTimer += dt;
        if (this.idleTimer >= MOTH_IDLE_TRIGGER) {
          this.idleTimer = 0;
          for (let k = 0; k < 2; k++) {
            const ang = rng() * Math.PI * 2;
            this.shadowMoths.push({
              x: playerX + Math.cos(ang) * 44,
              y: playerY + Math.sin(ang) * 44,
              vx: 0,
              vy: 0,
              life: MOTH_FUSE_SEC,
              armed: true,
              hitPlayer: false,
              phase: ang
            });
          }
          callbacks.floatText(playerX, playerY - 34, '🦋 盗影蛾袭!', '#c084fc', 0.95);
        }
      } else {
        this.idleTimer = Math.max(0, this.idleTimer - dt * 1.6);
      }
    }

    for (let i = this.shadowMoths.length - 1; i >= 0; i--) {
      const m = this.shadowMoths[i];
      m.life -= dt;
      m.phase += dt * 18;

      const dx = playerX - m.x;
      const dy = playerY - m.y;
      const dist = Math.hypot(dx, dy) || 1;
      const desiredSpd = 168;
      const steer = clamp(dt * 4.5, 0, 1);
      m.vx += ((dx / dist) * desiredSpd - m.vx) * steer;
      m.vy += ((dy / dist) * desiredSpd - m.vy) * steer;
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      if (!m.hitPlayer && !playerInvuln && dist <= 18) {
        m.hitPlayer = true;
        callbacks.damagePlayer(9, '盗影蛾群');
        callbacks.playSfx('bite');
        this.shadowMoths.splice(i, 1);
        continue;
      }

      if (m.life <= 0) {
        // 闪开后原地自爆重创周围敌怪（伤 48）
        const boomR = 88;
        let hitAny = false;
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const e = enemies[eIdx];
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - m.x, e.y - m.y) <= boomR + e.radius) {
            callbacks.damageEnemy(e.uid, 48, '#c084fc', '蛾爆');
            hitAny = true;
          }
        }
        callbacks.playSfx('boom');
        callbacks.addTrauma(hitAny ? 0.2 : 0.1);
        this.tollingImpactFlashes.push({
          x: m.x,
          y: m.y,
          radius: boomR * 0.72,
          timer: 0.22,
          maxTimer: 0.22
        });
        this.shadowMoths.splice(i, 1);
      }
    }

    // 5. 断钟余震：每 12s 敲钟在玩家当前脚下生成直径 110px 红环(0.9s 后砸落)，敌 95 真伤+硬直，玩家 16 伤
    if (this.has('haunt_tolling_debt') && isCombatActive) {
      this.tollingCd -= dt;
      if (this.tollingCd <= 0) {
        this.tollingCd = TOLLING_INTERVAL_SEC;
        this.tollingRings.push({
          x: playerX,
          y: playerY,
          radius: TOLLING_RADIUS,
          timer: TOLLING_WARN_SEC,
          maxTimer: TOLLING_WARN_SEC
        });
        callbacks.playSfx('bell');
        callbacks.floatText(playerX, playerY - 40, '🔔 断钟将落!', '#ff4d6d', 1.05);
      }
    }

    for (let i = this.tollingRings.length - 1; i >= 0; i--) {
      const r = this.tollingRings[i];
      r.timer -= dt;
      if (r.timer <= 0) {
        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const e = enemies[eIdx];
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - r.x, e.y - r.y) <= r.radius + e.radius) {
            callbacks.damageEnemy(e.uid, 95, '#ff4d6d', '断钟重锤', 0.85);
          }
        }
        if (!playerInvuln && Math.hypot(playerX - r.x, playerY - r.y) <= r.radius + 10) {
          callbacks.damagePlayer(16, '断钟余震');
        }
        callbacks.playSfx('boom');
        callbacks.addTrauma(0.35);
        this.tollingImpactFlashes.push({
          x: r.x,
          y: r.y,
          radius: r.radius,
          timer: 0.28,
          maxTimer: 0.28
        });
        this.tollingRings.splice(i, 1);
      }
    }

    for (let i = this.tollingImpactFlashes.length - 1; i >= 0; i--) {
      this.tollingImpactFlashes[i].timer -= dt;
      if (this.tollingImpactFlashes[i].timer <= 0) {
        this.tollingImpactFlashes.splice(i, 1);
      }
    }

    // 6. 窥视之眼：预警 0.8s 后射出穿透光束（敌 70 / 玩家 14）
    for (let i = this.gazeBeams.length - 1; i >= 0; i--) {
      const g = this.gazeBeams[i];
      if (!g.fired) {
        g.warnTimer -= dt;
        if (g.warnTimer <= 0) {
          g.fired = true;
          for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
            const e = enemies[eIdx];
            if (e.hp <= 0) continue;
            if (pointToSegmentDist(e.x, e.y, g.x1, g.y1, g.x2, g.y2) <= 14 + e.radius) {
              callbacks.damageEnemy(e.uid, 70, '#ffd166', '窥视穿光');
            }
          }
          if (!playerInvuln && pointToSegmentDist(playerX, playerY, g.x1, g.y1, g.x2, g.y2) <= 16) {
            callbacks.damagePlayer(14, '窥视之眼');
          }
          callbacks.playSfx('beam');
          callbacks.addTrauma(0.22);
        }
      } else {
        g.flashTimer -= dt;
        if (g.flashTimer <= 0) {
          this.gazeBeams.splice(i, 1);
        }
      }
    }

    return Array.from(removedProj).sort((a, b) => b - a);
  }

  public renderFloor(ctx: CanvasRenderingContext2D): void {
    if (this.suppressedThisRoom || this.activeHaunts.length === 0) return;
    ctx.save();

    // 1. 断钟余震预警红环
    for (let i = 0; i < this.tollingRings.length; i++) {
      const r = this.tollingRings[i];
      const progress = clamp(1 - r.timer / r.maxTimer, 0, 1);
      ctx.fillStyle = `rgba(255, 58, 92, ${(0.1 + progress * 0.24).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 92, 122, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      // 收缩内圈提示落地瞬间
      ctx.strokeStyle = 'rgba(255, 224, 180, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(4, r.radius * (1 - progress)), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. 冲击波扩散闪圈（断钟落锤 / 飞蛾自爆）
    for (let i = 0; i < this.tollingImpactFlashes.length; i++) {
      const f = this.tollingImpactFlashes[i];
      const alpha = clamp(f.timer / f.maxTimer, 0, 1);
      ctx.strokeStyle = `rgba(255, 198, 130, ${(alpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * (1.05 - alpha * 0.15), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 窥视之眼预警细线与穿透光束闪烁
    for (let i = 0; i < this.gazeBeams.length; i++) {
      const g = this.gazeBeams[i];
      if (!g.fired) {
        const p = clamp(1 - g.warnTimer / g.maxWarn, 0, 1);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 209, 102, ${(0.35 + p * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1.4 + p * 1.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(g.x1, g.y1);
        ctx.lineTo(g.x2, g.y2);
        ctx.stroke();
        ctx.restore();
      } else {
        const alpha = clamp(g.flashTimer / g.maxFlash, 0, 1);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * 0.88;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 14 * alpha + 4;
        ctx.beginPath();
        ctx.moveTo(g.x1, g.y1);
        ctx.lineTo(g.x2, g.y2);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#fff9e6';
        ctx.lineWidth = 5 * alpha + 2;
        ctx.beginPath();
        ctx.moveTo(g.x1, g.y1);
        ctx.lineTo(g.x2, g.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  public renderEntities(ctx: CanvasRenderingContext2D, px: number, py: number): void {
    if (this.suppressedThisRoom || this.activeHaunts.length === 0) return;
    ctx.save();

    // 1. 贪食影猫（绕玩家奔跑，饥饿 < 1.5s 泛猩紫预警）
    if (this.has('haunt_hunter_cat')) {
      const orbitR = 46;
      const cx = px + Math.cos(this.hunterCatAngle) * orbitR;
      const cy = py + Math.sin(this.hunterCatAngle) * orbitR;
      const hungry = this.hunterCatTimer < 1.5;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = hungry ? 'rgba(196, 56, 255, 0.36)' : 'rgba(130, 64, 210, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, hungry ? 15 : 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b1026';
      ctx.beginPath();
      ctx.ellipse(0, 2, 9, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(-9, -10);
      ctx.lineTo(-2, -4);
      ctx.moveTo(7, -2);
      ctx.lineTo(9, -10);
      ctx.lineTo(2, -4);
      ctx.fill();

      ctx.fillStyle = hungry ? '#ff4d6d' : '#e0aaff';
      ctx.fillRect(-4.5, -2, 2.6, 2.2);
      ctx.fillRect(2, -2, 2.6, 2.2);
      ctx.restore();
    }

    // 2. 背视石像（直视时头顶 👁 定格符文，追踪时泛红光）
    if (this.statue && this.statue.active) {
      const st = this.statue;
      ctx.save();
      ctx.translate(st.x, st.y);

      if (!st.frozen) {
        ctx.fillStyle = 'rgba(255, 48, 80, 0.12)';
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 64, 96, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = st.frozen ? '#cfd7e3' : '#ead4dc';
      ctx.beginPath();
      ctx.roundRect(-11, -18, 22, 30, 4);
      ctx.fill();
      ctx.strokeStyle = st.frozen ? '#7e8fa8' : '#ff4d6d';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = st.frozen ? '#4d5b70' : '#ff2e55';
      ctx.fillRect(-5, -10, 3, 3);
      ctx.fillRect(2, -10, 3, 3);

      if (st.frozen) {
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#9ff5ff';
        ctx.fillText('👁', 0, -28);
      }
      ctx.restore();
    }

    // 3. 泣血烛奴
    if (this.candle && this.candle.active) {
      const c = this.candle;
      const flicker = Math.sin(c.phase) * 1.4;

      if (c.lit) {
        ctx.fillStyle = 'rgba(255, 118, 56, 0.12)';
        ctx.beginPath();
        ctx.arc(c.x, c.y - 8, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 168, 92, 0.22)';
        ctx.beginPath();
        ctx.arc(c.x, c.y - 8, 17, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 8, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.lit ? '#f2e8d8' : '#7a7270';
      ctx.fillRect(c.x - 5, c.y - 10, 10, 16);
      // 血蜡滴纹
      ctx.fillStyle = '#c83e4d';
      ctx.fillRect(c.x - 3, c.y - 10, 2, 7);
      ctx.fillRect(c.x + 2, c.y - 10, 2, 5);

      if (c.lit) {
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.ellipse(c.x + flicker * 0.3, c.y - 15, 4.5, 6.5 + flicker * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.ellipse(c.x + flicker * 0.15, c.y - 14, 2.1, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. 熔岩球（V2.8 三层同心柔光，零 DOM / 零每帧 Gradient）
    for (let i = 0; i < this.lavaOrbs.length; i++) {
      const orb = this.lavaOrbs[i];
      ctx.fillStyle = 'rgba(200, 48, 20, 0.24)';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 107, 53, 0.78)';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, orb.radius + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3bf';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, Math.max(2, orb.radius * 0.52), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 盗影飞蛾
    for (let i = 0; i < this.shadowMoths.length; i++) {
      const m = this.shadowMoths[i];
      const flap = Math.sin(m.phase) * 0.55;
      const pulse = m.life < 0.45 ? 0.5 + 0.5 * Math.sin(this.animTime * 42) : 0;
      const heading = Math.atan2(m.vy, m.vx);

      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(heading);
      ctx.fillStyle = pulse > 0.5 ? '#ff75a0' : '#a855f7';
      ctx.beginPath();
      ctx.ellipse(-2, -6 + flap * 3, 6.8, 4.2, -0.45 + flap, 0, Math.PI * 2);
      ctx.ellipse(-2, 6 - flap * 3, 6.8, 4.2, 0.45 - flap, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5e1ff';
      ctx.beginPath();
      ctx.ellipse(1, 0, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  public getHudItems(): HauntHudItem[] {
    const items: HauntHudItem[] = [];
    for (let i = 0; i < this.activeHaunts.length; i++) {
      const id = this.activeHaunts[i];
      const def = HAUNT_DEFS[id];
      const item: HauntHudItem = {
        id,
        name: def.name,
        color: def.color,
        suppressed: this.suppressedThisRoom
      };
      if (!this.suppressedThisRoom) {
        if (id === 'haunt_hunter_cat') {
          item.timerText = `${this.hunterCatTimer.toFixed(1)}s`;
          item.urgent = this.hunterCatTimer < 1.5;
        } else if (id === 'haunt_statue' && this.statue) {
          item.timerText = this.statue.frozen ? '定格' : '追击';
          item.urgent = !this.statue.frozen;
        } else if (id === 'haunt_weeping_candle' && this.candle) {
          item.timerText = this.candle.lit ? '燃' : `${this.candle.relightCd.toFixed(0)}s`;
        } else if (id === 'haunt_tolling_debt') {
          item.timerText = `${Math.ceil(this.tollingCd)}s`;
          item.urgent = this.tollingCd < 2.2 || this.tollingRings.length > 0;
        }
      }
      items.push(item);
    }
    return items;
  }

  private findLowestHpEnemy(enemies: HauntEnemyRef[]): HauntEnemyRef | null {
    let best: HauntEnemyRef | null = null;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.hp <= 0) continue;
      if (!best || e.hp < best.hp) {
        best = e;
      }
    }
    return best;
  }
}

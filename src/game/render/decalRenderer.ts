/**
 * 暗黑哥特战斗地面战痕与击杀消散残影渲染器（纯视觉模块，零玩法耦合）
 *
 * 设计约束：
 * 1. 严格零裸随机数调用，所有随机形态均由确定性种子哈希生成；
 * 2. 地面残痕采用固定上限环形缓冲（MAX_DECALS = 120），优先淘汰普通旧痕并保留 Boss 裂印；
 * 3. 低饱和暗暖色盘（焦炭/暗绛/冷霜/古铜/浅青雷印），绝不抢夺高对比敌方弹幕与人物可读性；
 * 4. 完整尊重 reduceFlash 无障碍开关，ctx.save/restore 严格成对闭合。
 */

export type DecalKind =
  | 'scorch'
  | 'frost'
  | 'lightning'
  | 'slash'
  | 'ichor'
  | 'bone'
  | 'boss_seal'
  | 'footstep';

export interface DecalEntry {
  kind: DecalKind;
  x: number;
  y: number;
  radius: number;
  angle: number;
  seed: number;
  life: number;
  maxLife: number;
  /** 持久战痕（切房前不自然消失，仅随上限淘汰） */
  persistent: boolean;
  /** 受保护标记（如 Boss 陨落裂印，避免被普通碎痕挤掉） */
  pinned?: boolean;
}

export interface DeathGhostEntry {
  x: number;
  y: number;
  radius: number;
  color: string;
  isBoss: boolean;
  isElite: boolean;
  life: number;
  maxLife: number;
  seed: number;
  dirX: number;
  dirY: number;
}

export interface AddDecalOptions {
  radius?: number;
  angle?: number;
  seed?: number;
  maxLife?: number;
  persistent?: boolean;
  pinned?: boolean;
}

export interface AddDeathGhostOptions {
  x: number;
  y: number;
  radius: number;
  color: string;
  isBoss?: boolean;
  isElite?: boolean;
  dirX?: number;
  dirY?: number;
  seed?: number;
}

/** 确定性伪随机哈希 [0, 1) */
function detHash(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export const MAX_COMBAT_DECALS = 120;
export const MAX_DEATH_GHOSTS = 36;

export class CombatDecalManager {
  private decals: DecalEntry[] = [];
  private ghosts: DeathGhostEntry[] = [];
  private seq = 1;

  public clear(): void {
    this.decals.length = 0;
    this.ghosts.length = 0;
  }

  public getDecalCount(): number {
    return this.decals.length;
  }

  public getGhostCount(): number {
    return this.ghosts.length;
  }

  public addDecal(kind: DecalKind, x: number, y: number, opts: AddDecalOptions = {}): void {
    const seed = opts.seed ?? this.seq++ * 1.6180339;
    const isFoot = kind === 'footstep';
    const persistent = opts.persistent ?? (!isFoot && kind !== 'slash');
    const maxLife = opts.maxLife ?? (isFoot ? 2.2 : kind === 'slash' ? 14 : 999);
    const defaultRadius =
      kind === 'boss_seal'
        ? 56
        : kind === 'scorch'
        ? 26
        : kind === 'frost'
        ? 28
        : kind === 'lightning'
        ? 26
        : kind === 'ichor'
        ? 18
        : kind === 'bone'
        ? 14
        : kind === 'slash'
        ? 22
        : 6;

    // 脚印与碎骨过多时，优先挤掉最老的普通未锁定残痕
    if (this.decals.length >= MAX_COMBAT_DECALS) {
      const evictIdx = this.decals.findIndex((d) => !d.pinned);
      if (evictIdx >= 0) {
        this.decals.splice(evictIdx, 1);
      } else {
        this.decals.shift();
      }
    }

    this.decals.push({
      kind,
      x,
      y,
      radius: opts.radius ?? defaultRadius,
      angle: opts.angle ?? detHash(seed + 4.1) * Math.PI * 2,
      seed,
      life: maxLife,
      maxLife,
      persistent,
      pinned: opts.pinned ?? kind === 'boss_seal'
    });
  }

  public addDeathGhost(opts: AddDeathGhostOptions): void {
    if (this.ghosts.length >= MAX_DEATH_GHOSTS) {
      this.ghosts.shift();
    }
    const isBoss = Boolean(opts.isBoss);
    const isElite = Boolean(opts.isElite);
    const maxLife = isBoss ? 0.68 : isElite ? 0.42 : 0.28;
    const seed = opts.seed ?? this.seq++ * 2.7182818;
    this.ghosts.push({
      x: opts.x,
      y: opts.y,
      radius: Math.max(8, opts.radius),
      color: opts.color,
      isBoss,
      isElite,
      life: maxLife,
      maxLife,
      seed,
      dirX: opts.dirX ?? 0,
      dirY: opts.dirY ?? 0
    });
  }

  public update(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      if (!d.persistent) {
        d.life -= safeDt;
        if (d.life <= 0) {
          this.decals.splice(i, 1);
        }
      }
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= safeDt;
      if (g.life <= 0) {
        this.ghosts.splice(i, 1);
      }
    }
  }

  /** 在房间地板之上、阴影与实体之下绘制地面持久战痕 */
  public renderFloorDecals(ctx: CanvasRenderingContext2D, reduceFlash = false): void {
    if (this.decals.length === 0) return;
    for (let i = 0; i < this.decals.length; i++) {
      const d = this.decals[i];
      const fade = d.persistent ? 1 : Math.max(0, Math.min(1, d.life / Math.max(0.01, d.maxLife)));
      ctx.save();
      ctx.translate(Math.round(d.x), Math.round(d.y));
      ctx.rotate(d.angle);

      switch (d.kind) {
        case 'footstep': {
          ctx.globalAlpha = fade * 0.24;
          ctx.fillStyle = '#0e0b0b';
          ctx.beginPath();
          ctx.ellipse(0, 0, d.radius * 0.85, d.radius * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(214, 194, 162, 0.16)';
          ctx.beginPath();
          ctx.ellipse(-1, -1, d.radius * 0.45, d.radius * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'scorch': {
          const r = d.radius;
          const g = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
          g.addColorStop(0, 'rgba(10, 7, 7, 0.62)');
          g.addColorStop(0.55, 'rgba(30, 18, 14, 0.36)');
          g.addColorStop(1, 'rgba(18, 11, 9, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.12, r * 0.86, 0, 0, Math.PI * 2);
          ctx.fill();
          // 焦裂辐射细纹
          ctx.strokeStyle = 'rgba(14, 9, 8, 0.52)';
          ctx.lineWidth = 1.4;
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + detHash(d.seed + k * 3.3) * 0.6;
            const len = r * (0.48 + detHash(d.seed + k * 7.1) * 0.48);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len * 0.82);
            ctx.stroke();
          }
          // 极暗余炭微点（避免刺眼）
          if (!reduceFlash) {
            ctx.fillStyle = 'rgba(202, 102, 42, 0.28)';
            for (let k = 0; k < 3; k++) {
              const a = detHash(d.seed + 21 + k * 5) * Math.PI * 2;
              const rr = r * (0.14 + detHash(d.seed + 31 + k * 3) * 0.34);
              ctx.fillRect(Math.round(Math.cos(a) * rr), Math.round(Math.sin(a) * rr * 0.8), 2, 2);
            }
          }
          break;
        }
        case 'frost': {
          const r = d.radius;
          ctx.globalAlpha = 0.42;
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
          g.addColorStop(0, 'rgba(154, 214, 224, 0.34)');
          g.addColorStop(0.65, 'rgba(84, 134, 152, 0.16)');
          g.addColorStop(1, 'rgba(40, 70, 88, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.1, r * 0.84, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(186, 228, 236, 0.48)';
          ctx.lineWidth = 1.2;
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const len = r * (0.55 + detHash(d.seed + k * 2.9) * 0.4);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len * 0.82);
            ctx.stroke();
          }
          break;
        }
        case 'lightning': {
          const r = d.radius;
          ctx.fillStyle = 'rgba(10, 12, 16, 0.48)';
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.72, r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = reduceFlash ? 'rgba(130, 180, 192, 0.32)' : 'rgba(132, 228, 240, 0.42)';
          ctx.lineWidth = 1.3;
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * Math.PI * 2 + detHash(d.seed + k * 4.7) * 0.8;
            const mid = r * 0.48;
            const end = r * (0.85 + detHash(d.seed + k * 8.1) * 0.3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(
              Math.cos(a + 0.18) * mid,
              Math.sin(a + 0.18) * mid * 0.8
            );
            ctx.lineTo(Math.cos(a) * end, Math.sin(a) * end * 0.8);
            ctx.stroke();
          }
          break;
        }
        case 'slash': {
          const r = d.radius;
          ctx.globalAlpha = fade * 0.52;
          ctx.strokeStyle = '#0d0909';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(-r, -2);
          ctx.quadraticCurveTo(0, -r * 0.25, r, 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(220, 200, 164, 0.32)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-r * 0.85, -3);
          ctx.quadraticCurveTo(0, -r * 0.26, r * 0.85, 1);
          ctx.stroke();
          break;
        }
        case 'ichor': {
          const r = d.radius;
          // 暗绛墨血主滩 + 周边小飞溅，低饱和契合暗黑石砖
          ctx.fillStyle = 'rgba(78, 22, 28, 0.46)';
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.92, r * 0.64, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(34, 12, 16, 0.42)';
          ctx.beginPath();
          ctx.ellipse(2, 1, r * 0.48, r * 0.32, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(92, 26, 32, 0.38)';
          for (let k = 0; k < 4; k++) {
            const a = detHash(d.seed + k * 6.3) * Math.PI * 2;
            const dist = r * (0.75 + detHash(d.seed + 10 + k * 2.9) * 0.62);
            const dotR = 2 + detHash(d.seed + 20 + k * 1.7) * 3;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist * 0.72, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'bone': {
          const r = d.radius;
          ctx.fillStyle = 'rgba(204, 190, 162, 0.56)';
          for (let k = 0; k < 3; k++) {
            const a = detHash(d.seed + k * 9.3) * Math.PI * 2;
            const dist = k === 0 ? 0 : r * (0.45 + detHash(d.seed + 5 + k) * 0.45);
            const bx = Math.cos(a) * dist;
            const by = Math.sin(a) * dist * 0.7;
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(detHash(d.seed + 17 + k * 3) * Math.PI);
            ctx.fillRect(-4, -1.5, 8, 3);
            ctx.fillStyle = 'rgba(18, 12, 12, 0.35)';
            ctx.fillRect(-4, 1, 8, 1);
            ctx.fillStyle = 'rgba(204, 190, 162, 0.56)';
            ctx.restore();
          }
          break;
        }
        case 'boss_seal': {
          const r = d.radius;
          // 首领陨落后的焦黑圣印残环，留作通关拍照记忆点
          const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15);
          g.addColorStop(0, 'rgba(10, 6, 8, 0.7)');
          g.addColorStop(0.55, 'rgba(42, 22, 24, 0.44)');
          g.addColorStop(1, 'rgba(14, 9, 10, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.15, r * 0.88, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = reduceFlash ? 'rgba(168, 134, 82, 0.34)' : 'rgba(218, 174, 98, 0.48)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.76, r * 0.58, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(12, 8, 8, 0.68)';
          ctx.lineWidth = 1.8;
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + detHash(d.seed + k * 2.1) * 0.4;
            const len = r * (0.65 + detHash(d.seed + k * 5.7) * 0.45);
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 0.14, Math.sin(a) * r * 0.1);
            ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len * 0.76);
            ctx.stroke();
          }
          break;
        }
      }

      ctx.restore();
    }
  }

  /** 在实体层之后绘制极短的击杀碎裂/消散暗烬残影 */
  public renderDeathGhosts(ctx: CanvasRenderingContext2D, nowSec: number, reduceFlash = false): void {
    if (this.ghosts.length === 0) return;
    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i];
      const prog = Math.max(0, Math.min(1, 1 - g.life / Math.max(0.01, g.maxLife)));
      const fade = Math.pow(1 - prog, 1.45);
      const lift = prog * (g.isBoss ? 36 : g.isElite ? 22 : 14);
      const spread = prog * (g.isBoss ? 48 : g.isElite ? 28 : 18);
      const driftX = g.dirX * prog * (g.isBoss ? 14 : 10);
      const driftY = g.dirY * prog * (g.isBoss ? 10 : 6);

      ctx.save();
      ctx.translate(Math.round(g.x + driftX), Math.round(g.y + driftY));

      // 消散灵魂轮廓环（柔和收缩/拉升）
      ctx.globalAlpha = fade * (reduceFlash ? 0.25 : 0.46);
      ctx.fillStyle = g.isBoss ? '#d9a4ff' : g.color;
      ctx.beginPath();
      ctx.ellipse(0, -lift * 0.55, g.radius * (1 - prog * 0.38), g.radius * (0.95 + prog * 0.32), 0, 0, Math.PI * 2);
      ctx.fill();

      // 碎裂上浮的暗烬/灰羽方片（像素风锐利收口）
      const shards = g.isBoss ? 14 : g.isElite ? 9 : 6;
      for (let k = 0; k < shards; k++) {
        const a = (k / shards) * Math.PI * 2 + detHash(g.seed + k * 3.1) * 0.7;
        const dist = spread * (0.45 + detHash(g.seed + 11 + k * 2.3) * 0.75);
        const sx = Math.cos(a) * dist + Math.sin(nowSec * 9 + g.seed + k) * 2.5 * prog;
        const sy = Math.sin(a) * dist * 0.65 - lift * (0.4 + detHash(g.seed + 23 + k) * 0.8);
        const sz = g.isBoss ? 3.5 + (k % 3) : 2.5 + (k % 2);
        ctx.globalAlpha = fade * (k % 2 === 0 ? 0.82 : 0.56);
        ctx.fillStyle = k % 3 === 0 ? (reduceFlash ? '#c9b489' : '#fff0be') : g.color;
        ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz);
      }

      ctx.restore();
    }
  }
}

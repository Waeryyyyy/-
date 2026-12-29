/**
 * V2.0 普通战斗房 5 大机关变体运行时（RoomVariantRuntime）
 * - 全确定性随机源（统一由调用方传入 rng: () => number）
 * - 每个 Canvas 渲染方法 ctx.save() / ctx.restore() 严格成对闭合
 * - 零宿主/渲染容器依赖，纯 TypeScript 状态与渲染模块
 */

export type CombatRoomVariant =
  | 'pendulum'      // 钟摆回廊：2~3 条横轨摆锤，碰撞击飞并重创怪（玩家亦可借刀杀怪）
  | 'causeway'      // 崩落石桥：清怪期外圈警示砖每隔 4.2s 塌陷成裂隙，掉入扣 8 HP 并弹回桥心安全点
  | 'ember_circle'  // 献祭篝火阵：中央虚线大圆环(r=115)，进圈充能 8s（圈内射速+20%），充满触发 onBonusReward('ember_circle')
  | 'prism_gallery' // 镜像弹幕廊：左右各 1~2 面垂直青铜斜镜，玩家/敌方子弹碰到会反射 1 次（玩家反射弹伤害 ×1.3 且染金光）
  | 'timed_cage';   // 贪婪铁笼：开战 12s 倒计时沙漏，限时清光触发 onBonusReward('timed_cage')；超时箱子沉地锁死（零惩罚）

export interface VariantDef {
  id: CombatRoomVariant;
  name: string;
  color: string;
  shortHint: string;
}

export const COMBAT_VARIANT_DEFS: Record<CombatRoomVariant, VariantDef> = {
  pendulum: {
    id: 'pendulum',
    name: '钟摆回廊',
    color: '#d9a452',
    shortHint: '避开横轨巨锤 · 可引怪借刀'
  },
  causeway: {
    id: 'causeway',
    name: '崩落石桥',
    color: '#7aa2f7',
    shortHint: '警示地砖将塌陷 · 稳住中心'
  },
  ember_circle: {
    id: 'ember_circle',
    name: '献祭篝火阵',
    color: '#ff9248',
    shortHint: '站圈充能 8s · 圈内射速+20%（清房后2x速收尾）'
  },
  prism_gallery: {
    id: 'prism_gallery',
    name: '镜像弹幕廊',
    color: '#7bf5ff',
    shortHint: '青铜镜折射弹幕 · 伤×1.3'
  },
  timed_cage: {
    id: 'timed_cage',
    name: '贪婪铁笼',
    color: '#ffd166',
    shortHint: '限时清房抢鎏金宝箱（S1~4为18s / S5+为22s）'
  }
};

export const COMBAT_VARIANT_IDS: CombatRoomVariant[] = [
  'pendulum',
  'causeway',
  'ember_circle',
  'prism_gallery',
  'timed_cage'
];

export interface VariantEnemyRef {
  uid: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  isBoss?: boolean;
}

export interface VariantProjRef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isEnemy: boolean;
  reflected?: boolean;
}

export interface VariantCallbacks {
  damageEnemy: (uid: number, dmg: number, srcX: number, srcY: number, kb: number, label?: string) => void;
  damagePlayer: (dmg: number, sourceLabel: string) => void;
  pushPlayerTo: (x: number, y: number) => void;
  floatText: (x: number, y: number, text: string, color: string) => void;
  onBonusReward: (kind: 'ember_circle' | 'timed_cage') => void;
  playSfx: (kind: 'mirror' | 'collapse' | 'pendulum' | 'reward' | 'timeout') => void;
  addTrauma: (amount: number) => void;
}

interface PendulumDef {
  y: number;
  halfSpan: number;
  phase: number;
  speed: number;
  bobX: number;
  bobRadius: number;
  hitEnemyCds: Map<number, number>;
  hitPlayerCd: number;
}

interface CrackedTile {
  x: number;
  y: number;
  w: number;
  h: number;
  state: 'warning' | 'collapsed';
  warnTimer: number;
}

interface PrismMirror {
  x: number;
  y: number;
  halfH: number;
  normalX: 1 | -1;
  flash: number;
}

const EMBER_CIRCLE_RADIUS = 115;
const EMBER_CHARGE_DURATION = 8.0;
const CAUSEWAY_INTERVAL = 4.2;
const TIMED_CAGE_DURATION_EARLY = 18.0;
const TIMED_CAGE_DURATION_LATE = 22.0;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class RoomVariantRuntime {
  public activeVariant: CombatRoomVariant | null = null;

  private pendulums: PendulumDef[] = [];
  private causewayTiles: CrackedTile[] = [];
  private causewayQueue: Array<{ x: number; y: number; w: number; h: number }> = [];
  private causewayNextTimer = CAUSEWAY_INTERVAL;
  private causewayRespawnCd = 0;

  private emberCharge = 0;
  private emberRewarded = false;

  private mirrors: PrismMirror[] = [];

  private cageTimer = TIMED_CAGE_DURATION_EARLY;
  private cageMaxTimer = TIMED_CAGE_DURATION_EARLY;
  private cageRewarded = false;
  private cageExpired = false;
  private cageX = 0;
  private cageY = 0;

  private animTime = 0;

  public enterRoom(
    variant: CombatRoomVariant | null | undefined,
    roomW: number,
    roomH: number,
    isCleared: boolean,
    rng: () => number,
    stageNumber = 1
  ): void {
    this.activeVariant = variant ?? null;
    this.pendulums = [];
    this.causewayTiles = [];
    this.causewayQueue = [];
    this.causewayNextTimer = 1.1;
    this.causewayRespawnCd = 0;
    this.emberCharge = isCleared ? EMBER_CHARGE_DURATION : 0;
    this.emberRewarded = isCleared;
    this.mirrors = [];
    this.cageMaxTimer = stageNumber >= 5 ? TIMED_CAGE_DURATION_LATE : TIMED_CAGE_DURATION_EARLY;
    this.cageTimer = isCleared ? 0 : this.cageMaxTimer;
    this.cageRewarded = isCleared;
    this.cageExpired = false;
    this.cageX = roomW / 2 - 86;
    this.cageY = -roomH / 2 + 86;
    this.animTime = 0;

    if (!this.activeVariant) return;

    if (this.activeVariant === 'pendulum') {
      const count = rng() < 0.5 ? 2 : 3;
      const ys = count === 2 ? [-roomH * 0.2, roomH * 0.2] : [-roomH * 0.26, 0, roomH * 0.26];
      const halfSpan = Math.max(120, roomW * 0.34);
      for (let i = 0; i < count; i++) {
        const phase = i * 2.1 + rng() * 0.8;
        this.pendulums.push({
          y: ys[i],
          halfSpan,
          phase,
          speed: 1.55 + i * 0.18,
          bobX: Math.sin(phase) * halfSpan,
          bobRadius: 21,
          hitEnemyCds: new Map(),
          hitPlayerCd: 0
        });
      }
    } else if (this.activeVariant === 'causeway') {
      const tw = 96;
      const th = 78;
      const ox = Math.max(140, roomW / 2 - 96);
      const oy = Math.max(104, roomH / 2 - 82);
      const presets: Array<{ x: number; y: number; w: number; h: number }> = [
        { x: -ox, y: -oy, w: tw, h: th },
        { x: ox, y: -oy, w: tw, h: th },
        { x: -ox, y: oy, w: tw, h: th },
        { x: ox, y: oy, w: tw, h: th },
        { x: 0, y: -oy, w: tw, h: th },
        { x: 0, y: oy, w: tw, h: th }
      ];
      // 简单 Fisher-Yates 确定性洗牌
      for (let i = presets.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = presets[i];
        presets[i] = presets[j];
        presets[j] = tmp;
      }
      this.causewayQueue = presets;
    } else if (this.activeVariant === 'prism_gallery') {
      const perSide = rng() < 0.55 ? 2 : 1;
      const mx = Math.max(150, roomW / 2 - 74);
      const halfH = 48;
      if (perSide === 1) {
        this.mirrors.push(
          { x: -mx, y: 0, halfH, normalX: 1, flash: 0 },
          { x: mx, y: 0, halfH, normalX: -1, flash: 0 }
        );
      } else {
        const my = Math.min(115, roomH * 0.23);
        this.mirrors.push(
          { x: -mx, y: -my, halfH, normalX: 1, flash: 0 },
          { x: -mx, y: my, halfH, normalX: 1, flash: 0 },
          { x: mx, y: -my, halfH, normalX: -1, flash: 0 },
          { x: mx, y: my, halfH, normalX: -1, flash: 0 }
        );
      }
    }
  }

  public isPlayerInEmberCircle(px: number, py: number): boolean {
    if (this.activeVariant !== 'ember_circle' || this.emberRewarded) return false;
    return Math.hypot(px, py) <= EMBER_CIRCLE_RADIUS;
  }

  public onRoomCleared(cb: VariantCallbacks): void {
    if (this.activeVariant === 'timed_cage' && !this.cageRewarded && !this.cageExpired && this.cageTimer > 0) {
      this.cageRewarded = true;
      cb.playSfx('reward');
      cb.floatText(this.cageX, this.cageY - 26, '🎁 限时夺宝成功!', '#ffd166');
      cb.onBonusReward('timed_cage');
    }
  }

  public tryReflectProjectile(proj: VariantProjRef): boolean {
    if (this.activeVariant !== 'prism_gallery' || proj.reflected) return false;
    for (let i = 0; i < this.mirrors.length; i++) {
      const m = this.mirrors[i];
      if (Math.abs(proj.y - m.y) > m.halfH + proj.radius) continue;
      if (Math.abs(proj.x - m.x) <= 10 + proj.radius) {
        proj.vx = -proj.vx;
        if (m.normalX === 1 && proj.vx < 0) proj.vx = Math.abs(proj.vx);
        if (m.normalX === -1 && proj.vx > 0) proj.vx = -Math.abs(proj.vx);
        proj.x = m.x + m.normalX * (13 + proj.radius);
        proj.reflected = true;
        m.flash = 0.22;
        return true;
      }
    }
    return false;
  }

  public update(
    dt: number,
    _roomW: number,
    _roomH: number,
    isCombatActive: boolean,
    px: number,
    py: number,
    playerRadius: number,
    playerInvuln: boolean,
    enemies: VariantEnemyRef[],
    cb: VariantCallbacks
  ): void {
    this.animTime += dt;
    if (!this.activeVariant) return;

    // 镜面闪烁衰减（非战斗期也要完成衰减）
    for (let i = 0; i < this.mirrors.length; i++) {
      if (this.mirrors[i].flash > 0) {
        this.mirrors[i].flash = Math.max(0, this.mirrors[i].flash - dt);
      }
    }

    if (this.causewayRespawnCd > 0) {
      this.causewayRespawnCd = Math.max(0, this.causewayRespawnCd - dt);
    }

    // 献祭篝火阵：战斗中正常充能，清房后仍可站圈以 2 倍速收尾，不惩罚清怪快的玩家
    if (this.activeVariant === 'ember_circle' && !this.emberRewarded) {
      if (this.isPlayerInEmberCircle(px, py)) {
        const rate = isCombatActive ? 1.0 : 2.0;
        this.emberCharge = Math.min(EMBER_CHARGE_DURATION, this.emberCharge + dt * rate);
        if (this.emberCharge >= EMBER_CHARGE_DURATION) {
          this.emberRewarded = true;
          cb.playSfx('reward');
          cb.floatText(0, -34, '🔥 篝火满充! 奖励降临', '#ff9248');
          cb.addTrauma(0.22);
          cb.onBonusReward('ember_circle');
        }
      }
    }

    if (!isCombatActive) return;

    if (this.activeVariant === 'pendulum') {
      for (let i = 0; i < this.pendulums.length; i++) {
        const p = this.pendulums[i];
        p.phase += dt * p.speed;
        p.bobX = Math.sin(p.phase) * p.halfSpan;
        if (p.hitPlayerCd > 0) p.hitPlayerCd = Math.max(0, p.hitPlayerCd - dt);

        p.hitEnemyCds.forEach((cd, uid) => {
          const next = cd - dt;
          if (next <= 0) p.hitEnemyCds.delete(uid);
          else p.hitEnemyCds.set(uid, next);
        });

        for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
          const e = enemies[eIdx];
          if (e.hp <= 0 || p.hitEnemyCds.has(e.uid)) continue;
          if (Math.hypot(e.x - p.bobX, e.y - p.y) <= p.bobRadius + e.radius) {
            p.hitEnemyCds.set(e.uid, 0.55);
            cb.damageEnemy(e.uid, e.isBoss ? 48 : 68, p.bobX, p.y, 340, '摆锤借刀');
            cb.playSfx('pendulum');
            cb.addTrauma(0.14);
          }
        }

        if (!playerInvuln && p.hitPlayerCd <= 0) {
          if (Math.hypot(px - p.bobX, py - p.y) <= p.bobRadius + playerRadius * 0.72) {
            p.hitPlayerCd = 0.9;
            cb.damagePlayer(12, '钟摆巨锤');
            cb.playSfx('pendulum');
            cb.addTrauma(0.26);
          }
        }
      }
    } else if (this.activeVariant === 'causeway') {
      if (this.causewayQueue.length > 0) {
        this.causewayNextTimer -= dt;
        if (this.causewayNextTimer <= 0) {
          this.causewayNextTimer = CAUSEWAY_INTERVAL;
          const next = this.causewayQueue.shift()!;
          this.causewayTiles.push({
            ...next,
            state: 'warning',
            warnTimer: 1.25
          });
        }
      }

      for (let i = 0; i < this.causewayTiles.length; i++) {
        const t = this.causewayTiles[i];
        if (t.state === 'warning') {
          t.warnTimer -= dt;
          if (t.warnTimer <= 0) {
            t.state = 'collapsed';
            cb.playSfx('collapse');
            cb.addTrauma(0.16);
          }
        } else if (this.causewayRespawnCd <= 0) {
          const insideX = Math.abs(px - t.x) <= t.w / 2 - 4;
          const insideY = Math.abs(py - t.y) <= t.h / 2 - 4;
          if (insideX && insideY) {
            this.causewayRespawnCd = 0.9;
            if (!playerInvuln) {
              cb.damagePlayer(8, '石桥裂隙');
            }
            cb.pushPlayerTo(0, 0);
            cb.floatText(0, -28, '⚠ 坠入裂隙 -8', '#7aa2f7');
            cb.addTrauma(0.24);
          }
        }
      }
    } else if (this.activeVariant === 'timed_cage' && !this.cageRewarded && !this.cageExpired) {
      this.cageTimer = Math.max(0, this.cageTimer - dt);
      if (this.cageTimer <= 0) {
        this.cageExpired = true;
        cb.playSfx('timeout');
        cb.floatText(this.cageX, this.cageY - 24, '⌛ 宝箱沉地锁死', '#9aa3b2');
      }
    }
  }

  public renderFloor(ctx: CanvasRenderingContext2D, _roomW: number, _roomH: number): void {
    if (!this.activeVariant) return;
    ctx.save();

    if (this.activeVariant === 'pendulum') {
      for (let i = 0; i < this.pendulums.length; i++) {
        const p = this.pendulums[i];
        // 横向铜轨槽
        ctx.strokeStyle = 'rgba(196, 152, 86, 0.36)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-p.halfSpan - 12, p.y);
        ctx.lineTo(p.halfSpan + 12, p.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(20, 14, 12, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-p.halfSpan - 12, p.y);
        ctx.lineTo(p.halfSpan + 12, p.y);
        ctx.stroke();

        // 巨锤地面暗红投影
        ctx.fillStyle = 'rgba(180, 42, 62, 0.24)';
        ctx.beginPath();
        ctx.ellipse(p.bobX, p.y + 8, p.bobRadius * 0.95, p.bobRadius * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.activeVariant === 'causeway') {
      for (let i = 0; i < this.causewayTiles.length; i++) {
        const t = this.causewayTiles[i];
        const x = t.x - t.w / 2;
        const y = t.y - t.h / 2;
        if (t.state === 'warning') {
          const pulse = 0.45 + 0.45 * Math.sin(this.animTime * 22);
          ctx.fillStyle = `rgba(255, 138, 76, ${(0.18 + pulse * 0.22).toFixed(3)})`;
          ctx.fillRect(x, y, t.w, t.h);
          ctx.strokeStyle = 'rgba(255, 200, 112, 0.85)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, t.w - 2, t.h - 2);
        } else {
          ctx.fillStyle = 'rgba(6, 7, 13, 0.92)';
          ctx.fillRect(x, y, t.w, t.h);
          ctx.strokeStyle = 'rgba(122, 162, 247, 0.42)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, t.w - 2, t.h - 2);
        }
      }
    } else if (this.activeVariant === 'ember_circle') {
      const ratio = clamp(this.emberCharge / EMBER_CHARGE_DURATION, 0, 1);
      const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, EMBER_CIRCLE_RADIUS);
      grad.addColorStop(0, this.emberRewarded ? 'rgba(255, 209, 102, 0.2)' : 'rgba(255, 146, 72, 0.16)');
      grad.addColorStop(1, 'rgba(255, 110, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, EMBER_CIRCLE_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = this.emberRewarded ? 'rgba(255, 224, 130, 0.72)' : 'rgba(255, 146, 72, 0.56)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -this.animTime * 18;
      ctx.beginPath();
      ctx.arc(0, 0, EMBER_CIRCLE_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (ratio > 0) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, EMBER_CIRCLE_RADIUS, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }
    } else if (this.activeVariant === 'prism_gallery') {
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        ctx.fillStyle = 'rgba(28, 36, 48, 0.85)';
        ctx.fillRect(m.x - 8, m.y - m.halfH - 4, 16, m.halfH * 2 + 8);
      }
    }

    ctx.restore();
  }

  public renderProps(ctx: CanvasRenderingContext2D, _roomW: number, _roomH: number): void {
    if (!this.activeVariant) return;
    ctx.save();

    if (this.activeVariant === 'pendulum') {
      for (let i = 0; i < this.pendulums.length; i++) {
        const p = this.pendulums[i];
        ctx.save();
        ctx.translate(p.bobX, p.y);
        // 摆锤铸铁锤体
        ctx.fillStyle = '#3a2f2e';
        ctx.beginPath();
        ctx.arc(0, 0, p.bobRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0a958';
        ctx.lineWidth = 3;
        ctx.stroke();

        // 灼热纹心
        ctx.fillStyle = '#ff6b4a';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (this.activeVariant === 'prism_gallery') {
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        const glow = m.flash > 0 ? 1 : 0.65;
        ctx.fillStyle = m.flash > 0 ? '#fff6cc' : `rgba(123, 245, 255, ${glow})`;
        ctx.fillRect(m.x - 3.5, m.y - m.halfH, 7, m.halfH * 2);
        ctx.strokeStyle = m.flash > 0 ? '#ffd166' : '#c9a45c';
        ctx.lineWidth = 2;
        ctx.strokeRect(m.x - 5.5, m.y - m.halfH - 2, 11, m.halfH * 2 + 4);
      }
    } else if (this.activeVariant === 'timed_cage') {
      const cx = this.cageX;
      const cy = this.cageY;
      ctx.save();
      ctx.translate(cx, cy);
      if (this.cageExpired) {
        ctx.globalAlpha = 0.42;
      }
      // 鎏金宝箱本体
      ctx.fillStyle = this.cageExpired ? '#3c3e48' : this.cageRewarded ? '#e8c56b' : '#b88632';
      ctx.beginPath();
      ctx.roundRect(-18, -14, 36, 26, 4);
      ctx.fill();
      ctx.strokeStyle = this.cageExpired ? '#5c6070' : '#fff0b3';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = this.cageExpired ? '#272930' : '#2a1c0e';
      ctx.fillRect(-4, -3, 8, 8);

      // 头顶倒计时沙漏条
      if (!this.cageRewarded && !this.cageExpired) {
        const ratio = clamp(this.cageTimer / this.cageMaxTimer, 0, 1);
        ctx.fillStyle = 'rgba(10, 10, 16, 0.8)';
        ctx.fillRect(-24, -28, 48, 7);
        ctx.fillStyle = ratio < 0.3 ? '#ff595e' : '#ffd166';
        ctx.fillRect(-23, -27, 46 * ratio, 5);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  public getHudBadge(): { name: string; color: string; status: string } | null {
    if (!this.activeVariant) return null;
    const def = COMBAT_VARIANT_DEFS[this.activeVariant];
    let status = def.shortHint;
    if (this.activeVariant === 'ember_circle') {
      status = this.emberRewarded
        ? '已充能完成'
        : `${Math.round((this.emberCharge / EMBER_CHARGE_DURATION) * 100)}%`;
    } else if (this.activeVariant === 'timed_cage') {
      status = this.cageRewarded
        ? '已夺得宝箱'
        : this.cageExpired
        ? '已沉地锁死'
        : `${this.cageTimer.toFixed(1)}s`;
    }
    return {
      name: def.name,
      color: def.color,
      status
    };
  }
}

/**
 * V2.0 普通战斗房 5 大机关变体运行时（RoomVariantRuntime）
 * - 全确定性随机源（统一由调用方传入 rng: () => number）
 * - 每个 Canvas 渲染方法 ctx.save() / ctx.restore() 严格成对闭合
 * - 零宿主/渲染容器依赖，纯 TypeScript 状态与渲染模块
 */

import { getV24PropImage } from '../assets/v24PropsAssets';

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
    shortHint: '站圈充能 · 射速+20%'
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
    shortHint: '限时清房夺宝箱'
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
        const x0 = -p.halfSpan - 16;
        const x1 = p.halfSpan + 16;

        // 铁轨地面凹槽暗影
        ctx.fillStyle = 'rgba(14, 11, 18, 0.58)';
        ctx.fillRect(x0, p.y - 6, x1 - x0, 12);

        // 磨损钢板底轨
        ctx.strokeStyle = '#3a3842';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x0, p.y);
        ctx.lineTo(x1, p.y);
        ctx.stroke();

        // 铜缝内轨与微弱磨损划痕
        ctx.strokeStyle = 'rgba(184, 146, 78, 0.48)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x0 + 4, p.y);
        ctx.lineTo(x1 - 4, p.y);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(221, 208, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0 + 18, p.y - 3.5);
        ctx.lineTo(x1 - 18, p.y - 3.5);
        ctx.stroke();

        // 轨道铜铆钉节点
        ctx.fillStyle = '#b8924e';
        const rivetStep = 48;
        for (let rx = x0 + 12; rx <= x1 - 12; rx += rivetStep) {
          ctx.beginPath();
          ctx.arc(rx, p.y - 4.5, 1.4, 0, Math.PI * 2);
          ctx.arc(rx, p.y + 4.5, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // 巨锤地面双层接触投影（微带暗红警戒感）
        ctx.fillStyle = 'rgba(12, 9, 16, 0.36)';
        ctx.beginPath();
        ctx.ellipse(p.bobX, p.y + 10, p.bobRadius * 1.12, p.bobRadius * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(158, 43, 51, 0.30)';
        ctx.beginPath();
        ctx.ellipse(p.bobX, p.y + 9, p.bobRadius * 0.78, p.bobRadius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.activeVariant === 'causeway') {
      for (let i = 0; i < this.causewayTiles.length; i++) {
        const t = this.causewayTiles[i];
        const x = t.x - t.w / 2;
        const y = t.y - t.h / 2;
        if (t.state === 'warning') {
          const pulse = 0.45 + 0.45 * Math.sin(this.animTime * 20);
          ctx.fillStyle = `rgba(223, 126, 56, ${(0.16 + pulse * 0.2).toFixed(3)})`;
          ctx.fillRect(x, y, t.w, t.h);

          // 石板接缝与警示裂纹
          ctx.strokeStyle = 'rgba(26, 21, 27, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + t.w * 0.22, y + 6);
          ctx.lineTo(x + t.w * 0.46, y + t.h * 0.48);
          ctx.lineTo(x + t.w * 0.78, y + t.h * 0.86);
          ctx.moveTo(x + t.w * 0.72, y + 8);
          ctx.lineTo(x + t.w * 0.46, y + t.h * 0.48);
          ctx.lineTo(x + t.w * 0.18, y + t.h * 0.78);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(230, 194, 117, 0.82)';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(x + 1, y + 1, t.w - 2, t.h - 2);
        } else {
          // 深渊裂隙多层暗蓝阶梯凹陷（V2.9 零每帧 createRadialGradient，纯 Canvas 同心层）
          ctx.fillStyle = 'rgba(26, 34, 52, 0.94)';
          ctx.fillRect(x, y, t.w, t.h);
          ctx.fillStyle = 'rgba(18, 20, 32, 0.88)';
          ctx.fillRect(x + 9, y + 7, t.w - 18, t.h - 14);
          ctx.fillStyle = '#121015';
          ctx.fillRect(x + 19, y + 15, t.w - 38, t.h - 30);

          // 不规则碎石飞边
          ctx.fillStyle = '#3a3842';
          ctx.fillRect(x - 2, y + 8, 6, 10);
          ctx.fillRect(x + t.w - 4, y + 14, 6, 12);
          ctx.fillRect(x + 14, y - 2, 12, 5);
          ctx.fillRect(x + t.w - 26, y + t.h - 3, 14, 5);
          ctx.fillStyle = '#5a545e';
          ctx.fillRect(x + 3, y + t.h - 14, 4, 8);
          ctx.fillRect(x + t.w - 8, y + 4, 4, 7);

          ctx.strokeStyle = 'rgba(143, 212, 222, 0.36)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 1, y + 1, t.w - 2, t.h - 2);
        }
      }
    } else if (this.activeVariant === 'ember_circle') {
      const ratio = clamp(this.emberCharge / EMBER_CHARGE_DURATION, 0, 1);
      const rOuter = EMBER_CIRCLE_RADIUS;
      const rInner = rOuter * 0.78;
      // V2.9 三层同心暖晕替代每帧 createRadialGradient
      ctx.fillStyle = 'rgba(158, 43, 51, 0.08)';
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.emberRewarded ? 'rgba(230, 194, 117, 0.14)' : 'rgba(223, 126, 56, 0.11)';
      ctx.beginPath();
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.emberRewarded ? 'rgba(230, 194, 117, 0.18)' : 'rgba(223, 126, 56, 0.14)';
      ctx.beginPath();
      ctx.arc(0, 0, rOuter * 0.42, 0, Math.PI * 2);
      ctx.fill();

      // 暗刻双环哥特符文阵
      ctx.strokeStyle = this.emberRewarded ? 'rgba(230, 194, 117, 0.62)' : 'rgba(184, 146, 78, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, rInner, 0, Math.PI * 2);
      ctx.stroke();

      // 8 枚放射几何刻痕
      ctx.save();
      ctx.rotate(this.animTime * 0.12);
      ctx.strokeStyle = this.emberRewarded ? 'rgba(230, 194, 117, 0.56)' : 'rgba(223, 126, 56, 0.38)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(c * (rInner - 6), s * (rInner - 6));
        ctx.lineTo(c * (rOuter - 4), s * (rOuter - 4));
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = this.emberRewarded ? 'rgba(230, 194, 117, 0.72)' : 'rgba(223, 126, 56, 0.54)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -this.animTime * 16;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (ratio > 0) {
        ctx.strokeStyle = '#e6c275';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, rOuter, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }
    } else if (this.activeVariant === 'prism_gallery') {
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        // 底座接地接触阴影
        ctx.fillStyle = 'rgba(14, 11, 18, 0.52)';
        ctx.beginPath();
        ctx.ellipse(m.x + 2, m.y + 4, 14, m.halfH + 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // 地面青白光斑折射投射
        const beamDir = m.normalX;
        const beamGrad = ctx.createLinearGradient(m.x, m.y, m.x + beamDir * 78, m.y);
        const alpha = m.flash > 0 ? 0.34 : 0.14;
        beamGrad.addColorStop(0, `rgba(143, 212, 222, ${alpha})`);
        beamGrad.addColorStop(1, 'rgba(143, 212, 222, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y - m.halfH);
        ctx.lineTo(m.x + beamDir * 78, m.y - m.halfH - 12);
        ctx.lineTo(m.x + beamDir * 78, m.y + m.halfH + 12);
        ctx.lineTo(m.x, m.y + m.halfH);
        ctx.closePath();
        ctx.fill();

        // 锻铁石座
        ctx.fillStyle = '#262124';
        ctx.fillRect(m.x - 9, m.y - m.halfH - 5, 18, m.halfH * 2 + 10);
        ctx.strokeStyle = '#b8924e';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(m.x - 9, m.y - m.halfH - 5, 18, m.halfH * 2 + 10);
      }
    } else if (this.activeVariant === 'timed_cage') {
      // 铁笼/宝箱厚重地板压痕与冷青符环
      const cx = this.cageX;
      const cy = this.cageY;
      ctx.fillStyle = 'rgba(14, 11, 18, 0.56)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!this.cageRewarded && !this.cageExpired) {
        const ratio = clamp(this.cageTimer / this.cageMaxTimer, 0, 1);
        ctx.strokeStyle = 'rgba(143, 212, 222, 0.24)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 30, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = ratio < 0.3 ? '#9e2b33' : '#8fd4de';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  public renderProps(ctx: CanvasRenderingContext2D, _roomW: number, _roomH: number): void {
    if (!this.activeVariant) return;
    ctx.save();

    if (this.activeVariant === 'pendulum') {
      const bobImg = getV24PropImage('variant_pendulum_bob');
      for (let i = 0; i < this.pendulums.length; i++) {
        const p = this.pendulums[i];
        ctx.save();
        ctx.translate(p.bobX, p.y);
        if (bobImg) {
          const sz = Math.round(p.bobRadius * 2.75);
          ctx.fillStyle = 'rgba(223, 126, 56, 0.2)';
          ctx.beginPath();
          ctx.arc(0, 0, p.bobRadius * 1.18, 0, Math.PI * 2);
          ctx.fill();
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(bobImg, Math.round(-sz / 2), Math.round(-sz / 2), sz, sz);
          ctx.imageSmoothingEnabled = prevSmooth;
        } else {
          // 摆锤铸铁锤体：V2.9 分层偏心高光球体（零每帧 createRadialGradient）
          ctx.fillStyle = '#241e22';
          ctx.beginPath();
          ctx.arc(0, 0, p.bobRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#3f3539';
          ctx.beginPath();
          ctx.arc(-p.bobRadius * 0.16, -p.bobRadius * 0.16, p.bobRadius * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(122, 104, 91, 0.55)';
          ctx.beginPath();
          ctx.arc(-p.bobRadius * 0.34, -p.bobRadius * 0.34, p.bobRadius * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#b8924e';
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // 灼热纹心与古铜高光
          ctx.fillStyle = '#df7e38';
          ctx.beginPath();
          ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f2e6ce';
          ctx.beginPath();
          ctx.arc(-2.5, -2.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (this.activeVariant === 'prism_gallery') {
      const mirrorImg = getV24PropImage('variant_prism_mirror');
      for (let i = 0; i < this.mirrors.length; i++) {
        const m = this.mirrors[i];
        if (mirrorImg) {
          const drawW = 24;
          const drawH = m.halfH * 2 + 18;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(mirrorImg, Math.round(m.x - drawW / 2), Math.round(m.y - drawH / 2), drawW, drawH);
          ctx.imageSmoothingEnabled = prevSmooth;
          if (m.flash > 0) {
            ctx.fillStyle = 'rgba(245, 235, 220, 0.42)';
            ctx.fillRect(m.x - 5, m.y - m.halfH - 2, 10, m.halfH * 2 + 4);
            ctx.strokeStyle = '#e6c275';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(m.x - 7, m.y - m.halfH - 4, 14, m.halfH * 2 + 8);
          }
        } else {
          const glow = m.flash > 0 ? 1 : 0.72;
          ctx.fillStyle = m.flash > 0 ? '#f5ebdc' : `rgba(143, 212, 222, ${glow})`;
          ctx.fillRect(m.x - 3.5, m.y - m.halfH, 7, m.halfH * 2);
          ctx.fillStyle = 'rgba(242, 230, 206, 0.55)';
          ctx.fillRect(m.x - 2, m.y - m.halfH + 4, 2, m.halfH * 2 - 8);
          ctx.strokeStyle = m.flash > 0 ? '#e6c275' : '#b8924e';
          ctx.lineWidth = 2;
          ctx.strokeRect(m.x - 5.5, m.y - m.halfH - 2, 11, m.halfH * 2 + 4);
        }
      }
    } else if (this.activeVariant === 'timed_cage') {
      const cx = this.cageX;
      const cy = this.cageY;
      const chestImg = getV24PropImage('variant_timed_cage');
      ctx.save();
      ctx.translate(cx, cy);
      if (this.cageExpired) {
        ctx.globalAlpha = 0.44;
      }

      if (chestImg) {
        const drawW = 54;
        const drawH = Math.round((chestImg.naturalHeight / chestImg.naturalWidth) * drawW);
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(chestImg, Math.round(-drawW / 2), Math.round(-drawH / 2 - 2), drawW, drawH);
        ctx.imageSmoothingEnabled = prevSmooth;
        if (this.cageRewarded && !this.cageExpired) {
          ctx.fillStyle = 'rgba(230, 194, 117, 0.24)';
          ctx.beginPath();
          ctx.arc(0, -2, 24, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // 鎏金宝箱本体（左上受暖光）
        const chestGrad = ctx.createLinearGradient(-18, -14, 18, 12);
        if (this.cageExpired) {
          chestGrad.addColorStop(0, '#4a4650');
          chestGrad.addColorStop(1, '#262124');
        } else {
          chestGrad.addColorStop(0, this.cageRewarded ? '#e6c275' : '#c99b4a');
          chestGrad.addColorStop(1, '#5e421e');
        }
        ctx.fillStyle = chestGrad;
        ctx.beginPath();
        ctx.roundRect(-18, -14, 36, 26, 4);
        ctx.fill();
        ctx.strokeStyle = this.cageExpired ? '#5a545e' : '#e6c275';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 锁扣与斜向封印锁链
        ctx.fillStyle = '#1a151b';
        ctx.fillRect(-4, -3, 8, 8);
        if (!this.cageRewarded && !this.cageExpired) {
          ctx.strokeStyle = 'rgba(158, 147, 130, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(-19, -12);
          ctx.lineTo(19, 10);
          ctx.moveTo(19, -12);
          ctx.lineTo(-19, 10);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 头顶倒计时沙漏条
      if (!this.cageRewarded && !this.cageExpired) {
        const ratio = clamp(this.cageTimer / this.cageMaxTimer, 0, 1);
        const barY = chestImg ? -36 : -28;
        ctx.fillStyle = 'rgba(21, 19, 25, 0.86)';
        ctx.fillRect(-24, barY, 48, 7);
        ctx.fillStyle = ratio < 0.3 ? '#9e2b33' : '#8fd4de';
        ctx.fillRect(-23, barY + 1, 46 * ratio, 5);
        ctx.strokeStyle = '#b8924e';
        ctx.lineWidth = 1;
        ctx.strokeRect(-24, barY, 48, 7);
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

/**
 * V4.4 四大零新贴图房间解题机制纯模块（RoomMechanicRuntime）
 * - ward_totem（护主骨碑阵）：骨碑存活时非 Boss 怪减伤 50%，砸碎清 180px 敌弹 + 1.2s 晕眩
 * - blackout_brazier（熄灯暗幕房）：全场暗幕 + 主角 155px 暖光锥与瞄准前探；点亮 2 座铜盆驱散暗幕并赠余烬
 * - linked_twins（锁链双生精英）：2 只强怪相连，距离 < 260px 共享 35% 减伤并缓慢回血；拉开断开或杀一反噬 20%
 * - bounty_mark（点名赏金房）：1 只怪挂暗金悬赏十字；首杀它奖双倍余烬 + 回血，误杀他怪则印记碎裂（零扣血惩罚）
 *
 * 红线：零裸 Math.random()、零 DOM 依赖、零每帧渐变/shadowBlur、ctx.save()/ctx.restore() 严格成对闭合
 */
import type { EnemyInstance, RoomMechanicId } from '../types';

export interface RoomMechanicDef {
  id: RoomMechanicId;
  name: string;
  color: string;
  shortHint: string;
}

export const ROOM_MECHANIC_DEFS: Record<RoomMechanicId, RoomMechanicDef> = {
  ward_totem: {
    id: 'ward_totem',
    name: '护主骨碑',
    color: '#DDD0B8',
    shortHint: '先砸发光骨碑 · 破除减伤 50%'
  },
  blackout_brazier: {
    id: 'blackout_brazier',
    name: '熄灯暗幕',
    color: '#E0863B',
    shortHint: '点亮四角 2 座铜盆 · 驱散黑幕'
  },
  linked_twins: {
    id: 'linked_twins',
    name: '锁链双生',
    color: '#8FD4DE',
    shortHint: '拉开 >260px 断链减伤 · 击杀反噬'
  },
  bounty_mark: {
    id: 'bounty_mark',
    name: '点名悬赏',
    color: '#B8924E',
    shortHint: '首杀暗金印记怪 · 得双倍赏金'
  }
};

export const ROOM_MECHANIC_IDS: RoomMechanicId[] = [
  'ward_totem',
  'blackout_brazier',
  'linked_twins',
  'bounty_mark'
];

export interface RoomMechanicCallbacks {
  clearEnemyBullets: (cx: number, cy: number, radius: number) => void;
  damageEnemy: (uid: number, dmg: number, label: string, stunSec?: number) => void;
  grantBonusLoot: (x: number, y: number, kind: 'bounty' | 'brazier') => void;
  floatText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  playSfx: (kind: 'break' | 'sparkle' | 'bell' | 'hit') => void;
  addTrauma: (amount: number) => void;
}

interface TotemState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  flash: number;
}

interface BrazierNode {
  x: number;
  y: number;
  lit: boolean;
  flash: number;
}

export class RoomMechanicRuntime {
  public activeMechanic: RoomMechanicId | null = null;
  private totem: TotemState | null = null;
  private braziers: BrazierNode[] = [];
  private brazierRewarded = false;
  private twinUids: [number, number] | null = null;
  private twinRegenAcc = 0;
  private bountyUid: number | null = null;
  private bountyResolved = false;
  private firstKillSeen = false;
  private animTime = 0;

  public reset(): void {
    this.activeMechanic = null;
    this.totem = null;
    this.braziers = [];
    this.brazierRewarded = false;
    this.twinUids = null;
    this.twinRegenAcc = 0;
    this.bountyUid = null;
    this.bountyResolved = false;
    this.firstKillSeen = false;
    this.animTime = 0;
  }

  public initRoom(
    mechanic: RoomMechanicId | null | undefined,
    roomW: number,
    roomH: number,
    enemies: EnemyInstance[],
    stageNumber: number,
    rngNext: () => number
  ): void {
    this.reset();
    if (!mechanic) return;
    this.activeMechanic = mechanic;
    const hw = roomW / 2;
    const hh = roomH / 2;

    if (mechanic === 'ward_totem') {
      const sideX = rngNext() < 0.5 ? -1 : 1;
      const sideY = rngNext() < 0.5 ? -1 : 1;
      const maxHp = Math.round(140 * (1 + (stageNumber - 1) * 0.45));
      this.totem = {
        x: Math.round(sideX * Math.min(hw - 105, hw * 0.54)),
        y: Math.round(sideY * Math.min(hh - 90, hh * 0.46)),
        hp: maxHp,
        maxHp,
        alive: true,
        flash: 0
      };
      return;
    }

    if (mechanic === 'blackout_brazier') {
      const cx = Math.min(hw - 96, hw * 0.58);
      const cy = Math.min(hh - 84, hh * 0.52);
      const corners: Array<[number, number]> = rngNext() < 0.5
        ? [[-cx, -cy], [cx, cy]]
        : [[cx, -cy], [-cx, cy]];
      this.braziers = corners.map(([x, y]) => ({
        x: Math.round(x),
        y: Math.round(y),
        lit: false,
        flash: 0
      }));
      return;
    }

    const candidates = enemies.filter((e) => !e.isBoss && e.hp > 0);
    if (mechanic === 'linked_twins') {
      if (candidates.length >= 2) {
        const sorted = [...candidates].sort((a, b) => b.maxHp - a.maxHp);
        this.twinUids = [sorted[0].uid, sorted[1].uid];
      } else {
        this.activeMechanic = null;
      }
      return;
    }

    if (mechanic === 'bounty_mark') {
      const nonAcolyte = candidates.filter((e) => e.configId !== 'tether_prism');
      const pool = nonAcolyte.length > 0 ? nonAcolyte : candidates;
      if (pool.length >= 2) {
        const pick = pool[Math.floor(rngNext() * pool.length)] ?? pool[0];
        this.bountyUid = pick.uid;
      } else {
        this.activeMechanic = null;
      }
    }
  }

  public getEnemyDamageTakenMult(enemyUid: number, enemies: EnemyInstance[]): number {
    if (!this.activeMechanic) return 1;
    if (this.activeMechanic === 'ward_totem' && this.totem?.alive) {
      const e = enemies.find((en) => en.uid === enemyUid);
      if (e && !e.isBoss) return 0.5;
    }
    if (this.activeMechanic === 'linked_twins' && this.twinUids) {
      const [idA, idB] = this.twinUids;
      if (enemyUid === idA || enemyUid === idB) {
        const a = enemies.find((en) => en.uid === idA && en.hp > 0);
        const b = enemies.find((en) => en.uid === idB && en.hp > 0);
        if (a && b && Math.hypot(a.x - b.x, a.y - b.y) < 260) {
          return 0.65;
        }
      }
    }
    return 1;
  }

  public hitObjectAt(
    px: number,
    py: number,
    radius: number,
    damage: number,
    enemies: EnemyInstance[],
    cb: RoomMechanicCallbacks
  ): boolean {
    if (this.activeMechanic === 'ward_totem' && this.totem?.alive) {
      if (Math.hypot(px - this.totem.x, py - this.totem.y) <= 26 + radius) {
        this.totem.hp -= damage;
        this.totem.flash = 0.14;
        if (this.totem.hp <= 0) {
          this.totem.alive = false;
          cb.clearEnemyBullets(this.totem.x, this.totem.y, 180);
          cb.playSfx('break');
          cb.addTrauma(0.28);
          cb.floatText(this.totem.x, this.totem.y - 34, '骨碑碎裂 · 减伤解除!', '#F2D28B', 1.2);
          for (const e of enemies) {
            if (!e.isBoss && e.hp > 0) {
              e.paralyzeTimer = Math.max(e.paralyzeTimer ?? 0, 1.2);
              e.shockVulnTimer = Math.max(e.shockVulnTimer ?? 0, 2.5);
            }
          }
        } else {
          cb.playSfx('hit');
        }
        return true;
      }
    }

    if (this.activeMechanic === 'blackout_brazier') {
      for (const b of this.braziers) {
        if (b.lit) continue;
        if (Math.hypot(px - b.x, py - b.y) <= 28 + radius) {
          this.lightBrazier(b, cb);
          return true;
        }
      }
    }
    return false;
  }

  private lightBrazier(b: BrazierNode, cb: RoomMechanicCallbacks): void {
    b.lit = true;
    b.flash = 0.4;
    cb.playSfx('sparkle');
    const litCount = this.braziers.filter((n) => n.lit).length;
    if (litCount >= this.braziers.length && !this.brazierRewarded) {
      this.brazierRewarded = true;
      cb.floatText(b.x, b.y - 34, '灯火通明 · 暗幕已散!', '#E0863B', 1.18);
      cb.grantBonusLoot(b.x, b.y, 'brazier');
    } else {
      cb.floatText(b.x, b.y - 30, `铜盆已燃 (${litCount}/${this.braziers.length})`, '#E0863B', 1.05);
    }
  }

  public onEnemyKilled(
    enemyUid: number,
    x: number,
    y: number,
    enemies: EnemyInstance[],
    cb: RoomMechanicCallbacks
  ): void {
    if (!this.activeMechanic) return;

    if (this.activeMechanic === 'bounty_mark' && !this.bountyResolved && this.bountyUid !== null) {
      if (!this.firstKillSeen) {
        this.firstKillSeen = true;
        this.bountyResolved = true;
        if (enemyUid === this.bountyUid) {
          cb.playSfx('bell');
          cb.floatText(x, y - 34, '悬赏命中 · 双倍赏金!', '#F2D28B', 1.24);
          cb.grantBonusLoot(x, y, 'bounty');
        } else {
          cb.playSfx('hit');
          cb.floatText(x, y - 30, '误杀他怪 · 悬赏碎裂', '#9E2B33', 1.0);
        }
      }
      return;
    }

    if (this.activeMechanic === 'linked_twins' && this.twinUids) {
      const [idA, idB] = this.twinUids;
      if (enemyUid === idA || enemyUid === idB) {
        const otherId = enemyUid === idA ? idB : idA;
        this.twinUids = null;
        const other = enemies.find((en) => en.uid === otherId && en.hp > 0);
        if (other) {
          const backlash = Math.max(12, Math.round(other.maxHp * 0.2));
          cb.playSfx('break');
          cb.addTrauma(0.24);
          cb.damageEnemy(other.uid, backlash, '断链反噬!', 1.0);
        }
      }
    }
  }

  public update(
    dt: number,
    playerX: number,
    playerY: number,
    enemies: EnemyInstance[],
    cb: RoomMechanicCallbacks
  ): void {
    if (!this.activeMechanic) return;
    this.animTime += dt;

    if (this.activeMechanic === 'ward_totem' && this.totem) {
      if (this.totem.flash > 0) this.totem.flash = Math.max(0, this.totem.flash - dt);
    } else if (this.activeMechanic === 'blackout_brazier') {
      for (const b of this.braziers) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
        if (!b.lit && Math.hypot(playerX - b.x, playerY - b.y) <= 52) {
          this.lightBrazier(b, cb);
        }
      }
    } else if (this.activeMechanic === 'linked_twins' && this.twinUids) {
      const [idA, idB] = this.twinUids;
      const a = enemies.find((en) => en.uid === idA && en.hp > 0);
      const b = enemies.find((en) => en.uid === idB && en.hp > 0);
      if (!a || !b) {
        this.twinUids = null;
        return;
      }
      if (Math.hypot(a.x - b.x, a.y - b.y) < 260) {
        this.twinRegenAcc += dt;
        if (this.twinRegenAcc >= 1.0) {
          this.twinRegenAcc = 0;
          a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.02));
          b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.02));
        }
      } else {
        this.twinRegenAcc = 0;
      }
    }
  }

  public renderFloor(ctx: CanvasRenderingContext2D, enemies: EnemyInstance[], nowSec: number): void {
    if (!this.activeMechanic) return;
    ctx.save();

    if (this.activeMechanic === 'ward_totem' && this.totem?.alive) {
      const t = this.totem;
      const pulse = 0.72 + Math.sin(nowSec * 4.0) * 0.28;
      // 骨碑连向受庇护小怪的细暗金虚线
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(184, 146, 78, ${(0.34 * pulse).toFixed(3)})`;
      for (const e of enemies) {
        if (e.isBoss || e.hp <= 0) continue;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y - 10);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 底座阴影与哥特骨碑本体
      ctx.fillStyle = 'rgba(10, 8, 12, 0.56)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 12, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(221, 208, 184, ${(0.45 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#151319';
      ctx.fillRect(t.x - 13, t.y - 34, 26, 46);
      ctx.fillStyle = t.flash > 0 ? '#FFF0C2' : '#DDD0B8';
      ctx.beginPath();
      ctx.moveTo(t.x, t.y - 38);
      ctx.lineTo(t.x + 11, t.y - 20);
      ctx.lineTo(t.x + 9, t.y + 10);
      ctx.lineTo(t.x - 9, t.y + 10);
      ctx.lineTo(t.x - 11, t.y - 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9E2B33';
      ctx.fillRect(t.x - 3, t.y - 22, 6, 14);

      // 微型血条
      const ratio = Math.max(0, t.hp / Math.max(1, t.maxHp));
      ctx.fillStyle = '#151319';
      ctx.fillRect(t.x - 20, t.y - 47, 40, 5);
      ctx.fillStyle = '#B8924E';
      ctx.fillRect(t.x - 19, t.y - 46, Math.round(38 * ratio), 3);
    } else if (this.activeMechanic === 'blackout_brazier') {
      for (const b of this.braziers) {
        ctx.fillStyle = '#151319';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = b.lit ? '#E0863B' : '#B8924E';
        ctx.lineWidth = b.lit ? 2.4 : 1.5;
        ctx.stroke();
        if (b.lit) {
          ctx.fillStyle = '#E0863B';
          ctx.beginPath();
          ctx.arc(b.x, b.y - 2, 8 + Math.sin(nowSec * 9 + b.x) * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF0C2';
          ctx.beginPath();
          ctx.arc(b.x, b.y - 3, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(224, 134, 59, ${(0.28 + Math.sin(nowSec * 3.5) * 0.16).toFixed(3)})`;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(b.x, b.y, 30, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    } else if (this.activeMechanic === 'linked_twins' && this.twinUids) {
      const [idA, idB] = this.twinUids;
      const a = enemies.find((en) => en.uid === idA && en.hp > 0);
      const b = enemies.find((en) => en.uid === idB && en.hp > 0);
      if (a && b) {
        const linked = Math.hypot(a.x - b.x, a.y - b.y) < 260;
        ctx.strokeStyle = linked ? '#8FD4DE' : 'rgba(143, 212, 222, 0.28)';
        ctx.lineWidth = linked ? 3 : 1.4;
        if (!linked) ctx.setLineDash([6, 8]);
        ctx.beginPath();
        const midX = (a.x + b.x) / 2 + Math.sin(nowSec * 8) * (linked ? 8 : 2);
        const midY = (a.y + b.y) / 2 + Math.cos(nowSec * 8) * (linked ? 8 : 2);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(midX, midY, b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        for (const t of [a, b]) {
          ctx.strokeStyle = linked ? '#8FD4DE' : 'rgba(143, 212, 222, 0.38)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius + 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    } else if (this.activeMechanic === 'bounty_mark' && !this.bountyResolved && this.bountyUid !== null) {
      const target = enemies.find((en) => en.uid === this.bountyUid && en.hp > 0);
      if (target) {
        const ang = nowSec * 1.8;
        const cx = target.x;
        const cy = target.y - target.radius - 20;
        ctx.strokeStyle = '#B8924E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = ang + (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5);
          ctx.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(184, 146, 78, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(target.x, target.y, target.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  public renderOverlay(
    ctx: CanvasRenderingContext2D,
    roomW: number,
    roomH: number,
    playerX: number,
    playerY: number,
    aimAngle: number,
    enemies: EnemyInstance[],
    nowSec: number
  ): void {
    if (this.activeMechanic !== 'blackout_brazier') return;
    const litCount = this.braziers.filter((b) => b.lit).length;
    if (litCount >= this.braziers.length && this.braziers.length > 0) return;

    const hw = roomW / 2 + 40;
    const hh = roomH / 2 + 40;
    const heroLightR = 155 + litCount * 90;

    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw, -hh, hw * 2, hh * 2);
    // 单个沿瞄准方向轻微拉长的暖火提灯椭圆洞（永不自相交产生 evenodd 黑洞）
    ctx.moveTo(playerX + Math.cos(aimAngle) * (heroLightR * 1.26 + 34), playerY + Math.sin(aimAngle) * (heroLightR * 1.26 + 34));
    ctx.ellipse(
      playerX + Math.cos(aimAngle) * 34,
      playerY + Math.sin(aimAngle) * 34,
      heroLightR * 1.26,
      heroLightR * 0.92,
      aimAngle,
      0,
      Math.PI * 2,
      true
    );
    // 点亮铜盆光洞（仅在未与主光洞重叠过高时以小光晕避开 odd-even 交叉；已点亮铜盆外扩仅限远离中心）
    for (const b of this.braziers) {
      const distP = Math.hypot(b.x - playerX, b.y - playerY);
      const r = b.lit ? 112 : 34;
      if (distP > heroLightR * 1.15 + r * 0.5) {
        ctx.moveTo(b.x + r, b.y);
        ctx.arc(b.x, b.y, r, 0, Math.PI * 2, true);
      }
    }
    ctx.fillStyle = litCount === 0 ? 'rgba(12, 9, 14, 0.78)' : 'rgba(12, 9, 14, 0.46)';
    ctx.fill('evenodd');

    // 穿透黑幕显示远程/蓄力敌怪猩红眼点，保障公平可读
    const blink = 0.65 + Math.sin(nowSec * 9) * 0.35;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (e.aiState === 'windup' || e.aiState === 'shoot_windup' || e.aiState === 'laser_aim' || e.aiState === 'laser_fire') {
        ctx.fillStyle = `rgba(218, 66, 76, ${blink.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(e.x - 5, e.y - 4, 3.2, 0, Math.PI * 2);
        ctx.arc(e.x + 5, e.y - 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // V4.6 熄灯暗幕人性化引导：穿透黑幕闪烁未燃铜盆的冷金萤光星点 + 提灯外缘小指向尖，防摸黑迷路
    const guidePulse = 0.58 + Math.sin(nowSec * 3.8) * 0.38;
    for (const b of this.braziers) {
      if (b.lit) continue;
      // 铜盆本位呼吸萤光
      ctx.fillStyle = `rgba(242, 210, 139, ${(0.18 * guidePulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 18 + Math.sin(nowSec * 3.8) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 240, 194, ${(0.78 * guidePulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      // 距玩家较远时在提灯外缘绘制微弱小金指向菱尖
      const dB = Math.hypot(b.x - playerX, b.y - playerY);
      if (dB > heroLightR * 0.9) {
        const ang = Math.atan2(b.y - playerY, b.x - playerX);
        const rInd = heroLightR * 0.78;
        const ix = playerX + Math.cos(ang) * rInd;
        const iy = playerY + Math.sin(ang) * rInd;
        ctx.strokeStyle = `rgba(242, 210, 139, ${(0.58 * guidePulse).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ang) * 7, iy + Math.sin(ang) * 7);
        ctx.lineTo(ix + Math.cos(ang + 2.4) * 5, iy + Math.sin(ang + 2.4) * 5);
        ctx.lineTo(ix + Math.cos(ang - 2.4) * 5, iy + Math.sin(ang - 2.4) * 5);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

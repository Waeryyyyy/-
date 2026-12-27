import type { EnemyInstance } from '../types';

export type EliteAffixId = 'frenzy' | 'frost' | 'void';

export interface RitualObelisk {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'active' | 'cleansed' | 'shattered';
  /** 靠近驻留镇压进度 0~1 */
  suppressProgress: number;
  hitFlash: number;
  pulseSeed: number;
}

export interface EldritchGazeZone {
  uid: number;
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  triggered: boolean;
}

export interface AlignmentTierInfo {
  tier: 0 | 1 | 2 | 3;
  name: string;
  shortDesc: string;
  bannerTitle: string;
  bannerQuote: string;
  color: string;
  enemySpeedMult: number;
  enemyDmgMult: number;
  rewardMult: number;
}

export const ALIGNMENT_TIERS: AlignmentTierInfo[] = [
  {
    tier: 0,
    name: '微澜',
    shortDesc: '地宫尚沉寂，正常探索',
    bannerTitle: '「群星微澜」',
    bannerQuote: '石壁上的蜡泪缓缓停住……深处尚在熟睡。',
    color: '#8ec5d6',
    enemySpeedMult: 1.0,
    enemyDmgMult: 1.0,
    rewardMult: 1.0
  },
  {
    tier: 1,
    name: '呢喃',
    shortDesc: '魔物移速+10% · 掉落+10% · 出现词缀精英',
    bannerTitle: '「群星呢喃 · 降临度 25%」',
    bannerQuote: '远处的钟声没有响，却有人在石缝里数着你的呼吸。',
    color: '#b48cff',
    enemySpeedMult: 1.1,
    enemyDmgMult: 1.0,
    rewardMult: 1.1
  },
  {
    tier: 2,
    name: '裂目',
    shortDesc: '移速+15% · 心智损耗+25% · 掉落+25% · 战斗房现「古神凝视」',
    bannerTitle: '「裂目初张 · 降临度 50%」',
    bannerQuote: '母神已察觉到叛逃的幼裔——石板上开始睁开暗绯之瞳！',
    color: '#ff6e8a',
    enemySpeedMult: 1.15,
    enemyDmgMult: 1.08,
    rewardMult: 1.25
  },
  {
    tier: 3,
    name: '归位',
    shortDesc: '移速+20% 伤害+15% 敌弹+20% · Boss 65%进二阶 · 掉落+40%',
    bannerTitle: '「群星归位 · 降临度 75%」',
    bannerQuote: '穹顶尽碎，所有梦境皆将醒来——唯有炉火与禁械能撕开这一夜！',
    color: '#ff4769',
    enemySpeedMult: 1.2,
    enemyDmgMult: 1.15,
    rewardMult: 1.4
  }
];

export const AFFIX_META: Record<EliteAffixId, { label: string; color: string; glow: string }> = {
  frenzy: { label: '狂热', color: '#ff6b5a', glow: 'rgba(255, 84, 62, 0.34)' },
  frost: { label: '寒壳', color: '#7ce8ff', glow: 'rgba(92, 214, 255, 0.32)' },
  void: { label: '虚空', color: '#cf8aff', glow: 'rgba(182, 108, 255, 0.36)' }
};

export type AbyssSpriteProvider = (kind: 'obelisk' | 'eye' | 'singularity') => HTMLImageElement | null;

let spriteProvider: AbyssSpriteProvider | null = null;
export function setAbyssSpriteProvider(fn: AbyssSpriteProvider): void {
  spriteProvider = fn;
}
export function getAbyssSprite(kind: 'obelisk' | 'eye' | 'singularity'): HTMLImageElement | null {
  return spriteProvider ? spriteProvider(kind) : null;
}

/**
 * V5.0 克苏鲁降临主线核心系统：「群星归位」降临度 + 禁封星碑二选一事件 + 古神凝视扫射眼 + 精英词缀
 * 独立于 GameEngine.ts，保持主引擎清晰可维护
 */
export class EldritchSystem {
  /** 0 ~ 100 的群星归位进度 */
  public alignment = 0;
  public lastTier: 0 | 1 | 2 | 3 = 0;
  public obelisk: RitualObelisk | null = null;
  public gazeZones: EldritchGazeZone[] = [];
  private gazeCooldown = 3.2;
  private uidSeq = 1;
  private roomObeliskUsed = false;

  public resetRun(): void {
    this.alignment = 0;
    this.lastTier = 0;
    this.obelisk = null;
    this.gazeZones.length = 0;
    this.gazeCooldown = 3.2;
    this.roomObeliskUsed = false;
  }

  public getSnapshot(): {
    alignment: number;
    lastTier: 0 | 1 | 2 | 3;
    obelisk: RitualObelisk | null;
  } {
    return {
      alignment: this.alignment,
      lastTier: this.lastTier,
      obelisk: this.obelisk ? { ...this.obelisk } : null
    };
  }

  public restoreSnapshot(snap: {
    alignment?: number;
    lastTier?: 0 | 1 | 2 | 3;
    obelisk?: RitualObelisk | null;
  }): void {
    this.alignment =
      typeof snap.alignment === 'number' && Number.isFinite(snap.alignment)
        ? Math.max(0, Math.min(100, snap.alignment))
        : 0;
    const derivedTier = this.getTierInfo().tier;
    this.lastTier =
      snap.lastTier === 0 || snap.lastTier === 1 || snap.lastTier === 2 || snap.lastTier === 3
        ? snap.lastTier
        : derivedTier;
    this.obelisk = snap.obelisk ? { ...snap.obelisk } : null;
    this.roomObeliskUsed = this.obelisk ? this.obelisk.state !== 'active' : false;
    this.gazeZones.length = 0;
    this.gazeCooldown = 3.2;
  }

  public getTierInfo(): AlignmentTierInfo {
    if (this.alignment >= 75) return ALIGNMENT_TIERS[3];
    if (this.alignment >= 50) return ALIGNMENT_TIERS[2];
    if (this.alignment >= 25) return ALIGNMENT_TIERS[1];
    return ALIGNMENT_TIERS[0];
  }

  /**
   * 调整降临度（返回若跨越了阶段，则返回新阶段信息以触发叙事横幅）
   */
  public shiftAlignment(delta: number): AlignmentTierInfo | null {
    const prevTier = this.lastTier;
    this.alignment = Math.max(0, Math.min(100, this.alignment + delta));
    const info = this.getTierInfo();
    this.lastTier = info.tier;
    if (info.tier > prevTier) {
      return info;
    }
    return null;
  }

  public enterRoom(roomType: string, roomCleared: boolean, roomW: number, roomH: number, seedHash: number): void {
    this.gazeZones.length = 0;
    this.gazeCooldown = 3.2;
    this.roomObeliskUsed = false;
    this.obelisk = null;

    // 约 40% 未清理战斗房会出现「禁封星碑」，带来驻留镇压 vs 击碎暴走的战术二选一
    if (roomType === 'combat' && !roomCleared && Math.abs(seedHash) % 10 < 4) {
      const side = Math.abs(seedHash) % 2 === 0 ? -1 : 1;
      this.obelisk = {
        x: Math.round(side * Math.min(155, roomW * 0.2)),
        y: Math.round(((seedHash % 3) - 1) * Math.min(58, roomH * 0.12)),
        hp: 150,
        maxHp: 150,
        state: 'active',
        suppressProgress: 0,
        hitFlash: 0,
        pulseSeed: Math.abs(seedHash) * 0.37
      };
    }
  }

  public clearRoomEffects(): void {
    this.gazeZones.length = 0;
  }

  /** 为精英怪掷出克苏鲁词缀（低降临度也有小概率提前体验） */
  public rollAffix(isElite: boolean, rngVal: number): EliteAffixId | undefined {
    if (!isElite) return undefined;
    const tier = this.getTierInfo().tier;
    const chance = tier === 0 ? 0.28 : tier === 1 ? 0.65 : 0.92;
    if (rngVal > chance) return undefined;
    const pick = Math.floor((rngVal / Math.max(0.01, chance)) * 3) % 3;
    return pick === 0 ? 'frenzy' : pick === 1 ? 'frost' : 'void';
  }

  /** V1.3.2 归位 Tier 2（50%+）精英 35% 概率附带与主词缀不同的第二词缀 */
  public rollSecondAffix(
    isElite: boolean,
    firstAffix: EliteAffixId | undefined,
    alignment: number,
    roll: number
  ): EliteAffixId | undefined {
    if (!isElite || !firstAffix || alignment < 50 || roll >= 0.35) return undefined;
    const others: EliteAffixId[] = (['frenzy', 'frost', 'void'] as EliteAffixId[]).filter((a) => a !== firstAffix);
    const idx = Math.floor((roll / 0.35) * others.length) % others.length;
    return others[idx];
  }

  /** 推进禁封星碑镇压进度与「古神凝视」裂隙扫射眼 */
  public update(
    dt: number,
    inCombat: boolean,
    px: number,
    py: number,
    isEPressed: boolean,
    roomW: number,
    roomH: number,
    onObeliskCleansed: (x: number, y: number) => void,
    onGazeBlast: (x: number, y: number, radius: number, damage: number) => void,
    rngFn: () => number = Math.random
  ): void {
    const ob = this.obelisk;
    if (ob) {
      if (ob.hitFlash > 0) ob.hitFlash = Math.max(0, ob.hitFlash - dt);
      if (ob.state === 'active' && !this.roomObeliskUsed) {
        const dist = Math.hypot(px - ob.x, py - ob.y);
        if (dist <= 78) {
          // 靠近自动引导镇压，按住 E 可加速镇压
          ob.suppressProgress = Math.min(1, ob.suppressProgress + dt * (isEPressed ? 0.85 : 0.42));
          if (ob.suppressProgress >= 1) {
            ob.state = 'cleansed';
            this.roomObeliskUsed = true;
            onObeliskCleansed(ob.x, ob.y);
          }
        } else if (ob.suppressProgress > 0) {
          ob.suppressProgress = Math.max(0, ob.suppressProgress - dt * 0.14);
        }
      }
    }

    // 「裂目」（50%+）以上战斗房周期召唤古神凝视警示圈
    const tier = this.getTierInfo().tier;
    if (inCombat && tier >= 2) {
      this.gazeCooldown -= dt;
      if (this.gazeCooldown <= 0) {
        this.gazeCooldown = tier >= 3 ? 4.4 : 6.2;
        const hw = Math.max(80, roomW / 2 - 75);
        const hh = Math.max(80, roomH / 2 - 75);
        const gx = Math.max(-hw, Math.min(hw, px + (rngFn() - 0.5) * 90));
        const gy = Math.max(-hh, Math.min(hh, py + (rngFn() - 0.5) * 70));
        this.gazeZones.push({
          uid: this.uidSeq++,
          x: gx,
          y: gy,
          radius: tier >= 3 ? 72 : 60,
          timer: 1.55,
          maxTimer: 1.55,
          triggered: false
        });
      }
    }

    for (let i = this.gazeZones.length - 1; i >= 0; i--) {
      const z = this.gazeZones[i];
      z.timer -= dt;
      if (!z.triggered && z.timer <= 0.22) {
        z.triggered = true;
        onGazeBlast(z.x, z.y, z.radius, tier >= 3 ? 16 : 12);
      }
      if (z.timer <= 0) {
        this.gazeZones.splice(i, 1);
      }
    }
  }

  /** 子弹击中禁封星碑：激进打碎引发「逆星暴走」召唤高赏金裂隙精英 */
  public damageObelisk(dmg: number): 'ignored' | 'hit' | 'shattered' {
    const ob = this.obelisk;
    if (!ob || ob.state !== 'active' || this.roomObeliskUsed) return 'ignored';
    ob.hp -= dmg;
    ob.hitFlash = 0.12;
    if (ob.hp <= 0) {
      ob.hp = 0;
      ob.state = 'shattered';
      this.roomObeliskUsed = true;
      return 'shattered';
    }
    return 'hit';
  }

  /** 禁械脉冲 Q 联动：科技场强行推进星碑镇压 */
  public techPulseSuppressObelisk(px: number, py: number): 'none' | 'boosted' | 'cleansed' {
    const ob = this.obelisk;
    if (!ob || ob.state !== 'active' || this.roomObeliskUsed) return 'none';
    if (Math.hypot(px - ob.x, py - ob.y) > 250) return 'none';
    ob.suppressProgress = Math.min(1, ob.suppressProgress + 0.55);
    ob.hitFlash = 0.14;
    if (ob.suppressProgress >= 1) {
      ob.state = 'cleansed';
      this.roomObeliskUsed = true;
      return 'cleansed';
    }
    return 'boosted';
  }

  public renderBackLayer(ctx: CanvasRenderingContext2D, nowSec: number): void {
    // 1. 古神凝视扫射眼（暗紫巨眼在石板上缓缓睁开）
    for (const z of this.gazeZones) {
      const progress = Math.max(0, Math.min(1, 1 - z.timer / z.maxTimer));
      const fadeOut = z.triggered ? Math.max(0, z.timer / 0.22) : 1;
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.globalAlpha = fadeOut;

      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, z.radius);
      grad.addColorStop(0, z.triggered ? 'rgba(255, 84, 128, 0.72)' : `rgba(176, 78, 255, ${(0.12 + progress * 0.26).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(104, 34, 122, ${(0.16 + progress * 0.22).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(30, 8, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();

      // 外圈暗绯虚线符环
      ctx.strokeStyle = z.triggered ? '#ff94ad' : 'rgba(232, 132, 198, 0.8)';
      ctx.lineWidth = z.triggered ? 3.2 : 1.6;
      ctx.setLineDash(z.triggered ? [] : [10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, z.radius * (z.triggered ? 1.04 : 0.94), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 缓缓张开的巨眼杏仁轮廓与竖瞳
      const openH = Math.max(2, (z.radius * 0.28) * Math.min(1, progress * 1.25));
      const eyeW = z.radius * 0.56;
      ctx.fillStyle = z.triggered ? '#fff0f6' : '#1f0b2c';
      ctx.strokeStyle = z.triggered ? '#ff5982' : '#d6a4ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-eyeW, 0);
      ctx.quadraticCurveTo(0, -openH, eyeW, 0);
      ctx.quadraticCurveTo(0, openH, -eyeW, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 金紫竖瞳
      const pupilW = z.triggered ? 8 : 2.5 + progress * 3.5;
      ctx.fillStyle = z.triggered ? '#ff2a5f' : '#ffcf66';
      ctx.beginPath();
      ctx.ellipse(0, 0, pupilW, Math.max(2, openH * 0.65), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 禁封星碑底座引导圈
    const ob = this.obelisk;
    if (ob) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.fillStyle = 'rgba(6, 4, 12, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 26, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ob.state === 'active') {
        const pulse = 0.85 + Math.sin(nowSec * 3.8 + ob.pulseSeed) * 0.15;
        ctx.strokeStyle = `rgba(214, 118, 255, ${(0.38 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 4, 72, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        if (ob.suppressProgress > 0.01) {
          ctx.strokeStyle = '#7bf5ff';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 4, 72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ob.suppressProgress);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  public renderObeliskBody(ctx: CanvasRenderingContext2D, nowSec: number): void {
    const ob = this.obelisk;
    if (!ob) return;
    ctx.save();
    ctx.translate(ob.x, ob.y);

    const obImg = getAbyssSprite('obelisk');
    if (ob.state === 'shattered') {
      // 碎裂残骸
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#221c2c';
      ctx.fillRect(-16, 4, 14, 9);
      ctx.fillRect(2, 6, 15, 7);
      ctx.fillRect(-6, -2, 10, 8);
      ctx.fillStyle = '#ff5982';
      ctx.fillRect(-2, 4, 4, 3);
      ctx.restore();
      return;
    }

    if (ob.state === 'cleansed') {
      ctx.globalAlpha = 0.88;
      // 已被圣光/禁械镇压的青金光晕
      const g = ctx.createRadialGradient(0, -14, 4, 0, -14, 42);
      g.addColorStop(0, 'rgba(123, 245, 255, 0.34)');
      g.addColorStop(1, 'rgba(123, 245, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -14, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    if (obImg) {
      if (ob.hitFlash > 0) ctx.globalAlpha = 0.82;
      ctx.drawImage(obImg, -34, -56, 68, 68);
      if (ob.hitFlash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 210, 224, 0.45)';
        ctx.beginPath();
        ctx.arc(0, -22, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 程序化黑曜石方尖碑兜底
      ctx.fillStyle = ob.hitFlash > 0 ? '#ffe0f0' : '#1b1624';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(14, -30);
      ctx.lineTo(17, 10);
      ctx.lineTo(-17, 10);
      ctx.lineTo(-14, -30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = ob.state === 'cleansed' ? '#7bf5ff' : '#8c5eb8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 符文微光
      const runeColor = ob.state === 'cleansed' ? '#9bf4ff' : '#ff5982';
      ctx.fillStyle = runeColor;
      ctx.globalAlpha = 0.65 + Math.sin(nowSec * 5 + ob.pulseSeed) * 0.3;
      ctx.fillRect(-2, -32, 4, 24);
      ctx.fillRect(-8, -22, 16, 3);
    }

    // 状态微标与血条
    if (ob.state === 'active') {
      const label = ob.suppressProgress > 0.05 ? `镇压中 ${Math.round(ob.suppressProgress * 100)}%` : '禁封星碑 [靠近镇压 / 击碎招精英]';
      ctx.globalAlpha = 0.95;
      ctx.font = '700 10px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(10, 8, 18, 0.78)';
      ctx.fillRect(-tw / 2 - 6, -68, tw + 12, 16);
      ctx.strokeStyle = ob.suppressProgress > 0.05 ? '#7bf5ff' : '#c77dff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-tw / 2 - 6, -68, tw + 12, 16);
      ctx.fillStyle = ob.suppressProgress > 0.05 ? '#a8f9ff' : '#f2d9ff';
      ctx.fillText(label, 0, -60);

      if (ob.hp < ob.maxHp) {
        const bw = 42;
        ctx.fillStyle = 'rgba(8, 6, 14, 0.85)';
        ctx.fillRect(-bw / 2, 16, bw, 5);
        ctx.fillStyle = '#ff5982';
        ctx.fillRect(-bw / 2 + 1, 17, Math.max(0, (bw - 2) * (ob.hp / ob.maxHp)), 3);
      }
    }
    ctx.restore();
  }

  /** 绘制精英怪词缀符文光环与微标（支持 V1.3.2 归位 Tier 2 双词缀） */
  public renderEnemyAffix(ctx: CanvasRenderingContext2D, e: EnemyInstance, nowSec: number): void {
    if (!e.affix || e.hp <= 0) return;
    const meta = AFFIX_META[e.affix];
    const meta2 = e.secondAffix ? AFFIX_META[e.secondAffix] : null;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.65 + Math.sin(nowSec * 6 + e.uid) * 0.25;
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.78, e.radius + 7, (e.radius + 7) * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (meta2) {
      ctx.strokeStyle = meta2.color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(0, e.radius * 0.78, e.radius + 11, (e.radius + 11) * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.font = '800 9.5px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ly = -e.radius - 18;
    const labelText = meta2 ? `${meta.label}·${meta2.label}` : meta.label;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(8, 6, 14, 0.9)';
    ctx.strokeText(labelText, 0, ly);
    ctx.fillStyle = meta.color;
    ctx.fillText(labelText, 0, ly);
    ctx.restore();
  }
}

/**
 * V2.1 唯一机制遗物运行时模块（全唯一 maxLevel = 1 + 镀金淬炼 ×1.35 + 零白板防空转）
 * 涵盖：
 *   - 10 件 V2.1 MVP 新增唯一机制遗物：
 *       inverted_idol        倒悬圣像（向移动反方向射击：射速+30%、伤害+25%）
 *       gate_bolt            折门铁栓（进战斗/首领/渎神房前 4s：伤害+40%、暴击+20%）
 *       blood_thorn          血偿荆棘（受伤后 4s 猩红狂暴：伤+35%、贯穿+2、20% 概率吸 2 HP，单窗封顶 10 HP）
 *       thin_ice_veil        薄冰护膜（进房 1 层脆冰盾挡 1 次伤害；碎盾冻结 160px 敌怪 1.6s / 首领减速 40%）
 *       cat_scratch_charm    猫抓护符（空格猫扑清弹叠「炸毛」0..8，下次猫射全量散弹倾泻）
 *       cat_warm_pad         猫窝暖垫（猫脚下常驻 72px 暖光圈，主角站在圈内射速+25%）
 *       arrhythmia_hourglass 失律沙漏（心智 <60 每低 10 点射速+6%、移速+4%）
 *       brass_skeleton_key   铜齿万能匙（持有≥2 把钥匙时，开战第 1 秒及每 6s 不耗钥匙发射 2 枚追踪钥刃）
 *       blasphemous_collar   亵渎项圈（背 1 条 Haunt 全伤+28%，背 2 条+45%）
 *       borrowed_blade       借刀镰刃（机关/Haunt/烛火伤敌时回 2 HP 并射追踪金弧，0.6s CD、单房回血封顶 12 HP）
 *   - 4 件重做为特色规则的唯一遗物：
 *       range_crit   远镜准星（80~360px 距离增伤 0~+45%、暴击额外穿透 +1）
 *       greedy_paw   鎏金抓钩（清房吸全房余烬；每攒 40 余烬[上限3档]每第 5 射必暴）
 *       gale_feather 掠影鸦羽（主动技后 1.2s 拖曳黑羽割裂区挂流血伤）
 *       hearth_charm 不熄灶火（清房后每座未毁火盆爆经验/微疗火星）
 *   - 3 条运行时新协同：
 *       cat_hacker          猫皇黑客（磁铁怀表 + 猫抓护符）
 *       blasphemous_hound   渎神疯犬（失律沙漏 + 亵渎项圈）
 *       frost_blood_revenge 冰锋反噬（薄冰护膜 + 血偿荆棘）
 *       borrowed_soul       借尸还魂（借刀镰刃 + 活体烛台）
 *
 * 红线：零裸 Math.random()、零 DOM 依赖、ctx.save()/ctx.restore() 严格成对闭合
 */
import type { UpgradeItemId } from '../types';

export interface V21EnemyRef {
  uid: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  isBoss?: boolean;
}

export interface V21FeatherZone {
  x: number;
  y: number;
  radius: number;
  timer: number;
  tickCd: number;
  damage: number;
}

export interface V21Callbacks {
  damageEnemy: (uid: number, dmg: number, srcX: number, srcY: number, kb: number, label?: string) => void;
  healPlayer: (amount: number, label?: string) => void;
  spawnPlayerShot: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    dmg: number,
    radius: number,
    color: string,
    homing?: number,
    pierce?: number
  ) => void;
  freezeEnemies: (cx: number, cy: number, radius: number, durationSec: number) => void;
  floatText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  playSfx: (kind: 'ice' | 'keyblade' | 'frenzy' | 'feather' | 'cat_bristle' | 'blade') => void;
}

export const V21_RETIRED_STAT_IDS: ReadonlySet<UpgradeItemId> = new Set<UpgradeItemId>([
  'might',
  'tears_up',
  'swiftness',
  'vitality',
  'magnet'
]);

export const GILD_MULTIPLIER = 1.35;

/** 严格与真实镀金逻辑同源的可镀金唯一遗物白名单（32 件百分百真实强化，绝无假镀金） */
export const GILDABLE_RELIC_IDS: ReadonlySet<UpgradeItemId> = new Set<UpgradeItemId>([
  // V2.1 新增 10 件
  'inverted_idol',
  'gate_bolt',
  'blood_thorn',
  'thin_ice_veil',
  'cat_scratch_charm',
  'cat_warm_pad',
  'arrhythmia_hourglass',
  'brass_skeleton_key',
  'blasphemous_collar',
  'borrowed_blade',
  // V2.1 重做 4 件
  'range_crit',
  'greedy_paw',
  'gale_feather',
  'hearth_charm',
  // V2.0 机制 10 件
  'inverse_bell',
  'living_candle',
  'fire_moth',
  'magnet_watch',
  'echo_coin',
  'split_cloak',
  'bone_anklet',
  'mirror_shard',
  'ember_scythe',
  'mime_mask',
  // 经典核心输出 / 雷霆 / 猫猫 8 件
  'cinder_mantle',
  'pyre_flask',
  'crimson_edge',
  'glass_cannon',
  'heavy_caliber',
  'cat_overdrive',
  'cat_bond',
  'volt_capacitor'
]);

export class V21RelicRuntime {
  public gateBoltTimer = 0;
  public bloodThornTimer = 0;
  public bloodThornHealUsed = 0;
  public iceShieldActive = false;
  public catBristleStacks = 0;
  public keyBladeCd = 0;
  public borrowedBladeCd = 0;
  public borrowedBladeHealRoom = 0;
  public featherTrailTimer = 0;
  public featherSpawnAcc = 0;
  public featherZones: V21FeatherZone[] = [];
  public greedShotCount = 0;
  public animTime = 0;

  public resetRun(): void {
    this.clearRoom();
    this.greedShotCount = 0;
  }

  public clearRoom(): void {
    this.gateBoltTimer = 0;
    this.bloodThornTimer = 0;
    this.bloodThornHealUsed = 0;
    this.iceShieldActive = false;
    this.catBristleStacks = 0;
    this.keyBladeCd = 0;
    this.borrowedBladeCd = 0;
    this.borrowedBladeHealRoom = 0;
    this.featherTrailTimer = 0;
    this.featherSpawnAcc = 0;
    this.featherZones = [];
  }

  public getGildMult(id: UpgradeItemId, gilded: ReadonlySet<UpgradeItemId>): number {
    return gilded.has(id) ? GILD_MULTIPLIER : 1;
  }

  public onEnterCombatRoom(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    keys: number,
    px: number,
    py: number,
    baseDmg: number,
    enemies: V21EnemyRef[],
    cb: V21Callbacks
  ): void {
    this.clearRoom();
    if ((upgrades.gate_bolt ?? 0) > 0) {
      this.gateBoltTimer = 4.0;
      cb.floatText(px, py - 46, '⚡ 折门抢攻!', '#ffd166', 1.05);
    }
    if ((upgrades.thin_ice_veil ?? 0) > 0) {
      this.iceShieldActive = true;
    }
    if ((upgrades.brass_skeleton_key ?? 0) > 0 && keys >= 2) {
      this.fireKeyBlades(px, py, baseDmg, this.getGildMult('brass_skeleton_key', gilded), enemies, cb);
      this.keyBladeCd = 6.0;
    }
  }

  public onPlayerDamaged(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    px: number,
    py: number,
    hasFrostBloodSynergy: boolean,
    cb: V21Callbacks
  ): boolean {
    // 优先消耗「薄冰护膜」抵挡全额伤害并冻结周围敌怪
    if (this.iceShieldActive && (upgrades.thin_ice_veil ?? 0) > 0) {
      this.iceShieldActive = false;
      const g = this.getGildMult('thin_ice_veil', gilded);
      cb.freezeEnemies(px, py, Math.round(160 * g), 1.6 * g);
      cb.playSfx('ice');
      cb.floatText(px, py - 38, '❄ 薄冰碎盾 · 冻结!', '#9ff5ff', 1.15);
      // 协同「冰锋反噬」：碎冰不扣血同样白嫖 4s 猩红贯穿狂暴
      if (hasFrostBloodSynergy && (upgrades.blood_thorn ?? 0) > 0) {
        this.activateBloodThorn(gilded, px, py, cb);
      }
      return true;
    }
    if ((upgrades.blood_thorn ?? 0) > 0) {
      this.activateBloodThorn(gilded, px, py, cb);
    }
    return false;
  }

  private activateBloodThorn(
    _gilded: ReadonlySet<UpgradeItemId>,
    px: number,
    py: number,
    cb: V21Callbacks
  ): void {
    this.bloodThornTimer = 4.0;
    this.bloodThornHealUsed = 0;
    cb.playSfx('frenzy');
    cb.floatText(px, py - 36, '🩸 血偿狂暴!', '#ff5c7c', 1.1);
  }

  public onPlayerHitEnemy(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    rng: () => number,
    cb: V21Callbacks
  ): void {
    if (this.bloodThornTimer > 0 && (upgrades.blood_thorn ?? 0) > 0 && this.bloodThornHealUsed < 10) {
      const chance = 0.2 * this.getGildMult('blood_thorn', gilded);
      if (rng() < chance) {
        this.bloodThornHealUsed += 2;
        cb.healPlayer(2, '碎血珠 +2');
      }
    }
  }

  public onActiveSkill(upgrades: Record<UpgradeItemId, number>, _gilded: ReadonlySet<UpgradeItemId>): void {
    if ((upgrades.gale_feather ?? 0) > 0) {
      this.featherTrailTimer = 1.2;
      this.featherSpawnAcc = 0.16;
    }
  }

  public onCatPounceCleared(
    upgrades: Record<UpgradeItemId, number>,
    clearedCount: number,
    inMagnetSlowField: boolean,
    hasCatHackerSynergy: boolean,
    cx: number,
    cy: number,
    cb: V21Callbacks
  ): void {
    if ((upgrades.cat_scratch_charm ?? 0) <= 0) return;
    if (hasCatHackerSynergy && inMagnetSlowField && clearedCount > 0) {
      this.catBristleStacks = 8;
      cb.playSfx('cat_bristle');
      cb.floatText(cx, cy - 42, '🐾 猫皇满层炸毛 ×8!', '#ffe066', 1.22);
      return;
    }
    if (clearedCount > 0) {
      this.catBristleStacks = Math.min(8, this.catBristleStacks + clearedCount);
      cb.playSfx('cat_bristle');
      cb.floatText(cx, cy - 36, `🐾 炸毛 +${clearedCount} (${this.catBristleStacks}/8)`, '#ffd166', 1.0);
    }
  }

  public consumeCatBristleVolley(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    catX: number,
    catY: number,
    aimAngle: number,
    catShotDmg: number,
    cb: V21Callbacks
  ): boolean {
    if ((upgrades.cat_scratch_charm ?? 0) <= 0 || this.catBristleStacks <= 0) return false;
    const count = Math.min(8, this.catBristleStacks);
    this.catBristleStacks = 0;
    const g = this.getGildMult('cat_scratch_charm', gilded);
    const spread = 0.14;
    const start = aimAngle - ((count - 1) * spread) / 2;
    const dmg = Math.max(12, Math.round(catShotDmg * 1.15 * g));
    for (let i = 0; i < count; i++) {
      const a = start + i * spread;
      cb.spawnPlayerShot(catX, catY, Math.cos(a) * 470, Math.sin(a) * 470, dmg, 6.5, '#ffbe55', 5.0, 1);
    }
    cb.playSfx('cat_bristle');
    cb.floatText(catX, catY - 22, `🐾 炸毛齐射 ×${count}!`, '#ffd166', 1.08);
    return true;
  }

  public onEnvOrHauntHitEnemy(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    px: number,
    py: number,
    ex: number,
    ey: number,
    baseDmg: number,
    enemies: V21EnemyRef[],
    cb: V21Callbacks
  ): void {
    if ((upgrades.borrowed_blade ?? 0) <= 0 || this.borrowedBladeCd > 0) return;
    this.borrowedBladeCd = 0.6;
    const g = this.getGildMult('borrowed_blade', gilded);
    if (this.borrowedBladeHealRoom < 12) {
      this.borrowedBladeHealRoom += 2;
      cb.healPlayer(2, '借刀 +2');
    }
    // 射出 1 道追踪金弧攻击血量最低/最近敌人
    let target: V21EnemyRef | null = null;
    let bestD = Infinity;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - ex, e.y - ey);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }
    const ang = target ? Math.atan2(target.y - py, target.x - px) : Math.atan2(ey - py, ex - px);
    cb.spawnPlayerShot(
      px,
      py,
      Math.cos(ang) * 480,
      Math.sin(ang) * 480,
      Math.max(20, Math.round(baseDmg * 1.25 * g)),
      7,
      '#ffe066',
      7.0,
      1
    );
    cb.playSfx('blade');
  }

  public rollGreedyPawAutoCrit(
    upgrades: Record<UpgradeItemId, number>,
    gold: number,
    _gilded?: ReadonlySet<UpgradeItemId>
  ): boolean {
    if ((upgrades.greedy_paw ?? 0) <= 0) return false;
    this.greedShotCount += 1;
    const tiers = Math.min(3, Math.floor(gold / 40));
    if (tiers <= 0) return false;
    const every = Math.max(3, 6 - tiers);
    return this.greedShotCount % every === 0;
  }

  public getGreedyPawCritBonus(gilded: ReadonlySet<UpgradeItemId>): number {
    return gilded.has('greedy_paw') ? 1.14 : 1;
  }

  /** 计算 V2.1 综合伤害与射速乘数（含镀金 ×1.35） */
  public getStatModifiers(opts: {
    upgrades: Record<UpgradeItemId, number>;
    gilded: ReadonlySet<UpgradeItemId>;
    vx: number;
    vy: number;
    aimAngle: number;
    px: number;
    py: number;
    catX: number;
    catY: number;
    sanity: number;
    hauntCount: number;
    hasBlasphemousHoundSynergy: boolean;
  }): {
    dmgMult: number;
    fireIntervalMult: number;
    moveSpeedMult: number;
    critBonus: number;
    extraPierce: number;
    skillCdMult: number;
  } {
    const {
      upgrades,
      gilded,
      vx,
      vy,
      aimAngle,
      px,
      py,
      catX,
      catY,
      sanity,
      hauntCount,
      hasBlasphemousHoundSynergy
    } = opts;
    let dmgMult = 1;
    let fireIntervalMult = 1;
    let moveSpeedMult = 1;
    let critBonus = 0;
    let extraPierce = 0;
    let skillCdMult = 1;

    // 1. 倒悬圣像：向移动反方向射击射速+18%、伤害+16%（平衡收束：60%风筝下普通约+25%，镀金约+34%）
    if ((upgrades.inverted_idol ?? 0) > 0) {
      const mLen = Math.hypot(vx, vy);
      if (mLen > 20) {
        const dot = (vx / mLen) * Math.cos(aimAngle) + (vy / mLen) * Math.sin(aimAngle);
        if (dot < -0.2) {
          const g = this.getGildMult('inverted_idol', gilded);
          dmgMult *= 1 + 0.16 * g;
          fireIntervalMult /= 1 + 0.18 * g;
        }
      }
    }

    // 2. 折门铁栓：进房前 4s 爆发
    if (this.gateBoltTimer > 0 && (upgrades.gate_bolt ?? 0) > 0) {
      const g = this.getGildMult('gate_bolt', gilded);
      dmgMult *= 1 + 0.4 * g;
      critBonus += 0.2 * g;
    }

    // 3. 血偿荆棘：受伤狂暴 4s
    if (this.bloodThornTimer > 0 && (upgrades.blood_thorn ?? 0) > 0) {
      const g = this.getGildMult('blood_thorn', gilded);
      dmgMult *= 1 + 0.35 * g;
      extraPierce += Math.round(2 * g);
    }

    // 4. 猫窝暖垫：站在猫脚下 72px 暖光圈内射速 +25%
    if ((upgrades.cat_warm_pad ?? 0) > 0) {
      const padR = 72 * this.getGildMult('cat_warm_pad', gilded);
      if (Math.hypot(px - catX, py - catY) <= padR) {
        fireIntervalMult /= 1 + 0.25 * this.getGildMult('cat_warm_pad', gilded);
      }
    }

    // 5. 失律沙漏：心智 <60 每低 10 点射速+6%、移速+4%
    if ((upgrades.arrhythmia_hourglass ?? 0) > 0 && sanity < 60) {
      const steps = Math.floor((60 - Math.max(0, sanity)) / 10);
      if (steps > 0) {
        const g = this.getGildMult('arrhythmia_hourglass', gilded);
        fireIntervalMult /= 1 + steps * 0.06 * g;
        moveSpeedMult *= 1 + steps * 0.04 * g;
      }
    }

    // 6. 亵渎项圈：背 1 条 Haunt 全伤+28%，背 2 条+45%
    if ((upgrades.blasphemous_collar ?? 0) > 0 && hauntCount > 0) {
      const g = this.getGildMult('blasphemous_collar', gilded);
      const bonus = hauntCount >= 2 ? 0.45 : 0.28;
      dmgMult *= 1 + bonus * g;
    }

    // 7. 协同「渎神疯犬」：心智 <35 且背着 Haunt 时主动技 CD 减半、全伤+35%
    if (hasBlasphemousHoundSynergy && sanity < 35 && hauntCount > 0) {
      skillCdMult *= 0.5;
      dmgMult *= 1.35;
    }

    return { dmgMult, fireIntervalMult, moveSpeedMult, critBonus, extraPierce, skillCdMult };
  }

  /** 远镜准星：80~360px 线性距离增伤 0~+45% */
  public getDistanceDamageMult(
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    px: number,
    py: number,
    ex: number,
    ey: number
  ): number {
    if ((upgrades.range_crit ?? 0) <= 0) return 1;
    const d = Math.hypot(ex - px, ey - py);
    const t = Math.max(0, Math.min(1, (d - 80) / 280));
    return 1 + t * 0.45 * this.getGildMult('range_crit', gilded);
  }

  private fireKeyBlades(
    px: number,
    py: number,
    baseDmg: number,
    gildMult: number,
    enemies: V21EnemyRef[],
    cb: V21Callbacks
  ): void {
    const dmg = Math.max(28, Math.round(baseDmg * 1.45 * gildMult));
    let baseAng = 0;
    let bestD = Infinity;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - px, e.y - py);
      if (d < bestD) {
        bestD = d;
        baseAng = Math.atan2(e.y - py, e.x - px);
      }
    }
    for (const off of [-0.22, 0.22]) {
      const a = baseAng + off;
      cb.spawnPlayerShot(px, py, Math.cos(a) * 510, Math.sin(a) * 510, dmg, 7.5, '#ffd97d', 7.5, 2);
    }
    cb.playSfx('keyblade');
    cb.floatText(px, py - 42, '🗝 铜匙齐射!', '#ffd97d', 1.0);
  }

  public update(
    dt: number,
    isCombatActive: boolean,
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    keys: number,
    px: number,
    py: number,
    baseDmg: number,
    stageNumber: number,
    enemies: V21EnemyRef[],
    cb: V21Callbacks
  ): void {
    this.animTime += dt;
    if (this.gateBoltTimer > 0) this.gateBoltTimer = Math.max(0, this.gateBoltTimer - dt);
    if (this.bloodThornTimer > 0) this.bloodThornTimer = Math.max(0, this.bloodThornTimer - dt);
    if (this.borrowedBladeCd > 0) this.borrowedBladeCd = Math.max(0, this.borrowedBladeCd - dt);

    // 铜齿万能匙：持有 ≥2 钥匙时每 6s 自动齐射 2 枚追踪钥刃（镀金只增强伤害 ×1.35，避免冷却双乘膨胀）
    if (isCombatActive && (upgrades.brass_skeleton_key ?? 0) > 0 && keys >= 2) {
      this.keyBladeCd -= dt;
      if (this.keyBladeCd <= 0) {
        const g = this.getGildMult('brass_skeleton_key', gilded);
        this.keyBladeCd = 6.0;
        this.fireKeyBlades(px, py, baseDmg, g, enemies, cb);
      }
    }

    // 掠影鸦羽：主动技后 1.2s 在脚下铺设割裂黑羽流血区（镀金只增强伤害，防止半径双乘）
    if (this.featherTrailTimer > 0 && (upgrades.gale_feather ?? 0) > 0) {
      this.featherTrailTimer = Math.max(0, this.featherTrailTimer - dt);
      this.featherSpawnAcc += dt;
      if (this.featherSpawnAcc >= 0.16 && this.featherZones.length < 18) {
        this.featherSpawnAcc = 0;
        const g = this.getGildMult('gale_feather', gilded);
        this.featherZones.push({
          x: px,
          y: py,
          radius: 28,
          timer: 2.0,
          tickCd: 0.1,
          damage: Math.round((9 + stageNumber * 2) * g)
        });
      }
    }

    for (let i = this.featherZones.length - 1; i >= 0; i--) {
      const z = this.featherZones[i];
      z.timer -= dt;
      z.tickCd -= dt;
      if (z.tickCd <= 0) {
        z.tickCd = 0.45;
        for (const e of enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
            cb.damageEnemy(e.uid, z.damage, z.x, z.y, 15, '羽割');
          }
        }
      }
      if (z.timer <= 0) this.featherZones.splice(i, 1);
    }
  }

  public renderFloor(
    ctx: CanvasRenderingContext2D,
    upgrades: Record<UpgradeItemId, number>,
    gilded: ReadonlySet<UpgradeItemId>,
    catX: number,
    catY: number
  ): void {
    ctx.save();
    // 猫窝暖垫 72px 暖光圈
    if ((upgrades.cat_warm_pad ?? 0) > 0) {
      const padR = 72 * this.getGildMult('cat_warm_pad', gilded);
      const pulse = 0.85 + Math.sin(this.animTime * 4) * 0.12;
      ctx.fillStyle = `rgba(255, 198, 102, ${(0.1 * pulse).toFixed(3)})`;
      ctx.strokeStyle = `rgba(255, 214, 130, ${(0.48 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(catX, catY + 4, padR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 掠影鸦羽黑羽割裂区
    for (const z of this.featherZones) {
      const a = Math.max(0, Math.min(1, z.timer / 2.0));
      ctx.fillStyle = `rgba(110, 200, 255, ${(0.18 * a).toFixed(3)})`;
      ctx.strokeStyle = `rgba(40, 26, 56, ${(0.75 * a).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderPlayerAura(ctx: CanvasRenderingContext2D, px: number, py: number): void {
    ctx.save();
    if (this.iceShieldActive) {
      ctx.strokeStyle = 'rgba(159, 245, 255, 0.85)';
      ctx.fillStyle = 'rgba(115, 224, 255, 0.12)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py - 2, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (this.bloodThornTimer > 0) {
      ctx.strokeStyle = 'rgba(255, 72, 108, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(px, py - 2, 27, this.animTime * 4, this.animTime * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

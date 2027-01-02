/**
 * V2.1 唯一机制遗物运行时模块（全唯一 maxLevel = 1 + 镀金淬炼 ×1.35 + 零白板防空转）
 * 涵盖：
 *   - 10 件 V2.1 MVP 新增唯一机制遗物：
 *       inverted_idol        倒悬圣像（向移动反方向射击：射速+10%、伤害+10%；同向贴脸 -8%）
 *       gate_bolt            折门铁栓（进战斗/首领/渎神房前 3s：伤害+22%、暴击+10%；结束后 2s 移速-8%）
 *       blood_thorn          血偿荆棘（受伤后 4s 猩红狂暴：伤+35%、贯穿+2、20% 概率吸 2 HP，单窗封顶 10 HP）
 *       thin_ice_veil        薄冰护膜（进房 1 层脆冰盾挡 1 次伤害；碎盾冻结 120px 敌怪 1.1s / 首领减速 40%）
 *       cat_scratch_charm    猫抓护符（空格猫扑清弹叠「炸毛」0..8，下次猫射全量散弹倾泻）
 *       cat_warm_pad         猫窝暖垫（猫脚下常驻 72px 暖光圈，主角站在圈内射速+25%）
 *       arrhythmia_hourglass 失律沙漏（心智 <60 每低 10 点射速+6%、移速+4%）
 *       brass_skeleton_key   铜齿万能匙（持有≥2 把钥匙时，每 10s 不耗钥匙发射 2 枚追踪钥刃）
 *       blasphemous_collar   亵渎项圈（背 1 条 Haunt 全伤+16%，背 2 条+28%；受古神纠缠伤害 +15%）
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
    pierce?: number,
    visualStyle?: 'cat_bristle' | 'key_blade' | 'golden_arc'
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
  public gateBoltAfterTimer = 0;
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
    this.gateBoltAfterTimer = 0;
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
    _gilded: ReadonlySet<UpgradeItemId>,
    keys: number,
    px: number,
    py: number,
    _baseDmg: number,
    _enemies: V21EnemyRef[],
    cb: V21Callbacks
  ): void {
    this.clearRoom();
    if ((upgrades.gate_bolt ?? 0) > 0) {
      this.gateBoltTimer = 3.0;
      cb.floatText(px, py - 46, '⚡ 折门抢攻!', '#ffd166', 1.05);
    }
    if ((upgrades.thin_ice_veil ?? 0) > 0) {
      this.iceShieldActive = true;
    }
    if ((upgrades.brass_skeleton_key ?? 0) > 0 && keys >= 2) {
      this.keyBladeCd = 10.0;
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
      cb.freezeEnemies(px, py, Math.round(120 * g), 1.1 * g);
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
      cb.spawnPlayerShot(catX, catY, Math.cos(a) * 470, Math.sin(a) * 470, dmg, 6.2, '#a8f5ff', 5.0, 1, 'cat_bristle');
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
    if (this.borrowedBladeHealRoom < 8) {
      this.borrowedBladeHealRoom += 1;
      cb.healPlayer(1, '借刀 +1');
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
      '#fff0b0',
      7.0,
      1,
      'golden_arc'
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

    // 1. 倒悬圣像（V4.4 收束）：向移动反方向射击 +10% 伤 / +10% 射速；同向贴脸 -8% 伤
    if ((upgrades.inverted_idol ?? 0) > 0) {
      const mLen = Math.hypot(vx, vy);
      if (mLen > 20) {
        const dot = (vx / mLen) * Math.cos(aimAngle) + (vy / mLen) * Math.sin(aimAngle);
        const g = this.getGildMult('inverted_idol', gilded);
        if (dot < -0.2) {
          dmgMult *= 1 + 0.1 * g;
          fireIntervalMult /= 1 + 0.1 * g;
        } else if (dot > 0.65) {
          dmgMult *= 0.92;
        }
      }
    }

    // 2. 折门铁栓（V4.4 收束 + V4.7 轻代价）：进房前 3s 抢攻；结束后 2s 喘息移速 -8%
    if ((upgrades.gate_bolt ?? 0) > 0) {
      if (this.gateBoltTimer > 0) {
        const g = this.getGildMult('gate_bolt', gilded);
        dmgMult *= 1 + 0.22 * g;
        critBonus += 0.1 * g;
      } else if (this.gateBoltAfterTimer > 0) {
        moveSpeedMult *= 0.92;
      }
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

    // 6. 亵渎项圈（V4.4 收束）：背 1 条 Haunt 全伤+16%，背 2 条+28%
    if ((upgrades.blasphemous_collar ?? 0) > 0 && hauntCount > 0) {
      const g = this.getGildMult('blasphemous_collar', gilded);
      const bonus = hauntCount >= 2 ? 0.28 : 0.16;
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
      cb.spawnPlayerShot(px, py, Math.cos(a) * 510, Math.sin(a) * 510, dmg, 7.2, '#ffe89c', 7.5, 2, 'key_blade');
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
    if (this.gateBoltTimer > 0) {
      this.gateBoltTimer = Math.max(0, this.gateBoltTimer - dt);
      if (this.gateBoltTimer === 0 && (upgrades.gate_bolt ?? 0) > 0) {
        this.gateBoltAfterTimer = 2.0;
      }
    } else if (this.gateBoltAfterTimer > 0) {
      this.gateBoltAfterTimer = Math.max(0, this.gateBoltAfterTimer - dt);
    }
    if (this.bloodThornTimer > 0) this.bloodThornTimer = Math.max(0, this.bloodThornTimer - dt);
    if (this.borrowedBladeCd > 0) this.borrowedBladeCd = Math.max(0, this.borrowedBladeCd - dt);

    // 铜齿万能匙：持有 ≥2 钥匙时每 10s 自动齐射 2 枚追踪钥刃（镀金只增强伤害 ×1.35，避免冷却双乘膨胀）
    if (isCombatActive && (upgrades.brass_skeleton_key ?? 0) > 0 && keys >= 2) {
      this.keyBladeCd -= dt;
      if (this.keyBladeCd <= 0) {
        const g = this.getGildMult('brass_skeleton_key', gilded);
        this.keyBladeCd = 10.0;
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
    catY: number,
    px?: number,
    py?: number
  ): void {
    ctx.save();
    // 1. 猫窝暖垫：暗金织毯双圈 + 中央淡猫爪/M印圣印 + 8 放射针脚 + 上升暖金微火星
    if ((upgrades.cat_warm_pad ?? 0) > 0) {
      const padR = 72 * this.getGildMult('cat_warm_pad', gilded);
      const padCx = catX;
      const padCy = catY + 4;
      const inPad = px !== undefined && py !== undefined && Math.hypot(px - catX, py - catY) <= padR;
      const isGild = gilded.has('cat_warm_pad');
      const pulse = 0.85 + Math.sin(this.animTime * 3.4) * 0.14;

      // 双层柔暖织毯底色（站入后提暖显亮）
      ctx.fillStyle = inPad
        ? `rgba(224, 154, 72, ${(0.12 * pulse).toFixed(3)})`
        : `rgba(184, 128, 62, ${(0.07 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(padCx, padCy, padR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = inPad
        ? `rgba(242, 210, 139, ${(0.07 * pulse).toFixed(3)})`
        : `rgba(221, 208, 184, ${(0.035 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(padCx, padCy, padR * 0.68, 0, Math.PI * 2);
      ctx.fill();

      // 外圈：站入时亮古铜实线，平铺时暗金虚线织边
      if (inPad || isGild) {
        ctx.strokeStyle = isGild
          ? `rgba(242, 210, 139, ${(inPad ? 0.82 : 0.56).toFixed(3)})`
          : `rgba(232, 184, 102, ${(0.72 * pulse).toFixed(3)})`;
        ctx.lineWidth = inPad ? 2.2 : 1.7;
        ctx.beginPath();
        ctx.arc(padCx, padCy, padR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(184, 146, 78, ${(0.45 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.arc(padCx, padCy, padR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 内细织圈 + 8 枚放射针脚纹
      ctx.strokeStyle = `rgba(221, 208, 184, ${(inPad ? 0.36 : 0.2).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(padCx, padCy, padR - 9, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(padCx + Math.cos(ang) * (padR - 13), padCy + Math.sin(ang) * (padR - 13));
        ctx.lineTo(padCx + Math.cos(ang) * (padR - 4), padCy + Math.sin(ang) * (padR - 4));
        ctx.stroke();
      }

      // 中央极淡猫爪印圣纹
      const pawA = (inPad ? 0.24 : 0.13) * pulse;
      ctx.fillStyle = `rgba(242, 210, 139, ${pawA.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(padCx, padCy + 4, 11, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const toes = [
        [-10, -6],
        [-3.5, -11],
        [3.5, -11],
        [10, -6]
      ];
      for (const [ox, oy] of toes) {
        ctx.beginPath();
        ctx.ellipse(padCx + ox, padCy + oy, 3.6, 4.6, ox * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }

      // 缓缓上升的暖金微火星（确定性相位）
      const sparkCount = inPad ? 5 : 3;
      for (let i = 0; i < sparkCount; i++) {
        const seed = i * 2.13;
        const life = (this.animTime * 0.55 + seed) % 1;
        const ang = seed * 1.9 + this.animTime * 0.25;
        const rr = padR * (0.28 + ((i * 37) % 52) / 100);
        const sx = padCx + Math.cos(ang) * rr;
        const sy = padCy + Math.sin(ang) * rr * 0.72 - life * 22;
        const sa = Math.sin(life * Math.PI) * (inPad ? 0.7 : 0.42);
        ctx.fillStyle = `rgba(242, 210, 139, ${sa.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, inPad ? 2.1 : 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 掠影鸦羽：暗紫寒雾底垫 + 3 片确定性旋转飘散黑鸦羽 + 2 道霜青交叉刃痕
    for (const z of this.featherZones) {
      const a = Math.max(0, Math.min(1, z.timer / 2.0));
      const seed = (z.x * 0.13 + z.y * 0.29) % (Math.PI * 2);
      // 暗紫寒雾双层底垫
      ctx.fillStyle = `rgba(54, 34, 72, ${(0.28 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(143, 212, 222, ${(0.09 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // 虚线风纹外边
      ctx.strokeStyle = `rgba(143, 212, 222, ${(0.34 * a).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, seed + this.animTime * 0.8, seed + this.animTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2 道细锐霜青交叉割裂刃痕
      const slashLen = z.radius * 0.68;
      ctx.strokeStyle = `rgba(216, 244, 250, ${(0.48 * a).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(z.x + Math.cos(seed) * -slashLen, z.y + Math.sin(seed) * -slashLen);
      ctx.lineTo(z.x + Math.cos(seed) * slashLen, z.y + Math.sin(seed) * slashLen);
      ctx.moveTo(z.x + Math.cos(seed + 1.1) * -slashLen * 0.78, z.y + Math.sin(seed + 1.1) * -slashLen * 0.78);
      ctx.lineTo(z.x + Math.cos(seed + 1.1) * slashLen * 0.78, z.y + Math.sin(seed + 1.1) * slashLen * 0.78);
      ctx.stroke();

      // 3 片飘散黑鸦羽片（确定性位置与缓慢旋动）
      for (let i = 0; i < 3; i++) {
        const ang = seed + (i * Math.PI * 2) / 3 + this.animTime * 0.5;
        const dist = z.radius * (0.28 + i * 0.14);
        const fx = z.x + Math.cos(ang) * dist;
        const fy = z.y + Math.sin(ang) * dist;
        const frot = ang + 0.8 + Math.sin(this.animTime * 2 + i) * 0.3;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(frot);
        ctx.fillStyle = `rgba(26, 21, 32, ${(0.88 * a).toFixed(3)})`;
        ctx.strokeStyle = `rgba(143, 212, 222, ${(0.45 * a).toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.quadraticCurveTo(0, -3.6, 7, 0);
        ctx.quadraticCurveTo(0, 3.6, -7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // 羽轴细线
        ctx.strokeStyle = `rgba(221, 208, 184, ${(0.35 * a).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  public renderPlayerAura(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    opts?: {
      catX?: number;
      catY?: number;
      invertedIdolActive?: boolean;
      hauntCount?: number;
      hasCollar?: boolean;
      hasHourglass?: boolean;
      sanity?: number;
      gilded?: ReadonlySet<UpgradeItemId>;
    }
  ): void {
    ctx.save();
    const cy = py - 2;
    const gilded = opts?.gilded;

    // 1. 薄冰护膜：旋转六角棱面冰晶穹罩 + 霜白反光切面 + 3 枚绕体菱形冰屑
    if (this.iceShieldActive) {
      const hexR = 25;
      const rot = this.animTime * 0.55;
      const isGild = Boolean(gilded?.has('thin_ice_veil'));
      ctx.fillStyle = 'rgba(143, 212, 222, 0.1)';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = rot + (i * Math.PI) / 3;
        const vx = px + Math.cos(ang) * hexR;
        const vy = cy + Math.sin(ang) * hexR;
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isGild ? 'rgba(242, 210, 139, 0.85)' : 'rgba(216, 244, 250, 0.84)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 内反光棱面线（11 点钟暖霜高光）
      ctx.strokeStyle = 'rgba(245, 251, 255, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const ang = rot + (i * Math.PI) / 3 + Math.PI * 0.83;
        const vx = px + Math.cos(ang) * (hexR - 4.5);
        const vy = cy + Math.sin(ang) * (hexR - 4.5);
        if (i === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.stroke();

      // 3 枚绕体公转菱形冰屑晶粒
      for (let i = 0; i < 3; i++) {
        const ang = -this.animTime * 1.45 + (i * Math.PI * 2) / 3;
        const sx = px + Math.cos(ang) * (hexR + 5);
        const sy = cy + Math.sin(ang) * (hexR + 5);
        ctx.fillStyle = '#E8FAFF';
        ctx.strokeStyle = '#5399AE';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(sx + 2.6, sy);
        ctx.lineTo(sx, sy + 4);
        ctx.lineTo(sx - 2.6, sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 2. 血偿荆棘：暗绯缠绕藤蔓双弧 + 8 枚外指尖锐荆棘刺 + 呼吸血珠星点
    if (this.bloodThornTimer > 0) {
      const ratio = Math.max(0, Math.min(1, this.bloodThornTimer / 4.0));
      const baseR = 29;
      const rot = this.animTime * 2.2;
      const pulse = 0.72 + Math.sin(this.animTime * 9) * 0.28;
      // 暗墨底衬 + 绯红藤弧
      ctx.strokeStyle = `rgba(110, 22, 34, ${(0.55 + ratio * 0.3).toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(px, cy, baseR, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(217, 78, 69, ${(0.52 + pulse * 0.36).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([14, 5]);
      ctx.beginPath();
      ctx.arc(px, cy, baseR, rot + 0.3, rot + 0.3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // 8 枚尖锐外指荆棘刺
      ctx.fillStyle = '#D94E45';
      ctx.strokeStyle = '#1A151B';
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 8; i++) {
        const ang = rot + (i * Math.PI) / 4;
        const tipR = baseR + 7.5;
        const tx = px + Math.cos(ang) * tipR;
        const ty = cy + Math.sin(ang) * tipR;
        const blx = px + Math.cos(ang - 0.14) * (baseR - 1);
        const bly = cy + Math.sin(ang - 0.14) * (baseR - 1);
        const brx = px + Math.cos(ang + 0.14) * (baseR - 1);
        const bry = cy + Math.sin(ang + 0.14) * (baseR - 1);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(blx, bly);
        ctx.lineTo(brx, bry);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // 4 颗呼吸血珠星点
      ctx.fillStyle = `rgba(255, 224, 216, ${(0.65 * pulse).toFixed(3)})`;
      for (let i = 0; i < 4; i++) {
        const ang = -rot * 0.8 + i * (Math.PI / 2);
        ctx.beginPath();
        ctx.arc(px + Math.cos(ang) * (baseR - 3), cy + Math.sin(ang) * (baseR - 3), 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. 折门铁栓：进房前 4s 脚下古铜双箭头冲锋弧（克制不遮弹幕）
    if (this.gateBoltTimer > 0) {
      const r = Math.max(0, Math.min(1, this.gateBoltTimer / 4.0));
      const gr = 22;
      ctx.strokeStyle = `rgba(242, 210, 139, ${(0.48 * r + 0.18).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py + 8, gr, -0.55, 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py + 8, gr, Math.PI - 0.55, Math.PI + 0.55);
      ctx.stroke();
      // 左右小铁栓菱尖
      ctx.fillStyle = `rgba(242, 210, 139, ${(0.65 * r + 0.18).toFixed(3)})`;
      for (const sgn of [-1, 1]) {
        const ax = px + sgn * (gr + 4);
        const ay = py + 8;
        ctx.beginPath();
        ctx.moveTo(ax + sgn * 4, ay);
        ctx.lineTo(ax - sgn * 2, ay - 3.5);
        ctx.lineTo(ax - sgn * 2, ay + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 4. 倒悬圣像：倒退射击时脚侧亮起骨金倒悬半月弧与悬珠
    if (opts?.invertedIdolActive) {
      const pulse = 0.72 + Math.sin(this.animTime * 8) * 0.25;
      ctx.strokeStyle = `rgba(242, 210, 139, ${(0.76 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(px, py + 8, 20, 0.35, Math.PI - 0.35);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 246, 222, ${(0.88 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py + 28, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. 亵渎项圈：背负 Haunt 且佩戴项圈时肩后浮现 1..2 枚暗紫符印珠
    const hCount = opts?.hauntCount ?? 0;
    if (opts?.hasCollar && hCount > 0) {
      const n = Math.min(2, hCount);
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (n === 1 ? 0 : (i === 0 ? -0.58 : 0.58)) + Math.sin(this.animTime * 2.5 + i) * 0.08;
        const ox = px + Math.cos(ang) * 24;
        const oy = cy - 6 + Math.sin(ang) * 18;
        ctx.fillStyle = 'rgba(155, 107, 201, 0.35)';
        ctx.beginPath();
        ctx.arc(ox, oy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C77DFF';
        ctx.strokeStyle = '#1A151B';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ox, oy, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 6. 失律沙漏：心智 <60 加速时脚下缓慢旋动靛青刻度细弧
    if (opts?.hasHourglass && (opts.sanity ?? 100) < 60) {
      const mad = Math.min(1, (60 - (opts.sanity ?? 60)) / 60);
      const speed = 1.4 + mad * 2.4;
      const rot = this.animTime * speed;
      ctx.strokeStyle = `rgba(143, 212, 222, ${(0.28 + mad * 0.32).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 7]);
      ctx.beginPath();
      ctx.arc(px, py + 11, 17, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 7. 猫抓护符：猫身周环绕 0..8 枚金橘小爪火符珠（满 8 呈明亮暖金闪烁）
    if (this.catBristleStacks > 0 && opts?.catX !== undefined && opts?.catY !== undefined) {
      const count = Math.min(8, this.catBristleStacks);
      const isFull = count >= 8;
      const orbitR = 21;
      const flicker = 0.78 + Math.sin(this.animTime * (isFull ? 14 : 6)) * 0.22;
      for (let i = 0; i < count; i++) {
        const ang = this.animTime * (isFull ? 3.1 : 1.7) + (i * Math.PI * 2) / count;
        const bx = opts.catX + Math.cos(ang) * orbitR;
        const by = opts.catY - 2 + Math.sin(ang) * (orbitR * 0.78);
        if (isFull) {
          ctx.fillStyle = `rgba(242, 210, 139, ${(0.34 * flicker).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isFull ? '#FFF0C2' : '#E0863B';
        ctx.strokeStyle = '#1A151B';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(bx, by - 3.2);
        ctx.lineTo(bx + 2.6, by);
        ctx.lineTo(bx, by + 3.2);
        ctx.lineTo(bx - 2.6, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/**
 * 游戏核心数据类型定义（以撒式地牢关卡闯关 + 随机房间 + 狸花猫伙伴版）
 */

export type GamePhase = 'lobby' | 'playing' | 'levelup' | 'event' | 'paused' | 'act1_clear' | 'act2_clear' | 's9_storm_choice' | 'gameover' | 'victory';

export type SaveSlotId = 'normal' | 'daily';

export type LobbySpotId =
  | 'hero_knight'
  | 'hero_ranger'
  | 'hero_mage'
  | 'cat_nest'
  | 'altar'
  | 'archive'
  | 'boss_rush'
  | 'portal_new'
  | 'portal_resume'
  | 'portal_rift'
  | 'reserved_cat_shrine'
  | 'reserved_library'
  | 'reserved_forge'
  | 'reserved_blueprint';

export interface LobbyInteractPrompt {
  spotId: LobbySpotId;
  label: string;
  actionText: string;
  accentColor: string;
}

/**
 * 英雄基础弹幕流派 ID
 */
export type ShotStyleId = 'sword_wave' | 'ranger_arrow' | 'arcane_tear';

/**
 * R4 道具 8 流派主归属框架
 */
export type ItemArchetype = 'ember' | 'storm' | 'tech' | 'cat' | 'curse' | 'blade' | 'arcane' | 'vanguard';

/**
 * R4 开局誓约 ID
 */
export type VowId = 'ember' | 'storm' | 'observatory' | 'none';

export type SynergyHintState = 'ready' | 'missing' | 'active' | 'maxed';

export interface VowConfig {
  id: VowId;
  name: string;
  quote: string;
  shortDesc: string;
  color: string;
  icon: string;
  boostedArchetypes: ItemArchetype[];
  reducedArchetypes?: ItemArchetype[];
  /** V1.3 誓约法则与升阶描述 */
  tier1Desc?: string;
  vowRuleDesc?: string;
  tier2Desc?: string;
  tier3Desc?: string;
}

/**
 * 弹幕改造与属性升级 ID
 */
export type UpgradeItemId =
  | 'multishot'
  | 'piercing'
  | 'homing'
  | 'chain_bolt'
  | 'ember_burst'
  | 'ricochet'
  | 'boomerang'
  | 'orbit_shield'
  | 'nova_dash'
  | 'glass_cannon'
  | 'blood_pact'
  | 'heavy_caliber'
  | 'cat_overdrive'
  | 'cat_eye'
  | 'cat_collar'
  | 'greed_curse'
  | 'cat_bond'
  | 'might'
  | 'tears_up'
  | 'range_crit'
  | 'swiftness'
  | 'magnet'
  | 'vitality'
  | 'moon_seal'
  | 'echo_bell'
  | 'greedy_paw'
  | 'tesla_pylon'
  | 'rail_capacitor'
  | 'gravity_well'
  | 'emp_pulse'
  | 'drone_turret'
  | 'overclock_core'
  | 'cinder_mantle'
  | 'pyre_flask'
  | 'volt_capacitor'
  | 'gale_feather'
  | 'iron_bastion'
  | 'hearth_charm'
  | 'crimson_edge'
  | 'starlight_lens'
  | 'lightning_rod'
  | 'storm_afterimage'
  | 'bipolar_arc'
  | 'valgoth_brand'
  // V2.0 跨流派零门槛机制类新道具（10 件）
  | 'inverse_bell'
  | 'living_candle'
  | 'fire_moth'
  | 'magnet_watch'
  | 'echo_coin'
  | 'split_cloak'
  | 'bone_anklet'
  | 'mirror_shard'
  | 'ember_scythe'
  | 'mime_mask'
  // V2.1 全唯一制第一批 MVP 新增机制遗物（10 件）
  | 'inverted_idol'
  | 'gate_bolt'
  | 'blood_thorn'
  | 'thin_ice_veil'
  | 'cat_scratch_charm'
  | 'cat_warm_pad'
  | 'arrhythmia_hourglass'
  | 'brass_skeleton_key'
  | 'blasphemous_collar'
  | 'borrowed_blade';

export type CatVariant = 'classic_tabby' | 'orange_tabby';

export type EnemyId =
  | 'slime'
  | 'bat'
  | 'skeleton'
  | 'knight'
  | 'acolyte'
  | 'drowned_acolyte'
  | 'silk_skeleton'
  | 'brass_sentinel'
  | 'tide_choirist'
  | 'prism_eye'
  | 'dream_moth'
  | 'burrow_worm'
  | 'tether_prism'
  | 'mirror_warden'
  | 'gulper_sac'
  | 'mine_weaver'
  | 'effigy_binder'
  | 'boss_bell'
  | 'boss_warden'
  | 'boss_reaper'
  | 'boss_eye'
  | 'boss_sirena'
  | 'boss_mara'
  | 'boss_august'
  | 'boss_chorus'
  | 'boss_mother'
  | 'boss_valgoth'
  | 'boss_vesper'
  | 'boss_orig_bell';

export type BossEchoId = 'bell_echo' | 'warden_frost';

export type PickupKind = 'xp_small' | 'xp_medium' | 'xp_large' | 'meat' | 'magnet_orb' | 'chest' | 'gold' | 'key' | 'stardust';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type RoomType = 'start' | 'combat' | 'treasure' | 'shrine' | 'altar' | 'cat_den' | 'shop' | 'secret' | 'boss' | 'cursed' | 'vault';

export type CombatRoomVariant = 'pendulum' | 'causeway' | 'ember_circle' | 'prism_gallery' | 'timed_cage';

/** V3.0/V4.4 非矩形战斗房建筑原型（与怪物 AI / 走位 / 掩体 / 弹反深度联动） */
export type RoomArchetypeId =
  | 'octagon_nave'
  | 'cruciform_alcove'
  | 'twin_bridge_chasm'
  | 'central_dais'
  | 'narrow_corridor'
  | 'vertical_shaft'
  | 'hollow_courtyard'
  | 'l_ambush_hall';

/** V4.4 四大零新贴图战斗房解题机制 */
export type RoomMechanicId = 'ward_totem' | 'blackout_brazier' | 'linked_twins' | 'bounty_mark';

/**
 * 战斗房额外目标（完成后给额外奖励，失败不影响开门）
 */
export type RoomObjectiveKind = 'flawless' | 'timed' | 'guard';

export interface RoomObjective {
  kind: RoomObjectiveKind;
  /** 限时目标的时间上限（秒） */
  timeLimit?: number;
}

export type StageThemeId = 'crypt' | 'ossuary' | 'abyss' | 'rift' | 'tide' | 'cocoon' | 'observatory' | 'belfry' | 'dreamcore';

/** R5a 第 5 层「潮汐回廊」专属涨落潮相位 */
export type TidePhase = 'ebb' | 'rising' | 'high';

export interface ObstacleBox {
  x: number; // 相对房间中心坐标
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'brazier' | 'crate';
  hp?: number;
  maxHp?: number;
  hitFlashTimer?: number;
}

export interface TrapTile {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spikes';
  phaseOffset: number;
}

export type SanityTier = 'lucid' | 'uneasy' | 'frayed' | 'shattered';

export interface RoomEventChoice {
  id: string;
  title: string;
  badge: string;
  badgeColor: string;
  description: string;
  disabled?: boolean;
  /** V1.2 余烬坊分组标题（交易 / 回收 / 强化炉） */
  group?: string;
}

export interface RoomEventResultBanner {
  text: string;
  tone: 'win' | 'warn' | 'fail' | 'info' | 'gild';
}

export interface RoomEventModalData {
  roomType: 'altar' | 'cat_den' | 'shop' | 'observatory' | 'shrine' | 'vault';
  title: string;
  subtitle: string;
  choices: RoomEventChoice[];
  /** V1.2.1 驻留在弹窗顶部的最新操作结果横幅（防止重绘或遮挡导致看不到结果） */
  resultBanner?: RoomEventResultBanner;
}

export interface RoomData {
  gx: number;
  gy: number;
  key: string;
  type: RoomType;
  width: number;
  height: number;
  doors: Record<Direction, boolean>;
  cleared: boolean;
  visited: boolean;
  obstacles: ObstacleBox[];
  traps: TrapTile[];
  eventUsed: boolean;
  hasPortal: boolean;
  savedPickups: Array<{ kind: PickupKind; x: number; y: number; value: number }>;
  /** 首次进入需要 1 把钥匙 */
  locked?: boolean;
  /** 战斗房额外目标 */
  objective?: RoomObjective | null;
  /** V2.0 普通战斗房地形/机关变体 */
  combatVariant?: CombatRoomVariant;
  /** V3.0 非矩形战斗房建筑原型 */
  archetype?: RoomArchetypeId;
  /** V4.4 战斗房解题机制 */
  combatMechanic?: RoomMechanicId;
}

export interface StageData {
  stageNumber: number;
  theme: StageThemeId;
  stageName: string;
  currentRoomKey: string;
  seed?: string;
  rooms: Record<string, RoomData>;
}

export interface MinimapRoomInfo {
  gx: number;
  gy: number;
  type: RoomType;
  visited: boolean;
  cleared: boolean;
  isCurrent: boolean;
  doors: Record<Direction, boolean>;
  /** 未探索且房型被隐藏（显示 ?） */
  hiddenType?: boolean;
  locked?: boolean;
}

export type SpriteId =
  | 'hero_knight_0'
  | 'hero_knight_1'
  | 'hero_mage_0'
  | 'hero_mage_1'
  | 'hero_ranger_0'
  | 'hero_ranger_1'
  | 'cat_tabby_0'
  | 'cat_tabby_1'
  | 'cat_orange_0'
  | 'cat_orange_1'
  | 'slime_0'
  | 'slime_1'
  | 'bat_0'
  | 'bat_1'
  | 'skeleton_0'
  | 'skeleton_1'
  | 'knight_0'
  | 'knight_1'
  | 'acolyte_0'
  | 'acolyte_1'
  | 'drowned_acolyte_0'
  | 'drowned_acolyte_1'
  | 'silk_skeleton_0'
  | 'silk_skeleton_1'
  | 'brass_sentinel_0'
  | 'brass_sentinel_1'
  | 'tide_choirist_0'
  | 'tide_choirist_1'
  | 'prism_eye_0'
  | 'prism_eye_1'
  | 'dream_moth_0'
  | 'dream_moth_1'
  | 'boss_bell_0'
  | 'boss_bell_1'
  | 'boss_warden_0'
  | 'boss_warden_1'
  | 'boss_reaper_0'
  | 'boss_reaper_1'
  | 'boss_eye_0'
  | 'boss_eye_1'
  | 'boss_sirena_0'
  | 'boss_sirena_1'
  | 'boss_mara_0'
  | 'boss_mara_1'
  | 'boss_august_0'
  | 'boss_august_1'
  | 'boss_chorus_0'
  | 'boss_chorus_1'
  | 'boss_mother_0'
  | 'boss_mother_1'
  | 'xp_small'
  | 'xp_medium'
  | 'xp_large'
  | 'meat'
  | 'magnet_orb'
  | 'chest'
  | 'gold'
  | 'key'
  | 'stardust'
  | 'proj_dagger'
  | 'proj_sword'
  | 'proj_tear'
  | 'proj_tear_homing'
  | 'proj_tear_fire'
  | 'proj_cat_paw'
  | 'icon_dagger'
  | 'icon_orbit_blade'
  | 'icon_lightning'
  | 'icon_ember_nova'
  | 'icon_might'
  | 'icon_haste'
  | 'icon_magnet'
  | 'icon_swiftness'
  | 'icon_vitality'
  | 'icon_multishot'
  | 'icon_homing'
  | 'icon_ricochet'
  | 'icon_cat'
  | 'icon_boomerang'
  | 'icon_shield'
  | 'icon_glass_cannon'
  | 'icon_blood_pact'
  | 'icon_heavy'
  | 'icon_greed'
  | 'icon_cat_eye'
  | 'icon_cat_collar'
  | 'icon_moon_seal'
  | 'icon_bell'
  | 'icon_greedy_paw';

export interface HeroConfig {
  id: string;
  name: string;
  title: string;
  description: string;
  shotStyle: ShotStyleId;
  shotStyleName: string;
  spriteFrames: [SpriteId, SpriteId];
  maxHp: number;
  moveSpeed: number;
  baseDamage: number;
  fireInterval: number;
  shotSpeed: number;
  shotRange: number;
  critChance: number;
  pickupRadiusBonus: number;
  lore?: string;
  /** 专属主动技能（Shift 或鼠标右键触发） */
  skillName: string;
  skillDesc: string;
  /** [PLACEHOLDER · 待试玩] 技能冷却（秒） */
  skillCooldown: number;
}

/**
 * 道具协同：两件道具同时达到等级后触发质变效果
 */
export interface SynergyConfig {
  id: string;
  name: string;
  requires: Array<{ id: UpgradeItemId; level: number }>;
  desc: string;
}

export interface UpgradeItemConfig {
  id: UpgradeItemId;
  name: string;
  icon: SpriteId;
  maxLevel: number;
  category: 'tear_mod' | 'curse' | 'stat' | 'companion' | 'tech';
  /** R4 道具主归属流派（8 流派框架唯一归属） */
  archetype: ItemArchetype;
  /** R4 道具多标签（用于流派交叉检索与誓约权重） */
  tags?: ItemArchetype[];
  summary: string;
  perLevelDesc: string;
  pros?: string;
  cons?: string;
  lore?: string;
  /** V1.3 遗物分层（0=初始基础池，1~3=里程碑/行为解锁，4=禁械蓝图） */
  unlockTier?: 0 | 1 | 2 | 3 | 4;
  /** 需要的永久解锁（缺省表示默认可用） */
  unlockId?: string;
  unlockHint?: string;
  /** V1.3 营地祭坛魂晶提前买断价格（可选双通道） */
  unlockShardCost?: number;
  /** V2.1 全唯一制：标记已剥离出遗物池的纯白板数值卡（仅留作旧档兼容） */
  retiredFromRelicPool?: boolean;
}

/** V1.3 P2 终局「星蚀（Ascension）」0~5 阶配置 */
export interface AscensionConfig {
  level: 0 | 1 | 2 | 3 | 4 | 5;
  name: string;
  shortDesc: string;
  enemyDmgMult: number;
  shardMult: number;
  color: string;
}

export interface EnemyConfig {
  id: EnemyId;
  name: string;
  spriteFrames: [SpriteId, SpriteId];
  baseHp: number;
  speed: number;
  damage: number;
  radius: number;
  scale: number;
  xpValue: number;
  knockbackResist: number;
  isBoss?: boolean;
}

export interface PlayerState {
  heroId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  aimAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  baseMoveSpeed: number;
  basePickupRadius: number;
  invulnTimer: number;
  hitFlashTimer: number;
  animTimer: number;
  fireCooldown: number;
  catFireCooldown: number;
  hurtRageTimer?: number;
  upgrades: Record<UpgradeItemId, number>;
  kills: number;
  totalDamageDealt: number;
  /** 局内货币：余烬（沿用 gold 字段名兼容 v1/v2 旧存档） */
  gold?: number;
  /** 局内消耗品：钥匙（开启上锁的门） */
  keys?: number;
  /** V1.2 稀有心智净化道具：炙星鱼干（旧存档默认 0，新局默认 1） */
  driedFish?: number;
  /** V1.2 心智值（0~100，旧存档默认 100） */
  sanity?: number;
  /** V1.2 喂猫「澄明定心」剩余时间（秒，期间免疫掉 San 且减伤 15%） */
  calmTimer?: number;
  /** V1.2 余烬坊淬烬锻打累计局内基础伤害加成（小数，如 0.10 表示 +10%） */
  forgeDamageBonus?: number;
  /** 已获得但尚未结算的升级次数（清房后统一三选一） */
  pendingLevelUps?: number;
  /** 英雄主动技能剩余冷却（秒） */
  skillCooldown?: number;
  /** 猫扑技能剩余冷却（秒） */
  catSkillCooldown?: number;
}

export interface CatCompanionState {
  variant: CatVariant;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  animTimer: number;
  pounceTimer: number;
  speechText: string | null;
  speechTimer: number;
}

export interface EnemyInstance {
  uid: number;
  configId: EnemyId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  scale: number;
  xpValue: number;
  knockbackResist: number;
  hitFlashTimer: number;
  /** 受击挤压拉伸弹性计时器（秒） */
  hitSquashTimer?: number;
  /** 受击冲击方向单位向量（用于受击形变与微抖） */
  hitDirX?: number;
  hitDirY?: number;
  /** 本次受击是否为暴击（暴击闪金白，普攻闪纯白） */
  hitCritFlash?: boolean;
  animOffset: number;
  isBoss: boolean;
  isElite: boolean;
  /** V5.0 克苏鲁降临精英词缀 */
  affix?: 'frenzy' | 'frost' | 'void';
  /** V1.3.2 归位 Tier 2 (50%+) 精英双词缀 */
  secondAffix?: 'frenzy' | 'frost' | 'void';
  aiState?:
    | 'chase'
    | 'windup'
    | 'dash'
    | 'recover'
    | 'shoot_windup'
    | 'chant_windup'
    | 'laser_aim'
    | 'laser_fire'
    | 'blink_windup'
    | 'burrow'
    | 'burrow_warn'
    | 'shield_reflect'
    | 'absorb_bullets'
    | 'boss_sweep'
    | 'boss_grid'
    | 'boss_windmill'
    | 'boss_wave';
  aiTimer?: number;
  aiCooldown?: number;
  aimDirX?: number;
  aimDirY?: number;
  isMini?: boolean;
  shieldAngle?: number;
  bossPatternIdx?: number;
  /** 冲锋撞上石柱后的长时间眩晕（受到的伤害提高） */
  stunned?: boolean;
  /** R8 忘却梦蛾瞬移落点预告坐标 */
  blinkTargetX?: number;
  blinkTargetY?: number;
  /** R8 棱镜观测眼锁定激光角度（弧度） */
  prismAimAngle?: number;
  /** R8 棱镜观测眼蓄力总时长记录 */
  prismLockTimer?: number;
  /** R8 溺海颂灯僧高潮水波冷却 */
  waveCooldown?: number;
  /** R8 逆星铜卫 EMP 瘫痪计时（秒） */
  paralyzeTimer?: number;
  /** V1.3.2 观测之誓 III 阶禁械减速计时（秒） */
  slowTimer?: number;
  /** R11 第 9 层增援残影显形计时（秒，期间半透明且不造成接触伤害） */
  spawnFadeTimer?: number;
  /** R9 索菲亚被动「三印追泪」运行期叠印计数（不落盘） */
  mageMarkCount?: number;
  /** V1.2 第 4~9 层 Boss 50% 血量二阶段转场是否已触发 */
  phase2Triggered?: boolean;
  /** V1.2 Boss 二阶段锁血转场无敌计时（秒） */
  phase2InvulnTimer?: number;
  /** V1.4 钻地落点 / 双生柱配对 / 侍僧显性治疗目标 / 吞弹与过载盾计数 / 衍生体标记 */
  burrowTargetX?: number;
  burrowTargetY?: number;
  tetherPartnerUid?: number;
  tetherActive?: boolean;
  healTargetUid?: number;
  absorbCount?: number;
  overloadHits?: number;
  isEgg?: boolean;
  eggTimer?: number;
  isSpiderling?: boolean;
  isSubEye?: boolean;
  isTentacle?: boolean;
  /** V1.4 感电叠层、星痕易伤、松脂灼烧与 Boss 护膜/扫射状态 */
  shockStacks?: number;
  shockTimer?: number;
  shockIcd?: number;
  shockVulnTimer?: number;
  starMarkTimer?: number;
  burnTimer?: number;
  burnDps?: number;
  wardActive?: boolean;
  bossSweepDir?: number;
  bossLaserWidth?: number;
  bossWaveX?: number;
  bossWaveDir?: number;
  bossWaveGap1?: number;
  bossWaveGap2?: number;
  /** V2.0 击杀前最后一次受击来源标记（回声铜币/余烬收割镰判定） */
  lastHitCritOrSkill?: boolean;
  lastHitStatusOrEnv?: boolean;
  /** V4.6 镜面反弹盾卫碎镜计时 / 替死纸偶师链接目标 */
  mirrorBrokenTimer?: number;
  effigyTargetUid?: number;
}

export interface EnemyProjectile {
  uid: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  style: 'bone' | 'orb' | 'frost' | 'scythe' | 'silk' | 'acoustic' | 'stardust';
  angle: number;
  blockedByCover?: boolean;
  /** V2.0 镜像弹幕廊是否已反射过 1 次 */
  reflected?: boolean;
}

export interface TelegraphHazard {
  uid: number;
  kind: 'poison_pool' | 'doom_blast' | 'shock_ring' | 'ember_trail' | 'wax_pool' | 'valgoth_bolt' | 'valgoth_backlash' | 'boss_rail_line' | 'silk_mine';
  x: number;
  y: number;
  radius: number;
  damage: number;
  timer: number;
  maxTimer: number;
  triggered?: boolean;
  tickCooldown?: number;
  /** 友方地面效果（燃烧火线/瓦尔戈斯天雷柱），只伤怪不伤玩家 */
  friendly?: boolean;
  /** V1.4 轨道炮/线型预警端点 */
  x2?: number;
  y2?: number;
}

export interface OrbitBladeState {
  angle: number;
  cooldowns: number[];
}

export interface ProjectileInstance {
  uid: number;
  fromCat: boolean;
  spriteId: SpriteId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  pierceLeft: number;
  bounceLeft: number;
  homingStrength: number;
  chainLevel: number;
  emberLevel: number;
  life: number;
  maxLife: number;
  hitEnemyIds: Set<number>;
  trailColor: string;
  angle: number;
  scale: number;
  isBoomerang?: boolean;
  returning?: boolean;
  /** R9 索菲亚被动「三印追泪」派生弹（不二次触发三印与连击） */
  isMagePassive?: boolean;
  /** R11.5 修饰层外观标记（道具叠加在英雄基础弹体之上，不替换本体形态） */
  mods?: {
    ember?: boolean;
    homing?: boolean;
    chain?: boolean;
    heavy?: boolean;
    critBoost?: boolean;
  };
  /** R11.5 仅用于渲染拖尾倍率（如琳重弹贯穿长箭） */
  trailScale?: number;
  /** V2.0 镜像弹幕廊反射标记 & 碎镜棱角剩余折射次数 */
  reflected?: boolean;
  shardBounceLeft?: number;
  isGreedyAutoCrit?: boolean;
  /** V4.5 新遗物派生弹专属矢量外观（1:1 对齐 radius，告别巨大蓝水滴贴图与敌弹撞色） */
  relicVisual?: 'bell_reflect' | 'candle_flame' | 'coin_split' | 'mime_star' | 'cat_bristle' | 'key_blade' | 'golden_arc';
}

export interface LightningBoltEffect {
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  segments: Array<{ x: number; y: number }>;
}

export interface NovaEffect {
  x: number;
  y: number;
  maxRadius: number;
  timer: number;
  maxTimer: number;
  color: string;
}

export interface PickupInstance {
  uid: number;
  kind: PickupKind;
  x: number;
  y: number;
  value: number;
  magnetized: boolean;
  bobOffset: number;
}

export type ParticleKind = 'pixel' | 'spark' | 'ring' | 'ember' | 'smoke' | 'slash_mark';

export interface ParticleInstance {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: ParticleKind;
  gravity?: number;
  drag?: number;
  angle?: number;
  length?: number;
  maxRadius?: number;
  additive?: boolean;
}

export interface SlashArcInstance {
  x: number;
  y: number;
  angle: number;
  swingSign: number;
  radius: number;
  arcSpan: number;
  color: string;
  coreColor: string;
  style: 'sword' | 'arrow' | 'arcane';
  timer: number;
  maxTimer: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export type RunSupplyId = 'whetstone' | 'clockwork_oil' | 'feather_insole' | 'crimson_chalice';

export interface RunSupplyBuffs {
  dmgFlat: number;
  fireMult: number;
  speedFlat: number;
  maxHpFlat: number;
  catDmgMult: number;
}

export interface UpgradeOption {
  id: string;
  kind: 'item' | 'heal' | 'supply';
  itemId?: UpgradeItemId;
  supplyId?: RunSupplyId;
  title: string;
  icon: SpriteId;
  categoryLabel: string;
  category?: 'tear_mod' | 'curse' | 'stat' | 'companion' | 'tech';
  isCurse?: boolean;
  currentLevel: number;
  nextLevel: number;
  isNew: boolean;
  description: string;
  pros?: string;
  cons?: string;
  lore?: string;
  /** R4 三选一卡片一行精简协同提示 */
  synergyHint?: { text: string; state: SynergyHintState };
}

export interface HudSnapshot {
  phase: GamePhase;
  elapsedSeconds: number;
  stageNumber: number;
  stageName: string;
  roomType: RoomType;
  roomCleared: boolean;
  clearedCount: number;
  totalCombatAndBossRooms: number;
  minimapRooms: MinimapRoomInfo[];
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  totalDamage: number;
  upgrades: Array<{ id: UpgradeItemId; name: string; icon: SpriteId; level: number; gilded?: boolean; archetype?: ItemArchetype }>;
  bossAlert: string | null;
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
    subtitle?: string;
    statuses?: Array<{ label: string; tone: 'buff' | 'debuff' | 'warn' | 'shield' }>;
  } | null;
  lobbyHeroId?: string;
  lobbyCatVariant?: CatVariant;
  lobbyPrompt?: LobbyInteractPrompt | null;
  catResonanceActive?: boolean;
  curseCount?: number;
  bossEchoes?: BossEchoId[];
  gold?: number;
  keys?: number;
  pendingLevelUps?: number;
  /** 英雄主动技能状态（名称 / 剩余冷却 / 冷却上限） */
  skill?: { name: string; cooldown: number; maxCooldown: number };
  /** 猫扑技能状态 */
  catSkill?: { name: string; cooldown: number; maxCooldown: number };
  /** 禁械科技主动技能（拥有任意科技遗物后解锁） */
  techSkill?: { active: boolean; name: string; cooldown: number; maxCooldown: number };
  /** V5.0 主线核心进度：「群星归位」降临度（0~100%） */
  alignment?: { pct: number; tier: 0 | 1 | 2 | 3; name: string; desc: string; color: string };
  /** 当前战斗房的额外目标与进度文本 */
  roomObjective?: string | null;
  /** 已激活的道具协同名称 */
  synergies?: string[];
  /** 当前层生效的无尽挑战规则名称 */
  stageModifier?: string | null;
  /** 本局确定性随机种子码（可复现/分享） */
  runSeed?: string;
  /** 是否为今日挑战模式 */
  isDailyRun?: boolean;
  /** R4/V1.3 当前生效的开局誓约与阶数（I~III 阶） */
  activeVow?: { id: VowId; name: string; color: string; shortDesc: string; tier?: 1 | 2 | 3 };
  /** V1.3 P2 当前挑战的星蚀阶数（0=标准模式，1~5=星蚀阶） */
  ascensionLevel?: number;
  /** R4 今日星象禁用的流派（旧档缺省为 null） */
  bannedArchetype?: { id: ItemArchetype; name: string; color: string } | null;
  /** R5a 第 5 层潮汐回廊涨落潮相位（非潮汐层为 null） */
  tideState?: { phase: TidePhase; timer: number; duration: number } | null;
  /** R5b 第 6 层沉眠之茧活体墙愈合倒计时与封门膜状态 */
  cocoonState?: { active: boolean; sealed: boolean; timer: number; hp: number; maxHp: number } | null;
  /** R7 第 9 层母神战降临度反转状态 */
  alignmentInverted?: boolean;
  /** R7 结局判定所需字段 */
  catVariant?: CatVariant;
  catNestInteracted?: boolean;
  observatorySpared?: boolean | null;
  techItemCount?: number;
  hasTechSynergy?: boolean;
  endingsUnlocked?: string[];
  /** R11 幕间是否可重立誓约或坚守领赏 */
  canReforgeVow?: boolean;
  /** R11 本局构筑标签（誓约 / 主投入流派 / 协同 / 被禁流派 / 观测站抉择） */
  buildTags?: Array<{ label: string; color: string; kind: 'vow' | 'arch' | 'synergy' | 'ban' | 'obs' }>;
  /** V1.2 稀有净化道具：炙星鱼干数量 */
  driedFish?: number;
  /** V1.2 当前心智值（0~100） */
  sanity?: number;
  /** V1.2 心智四段状态 */
  sanityTier?: SanityTier;
  /** V1.2 喂猫「澄明定心」是否生效中 */
  calmActive?: boolean;
  /** V1.4 第 5 隐藏结局判定：是否触发瓦尔戈斯天雷劈破母神护膜 */
  valgothStrikeCount?: number;
  /** V1.5 P1-2 本局伤害来源构成拆解 */
  damageBreakdown?: DamageBreakdown;
  /** V4.0-UI 英雄 ID、护盾值与实时玩家状态徽章 */
  heroId?: string;
  shield?: number;
  playerStatuses?: Array<{
    id: string;
    label: string;
    tone: 'buff' | 'debuff' | 'warn' | 'shield';
    icon: string;
    timerText?: string;
    tooltip?: string;
  }>;
  /** V4.0a 双模式状态、跨界剧场铭牌、词缀徽章与无阻塞教学轻提示 */
  gameMode?: 'story' | 'random';
  randomModeUnlocked?: boolean;
  chaosTierUnlocked?: boolean;
  randomArenaTag?: string;
  activeMutators?: Array<{ name: string; color: string }>;
  ftueHint?: string | null;
  /** V4.1 混沌轮回尽头 C1-C7 进度、逆页收集与双新结局标记 */
  chaosLayer?: number;
  chaosMaxLayer?: number;
  c6ChoicePending?: boolean;
  trinityEnding?: 'true_seventh_chime' | 'cat_hearth_keep' | null;
  trinityEndingsUnlocked?: string[];
  /** V1.5 Round3 Boss Rush「星烬死斗场」状态 */
  isBossRush?: boolean;
  bossRushWave?: number;
  bossRushTotal?: number;
  bossRushBestSec?: number;
  /** V1.6 第 10 层裂穹盲主瓦尔戈斯终章 & 死斗 10 连战扩展 */
  valgothDefeated?: boolean;
  bossRushCanExtend10?: boolean;
  bossRushBest10Sec?: number;
  /** V2.0 当前战斗房机关变体与激活古神纠缠徽章 */
  combatVariantBadge?: { name: string; color: string; status: string } | null;
  hauntBadges?: Array<{ id: string; name: string; color: string; timerText?: string; urgent?: boolean; suppressed?: boolean }>;
}

export type DamageSourceKey = 'weapon' | 'storm' | 'fire' | 'tech' | 'cat' | 'other';

export interface DamageBreakdown {
  weapon: number;
  storm: number;
  fire: number;
  tech: number;
  cat: number;
  other: number;
}

export type MetaTalentId = 'meta_hp' | 'meta_might' | 'meta_speed' | 'meta_xp' | 'meta_cat';

export type HeroWeaponId = 'knight' | 'ranger' | 'mage';
export type WeaponEngraveId = 'keen' | 'ember' | 'storm';
export type CatBlessingId = 'soft_paw' | 'fish_sense' | 'cat_eye' | 'nine_lives';

export interface MetaSaveData {
  version: number;
  shards: number;
  totalKills: number;
  bestTimeSeconds: number;
  bestLevel: number;
  bestStage: number;
  victories: number;
  runsPlayed: number;
  talents: Record<MetaTalentId, number>;
  discoveredItems?: UpgradeItemId[];
  discoveredPages?: string[];
  /** 永久解锁（新道具 / 无尽挑战规则） */
  unlocks?: string[];
  /** R2.5 禁械蓝图数量（局外解锁与升级科技道具） */
  techBlueprints?: number;
  /** R2.5 禁械局外等级（0=未解锁，1~3=已解锁并强化等级） */
  techLevels?: Partial<Record<UpgradeItemId, number>>;
  /** R3 第一幕通关标记（首次击败第 3 层卡尔萨斯置 true，点亮营地裂隙之门） */
  act1Cleared?: boolean;
  /** R5b 第二幕通关标记（首次击败第 6 层茧壳织梦者·玛拉置 true） */
  act2Cleared?: boolean;
  /** R5b 主线关键抉择：第 6 层逆星观测站抉择（true=保留重启 / false=断电拆解 / null=尚未触发） */
  observatorySpared?: boolean | null;
  /** R3 预留主线标记：已解锁结局 ID 列表 */
  endingsUnlocked?: string[];
  /** R3 营地猫窝互动累计次数（满 5 次解锁残页 XI） */
  catPetCount?: number;
  /** R11.5 英雄专属武器局外等级（0~5，旧档缺省 {}） */
  weaponLevels?: Partial<Record<'knight' | 'ranger' | 'mage', number>>;
  /** V1.3 局外存档迁移版本（2=已执行遗物分层旧档回填） */
  metaVersion?: number;
  /** V1.3 行为类遗物解锁累计计数（旧档缺省 0） */
  catDenVisits?: number;
  shrineInteractions?: number;
  shrineBloodSacrifices?: number;
  flawlessRoomsCleared?: number;
  cursedRoomsCleared?: number;
  /** V1.3 P2 终局「星蚀」最高通关阶数（0~5，旧档缺省 0）与三英雄专属里程碑 */
  maxAscensionCleared?: number;
  heroBestAct?: Partial<Record<'knight' | 'ranger' | 'mage', number>>;
  heroVictories?: Partial<Record<'knight' | 'ranger' | 'mage', number>>;
  heroMaxAscension?: Partial<Record<'knight' | 'ranger' | 'mage', number>>;
  /** V1.5 Round3 Boss Rush「星烬死斗场」累计全通次数与最佳通关用时（秒） */
  bossRushClears?: number;
  bestBossRushSec?: number;
  /** V1.6 死斗 10 连斩（双神终局）历史最佳通关用时（秒） */
  bestBossRush10Sec?: number;
  /** V1.9 东翼「淬烬铁匠铺」三英雄武器铭刻词条（Lv.1+ 免费切换） */
  weaponEngravings?: Partial<Record<'knight' | 'ranger' | 'mage', WeaponEngraveId>>;
  /** V1.9 西翼「猫神祈愿龛」当前选定的出征赐福 */
  activeCatBlessing?: CatBlessingId | null;
  /** V4.0a 随机轮回独立战绩与剧情无阻塞教学销账标记 */
  randomRunsPlayed?: number;
  randomVictories?: number;
  randomBestStage?: number;
  ftueFlags?: string[];
  /** V4.1 混沌终局进度：逆页收集、韦斯珀首杀标记与三位一体结局 */
  chaosClearCount?: number;
  vesperDefeated?: boolean;
  trinityEndings?: string[];
  discoveredReversePages?: string[];
}

export interface RunSaveData {
  version: number;
  savedAt: number;
  slot?: SaveSlotId;
  heroId: string;
  catVariant: CatVariant;
  elapsedSeconds: number;
  endlessMode: boolean;
  /** V4.0a 当前局模式（story 剧情巡礼 / random 随机轮回） */
  gameMode?: 'story' | 'random';
  randomBossOrder?: EnemyId[];
  runSeed?: string;
  isDailyRun?: boolean;
  bossEchoes?: BossEchoId[];
  stage: StageData;
  player: PlayerState;
  cat: CatCompanionState;
  roomTimer?: number;
  roomDamaged?: boolean;
  roomObjectiveFailed?: boolean;
  roomCandle?: { x: number; y: number; hp: number; maxHp: number; flash: number } | null;
  moonSealUsed?: boolean;
  echoBellTimer?: number;
  heroSkillCd?: number;
  catSkillCd?: number;
  techSkillCd?: number;
  heroGuardTimer?: number;
  dashTimer?: number;
  alignment?: number;
  alignmentTier?: 0 | 1 | 2 | 3;
  obelisk?: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    state: 'active' | 'cleansed' | 'shattered';
    suppressProgress: number;
    hitFlash: number;
    pulseSeed: number;
  } | null;
  phaseBeforeSave?: GamePhase;
  pendingChoices?: UpgradeOption[];
  runFlags?: Record<string, boolean | number | string>;
  /** V1.5 P1-2 伤害来源构成持久化 */
  damageBreakdown?: DamageBreakdown;
  enemies: Array<{
    configId: EnemyId;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    speed: number;
    damage: number;
    radius: number;
    scale: number;
    xpValue: number;
    knockbackResist: number;
    isBoss: boolean;
    isElite: boolean;
    /** V5.0 克苏鲁降临精英词缀 */
    affix?: 'frenzy' | 'frost' | 'void';
    /** V1.3.2 归位 Tier 2 精英双词缀 */
    secondAffix?: 'frenzy' | 'frost' | 'void';
  }>;
  pickups: Array<{
    kind: PickupKind;
    x: number;
    y: number;
    value: number;
  }>;
}

/** 玩家自定义设置（持久化到 localStorage） */
export type StickVisibilityMode = 'auto' | 'always' | 'hidden';
export type StickBehaviorMode = 'follow' | 'fixed';
export type SlotsDisplayMode = 'auto' | 'expanded' | 'hidden';
export type GraphicsQualityMode = 'auto' | 'high' | 'balanced' | 'low';

export interface GameSettings {
  version: number;
  /** 画面缩放百分比倍率（0.5 ~ 1.3，1.0 为自动适配基线） */
  zoomMultiplier: number;
  /** 光影画质预设（auto=PC高画质/触屏均衡，high=全特效，balanced=轻量WebGL，low=纯Canvas 2D） */
  graphicsQuality?: GraphicsQualityMode;
  /** 减少强闪光（无障碍与舒适度选项，替换强白闪为柔和暗金提示） */
  reduceFlash?: boolean;
  /** 屏幕震动强度（0 = 关, 0.5 = 弱, 1 = 标准） */
  screenShake: number;
  /** 是否显示伤害与状态飘字 */
  showDamageNumbers: boolean;
  /** 战斗中道具栏显示方式（auto=横屏自动折叠为按钮） */
  slotsMode: SlotsDisplayMode;
  /** HUD 不透明度（0.5 ~ 1.0） */
  hudOpacity: number;
  /** 是否显示虚拟摇杆 */
  stickMode: StickVisibilityMode;
  /** 摇杆行为：follow=跟随手指落点, fixed=固定位置 */
  stickBehavior: StickBehaviorMode;
  /** 是否左右手互换（左射击右移动） */
  swapSticks: boolean;
  /** 摇杆中心距左右边缘距离（px: 38 ~ 150） */
  stickMarginX: number;
  /** 摇杆中心距底边距离（px: 38 ~ 160） */
  stickMarginY: number;
  /** 摇杆尺寸倍率（0.75 ~ 1.35） */
  stickScale: number;
  /** 摇杆待机不透明度（0.2 ~ 0.95） */
  stickOpacity: number;
  /** 技能栏额外向左偏移（px: 0 ~ 280，横屏调整位置） */
  skillOffsetX: number;
  /** 技能栏额外向上偏移（px: 0 ~ 200） */
  skillOffsetY: number;
  /** 技能按钮尺寸倍率（0.8 ~ 1.25） */
  skillScale: number;
  /** 是否开启触控震动反馈 */
  haptics: boolean;
  /** 是否静音 */
  muted: boolean;
  /** 是否单独关闭背景配乐（保留打击/交互音效） */
  musicMuted?: boolean;
  /** 主音量（0 ~ 1） */
  volume: number;
  /** 背景音乐独立音量（0 ~ 1，默认 0.78） */
  musicVolume?: number;
  /** 战斗与交互音效独立音量（0 ~ 1，默认 1.0） */
  sfxVolume?: number;
}

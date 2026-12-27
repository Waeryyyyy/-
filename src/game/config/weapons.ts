import type {
  HeroConfig,
  ItemArchetype,
  SynergyConfig,
  UpgradeItemConfig,
  UpgradeItemId,
  VowConfig,
  VowId
} from '../types';

/**
 * R4 8 流派元信息（用于图鉴分组、星象禁用徽章与誓约权重）
 */
export const ARCHETYPE_META: Record<ItemArchetype, { name: string; color: string; icon: string }> = {
  ember: { name: '烬火', color: '#ff8a5b', icon: '🔥' },
  storm: { name: '雷霆', color: '#63d2ff', icon: '⚡' },
  tech: { name: '禁械', color: '#7cf6ff', icon: '⚙' },
  cat: { name: '喵裔', color: '#ff94ad', icon: '🐾' },
  curse: { name: '诅咒', color: '#d96bff', icon: '🩸' },
  blade: { name: '刃锋', color: '#e6c67c', icon: '⚔' },
  arcane: { name: '秘法', color: '#b584ff', icon: '🔮' },
  vanguard: { name: '守御', color: '#44f5ad', icon: '🛡' }
};

/**
 * R4 今日星象允许抽取禁用的流派子集：
 * 刻意排除基础生存属性 vanguard 与新禁械线 tech，避免把基础续航/移速或整条新内容直接禁掉导致无测试入口。
 */
export const BANNABLE_ARCHETYPES: ItemArchetype[] = ['ember', 'storm', 'cat', 'curse', 'blade', 'arcane'];

/**
 * R4 4 张核心誓约配置（对齐 STORY_OUTLINE.md 第七章）
 */
export const VOW_CONFIGS: Record<VowId, VowConfig> = {
  ember: {
    id: 'ember',
    name: '烬火之誓',
    quote: '“宁可烧尽柴薪，也不向冷星低头。”',
    shortDesc: '余温殉爆 · 残血增伤 · 精英汲血+6 · 戒律：烤肉/猫窝回血减半',
    tier1Desc: '击杀/暴击叠「余温」(满10层触发烬火殉爆)；每损 10% 生命全伤 +4%；击杀精英汲血 +6 HP',
    vowRuleDesc: '地图烤肉与猫窝回血量减半（-50%），需靠精英汲血、神龛与热汤维持续航',
    tier2Desc: '满层烬火殉爆附带灼烧，并清除爆炸半径内的敌方小弹幕',
    tier3Desc: '生命 ≤ 45% 激活「燃魂」：射速 +25%，每次击杀获得 2 点临时护盾（上限 20）',
    color: '#ff8a5b',
    icon: '🔥',
    boostedArchetypes: ['ember', 'blade']
  },
  storm: {
    id: 'storm',
    name: '荒雷之誓',
    quote: '“在第七声钟响的裂隙里，借雷霆劈开迷雾。”',
    shortDesc: '放技触发「雷跃」超载链雷 · 戒律：站立 >1.2s 触发雷噬易伤与掉 San',
    tier1Desc: '释放主动技后 2.5s 进入「雷跃」：移速 +20%，主武器化作超载雷矢（必触发 1 次链雷）',
    vowRuleDesc: '战斗中站立不动超过 1.2 秒触发「雷噬」：承伤 +15% 且每秒额外 -1 心智',
    tier2Desc: '雷跃期间命中或成功格挡/闪避时，立即返还 35% 主动技冷却',
    tier3Desc: '放技能在路径留下 3 秒高压雷弧，持续电击追击的敌人',
    color: '#63d2ff',
    icon: '⚡',
    boostedArchetypes: ['storm']
  },
  observatory: {
    id: 'observatory',
    name: '观测之誓',
    quote: '“不祈祷，只校准。”',
    shortDesc: '自带原型观测机 · 星碑赠重随 · 戒律：禁诅咒遗物 & 低 San 禁械减速',
    tier1Desc: '开局自带 Lv.1「临时原型观测机」；每次镇压星碑获得 1 次免费遗物重随',
    vowRuleDesc: '完全禁止拾取「诅咒」类遗物；心智 < 50% 时所有禁械频率衰减 30%',
    tier2Desc: '所有禁械触发频率 +25%，击杀精英/Boss 获得本幕超频加成（禁械伤 +12%，上限 3 层）',
    tier3Desc: '每拥有 1 件活跃禁械提供 +10% 暴击伤害，且禁械攻击附带减速',
    color: '#7cf6ff',
    icon: '⚙',
    boostedArchetypes: ['tech'],
    reducedArchetypes: ['cat', 'curse']
  },
  none: {
    id: 'none',
    name: '无誓之誓',
    quote: '“折断旧誓之人，只对今夜的篝火负责。”',
    shortDesc: '开局 +25 余烬 +1 钥匙 · 余烬坊 85 折 · 无流派保底',
    tier1Desc: '开局额外 +25 余烬与 +1 把星铜钥匙；余烬坊商品（不含回收）享 85 折',
    vowRuleDesc: '无三选一流派保底槽位；全池自由博弈',
    tier2Desc: '每持有 30 余烬提供 +6% 全伤害（上限 +30%），形成存钱 vs 花钱博弈',
    tier3Desc: '余烬坊解锁「黑市第 4 栏」，可直接用余烬购入高阶稀有遗物',
    color: '#e6c67c',
    icon: '🕯',
    boostedArchetypes: []
  }
};

export const VOW_IDS: VowId[] = ['ember', 'storm', 'observatory', 'none'];

/** V1.3 P2 终局「星蚀（Ascension）」0~5 阶总表（严格对应设计稿累计倍率） */
export const ASCENSION_CONFIGS: Array<{
  level: 0 | 1 | 2 | 3 | 4 | 5;
  name: string;
  shortDesc: string;
  enemyDmgMult: number;
  shardMult: number;
  color: string;
}> = [
  { level: 0, name: '标准', shortDesc: '基础三幕难度，适合探索构筑与解锁遗物', enemyDmgMult: 1.0, shardMult: 1.0, color: '#c8d2de' },
  { level: 1, name: '星蚀 I', shortDesc: '精英率 +15% · 敌弹速度 +10% · 敌伤 +6%', enemyDmgMult: 1.06, shardMult: 1.25, color: '#9ecbff' },
  { level: 2, name: '星蚀 II', shortDesc: '初始心智 85 · 猫窝/神龛治疗 -25% · 敌伤再 +6%', enemyDmgMult: 1.12, shardMult: 1.5, color: '#c4a1ff' },
  { level: 3, name: '星蚀 III', shortDesc: 'Boss 血量 +35% · 二阶段提前至 60% 血 · 敌伤再 +6%', enemyDmgMult: 1.18, shardMult: 1.75, color: '#ff94ad' },
  { level: 4, name: '星蚀 IV', shortDesc: '归位增速 +40% · 余烬坊价 +20% · 敌伤再 +6%', enemyDmgMult: 1.24, shardMult: 2.0, color: '#ff9f43' },
  { level: 5, name: '星蚀 V', shortDesc: '诅咒房必刷双精英 · Boss 免疫首控 · 敌伤再 +6%', enemyDmgMult: 1.3, shardMult: 2.25, color: '#ff4769' }
];

export function getAscensionConfig(level: number) {
  const idx = Math.max(0, Math.min(5, Math.floor(level)));
  return ASCENSION_CONFIGS[idx];
}

/**
 * 可选英雄角色配置表（各自拥有独立的手动弹幕流派、基础属性与专属主动技能）
 * skillCooldown 为 [PLACEHOLDER · 待试玩] 数值，假设：主动技能每间房可用 1~2 次
 */
export const HERO_CONFIGS: HeroConfig[] = [
  {
    id: 'knight',
    name: '断誓守夜人 · 艾伦',
    title: '近距压制手',
    description: '血量最厚，【圣银剑气弹】弹体大、天生多穿透 1 个敌人，但射程最短。被动【断誓反震】：举盾格挡时朝前方扇形释放圣银反击波，清弹幕并击退重创敌人。',
    shotStyle: 'sword_wave',
    shotStyleName: '圣银剑气弹',
    spriteFrames: ['hero_knight_0', 'hero_knight_1'],
    maxHp: 130,
    moveSpeed: 195,
    baseDamage: 29,
    fireInterval: 0.38,
    shotSpeed: 430,
    shotRange: 0.95,
    critChance: 0.12,
    pickupRadiusBonus: 0,
    skillName: '守誓举盾',
    skillDesc: '架起圣银盾 1.2 秒，挡下朝向瞄准方向的一切伤害（移动减半）。',
    skillCooldown: 5,
    lore: '断誓的守望者。他亲眼见同僚在钟声中微笑着沉入暗海，遂折断誓剑逆行下潜，只为确认噩梦尽头是否还有黎明。'
  },
  {
    id: 'ranger',
    name: '鸦羽斥候 · 琳',
    title: '高速连射手',
    description: '射速、移速、射程与暴击率最高，但血量最薄。被动【鸦羽疾风】：主武器连击命中 4 次触发 3 秒疾风状态，暴击率 +12%、移速 +8%。',
    shotStyle: 'ranger_arrow',
    shotStyleName: '疾风银矢',
    spriteFrames: ['hero_ranger_0', 'hero_ranger_1'],
    maxHp: 92,
    moveSpeed: 215,
    baseDamage: 20,
    fireInterval: 0.25,
    shotSpeed: 560,
    shotRange: 1.15,
    critChance: 0.2,
    pickupRadiusBonus: 24,
    skillName: '疾影翻滚',
    skillDesc: '朝移动方向翻滚一段距离，期间短暂无敌。',
    skillCooldown: 3,
    lore: '失灯的斥候。黑松村一夜之间全对着井底仰望，唯有她带着猎弓逃离；箭矢飞得再远，也甩不开背脊上的注视。'
  },
  {
    id: 'mage',
    name: '盲卷抄经僧 · 索菲亚',
    title: '控场泪弹师',
    description: '经典以撒泪弹手感！【秘法星泪】伤害与射速均衡，暴击率较高。被动【三印追泪】：主武器命中同一敌人第 3 次时，自动在身侧唤出 1 枚紫金追踪星泪补击。',
    shotStyle: 'arcane_tear',
    shotStyleName: '秘法星泪',
    spriteFrames: ['hero_mage_0', 'hero_mage_1'],
    maxHp: 108,
    moveSpeed: 198,
    baseDamage: 26,
    fireInterval: 0.32,
    shotSpeed: 450,
    shotRange: 1.05,
    critChance: 0.16,
    pickupRadiusBonus: 12,
    skillName: '星泪新星',
    skillDesc: '以自身为中心爆发新星：震开周围魔物、清除身边敌方弹幕。',
    skillCooldown: 5,
    lore: '盲卷的抄写员。她誊录完《星烬残卷》的最后三页便焚毁原稿；如今闭上眼睛，仍能听见墨水在石壁上自己低语。'
  }
];

/**
 * 道具协同：两件道具同时达到指定等级后触发的质变效果（让构筑围绕组合展开）
 */
export const SYNERGY_CONFIGS: SynergyConfig[] = [
  {
    id: 'fire_line',
    name: '燃烧火线',
    requires: [
      { id: 'piercing', level: 1 },
      { id: 'ember_burst', level: 1 }
    ],
    desc: '贯通的火弹飞过之处留下一条燃烧火线，持续灼烧踩上去的魔物。'
  },
  {
    id: 'storm_net',
    name: '雷网',
    requires: [
      { id: 'multishot', level: 1 },
      { id: 'chain_bolt', level: 1 }
    ],
    desc: '落雷命中后会再向更远的魔物跳跃一次，形成连锁雷网。'
  },
  {
    id: 'meteor_hammer',
    name: '流星回旋锤',
    requires: [
      { id: 'boomerang', level: 1 },
      { id: 'heavy_caliber', level: 1 }
    ],
    desc: '回旋折返的巨弹体积变大、伤害 +60%，回程比去程更危险。'
  },
  {
    id: 'blade_nova',
    name: '刃环爆发',
    requires: [
      { id: 'orbit_shield', level: 1 },
      { id: 'nova_dash', level: 1 }
    ],
    desc: '受伤引发血爆时，所有星穹护刃立刻复原并一同爆斩。'
  },
  {
    id: 'dream_pack',
    name: '喵裔共鸣',
    requires: [
      { id: 'cat_bond', level: 1 },
      { id: 'cat_overdrive', level: 1 }
    ],
    desc: '小猫再 +1 发猫爪弹，暴击率大幅提升并必带幻梦追踪。'
  },
  {
    id: 'phantom_eye',
    name: '幻梦追猎',
    requires: [
      { id: 'homing', level: 1 },
      { id: 'range_crit', level: 1 }
    ],
    desc: '暴击率额外 +10%，暴击时向附近敌人溅射 1 道星屑追击弹。'
  },
  {
    id: 'crimson_rush',
    name: '血契狂潮',
    requires: [
      { id: 'blood_pact', level: 1 },
      { id: 'greed_curse', level: 1 }
    ],
    desc: '每次击杀魔物汲取 3 点鲜血生命，形成高风险贪婪续航。'
  },
  {
    id: 'thunder_bounce',
    name: '折跃雷弧',
    requires: [
      { id: 'ricochet', level: 1 },
      { id: 'chain_bolt', level: 1 }
    ],
    desc: '弹幕折射弹跳后触发落雷的概率翻倍（最高 95%）。'
  },
  {
    id: 'star_coil_grid',
    name: '星轨磁暴网',
    requires: [
      { id: 'tesla_pylon', level: 1 },
      { id: 'chain_bolt', level: 1 }
    ],
    desc: '电弧信标与落雷共振：连线电弧伤害 +45%，每次电击额外附带短暂麻痹减速。'
  },
  {
    id: 'singularity_rail',
    name: '奇点磁轨炮',
    requires: [
      { id: 'rail_capacitor', level: 1 },
      { id: 'gravity_well', level: 1 }
    ],
    desc: '蓄能磁轨光束穿入引力奇点时引发「虚空坍缩」，对范围内全部魔物造成高额撕裂伤害。'
  },
  {
    id: 'ninth_eye_protocol',
    name: '第九目观测协议',
    requires: [
      { id: 'drone_turret', level: 1 },
      { id: 'cat_bond', level: 1 }
    ],
    desc: '黄铜观测机与狸花猫星链共振：每次触发猫扑时，观测机同步齐射 3 道弱点标记光束。'
  },
  {
    id: 'cinder_inferno',
    name: '灰烬炼狱',
    requires: [
      { id: 'cinder_mantle', level: 1 },
      { id: 'ember_burst', level: 1 }
    ],
    desc: '击杀魔物时在尸骸处引爆一道余烬火环，对周围魔物造成连锁灼烧爆炸。'
  },
  {
    id: 'eye_of_storm',
    name: '风暴眼',
    requires: [
      { id: 'volt_capacitor', level: 1 },
      { id: 'gale_feather', level: 1 }
    ],
    desc: '暴击率额外 +12%、移速 +10%，暴击命中时有 35% 概率额外落下一道连锁细雷。'
  }
];

/**
 * 以撒风格弹幕改造、机制/双刃剑诅咒与属性升级配置表
 * 分为：机制改造(tear_mod)、双刃剑诅咒(curse)、猫猫伙伴(companion)、基础数值(stat)
 */
export const UPGRADE_ITEM_CONFIGS: Record<UpgradeItemId, UpgradeItemConfig> = {
  multishot: {
    id: 'multishot',
    name: '双子魔镜',
    icon: 'icon_multishot',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'storm',
    tags: ['storm', 'arcane'],
    summary: '每次射击分裂出更多扇形弹幕，贴脸爆发惊人，但分散火力且略微降低攻速。',
    perLevelDesc: '每级 +1 发弹幕 | 单发伤害 -18%、射击间隔 +10%。',
    pros: '每次射击额外 +1 发扇形弹幕（最多 4 连发）',
    cons: '每级单发伤害 -18%、射击间隔 +10%',
    lore: '“镜中多出的那道身影，似乎总比你早半秒眨眼。”'
  },
  homing: {
    id: 'homing',
    name: '幽冥灵眸',
    icon: 'icon_homing',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'arcane',
    tags: ['arcane'],
    summary: '弹幕化为紫晶追踪弹自动弯曲寻敌，但弹道更重、飞得更慢。',
    perLevelDesc: '每级提升追踪转向角速度 | 弹速 -10%、伤害 -7%。',
    pros: '弹幕自动弯曲追踪附近敌人',
    cons: '每级弹速 -10%、基础伤害 -7%',
    lore: '“它不看你瞄准的地方——它盯着猎物喉咙里尚未念出的祈祷。”'
  },
  piercing: {
    id: 'piercing',
    name: '贯通圣银',
    icon: 'icon_dagger',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'blade',
    tags: ['blade', 'ember'],
    summary: '弹幕可穿透敌人身体一箭穿串，但每次贯通都会削弱一点威力。',
    perLevelDesc: '每级额外穿透 +1 名敌人 | 基础伤害 -7%。',
    pros: '每级弹幕额外穿透 +1 名敌人',
    cons: '每级基础伤害 -7%',
    lore: '“修道院铸它本为钉住棺盖，好让里面敲门的东西保持安静。”'
  },
  chain_bolt: {
    id: 'chain_bolt',
    name: '雷霆附魔',
    icon: 'icon_lightning',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'storm',
    tags: ['storm', 'tech'],
    summary: '命中敌人时概率迸发落雷轰击周围怪群（但落雷伤害不再全屏秒杀）。',
    perLevelDesc: '每级提高触发率（28%→52%→75%）与落雷范围。',
    pros: '命中概率触发天降落雷群体打击',
    cons: '自身射击间隔 +5%',
    lore: '“乌云并非来自天空——那是沉眠者打了个轻微的寒颤。”'
  },
  ember_burst: {
    id: 'ember_burst',
    name: '星烬火药',
    icon: 'icon_ember_nova',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'ember',
    tags: ['ember'],
    summary: '弹幕化为爆裂火弹炸开灼热火环，但火药沉重会明显缩短射程。',
    perLevelDesc: '每级扩大火环半径与溅射伤害 | 射程 -12%。',
    pros: '命中或落地炸开灼热范围火环',
    cons: '每级最大射程 -12%',
    lore: '“最后一座长明灯塔的骨灰。烧起来时，能闻到海盐与檀香。”'
  },
  ricochet: {
    id: 'ricochet',
    name: '回旋符文',
    icon: 'icon_ricochet',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'storm',
    tags: ['storm', 'arcane'],
    summary: '弹幕命中后向附近敌人折射弹跳，但弹跳会耗损少量单发伤害。',
    perLevelDesc: '每级弹跳 +1 次、射程 +8% | 伤害 -6%。',
    pros: '弹幕命中后自动折射弹跳 +1 次',
    cons: '每级单发伤害 -6%',
    lore: '“在折叠的圣堂里，直线早已失效——每一句咒文都会回到自己耳边。”'
  },
  boomerang: {
    id: 'boomerang',
    name: '新月回旋',
    icon: 'icon_boomerang',
    maxLevel: 2,
    category: 'tear_mod',
    archetype: 'blade',
    tags: ['blade'],
    summary: '【机制】弹幕飞到最远端后不再消失，而是倒飞回身边造成二段打击！',
    perLevelDesc: '折返弹幕可再次击中敌人 | 弹速 -15%、射程 -10%。',
    pros: '弹幕抵达终点后倒飞回角色造成二段伤害',
    cons: '基础弹速 -15%、最大射程 -10%',
    lore: '“抛向群星的忏悔，终将以染血的弧线飞回掌心。”'
  },
  orbit_shield: {
    id: 'orbit_shield',
    name: '星穹护刃',
    icon: 'icon_shield',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'blade',
    tags: ['blade', 'vanguard'],
    summary: '【机制】召唤环绕光刃割伤近身怪物，且每把可抵消一颗敌方骨弹！',
    perLevelDesc: '每级 +1 把护刃（抵消敌弹后冷却 2.6s 复原）| 主武器伤害 -8%。',
    pros: '每级 +1 把环身光刃，自动格挡敌方弹幕',
    cons: '每级主武器伤害 -8%',
    lore: '“守望者的遗志化作银屑绕身旋转，替你挡下不敢直视的恶意。”'
  },
  nova_dash: {
    id: 'nova_dash',
    name: '逆境血爆',
    icon: 'icon_ember_nova',
    maxLevel: 2,
    category: 'tear_mod',
    archetype: 'ember',
    tags: ['ember', 'vanguard'],
    summary: '【机制】受伤瞬间引爆震荡波清掉周围弹幕并狂暴 +40% 攻速 3 秒！',
    perLevelDesc: '卖血反打神技 | 每次选取最大生命 -15。',
    pros: '受伤清弹幕+大范围击退+3秒攻速+40%',
    cons: '最大生命上限 -15（最低保留 30）',
    lore: '“当圣血溅出祭碗，神明并不回应——回应的是你体内苏醒的暴怒。”'
  },
  glass_cannon: {
    id: 'glass_cannon',
    name: '琉璃重炮',
    icon: 'icon_glass_cannon',
    maxLevel: 2,
    category: 'curse',
    archetype: 'curse',
    tags: ['curse', 'ember'],
    summary: '【双刃剑】以极端脆弱换取毁天灭地的单发输出！',
    perLevelDesc: '伤害 +50%、暴击 +10% | 最大生命 -20%、受伤 +20%。',
    pros: '伤害 +50%、暴击率 +10%',
    cons: '最大生命 -20%、受到伤害 +20%',
    lore: '“越是薄如圣堂彩窗的器皿，越能盛放令人发狂的耀眼之光。”'
  },
  blood_pact: {
    id: 'blood_pact',
    name: '鲜血契约',
    icon: 'icon_blood_pact',
    maxLevel: 2,
    category: 'curse',
    archetype: 'curse',
    tags: ['curse'],
    summary: '【双刃剑】献祭鲜血换取狂热连射与迅捷身法。',
    perLevelDesc: '攻速 +32%、移速 +10% | 立刻失去 20 血且上限 -15。',
    pros: '射击速度 +32%、移动速度 +10%',
    cons: '立即失血 20 点、最大生命 -15',
    lore: '“祭坛从不问你要什么，只在羊皮纸干透前悄悄多按了一枚红印。”'
  },
  heavy_caliber: {
    id: 'heavy_caliber',
    name: '铅核巨弹',
    icon: 'icon_heavy',
    maxLevel: 2,
    category: 'curse',
    archetype: 'curse',
    tags: ['curse', 'blade'],
    summary: '【双刃剑】炮弹硕大无比、击退惊人，但装填缓慢且行动迟缓。',
    perLevelDesc: '伤害 +48%、体积 +38%、击退翻倍 | 射速 -18%、移速 -9%。',
    pros: '伤害 +48%、弹丸体积 +38%、强力击退',
    cons: '攻速 -18%、弹速 -12%、移速 -9%',
    lore: '“用融化的丧钟浇铸而成。每次击发，地底都像跟着敲了一声。”'
  },
  cat_overdrive: {
    id: 'cat_overdrive',
    name: '橘猫暴走',
    icon: 'icon_cat',
    maxLevel: 2,
    category: 'curse',
    archetype: 'cat',
    tags: ['cat', 'curse'],
    summary: '【双刃剑】把主C让给小猫！猫猫疯狂连射，主角甘当辅助。',
    perLevelDesc: '小猫攻速 +55%、伤害 +40%、+1 发猫弹 | 主角伤害 -20%。',
    pros: '小猫攻速 +55%、伤害 +40%、额外 +1 发猫爪弹',
    cons: '主角自身弹幕伤害 -20%',
    lore: '“它终于决定不再装乖了——别问那只在雪夜偷吃鱼干的幼裔，在梦里嚼碎了哪一颗冷星。”'
  },
  cat_eye: {
    id: 'cat_eye',
    name: '第九目 · 橄榄瞳',
    icon: 'icon_cat_eye',
    maxLevel: 2,
    category: 'curse',
    archetype: 'cat',
    tags: ['cat', 'curse', 'arcane'],
    summary: '【喵裔·双刃剑】借用小猫另一只窥探幻梦界的绿眸，精准锁定猎物破绽。',
    perLevelDesc: '暴击率 +14%、附带小幅自动追踪 | 最大生命上限 -15。',
    pros: '暴击率 +14%、弹幕获得轻度自动追踪',
    cons: '最大生命上限 -15（直视幻梦的代价）',
    lore: '“尤格有九只眼。它闭上一只替你盯住深渊，另一只依然盯着你兜里的烤鱼干。”'
  },
  cat_collar: {
    id: 'cat_collar',
    name: '断印金铃',
    icon: 'icon_cat_collar',
    maxLevel: 2,
    category: 'companion',
    archetype: 'cat',
    tags: ['cat', 'vanguard'],
    summary: '【喵裔·机制】旧教团召回幼裔的遗物；如今只会在你受伤时替你唤来猫爪反击。',
    perLevelDesc: '每房限 1 次：受伤瞬间猫猫震退近敌并回血 12 | 移速 -4%。',
    pros: '每房1次：受伤时猫猫震退周围怪物并回复 12 生命',
    cons: '主角移动速度 -4%',
    lore: '“金铃响过三遍试图唤回叛逃者——直到铃舌被一只雪白肉垫拍进了炉灰里。”'
  },
  greed_curse: {
    id: 'greed_curse',
    name: '贪婪魔印',
    icon: 'icon_greed',
    maxLevel: 2,
    category: 'curse',
    archetype: 'curse',
    tags: ['curse'],
    summary: '【双刃剑】经验飞涨、掉落翻倍，但魔物也会变得更加狂暴凶残。',
    perLevelDesc: '经验 +55%、补给掉落翻倍 | 怪物移速 +16%、伤害 +22%。',
    pros: '经验获取 +55%、宝箱/肉块掉落率提升',
    cons: '怪物移速 +16%、怪物伤害 +22%',
    lore: '“退潮时留在礁石上的余烬总是温热的，像刚从某只巨兽掌心滑落。”'
  },
  cat_bond: {
    id: 'cat_bond',
    name: '狸花猫特训',
    icon: 'icon_cat',
    maxLevel: 4,
    category: 'companion',
    archetype: 'cat',
    tags: ['cat'],
    summary: '强化你的狸花猫伙伴，同步射出更多猫爪星弹并更积极叼回宝石。',
    perLevelDesc: '每级增加小猫伤害、数量（1→2→3发）与拾取范围。',
    pros: '猫爪弹伤害/数量提升、拾取范围扩大',
    lore: '“母神呼唤它回归王座，它却用额头的 M 纹封住真名，选了炉火与被挠下巴的午后。”'
  },
  might: {
    id: 'might',
    name: '狂战徽章',
    icon: 'icon_might',
    maxLevel: 5,
    category: 'stat',
    archetype: 'blade',
    tags: ['blade', 'ember'],
    summary: '稳扎稳打提升弹幕伤害与命中体积。',
    perLevelDesc: '每级基础伤害 +14%，弹丸体积 +6%。',
    pros: '基础伤害 +14%、弹丸体积 +6%',
    lore: '“断罪骑士团留下的铜印。抚摸它时，指尖会隐约听到千人齐吼。”'
  },
  tears_up: {
    id: 'tears_up',
    name: '秘银怀表',
    icon: 'icon_haste',
    maxLevel: 5,
    category: 'stat',
    archetype: 'arcane',
    tags: ['arcane'],
    summary: '经典 Tears Up！提升射击频率与弹幕速度。',
    perLevelDesc: '每级射击间隔缩短 11%，弹速 +6%。',
    pros: '攻速提升 11%、弹速 +6%',
    lore: '“表盘里没有十二点——时针每次经过裂缝，都会偷偷多走半秒。”'
  },
  range_crit: {
    id: 'range_crit',
    name: '鹰眼透镜',
    icon: 'icon_orbit_blade',
    maxLevel: 4,
    category: 'stat',
    archetype: 'arcane',
    tags: ['arcane'],
    summary: '延长弹幕最大射程并提高暴击率。',
    perLevelDesc: '每级射程 +16%，暴击率 +6%。',
    pros: '射程 +16%、暴击率 +6%',
    lore: '“用星海玻璃磨成的单片镜。透过它看去，阴影里似乎多出了几根触须。”'
  },
  swiftness: {
    id: 'swiftness',
    name: '疾风之靴',
    icon: 'icon_swiftness',
    maxLevel: 5,
    category: 'stat',
    archetype: 'vanguard',
    tags: ['vanguard', 'storm'],
    summary: '提升移动速度，躲避血蝠冲刺与骨弹更加灵活。',
    perLevelDesc: '每级移动速度 +9%。',
    pros: '移动速度 +9%',
    lore: '“靴底残留着干涸的潮汐盐霜，让脚步轻得像踩在噩梦表面。”'
  },
  magnet: {
    id: 'magnet',
    name: '引力磁石',
    icon: 'icon_magnet',
    maxLevel: 4,
    category: 'stat',
    archetype: 'vanguard',
    tags: ['vanguard'],
    summary: '扩大经验宝石与掉落物的磁吸收集范围。',
    perLevelDesc: '每级拾取吸引半径 +35%。',
    pros: '拾取吸引半径 +35%',
    lore: '“微小的黑曜石。它轻轻牵引着一切尚未消散的执念与碎魂。”'
  },
  vitality: {
    id: 'vitality',
    name: '重装圣杯',
    icon: 'icon_vitality',
    maxLevel: 5,
    category: 'stat',
    archetype: 'vanguard',
    tags: ['vanguard'],
    summary: '增加最大生命值并立刻回复，但略微加重身躯。',
    perLevelDesc: '每级最大生命 +22 并回复 22 | 移速 -3%。',
    pros: '最大生命 +22 并立刻回复 22 点',
    cons: '每级移动速度 -3%',
    lore: '“杯中盛满微温的银色圣水，喝下去便觉得胸口沉重得像抱了一块墓碑。”'
  },
  // === 通关后永久解锁的道具（解锁前不会出现在三选一、宝箱与祭坛中）===
  moon_seal: {
    id: 'moon_seal',
    name: '月印护符',
    icon: 'icon_moon_seal',
    maxLevel: 1,
    category: 'tear_mod',
    archetype: 'arcane',
    tags: ['arcane', 'vanguard'],
    summary: '【机制】月光的庇护：每进入一个新房间，首次受到的伤害减半。',
    perLevelDesc: '每间房首次受伤 -50%。',
    pros: '每间房首次受到的伤害 -50%',
    unlockId: 'slay_warden',
    unlockHint: '击败第 2 层首领「寒霜圣骸领主 · 维克托」后解锁',
    lore: '“大主教割下眼睑的那一夜，月光替他流了最后一滴泪。”'
  },
  echo_bell: {
    id: 'echo_bell',
    name: '回响钟铛',
    icon: 'icon_bell',
    maxLevel: 1,
    category: 'tear_mod',
    archetype: 'arcane',
    tags: ['arcane'],
    summary: '【机制】清房的钟声犹在回荡：清理房间后 6 秒内射击速度提升。',
    perLevelDesc: '清房后 6 秒内射击间隔 -25%。',
    pros: '清理房间后 6 秒内攻速提升',
    unlockId: 'first_victory',
    unlockHint: '首次击败第 3 层首领后解锁',
    lore: '“钟虽然没有响，但每一次门开的声音，都像它迟到的回答。”'
  },
  greedy_paw: {
    id: 'greedy_paw',
    name: '贪财猫爪',
    icon: 'icon_greedy_paw',
    maxLevel: 2,
    category: 'stat',
    archetype: 'cat',
    tags: ['cat'],
    summary: '小猫学会帮你叼余烬了：拾取余烬更多，还会顺手帮你舔伤口。',
    perLevelDesc: '每级余烬拾取量 +50%；每次拾取余烬回复 2 点生命。',
    pros: '每级余烬拾取量 +50%、拾取余烬回复 2 点生命',
    unlockId: 'enter_cursed',
    unlockHint: '首次踏入「渎神密室」后解锁',
    lore: '“它把那枚沾着血的余烬叼回来，轻轻放在你脚边——像在说，下次别一个人去。”'
  },
  // === 「逆星科技 · 禁械遗物」支线（以黄铜与钴蓝电弧对抗古神的异质构筑）===
  tesla_pylon: {
    id: 'tesla_pylon',
    name: '电弧信标',
    icon: 'icon_lightning',
    maxLevel: 3,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech', 'storm'],
    summary: '【禁械·布阵】战斗中周期部署黄铜磁暴信标，与相邻信标及主角拉出高压电弧切割魔物！',
    perLevelDesc: '每级上限 +1 座（最多 4 座）并提升电弧伤害；走位拉线即可清场。',
    pros: '自动部署信标塔，双塔连线持续电击路径上的敌人',
    lore: '“旧天文台拆下的铜制引雷桩。当信仰失效，学者们学会了用电压测量神明的痛觉。”'
  },
  rail_capacitor: {
    id: 'rail_capacitor',
    name: '电磁蓄能炮',
    icon: 'icon_dagger',
    maxLevel: 2,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech'],
    summary: '【禁械·核心替代】替代普攻！长按开火蓄力并实时瞄准，松手发射贯通磁轨炮，继承多发/追踪/折射/燃烧/雷弧！',
    perLevelDesc: '每级蓄能炮伤害 +35% 并扩大光束宽度；射速与超频芯可显著缩短蓄满时间。',
    pros: '替代普攻·长按蓄力瞄准松手发射·继承多发/追踪/折射/燃烧/雷弧，无视盾牌贯通全列',
    cons: '蓄力低于 22% 松手会取消发射；需把握松手时机与瞄准轨迹',
    lore: '“两根平行的黑铁导轨。扣住扳机的半秒里，整间石窟的尘埃都会逆着弹道站直。”'
  },
  gravity_well: {
    id: 'gravity_well',
    name: '奇点引力锚',
    icon: 'icon_magnet',
    maxLevel: 2,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech', 'arcane'],
    summary: '【禁械·聚怪】每第 4 次射击在落点张开微型奇点，吸附周围魔物并吞噬敌方弹幕！',
    perLevelDesc: '每级扩大吸附半径并延长持续时间；极适合搭配火线、电弧或磁轨引爆。',
    pros: '周期生成重力奇点，强力聚怪并拉偏敌方弹幕',
    lore: '“一枚被封在黄铜陀螺仪里的微型黑洞。连不可名状的低语，也得沿着测地线弯腰。”'
  },
  emp_pulse: {
    id: 'emp_pulse',
    name: '断咒电磁脉冲',
    icon: 'icon_ember_nova',
    maxLevel: 2,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech', 'storm'],
    summary: '【禁械·反制】释放主动技或猫扑时爆发反古神 EMP 环，蒸发敌弹并瘫痪侍僧减伤光环！',
    perLevelDesc: '每级扩大 EMP 半径并延长侍僧/精英瘫痪时间（最多 3.2s）。',
    pros: '主动技附带清弹幕 EMP 冲击，直接破除执灯侍僧护盾光环',
    lore: '“教会称之为亵渎的噪声；工程师称之为——‘给蜡烛和祷文做一次冷重启’。”'
  },
  drone_turret: {
    id: 'drone_turret',
    name: '浮游观测机',
    icon: 'icon_orbit_blade',
    maxLevel: 3,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech', 'cat'],
    summary: '【禁械·协战】肩侧悬浮黄铜棱镜观测机，优先锁定高威胁目标并施加「弱点解析」（易伤 +25%）。',
    perLevelDesc: '每级提升观测机射速与激光伤害（最多解锁双机编队！）。',
    pros: '自动锁定高血量/侍僧目标，标记弱点使全部攻击伤害 +25%',
    lore: '“没有眼睑、不会发疯、也不相信噩梦。它只把古神拆解成一串待修正的坐标。”'
  },
  overclock_core: {
    id: 'overclock_core',
    name: '超频冷却芯',
    icon: 'icon_haste',
    maxLevel: 2,
    category: 'tech',
    archetype: 'tech',
    tags: ['tech', 'curse'],
    summary: '【禁械·双刃剑】压榨炉心超频散热：主动技冷却大幅缩短、射速飙升，但每次放技能消耗少量过热生命。',
    perLevelDesc: '每级主动技冷却 -30%、射速 +20% | 释放英雄主动技时承受 6 点过热伤害（不致死）。',
    pros: '主动技冷却 -30%、射速 +20%，可与 EMP/信标形成高频连环',
    cons: '每次释放英雄主动技消耗 6 点生命（最低保留 1 HP）',
    lore: '“只要散热铜管还没融化，钟声就追不上这颗跳动得过快的铁心脏。”'
  },
  cinder_mantle: {
    id: 'cinder_mantle',
    name: '余烬披风',
    icon: 'icon_ember_nova',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'ember',
    tags: ['ember', 'vanguard'],
    summary: '织入篝火灰烬的旧守夜斗篷：强化基础火力并缩短主动技能冷却。',
    perLevelDesc: '每级伤害 +10%、主动技冷却 -8%。',
    pros: '每级伤害 +10%，全主动技冷却 -8%',
    lore: '“冷星能冻住钟摆，却冻不住披风内衬里那一口滚烫的炭气。”'
  },
  pyre_flask: {
    id: 'pyre_flask',
    name: '柴薪油瓶',
    icon: 'icon_might',
    maxLevel: 3,
    category: 'stat',
    archetype: 'ember',
    tags: ['ember'],
    summary: '黑松村猎户秘制的松脂火油：显著抬高弹幕伤害并略微牺牲射程。',
    perLevelDesc: '每级伤害 +14% | 射程 -6%。',
    pros: '每级弹幕伤害 +14%，与爆裂火系相得益彰',
    cons: '每级射程 -6%',
    lore: '“一滴松油，半夜炉火；泼在古神投影上，烧得比祈祷更快。”'
  },
  volt_capacitor: {
    id: 'volt_capacitor',
    name: '蓄雷电容',
    icon: 'icon_lightning',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'storm',
    tags: ['storm', 'tech'],
    summary: '缠绕银丝的旧式蓄雷管：大幅强化落雷与电弧伤害并小幅提升射速。',
    perLevelDesc: '每级落雷伤害 +22%、射击间隔 -8%。',
    pros: '每级连锁落雷伤害 +22%，射速 +8%',
    lore: '“钟楼避雷针折断后，有人把半截残雷封进了玻璃瓶。”'
  },
  gale_feather: {
    id: 'gale_feather',
    name: '疾风鸦羽',
    icon: 'icon_swiftness',
    maxLevel: 3,
    category: 'stat',
    archetype: 'storm',
    tags: ['storm'],
    summary: '林间渡鸦蜕下的轻羽：全面提升移速、弹速并缩短主动技冷却。',
    perLevelDesc: '每级移速 +10%、弹速 +12%、主动技冷却 -8%。',
    pros: '每级移速 +10%、弹速 +12%、技能冷却 -8%',
    lore: '“走得比回声更快的人，就不会被钟声点名。”'
  },
  iron_bastion: {
    id: 'iron_bastion',
    name: '黑铁壁垒',
    icon: 'icon_shield',
    maxLevel: 3,
    category: 'stat',
    archetype: 'vanguard',
    tags: ['vanguard'],
    summary: '旧教堂门闩改锻的护心铁甲：提高生命上限并按比例减免一切受伤。',
    perLevelDesc: '每级最大生命 +18、受击减伤 +8% | 移速 -5%。',
    pros: '每级最大生命 +18 且受伤固定减免 8%（最高 24%）',
    cons: '每级移速 -5%',
    lore: '“守夜人信奉两条铁律：一是别回头，二是把胸甲打厚两指。”'
  },
  hearth_charm: {
    id: 'hearth_charm',
    name: '灶火护符',
    icon: 'icon_vitality',
    maxLevel: 3,
    category: 'stat',
    archetype: 'vanguard',
    tags: ['vanguard', 'ember'],
    summary: '刻着黑松村灶台纹样的暖铜护符：踏入每个新房间时自动回温疗伤并扩大拾取范围。',
    perLevelDesc: '每级进入新房间恢复 6 点生命、拾取范围 +15%。',
    pros: '每次切换房间自动恢复生命，长线探索续航极稳',
    lore: '“锅里只要还留着一口热汤，远行的人就不会迷失在梦里。”'
  },
  crimson_edge: {
    id: 'crimson_edge',
    name: '猩红断刃',
    icon: 'icon_dagger',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'blade',
    tags: ['blade'],
    summary: '浸染过暗渊残血的仪式断刃：提高基础伤害并显著拉升暴击伤害倍率。',
    perLevelDesc: '每级伤害 +8%、暴击伤害倍率 +25%（首级额外 +1 穿透）。',
    pros: '每级伤害 +8%、暴击伤害倍率 +0.25x，首级额外 +1 穿透',
    lore: '“刃口已缺，斩开星骸时却比完整长剑更锋利。”'
  },
  starlight_lens: {
    id: 'starlight_lens',
    name: '星光棱镜',
    icon: 'icon_moon_seal',
    maxLevel: 3,
    category: 'tear_mod',
    archetype: 'arcane',
    tags: ['arcane'],
    summary: '旧观测台留下的晶石透镜：延展射程、提高暴击率并加速经验汲取。',
    perLevelDesc: '每级射程 +18%、暴击率 +7%、经验获取 +12%。',
    pros: '每级射程 +18%、暴击率 +7%、经验获取 +12%',
    lore: '“透过棱镜看群星，它们不再是神，只是缓慢移动的光斑。”'
  }
};

export const UPGRADE_ITEM_IDS = Object.keys(UPGRADE_ITEM_CONFIGS) as UpgradeItemId[];

/**
 * V1.3 P0 40 件遗物分层解锁总表（Record<UpgradeItemId, ...> 编译期强制 40/40 全覆盖）
 * Tier 0 (15件)：默认开放；Tier 1~3 (19件)：按 Boss 里程碑 / 局内行为解锁；Tier 4 (6件)：禁械蓝图解锁。
 */
export const V13_ITEM_UNLOCK_META: Record<
  UpgradeItemId,
  { unlockTier: 0 | 1 | 2 | 3 | 4; unlockId?: string; unlockHint?: string; unlockShardCost?: number }
> = {
  // === Tier 0 初始基础池（15 件） ===
  might: { unlockTier: 0 },
  tears_up: { unlockTier: 0 },
  range_crit: { unlockTier: 0 },
  swiftness: { unlockTier: 0 },
  magnet: { unlockTier: 0 },
  vitality: { unlockTier: 0 },
  multishot: { unlockTier: 0 },
  cinder_mantle: { unlockTier: 0 },
  pyre_flask: { unlockTier: 0 },
  gale_feather: { unlockTier: 0 },
  iron_bastion: { unlockTier: 0 },
  cat_bond: { unlockTier: 0 },
  piercing: { unlockTier: 0 },
  ricochet: { unlockTier: 0 },
  nova_dash: { unlockTier: 0 },
  // === Tier 1 第一幕里程碑与早期行为池（8 件） ===
  homing: { unlockTier: 1, unlockId: 'slay_stage1_boss', unlockHint: '击败第 1 层 Boss「司钟修道士」解锁', unlockShardCost: 40 },
  moon_seal: { unlockTier: 1, unlockId: 'slay_warden', unlockHint: '击败第 2 层 Boss「寒霜圣骸领主」解锁' },
  boomerang: { unlockTier: 1, unlockId: 'clear_stage2', unlockHint: '通过第 2 层地牢解锁', unlockShardCost: 50 },
  ember_burst: { unlockTier: 1, unlockId: 'act1_clear', unlockHint: '击败第 3 层 Boss / 首通第一幕解锁' },
  chain_bolt: { unlockTier: 1, unlockId: 'act1_clear', unlockHint: '击败第 3 层 Boss / 首通第一幕解锁' },
  greedy_paw: { unlockTier: 1, unlockId: 'enter_cursed', unlockHint: '首次踏入「渎神密室」诅咒房解锁' },
  cat_collar: { unlockTier: 1, unlockId: 'visit_cat_den_3', unlockHint: '累计拜访幻梦猫窝 3 次解锁', unlockShardCost: 60 },
  hearth_charm: { unlockTier: 1, unlockId: 'use_shrine_3', unlockHint: '累计在圣泉神龛交互 3 次解锁' },
  // === Tier 2 第二幕与流派池（6 件） ===
  volt_capacitor: { unlockTier: 2, unlockId: 'slay_stage4_boss', unlockHint: '击败第 4 层 Boss「尤格之瞳投影」解锁', unlockShardCost: 90 },
  orbit_shield: { unlockTier: 2, unlockId: 'slay_stage5_boss', unlockHint: '击败第 5 层 Boss「溺海唱诗长」解锁', unlockShardCost: 100 },
  crimson_edge: { unlockTier: 2, unlockId: 'flawless_10', unlockHint: '累计无伤清理战斗房 10 次解锁' },
  starlight_lens: { unlockTier: 2, unlockId: 'act2_clear', unlockHint: '击败第 6 层 Boss / 首通第二幕解锁' },
  echo_bell: { unlockTier: 2, unlockId: 'act2_clear', unlockHint: '首通第二幕或完成首次通关解锁' },
  cat_overdrive: { unlockTier: 2, unlockId: 'boss_low_sanity', unlockHint: '在心智 < 50% 状态下击败任意 Boss 解锁' },
  // === Tier 3 高危诅咒与终局池（5 件） ===
  greed_curse: { unlockTier: 3, unlockId: 'clear_cursed_3', unlockHint: '累计清理诅咒房 3 次解锁' },
  heavy_caliber: { unlockTier: 3, unlockId: 'act2_clear', unlockHint: '首通第二幕后解锁', unlockShardCost: 120 },
  blood_pact: { unlockTier: 3, unlockId: 'shrine_blood_3', unlockHint: '在神龛累计献祭血量 3 次解锁' },
  glass_cannon: { unlockTier: 3, unlockId: 'first_victory', unlockHint: '任意英雄首次通关全 9 层解锁' },
  cat_eye: { unlockTier: 3, unlockId: 'boss_high_alignment', unlockHint: '在群星归位 ≥ 60% 状态下击败任意 Boss 解锁' },
  // === Tier 4 禁械蓝图池（6 件） ===
  tesla_pylon: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' },
  rail_capacitor: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' },
  gravity_well: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' },
  emp_pulse: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' },
  drone_turret: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' },
  overclock_core: { unlockTier: 4, unlockHint: '营地禁械蓝图研发解锁' }
};

for (const id of UPGRADE_ITEM_IDS) {
  const m = V13_ITEM_UNLOCK_META[id];
  const cfg = UPGRADE_ITEM_CONFIGS[id];
  cfg.unlockTier = m.unlockTier;
  if (m.unlockId !== undefined) cfg.unlockId = m.unlockId;
  else delete cfg.unlockId;
  if (m.unlockHint !== undefined) cfg.unlockHint = m.unlockHint;
  if (m.unlockShardCost !== undefined) cfg.unlockShardCost = m.unlockShardCost;
}

/**
 * V1.2 禁械科技全解锁开关（默认 false，回归蓝图与魂晶长线解锁；仅开发调试传 VITE_UNLOCK_ALL_TECH=true 开启）：
 * true = 调试模式全部禁械科技直接入池；
 * false = 正式版严格按「禁械蓝图 + 魂晶」解锁后才可进入局内三选一与宝箱池。
 */
export const TEST_UNLOCK_ALL_TECH =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_UNLOCK_ALL_TECH === 'true';

export interface TechMetaConfig {
  id: UpgradeItemId;
  unlockBlueprintCost: number;
  upgradeBlueprintCost: number;
  upgradeShardBase: number;
  maxMetaLevel: number;
}

export const TECH_ITEM_IDS: UpgradeItemId[] = [
  'tesla_pylon',
  'rail_capacitor',
  'gravity_well',
  'emp_pulse',
  'drone_turret',
  'overclock_core'
];

export const TECH_META_CONFIGS: Record<string, TechMetaConfig> = {
  tesla_pylon: {
    id: 'tesla_pylon',
    unlockBlueprintCost: 1,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 20,
    maxMetaLevel: 3
  },
  rail_capacitor: {
    id: 'rail_capacitor',
    unlockBlueprintCost: 2,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 25,
    maxMetaLevel: 3
  },
  gravity_well: {
    id: 'gravity_well',
    unlockBlueprintCost: 1,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 22,
    maxMetaLevel: 3
  },
  emp_pulse: {
    id: 'emp_pulse',
    unlockBlueprintCost: 1,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 20,
    maxMetaLevel: 3
  },
  drone_turret: {
    id: 'drone_turret',
    unlockBlueprintCost: 2,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 24,
    maxMetaLevel: 3
  },
  overclock_core: {
    id: 'overclock_core',
    unlockBlueprintCost: 1,
    upgradeBlueprintCost: 1,
    upgradeShardBase: 20,
    maxMetaLevel: 3
  }
};

/** 计算某件禁械从当前局外等级升级到下一级所需的蓝图与魂晶消耗 */
export function getTechMetaUpgradeCost(
  id: UpgradeItemId,
  currentLevel: number
): { blueprints: number; shards: number } {
  const cfg = TECH_META_CONFIGS[id];
  if (!cfg) return { blueprints: 1, shards: 20 };
  if (currentLevel <= 0) {
    return { blueprints: cfg.unlockBlueprintCost, shards: cfg.upgradeShardBase };
  }
  return {
    blueprints: cfg.upgradeBlueprintCost + (currentLevel >= 2 ? 1 : 0),
    shards: cfg.upgradeShardBase + currentLevel * 18
  };
}

/** 禁械局外等级对应的科技强度倍率（每级 +10%，Lv.3 为 1.30x） */
export function getTechMetaMult(metaLevel: number): number {
  const lv = Number.isFinite(metaLevel) ? Math.max(0, Math.min(3, Math.floor(metaLevel))) : 0;
  return 1 + lv * 0.1;
}

export type HeroWeaponId = 'knight' | 'ranger' | 'mage';

export interface HeroWeaponMetaConfig {
  heroId: HeroWeaponId;
  heroName: string;
  weaponName: string;
  icon: string;
  color: string;
  maxLevel: number;
  perLevelDesc: string;
  milestoneLv2: string;
  milestoneLv4: string;
}

export const HERO_WEAPON_META_IDS: HeroWeaponId[] = ['knight', 'ranger', 'mage'];

/**
 * R11.5 魂晶祭坛「英雄武备」局外武器强化配置（Lv.0~5，含 Lv.2 / Lv.4 质变里程碑）
 */
export const HERO_WEAPON_META_CONFIGS: Record<HeroWeaponId, HeroWeaponMetaConfig> = {
  knight: {
    heroId: 'knight',
    heroName: '断誓守夜人 · 艾伦',
    weaponName: '断誓圣剑',
    icon: '⚔',
    color: '#7bf5ff',
    maxLevel: 5,
    perLevelDesc: '每级剑气伤害 +5%、剑气尺寸 +4%',
    milestoneLv2: 'Lv.2 剑气额外穿透 +1',
    milestoneLv4: 'Lv.4 剑弧 +18% · 「断誓反震」110→130px · 对首领/精英 +10%'
  },
  ranger: {
    heroId: 'ranger',
    heroName: '鸦羽斥候 · 琳',
    weaponName: '鸦羽长弓',
    icon: '🏹',
    color: '#44f5ad',
    maxLevel: 5,
    perLevelDesc: '每级箭矢伤害 +3.5%、射速 +2.5%',
    milestoneLv2: 'Lv.2 暴击率 +5%',
    milestoneLv4: 'Lv.4 被动「鸦羽疾风」触发连击 4→3 次'
  },
  mage: {
    heroId: 'mage',
    heroName: '盲卷抄经僧 · 索菲亚',
    weaponName: '星泪法典',
    icon: '📖',
    color: '#c77dff',
    maxLevel: 5,
    perLevelDesc: '每级星泪伤害 +4.5%、微追踪吸附 +0.6',
    milestoneLv2: 'Lv.2 弹速 +12%',
    milestoneLv4: 'Lv.4 被动「三印追泪」唤出 2 枚副星泪（各 0.38x 伤害）'
  }
};

const HERO_WEAPON_UPGRADE_COSTS = [20, 35, 55, 80, 110] as const;

/** 计算英雄专属武器从当前等级升至下一级所需星烬魂晶（满级返回 0） */
export function getHeroWeaponUpgradeCost(currentLevel: number): number {
  const lv = Number.isFinite(currentLevel) ? Math.max(0, Math.floor(currentLevel)) : 0;
  return HERO_WEAPON_UPGRADE_COSTS[lv] ?? 0;
}

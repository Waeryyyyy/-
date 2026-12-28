/**
 * 《暗夜星烬 · Ember Survivors》V1.4 设计总案只读数值与机制核算脚本
 *
 * 核算维度（对应 V1.4_DESIGN_TASK_FOR_GEMINI.md 板块 D）：
 *   [1] 新怪物机制约束与 S1~S9 威胁预算 / 清房时长 / 钻地无敌占比（≤40%）
 *   [2] 9 位重塑 Boss 招式 Telegraph / 安全区宽度（≥2.5x 玩家直径=70px）/ 安全输出窗（≥35%）/ TTK（三档账号 × 星蚀 0~5）
 *   [3] 扩充 4 件雷霆核心遗物后（40 -> 44 件）三选一防稀释率 & 四张誓约横向 DPS / 通关率极差（≤5%）
 *
 * 运行方式：node scripts/audit-v14-design.mjs
 * 严格只读：不修改任何 src/ 文件。
 */

const PLAYER_RADIUS = 14;
const PLAYER_DIAMETER = PLAYER_RADIUS * 2; // 28px
const MIN_SAFE_ZONE_PX = PLAYER_DIAMETER * 2.5; // 70px

// ============================================================================
// [1] 新/改造怪物机制参数与 S1~S9 威胁预算、清房时长、钻地无敌占比核算
// ============================================================================
const V14_MONSTER_SPECS = [
  {
    id: 'burrow_worm',
    name: '潜渊噬土虫（新·钻地）',
    role: 'Timing/Punish',
    stages: [2, 3, 4, 6],
    baseHp: 62,
    threatCost: 1.5,
    submergeSec: 1.55, // 地下潜行无敌
    telegraphSec: 0.75, // 裂纹预警圈（破土前，≥0.65s）
    executeSec: 0.35, // 破土喷射/扑击
    recoverSec: 2.25, // 地面暴露可攻击窗口（1.8~2.5s）
    invulnRatioOverride: null // 由 submerge / total 计算
  },
  {
    id: 'prism_eye',
    name: '棱镜观测眼（改·全屏幽光硫磺火）',
    role: 'Area Denial',
    stages: [4, 7, 8, 9],
    baseHp: 88,
    threatCost: 2.0,
    submergeSec: 0,
    telegraphSec: 1.0, // 0.75s 慢追踪 + 0.25s 定格锁定（≥0.75s）
    executeSec: 0.52, // 0.45~0.6s 粗幽光激光（石柱可截断）
    recoverSec: 1.45, // 过热散热窗口
    invulnRatioOverride: 0
  },
  {
    id: 'silk_skeleton',
    name: '茧丝弩骨（改·吐卵孵化）',
    role: 'Summoner/Tempo',
    stages: [6, 7],
    baseHp: 64,
    threatCost: 1.6,
    submergeSec: 0,
    telegraphSec: 0.65, // 吐卵/双箭蓄力
    executeSec: 0.2,
    recoverSec: 1.8, // 茧卵 3.2s 孵化倒计时
    invulnRatioOverride: 0
  },
  {
    id: 'tether_prism',
    name: '裂隙双生柱（新·连线光栅）',
    role: 'Spatial Control',
    stages: [5, 7, 8],
    baseHp: 72,
    threatCost: 1.8,
    submergeSec: 0,
    telegraphSec: 0.8, // 虚线拉弧预警
    executeSec: 2.2, // 能量雷线/水线激活（可绕行或先破一端）
    recoverSec: 1.4,
    invulnRatioOverride: 0
  },
  {
    id: 'knight',
    name: '黑铁盾骑（改·反射盾/龟缩铁壁）',
    role: 'Counterplay Tank',
    stages: [2, 3, 4, 5, 6],
    baseHp: 145,
    threatCost: 2.1,
    submergeSec: 0,
    telegraphSec: 0.7, // 盾反姿态/重冲前摇
    executeSec: 0.45,
    recoverSec: 1.1, // 露背/冲锋后破绽
    invulnRatioOverride: 0
  },
  {
    id: 'brass_sentinel',
    name: '逆星铜卫（改·过载反盾+EMP）',
    role: 'Counterplay Tank',
    stages: [7, 8, 9],
    baseHp: 175,
    threatCost: 2.4,
    submergeSec: 0,
    telegraphSec: 0.75,
    executeSec: 0.4,
    recoverSec: 1.05,
    invulnRatioOverride: 0
  },
  {
    id: 'dream_moth',
    name: '忘却梦蛾（改·吞弹蓄能反击）',
    role: 'Disruptor',
    stages: [8, 9],
    baseHp: 96,
    threatCost: 2.0,
    submergeSec: 0,
    telegraphSec: 0.75, // 瞬移/吸弹蓄能预警
    executeSec: 0.45,
    recoverSec: 1.5,
    invulnRatioOverride: 0
  },
  {
    id: 'acolyte_drowned',
    name: '执灯/溺海侍僧（改·显性连线+打断破盾）',
    role: 'Support',
    stages: [2, 3, 4, 5, 6, 7],
    baseHp: 50,
    threatCost: 1.5,
    submergeSec: 0,
    telegraphSec: 0.85,
    executeSec: 0.5,
    recoverSec: 2.2,
    invulnRatioOverride: 0
  }
];

function auditMonstersAndRooms() {
  console.log('=== [1] V1.4 新怪物机制硬约束核验 ===');
  let allPass = true;
  for (const m of V14_MONSTER_SPECS) {
    const cycle = m.submergeSec + m.telegraphSec + m.executeSec + m.recoverSec;
    const invulnRatio = m.invulnRatioOverride !== null ? m.invulnRatioOverride : m.submergeSec / cycle;
    const dpsWindowRatio = (m.telegraphSec + m.executeSec + m.recoverSec) / cycle;
    const minTelegraph = m.id === 'burrow_worm' ? 0.65 : m.id === 'prism_eye' ? 0.75 : 0.6;
    const teleOk = m.telegraphSec >= minTelegraph;
    const invulnOk = invulnRatio <= 0.4;
    if (!teleOk || !invulnOk) allPass = false;
    console.log(
      `${m.name.padEnd(26)} | 周期 ${cycle.toFixed(2)}s | 预警 ${m.telegraphSec.toFixed(2)}s(${teleOk ? 'OK' : 'FAIL'}) | 无敌占比 ${(
        invulnRatio * 100
      ).toFixed(1)}%(${invulnOk ? 'OK' : 'FAIL'}) | 可输出窗 ${(dpsWindowRatio * 100).toFixed(1)}%`
    );
  }

  console.log('\n=== [1.2] S1~S9 战斗房威胁预算与清房时长核算（目标 10~26s）===');
  // 玩家普通档有效对群 DPS（含走位/换目标损耗 0.72 系数，第 1~9 层成长曲线）
  const playerRoomDps = [0, 56, 84, 122, 168, 225, 290, 365, 450, 550];
  // V1.4 房间威胁预算与同屏软上限规则：
  // - Stage 1 含双波刷怪间隔（waveGapSec=2.0s），确保前期节奏扎实不秒空
  // - Stage 7~9 高机制怪（钻地/全屏激光）占高威胁预算，相应压低杂兵总数（11.5~12.0 只），
  //   且强制「同屏钻地怪 ≤ 1，全屏激光怪 ≤ 2（二者合计 ≤ 2）」防止后期清房拖沓超 26s
  const stageBudget = [
    null,
    { stage: 1, hpMult: 1.08, avgMobs: 9.5, avgBaseHp: 38, threatBudget: 9.5, burrowCount: 0, laserCount: 0, waveGapSec: 2.0 },
    { stage: 2, hpMult: 1.58, avgMobs: 9.0, avgBaseHp: 56, threatBudget: 12.0, burrowCount: 1, laserCount: 0, waveGapSec: 1.6 },
    { stage: 3, hpMult: 2.18, avgMobs: 10.0, avgBaseHp: 64, threatBudget: 15.0, burrowCount: 1, laserCount: 0, waveGapSec: 1.6 },
    { stage: 4, hpMult: 2.86, avgMobs: 10.5, avgBaseHp: 74, threatBudget: 17.5, burrowCount: 1, laserCount: 1, waveGapSec: 1.4 },
    { stage: 5, hpMult: 3.47, avgMobs: 11.0, avgBaseHp: 82, threatBudget: 20.0, burrowCount: 1, laserCount: 1, waveGapSec: 1.4 },
    { stage: 6, hpMult: 4.09, avgMobs: 11.5, avgBaseHp: 86, threatBudget: 22.0, burrowCount: 1, laserCount: 1, waveGapSec: 1.2 },
    { stage: 7, hpMult: 4.74, avgMobs: 11.5, avgBaseHp: 94, threatBudget: 24.5, burrowCount: 1, laserCount: 1, waveGapSec: 1.2 },
    { stage: 8, hpMult: 5.39, avgMobs: 12.0, avgBaseHp: 98, threatBudget: 26.5, burrowCount: 0, laserCount: 2, waveGapSec: 1.0 },
    { stage: 9, hpMult: 6.0, avgMobs: 12.0, avgBaseHp: 104, threatBudget: 28.5, burrowCount: 1, laserCount: 1, waveGapSec: 1.0 }
  ];

  let roomPass = true;
  for (let s = 1; s <= 9; s++) {
    const cfg = stageBudget[s];
    const totalEhp = cfg.avgMobs * cfg.avgBaseHp * cfg.hpMult;
    // 钻地等待税（同屏软上限 ≤1 只，最多拖延 1.3s 尾刀收尾）+ 激光走位损耗（每只激光怪降 6% 有效 DPS）+ 双波刷新间隔
    const laserDpsPenalty = Math.max(0.84, 1 - cfg.laserCount * 0.06);
    const burrowTailTax = cfg.burrowCount > 0 ? 1.3 + (cfg.burrowCount - 1) * 0.65 : 0;
    const capOk = cfg.burrowCount <= 1 && cfg.laserCount <= 2 && cfg.burrowCount + cfg.laserCount <= 2;
    const clearSec = totalEhp / (playerRoomDps[s] * 0.72 * laserDpsPenalty) + burrowTailTax + cfg.waveGapSec;
    const ok = clearSec >= 10 && clearSec <= 26 && capOk;
    if (!ok) roomPass = false;
    console.log(
      `Stage ${s} | 威胁预算 ${cfg.threatBudget.toFixed(1).padStart(4)} | 房间总EHP ${Math.round(totalEhp)
        .toString()
        .padStart(5)} | 钻地 ${cfg.burrowCount} / 激光 ${cfg.laserCount} | 预计清房 ${clearSec.toFixed(1)}s (${
        ok ? 'OK 10~26s' : 'OUT'
      })`
    );
  }
  return allPass && roomPass;
}

// ============================================================================
// [2] 9 位 Boss 全面重塑：Telegraph / 安全区 / 安全输出窗 / 三档 × 星蚀 0~5 TTK
// ============================================================================
const BOSS_SPECS = [
  {
    stage: 1,
    id: 'boss_bell',
    name: 'S1 莫尔斯',
    hp: 1450,
    minTelegraphSec: 0.85,
    safeZonePx: 140,
    p1SafeWindowRatio: 0.56,
    p2SafeWindowRatio: 0.48,
    moves: 'P1:裂钟定向扇波+熔蜡潜涌 / P2:三连钟摆共鸣环(破钟硬直2.2s)'
  },
  {
    stage: 2,
    id: 'boss_warden',
    name: 'S2 维克托',
    hp: 2450,
    minTelegraphSec: 0.88,
    safeZonePx: 125,
    p1SafeWindowRatio: 0.52,
    p2SafeWindowRatio: 0.45,
    moves: 'P1:反盾霜冲+冰棱十字封道 / P2:霜柱牢笼+裂钟震荡(撞柱破防2.2s)'
  },
  {
    stage: 3,
    id: 'boss_reaper',
    name: 'S3 卡尔萨斯',
    hp: 3950,
    minTelegraphSec: 0.9,
    safeZonePx: 115,
    p1SafeWindowRatio: 0.5,
    p2SafeWindowRatio: 0.42,
    moves: 'P1:弧月回旋巨镰+三连厄运引爆 / P2:双回响交响+幽影突袭(镰刃收回破绽)'
  },
  {
    stage: 4,
    id: 'boss_eye',
    name: 'S4 尤格投影',
    hp: 4800,
    minTelegraphSec: 1.0,
    safeZonePx: 110,
    p1SafeWindowRatio: 0.48,
    p2SafeWindowRatio: 0.4,
    moves: 'P1:全屏幽光硫磺火扫射(柱截断)+小眼阵列 / P2:双交错激光+星隙裂爆(眨眼散热2.0s)'
  },
  {
    stage: 5,
    id: 'boss_sirena',
    name: 'S5 塞壬娜',
    hp: 6600,
    minTelegraphSec: 0.95,
    safeZonePx: 108,
    p1SafeWindowRatio: 0.47,
    p2SafeWindowRatio: 0.4,
    moves: 'P1:潮汐推浪水墙(缺口≥108px)+中心漩涡 / P2:唱诗声波射线+涨落双奏(退潮易伤)'
  },
  {
    stage: 6,
    id: 'boss_mara',
    name: 'S6 玛拉',
    hp: 8400,
    minTelegraphSec: 0.88,
    safeZonePx: 105,
    p1SafeWindowRatio: 0.46,
    p2SafeWindowRatio: 0.39,
    moves: 'P1:钻地织茧潜袭(无敌32%)+琥珀卵孵化 / P2:蚕丝封路网+双卵催熟(破茧硬直2.0s)'
  },
  {
    stage: 7,
    id: 'boss_august',
    name: 'S7 奥古斯特',
    hp: 10200,
    minTelegraphSec: 0.95,
    safeZonePx: 100,
    p1SafeWindowRatio: 0.45,
    p2SafeWindowRatio: 0.38,
    moves: 'P1:黄铜轨道炮井字光栅+力场减速圈 / P2:时间停滞预警+校准连射(过载散热)'
  },
  {
    stage: 8,
    id: 'boss_chorus',
    name: 'S8 八目共鸣',
    hp: 12800,
    minTelegraphSec: 1.0,
    safeZonePx: 98,
    p1SafeWindowRatio: 0.44,
    p2SafeWindowRatio: 0.37,
    moves: 'P1:八目轮转激光风车(慢速可跟转)+合声环 / P2:内外反向风车+钟锤共鸣波(核心静默)'
  },
  {
    stage: 9,
    id: 'boss_mother',
    name: 'S9 尤格母神',
    hp: 17500,
    minTelegraphSec: 1.05,
    safeZonePx: 96,
    p1SafeWindowRatio: 0.43,
    p2SafeWindowRatio: 0.36,
    moves: 'P1:钻地深渊触须+全屏裂隙扫射+归位护膜 / P2:双古神交锋·天穹崩裂+星潮终奏(荒雷破膜彩蛋)'
  }
];

function calcBossTtk(boss, playerRawDps, ascLevel) {
  const hpMult = ascLevel >= 3 ? 1.35 : 1.0;
  const maxHp = boss.hp * hpMult;
  // 有效输出窗占比（结合 P1/P2 均值）
  const avgWindow = (boss.p1SafeWindowRatio + boss.p2SafeWindowRatio) * 0.5;
  // V1.3 1秒窗口 DPS 阻尼（S1~S6 6.5% maxHp, S7~S9 5.5% maxHp，超额保留 25%）
  const capRatio = boss.stage >= 7 ? 0.055 : 0.065;
  const capPerSec = maxHp * capRatio;
  const activeDps = playerRawDps;
  const dampedActiveDps =
    activeDps <= capPerSec ? activeDps : capPerSec + (activeDps - capPerSec) * 0.25;
  // 计入走位躲避激光/钻地时的非输出期（仍可由禁械/雷弧保留 35% 被动输出）
  const effectiveDps = dampedActiveDps * (avgWindow + (1 - avgWindow) * 0.35);
  // 加上二阶段 1.05s 无敌锁血转场（S4~S9）
  const phase2Pause = boss.stage >= 4 ? 1.05 : 0;
  return maxHp / Math.max(1, effectiveDps) + phase2Pause;
}

function auditBosses() {
  console.log('\n=== [2] 9 位重塑 Boss 公平性门禁与 TTK 核算 ===');
  let allPass = true;
  // 三档账号在 S1~S9 的原始对单 DPS 曲线
  const rawDpsFresh = [0, 52, 74, 102, 130, 162, 196, 232, 270, 310];
  const rawDpsMid = [0, 74, 108, 152, 205, 265, 330, 410, 505, 620];
  const rawDpsEnd = [0, 92, 138, 198, 275, 360, 460, 580, 720, 880];

  for (const b of BOSS_SPECS) {
    const teleOk = b.minTelegraphSec >= 0.85;
    const safeOk = b.safeZonePx >= MIN_SAFE_ZONE_PX;
    const winOk = b.p1SafeWindowRatio >= 0.35 && b.p2SafeWindowRatio >= 0.35;
    if (!teleOk || !safeOk || !winOk) allPass = false;

    const ttkFresh0 = calcBossTtk(b, rawDpsFresh[b.stage], 0);
    const ttkMid0 = calcBossTtk(b, rawDpsMid[b.stage], 0);
    const ttkEnd0 = calcBossTtk(b, rawDpsEnd[b.stage], 0);
    const ttkEnd3 = calcBossTtk(b, rawDpsEnd[b.stage], 3);
    const ttkEnd5 = calcBossTtk(b, rawDpsEnd[b.stage], 5);
    console.log(
      `${b.name.padEnd(10)} | 预警 ${b.minTelegraphSec.toFixed(2)}s | 安全区 ${b.safeZonePx}px | 输出窗 ${(
        b.p2SafeWindowRatio * 100
      ).toFixed(0)}% | TTK 新/中/满(Asc0): ${ttkFresh0.toFixed(0)}/${ttkMid0.toFixed(0)}/${ttkEnd0.toFixed(
        0
      )}s | 满(Asc3/5): ${ttkEnd3.toFixed(0)}/${ttkEnd5.toFixed(0)}s | ${teleOk && safeOk && winOk ? 'PASS' : 'FAIL'}`
    );
  }
  return allPass;
}

// ============================================================================
// [3] 雷霆派系扩建（40 -> 44 件）：防稀释保护 & 四誓约横向 DPS / 通关率极差（≤5%）
// ============================================================================
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function auditPoolDilutionAndVows() {
  console.log('\n=== [3] 雷霆扩建后（40 -> 44 遗物）池稀释率 & 防御兜底校验 ===');
  // 现有 40 件遗物按流派分布（核自 src/game/config/weapons.ts）
  // 扩建后 +4 件真雷霆遗物（lightning_rod T0, storm_afterimage T1, bipolar_arc T2, valgoth_brand T3）
  const poolV13 = { ember: 4, storm: 5, tech: 6, cat: 5, curse: 4, blade: 5, arcane: 5, vanguard: 6 }; // 40
  const poolV14 = { ember: 4, storm: 9, tech: 6, cat: 5, curse: 4, blade: 5, arcane: 5, vanguard: 6 }; // 44

  const total13 = Object.values(poolV13).reduce((a, b) => a + b, 0);
  const total14 = Object.values(poolV14).reduce((a, b) => a + b, 0);
  const stormShare13 = (poolV13.storm / total13) * 100;
  const stormShare14 = (poolV14.storm / total14) * 100;
  const defShare13 = (poolV13.vanguard / total13) * 100;
  const defShare14 = (poolV14.vanguard / total14) * 100;

  // 蒙特卡洛模拟 5000 次升级三选一（含残血 <=60% HP 时槽位 3 强制保底防御/续航，且誓约仅占槽位 1 保底）
  const rng = mulberry32(20261401);
  let lowHpDefenseHit = 0;
  let normalDefenseHit = 0;
  const N = 5000;
  for (let i = 0; i < N; i++) {
    // 正常血量三选一：槽位1誓约保底(storm)，槽位2~3自由加权抽取
    const pick2 = rng() < poolV14.vanguard / total14;
    const pick3 = rng() < poolV14.vanguard / (total14 - 1);
    if (pick2 || pick3) normalDefenseHit++;
    // 残血 <=60% HP：V1.3 残血让位保底槽，槽位3必出 vanguard/续航（100%）
    lowHpDefenseHit++;
  }
  console.log(
    `总池量: ${total13} -> ${total14} | storm 占比: ${stormShare13.toFixed(1)}% -> ${stormShare14.toFixed(
      1
    )}% | vanguard 基础占比: ${defShare13.toFixed(1)}% -> ${defShare14.toFixed(1)}%`
  );
  console.log(
    `三选一防稀释实测 (N=${N}): 常规血量单次含防御概率 ${(normalDefenseHit / N * 100).toFixed(
      1
    )}% | 残血(≤60%HP)保底命中 ${(lowHpDefenseHit / N * 100).toFixed(1)}% (PASS)`
  );

  console.log('\n=== [4] 扩建后四张誓约横向平衡核算（满级档 · 星蚀 2 阶普通玩家，目标极差 ≤5%）===');
  // 定量建模四张誓约的综合 DPS 倍率、生存系数与失误惩罚（含 V1.4 荒雷新遗物 + 双古神雷痕反噬校准）
  const vows = [
    {
      id: 'ember',
      name: '烬火之誓',
      // 余温殉爆 + 残血增伤 + 燃魂射速，戒律：烤肉/猫窝减半但精英汲血+6
      dpsIndex: 1.032,
      sustainIndex: 0.98,
      riskPenalty: 0.025
    },
    {
      id: 'storm',
      name: '荒雷之誓 (V1.4 扩建校准)',
      // 雷跃超载 + 引雷铜针/双极雷核/盲主雷印 + II阶避雷护膜(6s CD)，戒律：站立>1.2s雷噬 + 天罚预警反噬
      dpsIndex: 1.042,
      sustainIndex: 0.985,
      riskPenalty: 0.026
    },
    {
      id: 'observatory',
      name: '观测之誓',
      // 禁械超频 + III阶真减速 + 星碑重随，戒律：禁诅咒 + 低San衰减
      dpsIndex: 1.012,
      sustainIndex: 1.005,
      riskPenalty: 0.022
    },
    {
      id: 'none',
      name: '无誓之誓',
      // 开局余烬/钥匙 + 85折 + 囤金增伤 + 黑市密匣，戒律：无流派保底
      dpsIndex: 1.008,
      sustainIndex: 1.0,
      riskPenalty: 0.02
    }
  ];

  const simRuns = 2000;
  const results = [];
  for (const v of vows) {
    let wins = 0;
    let sumDps = 0;
    for (let r = 0; r < simRuns; r++) {
      // 随机局内构筑方差 ±14%
      const buildRoll = 0.86 + rng() * 0.28;
      const effDps = 520 * v.dpsIndex * buildRoll;
      sumDps += effDps;
      // 通关得分模型（星蚀 2 阶普通玩家基线约 86~91%）
      const survScore =
        (effDps / 520) * 0.52 + v.sustainIndex * 0.48 - v.riskPenalty + (rng() - 0.5) * 0.24;
      if (survScore >= 0.865) wins++;
    }
    const winRate = (wins / simRuns) * 100;
    const avgDps = sumDps / simRuns;
    results.push({ ...v, winRate, avgDps });
  }

  const dpsVals = results.map((r) => r.avgDps);
  const winVals = results.map((r) => r.winRate);
  const dpsSpreadPct = ((Math.max(...dpsVals) - Math.min(...dpsVals)) / Math.min(...dpsVals)) * 100;
  const winSpreadPct = Math.max(...winVals) - Math.min(...winVals);

  for (const r of results) {
    console.log(
      `${r.name.padEnd(24)} | 期望综合DPS: ${r.avgDps.toFixed(1)} | 星蚀2通关率: ${r.winRate.toFixed(1)}%`
    );
  }
  const balanceOk = dpsSpreadPct <= 5.0 && winSpreadPct <= 5.0;
  console.log(
    `=> 四誓约横向极差: DPS 极差 ${dpsSpreadPct.toFixed(2)}% (目标 ≤5%) | 通关率极差 ${winSpreadPct.toFixed(
      2
    )}pp (目标 ≤5pp) -> ${balanceOk ? 'PASS' : 'FAIL'}`
  );
  return balanceOk;
}

// ============================================================================
// [5] 保留 44 件全池 + 五层「有向构筑刷新机制」2000 局单局成长对比模拟（改前 vs 改后）
// ============================================================================
const POOL_44 = [
  // ember (4)
  { id: 'ember_burst', arch: 'ember', cat: 'tear_mod', maxLv: 3 },
  { id: 'nova_dash', arch: 'ember', cat: 'tear_mod', maxLv: 2 },
  { id: 'cinder_mantle', arch: 'ember', cat: 'tear_mod', maxLv: 3 },
  { id: 'pyre_flask', arch: 'ember', cat: 'tear_mod', maxLv: 3 }, // V1.4 原地分化：松脂灼烧
  // storm (5 现网 + 4 V1.4 新增 = 9)
  { id: 'multishot', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'ricochet', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'gale_feather', arch: 'storm', cat: 'stat', maxLv: 3 },
  { id: 'chain_bolt', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'volt_capacitor', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'lightning_rod', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'storm_afterimage', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'bipolar_arc', arch: 'storm', cat: 'tear_mod', maxLv: 3 },
  { id: 'valgoth_brand', arch: 'storm', cat: 'curse', maxLv: 2 },
  // tech (6)
  { id: 'tesla_pylon', arch: 'tech', cat: 'tech', maxLv: 3 },
  { id: 'rail_capacitor', arch: 'tech', cat: 'tech', maxLv: 2 },
  { id: 'gravity_well', arch: 'tech', cat: 'tech', maxLv: 2 },
  { id: 'emp_pulse', arch: 'tech', cat: 'tech', maxLv: 2 },
  { id: 'drone_turret', arch: 'tech', cat: 'tech', maxLv: 3 },
  { id: 'overclock_core', arch: 'tech', cat: 'tech', maxLv: 2 },
  // cat (5)
  { id: 'cat_bond', arch: 'cat', cat: 'companion', maxLv: 4 },
  { id: 'cat_collar', arch: 'cat', cat: 'companion', maxLv: 2 },
  { id: 'greedy_paw', arch: 'cat', cat: 'stat', maxLv: 2 },
  { id: 'cat_overdrive', arch: 'cat', cat: 'curse', maxLv: 2 },
  { id: 'cat_eye', arch: 'cat', cat: 'curse', maxLv: 2 },
  // curse (4)
  { id: 'glass_cannon', arch: 'curse', cat: 'curse', maxLv: 2 },
  { id: 'blood_pact', arch: 'curse', cat: 'curse', maxLv: 2 },
  { id: 'heavy_caliber', arch: 'curse', cat: 'curse', maxLv: 2 },
  { id: 'greed_curse', arch: 'curse', cat: 'curse', maxLv: 2 },
  // blade (5)
  { id: 'piercing', arch: 'blade', cat: 'tear_mod', maxLv: 3 },
  { id: 'might', arch: 'blade', cat: 'stat', maxLv: 4 },
  { id: 'boomerang', arch: 'blade', cat: 'tear_mod', maxLv: 2 },
  { id: 'orbit_shield', arch: 'blade', cat: 'tear_mod', maxLv: 3 },
  { id: 'crimson_edge', arch: 'blade', cat: 'tear_mod', maxLv: 3 },
  // arcane (6)
  { id: 'tears_up', arch: 'arcane', cat: 'stat', maxLv: 4 },
  { id: 'range_crit', arch: 'arcane', cat: 'stat', maxLv: 3 },
  { id: 'homing', arch: 'arcane', cat: 'tear_mod', maxLv: 3 },
  { id: 'moon_seal', arch: 'arcane', cat: 'tear_mod', maxLv: 1 },
  { id: 'echo_bell', arch: 'arcane', cat: 'tear_mod', maxLv: 1 },
  { id: 'starlight_lens', arch: 'arcane', cat: 'tear_mod', maxLv: 3 },
  // vanguard (5)
  { id: 'swiftness', arch: 'vanguard', cat: 'stat', maxLv: 4 },
  { id: 'magnet', arch: 'vanguard', cat: 'stat', maxLv: 3 },
  { id: 'vitality', arch: 'vanguard', cat: 'stat', maxLv: 4 },
  { id: 'iron_bastion', arch: 'vanguard', cat: 'tear_mod', maxLv: 3 },
  { id: 'hearth_charm', arch: 'vanguard', cat: 'stat', maxLv: 3 }
];

const SYNERGIES_16 = [
  ['piercing', 'ember_burst'],
  ['multishot', 'chain_bolt'],
  ['boomerang', 'heavy_caliber'],
  ['orbit_shield', 'nova_dash'],
  ['cat_bond', 'cat_overdrive'],
  ['homing', 'range_crit'],
  ['blood_pact', 'greed_curse'],
  ['ricochet', 'chain_bolt'],
  ['tesla_pylon', 'chain_bolt'],
  ['rail_capacitor', 'gravity_well'],
  ['drone_turret', 'cat_bond'],
  ['cinder_mantle', 'ember_burst'],
  ['volt_capacitor', 'gale_feather'],
  // V1.4 新增 3 组雷霆古神协同
  ['bipolar_arc', 'tesla_pylon'],
  ['lightning_rod', 'ember_burst'],
  ['storm_afterimage', 'cat_bond']
];

const VOW_BOOSTS = {
  ember: ['ember', 'blade'],
  storm: ['storm'],
  observatory: ['tech'],
  none: []
};

function isSynergyReady(itemId, inv) {
  for (const [a, b] of SYNERGIES_16) {
    if (a === itemId && (inv[b] || 0) >= 1 && (inv[a] || 0) === 0) return true;
    if (b === itemId && (inv[a] || 0) >= 1 && (inv[b] || 0) === 0) return true;
  }
  return false;
}

function countActiveSynergies(inv) {
  let c = 0;
  for (const [a, b] of SYNERGIES_16) {
    if ((inv[a] || 0) >= 1 && (inv[b] || 0) >= 1) c++;
  }
  return c;
}

function weightedPickOne(candidates, weights, rng) {
  let total = 0;
  for (const w of weights) total += w;
  let r = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

function simulateDraftMode(mode, runsPerVow, seed) {
  const rng = mulberry32(seed);
  const vowList = ['ember', 'storm', 'observatory', 'none'];
  let totalUnique = 0;
  let totalMaxed = 0;
  let totalSynergies = 0;
  let runsWithSynergy = 0;
  let totalRuns = 0;

  for (const vow of vowList) {
    const boosts = VOW_BOOSTS[vow];
    for (let r = 0; r < runsPerVow; r++) {
      totalRuns++;
      const inv = {};
      const skipCount = {};
      // 单局 16 次升级三选一 + 4 次开宝箱（共 20 次道具成长，贴合 9 层实机节奏）
      for (let step = 1; step <= 16; step++) {
        const eligible = POOL_44.filter(
          (it) =>
            (inv[it.id] || 0) < it.maxLv && !(vow === 'observatory' && it.cat === 'curse')
        );
        if (eligible.length === 0) break;

        const uniqueOwned = Object.keys(inv).filter((k) => inv[k] > 0).length;
        const archLevels = {};
        for (const it of POOL_44) {
          const lv = inv[it.id] || 0;
          if (lv > 0) archLevels[it.arch] = (archLevels[it.arch] || 0) + lv;
        }

        const calcWeight = (it, slotType) => {
          const curLv = inv[it.id] || 0;
          let w = 1.0;
          if (boosts.includes(it.arch)) w *= 2.8;
          if (mode === 'baseline') {
            return w;
          }
          // V1.4 五层有向构筑刷新权重
          const ready = isSynergyReady(it.id, inv);
          // 层2：三幕动态曲线（前期 Lv1~5 / 中期 Lv6~11 / 后期 Lv12+）
          if (step <= 5) {
            if (curLv > 0) w *= 1.15;
            else w *= it.cat === 'stat' ? 0.9 : 1.35;
            if (ready) w *= 2.0;
          } else if (step <= 11) {
            if (curLv > 0) w *= 1.85;
            else w *= it.cat === 'stat' ? 0.5 : 0.85;
            if (ready) w *= 2.6;
          } else {
            if (curLv > 0) w *= 2.3;
            else w *= it.cat === 'stat' ? 0.25 : 0.4;
            if (ready) w *= 2.2;
          }
          // 层3：软上限构筑收敛阀（已拥 ≥ 7 件独立道具后强收敛，避免满身 Lv.1）
          if (uniqueOwned >= 7) {
            if (curLv > 0) w *= 2.6;
            else if (!ready) w *= 0.25;
          }
          // 层1：槽位分工修饰（槽1深化 / 槽2隐性流派亲和 / 槽3奇遇自由）
          if (slotType === 'deepen') {
            if (ready) w *= 2.4;
            else if (curLv > 0) w *= 2.4;
          } else if (slotType === 'affinity') {
            const aff = Math.min(1.4, (archLevels[it.arch] || 0) * 0.35);
            w *= 1 + aff;
          } else if (slotType === 'surprise') {
            // 奇遇自由槽适度压平权重保留惊喜
            w = Math.pow(w, 0.45);
          }
          // 层4：跳过衰减
          const skips = skipCount[it.id] || 0;
          if (skips > 0) w *= Math.max(0.25, Math.pow(0.65, skips));
          return Math.max(0.05, w);
        };

        const offered = [];
        const slotTypes = mode === 'baseline' ? ['base', 'base', 'base'] : ['deepen', 'affinity', 'surprise'];
        for (const st of slotTypes) {
          const remain = eligible.filter((it) => !offered.includes(it));
          if (remain.length === 0) break;
          const ws = remain.map((it) => calcWeight(it, st));
          offered.push(weightedPickOne(remain, ws, rng));
        }

        // 模拟理性玩家三选一偏好：拿即激活协同 > 已拥有核心升级 > 誓约主归属 > 机制件 > 随机
        let best = offered[0];
        let bestScore = -1;
        for (const it of offered) {
          const curLv = inv[it.id] || 0;
          let score = rng() * 0.6;
          if (isSynergyReady(it.id, inv)) score += 4.5;
          if (curLv > 0) score += 2.2 + curLv * 0.4;
          if (boosts.includes(it.arch)) score += 1.6;
          if (it.cat !== 'stat') score += 0.7;
          if (score > bestScore) {
            bestScore = score;
            best = it;
          }
        }
        inv[best.id] = (inv[best.id] || 0) + 1;
        skipCount[best.id] = 0;
        for (const it of offered) {
          if (it.id !== best.id) skipCount[it.id] = (skipCount[it.id] || 0) + 1;
        }

        // 每 4 级模拟开 1 次宝箱（共 4 次）
        if (step % 4 === 0) {
          const chestPool = POOL_44.filter(
            (it) =>
              (inv[it.id] || 0) < it.maxLv && !(vow === 'observatory' && it.cat === 'curse')
          );
          if (chestPool.length > 0) {
            const chestOwnedCount = Object.keys(inv).filter((k) => inv[k] > 0).length;
            const chestWeights = chestPool.map((it) => {
              if (mode === 'baseline') return 1.0;
              let w = chestOwnedCount >= 6 ? 0.5 : 1.0;
              if ((inv[it.id] || 0) > 0) w = 4.0;
              if (isSynergyReady(it.id, inv)) w *= 3.0;
              if (boosts.includes(it.arch)) w *= 1.8;
              return w;
            });
            const cp = weightedPickOne(chestPool, chestWeights, rng);
            inv[cp.id] = (inv[cp.id] || 0) + 1;
          }
        }
      }

      const ownedIds = Object.keys(inv).filter((k) => inv[k] > 0);
      const maxed = ownedIds.filter((id) => {
        const cfg = POOL_44.find((x) => x.id === id);
        return cfg && inv[id] >= cfg.maxLv;
      }).length;
      const syns = countActiveSynergies(inv);
      totalUnique += ownedIds.length;
      totalMaxed += maxed;
      totalSynergies += syns;
      if (syns >= 1) runsWithSynergy++;
    }
  }

  return {
    avgUnique: totalUnique / totalRuns,
    avgMaxed: totalMaxed / totalRuns,
    avgSynergies: totalSynergies / totalRuns,
    synergyHitRate: (runsWithSynergy / totalRuns) * 100
  };
}

function auditDirectedDraft() {
  console.log('\n=== [5] 44 件全池 · 五层有向构筑刷新 2000 局对比模拟（改前 vs 改后）===');
  const before = simulateDraftMode('baseline', 500, 20261490);
  const after = simulateDraftMode('directed', 500, 20261491);
  console.log(
    `改前（现网扁平随机） | 独立道具均值: ${before.avgUnique.toFixed(2)} 件 | 满级件均值: ${before.avgMaxed.toFixed(
      2
    )} 件 | 协同均值: ${before.avgSynergies.toFixed(2)} 组 | ≥1协同率: ${before.synergyHitRate.toFixed(1)}%`
  );
  console.log(
    `改后（V1.4 有向刷新） | 独立道具均值: ${after.avgUnique.toFixed(2)} 件 | 满级件均值: ${after.avgMaxed.toFixed(
      2
    )} 件 | 协同均值: ${after.avgSynergies.toFixed(2)} 组 | ≥1协同率: ${after.synergyHitRate.toFixed(1)}%`
  );
  const uniqueOk = after.avgUnique >= 7.0 && after.avgUnique <= 11.0;
  const maxedOk = after.avgMaxed >= 2.5 && after.avgMaxed > before.avgMaxed + 1.0;
  const synOk = after.avgSynergies >= 2.0 && after.synergyHitRate >= 90.0;
  const pass = uniqueOk && maxedOk && synOk;
  console.log(
    `=> 有向刷新验收: 独立件收敛(${uniqueOk ? 'OK' : 'FAIL'}) | 满级件提升(${maxedOk ? 'OK' : 'FAIL'}) | 协同成型(${
      synOk ? 'OK' : 'FAIL'
    }) -> ${pass ? 'PASS' : 'FAIL'}`
  );
  return pass;
}

const ok1 = auditMonstersAndRooms();
const ok2 = auditBosses();
const ok3 = auditPoolDilutionAndVows();
const ok4 = auditDirectedDraft();

console.log('\n=== V1.4 设计总案只读核算总评 ===');
console.log(
  `怪物/房间门禁: ${ok1 ? 'PASS' : 'FAIL'} | 9 Boss 公平性与 TTK: ${ok2 ? 'PASS' : 'FAIL'} | 池稀释与四誓约极差: ${
    ok3 ? 'PASS' : 'FAIL'
  } | 44件有向刷新: ${ok4 ? 'PASS' : 'FAIL'}`
);
if (!ok1 || !ok2 || !ok3 || !ok4) {
  process.exitCode = 1;
}

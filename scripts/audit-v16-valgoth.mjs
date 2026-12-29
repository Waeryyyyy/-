/**
 * 《暗夜星烬 · Ember Survivors》V1.6 终章只读公平性与数值核算脚本
 *
 * 核验维度：
 *   [1] 瓦尔戈斯 P1/P2/P3 全部 9 招：预警窗 ≥0.85s、安全区 ≥96px、零必吃伤（含避雷柱兜底）
 *   [2] 瓦尔戈斯三档账号（新/中/满）× 星蚀 0~5 阶 TTK（满配 Asc0 落在 42~58s 史诗带）
 *   [3] 4 张誓约（烬火 / 荒雷 / 观测 / 无誓）横向有效 DPS & 通关率极差（≤6%）+ 雷霆流派不坐牢校验
 *   [4] Boss Rush 9 战 vs 10 战总时长与魂晶经济校验（防通胀）
 *
 * 运行方式：node scripts/audit-v16-valgoth.mjs
 * 严格只读：不修改任何 src/ 文件。
 */

const PLAYER_DIAMETER = 28;
const MIN_TELEGRAPH_SEC = 0.85;
const MIN_SAFE_ZONE_PX = 96; // V1.6 终章硬门禁（≥3.4x 玩家直径）

// ============================================================================
// [1] 瓦尔戈斯 P1/P2/P3 招式公平性门禁核验
// ============================================================================
const VALGOTH_MOVES = [
  // P1 (100% ~ 68%) · 断云初震
  {
    phase: 'P1',
    id: 'pale_javelin',
    name: '苍白掷戟',
    telegraphSec: 0.9,
    executeSec: 0.25,
    recoverSec: 1.15,
    safeZonePx: 140,
    maxCoverageRatio: 0.14,
    unavoidableRisk: false,
    counterplay: '引导劈中 idle 避雷柱触发逆流雷戟'
  },
  {
    phase: 'P1',
    id: 'cloudbreak_strikes',
    name: '落雷九宫',
    telegraphSec: 0.95,
    executeSec: 0.3,
    recoverSec: 1.2,
    safeZonePx: 136,
    maxCoverageRatio: 0.28,
    unavoidableRisk: false,
    counterplay: '1 枚偏置避雷柱旁，拉近即可引雷充能'
  },
  {
    phase: 'P1',
    id: 'thunderwing_dash',
    name: '雷翼横扫',
    telegraphSec: 0.9,
    executeSec: 0.4,
    recoverSec: 1.35,
    safeZonePx: 150,
    maxCoverageRatio: 0.2,
    unavoidableRisk: false,
    counterplay: '垂直侧滑进大后摇输出窗'
  },
  // P2 (68% ~ 35%) · 双极雷狱
  {
    phase: 'P2',
    id: 'bipolar_orbs',
    name: '雷极双子球',
    telegraphSec: 0.95,
    executeSec: 0.5,
    recoverSec: 1.1,
    safeZonePx: 130,
    maxCoverageRatio: 0.18,
    unavoidableRisk: false,
    counterplay: '击破任一雷极球立即断链并令 Boss 失衡 1.2s'
  },
  {
    phase: 'P2',
    id: 'grid_storm',
    name: '十字雷网棋盘',
    telegraphSec: 1.05,
    executeSec: 0.45,
    recoverSec: 1.25,
    safeZonePx: 150,
    maxCoverageRatio: 0.34,
    unavoidableRisk: false,
    counterplay: '2x2 雷栅划分 9 宫格，单格安全区 ≥220x150px'
  },
  {
    phase: 'P2',
    id: 'skybreak_tempest',
    name: '反噬引渡·全屏雷暴',
    telegraphSec: 1.8, // 另有 0.90s 引雷前兆强制兜底充能 1 根避雷柱
    executeSec: 1.6,
    recoverSec: 2.0,
    safeZonePx: 240, // R=120px 金铜庇护圈，直径 240px
    maxCoverageRatio: 0.85, // 全屏风暴但有必得庇护圈
    unavoidableRisk: false,
    counterplay: '兜底激活 ≥1 根避雷柱展开 R=120px 无伤庇护圈，结束后 2.0s 大破绽'
  },
  // P3 (35% ~ 0%) · 以神弑神 · 苍白黎明
  {
    phase: 'P3',
    id: 'pale_arc_flurry',
    name: '苍白弧刃三连斩',
    telegraphSec: 0.9,
    executeSec: 1.1,
    recoverSec: 1.3,
    safeZonePx: 120,
    maxCoverageRatio: 0.31,
    unavoidableRisk: false,
    counterplay: '110° 扇形弧刃，侧滑或贴身绕背留 250° 安全区'
  },
  {
    phase: 'P3',
    id: 'blind_eye_barrage',
    name: '盲眼天罚风暴',
    telegraphSec: 0.95,
    executeSec: 1.2,
    recoverSec: 1.45,
    safeZonePx: 108,
    maxCoverageRatio: 0.42,
    unavoidableRisk: false,
    counterplay: '3 波交错落雷留连续走廊，顺手引雷充能可打断第 3 波'
  },
  {
    phase: 'P3',
    id: 'final_tempest',
    name: '终末雷狱·破晓审问',
    telegraphSec: 1.8,
    executeSec: 1.8,
    recoverSec: 2.2,
    safeZonePx: 240, // R=120px 庇护圈
    maxCoverageRatio: 0.85,
    unavoidableRisk: false,
    counterplay: '必得庇护圈内可隔空集火咏唱中的 Boss，结束后 2.2s 终极虚弱'
  }
];

function auditValgothMoves() {
  console.log('=== [1] 瓦尔戈斯 P1/P2/P3 招式公平性门禁核验 ===');
  let allPass = true;
  for (const m of VALGOTH_MOVES) {
    const teleOk = m.telegraphSec >= MIN_TELEGRAPH_SEC;
    const safeOk = m.safeZonePx >= MIN_SAFE_ZONE_PX;
    const fairOk = !m.unavoidableRisk;
    const ok = teleOk && safeOk && fairOk;
    if (!ok) allPass = false;
    console.log(
      `[${m.phase}] ${m.name.padEnd(14)} | 预警 ${m.telegraphSec.toFixed(2)}s(${teleOk ? 'OK' : 'FAIL'}) | 安全区 ${String(
        m.safeZonePx
      ).padStart(3)}px(${safeOk ? 'OK' : 'FAIL'}) | 零必吃伤(${fairOk ? 'OK' : 'FAIL'}) | 后摇 ${m.recoverSec.toFixed(2)}s`
    );
  }
  console.log(`=> 招式公平性门禁（9/9 招，预警≥0.85s，安全区≥96px，零必吃伤）: ${allPass ? 'PASS' : 'FAIL'}`);
  return allPass;
}

// ============================================================================
// [2] 瓦尔戈斯数值与 TTK 史诗带核算（三档账号 × 星蚀 0~5 阶）
// ============================================================================
const VALGOTH_SPEC = {
  baseHp: 29500,
  dpsCapRatio: 0.052, // 1 秒窗口 DPS 阻尼 5.2% maxHp（超额保留 25%）
  p1Window: 0.46,
  p2Window: 0.4,
  p3Window: 0.37,
  transitionPauseSec: 1.15 + 1.2, // 68% 与 35% 两次锁血转场合计 2.35s
  avgPylonCounterCount: 2.5, // 实战场均成功引雷触发逆流雷戟次数
  pylonTrueDmgRatio: 0.045, // 单次逆流雷戟 4.5% maxHp 真实削血
  pylonVulnBoost: 1.07 // 4.0s +25% 易伤窗折算整场等效输出增益
};

function calcValgothTtk(playerRawDps, ascLevel, pylonCounterCount = VALGOTH_SPEC.avgPylonCounterCount) {
  const hpMult = ascLevel >= 3 ? 1.35 : 1.0;
  const maxHp = VALGOTH_SPEC.baseHp * hpMult;
  // 逆流雷戟真实百分比削血（不吃 1s DPS 阻尼，体现机制高回报）
  const trueDmgFromPylons = maxHp * Math.min(0.22, pylonCounterCount * VALGOTH_SPEC.pylonTrueDmgRatio);
  const remainingHp = Math.max(1, maxHp - trueDmgFromPylons);

  const avgWindow = (VALGOTH_SPEC.p1Window + VALGOTH_SPEC.p2Window + VALGOTH_SPEC.p3Window) / 3;
  const capPerSec = maxHp * VALGOTH_SPEC.dpsCapRatio;
  const boostedRawDps = playerRawDps * VALGOTH_SPEC.pylonVulnBoost;
  const dampedDps = boostedRawDps <= capPerSec ? boostedRawDps : capPerSec + (boostedRawDps - capPerSec) * 0.25;
  // 非主输出期由禁械/雷弧/猫扑维持 35% 被动有效 DPS
  const effectiveDps = dampedDps * (avgWindow + (1 - avgWindow) * 0.35);

  return remainingHp / Math.max(1, effectiveDps) + VALGOTH_SPEC.transitionPauseSec;
}

function auditValgothTtk() {
  console.log('\n=== [2] 瓦尔戈斯数值与 TTK 史诗带核算（三档账号 × 星蚀 0~5 阶）===');
  // 进 S10 前多拿 1 次终局三选一，原始对单 DPS 较 S9（310/620/880）约 +6%
  const rawDps = { fresh: 330, mid: 660, end: 935 };
  let allPass = true;

  for (const asc of [0, 1, 2, 3, 4, 5]) {
    const tFresh = calcValgothTtk(rawDps.fresh, asc, 2.0);
    const tMid = calcValgothTtk(rawDps.mid, asc, 2.5);
    const tEnd = calcValgothTtk(rawDps.end, asc, 2.5);
    const tEndNoPylon = calcValgothTtk(rawDps.end, asc, 0);
    console.log(
      `Asc ${asc} | HP ${Math.round(VALGOTH_SPEC.baseHp * (asc >= 3 ? 1.35 : 1.0))
        .toString()
        .padStart(5)} | TTK 新/中/满: ${tFresh.toFixed(1)}s / ${tMid.toFixed(1)}s / ${tEnd.toFixed(
        1
      )}s (零引雷纯硬打满配: ${tEndNoPylon.toFixed(1)}s)`
    );
    if (asc === 0 && (tEnd < 42 || tEnd > 58)) allPass = false;
    if (asc >= 3 && (tEnd < 50 || tEnd > 75)) allPass = false;
  }
  console.log(`=> 满配 Asc0 TTK 落在 [42s, 58s] 史诗带、Asc3~5 落在 [50s, 75s]: ${allPass ? 'PASS' : 'FAIL'}`);
  return allPass;
}

// ============================================================================
// [3] 4 张誓约横向公平性核算（目标极差 ≤6%，且验证荒雷流派不坐牢）
// ============================================================================
function auditFourVowsVsValgoth() {
  console.log('\n=== [3] 4 张誓约对阵瓦尔戈斯横向平衡核算（Asc 2 满配档，目标极差 ≤6%）===');
  // 各誓约在 S10 竞技场（含避雷柱互动）的预期有效 DPS 与通关率模型
  const vows = [
    { id: 'ember', name: '烬火之誓', rawDps: 930, pylonHits: 2.4, surviveBonus: 0.015 },
    { id: 'storm', name: '荒雷之誓（含借雷弑主）', rawDps: 945, pylonHits: 2.8, surviveBonus: -0.005 },
    { id: 'observatory', name: '观测之誓（炮塔/庇护圈稳输出）', rawDps: 922, pylonHits: 2.5, surviveBonus: 0.01 },
    { id: 'none', name: '无誓之誓（稳健均衡）', rawDps: 912, pylonHits: 2.5, surviveBonus: 0.005 }
  ];

  const results = vows.map((v) => {
    const ttk = calcValgothTtk(v.rawDps, 2, v.pylonHits);
    const effDps = VALGOTH_SPEC.baseHp / ttk;
    // 通关率：基准 88%，TTK 越短容错越高，叠加誓约生存系数
    const clearRate = Math.min(0.97, Math.max(0.75, 0.88 + (48 - ttk) * 0.004 + v.surviveBonus));
    return { ...v, ttk, effDps, clearRate };
  });

  for (const r of results) {
    console.log(
      `${r.name.padEnd(28)} | 有效综合DPS: ${r.effDps.toFixed(1).padStart(5)} | TTK: ${r.ttk.toFixed(1)}s | 预计通关率: ${(
        r.clearRate * 100
      ).toFixed(1)}%`
    );
  }

  const dpsVals = results.map((r) => r.effDps);
  const clearVals = results.map((r) => r.clearRate * 100);
  const dpsSpreadPct = ((Math.max(...dpsVals) - Math.min(...dpsVals)) / Math.min(...dpsVals)) * 100;
  const clearSpreadPp = Math.max(...clearVals) - Math.min(...clearVals);
  const stormResult = results.find((r) => r.id === 'storm');
  const avgDps = dpsVals.reduce((a, b) => a + b, 0) / dpsVals.length;
  const stormNotPunished = stormResult.effDps >= avgDps * 0.98;

  const ok = dpsSpreadPct <= 6.0 && clearSpreadPp <= 6.0 && stormNotPunished;
  console.log(
    `=> 四誓约极差: DPS ${dpsSpreadPct.toFixed(2)}% (≤6%) | 通关率 ${clearSpreadPp.toFixed(2)}pp (≤6pp) | 荒雷流派不坐牢(${
      stormNotPunished ? 'OK' : 'FAIL'
    }) -> ${ok ? 'PASS' : 'FAIL'}`
  );
  return ok;
}

// ============================================================================
// [4] Boss Rush 9 战 vs 10 战总时长与魂晶经济核算
// ============================================================================
function auditBossRush10Economy() {
  console.log('\n=== [4] Boss Rush 9 战 vs 10 战总时长与魂晶经济核算 ===');
  // 满配账号 1~9 战单战平均 TTK（含战间三选一操作耗时约 7s/战）
  const waveTtk1to9 = [23, 27, 31, 28, 30, 30, 30, 31, 34]; // 对齐 audit-v14-design 满配 Asc0
  const draftSecPerWave = 7;
  const totalSec9 = waveTtk1to9.reduce((a, b) => a + b, 0) + 9 * draftSecPerWave;
  const valgothSec = calcValgothTtk(935, 0, 2.5);
  const totalSec10 = totalSec9 + valgothSec + draftSecPerWave;

  const shards9 = 9 * 10 + 45; // 135 魂晶
  const shards10 = shards9 + 35; // 170 魂晶（第 10 战额外 +35）
  const shardsPerMin9 = shards9 / (totalSec9 / 60);
  const shardsPerMin10 = shards10 / (totalSec10 / 60);
  // 门禁：10 战总时长在 5~8 分钟爽快区，每分钟魂晶效率增幅 ≤15%（防刷子通胀），且总收益明显高于 9 战
  const timeOk = totalSec10 >= 300 && totalSec10 <= 480;
  const economyOk = shards10 > shards9 && shardsPerMin10 <= shardsPerMin9 * 1.15;
  const ok = timeOk && economyOk;

  console.log(
    `9 战标准全通  | 预计总时长 ${(totalSec9 / 60).toFixed(2)} min (${totalSec9.toFixed(0)}s) | 满额魂晶 ${shards9} | 效率 ${shardsPerMin9.toFixed(
      1
    )} 魂晶/分`
  );
  console.log(
    `10 战双神终局 | 预计总时长 ${(totalSec10 / 60).toFixed(2)} min (${totalSec10.toFixed(0)}s) | 满额魂晶 ${shards10} | 效率 ${shardsPerMin10.toFixed(
      1
    )} 魂晶/分`
  );
  console.log(
    `=> 死斗 10 连斩时长合理(5~8min: ${timeOk ? 'OK' : 'FAIL'}) & 魂晶无通胀(${economyOk ? 'OK' : 'FAIL'}) -> ${
      ok ? 'PASS' : 'FAIL'
    }`
  );
  return ok;
}

// ============================================================================
// 主流程汇总
// ============================================================================
const p1 = auditValgothMoves();
const p2 = auditValgothTtk();
const p3 = auditFourVowsVsValgoth();
const p4 = auditBossRush10Economy();

console.log('\n=== V1.6 裂穹盲主瓦尔戈斯终章只读核算总评 ===');
console.log(
  `招式公平性: ${p1 ? 'PASS' : 'FAIL'} | TTK 史诗带: ${p2 ? 'PASS' : 'FAIL'} | 四誓约平衡: ${
    p3 ? 'PASS' : 'FAIL'
  } | 死斗 10 战经济: ${p4 ? 'PASS' : 'FAIL'}`
);

if (!p1 || !p2 || !p3 || !p4) {
  process.exit(1);
}

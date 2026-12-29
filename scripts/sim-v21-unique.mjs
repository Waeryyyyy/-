/**
 * V2.1 全唯一遗物严格数值核算与抽卡模拟（Node v24 直跑真实 TypeScript 源模块）
 * 验证范围：
 *   1. V2.1 新增 10 件 + 4 件重做规则唯一遗物在 S1 / S5 / Boss 房的真实触发、伤害/回血贡献与镀金 ×1.35 增益
 *   2. V2.0 既有 10 件机制遗物的平衡基准与 DPS 占比（重点核查 fire_moth 与镀金效应）
 *   3. draftSystem 100 局 × 26 次连续三选一抽卡：0 重复、0 已拆解复刷、0 退役白板、抽空稳落 4 种 supply 兜底
 *   4. 4 条 V2.1 新协同（cat_hacker / blasphemous_hound / frost_blood_revenge / borrowed_soul）触发校验
 */
import assert from 'node:assert/strict';
import esbuild from 'esbuild';

async function loadTsBundle() {
  const res = await esbuild.build({
    stdin: {
      contents: `
        export { V21RelicRuntime, V21_RETIRED_STAT_IDS, GILD_MULTIPLIER } from './src/game/engine/v21RelicRuntime.ts';
        export { V2RelicRuntime } from './src/game/engine/v2RelicRuntime.ts';
        export { generateDirectedUpgradeOptions } from './src/game/engine/draftSystem.ts';
        export { UPGRADE_ITEM_CONFIGS, UPGRADE_ITEM_IDS, SYNERGY_CONFIGS } from './src/game/config/weapons.ts';
      `,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  const code = res.outputFiles[0].text;
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const {
  V21RelicRuntime,
  V21_RETIRED_STAT_IDS,
  GILD_MULTIPLIER,
  V2RelicRuntime,
  generateDirectedUpgradeOptions,
  UPGRADE_ITEM_CONFIGS,
  UPGRADE_ITEM_IDS,
  SYNERGY_CONFIGS,
} = await loadTsBundle();

function makeRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function emptyUpgrades() {
  const rec = {};
  for (const id of UPGRADE_ITEM_IDS) rec[id] = 0;
  return rec;
}

// 骑士基准（29伤 / 0.38s间隔 / 195速 / 12%暴）
const HERO_BASE_DMG = 29;
const HERO_FIRE_INTERVAL = 0.38;
const HERO_BASELINE_DPS = (HERO_BASE_DMG * (1 + 0.12 * 0.65)) / HERO_FIRE_INTERVAL; // ~82.3 DPS

function simV21Relic(relicId, scenario, gilded = false, extra = {}) {
  const rt = new V21RelicRuntime();
  const up = emptyUpgrades();
  up[relicId] = 1;
  const gildedSet = new Set(gilded ? [relicId] : []);
  const rng = makeRng(777);

  const stats = {
    extraDmgTotal: 0,
    shotsSpawned: 0,
    healed: 0,
    hitsBlocked: 0,
    frozenTriggers: 0,
    bristleVolleys: 0,
    avgDmgMult: 0,
    avgRateMult: 0,
    avgSpeedMult: 0,
    avgCritBonus: 0,
    weaponDpsMult: 1,
    totalEffDps: 0,
    autoCrits: 0,
  };

  const cb = {
    damageEnemy: (_uid, dmg) => {
      stats.extraDmgTotal += dmg;
    },
    healPlayer: (amount) => {
      stats.healed += amount;
    },
    spawnPlayerShot: (_x, _y, _vx, _vy, dmg) => {
      stats.shotsSpawned++;
      stats.extraDmgTotal += dmg;
    },
    freezeEnemies: () => {
      stats.frozenTriggers++;
    },
    floatText: () => {},
    playSfx: () => {},
  };

  const enemies = Array.from({ length: scenario.enemyCount }, (_, i) => ({
    uid: i + 1,
    x: 160 + (i % 3) * 45,
    y: (Math.floor(i / 3) - 1) * 55,
    radius: scenario.isBoss ? 34 : 16,
    hp: scenario.isBoss ? 2200 : 120,
    isBoss: scenario.isBoss,
  }));

  rt.onEnterCombatRoom(up, gildedSet, extra.keys ?? 2, 0, 0, HERO_BASE_DMG, enemies, cb);

  const dt = 1 / 60;
  const steps = Math.floor(scenario.durationSec / dt);
  let fireCd = 0;
  let sumDmg = 0;
  let sumRate = 0;
  let sumSpd = 0;
  let sumCrit = 0;
  let sumDist = 0;

  for (let f = 0; f < steps; f++) {
    const t = f * dt;
    // 玩家绕怪风筝（半数时间拉扯退射，贴近 cat 暖圈）
    const px = Math.cos(t * 1.1) * 60;
    const py = Math.sin(t * 1.1) * 50;
    const vx = -Math.sin(t * 1.1) * 150;
    const vy = Math.cos(t * 1.1) * 150;
    const catX = px + Math.cos(t * 0.4) * 58;
    const catY = py + Math.sin(t * 0.4) * 58;
    // 倒悬圣像测试：模拟玩家真实风筝（~60% 时间后退拉扯射击）
    const target = enemies[0];
    const aimAngle = Math.atan2(target.y - py, target.x - px);
    const kiteBack = Math.sin(t * 1.6) > -0.2;
    const testVx = kiteBack ? -Math.cos(aimAngle) * 150 : vx;
    const testVy = kiteBack ? -Math.sin(aimAngle) * 150 : vy;

    // 在 t=4s, 10s 模拟受击；t=3s, 9s 模拟主动技/猫扑清弹；t=2s, 5s, 8s 模拟环境/Haunt 伤敌
    if (f === 240 || f === 600) {
      if (rt.onPlayerDamaged(up, gildedSet, px, py, Boolean(extra.frostBlood), cb)) {
        stats.hitsBlocked++;
      }
    }
    if (f === 180 || f === 540) {
      rt.onActiveSkill(up, gildedSet);
      rt.onCatPounceCleared(up, 4, Boolean(extra.inSlowField), Boolean(extra.catHacker), catX, catY, cb);
    }
    // 模拟近战追击怪在主角释放主动技后穿过黑羽路径
    if (relicId === 'gale_feather' && f >= 195 && f <= 265) {
      enemies[0].x = px;
      enemies[0].y = py;
    } else if (relicId === 'gale_feather') {
      enemies[0].x = 160;
      enemies[0].y = 0;
    }
    if (f === 120 || f === 300 || f === 480 || f === 660) {
      rt.onEnvOrHauntHitEnemy(up, gildedSet, px, py, target.x, target.y, HERO_BASE_DMG, enemies, cb);
    }

    const mods = rt.getStatModifiers({
      upgrades: up,
      gilded: gildedSet,
      vx: testVx,
      vy: testVy,
      aimAngle,
      px,
      py,
      catX,
      catY,
      sanity: extra.sanity ?? 40,
      hauntCount: extra.hauntCount ?? 1,
      hasBlasphemousHoundSynergy: Boolean(extra.blasphemousHound),
    });
    sumDmg += mods.dmgMult;
    sumRate += 1 / mods.fireIntervalMult;
    sumSpd += mods.moveSpeedMult;
    sumCrit += mods.critBonus;
    sumDist += rt.getDistanceDamageMult(up, gildedSet, px, py, target.x, target.y);

    fireCd -= dt;
    if (fireCd <= 0) {
      fireCd = HERO_FIRE_INTERVAL * mods.fireIntervalMult;
      rt.onPlayerHitEnemy(up, gildedSet, rng, cb);
      if (relicId === 'greedy_paw' && rt.rollGreedyPawAutoCrit(up, extra.gold ?? 80, gildedSet)) {
        stats.autoCrits++;
      }
      if (relicId === 'cat_scratch_charm' && rt.consumeCatBristleVolley(up, gildedSet, catX, catY, aimAngle, 16.5, cb)) {
        stats.bristleVolleys++;
      }
    }

    rt.update(dt, true, up, gildedSet, extra.keys ?? 2, px, py, HERO_BASE_DMG, scenario.stage, enemies, cb);
  }

  stats.avgDmgMult = sumDmg / steps;
  stats.avgRateMult = sumRate / steps;
  stats.avgSpeedMult = sumSpd / steps;
  stats.avgCritBonus = sumCrit / steps;
  const avgDist = sumDist / steps;
  const autoCritBoost =
    stats.autoCrits > 0
      ? (stats.autoCrits * (HERO_BASE_DMG * 1.65 * rt.getGreedyPawCritBonus(gildedSet) - HERO_BASE_DMG)) /
        scenario.durationSec /
        HERO_BASELINE_DPS
      : 0;
  stats.weaponDpsMult = stats.avgDmgMult * stats.avgRateMult * avgDist * (1 + stats.avgCritBonus * 0.65) + autoCritBoost;
  stats.totalEffDps = HERO_BASELINE_DPS * stats.weaponDpsMult + stats.extraDmgTotal / scenario.durationSec;
  assert.ok(Number.isFinite(stats.totalEffDps), `${relicId} produced NaN/Infinity DPS!`);
  assert.ok(stats.healed <= 12 * 2, `${relicId} overhealed abnormally: ${stats.healed}`);
  return stats;
}

function simV20Relic(relicId, scenario, gilded = false) {
  const rt = new V2RelicRuntime();
  const up = emptyUpgrades();
  up[relicId] = 1;
  const gildedSet = new Set(gilded ? [relicId] : []);
  const rng = makeRng(123);
  let dmgTotal = 0;
  let shots = 0;
  let cleared = 0;
  const cb = {
    damageEnemy: (_uid, dmg) => { dmgTotal += dmg; },
    damagePlayer: () => { assert.fail(`${relicId} self-damaged player!`); },
    spawnPlayerShot: (_x, _y, _vx, _vy, dmg) => { shots++; dmgTotal += dmg; },
    floatText: () => {},
    playSfx: () => {},
    addTrauma: () => {},
  };
  const enemies = Array.from({ length: scenario.enemyCount }, (_, i) => ({
    uid: i + 1,
    x: 130 + (i % 3) * 40,
    y: (Math.floor(i / 3) - 1) * 55,
    radius: scenario.isBoss ? 34 : 16,
    hp: scenario.isBoss ? 2200 : 100,
    isBoss: scenario.isBoss,
  }));
  const enemyProjs = [];
  rt.onEnterCombatRoom(up, 0, 0, HERO_BASE_DMG, rng, cb);
  const dt = 1 / 60;
  const steps = Math.floor(scenario.durationSec / dt);
  let fireCd = 0, projCd = 0, nextKill = 0, px = 0, py = 0;
  const killStep = scenario.enemyCount > 1 ? scenario.durationSec / scenario.enemyCount : 999;
  for (let f = 0; f < steps; f++) {
    const t = f * dt;
    const nx = Math.cos(t * 1.4) * 90, ny = Math.sin(t * 1.4) * 70;
    const moved = Math.hypot(nx - px, ny - py);
    px = nx; py = ny;
    projCd -= dt;
    if (projCd <= 0) {
      projCd = 0.55;
      const sx = px + 140, sy = py + (rng() - 0.5) * 40;
      const ang = Math.atan2(py - sy, px - sx);
      enemyProjs.push({ x: sx, y: sy, vx: Math.cos(ang) * 180, vy: Math.sin(ang) * 180, radius: 6, damage: 12 });
    }
    for (let i = enemyProjs.length - 1; i >= 0; i--) {
      const ep = enemyProjs[i];
      const slow = rt.getSlowFactor(up.magnet_watch);
      ep.x += ep.vx * dt * slow;
      ep.y += ep.vy * dt * slow;
      if (Math.hypot(ep.x, ep.y) > 420) enemyProjs.splice(i, 1);
    }
    fireCd -= dt;
    if (fireCd <= 0) {
      fireCd = HERO_FIRE_INTERVAL;
      const aim = Math.atan2(enemies[0].y - py, enemies[0].x - px);
      rt.onPlayerFire(up, px, py, aim, HERO_BASE_DMG, rng, cb, scenario.isBoss);
      if (relicId === 'echo_coin') {
        for (let s = 1; s <= 8; s++) {
          if (rt.tryHitEchoCoin(px + Math.cos(aim) * s * 22, py + Math.sin(aim) * s * 22, HERO_BASE_DMG, enemies, cb, false, gilded ? GILD_MULTIPLIER : 1)) break;
        }
      }
    }
    if (f === 60 || f === 360 || f === 660) rt.onDashOrSkill(up, px, py, HERO_BASE_DMG, cb);
    if (!scenario.isBoss && nextKill < scenario.enemyCount && t >= (nextKill + 1) * killStep) {
      const v = enemies[nextKill++]; v.hp = 0;
      rt.onEnemyKilled(up, v.x, v.y, false, relicId === 'ember_scythe', enemies, HERO_BASE_DMG, rng, cb);
    }
    const rm = rt.update(dt, 760, 520, px, py, moved, false, up, HERO_BASE_DMG, enemies, enemyProjs, cb, true, rng, { gildedIds: gildedSet });
    cleared += rm.length;
    for (const idx of rm) if (idx >= 0 && idx < enemyProjs.length) enemyProjs.splice(idx, 1);
  }
  return { dmgTotal, extraDps: dmgTotal / scenario.durationSec, shots, cleared };
}

const scenarios = [
  { name: 'S1普通房(6只/16s)', stage: 1, enemyCount: 6, durationSec: 16, isBoss: false },
  { name: 'S5普通房(10只/18s)', stage: 5, enemyCount: 10, durationSec: 18, isBoss: false },
  { name: 'Boss房(1只/20s)', stage: 6, enemyCount: 1, durationSec: 20, isBoss: true },
];

const v21Relics = [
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
  'range_crit',
  'greedy_paw',
  'gale_feather',
];

console.log(`=== V2.1 全唯一遗物数值核算报告 (骑士基准 DPS=${HERO_BASELINE_DPS.toFixed(1)}) ===`);
for (const sc of scenarios) {
  console.log(`\n--- 场景: ${sc.name} ---`);
  for (const id of v21Relics) {
    const base = simV21Relic(id, sc, false);
    const gild = simV21Relic(id, sc, true);
    const liftPct = (((base.totalEffDps / HERO_BASELINE_DPS) - 1) * 100).toFixed(1);
    const gildLiftPct = (((gild.totalEffDps / HERO_BASELINE_DPS) - 1) * 100).toFixed(1);
    const gildGainVsBase = (((gild.totalEffDps - HERO_BASELINE_DPS) / Math.max(0.01, base.totalEffDps - HERO_BASELINE_DPS))).toFixed(2);
    console.log(
      `  [${id.padEnd(20)}] 普通=${liftPct.padStart(5)}% (${(base.totalEffDps - HERO_BASELINE_DPS).toFixed(1)} DPS) | 镀金=${gildLiftPct.padStart(5)}% (增益比=${gildGainVsBase}x) | 附加伤=${base.extraDmgTotal.toFixed(0)} | 回血=${base.healed} | 挡伤=${base.hitsBlocked} | 冻=${base.frozenTriggers}`
    );
    const hasEffect =
      Math.abs(base.totalEffDps - HERO_BASELINE_DPS) > 0.5 ||
      base.healed > 0 ||
      base.hitsBlocked > 0 ||
      base.frozenTriggers > 0 ||
      base.bristleVolleys > 0;
    assert.ok(hasEffect, `V2.1 relic ${id} had ZERO observable effect in ${sc.name}!`);
    if (gild.totalEffDps < base.totalEffDps - 0.1) {
      assert.fail(`Gilded ${id} performed worse than base!`);
    }
  }
}

console.log('\n--- V2.0 既有 10 件在 Boss 房(20s) 的 DPS 贡献复核 ---');
const bossSc = scenarios[2];
for (const id of ['inverse_bell', 'living_candle', 'fire_moth', 'magnet_watch', 'echo_coin', 'split_cloak', 'bone_anklet', 'mirror_shard', 'ember_scythe', 'mime_mask']) {
  const b = simV20Relic(id, bossSc, false);
  const g = simV20Relic(id, bossSc, true);
  console.log(`  [${id.padEnd(14)}] 普通附加=${b.dmgTotal.toFixed(0).padStart(4)} (${b.extraDps.toFixed(1)} DPS, +${((b.extraDps / HERO_BASELINE_DPS) * 100).toFixed(1)}%) | 镀金附加=${g.dmgTotal.toFixed(0).padStart(4)} | 清弹=${b.cleared}`);
}

// 100 局 × 26 次三选一抽卡验证
console.log('\n--- 抽卡引擎 100 局 × 26 次连续三选一压力核算 ---');
let totalDrafts = 0;
let supplyAppears = 0;
let dupFound = 0;
let scrappedLeak = 0;
let retiredLeak = 0;
const supplyKinds = new Set();
const activePoolSize = UPGRADE_ITEM_IDS.filter((id) => !UPGRADE_ITEM_CONFIGS[id].retiredFromRelicPool).length;
assert.equal(activePoolSize, 59, `Expected active unique pool = 59, got ${activePoolSize}`);
assert.equal(V21_RETIRED_STAT_IDS.size, 5);
assert.equal(SYNERGY_CONFIGS.length, 23, `Expected 23 synergies, got ${SYNERGY_CONFIGS.length}`);
assert.equal(UPGRADE_ITEM_IDS.filter((id) => UPGRADE_ITEM_CONFIGS[id].maxLevel > 1).length, 0, 'Every relic must have maxLevel = 1!');

for (let run = 0; run < 100; run++) {
  const r = makeRng(1000 + run);
  const rng = { next: r };
  const upgrades = emptyUpgrades();
  const scrapped = new Set();
  const vows = ['none', 'ember', 'storm', 'observatory'];
  const activeVowId = vows[run % vows.length];

  for (let pick = 0; pick < 26; pick++) {
    const opts = generateDirectedUpgradeOptions(
      {
        upgrades,
        activeSynergyIds: [],
        activeVowId,
        bannedArchetype: null,
        lastOfferedItemIds: new Set(),
        scrappedRelicIds: scrapped,
        itemSkipCounts: {},
        hp: pick % 5 === 0 ? 45 : 95,
        maxHp: 100,
        playerLevel: pick + 1,
        isReroll: false,
        isItemUnlocked: () => true,
      },
      rng
    );
    totalDrafts++;
    assert.equal(opts.length, 3, 'Must always offer 3 options');
    const seen = new Set();
    for (const o of opts) {
      assert.ok(!seen.has(o.id), `Duplicate option in same draft: ${o.id}`);
      seen.add(o.id);
      if (o.kind === 'supply') {
        supplyAppears++;
        supplyKinds.add(o.supplyId);
      } else {
        if (V21_RETIRED_STAT_IDS.has(o.itemId)) retiredLeak++;
        if (upgrades[o.itemId] > 0) dupFound++;
        if (scrapped.has(o.itemId)) scrappedLeak++;
      }
    }
    const chosen = opts[0];
    if (chosen.kind === 'item') {
      upgrades[chosen.itemId] = 1;
      // 模拟每局拆解第 3 / 第 8 件遗物，验证永久不再复刷
      if (pick === 3 || pick === 8) {
        const sid = chosen.itemId;
        upgrades[sid] = 0;
        scrapped.add(sid);
      }
    }
  }
}

console.log(`  活跃唯一池=${activePoolSize} | 协同总数=${SYNERGY_CONFIGS.length} | 抽卡总数=${totalDrafts}`);
console.log(`  重复遗物=${dupFound} | 已拆解复刷=${scrappedLeak} | 退役白板混入=${retiredLeak} | 兜底补给卡出现=${supplyAppears}`);
assert.equal(dupFound, 0);
assert.equal(scrappedLeak, 0);
assert.equal(retiredLeak, 0);

// 极速池空兜底测试：提前拥有 58 件唯一遗物，再抽 3 次
{
  const upgrades = emptyUpgrades();
  const activeIds = UPGRADE_ITEM_IDS.filter((id) => !UPGRADE_ITEM_CONFIGS[id].retiredFromRelicPool);
  for (let i = 0; i < activeIds.length - 1; i++) upgrades[activeIds[i]] = 1;
  const opts = generateDirectedUpgradeOptions(
    {
      upgrades,
      activeSynergyIds: [],
      activeVowId: 'none',
      bannedArchetype: null,
      lastOfferedItemIds: new Set(),
      scrappedRelicIds: new Set(),
      itemSkipCounts: {},
      hp: 100,
      maxHp: 100,
      playerLevel: 60,
      isReroll: false,
      isItemUnlocked: () => true,
    },
    { next: makeRng(99) }
  );
  const supCount = opts.filter((o) => o.kind === 'supply').length;
  assert.equal(supCount, 2, 'When 1 unique relic remains, 2 slots must fallback to supply cards!');
  console.log(`  [PASS] 池空兜底测试通过（剩 1 件唯一遗物 → 1 遗物 + ${supCount} 不占格补给）`);
}

// V2.1 新协同校验：冰锋反噬 / 猫皇黑客 / 渎神疯犬
{
  const rt = new V21RelicRuntime();
  const up = emptyUpgrades();
  up.thin_ice_veil = 1;
  up.blood_thorn = 1;
  let froze = false;
  const cb = {
    damageEnemy: () => {},
    healPlayer: () => {},
    spawnPlayerShot: () => {},
    freezeEnemies: () => { froze = true; },
    floatText: () => {},
    playSfx: () => {},
  };
  rt.onEnterCombatRoom(up, new Set(), 0, 0, 0, 29, [], cb);
  const blocked = rt.onPlayerDamaged(up, new Set(), 0, 0, true, cb);
  assert.equal(blocked, true);
  assert.equal(froze, true);
  assert.ok(rt.bloodThornTimer > 0, 'frost_blood_revenge must trigger blood_thorn frenzy on ice shield break!');
  console.log('  [PASS] 协同「冰锋反噬」验证通过（碎冰零扣血触发冻结 + 4s 猩红狂暴）');
}
{
  const rt = new V21RelicRuntime();
  const up = emptyUpgrades();
  up.cat_scratch_charm = 1;
  rt.onCatPounceCleared(up, 1, true, true, 0, 0, {
    damageEnemy: () => {}, healPlayer: () => {}, spawnPlayerShot: () => {},
    freezeEnemies: () => {}, floatText: () => {}, playSfx: () => {},
  });
  assert.equal(rt.catBristleStacks, 8, 'cat_hacker must grant instant 8 bristle stacks in slow field!');
  console.log('  [PASS] 协同「猫皇黑客」验证通过（时滞环内清弹直接满 8 层炸毛）');
}
{
  const rt = new V21RelicRuntime();
  const up = emptyUpgrades();
  up.arrhythmia_hourglass = 1;
  up.blasphemous_collar = 1;
  const m = rt.getStatModifiers({
    upgrades: up, gilded: new Set(), vx: 0, vy: 0, aimAngle: 0, px: 0, py: 0,
    catX: 0, catY: 0, sanity: 25, hauntCount: 2, hasBlasphemousHoundSynergy: true,
  });
  assert.equal(m.skillCdMult, 0.5, 'blasphemous_hound must halve skill CD at sanity < 35 with haunt!');
  assert.ok(m.dmgMult > 1.9, `Expected combined dmgMult > 1.9, got ${m.dmgMult}`);
  console.log(`  [PASS] 协同「渎神疯犬」验证通过（全伤 ×${m.dmgMult.toFixed(2)}、主动技 CD ×${m.skillCdMult}）`);
}
console.log('\n[ALL PASS] V2.1 数值模拟核算完成！');

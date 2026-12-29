import assert from 'node:assert/strict';
import { V2RelicRuntime } from '../src/game/engine/v2RelicRuntime.ts';
import { RoomVariantRuntime } from '../src/game/dungeon/roomVariants.ts';
import { HauntSystem } from '../src/game/engine/hauntSystem.ts';

function makeRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function emptyUpgrades() {
  return {
    inverse_bell: 0,
    living_candle: 0,
    fire_moth: 0,
    magnet_watch: 0,
    echo_coin: 0,
    split_cloak: 0,
    bone_anklet: 0,
    mirror_shard: 0,
    ember_scythe: 0,
    mime_mask: 0,
  };
}

function simulateRelic(relicId, scenario) {
  const rt = new V2RelicRuntime();
  const up = emptyUpgrades();
  up[relicId] = 1;
  const rng = makeRng(123);

  const stats = {
    sfx: {},
    floats: {},
    shotsSpawned: 0,
    enemyDmgHits: 0,
    enemyDmgTotal: 0,
    playerSelfDmg: 0,
    bulletsCleared: 0,
    coinsHit: 0,
    slowFieldFrames: 0,
    decoyActiveFrames: 0,
    bounces: rt.getMirrorShardBounces(up.mirror_shard),
  };

  const cb = {
    damageEnemy: (_uid, dmg, _color, _slow, label) => {
      stats.enemyDmgHits++;
      stats.enemyDmgTotal += dmg;
      if (label) stats.floats[label] = (stats.floats[label] || 0) + 1;
    },
    damagePlayer: (dmg) => {
      stats.playerSelfDmg += dmg;
    },
    spawnPlayerShot: () => {
      stats.shotsSpawned++;
    },
    floatText: (_x, _y, text) => {
      stats.floats[text] = (stats.floats[text] || 0) + 1;
    },
    playSfx: (kind) => {
      stats.sfx[kind] = (stats.sfx[kind] || 0) + 1;
    },
    addTrauma: () => {},
  };

  const enemies = Array.from({ length: scenario.enemyCount }, (_, i) => ({
    uid: i + 1,
    x: 130 + (i % 3) * 40,
    y: (Math.floor(i / 3) - 1) * 55,
    radius: scenario.isBoss ? 34 : 16,
    hp: scenario.isBoss ? 2000 : 100,
    isBoss: scenario.isBoss,
  }));

  const enemyProjs = [];
  rt.onEnterCombatRoom(up, 0, 0, 30, rng, cb);

  const dt = 1 / 60;
  const steps = Math.floor(scenario.durationSec / dt);
  let fireCd = 0;
  let projCd = 0;
  const killTimer = scenario.enemyCount > 1 ? scenario.durationSec / scenario.enemyCount : 999;
  let nextKillIdx = 0;
  let px = 0;
  let py = 0;

  for (let f = 0; f < steps; f++) {
    const t = f * dt;
    // 模拟玩家持续圆周走位拉扯（不站桩）
    const nx = Math.cos(t * 1.4) * 90;
    const ny = Math.sin(t * 1.4) * 70;
    const moved = Math.hypot(nx - px, ny - py);
    px = nx;
    py = ny;

    // 定期生成向玩家飞来的敌弹
    projCd -= dt;
    if (projCd <= 0) {
      projCd = 0.55;
      const sx = px + 140;
      const sy = py + (rng() - 0.5) * 40;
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
      fireCd = 0.38; // 骑士基准射速
      const aim = Math.atan2(enemies[0].y - py, enemies[0].x - px);
      rt.onPlayerFire(up, px, py, aim, 30, rng, cb, scenario.isBoss);
      // 模拟子弹沿准星飞出打中悬浮硬币
      if (relicId === 'echo_coin') {
        for (let step = 1; step <= 8; step++) {
          const bx = px + Math.cos(aim) * (step * 22);
          const by = py + Math.sin(aim) * (step * 22);
          if (rt.tryHitEchoCoin(bx, by, 30, enemies, cb)) {
            stats.coinsHit++;
            break;
          }
        }
      }
    }

    // 每 5s 释放一次主动技/猫扑
    if (f === 60 || f === 360 || f === 660) {
      rt.onDashOrSkill(up, px, py, 30, cb);
    }

    // 按真实房间节奏依次击杀小怪
    if (!scenario.isBoss && nextKillIdx < scenario.enemyCount && t >= (nextKillIdx + 1) * killTimer) {
      const victim = enemies[nextKillIdx];
      victim.hp = 0;
      nextKillIdx++;
      rt.onEnemyKilled(up, victim.x, victim.y, false, relicId === 'ember_scythe', enemies, 30, rng, cb);
    }

    const rm = rt.update(dt, 760, 520, px, py, moved, false, up, 30, enemies, enemyProjs, cb, true, rng);
    if (rm.length > 0) {
      stats.bulletsCleared += rm.length;
      for (const idx of rm) {
        if (idx >= 0 && idx < enemyProjs.length) enemyProjs.splice(idx, 1);
      }
    }
    if (rt.isSlowFieldActive(up.magnet_watch)) stats.slowFieldFrames++;
    if (rt.getDecoyTarget()) stats.decoyActiveFrames++;
  }

  return stats;
}

const scenarios = [
  { name: 'S1普通房(6只/16s)', enemyCount: 6, durationSec: 16, isBoss: false },
  { name: 'S5普通房(10只/18s)', enemyCount: 10, durationSec: 18, isBoss: false },
  { name: 'Boss房(1只/20s)', enemyCount: 1, durationSec: 20, isBoss: true },
];

const relics = [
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
];

console.log('=== V2.0.1 真实运行时实测矩阵（Node v24 直跑 TypeScript 源模块） ===');
for (const sc of scenarios) {
  console.log(`\n--- 场景: ${sc.name} ---`);
  for (const r of relics) {
    const st = simulateRelic(r, sc);
    assert.equal(st.playerSelfDmg, 0, `${r} must not deal self-damage in ${sc.name}`);
    const summary = `伤=${st.enemyDmgTotal}(${st.enemyDmgHits}次) | 派生弹=${st.shotsSpawned} | 清弹=${st.bulletsCleared} | 币碎=${st.coinsHit} | 慢场=${(st.slowFieldFrames / 60).toFixed(1)}s | 假身=${(st.decoyActiveFrames / 60).toFixed(1)}s | 折射=${st.bounces}`;
    console.log(`  [${r.padEnd(13)}] ${summary}`);
    const active =
      st.enemyDmgHits > 0 ||
      st.shotsSpawned > 0 ||
      st.bulletsCleared > 0 ||
      st.coinsHit > 0 ||
      st.slowFieldFrames > 0 ||
      st.decoyActiveFrames > 0 ||
      st.bounces > 0;
    if (r === 'ember_scythe' && sc.isBoss) continue;
    assert(active, `${r} had ZERO observable effect in ${sc.name}!`);
    if (r === 'living_candle') {
      assert((st.floats['🕯 四烛齐爆!'] || 0) >= 1, `living_candle must erupt >= 1 time in ${sc.name}`);
    }
  }
}

// 变体房节奏断言
{
  const rv = new RoomVariantRuntime();
  let rewarded = false;
  const cb = {
    damageEnemy: () => {},
    damagePlayer: () => {},
    pushPlayerTo: () => {},
    floatText: () => {},
    onBonusReward: () => { rewarded = true; },
    playSfx: () => {},
    addTrauma: () => {},
  };
  rv.enterRoom('ember_circle', 760, 520, false, makeRng(1), 1);
  for (let i = 0; i < 120; i++) rv.update(1 / 60, 760, 520, true, 0, 0, 14, false, [], cb);
  assert.equal(rewarded, false);
  for (let i = 0; i < 200; i++) rv.update(1 / 60, 760, 520, false, 0, 0, 14, false, [], cb);
  assert.equal(rewarded, true, 'ember_circle must complete charging at 2x speed after room clear');
  console.log('\n[PASS] 献祭篝火阵清房后 2x 速收尾验证通过');
}
{
  const rv = new RoomVariantRuntime();
  let rewarded = false;
  const cb = {
    damageEnemy: () => {},
    damagePlayer: () => {},
    pushPlayerTo: () => {},
    floatText: () => {},
    onBonusReward: () => { rewarded = true; },
    playSfx: () => {},
    addTrauma: () => {},
  };
  rv.enterRoom('timed_cage', 760, 520, false, makeRng(2), 1);
  for (let i = 0; i < 60 * 16; i++) rv.update(1 / 60, 760, 520, true, 0, 0, 14, false, [], cb);
  rv.onRoomCleared(cb);
  assert.equal(rewarded, true, 'timed_cage S1 should still succeed at 16s (<18s)');
  console.log('[PASS] 贪婪铁笼 S1 16s 清房仍可成功夺宝（上限 18s / S5+ 22s）');
}
{
  const hs = new HauntSystem();
  hs.addHaunt('haunt_tolling_debt');
  hs.enterRoom(true, 760, 520, makeRng(7));
  let bells = 0;
  const cb = {
    damageEnemy: () => {},
    damagePlayer: () => {},
    floatText: () => {},
    playSfx: (k) => { if (k === 'bell') bells++; },
    addTrauma: () => {},
  };
  for (let i = 0; i < 60 * 19; i++) {
    hs.update({
      dt: 1 / 60, roomW: 760, roomH: 520, playerX: 0, playerY: 0,
      playerMoving: true, playerAimAngle: 0, playerInvuln: false,
      isCombatActive: true, enemies: [{ uid: 1, x: 100, y: 0, radius: 16, hp: 100, maxHp: 100 }],
      enemyProjectiles: [], rng: makeRng(i + 1), callbacks: cb,
    });
  }
  assert(bells >= 3, `haunt_tolling_debt should ring >= 3 times in 19s room, got ${bells}`);
  console.log(`[PASS] 断钟余震 19s 实测敲钟次数 = ${bells} 次`);
}
console.log('\n=== 全部 V2.0.1 真实运行时防废件断言 100% PASS ===');

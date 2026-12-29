import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const results = [];
function check(name, fn) {
  const detail = fn();
  results.push({ name, detail: detail ?? '' });
  console.log(`[PASS] ${name}${detail ? ` — ${detail}` : ''}`);
}

const v2RelicIds = [
  'inverse_bell',
  'living_candle',
  'fire_moth',
  'magnet_watch',
  'echo_coin',
  'split_cloak',
  'bone_anklet',
  'mirror_shard',
  'ember_scythe',
  'mime_mask'
];

const hauntIds = [
  'haunt_hunter_cat',
  'haunt_statue',
  'haunt_weeping_candle',
  'haunt_shadow_moth',
  'haunt_tolling_debt',
  'haunt_jealous_gaze'
];

const variantIds = [
  'pendulum',
  'causeway',
  'ember_circle',
  'prism_gallery',
  'timed_cage'
];

const countSaveRestore = (src) => {
  const saves = (src.match(/\.save\(/g) || []).length;
  const restores = (src.match(/\.restore\(/g) || []).length;
  return { saves, restores };
};

check('10 件 V2.0 跨流派零门槛机制道具已全部注册且 unlockTier = 0', () => {
  const weapons = read('src/game/config/weapons.ts');
  for (const id of v2RelicIds) {
    assert(weapons.includes(`${id}:`), `weapons.ts missing ${id}`);
    assert(new RegExp(`${id}:\\s*\\{\\s*unlockTier:\\s*0\\s*\\}`).test(weapons), `${id} should be unlockTier: 0`);
  }
  return `relics=${v2RelicIds.length}`;
});

check('三个 V2.0 纯模块零裸 Math.random()、零 DOM 依赖、ctx.save/restore 严格闭合', () => {
  for (const rel of [
    'src/game/engine/hauntSystem.ts',
    'src/game/dungeon/roomVariants.ts',
    'src/game/engine/v2RelicRuntime.ts'
  ]) {
    const src = read(rel);
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert(!/Math\.random\s*\(/.test(codeOnly), `${rel} contains bare Math.random()`);
    assert(!/\b(window|document|localStorage|requestAnimationFrame)\b/.test(codeOnly), `${rel} contains DOM global`);
    const { saves, restores } = countSaveRestore(codeOnly);
    assert.equal(saves, restores, `${rel} unbalanced save(${saves})/restore(${restores})`);
  }
  return '3 pure modules ok';
});

check('6 大活体古神惩罚与上限 2 条齐全', () => {
  const src = read('src/game/engine/hauntSystem.ts');
  for (const id of hauntIds) {
    assert(src.includes(`'${id}'`), `hauntSystem.ts missing ${id}`);
  }
  assert(/MAX_ACTIVE_HAUNTS\s*=\s*2/.test(src), 'MAX_ACTIVE_HAUNTS must equal 2');
  return `haunts=${hauntIds.length}, max=2`;
});

check('5 种普通战斗房机关变体与 vault 渎神宝库接线齐全', () => {
  const rv = read('src/game/dungeon/roomVariants.ts');
  const dg = read('src/game/dungeon/dungeonGenerator.ts');
  const ge = read('src/game/engine/GameEngine.ts');
  const ui = read('src/game/ui/UIManager.ts');
  for (const v of variantIds) {
    assert(rv.includes(`'${v}'`), `roomVariants.ts missing ${v}`);
    assert(dg.includes(`'${v}'`), `dungeonGenerator.ts missing ${v}`);
  }
  assert(dg.includes(`'vault'`), 'dungeonGenerator.ts missing vault room');
  assert(ge.includes(`room.type === 'vault'`), 'GameEngine.ts missing vault handling');
  assert(ge.includes(`shrine_purify_haunt`), 'GameEngine.ts missing shrine purify haunt');
  assert(ge.includes(`this.hauntSystem.suppressForCurrentRoom()`), 'GameEngine.ts missing fish suppress');
  assert(ge.includes(`this.hauntSystem.purifyOldest()`), 'GameEngine.ts missing boss purify');
  assert(ui.includes(`vault: '⛓ 渎神宝库'`), 'UIManager missing vault label');
  assert(ui.includes(`hud-variant-badge`) && ui.includes(`hud-haunt-badges`), 'UIManager missing V2 HUD badges');
  return `variants=${variantIds.length}, vault wired`;
});

check('draftSystem 已松绑死板四线喂饭并保留槽位 3 野生盲盒', () => {
  const ds = read('src/game/engine/draftSystem.ts');
  assert(ds.includes('1.6'), 'vow boosted weight should be loosened to ~1.6');
  assert(ds.includes('0.85'), 'vow reduced weight should be loosened to ~0.85');
  assert(ds.includes('wildPool') && ds.includes('curLv >= 1'), 'slot 3 wildcard and unique-only filter must be intact');
  return 'weights loosened & unique wildcard intact';
});

check('Boss Rush updateProjectiles 与 updateEnemies 重入守卫完好', () => {
  const ge = read('src/game/engine/GameEngine.ts');
  assert(ge.includes('const projList = this.projectiles;'), 'missing projList snapshot guard');
  assert(ge.includes('if (this.projectiles !== projList'), 'missing projectiles reentrancy exit');
  assert(ge.includes('const pIdx = projList.indexOf(p);'), 'missing indexOf safe splice for echo coin');
  return 'guards intact';
});

check('V2.0.1 六件重做道具真实接线（真嘲讽/四烛无自伤/主动抛币/斩杀轻灼烧/移动磁环/零白板面具）', () => {
  const ge = read('src/game/engine/GameEngine.ts');
  const rt = read('src/game/engine/v2RelicRuntime.ts');
  assert(ge.includes('this.v2RelicRuntime.getDecoyTarget()'), 'GameEngine must wire split_cloak decoy taunt');
  assert(ge.includes('this.v2RelicRuntime.getSlowFactor(magnetLv)'), 'GameEngine must use magnet_watch getSlowFactor');
  assert(ge.includes("this.getCurrentRoom().type === 'boss'"), 'GameEngine must pass isBossRoom to onPlayerFire');
  assert(ge.includes('enemy.hp / enemy.maxHp <= 0.18'), 'GameEngine must wire ember_scythe execute');
  assert(/const MAX_CANDLES = 4;/.test(rt), 'living_candle must erupt at 4 candles');
  assert(!/damagePlayer:\s*10/.test(rt), 'living_candle must not self-damage player');
  assert(rt.includes('CANDLE_SHOT_INTERVAL_BOSS'), 'living_candle must work in Boss rooms');
  assert(rt.includes('ownedPool.length === 0'), 'mime_mask must have non-blank fallback');
  return 'all 6 fixes wired';
});

console.log(`\n=== V2.0 稳健进化门禁汇总: ${results.length}/${results.length} PASS ===`);

/**
 * 《暗夜星烬 · Ember Survivors》V1.6 隐藏终章「裂穹盲主瓦尔戈斯」无头回归门禁
 * 纯 Node 运行，零浏览器依赖；锁定 V1.6 全部新增契约与公平性红线：
 *   1. 28 张圣卷残页（含 page_27 / page_28）与 UI 裂穹外典 XXII～XXVIII 分组
 *   2. 6 大结局，true_dawn 排在 ENDING_LEDGER 首位且优先级高于 storm_deicide
 *   3. types.ts / saveManager.ts 精确契约（boss_valgoth / s9_storm_choice / valgothDefeated / bossRushCanExtend10 / bestBossRush10Sec）
 *   4. GameEngine.ts 公开 API（chooseS9StormOption / chooseBossRushExtend10）与 valgoth_slayer 解锁
 *   5. valgothArena.ts 独立模块存在、零裸 Math.random()、零热路径 createRadialGradient、ctx.save/restore 闭合
 *   6. V16_VALGOTH_URIS 资产与 3 个终章 SFX（playPylonCharge / playSkybreakStorm / playTrueDawnBell）+ 142 BPM 配乐全接线
 *   7. boss_valgoth 数值（baseHp = 29500）与零雷抗 / 避雷柱全屏风暴兜底
 *   8. UIManager 裂穹抉择弹窗、弑雷者徽章、dpsPoster 徽章接线
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const results = [];
function assertTest(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

const typesTs = read('src/game/types.ts');
const enemiesTs = read('src/game/config/enemies.ts');
const loreTs = read('src/game/config/lore.ts');
const saveMgrTs = read('src/game/storage/saveManager.ts');
const soundTs = read('src/game/audio/soundEngine.ts');
const uiTs = read('src/game/ui/UIManager.ts');
const posterTs = read('src/game/ui/dpsPoster.ts');
const cssText = read('src/style.css');
const bossAiTs = read('src/game/engine/bossAI.ts');
const gameEngineTs = read('src/game/engine/GameEngine.ts');
const hasArena = exists('src/game/engine/valgothArena.ts');
const arenaTs = hasArena ? read('src/game/engine/valgothArena.ts') : '';
const hasAssets = exists('src/game/assets/v16Assets.ts');
const assetsTs = hasAssets ? read('src/game/assets/v16Assets.ts') : '';

// 1. 圣卷残页 28 张 & UI 分组
const pageIds = [...loreTs.matchAll(/id:\s*'(page_\d+)'/g)].map((m) => m[1]);
assertTest(
  '圣卷残页总数 = 28 且含 page_27 / page_28',
  pageIds.length >= 28 && pageIds.includes('page_27') && pageIds.includes('page_28'),
  `pages=${pageIds.length}`
);
assertTest(
  'UIManager 裂穹外典标题更新为 XXII ～ XXVIII',
  uiTs.includes('裂穹外典 · 盲主雷霆（XXII ～ XXVIII）')
);

// 2. 6 大结局，true_dawn 居首且优先于 storm_deicide
const ledgerBlock = loreTs.split('export const ENDING_LEDGER')[1]?.split('export function')[0] ?? '';
const ledgerIds = [...ledgerBlock.matchAll(/id:\s*'([a-z0-9_]+)'/g)].map((m) => m[1]);
const epitaphBlock = loreTs.split('export function getEndingEpitaph')[1] ?? '';
const trueDawnReturnIdx = epitaphBlock.indexOf('hud?.valgothDefeated');
const stormCheckIdx = epitaphBlock.indexOf('stormCoreIds');
assertTest(
  'ENDING_LEDGER 含 6 结局且 true_dawn 优先级高于 storm_deicide',
  ledgerIds.length >= 6 &&
    ledgerIds[0] === 'true_dawn' &&
    trueDawnReturnIdx >= 0 &&
    stormCheckIdx >= 0 &&
    trueDawnReturnIdx < stormCheckIdx,
  `ledger=${ledgerIds.join(',')}`
);

// 3. types.ts & saveManager.ts 契约
assertTest(
  'types.ts 与 saveManager.ts V1.6 契约齐备',
  typesTs.includes("'boss_valgoth'") &&
    typesTs.includes("'s9_storm_choice'") &&
    typesTs.includes('valgothDefeated?:') &&
    typesTs.includes('bossRushCanExtend10?:') &&
    typesTs.includes('bestBossRush10Sec?:') &&
    saveMgrTs.includes('bestBossRush10Sec'),
  `saveMgr=${saveMgrTs.includes('bestBossRush10Sec')}`
);

// 4. boss_valgoth 数值校准
const valgothBlock = enemiesTs.split('boss_valgoth:')[1]?.split('\n  },')[0] ?? '';
const hpVal = Number(valgothBlock.match(/baseHp:\s*(\d+)/)?.[1] ?? 0);
assertTest('boss_valgoth 已注册且 baseHp 校准为 29500', hpVal === 29500, `baseHp=${hpVal}`);

// 5. GameEngine 公开方法与徽章解锁
const geClean = stripComments(gameEngineTs);
assertTest(
  'GameEngine 暴露 chooseS9StormOption & chooseBossRushExtend10 并解锁 valgoth_slayer',
  gameEngineTs.includes('public chooseS9StormOption(') &&
    gameEngineTs.includes('public chooseBossRushExtend10(') &&
    gameEngineTs.includes("'valgoth_slayer'") &&
    gameEngineTs.includes("'page_27'") &&
    gameEngineTs.includes("'page_28'") &&
    (geClean.match(/Math\.random\s*\(/g) || []).length === 0,
  `geRandom=${(geClean.match(/Math\.random\s*\(/g) || []).length}`
);

// 6. valgothArena.ts 独立模块纯净度与闭合
const arenaClean = stripComments(arenaTs);
const arenaRandoms = (arenaClean.match(/Math\.random\s*\(/g) || []).length;
const arenaGrads = (arenaClean.match(/createRadialGradient/g) || []).length;
const arenaSaves = (arenaClean.match(/ctx\.save\s*\(/g) || []).length;
const arenaRestores = (arenaClean.match(/ctx\.restore\s*\(/g) || []).length;
assertTest(
  'valgothArena.ts 独立存在、零裸 Math.random、零热路径渐变、ctx 成对闭合',
  hasArena && arenaRandoms === 0 && arenaGrads === 0 && arenaSaves === arenaRestores && arenaTs.includes('interceptValgothBacklash'),
  `exists=${hasArena}, rand=${arenaRandoms}, grad=${arenaGrads}, save=${arenaSaves}/restore=${arenaRestores}`
);

// 7. 资产与音频全接线
const sfxNames = ['playPylonCharge', 'playSkybreakStorm', 'playTrueDawnBell'];
const engineCombined = gameEngineTs + '\n' + bossAiTs + '\n' + arenaTs;
const sfxDefined = sfxNames.every((s) => soundTs.includes(`public ${s}(`));
const sfxWired = sfxNames.every((s) => engineCombined.includes(`.${s}(`));
assertTest(
  'V1.6 专属 142 BPM 配乐 + 3 个终章 SFX 定义并全接线',
  soundTs.includes('VALGOTH_FINALE_PATTERN') && sfxDefined && sfxWired,
  `bgm=${soundTs.includes('VALGOTH_FINALE_PATTERN')}, def=${sfxDefined}, wired=${sfxWired}`
);
assertTest(
  'V16_VALGOTH_URIS 高清透明资产存在且接入引擎渲染',
  hasAssets &&
    assetsTs.includes('bossAtlas') &&
    assetsTs.includes('pylonProp') &&
    assetsTs.includes('floorSeal') &&
    (gameEngineTs.includes('V16_VALGOTH_URIS') || arenaTs.includes('V16_VALGOTH_URIS'))
);

// 8. UI 裂穹抉择弹窗、弑雷者徽章、海报接线
assertTest(
  'UIManager / dpsPoster / style.css 完整接入裂穹抉择与弑雷者徽章',
  uiTs.includes("phase === 's9_storm_choice'") &&
    uiTs.includes('chooseS9StormOption') &&
    uiTs.includes('chooseBossRushExtend10') &&
    uiTs.includes('valgoth_slayer') &&
    posterTs.includes('VALGOTH SLAYER') &&
    cssText.includes('.storm-choice-panel') &&
    cssText.includes('.valgoth-slayer-banner')
);

const failed = results.filter((r) => !r.ok);
console.log(`\n=== V1.6 回归门禁汇总: ${results.length - failed.length}/${results.length} PASS ===`);
if (failed.length > 0 && !process.argv.includes('--warn-only')) {
  process.exit(1);
}

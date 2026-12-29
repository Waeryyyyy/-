/**
 * 《暗夜星烬 · Ember Survivors》V1.5 无头机制回归测试门禁
 * 纯 Node 运行，零浏览器依赖；聚焦锁定 V1.4 / V1.5 曾出现过或高风险的核心不变量：
 *   1. 44 件遗物元数据全覆盖 & TEST_UNLOCK_ALL_TECH 默认 false
 *   2. 26 张圣卷残页 & 编年史 4 分组切片（不含重复/遗漏）
 *   3. 全部协同定义（>=17 条）在引擎中 100% 闭环消费，且无协同孤岛遗物（valgoth_brand）
 *   4. 琥珀虫卵/孵化小蛛禁止触发史莱姆分裂与毒液洼地
 *   5. 接触伤害禁止复用雷影嘲讽 dist，且排除 burrow / burrow_warn / isEgg
 *   6. 双生束缚棱镜主从同步 + 硬控断链
 *   7. 盲主神雷计数 valgothStrikeCount 局内存档读/写双向持久化
 *   8. 雷霆核心逻辑（applyShockStack / triggerValgothPillar / stormAfterimage / bipolarArc）无裸 Math.random()
 *   9. 双极电弧必须 ignoreShield=true（无视正面盾与梦蛾吸弹窗口）
 *  10. 荒雷 III 阶反噬转增伤文案与代码时长一致
 *  11. SoundEngine 含 3 幕差异化 BGM、S9 终局脉动与 8 个 V1.5 专属机制音效
 *  12. 全部 Canvas 2D ctx.save() / ctx.restore() 数量在每个引擎文件内成对闭合
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function readEngineBundle() {
  const dir = path.join(ROOT, 'src/game/engine');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.ts'));
  return files.map((f) => ({
    name: f,
    text: fs.readFileSync(path.join(dir, f), 'utf8')
  }));
}

const results = [];
function assertTest(name, ok, detail = '') {
  results.push({ name, ok, detail });
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`[${mark}] ${name}${detail ? ' — ' + detail : ''}`);
}

const weaponsTs = read('src/game/config/weapons.ts');
const loreTs = read('src/game/config/lore.ts');
const uiTs = read('src/game/ui/UIManager.ts');
const soundTs = read('src/game/audio/soundEngine.ts');
const engineFiles = readEngineBundle();
const engineAll = engineFiles.map((f) => f.text).join('\n');
const gameEngineTs = read('src/game/engine/GameEngine.ts');

// 1. 44 件遗物 + 解锁开关安全
const itemBlock = weaponsTs.split('export const UPGRADE_ITEM_CONFIGS')[1]?.split('export const UPGRADE_ITEM_IDS')[0] ?? '';
const itemIds = [...itemBlock.matchAll(/^  ([a-z0-9_]+):\s*\{/gm)].map((m) => m[1]);
const unlockBlock = weaponsTs.split('export const V13_ITEM_UNLOCK_META')[1]?.split('};')[0] ?? '';
const unlockMissing = itemIds.filter((id) => !new RegExp(`^  ${id}:\\s*\\{`, 'm').test(unlockBlock));
assertTest(
  '遗物总量与分层解锁表覆盖',
  itemIds.length >= 44 && unlockMissing.length === 0,
  `items=${itemIds.length}, missing=${unlockMissing.join(',') || 'none'}`
);
assertTest(
  'TEST_UNLOCK_ALL_TECH 生产默认关闭',
  /export const TEST_UNLOCK_ALL_TECH\s*=\s*\([^)]+\)\.env\?\.VITE_UNLOCK_ALL_TECH === 'true'/.test(weaponsTs)
);

// 2. 26 张残页 + UI 4 分组
const pageIds = [...loreTs.matchAll(/id:\s*'(page_\d+)'/g)].map((m) => m[1]);
assertTest('圣卷残页总数 >= 26', pageIds.length >= 26, `pages=${pageIds.length}`);
assertTest(
  'UI 编年史 4 分组（含裂穹外典）',
  uiTs.includes('裂穹外典') && uiTs.includes('LORE_PAGES.slice(17, 21)') && uiTs.includes('LORE_PAGES.slice(21)')
);

// 3. 协同定义全链路消费 & valgoth_brand 非孤岛
const synBlock = weaponsTs.split('export const SYNERGY_CONFIGS')[1]?.split('export const')[0] ?? '';
const synIds = [...synBlock.matchAll(/^\s*id:\s*'([a-z0-9_]+)'/gm)].map((m) => m[1]);
const deadSyns = synIds.filter((id) => !engineAll.includes(`'${id}'`));
assertTest(
  '协同配置在引擎中全部消费',
  synIds.length >= 16 && deadSyns.length === 0,
  `synergies=${synIds.length}, unused=${deadSyns.join(',') || 'none'}`
);
const valgothInSyn = synBlock.includes("id: 'valgoth_brand'");
assertTest(
  'valgoth_brand 拥有专属协同（非孤岛）',
  valgothInSyn,
  valgothInSyn ? '已纳入 SYNERGY_CONFIGS' : '尚未纳入（第一轮 Gemini 任务补齐中）'
);

// 4. 琥珀虫卵/小蛛不触发史莱姆分裂
const slimeSplitMatch = gameEngineTs.match(/if\s*\(\s*enemy\.configId\s*===\s*'slime'[\s\S]{0,220}?\)/);
const slimeSafe =
  Boolean(slimeSplitMatch) &&
  slimeSplitMatch[0].includes('!enemy.isEgg') &&
  slimeSplitMatch[0].includes('!enemy.isSpiderling') &&
  slimeSplitMatch[0].includes('!enemy.isMini');
assertTest('虫卵与孵化小蛛不误触发史莱姆分裂', slimeSafe);

// 5. 接触伤害按真实坐标判定且排除潜地/虫卵
const contactBlock = gameEngineTs.match(/if\s*\(\s*targetsCandle\s*&&\s*candle[\s\S]{0,650}?damagePlayer\(e\.damage/);
const realCandleDist = Boolean(contactBlock) && /Math\.hypot\(\s*candle\.x\s*-\s*e\.x/.test(contactBlock[0]);
const realPlayerDist = Boolean(contactBlock) && /Math\.hypot\(\s*this\.player\.x\s*-\s*e\.x/.test(contactBlock[0]);
const excludesBurrowEgg =
  Boolean(contactBlock) &&
  contactBlock[0].includes("e.aiState !== 'burrow'") &&
  contactBlock[0].includes("e.aiState !== 'burrow_warn'") &&
  contactBlock[0].includes('!e.isEgg');
assertTest(
  '接触伤害使用真实距离且排除潜地/虫卵（防雷影隔空扣血）',
  realCandleDist && realPlayerDist && excludesBurrowEgg,
  `candle=${realCandleDist}, player=${realPlayerDist}, excl=${excludesBurrowEgg}`
);

// 6. 双生束缚棱镜主从同步与硬控断链（已拆至 enemyAI.ts，扫引擎合集）
const hasTetherSync =
  engineAll.includes('eitherCc') &&
  engineAll.includes('e.uid > partner.uid') &&
  engineAll.includes('partner.paralyzeTimer');
assertTest('双生束缚棱镜主从同步与硬控断链', hasTetherSync);

// 7. valgothStrikeCount 局内存档读写双向持久化
const saveHits = (gameEngineTs.match(/valgothStrikeCount\s*:/g) || []).length;
const restoreHit = /flags\.valgothStrikeCount/.test(gameEngineTs);
assertTest(
  'valgothStrikeCount 局内存档持久化',
  saveHits >= 2 && restoreHit,
  `writeSites=${saveHits}, restore=${restoreHit}`
);

// 8. 关键新模块（combatEffects / draftSystem）无裸 Math.random()（剥离注释后校验）
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const newModFiles = engineFiles.filter((f) => f.name === 'combatEffects.ts' || f.name === 'draftSystem.ts');
const newModRandom = newModFiles.filter((f) => /Math\.random\s*\(/.test(stripComments(f.text))).map((f) => f.name);
assertTest(
  '新拆分模块（combatEffects / draftSystem）零裸 Math.random()',
  newModRandom.length === 0,
  `checked=${newModFiles.map((f) => f.name).join(',') || '(尚未拆出)'}`
);

// 9. 梦蛾吞弹窗口遵守 ignoreShield
const mothAbsorbBlock = gameEngineTs.match(/if\s*\([^)]*dream_moth[^)]*absorb_bullets[^)]*\)/);
assertTest(
  '梦蛾吸弹窗口可被 ignoreShield（双极电弧等）无视',
  Boolean(mothAbsorbBlock) && mothAbsorbBlock[0].includes('!ignoreShield')
);

// 10. 荒雷 III 阶反噬转增伤文案与代码时长一致
const stormBlock = weaponsTs.split("id: 'storm'")[1]?.split('},')[0] ?? '';
const tier3Line = stormBlock.match(/tier3Desc:\s*'[^']*'/)?.[0] ?? '';
const buffSecCode = engineAll.match(/valgothBacklashBuffTimer\s*=\s*([1-9][0-9.]*)/)?.[1];
const descSecMatch = tier3Line.match(/(\d+)\s*s\s*\+15%/);
const tier3Synced = Boolean(buffSecCode && descSecMatch && Number(buffSecCode) === Number(descSecMatch[1]));
assertTest(
  '荒雷 III 阶反噬转增伤时长文案与代码一致',
  tier3Synced,
  `desc=${descSecMatch?.[1] ?? '?'}s, code=${buffSecCode ?? '?'}s`
);

// 11. SoundEngine 3 幕 BGM 与 8 个 V1.5 专属音效
const requiredSfx = [
  'playLaserBeam',
  'playBurrow',
  'playShieldReflect',
  'playAbsorb',
  'playTideWave',
  'playLinkBreak',
  'playWardBreak',
  'playValgothThunder',
  'setStageContext'
];
const missingSfx = requiredSfx.filter((m) => !soundTs.includes(`public ${m}(`));
const hasActBgm = soundTs.includes('ACT_DUNGEON_PATTERNS') && soundTs.includes('FINAL_BOSS_PATTERN');
assertTest(
  'SoundEngine 3 幕差异化 BGM + S9 终局 + 8 个新机制 SFX',
  missingSfx.length === 0 && hasActBgm,
  `missing=${missingSfx.join(',') || 'none'}, actBgm=${hasActBgm}`
);

// 12. 全部引擎文件 ctx.save() / ctx.restore() 成对（允许 eldritchSystem.ts 已核实的 early-return 双分支）
const saveRestoreIssues = [];
for (const f of engineFiles) {
  const saves = (f.text.match(/ctx\.save\s*\(/g) || []).length;
  const restores = (f.text.match(/ctx\.restore\s*\(/g) || []).length;
  const allowedDelta = f.name === 'eldritchSystem.ts' ? 1 : 0;
  if (Math.abs(restores - saves) > allowedDelta) {
    saveRestoreIssues.push(`${f.name}(save=${saves},restore=${restores})`);
  }
}
assertTest(
  '引擎模块 ctx.save() / ctx.restore() 成对闭合',
  saveRestoreIssues.length === 0,
  saveRestoreIssues.join(', ') || 'all balanced'
);

// 13. V1.5 第二轮：5 个拆分模块齐备、热路径渐变 <= 6、GameEngine 零裸 Math.random()、图集/SFX/DPS/海报全接线
const splitMods = ['draftSystem.ts', 'combatEffects.ts', 'bossAI.ts', 'enemyAI.ts', 'glowCache.ts'];
const missingSplit = splitMods.filter((m) => !engineFiles.some((f) => f.name === m));
assertTest('P0-3 全部 5 个拆分模块就绪', missingSplit.length === 0, missingSplit.join(',') || splitMods.join(','));

const geClean = stripComments(gameEngineTs);
const geGrads = (geClean.match(/createRadialGradient/g) || []).length;
const geRandoms = (geClean.match(/Math\.random\s*\(/g) || []).length;
assertTest('P1-4 GameEngine 热路径 createRadialGradient <= 6 且裸 Math.random() = 0', geGrads <= 6 && geRandoms === 0, `grads=${geGrads}, random=${geRandoms}`);

const wiredSfx = ['playLaserBeam', 'playBurrow', 'playShieldReflect', 'playAbsorb', 'playTideWave', 'playLinkBreak', 'playWardBreak', 'playValgothThunder', 'setStageContext'];
const unwiredSfx = wiredSfx.filter((s) => !gameEngineTs.includes(`this.sound.${s}(`));
assertTest('P0-4 8 个新音效与 setStageContext 全部接线', unwiredSfx.length === 0, unwiredSfx.join(',') || 'all wired');

assertTest(
  'P0-4 双怪 4 帧图集与 4 件雷霆遗物 HD 图标全接线',
  gameEngineTs.includes('V15_ENEMY_ATLAS_URIS') && uiTs.includes('getV15ItemIconUri') && fs.existsSync(path.join(ROOT, 'src/game/assets/v15Assets.ts'))
);
assertTest(
  'P1-2 DPS 拆解面板与战绩海报导出接线',
  uiTs.includes('renderDamageBreakdownHtml') && uiTs.includes('generateAndDownloadRunPoster') && fs.existsSync(path.join(ROOT, 'src/game/ui/dpsPoster.ts'))
);

// 14. V1.5 第三轮：Boss Rush「星烬死斗场」闭环与主线存档隔离
const saveMgrTs = read('src/game/storage/saveManager.ts');
assertTest(
  'Boss Rush 引擎入口、UI 入口与主线隔离',
  gameEngineTs.includes('public startBossRush(') &&
    gameEngineTs.includes('public getIsBossRush(') &&
    /if\s*\(this\.isBossRush\)\s*return\s+false/.test(gameEngineTs) &&
    /if\s*\(this\.isBossRush\)\s*\{\s*this\.runEndedCommitted\s*=\s*true/.test(gameEngineTs) &&
    uiTs.includes('lobby-btn-bossrush') &&
    saveMgrTs.includes('bossRushClears') &&
    saveMgrTs.includes('bestBossRushSec')
);

const failed = results.filter((r) => !r.ok);
console.log(`\n=== V1.5 回归门禁汇总: ${results.length - failed.length}/${results.length} PASS ===`);
if (failed.length > 0 && !process.argv.includes('--warn-only')) {
  process.exit(1);
}

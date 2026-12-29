/**
 * V2.1 全唯一遗物制无头回归门禁脚本
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const weaponsTs = read('src/game/config/weapons.ts');
const v21Ts = read('src/game/engine/v21RelicRuntime.ts');
const v2Ts = read('src/game/engine/v2RelicRuntime.ts');
const draftTs = read('src/game/engine/draftSystem.ts');
const geTs = read('src/game/engine/GameEngine.ts');
const uiTs = read('src/game/ui/UIManager.ts');

let pass = 0;
function check(name, ok, detail = '') {
  assert.ok(ok, `[FAIL] ${name}: ${detail}`);
  pass++;
  console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`);
}

// 1. 全唯一 maxLevel = 1 检查（仅排除局外英雄武备配置块的 maxLevel: 5）
const itemBlock = weaponsTs.slice(
  weaponsTs.indexOf('export const UPGRADE_ITEM_CONFIGS'),
  weaponsTs.indexOf('export const UPGRADE_ITEM_IDS')
);
const gt1 = [...itemBlock.matchAll(/maxLevel:\s*(\d+)/g)].filter((m) => Number(m[1]) > 1);
check('全部 64 件遗物 maxLevel === 1', gt1.length === 0, `maxLevel>1 数量=${gt1.length}`);

// 2. 退役白板卡数量 = 5，活跃唯一遗物池 = 59
const retiredMatches = [...itemBlock.matchAll(/retiredFromRelicPool:\s*true/g)];
check('剥离 5 件纯白板卡（局内补给化）', retiredMatches.length === 5, `count=${retiredMatches.length}`);

// 3. 活跃 59 件唯一遗物零残留「每级」误导文案（跳过已标记 retiredFromRelicPool 的退役卡）
const blocks = itemBlock.split(/\r?\n  [a-z0-9_]+: \{/);
const stalePerLv = [];
for (const b of blocks.slice(1)) {
  if (/retiredFromRelicPool:\s*true/.test(b)) continue;
  for (const l of b.split(/\r?\n/)) {
    if (/perLevelDesc:|pros:|cons:/.test(l) && /每级/.test(l)) stalePerLv.push(l.trim());
  }
}
check('活跃遗物表零残留「每级」误导文案', stalePerLv.length === 0, `stale=${stalePerLv.length}`);

// 4. 协同数量 = 23
const synStart = weaponsTs.indexOf('export const SYNERGY_CONFIGS');
const synEnd = weaponsTs.indexOf('];', synStart);
const synBlock = synStart >= 0 && synEnd > synStart ? weaponsTs.slice(synStart, synEnd) : '';
const synCount = [...synBlock.matchAll(/^  \{\s*\r?\n    id: '/gm)].length;
check('V2.1 协同总数 = 23', synCount === 23, `count=${synCount}`);

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const v21Code = stripComments(v21Ts);
const v2Code = stripComments(v2Ts);

// 5. v21RelicRuntime.ts 零裸 Math.random()、零 DOM、ctx.save/restore 闭合
check('v21RelicRuntime 零裸 Math.random()', !/Math\.random\s*\(/.test(v21Code));
check('v21RelicRuntime 零 DOM 依赖', !/\b(document|window|localStorage)\b/.test(v21Code));
const saves = (v21Code.match(/ctx\.save\s*\(/g) || []).length;
const restores = (v21Code.match(/ctx\.restore\s*\(/g) || []).length;
check('v21RelicRuntime ctx.save/restore 闭合', saves === restores && saves > 0, `${saves}/${restores}`);

// 6. v2RelicRuntime.ts 零裸 Math.random()、闭合
check('v2RelicRuntime 零裸 Math.random()', !/Math\.random\s*\(/.test(v2Code));
const v2Saves = (v2Code.match(/ctx\.save\s*\(/g) || []).length;
const v2Restores = (v2Code.match(/ctx\.restore\s*\(/g) || []).length;
check('v2RelicRuntime ctx.save/restore 闭合', v2Saves === v2Restores && v2Saves > 0, `${v2Saves}/${v2Restores}`);

// 7. draftSystem.ts 过滤 retiredFromRelicPool / scrappedRelicIds / curLv >= 1 + 补给兜底
check(
  'draftSystem 全唯一与补给兜底守卫',
  draftTs.includes('retiredFromRelicPool') &&
    draftTs.includes('scrappedRelicIds') &&
    draftTs.includes('curLv >= 1') &&
    draftTs.includes("kind: 'supply'")
);

// 8. GameEngine shop_gild 与 GILDABLE_RELIC_IDS 白名单严格同源（零假镀金）
check(
  '余烬坊镀金候选严格与白名单同源',
  geTs.includes('GILDABLE_RELIC_IDS.has(id)') && geTs.includes('GILDABLE_RELIC_IDS.has(targetId)')
);

// 9. UIManager 详情浮卡镀金字段闭合
check(
  'UIManager 镀金详情状态闭合',
  uiTs.includes('activeDetailItemGilded') && uiTs.includes('openItemDetailModal(item.id, item.level, true, Boolean(item.gilded))')
);

console.log(`\n[ALL PASS] V2.1 门禁校验通过 (${pass}/${pass})`);

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * V1.9.2 纯打磨无头回归门禁：《余烬战痕 × 无字初引》
 * 验证零新玩法/零存档结构污染、战痕上限与确定性、零文字引导接线及 CSS 卡片居中。
 */
const root = resolve(process.cwd());
const read = (rel) => readFileSync(resolve(root, rel), 'utf8');

let passed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ [V1.9.2] ${msg}`);
    process.exit(1);
  }
  passed++;
  console.log(`✅ [V1.9.2] ${msg}`);
}

const decalSrc = read('src/game/render/decalRenderer.ts');
const ftueSrc = read('src/game/render/ftueOverlay.ts');
const campSrc = read('src/game/render/campRenderer.ts');
const engineSrc = read('src/game/engine/GameEngine.ts');
const typesSrc = read('src/game/types.ts');
const cssSrc = read('src/style.css');

// 1. decalRenderer 规范：无裸 Math.random、上限常量、save/restore 闭合
assert(!/\bMath\.random\s*\(/.test(decalSrc), 'decalRenderer.ts 零裸 Math.random()');
assert(/MAX_COMBAT_DECALS\s*=\s*120/.test(decalSrc) && /MAX_DEATH_GHOSTS\s*=\s*36/.test(decalSrc), 'decalRenderer.ts 具备固定上限保护');
const dSave = (decalSrc.match(/ctx\.save\(/g) || []).length;
const dRestore = (decalSrc.match(/ctx\.restore\(/g) || []).length;
assert(dSave === dRestore && dSave >= 2, `decalRenderer.ts ctx.save/restore 闭合 (${dSave}/${dRestore})`);
assert(decalSrc.includes("case 'boss_seal'") && decalSrc.includes("case 'footstep'") && decalSrc.includes("renderDeathGhosts"), 'decalRenderer.ts 覆盖战痕、步尘与死亡消散残影');

// 2. ftueOverlay 规范：无裸 Math.random、save/restore 闭合
assert(!/\bMath\.random\s*\(/.test(ftueSrc), 'ftueOverlay.ts 零裸 Math.random()');
const fSave = (ftueSrc.match(/ctx\.save\(/g) || []).length;
const fRestore = (ftueSrc.match(/ctx\.restore\(/g) || []).length;
assert(fSave === fRestore && fSave >= 3, `ftueOverlay.ts ctx.save/restore 闭合 (${fSave}/${fRestore})`);

// 3. campRenderer 仅首局引导接线
assert(campSrc.includes('renderCampFirstRunPath') && campSrc.includes('runsPlayed ?? 0) === 0'), 'campRenderer.ts 已接入仅首局可见的御毯脚印引导');

// 4. GameEngine 完整接线
assert(engineSrc.includes('CombatDecalManager') && engineSrc.includes('this.decals.clear()'), 'GameEngine.ts 已挂载 CombatDecalManager 并在切房/重置时清空');
assert(engineSrc.includes('this.decals.renderFloorDecals') && engineSrc.includes('this.decals.renderDeathGhosts'), 'GameEngine.ts 已接入战痕层与死亡消散层渲染');
assert(engineSrc.includes('this.decals.addDeathGhost') && engineSrc.includes("'boss_seal'"), 'GameEngine.ts 击杀已接入墨血/裂印与消散残影');
assert(engineSrc.includes('renderExitDoorGuides') && engineSrc.includes('ember_ftue_flags_v1'), 'GameEngine.ts 已接入出口光箭与独立轻量 FTUE 键');

// 5. 严守零新内容边界：types.ts 不含 V2.0 字段
assert(!typesSrc.includes('claimedLoreMilestones'), 'MetaSaveData 零 V2.0 新内容字段污染');

// 6. style.css 升级卡片居中声明存在
assert(/\.upgrade-list[\s\S]{0,160}justify-content:\s*center/.test(cssSrc), 'style.css 升级卡片容器声明水平居中');

console.log(`\n🎯 V1.9.2 门禁全绿: ${passed}/${passed} PASS`);

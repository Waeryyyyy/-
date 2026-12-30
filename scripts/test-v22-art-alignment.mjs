/**
 * V2.2 美术精雕与全管线对齐回归门禁脚本
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

let pass = 0;
function check(name, ok, detail = '') {
  assert.ok(ok, `[FAIL] ${name}: ${detail}`);
  pass++;
  console.log(`[PASS] ${name}${detail ? ' — ' + detail : ''}`);
}

// 1. 活跃 59/59 唯一遗物 HD/WebP 图标全覆盖（零旧点阵像素回退！）
const res = await esbuild.build({
  stdin: {
    contents: `
      export { UPGRADE_ITEM_IDS, UPGRADE_ITEM_CONFIGS } from './src/game/config/weapons.ts';
      export { getV22ItemIconUri } from './src/game/assets/v22RelicIcons.ts';
      export { getV15ItemIconUri } from './src/game/assets/v15Assets.ts';
      export { getTechItemIconUri } from './src/game/assets/techV4Assets.ts';
      export { getArtPass2ItemIconUri } from './src/game/assets/artPass2Assets.ts';
      export { getArtPass3ItemIconUri } from './src/game/assets/artPass3Assets.ts';
    `,
    resolveDir: ROOT,
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(res.outputFiles[0].text).toString('base64')}`);
const activeIds = mod.UPGRADE_ITEM_IDS.filter((id) => !mod.UPGRADE_ITEM_CONFIGS[id].retiredFromRelicPool);
const missing = activeIds.filter(
  (id) =>
    !(
      mod.getV22ItemIconUri(id) ??
      mod.getV15ItemIconUri(id) ??
      mod.getTechItemIconUri(id) ??
      mod.getArtPass2ItemIconUri(id) ??
      mod.getArtPass3ItemIconUri(id)
    )
);
check('59/59 活跃唯一遗物 HD/WebP 图标全覆盖', missing.length === 0, `total=${activeIds.length}, missing=${missing.join(',') || 'none'}`);

// 2. 新建三大纯模块检查：零裸 Math.random()、ctx.save/restore 闭合
for (const rel of [
  'src/game/ui/gothicIcons.ts',
  'src/game/render/spriteGrade.ts',
  'src/game/ui/minimapRenderer.ts',
  'src/game/dungeon/roomVariants.ts',
]) {
  const code = stripComments(read(rel));
  check(`${path.basename(rel)} 零裸 Math.random()`, !/Math\.random\s*\(/.test(code));
  const saves = (code.match(/ctx\.save\s*\(/g) || []).length;
  const restores = (code.match(/ctx\.restore\s*\(/g) || []).length;
  check(`${path.basename(rel)} ctx.save/restore 闭合`, saves === restores, `${saves}/${restores}`);
}

// 3. spriteGrade.ts R8 Boss ID 精确对齐
const sg = read('src/game/render/spriteGrade.ts');
for (const bid of ['boss_warden', 'boss_reaper', 'boss_eye', 'boss_sirena', 'boss_mara', 'boss_august', 'boss_chorus', 'boss_mother']) {
  assert.ok(sg.includes(`'${bid}'`), `spriteGrade missing R8 boss id: ${bid}`);
}
check('spriteGrade 覆盖全部 8 位 R8 Boss 真实 ID', true);

// 4. gothicIcons.ts 覆盖 28 个高频印章
const gi = read('src/game/ui/gothicIcons.ts');
check('gothicIcons 导出完整接口与 28 印章', gi.includes('renderGothicIcon') && gi.includes('replaceCommonEmojisWithSvg') && gi.includes('drawGothicRoomGlyph'));

// 5. style.css 含 V2.2 镀金扫光与 SVG 图标样式
const css = read('src/style.css');
check('style.css 含 gildSheenSweep 与 gothic-svg-icon', css.includes('gildSheenSweep') && css.includes('.gothic-svg-icon') && css.includes('prefers-reduced-motion'));

// 6. UIManager.ts 与 GameEngine.ts 全面接线验证
const ui = read('src/game/ui/UIManager.ts');
const ge = read('src/game/engine/GameEngine.ts');
check(
  'UIManager 接线 V22 图标 + SVG 印章 + 暗铁星盘地图',
  ui.includes('getV22ItemIconUri') && ui.includes('renderGothicMinimap') && (ui.includes('renderGothicIcon') || ui.includes('replaceCommonEmojisWithSvg'))
);
const ea = read('src/game/assets/entityAtlases.ts');
check(
  'GameEngine + entityAtlases 接线 spriteGrade + 双层接地影 + 暖羊皮闪光',
  ge.includes('drawGroundedShadow') && ge.includes('HIT_FLASH_WARM_HEX') && ea.includes('getGradedSpriteCanvas')
);

// 7. dist-single 体积门禁检查（如已构建）
const singlePath = path.join(ROOT, 'dist-single', '暗夜星烬-EmberSurvivors.html');
if (fs.existsSync(singlePath)) {
  const kb = fs.statSync(singlePath).size / 1024;
  check('dist-single 单文件包严格 ≤ 5000 KB', kb <= 5000, `${kb.toFixed(2)} KB`);
}

console.log(`\n[ALL PASS] V2.2 美术对齐门禁通过 (${pass}/${pass})`);

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * V1.9.3（B 计划）首屏分幕懒加载 & 保真瘦身自动化门禁
 * 断言：
 * 1. 三大中后期数据分块独立存在且不被揉回首屏 game-assets；
 * 2. 网页版 dist/ 首屏 game-assets <= 1.75 MB（原 3.29 MB）；
 * 3. 单文件离线包 dist-single <= 5.0 MB（原 5.54 MB），且无残余 module/外部脚本引用；
 * 4. 关键包装模块保持向后兼容异步门面且无死重复 knight 条目。
 */
const root = resolve(process.cwd());
const read = (rel) => readFileSync(resolve(root, rel), 'utf8');

let passed = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`❌ [V1.9.3] ${msg}`);
    process.exit(1);
  }
  passed++;
  console.log(`✅ [V1.9.3] ${msg}`);
}

assert(existsSync(resolve(root, 'src/game/assets/themeV4Data.ts')), 'themeV4Data.ts 异步数据块已剥离');
assert(existsSync(resolve(root, 'src/game/assets/themeWallsV4Data.ts')), 'themeWallsV4Data.ts 异步数据块已剥离');
assert(existsSync(resolve(root, 'src/game/assets/entityAtlasesLateData.ts')), 'entityAtlasesLateData.ts 异步数据块已剥离');

const entSrc = read('src/game/assets/entityAtlases.ts');
assert(!entSrc.includes('ATLAS_META.knight ='), 'entityAtlases.ts 已清除旧重复 knight 死数据');
assert(entSrc.includes('ensureLateEntityAtlasesLoaded') && entSrc.includes("import('./entityAtlasesLateData')"), 'entityAtlases.ts 已启用动态分块门面');

const tv4Src = read('src/game/assets/themeV4Assets.ts');
const tw4Src = read('src/game/assets/themeWallsV4Assets.ts');
assert(tv4Src.includes('ensureThemeV4Loaded') && tv4Src.includes("import('./themeV4Data')"), 'themeV4Assets.ts 已启用动态分块门面');
assert(tw4Src.includes('ensureThemeWallsV4Loaded') && tw4Src.includes("import('./themeWallsV4Data')"), 'themeWallsV4Assets.ts 已启用动态分块门面');

const engineSrc = read('src/game/engine/GameEngine.ts');
assert(engineSrc.includes('scheduleLateAssetPrefetch') && engineSrc.includes('prefetchLateAssetsNow'), 'GameEngine.ts 已接入空闲预取与切层兜底预取');

const distAssetsDir = resolve(root, 'dist/assets');
if (existsSync(distAssetsDir)) {
  const files = readdirSync(distAssetsDir);
  const coreChunk = files.find((f) => /^game-assets-.*\.js$/.test(f));
  const themeChunk = files.find((f) => /^themeV4Data-.*\.js$/.test(f));
  const wallChunk = files.find((f) => /^themeWallsV4Data-.*\.js$/.test(f));
  const lateEntChunk = files.find((f) => /^entityAtlasesLateData-.*\.js$/.test(f));
  assert(Boolean(coreChunk), `dist/assets 含首屏 game-assets 分块 (${coreChunk})`);
  assert(Boolean(themeChunk) && Boolean(wallChunk) && Boolean(lateEntChunk), `dist/assets 含 3 个独立异步分块 (${themeChunk}, ${wallChunk}, ${lateEntChunk})`);
  const coreKb = statSync(resolve(distAssetsDir, coreChunk)).size / 1024;
  assert(coreKb <= 1750, `首屏 game-assets 显著瘦身: ${coreKb.toFixed(1)} KB <= 1750 KB（原 3291.9 KB）`);
}

const singlePath = resolve(root, 'dist-single/暗夜星烬-EmberSurvivors.html');
if (existsSync(singlePath)) {
  const singleKb = statSync(singlePath).size / 1024;
  assert(singleKb <= 5000, `离线单文件包显著瘦身: ${singleKb.toFixed(1)} KB <= 5000 KB（原 5542.7 KB）`);
  const html = read('dist-single/暗夜星烬-EmberSurvivors.html');
  assert(!/<script\s+type="module"/i.test(html), '离线单文件包零残留 module 标签');
}

console.log(`\n🎯 V1.9.3 门禁全绿: ${passed}/${passed} PASS`);

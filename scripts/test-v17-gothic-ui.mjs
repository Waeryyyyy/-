/**
 * 《暗夜星烬 · Ember Survivors》V1.7 重器暗黑哥特 UI 全站对齐无头检查门禁
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const results = [];
function assertTest(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

const mainTs = read('src/main.ts');
const assetsTs = read('src/game/assets/gothicUiAssets.ts');
const uiTs = read('src/game/ui/UIManager.ts');
const css = read('src/style.css');
const posterTs = read('src/game/ui/dpsPoster.ts');

// 1. 材质包 8 件套齐全且已在 main.ts 注入 CSS 变量
const keys = ['waxSeal', 'panelFrame', 'cardFrame', 'btnFrame', 'divider', 'stoneBg', 'parchmentBg', 'ironStrip'];
const missingKeys = keys.filter((k) => !assetsTs.includes(`${k}:`));
assertTest('GOTHIC_UI_URIS 8 件重器材质齐备且在 main.ts 注入', missingKeys.length === 0 && mainTs.includes('applyGothicUiCssVars()'), `missing=${missingKeys.join(',') || 'none'}`);

// 2. CSS 核心变量实际消费（不含未用废资产）
const cssVars = ['--g-wax-seal', '--g-panel-frame', '--g-card-frame', '--g-divider', '--g-stone-bg', '--g-parchment-bg', '--g-iron-strip'];
const unusedVars = cssVars.filter((v) => !css.includes(`var(${v})`));
assertTest('style.css 实际消费全部核心重器材质变量', unusedVars.length === 0, `unused=${unusedVars.join(',') || 'none'}`);

// 3. UIManager 内联硬编码冷蓝灰与荧光 Tailwind 按钮清零
const bannedUiPatterns = ['#141a21', '#11161d', '#06d6a0', '#3b82f6', '#b48cff'];
const foundBanned = bannedUiPatterns.filter((p) => uiTs.toLowerCase().includes(p));
assertTest('UIManager.ts 硬编码蓝灰方框与荧光渐变按钮清零', foundBanned.length === 0, `remaining=${foundBanned.join(',') || 'none'}`);

// 4. UIManager 血蜡封印与核心语义类接线
assertTest(
  'UIManager.ts 接入重器语义类与血蜡封印',
  uiTs.includes('gothic-inset-slate') &&
    uiTs.includes('gothic-parchment-quote') &&
    uiTs.includes('gothic-wax-seal') &&
    uiTs.includes('altar-row') &&
    uiTs.includes('save-slot-card') &&
    uiTs.includes('cat-picker-bar')
);

// 5. 海报与衬线字体栈对齐
assertTest(
  'dpsPoster.ts 使用真实教堂玄武岩/锻铁重框/羊皮卷/血蜡封印',
  posterTs.includes('GOTHIC_UI_URIS.stoneBg') &&
    posterTs.includes('GOTHIC_UI_URIS.panelFrame') &&
    posterTs.includes('GOTHIC_UI_URIS.parchmentBg') &&
    posterTs.includes('GOTHIC_UI_URIS.waxSeal') &&
    posterTs.includes('drawChamferedRect')
);

// 6. V1.7 覆盖层将全站药丸圆角压平（不再使用 999px 圆角）
assertTest(
  'style.css V1.7 宪法层已清除胶囊圆角与旧蓝灰主题变量',
  css.includes('--font-serif-title') && css.includes('border-image: var(--g-panel-frame)') && css.includes('border-radius: 0 !important;')
);

const failed = results.filter((r) => !r.ok);
console.log(`\n=== V1.7 重器哥特 UI 门禁汇总: ${results.length - failed.length}/${results.length} PASS ===`);
if (failed.length > 0 && !process.argv.includes('--warn-only')) {
  process.exit(1);
}

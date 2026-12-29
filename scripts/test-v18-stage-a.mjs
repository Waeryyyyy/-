/**
 * V1.8 阶段 A 自动化门禁测试：
 * 1) 开源裁剪衬线字体 ember-serif.woff2 存在且 @font-face 已挂载、build-single 支持 .woff2
 * 2) index.html 含内联黑曜石 Loading 屏与 Meta/OG 标签
 * 3) titleScreen.ts 与 main.ts 全局崩溃捕获 / 存档导出救援接线完整
 * 4) types.ts + saveManager.ts 支持 musicVolume / sfxVolume 与 META_BACKUP_KEY 坏档回滚
 * 5) soundEngine.ts 支持 manifest.json 零 404 外部音轨加载、setBgmVolume / setSfxVolume / unlockAudio
 * 6) UIManager.ts 三路音量滑杆、坏档恢复 Toast、v1.8 版本号且无残留冷灰
 * 7) CI workflow 接入全部无头门禁脚本
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const read = (p) => readFileSync(resolve(root, p), 'utf8');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`✅ PASS [${passed}] ${name}`);
}

check('自托管开源衬线字体 woff2 与单文件 loader 就绪', () => {
  const fontPath = resolve(root, 'src/assets/fonts/ember-serif.woff2');
  assert.ok(existsSync(fontPath), '缺少 src/assets/fonts/ember-serif.woff2');
  const sizeKb = statSync(fontPath).size / 1024;
  assert.ok(sizeKb >= 40 && sizeKb <= 950, `字体体积异常: ${sizeKb.toFixed(1)} KB`);

  const css = read('src/style.css');
  assert.ok(css.includes("@font-face") && css.includes("EmberSerif"), 'style.css 未声明 EmberSerif @font-face');
  assert.ok(css.includes("ember-serif.woff2"), 'style.css 未引用 ember-serif.woff2');
  assert.ok(css.includes("--font-serif-title: 'EmberSerif'"), '--font-serif-title 未优先使用 EmberSerif');

  const single = read('scripts/build-single.mjs');
  assert.ok(single.includes("'.woff2': 'dataurl'"), 'build-single.mjs 缺少 .woff2 dataurl loader');
});

check('首屏黑曜石 Loading 屏与 Meta/OG 分享标签', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="boot-loader"'), 'index.html 缺少 #boot-loader');
  assert.ok(html.includes('正在点燃星烬'), 'index.html 缺少中文加载提示');
  assert.ok(html.includes('property="og:title"'), 'index.html 缺少 og:title');
  assert.ok(html.includes('name="description"'), 'index.html 缺少 meta description');
});

check('电影级 Title Screen 与全局崩溃捕获救援框接线', () => {
  const titleSrc = read('src/game/ui/titleScreen.ts');
  assert.ok(titleSrc.includes('mountTitleScreen'), 'titleScreen.ts 缺少 mountTitleScreen');
  assert.ok(titleSrc.includes('title-btn-enter') && titleSrc.includes('title-btn-bossrush'), '缺少核心入口按钮');
  assert.ok(titleSrc.includes('onUnlockAudio'), '缺少音频解锁回调');
  assert.ok(titleSrc.includes('prefers-reduced-motion'), '未遵循 prefers-reduced-motion');

  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('mountTitleScreen'), 'main.ts 未挂载 Title Screen');
  assert.ok(mainSrc.includes('dismissBootLoader'), 'main.ts 未淡出移除 Loading');
  assert.ok(mainSrc.includes('unhandledrejection') && mainSrc.includes('exportSaveBundle'), 'main.ts 缺少全局崩溃捕获或存档导出救援');
  assert.ok(mainSrc.includes('unlockAudio'), 'main.ts 封面未调用 engine.unlockAudio()');
});

check('三路音量设置与主存档坏档自动回滚备份槽', () => {
  const typesSrc = read('src/game/types.ts');
  assert.ok(typesSrc.includes('musicVolume') && typesSrc.includes('sfxVolume'), 'types.ts 缺少 musicVolume/sfxVolume');

  const saveSrc = read('src/game/storage/saveManager.ts');
  assert.ok(saveSrc.includes('META_BACKUP_KEY'), 'saveManager.ts 缺少 META_BACKUP_KEY');
  assert.ok(saveSrc.includes('consumeMetaBackupRecovered'), 'saveManager.ts 缺少 consumeMetaBackupRecovered');
  assert.ok(saveSrc.includes('musicVolume') && saveSrc.includes('sfxVolume'), 'saveManager.ts 缺少音量默认与钳制');
});

check('SoundEngine 零 404 外部音轨加载与独立音量/解锁接口', () => {
  const sfxSrc = read('src/game/audio/soundEngine.ts');
  assert.ok(sfxSrc.includes('setBgmVolume') && sfxSrc.includes('setSfxVolume'), 'soundEngine.ts 缺少 setBgmVolume/setSfxVolume');
  assert.ok(sfxSrc.includes('unlockAudio'), 'soundEngine.ts 缺少 unlockAudio');
  assert.ok(sfxSrc.includes('manifest.json') || sfxSrc.includes('__EMBER_BGM_MANIFEST__'), 'soundEngine.ts 未使用 manifest 静默探测外部音轨');
  assert.ok(sfxSrc.includes('bgm_lobby') && sfxSrc.includes('bgm_boss_s10'), 'soundEngine.ts 缺少 6 槽音轨映射');
});

check('UIManager 三路音量滑杆、坏档恢复提示、v1.8 与冷灰清零', () => {
  const uiSrc = read('src/game/ui/UIManager.ts');
  assert.ok(uiSrc.includes('musicVolume') && uiSrc.includes('sfxVolume'), 'UIManager.ts 缺少 BGM/SFX 滑杆');
  assert.ok(uiSrc.includes('consumeMetaBackupRecovered'), 'UIManager.ts 未提示坏档备份恢复');
  assert.ok(/v1\.(8|9(\.\d+)?) \(20261229\)/.test(uiSrc), 'UIManager.ts 版本号未升至 v1.8+ (20261229)');
  const coldHits = uiSrc.match(/#(7c8799|98a6b0|b8c0cc|c8d2de|9aa7b8)\b/gi);
  assert.ok(!coldHits || coldHits.length === 0, `UIManager.ts 仍残留冷灰: ${coldHits?.join(',')}`);
});

check('CI workflow 接入全部自动化无头门禁脚本', () => {
  const yml = read('.github/workflows/deploy-pages.yml');
  for (const script of [
    'audit-v16-valgoth.mjs',
    'test-v15-mechanics.mjs',
    'test-v16-mechanics.mjs',
    'test-v17-gothic-ui.mjs',
    'check-dungeon-fairness.mjs'
  ]) {
    assert.ok(yml.includes(script), `CI 缺少门禁脚本: ${script}`);
  }
});

check('V1.8 AI 配乐选型与 6 首循环 Prompt 文档齐全', () => {
  const doc = read('V1.8_AI_BGM_PROMPTS.md');
  for (const key of ['bgm_lobby', 'bgm_act1', 'bgm_act2', 'bgm_act3', 'bgm_boss_s9', 'bgm_boss_s10', 'manifest.json', 'Udio']) {
    assert.ok(doc.includes(key), `V1.8_AI_BGM_PROMPTS.md 缺少关键项: ${key}`);
  }
});

console.log(`\n🎉 V1.8 阶段 A 门禁全部通过 (${passed}/${passed})`);

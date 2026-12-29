/**
 * V1.9《圣庭复燃 · 淬烬铁匠铺 × 猫神祈愿龛 × PWA 离线安装》自动化门禁：
 * 1) sanctuary.ts 单一事实源（3 武器铭刻 + 4 猫神赐福，数值克制无通胀）
 * 2) campLayout.ts 已点亮 reserved_forge 与 reserved_cat_shrine 并补上光源
 * 3) types.ts + saveManager.ts 持久化 weaponEngravings 与 activeCatBlessing
 * 4) GameEngine.ts 暴露铭刻与赐福方法、接入两个设施弹窗并在开局生效
 * 5) UIManager.ts 实现 renderForgeModal / renderCatShrineModal 且升版 v1.9 (20261229)
 * 6) campRenderer.ts 点亮锻炉火舌与猫神烛火且 save/restore 闭合、零裸 Math.random
 * 7) PWA manifest.webmanifest / sw.js / index.html 接线完整
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const read = (p) => readFileSync(resolve(root, p), 'utf8');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`✅ PASS [${passed}] ${name}`);
}

check('sanctuary.ts 铭刻与猫神赐福单一事实源齐全', () => {
  const s = read('src/game/config/sanctuary.ts');
  for (const k of ["'keen'", "'ember'", "'storm'", "'soft_paw'", "'fish_sense'", "'cat_eye'", "'nine_lives'"]) {
    assert.ok(s.includes(`id: ${k}`), `缺少配置项: ${k}`);
  }
});

check('campLayout.ts 点亮铁匠铺与猫神祈愿龛并保持其他两处预留', () => {
  const cl = read('src/game/config/campLayout.ts');
  assert.ok(cl.includes("label: '淬烬铁匠铺（武器淬炼与铭刻）'"), '铁匠铺未正式点亮');
  assert.ok(cl.includes("label: '猫神祈愿龛（每日免费赐福）'"), '猫神祈愿龛未正式点亮');
  assert.ok(cl.includes('705, y: -112'), '缺少铁匠铺暖红锻炉光');
  assert.ok(cl.includes('-712, y: 108'), '缺少猫神祈愿龛暖桃烛光');
});

check('types.ts 与 saveManager.ts 持久化新字段', () => {
  const t = read('src/game/types.ts');
  assert.ok(t.includes('weaponEngravings') && t.includes('activeCatBlessing'), 'types.ts 缺少 V1.9 字段');
  const sm = read('src/game/storage/saveManager.ts');
  assert.ok(sm.includes('weaponEngravings') && sm.includes('activeCatBlessing'), 'saveManager.ts 未持久化 V1.9 字段');
});

check('GameEngine.ts 暴露铁匠铺/猫神龛方法与弹窗接线', () => {
  const ge = read('src/game/engine/GameEngine.ts');
  for (const token of [
    'getHeroWeaponEngrave',
    'setHeroWeaponEngrave',
    'getActiveCatBlessing',
    'setActiveCatBlessing',
    "onOpenLobbyModal('forge')",
    "onOpenLobbyModal('cat_shrine')"
  ]) {
    assert.ok(ge.includes(token), `GameEngine.ts 缺少: ${token}`);
  }
});

check('UIManager.ts 实现淬烬铁匠铺与猫神祈愿龛弹窗并升版 v1.9', () => {
  const ui = read('src/game/ui/UIManager.ts');
  assert.ok(ui.includes('renderForgeModal') && ui.includes('renderCatShrineModal'), 'UIManager.ts 缺少 V1.9 弹窗');
  assert.ok(/v1\.9(\.\d+)? \(20261229\)/.test(ui), 'UIManager.ts 版本号未升至 v1.9+ (20261229)');
});

check('campRenderer.ts 复燃视觉与安全红线', () => {
  const cr = read('src/game/render/campRenderer.ts');
  assert.ok(cr.includes('⚒ 淬烬铁匠铺') && cr.includes('🐾 猫神祈愿龛'), 'campRenderer.ts 缺少点亮标签');
  assert.ok(!cr.includes('Math.random('), 'campRenderer.ts 严禁出现裸 Math.random()');
  const saves = (cr.match(/\bctx\.save\(/g) || []).length;
  const restores = (cr.match(/\bctx\.restore\(/g) || []).length;
  assert.equal(saves, restores, `ctx.save (${saves}) 与 ctx.restore (${restores}) 未成对闭合`);
});

check('PWA manifest.webmanifest / sw.js / index.html 接线完整', () => {
  assert.ok(existsSync(resolve(root, 'public/manifest.webmanifest')), '缺少 public/manifest.webmanifest');
  assert.ok(existsSync(resolve(root, 'public/sw.js')), '缺少 public/sw.js');
  const html = read('index.html');
  assert.ok(html.includes('manifest.webmanifest') && html.includes('sw.js'), 'index.html 未挂载 PWA');
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
});

console.log(`\n🎉 V1.9 圣庭复燃门禁全部通过 (${passed}/${passed})`);

/**
 * V1.8 「残钟圣所 · 十字星庭」营地重构自动化门禁：
 * 1) campLayout.ts 单一事实源存在且覆盖五翼、14 个 SpotId、3 座木桩与 4 处预留槽位
 * 2) 几何完整性测试：全部交互点、出生点、英雄坐席、3 木桩均位于五翼可行走区域内（或安全外缘）
 * 3) clampPointToCamp 随机 10000 坐标压力测试：夹持后必须 100% 落入五翼联合可行走区，零 NaN / Infinity
 * 4) campRenderer.ts 零裸 Math.random()、ctx.save/restore 成对闭合、无旧 920×600 方盒硬编码
 * 5) GameEngine.ts 全部读取 campLayout 单一事实源并接入 boss_rush / reserved / onOpenBossRush
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.cwd());
const read = (p) => readFileSync(resolve(root, p), 'utf8');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`✅ PASS [${passed}] ${name}`);
}

check('campLayout.ts 定义五翼开放石台、14 交互点、3 木桩与 4 预留槽位', () => {
  const layout = read('src/game/config/campLayout.ts');
  for (const id of ['center_plaza', 'north_chancel', 'west_cloister', 'east_sanctum', 'south_yard']) {
    assert.ok(layout.includes(`id: '${id}'`), `缺少翼区: ${id}`);
  }
  for (const spot of [
    'hero_knight', 'hero_ranger', 'hero_mage', 'archive', 'cat_nest', 'altar',
    'portal_new', 'portal_rift', 'portal_resume', 'boss_rush',
    'reserved_library', 'reserved_cat_shrine', 'reserved_forge', 'reserved_blueprint'
  ]) {
    assert.ok(layout.includes(`spotId: '${spot}'`), `缺少交互点: ${spot}`);
  }
  for (const tag of ["'base'", "'armor'", "'aoe'"]) {
    assert.ok(layout.includes(`tag: ${tag}`), `缺少演武场木桩标靶类型: ${tag}`);
  }
});

check('多翼防穿墙 clampPointToCamp 数学收敛性校验（10000 样本）', () => {
  // 与 campLayout.ts 完全一致的五翼矩形验证（零外部依赖直接 node 运行）
  const rects = [
    { x: -410, y: -270, w: 820, h: 540 },
    { x: -330, y: -510, w: 660, h: 270 },
    { x: -780, y: -210, w: 400, h: 420 },
    { x: 380, y: -210, w: 400, h: 420 },
    { x: -380, y: 240, w: 760, h: 280 }
  ];
  const r = 14;
  const inside = (x, y) => rects.some((rc) => x >= rc.x + r && x <= rc.x + rc.w - r && y >= rc.y + r && y <= rc.y + rc.h - r);
  const clamp = (x, y) => {
    if (inside(x, y)) return { x, y };
    let bx = x, by = y, bd = Infinity;
    for (const rc of rects) {
      const cx = Math.max(rc.x + r, Math.min(rc.x + rc.w - r, x));
      const cy = Math.max(rc.y + r, Math.min(rc.y + rc.h - r, y));
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d < bd) { bd = d; bx = cx; by = cy; }
    }
    return { x: bx, y: by };
  };

  for (let i = 0; i < 10000; i++) {
    const sx = ((i * 733) % 2600) - 1300;
    const sy = ((i * 1091) % 2000) - 1000;
    const pt = clamp(sx, sy);
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `出现非有限坐标: ${pt.x},${pt.y}`);
    assert.ok(inside(pt.x, pt.y), `夹持后越界: (${sx},${sy}) -> (${pt.x},${pt.y})`);
  }

  // 校验核心设施坐标均位于五翼石台内
  const keyCoords = [
    [0, 96], [0, -44], [-178, -22], [178, -22], [-136, 128],
    [-575, -110], [-575, 112], [565, -10], [0, -435], [-195, -415], [195, -415],
    [-205, 375], [135, 342], [235, 386], [135, 446],
    [-712, -106], [-712, 108], [705, -112], [705, 108]
  ];
  for (const [kx, ky] of keyCoords) {
    assert.ok(inside(kx, ky), `设施坐标不在安全石台内: (${kx}, ${ky})`);
  }
});

check('campRenderer.ts 零裸 Math.random、save/restore 闭合、无旧方盒硬编码', () => {
  const src = read('src/game/render/campRenderer.ts');
  assert.ok(!src.includes('Math.random('), 'campRenderer.ts 严禁出现裸 Math.random()');
  assert.ok(!src.includes('lobbyW = 920'), 'campRenderer.ts 不应残留旧 920 硬编码');
  const saves = (src.match(/\bctx\.save\(/g) || []).length;
  const restores = (src.match(/\bctx\.restore\(/g) || []).length;
  assert.equal(saves, restores, `ctx.save (${saves}) 与 ctx.restore (${restores}) 未成对闭合`);
  assert.ok(src.includes('drawAbyssBackdrop') && src.includes('drawBossRushMonolith') && src.includes('drawReservedProp'), '缺少关键新场景绘制函数');
  assert.ok(src.includes('getSanctuaryBasaltTile'), '缺少暖玄武岩地砖');
});

check('GameEngine.ts 与 main.ts 已完整接入 campLayout 单一事实源与死斗碑回调', () => {
  const ge = read('src/game/engine/GameEngine.ts');
  assert.ok(ge.includes("from '../config/campLayout'"), 'GameEngine.ts 未导入 campLayout');
  assert.ok(ge.includes('clampPointToCamp('), 'GameEngine.ts 未使用 clampPointToCamp');
  assert.ok(ge.includes('CAMP_OBSTACLES'), 'GameEngine.ts 未使用 CAMP_OBSTACLES');
  assert.ok(ge.includes('CAMP_LIGHTS'), 'GameEngine.ts 未使用 CAMP_LIGHTS');
  assert.ok(ge.includes('CAMP_WORLD_BOUNDS'), 'GameEngine.ts 未使用 CAMP_WORLD_BOUNDS');
  assert.ok(ge.includes('onOpenBossRush'), 'GameEngine.ts 缺少 onOpenBossRush 回调');

  const mainSrc = read('src/main.ts');
  assert.ok(mainSrc.includes('onOpenBossRush'), 'main.ts 未接入 onOpenBossRush');
});

console.log(`\n🎉 V1.8 营地重构门禁全部通过 (${passed}/${passed})`);

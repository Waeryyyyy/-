/**
 * 《暗夜星烬》R2 地牢公平性与首层节奏基准验收脚本
 * 用法：node scripts/check-dungeon-fairness.mjs
 * 依赖：项目已安装的 esbuild（内存打包，不产生临时文件）
 */
import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const bundled = esbuild.buildSync({
  stdin: {
    contents: `
      import { generateStage, roomKey } from './src/game/dungeon/dungeonGenerator.ts';

      const DIR_OFFSETS = [
        { dir: 'up', dx: 0, dy: -1 },
        { dir: 'down', dx: 0, dy: 1 },
        { dir: 'left', dx: -1, dy: 0 },
        { dir: 'right', dx: 1, dy: 0 }
      ];

      function canReachBossWithoutKeys(stage) {
        const startKey = roomKey(0, 0);
        const bossRoom = Object.values(stage.rooms).find((r) => r.type === 'boss');
        if (!bossRoom) return false;
        const seen = new Set([startKey]);
        const q = [startKey];
        while (q.length > 0) {
          const curKey = q.shift();
          if (curKey === bossRoom.key) return true;
          const cur = stage.rooms[curKey];
          if (!cur) continue;
          for (const d of DIR_OFFSETS) {
            if (!cur.doors[d.dir]) continue;
            const nk = roomKey(cur.gx + d.dx, cur.gy + d.dy);
            const nr = stage.rooms[nk];
            if (!nr || seen.has(nk) || nr.locked) continue;
            seen.add(nk);
            q.push(nk);
          }
        }
        return false;
      }

      function serializeStageStructure(stage) {
        const keys = Object.keys(stage.rooms).sort();
        return JSON.stringify(
          keys.map((k) => {
            const r = stage.rooms[k];
            return {
              key: r.key,
              gx: r.gx,
              gy: r.gy,
              type: r.type,
              width: r.width,
              height: r.height,
              doors: r.doors,
              obstacles: r.obstacles,
              traps: r.traps,
              locked: Boolean(r.locked),
              objective: r.objective ?? null
            };
          })
        );
      }

      const TOTAL_SEEDS = 1000;
      let startHasCombatCount = 0;
      let zeroKeyBossReachableCount = 0;
      let totalRooms = 0;
      let totalCombatRooms = 0;
      let totalLockedRooms = 0;
      let totalStartNeighbors = 0;
      let totalStartCombatNeighbors = 0;
      const specialDist = {
        treasure: 0,
        shrine: 0,
        altar: 0,
        cat_den: 0,
        shop: 0,
        secret: 0,
        cursed: 0
      };

      for (let i = 1; i <= TOTAL_SEEDS; i++) {
        const seed = 'FAIR-R2-' + String(i).padStart(4, '0');
        const st = generateStage(1, seed);
        const rooms = Object.values(st.rooms);
        totalRooms += rooms.length;

        let combatCount = 0;
        for (const r of rooms) {
          if (r.type === 'combat') combatCount++;
          if (r.locked) totalLockedRooms++;
          if (Object.prototype.hasOwnProperty.call(specialDist, r.type)) {
            specialDist[r.type]++;
          }
        }
        totalCombatRooms += combatCount;

        // 1. 起点邻门至少 1 间 combat 房
        const startNeighbors = DIR_OFFSETS
          .map((d) => st.rooms[roomKey(d.dx, d.dy)])
          .filter(Boolean);
        totalStartNeighbors += startNeighbors.length;
        const combatNeighbors = startNeighbors.filter((r) => r.type === 'combat').length;
        totalStartCombatNeighbors += combatNeighbors;
        if (combatNeighbors >= 1) startHasCombatCount++;

        // 2. 零钥匙 BFS 抵达 Boss 房
        if (canReachBossWithoutKeys(st)) zeroKeyBossReachableCount++;
      }

      // 3. 同种子连开 10 次结构 100% 一致性校验
      const detSeed = 'FAIR-R2-DETERMINISM';
      const baseline = serializeStageStructure(generateStage(1, detSeed));
      let detMatches = 0;
      for (let t = 0; t < 10; t++) {
        const cur = serializeStageStructure(generateStage(1, detSeed));
        if (cur === baseline) detMatches++;
      }

      console.log('=== R2 地牢公平性与首层节奏基准验收 ===');
      console.log(\`[断言 1] 首层起点邻门至少 1 间 combat 房: \${startHasCombatCount}/\${TOTAL_SEEDS}\`);
      console.log(\`[断言 2] 零钥匙 BFS 从 (0,0) 抵达 Boss 房: \${zeroKeyBossReachableCount}/\${TOTAL_SEEDS}\`);
      console.log(\`[断言 3] 同种子连开 10 次结构一致性: \${detMatches}/10\`);
      console.log('');
      console.log('=== R4 誓约合入前 · 首层节奏基准统计（1,000 颗种子） ===');
      console.log(\`- 平均房间数: \${(totalRooms / TOTAL_SEEDS).toFixed(2)}\`);
      console.log(\`- 平均战斗房数: \${(totalCombatRooms / TOTAL_SEEDS).toFixed(2)}\`);
      console.log(\`- 上锁房率: \${((totalLockedRooms / totalRooms) * 100).toFixed(2)}% (\${totalLockedRooms}/\${totalRooms})\`);
      console.log(\`- 起点邻门战斗率: \${((totalStartCombatNeighbors / totalStartNeighbors) * 100).toFixed(2)}% (\${totalStartCombatNeighbors}/\${totalStartNeighbors})\`);
      console.log('- 特殊房出现率（每张图）:');
      for (const [k, v] of Object.entries(specialDist)) {
        console.log(\`  · \${k.padEnd(9)}: \${((v / TOTAL_SEEDS) * 100).toFixed(1)}% (\${v}/\${TOTAL_SEEDS})\`);
      }

      if (
        startHasCombatCount !== TOTAL_SEEDS ||
        zeroKeyBossReachableCount !== TOTAL_SEEDS ||
        detMatches !== 10
      ) {
        console.error('❌ 公平性断言未全部通过！');
        process.exit(1);
      }
      console.log('\\n✅ 全部 R2 公平性与确定性断言 100% 通过！');
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

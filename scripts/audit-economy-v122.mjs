/**
 * 《暗夜星烬 · V1.2.2》余烬经济蒙特卡洛测算脚本（只读审计，不修改 src/ 任何文件）
 * 100% 复用真实 generateStage / ENCOUNTER_RECIPES / ENEMY_CONFIGS / createSeededRng
 * 模拟 1,000 局完整第 1~9 层流程，输出 P10 / P25 / P50 / P75 / P90 分布、三方案对比与防套利校验。
 *
 * 用法：node scripts/audit-economy-v122.mjs
 */
import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const bundled = esbuild.buildSync({
  stdin: {
    contents: `
      import { generateStage } from './src/game/dungeon/dungeonGenerator.ts';
      import { ENCOUNTER_RECIPES, ENEMY_CONFIGS } from './src/game/config/enemies.ts';
      import { createSeededRng } from './src/game/utils/seededRng.ts';

      const RUNS = 1000;

      function percentile(sorted, p) {
        if (sorted.length === 0) return 0;
        const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
        return sorted[idx];
      }

      function summarize(arr) {
        const s = [...arr].sort((a, b) => a - b);
        const mean = s.reduce((a, b) => a + b, 0) / s.length;
        return {
          p10: percentile(s, 10),
          p25: percentile(s, 25),
          p50: percentile(s, 50),
          p75: percentile(s, 75),
          p90: percentile(s, 90),
          mean: Number(mean.toFixed(1))
        };
      }

      function xpToNextAfterLevelUp(level) {
        return Math.round(28 + level * 22 + Math.pow(level, 1.65) * 7);
      }

      /**
       * 模拟单局 1~9 层产出（按真实 GameEngine.ts 逻辑）
       * profile:
       *  - 'current' : V1.2.1 现行产出
       *  - 'sweet'   : 方案 C 精调产出（目标 9 层总计 ~850 余烬，约 -67%，单店预算 ~130~180）
       */
      function simulateRun(seedStr, profile = 'current', xpMetaMult = 1.0) {
        const simRng = createSeededRng(\`sim:\${seedStr}:\${profile}\`);
        let level = 1;
        let xp = 0;
        let xpToNext = 20;

        const stageResults = [];
        const breakdown = { normal: 0, elite: 0, boss: 0, crate: 0, obj: 0, special: 0 };

        for (let stageNum = 1; stageNum <= 9; stageNum++) {
          const stage = generateStage(stageNum, seedStr);
          const rooms = Object.values(stage.rooms);
          let hasShop = false;
          let combatRooms = 0;
          let stageNormalGold = 0;
          let stageEliteGold = 0;
          let stageBossGold = 0;
          let stageCrateGold = 0;
          let stageObjGold = 0;
          let stageSpecialGold = 0;
          let stageXp = 0;
          let stageFreeChests = 0;
          let stageNormalMobs = 0;
          let stageElites = 0;
          let dropCounter = 0;
          let crateCounter = 0;

          for (const room of rooms) {
            if (room.type === 'shop') hasShop = true;

            // 模拟常规玩家探索率：主干/特殊房必进，战斗房 90% 清理，渎神密室 65% 进入
            let visited = true;
            if (room.type === 'combat' && simRng.next() > 0.90) visited = false;
            if (room.type === 'cursed' && simRng.next() > 0.65) visited = false;
            if (!visited) continue;

            // 木箱（假设打掉 75% 的木箱）
            const crates = room.obstacles.filter((o) => o.kind === 'crate').length;
            for (let c = 0; c < crates; c++) {
              if (simRng.next() > 0.75) continue;
              const crateRng = createSeededRng(\`\${seedStr}:loot:crate:\${stageNum}:\${room.key}:\${++crateCounter}\`);
              const r = crateRng.next();
              if (profile === 'current') {
                if (r >= 0.4 && r < 0.68) {
                  stageCrateGold += 5 + Math.min(10, stageNum);
                } else if (r >= 0.68) {
                  stageXp += 12;
                }
              } else {
                // 方案 C：木箱余烬掉率 28% -> 16%，单箱 5+min(10,s) -> 2+min(3, Math.ceil(s/3)) (3~5)
                if (r >= 0.4 && r < 0.56) {
                  stageCrateGold += 2 + Math.min(3, Math.ceil(stageNum / 3));
                } else if (r >= 0.56) {
                  stageXp += 12;
                }
              }
            }

            if (room.type === 'treasure') {
              stageFreeChests += 1;
            } else if (room.type === 'shrine') {
              stageXp += 30;
              if (simRng.next() < 0.35) {
                stageSpecialGold += profile === 'current' ? 15 : 10;
              }
            } else if (room.type === 'secret') {
              stageXp += 45;
              stageFreeChests += 1;
            } else if (room.type === 'cursed') {
              stageFreeChests += 1;
              stageXp += 40;
              stageSpecialGold += profile === 'current' ? 24 : 10;
            } else if (room.type === 'boss') {
              stageFreeChests += 1;
              stageBossGold += profile === 'current' ? 30 : 16;
            } else if (room.type === 'combat') {
              combatRooms += 1;
              const encRng = createSeededRng(\`\${seedStr}:encounter:\${stageNum}:\${room.key}\`);
              const usableRecipes = ENCOUNTER_RECIPES.filter((r) => r.minStage <= stageNum);
              const recipe = usableRecipes[Math.floor(encRng.next() * usableRecipes.length)] ?? ENCOUNTER_RECIPES[0];
              const hasElite = stageNum >= 2 && encRng.next() < 0.22;

              const spawnQueue = [];
              for (const g of recipe.groups) {
                for (let i = 0; i < g.count; i++) spawnQueue.push({ id: g.id });
              }
              let eliteIdx = -1;
              if (hasElite) {
                const cands = spawnQueue.map((s, idx) => (s.id === 'acolyte' ? -1 : idx)).filter((i) => i >= 0);
                eliteIdx = cands[Math.floor(encRng.next() * cands.length)] ?? -1;
              }

              const wave2Queue = [];
              if (stageNum >= 2 && spawnQueue.length > 0) {
                const w2Rng = createSeededRng(\`\${seedStr}:encounter_w2:\${stageNum}:\${room.key}\`);
                const w2Count =
                  stageNum <= 4
                    ? Math.max(2, Math.min(4, Math.round(spawnQueue.length * 0.5)))
                    : Math.max(2, Math.min(3, Math.round(spawnQueue.length * 0.35)));
                const preferred = spawnQueue.filter((s) => s.id !== 'acolyte' && s.id !== 'drowned_acolyte');
                const pool = preferred.length > 0 ? preferred : spawnQueue;
                for (let i = 0; i < w2Count; i++) {
                  wave2Queue.push(pool[Math.floor(w2Rng.next() * pool.length)] ?? pool[0]);
                }
              }

              const allMobs = [
                ...spawnQueue.map((m, idx) => ({ id: m.id, isElite: idx === eliteIdx })),
                ...wave2Queue.map((m) => ({ id: m.id, isElite: false }))
              ];

              for (const mob of allMobs) {
                if (mob.isElite) {
                  stageElites += 1;
                  stageFreeChests += 1;
                  stageEliteGold += profile === 'current' ? 12 : 6;
                } else {
                  stageNormalMobs += 1;
                  const dropRng = createSeededRng(\`\${seedStr}:loot:drop:\${stageNum}:\${room.key}:\${++dropCounter}\`);
                  const roll = dropRng.next();
                  const meatChance = 0.03;
                  const goldChance = profile === 'current' ? 0.22 : 0.12;
                  if (roll < meatChance) {
                    // meat
                  } else if (roll < meatChance + goldChance) {
                    if (profile === 'current') {
                      stageNormalGold += 2 + Math.floor(dropRng.next() * 3) + Math.min(8, stageNum);
                    } else {
                      // 方案 C：单枚 2 + [0..1] + Math.min(3, Math.floor(stageNum / 3))
                      // S1~2: 2~3, S3~5: 3~4, S6~8: 4~5, S9: 5~6
                      stageNormalGold += 2 + Math.floor(dropRng.next() * 2) + Math.min(3, Math.floor(stageNum / 3));
                    }
                  } else {
                    stageXp += ENEMY_CONFIGS[mob.id].xpValue;
                  }
                }
              }

              if (room.objective) {
                if (room.objective.kind === 'flawless') {
                  if (simRng.next() < 0.35) stageFreeChests += 1;
                } else if (room.objective.kind === 'timed') {
                  if (simRng.next() < 0.70) {
                    stageObjGold += profile === 'current' ? 24 : 10;
                    stageXp += 30;
                  }
                } else if (room.objective.kind === 'guard') {
                  if (simRng.next() < 0.65) {
                    stageObjGold += profile === 'current' ? 20 : 8;
                    stageFreeChests += 1;
                  }
                }
              } else {
                const clearRng = createSeededRng(\`\${seedStr}:loot:clear:\${stageNum}:\${room.key}\`);
                if (clearRng.next() < 0.28 && clearRng.next() >= 0.5) {
                  stageXp += 35;
                }
              }
            }
          }

          if ((stageNum === 3 || stageNum === 6) && simRng.next() < 0.5) {
            stageSpecialGold += 10;
          }

          let naturalLevelUps = 0;
          xp += Math.round(stageXp * xpMetaMult);
          while (xp >= xpToNext) {
            xp -= xpToNext;
            level += 1;
            xpToNext = xpToNextAfterLevelUp(level);
            naturalLevelUps += 1;
          }

          const stageTotalGold =
            stageNormalGold + stageEliteGold + stageBossGold + stageCrateGold + stageObjGold + stageSpecialGold;

          breakdown.normal += stageNormalGold;
          breakdown.elite += stageEliteGold;
          breakdown.boss += stageBossGold;
          breakdown.crate += stageCrateGold;
          breakdown.obj += stageObjGold;
          breakdown.special += stageSpecialGold;

          stageResults.push({
            stageNum,
            hasShop,
            combatRooms,
            stageNormalMobs,
            stageElites,
            stageTotalGold,
            stageXp,
            naturalLevelUps,
            endLevel: level,
            stageFreeChests
          });
        }

        return { stages: stageResults, breakdown };
      }

      const currentRuns = [];
      const currentRunsMetaXp = [];
      const sweetRuns = [];
      for (let i = 0; i < RUNS; i++) {
        const seed = \`V122-AUDIT-\${String(i + 1).padStart(4, '0')}\`;
        currentRuns.push(simulateRun(seed, 'current', 1.0));
        currentRunsMetaXp.push(simulateRun(seed, 'current', 1.24));
        sweetRuns.push(simulateRun(seed, 'sweet', 1.0));
      }

      // 1. 现行基准
      const curStageGold = Array.from({ length: 9 }, () => []);
      const curShopWallet = Array.from({ length: 9 }, () => []);
      const curStageNat = Array.from({ length: 9 }, () => []);
      const curStageChest = Array.from({ length: 9 }, () => []);
      const curShopBuys = [];
      const curTotGoldArr = [];
      const curTotNatArr = [];
      const curTotChestArr = [];

      for (const run of currentRuns) {
        let w = 0, buys = 0, nat = 0, ch = 0, tot = 0;
        for (let s = 0; s < 9; s++) {
          const st = run.stages[s];
          const pre = Math.round(st.stageTotalGold * 0.72);
          const post = st.stageTotalGold - pre;
          w += pre;
          curStageGold[s].push(st.stageTotalGold);
          curStageNat[s].push(st.naturalLevelUps);
          curStageChest[s].push(st.stageFreeChests);
          nat += st.naturalLevelUps;
          ch += st.stageFreeChests;
          tot += st.stageTotalGold;
          if (st.hasShop) {
            curShopWallet[s].push(w);
            const reserveFish = s >= 2 && w >= 60 ? 27 : 0;
            const n = Math.floor(Math.max(0, w - reserveFish) / 32);
            buys += n;
            w -= n * 32 + reserveFish;
          }
          w += post;
        }
        curShopBuys.push(buys);
        curTotGoldArr.push(tot);
        curTotNatArr.push(nat);
        curTotChestArr.push(ch);
      }

      // 2. 方案 C（精调黄金组合）完整模拟：
      // 模拟真实理性玩家在余烬坊的综合消费：
      // - 第 3 层起优先买 1 条鱼干（7折约 28 余烬）保心智
      // - 若余烬足够买古旧圣物箱（每层限 1 次，跨层 60 + 25*n，不吃 7 折），则优先买 1 次
      // - 剩余余烬在 淬烬锻打（24 / 32，限 2 次）或 盲炉（38，限 1 次）之间取舍
      const swStageGold = Array.from({ length: 9 }, () => []);
      const swShopWallet = Array.from({ length: 9 }, () => []);
      const swTotGoldArr = [];
      const swRelicBuys_C1 = []; // 限 1/层，60 + 25*n，不吃 7 折
      const swRelicBuys_C2 = []; // 限 2/层，60 + 30*n，不吃 7 折
      const swEndWallet_C1 = [];
      const swFishBought_C1 = [];
      const swTemperBought_C1 = [];
      const swBlindBought_C1 = [];

      // 统计遇店时的取舍健康度
      let shopVisitTotal = 0;
      let canBuyRelicAndFish = 0;
      let canBuyAllFour = 0; // 圣物箱 + 鱼干 + 2次锻打 + 盲炉全买
      let canBuyNothingBig = 0; // 连鱼干/锻打都买不起 (<24)

      for (const run of sweetRuns) {
        let w1 = 0, w2 = 0;
        let b1 = 0, b2 = 0;
        let fishN = 0, tempN = 0, blindN = 0;
        let tot = 0;
        for (let s = 0; s < 9; s++) {
          const st = run.stages[s];
          const pre = Math.round(st.stageTotalGold * 0.72);
          const post = st.stageTotalGold - pre;
          swStageGold[s].push(st.stageTotalGold);
          tot += st.stageTotalGold;

          w1 += pre;
          w2 += pre;
          if (st.hasShop) {
            swShopWallet[s].push(w1);
            shopVisitTotal += 1;
            const relicPrice1 = 60 + b1 * 25;
            if (w1 >= relicPrice1 + 28) canBuyRelicAndFish += 1;
            if (w1 >= relicPrice1 + 28 + 24 + 32 + 38) canBuyAllFour += 1;
            if (w1 < 24) canBuyNothingBig += 1;

            // C1 消费决策
            if (s >= 2 && w1 >= 28) {
              w1 -= 28;
              fishN += 1;
            }
            if (w1 >= relicPrice1) {
              w1 -= relicPrice1;
              b1 += 1;
            }
            if (w1 >= 24) {
              w1 -= 24;
              tempN += 1;
            }
            if (w1 >= 38) {
              w1 -= 38;
              blindN += 1;
            } else if (w1 >= 32) {
              w1 -= 32;
              tempN += 1;
            }

            // C2 (限2/层，跨层 60+30n)
            if (s >= 2 && w2 >= 28) w2 -= 28;
            let stB2 = 0;
            while (stB2 < 2) {
              const p2 = 60 + b2 * 30;
              if (w2 >= p2) {
                w2 -= p2;
                b2 += 1;
                stB2 += 1;
              } else break;
            }
          }
          w1 += post;
          w2 += post;
        }
        swTotGoldArr.push(tot);
        swRelicBuys_C1.push(b1);
        swRelicBuys_C2.push(b2);
        swEndWallet_C1.push(w1);
        swFishBought_C1.push(fishN);
        swTemperBought_C1.push(tempN);
        swBlindBought_C1.push(blindN);
      }

      console.log('=== [方案 C 精调产出：第 1~9 层改前 vs 改后对照表 (N=1,000)] ===');
      console.log('层 | 改前单层P50(均值) | 改后单层 P10/P25/P50/P75/P90 (均值) | 改后遇店手头 P25/P50/P75 | 降幅');
      for (let s = 0; s < 9; s++) {
        const og = summarize(curStageGold[s]);
        const ng = summarize(swStageGold[s]);
        const nw = summarize(swShopWallet[s]);
        const pct = (((ng.mean - og.mean) / og.mean) * 100).toFixed(1);
        console.log(
          \`S\${s + 1} | \${String(og.p50).padStart(3)} (\${String(og.mean).padStart(5)})        | \${String(ng.p10).padStart(3)}/\${String(ng.p25).padStart(3)}/\${String(ng.p50).padStart(3)}/\${String(ng.p75).padStart(3)}/\${String(ng.p90).padStart(3)} (\${String(ng.mean).padStart(5)}) | \${String(nw.p25).padStart(3)}/\${String(nw.p50).padStart(3)}/\${String(nw.p75).padStart(3)}          | \${pct}%\`
        );
      }

      const curTot = summarize(curTotGoldArr);
      const swTot = summarize(swTotGoldArr);
      const curNat = summarize(curTotNatArr);
      const curNatMeta = summarize(currentRunsMetaXp.map((r) => r.stages.reduce((a, b) => a + b.naturalLevelUps, 0)));
      const swB1 = summarize(swRelicBuys_C1);
      const swB2 = summarize(swRelicBuys_C2);
      const swEndW = summarize(swEndWallet_C1);
      const swFish = summarize(swFishBought_C1);
      const swTemp = summarize(swTemperBought_C1);
      const swBlind = summarize(swBlindBought_C1);

      const swBd = sweetRuns.reduce(
        (acc, r) => {
          for (const k of Object.keys(acc)) acc[k] += r.breakdown[k] / RUNS;
          return acc;
        },
        { normal: 0, elite: 0, boss: 0, crate: 0, obj: 0, special: 0 }
      );
      const swBdSum = Object.values(swBd).reduce((a, b) => a + b, 0);

      console.log('\\n=== [方案 C 精调 9 层汇总与健康度指标] ===');
      console.log(\`- 9层总余烬: P10=\${swTot.p10} / P25=\${swTot.p25} / P50=\${swTot.p50} / P75=\${swTot.p75} / P90=\${swTot.p90} (均值 \${swTot.mean}，较现行 \${(((swTot.mean - curTot.mean)/curTot.mean)*100).toFixed(1)}%)\`);
      console.log(\`- 改后余烬来源构成: 普通怪 \${swBd.normal.toFixed(1)} (\${((swBd.normal/swBdSum)*100).toFixed(1)}%) | 木箱 \${swBd.crate.toFixed(1)} (\${((swBd.crate/swBdSum)*100).toFixed(1)}%) | Boss \${swBd.boss.toFixed(1)} (\${((swBd.boss/swBdSum)*100).toFixed(1)}%) | 房间目标 \${swBd.obj.toFixed(1)} (\${((swBd.obj/swBdSum)*100).toFixed(1)}%) | 精英 \${swBd.elite.toFixed(1)} (\${((swBd.elite/swBdSum)*100).toFixed(1)}%) | 密室神龛誓约 \${swBd.special.toFixed(1)} (\${((swBd.special/swBdSum)*100).toFixed(1)}%)\`);
      console.log(\`- C1 (限1/层, 60+25n, 不吃7折): 圣物箱购入 P25=\${swB1.p25}/P50=\${swB1.p50}/P75=\${swB1.p75}/P90=\${swB1.p90} (均值 \${swB1.mean}，占总三选一 \${((swB1.mean/(curNat.mean+swB1.mean))*100).toFixed(1)}%)\`);
      console.log(\`- C1 伴随消费均值: 鱼干 \${swFish.mean} 次 | 淬烬锻打 \${swTemp.mean} 次 | 盲炉 \${swBlind.mean} 次 | 终局结余 P50=\${swEndW.p50} / P75=\${swEndW.p75}\`);
      console.log(\`- C1 遇店取舍健康度: 买不起任何大件(<24)=\${((canBuyNothingBig/shopVisitTotal)*100).toFixed(1)}% | 可买圣物箱+鱼干=\${((canBuyRelicAndFish/shopVisitTotal)*100).toFixed(1)}% | 全套买空(箱+鱼+2锻+盲炉)=\${((canBuyAllFour/shopVisitTotal)*100).toFixed(1)}%\`);
      console.log(\`- C2 (限2/层, 60+30n, 不吃7折): 圣物箱购入 P25=\${swB2.p25}/P50=\${swB2.p50}/P75=\${swB2.p75}/P90=\${swB2.p90} (均值 \${swB2.mean}，占总三选一 \${((swB2.mean/(curNat.mean+swB2.mean))*100).toFixed(1)}%)\`);

      // 3. 方案 B 在精调产出下的星门启封审计（含保底替代方案）
      console.log('\\n=== [方案 B/C+ 星门启封在精调产出下的卡死率] ===');
      function simGate(runs, costFn, label) {
        let lockZero = 0, lockSpend50 = 0;
        const s1Margins = [];
        for (const run of runs) {
          let wz = 0, ws = 0;
          let lz = false, ls = false;
          for (let s = 0; s < 8; s++) {
            const st = run.stages[s];
            const pre = Math.round(st.stageTotalGold * 0.72);
            const post = st.stageTotalGold - pre;
            wz += st.stageTotalGold;
            ws += pre;
            if (st.hasShop) ws = Math.round(ws * 0.5);
            ws += post;
            const c = costFn(s + 1);
            if (s === 0) s1Margins.push(wz - c);
            if (wz < c) lz = true;
            if (ws < c) ls = true;
            wz = Math.max(0, wz - c);
            ws = Math.max(0, ws - c);
          }
          if (lz) lockZero += 1;
          if (ls) lockSpend50 += 1;
        }
        const m1 = summarize(s1Margins);
        console.log(\`[\${label}] 一分不花卡死率=\${((lockZero/RUNS)*100).toFixed(1)}% | 进店花50%后卡死率=\${((lockSpend50/RUNS)*100).toFixed(1)}% | S1净余量 P10=\${m1.p10}/P50=\${m1.p50}\`);
      }
      simGate(sweetRuns, (s) => 12 + s * 4, 'C+ 轻启封 12+4*s (16~44)');
      simGate(sweetRuns, (s) => 20 + s * 8, 'B 重启封 20+8*s (28~84)');

      // 4. 现行 xpToNext 逐级表 (Lv1 -> Lv20)
      console.log('\\n=== [附：现行 xpToNext 成长曲线 (Lv1~Lv20)] ===');
      let cumXp = 0;
      const rows = [];
      for (let lv = 1; lv <= 20; lv++) {
        const req = lv === 1 ? 20 : xpToNextAfterLevelUp(lv);
        cumXp += req;
        rows.push(\`Lv\${lv}→\${lv+1}:\${req}(累\${cumXp})\`);
      }
      console.log(rows.join(' | '));
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

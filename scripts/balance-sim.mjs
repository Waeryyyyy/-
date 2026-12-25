/**
 * 《暗夜星烬》一键数值模拟与种子验收脚本
 * 用法：node scripts/balance-sim.mjs
 * 依赖：项目已安装的 esbuild（无需额外依赖）
 */
import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const bundled = esbuild.buildSync({
  stdin: {
    contents: `
      import { HERO_CONFIGS, SYNERGY_CONFIGS, UPGRADE_ITEM_CONFIGS } from './src/game/config/weapons.ts';
      import { ENEMY_CONFIGS, getStageEncounterConfig } from './src/game/config/enemies.ts';
      import { generateStage } from './src/game/dungeon/dungeonGenerator.ts';
      import { createSeededRng, getDailySeed } from './src/game/utils/seededRng.ts';

      const evalDps = (dmg, interval, crit, shots = 1) => (dmg * shots / interval) * (1 + crit * 0.65);

      console.log('=== 1. 英雄白板定位与 1 层 Boss TTK ===');
      const boss1 = getStageEncounterConfig(1).bossConfig;
      for (const h of HERO_CONFIGS) {
        const dps = evalDps(h.baseDamage, h.fireInterval, h.critChance);
        const ttk = boss1.hp / dps;
        console.log(
          \`\${h.name.padEnd(14)} | HP:\${String(h.maxHp).padStart(3)} | 移速:\${h.moveSpeed} | 射速:\${(1 / h.fireInterval).toFixed(2)}/s | 暴击:\${Math.round(h.critChance * 100)}% | 期望DPS:\${dps.toFixed(1).padStart(5)} | 1层BossTTK:\${ttk.toFixed(1)}s | CD:\${h.skillCooldown}s\`
        );
      }

      console.log('\\n=== 2. 核心道具 Lv1 理论单体 DPS 变动（以索菲亚白板为基准）===');
      const ref = HERO_CONFIGS.find((h) => h.id === 'mage') ?? HERO_CONFIGS[0];
      const d0 = evalDps(ref.baseDamage, ref.fireInterval, ref.critChance);
      const cases = [
        ['双子魔镜(贴脸全中)', ref.baseDamage * 0.82, ref.fireInterval * 1.10, ref.critChance, 2],
        ['双子魔镜(仅中1发)',  ref.baseDamage * 0.82, ref.fireInterval * 1.10, ref.critChance, 1],
        ['琉璃重炮(诅咒)',     ref.baseDamage * 1.50, ref.fireInterval,        ref.critChance + 0.10, 1],
        ['铅核巨弹(诅咒)',     ref.baseDamage * 1.48, ref.fireInterval * 1.18, ref.critChance, 1],
        ['鲜血契约(诅咒)',     ref.baseDamage,        ref.fireInterval / 1.32, ref.critChance, 1],
        ['狂战徽章(纯正)',     ref.baseDamage * 1.14, ref.fireInterval,        ref.critChance, 1],
        ['秘银怀表(纯正)',     ref.baseDamage,        ref.fireInterval * 0.89, ref.critChance, 1],
        ['鹰眼透镜(纯正)',     ref.baseDamage,        ref.fireInterval,        ref.critChance + 0.06, 1],
        ['幽冥灵眸(机制)',     ref.baseDamage * 0.93, ref.fireInterval,        ref.critChance, 1],
        ['星穹护刃(仅主武)',   ref.baseDamage * 0.92, ref.fireInterval,        ref.critChance, 1]
      ];
      for (const [label, dmg, intv, crit, shots] of cases) {
        const d = evalDps(dmg, intv, crit, shots);
        const pct = ((d / d0 - 1) * 100).toFixed(1);
        console.log(\`\${label.padEnd(18)} | DPS:\${d.toFixed(1).padStart(5)} | \${Number(pct) >= 0 ? '+' : ''}\${pct}%\`);
      }

      console.log('\\n=== 3. 各层 Boss 血量与预估 TTK（第 1~9 层全三幕）===');
      const assumedDps = [125, 220, 340, 480, 620, 760, 900, 1060, 1250];
      for (let s = 1; s <= 9; s++) {
        const cfg = getStageEncounterConfig(s);
        console.log(
          \`第\${s}层 \${cfg.bossConfig.name.padEnd(18)} | HP:\${String(cfg.bossConfig.hp).padStart(5)} | 预估TTK:\${(cfg.bossConfig.hp / assumedDps[s - 1]).toFixed(1)}s | 怪血倍率:x\${cfg.hpMultiplier.toFixed(2)}\`
        );
      }

      console.log(\`\\n=== 4. 道具与协同规模（R6 8流派完整性校验） ===\`);
      const allItems = Object.values(UPGRADE_ITEM_CONFIGS);
      const archCounts = {};
      for (const it of allItems) {
        if (!it.archetype) { console.error('缺少 archetype:', it.id); process.exit(1); }
        archCounts[it.archetype] = (archCounts[it.archetype] || 0) + 1;
      }
      for (const syn of SYNERGY_CONFIGS) {
        for (const req of syn.requires) {
          if (!UPGRADE_ITEM_CONFIGS[req.id]) { console.error('协同引用无效道具:', syn.id, req.id); process.exit(1); }
        }
      }
      console.log(\`道具总数: \${allItems.length} | 协同总数: \${SYNERGY_CONFIGS.length} (\${SYNERGY_CONFIGS.map((s) => s.name).join(' / ')})\`);
      console.log('8 流派分布:', Object.entries(archCounts).map(([k, v]) => \`\${k}:\${v}\`).join(' | '));
      if (allItems.length < 40 || SYNERGY_CONFIGS.length < 13) { console.error('R6 道具或协同数量未达标'); process.exit(1); }

      console.log('\\n=== 5. 500 颗种子地牢连通性验收 ===');
      const daily = getDailySeed();
      const rng = createSeededRng('BAL-SIM-500');
      let passed = 0;
      for (let i = 0; i < 500; i++) {
        const st = generateStage((i % 9) + 1, 'SIM-' + rng.int(100000, 999999));
        const rooms = Object.values(st.rooms);
        const hasStart = rooms.some((r) => r.type === 'start');
        const hasBoss = rooms.some((r) => r.type === 'boss');
        const seen = new Set([st.currentRoomKey]);
        const q = [st.currentRoomKey];
        while (q.length) {
          const cur = st.rooms[q.shift()];
          for (const [dir, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
            if (!cur.doors[dir]) continue;
            const nk = (cur.gx + dx) + ',' + (cur.gy + dy);
            if (st.rooms[nk] && !seen.has(nk)) { seen.add(nk); q.push(nk); }
          }
        }
        if (hasStart && hasBoss && seen.size === rooms.length) passed++;
      }
      console.log(\`今日种子: \${daily} | 连通性: \${passed}/500 通过\`);
      if (passed !== 500) process.exit(1);
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

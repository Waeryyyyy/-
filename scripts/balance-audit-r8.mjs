/**
 * 《暗夜星烬 · R8》全维度数值平衡核算脚本
 * 基于 roguelike-game-designer（Combat Model / Power Budget / Threat Budget / Economy Flow）
 * 与 roguelike（Act Progression / Scaling Cap / Safe Start）方法论，100% 对齐 GameEngine.ts 真实公式。
 * 用法：node scripts/balance-audit-r8.mjs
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
      import { ENEMY_CONFIGS, ENCOUNTER_RECIPES, getStageEncounterConfig } from './src/game/config/enemies.ts';

      // === 真实公式复刻（对齐 GameEngine.ts:2453~2568 & 3591~3610） ===
      const evalDps = (dmg, interval, crit, critScale = 1.65, shots = 1) =>
        (dmg * shots / Math.max(0.11, interval)) * (1 + Math.min(0.85, crit) * (critScale - 1));

      const stageHpMultCapped = (stage) => Math.min(6.5, getStageEncounterConfig(stage).hpMultiplier);
      const stageDmgMultCapped = (stage) => Math.min(2.2, 1 + (stage - 1) * 0.22);

      // 威胁权重表（roguelike-game-designer §6 Threat Budget）
      const UNIT_ROLE_MULT = {
        slime: 1.0,
        bat: 1.15,
        skeleton: 1.25,
        knight: 1.45,
        acolyte: 1.6,
        drowned_acolyte: 1.75,
        silk_skeleton: 1.45,
        brass_sentinel: 1.35, // 死后 EMP 反伤敌方，略微折抵威胁
        tide_choirist: 1.55,
        prism_eye: 1.75,
        dream_moth: 1.65
      };

      console.log('=== [1] 英雄白板定位（Combat Model）===');
      const refMage = HERO_CONFIGS.find((h) => h.id === 'mage');
      const boss1 = getStageEncounterConfig(1).bossConfig;
      for (const h of HERO_CONFIGS) {
        const dps = evalDps(h.baseDamage, h.fireInterval, h.critChance);
        const effHp = h.maxHp; // 白板无减伤
        const burstScore = dps * 0.65 + effHp * 0.25 + (h.moveSpeed - 180) * 0.4 + (6 - h.skillCooldown) * 4;
        console.log(
          \`\${h.name.padEnd(14)} | HP:\${String(h.maxHp).padStart(3)} | DPS:\${dps.toFixed(1).padStart(5)} | 1层BossTTK:\${(boss1.hp / dps).toFixed(1)}s | 射程:\${h.shotRange.toFixed(2)} | 综合评分:\${burstScore.toFixed(1)}\`
        );
      }

      console.log('\\n=== [2] 全部 11 种非 Boss 怪基础数据 & 角色威胁值（5 老 + 6 新）===');
      const regularIds = ['slime', 'bat', 'skeleton', 'knight', 'acolyte', 'drowned_acolyte', 'silk_skeleton', 'brass_sentinel', 'tide_choirist', 'prism_eye', 'dream_moth'];
      for (const id of regularIds) {
        const c = ENEMY_CONFIGS[id];
        const threat = ((c.baseHp * 0.42 + c.damage * 2.2) * (UNIT_ROLE_MULT[id] || 1));
        const isNew = ['drowned_acolyte','silk_skeleton','brass_sentinel','tide_choirist','prism_eye','dream_moth'].includes(id);
        console.log(
          \`\${(isNew ? '[新]' : '[老]')} \${id.padEnd(16)} \${c.name.padEnd(6)} | HP:\${String(c.baseHp).padStart(3)} | 伤:\${String(c.damage).padStart(2)} | 速:\${String(c.speed).padStart(3)} | 经验:\${String(c.xpValue).padStart(2)} | 威胁值:\${threat.toFixed(1).padStart(5)}\`
        );
      }

      console.log('\\n=== [3] 第 1~9 层缩放上限审计 & 三档构筑 Boss TTK ===');
      // 弱/中/强构筑：假设每层成长来自 upgrades + talents + synergies，估算单发DPS
      // （基准：白板~87 DPS；Lv.4~5弱构筑/Lv.8~10中构筑/成型强构筑）
      const weakDps   = [ 90, 145, 210, 290, 380, 460, 560, 680,  820];
      const medianDps = [125, 215, 330, 465, 610, 760, 920, 1100, 1320];
      const strongDps = [180, 340, 560, 820, 1120,1450,1850,2300, 2850];
      for (let s = 1; s <= 9; s++) {
        const cfg = getStageEncounterConfig(s);
        const rawHpM = cfg.hpMultiplier;
        const capHpM = stageHpMultCapped(s);
        const dmgM = stageDmgMultCapped(s);
        const b = cfg.bossConfig;
        const capFlag = rawHpM > 5.2 ? ' [CAP@5.2!]' : '';
        console.log(
          \`第\${s}层 \${b.name.padEnd(16)} | BossHP:\${String(b.hp).padStart(5)} | 弱/中/强TTK: \${(b.hp/weakDps[s-1]).toFixed(1)}s/\${(b.hp/medianDps[s-1]).toFixed(1)}s/\${(b.hp/strongDps[s-1]).toFixed(1)}s | 怪血倍率:\${rawHpM.toFixed(2)}→\${capHpM.toFixed(2)}\${capFlag} | 怪伤倍率:x\${dmgM.toFixed(2)}\`
        );
      }
      // 第 9 层母神降临度反转窗口
      const b9 = getStageEncounterConfig(9).bossConfig.hp;
      console.log('  -> 第9层母神降临度反转窗口（中位构筑 1320 DPS）：');
      console.log(\`     低降临度 深眠(0.72x): \${(b9 / (1320 * 0.72)).toFixed(1)}s | 重击/蓄能破眠(1.35x): \${(b9 / (1320 * 1.35)).toFixed(1)}s | 高降临度 半醒(1.55x): \${(b9 / (1320 * 1.55)).toFixed(1)}s\`);

      console.log('\\n=== [4] 全部 12 套手写遭遇配方 Threat Budget & 预估清房时长（S1 ×1.0 / S2~4 ×1.4 / S5~9 ×1.3）===');
      // 玩家在房间的有效 AoE/转火利用率约 0.52（走位躲弹 + 目标切换）
      const roomEfficiency = 0.52;
      for (const r of ENCOUNTER_RECIPES) {
        const s = r.minStage;
        const hpM = stageHpMultCapped(s);
        const waveMult = s === 1 ? 1.0 : s <= 4 ? 1.4 : 1.3;
        let totalHp = 0, totalThreat = 0, totalUnits = 0, totalXp = 0;
        for (const g of r.groups) {
          const c = ENEMY_CONFIGS[g.id];
          totalUnits += g.count;
          totalHp += c.baseHp * hpM * g.count;
          totalXp += c.xpValue * g.count;
          totalThreat += ((c.baseHp * hpM * 0.14 + c.damage * stageDmgMultCapped(s) * 1.8) * (UNIT_ROLE_MULT[g.id] || 1)) * g.count;
        }
        const effUnits = Math.round(totalUnits * waveMult);
        const effTotalHp = totalHp * waveMult;
        const effThreat = totalThreat * waveMult;
        const effXp = Math.round(totalXp * waveMult);
        const clearSec = effTotalHp / (medianDps[s - 1] * roomEfficiency);
        const flag = clearSec > 24 ? ' [偏肉!]' : clearSec < 8 ? ' [偏脆!]' : ' [OK]';
        console.log(
          \`[S\${s}] \${r.id.padEnd(16)} | 怪数:\${String(effUnits).padStart(2)} | 总HP:\${String(Math.round(effTotalHp)).padStart(5)} | 威胁值:\${effThreat.toFixed(0).padStart(4)} | 经验:\${String(effXp).padStart(3)} | 预估清房:\${clearSec.toFixed(1).padStart(4)}s\${flag}\`
        );
      }

      console.log('\\n=== [5] 关键道具 Lv1 单体 DPS / 风险收益 Power Budget（以索菲亚白板为基准）===');
      const d0 = evalDps(refMage.baseDamage, refMage.fireInterval, refMage.critChance);
      const itemCases = [
        // [标签, dmgMult, intvMult, critAdd, critScale, shots, ehpDeltaPct, note]
        ['overclock_core (超频芯)',  1.00, 0.83, 0.00, 1.65, 1,  -8, '攻速+20.5%减CD | 放技过热-6HP'],
        ['blood_pact (鲜血契约)',    1.00, 0.75, 0.00, 1.65, 1, -30, '攻速+33% 移速+10% | HP-15/当血-20'],
        ['glass_cannon (琉璃重炮)',  1.50, 1.00, 0.10, 1.65, 1, -45, '伤+50% 暴击+10% | HP-28% 受伤+30%'],
        ['heavy_caliber (铅核巨弹)', 1.48, 1.18, 0.00, 1.65, 1,  -9, '伤+48% 射速×0.85 | 弹速-12% 移速-9%'],
        ['multishot (双子贴脸全中)', 0.82, 1.10, 0.00, 1.65, 2,   0, '贴脸2发全中爆发极高'],
        ['multishot (双子仅中1发)',  0.82, 1.10, 0.00, 1.65, 1,   0, '远距仅中1发明显亏伤'],
        ['crimson_edge (猩红断刃)',  1.08, 1.00, 0.00, 1.90, 1,   0, '伤+8% 暴伤+0.25 穿透+1!'],
        ['pyre_flask (余烬火瓶)',    1.14, 1.00, 0.00, 1.65, 1,   0, '伤+14% | 射程-6%'],
        ['cinder_mantle (灰烬披风)', 1.10, 1.00, 0.00, 1.65, 1,   0, '伤+10% CD-8% +火环'],
        ['volt_capacitor (蓄雷电容)',1.00, 0.92, 0.00, 1.65, 1,   0, '攻速+8.7% +落雷+22%'],
        ['might (狂战徽章)',         1.14, 1.00, 0.00, 1.65, 1,   0, '纯伤+14%'],
        ['tears_up (秘银怀表)',      1.00, 0.89, 0.00, 1.65, 1,   0, '攻速+12.4% 弹速+6%'],
        ['starlight_lens (星光镜)',  1.00, 1.00, 0.07, 1.65, 1,   0, '暴击+7% 射程+18% 弹速+12%'],
        ['range_crit (鹰眼透镜)',    1.00, 1.00, 0.06, 1.65, 1,   0, '暴击+6% 射程+16%'],
        ['cat_eye (猫眼石)',         1.00, 1.00, 0.14, 1.65, 1, -14, '暴击+14% 微追踪 | HP-15'],
        ['iron_bastion (黑铁壁垒)',  1.00, 1.00, 0.00, 1.65, 1, +26, 'HP+18 减伤8% | 移速-5%'],
        ['vitality (生机护符)',      1.00, 1.00, 0.00, 1.65, 1, +20, 'HP+22 | 移速-3%']
      ];
      for (const [label, dm, im, ca, cs, sh, ehp, note] of itemCases) {
        const d = evalDps(refMage.baseDamage * dm, refMage.fireInterval * im, refMage.critChance + ca, cs, sh);
        const pct = (d / d0 - 1) * 100;
        const flag = pct > 22 && ehp >= 0 ? ' [⚠偏强]' : (pct > 38 && ehp > -20 ? ' [⚠超模]' : '');
        console.log(\`\${label.padEnd(24)} | DPS:\${(pct>=0?'+':'') + pct.toFixed(1).padStart(5)}% | EHP:\${(ehp>=0?'+':'') + String(ehp).padStart(3)}% | \${note}\${flag}\`);
      }

      console.log('\\n=== [6] 关键经济账本（1~9 层期望魂晶 / 升级经验）===');
      for (let s = 1; s <= 9; s++) {
        const shards = Math.floor((s * 42) / 3) + (s - 1) * 14 + (s === 9 ? 45 : 0);
        const reqXp = s <= 3 ? 20 + (s - 1) * 18 : 65 + (s - 4) * 22;
        console.log(\`第\${s}层结算期望 | 累杀约\${String(s*42).padStart(3)} | 魂晶约\${String(shards).padStart(3)} | 每级参考XP:\${reqXp}\`);
      }
      console.log('注：当前 weapons.ts 中 TECH_META / TEST_UNLOCK_ALL_TECH = true（测试期默认全解锁）。');
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

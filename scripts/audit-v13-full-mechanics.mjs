/**
 * 《暗夜星烬 · V1.3》剩余全机制专项模拟脚本（只读，不改 src/）
 * 覆盖 5 大未测板块：
 *  1) 三英雄横向对比（圣骑士 Knight / 斥候 Ranger / 秘法师 Mage）
 *  2) 星蚀 0~5 阶完整逐阶梯度（含每阶 +6% 敌伤与全部词条）
 *  3) 群星归位策略博弈（积极镇压星碑 vs 放任高归位 Tier 2/3）
 *  4) 局外魂晶（Shards）经济与总养成局数/时长测算
 *  5) 誓约流派定向保底（×2.8 权重 + 1 保底槽）构筑纯度对比
 * 用法：node scripts/audit-v13-full-mechanics.mjs
 */
import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const bundled = esbuild.buildSync({
  stdin: {
    contents: `
      import {
        HERO_CONFIGS,
        HERO_WEAPON_META_CONFIGS,
        TECH_META_CONFIGS,
        UPGRADE_ITEM_CONFIGS,
        UPGRADE_ITEM_IDS,
        VOW_CONFIGS
      } from './src/game/config/weapons.ts';
      import { META_TALENT_CONFIGS } from './src/game/storage/saveManager.ts';
      import { getStageEncounterConfig } from './src/game/config/enemies.ts';
      import { generateStage } from './src/game/dungeon/dungeonGenerator.ts';

      function mulberry32(seed) {
        let a = seed >>> 0;
        return () => {
          a |= 0;
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      const TIER_0 = new Set([
        'might', 'tears_up', 'range_crit', 'swiftness', 'magnet', 'vitality',
        'multishot', 'cinder_mantle', 'pyre_flask', 'gale_feather', 'iron_bastion',
        'cat_bond', 'piercing', 'ricochet', 'nova_dash'
      ]);
      const TIER_1 = new Set([
        'homing', 'moon_seal', 'boomerang', 'ember_burst', 'chain_bolt',
        'greedy_paw', 'cat_collar', 'hearth_charm'
      ]);
      const TIER_2 = new Set([
        'volt_capacitor', 'orbit_shield', 'crimson_edge', 'starlight_lens',
        'echo_bell', 'cat_overdrive'
      ]);
      const TIER_3 = new Set([
        'greed_curse', 'heavy_caliber', 'blood_pact', 'glass_cannon', 'cat_eye'
      ]);
      const TIER_4 = new Set([
        'tesla_pylon', 'rail_capacitor', 'gravity_well', 'emp_pulse', 'drone_turret', 'overclock_core'
      ]);

      const ITEM_DPS_PER_LV = {
        might: 0.14, tears_up: 0.125, range_crit: 0.05, swiftness: 0.01, magnet: 0.0, vitality: 0.0,
        multishot: 0.18, cinder_mantle: 0.11, pyre_flask: 0.14, gale_feather: 0.08, iron_bastion: 0.0,
        cat_bond: 0.08, piercing: 0.14, ricochet: 0.12, nova_dash: 0.06,
        homing: 0.16, moon_seal: 0.02, boomerang: 0.15, ember_burst: 0.22, chain_bolt: 0.20,
        greedy_paw: 0.02, cat_collar: 0.02, hearth_charm: 0.0,
        volt_capacitor: 0.18, orbit_shield: 0.18, crimson_edge: 0.24, starlight_lens: 0.12,
        echo_bell: 0.16, cat_overdrive: 0.24,
        greed_curse: 0.12, heavy_caliber: 0.28, blood_pact: 0.30, glass_cannon: 0.42, cat_eye: 0.18,
        tesla_pylon: 0.26, rail_capacitor: 0.28, gravity_well: 0.20, emp_pulse: 0.18, drone_turret: 0.24, overclock_core: 0.25
      };

      const xpToNext = (lv) => Math.round(52 + lv * 34 + Math.pow(Math.max(0, lv - 3), 1.65) * 18);

      function effectiveBossDps(rawDps, bossMaxHp) {
        const cap = bossMaxHp * 0.065;
        return rawDps <= cap ? rawDps : cap + (rawDps - cap) * 0.25;
      }

      // 英雄走位与机制修正（反映真实射程、移速、闪避/盾反能力）
      // Knight: HP 130, 射程0.95近身多吃弹但盾反可挡弹 -> 受击系数 1.00
      // Ranger: HP 92, 射程1.15高移速215+3s翻滚无敌 -> 受击系数 0.78
      // Mage:   HP 104, 远射程+法阵控场 -> 受击系数 0.86
      const HERO_EVADE_FACTOR = { knight: 1.00, ranger: 0.78, mage: 0.86 };

      function simulateV13(seed, opts) {
        const {
          heroId = 'knight',
          profile = 'mid',       // 'fresh' | 'mid' | 'endgame' | 'maxed'
          ascension = 0,         // 0..5
          skill = 'average',     // 'average' | 'veteran'
          vow = 'none',
          cleanseObelisk = true, // true=积极镇压星碑, false=放任高归位贪婪流
          vowBiasMode = 'v13'    // 'v122' (×1.85 无保底) | 'v13' (×2.8 + 1保底槽)
        } = opts;

        const rng = mulberry32(seed);
        const hero = HERO_CONFIGS.find((h) => h.id === heroId) || HERO_CONFIGS[0];
        const baseDps = (hero.baseDamage / hero.fireInterval) * (1 + hero.critChance * 0.65);

        const profMap = {
          fresh:   { talentLv: 0, weaponLv: 0, tiers: [TIER_0], techCount: 0 },
          mid:     { talentLv: 2, weaponLv: 2, tiers: [TIER_0, TIER_1], techCount: 0 },
          endgame: { talentLv: 4, weaponLv: 4, tiers: [TIER_0, TIER_1, TIER_2, TIER_3, TIER_4], techCount: 2 },
          maxed:   { talentLv: 5, weaponLv: 5, tiers: [TIER_0, TIER_1, TIER_2, TIER_3, TIER_4], techCount: 3 }
        };
        const P = profMap[profile];
        const unlockedPool = UPGRADE_ITEM_IDS.filter((id) => P.tiers.some((s) => s.has(id)));
        const defIds = new Set(['vitality', 'iron_bastion', 'hearth_charm', 'cat_collar', 'moon_seal']);

        let maxHp = hero.maxHp + P.talentLv * 15;
        let hp = maxHp;
        let sanity = ascension >= 2 ? 85 : 100;
        let alignment = 0;
        let ember = vow === 'none' ? 25 : 0;
        let keys = vow === 'none' ? 1 : 0;
        let level = 1;
        let xp = 0;
        let vowRank = 1;
        let shopRelicBought = 0;
        let totalUpgrades = 0;
        let vowMatchUpgrades = 0;
        let totalShards = 0;
        let maxAlign = 0;
        let totalKills = 0;

        const owned = {};
        for (const id of UPGRADE_ITEM_IDS) owned[id] = 0;

        const hitsPerRoomBase = (skill === 'average' ? 0.92 : 0.45) * (HERO_EVADE_FACTOR[heroId] || 1.0);
        const hitsPerBossBase = (skill === 'average' ? 2.50 : 1.15) * (HERO_EVADE_FACTOR[heroId] || 1.0);
        const invulnFactor = 1.16;

        const vowCfg = VOW_CONFIGS[vow];
        const vowArchs = vowCfg ? vowCfg.boostedArchetypes : [];

        const weightedSample = (pool) => {
          let totalW = 0;
          const ws = pool.map((id) => {
            const cfg = UPGRADE_ITEM_CONFIGS[id];
            let w = 1;
            if (vowArchs.length && cfg.archetype && vowArchs.includes(cfg.archetype)) {
              w *= vowBiasMode === 'v13' ? 2.8 : 1.85;
            }
            if ((hp / maxHp < 0.70 || unlockedPool.length >= 30) && defIds.has(id)) {
              w *= 2.0;
            }
            totalW += w;
            return w;
          });
          let r = rng() * totalW;
          for (let i = 0; i < pool.length; i++) {
            r -= ws[i];
            if (r <= 0) return pool[i];
          }
          return pool[pool.length - 1];
        };

        const pickUpgrade = (curStage) => {
          const candidates = unlockedPool.filter((id) => {
            if (owned[id] >= UPGRADE_ITEM_CONFIGS[id].maxLevel) return false;
            if (vow === 'observatory' && UPGRADE_ITEM_CONFIGS[id].category === 'curse') return false;
            return true;
          });
          if (!candidates.length) return;

          // 生成 3 个选项：V1.3 模式下槽位 0 保底偏向当前誓约流派
          const offers = [];
          if (vowBiasMode === 'v13' && vowArchs.length) {
            const vowPool = candidates.filter((id) => {
              const cfg = UPGRADE_ITEM_CONFIGS[id];
              return (cfg.archetype && vowArchs.includes(cfg.archetype)) || (cfg.tags && cfg.tags.some((t) => vowArchs.includes(t)));
            });
            if (vowPool.length) offers.push(vowPool[Math.floor(rng() * vowPool.length)]);
          }
          while (offers.length < 3) {
            offers.push(weightedSample(candidates));
          }

          let best = offers[0];
          let bestScore = -999;
          for (const c of offers) {
            let sc = (ITEM_DPS_PER_LV[c] || 0.05);
            const cfg = UPGRADE_ITEM_CONFIGS[c];
            if (vowArchs.length && cfg.archetype && vowArchs.includes(cfg.archetype)) sc += 0.08; // 玩家倾向走对应誓约流派
            if (defIds.has(c)) sc += (hp / maxHp < 0.72 || curStage <= 3) ? 0.26 : 0.12;
            if (c === 'glass_cannon') {
              if (curStage <= 4 || maxHp < 140 || owned.glass_cannon >= 1) sc = -0.5;
              else sc = 0.25;
            }
            if (sc > bestScore) { best = c; bestScore = sc; }
          }
          owned[best]++;
          totalUpgrades++;
          const bcfg = UPGRADE_ITEM_CONFIGS[best];
          if (vowArchs.length && ((bcfg.archetype && vowArchs.includes(bcfg.archetype)) || (bcfg.tags && bcfg.tags.some((t) => vowArchs.includes(t))))) {
            vowMatchUpgrades++;
          }
          if (best === 'vitality') { maxHp += 22; hp += 22; }
          if (best === 'iron_bastion') { maxHp += 18; hp += 18; }
          if (best === 'glass_cannon') { maxHp = Math.max(55, Math.round(maxHp * 0.80)); hp = Math.min(hp, maxHp); }
        };

        const computeDps = () => {
          const metaMult = (1 + P.talentLv * 0.08) * (1 + P.weaponLv * 0.07);
          let itemMult = 1.0;
          for (const [id, lv] of Object.entries(owned)) {
            if (lv > 0) itemMult += (ITEM_DPS_PER_LV[id] || 0.06) * lv;
          }
          const synMult = 1.0 + (totalUpgrades >= 12 ? 0.10 : 0) + (totalUpgrades >= 22 ? 0.15 : 0);
          let vowMult = 1.0;
          if (vow === 'ember') vowMult = 1.14 + Math.max(0, 1 - hp / maxHp) * 0.42 + (vowRank >= 3 && hp / maxHp <= 0.45 ? 0.25 : 0);
          else if (vow === 'storm') vowMult = 1.14 + (vowRank >= 2 ? 0.10 : 0) + (vowRank >= 3 ? 0.10 : 0);
          else if (vow === 'observatory') {
            const techDps = 0.22 + (vowRank >= 2 ? 0.12 : 0) + (vowRank >= 3 ? 0.12 : 0);
            vowMult = 1.0 + (sanity < 50 ? techDps * 0.70 : techDps);
          } else if (vow === 'none') {
            vowMult = 1.0 + (vowRank >= 2 ? Math.min(0.30, Math.floor(ember / 30) * 0.06) : 0);
          }
          const sanMult = sanity >= 70 ? 1.03 : sanity >= 35 ? 1.12 : 1.25;
          return baseDps * metaMult * itemMult * synMult * vowMult * sanMult;
        };

        const stageCleared = [false, false, false, false, false, false, false, false, false];
        const ascDmgMult = 1 + ascension * 0.06; // 每阶 +6% 敌伤
        const ascBulletThreat = ascension >= 1 ? 1.10 : 1.0;
        const ascShardMult = 1 + ascension * 0.25;

        for (let stage = 1; stage <= 9; stage++) {
          const layout = generateStage(stage, 'fm-' + seed + '-' + stage);
          const enc = getStageEncounterConfig(stage);
          const rooms = Object.values(layout.rooms);
          const combatRooms = rooms.filter((r) => r.type === 'combat' || r.type === 'cursed').length;
          const hasTreasure = rooms.some((r) => r.type === 'treasure');
          const hasShrine = rooms.some((r) => r.type === 'shrine');
          const hasCatDen = rooms.some((r) => r.type === 'cat_den');
          const hasSecret = rooms.some((r) => r.type === 'secret');
          const hasCursed = rooms.some((r) => r.type === 'cursed');

          const rawDmgMult = Math.min(2.35, 1 + (stage - 1) * 0.20 + (stage >= 4 ? 0.10 : 0) + (stage >= 7 ? 0.10 : 0)) * ascDmgMult;
          const baseEnemyDmg = (12 + stage * 1.6) * rawDmgMult;
          const dr = Math.min(0.35, (owned.iron_bastion || 0) * 0.08);
          const sanDmgTakenMult = sanity < 35 ? 1.22 : 1.0;
          const vowDmgTakenMult = vow === 'storm' ? 1.06 : 1.0;
          const glassMult = (owned.glass_cannon || 0) > 0 ? 1.20 : 1.0;

          const applyHeal = (amt, source) => {
            if (amt <= 0) return;
            let mult = 1.0;
            if (vow === 'ember' && (source === 'crate' || source === 'mob' || source === 'cat_den')) mult *= 0.50;
            if (ascension >= 2 && (source === 'shrine' || source === 'cat_den')) mult *= 0.75;
            hp = Math.min(maxHp, hp + Math.round(amt * mult));
          };

          let combatIdx = 0;
          const eliteRate = ascension >= 1 ? 0.37 : 0.22;
          for (let r = 0; r < combatRooms; r++) {
            combatIdx++;
            const isElite = rng() < eliteRate;
            const isCursedRoom = hasCursed && r === combatRooms - 1;

            const baseDrain = stage <= 3 ? 0.6 : stage <= 6 ? 1.3 : 2.0;
            sanity = Math.max(0, sanity - baseDrain * (alignment >= 50 ? 1.20 : 1.0));
            if (isCursedRoom) sanity = Math.max(0, sanity - 8);

            alignment = Math.min(100, alignment + (ascension >= 4 ? 5.6 : 4.0));
            if (cleanseObelisk && rng() < 0.40 && alignment >= 30) alignment = Math.max(0, alignment - 15);
            maxAlign = Math.max(maxAlign, alignment);

            // 群星归位 Tier 2/3 威胁放大（双词缀精英、敌弹速度 +20%、星蚀突袭）
            const alignThreat = alignment >= 75 ? 1.30 : alignment >= 50 ? 1.15 : 1.0;
            const alignShardBonus = alignment >= 75 ? 1.40 : alignment >= 50 ? 1.25 : 1.0;
            const doubleCursedElite = (isCursedRoom && ascension >= 5) ? 1.35 : 1.0;

            const curDps = computeDps();
            const expectedClearDps = 95 * Math.pow(1.36, stage - 1);
            const dpsRatio = Math.max(0.55, Math.min(1.65, expectedClearDps / curDps));
            const expectedHits = hitsPerRoomBase * dpsRatio * invulnFactor * ascBulletThreat * alignThreat * doubleCursedElite * (isElite ? 1.45 : 1.0) * (isCursedRoom ? 1.35 : 1.0);
            const hits = Math.floor(expectedHits) + (rng() < (expectedHits % 1) ? 1 : 0);

            for (let h = 0; h < hits; h++) {
              let dmg = baseEnemyDmg * (1 - dr) * sanDmgTakenMult * vowDmgTakenMult * glassMult;
              if (h === 0 && (owned.moon_seal || 0) > 0) dmg *= 0.5;
              if (h === 0 && (owned.cat_collar || 0) > 0 && combatIdx % 2 === 1) {
                applyHeal(owned.cat_collar === 1 ? 8 : 14, 'relic');
              }
              hp -= dmg;
              sanity = Math.max(0, sanity - (stage <= 3 ? 1.2 : stage <= 6 ? 2.5 : 3.8));
            }

            if (vow === 'ember' && isElite) applyHeal(6, 'vow_siphon');
            if ((owned.hearth_charm || 0) > 0 && combatIdx % 2 === 0) applyHeal([0, 5, 9, 13][owned.hearth_charm], 'relic');

            const mobs = enc.enemyCountMin + Math.floor(rng() * (enc.enemyCountMax - enc.enemyCountMin + 1));
            totalKills += mobs;
            const crates = 3 + Math.floor(rng() * 3);
            for (let c = 0; c < crates; c++) {
              if (rng() < 0.07) applyHeal(20, 'crate');
              if (rng() < 0.16) ember += 3 + Math.floor(rng() * 3);
            }
            for (let m = 0; m < mobs; m++) {
              if (rng() < 0.015) applyHeal(22, 'mob');
              if (rng() < 0.12) ember += 2 + Math.floor(rng() * 5);
              xp += (10 + stage * 2.5) * (1 + P.talentLv * 0.12);
            }
            while (xp >= xpToNext(level)) {
              xp -= xpToNext(level);
              level++;
              pickUpgrade(stage);
            }

            if (isElite) {
              ember += 6 + (vow === 'none' ? 5 : 0);
              totalShards += Math.round(4 * alignShardBonus * ascShardMult);
              if (rng() < 0.20) sanity = Math.min(100, sanity + 12);
              if (rng() < 0.12) pickUpgrade(stage);
            }
            if (hits === 0) {
              ember += 8;
              totalShards += Math.round(3 * ascShardMult);
              if (rng() < 0.12) pickUpgrade(stage);
            }
            if (isCursedRoom && rng() < 0.65) pickUpgrade(stage);
            if (hp <= 0) break;
          }
          if (hp <= 0) break;

          if (hasTreasure) {
            if (stage >= 4 && rng() < 0.50) {
              if (keys > 0) { keys--; pickUpgrade(stage); }
              else if (ember >= 15) { ember -= 15; pickUpgrade(stage); }
            } else {
              pickUpgrade(stage);
            }
          }
          if (hasShrine) {
            if (hp / maxHp < 0.68) applyHeal(maxHp * 0.25, 'shrine');
            else if (hp / maxHp > 0.85 && rng() < 0.45) { hp -= hp * 0.28; pickUpgrade(stage); }
            else if (cleanseObelisk && ember >= 15 && alignment >= 40) { ember -= 15; alignment = Math.max(0, alignment - 20); }
          }
          if (hasCatDen && rng() < 0.68) { applyHeal(12, 'cat_den'); sanity = Math.min(100, sanity + 18); }
          if (hasSecret) { ember += 5; if (rng() < 0.35) keys++; }

          const shopDiscount = (vow === 'none' ? 0.85 : 1.0) * (ascension >= 4 ? 1.20 : 1.0);
          const soupCost = Math.round(18 * shopDiscount);
          if (hp / maxHp < 0.65 && ember >= soupCost) { ember -= soupCost; applyHeal(maxHp * 0.35, 'shop'); }
          const incenseCost = Math.round(16 * shopDiscount);
          if (sanity < 45 && ember >= incenseCost) { ember -= incenseCost; sanity = Math.min(100, sanity + 35); }
          const relicCost = Math.round((60 + 25 * shopRelicBought) * shopDiscount);
          if (ember >= relicCost) { ember -= relicCost; shopRelicBought++; pickUpgrade(stage); }

          // Boss 战
          const bossHp = enc.bossConfig.hp * (ascension >= 3 ? 1.35 : 1.0) * (stage === 9 && alignment >= 50 ? 1.18 : 1.0);
          const effDps = effectiveBossDps(computeDps(), bossHp);
          const ttk = bossHp / Math.max(40, effDps);
          const alignBossThreat = alignment >= 75 ? 1.20 : 1.0;
          const bossHitsExp = hitsPerBossBase * (ttk / 18) * invulnFactor * ascBulletThreat * alignBossThreat * (ascension >= 3 ? 1.15 : 1.0);
          const bossHits = Math.floor(bossHitsExp) + (rng() < (bossHitsExp % 1) ? 1 : 0);
          for (let h = 0; h < bossHits; h++) {
            const dmg = baseEnemyDmg * 1.25 * (1 - dr) * sanDmgTakenMult * vowDmgTakenMult * glassMult;
            hp -= dmg;
            sanity = Math.max(0, sanity - (stage <= 3 ? 1.2 : stage <= 6 ? 2.5 : 3.8));
          }
          if (hp <= 0) break;

          stageCleared[stage - 1] = true;
          ember += 16;
          pickUpgrade(stage);
          sanity = Math.min(100, sanity + 20);
          applyHeal(Math.min(20, (maxHp - hp) * 0.20), 'stage_clear');
          sanity = Math.max(0, sanity - P.techCount * 3);
          if (stage === 3 || stage === 6) vowRank++;
          totalShards += Math.round((12 + stage * 3) * (alignment >= 75 ? 1.40 : alignment >= 50 ? 1.25 : 1.0) * ascShardMult);
        }

        // 结算魂晶（击杀 + 通关奖励）
        const clearedStages = stageCleared.filter(Boolean).length;
        totalShards += Math.round((Math.floor(totalKills / 12) + (stageCleared[8] ? 45 : 0)) * ascShardMult);

        return {
          act1: stageCleared[2], act2: stageCleared[5], act3: stageCleared[8],
          clearedStages, totalShards, maxAlign,
          vowPurity: totalUpgrades > 0 ? vowMatchUpgrades / totalUpgrades : 0
        };
      }

      function batch(label, opts, N = 600) {
        const res = [];
        for (let i = 0; i < N; i++) res.push(simulateV13(300000 + i * 7919, opts));
        const a1 = (res.filter((r) => r.act1).length / N * 100).toFixed(1);
        const a2 = (res.filter((r) => r.act2).length / N * 100).toFixed(1);
        const a3 = (res.filter((r) => r.act3).length / N * 100).toFixed(1);
        const sh = mean(res.map((r) => r.totalShards)).toFixed(0);
        const al = mean(res.map((r) => r.maxAlign)).toFixed(0);
        const pu = (mean(res.map((r) => r.vowPurity)) * 100).toFixed(1);
        console.log(\`\${label.padEnd(32)} | 通关(M1/M2/M3): \${a1.padStart(5)}% / \${a2.padStart(5)}% / \${a3.padStart(5)}% | 均魂晶:\${sh.padStart(4)} | 峰归位:\${al.padStart(3)}% | 誓约纯度:\${pu.padStart(5)}%\`);
      }

      console.log('=== [1] 三英雄横向对比（V1.3 校准版，普通玩家，无誓之誓）===');
      for (const h of HERO_CONFIGS) {
        console.log(\`  英雄档案: \${h.id} (\${h.name}) | HP=\${h.maxHp} 伤=\${h.baseDamage} 射速=\${h.fireInterval}s 暴击=\${h.critChance} 移速=\${h.moveSpeed}\`);
      }
      for (const prof of ['fresh', 'mid', 'endgame']) {
        for (const hid of ['knight', 'ranger', 'mage']) {
          batch(\`\${prof.padEnd(7)} · \${hid}\`, { heroId: hid, profile: prof, skill: 'average', vow: 'none' });
        }
      }

      console.log('\\n=== [2] 星蚀 0~5 阶完整逐阶梯度（满级档 Lv5，每阶+6%敌伤，普通 vs 老手）===');
      for (let asc = 0; asc <= 5; asc++) {
        batch(\`星蚀 \${asc} 阶 · 普通玩家\`, { heroId: 'knight', profile: 'maxed', ascension: asc, skill: 'average', vow: 'none' });
      }
      for (let asc = 3; asc <= 5; asc++) {
        batch(\`星蚀 \${asc} 阶 · 老手玩家\`, { heroId: 'knight', profile: 'maxed', ascension: asc, skill: 'veteran', vow: 'none' });
      }

      console.log('\\n=== [3] 群星归位策略博弈（积极镇压星碑 vs 放任高归位贪婪流，星蚀 2 阶普通）===');
      batch('积极镇压星碑 (控归位 <50%)', { heroId: 'knight', profile: 'maxed', ascension: 2, skill: 'average', cleanseObelisk: true });
      batch('放任高归位 (贪 +40% 魂晶)',  { heroId: 'knight', profile: 'maxed', ascension: 2, skill: 'average', cleanseObelisk: false });

      console.log('\\n=== [4] 誓约流派定向纯度对比（V1.2.2 ×1.85 无保底 vs V1.3 ×2.8 + 1保底槽）===');
      for (const v of ['ember', 'storm', 'observatory']) {
        batch(\`V1.2.2权重 · 誓约[\${v}]\`, { heroId: 'knight', profile: 'endgame', vow: v, vowBiasMode: 'v122' });
        batch(\`V1.3保底槽 · 誓约[\${v}]\`, { heroId: 'knight', profile: 'endgame', vow: v, vowBiasMode: 'v13' });
      }

      console.log('\\n=== [5] 局外魂晶总需求账本（全天赋 + 全武器 + 禁械 + 圣物买断）===');
      let talentTotal = 0;
      for (const t of META_TALENT_CONFIGS) {
        for (let lv = 0; lv < t.maxLevel; lv++) talentTotal += t.baseCost + lv * t.costStep;
      }
      let weaponTotal = 0;
      for (const w of Object.values(HERO_WEAPON_META_CONFIGS)) {
        if (Array.isArray(w.costs)) weaponTotal += w.costs.reduce((a, b) => a + b, 0);
        else if (Array.isArray(w.levels)) weaponTotal += w.levels.reduce((a, b) => a + (b.cost || 0), 0);
      }
      let techTotal = 0;
      for (const tc of Object.values(TECH_META_CONFIGS)) {
        if (Array.isArray(tc.shardCosts)) techTotal += tc.shardCosts.reduce((a, b) => a + b, 0);
        else if (Array.isArray(tc.costs)) techTotal += tc.costs.reduce((a, b) => a + b, 0);
      }
      const relicBuyoutEst = 40 + 50 + 60 + 90 + 100 + 120; // 可魂晶买断的 6 件双通道圣物
      console.log(\`  5 项局外天赋升满(Lv.5)总魂晶: \${talentTotal}\`);
      console.log(\`  3 把英雄武器升满(Lv.5)总魂晶: \${weaponTotal || '(见配置)'}\`);
      console.log(\`  6 件禁械研发升满总魂晶:       \${techTotal || '(见配置)'}\`);
      console.log(\`  圣物契约墙魂晶买断合计:       \${relicBuyoutEst}\`);
      console.log(\`  => 若单局星蚀0~2均值 ~320~420 魂晶，从0到全天赋满级约需 \${(talentTotal / 340).toFixed(1)} 局，全内容深度毕业约 15~25 局（8~13 小时）\`);
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

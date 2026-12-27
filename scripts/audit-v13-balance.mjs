/**
 * 《暗夜星烬 · V1.3》校准版全维度只读蒙特卡洛数值模拟脚本
 * 严禁修改 src/；直接通过 esbuild 导入真实配置与地牢生成器进行 100% 同源测算。
 * 对比：V1.2.2 基线 vs V1.3 原案 vs V1.3 校准版（修复 5 大模拟隐患后）
 * 用法：node scripts/audit-v13-balance.mjs
 */
import esbuild from 'esbuild';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const bundled = esbuild.buildSync({
  stdin: {
    contents: `
      import { HERO_CONFIGS, UPGRADE_ITEM_CONFIGS, UPGRADE_ITEM_IDS } from './src/game/config/weapons.ts';
      import { ENEMY_CONFIGS, getStageEncounterConfig } from './src/game/config/enemies.ts';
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

      const pct = (arr, p) => {
        if (!arr.length) return 0;
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * p)))];
      };
      const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      // === 40 件遗物分层（已修正 multishot ID，40/40 完整覆蓋） ===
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

      // 对齐 GameEngine.ts V1.2 真实 xpToNext 曲线（9层自然升级约 15.6 次）
      const xpToNext = (lv) => Math.round(52 + lv * 34 + Math.pow(Math.max(0, lv - 3), 1.65) * 18);

      function effectiveBossDps(rawDps, bossMaxHp, capPct, overflow) {
        if (capPct <= 0) return rawDps * 0.94;
        const softCapPerSec = bossMaxHp * capPct;
        if (rawDps <= softCapPerSec) return rawDps;
        return softCapPerSec + (rawDps - softCapPerSec) * overflow;
      }

      function simulateRun(seed, opts) {
        const {
          preset,         // 'v122' | 'v13_draft' | 'v13_cal'
          profile,        // 'fresh' | 'mid' | 'endgame' | 'asc3' | 'asc5'
          skill = 'average',
          vow = 'none'
        } = opts;

        const rng = mulberry32(seed);
        const hero = HERO_CONFIGS[0];
        const baseDps = (hero.baseDamage / hero.fireInterval) * (1 + hero.critChance * 0.65);

        const profMap = {
          fresh:   { talentLv: 0, weaponLv: 0, tiers: [TIER_0], asc: 0, techCount: 0 },
          mid:     { talentLv: 2, weaponLv: 2, tiers: [TIER_0, TIER_1], asc: 0, techCount: 0 },
          endgame: { talentLv: 4, weaponLv: 4, tiers: [TIER_0, TIER_1, TIER_2, TIER_3, TIER_4], asc: 0, techCount: 2 },
          asc3:    { talentLv: 5, weaponLv: 5, tiers: [TIER_0, TIER_1, TIER_2, TIER_3, TIER_4], asc: 3, techCount: 3 },
          asc5:    { talentLv: 5, weaponLv: 5, tiers: [TIER_0, TIER_1, TIER_2, TIER_3, TIER_4], asc: 5, techCount: 3 }
        };
        const P = profMap[profile];
        const unlockedPool = preset === 'v122'
          ? UPGRADE_ITEM_IDS.filter((id) => !TIER_4.has(id) && id !== 'moon_seal' && id !== 'echo_bell' && id !== 'greedy_paw')
          : UPGRADE_ITEM_IDS.filter((id) => P.tiers.some((s) => s.has(id)));

        const isV13 = preset !== 'v122';
        const isCal = preset === 'v13_cal';

        let maxHp = hero.maxHp + P.talentLv * 15;
        let hp = maxHp;
        let sanity = P.asc >= 2 ? 85 : 100;
        let alignment = 0;
        let ember = isV13 && vow === 'none' ? 25 : (preset === 'v122' && vow === 'none' ? 15 : 0);
        let keys = isV13 && vow === 'none' ? 1 : 0;
        let level = 1;
        let xp = 0;
        let vowRank = 1;
        let shopRelicBought = 0;
        let totalFreeChests = 0;
        let totalUpgrades = 0;
        let minSanity = sanity;

        const owned = {};
        for (const id of UPGRADE_ITEM_IDS) owned[id] = 0;

        const hitsPerRoomBase = skill === 'novice' ? 1.50 : skill === 'average' ? 0.92 : 0.45;
        const hitsPerBossBase = skill === 'novice' ? 4.0 : skill === 'average' ? 2.5 : 1.15;
        const invulnFactor = isV13 ? 1.16 : 1.0;

        const pickUpgrade = (curStage) => {
          const candidates = unlockedPool.filter((id) => {
            if (owned[id] >= UPGRADE_ITEM_CONFIGS[id].maxLevel) return false;
            if (isV13 && vow === 'observatory' && UPGRADE_ITEM_CONFIGS[id].category === 'curse') return false;
            return true;
          });
          if (!candidates.length) return;
          // 理性玩家选牌 + 防池稀释兜底：低血或全池扩张时，防御/续航类保底权重 ×2.0
          const defIds = new Set(['vitality', 'iron_bastion', 'hearth_charm', 'cat_collar', 'moon_seal']);
          const drawOne = () => {
            if (isCal && (hp / maxHp < 0.70 || unlockedPool.length >= 30) && rng() < 0.28) {
              const defs = candidates.filter((id) => defIds.has(id));
              if (defs.length) return defs[Math.floor(rng() * defs.length)];
            }
            return candidates[Math.floor(rng() * candidates.length)];
          };
          let best = drawOne();
          let bestScore = -999;
          for (let k = 0; k < 3; k++) {
            const c = drawOne();
            let sc = (ITEM_DPS_PER_LV[c] || 0.05);
            if (defIds.has(c)) {
              sc += (hp / maxHp < 0.72 || curStage <= 3) ? 0.26 : 0.12;
            }
            if (c === 'glass_cannon') {
              if (curStage <= 4 || maxHp < 155 || owned.glass_cannon >= 1) sc = -0.5;
              else sc = 0.25;
            }
            if (sc > bestScore) { best = c; bestScore = sc; }
          }
          owned[best]++;
          totalUpgrades++;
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
          if (isV13) {
            if (vow === 'ember') {
              const missingPct = Math.max(0, 1 - hp / maxHp);
              vowMult = 1.14 + missingPct * 0.42 + (vowRank >= 3 && hp / maxHp <= 0.45 ? 0.25 : 0);
            } else if (vow === 'storm') {
              vowMult = 1.14 + (vowRank >= 2 ? 0.10 : 0) + (vowRank >= 3 ? 0.10 : 0);
            } else if (vow === 'observatory') {
              const techDps = 0.22 + (vowRank >= 2 ? 0.12 : 0) + (vowRank >= 3 ? 0.12 : 0);
              vowMult = 1.0 + (sanity < 50 ? techDps * 0.70 : techDps);
            } else if (vow === 'none') {
              vowMult = 1.0 + (vowRank >= 2 ? Math.min(0.30, Math.floor(ember / 30) * 0.06) : 0);
            }
          } else if (vow === 'ember') {
            vowMult = 1.08;
          }

          let sanMult = 1.0;
          if (isV13) {
            if (sanity >= 70) sanMult = 1.03;
            else if (sanity >= 35) sanMult = 1.12;
            else sanMult = 1.25;
          }
          return baseDps * metaMult * itemMult * synMult * vowMult * sanMult;
        };

        const stageCleared = [false, false, false, false, false, false, false, false, false];
        const bossTtks = [];

        for (let stage = 1; stage <= 9; stage++) {
          const layout = generateStage(stage, 'cal-' + seed + '-' + stage);
          const enc = getStageEncounterConfig(stage);
          const rooms = Object.values(layout.rooms);
          const combatRooms = rooms.filter((r) => r.type === 'combat' || r.type === 'cursed').length;
          const hasTreasure = rooms.some((r) => r.type === 'treasure');
          const hasShrine = rooms.some((r) => r.type === 'shrine');
          const hasCatDen = rooms.some((r) => r.type === 'cat_den');
          const hasSecret = rooms.some((r) => r.type === 'secret');
          const hasCursed = rooms.some((r) => r.type === 'cursed');

          const rawDmgMult = isCal
            ? Math.min(2.35, 1 + (stage - 1) * 0.20 + (stage >= 4 ? 0.10 : 0) + (stage >= 7 ? 0.10 : 0))
            : isV13
              ? Math.min(2.8, 1 + (stage - 1) * 0.24 + (stage >= 4 ? 0.15 : 0) + (stage >= 7 ? 0.15 : 0))
              : Math.min(2.2, 1 + (stage - 1) * 0.22);
          const baseEnemyDmg = (12 + stage * 1.6) * rawDmgMult;

          const dr = Math.min(0.35, (owned.iron_bastion || 0) * 0.08 + (preset === 'v13_draft' && vow === 'observatory' && vowRank >= 3 ? 0.12 : 0));
          const sanDmgTakenMult = isV13 && sanity < 35 ? 1.22 : 1.0;
          const vowDmgTakenMult = isV13 && vow === 'storm' ? 1.06 : (preset === 'v122' && vow === 'storm' ? 1.15 : 1.0);
          const glassMult = (owned.glass_cannon || 0) > 0 ? (isCal ? 1.20 : 1.28) : 1.0;

          const applyHeal = (amt, source) => {
            if (amt <= 0) return;
            let mult = 1.0;
            if (preset === 'v13_draft' && vow === 'ember') {
              if (source === 'crate' || source === 'mob' || source === 'cat_den') return;
            } else if (isCal && vow === 'ember') {
              // 校准版烬火戒律：烤肉/猫窝治疗减半（-50%），不再完全清零，改配击杀精英余温汲血
              if (source === 'crate' || source === 'mob' || source === 'cat_den') mult *= 0.50;
            } else if (preset === 'v122' && vow === 'ember') {
              mult *= 0.8;
            }
            if (P.asc >= 2 && (source === 'shrine' || source === 'cat_den')) mult *= 0.75;
            hp = Math.min(maxHp, hp + Math.round(amt * mult));
          };

          let combatIdx = 0;
          const eliteRate = P.asc >= 1 ? 0.37 : 0.22;
          for (let r = 0; r < combatRooms; r++) {
            combatIdx++;
            const isElite = rng() < eliteRate;
            const isCursedRoom = hasCursed && r === combatRooms - 1;

            // 心智进房侵蚀（校准版降为温和有压区间）
            if (preset === 'v13_draft') {
              sanity = Math.max(0, sanity - (stage <= 3 ? 1 : stage <= 6 ? 2 : 3) * (alignment >= 50 ? 1.25 : 1.0));
              if (isCursedRoom) sanity = Math.max(0, sanity - 12);
            } else if (isCal) {
              const baseDrain = stage <= 3 ? 0.6 : stage <= 6 ? 1.3 : 2.0;
              sanity = Math.max(0, sanity - baseDrain * (alignment >= 50 ? 1.20 : 1.0));
              if (isCursedRoom) sanity = Math.max(0, sanity - 8);
            } else if (stage >= 2) {
              sanity = Math.max(0, sanity - 2.0);
            }

            alignment = Math.min(100, alignment + (P.asc >= 4 ? 5.6 : 4.0));
            if (rng() < 0.40 && alignment >= 35) alignment = Math.max(0, alignment - 15);

            const curDps = computeDps();
            const expectedClearDps = 95 * Math.pow(1.36, stage - 1);
            const dpsRatio = Math.max(0.55, Math.min(1.65, expectedClearDps / curDps));
            const expectedHits = hitsPerRoomBase * dpsRatio * invulnFactor * (isElite ? 1.45 : 1.0) * (isCursedRoom ? 1.35 : 1.0);
            const hits = Math.floor(expectedHits) + (rng() < (expectedHits % 1) ? 1 : 0);

            for (let h = 0; h < hits; h++) {
              let dmg = baseEnemyDmg * (1 - dr) * sanDmgTakenMult * vowDmgTakenMult * glassMult;
              if (h === 0 && (owned.moon_seal || 0) > 0) dmg *= 0.5;
              if (h === 0 && (owned.cat_collar || 0) > 0) {
                const ready = isV13 ? (combatIdx % 2 === 1) : true;
                if (ready) applyHeal(isV13 ? (owned.cat_collar === 1 ? 8 : 14) : owned.cat_collar * 12, 'relic');
              }
              hp -= dmg;
              if (preset === 'v13_draft') sanity = Math.max(0, sanity - (stage <= 3 ? 2 : stage <= 6 ? 4 : 6));
              else if (isCal) sanity = Math.max(0, sanity - (stage <= 3 ? 1.2 : stage <= 6 ? 2.5 : 3.8));
              else if (stage >= 2) sanity = Math.max(0, sanity - 3);
            }

            if (isCal && vow === 'ember' && isElite) applyHeal(6, 'vow_siphon'); // 校准版烬火击杀精英汲血

            if ((owned.hearth_charm || 0) > 0) {
              const ready = isV13 ? (combatIdx % 2 === 0) : true;
              if (ready) applyHeal(isV13 ? [0, 5, 9, 13][owned.hearth_charm] : owned.hearth_charm * 6, 'relic');
            }

            const mobs = enc.enemyCountMin + Math.floor(rng() * (enc.enemyCountMax - enc.enemyCountMin + 1));
            const crates = 3 + Math.floor(rng() * 3);
            for (let c = 0; c < crates; c++) {
              if (rng() < (isV13 ? 0.07 : 0.22)) applyHeal(isV13 ? 20 : 28, 'crate');
              if (rng() < 0.16) ember += 3 + Math.floor(rng() * 3);
            }
            for (let m = 0; m < mobs; m++) {
              if (rng() < (isV13 ? 0.015 : 0.03)) applyHeal(isV13 ? 22 : 32, 'mob');
              if (rng() < 0.12) ember += 2 + Math.floor(rng() * 5);
              xp += (10 + stage * 2.5) * (1 + P.talentLv * 0.12);
            }
            while (xp >= xpToNext(level)) {
              xp -= xpToNext(level);
              level++;
              pickUpgrade(stage);
            }

            // 精英/无伤/诅咒宝箱（校准版：精英15%、无伤15%、鱼干偶发掉落回San）
            if (isElite) {
              ember += 6;
              if (isV13 && vow === 'none') ember += 5;
              if (isCal && rng() < 0.20) sanity = Math.min(100, sanity + 12); // 精英偶掉鱼干
              const eliteChestProb = preset === 'v122' ? 1.0 : (isCal ? 0.12 : 0.20);
              if (rng() < eliteChestProb) { totalFreeChests++; pickUpgrade(stage); }
            }
            if (hits === 0) {
              ember += 8;
              const flawProb = preset === 'v122' ? 0.70 : (isCal ? 0.12 : 0.25);
              if (rng() < flawProb) { totalFreeChests++; pickUpgrade(stage); }
            }
            if (isCursedRoom) {
              if (preset === 'v122' || rng() < 0.65) { totalFreeChests++; pickUpgrade(stage); }
            }

            minSanity = Math.min(minSanity, sanity);
            if (hp <= 0) break;
          }
          if (hp <= 0) break;

          if (hasTreasure) {
            if (isV13 && stage >= 4 && rng() < 0.50) {
              if (keys > 0) { keys--; totalFreeChests++; pickUpgrade(stage); }
              else if (ember >= 15) { ember -= 15; totalFreeChests++; pickUpgrade(stage); }
            } else {
              totalFreeChests++; pickUpgrade(stage);
            }
          }
          if (hasShrine) {
            if (preset === 'v122') {
              applyHeal(45, 'shrine'); applyHeal(maxHp * 0.35, 'shrine'); ember += 10;
            } else {
              if (hp / maxHp < 0.68) applyHeal(maxHp * 0.25, 'shrine');
              else if (hp / maxHp > 0.85 && rng() < 0.45) { hp -= hp * 0.28; totalFreeChests++; pickUpgrade(stage); }
              else if (ember >= 15) { ember -= 15; alignment = Math.max(0, alignment - 20); }
            }
          }
          if (hasCatDen && (preset === 'v122' || rng() < 0.68)) {
            applyHeal(isV13 ? 12 : 20, 'cat_den');
            sanity = Math.min(100, sanity + (isV13 ? 18 : 35));
          }
          if (hasSecret) {
            ember += 5;
            if (rng() < 0.35) keys++;
            if (preset === 'v122') { totalFreeChests++; pickUpgrade(stage); }
          }

          const shopDiscount = (isV13 && vow === 'none') ? 0.85 : (P.asc >= 4 ? 1.20 : 1.0);
          const soupCost = Math.round(18 * shopDiscount);
          if (hp / maxHp < 0.65 && ember >= soupCost) { ember -= soupCost; applyHeal(maxHp * 0.35, 'shop'); }
          const incenseCost = Math.round(16 * shopDiscount);
          if (isV13 && sanity < 45 && ember >= incenseCost) { ember -= incenseCost; sanity = Math.min(100, sanity + 35); }
          const relicCost = Math.round((60 + 25 * shopRelicBought) * shopDiscount);
          if (ember >= relicCost) { ember -= relicCost; shopRelicBought++; pickUpgrade(stage); }

          // Boss 战（校准版：6.5% maxHp/s + 25% 溢出）
          const bossHp = enc.bossConfig.hp * (P.asc >= 3 ? 1.35 : 1.0) * (stage === 9 && isV13 && alignment >= 50 ? 1.18 : 1.0);
          const capPct = preset === 'v122' ? 0 : (isCal ? 0.065 : 0.12);
          const overflow = isCal ? 0.25 : 0.40;
          const effDps = effectiveBossDps(computeDps(), bossHp, capPct, overflow);
          const ttk = bossHp / Math.max(40, effDps);
          bossTtks.push(ttk);

          const bossHitsExp = hitsPerBossBase * (ttk / 18) * invulnFactor * (P.asc >= 3 ? 1.15 : 1.0);
          const bossHits = Math.floor(bossHitsExp) + (rng() < (bossHitsExp % 1) ? 1 : 0);
          for (let h = 0; h < bossHits; h++) {
            const dmg = baseEnemyDmg * 1.25 * (1 - dr) * sanDmgTakenMult * vowDmgTakenMult * glassMult;
            hp -= dmg;
            if (preset === 'v13_draft') sanity = Math.max(0, sanity - (stage <= 3 ? 2 : stage <= 6 ? 4 : 6));
            else if (isCal) sanity = Math.max(0, sanity - (stage <= 3 ? 1.2 : stage <= 6 ? 2.5 : 3.8));
          }
          if (hp <= 0) break;

          stageCleared[stage - 1] = true;
          ember += 16;
          totalFreeChests++; pickUpgrade(stage);
          sanity = Math.min(100, sanity + 20);
          if (isV13) {
            applyHeal(Math.min(20, (maxHp - hp) * 0.20), 'stage_clear');
            sanity = Math.max(0, sanity - P.techCount * (isCal ? 3 : 5));
            if (stage === 3 || stage === 6) vowRank++;
          } else {
            applyHeal(25, 'stage_clear');
          }
          minSanity = Math.min(minSanity, sanity);
        }

        return {
          act1: stageCleared[2], act2: stageCleared[5], act3: stageCleared[8],
          totalFreeChests, totalUpgrades, minSanity,
          bossTtkS3: bossTtks[2] || 0, bossTtkS6: bossTtks[5] || 0, bossTtkS9: bossTtks[8] || 0
        };
      }

      function runBatch(label, opts, N = 800) {
        const res = [];
        for (let i = 0; i < N; i++) res.push(simulateRun(200000 + i * 7919, opts));
        const a1 = (res.filter((r) => r.act1).length / N * 100).toFixed(1);
        const a2 = (res.filter((r) => r.act2).length / N * 100).toFixed(1);
        const a3 = (res.filter((r) => r.act3).length / N * 100).toFixed(1);
        const chests = mean(res.filter((r) => r.act3).length ? res.filter((r) => r.act3).map((r) => r.totalFreeChests) : res.map((r) => r.totalFreeChests)).toFixed(1);
        const upg = mean(res.filter((r) => r.act3).length ? res.filter((r) => r.act3).map((r) => r.totalUpgrades) : res.map((r) => r.totalUpgrades)).toFixed(1);
        const minSanP50 = pct(res.map((r) => r.minSanity), 0.5).toFixed(0);
        const minSanP10 = pct(res.map((r) => r.minSanity), 0.1).toFixed(0);
        const s3 = mean(res.filter((r) => r.bossTtkS3 > 0).map((r) => r.bossTtkS3)).toFixed(1);
        const s6 = mean(res.filter((r) => r.bossTtkS6 > 0).map((r) => r.bossTtkS6)).toFixed(1);
        const s9 = mean(res.filter((r) => r.bossTtkS9 > 0).map((r) => r.bossTtkS9)).toFixed(1);
        console.log(
          \`\${label.padEnd(28)} | 通关(M1/M2/M3): \${a1.padStart(5)}% / \${a2.padStart(5)}% / \${a3.padStart(5)}% | 全程箱:\${chests.padStart(4)} 总级:\${upg.padStart(4)} | 最低San(P50/P10):\${minSanP50.padStart(2)}/\${minSanP10.padStart(2)} | BossTTK(3/6/9):\${s3}s/\${s6}s/\${s9}s\`
        );
      }

      console.log('=== [A] 校准后三档账号进度曲线（普通玩家，无誓之誓）===');
      runBatch('V1.2.2 现行基线(0养成白板)', { preset: 'v122',    profile: 'fresh',   skill: 'average', vow: 'none' });
      runBatch('V1.3-Cal 白板新档(T0,Lv0)',  { preset: 'v13_cal', profile: 'fresh',   skill: 'average', vow: 'none' });
      runBatch('V1.3-Cal 中期档(T0+1,Lv2)',  { preset: 'v13_cal', profile: 'mid',     skill: 'average', vow: 'none' });
      runBatch('V1.3-Cal 毕业档(全池,Lv4)',  { preset: 'v13_cal', profile: 'endgame', skill: 'average', vow: 'none' });
      runBatch('V1.3-Cal 星蚀3阶(满级Lv5)',  { preset: 'v13_cal', profile: 'asc3',    skill: 'average', vow: 'none' });
      runBatch('V1.3-Cal 星蚀5阶(满级Lv5)',  { preset: 'v13_cal', profile: 'asc5',    skill: 'average', vow: 'none' });

      console.log('\\n=== [B] 校准后玩家水平分层 ===');
      runBatch('白板新档 · 新手',             { preset: 'v13_cal', profile: 'fresh',   skill: 'novice',  vow: 'none' });
      runBatch('白板新档 · 老手',             { preset: 'v13_cal', profile: 'fresh',   skill: 'veteran', vow: 'none' });
      runBatch('毕业档 · 老手 · 星蚀5阶',     { preset: 'v13_cal', profile: 'asc5',    skill: 'veteran', vow: 'none' });

      console.log('\\n=== [C] 校准后 4 张新誓约横向平衡（中期档 & 毕业档，普通玩家）===');
      for (const v of ['ember', 'storm', 'observatory', 'none']) {
        runBatch(\`中期档 · 誓约[\${v}]\`, { preset: 'v13_cal', profile: 'mid', skill: 'average', vow: v });
      }
      for (const v of ['ember', 'storm', 'observatory', 'none']) {
        runBatch(\`毕业档 · 誓约[\${v}]\`, { preset: 'v13_cal', profile: 'endgame', skill: 'average', vow: v });
      }
    `,
    resolveDir: rootDir,
    loader: 'ts'
  },
  bundle: true,
  platform: 'node',
  write: false
});

eval(bundled.outputFiles[0].text);

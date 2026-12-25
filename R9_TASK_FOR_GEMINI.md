# R9 任务单：誓约自选面板 + 今日星象说明 + 三英雄专属规则 + 残页三幕分组（交 Gemini Neon 主力施工）

> 分支：`feat/r9-vow-picker-hero-passives-and-chunks`（基于 `main` `6de4492`）
> **硬性约束**：
> - **`TEST_UNLOCK_ALL_TECH` 保持为 `true`（用户明确要求测试期暂不关闭）！**
> - 严禁 `git commit` / `git push` / 同步阿里云；
> - 勿动 `vite.config.ts`（Antigravity 已配好 `manualChunks`）、`scripts/build-single.mjs` 与无关未追踪文件；
> - 新增玩法随机一律走 `this.combatRng.next()` / `this.forkRng(...)`，**严禁新增裸 `Math.random()`**；
> - 所有新增 `ctx.save()` / `ctx.restore()` 严格配对，保持 `reduceFlash` 无障碍保护；
> - 暂不动 Boss 血量与 R8 已调优的道具数值。

## 一、开局「誓约四选一」面板 + 「今日星象」一句话说明
1. **触发时机**（`src/game/ui/UIManager.ts` & `src/game/engine/GameEngine.ts`）：
   - **普通模式新开局**（包括从营地「进入地牢」与「北门传送门」，且在完成存档覆盖确认之后、真正调用 `startNewGame` 之前），弹出精致复古像素风 **「选择本局誓约」面板**，展示 4 张誓约卡片（`VOW_IDS`：`ember` 烬火 / `storm` 荒雷 / `observatory` 观测 / `none` 无誓，复用 `VOW_CONFIGS` 图标/配色/台词/属性标签）；
   - 点击某张誓约后立即调用 `startNewGame(heroId, catVariant, customSeed, false, vowId)`（`customSeed` 沿用默认新种子；**裂隙之门直入第 4/7 层** 也可顺带允许选誓约或沿用默认无誓/种子派发）；
   - **每日挑战（`isDaily = true`）绝不弹自选面板**，继续严格走 `forkRng('vow')` 确定性派发以保持全端同题公平！
2. **今日星象一句话说明**：
   - 在誓约面板顶部显示本局/今日星象条：例如由 `engine.previewBannedArchetype(seed)` 派生被禁流派（注意：使用与 `initNewRun` 完全一致的 `forkRng('ban')` 逻辑，绝不写死或漂移！），展示文案如：
     `✦ 今日星象：【烬火】隐入长夜 — 本局不再刷出该流派强化`（并高亮流派色标）；
   - 在圣卷图鉴页（`renderArchiveModal` → 图鉴 Tab）若当前正在局内且存在 `bannedArchetype`，对被禁流派分组标题追加一枚暗红徽章 `今日禁用`（非阻断、不影响收藏查阅）。
3. **移动端适配**：确保在 `390×844` 竖屏与 `844×390` 横屏下，誓约四选一卡片可正常滚动/2×2 或单列清晰点击，不裁切确认/取消按钮。

## 二、三英雄专属被动「规则差」（让换角色不只是数值差）
在 `src/game/engine/GameEngine.ts` 实现（状态字段在 `initNewRun` / `resumeSavedRun` / 切房时干净复位，不强绑旧存档字段以免破坏兼容）：
1. **断誓守夜人 · 艾伦（`knight`）— 被动「断誓反震」**：
   - 举盾（`heroGuardTimer > 0`）**成功格挡伤害**时（加 `0.35s` 内部反击 CD 防高频连触），朝瞄准前方 `110px`、`±55°` 扇形释放一次 **圣银反击波**：
     - 清除扇形内敌方弹幕；
     - 对扇形内敌人造成 `Math.round(hero.baseDamage * getDamageMultiplier() * 1.4)` 伤害并强力击退；
     - 视觉：一道耀眼的圣银金弧斩击 + 飘字 `反震!`（不遮挡视线，尊重 `reduceFlash`）。
2. **鸦羽斥候 · 琳（`ranger`）— 被动「鸦羽疾风」**：
   - 玩家主武器弹幕命中敌人累计连击计数器 `rangerHitStreak`（`2.4s` 未命中重置，最多显示到 4 触发）：
     - 连击满 **`4` 次** 触发 **「疾风」Buff `3.0s`**（期间再次命中可小幅延长刷新，上限 `3.0s`）：
       - `getCritChance()` 额外 **`+0.12`**（仍受 `0.85` 总上限约束）；
       - `getMoveSpeed()` 额外 **`×1.08`**；
     - 视觉：脚底极克制的翡翠微风环 + 首次激活轻飘字 `疾风!`。
3. **盲卷抄经僧 · 索菲亚（`mage`）— 被动「三印追泪」**：
   - 在 `EnemyInstance` 增加可选运行期字段 `mageMarkCount?: number`（仅内存计数，不写存档也没关系）；
   - 索菲亚主武器弹幕命中同一名存活敌人累计第 **`3` 次** 时，清零计数并立刻在玩家身侧生成 **1 枚微型紫金追踪星泪**（带轻柔追踪角速度，造成 `Math.round(hero.baseDamage * getDamageMultiplier() * 0.65)` 伤害，**不二次触发三印计数防无限递归**！）。
4. **同步角色文案**（`src/game/config/weapons.ts`）：在 `HERO_CONFIGS` 三位英雄的 `description` 末尾各用一句精炼的话标注其专属被动规则，让选人卡片一眼看懂差异！

## 三、残页阅览室按三幕分组 & 清理旧注释
- 修改 `src/game/ui/UIManager.ts` 的 `renderArchiveModal()` 中残页展示区：
  - 将旧注释 `// 可收集的 12 张隐藏主线残页拼图区` 更正为 `21 张`；
  - 按三幕分组展示：
    - **第一幕 · 沉钟与裂隙（I ～ XII，12 张）**
    - **第二幕 · 潮汐与虫茧（XIII ～ XVII，5 张）**
    - **第三幕 · 九目之外（XVIII ～ XXI，4 张）**
  - 每组标题右侧显示 `已收集 X/Y`，全部 `21/21` 集齐时顶部显示金色 `✦ 残卷已完缮` 徽章！

## 四、完成后自检命令
```powershell
npx tsc --noEmit
node scripts/balance-sim.mjs
node scripts/balance-audit-r8.mjs
node scripts/check-dungeon-fairness.mjs
npm run build
npm run build:single
```
汇报内容：改动文件清单、自检输出（特别是确认 `vendor-pixi` / `game-assets` 分块构建正常且 `dist-single` 语法通过）、以及任何需 Antigravity 复核的细节。

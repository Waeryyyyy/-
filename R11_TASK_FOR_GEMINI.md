# R11 施工任务单（供 Gemini Neon 执行）

> **当前分支**：`feat/r11-layer-waves-vow-reforge-and-build-tags`（基于 R10 `main @ 0fef7ed` 切出）
> **协作边界**：你负责大块代码施工与脚本更新；**严禁**执行 `git commit`、`git push`、`robocopy` 同步阿里云或修改无关未追踪文件。**严禁**修改任何美术贴图/压缩质量（用户明确要求保留美术质量不动），**严禁**将 `TEST_UNLOCK_ALL_TECH` 改为 `false`（测试期保持 `true`）。
> **工程纪律**：所有新增玩法随机必须走 `this.forkRng('<用途名>')` 或 `this.combatRng`，禁止新增裸 `Math.random()`；所有 `ctx.save()` / `ctx.restore()` 严格配对；尊重 `this.settings.reduceFlash`；代码标识符英文，注释与 UI 文案简体中文。

---

## 本批目标（3 个板块，零新美术、不降画质）

### 1. 分层专属第 2 波增援机制（告别「只靠怪多」）
- **文件**：`src/game/engine/GameEngine.ts`、`scripts/balance-audit-r8.mjs`
- **数量收敛（避免后期 14~16 只怪打手累）**：
  - 原 R10 第 2~9 层普通战斗房第 2 波统一 `clamp(round(w1 * 0.6), 3, 5)`；
  - **R11 改为**：第 2~4 层保持 `clamp(round(w1 * 0.5), 2, 4)`；第 5~9 层收敛为 **`clamp(round(w1 * 0.35), 2, 3)`**（每层特色增援靠**机制辨识度**而非堆人数）。
- **每层专属第 2 波进场规则**（按 `stageNum` 分流，复用现有数据结构与渲染层）：
  - **第 2 层（寒霜骨牢 `ossuary`）**：冰雾裂隙预警（青白冰晶双环），落地时扩散一圈短暂冰寒微脉冲（只做纯视觉冷雾 + 轻微警示，不秒人）。
  - **第 3 层（深渊魔殿 `abyss`）**：暗绯祭印双环，落地时触发轻微 `addShake(0.08, 2.2)` 与暗红烟雾（视觉区分）。
  - **第 4 层（群星裂隙 `rift`）**：紫金十字星轨折跃落点（`+` 十字星标 + 外环旋转），落地时喷射紫金星屑。
  - **第 5 层（潮汐回廊 `tide`）· 伴随涨潮涌入**：
    - 第 2 波出生点**强制偏左右两侧水岸**（`placement: 'flank'`）；
    - 预警阶段触发青蓝海潮涟漪预警；落地瞬间若当前 `tidePhase !== 'high'` 则把 `tidePhase` 推进为 `'rising'`（并设 `tideTimer` 短促倒计时让潮势呼应增援），同时从房中偏水岸一侧推入 1 圈轻型 `tideWaves` 减速水波（复用现有 `this.tideWaves.push(...)`，`maxRadius: 155, timer: 1.0`）。
  - **第 6 层（沉眠之茧 `cocoon`）· 从墙边破茧钻出**：
    - 第 2 波出生点**强制贴墙 `edge`**（`placement: 'edge'`）；
    - 预警阶段显示琥珀茧丝网纹；落地瞬间在每只增援怪脚下生成 1 团轻型减速茧丝（复用 `this.silkZones.push({ x, y, radius: 26, timer: 1.9, maxTimer: 1.9 })`，避开直接压在玩家脚下）。
  - **第 7 层（逆星观测穹顶 `observatory`）· 扫描光束掩护接近**：
    - 预警期间从增援怪出生点朝玩家方向画 1 条极克制的 **琥珀黄铜虚线校准细线**（复用 `castPrismRay` 确定终点，**可被石柱截断！**）；
    - 落地瞬间取前 2 个落点（防止全屏激光）发射短暂 **低伤/掩护型** `prismBeams`（复用 `this.prismBeams.push(...)`，`timer: 0.24, damage: Math.max(6, Math.round(eDmg * 0.65))`）并尊重 `reduceFlash`。
  - **第 8 层（无瞳钟楼 `belfry`）· 钟声余震**：
    - 预警阶段为鎏金铜钟纹双环；落地瞬间荡开 1 圈可见金色声波环（纯视觉 `this.novas.push` 或轻震屏 `addShake(0.12, 3.2)`，提示 `🔔 钟声震荡 · 增援现身！`）。
  - **第 9 层（梦魇核心 `dreamcore`）· 残影显形**：
    - 增援怪落地自带 `0.6s` 的紫金半透明显形动画（可用 `spawnRoomEnemyAt` 后或新增运行态 `enemy.spawnFadeTimer = 0.6` 并在渲染时调制透明度与紫金微晕，期间不造成接触伤害，零突脸秒杀！）。
- **横幅文案差异化**：预警时不再统一喊 `⚔ 增援来袭（第 2/2 波）`，而是按层喊专属短句（如 `🌊 潮势涌动 · 增援随浪逼近！` / `🕸 茧壁颤动 · 墙边破茧增援！` / `🔭 观测校准 · 光束掩护增援！` / `🔔 钟声余震 · 增援现身！` / `👁 梦魇折影 · 残影显形！`）。
- **同步 `scripts/balance-audit-r8.mjs`**：把第 `[4]` 节的 `waveMult` 改为与真实逻辑对齐（第 1 层 `1.0` / 第 2~4 层 `1.4` / 第 5~9 层 `1.3`）。

### 2. 幕间「重立誓约」机会（第一幕终 `act1_clear` & 第二幕终 `act2_clear`）
- **文件**：`src/game/engine/GameEngine.ts`、`src/game/ui/UIManager.ts`、`src/style.css`
- **规则**：
  - 在 `GameEngine.ts` 新增公共方法 `reforgeVowAtActClear(newVowId: VowId): void`：
    - 仅允许在 `this.phase === 'act1_clear' || this.phase === 'act2_clear'` 且 `newVowId in VOW_CONFIGS` 时调用；
    - 如果 `newVowId === this.activeVowId`（**坚守原誓**）：**无代价**，额外奖励 **`+10` 金币**（`this.player.gold = (this.player.gold ?? 0) + 10`），随后提示 `坚守【${name}】，获得 🪙 +10 军费`；
    - 如果 `newVowId !== this.activeVowId`（**改立新誓**）：温和代价为 **扣除 `10%` 当前生命**（至少留 1 HP）**且降临度 `+8%`**（`this.shiftAlignmentAndNotify(8)`），更新 `this.activeVowId = newVowId`，并提示 `改立【${name}】（生命 -X / 归位 +8%）`；
    - 为防同一幕间反复刷金币，新增 `actVowReforgedStage = 0`（随 `runFlags` 持久化，旧档缺省 `0`）：当 `actVowReforgedStage === this.stage.stageNumber` 时隐藏/禁用「重立誓约」按钮（并显示 `本幕已定誓`），切层推进后下一幕间可再次使用！
    - 同步把 `actVowReforgedStage` 暴露给 `HudSnapshot`（如 `canReforgeVow?: boolean`）。
  - 在 `UIManager.ts` 的 `renderAct1ClearMenu()` 与 `renderAct2ClearMenu()` 中：
    - 显示当前誓约徽章 + 提示句：`下一幕可坚守原誓（赠 🪙10）或付出温和代价重立誓约`；
    - 新增按钮 **`⚖ 重立誓约 / 坚守领赏`**（当 `hud?.canReforgeVow` 为 true 时可点）；点击后在幕间界面内展开紧凑 4 卡誓约选择面板（注明当前誓约卡角标「坚守 · 🪙+10」，其余 3 张注明「改立 · HP-10% / 归位+8%」），选择后立即调用 `reforgeVowAtActClear(vowId)` 并刷新当前幕间面板展示新誓约与已定誓状态！
    - 切勿打断原本的「深入第 4/7 层」与「返回营地」按钮。

### 3. 结算页与幕间「本局构筑标签」（强化每局差异记忆）
- **文件**：`src/game/types.ts`、`src/game/engine/GameEngine.ts`、`src/game/ui/UIManager.ts`、`src/style.css`
- **数据结构**：在 `HudSnapshot` 新增可选字段 `buildTags?: Array<{ label: string; color: string; kind: 'vow' | 'arch' | 'synergy' | 'ban' | 'obs' }>`，并在 `emitHud()` 中统一生成：
  1. **誓约标签**（`kind: 'vow'`）：如 `🔥 烬火之誓`（取 `VOW_CONFIGS[activeVowId]` 颜色）；
  2. **主投入前 2 流派**（`kind: 'arch'`）：统计当前 `player.upgrades` 各流派总等级，按等级降序取前 2 个大于 0 的流派，如 `烬火×4`、`雷霆×3`（若都没升级则跳过）；
  3. **已激活协同**（`kind: 'synergy'`）：最多展示前 2 个已激活协同名称，如 `协同:雷网`；
  4. **被禁流派**（`kind: 'ban'`）：若有 `bannedArchetype`，展示 `禁·${name}`；
  5. **观测站抉择**（`kind: 'obs'`）：若 `observatorySpared !== null`，展示 `保留观测站` 或 `拆解观测站`。
- **UI 渲染**：抽一个小 helper `renderBuildTagsHtml(hud?: HudSnapshot): string`（深色描边微徽章，flex-wrap 自动换行，适配 `390×844` 与 `844×390`），挂载到：
  - `renderAct1ClearMenu()`（第一幕终结算）
  - `renderAct2ClearMenu()`（第二幕终结算）
  - `renderEndMenu()`（胜利与力竭阵亡结算）

---

## 完工自检清单（完成后回复我即可，无需提交 git）
- `npx tsc --noEmit` 0 错误
- 新增代码 0 处裸 `Math.random()`
- 所有 `ctx.save()` / `ctx.restore()` 严格配对
- `TEST_UNLOCK_ALL_TECH` 仍为 `true`
- **未修改任何美术资源文件**（`src/game/assets/*` 零变动）
- 汇报修改文件清单与关键逻辑行号，便于我做 Code Review、全套回归与 Playwright 实拍验收。

# R10 施工任务单（供 Gemini Neon 执行）

> **当前分支**：`feat/r10-waves-decisions-and-memories`（基于 R9 `2156f21` 切出）
> **协作边界**：你负责大块代码施工与脚本阈值调整；**严禁**执行 `git commit`、`git push`、`robocopy` 同步阿里云或修改无关未追踪文件。**严禁**将 `TEST_UNLOCK_ALL_TECH` 改为 `false`（用户指示测试期继续保持 `true`）。
> **工程纪律**：所有新增玩法随机必须走 `this.forkRng('<用途名>')` 或 `this.combatRng`，禁止新增裸 `Math.random()`；所有 `ctx.save()` 与 `ctx.restore()` 严格配对；尊重 `this.settings.reduceFlash`；代码标识符英文，注释与 UI 文案简体中文。

---

## 本批目标（4 个板块，零新美术）

### 1. 第 2~9 层普通战斗房「2 波分批入场」（解决清房 3 秒偏脆）
- **文件**：`src/game/engine/GameEngine.ts`、`scripts/balance-audit-r8.mjs`
- **规则**：
  - 仅作用于 `room.type === 'combat' && this.stage.stageNumber >= 2`（第 1 层保持单波教学节奏，Boss 房不动）。
  - 第 1 波照常生成原配方全部敌人（`wave1Count = spawnQueue.length`）；同时派生第 2 波增援队列 `pendingWave2Queue`：从当前 `spawnQueue` 用 `forkRng('encounter_w2:${stageNum}:${room.key}')` 抽取 `clamp(Math.round(wave1Count * 0.6), 3, 5)` 只增援怪（保留原 `placement`，可优先非 `acolyte` 怪，避免第 2 波全是辅助；不额外叠第 2 只精英以免陡增压力）。
  - **触发条件**：当第 1 波存活怪数 `<= Math.max(1, Math.floor(wave1Count * 0.3))` 或 `this.enemies.length === 0` 且 `!this.roomWave2Spawned && this.pendingWave2Queue.length > 0` 时，启动 `0.9s` 的增援预警阶段（`wave2TelegraphTimer = 0.9`），预先为每只增援怪算好出生点并记录在 `wave2TelegraphSpots` 中。
  - **清房守卫**：在 `onRoomCleared` 触发判断处（`if (!room.cleared && this.enemies.length === 0)`），必须追加 **`&& !this.hasPendingWave2()`**（即 `pendingWave2Queue.length === 0 && wave2TelegraphTimer <= 0`），绝不能在第 1 波清完、第 2 波预警期间提前结算清房！
  - **预警演出**：`wave2TelegraphTimer > 0` 期间在每个目标点绘制地面琥珀/绯红双环召唤法阵（脉冲扩散，尊重 `reduceFlash`），并触发一次横幅 `⚔ 增援来袭（第 2/2 波）`；倒计时归 0 时批量生成增援怪、清掉预警阵、播放轻音效（如 `playWarning` 或现有低沉音效）。
  - **干净复位**：在 `enterRoom()`、`advanceToNextStage()`、`initNewRun()`、`resumeSavedRun()` 中全部清空 `pendingWave2Queue`、`wave2TelegraphSpots`、`wave2TelegraphTimer`、`roomWave2Spawned`、`wave1Count`（切房/读档/重开无残留）。
- **数值审计脚本**：`scripts/balance-audit-r8.mjs` 中清房时长判定阈值 `< 12 / > 38` 调整为贴合割草肉鸽的 `< 8 / > 24`，并在第 `[4]` 节计算中体现第 2~9 层按 2 波（约 `×1.6` 怪量）折算的预估清房时长。

### 2. 非战斗房 3 个「小决定」（零新美术，复用 `onRoomEvent` 弹窗）
- **文件**：`src/game/types.ts`、`src/game/engine/GameEngine.ts`
- **① 黑市（`shop`）当层限时 7 折**：
  - 首次踏入本层黑市房（`room.type === 'shop' && firstVisit`）时，激活 `this.shopDiscountStage = this.stage.stageNumber` 与 `this.shopDiscountTimer = 60`（秒），横幅提示：`🪙 赎罪黑市限时 7 折开启（60 秒内购买有效）！`。
  - 在 `updatePlaying` 中随 `dt` 递减 `shopDiscountTimer`（进入 `event` 弹窗时本来就暂停了 `updatePlaying`，玩家看选项不吃亏）。
  - 当 `this.shopDiscountStage === this.stage.stageNumber && this.shopDiscountTimer > 0` 时，黑市全部商品价格按 `Math.round(basePrice * 0.7)` 计算，并在标题里醒目标注 `🔥 限时7折 · 剩余 XXs`；注意 `resolveRoomEvent` 的扣款校验必须与展示价格 **100% 同源**（抽一个小工具方法 `getShopPrice(base: number): number`）。
  - 状态可按需写入 `runFlags`（`shopDiscountStage` / `shopDiscountTimer`，旧档缺省 `0` / `0`）或切层时清零（`advanceToNextStage` 务必重置）。
- **② 圣泉神龛（`shrine`）二选一献祭**：
  - `types.ts`：`RoomEventPayload['roomType']` 扩展支持 `'shrine'`；`GameEngine.ts`：`activeEventType` 同步扩展 `'shrine'`。
  - 在 `checkRoomEventTrigger()` 中允许 `room.type === 'shrine'`（保留原烤肉掉落在房里，不破坏旧味道），玩家走近中心 `48px` 时弹出「圣泉神龛 · 祷告与献祭」：
    - `shrine_heal`：**圣泉沐浴（免费稳妥）** — 回复 `35%` 最大生命；
    - `shrine_key`：**血祷换钥（风险收益）** — 献祭 `12` 点最大生命上限，获得 `🔑 1 把钥匙 + 🪙 15 金币`（`maxHp >= 45` 可选）；
    - `shrine_reforge`：**断舍重铸（构筑抉择）** — 随机献祭 1 层已拥有的非 `cat_bond` 普通/诅咒道具（使用 `forkRng('event:shrine:...')`），立刻获得 **2 次待选升级机会**（`pendingLevelUps += 1` + 当下立刻开第 1 次三选一，`currentLevelChoices = choices`）；标题与描述需明确提示「至少需拥有 1 件可献祭道具」，无道具时 `disabled: true`；
    - `leave`：暂不祷告离开（不标记 `room.eventUsed`）。
- **③ 幻梦猫窝（`cat_den`）互动 Buff「喵灵祝祷」**：
  - 新增运行态 `catBlessingStage = 0`（随 `runFlags` 持久化，旧档缺省 `0`）。
  - 抽取统一 helper `getCatSkillMaxCd(): number`，把 `CAT_SKILL_COOLDOWN * Math.pow(0.7, overclock_core) * getVowSkillCdMult()` 以及 `catBlessingStage === this.stage.stageNumber ? 0.8 : 1` 统一收口——**确保 `GameEngine.ts` 实际进入 CD（原 940 行附近）与 HUD 显示最大 CD（原 7835 行附近）100% 同步！**
  - 在 `cat_den` 事件弹窗新增第 4 选项 `cat_bless`：**「顺毛撸猫 3 秒 · 喵灵祝祷」**（免费祝福）：本层猫扑冷却 `-20%`、降临度 `-18%`、回复 `20` 生命，并累加 `metaSave.catPetCount += 1`（满 5 次同样可触发 `page_11`）；同时给另外 3 个猫窝选项也保留原有效果不变。

### 3. 跨幕视觉记忆点（第 4 层 & 第 7 层进层演出）
- **文件**：`src/game/engine/GameEngine.ts`
- 新增 `stageMemoryTimer = 0` 与 `stageMemoryKind: 'rift_stars' | 'belfry_blackout' | null = null`（进层时启动 `3.2s`，`enterRoom`/`initNewRun`/`resumeSavedRun` 归零，不落盘）。
- **第 4 层「群星裂隙」**：`advanceToNextStage()` / `startRiftRun(startStage=4)` 进入第 4 层时触发 `rift_stars`（3.2s）：画面叠一层低透明紫金暗幕 + 确定性星点自下向上逆流升空 + 柔和星轨横幅 `「群星不再悬挂于苍穹——它们正在你脚下苏醒。」`。
- **第 7 层「逆星观测穹顶」**：`advanceToNextStage()` / `startRiftRun(startStage=7)` 进入第 7 层时触发 `belfry_blackout`（3.2s）：前 `1.3s` 模拟全屏烛火同时熄灭的柔和压暗（最高 `alpha <= 0.58`，`reduceFlash` 时 `<= 0.30`，不影响看清角色位置与 UI）随后缓缓复明并泛起淡黄铜星辉，配横幅 `「穹顶下所有蜡烛同时熄灭了三秒——钟表倒转了一格。」`。
- 所有像素/星点动画使用确定性公式（如 `Math.sin(i * 12.9898)`），零裸 `Math.random()`，`ctx.save()`/`restore()` 严格配对。

### 4. 顺手修复 R9 实拍发现的 3 个 UI 小细节
- **文件**：`src/game/ui/UIManager.ts`、`src/style.css`
1. **暂停菜单补「📖 圣物图鉴」快捷入口**：
   - 在 `renderPauseMenu()` 增加按钮 `#btn-pause-codex`（`📖 圣物图鉴`）。
   - 点击后记下 `this.archiveReturnToPause = true`，设置 `this.archiveTab = 'codex'` 并打开 `renderArchiveModal()`；底部返回按钮文案改为 `← 返回暂停`（营地态保持 `← 返回营地`），点击关闭时回到暂停菜单而非直接关闭弹窗导致卡死！确保局内暂停 → 圣物图鉴能直接看到本局 `.codex-banned-badge`（「今日禁用」/「本局禁用」红徽章）。
   - 注意在 `openLobbyModal('archive')` 时重置 `this.archiveReturnToPause = false`。
2. **星象文案精准化**：
   - `openVowPickerModal()` 横幅前缀从 `✦ 今日星象：` 改为 **`✦ 本局星象：`**（仅每日挑战才叫今日星象）。
3. **竖屏 390px 按钮右对齐**：
   - `src/style.css` 给 `#btn-vow-cancel` 或 `.vow-picker-footer .icon-btn` 增加 `margin-left: auto;`，避免 `390×844` 换行后按钮靠左。

---

## 完工自检清单（完成后回复我即可，无需提交 git）
- `npx tsc --noEmit` 0 错误
- 新增代码 0 处裸 `Math.random()`
- 所有 `ctx.save()` / `ctx.restore()` 严格配对
- `TEST_UNLOCK_ALL_TECH` 仍为 `true`
- 简单说明你修改了哪些文件及关键逻辑位置，便于我做 Code Review、全套单测与 Playwright 实拍验收。

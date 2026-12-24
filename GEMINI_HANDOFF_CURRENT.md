# 《暗夜星烬 · Ember Survivors》无缝接班交接书（Antigravity → Gemini）

> **交接时间**：2026-12-24 23:35  
> **当前远端基线（GitHub `origin/main` 与阿里云同步目录一致）**：`2f2c3c5`（R1~R3 已合并推云）  
> **当前本地工作分支**：`feat/r4-vows-stars-and-synergy-hint`（**R4 已完成本地施工、审查、全量验证与本地提交，待用户决定推云或开 R5a**）  
> **线上地址（GitHub Pages）**：`https://waeryyyyy.github.io/-/`  
> **GitHub 仓库**：`https://github.com/Waeryyyyy/-.git`（`main` 分支）  
> **阿里云同步目录**：`D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors`  
> **单文件离线包**：`D:\新建文件夹 (2)\dist-single\暗夜星烬-EmberSurvivors.html`（最新 `2738.08 KB`）

---

## 1. 必读关联文档（按优先级）
1. **[ROADMAP_SYNC.md](./ROADMAP_SYNC.md)**：R1 ~ R7 整合路线、工程纪律、固定验收命令与推云命令。
2. **[STORY_OUTLINE.md](./STORY_OUTLINE.md)**：约 59 KB 完整三幕九层主线剧情母本（含中篇小说正稿《九目之外的篝火》、三大终极真相、三真结局 + 隐藏猫彩蛋、残页 I~XXI 规划、存档标记、4 大誓约与 6 事件房、NPC/Boss 台词池）。
3. **[AGENT_HANDOFF.md](./AGENT_HANDOFF.md)**：全项目目录结构、模块职责与从 V4.8 到 R3 的全部历史验收记录。

---

## 2. 已完成并已推云的基线（全部在 `origin/main` `2f2c3c5`）
| 提交 | 批次 | 核心交付 |
| --- | --- | --- |
| `5d46569` + `5477c2c` | **V4.8** | 6 件禁械科技道具（总 32 件）、3 组科技协同（总 11 组）、`techSystem.ts`、`techV4Assets.ts` |
| `91d025e` + `e2a9d20` | **V4.9** | DPR 1:1 统一与文字锐化修复、第 3 颗「禁械脉冲」`Q` 主动技、零延迟 `pointerdown` + `0.18s` 技能输入缓冲 |
| `91c6a9b` + `4fe7123` | **V5.0** | `eldritchSystem.ts`（群星归位降临度 0~100% 四阶跃迁、禁封星碑、古神凝视巨眼、精英词缀）、5 层天文奇点黑洞重制、`abyssV5Assets.ts` |
| `1f6492a` + `b09a5ef` | **R1** | 双槽独立存档（`normal` / `daily`）、覆盖确认（含营地北门传送门）、V5.0 完整续玩快照；修复 `scripts/build-single.mjs` 因 PixiJS 压缩代码含 `$&` 导致的单文件双击黑屏并加入 `new vm.Script()` 强校验 |
| `d4b7c6b` | **R2** | 确定性 `forkRng` 清理玩法 `Math.random()`（含 `rollStageModifier()` 续玩不重骰）、首层邻门必战、零钥匙连通 Boss 兜底、首层进战引导、猫扑金色肉球爪印与「清弹 ×N!」飘字、`scripts/check-dungeon-fairness.mjs` |
| `4121b84` | **R2.5** | 禁械蓝图（图纸）+ 魂晶解锁与局外升级工坊（测试开关 `TEST_UNLOCK_ALL_TECH = true` 默认全解锁入池）、蓄能炮重做为《以撒》硫磺火式替代攻击（长按蓄力瞄准松手 + 折射预览 + 多发/追踪/折射/灼烧/雷弧/奇点坍缩联动）、角色脚底方向小箭头 |
| `35eca7f` | **R2.6** | 智能面向系统（根治移动/攻击抢面向与 90° 抽搐、转身弹性过渡 `heroFacingScale`、顺向冲刺 vs 倒步撤射）、三职业差异化发力动势 + 蓄能炮蓄势颤动 + 朝上/朝下前后纵深层级 |
| `2f2c3c5` | **R3** | 第 3 层卡尔萨斯后改为 `act1_clear`「第一幕终」幕间抉择、第 4 层「群星裂隙」转正、残页 `7 → 12`（`I~XII`）、第 1~4 层 Boss 50% 转阶段短台词、营地北墙对称「裂隙之门」`portal_rift`（`(-145, -238)`）、提交 `STORY_OUTLINE.md` |

> **R4 前首层节奏基准（1,000 颗种子留档，供 R4 后对照）**：平均房间数 `11.00`｜平均战斗房数 `3.04`｜上锁房率 `9.09% (1000/11000)`｜起点邻门战斗率 `45.24% (1388/3068)`｜特殊房：`treasure 100% / shrine 100% / secret 100% / altar 82.0% / cat_den 80.0% / shop 73.4% / cursed 60.6%`。

---

## 3. 接下来怎么做（R4 → R7 接班路线）

### 当前正在推进：**R4「誓约 + 今日星象 + 三选一一行协同提示」**（分支 `feat/r4-vows-stars-and-synergy-hint`）
1. 基于现有 **32 件道具** 回填流派归属标签（8 流派框架：`ember` 烬火 / `storm` 雷霆 / `tech` 禁械 / `cat` 喵裔 / `curse` 诅咒 / `blade` 刃锋 / `arcane` 秘法 / `vanguard` 守御，确保主归属 `archetype` 唯一、多标签 `tags` 可选）。
2. 新增 **4 张核心誓约**（对齐 `STORY_OUTLINE.md` 第七章）：`ember`（烬火之誓）/ `storm`（荒雷之誓）/ `observatory`（观测之誓）/ `none`（无誓之誓）。
3. 每局开局由 `forkRng('vow')` 决定可选誓约（或供玩家开局选定）、由 `forkRng('ban')` 决定本局「今日星象 · 禁用流派」（禁用 1 个非 `none` 且不过度破坏体验的流派，每日挑战同日全端完全复现！），写入双槽存档 `runFlags` 并在 `resumeSavedRun` 完整复原。
4. 同步在升级三选一卡片上新增 **「一行精简协同提示」**（如差 1 件激活某协同时显示 `🔗 差【XX】激活「XX」`，已凑齐另一件时高亮 `✨ 拿即激活「XX」!`），并确保 `390px` 竖屏与横屏可读无遮挡。

### 后续批次（严格按 `ROADMAP_SYNC.md` 顺序）
- **R5a（第二幕上）**：第 5 层「潮汐回廊」（涨落潮相位 + 新 Boss 溺海唱诗长·塞壬娜 + 全套透明底美术资源）。
- **R5b（第二幕下）**：第 6 层「沉眠之茧」（活体墙愈合出口 + 逆星观测站 AI 赫耳墨斯 & `observatorySpared` 抉择 + 新 Boss 茧壳织梦者·玛拉）。
- **R6**：图鉴 8 流派分组陈列 + 按缺口补强道具至 `40~48` 件 + 协同提示 4 态校验（未拥有 / 差一级 / 刚激活 / 满级）。
- **R7**：第 7~9 层（逆星观测穹顶 / 忘却钟楼 / 母神梦核）+ **母神战降临度反转** + 三真结局（篝火 / 观测 / 潮汐）+ 隐藏小猫彩蛋。

---

## 4. 关键工程纪律与历史踩坑清单（必看！）

1. **严禁破坏 `scripts/build-single.mjs`**：绝对不要用 `finalHtml.replace(regex, string)`，必须保持函数回调替换 `() => ...`，因为 PixiJS 压缩代码里含 `$&` 特殊模式会导致内联脚本语法错误与双击黑屏；每次打包必须保留 `new vm.Script()` 语法强校验与残留 `<script type="module"` 断言。
2. **严禁在玩法决策里新增裸 `Math.random()`**：一律使用 `this.forkRng('<用途名>')` 或 `this.combatRng.next()`；只有纯视觉粒子/飘字/呼吸相位可保留。
3. **旧档兼容性铁律**：任何新增 `MetaSaveData` / `RunSaveData` 字段在旧档缺失时必须赋**明确默认值**（如 `false` / `null` / `0` / `[]` / `{}`），严禁用看似合理的中间态冒充（例如历史上 `roomCandle 80/80` 的 Bug）。
4. **双槽隔离铁律**：普通槽 `ember_survivors_run_v1` 与每日槽 `ember_survivors_run_daily_v1` 绝不能互相覆盖；`startNewGame` / `startRiftRun` 只清理对应槽位。
5. **测试开关提醒**：`src/game/config/weapons.ts` 中 `export const TEST_UNLOCK_ALL_TECH = true;` 为测试期全解锁开关，**正式版上线前记得改为 `false`**。
6. **未追踪文件保护（严禁提交或删除）**：`.agents/skills/nb3-pixel-character-craft/`、`Microsoft/`、`*.zip`、`gemini-code-*.txt`、`handoff/`、`更新侧墙并构建.bat`。
7. **语言规范**：全程使用简体中文交流，代码标识符英文、注释与文档简体中文。

---

## 5. 常用验证、打包与推云命令（Windows PowerShell 5.1）

> 注意：PowerShell 5.1 不支持 `&&`，请用 `;` 并检查 `$LASTEXITCODE`。

```powershell
# 全量静态校验 + 平衡模拟 + 公平性校验 + 双构建
npx tsc --noEmit
node scripts/balance-sim.mjs
node scripts/check-dungeon-fairness.mjs
npm run build
npm run build:single

# 推送至 GitHub（本机需 OpenSSL + HTTP/1.1 + 本地代理）
git -c http.sslBackend=openssl -c http.version=HTTP/1.1 -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push origin main

# 同步至阿里云备份目录（robocopy 退出码 0~7 均为成功）
robocopy "D:\新建文件夹 (2)" "D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors" /E /XD node_modules .git dist handoff Microsoft /NFL /NDL /NJH /NJS /NP
robocopy "D:\新建文件夹 (2)\dist" "D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors\dist" /MIR /NFL /NDL /NJH /NJS /NP
```

---

## 6. 现有关键自动化校验脚本
- `scripts/balance-sim.mjs`：32 道具 / 11 协同 / 500 颗种子连通性与英雄 TTK 模拟
- `scripts/check-dungeon-fairness.mjs`：1,000 颗首层种子「邻门必战 + 零钥匙连通 + 同种子 10 次结构一致」校验
- Scratch 回归脚本（位于 `C:\Users\Waery\.gemini\antigravity\brain\929f1507-6184-46d7-bf4b-3fe7415e5f1e\scratch\`）：
  - `check_single_syntax.mjs`（单文件 JS 语法与残留断言）
  - `test_r1_save.mjs`（双槽与 V5.0 快照 6/6 回归）
  - `test_r25_rail_and_meta.mjs`（禁械蓝图与蓄能炮联动断言）
  - `test_r3_act1.mjs`（12 张残页 / 4 Boss 台词 / 第 4 层确定性 / 旧档迁移断言）

---

## 7. 待人工实机抽检清单（非阻断）
- V5.0 ~ R3 期间均已完成 `tsc` + 单元测试 + 双构建 + 单文件语法强校验，但尚未跑完内置浏览器自动实机截图抽检；建议在后续迭代或发布前顺手实机看一眼：
  1. 营地北墙对称「裂隙之门」（封印态 / 解锁态）与「星烬祭坛 → 禁械工坊」Tab；
  2. 蓄能炮长按瞄准线（含折射折点）、脚底方向小箭头、三职业差异化动作与朝上/朝下纵深层级；
  3. 圣卷残页 `X/12`、第 3 层卡尔萨斯「第一幕终」双按钮结算与刷新续玩。

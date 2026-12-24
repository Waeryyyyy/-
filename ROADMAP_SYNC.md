# 《暗夜星烬 · Ember Survivors》整合推进路线与双线协作大纲（R1 ~ R7）

> 定稿日期：2026-12-24（基于 `main` 提交 `4fe7123` · V5.0「群星归位 · 克苏鲁降临」现状核验）
> 关联文档：[AGENT_HANDOFF.md](./AGENT_HANDOFF.md)
> 仓库：`https://github.com/Waeryyyyy/-.git`（`main`）｜线上：`https://waeryyyyy.github.io/-/`

---

## 0. 协作分工契约（最重要）

为充分利用双方额度与专长，自 **R1** 起固定采用以下双线分工：

| 角色 | 职责边界 |
|---|---|
| **Gemini 桌面端（Neon · 主力施工线）** | • 承担 **主要代码开发**（按批次逐批施工：重构、新系统、UI、自动化脚本、数值配置）<br>• 承担 **全部高清透明底美术资产出图**（PNG + WebP + manifest JSON 打包 ZIP，四角 Alpha=0、零白边/紫边）<br>• **禁止擅自修改无关模块、禁止 `git push` 或删除用户未追踪文件**；每批改动前明确说明影响文件列表，改完后自检并交回审查 |
| **Antigravity（架构把关与验收线）** | • 拆解每批施工单与严格接口契约，通过 `cua-driver` 派单给 Gemini<br>• **严格 Code Review**（检查边界条件、存档迁移默认值、确定性随机隔离、类型安全、无末尾覆盖行）<br>• **构建与自动化验收**（`tsc`、`balance-sim`、`vite build`、`build:single`、`file://` 断网双击实测、浏览器实机验收与截图审检）<br>• 负责 **Git 分支/提交推送**、**阿里云目录 `robocopy` 同步**与 **文档状态更新** |

> **核心原则**：**先修，后建；地基不稳时不加内容。** 每个新系统（誓约、星象、残页、层机制、主线标记）都会写入存档快照，必须先在 R1 把双槽存档与续玩一致性修稳。

---

## 1. 当前代码库基线核验（V5.0 · `4fe7123`）

- **道具与协同**：`src/game/config/weapons.ts` 当前共 **32 件道具**（含 6 件禁械科技）、**11 组协同**。
- **地牢与主题**：第 1~4 层（幽暗石窟 / 寒霜骨牢 / 深渊魔殿 / 群星裂隙）高清地砖、中央法阵、侧墙与 `boss_eye` 已全部就绪；普通局目前在 `stageNumber === 3` 硬编码提前结算。
- **核心已发现真问题（待 R1~R2 根治）**：
  1. `src/game/storage/saveManager.ts` 仅单槽 `ember_survivors_run_v1`，`GameEngine.ts:startNewGame()` 直接 `clearRunData()`，点「每日挑战」会静默毁掉普通档；
  2. `resumeSavedRun()` 丢失 `roomDamaged`、`roomTimer`、`moonSealUsed`、圣烛变成 `80/80`（创建时为 `110`）、V5.0 的 `alignment` / `obelisk` / `affix` 也未进存档快照；刷新时 `pendingLevelUps` 不会自动重开三选一弹窗；
  3. `src/game/utils/seededRng.ts` **已内置 `fork(salt)`**，但 `GameEngine.ts` 仍残留 **73 处** 裸 `Math.random()`（`eldritchSystem.ts`、`techSystem.ts` 另有 **2 处**）；
  4. `src/game/dungeon/dungeonGenerator.ts` 随机分配功能房，可能出现起点房邻门全是功能房，缺少「零钥匙路径连通检查」；
  5. `scripts/build-single.mjs` 已处理 `@import` 字体与 `</script>` 转义，`index.html` 无外链，但尚缺 **断网 `file://` 双击开局实测证据**。

---

## 2. 总推进路线（8 个交付批次，每批独立分支、可玩可回滚）

| 批次 | 名称 | 核心交付内容 | 验收标准（硬指标） |
|---|---|---|---|
| **R1** | 修地基 | ① **双槽独立存档**（普通槽 `ember_survivors_run_v1` + 每日挑战槽 `ember_survivors_run_daily_v1`，互不覆盖；开新档前若有同槽未完局则弹二次确认）<br>② **完整续玩快照一致性**（写入并复原：`roomDamaged`、`roomTimer`、`roomObjectiveFailed`、`roomCandle {hp,maxHp}`、`moonSealUsed`、`echoBellTimer`、**V5.0 `alignment` 降临度、`lastTier`、`obelisk` 状态、敌人 `affix` 词缀**、`pendingLevelUps` 与三选一重开、技能 CD）<br>③ **旧档安全迁移与导入导出**（兼容无新字段旧档，缺省值明确且严禁使用 `80/110` 式中间态冒充；`exportSaveBundle` / `importSaveBundle` 支持双槽）<br>④ **单文件打包断网实测**（验证 `dist-single/暗夜星烬-EmberSurvivors.html` 在 `file://` 断网下可正常开局、渲染与存档） | • 普通档 A → 切每日 B → 刷新页面，A 与 B 均可分别找回<br>• 守烛房满血/半血/失败三种状态存档续玩结果完全一致<br>• 降临度 `37%` / 星碑半血 / 词缀精英续玩后数值 100% 复原<br>• 单文件断网双击可开局且 0 致命报错 |
| **R2** | 公平随机与首层节奏 | ① 玩法决策随机全部迁移至 `seededRng.fork('<用途名>')`（彻底清理 `GameEngine.ts` / `eldritchSystem.ts` / `techSystem.ts` 中影响玩法的裸 `Math.random()`；仅保留纯视觉粒子抖动可选）<br>② **首层节奏引导**（起点房至少 1 扇邻门必为战斗房、入房脉动提示、首次交战降噪）<br>③ **零钥匙路径兜底连通检查**（确保 Boss 房不被 `locked` 房阻断）<br>④ 顺手强化 **猫扑教学爪印与清弹反馈**<br>⑤ 新增自动化校验脚本 `scripts/check-dungeon-fairness.mjs` | • 同种子连开 10 次，各房阵容、精英词缀、宝箱与掉落完全一致<br>• 1,000 张首层地图通过「邻门必战斗 + 零钥匙连通 + 阵容复现」自动校验<br>• R4 誓约合入前留存首层节奏基准记录 |
| **R3** | 第一幕终改造 | ① 第 3 层 Boss 后改为 **「第一幕终」幕间结算**（可选：继续深潜第 4 层 / 返回营地结算）<br>② **第 4 层「群星裂隙」转正为正式层**（复用现有 `rift` 全套高清地砖/法阵/侧墙与 `boss_eye`）<br>③ 残页 **`7 → 12`**（补第 4 层、观测站与母神伏笔）<br>④ 营地增加 **「裂隙之门」**（通关第一幕后亮起）<br>⑤ 预留并迁移主线标记（如 `observatorySpared`） | • 第 3 层 Boss 击败后不再误弹终局 Game Over<br>• 同种子第 4 层结构与阵容 100% 一致<br>• 无尽模式逻辑不受影响 |
| **R4** | 誓约 + 今日星象 + 协同提示 | ① 基于现有 **32 件道具** 回填流派标签（8 流派框架）<br>② 新增 **4 张誓约**（烬火 / 荒雷 / 观测 / 无誓）<br>③ 每局由 `fork('vow')` / `fork('ban')` 决定可选誓约与禁用 1 流派（每日挑战可复现）<br>④ 同步落地 **三选一卡片「一行协同提示」** | • 每日挑战同日全端同誓约同禁用流派<br>• 390px 竖屏及横屏下三选一协同提示可读无遮挡<br>• 誓约与禁流派写入双槽存档快照 |
| **R5a** | 第二幕上：第 5 层「潮汐回廊」 | ① 新层主题全套美术（Gemini 出图：地砖、侧墙、中央法阵、门框、新 Boss 四帧高清图集）<br>② 层专属机制：**涨落潮相位**（周期影响移速/弹幕/淹没区）<br>③ 潮汐相位与层进度写入存档快照 | • 新层全套资源 RGBA 审检通过<br>• 续玩准确复原潮汐相位<br>• 双构建 + 单文件断网实测通过 |
| **R5b** | 第二幕下：第 6 层「沉眠之茧」 | ① 新层主题全套美术（Gemini 出图）<br>② 层专属机制：**活体墙愈合出口**（限时突破/破茧开启）<br>③ 第二幕终 Boss 与幕间演出，快照完整复原愈合出口状态 | • 第二幕通关演出正常<br>• 续玩复原愈合出口状态<br>• 双构建 + 单文件断网实测通过 |
| **R6** | 图鉴流派改版与道具补强 | ① 图鉴改为 **8 流派分组陈列**<br>② 按流派缺口补中件道具（整体迈向 `40 ~ 48` 件规模）<br>③ 协同提示 **4 种状态** 全覆盖校验（未拥有 / 差一级 / 刚激活 / 满级） | • 每件道具主归属唯一、多标签正确<br>• 协同四态文案与数值校验脚本全过 |
| **R7** | 第三幕与三真结局 | ① 第 7~9 层终局篇章<br>② **母神战降临度反转**（直接复用并反转 V5.0 `EldritchSystem.alignment` 机制）<br>③ 三真结局：**篝火 / 观测 / 潮汐** + 隐藏小猫彩蛋<br>④ 结局条件明细与跨档导入判定 | • 三结局均可分别通过回溯存档触发<br>• 结局条件明细清晰可查，跨档导入判定正确 |

> **R8+ 远期池**：事件房扩充至 6 种、残页补齐 21 张、誓约补齐 12 张、首层节奏实验复测。

---

## 3. 交叉点裁决表（全局统一口径）

1. **单文件打包**：每批交付前必须做 **`file://` 断网双击试玩**，不只看打包退出码 `0`。
2. **存档扩展**：R1 先定型双槽与增量迁移框架；R3 起所有新字段（残页、幕标记、`observatorySpared`、誓约、禁用流派、潮汐相位、愈合出口）全部挂进同一套快照与默认值迁移规则。
3. **每日挑战随机源**：R2 一次根治「同图不同题」；R4 誓约/星象直接继承 `seededRng.fork()`，禁止另起随机源。
4. **三选一协同提示**：统一在 R4 落地一行精简提示，R6 升级为四态完整校验，不拆两次重复开发。
5. **猫扑改进**：教学爪印/清弹反馈随 R2 顺手完成；猫裔誓约与终局猫线分别归属 R4 / R7。
6. **首层节奏基准**：必须在 R4 誓约合入前记录对照组数据（确保 R2 先于 R4）。

---

## 4. 全程工程纪律与固定验收命令

- **分支策略**：每批一个独立 Git 分支（如 `feat/r1-save-foundation`），验收通过后再合入 `main` 并推送。
- **随机铁律**：新增玩法决策随机一律 `seededRng.fork('<用途名>')`，禁止裸 `Math.random()`。
- **旧档铁律**：新字段在旧档缺失时必须赋**明确默认值**，严禁用虚假中间态（如 `80/110`）冒充。
- **每批必跑验证**：
  ```powershell
  npx tsc --noEmit
  node scripts/balance-sim.mjs
  npm run build
  npm run build:single
  # R2 起追加：
  node scripts/check-dungeon-fairness.mjs
  ```
- **每次提交后同步**：
  - GitHub 推送（Windows 环境带 OpenSSL + 代理）：
    `git -c http.sslBackend=openssl -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push origin main`
  - 阿里云备份同步：`robocopy "D:\新建文件夹 (2)" "D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors" /E /XD node_modules .git dist handoff Microsoft /NFL /NDL /NJH /NJS /NP` 及 `dist/` `/MIR`。
- **文档留痕**：每批收官在 [AGENT_HANDOFF.md](./AGENT_HANDOFF.md) 记录「本批改动、验收证据、已知限制」。

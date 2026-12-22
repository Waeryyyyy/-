# 《暗夜星烬 · Ember Survivors》Agent 协作对接文档

> 最后更新：2026-12-22 08:50（已完成 P0/P1/P2 数值平衡、冗余清理与右键/触控加固）
> 项目原路径：`D:\新建文件夹 (2)`
> 阿里云同步目录：`D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors`
> 交流与注释规范：简体中文（代码标识符保持标准英文命名，注释与文档使用简体中文）

---

## 1. 项目简介

**《暗夜星烬 · Ember Survivors》** 是一款 **TypeScript + Vite + HTML5 Canvas + Web Audio API** 纯前端零运行期依赖开发的 **复古 16-bit 像素风《以撒的结合》式手动弹幕肉鸽地牢小游戏**。

核心特色：
- **纯手动弹幕射击**：`WASD` 移动 + `方向键` 四向连射 / `鼠标左键` 360° 瞄准 + 惯性继承 + 移动端多点触控双虚拟摇杆。
- **可漫游营地大厅（「星烬营地」）**：首页不是菜单，而是可直接走动、试射箭靶、篝火换角色、猫窝换花色、日志桌查圣卷存档、祭坛永久强化的完整 2.5D 复古像素场景。
- **克苏鲁 × 暗黑古教团碎片化世界观**：致敬《以撒的结合》，隐藏主线拆分为 **7 张可收集《圣卷残页》**；用户的狸花猫被设定为古神「尤格之瞳」滑落人间后偷吃烤鱼干反叛母神的 **「第九目幼裔」**，集齐 3 种猫裔圣物可触发类似“嗝屁猫”的隐藏觉醒共鸣。
- **有机制的怪物 & 双刃剑道具**：拒绝纯数值平推。怪物具备分裂毒潭、蓄力冲刺预警、中距风筝射骨弹、正面举盾格挡、辅助治疗光环、撞柱眩晕等机制；道具池共 **26 件**（含 3 件永久解锁），分为机制改造、双刃剑·诅咒（明确正负收益取舍）、猫猫伙伴与基础数值，另有 4 组道具协同。
- **4 位独立 Boss + 跨层回响联动**：击杀第 1、2 层首领会铭刻联动印记，直接改变后续首领的台词、召唤与招式继承。
- **双模式构建与离线分发**：支持标准 Vite 构建与纯 IIFE 单文件离线包（`dist-single/暗夜星烬-EmberSurvivors.html`，双击即玩、无外网字体阻塞）。
- **2026-12-22 机制扩展（详见第 7 节）**：英雄主动技 + 猫扑、辅助怪「执灯侍僧」、战斗房额外目标、怪物组合与站位、道具协同、渎神密室、上锁宝箱房与钥匙、局内金币黑市、无尽随机规则、永久解锁道具。

---

## 2. 环境启动与构建命令

> 同步目录中已排除 `node_modules/`（避免网盘同步大量零碎文件），在其他电脑或新环境开发前请先执行 `npm install`。

```bash
# 安装依赖（仅 devDependencies：typescript ^5.7.2, vite ^6.0.5）
npm install

# 本地开发服务器（默认 http://localhost:5173/）
npm run dev

# 若修改了 pixelSprites.ts / weapons.ts 等数据表后遇 Vite 旧缓存，建议强制重启：
npm run dev -- --port 5173 --force

# TypeScript 严格校验 + Vite 生产构建（输出到 dist/）
npm run build

# TypeScript 严格校验 + 单文件离线打包（输出到 dist-single/暗夜星烬-EmberSurvivors.html）
npm run build:single

# 预览生产构建
npm run preview
```

TypeScript 编译配置（`tsconfig.json`）开启了严格模式：`strict: true`、`noUnusedLocals: true`、`noUnusedParameters: true`、`noFallthroughCasesInSwitch: true`。

---

## 3. 目录结构与模块职责

```text
暗夜星烬-EmberSurvivors/
├── index.html                          # 页面入口（含移动端 viewport-fit=cover 与防缩放）
├── package.json / package-lock.json    # 项目配置与依赖锁
├── tsconfig.json                       # TS 严格模式配置
├── vite.config.ts                      # Vite 配置（base: './'）
├── scripts/
│   └── build-single.mjs                # esbuild 单文件 IIFE 离线打包脚本（移除 Google Fonts @import）
├── src/
│   ├── main.ts                  (49 行)   # 引导入口，连接 GameEngine 与 UIManager 回调
│   ├── style.css              (1072 行)   # 全局像素风 UI、移动端适配、技能栏、圣卷/图鉴/双刃剑卡片样式
│   └── game/
│       ├── types.ts             (606 行)  # 核心类型（房间/目标/敌人/Boss印记/弹幕/道具/协同/存档/HUD快照）
│       ├── assets/
│       │   └── pixelSprites.ts (1660 行)  # 调色板、全部点阵精灵矩阵、主题墙/地面128×128石砖生成
│       ├── audio/
│       │   └── soundEngine.ts  (159 行)   # 8-bit Web Audio 程序化合成音效引擎（含异常容错）
│       ├── config/
│       │   ├── enemies.ts      (271 行)   # 5种常规怪 + 4位独立Boss + 7套手写遭遇组合 + 4条无尽规则
│       │   ├── weapons.ts      (430 行)   # 3位英雄（含主动技）+ 26件道具 + 4组协同
│       │   └── lore.ts         (222 行)   # 公开残卷、7张可收集残页、魔物志、碑文与3结局题词
│       ├── dungeon/
│       │   └── dungeonGenerator.ts (367 行) # 随机地牢图、4主题轮换、10种房间类型、房间目标与上锁房
│       ├── storage/
│       │   └── saveManager.ts  (172 行)   # localStorage 局内战局存档 + 永久档案（魂晶/图鉴/残页/解锁）
│       ├── ui/
│       │   └── UIManager.ts   (1172 行)  # 营地HUD、技能栏、小地图、升级三选一、圣卷3-Tab弹窗、结算面板
│       └── engine/
│           └── GameEngine.ts  (7399 行)  # 核心循环、输入、战斗AI、Boss联动、2.5D建筑与营地渲染
├── dist/                               # Vite 生产构建成品
├── dist-single/
│   └── 暗夜星烬-EmberSurvivors.html     # 最新离线单文件包（285.70 KB）
└── AGENT_HANDOFF.md                    # 本文档
```

---

## 4. 核心系统速查

### 4.1 角色与猫猫伙伴（3/4 侧身 + 动态渲染）
- **三位英雄**（`HERO_CONFIGS`）：
  - `knight`（星辉骑士 · 艾伦）：断誓守望者，圣银剑气弹，独立手持圣银长剑挥砍 + 绯红披风；主动技「守誓举盾」。
  - `ranger`（暗影游侠 · 琳）：失灯斥候，疾风银矢，独立手持精灵反曲弓 + 翡翠金边围巾；主动技「疾影翻滚」。
  - `mage`（秘法贤者 · 索菲亚）：盲卷抄写员，秘法星泪，独立手持新月法杖脉动晶球 + 紫晶斗篷；主动技「星泪新星」。
- **狸花猫伙伴**（`classic_tabby` 经典棕灰黑虎斑 / `orange_tabby` 大橘）：
  - 使用共用 `renderCatEntity`：5 段式动态摇摆白尾尖长尾 + 自然闭眼眨眼 + 跳跃挤压 + 跟随发射金色猫爪弹与叼宝石。
  - 气泡已向猫背侧上方偏移，避免遮挡主角头顶。
- **4 件猫裔圣物与隐藏共鸣**：
  - `cat_bond`（狸花猫特训）、`cat_overdrive`（橘猫暴走·双刃剑）、`cat_eye`（第九目·橄榄瞳·双刃剑）、`cat_collar`（断印金铃）。
  - 单局集齐任意 **3 件不同猫裔圣物** 唤醒 **「叛逆喵裔之眷」**（射速 +25%、猫爪齐射 +1、猫脚下亮起金色神印光环）。

### 4.2 关卡生态与房间类型（`dungeonGenerator.ts`）
- **4 大主题循环**：`crypt`（第 1 层 · 幽暗石窟）→ `ossuary`（第 2 层 · 寒霜骨牢）→ `abyss`（第 3 层 · 深渊魔殿）→ `rift`（第 4 层+ · 群星裂隙，无尽模式）。
- **每层房间上限 15 间**，包含 10 种房间类型：
  - `start`（起始大厅）、`combat`（魔物试炼房，6 种随机掩体布局 + 55% 概率尖刺陷阱）、`boss`（首领殿堂）
  - `treasure`（宝箱房）、`shrine`（补给神龛）、`altar`（亵渎祭坛·献血交易）
  - `cat_den`（幻梦猫窝·奇遇祝福）、`shop`（赎罪黑市·青框 `$` 门，**消耗局内金币**买圣物/热汤/钥匙/净化诅咒/猫薄荷）
  - `secret`（隐秘暗室·暗紫 `?` 门，未走到隔壁前不暴露在小地图，含宝箱+烤肉+大经验+魂晶+12+钥匙）
  - `cursed`（渎神密室·紫框 `⚠` 门，进门扣 20% 最大生命，内含宝箱、金币与大经验；首次进入永久解锁道具「贪财猫爪」）
- **路线取舍**：宝箱房默认上锁（需 1 把钥匙，钥匙由木箱、精英守卫、密室与黑市提供）；未探索的房间门口只显示 `?`，只有首领房、渎神密室、宝箱房会提前透露。
- **战斗房额外目标**（`RoomObjective`，达成给额外奖励，失败不影响开门）：`flawless` 无伤清理 → 圣物宝箱；`timed` 35 秒内清理 → 金币与经验；`guard` 守护中央圣烛（110 HP） → 宝箱与金币。

### 4.3 怪物机制与 4 位独立 Boss 联动
- **常规怪（全部带可视化预警）**：
  - `slime`：死亡（非 `isMini`）分裂出 2 只高速小史莱姆 + 留下 3.6s 冒泡毒液洼地（减速+扣血）。
  - `bat`：悬停红闪蓄力 + 绯红虚线冲刺预警轨迹 → 高速俯冲 → 僵直。
  - `skeleton`：中距离风筝绕圈 + 头顶红点蓄力 → 白芯绯红骨弹（可被石柱/木箱挡掉）。
  - `knight`：正面金钢举盾格挡（减伤 55% 飘 `格挡`）+ 橙红宽带盾冲震地 → `破绽!` 硬直。
  - `acolyte`（执灯侍僧·辅助怪）：不主动进攻，与玩家保持距离；为半径内友军提供 25% 减伤（飘 `庇护`），每 5.5 秒为非侍僧魔物回复 7% 最大生命（避免双侍僧互奶卡死）。
- **撞柱眩晕**：被击退的魔物撞上石柱/木箱会眩晕（普通怪 1 秒、盾骑 1.6 秒、Boss 2.2 秒），眩晕期间受伤 ×1.5，头顶显示「眩晕！」。
- **手写怪物组合**（`ENCOUNTER_RECIPES`，按层数解锁）：`sniper_nest`、`bat_swarm`、`wax_tide`、`novice_rite`（第 1 层含侍僧）、`shield_line`、`lantern_rite`、`mixed_hunt`；每套组合带站位（掩体后 / 贴墙 / 两翼 / 散布），取代原先的纯随机抽怪。
- **无尽模式随机规则**（`ENDLESS_MODIFIERS`，通关后第 4 层起每层随机一条并在进层时播报）：`frenzy` 狂潮（移速 +15%）、`ironhide` 铁壁（生命 +25%，含高层封顶保护）、`no_mercy` 无情（伤害 +20%，含单次伤害上限保护）、`elite_surge` 精英横行（精英概率翻倍，第 5 层+ 精英血量倍率柔化为 2.0×）。
- **独立 28×28 Boss 与跨层印记（`bossEchoes`）**：
  - 第 1 层 `boss_bell`（司钟修道士 · 莫尔斯）：破钟震波环 + 蜡泪弹 + 召唤史莱姆。击败铭刻 **`bell_echo`（裂钟回响）**。
  - 第 2 层 `boss_warden`（寒霜圣骸领主 · 维克托）：正面寒晶巨盾格挡 + 重冲 + 冰霜弹 + 霜爆圈；若携 `bell_echo` 则移速 +10%、额外召骸骨、触发点名对话并继承声波震环。击败铭刻 **`warden_frost`（碎冠寒印）**。
  - 第 3 层 `boss_reaper`（深渊死神 · 卡尔萨斯）：12 向旋转镰刀 + 3 连厄运爆圈；**66% HP 以下唤醒「司钟回响」**、**35% HP 以下唤醒「圣骸寒印」**，开场对猫猫触发“第九只眼”彩蛋台词。
  - 第 4 层+ `boss_eye`（尤格之瞳 · 裂隙投影）：双层反向螺旋星海弹幕 + 4 连厄运爆圈 + 凝视重冲。

### 4.4 道具系统（共 26 件，全部带 `lore` 引言）
- **机制改造（`tear_mod`）**：`multishot`、`homing`、`piercing`、`chain_bolt`、`ember_burst`、`ricochet`、`boomerang`（新月回旋折返二段）、`orbit_shield`（星穹护刃抵消敌弹）、`nova_dash`（逆境血爆受伤清弹狂暴）。
- **双刃剑·诅咒（`curse`）**：`glass_cannon`（琉璃重炮）、`blood_pact`（鲜血契约）、`heavy_caliber`（铅核巨弹）、`cat_overdrive`（橘猫暴走）、`greed_curse`（贪婪魔印）、`cat_eye`（第九目·橄榄瞳）。
- **猫猫伙伴（`companion`）**：`cat_bond`（狸花猫特训）、`cat_collar`（断印金铃）。
- **基础数值（`stat`）**：`might`、`tears_up`、`range_crit`、`swiftness`、`magnet`、`vitality`。
- **永久解锁道具**（带 `unlockId` / `unlockHint`，解锁后才进入三选一、宝箱与祭坛池；解锁记录写入永久档案 `unlocks`）：
  - `moon_seal` 月印护符（每间房首次受伤减半）— 解锁条件：击败第 2 层首领 `slay_warden`
  - `echo_bell` 回响钟铛（清房后 6 秒内射速 +33%）— 解锁条件：首次通关 `first_victory`
  - `greedy_paw` 贪财猫爪（每枚金币拾取回复 2 点生命）— 解锁条件：进入渎神密室 `enter_cursed`
- **道具协同**（`SYNERGY_CONFIGS`，同时持有指定组合即自动激活，HUD 显示并写入图鉴）：
  - `fire_line` 燃烧火线（`piercing` + `ember_burst`）：子弹在路径上留下灼烧地面
  - `storm_net` 雷网（`multishot` + `chain_bolt`）：连锁闪电额外弹跳
  - `meteor_hammer` 流星回旋锤（`boomerang` + `heavy_caliber`）：回旋镖回程伤害与体积提升
  - `blade_nova` 刃环爆发（`orbit_shield` + `nova_dash`）：血爆时护刃全部复原并原地爆斩
- **升级卡片 UI**：尽量涵盖多元类型，显式拆分绿色 `＋` 正面收益、红色 `－ 代价：` 负面效果与底部暗金斜体 `lore`。

### 4.5 碎片化叙事与存档
- `localStorage` 键名（在 `saveManager.ts`）：
  - `ember_survivors_meta_v1`（永久档案：星烬魂晶、战绩、天赋等级、`discoveredItems`、`discoveredPages`、`unlocks`）
  - `ember_survivors_run_v1`（局内自动/手动存档：含 `bossEchoes`、`stage`、`player`、`cat`、`enemies`、`pickups`；新字段均为可选以兼容旧存档）
- **7 张残页解锁点**：`page_1`（进第 1 层）、`page_2`（猫窝互动）、`page_3/6/7`（击败第 1/2/3 层 Boss）、`page_4`（祭坛交易）、`page_5`（邂逅新猫裔圣物或累计邂逅 5 件圣物）。
- **3 种隐藏结局题词**（第 3 层通关触发）：`炉火边的叛神者`（猫系共鸣或特训≥2）/ `无名潮汐的第九眼`（携 ≥2 件诅咒）/ `熄灭的守夜烛`。

### 4.6 美术渲染架构
- 2.5D 立体城墙、四角墩柱、北墙砖缝立面、AO 阴影、壁挂动态火把（`fire` / `soul` 两种火焰）由 `renderDetailedWalls` 统一驱动。
- 地牢石柱、铸铁火盆、黄铜铆钉木箱、凹槽尖刺、双层阶梯祭坛、编织猫窝、黑市猫摊、符文传送门均已重绘为 16-bit 精致像素画。
- 营地大厅含常春藤、红金挂旗、书架烛火、铁箍木桶、盾剑架、木箱麻袋、菱纹流苏地毯、4 盏迎宾矮烛台、阶梯石拱传送门、时钟裂隙、雕花存档书桌、三层祭坛、石圈篝火与冒热气吊锅、A 字双撑稻草箭靶（受击为圆形白光闪烁 + 金色波纹 + 稻草飞屑，不再变白方块）。

---

## 5. 接手开发必读（已知踩坑点与注意事项）

1. **精灵矩阵尺寸务必严格对齐**：在 `pixelSprites.ts` 新增/修改精灵时，每一行字符串长度必须完全一致（英雄 `20×22`、猫 `18×18`、Boss `28×28`、道具图标 `10×10`），否则 `buildSprite` 渲染会出错或变形。
2. **首帧负 `dt` 防护与非负取模**：`GameEngine.startLoop` 已钳制 `Math.max(0, Math.min(rawDt, 0.05))`，所有帧索引使用 `((Math.floor(t) % 2) + 2) % 2`，修改动画逻辑时务必保留。
3. **单文件打包正则**：`scripts/build-single.mjs` 会移除 Google Fonts `@import`，由于 URL 内含分号 `wght@500;700;900` 且压缩后会省略空格，**请勿将现有引号边界正则改回 `@import[^;]*`**。
4. **键盘兼容**：`onKeyDown`/`onKeyUp` 已通过 `normalizeKey(e)` 同时兼容 `e.code`（`KeyW/A/S/D`、`Arrow*` 等）和 `e.key.toLowerCase()`，兼容中文输入法与大写锁定。
5. **Vite 缓存刷新**：修改 `pixelSprites.ts` 或 `weapons.ts` 等纯数据模块后，浏览器偶尔会命中旧模块图；开发调试若发现数据未生效，请使用 `npm run dev -- --port 5173 --force` 重启并带 `?v=N` 刷新。
6. **PowerShell 5.1 语法**：在 Windows 下执行脚本请勿使用 bash 的 `&&`/`||` 链式操作（用 `;` 并检查 `$?`）。
7. **技术债务提醒**：
   - `GameEngine.ts` 目前约 **7399 行**（已于 2026-12-22 清理 8 处历史残留的冗余 `if (this.phase === 'lobby')` 死分支，仅保留 `resolvePlayerRoomCollision`/`emitHud`/`render` 3 处有效分支）。如后续要做大重构，建议优先按职责拆分：`EntityRenderer.ts`、`WorldRenderer.ts`、`LobbyRenderer.ts`、`EnemyAI.ts`。
   - 所有属性计算函数（`getDamageMultiplier` / `getMoveSpeed` 等）已加 `?? 0` 与 `Number.isFinite` 防护，新增道具请同步在 `createEmptyUpgrades()`（已自动遍历 `UPGRADE_ITEM_IDS`）及对应 getter 中处理。
   - 修改 `src/` 后记得同步执行 `npm run build` 和 `npm run build:single` 保持单文件包为最新。

---

## 6. 推荐的下一步优化方向

供后续协作 Agent 参考的优先改进清单：
1. **代码拆分瘦身**：将 `GameEngine.ts` 中的渲染器（大厅/墙体/建筑/角色/猫猫）和 Boss/怪物 AI 拆成独立模块，便于后续迭代与单测。
2. **清理冗余 `if (this.phase === 'lobby')` 块**：清理 `GameEngine.ts` 历史残留的重复营地碰撞返回分支。
3. **音乐与更多音效**：为营地、普通层、Boss 战增加柔和复古 chiptune 背景循环（可选开关），以及黑市购买、残页拾取、盾牌格挡、裂钟震波的专属音效。
4. **更多怪物与第 4 层生态**：为 `ossuary`、`abyss`、`rift` 增加专属主题小怪（如寒霜骷髅法师、星海触手眼球、余烬自爆虫）。
5. **实机体验打磨**：
   - 给 Boss 房与战斗房增加更多动态氛围（飘落灰烬/冰晶/星屑、常春藤、破损地毯）。
   - 在营地大厅中补充「点击地面直接查看/打开」或 NPC 互动小气泡对话（艾伦/琳/索菲亚偶尔互呛或聊起猫猫）。
   - 验证并细调第 2/3/4 层 Boss 血量曲线、黑市金币物价（圣物 45 / 热汤 20 / 钥匙 18 / 净化 45 / 猫薄荷 35）与各双刃剑道具平衡性。
   - 给手机端增加「暂停/存档」按钮防误触优化与横屏推荐提示。

---

## 7. 2026-12-22 机制改进与待改进清单（本次同步）

### 7.1 已落地改进总表（11 项机制，全部已实现并通过类型检查 / 双构建 / 无头长跑）

| # | 改进项 | 玩家决策 / 体验目标 | 主要落点 | 验证状态 |
|---|---|---|---|---|
| 1 | 目标优先级 · 执灯侍僧 | 「先切后排辅助还是先清杂兵」 | `enemies.ts`、`GameEngine.ts`、`pixelSprites.ts`、`lore.ts` | 已实跑触发 |
| 2 | 怪物组合 + 站位 + 撞柱眩晕 | 掩体后/两翼/贴墙带来不同走位，击退撞柱是主动可利用的窗口 | `enemies.ts`、`GameEngine.ts` | 7 套组合与眩晕均已实跑 |
| 3 | 房间额外目标（无伤/限时/守护圣烛） | 清房从「无脑平推」变成「要不要为奖励冒险」 | `types.ts`、`dungeonGenerator.ts`、`GameEngine.ts`、`UIManager.ts` | 三种目标 + 奖励/失败分支均已实跑 |
| 4 | 英雄主动技 + 猫扑 | 每 3~6 秒多一个保命/爆发决策，触屏也有按钮 | `weapons.ts`、`GameEngine.ts`、`UIManager.ts`、`style.css` | 三英雄技能与猫扑均已实跑 |
| 5 | 道具协同（4 组） | 引导构筑方向，让三选一出现「凑套路」的取舍 | `weapons.ts`、`GameEngine.ts`、`UIManager.ts` | 「燃烧火线」「雷网」已实跑激活 |
| 6 | 渎神密室 + 上锁宝箱房/钥匙 | 生命换战利品、要不要花钥匙开门 | `dungeonGenerator.ts`、`GameEngine.ts`、`UIManager.ts` | 扣血、解锁、开锁均已实跑 |
| 7 | 局内金币黑市 | 货币与永久魂晶解耦；金币有了明确 sink | `GameEngine.ts`、`UIManager.ts` | 掉落与消费均已实跑 |
| 8 | 未探索房隐藏房型（门口 `?`） | 路线选择从「看地图挑房」变成「赌一把」 | `GameEngine.ts`、`UIManager.ts` | 门图标与小地图遮挡已实跑 |
| 9 | 升级三选一清房后结算 | 不再打断战斗节奏；通关前先发完待选升级 | `GameEngine.ts`、`UIManager.ts` | 待升级计数与结算顺序已实跑 |
| 10 | 无尽模式每层随机挑战规则 | 通关后仍有升级张力，且每层不同 | `enemies.ts`、`GameEngine.ts`、`UIManager.ts` | 4 种规则已在第 4~10 层实跑 |
| 11 | 3 件永久解锁道具 | 跨局目标，给重玩动力 | `types.ts`、`weapons.ts`、`saveManager.ts`、`UIManager.ts` | 3 个解锁条件均已在长跑中触发 |

### 7.2 操作与主动技能
- `Shift` 或 `鼠标右键`：英雄主动技（右下角按钮同样可点，带冷却环）。
  - `knight` 守誓举盾（冷却 5 秒）：1.2 秒内挡下正面一切伤害，期间移速减半。
  - `ranger` 疾影翻滚（冷却 3 秒）：朝移动方向翻滚，0.35 秒无敌。
  - `mage` 星泪新星（冷却 6 秒）：以自身为中心的范围伤害并清除附近敌弹。
- `空格`：猫扑（冷却 6 秒）— 猫扑向瞄准方向，范围伤害、清弹，并使非 Boss 魔物僵直 0.8 秒；伤害随 `cat_bond` 等级提升。

### 7.3 局内节奏
- **升级三选一改为清房后结算**：升级先攒为「待升级」计数（HUD 显示），房间清空后才弹出，不再打断战斗；第 3 层通关前会先把攒下的升级发完再结算。
- **局内金币**：魔物掉落（22%，单枚封顶 `2~4 + min(8, 层数)`）、木箱（`5 + min(10, 层数)`）、限时目标、渎神密室（`12×2`）；只用于黑市消费，与永久魂晶完全分开。
- **无尽模式**：通关结算后可继续，第 4 层起每层随机一条挑战规则（见 4.3）。

### 7.4 已修复的原版潜在崩溃
`updateEnemyProjectiles` 原先按数组下标倒序遍历；玩家带「逆境血爆」被弹幕击中时，`damagePlayer` 会重建敌方弹幕数组，导致下标错位取到 `undefined`，游戏循环中断。现改为遍历快照并按元素引用移除。

### 7.5 无头冒烟测试方法
项目没有测试框架。可用 esbuild 把引擎打成 Node 可用的模块，桩掉 `window / document / localStorage / canvas / AudioContext`，再直接调用私有的 `update(dt)` 与 `render()` 驱动若干帧。按键需使用引擎内部的小写键名（`w/a/s/d`、`arrowup` 等）。注意要用 `file:///` 绝对路径导入。

### 7.6 本轮已完成的 P0/P1/P2 修复与待长期试玩项（2026-12-22）

#### ✅ 已完成：P0 数值平衡修复
- **普通怪伤害随层成长 + 安全封顶**：`spawnRoomEnemyAt` 加入 `stageDmgMult = min(2.2, 1 + (stage-1)*0.22)`，并与 `no_mercy`（`×1.2`）叠加后封顶 `2.6×`；无尽第 4 层+ 在 `damagePlayer` 增加单次受击上限保护（`max(18, maxHp * 0.6)`）。
- **`cat_bond` / `cat_overdrive` 平衡**：`fireCatVolley` 基础伤害 `11 + catLv * 7` → `9 + catLv * 4.5`，`overdriveMult` 每级 `+55%` → `+40%`，未选暴走时部分同步主角伤害倍率（`clamp(0.55, 1.85)`），并同步 `weapons.ts` 文案。
- **4 位 Boss 血量上调**（`enemies.ts` 同步更新 `ENEMY_CONFIGS` 与 `getStageEncounterConfig`）：`boss_bell` 680→**1150**、`boss_warden` 1220→**2100**、`boss_reaper` 2150→**3600**、`boss_eye` 3200(+1150/层)→**4800(+1650/层)**。
- **魂晶取消挂机时间项**：`commitRunRewards` 移除 `elapsedSeconds / 20`，改为 `kills / 3 + (stageNumber - 1) * 14 + (isVictory ? 45 : 0)`（最低 3）。
- **无尽推进实时写 `bestStage`**：`advanceToNextStage` 在进入新层时更新并持久化 `metaSave.bestStage`。

#### ✅ 已完成：P1 `[PLACEHOLDER · 待试玩]` 校准
- **执灯侍僧防僵局**：减伤从 `35%`（`0.65`）调至 **`25%`（`0.75`）**；祝祷冷却从 `4s` 回复 `10%` 调至 **`5.5s` 回复 `7%`**，且不对同类 `acolyte` 生效。
- **局内金币供需收敛**：普通怪掉率 `30%`→**`22%`**、金额 `2~4 + min(8, 层数)`；木箱金币 `5 + min(10, 层数)`；渎神密室 `14×2`→`12×2`；黑市物价同步上调为 **圣物 45 / 热汤 20 / 钥匙 18 / 净化 45 / 猫薄荷 35**。
- **圣烛与限时目标放宽**：圣烛 HP `80`→**`110`**（含 HUD `/110`），限时目标 `30s`→**`35s`**。
- **无尽词缀叠层保护**：`ironhide` 叠加 `hpMult` 封顶 **`5.2×`**；第 5 层+ 精英血量倍率从 `2.4×` 柔化为 **`2.0×`**。

#### ✅ 已完成：P2 工程与交互加固
- **清理 `GameEngine.ts` 8 处历史残留的冗余 `if (this.phase === 'lobby')` 死分支**（删减 159 行），保留 `resolvePlayerRoomCollision`/`emitHud`/`render` 3 处有效分支。
- **右键防默认菜单 & 移动端技能栏防误触**：`window` 层按需拦截战斗/营地漫游时的 `contextmenu`；`UIManager` 为技能栏添加 `touchstart.stopPropagation()` 与 `contextmenu.preventDefault()`；`style.css` 移动端（`<=720px`）技能按钮调整为 `54×54`、`gap: 8px`、底部留出安全边距并隐藏键盘快捷键提示。

#### 仍建议真人长期试玩的微调项
- 实测第 1~4 层 Boss 战时长与招式展示轮次（目标 ≥2 轮完整循环）。
- 实测单层金币产出与黑市支出比例、各双刃剑构筑选择率。
- 实机手机横竖屏下技能按钮与双摇杆的操作舒适度。
- 后续大重构方向：`GameEngine.ts` 按职责拆分为渲染器与 AI 子模块。

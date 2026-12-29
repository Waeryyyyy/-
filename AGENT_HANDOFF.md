# 《暗夜星烬 · Ember Survivors》Agent 协作对接文档

> 最后更新：2026-12-29（**最新里程碑：`v1.9.2`《余烬战痕 × 无字初引》纯精品打磨**，正式线上域名：`https://ember.waery.site/`：
> - **V1.6《第 10 层 · 裂穹盲主瓦尔戈斯终章》**：`valgothArena.ts` + `v16Assets.ts` + 142 BPM 终章配乐 + `true_dawn` 第 6 真结局 + 28 张圣卷残页 + 10 连战死斗场 + 永久徽章「弑雷者」。
> - **V1.7《沉钟铸铁 × 烟熏石刻 × 火漆残卷》**：全站重器暗黑哥特 UI 重铸（`gothicUiAssets.ts` 8 件材质 23 KB + 全站 16+ 面板与海报对齐）。
> - **V1.8 / V1.8.1《破晓前夜 × 残钟圣所 · 十字星庭》**：电影级封面 `titleScreen.ts`、开源裁剪 `EmberSerif` 衬线碑文字体（`621.1 KB` woff2）、首屏黑曜石 Loading 与 OG 标签、全局崩溃捕获与导出存档救援框、三路音量滑杆与 `META_BACKUP_KEY` 坏档回滚、`SoundEngine` 6 槽零 404 外部原声加载器、CI 回归门禁；营地重铸为 `1800×1240` 五翼悬崖圣庭（`campLayout.ts` 单一事实源），并瘦身营地/HUD 按钮与小地图比例、静默读档协同防刷屏。
> - **V1.9 / V1.9.1《残钟圣所扩建 × 全视口 UI 比例精修》**：新增 `sanctuary.ts` 与全 4 类视口（桌面 `1366×768` / 矮屏 `1280×620` / 手机竖屏 `390×844` / 手机横屏 `844×390`）设置面板、升级三选一、誓约与手机营地避让摇杆零截断修复。
> - **V1.9.2《余烬战痕 × 无字初引》**：零新玩法/零存档变动纯手感与质感打磨——新增 `decalRenderer.ts`（战斗地面焦痕/冰裂/雷印/斩痕/墨血/碎骨/首领印记/极淡步尘 + 死亡消散残影，清房最后一击微顿）与 `ftueOverlay.ts`（首入营地脚印引导、首层清房门拱光箭、瓦尔戈斯待机避雷柱引雷环、独立键 `ember_ftue_flags_v1` 首次低心智轻提示），并彻底根治升级三选一 1~2 卡靠左留白。
> - **V1.9.3《首屏分幕懒加载 × WebP 保真瘦身》**：零画质肉眼劣化前提下执行 PSNR 门槛保真压缩（地板 `>=30.5dB`、精灵与 UI `>=35dB`，敏感小图跳过）并剥离第 2~9 层三大异步分块（`themeV4Data.ts` / `themeWallsV4Data.ts` / `entityAtlasesLateData.ts`），清除重复旧 `knight` 图集，营地空闲静默预取；单文件离线包与网页首屏均显著瘦身。）
> **整合推进路线与双线分工大纲**：请先阅读 [ROADMAP_SYNC.md](./ROADMAP_SYNC.md)（R1~R7 批次排期、验收标准；**自 R1 起 Gemini 桌面端负责主力代码施工与美术出图，Antigravity 负责架构把关、审查验收、构建测试与同步推送**）。
> 交流与注释规范：简体中文（代码标识符保持标准英文命名，注释与文档使用简体中文）
> 线上地址（自定义域名 / GitHub Pages）：`https://ember.waery.site/`（旧地址 `https://waeryyyyy.github.io/-/`）
> GitHub 仓库：`https://github.com/Waeryyyyy/-.git`（`main` 分支）

---

## 1. 项目简介

**《暗夜星烬 · Ember Survivors》** 是一款 **TypeScript + Vite + HTML5 Canvas + Web Audio API** 纯前端零运行期依赖开发的 **复古 16-bit 像素风《以撒的结合》式手动弹幕肉鸽地牢小游戏**。

核心特色：
- **纯手动弹幕射击**：`WASD` 移动 + `方向键` 四向连射 / `鼠标左键` 360° 瞄准 + 惯性继承 + 移动端横竖屏自适应双虚拟摇杆与可定制设置面板。
- **可漫游营地大厅（「星烬营地」）**：已独立拆分为 `campRenderer.ts`。首页不是死菜单，而是废墟幸存地风格的完整像素场景（尖拱旧经架、弧腿抄经桌、酒桶风灯、A 字锻铁武器架、补给箱麻袋、柳条猫窝与粗陶碗、两侧拒马、三爪风烛台、石圈篝火、双撑稻草箭靶、阶梯石拱传送门）。
- **治愈系粉色「幻梦猫窝」**：已独立拆分为 `catDenRenderer.ts`。草莓奶油格地板、蕾丝墙面与暖串灯、12 朵棉花糖云垫、中央大云窝、6 只姿态各异小猫、漂浮樱花爱心与 F 大调暖八音盒。
- **克苏鲁 × 暗黑古教团碎片化世界观**：致敬《以撒的结合》，隐藏主线拆分为 **26 张可收集《圣卷残页》**（三幕 + 「裂穹外典 · 盲主雷霆」XXII～XXVI）；并引入第二古神 **「裂穹盲主 · 瓦尔戈斯」** 与 **5 大结局**（含隐藏真结局「裂穹弑神录」）。用户的狸花猫被设定为偷吃烤鱼干反叛母神的 **「第九目幼裔」**，集齐 3 件猫裔圣物可唤醒隐藏觉醒共鸣。
- **22 种敌怪与 9 大重塑 Boss + 44 件遗物体系**：涵盖潜渊噬土虫、双生束缚棱镜、棱镜观测眼硫磺火、盾反/吸弹/产卵/治疗连线等成熟肉鸽机制，配套 44 件分层解锁遗物（含 6 件禁械蓝图科技 + 4 件瓦尔戈斯雷霆核心）、4 张三阶誓约与星蚀 `0~5` 阶难度梯队。
- **双模式构建与离线分发**：支持标准 Vite 分包构建（PixiJS / 游戏逻辑 / WebP 资源）与纯 IIFE 单文件离线包（`dist-single/暗夜星烬-EmberSurvivors.html`，`v1.4` 约 **4.37 MB**，双击即玩）。

---

## 2. 环境启动与构建命令

> 外发包已排除 `node_modules/`、`.git/` 与 `.agents/skills/`。在新环境开发前请先执行 `npm install`。

```bash
# 安装依赖（仅 devDependencies：typescript ^5.7.2, vite ^6.0.5）
npm install

# 本地开发服务器（默认 http://localhost:5173/）
npm run dev

# 若修改了 pixelSprites.ts / weapons.ts 等纯数据表后遇 Vite 旧缓存，建议强制重启：
npm run dev -- --port 5173 --force

# TypeScript 严格校验（strict / noUnusedLocals / noUnusedParameters）
npx tsc --noEmit

# 生产构建（输出到 dist/）
npm run build

# 单文件离线打包（输出到 dist-single/暗夜星烬-EmberSurvivors.html）
npm run build:single

# 数值平衡模拟脚本
node scripts/balance-sim.mjs
```

---

## 3. 目录结构与模块职责

```text
project/
├── index.html                          # 页面入口（viewport-fit=cover 与移动端防缩放）
├── package.json / package-lock.json    # 项目配置与依赖锁
├── tsconfig.json                       # TS 严格模式配置
├── vite.config.ts                      # Vite 配置（base: './'）
├── .github/workflows/deploy-pages.yml  # GitHub Pages 自动构建部署工作流
├── scripts/
│   ├── build-single.mjs                # esbuild 单文件 IIFE 离线打包脚本
│   └── balance-sim.mjs                 # 英雄/道具/Boss 数值平衡模拟脚本
└── src/
    ├── main.ts                  (43 行)   # 引导入口，连接 GameEngine 与 UIManager
    ├── style.css              (1705 行)   # 全局复古像素风 UI、设置中心、移动端适配、技能栏与圣卷卡片
    └── game/
        ├── types.ts            (615 行)   # 核心类型（房间/目标/敌人/Boss印记/弹幕/道具/协同/存档/HUD）
        ├── assets/
        │   ├── pixelSprites.ts (1622 行)  # 调色板、传统点阵精灵矩阵（含 5 种普通怪、道具图标）、石砖纹理
        │   ├── catAtlases.ts     (74 行)  # 2 只猫猫 48×48×4 PNG 图集内联加载器
        │   ├── entityAtlases.ts (111 行)  # 3 位主角 52×52×4、4 位 Boss 64×64×4 与 5 种普通怪 PNG 图集内联加载器
        │   └── sprites/                   # 14 张透明底像素精灵图集 PNG（全角色 100% 覆盖）
        │       ├── cat_tabby.png / cat_orange.png
        │       ├── hero_knight.png / hero_ranger.png / hero_mage.png
        │       ├── boss_bell.png / boss_warden.png / boss_reaper.png / boss_eye.png
        │       └── enemy_slime.png / enemy_bat.png / enemy_skeleton.png / enemy_knight.png / enemy_acolyte.png
        ├── audio/
        │   ├── soundEngine.ts  (615 行)   # V3 温润音效与四场景自适应配乐引擎
        │   └── plinkfx/                   # maximilianfeix/plinkfx 物理合成器（MIT + CC0 1.0）
        │       ├── types.ts    (120 行)
        │       ├── synth.ts    (265 行)
        │       └── selectedSounds.ts (38 行, 35 个 CC0 配方，已全量接入 35/35)
        ├── config/
        │   ├── enemies.ts      (263 行)   # 5 种常规怪 + 4 位独立 Boss + 7 套遭遇组合 + 4 条无尽规则
        │   ├── weapons.ts      (464 行)   # 3 位英雄 + 26 件道具（含 3 件永久解锁）+ 8 组道具协同
        │   └── lore.ts         (211 行)   # 公开残卷、7 张可收集残页、魔物志、碑文与 3 结局题词
        ├── dungeon/
        │   └── dungeonGenerator.ts (355 行) # 确定性随机地牢图、4 主题轮换、10 种房间类型、上锁房与额外目标
        ├── render/
        │   ├── campRenderer.ts (1655 行)  # 「星烬营地」废墟幸存地完整场景渲染器
        │   ├── catDenRenderer.ts (693 行) # 「幻梦猫窝」粉色棉花糖治愈房渲染器
        │   └── lighting.ts      (114 行)  # 离散阶梯受光池与双层接触阴影
        ├── storage/
        │   └── saveManager.ts  (263 行)   # localStorage 局内战局存档 + 永久档案 + 设置持久化（含 BGM 开关）
        ├── ui/
        │   └── UIManager.ts   (1488 行)   # 营地HUD、技能栏、设置中心、小地图、重随/跳过三选一、圣卷3-Tab弹窗
        ├── utils/
        │   └── seededRng.ts     (93 行)   # 确定性种子 PRNG 与「今日种子」生成
        └── engine/
            └── GameEngine.ts  (6585 行)   # 核心循环、输入、战斗AI、Boss转阶段与联动、主渲染调度
```

---

## 4. 核心系统速查

### 4.1 三位英雄（古教团重塑 + 真像素图集 `52×52 × 4`）
- `knight`（断誓守夜人 · 艾伦）：`HP 130 / 移速 195 / 伤 29 / 间隔 0.38s / 暴击 12%`；圣银剑气弹（天生多穿透 1）；主动技「守誓举盾」（CD 5s）。
- `ranger`（鸦羽斥候 · 琳）：`HP 92 / 移速 215 / 伤 20 / 间隔 0.25s / 暴击 20%`；疾风银矢；主动技「疾影翻滚」（CD 3s）。
- `mage`（盲卷抄经僧 · 索菲亚）：`HP 108 / 移速 198 / 伤 26 / 间隔 0.32s / 暴击 16%`；秘法星泪；主动技「星泪新星」（CD 5s）。
- 猫猫伙伴：`classic_tabby`（经典狸花猫）与 `orange_tabby`（大橘），均已换装 `48×48 × 4` 真像素图集；主动技「猫扑」（`Space`，CD 6s）。

### 4.2 关卡生态、10 种房间与 4 位 Boss 联动
- **4 大主题循环**：`crypt`（第 1 层 · 幽暗石窟）→ `ossuary`（第 2 层 · 寒霜骨牢）→ `abyss`（第 3 层 · 深渊魔殿）→ `rift`（第 4 层+ · 群星裂隙，无尽模式）。
- **10 种房间**：`start`、`combat`（含额外目标：无伤 / 35s 限时 / 守护 110HP 圣烛）、`boss`、`treasure`（上锁需钥匙）、`shrine`、`altar`、`cat_den`（粉色棉花糖治愈房）、`shop`（局内金币黑市）、`secret`、`cursed`。
- **4 位 Boss 血量与转阶段**：
  - `boss_bell`（司钟修道士 · 莫尔斯）：`1450 HP`，击败铭刻 `bell_echo`（裂钟回响）。
  - `boss_warden`（寒霜圣骸领主 · 维克托）：`2450 HP`，击败铭刻 `warden_frost`（碎冠寒印）。
  - `boss_reaper`（深渊死神 · 卡尔萨斯）：`3950 HP`，触发前两层印记与猫猫彩蛋对话。
  - `boss_eye`（尤格之瞳 · 裂隙投影）：`4800 HP`（第 4 层+ 投影递增）。
  - 1~3 层 Boss 含 **60% / 30% 血量破防转阶段**（2.2s 硬直易伤 `×1.5` + 清弹 + 掉补给）。

### 4.3 道具与协同（26 件道具 + 8 组协同）
- 分类：机制改造（`tear_mod`）、双刃剑诅咒（`curse`，明确正负收益）、猫猫伙伴（`companion`）、基础数值（`stat`）、永久解锁（`moon_seal`、`echo_bell`、`greedy_paw`）。
- 三选一支持 **金币重随**（12 起每次 +6）与 **跳过**（+18 生命 / +10 金币），在清房后统一结算。
- **8 组协同**（`SYNERGY_CONFIGS`）：`fire_line` 燃烧火线、`storm_net` 雷网、`meteor_hammer` 流星回旋锤、`blade_nova` 刃环爆发、`dream_pack` 喵裔共鸣、`phantom_eye` 幻梦追猎、`crimson_rush` 血契狂潮、`thunder_bounce` 折跃雷弧。

### 4.4 音频引擎 V3（`src/game/audio/`）
- **主总线温暖化 EQ**：`LowShelf (+3.5 dB @ 145 Hz)` → `Peaking (-6.5 dB @ 3100 Hz, Q=1.1)` → `LowPass (3600 Hz, Q=0.65)` → `MasterGain (平方曲线)` → `DynamicsCompressor (-12 dB)`。
- **立体声低通混响**：1.35s 脉冲一阶平滑 + `1800 Hz` 低通返回。
- **BGM 与底噪**：4 场景全正弦/三角波低音域编排（无锯齿/方波，680~1280 Hz 低通），营地挂 `fireLoop` 柴火声、地牢/Boss 挂 `windLoop` 石窟微风、猫猫房静音风火仅留暖八音盒。设置中心含独立「背景配乐（BGM）」开关。

### 4.5 存档与设置键名（`saveManager.ts`）
- `ember_survivors_meta_v1`：永久档案（星烬魂晶、战绩、天赋、图鉴、残页、解锁、`bestStage`）
- `ember_survivors_run_v1`：局内战局存档（含 `bossEchoes`、种子、玩家、猫、房间状态）
- 另含移动端横竖屏缩放、摇杆位置、音量与 BGM 独立开关持久化。

---

## 5. 外发协作包中的素材说明（`assets-raw/`）

为了方便你在另一台设备延续完全一致的美术风格，包内 `assets-raw/` 附带了：
- **`style-references/`**：4 张美术风格定调图（方案 A 古教团 / 方案 B 暗黑童话 / 方案 C 冷板岩 / 最终采用的 A+C 混合风格）+ `art_style_comparison.md`。
- **`spritesheets-raw/`**：9 张 AI 生成的原始精灵图集（2 猫 + 3 主角 + 4 Boss，均为最终入选版本）。
- **`previews/`**：处理后的像素预览 PNG。
- **`process_cat_sprites.py`**：chroma-key 去底 + `kcentroid` 采样 + 脚底质心对齐 + 调色板量化 + 连通分量防跨列截断的图集处理脚本。

> **注意**：`src/game/assets/sprites/*.png` 已内联编码进 `catAtlases.ts` 与 `entityAtlases.ts`，如果更换了 PNG，请同步重新生成对应的 `.ts` base64 内联文件。

---

## 6. 当前待办与优先协作方向

1. **【已完成】补齐全部 5 种普通怪的四帧真像素精灵图集**（`enemy_slime` / `enemy_bat` / `enemy_skeleton` / `enemy_knight` / `enemy_acolyte`，已内联至 `entityAtlases.ts` 并接入 `GameEngine.ts`，全角色 14 套图集 100% 覆盖）。
2. **【已接入 35/35 配方 · 可持续微调】主观听感微调（V3 音频）**
   - 全部 35 个 CC0 配方已接入格挡 / 武器差异命中 / 小爆炸 / 协同星光 / 大额金币袋 / 阵亡 / 普通怪击杀 / 拾取回血与钥匙；后续可根据真人试听反馈微调 `soundEngine.ts` 的温暖化 EQ 频点、`swordHit`/`sparkle` 亮度、`reverbReturn`、底噪或 BGM 音量。
3. **【中优】`GameEngine.ts` 进一步模块化拆分**
   - 当前约 6585 行（已拆出 `campRenderer.ts`、`catDenRenderer.ts`、`lighting.ts`），后续可继续拆出 `EnemyAI.ts`、`BossController.ts`、`DungeonRenderer.ts`。
4. **【持续】平衡性与手机端体验实测**
   - 运行 `node scripts/balance-sim.mjs` 辅以真人试玩，校准无尽高层曲线、双刃剑选择率与手机横竖屏按键手感。

---

## 7. 已知踩坑点提醒

1. **TS 严格模式**：开启了 `strict`、`noUnusedLocals`、`noUnusedParameters`，新增代码勿留未用变量/参数。
2. **首帧负 `dt` 防护与非负取模**：保留 `Math.max(0, Math.min(rawDt, 0.05))` 与 `((Math.floor(t) % 2) + 2) % 2`。
3. **单文件打包正则**：`scripts/build-single.mjs` 移除了 Google Fonts `@import`，请勿将引号边界正则改回 `@import[^;]*`。
4. **传统矩阵精灵尺寸**：`pixelSprites.ts` 中若修改传统矩阵精灵，每行字符长度必须严格一致。
5. **Windows PowerShell 5.1**：脚本命令请用 `;` 而非 `&&`/`||`。
6. **双构建习惯**：改动 `src/` 后请同步执行 `npx tsc --noEmit`、`npm run build` 和 `npm run build:single`。

### V4.1 幽暗石窟美术重构（2026-12-23）
- 对用户提供的 7 张幽暗石窟 V4 美术素材进行去黑底（边缘羽化透明恢复）、锐化增强、无损冷青灰石板无缝平铺裁切，以及离线 WebP 压缩（总计 144 KB）。
- 新增 `src/game/assets/cryptV4Assets.ts` 与 `src/game/assets/crypt_v4/*`（同时保留 PNG 原图与 WebP 压缩资源）。
- 在 `src/game/engine/GameEngine.ts` 接入第一层「幽暗石窟」完整分层渲染：
  - 地面层：冷青灰破损石板无缝平铺 + 中央氧化铜罗盘法阵 + 四周墙角 AO 阴影；
  - 墙体层：顶部哥特墙带（拱门铜钟/烛龛/红旗）+ 左右竖直石柱烛台墙（右墙镜像）+ 动态暖琥珀烛光光晕；
  - 道具层：爪足铜火盆（底部中心对齐 + 动态火焰光晕）+ 铁箍木箱（底部中心对齐 + 受击闪白 + 破损裂痕）；
  - 前景层：下沿完整/矮残墙藤蔓前景遮挡（自动避让南门通道以保持门洞可读性）。

### V4.2 幽暗石窟精修：哥特石柱掩体与四向尖拱门框（2026-12-23，基于 `6f7552c`）
- 新增 2 张 16-bit 哥特像素素材并完成去黑底、锐化与 WebP 压缩（共新增 15.2 KB，总计 10 张 WebP 159.3 KB）：
  - `prop_pillar`（59×160，5.3 KB WebP）：雕槽冷青灰石柱、裂纹基座、青苔藤蔓与氧化铜箍带；
  - `door_arch`（156×177，9.9 KB WebP）：哥特尖拱门框、券石与氧化铜拱顶石。
- 在 `src/game/engine/GameEngine.ts` 保留 `6f7552c` 两处修复的基础上接入：
  - 第 1 层 `crypt` 房间石柱掩体改绘 `prop_pillar`（底部中心对齐 + 柔和椭圆投影）；
  - 四向门洞改绘 `door_arch`（按墙体朝向旋转贴合，拱顶石状态徽灯随封门/开启变色，战斗封门叠加红光重型铁栅）。
- 构建验证：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（773.65 KB）及 `check_web_app.py` 全部通过。

### V4.3 全四层地牢美术重构完成（2026-12-23，基于 `6f7552c`）
- 本包已合并 V4.2（幽暗石窟石柱 `prop_pillar` + 四向尖拱门框 `door_arch`）与 V4.3（第 2/3/4 层完整美术）：
  - 第 2 层「寒霜骨牢」(`ossuary`)：冰封蓝灰骨板地面、骸骨烛龛冰锥铁笼墙带、铁链寒冰立柱、冰晶骷髅尖拱门框（4 张 WebP 69.6 KB）。
  - 第 3 层「深渊魔殿」(`abyss`)：黑曜石暗红裂纹地面、古神巨眼祭坛墙带、血符黑曜石立柱、尖刺邪眼尖拱门框（4 张 WebP 48.9 KB）。
  - 第 4 层「群星裂隙」(`rift`)：星轨铜纹石板地面、星云铜镜拱廊墙带、悬浮星象仪立柱、新月星辉尖拱门框（4 张 WebP 62.0 KB）。
- 新增 `src/game/assets/themeV4Assets.ts` 与 `src/game/assets/themes_v4/*`（12 张 WebP + 12 张 PNG 原图），并在 `GameEngine.ts` 保留 `6f7552c` 两处修复的基础上接入全部 4 层地面、墙带、动态墙龛光晕、四向尖拱门框与定制立柱。
- 构建验证：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（1017.81 KB）及 `check_web_app.py` 全部通过。

### V4.3 合入后接手快照（2026-12-23，提交 `a27168b`，供 Gemini 桌面端直接接手）
- **工作区已完全干净同步**（除未追踪的 `handoff/` 旧打包目录外无任何未提交改动），`origin/main` 与 `D:\自动同步文件夹阿里云\暗夜星烬-EmberSurvivors` 均为最新。
- **合入时已顺手修复（提交 `a27168b`）**：
  - 左右侧门尖拱旋转后的深度偏移（`d.h / 2` → `localHalfDepth = (isVerticalWall ? d.w : d.h) / 2`）；
  - 尖拱跨度加宽至 `+42`、红光铁栅与门洞向内收嵌合在拱洞内，并把南/左/右门 `maxArchH` 收紧至 `50`（北门保持 `82` 高耸融入北墙带）。
- **最新构建与运行状态**：
  - `npx tsc --noEmit`、`npm run build`、`npm run build:single` 均零报错；单文件离线包 `dist-single/暗夜星烬-EmberSurvivors.html` 体积 **1017.83 KB**。
  - 本地开发服务正在运行：`http://localhost:5173/`；线上 GitHub Pages：`https://waeryyyyy.github.io/-/`。
- **协作环境提醒**：
  - Windows PowerShell 5.1（命令用 `;` 连接，勿用 `&&`/`||`）；
  - 推送 GitHub 需带代理：`git -c http.proxy=http://127.0.0.1:7890 -c https.proxy=http://127.0.0.1:7890 push origin main`；
  - 同步阿里云目录请排除 `node_modules .git dist handoff`，`dist/` 单独用 `robocopy /MIR`。
- **尚未实机逐层走完验收的项（推荐优先检视）**：
  - 第 1 层南门实拍（本次随机种子未刷出南门）；
  - 第 2 层（寒霜骨牢）、第 3 层（深渊魔殿）、第 4 层（群星裂隙）进房实机亮度、门框与弹幕可读性；
  - V3 音频 `35/35` 全量音效真人试听微调（尤其留意骑士 `swordHit` 与 `sparkle` 是否偏亮）；
  - 长期重构：`GameEngine.ts`（当前约 7,500+ 行）可继续拆出 `EnemyAI.ts`、`BossController.ts`、`DungeonRenderer.ts`。

### V4.4 特殊房间、地牢通用物件、星烬营地与第 2~4 层侧墙/前景残墙全量 V4 升级（2026-12-23）
- **新增 5 个 V4 内联 WebP 素材模块（均保留程序化降级回退）**：
  - `src/game/assets/shopV4Assets.ts`（约 26 KB）：黑市商人、摊位、地毯与商品底座 4 件 V4 精灵，已接入 `GameEngine.ts`。
  - `src/game/assets/specialRoomsV4Assets.ts`（约 42 KB）：圣泉神龛、鲜血祭坛、普通/上锁宝箱、诅咒之眼与密室裂墙 6 件 V4 精灵，已接入 `GameEngine.ts`。
  - `src/game/assets/dungeonPropsV4Assets.ts`（约 27 KB）：下行阶梯、坩埚、地刺、烛台、火盆与木箱 6 件通用地牢物件 V4 精灵，已接入 `GameEngine.ts`。
  - `src/game/assets/campV4Assets.ts`（约 43 KB）：星烬营地 12 件 V4 精灵（传送门、星烬祭坛、档案桌、营火、书架、酒桶、武器架、补给箱、猫窝、训练木桩、青铜日晷、暗绯战旗），已接入 `src/game/render/campRenderer.ts`，保留动态篝火、蒸汽、传送门星涡、悬浮存档水晶、旋转古铜星仪与木桩受击波纹。
  - `src/game/assets/themeWallsV4Assets.ts`（约 41 KB）：第 2~4 层（寒霜骨牢 `ossuary` / 深渊魔殿 `abyss` / 群星裂隙 `rift`）的竖向侧墙与底部前景残墙，已接入 `GameEngine.ts`；沿用第 1 层修复后的四周边框暗色底衬做法，严格避让南门与左右侧门通道，不遮挡地面与石板法阵。
- **UI 重叠修复（`src/style.css`、`src/game/ui/UIManager.ts`）**：
  - Boss 顶部警示横幅收紧位置与字号（`top: 54px`、单行省略、`pointer-events: none`），避免压挡左上目标与北门拱顶；
  - 技能栏冷却期间自动将图标/名称/快捷键淡出至 `opacity: 0.22`，避免遮挡居中倒计时数字；
  - 黑市/祭坛弹窗增加 `max-height: 92vh; overflow-y: auto` 与紧凑间距排版。
- **构建验证**：`npx tsc --noEmit`、`npm run build`、`npm run build:single` 全部零报错通过；单文件离线包 `dist-single/暗夜星烬-EmberSurvivors.html` 体积 **1200.59 KB**。

### V4.5 精品化打磨：修复石窟侧墙损坏伪影、PixiJS 画质档位、全场景可读性与 UI 重构（2026-12-24，基于 `dc6fb2a`）
- **核心修复与美术跃升**：
  - **修复 [cryptV4Assets.ts](src/game/assets/cryptV4Assets.ts) 损坏覆盖 Bug**：移除第 28~29 行误覆盖的 `CRYPT_V4_URIS.crypt_floor_tile`（普通小砖块）与 `CRYPT_V4_URIS.crypt_wall`（损坏紫白晶石伪影），恢复 `512×512` 精雕哥特不规则石板地砖（含苔藓与暗纹）与 `128×384` 正交冷灰青石扶壁侧墙，包体同时净减 ~48 KB。
  - **第 2~4 层主题中央法阵与地面对比度优化**：在 `GameEngine.ts` `renderExtraThemeV4Floor` 的离屏 `floorCacheCanvas` 中为寒霜骨牢（八芒冰骨罗盘）、深渊魔殿（六芒圣印）、群星裂隙（五芒浑天仪）烘焙定制中央浮雕法阵，并柔化过亮砖缝以突出弹幕与怪物可读性（零每帧开销）。
  - **PixiJS v8 光影画质档位 + 无障碍舒适度开关**：`types.ts` / `saveManager.ts` / `UIManager.ts` / `GameEngine.ts` / `pixiWebGLStage.ts` 新增 `graphicsQuality`（`auto` / `high` / `balanced` / `low`）与 `reduceFlash`（减少强闪光）。`auto` 在 PC 默认高画质（2x DPR、Sobel 法线、16 动态光源、双环 Bloom + GPU 粒子池），触屏默认均衡（1.25x DPR、8 光源、跳过 Sobel），`low` 自动回退纯 Canvas 2D。
  - **营地大厅（[campRenderer.ts](src/game/render/campRenderer.ts)）**：新增 `drawWorldLabel` 深色半透明金边背板标签，全面消除 `猫窝` / `试剑假人` / NPC 标签压字与白底隐身；移除红毯上突兀的纯黑大椭圆块并改为织金暗纹与柔和落灰；将生硬黑折线地裂改为双层冷暗蚀刻石缝；为营地飘字补齐深色描边。
  - **地牢战斗视觉与 HUD（[GameEngine.ts](src/game/engine/GameEngine.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）**：
    - `.boss-banner` 移至顶部 HUD 栏下方（桌面 `top: 98px`，窄屏 `138px`，横屏 `76px`），彻底告别横切房间标题；并区分危险警示（暗绯）与探索/楼层提示（`is-info` 黑曜金边）。
    - 统一左上 `LV.X` 鎏金徽章与顶部经验条；起点房操作提示增加半透明暗底背板并下移避开木箱；微调桌面/中宽视口缩放，确保左右高清侧墙完整入镜。
    - 重绘 `poison_pool` 为多层有机翻涌毒液洼地与气泡；重绘警示圈为虚线仪式符文圈；移除地刺 `trap_extended` 生硬 1px 调试红框改用柔和地晕；升级小怪微血条与可破坏木箱微金边晕；微提第 1~4 层暗部环境底光以增强角落敌人可读性；全局飘字补齐深色描边（确保粉色幻梦猫窝同样清晰）。
- **构建与验证**：`npx tsc --noEmit`、`npm run build`、`npm run build:single` 均零报错；`http://localhost:5173/` 实机截图验收营地、设置页、幽暗石窟起始大厅与战斗房均零控制台报错。
- **推荐下一步（可交由 Gemini 桌面端继续出图）**：
  - 长期工程重构：拆分 `GameEngine.ts`（当前约 9,000 行）为 `EnemyAI.ts`、`BossController.ts`、`DungeonRenderer.ts`；
  - 未来独立小游戏打包阶段再将 Base64 图集拆为独立静态资源按需加载以瘦身首屏。

### V4.6 双线协作完成：全 14 套实体 100% HD 化 + 全 4 层 512×512 精雕石板地砖（2026-12-24，基于 `c240950`）
- **Gemini 桌面端（Neon）出图 + 我方审查合入**：
  - **`src/game/assets/entityAtlases.ts`**：默认主角 `knight`（艾伦 · 断誓守夜人）从 `52×52` PNG 升级为 `512×128`（`128×128×4` RGBA WebP，14,228 B，透明底零紫边、脚底基线统一对齐），至此**全游戏 14 套角色/伙伴/小怪/Boss 图集 100% 达成高清规格**。
  - **`src/game/assets/themeV4Assets.ts` & `src/game/assets/themes_v4/*`**：第 2 层寒霜骨牢（`ossuary`，51,526 B WebP / 卷草骨纹）、第 3 层深渊魔殿（`abyss`，35,116 B WebP / 黑曜锁链）、第 4 层群星裂隙（`rift`，49,222 B WebP / 星轨星盘）全部升级为 `512×512` 无缝低噪精雕石板地砖，同步 `0.58` 平铺缩放（与第 1 层幽暗石窟比例完全一致），直接替换对象字面量无覆盖行。
  - **`src/game/engine/GameEngine.ts`**：下调第 2~4 层 `toneTint` 压暗层透明度（`0.06~0.10`），完整呈现新高清地砖雕刻细节。
- **我方并行线（已于 `c240950` 提交）**：移动端均衡档 GPU 粒子降载（`pixiGpuVfx.ts` / `pixiWebGLStage.ts`）+ 幻梦猫窝地面对比度柔化（`catDenRenderer.ts`）。
- **构建与验证**：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（`2294.42 KB`）均零报错通过。

### V4.7 双线协作完成：全四层精雕中央法阵齐平 + `hazardRenderer.ts` 模块化拆分（2026-12-24，基于 `4bb3a3e`）
- **Gemini 桌面端（Neon）出图 + 我方审查合入**：
  - **`src/game/assets/themeV4Assets.ts` & `src/game/assets/themes_v4/*`**：新增 `ThemeV4Kind: 'floor_seal'`，干净合入第 2~4 层 3 张 `480×480` 透明底高清中央地面法阵浮雕（零覆盖行、四角 Alpha 全 `0`、零白边紫边）：
    - `ossuary_floor_seal`（寒霜骨牢 · 八芒冰骨银纹罗盘法阵，63,460 B WebP）
    - `abyss_floor_seal`（深渊魔殿 · 黑曜暗金六芒圣印与暗绯锁链，59,610 B WebP）
    - `rift_floor_seal`（群星裂隙 · 五芒古铜星界浑天仪，48,922 B WebP）
  - **`src/game/engine/GameEngine.ts`**：`renderExtraThemeV4Floor` 优先烘焙 `480×480` 高清法阵（未加载时保留几何法阵兜底），`cacheKey` 纳入 `sealImg` 就绪状态。
- **我方并行线（已于 `4bb3a3e` 提交）**：拆出独立 [hazardRenderer.ts](src/game/render/hazardRenderer.ts)（`GameEngine.ts` 净减 128 行），并完成 `ranger`（琳）、`mage`（索菲亚）及 3 列选人弹窗实机验收（0 报错）。
- **构建与验证**：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（`2518.82 KB`）均零报错通过。

### V4.8 双线协作完成：「逆星科技 · 禁械遗物」支线与 8 张高清资产上线（2026-12-24，基于 `5d46569`）
- **玩法底座（已于 `5d46569` 提交）**：
  - 新增 6 件「禁械·科技」支线道具（总道具 `26→32`）：电弧信标（`tesla_pylon`）、电磁蓄能轨（`rail_capacitor`）、奇点引力锚（`gravity_well`）、断咒电磁脉冲（`emp_pulse`）、浮游观测机（`drone_turret`）、超频冷却芯（`overclock_core`）。
  - 新增 3 组科技×古神协同（总协同 `8→11`）：`星轨磁暴网`、`奇点磁轨炮`、`第九目观测协议`，并补充 2 篇科技支线档案（`tech_branch_1`、`tech_branch_2`）。
  - 新增独立运行时模块 [techSystem.ts](src/game/engine/techSystem.ts) 并接入 [GameEngine.ts](src/game/engine/GameEngine.ts)，升级三选一增加构筑分化权重（已选科技保底 1 张，未入流 55% 概率推荐支线入口）。
- **Gemini 桌面端（Neon）出图 + 我方审查合入**：
  - **`src/game/assets/techV4Assets.ts`**：合入 `v48_tech_pack.zip` 全部 8 张 RGBA 透明底 WebP 高清资产（6 张 `96×96` 道具图标 + 2 张 `128×128` 场景实体精灵 `sprite_tech_pylon` / `sprite_tech_drone`），四角 Alpha 全 `0`、零白边紫边。
  - **[techSystem.ts](src/game/engine/techSystem.ts)**：优先绘制高清特斯拉电弧塔与蝠翼浑天仪浮游观测机（未解码完回退几何绘制），电弧连线同步上移至塔顶玻璃球心。
  - **[UIManager.ts](src/game/ui/UIManager.ts) & [style.css](src/style.css)**：新增 `createItemIconNode`，在圣物图鉴、升级三选一与 HUD 道具槽优先渲染 `img.tech-hd-icon` 并为科技槽位加装 `.is-tech-slot` 钴蓝光边。
- **构建与实机验收**：
  - `npx tsc --noEmit`、`node scripts/balance-sim.mjs`（32 道具 / 11 协同 / `500/500` 种子 `DAY-20261224`）、`npm run build`（主包 `2,203.99 kB`）、`npm run build:single`（`2598.25 KB`）均零报错通过。
  - 内置浏览器实机验收通过：图鉴「禁械·科技」6 张卡片全部加载清晰、升级三选一刷出 `.is-tech` 浮游观测机与电磁蓄能轨、实机战斗触发贯通磁轨光束与浮游观测机、清房全程 **0 控制台报错**。
- **后续可选打磨**：
  - 为 `rail_capacitor` 贯通磁轨增加枪口星芒与沿线火花，微提 6 张科技图标在 `32~40px` 小尺寸下的蓝光对比度；
  - 继续推进「科技支线房 / 禁械遗物台」专属事件与 `GameEngine.ts` 进一步模块化拆分；
  - 实机抽检第 2~4 层新精雕地砖 + 新中央法阵战斗画面。

### V4.9 双线协作完成：DPR/文字锐化修复、独立「禁械脉冲」Q 主动技与零延迟技能衔接（2026-12-24，基于 `91d025e`）
- **核心修复与功能（已于 `91d025e` 提交）**：
  - **根治「越玩越糊 / 文字模糊」**（[pixiWebGLStage.ts](src/game/render/pixiWebGLStage.ts)、[GameEngine.ts](src/game/engine/GameEngine.ts)）：
    - 统一 2D 源画布、WebGL 输出层及 `CanvasSource` 的物理 DPR（`balanced` 1.5x、`high` 2.0x 严格 1:1 对齐，切换画质立即重建）；
    - 收敛 `trauma` 色差触发阈值（`0.24→0.58`）与上限（`0.01→0.0024`），保护高亮白字/标签免受 Sobel 浮雕与 Bloom 泛雾影响，收紧双环 Bloom 半径（`3/9.5→2/6.5`）；
    - 每帧 `render()` 开头强制校验 DPR 并重置 `setTransform`，收敛 `hitZoom` 幅度防止连续暴击小数缩放抖动。
  - **新增独立「禁械脉冲」主动技按钮（`Q` 键 / 黄铜钴蓝第三键）**（[techSystem.ts](src/game/engine/techSystem.ts)、[GameEngine.ts](src/game/engine/GameEngine.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）：
    - 装备任意科技遗物自动解锁显示，基础 CD `8s`（受 `overclock_core` 缩减）；按已装备科技组合释放强化断咒 EMP、电弧布阵、奇点投锚、磁轨满充与浮游观测机齐射。
  - **彻底修复技能衔接卡顿**：
    - 技能按钮从 `click` 改为 `pointerdown` + `touchstart` 零延迟瞬发（75ms 去重防双触发，多指摇杆并发不吞键）；
    - 新增 `0.18s` 技能输入缓冲、主动放技立即打断微顿帧（`hitStopUntilMs = 0`）、补全 `ShiftLeft`/`ShiftRight`/`KeyQ`/`KeyF`/`KeyR` `codeMap` 并过滤长按 `e.repeat`；骑士「守誓举盾」移速从 `0.5` 上调至 `0.72`。
- **Gemini 桌面端（Neon）出图 + 我方审查合入**：
  - 更新 [techV4Assets.ts](src/game/assets/techV4Assets.ts) 合入 `v49_tech_hud_pack.zip` 全部 8 张透明底 WebP 资产（四角 Alpha 全 `0`、零白边紫边）：`tech_active_btn`（`128×128` 主动技星盘按钮图标）、`rail_muzzle_flare`（`128×128` 磁轨枪口十字星芒）及 6 张高对比提亮版科技道具图标（`96×96`）。
  - 接入 [UIManager.ts](src/game/ui/UIManager.ts) `#btn-tech-skill` 与 [techSystem.ts](src/game/engine/techSystem.ts) 磁轨发射端（保留几何兜底）。
- **构建与实机验收**：
  - `npx tsc --noEmit`、`node scripts/balance-sim.mjs`（32 道具 / 11 协同 / `500/500` 种子 `DAY-20261224`）、`npm run build`（主包 `2,233.08 kB`）、`npm run build:single`（`2627.12 KB`）均零报错通过。
  - 内置浏览器实机验收通过：营地与地牢文字锐利无重影、`balanced`/`high` 切换均清晰、图鉴 6 张提亮图标通透、`#btn-tech-skill` 显现并加载星盘图标、按住移动与射击同时瞬发 `Q`/`Shift`/`Space` 无卡顿、磁轨十字星芒正常触发、全程 **0 控制台报错**。

### V5.0 双线协作完成：「群星归位 · 克苏鲁降临」主线核心循环与奇点黑洞重制（2026-12-24，基于 `91c6a9b`）
- **玩法底座（已于 `91c6a9b` 提交）**：
  - **奇点引力锚黑洞特效全面重制**（[techSystem.ts](src/game/engine/techSystem.ts)）：重构为 5 层暗黑哥特天文奇点（空间凹陷暗井 + 反向旋转黄铜星轨环 + 高速旋转吸积盘涡旋 + 24 颗对数螺旋向心坍缩星尘 + 纯黑事件视界与光子环）。
  - **新增主线核心循环「群星归位 · 降临度（0~100%）」**（[eldritchSystem.ts](src/game/engine/eldritchSystem.ts)）：清房（`+5%` / Boss `+12%`）、下层（`+10%`）、祭坛契约（`+10%`）、击碎星碑（`+18%`）推进 4 阶跃迁（`微澜` → `呢喃` → `裂目` → `归位`）并弹出叙事横幅；「幻梦猫窝」安抚（`-18%`）、禁械主动技 `Q`（`-4%` 且推进星碑镇压 `+55%`）、击杀词缀精英掉落「镇星微尘」（`-8%` + 回血 `8`）可主动反制。
  - **战斗房二选一事件「禁封星碑」**：约 40% 未清理战斗房刷出，靠近驻留 / 按住 `E` 镇压（降临度 `-15%`、回血 `16`、爆金币）或打碎引发「逆星暴走」（降临度 `+18%`，唤醒高赏金裂隙精英）。
  - **「古神凝视」裂隙扫射眼 & 精英词缀**：降临度 `≥50%` 战斗房周期张开紫金巨眼警示圈；精英概率携带 `狂热`（临终十字骨弹）/ `寒壳` / `虚空` 词缀光环与微标。
  - **顶栏「群星归位」仪表盘**（[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）：显示阶位、百分比与阶位加成悬停提示。
- **Gemini 桌面端（Neon）出图 + 我方审查合入**：
  - 新增 [abyssV5Assets.ts](src/game/assets/abyssV5Assets.ts) 合入 `v50_abyss_pack.zip` 全部 3 张 RGBA 透明底 WebP 资产（四角 Alpha 全 `0`、零白边紫边）：`singularity_disk`（`192×192` 黄铜星盘吸积盘黑洞漩涡）、`eldritch_eye_hud`（`128×128` 八芒星紫金竖瞳徽章）、`ritual_obelisk`（`128×128` 黑曜石暗绯紫符文禁封星碑），已接入 [GameEngine.ts](src/game/engine/GameEngine.ts) 与 [UIManager.ts](src/game/ui/UIManager.ts)。
- **构建与验证状态**：
  - **已通过**：`npx tsc --noEmit`（0 错误）、`node scripts/balance-sim.mjs`（32 道具 / 11 协同 / `500/500` 种子 `DAY-20261224`）、`npm run build`（主包 `2,298.73 kB`）、`npm run build:single`（`2692.50 KB`）。
  - **待实机抽检**：内置浏览器验收子代理因额度限制（429）中断，尚未完成 V5.0 新贴图与星碑/黑洞/降临度跃迁的线上实机截图抽检（建议在本地打开预览或额度恢复后重试）。

### R1 修地基（本地分支 `feat/r1-save-foundation`，暂未推云，2026-12-24）
- **Gemini 桌面端（Helium）主力施工（5 个文件）**：
  - [types.ts](src/game/types.ts)：新增 `SaveSlotId = 'normal' | 'daily'`，扩展 `RunSaveData`（写入 `version: 2`，兼容读取 `1 | 2`）：`slot`、`roomTimer`、`roomDamaged`、`roomObjectiveFailed`、`roomCandle`、`moonSealUsed`、`echoBellTimer`、`heroSkillCd`/`catSkillCd`/`techSkillCd`、`heroGuardTimer`/`dashTimer`、`alignment`/`alignmentTier`/`obelisk`、`phaseBeforeSave`/`pendingChoices`、`runFlags`、`enemies[].affix`。
  - [eldritchSystem.ts](src/game/engine/eldritchSystem.ts)：新增 `getSnapshot()` / `restoreSnapshot()` 完整保存与恢复降临度、阶位与星碑状态（含 `roomObeliskUsed`）。
  - [saveManager.ts](src/game/storage/saveManager.ts)：实现双槽独立存储（普通槽 `ember_survivors_run_v1` / 每日槽 `ember_survivors_run_daily_v1`）、`loadAllRunSlots()`、`clearAllRunSlots()`，导出/导入支持双槽并向后兼容旧版单槽。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：移除虚假 `80/80` 圣烛中间态；`startNewGame` 只清理对应槽；`saveCurrentRun`/`resumeSavedRun` 完整往返全部新字段与 `levelup` 三选一 `pendingChoices`。
  - [UIManager.ts](src/game/ui/UIManager.ts)：营地与「圣卷/存档」支持双槽各自续玩；开新局/今日挑战遇同槽未完局弹二次确认框。
- **Antigravity Code Review 补洞**：
  - 发现并修复营地北门传送门 `portal_new`（`activateLobbySpot`）绕过覆盖确认直接 `startNewGame` 的漏洞，通过 `EngineCallbacks.onRequestStartNewGame`（[main.ts](src/main.ts)）统一走 `requestStartWithOverwriteCheck('normal')`。
  - **修复单文件版双击黑屏致命 Bug**（[build-single.mjs](scripts/build-single.mjs)）：原 `finalHtml.replace(regex, string)` 遇到 PixiJS 压缩包内的 `$&` 特殊替换符，把 `<script type="module" src="/src/main.ts"></script>` 原样插进了 JS 代码内部引发 `SyntaxError: missing ) after argument list`；现已改为函数回调替换 + 打包后 `new vm.Script()` 强制语法校验 + 残留 `<script type="module"` 断言。
- **已知留存问题（交 R2/R3 跟进）**：
  - `resumeSavedRun()` 中无尽模式 `if (this.endlessMode) this.rollStageModifier()` 续玩会重骰当层挑战规则，建议 R2 随 `seededRng.fork()` 一并固定；
  - 已完成 `dist-single` `new vm.Script()` 语法校验、零外链静态审计与内存 `localStorage` 单元测试，且用户已亲自双击 [暗夜星烬-EmberSurvivors.html](dist-single/暗夜星烬-EmberSurvivors.html) 确认可正常开局。

### R2 公平随机与首层节奏（本地分支 `feat/r2-fair-rng-and-pacing`，暂未推云，2026-12-24）
- **Gemini 桌面端（Neon）主力施工（3 个源码文件 + 1 个验收脚本）**：
  - [dungeonGenerator.ts](src/game/dungeon/dungeonGenerator.ts)：先构建房型映射表 `typeMap`；第 1 层增加「首层邻门必战」互换（确保起点 `(0,0)` 至少 1 扇邻门直通 `combat` 房，且不替换 `boss`/`treasure`）；新增「零钥匙路径兜底连通」BFS 检查，沿最短路径解锁阻断 Boss 房的上锁房，保证零钥匙 100% 可达。
  - [eldritchSystem.ts](src/game/engine/eldritchSystem.ts)：`update()` 支持可选参数 `rngFn: () => number = Math.random`，古神凝视巨眼生成坐标接入可复现随机源。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：基于 `this.runSeed` 维护 `runRng`/`combatRng` 与 `rngCounters`（随 `runFlags` 持久化进存档并在读档时恢复）；封装 `forkRng(salt)` 将玩法决策随机全部迁移（含 `rollStageModifier()` 固定为 `modifier:<层>` 修复 R1 留存的续玩重骰 Bug、战斗房阵容/精英/词缀/位置/怪物属性、掉落/宝箱/木箱/清房奖励、祭坛/商店/星碑事件、升级三选一与重随、暴击/连锁闪电/Boss 落点与攻击冷却、古神凝视坐标）；顺带补全祭坛与商店触发三选一时写入 `this.currentLevelChoices = choices`；新增首层首次进入未清理战斗房的一次性引导提示（`hint_f1_combat` 持久化）；新增猫扑落地金色肉球爪印光环与「清弹 ×N!」飘字反馈。
  - [check-dungeon-fairness.mjs](scripts/check-dungeon-fairness.mjs)：基于内存 `esbuild` 打包校验 `dungeonGenerator.ts`，不产生临时文件，批量校验 1,000 颗首层种子并输出 R4 前节奏基准。
- **Antigravity Code Review 补洞**：
  - 清理 [GameEngine.ts](src/game/engine/GameEngine.ts) 中最后 3 处影响玩法的裸 `Math.random()`（`fire_line` 燃烧火线灼烧地面、环绕刀片割伤触发、史莱姆分裂位置与初速度），全部切换为 `this.combatRng.next()`；其余残留均确认仅用于纯视觉粒子/抖动/动画偏移。
  - 审查确认 `catPawPrints` 的 `ctx.save()`/`restore()` 配对完整且切房/读档/重开均正确清空。
- **R4 誓约合入前 · 首层节奏基准统计（1,000 颗种子）**：
  - `[断言 1]` 首层起点邻门至少 1 间 `combat` 房：`1000/1000`
  - `[断言 2]` 零钥匙 BFS 从 `(0,0)` 抵达 Boss 房：`1000/1000`
  - `[断言 3]` 同种子连开 10 次结构一致性：`10/10`
  - 平均房间数 `11.00`｜平均战斗房数 `3.04`｜上锁房率 `9.09% (1000/11000)`｜起点邻门战斗率 `45.24% (1388/3068)`
  - 特殊房出现率（每张图）：`treasure 100.0%` / `shrine 100.0%` / `secret 100.0%` / `altar 82.0%` / `cat_den 80.0%` / `shop 73.4%` / `cursed 60.6%`
- **构建与校验结果**：`npx tsc --noEmit`、`node scripts/check-dungeon-fairness.mjs`、`node scripts/balance-sim.mjs`（32 道具 / 11 协同 / `500/500` 连通）、`npm run build`（主包 `2,310.43 kB`）、`npm run build:single`（`2704.14 KB`）、`check_single_syntax.mjs`、`test_r1_save.mjs` 全部通过。
- **已知限制**：
  - `check-dungeon-fairness.mjs` 当前自动化断言覆盖地牢结构 10/10 一致；房间怪物阵容/精英/词缀确定性已通过 `forkRng('encounter:...')` 静态审查确认，尚未做运行期 10 次自动开局对账脚本；
  - 本批尚未完成内置浏览器自动实机截图验收（留待用户本地双击实测首层引导与猫扑爪印/清弹反馈）。
  - `fire_line`（`dt * 16`）与环绕刀片（`dt * 5.5`）仍为帧率相关概率触发，仅已替换随机源，后续需要时再改冷却计时器。

### R2.5 禁械蓝图解锁制 + 蓄能炮硫磺火重做 + 脚底方向指示（本地分支 `feat/r2.5-tech-blueprint-railgun-aim`，暂未推云，2026-12-24）
- **Gemini 桌面端（Neon）主力施工（6 个文件）**：
  - [weapons.ts](src/game/config/weapons.ts)：新增 `TEST_UNLOCK_ALL_TECH = true` 测试期全解锁开关、`TECH_ITEM_IDS`、`TECH_META_CONFIGS`、`getTechMetaUpgradeCost()` 与 `getTechMetaMult()`（每级 +10%，Lv.3 为 `1.30x`）；更新 `rail_capacitor` 文案为「电磁蓄能炮」。
  - [types.ts](src/game/types.ts) & [saveManager.ts](src/game/storage/saveManager.ts)：`MetaSaveData` 增量扩展可选字段 `techBlueprints?: number` 与 `techLevels?: Partial<Record<UpgradeItemId, number>>`（旧档缺省 `0` / `{}` 并做非负整数安全校验）。
  - [techSystem.ts](src/game/engine/techSystem.ts)：`TechRailBeam` 升级为多段折线 `points`；新增 `computeRailAimPath()`（与瞄准预览共享最多 2 次镜面折射几何）、`applyHomingBend()`（追踪/猫眼柔滑弯折吸附）、`RailBeamMods`（叠加 `multishot`、`ricochet`、`homing`、`ember`、`chainBolt`、`heavyCaliber`、`piercing`、`critChance`、`chargeRatio`、`metaMult` 与奇点坍缩）；新增 `renderRailAimGuide()`（虚线轨迹 + 折射预览点 + 脚下蓄力环）；全部局外强度倍率 `metaMult` 接入电弧/奇点/EMP/浮游机/磁轨炮。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：实现蓝图掉落（Boss 必掉 1 张 / 星碑 50% / 宝箱房 35%，全走 `forkRng`）与 `upgradeTechMeta()`；`rail_capacitor >= 1` 时完全替代普攻（保留猫猫射击），支持键鼠与移动端右摇杆长按蓄力瞄准、松手发射（`>= 0.22` 发射，`< 0.22` 取消，切房/暂停/弹窗自动重置蓄力）；保留 `Q` 禁械脉冲「磁轨满充」连招；新增 `renderHeroAimIndicator()` 脚底暗金/圣银/受击红/蓄力钴蓝方向指示小箭头与引导弧。
  - [UIManager.ts](src/game/ui/UIManager.ts)：`renderAltarMenu()` 顶部新增「`🔮 星烬强化 | ⚙ 禁械工坊`」双 Tab，复用 `createItemIconNode` 展示 6 件科技图标、等级、加成与真实可用的蓝图+魂晶解锁/升级按钮，测试模式顶部醒目提示。
- **Antigravity Code Review 补洞**：
  - [UIManager.ts](src/game/ui/UIManager.ts)：图鉴页 `lockedByUnlock` 同步兼容科技道具的 `TEST_UNLOCK_ALL_TECH` 与 `getTechMetaLevel()`（防止正式版关闭开关后图鉴错显已解锁）；测试模式下 `lv === 0` 按钮文案改为「强化」，避免与顶部已默认解锁提示冲突。
  - [techSystem.ts](src/game/engine/techSystem.ts)：奇点坍缩击中的敌人计入 `totalHits`，保证满蓄力光束引爆奇点时同样触发过载顿帧。
  - 静态扫描确认 `techSystem.ts` / `weapons.ts` / `UIManager.ts` / `saveManager.ts` 零处裸 `Math.random()`。
- **验收结果**：
  - `npx tsc --noEmit`：通过（0 错误）
  - `test_r25_rail_and_meta.mjs`：通过（`TEST_UNLOCK_ALL_TECH=true` / 6 件科技配置 / 折射路径 4 点且未越墙 / 3 光束齐射 / 炽焰火带回调 15 / 连锁雷弧回调 2 / 奇点坍缩 / 过载命中 6）
  - `node scripts/balance-sim.mjs`：通过（32 道具 / 11 协同 / `500/500` 连通）
  - `node scripts/check-dungeon-fairness.mjs`：通过（`1000/1000` 邻门必战 / `1000/1000` 零钥匙连通 / `10/10` 结构一致）
  - `npm run build`：通过（主包 `2,324.33 kB`）
  - `npm run build:single`：通过（[暗夜星烬-EmberSurvivors.html](dist-single/暗夜星烬-EmberSurvivors.html) `2717.89 KB`）
  - `check_single_syntax.mjs` & `test_r1_save.mjs`：全部通过（6/6）
- **已知限制 / 后续可调**：
  - 本批尚未完成内置浏览器自动实机截图抽检（留待用户本地双击实测禁械工坊、蓄能炮手感与脚底箭头观感）。
  - 蓄能炮 `multishot` + `ember_burst` 同时叠满时每束最多铺 5 段火带（如 3 束共 15 段），后续如实测偏花或偏强可加总上限（例如 8 段）。
  - 正式版上线前记得将 `TEST_UNLOCK_ALL_TECH` 改为 `false` 即可切换为严格图纸解锁制。

### R2.6 角色生动攻击动作与智能面向系统（本地分支 `feat/r2.6-hero-anim-and-facing`，暂未推云，2026-12-24）
- **Gemini 桌面端（Neon）主力施工（仅改 [GameEngine.ts](src/game/engine/GameEngine.ts)）**：
  - **智能面向系统**：新增 `isAimControllingFacing()` 与 `setHeroFacing()`，彻底修复移动逻辑与射击逻辑互抢 `player.facing` 的问题；主动攻击 / 蓄力 / 鼠标瞄准时绝对服从 `aimAngle`（`|cos(aimAngle)| > 0.14` 防 90° 抽搐），纯走位与营地漫游时 `facing` 与脚底方向箭头通过最短角差插值平滑跟随移动方向。
  - **丝滑转身与体态区分**：新增 `heroFacingScale`（转身瞬态置 `0.35`，约 `0.10s` 弹性回弹并严格回归 `1.0` 不糊像素）；依据 `strafeDot` 区分顺向冲刺前倾与倒步撤射后仰体态（颠簸幅度与倾斜度自适应）。
  - **生动攻击动作与前后纵深**：新增 `heroAttackAnim`（`0.18s` 相位）、`heroRailReleaseFlash`（`0.24s` 过载发射冲击）与 `renderHeroAttackFx()`，保留 `52×52×4` 高清精灵图集不破像素，叠加：
    - 骑士 `knight`：随 `swingSign` 交替前扑垫步（`+4~6px`）+ 腰肩扭转 + 近身残影剑弧闪光；
    - 游侠 `ranger`：肩部快速后仰压缩与纵向弹回 + 弓弦震颤气浪与十字星芒；
    - 法师 `mage`：施法微悬浮抬升（`-4px`）+ 法袍柔倾 + 前方星环法印脉冲；
    - 蓄能炮 `rail_capacitor`：蓄力期微蹲后撤蓄势与渐强高频微颤，松手发射剧烈后坐与方向性冲击环；
    - 上下纵深层级：`sin(aimAngle) < -0.52`（朝上/斜上）攻击火花/剑弧/法印画在角色图集身后，`> 0.52`（朝下/斜下）压低俯身画在身前。
  - 营地大厅 `renderHeroEntity` 调用同步透传新可选状态（默认值安全兼容）。
- **Antigravity Code Review 与验收结果**：
  - 静态审查确认所有 `ctx.save()`/`ctx.restore()` 严格配对、无新增裸 `Math.random()`、`player.facing` 赋值全部经 `setHeroFacing()` 管控；`cua-driver` 会话已释放。
  - `npx tsc --noEmit` / `node scripts/balance-sim.mjs` / `node scripts/check-dungeon-fairness.mjs` / `test_r25_rail_and_meta.mjs` / `test_r1_save.mjs`（6/6） / `check_single_syntax.mjs` 全部通过。
  - `npm run build`（主包 `2,328.53 kB`）与 `npm run build:single`（[暗夜星烬-EmberSurvivors.html](dist-single/暗夜星烬-EmberSurvivors.html) `2721.93 KB`）均零报错通过。
- **已知限制**：
  - 尚未在内置浏览器做自动实机动画截图验收，建议用户双击本地单文件版体验三职业挥砍/拉弓/施法、倒步撤射与朝上/朝下纵深层级表现。

### R3 第一幕终改造 & 完整剧情大纲定稿（本地分支 `feat/r3-act1-finale-and-rift`，暂未推云，2026-12-24）
- **正式剧情母本**：新增 [STORY_OUTLINE.md](STORY_OUTLINE.md)（约 59 KB，含核心立意、三大终极真相、编年史、角色小传、三幕九层主线、中篇小说正稿《九目之外的篝火》、三真结局+隐藏猫彩蛋与 21 张残页/存档标记/台词池映射）。
- **Gemini 桌面端（Neon）主力施工（7 个文件）**：
  - [types.ts](src/game/types.ts) & [saveManager.ts](src/game/storage/saveManager.ts)：`GamePhase` 新增 `'act1_clear'`，`LobbySpotId` 新增 `'portal_rift'`；`MetaSaveData` 增量扩展可选字段 `act1Cleared`（默认 `false`）、`observatorySpared`（默认 `null`）、`endingsUnlocked`（默认 `[]`）、`catPetCount`（默认 `0`），旧档安全迁移且不影响 R1 双槽隔离。
  - [lore.ts](src/game/config/lore.ts)：保留 `page_1~page_7` 零矛盾，新增 `page_8~page_12`（`VIII《裂隙边缘的星图》` / `IX《奥古斯特的铜片》` / `X《失明唱诗班的乐谱》` / `XI《黑松村的最后灶火》` / `XII《第九目观测协议 · 残章》`），新增 `BOSS_PHASE_LINES`（第 1~4 层 Boss 破防短台词）与 `ACT1_FINALE_INFO`。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：第 3 层卡尔萨斯击败后改为触发 `'act1_clear'` 幕间结算（点亮 `act1Cleared`、保留 `first_victory` 兼容奖励、琳通关解锁 `page_11`），提供 `continueIntoRift()`（不强制进无尽）与 `settleAct1AndReturnLobby()`（发魂晶并清当前槽）；第 4 层「群星裂隙」转正为正式层（踏入解锁 `page_8`、击败投影解锁 `page_10`，不干扰无尽模式）；补齐 `page_9`（获蓝图/强化）、`page_11`（营地猫窝互动满 5 次）、`page_12`（激活科技协同）；接入 Boss 首次转阶段短台词；新增营地 `portal_rift` 互动与 `startRiftRun()`（直入第 4 层：Lv.6、满血、30 金币、2 次待选升级，仅清理普通槽）。
  - [campRenderer.ts](src/game/render/campRenderer.ts)：北墙豁口扩展为 `[0, 155, -145]`，在 `(-145, -238)` 绘制与右侧回溯裂隙对称的暗紫金「裂隙之门」（未解锁暗石封印锁印 / 已解锁紫金星辉微旋光幕与确定性星尘粒子，零 `Math.random()`）及热区。
  - [UIManager.ts](src/game/ui/UIManager.ts) & [main.ts](src/main.ts)：新增 `renderAct1ClearMenu()`（绝笔引语 + 统计 + 深入第 4 层/返回营地双按钮）、`requestStartRiftWithOverwriteCheck()` 与 `onRequestStartRift` 回调；圣卷页动态显示 `X/12`；第 4 层胜利标题更新为「群星裂隙 · 第一幕完全突破」并保留无尽入口（前往第 5 层+）。
- **Antigravity Code Review 与验收结果**：
  - 审查确认 `act1_clear` 可完整进出存档续玩、`settleAct1AndReturnLobby()` 只清当前槽且保留 `act1Cleared`、`campRenderer.ts` 零裸 `Math.random()`；`cua-driver` 会话已释放。
  - `npx tsc --noEmit` / `test_r3_act1.mjs`（12 张残页 / 4 Boss 台词 / 第 4 层同种子 `10/10` 一致 / 旧档默认迁移） / `test_r25_rail_and_meta.mjs` / `test_r1_save.mjs`（6/6） / `node scripts/balance-sim.mjs` / `node scripts/check-dungeon-fairness.mjs` / `check_single_syntax.mjs` 全部通过。
  - `npm run build`（主包 `2,341.53 kB`）与 `npm run build:single`（[暗夜星烬-EmberSurvivors.html](dist-single/暗夜星烬-EmberSurvivors.html) `2738.08 KB`）均零报错通过。
- **已知限制**：
  - 尚未在内置浏览器做自动实机截图验收，建议双击本地单文件版体验营地北墙对称「裂隙之门」（封印态）、圣卷 `X/12` 残页与第 3 层「第一幕终」结算演出。
  - R3 中 `startRiftRun` 以 Lv.6 + 2 次待选升级开局，后续实测第 4 层难度偏紧时可微调初始升级次数或血量补偿。

### R4 誓约 + 今日星象 + 三选一一行协同提示（本地分支 `feat/r4-vows-stars-and-synergy-hint`，暂未推云，2026-12-24）
- **Gemini 桌面端（Neon）主力施工（5 个源码文件）**：
  - [types.ts](src/game/types.ts) & [weapons.ts](src/game/config/weapons.ts)：新增 `ItemArchetype`（8 流派框架）、`VowId`（`ember`/`storm`/`observatory`/`none`）、`ARCHETYPE_META`、`BANNABLE_ARCHETYPES`、`VOW_CONFIGS`；为全部 **32 件道具** 回填唯一主归属 `archetype` 与多标签 `tags`（分布：`storm 3 / arcane 5 / blade 4 / ember 2 / curse 4 / cat 5 / vanguard 3 / tech 6`）。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：`initNewRun()` 由 `forkRng('vow')` / `forkRng('ban')` 确定性派生本局誓约与禁用流派（每日挑战全端同誓约同禁流派），持久化至 `runFlags` 并在 `resumeSavedRun()` 无损复原（旧档默认 `none` / `null`）；誓约数值全覆盖生效（伤害/治疗/移速/技能 CD/受伤/暴击/科技强度/开局金币）；`generateUpgradeOptions()` 采用确定性加权排序并计算 `synergyHint`（`ready` > `missing` > `active`）。
  - [UIManager.ts](src/game/ui/UIManager.ts) & [style.css](src/style.css)：升级三选一卡片增加紧凑一行协同提示（适配 390px 竖屏与横屏），HUD 顶部状态栏新增誓约与今日禁流派微徽章。
- **验收结果**：`npx tsc --noEmit`、`test_r4_vows.mjs`、`test_r3_act1.mjs`、`test_r1_save.mjs`（6/6）、`check_single_syntax.mjs`、`node scripts/balance-sim.mjs`、`node scripts/check-dungeon-fairness.mjs`、`npm run build`、`npm run build:single` 全部通过（`cua-driver` 会话已释放）。
- **交接与后续提醒**：已创建最新无缝接班文档 [GEMINI_HANDOFF_CURRENT.md](GEMINI_HANDOFF_CURRENT.md)；当前誓约由 `forkRng('vow')` 自动指派，后续如需营地开局手动选誓约面板可基于 `startNewGame(..., chosenVow)` 扩展。下一站按路线推进 **R5a（第 5 层 · 潮汐回廊）**。

### R7 质检修复（本地分支 `feat/r7-act3-and-true-endings`，待用户确认合并推云，2026-12-25）
- **背景**：Gemini 已独立完成 R5a（第 5 层潮汐回廊 / 塞壬娜）、R5b（第 6 层沉眠之茧 / 玛拉 / 赫耳墨斯 `observatorySpared`）、R6（40 件道具 / 13 组协同 / 8 流派分组图鉴 / 四态协同提示）、R7（第 7~9 层 / 3 新 Boss / 21 张残页 / 4 大结局与降临度反转）并做好 `backup-r5a~r7` 标签及 `version-backups/*.html`。
- **Antigravity 深度审查与修复（5 项真 Bug）**：
  1. [GameEngine.ts](src/game/engine/GameEngine.ts)：`boss_august` 转阶段台词、`finishVictory` 终幕结局判定与 `emitHud` 三处统一改读本局 `this.observatorySpared`，根治双槽/跨局串档污染。
  2. [lore.ts](src/game/config/lore.ts)：`catNestInteracted` 缺省值由 `?? true` 修正为 `?? false`，防止缺失字段误触发隐藏猫结局。
  3. [GameEngine.ts](src/game/engine/GameEngine.ts)：补齐第 7/8/9 层（`observatory` / `belfry` / `dreamcore`）专属环境光、门灯、地板底色、法阵光色、墙底色与 WebGL 后处理氛围，不再掉回第 1 层 `crypt` 配色。
  4. [GameEngine.ts](src/game/engine/GameEngine.ts)：`damageEnemy` 入口增加 `if (enemy.hp <= 0) return;` 守卫，防止 `cinder_inferno` 连环爆炸对已死目标重复触发。
  5. [GameEngine.ts](src/game/engine/GameEngine.ts)：`checkPortalEntry` 在第 6 层 `this.cocoonSealed === true` 时拦截直接切层并提示先撕开茧膜。
- **回归验证**：`npx tsc --noEmit`、`test_r7_full.mjs`、`test_r4_vows.mjs`（更新为 40 道具）、`test_r25_rail_and_meta.mjs`、`test_r1_save.mjs`（6/6）、`balance-sim.mjs`、`check-dungeon-fairness.mjs`、`npm run build`（主包 `2,601.41 kB`）、`npm run build:single`（`3006.22 KB`）、`check_single_syntax.mjs` 全部通过。
- **待办建议（交回 Gemini Neon 主力施工）**：将第 5~6 层 `boss_sirena` / `boss_mara` 与第 7~9 层 `observatory` / `belfry` / `dreamcore` 轻量占位图升级为高清精雕透明底图集；可选增加营地第 7 层直达门。

### R7.5 代码侧：营地第 7 层直达入口与图鉴破眠提示（本地分支 `feat/r7.5-act2-act3-hd-art-and-portal`，待美术升级完后验收合并，2026-12-25）
- **已完成（代码侧，Antigravity）**：
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：`startRiftRun()` 与 `initNewRun()` 扩展支持 `startStage: 4 | 7 = 4` 及 `chosenObservatorySpared?: boolean | null`（直入第 7 层给 Lv.10、60 金币、3 次待选升级、`xpToNext: 150`，解锁 `page_8/13/15/18` 并标记 `observatoryEventDone = true`）；`portal_rift` 提示在 `metaSave.act2Cleared` 时更新为「裂隙之门（直入第 4 / 7 层）」。
  - [UIManager.ts](src/game/ui/UIManager.ts)：`requestStartRiftWithOverwriteCheck()` 在通关第二幕后提供「第 4 层 · 群星裂隙 (Lv.6)」「第 7 层 · 逆星观测穹顶 (Lv.10)」（含 `保留重启` / `断电拆解` 单选框）「继续普通存档（如有）」「取消」，保持双槽隔离。
  - [lore.ts](src/game/config/lore.ts)：`BESTIARY_LORE`「尤格之瞳 · 沉眠母神本体」补齐低降临度下重击/蓄能炮触发 `1.35x` 破眠易伤说明。
  - [R7.5_TASK_FOR_GEMINI.md](R7.5_TASK_FOR_GEMINI.md)：整理第 5~9 层高清透明底像素美术升级完整任务单（`boss_sirena`/`boss_mara`、`observatory`/`belfry`/`dreamcore` 全套、`tide`/`cocoon` 偏小素材补强，WebP 总包预算 ≤ 4.5MB），供 Gemini Neon 施工。
- **回归验证**：`npx tsc --noEmit`、`test_r7_full.mjs`、`test_r4_vows.mjs`、`test_r25_rail_and_meta.mjs`、`test_r1_save.mjs`（6/6）、`balance-sim.mjs`、`check-dungeon-fairness.mjs`、`npm run build`（主包 `2,603.35 kB`）、`npm run build:single`（`3008.34 KB`）、`check_single_syntax.mjs` 全部通过。
- **已完成（美术侧，Gemini Neon 出图 + Antigravity 独立审图验收，2026-12-25）**：
  - 合入 `r75_hd_assets.json` 全部 **31 张** 高清 WebP 资产（[entityAtlases.ts](src/game/assets/entityAtlases.ts) +2 / [themeV4Assets.ts](src/game/assets/themeV4Assets.ts) +21 / [themeWallsV4Assets.ts](src/game/assets/themeWallsV4Assets.ts) +8），`31/31` URI 字节精确匹配、`git diff` 净 `31 insertions / 31 deletions`。
  - 独立 Alpha 与目视质检全过：`boss_sirena`（576×144, 28.84 KB）、`boss_mara`（576×144, 31.39 KB）与 5 张 `480×480` 中央法阵、`prop_pillar`、`door_arch` 四角 Alpha 全为 `[0,0,0,0]`、零白边紫边；`fg_full` 顶透明底实心（`[0,0,255,255]`）。
  - 全套回归与双构建通过：`tsc` 0 错误、`test_r7_full` / `test_r4_vows` / `test_r25_rail_and_meta` / `test_r1_save`（6/6）/ `balance-sim`（500/500）/ `check-dungeon-fairness`（1000/1000 / 1000/1000 / 10/10）、`npm run build`（主包 `3,179.65 kB`）、`npm run build:single`（`3,571.14 KB / 3.49 MB`，≤ 4.5 MB 上限）、`check_single_syntax.mjs` 通过。
  - **待用户拍板**：将 `R5a ~ R7.5` 合并至 `main` 并推送 GitHub 与阿里云同步盘（`r75_hd_assets.json` 保留在本地未追踪，可按需归档）。

### R8 第 5~9 层剧情新怪物 + 全游戏数值平衡核算（本地分支 `feat/r8-act2-act3-monsters-and-balance`，待用户确认合并推云，2026-12-25）
- **双线分工**：Gemini Neon 完成 6 只新怪 AI/前摇/渲染、遭遇配方、魔物志词条与 6 张 `512×128` 透明底四帧图集出图；Antigravity 独立审图、注入 [entityAtlases.ts](src/game/assets/entityAtlases.ts)、Code Review 补洞，并基于 **`roguelike-game-designer` + `roguelike`** 完成全游戏数值核算与调优。
- **6 只新怪物（3 生态变体 + 3 新机制怪，全部四角 Alpha=`[0,0,0,0]`、零白边紫边、合计 117.53 KB WebP）**：
  - `drowned_acolyte` 溺海颂灯僧（17.44 KB）：退潮失盾且承受 `1.20x` 易伤，高潮护盾扩至 `175px` 并扩散减速水波。
  - `silk_skeleton` 茧丝弩骨（18.97 KB）：连射 2 枚散射丝骨箭，落点留 `2.4s` 减速茧丝带。
  - `brass_sentinel` 逆星铜卫（23.47 KB）：正面重盾减伤，死后 `0.65s` 引爆**仅伤敌方**的 EMP 脉冲（破盾麻痹并微降 `1%` 降临度）。
  - `tide_choirist` 潮歌水妖（22.32 KB）：`0.85s` 吟唱扩散带 `~70°` 安全缺口的声波弹环。
  - `prism_eye` 棱镜观测眼（23.17 KB）：`0.95s` 校准光束后半程锁死方向，发射**可被石柱截断**的短暂激光。
  - `dream_moth` 忘却梦蛾（12.16 KB）：`0.55s` 紫金残影预警闪现；随降临度切换温柔/暴走双态（高降临度 `45%` 爆「镇星微尘」）。
- **审查补洞与 UX 改进**：
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：`advanceToNextStage()` 补清 `silkZones`/`empBursts`/`prismBeams`/`tideWaves`/`playerInSilk`/`playerTideSlowTimer`；`saveCurrentRun()`/`resumeSavedRun()` 补齐 **`act2_clear`**；`continueIntoRift()` 与 [lore.ts](src/game/config/lore.ts) `ACT1_FINALE_INFO` 明确标注第 4 层击破直达全新第 5 层「潮汐回廊」。
  - [UIManager.ts](src/game/ui/UIManager.ts)：设置弹窗底部新增版本标识 `vR8 (20261225)` 便于手机端核验缓存。
  - 静态扫描确认 R8 新增代码零处裸 `Math.random()`、新增 `ctx.save()`/`ctx.restore()` `10/10` 严格配对。
- **双 Skill 数值核算与平衡调优**（新增 [balance-audit-r8.mjs](scripts/balance-audit-r8.mjs)）：
  - `overclock_core`（超频冷却芯）：射速从 `Math.pow(0.80, lv)` 回调至 `Math.pow(0.83, lv)`（对齐文案 `+20%` 射速，保留过热 6 HP 代价）。
  - `heavy_caliber`（铅核巨弹）：伤害 `+62% → +48%`（Lv1 DPS `+37.3% → +25.4%`，匹配低风险迟缓代价）。
  - `iron_bastion`（黑铁壁垒）：`HP +22 / 移速 -3%` → `HP +18 / 移速 -5%`（保留 8% 减伤，与 `vitality` 拉开取舍）。
  - `crimson_edge`（猩红断刃）：伤害 `+10% → +8%`（保留暴伤 `+25%` 与首级穿透 `+1`）。
  - 第 5~9 层 Boss 血量曲线回调（`5600/6800/7800/9200/12000` → **`6600/8400/10200/12800/17500`**），中位 TTK 平滑落在 `10.6s ~ 14.0s`（第 9 层深眠 `18.4s` / 破眠 `9.8s` / 半醒暴露 `8.6s`）；小怪 `hpMult` 上限 `5.2 → 6.5`；5 套新遭遇配方扩至 `8~10` 只。
- **验收状态**：`tsc` / `test_r7_full` / `test_r4_vows` / `test_r25_rail_and_meta` / `test_r1_save`（6/6）/ `balance-sim`（500/500）/ `balance-audit-r8` / `check-dungeon-fairness`（1000/1000 / 1000/1000 / 10/10）/ `npm run build`（主包 `3,365.80 kB`）/ `npm run build:single`（`3754.48 KB / 3.67 MB`，≤ 4.2 MB 上限）全部通过（**未合并 `main`、未推云**）。

### R8.1 视觉精修：三英雄主动技特效 + 立体石柱 + 真 2.5D 内嵌门廊（2026-12-25，已推云）
- **`6a24d7c`** [GameEngine.ts](src/game/engine/GameEngine.ts)：升级三英雄主动技特效——骑士「守誓举盾」（`renderKnightGuardShield` 多层圣银符文盾 + 鎏金圣徽 + 展开冲击波 + 格挡白金闪击）、游侠「疾影翻滚」（`renderDashGhostsAndNovaFx` 真精灵残影队列 + 5 条疾风速度线 + 起落风环 + 补接 `playDash()`）、法师「星泪新星」（双层反向旋转八芒星阵 + 8 道放射星芒刺 + 圣白内环）。
- **`be6f6f9`** / **`88b06ed`** / **`201229f`** [GameEngine.ts](src/game/engine/GameEngine.ts) & [style.css](src/style.css)：石柱按碰撞盒放宽比例并补右下方斜向长投影、贴地 AO 与倒角石基座垫台；南门/左右侧门废弃旋转正立面贴纸，重构为 `renderRecessedCorridorDoor` **真 2.5D 内嵌厚石门廊**（古铜箍带石门墩 + 4 级透视石阶走廊 + 扇形地面溢光 + 重型垂直暗铁闸门与猩红封印菱晶）；`.boss-banner` 下移至 `top: 148px` 彻底避开左上三行徽章；版本号更新为 `vR8.1 (20261225)`。
- **验收**：Edge Headless Playwright 实拍确认 0 控制台报错、双构建与 `check_single_syntax.mjs` 通过，已同步推送 `origin/main`、`backup-r8.1` 与阿里云备份盘。

### R5a 第二幕上：第 5 层 · 潮汐回廊（本地分支 `feat/r5a-stage5-tidal-corridor`，暂未推云，2026-12-24）
- **Gemini 桌面端独立全栈施工（美术 + 代码 + 验证，12 个源码/资源文件）**：
  - **高清像素主题与 Boss 资产注入**（[themeV4Assets.ts](src/game/assets/themeV4Assets.ts)、[themeWallsV4Assets.ts](src/game/assets/themeWallsV4Assets.ts)、[entityAtlases.ts](src/game/assets/entityAtlases.ts)、[pixelSprites.ts](src/game/assets/pixelSprites.ts)）：新增 `'tide'` 主题 7 件透明 WebP 环境素材（`floor_tile` 512×512、`frame` 960×240、`prop_pillar` 180×260、`door_arch` 256×256、`floor_seal` 480×480、`side_wall` 128×512、`fg_full` 960×104）与 `boss_sirena` 4 帧透明图集（`576×144`），全部通过四角透明 Alpha=0 断言并补齐 `pixelSprites` 兜底配色与精灵。
  - **第 5 层正式转正与核心机制**（[types.ts](src/game/types.ts)、[dungeonGenerator.ts](src/game/dungeon/dungeonGenerator.ts)、[enemies.ts](src/game/config/enemies.ts)、[GameEngine.ts](src/game/engine/GameEngine.ts)）：
    - 主线推进：击败第 4 层 `boss_eye`（`!endlessMode`）后开启中央传送门通往第 5 层「潮汐回廊」；击败第 5 层 `boss_sirena` 后进入胜利结算（标题「🌊 潮汐回廊 · 第二幕上已突破」）并开放无尽模式第 6 层+。
    - 第 5 层专属 **涨落潮相位（Tidal Phase）**：`ebb`（退潮 11s，移速 `1.08x`、科技强度 `+18%`）→ `rising`（涨潮预警 3s）→ `high`（高潮 9s，移速 `0.88x`、敌方弹速 `1.18x` + 星潮水纹覆层），写入 `runFlags`（`tidePhase` / `tideTimer`，旧档默认 `'ebb'` / `0`）支持无损读档续玩。
    - Boss **溺海唱诗长 · 塞壬娜**（`boss_sirena`，HP `5600`）：唱诗螺旋/扇形弹幕 + `shock_ring` + 60% / 30% HP 转阶段强行反转潮汐相位并播放 `BOSS_PHASE_LINES.boss_sirena` 台词。
    - WebGL 渲染氛围新增 `'tide'` 配置；全程零新增裸 `Math.random()`。
  - **残页、UI 与脚本**（[lore.ts](src/game/config/lore.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)、[balance-sim.mjs](scripts/balance-sim.mjs)）：新增残页 `page_13`（`XIII《涨潮时刻表》`，踏入第 5 层解锁）与 `page_14`（`XIV《盐雾中的安眠曲》`，击败塞壬娜解锁）、`STAGE_EPITAPHS[5]` 与图鉴词条；HUD 顶部新增紧凑潮汐相位微徽章 `#hud-tide-badge`（含倒计时与悬停提示）；`balance-sim.mjs` 扩展至第 5 层数值验算。
- **验收结果**：
  - `npx tsc --noEmit`：通过（0 错误）
  - `node scripts/balance-sim.mjs`：通过（第 5 层 `溺海唱诗长 · 塞壬娜 | HP:5600 | 预估TTK:9.0s | 怪血倍率:x3.47`，32 道具 / 11 协同，`500/500` 连通）
  - `node scripts/check-dungeon-fairness.mjs`：通过（`1000/1000` 邻门必战 / `1000/1000` 零钥匙连通 / `10/10` 同种子一致）
  - `npm run build`：通过（主包 `2,399.26 kB`，CSS `30.81 kB`）
  - `npm run build:single`：通过（[暗夜星烬-EmberSurvivors.html](dist-single/暗夜星烬-EmberSurvivors.html) `2797.94 KB`，`vm.Script()` 语法验证通过）
- **后续路线**：待用户确认后可合并推送，或继续推进 **R5b（第 6 层 · 逆星观测站 & 关键道德抉择 `observatorySpared`）**。

### R9 誓约自选 + 三英雄专属被动 + 残页三幕分组 + 构建分块（本地分支 `feat/r9-vow-picker-hero-passives-and-chunks`，暂未合并/未推云，2026-12-25）
- **双线分工**：Antigravity 完成 `vite.config.ts` `manualChunks` 构建分块与 `R9_TASK_FOR_GEMINI.md` 派单；Gemini Neon 完成 6 个源码文件主体施工；Antigravity 完成全量 Code Review、单测/数值/公平性回归、分块双构建及本机 Edge Playwright 实拍验收。
- **核心改动**：
  - [vite.config.ts](vite.config.ts)：拆出 `vendor-pixi`（`543.31 kB`）与 `game-assets`（`2,677.15 kB`），逻辑主包 `index.js` 从 `3,377 kB` 降至 **`557.10 kB`（gzip `174.83 kB`）**。
  - **开局誓约四选一 + 星象预演**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）：普通开局与营地北门/裂隙之门（第 4/7 层）先弹「踏入地宫 · 选择本局誓约」（每日挑战保持固定同题派发不弹面板）；`previewBannedArchetype()` 与 `initNewRun()` 的 `fork('ban')` 100% 同源；新增局内圣物图鉴 `.codex-banned-badge`（「今日禁用」）且营地态不误标。
  - **三英雄专属被动规则差**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[types.ts](src/game/types.ts)、[weapons.ts](src/game/config/weapons.ts)）：
    - 艾伦「断誓反震」：举盾格挡朝前方 110px/±55° 扇形清弹幕并释放 `1.4x` 圣银反击波与击退（0.35s CD）；
    - 琳「鸦羽疾风」：主武器连击命中 4 次触发 3s 疾风（暴击 `+12%`、移速 `+8%`，命中续杯 `+0.6s`，脚底翡翠微风环）；
    - 索菲亚「三印追泪」：主武器命中同一敌人第 3 次唤出 1 枚紫金追踪星泪补击（`isMagePassive` 防递归、`projectiles.length < 395` 防溢出）。
  - **圣卷残页三幕分组**（[UIManager.ts](src/game/ui/UIManager.ts)、[lore.ts](src/game/config/lore.ts)）：按 `I~XII` / `XIII~XVII` / `XVIII~XXI` 分幕展示并附集齐徽章；`TEST_UNLOCK_ALL_TECH` 按用户指示**测试期保持 `true`**。
- **验收结果**：
  - `npx tsc --noEmit`：通过（0 错误）
  - 回归单测：`test_r1_save`（6/6）、`test_r25_rail_and_meta`、`test_r4_vows`、`test_r7_full` 全部通过
  - 校验脚本：`balance-sim`（`500/500`）、`balance-audit-r8`、`check-dungeon-fairness`（`1000/1000` / `1000/1000` / `10/10`）全部通过
  - 双构建：`npm run build`（`index.js 557.10 kB` / `vendor-pixi 543.31 kB` / `game-assets 2,677.15 kB`）、`npm run build:single`（`3,776.69 KB`）、`check_single_syntax.mjs` 通过
  - Playwright 实拍（Edge Headless，**0 pageerror / 0 console error**）：`r9_vow_desktop.png`（4 卡 + 星象横幅）、`r9_lore_acts_desktop.png`（三幕分组 1/12 / 0/5 / 0/4）、`r9_in_run_hud.png`（预览 `【⚔ 刃锋】` 与进局 `🚫 禁:刃锋` 精确一致）、`r9_vow_mobile_390x844.png` 与 `r9_vow_mobile_844x390.png` 均零溢出无需滚动。
- **已知小优化（不阻断 R9，留待 R10 顺手处理）**：
  - 暂停菜单暂未提供「圣物图鉴」快捷入口，局内查看 `.codex-banned-badge` 缺直达按钮；
  - 普通局誓约面板文案「今日星象」建议改为「本局星象」以区分每日挑战；
  - 竖屏 390px 下 `.vow-picker-footer` 换行后「取消返回」按钮靠左，可改为右对齐。

### R10 节奏 × 小决定 × 跨幕视觉记忆点（本地分支 `feat/r10-waves-decisions-and-memories`，暂未合并/未推云，2026-12-25）
- **双线分工**：Antigravity 撰写施工单 [R10_TASK_FOR_GEMINI.md](R10_TASK_FOR_GEMINI.md) 并通过 `cua-driver` 派发给 Gemini Neon；Gemini Neon 完成 5 个文件主体施工；Antigravity 完成全量 Code Review（抓出并修复 `advanceToNextStage` 覆盖第 4/7 层诗意横幅的真 Bug）、单测/数值/公平性回归、分块双构建及 Playwright 实拍验收。
- **核心改动**：
  - **第 2~9 层普通战斗房「2 波分批入场」**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[balance-audit-r8.mjs](scripts/balance-audit-r8.mjs)）：保留第 1 波全部配方，剩余 `≤30%`（或空房）时触发 `0.9s` 琥珀/绯红双环召唤法阵前摇，随后生成 `clamp(round(w1*0.6), 3, 5)` 只增援怪（全走 `forkRng('encounter_w2:...')`）；`onRoomCleared` 补 `!hasPendingWave2()` 守卫防提前结算。审计脚本阈值调为 `8~24s`（第 2~9 层按 `×1.6` 折算，6 套主配方进入 `9.8~14.9s [OK]` 区间）。
  - **非战斗房 3 个小决定**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[types.ts](src/game/types.ts)）：
    - **黑市限时 7 折**：首次入房激活当层 `60s` 7 折特惠（`getShopPrice()` 展示与扣款同源，写入 `runFlags`）；
    - **圣泉神龛祷告与献祭**：新增 `shrine` 事件（免费回血 `35%` / 献 `12` 上限换 `1` 钥匙 + `15` 金币 / 随机献 1 件非 `cat_bond` 道具换 2 次升级三选一）；
    - **幻梦猫窝「喵灵祝祷」**：新增第 4 选项「顺毛撸猫 3 秒」（本层猫扑 CD `-20%`、降临度 `-18%`、回血 `20`、`catPetCount += 1`），`getCatSkillMaxCd()` 统一实际 CD 与 HUD 显示。
  - **跨幕视觉记忆点**（[GameEngine.ts](src/game/engine/GameEngine.ts)）：第 4 层「星海倒悬」（`3.2s` 紫金星点逆流升空）、第 7 层「万烛同熄」（`1.3s` 柔和熄烛压暗 + `1.9s` 淡黄铜复明）；Antigravity 修复 `triggerStageMemory()` 被后方 `triggerAlert()` 覆盖的 Bug，尊重 `reduceFlash`。
  - **R9 实拍 3 处小修**（[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）：暂停菜单补「📖 圣物图鉴」快捷入口（关闭回暂停菜单，局内按每日/普通局自动区分「今日禁用 / 本局禁用」）；普通局星象文案改为「本局星象」；`390×844` 竖屏 `.vow-picker-footer .icon-btn` `margin-left: auto` 精确右对齐。
  - `TEST_UNLOCK_ALL_TECH` 按用户指示**测试期保持 `true`**。
- **验收结果**：
  - `npx tsc --noEmit` 0 错误；新增裸 `Math.random()` 为 `0`；`ctx.save`/`restore` 配对 `2/2`
  - `test_r1_save`（6/6）、`test_r25_rail_and_meta`、`test_r4_vows`、`test_r7_full`、`balance-sim`（`500/500`）、`balance-audit-r8`、`check-dungeon-fairness`（`1000/1000` / `1000/1000` / `10/10`）全部通过
  - `npm run build`（`index.js 567.58 kB` / `vendor-pixi 543.31 kB` / `game-assets 2,677.15 kB`）、`npm run build:single`（`3,788.21 KB`）、`check_single_syntax.mjs` 通过
  - Playwright 实拍（Edge Headless，**0 `pageerror` / 0 `console error`**）：`r10_pause_desktop.png`、`r10_pause_codex_banned.png`（实测 `🔮 秘法流派 本局禁用 已邂逅 0 / 6`、`← 返回暂停` 正常回退）、`r10_vow_mobile_390x844.png`（「本局星象」+ 取消按钮 `gapRight: 0`）。

### R11 分层专属第 2 波 + 幕间重立誓约 + 本局构筑标签（本地分支 `feat/r11-layer-waves-vow-reforge-and-build-tags`，暂未合并/未推云，2026-12-25）
- **双线分工**：Antigravity 撰写施工单 [R11_TASK_FOR_GEMINI.md](R11_TASK_FOR_GEMINI.md) 并派发给 Gemini Neon；Gemini Neon 完成 5 个代码/脚本文件施工（**美术资源 `src/game/assets/*` 零变动**）；Antigravity 完成全量 Code Review（修补第 7 层预警线数量与实际激光对齐 + **通过 Playwright 抓出并根治 `setPhase()` 先切弹窗再 `emitHud()` 导致幕间首次拿不到最新 `canReforgeVow`/`buildTags` 的真实 Bug**）、回归单测、分块双构建及实拍验收。
- **核心改动**：
  - **分层专属第 2 波增援 + 怪量收敛**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[types.ts](src/game/types.ts)、[balance-audit-r8.mjs](scripts/balance-audit-r8.mjs)）：第 2~4 层增援 `2~4` 只（`×1.4`）、第 5~9 层收敛为 **`2~3` 只（`×1.3`）**；6 套主力配方清房时长优雅落在 **`8.6s ~ 12.1s [OK]`**。第 2~9 层各自独立预警纹样与机制联动（S2 冰雾寒波、S3 暗绯祭印震屏、S4 紫金十字折跃、S5 强制 `flank` 伴随涨潮涌入 + 减速水波、S6 强制 `edge` 贴墙破茧 + 轻茧丝、S7 前 2 落点琥珀校准细线 + 柱可截断掩护光束、S8 钟声余震声波环、S9 `0.6s` 残影显形且屏蔽接触伤害）。
  - **幕间「坚守领赏 / 温和代价重立誓约」**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[style.css](src/style.css)）：`act1_clear` 与 `act2_clear` 各提供一次机会——坚守原誓获 `🪙 +10`，改立新誓扣 `10%` 当前生命并使降临度 `+8%`；`actVowReforgedStage` 随 `runFlags` 持久化防重复刷金币。
  - **「本局构筑标签」微徽章**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[UIManager.ts](src/game/ui/UIManager.ts)、[types.ts](src/game/types.ts)）：第一/二幕终结算与胜利/阵亡结算统一汇总 `誓约` + `前 2 流派` + `前 2 协同` + `禁·流派` + `观测站抉择`。
  - **关键时序修复**（[GameEngine.ts](src/game/engine/GameEngine.ts)）：`setPhase()` 调整为先 `this.emitHud()` 再 `this.callbacks.onPhaseChange(phase)`，根治所有幕间/结算弹窗（含读档续玩）首次打开拿旧快照的问题。
  - `TEST_UNLOCK_ALL_TECH` 按用户指示**测试期保持 `true`**。
- **验收结果**：
  - `npx tsc --noEmit` 0 错误；`src/game/assets/*` 零变动；新增裸 `Math.random()` 为 `0`；`ctx.save`/`restore` 配对 `1/1`
  - `test_r1_save`（6/6）、`test_r25_rail_and_meta`、`test_r4_vows`、`test_r7_full`、`balance-sim`（`500/500`）、`balance-audit-r8`、`check-dungeon-fairness`（`1000/1000` / `1000/1000` / `10/10`）全部通过
  - `npm run build`（`index.js 577.38 kB` / `vendor-pixi 543.31 kB` / `game-assets 2,677.15 kB` / `index.css 35.31 kB`）、`npm run build:single`（`3,799.73 KB`）、`check_single_syntax.mjs` 通过
  - Playwright 实拍（Edge Headless，**0 `pageerror` / 0 `console error`**）：`r11_act1_reforge_desktop.png`、`r11_act1_reforged_desktop.png`（实测 `🔥 烬火之誓` → `⚡ 荒雷之誓`，归位 `36% → 44%`，生命 `110 → 99`，状态切为 `✓ 本幕已定誓`）、`r11_act1_mobile_390x844.png`（零横向溢出）。

### R11.5 三层武器表达分离 + 英雄武备升级 + 数值平衡收敛（本地分支 `feat/r11-layer-waves-vow-reforge-and-build-tags`，暂未合并/未推云，2026-12-25）
- **双线分工**：Antigravity 撰写施工单 [R11.5_TASK_FOR_GEMINI.md](R11.5_TASK_FOR_GEMINI.md) 派发给 Gemini Neon；Gemini Neon 完成 5 个源码文件施工（`src/game/assets/*` 零变动）；Antigravity 基于 `roguelike-game-designer` + `roguelike` 完成三英雄含被动期望 DPS 深度核算并收口 3 处数值失衡，完成双构建与 Playwright 实拍验收。
- **核心改动**：
  - **三层武器表达彻底分离**（[GameEngine.ts](src/game/engine/GameEngine.ts)、[types.ts](src/game/types.ts)）：废弃 `ember_burst`/`homing` 强行把剑波/银箭替换成火球/紫泪的旧分支（艾伦永为 `proj_sword`、琳永为 `proj_dagger`、索菲亚永为 `proj_tear`）；道具仅叠加 `mods` 附魔光效（烬火火边、追踪紫金星环、雷霆青蓝细电弧、重弹厚环与拖尾倍率）与 `slashArcs` 染色而不改 `style`；顺手将剑尖火星 1 处旧 `Math.random()` 迁入 `combatRng`。
  - **发射方式按英雄差异化**：艾伦 `multishot` 为宽扇形逐道收窄弧形剑气齐劈（`heavy` 厚斩）、琳为紧凑连珠速箭（错开微距与微速，`heavy` 贯穿长箭 `trailScale: 1.45`）、索菲亚为密集星泪散射（`heavy` 饱满巨泪）。
  - **魂晶祭坛第三页签「⚔ 英雄武备」**（[weapons.ts](src/game/config/weapons.ts)、[saveManager.ts](src/game/storage/saveManager.ts)、[UIManager.ts](src/game/ui/UIManager.ts)）：`MetaSaveData` 增量扩展 `weaponLevels`（0~5，旧档缺省 `{}`）；消耗 `[20,35,55,80,110]` 魂晶淬炼三英雄专属武器（每把满级 `300` 魂晶），含 Lv.2/Lv.4 亮金质变里程碑。
- **数值审计与调优（`roguelike-game-designer`）**：
  - 发现初始草案中索菲亚 `Lv.4` 双追泪（`0.65x×2`）单级暴涨 **`+22.9%`** 且 `Lv.0` 已达 `108.6 DPS`（高于脆皮琳）、琳单轨膨胀 **`1.59x`**、艾伦仅 `1.35x` 且 Boss 穿透无收益；
  - 调优后：艾伦 `+5%/级` + `Lv.4` 对 Boss/精英 **`+10%`**（单轨 **`1.38x`**）、琳 `+3.5%伤/+2.5%速/级` 且 `multishot` 多发单箭 **`×0.92`**（单轨 **`1.37x`**）、索菲亚 `+4.5%/级` + 三印追泪 **`0.45x → Lv.4 双枚各 0.38x`**（Lv.3→4 平滑至 **`+12.5%`**，单轨 **`1.33x`**），满局外双轨（淬火Lv5+武备Lv5）统一收敛在 **`1.76x ~ 1.84x`**（1 层 Boss TTK `8.1~9.7s`）。
- **验收结果**：`tsc` 0 错误、`src/game/assets/*` 零变动、新增裸 `Math.random()` 为 `0`、`ctx.save`/`restore` 配对 `2/2`；`npm run build`（`index.js 584.02 kB` / `game-assets 2,677.15 kB`）、`npm run build:single`（`3,806.66 KB`）、`check_single_syntax.mjs` 通过；Playwright 实拍 `r115_altar_weapons_desktop.png` 与 `r115_altar_weapons_mobile.png`（零横向溢出，淬炼扣费 `120 → 100`，`0` 报错）。

### Art Pass 1 高清美术升级：终幕 3 大 Boss + 3 核心弹体 + 3 武器图标（本地分支 `feat/art-pass1-hd-projectiles-and-bosses`，基于 `milestone-v1.0-gameplay-baseline` / `b0768bd`，待用户拍板合并推云，2026-12-25）
- **准备与盘点**：重拉完整 `.agents/skills/nb3-pixel-character-craft`；盘点 `entityAtlases.ts` 发现初代 3 Boss 已有 `29~33 KB`，最单薄的其实是终幕 3 位压轴 Boss（`boss_august 12.3 KB` / `boss_chorus 10.8 KB` / `boss_mother 14.5 KB`）。
- **独立质检（Gemini Neon 出图 + Antigravity 逐张审图）**：`art_pass1_assets.json` 全部 **9/9** 张 RGBA WebP 通过独立校验——四角 Alpha 严格 `[0,0,0,0]`、`whiteRim=0`、`magRim=0`、总原始 WebP **`143.18 KB`**（精确命中 `120~160 KB` 预算）。
- **资产注入与接线**：
  - [entityAtlases.ts](src/game/assets/entityAtlases.ts)：精确替换终幕 3 大 Boss 四帧高清图集（`576×144`，`boss_august 37.73 KB` / `boss_chorus 37.13 KB` / `boss_mother 35.21 KB`，其余 20 套未动）。
  - 新增 [artPass1Assets.ts](src/game/assets/artPass1Assets.ts)（自动归入 `game-assets` 分块）：内联 3 个高清核心弹体（`128×128`：`proj_sword` `7.55 KB` / `proj_dagger` `4.51 KB` / `proj_tear` `5.81 KB`）与 3 把专属武器图标（`96×96`：`wep_knight_sword` `4.83 KB` / `wep_ranger_bow` `4.53 KB` / `wep_mage_tome` `5.88 KB`）。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：玩家飞弹渲染优先绘高清弹体（保留手持实体长剑与未解码完兜底）。
  - [UIManager.ts](src/game/ui/UIManager.ts)：祭坛「⚔ 英雄武备」左侧渲染 `48×48` 暗金框高清武器图标替换 Emoji。
- **验收结果**：`npm run build`（`index.js 584.64 kB` / `game-assets 2,822.10 kB`）、`npm run build:single`（`3,948.79 KB`，稳控 `≤ 4.0 MB`）、`check_single_syntax.mjs` 通过；Playwright 实拍 `art1_altar_weapons_desktop.png`（3 张 `96×96` 图标全解码）、`art1_knight_sword_shot.png`、`art1_ranger_arrow_shot.png`、`art1_mage_tear_shot.png`（三英雄飞弹朝向与大小比例 100% 精准，**0 `pageerror` / 0 `console error`**）。

### Art Pass 2 高清美术升级：小猫星铃爪弹 + 12 件核心高频圣物图标（本地分支 `feat/art-pass2-cat-proj-and-relic-icons`，暂未推云，2026-12-25）
- **独立质检（Gemini Neon 出图 + Antigravity 逐张审图）**：`art_pass2_assets.json` 全部 **13/13** 张 `96×96` RGBA WebP 通过独立校验——四角 Alpha 严格 `[0,0,0,0]`、`whiteRim=0`、`magRim=0`、总原始 WebP **`65.85 KB`**（精确命中 `50~85 KB` 预算）。
- **资产注入与接线**：
  - 新增 [artPass2Assets.ts](src/game/assets/artPass2Assets.ts)（自动归入 `game-assets` 分块）：内联 `proj_cat_paw`（`3.90 KB`）与 12 件核心高频圣物图标（`multishot`/`homing`/`piercing`/`chain_bolt`/`ember_burst`/`glass_cannon`/`heavy_caliber`/`cat_bond`/`might`/`tears_up`/`swiftness`/`vitality`）。
  - [GameEngine.ts](src/game/engine/GameEngine.ts)：接入 `getHdCatProjectileImage()` 并让 `proj_cat_paw` 跟随飞行/追踪/反弹方向同步旋转（`atan2(vy, vx)`）。
  - [UIManager.ts](src/game/ui/UIManager.ts)：`createItemIconNode()` 接通 `getArtPass2ItemIconUri()`，使 **圣物图鉴 / 升级三选一 / HUD 道具槽** 三处同步高清化（至此 40 件道具中已有 **18 件** 高清化！）。
- **验收结果**：`npm run build`（`index.js 584.89 kB` / `game-assets 2,912.72 kB`）、`npm run build:single`（`4,037.50 KB / 3.94 MB`）、`check_single_syntax.mjs` 通过；Playwright 实拍 `art2_cat_paw_shot.png`（剑波与金铃猫爪弹同框齐飞）与 `art2_codex_hd_icons.png`（`18/18` 高清图标全解码，**0 `pageerror` / 0 `console error`**）。
- **下一步可选（Art Pass 3）**：剩余 **22 件普通圣物图标** 一口气高清化，让 40/40 圣物图鉴彻底统一成精品画风！

### Art Pass 3 高清美术收官：剩余 22 件圣物图标（本地分支 `feat/art-pass3-remaining-22-relic-icons`，暂未推云，2026-12-25）
- **独立质检（Gemini Neon 出图 + Antigravity 逐张审图）**：`art_pass3_assets.json` 全部 **22/22** 张 `96×96` RGBA WebP 通过独立校验——`Missing=[]`、`Extra=[]`、`BAD=0`、四角 Alpha 严格 `[0,0,0,0]`、`whiteRim=0`、`magRim=0`、总原始 WebP **`112.07 KB`**（精确命中 `85~130 KB` 预算）。
- **资产注入与接线**：新增 [artPass3Assets.ts](src/game/assets/artPass3Assets.ts)（自动归入 `game-assets` 分块）并接通 [UIManager.ts](src/game/ui/UIManager.ts) `createItemIconNode()`。
- **里程碑达成（Art Pass 1+2+3 合计 44 张新高清透明 WebP，全部 `0` 白边/`0` 紫边/`0` 漏项）**：
  - **40/40 圣物图鉴 100% 高清化**（Playwright 硬核断言 `boxes: 40, hdImgs: 40, hdOk: 40, fallbackCanvas: 0`）；
  - **4/4 核心弹体**（剑波 / 银矢 / 星泪 / 猫爪弹）100% 高清化；
  - **3/3 英雄武备专属图标**（断誓圣剑 / 鸦羽长弓 / 星泪法典）100% 高清化；
  - **9/9 Boss + 11/11 非 Boss 怪** 100% 高清四帧图集统一。
- **验收结果**：`npm run build`（`index.js 584.91 kB` / `game-assets 3,066.66 kB`）、`npm run build:single`（`4,187.82 KB / 4.09 MB`）、`check_single_syntax.mjs` 通过；Playwright 实拍 `art3_codex_40_cat_row.png` 与 `art3_codex_40_ember_storm.png`（**0 `pageerror` / 0 `console error`**）。

### Art Pass 4 氛围 Shader 与第 5~9 层 V4 主题解锁（提交 `144e71d`，2026-12-25）
- **PixiJS v8 三幕电影级氛围 Shader**（[pixiWebGLStage.ts](src/game/render/pixiWebGLStage.ts)、[GameEngine.ts](src/game/engine/GameEngine.ts)）：为第 4~9 层分别接入独立氛围效果（`rift` 紫金极光斜纱、`tide` 潮汐水光焦散、`cocoon` 琥珀暖脉雾、`observatory` 黄铜星盘扫光、`belfry` 暗金钟声扩散、`dreamcore` 紫绯虹晕与呼吸暗角），保护高亮弹幕与 UI 文字，尊重 `balanced` 降载与 `reduceFlash`。
- **修复雪藏已久的重大 Bug**（[themeV4Assets.ts](src/game/assets/themeV4Assets.ts#L70-L81)）：`isExtraThemeV4()` 之前漏写 `'tide' | 'cocoon' | 'observatory' | 'belfry' | 'dreamcore'`，导致第 5~9 层早已打包的 5 整套 480×480 浮雕法阵、精雕墙带、门拱、石柱与前景残墙一直被跳过。放开后零体积增加直接解锁 5 层高清场景。
- **验收结果**：`npm run build`、`npm run build:single`（`4,192.06 KB`）、`check_single_syntax.mjs` 通过；SwiftShader WebGL 实拍第 5~9 层 **0 `pageerror` / 0 `console error` / 0 `shader warn`**。

### Art Pass 5 收官：第 5/6 层短板补齐与「零号差分机」双态精灵（提交 `49503b3`，2026-12-26）
- **资产制作与独立质检（5 张 WebP，总原始仅 `60.45 KB`）**：
  - `tide_floor_tile`（`512×512`，`17.47 KB`）：替换第 5 层潮汐回廊地砖，四方无缝 RMSE `(3.6, 3.9)`。
  - `cocoon_frame`（`640×148`，`24.34 KB`）& `cocoon_side_wall`（`52×340`，`5.59 KB`）：替换第 6 层沉眠之茧紫红平涂柱与椭圆眼，升级为暗褐哥特拱廊、金蛾浮雕与琥珀提灯侧墙。
  - 新增 [artPass5Assets.ts](src/game/assets/artPass5Assets.ts)：`prop_diff_engine_on`（`128×128`，`6.75 KB`）与 `prop_diff_engine_off`（`128×128`，`6.29 KB`），均通过绿幕色溢抑制与独立质检（四角 `[0,0,0,0]`、`whiteRim=0 / greenRim=0 / magRim=0`，共享 bbox 零位移对齐）。
- **体验细节修复**（[GameEngine.ts](src/game/engine/GameEngine.ts)）：第 6 层起始房「零号差分机 · 赫耳墨斯」替换纯色方块占位并加星象青蓝呼吸微光；「`WASD 移动…`」新手操作提示条改为仅第 1 层显示，避免遮挡差分机底座。
- **验收结果**：`npm run build`、`npm run build:single`（`4,229.74 KB`）、`check_single_syntax.mjs` 通过；Playwright 实拍第 5 层与第 6 层 ON/OFF 双态 **0 `pageerror` / 0 `console error`**。

### v1.1.1 试玩 3 项小修复（提交 `59b1f72`，已推送 GitHub `main` 与阿里云，2026-12-26）
- 修复营地未选中 NPC 英雄同步玩家挥剑/蓄力/转身问题（`campRenderer.ts` 新增 `isPlayer?: boolean` 仅对玩家透传实例动画）。
- 移除营地传送门与互动点外围悬浮硬线圆圈，改绘贴地柔光溢池、4 段渐隐铭文弧、星辉菱形角标与传送门上升星屑。
- 重塑地上火圈/火线 `ember_trail`、`shock_ring`/`doom_blast` 与 `this.novas` 爆炸火环视觉质感。

### v1.2 心智掉 San + 双资源经济 + 余烬坊 + A+B+D 难度重构 + QoL（tag `milestone-v1.2-sanity-difficulty`，2026-12-26）
- **双线分工**：Gemini Neon 完成 V1.2 主体代码施工（提交 `0b0faeb`），Antigravity 完成审查精修（余烬坊布局与 `build-single.mjs` 警告清零）及 QoL 追加（提交 `53289cd`）、全量验收与发布推云。
- **双资源替代「金币」**：面向玩家 `金币`/`🪙` 清零；主货币 **`🕯 余烬`**（底层复用 `player.gold` 兼容旧档）+ 稀有净化道具 **`🐟 炙星鱼干`**（`player.driedFish`，新开局赠 `1`、旧档缺省 `0`）。
- **掉 San 心智系统（`player.sanity`, 0~100）**：4 段状态 `lucid`/`uneasy`/`frayed`/`shattered`；`C` 键或右下角「🐟 喂猫」按钮消耗 1 鱼干回 `+45` 心智 + `3s` 澄明定心。
- **「🔥 余烬坊 · 流浪猫商」**（原商店，三大板块全部落盘防刷档、概率全走 `forkRng`）：`余烬交易` / `回收余烬` / `概率强化炉`（淬烬锻打 3 次/层、盲炉赌件 1 次/层）。
- **A+B+D 不降上限难度重构**：下调非战斗房密度使战斗房回升至平均 `4.47` 间/层；`xpToNext` 成长曲线拉陡；`TEST_UNLOCK_ALL_TECH` 默认改为 `false`（仅 `VITE_UNLOCK_ALL_TECH=true` 开启）；第 4~9 层 Boss 动态软帽 + `50%` HP 锁血二阶段转场。
- **QoL 增强**：
  - 左上角小地图支持点击，电脑端按 `Tab` / `M` 开关放大版地牢全图面板（自动居中缩放、走廊、图标、锁标、完整图例，窄屏 `390×844` 零溢出）；
  - HUD 道具槽与暂停菜单「当前持有圣物」条均支持点击弹出圣物详注浮卡（高清图标、等级、流派、每级效果、正负代价、协同共鸣状态、lore）；
  - `Esc` 优先关闭浮卡，状态标志提前到 `togglePause()` 之前避免闪现暂停菜单，关闭恢复战斗时清理 DOM。
- **验收结果**：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（0 警告）、`check_single_syntax.mjs`、`check-dungeon-fairness.mjs`（1,000/1,000）与 Playwright 桌面/手机 `390×844` 实拍全部通过（`PAGE_ERRORS: 0` / `CONSOLE_ERRORS: 0`）。

### v1.2.1 体验打磨与奇点黑洞柔化（提交 `92160dd`，已并入 v1.2.2 推云，2026-12-26）
- **Toast 层级根治**：将 `toastContainer` 移到 `modalContainer` 之后并将 `.toast-stack` 提至 `z-index: 70`（高于 `.modal-overlay` 的 `50`），解决所有弹窗打开期间 Toast 被遮挡的问题。
- **余烬坊结果驻留与滚动保持**：固定头部 + 新增顶部驻留结果横幅（`win`/`warn`/`fail`/`info` 分色弹出动画），副标题实时显示累计 `⚔ 锻打+X%`；独立滚动区 `#workshop-scroll-body` 操作后保持 `scrollTop` 不弹回顶部。
- **星魂祭坛防回弹与行内反馈**：三个页签各自记住并恢复 `#altar-list.scrollTop`；强化成功触发 `.altar-row-flash` 亮金脉冲与 Toast 提示；副标题数值加 `white-space: nowrap`。
- **奇点引力锚黑洞柔化**（`techSystem.ts`）：移除外层 `setLineDash([14, 10])` 分段虚线圆框、4 枚硬边三角芒刺与中心 `lineWidth: 1.6` 硬白实线圆环，改绘为渐隐流动引力波弧带 + 呼吸星屑 + 柔焦双弧光子环。

### v1.2.2 方案 C1 余烬经济全面重构（tag `milestone-v1.2.2-economy-c1`，2026-12-26）
- **双线分工**：Gemini Neon 完成 1,000 局蒙特卡洛审计（`V1.2.2_ECONOMY_AUDIT.md` + `scripts/audit-economy-v122.mjs`）及方案 C1 主体施工（提交 `3351df8`），Antigravity 完成逐行审查、双构建、公平性与 Playwright 实机验收并发布推云。
- **全渠道产出压缩（9 层均值 `~2,606 → ~851`，`-67.3%`）**：普通怪 `22%→12%`（单枚 `2~6`）、精英 `12→6`、Boss `30→16`、木箱 `28%→16%`（单箱 `3~5`）、限时/守烛 `24/20 → 10/8`、密室地板 `24→10`、禁封星碑 `12→6`、神龛献血 `15→10`、跳过升级 `10→8`。
- **余烬坊单一数据源 `getWorkshopCatalogState()`**：显示与扣款严格同源；`shop_relic` 古旧圣物箱每层限 1 次 + 整局跨层递增 `60 + 25×runBought`（**不吃 7 折**）；淬烬锻打限 2 次/层（`24/32`，**不吃 7 折**）；盲炉赌件限 1 次/层（`38`，**不吃 7 折**，满级退 `38`）；熏香/猫薄荷限 1 次/层（`28/45`）；热汤/钥匙限 2 次/层（`24/20`）；回收限 2 次/层且降为常规 `14` / 诅咒 `18` / 稀有 `20`（彻底封死买箱拆件套利）。
- **存档兼容**：10 项新增状态全部写入既有 `runFlags`，旧档缺省 `0`，开新局对称清零。
- **验收结果**：`npx tsc --noEmit`、`npm run build`、`npm run build:single`（`4,283.24 KB`，0 警告）、`check_single_syntax.mjs`、`check-dungeon-fairness.mjs`（1,000/1,000）与 Playwright `verify_v122.py`（`85/24/38` 不吃 7 折、淬烬 `24→32→0/2 置灰`、`scroll 181→181`、跳过 `+8 余烬`、`PAGE_ERRORS: 0 / CONSOLE_ERRORS: 0`）全过。

### v1.3 核心数值重构 + 40 遗物分层解锁 + 誓约三阶法则 + 圣物契约墙（tag `milestone-v1.3-progression-vows`，2026-12-27）
- **双线分工**：Gemini Neon 完成 `V1.3 P0+P1` 主体施工与蒙特卡洛终验脚本（`scripts/audit-v13-balance.mjs`、`scripts/audit-v13-full-mechanics.mjs`），Antigravity 完成全量审查与 5 处精修（黑市密匣补 `checkSynergies()` 与 `不享 7 折` 说明、重立誓约重置旧誓约临时层数、切层清零 Boss 窗口计伤、首通提示补齐 `【琉璃重炮】`、圣物契约墙 `48×48` 图标框适配手机竖屏），双构建与实拍验收后合并推云。
- **40 件遗物分层解锁 + 旧档回填 + 契约墙买断**：`V13_ITEM_UNLOCK_META` 编译期强制 40/40 覆盖（Tier 0 默认 15 件 / Tier 1~3 里程碑与行为 19 件 / Tier 4 禁械 6 件）；`saveManager.ts` 升级 `metaVersion: 2` 按历史进度自动回填旧档；营地星魂祭坛新增第 4 页签「📜 圣物契约」支持魂晶提前买断。
- **免费宝箱与续航收紧**：精英必掉宝箱改为 `12%`（补 4 魂晶 + 20% 鱼干）、无伤/守烛改为 `12%`（补 3 魂晶 + 8 余烬）、第 2~3 幕宝箱房 `50%` 上锁（钥匙或 15 余烬强拆）、密室移免费箱/肉、猫窝刷出率 `0.8→0.55`、受击无敌帧 `0.52→0.36s`、琉璃重炮调至 `-20% HP / +20% 易伤`、灶火护符每 2 战斗房触发、断印金铃 2 房冷却。
- **Boss 与归位机制修复**：修复第 9 层母神归位倒挂（`>=50%` 改为 `0.85×` 星骸护膜）；新增 Boss 1 秒滑动窗口 DPS 阻尼（超 `6.5% maxHp` 部分保留 `25%`）；敌伤上限微调 `2.35×`；残血/大池防御续航 `×2.0` 防稀释加权 + 残血让位誓约保底槽。
- **4 张誓约三阶机制重构**：烬火（余温殉爆/残血增伤/燃魂护盾，戒律：烤肉/猫窝减半）、荒雷（雷跃超载链雷/返冷却/雷弧路径，戒律：站立 >1.2s 雷噬）、观测（原型观测机/免费重随/超频/减速，戒律：禁诅咒&低 San 减速）、无誓（+25 余烬/+1 钥匙/85 折/存钱增伤/黑市密匣）；幕间坚守改为 `I→II→III` 阶晋升。
- **局外天赋节奏**：5 项天赋 `baseCost/costStep` 上调约 `×1.6`（满级总计 `2,070` 魂晶）。
- **验收结果**：`tsc`、`npm run build`、`npm run build:single`（`4,311+ KB`，0 警告）、`check_single_syntax.mjs`、`check-dungeon-fairness.mjs`（1,000/1,000）、`audit-v13-balance.mjs`、`audit-v13-full-mechanics.mjs` 与 Playwright 桌面 + `390×844` 实拍全部通过（`PAGE_ERRORS: 0 / CONSOLE_ERRORS: 0`）。

### v1.3.1（V1.3 P2）终局星蚀 0~5 阶 + 三英雄里程碑徽章 + 独立重置遗物解锁（分支 `feat/v1.3-p2-ascension-milestones`，待推云，2026-12-27）
- **星蚀 0~5 阶系统**（`types.ts`、`weapons.ts`、`saveManager.ts`、`GameEngine.ts`、`UIManager.ts`、`style.css`）：
  - `ASCENSION_CONFIGS` 逐阶累加：1 阶精英率 `+15%`/敌弹 `+10%`/魂晶 `+25%`；2 阶初始心智 `85`/猫窝神龛治疗 `-25%`/魂晶 `+50%`；3 阶 Boss 血 `+35%`/二阶提前至 `60%`/魂晶 `+75%`；4 阶归位增速 `+40%`/余烬坊 `+20%`/魂晶 `+100%`；5 阶诅咒房双精英/Boss 免疫首次硬控/魂晶 `+125%`（每阶敌伤 `+6%`）。
  - 首通第 9 层解锁星蚀 I，逐阶通关解锁下一阶，通关星蚀 V 获 `ascension_conqueror`「星蚀征服者」终极徽章。
  - 出征誓约面板新增星蚀阶梯选择器（未解锁灰锁 + 累计规则摘要），战斗顶栏 HUD 显示 `· 🌑X`。
- **三英雄专属里程碑**：`MetaSaveData` 增量新增 `heroBestAct` / `heroVictories` / `heroMaxAscension`（旧档缺省 `{}`）；角色选择卡与「战绩与存档」页签展示各英雄 `M1~M3 / 👑×N / 🌑X` 徽章。
- **独立「重置遗物解锁（留魂晶）」**：设置页「音频与存档」新增二次确认按钮，仅重置 Tier 1~3 遗物解锁与行为计数，保留魂晶、天赋、武器等级、禁械与星蚀进度。
- **验收结果**：`npm run build`、`npm run build:single`（`4,321.62 KB`，0 警告）、`check_single_syntax.mjs`、`check-dungeon-fairness.mjs`（1,000/1,000）与 Playwright `verify_v13_p2.py`（星蚀 5 阶初始心智 `85%`、HUD 徽章 `🌑5`、重置遗物保留魂晶 `320` 与 `asc=5`、手机 `390×844` 零溢出、`PAGE_ERRORS: 0 / CONSOLE_ERRORS: 0`）全过。

### v1.3.2 P2 审计修复（P0 全修 + P1 补强，tag `milestone-v1.3.2-ascension-fixes`，2026-12-27）
- **双线分工**：Gemini Neon 完成只读审计报告（`V1.3_P2_REVIEW.md`）并完成全部 P0/P1 源码修复；Antigravity 逐行审查 diff、双构建、公平性与 Playwright 回归验收并发布推云。
- **P0 修复**：
  - **P0-1 星蚀 V Boss 免疫首控真修复**：新增 `tryConsumeBossFirstControlImmune`，移除 `damageEnemy` 对 `kbForce >= 120` 的误判，改拦 EMP 瘫痪与 Boss 撞柱眩晕真硬控入口。
  - **P0-2 观测 III 阶禁械减速真生效**：`EnemyInstance` 新增 `slowTimer`，在 `effSpeed` 中真实减速 `35%`（`1.4s`）并加淡青脚底微光，不再误削击退冲量 `vx/vy`。
  - **P0-3 裂隙直入禁刷星蚀晋阶**：`startRiftRun` 强制 `safeAsc = 0`，出征面板在裂隙跃迁时灰锁 `1~5` 阶并提示需从第 1 层完整出征。
  - **P0-4 猫窝与神龛文案动态同源**：`shrine_heal` / `cat_party` / `cat_bless` 实时调用 `applyVowHeal` 并标注衰减原因，`cat_loot` 更新为「余烬、大经验宝石与 1 把星铜钥匙」。
- **P1 补强**：
  - `getShopPrice` 拆分 `allowTimedDiscount` / `allowVowDiscount`，星蚀 IV `+20%` 涨价统一覆盖 `pRelic` / `pTemper` / `pBlind` / `pBm`（`pBm` 同源）。
  - 星蚀 III Boss 二阶段环弹升至 `14` 发，并补 `7` 发错位慢速星尘环。
  - 归位 Tier 2 精英新增 `35%` 概率不同第二词缀（`secondAffix`，双环描边与临终十字骨弹兼顾）。
  - 关闭设置弹窗或切换页签时复位 `confirmResetRelicsPending`；`runFlags` 持久化 `bossFirstControlImmuneUsed`。

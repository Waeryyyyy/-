# R8 任务单：第 5~9 层剧情向新怪物、变体机制与高清图集（交 Gemini Neon 主力施工）

> 分支：`feat/r8-act2-act3-monsters-and-balance`（基于 `main` `dcd0a2a`）
> **硬性约束**：
> - 严禁 `git commit` / `git push` / 同步阿里云；
> - 勿动 `scripts/build-single.mjs` 与无关未追踪文件（如 `r75_hd_assets.json`、`version-backups/`、`*.zip`）；
> - 新增玩法随机一律走 `this.combatRng.next()` / `this.forkRng(...)`，**严禁新增裸 `Math.random()`**；
> - 所有透明精灵图集必须 **四角 Alpha=`[0,0,0,0]`、零白边/紫边**，WebP 合理压缩，单文件离线包总量控制在 **`4.2 MB` 以内**；
> - 数值先按下方初始假设值（[HYPOTHESIS]）实现，**不要顺手改老道具或老 Boss 的数值**（R8 完工后由 Antigravity 用 `roguelike-game-designer` + `roguelike` 两个 skill 统一做全游戏数值核算与平衡调优）。

## 一、目标
彻底告别第 5~9 层「只刷第 1~4 层老怪并单纯加血倍率」的枯燥感。结合 `STORY_OUTLINE.md` 剧情，新增 **6 种怪物（3 种生态变体 + 3 种全新机制剧情怪）**，全部配备高清透明底 4 帧像素精灵图集、专属 AI 机制（带清晰前摇与反制方式）、`lore.ts` 魔物志词条与 `enemies.ts` 分层遭遇编排。

---

## 二、6 种新怪物规格（[HYPOTHESIS] 初始数值，待统一核算）

### A. 3 种生态变体（基于现有角色骨架做机制联动变体）

1. **`drowned_acolyte` · 溺海颂灯僧**（第 5 层潮汐回廊 · 变体自 `acolyte`，Role: Support / Area Control）
   - **剧情**：曾随塞壬娜踏入潮汐回廊的唱诗班侍从，提灯已被盐雾浸成海蓝磷火。
   - **基础值**：`baseHp: 58, speed: 92, damage: 10, radius: 15, scale: 2.4, xpValue: 22, knockbackResist: 0.08`
   - **专属机制**：
     - 退潮期（`tidePhase === 'ebb'`）：失去减伤护盾，自身承受 `1.20x` 易伤（给玩家明显反击窗口）；
     - 高潮期（`tidePhase === 'high'`）：护盾半径扩展至 `175`（同 `ACOLYTE_WARD_MULT` 减伤），且每 `4.2s` 释放 1 圈可见苍蓝水纹慢速波（半径扩至 `175`，命中玩家施加 `1.2s` 轻微减速 `0.85x`）。
     - 同样受到 `techSystem.isAcolyteAuraSuppressed()`（EMP 禁械）抑制。

2. **`silk_skeleton` · 茧丝弩骨**（第 6 层沉眠之茧 · 变体自 `skeleton`，Role: Artillery / Area Denial）
   - **剧情**：被玛拉用星丝缝进活体茧壁的昔日守夜弩手，射出的骨箭拖着半透明黏丝。
   - **基础值**：`baseHp: 64, speed: 80, damage: 13, radius: 15, scale: 2.4, xpValue: 24, knockbackResist: 0.30`
   - **专属机制**：
     - 保持中远距拉扯，`windup` `0.65s` 后连射 **2 枚** 略带扇角（`±0.11 rad`）的琥珀丝骨箭；
     - 箭矢命中玩家或飞行末段/撞墙时，在落点留下一滩存在 `2.4s`、半径 `28px` 的半透明金琥珀茧丝带（每房最多同时 6 滩防卡顿与铺满屏幕），玩家踩上减速 `0.78x`（冲刺/翻滚/猫扑可免疫或脱离）。

3. **`brass_sentinel` · 逆星铜卫**（第 7 层逆星观测穹顶 · 变体自 `knight`，Role: Defender / Tactical Gift）
   - **剧情**：奥古斯特·海因遗留的黄铜发条重盾卫士，胸口嵌着失控的蓝辉电容。
   - **基础值**：`baseHp: 175, speed: 70, damage: 20, radius: 21, scale: 2.6, xpValue: 38, knockbackResist: 0.78`
   - **专属机制**：
     - 正面黄铜护盾减伤提升至 `0.45x`（绕背/侧翼/穿透磁轨炮可正常造成全伤或高伤）；
     - **死亡电容过载（剧情彩蛋）**：击杀后在原地留下 `0.65s` 钴蓝预警圈，随后引发半径 `95px` 小型 EMP 爆散——**不伤玩家**，对圈内其他敌人造成 `45 * hpMultiplier` 真实伤害并短暂麻痹 `1.1s`（破除盾卫/侍僧护盾），同时使本局降临度 `-1%`！

### B. 3 种全新设计剧情怪（独立机制、显式前摇、鲜明决策）

4. **`tide_choirist` · 潮歌水妖**（第 5~6 层 · Role: Area Denial / Rhythm Dodge）
   - **剧情**：声带被盐雾与星潮同化的溺海歌者，飘荡着破碎海雾与黄铜音叉。
   - **基础值**：`baseHp: 78, speed: 84, damage: 14, radius: 16, scale: 2.55, xpValue: 30, knockbackResist: 0.25`
   - **专属机制**：
     - 中距离飘浮游走，每 `3.8s` 停驻吟唱（**`0.85s` 苍白波纹双环扩散前摇**），向外发射一圈带**明显 `~70°` 安全缺口**的声波弹环（8 枚慢速水蓝音弹，第 5 层退潮期速度 `0.85x`、高潮期 `1.15x`），逼迫玩家找缺口穿环或卡时机猫扑清弹；
     - 缺口朝向基于 `this.combatRng.next()` 但避开贴脸零反应死角。

5. **`prism_eye` · 棱镜观测眼**（第 7~8 层 · Role: Artillery / Cover Check）
   - **剧情**：逆星观测站失控的悬浮黄铜棱镜探头，在穹顶与钟楼间执拗地扫描一切活物。
   - **基础值**：`baseHp: 88, speed: 58, damage: 18, radius: 17, scale: 2.5, xpValue: 36, knockbackResist: 0.45`
   - **专属机制**：
     - 低速悬浮，每 `3.6s` 开始锁定：进入 **`0.95s` 瞄准前摇**，绘制从自身射向瞄准方向的**虚线红蓝校准光束**（**前 `0.45s` 轻微跟踪，后 `0.50s` 完全锁定方向不变**，保证绝对公平可躲！）；
     - 前摇结束发射持续 `0.28s` 的贯通黄铜钴蓝激光（命中玩家只判一次伤害，带 `invulnTimer` 保护）；
     - **石柱/障碍可截断激光**（按线段-圆碰撞截断），强迫玩家利用房间掩体与横向走位。

6. **`dream_moth` · 忘却梦蛾**（第 8~9 层 · Role: Punisher / Alignment Switch）
   - **剧情**：由守夜人温柔梦境与母神眼缝星尘凝成的巨蛾，只在终章两层振翼徘徊。
   - **基础值**：`baseHp: 96, speed: 94, damage: 15, radius: 16, scale: 2.6, xpValue: 40, knockbackResist: 0.22`
   - **专属机制**：
     - 每 `4.4s` 展开紫金残影执行一次**短距闪烁滑翔**（落点提前 `0.55s` 绘出紫金虚线圆预警，落点距玩家 `>= 95px` 且在房间可走边界内，绝不贴脸刷怪！）；
     - **降临度双态共鸣**（完美衔接第 9 层反转！）：
       - 低降临度（`alignment < 50`）：发射缓慢的 3 向星尘扇弹（间隔较长）；
       - 高降临度（`alignment >= 50`）：切换为**暴走梦核态**（自身发光紫绯轮廓、移速 `1.18x`、射速微快），但**击杀时有 `45%` 概率额外掉落「镇星微尘」**（拾取降临度 `-8%`、回血 `8`），成为第 9 层玩家主动调控降临度的活体开关！

---

## 三、涉及文件与分层遭遇编排

1. **`src/game/types.ts`**：
   - `EnemyId` 增量扩展 6 个新 ID：`drowned_acolyte` | `silk_skeleton` | `brass_sentinel` | `tide_choirist` | `prism_eye` | `dream_moth`。
   - `Enemy` 接口如需增加可选状态字段（如 `prismAimAngle?` / `prismBeamTimer?` / `mothBlinkTarget?` / `choirCooldown?` 等），全部设为可选以兼容旧档 `resumeSavedRun()`。
2. **`src/game/config/enemies.ts`**：
   - 补齐 `ENEMY_CONFIGS` 6 项新配置。
   - 更新 `getStageEncounterConfig(5..9)` 与无尽模式（`stage >= 10`）怪物池，并给第 5~9 层 `bossConfig.adds` 适度混入新怪（例如 5 层 `['tide_choirist','drowned_acolyte']`、6 层 `['silk_skeleton','bat']`、7 层 `['prism_eye','brass_sentinel']`、8 层 `['dream_moth','prism_eye']`、9 层 `['dream_moth','brass_sentinel']`）。
   - 在 `ENCOUNTER_RECIPES` 中新增 5 套主题手写组合：
     - `tidal_choir`（minStage: 5）：`tide_choirist` + `drowned_acolyte` + `bat`
     - `cocoon_ambush`（minStage: 6）：`silk_skeleton` + `tide_choirist` + `knight`
     - `prism_crossfire`（minStage: 7）：`prism_eye` + `brass_sentinel` + `skeleton`
     - `belfry_vigil`（minStage: 8）：`dream_moth` + `prism_eye` + `acolyte`
     - `dream_choir`（minStage: 9）：`dream_moth` + `brass_sentinel` + `prism_eye`
   - 同时保留现有第 1~4 层配方与权重不变！
3. **`src/game/assets/entityAtlases.ts`**（及 `pixelSprites.ts` 兜底配色/矩阵）：
   - 为全部 6 只新怪生成 **高清透明底 4 帧像素精灵图集**（`512×128` 即 `128×128×4` RGBA WebP，风格对齐 `enemy_*` 与 `boss_sirena`/`boss_mara`）：
     - `drowned_acolyte`：海蓝磷火提灯 + 湿润深青斗篷 + 珊瑚徽饰；
     - `silk_skeleton`：琥珀茧丝缠骨 + 古旧骨弩 + 微光丝线；
     - `brass_sentinel`：黄铜发条重盾卫士 + 胸口钴蓝电容核；
     - `tide_choirist`：海雾飘带唱诗幽灵 + 黄铜音叉光环；
     - `prism_eye`：悬浮黄铜星象仪棱镜 + 钴蓝竖瞳核心；
     - `dream_moth`：暗紫绯星尘巨蛾 + 九目翅纹（优雅又诡谲）。
   - 确保每张图集四角 Alpha=`[0,0,0,0]`、零白边紫边、单张建议 `12~24 KB` WebP（6 张总增约 `<= 140 KB`）。
4. **`src/game/config/lore.ts`**：
   - 在 `BESTIARY_LORE` 追加 6 只新怪图鉴词条（简要说明剧情背景与机制反制点）。
5. **`src/game/engine/GameEngine.ts`**：
   - 实现 6 只新怪的 AI 状态机、前摇绘制、茧丝减速带/EMP 死亡爆散/棱镜掩体截断激光/梦蛾残影闪烁与降临度双态效果；
   - 确保 `silkZones` / `empBursts` / `prismBeams` 等临时数组在切房、`initNewRun`、`resumeSavedRun` 时干净清空，所有 `ctx.save()`/`ctx.restore()` 严格配对；
   - 保护好 `damageEnemy` 入口的 `if (enemy.hp <= 0) return;` 守卫与 R7 修复的所有隔离逻辑（本局 `this.observatorySpared`、`cocoonSealed` 等）。

---

## 四、完成后自检要求
```powershell
npx tsc --noEmit
node scripts/balance-sim.mjs
node scripts/check-dungeon-fairness.mjs
npm run build
npm run build:single
```
汇报内容：
1. 改动文件清单；
2. 6 张新怪物精灵图集的实际尺寸、WebP KB 体积与四角 Alpha 检查结果；
3. 若因云端/本地隔离需要我方合入资产 JSON，请直接将 JSON 保存至工作区根目录 `r8_monsters_assets.json` 或直接写入 `src/game/assets/entityAtlases.ts`；
4. 单文件离线包最终大小（目标 `<= 4.2 MB`）。

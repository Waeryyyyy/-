# Art Pass 1 高清美术升级施工单（供 Gemini Neon 执行）

> **当前分支**：`feat/art-pass1-hd-projectiles-and-bosses`（基于里程碑基准 `milestone-v1.0-gameplay-baseline` / `b0768bd` 切出）
> **协作边界**：你负责高清透明底像素资产出图、Alpha 质检与 WebP 打包；**严禁**执行 `git commit`、`git push`、`robocopy` 同步阿里云或修改任何玩法/数值/逻辑代码。
> **重要**：如果你运行在云端沙盒无法直连本地 `D:\新建文件夹 (2)`，请把打包好的 **`art_pass1_assets.json`** 作为文件卡片发出来（像 R7.5 / R8 那样），由用户下载放到工作区根目录后我来自动注入并验收！

---

## 本批目标（数据盘点出的「最值钱 9 件」！）

我们刚盘点了全游戏 `entityAtlases.ts` 与 `pixelSprites.ts`，发现最拖美术后腿的**不是**初代 3 位 Boss（它们已经有 `29~33 KB` 高清四帧图集了），而是：
1. **终幕 3 位大 Boss（第 7~9 层）反而最轻最单薄**：`boss_august` 仅 `12.3 KB`、`boss_chorus` 仅 `10.8 KB`、`boss_mother` 仅 `14.5 KB`（对比第 4~6 层 Boss 的 `29~41 KB`）！
2. **屏幕正中央最常出现的 3 个主角弹体**还是 `pixelSprites.ts` 里的小矩阵像素！
3. **魂晶祭坛「英雄武备」3 把专属武器**目前还在用 Emoji `⚔ / 🏹 / 📖`！

请参考 **`nb3-pixel-character-craft`** 的「统一色板 + 锁姿态防走形 + 锐利像素边界」原则，按暗黑哥特 × 16-bit 精致像素风重绘以下 **9 件资产**：

### A. 终幕 3 位大 Boss 四帧高清透明图集（`576×144`，每帧 `144×144` × 4 帧，RGBA WebP）
| 键名 | 角色 | 目标体积 | 设计与姿态要求（4 帧连贯呼吸/浮游/施法律动，脚底/锚点对齐） |
|---|---|---|---|
| `boss_august` | 第 7 层 · 铁律观测者 · 奥古斯特残影 | `28~38 KB` | 古铜黄铜浑天仪甲胄 + 破损观测单镜 + 背后缓旋青蓝星轨齿轮环 + 手持黄铜准星权杖；4 帧含披风摆动、星环旋转、镜片微闪 |
| `boss_chorus` | 第 8 层 · 无瞳圣歌 · 八目共鸣体 | `28~38 KB` | 裂纹古钟圣像 + 暗绯绸带飘摇 + 环绕周身的 **8 只金紫竖瞳共鸣眼** 随音律高低起伏；4 帧含钟摆晃动与瞳眸开合呼吸 |
| `boss_mother` | 第 9 层 · 尤格之瞳 · 沉眠母神本体 | `35~48 KB` | 全游戏最终压轴母神！黑曜星云巨茧底座 + 八芒鎏金裂环 + 居中摄魂巨型紫金竖瞳 + 流动星烬触须与星尘光冕；4 帧压迫感极强、眼睑微颤 |

### B. 3 个主角核心弹体高清透明单图（`96×96` 或 `128×128`，RGBA WebP）
| 键名 | 弹体 | 目标体积 | 朝向与构图要求（重要！） |
|---|---|---|---|
| `proj_sword` | 艾伦 · 圣银剑气波 | `4~8 KB` | **刃弧朝上（+Y 向上，适配现有 `angle + Math.PI/2` 旋转约定！）**；半月形精雕圣银剑波 + 鎏金护心棱纹 + 淡冰蓝能量尾羽，锐利高对比 |
| `proj_dagger` | 琳 · 疾风银矢 | `3~6 KB` | **箭头朝右（+X 向右，适配现有 `atan2(vy, vx)` 约定！）**；修长翡翠银矢 + 暗金尾羽与破风细线 |
| `proj_tear` | 索菲亚 · 秘法星泪 | `3~6 KB` | **尖端朝左/圆头朝右（水平飞行对称泪滴，适配 `atan2(vy, vx)`）**；晶莹秘法蓝紫泪珠 + 内部微缩八芒星高光 + 柔冷银边 |

### C. 3 把「英雄武备」专属武器高清透明图标（`96×96`，RGBA WebP）
| 键名 | 武器 | 目标体积 | 设计要求（适配祭坛卡片左槽 `44~52px` 仍清晰锐利） |
|---|---|---|---|
| `wep_knight_sword` | 断誓圣剑（艾伦） | `3~6 KB` | 暗钢宽刃圣剑，鎏金十字护手与冰蓝符文槽，斜 45° 构图，锐利高对比暗底描边 |
| `wep_ranger_bow` | 鸦羽长弓（琳） | `3~6 KB` | 乌木鸦羽反曲长弓，镶古铜扣与翡翠弦光，斜 45° 构图 |
| `wep_mage_tome` | 星泪法典（索菲亚） | `3~6 KB` | 紫金皮面链锁古籍，封面嵌一枚微光星泪宝石，微透视封面构图 |

---

## 硬性验收标准
1. **所有 9 张贴图均为透明底 RGBA WebP**，四角像素 Alpha 必须严格为 **`[0, 0, 0, 0]`**，零白边、零紫边、零黑底残留；
2. 打包为 **`art_pass1_assets.json`**，格式如下：
   ```json
   {
     "bosses": {
       "boss_august": { "frameSize": 144, "frameCount": 4, "dataUrl": "data:image/webp;base64,..." },
       "boss_chorus": { "frameSize": 144, "frameCount": 4, "dataUrl": "data:image/webp;base64,..." },
       "boss_mother": { "frameSize": 144, "frameCount": 4, "dataUrl": "data:image/webp;base64,..." }
     },
     "projectiles": {
       "proj_sword": "data:image/webp;base64,...",
       "proj_dagger": "data:image/webp;base64,...",
       "proj_tear": "data:image/webp;base64,..."
     },
     "weapons": {
       "wep_knight_sword": "data:image/webp;base64,...",
       "wep_ranger_bow": "data:image/webp;base64,...",
       "wep_mage_tome": "data:image/webp;base64,..."
     }
   }
   ```
3. 总原始 WebP 体积控制在 **`120 ~ 160 KB`**（确保注入后单文件离线包仍在 **`4.0 MB` 以内**）；
4. 完成后汇报每张贴图的尺寸、WebP KB 体积与四角 Alpha 校验结果！

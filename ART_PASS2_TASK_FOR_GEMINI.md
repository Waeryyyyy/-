# Art Pass 2 高清美术升级施工单（供 Gemini Neon 执行）

> **当前分支**：`feat/art-pass2-cat-proj-and-relic-icons`（基于 Art Pass 1 `0f70038` 切出）
> **协作边界**：你负责高清透明底像素资产出图、Alpha 质检与 WebP 打包；**严禁**执行 `git commit`、`git push`、`robocopy` 同步阿里云或修改任何玩法/数值/逻辑代码。
> **重要**：Art Pass 1 的 9 张资产质量极佳（`corners=[0,0,0,0]`、`whiteRim=0`、`magRim=0`），请保持完全一致的 **暗黑哥特 × 16-bit 精致像素画风与锐利深色描边**！如运行在云端沙盒无法直接写回本地，请把 **`art_pass2_assets.json`** 作为文件卡片发出，由用户下载放到工作区根目录后我来注入与验收。

---

## 本批目标（13 件高清透明底 WebP 资产）

### A. 小猫星铃爪弹高清透明单图（`96×96`，RGBA WebP）
| 键名 | 名称 | 目标体积 | 朝向与构图要求 |
|---|---|---|---|
| `proj_cat_paw` | 狸花猫 · 星铃爪弹 | `3~5 KB` | **水平向右飞行（+X 向右）**；暖金柔粉发光小猫爪印 + 一圈精致小金铃光环尾韵，对比度清晰，齐平 Art Pass 1 三英雄弹体质感 |

### B. 12 件最核心高频圣物高清透明图标（`96×96`，RGBA WebP）
> 用于**圣物图鉴、升级三选一卡片、以及顶部 HUD 道具栏**（在 `32×32 ~ 48×48` 缩小后仍需高对比、一眼辨识！）。

| 键名（必须精确一致） | 圣物名称 | 视觉设计要求 |
|---|---|---|
| `multishot` | 双子魔镜 | 雕花古银双面镜像，镜中倒映两道青蓝星芒对称分岔 |
| `homing` | 幽冥灵眸 | 悬于秘紫烟环中的半闭合银框灵眼，瞳中闪紫金星光 |
| `piercing` | 贯通圣银 | 斜插的圣银细长锐枪/破甲锥，尖端泛冰白圣光与微符文 |
| `chain_bolt` | 雷霆附魔 | 古铜符石缠绕跳跃的青白高压电弧，锐利锯齿闪电轮廓 |
| `ember_burst` | 星烬火药 | 暗铁束口火药罐喷涌炽橙金烬火与火星 |
| `glass_cannon` | 琉璃重炮 | 半透明绯晶雕琢的微型重炮炮管，内里燃着耀眼白金能量芯 |
| `heavy_caliber` | 铅核巨弹 | 暗沉铸铁箍带巨型炮弹，表面蚀刻微弱鎏金十字准纹 |
| `cat_bond` | 狸花猫特训 | 缀着红绳小金铃的精致猫铃项圈与一枚暖金猫爪徽记 |
| `might` | 狂战徽章 | 暗金狮首/双剑交叉猩红战徽，厚重浮雕金属质感 |
| `tears_up` | 秘银怀表 | 掀盖秘银雕花怀表，冷蓝表盘上细长金针泛星辉 |
| `swiftness` | 疾风之靴 | 镶着翡翠飞翼的暗皮短靴，脚踝处绕着一缕轻盈青风带 |
| `vitality` | 重装圣杯 | 暗金镶红宝石的哥特圣杯，杯口微溢温润翠绿生命圣光 |

---

## 硬性验收标准
1. 全部 **13 张** 资产均为 **RGBA 透明底 WebP**，四角像素 Alpha 严格 **`[0, 0, 0, 0]`**，零白边、零紫边、零黑底残留；
2. 打包为 **`art_pass2_assets.json`**，结构如下：
   ```json
   {
     "projectiles": {
       "proj_cat_paw": "data:image/webp;base64,..."
     },
     "items": {
       "multishot": "data:image/webp;base64,...",
       "homing": "data:image/webp;base64,...",
       "piercing": "data:image/webp;base64,...",
       "chain_bolt": "data:image/webp;base64,...",
       "ember_burst": "data:image/webp;base64,...",
       "glass_cannon": "data:image/webp;base64,...",
       "heavy_caliber": "data:image/webp;base64,...",
       "cat_bond": "data:image/webp;base64,...",
       "might": "data:image/webp;base64,...",
       "tears_up": "data:image/webp;base64,...",
       "swiftness": "data:image/webp;base64,...",
       "vitality": "data:image/webp;base64,..."
     }
   }
   ```
3. 总原始 WebP 体积控制在 **`50 ~ 85 KB`**（控制体积，便于后续继续做其余普通圣物和三幕精修）；
4. 完成后汇报每张贴图的尺寸、WebP KB 体积与四角 Alpha 校验结果！

import type {
  CombatRoomVariant,
  Direction,
  ObstacleBox,
  RoomArchetypeId,
  RoomData,
  RoomMechanicId,
  RoomObjective,
  RoomType,
  StageData,
  StageThemeId,
  TrapTile
} from '../types';
import { createSeededRng, generateRunSeed, type SeededRng } from '../utils/seededRng';
import { ROOM_ARCH_IDS, resolveArchSafePoint } from './roomArchitectures';
import { ROOM_MECHANIC_IDS } from './roomMechanics';

export function roomKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

const DIR_OFFSETS: Array<{ dir: Direction; opp: Direction; dx: number; dy: number }> = [
  { dir: 'up', opp: 'down', dx: 0, dy: -1 },
  { dir: 'down', opp: 'up', dx: 0, dy: 1 },
  { dir: 'left', opp: 'right', dx: -1, dy: 0 },
  { dir: 'right', opp: 'left', dx: 1, dy: 0 }
];

const STAGE_THEMES: Array<{ id: StageThemeId; title: string }> = [
  { id: 'crypt', title: '幽暗石窟' },
  { id: 'ossuary', title: '寒霜骨牢' },
  { id: 'abyss', title: '深渊魔殿' },
  { id: 'rift', title: '群星裂隙' },
  { id: 'tide', title: '潮汐回廊' },
  { id: 'cocoon', title: '沉眠之茧' },
  { id: 'observatory', title: '逆星观测穹顶' },
  { id: 'belfry', title: '忘却钟楼' },
  { id: 'dreamcore', title: '母神梦核' }
];

function makeCrate(x: number, y: number, w = 36, h = 36): ObstacleBox {
  return { x, y, w, h, kind: 'crate', hp: 28, maxHp: 28, hitFlashTimer: 0 };
}

/**
 * 为不同类型房间生成随机战术掩体、可破坏木箱与火盆布局
 */
function generateObstaclesForRoom(type: RoomType, w: number, h: number, rng: SeededRng): ObstacleBox[] {
  if (type === 'start') {
    return [
      { x: -w * 0.34, y: -h * 0.32, w: 36, h: 36, kind: 'brazier' },
      { x: w * 0.34, y: -h * 0.32, w: 36, h: 36, kind: 'brazier' },
      { x: -w * 0.34, y: h * 0.32, w: 36, h: 36, kind: 'brazier' },
      { x: w * 0.34, y: h * 0.32, w: 36, h: 36, kind: 'brazier' },
      makeCrate(-w * 0.24, -h * 0.3),
      makeCrate(w * 0.24, h * 0.3)
    ];
  }

  if (type === 'treasure' || type === 'shrine') {
    return [
      { x: -w * 0.3, y: -h * 0.28, w: 38, h: 38, kind: 'brazier' },
      { x: w * 0.3, y: -h * 0.28, w: 38, h: 38, kind: 'brazier' },
      { x: -w * 0.3, y: h * 0.28, w: 38, h: 38, kind: 'brazier' },
      { x: w * 0.3, y: h * 0.28, w: 38, h: 38, kind: 'brazier' },
      makeCrate(-w * 0.18, -h * 0.24),
      makeCrate(w * 0.18, -h * 0.24),
      makeCrate(-w * 0.18, h * 0.24),
      makeCrate(w * 0.18, h * 0.24)
    ];
  }

  if (type === 'altar' || type === 'cat_den' || type === 'shop' || type === 'secret' || type === 'cursed' || type === 'vault') {
    return [
      { x: -w * 0.28, y: -h * 0.26, w: 38, h: 38, kind: 'brazier' },
      { x: w * 0.28, y: -h * 0.26, w: 38, h: 38, kind: 'brazier' },
      { x: -w * 0.28, y: h * 0.26, w: 38, h: 38, kind: 'brazier' },
      { x: w * 0.28, y: h * 0.26, w: 38, h: 38, kind: 'brazier' },
      makeCrate(-w * 0.34, 0),
      makeCrate(w * 0.34, 0)
    ];
  }

  if (type === 'boss') {
    // V3.0 告别千篇一律 4 柱 2 箱：Boss 专属剧场地标由 bossArenas.ts 接管，仅留 2 处边角补给木箱
    return [
      makeCrate(-w * 0.39, -h * 0.36),
      makeCrate(w * 0.39, h * 0.36)
    ];
  }

  // combat 房随机抽取 6 种战术掩体 + 可破坏木箱组合
  const pattern = Math.floor(rng.next() * 6);
  switch (pattern) {
    case 0: // 四角石柱 + 散落补给箱
      return [
        { x: -w * 0.24, y: -h * 0.22, w: 48, h: 48, kind: 'pillar' },
        { x: w * 0.24, y: -h * 0.22, w: 48, h: 48, kind: 'pillar' },
        { x: -w * 0.24, y: h * 0.22, w: 48, h: 48, kind: 'pillar' },
        { x: w * 0.24, y: h * 0.22, w: 48, h: 48, kind: 'pillar' },
        makeCrate(-w * 0.36, -h * 0.3),
        makeCrate(w * 0.36, h * 0.3)
      ];
    case 1: // 左右对称掩体墙 + 中央木箱
      return [
        { x: -w * 0.22, y: 0, w: 46, h: 126, kind: 'pillar' },
        { x: w * 0.22, y: 0, w: 46, h: 126, kind: 'pillar' },
        makeCrate(0, -h * 0.24),
        makeCrate(0, h * 0.24)
      ];
    case 2: // 中央石柱 + 边角火盆木箱
      return [
        { x: 0, y: 0, w: 58, h: 58, kind: 'pillar' },
        { x: -w * 0.28, y: -h * 0.25, w: 40, h: 40, kind: 'brazier' },
        { x: w * 0.28, y: h * 0.25, w: 40, h: 40, kind: 'brazier' },
        makeCrate(w * 0.28, -h * 0.25),
        makeCrate(-w * 0.28, h * 0.25)
      ];
    case 3: // 对角石柱 + 多木箱仓库风
      return [
        { x: -w * 0.22, y: -h * 0.2, w: 52, h: 52, kind: 'pillar' },
        { x: w * 0.22, y: h * 0.2, w: 52, h: 52, kind: 'pillar' },
        makeCrate(-w * 0.3, h * 0.22),
        makeCrate(-w * 0.24, h * 0.22),
        makeCrate(w * 0.3, -h * 0.22),
        makeCrate(w * 0.24, -h * 0.22)
      ];
    case 4: // 四方木箱掩体阵
      return [
        makeCrate(-w * 0.16, -h * 0.18, 42, 42),
        makeCrate(w * 0.16, -h * 0.18, 42, 42),
        makeCrate(-w * 0.16, h * 0.18, 42, 42),
        makeCrate(w * 0.16, h * 0.18, 42, 42)
      ];
    default: // 火盆大厅 + 角落木箱
      return [
        { x: -w * 0.28, y: -h * 0.26, w: 38, h: 38, kind: 'brazier' },
        { x: w * 0.28, y: h * 0.26, w: 38, h: 38, kind: 'brazier' },
        makeCrate(-w * 0.35, h * 0.3),
        makeCrate(w * 0.35, -h * 0.3)
      ];
  }
}

/**
 * 为部分战斗房随机生成周期性伸缩尖刺陷阱（远离门口与出生点）
 */
function generateTrapsForRoom(
  type: RoomType,
  w: number,
  h: number,
  rng: SeededRng,
  objective?: RoomObjective | null
): TrapTile[] {
  // 守护圣烛的房间中央要留给圣烛，不放陷阱
  if (type !== 'combat' || objective?.kind === 'guard' || rng.next() > 0.55) return [];

  const pattern = Math.floor(rng.next() * 3);
  if (pattern === 0) {
    return [
      { x: -w * 0.14, y: 0, w: 46, h: 46, kind: 'spikes', phaseOffset: 0 },
      { x: w * 0.14, y: 0, w: 46, h: 46, kind: 'spikes', phaseOffset: 0 }
    ];
  }
  if (pattern === 1) {
    return [
      { x: 0, y: -h * 0.16, w: 46, h: 46, kind: 'spikes', phaseOffset: 0 },
      { x: 0, y: h * 0.16, w: 46, h: 46, kind: 'spikes', phaseOffset: 2.2 }
    ];
  }
  return [
    { x: -w * 0.18, y: -h * 0.14, w: 42, h: 42, kind: 'spikes', phaseOffset: 0 },
    { x: w * 0.18, y: h * 0.14, w: 42, h: 42, kind: 'spikes', phaseOffset: 1.5 }
  ];
}

/**
 * 生成一整层确定性随机地牢关卡地图（起始房、宝箱房、神龛房、暗影祭坛房、神秘猫窝房与 Boss 房）
 * 传入相同的 runSeed + stageNumber 可 100% 复现同一层地牢结构
 */
export function generateStage(stageNumber: number, runSeed?: string): StageData {
  const effectiveSeed = runSeed && runSeed.trim() ? runSeed.trim().toUpperCase() : generateRunSeed();
  const stageRng = createSeededRng(`${effectiveSeed}:stage:${stageNumber}`);
  const themeDef = STAGE_THEMES[(stageNumber - 1) % STAGE_THEMES.length];
  const targetRoomCount = Math.min(15, 9 + stageNumber * 2);

  const coords = new Map<string, { gx: number; gy: number }>();
  coords.set(roomKey(0, 0), { gx: 0, gy: 0 });
  const queue: Array<{ gx: number; gy: number }> = [{ gx: 0, gy: 0 }];

  let guard = 0;
  while (coords.size < targetRoomCount && guard < 220) {
    guard++;
    const base =
      queue.length > 0
        ? queue[Math.floor(stageRng.next() * queue.length)]
        : Array.from(coords.values())[Math.floor(stageRng.next() * coords.size)];

    const shuffledDirs = stageRng.shuffle(DIR_OFFSETS);
    let expanded = false;

    for (const d of shuffledDirs) {
      if (coords.size >= targetRoomCount) break;
      const nx = base.gx + d.dx;
      const ny = base.gy + d.dy;
      const key = roomKey(nx, ny);
      if (coords.has(key)) continue;

      let adjCount = 0;
      for (const check of DIR_OFFSETS) {
        if (coords.has(roomKey(nx + check.dx, ny + check.dy))) adjCount++;
      }
      if (adjCount > 1 && stageRng.next() < 0.8) continue;

      const node = { gx: nx, gy: ny };
      coords.set(key, node);
      queue.push(node);
      expanded = true;
      if (stageRng.next() < 0.65) break;
    }

    if (!expanded && queue.length > 1) {
      const idx = queue.indexOf(base);
      if (idx !== -1) queue.splice(idx, 1);
    }
  }

  const allOther = Array.from(coords.values())
    .filter((c) => !(c.gx === 0 && c.gy === 0))
    .map((c) => {
      let neighbors = 0;
      for (const d of DIR_OFFSETS) {
        if (coords.has(roomKey(c.gx + d.dx, c.gy + d.dy))) neighbors++;
      }
      return {
        ...c,
        key: roomKey(c.gx, c.gy),
        dist: Math.abs(c.gx) + Math.abs(c.gy),
        neighbors
      };
    });

  // Boss 房：最远末端房
  const sortedForBoss = [...allOther].sort((a, b) => {
    if (a.neighbors === 1 && b.neighbors !== 1) return -1;
    if (b.neighbors === 1 && a.neighbors !== 1) return 1;
    return b.dist - a.dist;
  });
  const bossKey = sortedForBoss[0]?.key ?? roomKey(0, 0);

  // 宝箱房：优先第二末端房
  const treasureCandidates = allOther
    .filter((c) => c.key !== bossKey)
    .sort((a, b) => a.neighbors - b.neighbors || b.dist - a.dist);
  const treasureKey = treasureCandidates[0]?.key ?? '';

  // 其余房间按概率分配给 亵渎祭坛(altar) / 幻梦猫窝(cat_den) / 余烬坊(shop) / 渎神密室(cursed) / 隐秘暗室(secret) / 补给神龛(shrine)
  // V1.2 难度重构 A：特殊房不再每层必刷，空位回流为普通战斗房，强化中期路线取舍与战斗密度
  const poolSpecial = stageRng.shuffle(
    allOther.filter((c) => c.key !== bossKey && c.key !== treasureKey)
  );

  let specialIdx = 0;
  const takeSpecial = (): string => (poolSpecial.length > specialIdx ? poolSpecial[specialIdx++].key : '');
  const altarKey = stageRng.next() < 0.45 ? takeSpecial() : '';
  const catDenKey = stageRng.next() < 0.55 ? takeSpecial() : '';
  // V2.8 构筑决策节点保底：S1 开局与 S3/S6/S9 三幕 Boss 前必出余烬坊（保留祭坛 45% 独立掷骰允许双出）；
  // 其余过渡层维持随机，仅当余烬坊与祭坛双双轮空时按 60%/40% 确定性补 1 个，消灭约 20% 的「空心层」
  const forceShop = stageNumber === 1 || stageNumber === 3 || stageNumber === 6 || stageNumber === 9;
  let finalAltarKey = altarKey;
  let shopKey = forceShop || stageRng.next() < 0.55 ? takeSpecial() : '';
  if (!shopKey && !finalAltarKey) {
    if (stageRng.next() < 0.6) shopKey = takeSpecial();
    else finalAltarKey = takeSpecial();
  }
  const cursedKey = stageRng.next() < 0.35 ? takeSpecial() : '';
  const secretKey = stageRng.next() < 0.35 ? takeSpecial() : '';
  const vaultKey = stageRng.next() < 0.45 ? takeSpecial() : '';
  const shrineKey = takeSpecial();

  // 先构建房型映射表，便于首层邻门必战互换后统一生成尺寸/掩体/陷阱/目标
  const typeMap = new Map<string, RoomType>();
  for (const key of coords.keys()) {
    let type: RoomType = 'combat';
    if (key === roomKey(0, 0)) type = 'start';
    else if (key === bossKey) type = 'boss';
    else if (key === treasureKey) type = 'treasure';
    else if (key === finalAltarKey) type = 'altar';
    else if (key === catDenKey) type = 'cat_den';
    else if (key === shopKey) type = 'shop';
    else if (key === secretKey) type = 'secret';
    else if (key === shrineKey) type = 'shrine';
    else if (key === cursedKey) type = 'cursed';
    else if (key === vaultKey) type = 'vault';
    typeMap.set(key, type);
  }

  // 【首层邻门必战】：第 1 层确保起点 (0,0) 至少有 1 扇邻门直通 combat 房
  if (stageNumber === 1) {
    const startNeighborKeys = DIR_OFFSETS.map((d) => roomKey(d.dx, d.dy)).filter((k) => coords.has(k));
    const hasCombatNeighbor = startNeighborKeys.some((k) => typeMap.get(k) === 'combat');
    if (!hasCombatNeighbor && startNeighborKeys.length > 0) {
      const swapNeighborKey =
        startNeighborKeys.find((k) => {
          const t = typeMap.get(k);
          return t !== 'boss' && t !== 'treasure';
        }) ?? startNeighborKeys.find((k) => typeMap.get(k) !== 'boss');

      const farCombat = allOther
        .filter((c) => typeMap.get(c.key) === 'combat')
        .sort((a, b) => b.dist - a.dist || a.key.localeCompare(b.key))[0];

      if (swapNeighborKey && farCombat) {
        const oldNeighborType = typeMap.get(swapNeighborKey)!;
        typeMap.set(swapNeighborKey, 'combat');
        typeMap.set(farCombat.key, oldNeighborType);
      }
    }
  }

  const rooms: Record<string, RoomData> = {};
  for (const [key, pos] of coords.entries()) {
    const roomRng = stageRng.fork(`room:${key}`);
    const type: RoomType = typeMap.get(key) ?? 'combat';

    let width = 760;
    let height = 520;
    if (type === 'start') {
      width = 680;
      height = 480;
    } else if (
      type === 'treasure' ||
      type === 'shrine' ||
      type === 'altar' ||
      type === 'cat_den' ||
      type === 'shop' ||
      type === 'secret' ||
      type === 'cursed' ||
      type === 'vault'
    ) {
      width = 620;
      height = 450;
    } else if (type === 'boss') {
      width = 900;
      height = 600;
    } else {
      const sizes = [
        [760, 520],
        [840, 540],
        [700, 560]
      ];
      const pick = sizes[Math.floor(roomRng.next() * sizes.length)];
      width = pick[0];
      height = pick[1];
    }

    const doors: Record<Direction, boolean> = {
      up: coords.has(roomKey(pos.gx, pos.gy - 1)),
      down: coords.has(roomKey(pos.gx, pos.gy + 1)),
      left: coords.has(roomKey(pos.gx - 1, pos.gy)),
      right: coords.has(roomKey(pos.gx + 1, pos.gy))
    };

    const savedPickups: RoomData['savedPickups'] = [];
    if (type === 'treasure') {
      // V1.3: Act 2~3（4~9 层）50% 概率生成上锁宝箱（value=2），需 1 把星铜钥匙或 15 余烬开启
      const isLockedChest = stageNumber >= 4 && roomRng.next() < 0.5;
      savedPickups.push({ kind: 'chest', x: 0, y: 0, value: isLockedChest ? 2 : 1 });
    } else if (type === 'shrine') {
      // V1.3: 移除神龛旁免费 45 HP 肉排，回复全部收束到神龛三选一
      savedPickups.push({ kind: 'xp_large', x: 42, y: 0, value: 30 });
    } else if (type === 'secret') {
      // V1.3: 密室移除免费宝箱与 40 HP 肉排，保留经验、钥匙与余烬
      savedPickups.push({ kind: 'gold', x: -34, y: 0, value: 5 });
      savedPickups.push({ kind: 'xp_large', x: 0, y: 42, value: 45 });
      savedPickups.push({ kind: 'key', x: 0, y: -38, value: 1 });
    } else if (type === 'cursed') {
      // 渎神密室：进门扣血换取更丰厚的战利品（V1.3: 宝箱 65% 概率）
      if (roomRng.next() < 0.65) {
        savedPickups.push({ kind: 'chest', x: -34, y: 0, value: 1 });
      }
      savedPickups.push({ kind: 'gold', x: 34, y: -22, value: 5 });
      savedPickups.push({ kind: 'gold', x: 34, y: 22, value: 5 });
      savedPickups.push({ kind: 'xp_large', x: 0, y: 44, value: 40 });
    }

    // 战斗房额外目标：无伤 / 限时 / 守护圣烛（概率为 [PLACEHOLDER · 待试玩]）
    let objective: RoomObjective | null = null;
    let combatVariant: CombatRoomVariant | undefined = undefined;
    let archetype: RoomArchetypeId | undefined = undefined;
    let combatMechanic: RoomMechanicId | undefined = undefined;
    if (type === 'combat') {
      const roll = roomRng.next();
      if (roll < 0.18) objective = { kind: 'flawless' };
      else if (roll < 0.34) objective = { kind: 'timed', timeLimit: 35 };
      else if (roll < 0.48) objective = { kind: 'guard' };

      // V2.0 普通战斗房地形/机关变体（约 55% 概率赋变体；与守卫圣烛互斥）
      const distFromStart = Math.abs(pos.gx) + Math.abs(pos.gy);
      if (objective?.kind !== 'guard' && (stageNumber >= 2 || distFromStart >= 1)) {
        const varRng = roomRng.fork('variant');
        if (varRng.next() < 0.55) {
          const allVars: CombatRoomVariant[] = ['pendulum', 'causeway', 'ember_circle', 'prism_gallery', 'timed_cage'];
          combatVariant = allVars[Math.floor(varRng.next() * allVars.length)];
          if (combatVariant === 'timed_cage' && objective?.kind === 'timed') {
            objective = null;
          }
        }
      }

      // V4.4 零空框化：每间战斗房必挂 8 套非方框建筑原型之一，且大幅降低 octagon_nave 占比
      const archRng = roomRng.fork('arch');
      let candidates: RoomArchetypeId[] = [...ROOM_ARCH_IDS];
      if (objective?.kind === 'guard' || combatVariant === 'ember_circle') {
        candidates = ['cruciform_alcove', 'l_ambush_hall', 'vertical_shaft', 'octagon_nave'];
      } else if (combatVariant === 'pendulum' || combatVariant === 'prism_gallery') {
        candidates = ['narrow_corridor', 'hollow_courtyard', 'cruciform_alcove', 'octagon_nave'];
      } else if (combatVariant === 'causeway') {
        candidates = ['hollow_courtyard', 'twin_bridge_chasm', 'central_dais', 'octagon_nave'];
      } else {
        // 非冲突普通房：把 octagon_nave 权重压到低位，强化新 4 套拓扑存在感
        candidates = [
          'narrow_corridor',
          'vertical_shaft',
          'hollow_courtyard',
          'l_ambush_hall',
          'twin_bridge_chasm',
          'central_dais',
          'cruciform_alcove'
        ];
        if (archRng.next() < 0.14) candidates = ['octagon_nave'];
      }
      archetype = candidates[Math.floor(archRng.next() * candidates.length)];

      // 按拓扑赋予强反差尺寸（彻底告别清一色 760x520 方框！）
      if (archetype === 'narrow_corridor') {
        width = 1040;
        height = 380;
      } else if (archetype === 'vertical_shaft') {
        width = 560;
        height = 700;
      } else if (archetype === 'hollow_courtyard') {
        width = 880;
        height = 560;
      } else if (archetype === 'l_ambush_hall') {
        width = 860;
        height = 540;
      }

      // V4.4 约 46% 的非圣烛/非坍缩桥战斗房抽取零新贴图解题机制
      if (objective?.kind !== 'guard' && combatVariant !== 'causeway') {
        const mechRng = roomRng.fork('mech');
        if (mechRng.next() < 0.46) {
          combatMechanic = ROOM_MECHANIC_IDS[Math.floor(mechRng.next() * ROOM_MECHANIC_IDS.length)];
          if (combatMechanic === 'bounty_mark' && combatVariant === 'timed_cage') {
            combatMechanic = 'ward_totem';
          }
        }
      }
    } else if (type === 'boss') {
      // V3.0 部分 Boss 房同步赋予八角圣堂/十字教堂轮廓，彻底告别长方形方盒子！
      if (stageNumber === 1 || stageNumber === 4 || stageNumber === 7 || stageNumber === 8 || stageNumber === 9) {
        archetype = 'octagon_nave';
      }
    }

    let obstacles = generateObstaclesForRoom(type, width, height, roomRng.fork('obs'));
    if (objective?.kind === 'guard' || combatVariant === 'ember_circle') {
      // 圣烛/献祭篝火阵立于房间中央，清掉会压住它的掩体
      obstacles = obstacles.filter((b) => Math.hypot(b.x, b.y) > 96 + Math.max(b.w, b.h) / 2);
    }
    if (combatVariant === 'pendulum' || combatVariant === 'prism_gallery') {
      // 留出摆锤轨道或斜镜折射走廊
      obstacles = obstacles.filter((b) => Math.abs(b.x) < width * 0.33 && Math.abs(b.y) < height * 0.32);
    }
    if (archetype) {
      // 清掉压在非矩形墙体/深渊/高台护栏里的掩体，确保零卡死、零死角
      obstacles = obstacles.filter((b) => {
        if (archetype === 'octagon_nave') {
          return Math.abs(b.x) < width * 0.36 && Math.abs(b.y) < height * 0.34;
        }
        if (archetype === 'cruciform_alcove') {
          return Math.abs(b.x) < width * 0.25 || Math.abs(b.y) < height * 0.25;
        }
        if (archetype === 'twin_bridge_chasm') {
          return Math.abs(b.y) > 64 + b.h / 2;
        }
        if (archetype === 'central_dais') {
          return Math.hypot(b.x, b.y) > 136 + Math.max(b.w, b.h) / 2;
        }
        if (archetype === 'hollow_courtyard') {
          return Math.abs(b.x) > 140 + b.w / 2 || Math.abs(b.y) > 84 + b.h / 2;
        }
        if (archetype === 'narrow_corridor' || archetype === 'vertical_shaft' || archetype === 'l_ambush_hall') {
          return false; // 新几何房型自带实心砌墩，移除随机杂柱避免卡死
        }
        return true;
      });
    }
    // 校验所有预设掉落物不落入深渊/实心角壁
    for (const sp of savedPickups) {
      const safe = resolveArchSafePoint(sp.x, sp.y, 16, archetype, width, height);
      sp.x = safe.x;
      sp.y = safe.y;
    }

    const isSafeSpecial =
      type === 'start' ||
      type === 'treasure' ||
      type === 'shrine' ||
      type === 'altar' ||
      type === 'cat_den' ||
      type === 'shop' ||
      type === 'secret' ||
      type === 'cursed' ||
      type === 'vault';

    rooms[key] = {
      gx: pos.gx,
      gy: pos.gy,
      key,
      type,
      width,
      height,
      doors,
      cleared: isSafeSpecial,
      visited: type === 'start',
      obstacles,
      traps: combatVariant ? [] : generateTrapsForRoom(type, width, height, roomRng.fork('traps'), objective),
      eventUsed: false,
      hasPortal: false,
      savedPickups,
      locked: type === 'treasure',
      objective,
      ...(combatVariant ? { combatVariant } : {}),
      ...(archetype ? { archetype } : {}),
      ...(combatMechanic ? { combatMechanic } : {})
    };
  }

  // 【零钥匙路径兜底连通】：确保不穿过任何 locked 房即可从 (0,0) 抵达 Boss 房
  const startKey = roomKey(0, 0);
  const canReachBossWithoutKeys = (): boolean => {
    const visited = new Set<string>([startKey]);
    const bfsQueue: string[] = [startKey];
    while (bfsQueue.length > 0) {
      const curKey = bfsQueue.shift()!;
      if (curKey === bossKey) return true;
      const cur = rooms[curKey];
      if (!cur) continue;
      for (const d of DIR_OFFSETS) {
        if (!cur.doors[d.dir]) continue;
        const nk = roomKey(cur.gx + d.dx, cur.gy + d.dy);
        const nr = rooms[nk];
        if (!nr || visited.has(nk) || nr.locked) continue;
        visited.add(nk);
        bfsQueue.push(nk);
      }
    }
    return false;
  };

  if (!canReachBossWithoutKeys()) {
    // 沿最短路径找出阻断 Boss 房的上锁房并解锁，确保 100% 零钥匙可达
    const parent = new Map<string, string | null>([[startKey, null]]);
    const pathQueue: string[] = [startKey];
    while (pathQueue.length > 0) {
      const curKey = pathQueue.shift()!;
      if (curKey === bossKey) break;
      const cur = rooms[curKey];
      if (!cur) continue;
      for (const d of DIR_OFFSETS) {
        if (!cur.doors[d.dir]) continue;
        const nk = roomKey(cur.gx + d.dx, cur.gy + d.dy);
        if (!rooms[nk] || parent.has(nk)) continue;
        parent.set(nk, curKey);
        pathQueue.push(nk);
      }
    }
    let trace: string | null = bossKey;
    while (trace) {
      if (rooms[trace]?.locked) {
        rooms[trace].locked = false;
      }
      trace = parent.get(trace) ?? null;
    }
  }

  return {
    stageNumber,
    theme: themeDef.id,
    stageName: `第 ${stageNumber} 层 · ${themeDef.title}`,
    currentRoomKey: startKey,
    seed: effectiveSeed,
    rooms
  };
}

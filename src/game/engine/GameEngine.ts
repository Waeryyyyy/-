import { drawCatAtlasFrame, preloadCatAtlases } from '../assets/catAtlases';
import { getHdProjectileImage } from '../assets/artPass1Assets';
import { getHdCatProjectileImage } from '../assets/artPass2Assets';
import { getDiffEngineImage, preloadArtPass5Assets } from '../assets/artPass5Assets';
import { drawEntityAtlasFrame, ensureLateEntityAtlasesLoaded, isEntityAtlasId, preloadEntityAtlases } from '../assets/entityAtlases';
import { preloadCampV4Assets } from '../assets/campV4Assets';
import { drawCryptProp, getCryptFloorPattern, getCryptV4Image, getFilteredCanvas, preloadCryptV4Assets } from '../assets/cryptV4Assets';
import { getDungeonPropV4Image, preloadDungeonPropsV4Assets, type DungeonPropV4Key } from '../assets/dungeonPropsV4Assets';
import { getShopV4Image, preloadShopV4Assets } from '../assets/shopV4Assets';
import { getSpecialRoomV4Image, preloadSpecialRoomV4Assets } from '../assets/specialRoomsV4Assets';
import { getV24PropImage, preloadV24Props } from '../assets/v24PropsAssets';
import { ensureThemeV4Loaded, getThemeV4FloorPattern, getThemeV4Image, isExtraThemeV4, type ExtraThemeV4Id } from '../assets/themeV4Assets';
import { ensureThemeWallsV4Loaded, getThemeWallV4Image } from '../assets/themeWallsV4Assets';
import {
  drawPixelSprite,
  getGroundTileCanvas,
  THEME_WALL_PALETTES,
  type ThemeWallPalette
} from '../assets/pixelSprites';
import { SoundEngine } from '../audio/soundEngine';
import {
  CAMP_DUMMY_DEFS,
  CAMP_HERO_SEATS,
  CAMP_LIGHTS,
  CAMP_OBSTACLES,
  CAMP_SPAWN,
  CAMP_SPOTS,
  CAMP_WORLD_BOUNDS,
  clampPointToCamp
} from '../config/campLayout';
import {
  buildChaosRoomRoster,
  ENCOUNTER_RECIPES,
  ENDLESS_MODIFIERS,
  ENEMY_CONFIGS,
  getStageEncounterConfig,
  type PlacementKind,
  type StageModifier
} from '../config/enemies';
import {
  ARCHETYPE_META,
  BANNABLE_ARCHETYPES,
  getHeroWeaponUpgradeCost,
  getTechMetaMult,
  getTechMetaUpgradeCost,
  HERO_CONFIGS,
  HERO_WEAPON_META_CONFIGS,
  getAscensionConfig,
  SYNERGY_CONFIGS,
  TECH_ITEM_IDS,
  TECH_META_CONFIGS,
  TEST_UNLOCK_ALL_TECH,
  UPGRADE_ITEM_CONFIGS,
  UPGRADE_ITEM_IDS,
  VOW_CONFIGS,
  VOW_IDS,
  type HeroWeaponId
} from '../config/weapons';
import { BOSS_PHASE_LINES, getBossPhaseLine, getEndingEpitaph, getStageEpitaph, LORE_PAGES } from '../config/lore';
import { generateStage, roomKey } from '../dungeon/dungeonGenerator';
import {
  drawAmbientVignette,
  drawCombatDoorSeal,
  drawDoorArchInteriorAndSpill,
  drawDoorWayfinderEmblem,
  drawEtherealPortalVortex,
  drawKeystoneGem,
  drawSteppedLightPool
} from '../render/lighting';
import { PixiGpuVfxLayer } from '../render/pixiGpuVfx';
import {
  PixiWebGLStage,
  type GpuEmitterPoint,
  type WebGLLight,
  type WebGLMoodProfile
} from '../render/pixiWebGLStage';
import { renderCampLobby } from '../render/campRenderer';
import { CombatDecalManager } from '../render/decalRenderer';
import { renderExitDoorGuides, renderValgothPylonHint } from '../render/ftueOverlay';
import { renderEnemyMicroHpBar, renderGroundHazards } from '../render/hazardRenderer';
import {
  drawGroundedShadow,
  getEnemyBatch,
  getHitSquashScale,
  HIT_FLASH_WARM_HEX
} from '../render/spriteGrade';
import { TechSystem } from './techSystem';
import { EldritchSystem, setAbyssSpriteProvider } from './eldritchSystem';
import { getAbyssV5Image, preloadAbyssV5Assets } from '../assets/abyssV5Assets';
import {
  CAT_DEN_VOID_BG,
  renderCatDenAmbientParticles,
  renderCatDenCenterNest,
  renderCatDenFloorAndProps,
  renderCatDenObstacle,
  renderCatDenWallsAndStringLights
} from '../render/catDenRenderer';
import { createSeededRng, generateRunSeed, getDailySeed, normalizeSeedInput, type SeededRng } from '../utils/seededRng';
import {
  clearAllSaves,
  clearRunData,
  consumeMetaBackupRecovered,
  getDefaultSettings,
  getTalentUpgradeCost,
  loadAllRunSlots,
  loadMetaSave,
  loadRunData,
  loadSettings,
  META_TALENT_CONFIGS,
  saveMetaData,
  saveRunData,
  saveSettings
} from '../storage/saveManager';
import {
  computeSynergyHint as computeDraftSynergyHint,
  generateDirectedUpgradeOptions,
  getVowItemWeight as getDraftVowItemWeight
} from './draftSystem';
import { HauntSystem, HAUNT_DEFS, type HauntCallbacks, type HauntId } from './hauntSystem';
import { COMBAT_VARIANT_DEFS, RoomVariantRuntime, type VariantCallbacks } from '../dungeon/roomVariants';
import { V2RelicRuntime, type V2RelicCallbacks } from './v2RelicRuntime';
import { V21RelicRuntime, V21_RETIRED_STAT_IDS, GILDABLE_RELIC_IDS, type V21Callbacks } from './v21RelicRuntime';
import {
  applyEnemyShockStack,
  buildLightningSegments,
  findTauntAfterimage,
  updateBipolarArcsAndPylonCages,
  updateEnemyElementalStatuses,
  updateStormAfterimages,
  updateValgothBrand,
  upsertEnemyBipolarArc,
  type BipolarArcInstance,
  type StormAfterimageInstance
} from './combatEffects';
import { V15_ENEMY_ATLAS_URIS } from '../assets/v15Assets';
import { V16_VALGOTH_URIS } from '../assets/v16Assets';
import {
  createValgothArenaState,
  damageValgothBipolarOrbs,
  interceptValgothBacklash,
  renderValgothArenaFloor,
  renderValgothArenaProps,
  renderValgothDawnOverlay,
  resetValgothArena,
  resetValgothPylonsToIdle,
  spawnValgothBipolarOrbs,
  startValgothGridStorm,
  startValgothTempest,
  triggerValgothDawnFx,
  tryTriggerPylonByBossHit,
  tryTriggerPylonByBossLine,
  updateValgothArena,
  VALGOTH_ARENA_HEIGHT,
  VALGOTH_ARENA_WIDTH,
  type ValgothArenaHooks
} from './valgothArena';
import { updateBossAI } from './bossAI';
import { updateEnemyAI } from './enemyAI';
import {
  isFlyingEnemy,
  isPointOnCentralDais,
  pointHitsArchProjectileWall,
  renderRoomArchFloor,
  resolveArchSafePoint,
  resolveEntityAgainstArch,
  ROOM_ARCH_DEFS
} from '../dungeon/roomArchitectures';
import { BossArenaRuntime, type BossArenaCallbacks } from '../dungeon/bossArenas';
import { ROOM_MECHANIC_DEFS, RoomMechanicRuntime, type RoomMechanicCallbacks } from '../dungeon/roomMechanics';
import { TrinityBossRuntime, type TrinityArenaCallbacks } from '../dungeon/trinityBosses';
import { REVERSE_LORE_PAGES, TRINITY_BOSS_PHASE_LINES, TRINITY_STAGE_EPITAPHS } from '../config/trinityLore';
import {
  BOSS_MUTATOR_DEFS,
  buildRandomBossOrder,
  CHAOS_MAX_STAGE,
  CHAOS_STAGE_NAMES,
  getFtueBeatHint,
  isChaosTierUnlocked,
  isRandomModeUnlocked,
  RANDOM_MAX_STAGE,
  RANDOM_THEME_POOL,
  rollRandomBossEncounter,
  type BossMutatorId,
  type FtueFlagId,
  type GameModeId
} from '../config/gameModes';
import { drawCachedGlow, drawCachedRingGlow } from './glowCache';
import { getCatBlessingConfig, getWeaponEngraveConfig } from '../config/sanctuary';
import type {
  BossEchoId,
  CatBlessingId,
  CatCompanionState,
  WeaponEngraveId,
  CatVariant,
  DamageBreakdown,
  DamageSourceKey,
  GameSettings,
  Direction,
  EnemyId,
  EnemyInstance,
  EnemyProjectile,
  FloatingText,
  GamePhase,
  HeroConfig,
  HudSnapshot,
  ItemArchetype,
  RunSupplyBuffs,
  RunSupplyId,
  SanityTier,
  LightningBoltEffect,
  LobbyInteractPrompt,
  TidePhase,
  LobbySpotId,
  MetaSaveData,
  MetaTalentId,
  MinimapRoomInfo,
  NovaEffect,
  ObstacleBox,
  OrbitBladeState,
  ParticleInstance,
  PickupInstance,
  PickupKind,
  PlayerState,
  ProjectileInstance,
  RoomData,
  RoomEventChoice,
  RoomEventModalData,
  RoomType,
  RunSaveData,
  SaveSlotId,
  SlashArcInstance,
  SpriteId,
  StageData,
  TelegraphHazard,
  UpgradeItemId,
  UpgradeOption,
  VowId
} from '../types';

const FTUE_FLAGS_KEY = 'ember_ftue_flags_v1';

interface FtueFlags {
  sanityTip?: boolean;
  exitTipRoomShown?: boolean;
}

function loadFtueFlags(): FtueFlags {
  try {
    const raw = window.localStorage.getItem(FTUE_FLAGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as FtueFlags;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveFtueFlags(flags: FtueFlags): void {
  try {
    window.localStorage.setItem(FTUE_FLAGS_KEY, JSON.stringify(flags));
  } catch {
    // 忽略隐私模式或存储配额异常
  }
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelUpChoices: (choices: UpgradeOption[]) => void;
  onRoomEvent: (modal: RoomEventModalData) => void;
  onOpenLobbyModal: (kind: 'heroes' | 'altar' | 'archive' | 'forge' | 'cat_shrine') => void;
  onPhaseChange: (phase: GamePhase) => void;
  onChestOpened: (message: string) => void;
  /** 营地传送门等非按钮入口发起新开局时回调（用于触发双槽覆盖确认） */
  onRequestStartNewGame?: (slot: SaveSlotId) => void;
  /** 营地裂隙之门直入第 4 层前回调（用于触发普通槽覆盖确认） */
  onRequestStartRift?: () => void;
  /** 营地南翼死斗石碑发起星烬死斗场前回调 */
  onOpenBossRush?: () => void;
  /** V2.9 Boss 战「起—转—合」非阻塞仪式感回调 */
  onBossRitual?: (event: { kind: 'intro' | 'phase2' | 'kill'; name: string; subtitle?: string }) => void;
}

interface LobbyDummy {
  x: number;
  y: number;
  flash: number;
  wobble: number;
  tag?: 'base' | 'armor' | 'aoe';
}

interface TouchStick {
  touchId: number;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
}

const WALL_THICKNESS = 44;
const DOOR_HALF_WIDTH = 42;

/**
 * 以撒风格地牢关卡 + 手动弹幕 + 狸花猫伙伴核心引擎
 */
export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  public sound = new SoundEngine();

  private phase: GamePhase = 'lobby';
  private rafId = 0;
  private lastFrameTime = 0;
  private uidCounter = 1;

  // 视口与摄像机
  private viewW = 1280;
  private viewH = 720;
  private worldScale = 1;
  private camOffsetY = 0;
  private settings: GameSettings = loadSettings();
  private settingsPreviewActive = false;
  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  // 专业打击感状态：trauma² 震屏 + 4档分层顿帧 + 定向镜头冲击 + 暴击/重击微缩放
  private trauma = 0;
  private traumaTime = 0;
  private hitStopUntilMs = 0;
  private lastMicroHitStopMs = 0;
  /** V2.9 Boss 击杀慢镜计时（真实秒数，期间模拟时间按 0.35x 衰减） */
  private bossKillSlowmoTimer = 0;
  private camPunchX = 0;
  private camPunchY = 0;
  private hitZoom = 0;
  private runSeed = generateRunSeed();
  private runRng: SeededRng = createSeededRng(this.runSeed);
  private combatRng: SeededRng = this.runRng.fork('combat:init');
  /** V1.5 P1-4 独立视觉/粒子随机流（与战斗/掉落种子完全解耦，彻底消灭热路径裸 Math.random） */
  private vfxRng: SeededRng = createSeededRng('vfx:ember-survivors');
  private rngCounters = { chest: 0, crate: 0, drop: 0, combat: 0, gaze: 0, event: 0, levelup: 0 };
  private firstFloorCombatHintShown = false;
  private isDailyRun = false;
  /** V1.5 Round3 Boss Rush「星烬死斗场」独立模式状态 */
  private isBossRush = false;
  private bossRushWave = 0;
  private bossRushTotal = 9;
  private bossRushPendingSpawn = false;
  /** V1.6 第 10 层「裂穹盲主·瓦尔戈斯」终章独立场地与状态 */
  private valgothArena = createValgothArenaState();
  private valgothDefeated = false;
  private bossRushCanExtend10 = false;
  private valgothPendingSpawn = false;
  private s9ChoiceAfterLevelUps = false;
  private activeSaveSlot: SaveSlotId = 'normal';
  private currentLevelChoices: UpgradeOption[] = [];
  // 本局重随计数与 Boss 破防转阶段进度（60% / 30%）
  private levelRerollCount = 0;
  private bossPhaseMap = new Map<number, number>();

  // 输入状态（WASD 移动 + 方向键/鼠标左键射击 + 移动端双虚拟摇杆）
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseInside = false;
  private mouseFiring = false;
  private isTouchMode = false;
  private moveStick: TouchStick | null = null;
  private aimStick: TouchStick | null = null;
  private selectedHeroId = HERO_CONFIGS[0].id;
  private selectedCatVariant: CatVariant = 'classic_tabby';
  private lobbyModalOpen = false;
  private lobbyPortalCooldown = 0;
  private currentLobbyPrompt: LobbyInteractPrompt | null = null;
  private lobbyDummies: LobbyDummy[] = CAMP_DUMMY_DEFS.map((d) => ({
    x: d.x,
    y: d.y,
    flash: 0,
    wobble: 0,
    tag: d.tag
  }));
  // 角色灵动动画瞬态（持械瞄准、射击后坐力、攻击相位、丝滑转身缩放、蓄能炮发射冲击）
  private heroRecoil = 0;
  private heroSwingSign = 1;
  private heroMuzzleFlash = 0;
  private heroMuzzleAngle = 0;
  private heroAimActive = false;
  private mouseAimActive = false;
  private heroFacingScale = 1;
  private heroAttackAnim = 0;
  private readonly heroAttackMax = 0.18;
  private heroRailReleaseFlash = 0;

  // 关卡与对局状态
  private stage!: StageData;
  private elapsedSeconds = 0;
  private endlessMode = false;
  private bossAlertTimer = 0;
  private bossAlertText: string | null = null;
  private hudSyncTimer = 0;
  private autoSaveTimer = 0;
  private dustTimer = 0;
  private portalArmTimer = 0;
  private roomTransitionGrace = 0;
  private eventCooldown = 0;
  private enemyTrapTick = 0;
  private activeEventType: 'altar' | 'cat_den' | 'shop' | 'shrine' | 'observatory' | 'vault' | null = null;
  // V2.0 稳健进化三大模块（活体古神惩罚 / 战斗房机关变体 / 10 件跨流派机制道具）
  private hauntSystem = new HauntSystem();
  private roomVariants = new RoomVariantRuntime();
  private roomMechanics = new RoomMechanicRuntime();
  private bossArenas = new BossArenaRuntime();
  private trinityBosses = new TrinityBossRuntime();
  private c6ChoicePending = false;
  private lastTrinityEnding: 'true_seventh_chime' | 'cat_hearth_keep' | null = null;
  // V4.0a 双模式（story 剧情巡礼 / random 随机轮回）与 5 拍无阻塞教学
  private gameMode: GameModeId = 'story';
  private preferredMode: GameModeId = 'story';
  private randomBossOrder: EnemyId[] = [];
  private activeBossArenaTag = '';
  private activeBossArenaBossId: EnemyId | '' = '';
  private activeBossMutators: BossMutatorId[] = [];
  private bossMutatorTimer = 4.5;
  private bossMirrorDone70 = false;
  private bossMirrorDone35 = false;
  private bossWardTimer = 0;
  private ftueMoveAccum = 0;
  private ftueSanityBannerTimer = 0;
  private ftueSanityPromptedThisRun = false;
  private ftueContextHint: string | null = null;
  private ftueContextTimer = 0;
  private v2RelicRuntime = new V2RelicRuntime();
  private v21RelicRuntime = new V21RelicRuntime();
  private scrappedRelicIds = new Set<UpgradeItemId>();
  private gildedRelicIds = new Set<UpgradeItemId>();
  private runSupplyBuffs: RunSupplyBuffs = { dmgFlat: 0, fireMult: 1, speedFlat: 0, maxHpFlat: 0, catDmgMult: 1 };
  private shopGildStage = 0;
  private shopGildCount = 0;
  private v2Rng: SeededRng = createSeededRng('v2:init');
  private v2PrevPlayerX = 0;
  private v2PrevPlayerY = 0;
  private bossEchoes: BossEchoId[] = [];
  private runEndedCommitted = false;
  private metaSave: MetaSaveData = loadMetaSave();

  private player!: PlayerState;
  private cat!: CatCompanionState;
  private enemies: EnemyInstance[] = [];
  private projectiles: ProjectileInstance[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private hazards: TelegraphHazard[] = [];
  private orbitBlades: OrbitBladeState = { angle: 0, cooldowns: [] };
  private playerInPoison = false;
  // R8 新增怪物瞬态效果（茧丝减速区 / 铜卫电容过载 / 棱镜激光 / 潮汐水波）
  private silkZones: Array<{ x: number; y: number; radius: number; timer: number; maxTimer: number }> = [];
  private empBursts: Array<{ x: number; y: number; radius: number; timer: number; maxTimer: number; damage: number }> = [];
  private prismBeams: Array<{ x1: number; y1: number; x2: number; y2: number; timer: number; maxTimer: number; damage: number; hitPlayer: boolean }> = [];
  private tideWaves: Array<{ x: number; y: number; radius: number; maxRadius: number; timer: number; maxTimer: number; hitPlayer: boolean }> = [];
  private playerInSilk = false;
  private playerTideSlowTimer = 0;
  private playerHpGhost = 0;
  private catBellUsedThisRoom = false;
  private catResonanceNotified = false;
  private lightnings: LightningBoltEffect[] = [];
  private novas: NovaEffect[] = [];
  private catPawPrints: Array<{ x: number; y: number; radius: number; timer: number; maxTimer: number }> = [];
  private decals = new CombatDecalManager();
  private footstepDistAcc = 0;
  private lastFootX = 0;
  private lastFootY = 0;
  private ftueFlags: { sanityTip?: boolean; exitTipRoomShown?: boolean } = loadFtueFlags();
  private slashArcs: SlashArcInstance[] = [];
  private pickups: PickupInstance[] = [];
  private particles: ParticleInstance[] = [];
  private floatingTexts: FloatingText[] = [];
  // 房间静态地板离屏烘焙缓存（消除每帧平铺地砖 + 5 次渐变重新分配与绘制）
  private floorCacheCanvas: HTMLCanvasElement | null = null;
  private floorCacheCtx: CanvasRenderingContext2D | null = null;
  private floorCacheKey = '';

  // === 机制扩展状态 ===
  // 已激活的道具协同（本局内首次激活时播报）
  private activeSynergyIds: string[] = [];
  // 当前战斗房计时（限时目标）与是否受过伤（无伤目标）
  private roomTimer = 0;
  private roomDamaged = false;
  // 当前房间的额外目标是否已失败（超时 / 受伤 / 圣烛熄灭）
  private roomObjectiveFailed = false;
  // 守护目标：房间中央的圣烛（被魔物近身啃噬会熄灭）
  private roomCandle: { x: number; y: number; hp: number; maxHp: number; flash: number } | null = null;
  private pillarCrashHintShown = false;
  // 英雄主动技能：骑士举盾 / 游侠翻滚 / 法师星新星视觉状态
  private heroGuardTimer = 0;
  private guardBlockFlash = 0;
  private guardExpandTimer = 0;
  private heroSkillCd = 0;
  // R9 三英雄专属被动运行期状态（不落盘，切房/开局/读档干净复位）
  private knightRiposteCd = 0;
  private rangerHitStreak = 0;
  private rangerStreakTimer = 0;
  private rangerGaleTimer = 0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  private dashTrailTimer = 0;
  private dashGhosts: Array<{
    x: number;
    y: number;
    facing: 1 | -1;
    frame: number;
    timer: number;
    maxTimer: number;
  }> = [];
  private heroNovaFx: Array<{
    x: number;
    y: number;
    maxRadius: number;
    timer: number;
    maxTimer: number;
    rot: number;
    color: string;
  }> = [];
  // 猫扑技能冷却与禁械主动技能冷却
  private catSkillCd = 0;
  private techSkillCd = 0;
  // 技能输入缓冲（180ms 黄金窗口，避免冷却差一点或顿帧期按键被静默吞掉）
  private heroSkillBuffer = 0;
  private catSkillBuffer = 0;
  private techSkillBuffer = 0;
  private currentDpr = 1;
  // 月印护符（每间房首次受伤减半）与回响钟铛（清房后攻速提升）
  private moonSealUsed = false;
  private echoBellTimer = 0;
  // 无尽模式当前层生效的挑战规则
  private stageModifier: StageModifier | null = null;
  // 通关结算被推迟：先把清房后待选的升级发完
  private victoryAfterLevelUps = false;
  // 第一幕终（第 3 层）幕间结算被推迟：先发完清房待选升级
  private act1ClearAfterLevelUps = false;
  private act2ClearAfterLevelUps = false;
  // R4 本局誓约与今日星象（禁用流派）
  private activeVowId: VowId = 'none';
  private bannedArchetype: ItemArchetype | null = null;
  // R5a 第 5 层「潮汐回廊」涨落潮相位
  private tidePhase: TidePhase = 'ebb';
  private tideTimer = 0;
  private static readonly TIDE_DURATIONS: Record<TidePhase, number> = { ebb: 11, rising: 3, high: 9 };
  // R5b 第 6 层「沉眠之茧」活体墙愈合封门与逆星中枢抉择
  private cocoonSealActive = false;
  private cocoonSealed = false;
  private cocoonSealTimer = 0;
  private cocoonSealHp = 0;
  private cocoonSealMaxHp = 120;
  private cocoonHitCooldown = 0;
  private observatorySpared: boolean | null = null;
  private observatoryEventDone = false;
  private static readonly COCOON_SEAL_TIME = 18;
  // R10 第 2~9 层普通战斗房第 2 波增援、黑市限时 7 折、喵灵祝祷与跨幕视觉记忆点
  private pendingWave2Queue: Array<{ id: EnemyId; placement: PlacementKind }> = [];
  private roomWave1Total = 0;
  private roomWave2HpMult = 1;
  private roomWave2Spawned = false;
  private wave2TelegraphTimer = 0;
  private wave2TelegraphSpots: Array<{ id: EnemyId; x: number; y: number; radius: number }> = [];
  private shopDiscountStage = 0;
  private shopDiscountTimer = 0;
  private catBlessingStage = 0;
  private actVowReforgedStage = 0;
  private stageMemoryTimer = 0;
  private stageMemoryKind: 'rift_stars' | 'belfry_blackout' | null = null;
  // V1.2 心智掉 San、炙星鱼干与余烬坊每层限购/强化炉状态
  private shatteredPulseTimer = 0;
  private sanityWhisperTimer = 10;
  private shopFishBoughtStage = 0;
  private shopForgeStage = 0;
  private shopForgeCount = 0;
  private shopBlindStage = 0;
  private shopRelicBoughtRun = 0;
  private shopRelicBoughtStage = 0;
  private shopIncenseStage = 0;
  private shopHealStage = 0;
  private shopHealCount = 0;
  private shopKeyStage = 0;
  private shopKeyCount = 0;
  private shopCatnipStage = 0;
  private shopRecycleStage = 0;
  private shopRecycleCount = 0;
  private catDenFishStage = 0;
  private lastWorkshopResult?: { text: string; tone: 'win' | 'warn' | 'fail' | 'info' | 'gild' };
  // V1.3 灶火护符清房计数、断印金铃跨房冷却、Boss 1s 窗口 DPS 阻尼与上锁宝箱提示节流
  private hearthRoomCounter = 0;
  private catBellRoomCooldown = 0;
  private bossWindowDmg = 0;
  private bossWindowTimer = 0;
  private lockedChestHintTimer = 0;
  // V1.3 P1 誓约三阶与专属机制状态
  private vowTier: 1 | 2 | 3 = 1;
  private emberHeatStacks = 0;
  private emberTempShield = 0;
  private stormLeapTimer = 0;
  private stormStandTimer = 0;
  private stormLeashSanTimer = 0;
  private stormCdRefundUsed = false;
  private stormTrailTimer = 0;
  private stormTrailTickTimer = 0;
  private obsFreeRerolls = 0;
  private obsOverclockStacks = 0;
  private shopBlackMarketStage = 0;
  private sanityDrainAccum = 0;
  // V1.3 P2 星蚀难度阶梯（0=标准，1~5=星蚀）与 Boss 免疫首控状态
  private ascensionLevel = 0;
  private bossFirstControlImmuneUsed = false;
  // V1.4 第二古神「裂穹盲主·瓦尔戈斯」雷霆体系、4件重做遗物与五层定向抽卡状态
  private stormWardTimer = 0;
  private stormWardCd = 0;
  private ironBastionShield = 0;
  private ironBastionCd = 0;
  private valgothBrandTimer = 0;
  private valgothProcCount = 0;
  private valgothStrikeCount = 0;
  private valgothBacklashBuffTimer = 0;
  private echoBellFirstCritReady = false;
  private itemSkipCounts: Partial<Record<import('../types').UpgradeItemId, number>> = {};
  private lastOfferedItemIds: Set<import('../types').UpgradeItemId> = new Set();
  private stormAfterimages: StormAfterimageInstance[] = [];
  private bipolarArcs: BipolarArcInstance[] = [];
  /** V1.5 P1-2 本局伤害来源拆解统计 */
  private damageBreakdown: DamageBreakdown = { weapon: 0, storm: 0, fire: 0, tech: 0, cat: 0, other: 0 };
  /** V1.5 P0-4 钻地蠕虫与双生棱镜 4 帧高清图集缓存（含离屏白闪缓冲） */
  private v15EnemyAtlases: Partial<Record<'burrow_worm' | 'tether_prism' | 'boss_valgoth', HTMLImageElement>> = {};
  private v15EnemyFlashCanvas: HTMLCanvasElement | null = null;

  /** V1.4/V1.5 叠加感电层数（委托 combatEffects.ts） */
  private applyShockStack(enemy: EnemyInstance, stacks: number, _baseDamage: number): void {
    applyEnemyShockStack(enemy, stacks, {
      lightningRodLevel: this.player.upgrades.lightning_rod ?? 0,
      voltCapacitorLevel: this.player.upgrades.volt_capacitor ?? 0,
      emberBurstLevel: this.player.upgrades.ember_burst ?? 0,
      weaponBaseDamage: this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
      hasCinderThunder: this.hasSynergy('cinder_thunder'),
      onCinderThunder: (target, pillarDmg, emberLv) => {
        this.triggerEmberExplosion(target.x, target.y, pillarDmg * 1.35, emberLv);
        this.spawnFloatingText(target.x, target.y - target.radius - 18, '⚡🔥 烬雷超载!', '#ffd166', 1.15);
      },
      onTriggerValgothPillar: (tx, ty, dmg, r, isBrand, applyParalyze) =>
        this.triggerValgothPillar(tx, ty, dmg, r, isBrand, applyParalyze)
    });
  }

  /** V1.4 裂穹盲主苍白雷柱：打击目标、可选附加 1.2s 感电麻痹易伤，并可震碎第 9 层母神星骸护膜 */
  private triggerValgothPillar(
    tx: number,
    ty: number,
    damage: number,
    radius: number,
    isDivineBrand: boolean,
    applyShockParalyze = false
  ): void {
    const segments = buildLightningSegments(tx, ty, this.combatRng);
    if (this.lightnings.length > 38) this.lightnings.shift();
    this.lightnings.push({
      x: tx,
      y: ty,
      radius,
      timer: 0.28,
      maxTimer: 0.28,
      segments
    });
    this.novas.push({
      x: tx,
      y: ty,
      maxRadius: radius,
      timer: 0.28,
      maxTimer: 0.28,
      color: '#d8f6ff'
    });
    this.spawnParticles(tx, ty, '#c9f2ff', isDivineBrand ? 18 : 10, 180);
    if (isDivineBrand) this.sound.playValgothThunder();
    else this.sound.playLightning();
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - tx, e.y - ty) <= radius + e.radius) {
        const wasChanneling = e.aiState === 'laser_aim' || e.aiState === 'chant_windup' || e.aiState === 'shoot_windup';
        this.damageEnemy(e, damage, tx, ty, 90, isDivineBrand, true, true, 'storm');
        if (applyShockParalyze && e.hp > 0) {
          e.shockVulnTimer = Math.max(e.shockVulnTimer ?? 0, 1.2);
          if (e.isBoss) {
            if (!this.tryConsumeBossFirstControlImmune(e)) {
              e.paralyzeTimer = Math.max(e.paralyzeTimer ?? 0, 0.35);
            }
          } else {
            e.paralyzeTimer = Math.max(e.paralyzeTimer ?? 0, 1.2);
            if (wasChanneling) {
              this.feedback('small', e.x, e.y, '#7bf5ff');
            }
          }
        }
        // V1.4 双古神对撞：苍白神雷震碎母神护膜 + 6% maxHp 额外神罚 + 2.2s 眩晕
        if (e.configId === 'boss_mother' && isDivineBrand) {
          this.valgothStrikeCount += 1;
          this.unlockLorePage('page_26');
          if (e.wardActive) {
            e.wardActive = false;
            const bonus = Math.max(40, Math.round(e.maxHp * 0.06));
            const actualBonus = Math.max(0, Math.min(e.hp - 1, bonus));
            e.hp = Math.max(1, e.hp - bonus);
            this.player.totalDamageDealt += actualBonus;
            this.damageBreakdown.storm += actualBonus;
            if (!this.tryConsumeBossFirstControlImmune(e)) {
              e.stunned = true;
              e.aiState = 'recover';
              e.aiTimer = Math.max(e.aiTimer ?? 0, 2.2);
            }
            this.sound.playWardBreak();
            this.feedback('large', e.x, e.y, '#e6fbff');
            this.addShake(0.32, 8);
            this.spawnFloatingText(e.x, e.y - e.radius - 26, '⚡ 苍白雷戟破膜! 双神对撞!', '#e6fbff', 1.32);
            this.sayCat('喵!! 天上那位把母神的壳劈开啦!');
          } else {
            this.spawnFloatingText(e.x, e.y - e.radius - 20, `⚡ 盲主神雷 (${this.valgothStrikeCount}/2)`, '#d8f6ff', 1.15);
          }
        }
      }
    }
  }

  /** V1.3.2 星蚀 V 阶：Boss 免疫首次硬控统一入口（EMP 瘫痪 / 撞柱眩晕） */
  private tryConsumeBossFirstControlImmune(enemy: EnemyInstance): boolean {
    if (!enemy.isBoss || this.ascensionLevel < 5 || this.bossFirstControlImmuneUsed) return false;
    this.bossFirstControlImmuneUsed = true;
    this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 14, '🌑 免疫首控', '#ff6b81', 1.08);
    return true;
  }

  /** V1.3 烬火之誓：叠加余温，满 10 层触发烬火殉爆（II 阶附带清弹幕） */
  private addEmberHeat(amount: number, cx: number, cy: number): void {
    if (this.activeVowId !== 'ember' || amount <= 0) return;
    this.emberHeatStacks += amount;
    if (this.emberHeatStacks >= 10) {
      this.emberHeatStacks = 0;
      const blastR = this.vowTier >= 2 ? 120 : 95;
      const blastDmg = Math.max(18, Math.round(28 * this.getDamageMultiplier()));
      this.novas.push({
        x: cx,
        y: cy,
        maxRadius: blastR,
        timer: 0.34,
        maxTimer: 0.34,
        color: '#ff7a45'
      });
      this.spawnParticles(cx, cy, '#ff9f43', 14, 150);
      this.spawnFloatingText(cx, cy - 30, '🔥 烬火殉爆!', '#ff8a5b', 1.15);
      for (const e of [...this.enemies]) {
        if (e.hp > 0 && Math.hypot(e.x - cx, e.y - cy) <= blastR + e.radius) {
          this.damageEnemy(e, blastDmg, cx, cy, 120, false, false, false, 'fire');
        }
      }
      if (this.vowTier >= 2) {
        this.enemyProjectiles = this.enemyProjectiles.filter((ep) => Math.hypot(ep.x - cx, ep.y - cy) > blastR);
      }
    }
  }

  /** V1.3 荒雷之誓 II 阶：雷跃命中或格挡时返还 35% 技能冷却（每次放技限触发 1 次） */
  private tryStormCdRefund(): void {
    if (this.activeVowId !== 'storm' || this.vowTier < 2 || this.stormCdRefundUsed || this.heroSkillCd <= 0.2) return;
    this.stormCdRefundUsed = true;
    const refund = this.heroSkillCd * 0.35;
    this.heroSkillCd = Math.max(0.2, this.heroSkillCd - refund);
    this.player.skillCooldown = this.heroSkillCd;
    this.spawnFloatingText(this.player.x, this.player.y - 52, '⚡ 冷却返还 -35%', '#63d2ff', 1.0);
  }

  /** [PLACEHOLDER · 待试玩] 猫扑技能冷却（秒），假设：每间房可用 1 次左右 */
  private static readonly CAT_SKILL_COOLDOWN = 6;
  /** 禁械科技主动技「逆星脉冲」基础冷却（秒），受超频冷却芯缩减 */
  private static readonly TECH_SKILL_COOLDOWN = 8;
  private static readonly SKILL_BUFFER_WINDOW = 0.18;
  /** 执灯侍僧光环半径与减伤（25% 减伤避免低 DPS 房拖成僵局） */
  private static readonly ACOLYTE_AURA_RADIUS = 150;
  private static readonly ACOLYTE_WARD_MULT = 0.75;

  private groundPatterns = new Map<string, CanvasPattern>();
  private webglStage: PixiWebGLStage;
  private techSystem = new TechSystem();
  private eldritchSystem = new EldritchSystem();
  private isPlayerFiringNow = false;
  private railCharging = false;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法初始化 2D Canvas 上下文');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.webglStage = new PixiWebGLStage(canvas);
    preloadCatAtlases();
    preloadEntityAtlases();
    this.preloadV15EnemyAtlases();
    preloadCampV4Assets();
    preloadCryptV4Assets();
    preloadArtPass5Assets();
    preloadShopV4Assets();
    preloadSpecialRoomV4Assets();
    preloadV24Props();
    preloadDungeonPropsV4Assets();
    preloadAbyssV5Assets();
    setAbyssSpriteProvider(getAbyssV5Image);

    this.syncSoundSettings();
    this.handleResize();
    this.applyGraphicsQuality();
    this.bindInputs();
    this.initNewRun(HERO_CONFIGS[0], this.selectedCatVariant);
    this.enterLobby();
    // V1.9.3 首屏渲染完成后空闲静默预取第 2~9 层主题与中后期 Boss 图集分块
    this.scheduleLateAssetPrefetch();
  }

  private scheduleLateAssetPrefetch(): void {
    const run = () => this.prefetchLateAssetsNow();
    if (typeof window === 'undefined') return;
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(run, { timeout: 2000 });
    } else {
      window.setTimeout(run, 1200);
    }
  }

  private prefetchLateAssetsNow(): void {
    void ensureThemeV4Loaded();
    void ensureThemeWallsV4Loaded();
    void ensureLateEntityAtlasesLoaded();
  }

  private applyGraphicsQuality(): void {
    const mode = this.settings.graphicsQuality ?? 'auto';
    if (mode === 'auto') {
      const coarse =
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      this.webglStage.setQualityTier(coarse ? 'balanced' : 'high');
    } else {
      this.webglStage.setQualityTier(mode);
    }
  }

  private syncSoundSettings(): void {
    this.sound.setMuted(this.settings.muted);
    this.sound.setMusicMuted(Boolean(this.settings.musicMuted));
    this.sound.setVolume(this.settings.volume);
    this.sound.setBgmVolume(this.settings.musicVolume ?? 0.78);
    this.sound.setSfxVolume(this.settings.sfxVolume ?? 1.0);
  }

  public unlockAudio(): void {
    this.sound.unlockAudio();
  }

  public consumeMetaBackupRecovered(): boolean {
    return consumeMetaBackupRecovered();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch, version: 1 };
    saveSettings(this.settings);
    this.syncSoundSettings();
    this.applyGraphicsQuality();
    this.handleResize();
    this.updateWorldScale();
    return this.getSettings();
  }

  public resetSettings(): GameSettings {
    this.settings = getDefaultSettings();
    saveSettings(this.settings);
    this.syncSoundSettings();
    this.applyGraphicsQuality();
    this.handleResize();
    this.updateWorldScale();
    return this.getSettings();
  }

  public reloadSettingsAndMeta(): void {
    this.settings = loadSettings();
    this.metaSave = loadMetaSave();
    this.syncSoundSettings();
    this.applyGraphicsQuality();
    this.handleResize();
    this.updateWorldScale();
    this.emitHud();
  }

  public setSettingsPreview(active: boolean): void {
    this.settingsPreviewActive = active;
  }

  private vibrate(ms: number): void {
    if (!this.settings.haptics) return;
    try {
      navigator.vibrate?.(ms);
    } catch {
      // 忽略不支持震动的设备
    }
  }

  public startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.max(0, Math.min(rawDt, 0.05));

      // trauma 震屏、定向镜头冲击与微缩放按真实时间衰减，顿帧期间画面依旧有弹性张力
      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma - dt * 2.1);
        this.traumaTime += dt * 32;
      }
      if (Math.abs(this.camPunchX) > 0.05 || Math.abs(this.camPunchY) > 0.05) {
        const punchDecay = Math.exp(-22 * dt);
        this.camPunchX *= punchDecay;
        this.camPunchY *= punchDecay;
      } else {
        this.camPunchX = 0;
        this.camPunchY = 0;
      }
      if (this.hitZoom > 0.0004) { 
        this.hitZoom *= Math.exp(-18 * dt);
      } else {
        this.hitZoom = 0;
      }

      if (this.phase === 'lobby' && !this.lobbyModalOpen) {
        this.updateLobby(dt);
      } else if (this.phase === 'playing') {
        // 技能输入缓冲按真实时间衰减，顿帧期间按下的技能会立刻清零顿帧并无缝释放
        if (this.heroSkillBuffer > 0) this.heroSkillBuffer = Math.max(0, this.heroSkillBuffer - dt);
        if (this.catSkillBuffer > 0) this.catSkillBuffer = Math.max(0, this.catSkillBuffer - dt);
        if (this.techSkillBuffer > 0) this.techSkillBuffer = Math.max(0, this.techSkillBuffer - dt);
        this.consumeBufferedSkills();
        if (now >= this.hitStopUntilMs) {
          let simDt = dt;
          if (this.bossKillSlowmoTimer > 0) {
            this.bossKillSlowmoTimer = Math.max(0, this.bossKillSlowmoTimer - dt);
            simDt = dt * 0.35;
          }
          this.update(simDt);
        }
      }
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setLobbyModalOpen(open: boolean): void {
    this.lobbyModalOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseFiring = false;
      this.moveStick = null;
      this.aimStick = null;
    }
  }

  public enterLobby(): void {
    this.isBossRush = false;
    this.bossRushWave = 0;
    this.bossRushTotal = 9;
    this.bossRushPendingSpawn = false;
    this.bossRushCanExtend10 = false;
    this.valgothDefeated = false;
    this.valgothPendingSpawn = false;
    this.s9ChoiceAfterLevelUps = false;
    resetValgothArena(this.valgothArena, false);
    this.lobbyModalOpen = false;
    this.lobbyPortalCooldown = 0.8;
    this.currentLobbyPrompt = null;
    this.mouseFiring = false;
    this.projectiles = [];
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.floatingTexts = [];
    this.enemies = [];
    this.pickups = [];

    const hero = HERO_CONFIGS.find((h) => h.id === this.selectedHeroId) ?? HERO_CONFIGS[0];
    this.initLobbyAvatar(hero, this.selectedCatVariant);
    this.setPhase('lobby');
  }

  private createEmptyUpgrades(): Record<import('../types').UpgradeItemId, number> {
    const out = {} as Record<import('../types').UpgradeItemId, number>;
    for (const id of UPGRADE_ITEM_IDS) {
      out[id] = 0;
    }
    return out;
  }

  private unlockLorePage(pageId: string, notifyOutsideDungeon = false): void {
    if (!this.metaSave.discoveredPages) this.metaSave.discoveredPages = [];
    if (this.metaSave.discoveredPages.includes(pageId)) return;
    this.metaSave.discoveredPages.push(pageId);
    saveMetaData(this.metaSave);
    const page = LORE_PAGES.find((p) => p.id === pageId);
    if (page && (this.phase === 'playing' || notifyOutsideDungeon)) {
      this.callbacks.onChestOpened(`📜 拾获圣卷残页 ${page.numeral} · 《${page.title}》`);
    }
  }

  private getCatRelicCount(): number {
    const u = this.player.upgrades;
    let count = 0;
    if ((u.cat_bond ?? 0) > 0) count++;
    if ((u.cat_overdrive ?? 0) > 0) count++;
    if ((u.cat_eye ?? 0) > 0) count++;
    if ((u.cat_collar ?? 0) > 0) count++;
    return count;
  }

  private isCatResonanceActive(): boolean {
    return this.getCatRelicCount() >= 3;
  }

  private getCurseCount(): number {
    return UPGRADE_ITEM_IDS.filter(
      (id) => UPGRADE_ITEM_CONFIGS[id].category === 'curse' && (this.player.upgrades[id] ?? 0) > 0
    ).length;
  }

  // === 永久解锁（通关后解锁的新道具与无尽挑战规则）===
  private hasUnlock(id: string): boolean {
    return Boolean(this.metaSave.unlocks?.includes(id));
  }

  private grantUnlock(id: string, message: string): void {
    if (this.hasUnlock(id)) return;
    if (!this.metaSave.unlocks) this.metaSave.unlocks = [];
    this.metaSave.unlocks.push(id);
    saveMetaData(this.metaSave);
    this.callbacks.onChestOpened(message);
  }

  /** 带解锁条件的道具在解锁前不会进入三选一、宝箱与祭坛池（禁械科技采用蓝图解锁制） */
  private isItemUnlocked(id: UpgradeItemId): boolean {
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    if (cfg.category === 'tech') {
      return TEST_UNLOCK_ALL_TECH || (this.metaSave.techLevels?.[id] ?? 0) > 0;
    }
    if (id === 'echo_bell') {
      return this.hasUnlock('first_victory') || this.hasUnlock('act2_clear');
    }
    const need = cfg.unlockId;
    return !need || this.hasUnlock(need);
  }

  private getTechMetaMults() {
    // V1.3 观测之誓 II 阶：精英/Boss 掉落的本幕超频部件每层提供 +12% 禁械强度
    const overclock =
      this.activeVowId === 'observatory' && this.vowTier >= 2 ? 1 + this.obsOverclockStacks * 0.12 : 1;
    return {
      pylon: this.getTechMetaStrengthMult('tesla_pylon') * overclock,
      rail: this.getTechMetaStrengthMult('rail_capacitor') * overclock,
      gravity: this.getTechMetaStrengthMult('gravity_well') * overclock,
      emp: this.getTechMetaStrengthMult('emp_pulse') * overclock,
      drone: this.getTechMetaStrengthMult('drone_turret') * overclock
    };
  }

  private grantTechBlueprint(amount: number, sourceLabel: string): void {
    if (amount <= 0) return;
    this.metaSave.techBlueprints = (this.metaSave.techBlueprints ?? 0) + amount;
    saveMetaData(this.metaSave);
    this.unlockLorePage('page_9', true);
    this.sound.playSparkle();
    const msg = `📜 获得禁械蓝图 ×${amount}（${sourceLabel}）`;
    this.spawnFloatingText(this.player.x, this.player.y - 54, `📜 禁械蓝图 ×${amount}`, '#7cf6ff', 1.25);
    this.callbacks.onChestOpened(msg);
  }

  private resetRailCharge(): void {
    this.railCharging = false;
    this.techSystem.railCharge = 0;
  }

  private modifierActive(id: string): boolean {
    return this.stageModifier?.id === id;
  }

  // === 道具协同 ===
  private getActiveSynergies(): string[] {
    const u = this.player.upgrades;
    return SYNERGY_CONFIGS.filter((s) => s.requires.every((r) => (u[r.id] ?? 0) >= r.level)).map((s) => s.id);
  }

  private hasSynergy(id: string): boolean {
    return this.activeSynergyIds.includes(id);
  }

  /** 每次道具等级变化后调用：首次激活某条协同时播报（读档静默恢复时不刷屏），失去时同步移除 */
  private checkSynergies(silent = false): void {
    const active = this.getActiveSynergies();
    for (const id of active) {
      if (this.activeSynergyIds.includes(id)) continue;
      this.activeSynergyIds.push(id);
      if (silent) continue;
      const cfg = SYNERGY_CONFIGS.find((s) => s.id === id);
      if (!cfg) continue;
      this.sound.playLevelUp();
      this.sound.playSparkle();
      this.spawnParticles(this.player.x, this.player.y, '#ffe066', 20, 170);
      this.spawnFloatingText(this.player.x, this.player.y - 46, `✨ 协同觉醒：${cfg.name}`, '#ffe066', 1.25);
      this.callbacks.onChestOpened(`✨ 道具协同觉醒【${cfg.name}】：${cfg.desc}`);
      if (id === 'coil_grid' || id === 'singularity_rail' || id === 'ninth_eye_protocol') {
        this.unlockLorePage('page_12');
      }
    }
    this.activeSynergyIds = this.activeSynergyIds.filter((id) => active.includes(id));
  }

  /** 执灯侍僧 / 溺海颂灯僧光环：附近有存活且未被瘫痪的侍僧时，魔物受到的伤害降低 */
  private isEnemyWarded(enemy: EnemyInstance): boolean {
    if (this.techSystem.isAcolyteAuraSuppressed()) return false;
    for (const e of this.enemies) {
      if (e.hp <= 0 || (e.paralyzeTimer && e.paralyzeTimer > 0)) continue;
      if (e.configId === 'acolyte') {
        if (Math.hypot(e.x - enemy.x, e.y - enemy.y) <= GameEngine.ACOLYTE_AURA_RADIUS) return true;
      } else if (e.configId === 'drowned_acolyte') {
        if (this.isTideStage() && this.tidePhase === 'ebb') continue;
        const wardR = this.isTideStage() && this.tidePhase === 'high' ? 175 : GameEngine.ACOLYTE_AURA_RADIUS;
        if (Math.hypot(e.x - enemy.x, e.y - enemy.y) <= wardR) return true;
      }
    }
    return false;
  }

  // === 房间额外目标 ===
  private failRoomObjective(message: string): void {
    if (this.roomObjectiveFailed) return;
    this.roomObjectiveFailed = true;
    this.triggerAlert(message);
    this.sayCat('喵呜...可惜!');
    this.emitHud();
  }

  /** 当前战斗房目标在 HUD 上的进度文本 */
  private getRoomObjectiveHudText(): string | null {
    const room = this.getCurrentRoom();
    const obj = room.objective;
    if (!obj || room.type !== 'combat' || room.cleared) return null;
    const failed = this.roomObjectiveFailed;
    if (obj.kind === 'flawless') {
      return failed ? '🎯 无伤清理：❌ 已受伤' : '🎯 无伤清理 → 圣物宝箱';
    }
    if (obj.kind === 'timed') {
      const left = Math.max(0, Math.ceil((obj.timeLimit ?? 35) - this.roomTimer));
      return failed ? '🎯 限时清理：❌ 已超时' : `🎯 限时清理 ${left}s → 余烬与经验`;
    }
    const candleHp = this.roomCandle ? Math.ceil(this.roomCandle.hp) : 0;
    return failed ? '🎯 守护圣烛：❌ 已熄灭' : `🎯 守护圣烛 ${candleHp}/110 → 宝箱与余烬`;
  }

  // === 清房后统一结算的升级三选一 ===
  private tryOpenPendingLevelUps(): void {
    if (this.phase !== 'playing') return;
    if ((this.player.pendingLevelUps ?? 0) <= 0) return;
    // 房间里还有活着的魔物时先攒着，避免战斗节奏被弹窗打断
    if (this.enemies.some((e) => e.hp > 0)) return;

    this.player.pendingLevelUps = (this.player.pendingLevelUps ?? 0) - 1;
    this.sound.playLevelUp();
    const choices = this.generateUpgradeOptions();
    this.currentLevelChoices = choices;
    this.setPhase('levelup');
    this.callbacks.onLevelUpChoices(choices);
    this.saveCurrentRun();
  }

  /** 读取移动输入（键盘 WASD 或左手虚拟摇杆），返回未归一化方向 */
  private readMoveInput(): { x: number; y: number; scale: number } {
    let dx = 0;
    let dy = 0;
    let scale = 1;
    if (this.keys.has('w')) dy -= 1;
    if (this.keys.has('s')) dy += 1;
    if (this.keys.has('a')) dx -= 1;
    if (this.keys.has('d')) dx += 1;
    if (dx === 0 && dy === 0 && this.moveStick) {
      const pdx = this.moveStick.currX - this.moveStick.startX;
      const pdy = this.moveStick.currY - this.moveStick.startY;
      const dist = Math.hypot(pdx, pdy);
      if (dist > 6) {
        dx = pdx / dist;
        dy = pdy / dist;
        scale = Math.min(1, dist / 28);
      }
    }
    return { x: dx, y: dy, scale };
  }

  /** 消费 180ms 技能输入缓冲，实现移动/连射/顿帧间的无缝零卡顿衔接 */
  private consumeBufferedSkills(): void {
    if (this.phase !== 'playing') return;
    if (this.heroSkillBuffer > 0 && this.heroSkillCd <= 0) {
      this.heroSkillBuffer = 0;
      this.executeHeroSkill();
    }
    if (this.catSkillBuffer > 0 && this.catSkillCd <= 0) {
      this.catSkillBuffer = 0;
      this.executeCatPounce();
    }
    if (this.techSkillBuffer > 0 && this.techSkillCd <= 0 && TechSystem.hasAnyTechRelic(this.player.upgrades)) {
      this.techSkillBuffer = 0;
      this.executeTechSkill();
    }
  }

  /** 英雄专属主动技能：Shift / 鼠标右键 / HUD 技能按钮触发（带 180ms 输入缓冲与顿帧打断） */
  public triggerHeroSkill(): void {
    if (this.phase !== 'playing') return;
    if (this.heroSkillCd > 0) {
      this.heroSkillBuffer = GameEngine.SKILL_BUFFER_WINDOW;
      return;
    }
    this.heroSkillBuffer = 0;
    this.executeHeroSkill();
  }

  private executeHeroSkill(): void {
    if (this.phase !== 'playing' || this.heroSkillCd > 0) return;
    // 玩家主动放技立即打断微顿帧，避免感觉「按下去卡住没动」
    this.hitStopUntilMs = 0;
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const overclockLv = u.overclock_core ?? 0;
    const cdMult = Math.pow(0.7, overclockLv) * this.getVowSkillCdMult();
    this.heroSkillCd = Math.max(0.8, hero.skillCooldown * cdMult);
    this.player.skillCooldown = this.heroSkillCd;
    this.vibrate(18);
    if (this.gameMode === 'story') this.markFtueDone('dash');
    // V2.1 掠影鸦羽：主动技后铺设 1.2s 黑羽割裂流血区
    this.v21RelicRuntime.onActiveSkill(u, this.gildedRelicIds);
    // V2.0 折影斗篷：主动技留 2.5s 挡弹假身
    this.v2RelicRuntime.onDashOrSkill(
      u,
      this.player.x,
      this.player.y,
      hero.baseDamage * this.getDamageMultiplier(),
      this.getV2RelicCallbacks()
    );
    // V1.3/V1.4 荒雷之誓：释放主动技能后进入 2.5s「雷跃」；II 阶附带 1.2s 避雷护膜（6s CD）；III 阶额外留下 3s 高压雷弧路径
    if (this.activeVowId === 'storm') {
      this.stormLeapTimer = 2.5;
      this.stormCdRefundUsed = false;
      this.spawnFloatingText(this.player.x, this.player.y - 54, '⚡ 雷跃!', '#63d2ff', 1.1);
      if (this.vowTier >= 2 && this.stormWardCd <= 0) {
        this.stormWardTimer = 1.2;
        this.stormWardCd = 6.0;
        this.spawnFloatingText(this.player.x, this.player.y - 72, '🛡 避雷护膜', '#aeeeff', 0.95);
      }
      if (this.vowTier >= 3) {
        this.stormTrailTimer = 3.0;
        this.stormTrailTickTimer = 0.15;
      }
    }
    // V1.4 裂穹瞬影：释放技能在原地留 2.2s 苍白雷影嘲讽 260px 内小怪，0.6s 后向主角拉出贯通电弧（基础 80% 雷伤 +25%/级）
    const afterLv = u.storm_afterimage ?? 0;
    if (afterLv > 0) {
      const voltMult = 1 + (u.volt_capacitor ?? 0) * 0.22;
      const afterDmg = Math.max(
        18,
        Math.round(hero.baseDamage * this.getDamageMultiplier() * 0.8 * (1 + 0.25 * (afterLv - 1)) * voltMult)
      );
      this.stormAfterimages.push({
        x: this.player.x,
        y: this.player.y,
        timer: 2.2,
        maxTimer: 2.2,
        radius: 92,
        damage: afterDmg,
        arcFired: false,
        arcDelay: 0.6
      });
    }

    // 超频冷却芯代价：放技能消耗少量过热生命（最低保留 1 HP，绝不致死）
    if (overclockLv > 0 && this.player.hp > 1) {
      const heatCost = Math.min(this.player.hp - 1, overclockLv * 6);
      this.player.hp -= heatCost;
      this.spawnFloatingText(this.player.x, this.player.y - 48, `过热 -${heatCost}`, '#6ce8ff', 0.92);
    }

    // 禁械科技联动：断咒 EMP 脉冲 & 自动部署电弧信标
    if ((u.emp_pulse ?? 0) > 0) {
      this.techSystem.triggerEmp(
        this.player.x,
        this.player.y,
        u.emp_pulse,
        this.enemyProjectiles,
        this.enemies,
        (e, dmg) => this.damageEnemy(e, dmg, this.player.x, this.player.y, 180, false, false, false, 'tech'),
        this.getTechMetaStrengthMult('emp_pulse')
      );
      this.spawnFloatingText(this.player.x, this.player.y - 62, 'EMP 断咒!', '#7bf5ff', 1.0);
    }
    if ((u.tesla_pylon ?? 0) > 0) {
      this.techSystem.deployPylon(this.player.x, this.player.y + 8, u.tesla_pylon);
    }

    if (hero.id === 'knight') {
      this.heroGuardTimer = 1.2;
      this.guardExpandTimer = 0.28;
      this.guardBlockFlash = 0.14;
      this.novas.push({
        x: this.player.x,
        y: this.player.y,
        maxRadius: 68,
        timer: 0.26,
        maxTimer: 0.26,
        color: '#7bf5ff'
      });
      this.spawnParticles(
        this.player.x + Math.cos(this.player.aimAngle) * 26,
        this.player.y + Math.sin(this.player.aimAngle) * 26,
        '#c4f9ff',
        12,
        140
      );
      this.sound.playHit();
      this.addShake(0.08, 2.5);
      this.spawnFloatingText(this.player.x, this.player.y - 34, '守誓举盾!', '#7bf5ff', 1.2);
      return;
    }

    if (hero.id === 'ranger') {
      const mv = this.readMoveInput();
      let dirX = mv.x;
      let dirY = mv.y;
      if (dirX === 0 && dirY === 0) {
        dirX = Math.cos(this.player.aimAngle);
        dirY = Math.sin(this.player.aimAngle);
      }
      const len = Math.hypot(dirX, dirY) || 1;
      this.dashDirX = dirX / len;
      this.dashDirY = dirY / len;
      this.dashTimer = 0.18;
      this.dashTrailTimer = 0;
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.35);
      // 起点翠绿风爆环与首帧残影
      this.novas.push({
        x: this.player.x,
        y: this.player.y,
        maxRadius: 46,
        timer: 0.24,
        maxTimer: 0.24,
        color: '#44f5ad'
      });
      this.heroNovaFx.push({
        x: this.player.x,
        y: this.player.y,
        maxRadius: 48,
        timer: 0.26,
        maxTimer: 0.26,
        rot: Math.atan2(this.dashDirY, this.dashDirX),
        color: '#44f5ad'
      });
      this.dashGhosts.push({
        x: this.player.x,
        y: this.player.y,
        facing: this.player.facing,
        frame: Math.floor(this.player.animTimer) % 4,
        timer: 0.28,
        maxTimer: 0.28
      });
      this.spawnParticles(this.player.x, this.player.y, '#44f5ad', 16, 175);
      this.sound.playDash();
      this.spawnFloatingText(this.player.x, this.player.y - 34, '疾影翻滚!', '#44f5ad', 1.15);
      return;
    }

    // 秘法贤者：星泪新星（双层扩散波 + 旋转八芒星阵）
    const novaR = 150;
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= novaR + e.radius) {
        this.damageEnemy(e, 22 * Math.max(0.75, this.getDamageMultiplier()), this.player.x, this.player.y, 420);
      }
    }
    this.enemyProjectiles = this.enemyProjectiles.filter(
      (ep) => Math.hypot(ep.x - this.player.x, ep.y - this.player.y) > novaR
    );
    this.novas.push({
      x: this.player.x,
      y: this.player.y,
      maxRadius: novaR,
      timer: 0.42,
      maxTimer: 0.42,
      color: '#dc8cff'
    });
    this.novas.push({
      x: this.player.x,
      y: this.player.y,
      maxRadius: novaR * 0.62,
      timer: 0.24,
      maxTimer: 0.24,
      color: '#fff2ff'
    });
    this.heroNovaFx.push({
      x: this.player.x,
      y: this.player.y,
      maxRadius: novaR,
      timer: 0.46,
      maxTimer: 0.46,
      rot: this.player.aimAngle,
      color: '#dc8cff'
    });
    this.spawnParticles(this.player.x, this.player.y, '#e8b4ff', 18, 220);
    this.sound.playNova();
    this.addShake(0.16, 5);
    this.spawnFloatingText(this.player.x, this.player.y - 34, '星泪新星!', '#dc8cff', 1.2);
  }

  /** 猫扑技能：Space / HUD 技能按钮触发（带 180ms 输入缓冲与顿帧打断） */
  public triggerCatPounce(): void {
    if (this.phase !== 'playing') return;
    if (this.catSkillCd > 0) {
      this.catSkillBuffer = GameEngine.SKILL_BUFFER_WINDOW;
      return;
    }
    this.catSkillBuffer = 0;
    this.executeCatPounce();
  }

  // === R10 辅助方法：猫扑冷却、黑市限时 7 折、第 2 波增援与进层视觉记忆点 ===
  private getCatSkillMaxCd(): number {
    const u = this.player.upgrades;
    const blessMult = this.catBlessingStage === this.stage.stageNumber ? 0.8 : 1;
    const cdMult = Math.pow(0.7, u.overclock_core ?? 0) * this.getVowSkillCdMult() * blessMult;
    return Math.max(1.2, GameEngine.CAT_SKILL_COOLDOWN * cdMult);
  }

  private isShopDiscountActive(): boolean {
    return this.shopDiscountStage === this.stage.stageNumber && this.shopDiscountTimer > 0;
  }

  private getShopPrice(
    base: number,
    opts?: { allowTimedDiscount?: boolean; allowVowDiscount?: boolean }
  ): number {
    const allowTimed = opts?.allowTimedDiscount ?? true;
    const allowVow = opts?.allowVowDiscount ?? true;
    let p = allowTimed && this.isShopDiscountActive() ? Math.round(base * 0.7) : base;
    // V1.3 无誓之誓 I 阶：余烬坊常规商品（不含回收/锻打/黑市）享 85 折
    if (allowVow && this.activeVowId === 'none') {
      p = Math.max(1, Math.round(p * 0.85));
    }
    // V1.3 P2/V1.3.2 星蚀 IV 阶+：余烬坊全部购买项统一涨价 +20%
    if (this.ascensionLevel >= 4) {
      p = Math.max(1, Math.round(p * 1.2));
    }
    return p;
  }

  private resetWave2State(): void {
    this.pendingWave2Queue = [];
    this.roomWave1Total = 0;
    this.roomWave2HpMult = 1;
    this.roomWave2Spawned = false;
    this.wave2TelegraphTimer = 0;
    this.wave2TelegraphSpots = [];
  }

  private hasPendingWave2(): boolean {
    return this.pendingWave2Queue.length > 0 || this.wave2TelegraphTimer > 0;
  }

  private triggerStageMemory(stageNumber: number): void {
    if (this.gameMode === 'random') return; // 随机轮回零剧情打断
    if (stageNumber === 4) {
      this.stageMemoryKind = 'rift_stars';
      this.stageMemoryTimer = 3.2;
      this.triggerAlert(`🌌 ${this.stage.stageName} —「群星不再悬挂于苍穹——它们正在你脚下苏醒。」`);
    } else if (stageNumber === 7) {
      this.stageMemoryKind = 'belfry_blackout';
      this.stageMemoryTimer = 3.2;
      this.triggerAlert(`⚙ ${this.stage.stageName} —「穹顶下所有蜡烛同时熄灭了三秒——钟表倒转了一格。」`);
    }
  }

  private getWave2AlertText(stageNum: number): string {
    if (stageNum === 2) return '❄ 冰雾裂隙 · 寒霜增援逼近！';
    if (stageNum === 3) return '🩸 暗绯祭印 · 魔殿增援现身！';
    if (stageNum === 4) return '✦ 星轨折跃 · 裂隙增援降临！';
    if (stageNum === 5) return '🌊 潮势涌动 · 增援随浪逼近！';
    if (stageNum === 6) return '🕸 茧壁颤动 · 墙边破茧增援！';
    if (stageNum === 7) return '🔭 观测校准 · 光束掩护增援！';
    if (stageNum === 8) return '🔔 钟声余震 · 增援现身！';
    if (stageNum >= 9) return '👁 梦魇折影 · 残影显形！';
    return '⚔ 增援来袭（第 2/2 波）';
  }

  private updateWave2Reinforcements(dt: number): void {
    const room = this.getCurrentRoom();
    if (room.cleared || room.type !== 'combat') return;
    const stg = this.stage.stageNumber;

    if (this.wave2TelegraphTimer > 0) {
      this.wave2TelegraphTimer = Math.max(0, this.wave2TelegraphTimer - dt);
      if (this.wave2TelegraphTimer === 0 && this.wave2TelegraphSpots.length > 0) {
        const spawnRng = this.forkRng(
          `encounter_w2_spawn:${stg}:${room.key}:${++this.rngCounters.combat}`
        );
        const spots = this.wave2TelegraphSpots;
        this.wave2TelegraphSpots = [];
        const spawnedList: EnemyInstance[] = [];
        for (const spot of spots) {
          const spawned = this.spawnRoomEnemyAt(spot.id, spot.x, spot.y, this.roomWave2HpMult, false, room, spawnRng);
          spawnedList.push(spawned);
          if (stg === 2) {
            this.spawnParticles(spot.x, spot.y, '#a6f6ff', 7, 105);
            this.novas.push({ x: spot.x, y: spot.y, maxRadius: 56, timer: 0.3, maxTimer: 0.3, color: '#a6f6ff' });
          } else if (stg === 3) {
            this.spawnParticles(spot.x, spot.y, '#c92a42', 8, 115);
          } else if (stg === 4) {
            this.spawnParticles(spot.x, spot.y, '#ffe066', 5, 120);
            this.spawnParticles(spot.x, spot.y, '#d6b8ff', 5, 110);
          } else if (stg === 5) {
            this.spawnParticles(spot.x, spot.y, '#4dd0e1', 7, 110);
          } else if (stg === 6) {
            this.spawnParticles(spot.x, spot.y, '#f6c46d', 7, 95);
            if (Math.hypot(spot.x - this.player.x, spot.y - this.player.y) > 42) {
              this.silkZones.push({ x: spot.x, y: spot.y, radius: 26, timer: 1.9, maxTimer: 1.9 });
            }
          } else if (stg === 7) {
            this.spawnParticles(spot.x, spot.y, '#ffd166', 6, 110);
          } else if (stg === 8) {
            this.spawnParticles(spot.x, spot.y, '#ffd166', 7, 115);
          } else if (stg >= 9) {
            spawned.spawnFadeTimer = 0.6;
            this.spawnParticles(spot.x, spot.y, '#c77dff', 5, 105);
            this.spawnParticles(spot.x, spot.y, '#ffe066', 4, 95);
          } else {
            this.spawnParticles(spot.x, spot.y, '#ff9f43', 6, 110);
          }
        }
        // 分层专属落地整体演出
        if (stg === 3) {
          this.addShake(0.08, 2.2);
        } else if (stg === 5) {
          if (this.tidePhase !== 'high') {
            this.tidePhase = 'rising';
            this.tideTimer = Math.min(this.tideTimer > 0 ? this.tideTimer : 1.5, 1.5);
          }
          const lead = spots[0];
          if (lead) {
            this.tideWaves.push({
              x: lead.x,
              y: lead.y,
              radius: 18,
              maxRadius: 155,
              timer: 1.0,
              maxTimer: 1.0,
              hitPlayer: false
            });
          }
        } else if (stg === 7) {
          const beamCount = Math.min(2, spots.length);
          for (let i = 0; i < beamCount; i++) {
            const sp = spots[i];
            const eDmg = spawnedList[i]?.damage ?? 16;
            const aimAng = Math.atan2(this.player.y - sp.y, this.player.x - sp.x);
            const endPt = this.castPrismRay(sp.x, sp.y, aimAng, 780, room);
            this.prismBeams.push({
              x1: sp.x,
              y1: sp.y,
              x2: endPt.x,
              y2: endPt.y,
              timer: 0.24,
              maxTimer: 0.24,
              damage: Math.max(6, Math.round(eDmg * 0.65)),
              hitPlayer: false
            });
          }
        } else if (stg === 8) {
          this.novas.push({ x: 0, y: 0, maxRadius: 210, timer: 0.45, maxTimer: 0.45, color: '#ffd166' });
          this.addShake(0.12, 3.2);
          this.triggerAlert('🔔 钟声震荡 · 增援现身！');
        }
        this.sound.playPortal();
      }
      return;
    }

    if (this.roomWave2Spawned || this.pendingWave2Queue.length === 0) return;
    const threshold = Math.max(1, Math.floor(this.roomWave1Total * 0.3));
    if (this.enemies.length <= threshold) {
      this.roomWave2Spawned = true;
      const posRng = this.forkRng(`encounter_w2_pos:${stg}:${room.key}`);
      const queue = this.pendingWave2Queue;
      this.pendingWave2Queue = [];
      this.wave2TelegraphSpots = queue.map((entry) => {
        const radius = ENEMY_CONFIGS[entry.id].radius;
        const pos = this.findSpawnPosition(entry.placement, room, radius, posRng);
        return { id: entry.id, x: pos.x, y: pos.y, radius };
      });
      this.wave2TelegraphTimer = 0.9;
      this.triggerAlert(this.getWave2AlertText(stg));
    }
  }

  /** R11/V1.3 第一/二幕间「坚守升阶（I→II→III阶） / 温和代价重立誓约」 */
  public reforgeVowAtActClear(newVowId: VowId): void {
    if ((this.phase !== 'act1_clear' && this.phase !== 'act2_clear') || !(newVowId in VOW_CONFIGS)) return;
    if (this.actVowReforgedStage === this.stage.stageNumber) return;
    this.actVowReforgedStage = this.stage.stageNumber;
    const targetCfg = VOW_CONFIGS[newVowId];
    if (newVowId === this.activeVowId) {
      const nextTier = Math.min(3, this.vowTier + 1) as 1 | 2 | 3;
      this.vowTier = nextTier;
      const tierLabel = nextTier === 2 ? 'II 阶' : 'III 阶';
      const tierDesc = nextTier === 2 ? targetCfg.tier2Desc : targetCfg.tier3Desc;
      this.sound.playLevelUp();
      this.callbacks.onChestOpened(
        `✨ 坚守【${targetCfg.name}】晋升至 ${tierLabel}！${tierDesc ? `新法则：${tierDesc}` : ''}`
      );
    } else {
      const hpCost = Math.max(1, Math.round(this.player.hp * 0.1));
      const actualLoss = Math.min(Math.max(0, this.player.hp - 1), hpCost);
      this.player.hp = Math.max(1, this.player.hp - actualLoss);
      this.shiftAlignmentAndNotify(8);
      this.activeVowId = newVowId;
      this.vowTier = 1;
      // 切换誓约时重置前一个誓约的临时战斗层数
      this.emberHeatStacks = 0;
      this.emberTempShield = 0;
      this.stormLeapTimer = 0;
      this.stormStandTimer = 0;
      this.stormLeashSanTimer = 0;
      this.stormCdRefundUsed = false;
      this.stormTrailTimer = 0;
      this.stormTrailTickTimer = 0;
      this.obsOverclockStacks = 0;
      if (newVowId === 'observatory' && (this.player.upgrades.drone_turret ?? 0) === 0) {
        this.player.upgrades.drone_turret = 1;
      }
      this.sound.playChest();
      this.callbacks.onChestOpened(`改立【${targetCfg.name} I 阶】（生命 -${actualLoss} / 归位 +8%）`);
    }
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R11 汇总本局构筑标签（誓约 / 主投入前 2 流派 / 前 2 协同 / 被禁流派 / 观测站抉择） */
  private computeBuildTags(): Array<{ label: string; color: string; kind: 'vow' | 'arch' | 'synergy' | 'ban' | 'obs' }> {
    const tags: Array<{ label: string; color: string; kind: 'vow' | 'arch' | 'synergy' | 'ban' | 'obs' }> = [];
    const vowCfg = VOW_CONFIGS[this.activeVowId];
    if (vowCfg) {
      const tierRoman = this.vowTier === 3 ? 'III' : this.vowTier === 2 ? 'II' : 'I';
      tags.push({ label: `${vowCfg.icon} ${vowCfg.name} ${tierRoman}阶`, color: vowCfg.color, kind: 'vow' });
    }
    const archTotals = new Map<ItemArchetype, number>();
    for (const id of UPGRADE_ITEM_IDS) {
      const lv = this.player.upgrades[id] ?? 0;
      if (lv <= 0) continue;
      const arch = UPGRADE_ITEM_CONFIGS[id].archetype;
      archTotals.set(arch, (archTotals.get(arch) ?? 0) + lv);
    }
    const topArchs = Array.from(archTotals.entries())
      .filter(([, lv]) => lv > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2);
    for (const [arch, lv] of topArchs) {
      const meta = ARCHETYPE_META[arch];
      tags.push({ label: `${meta.name}×${lv}`, color: meta.color, kind: 'arch' });
    }
    const activeSyns = SYNERGY_CONFIGS.filter((s) => this.activeSynergyIds.includes(s.id)).slice(0, 2);
    for (const syn of activeSyns) {
      tags.push({ label: `协同:${syn.name}`, color: '#ffe066', kind: 'synergy' });
    }
    if (this.bannedArchetype) {
      tags.push({ label: `禁·${ARCHETYPE_META[this.bannedArchetype].name}`, color: '#ff8fa3', kind: 'ban' });
    }
    if (this.observatorySpared !== null) {
      tags.push({
        label: this.observatorySpared ? '保留观测站' : '拆解观测站',
        color: this.observatorySpared ? '#7bf5ff' : '#ff9f43',
        kind: 'obs'
      });
    }
    return tags;
  }

  private executeCatPounce(): void {
    if (this.phase !== 'playing' || this.catSkillCd > 0) return;
    this.hitStopUntilMs = 0;
    this.catSkillCd = this.getCatSkillMaxCd();
    this.player.catSkillCooldown = this.catSkillCd;
    this.vibrate(16);
    // V2.0 折影斗篷：猫扑同样留 2.5s 挡弹假身
    this.v2RelicRuntime.onDashOrSkill(
      this.player.upgrades,
      this.player.x,
      this.player.y,
      this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
      this.getV2RelicCallbacks()
    );

    const room = this.getCurrentRoom();
    const jumpDist = 170;
    const tx = Math.max(-room.width / 2 + 30, Math.min(room.width / 2 - 30, this.player.x + Math.cos(this.player.aimAngle) * jumpDist));
    const ty = Math.max(-room.height / 2 + 30, Math.min(room.height / 2 - 30, this.player.y + Math.sin(this.player.aimAngle) * jumpDist));
    const fromX = this.cat.x;
    const fromY = this.cat.y;
    this.cat.x = tx;
    this.cat.y = ty;
    this.cat.facing = Math.cos(this.player.aimAngle) >= 0 ? 1 : -1;
    this.cat.pounceTimer = 0.35;

    const blastR = 95;
    const damage = (30 + 12 * this.player.upgrades.cat_bond) * Math.max(0.75, this.getDamageMultiplier());
    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - tx, e.y - ty) <= blastR + e.radius) {
        this.damageEnemy(e, damage, tx, ty, 320, false, false, false, 'cat');
        // 非 Boss 被震得短暂僵直
        if (e.hp > 0 && !e.isBoss) {
          e.aiState = 'recover';
          e.aiTimer = Math.max(e.aiTimer ?? 0, 0.8);
        }
      }
    }
    const beforeProjCount = this.enemyProjectiles.length;
    this.enemyProjectiles = this.enemyProjectiles.filter((ep) => Math.hypot(ep.x - tx, ep.y - ty) > blastR);
    const clearedProjCount = beforeProjCount - this.enemyProjectiles.length;
    this.novas.push({ x: fromX, y: fromY, maxRadius: 30, timer: 0.2, maxTimer: 0.2, color: '#ffe066' });
    this.novas.push({ x: tx, y: ty, maxRadius: blastR, timer: 0.34, maxTimer: 0.34, color: '#ffe066' });
    this.catPawPrints.push({ x: tx, y: ty, radius: blastR, timer: 0.72, maxTimer: 0.72 });
    this.spawnParticles(tx, ty, '#ffe066', 16, 180);
    this.sound.playCatPounce();
    this.addShake(0.14, 4);
    this.spawnFloatingText(tx, ty - 30, '猫爪扑击!', '#ffe066', 1.2);
    if (clearedProjCount > 0) {
      if (this.gameMode === 'story') this.markFtueDone('pounce');
      this.spawnFloatingText(tx, ty - 54, `清弹 ×${clearedProjCount}!`, '#ffd84d', 1.32);
    }
    // V2.1 猫抓护符 & 协同「猫皇黑客」：猫扑清弹叠加炸毛散弹层数
    this.v21RelicRuntime.onCatPounceCleared(
      this.player.upgrades,
      clearedProjCount,
      this.v2RelicRuntime.isSlowFieldActive(this.player.upgrades.magnet_watch ?? 0),
      this.hasSynergy('cat_hacker'),
      tx,
      ty,
      this.getV21Callbacks()
    );
    this.sayCat(clearedProjCount > 0 ? `喵呜!! 拍飞了${clearedProjCount}发弹幕!` : '喵呜!! 看我的猫爪!');
    // V1.5 协同「炸毛电扑」主触发已对齐至裂穹雷影 0.6s 贯通电弧（combatEffects.ts），手动猫扑若场上存在活跃雷影则顺势附带 2 层感电
    if (this.hasSynergy('cat_thunder_pounce') && this.stormAfterimages.length > 0) {
      for (const e of [...this.enemies]) {
        if (e.hp > 0 && Math.hypot(e.x - tx, e.y - ty) <= blastR + e.radius) {
          this.applyShockStack(e, 2, damage);
        }
      }
    }
    if ((this.player.upgrades.emp_pulse ?? 0) > 0) {
      this.techSystem.triggerEmp(
        tx,
        ty,
        this.player.upgrades.emp_pulse,
        this.enemyProjectiles,
        this.enemies,
        (e, dmg) => this.damageEnemy(e, dmg, tx, ty, 160, false, false, false, 'tech'),
        this.getTechMetaStrengthMult('emp_pulse')
      );
    }
    if ((this.player.upgrades.drone_turret ?? 0) > 0 && this.hasSynergy('ninth_eye_protocol')) {
      this.techSystem.fireDroneSalvoAtTarget(
        this.player.x,
        this.player.y,
        this.player.upgrades.drone_turret,
        this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
        this.enemies,
        (e, dmg) => this.damageEnemy(e, dmg, this.player.x, this.player.y, 90, false, false, false, 'tech'),
        this.getTechMetaStrengthMult('drone_turret')
      );
      this.spawnFloatingText(this.player.x, this.player.y - 52, '第九目齐射!', '#7bf5ff', 1.05);
    }
    this.emitHud();
  }

  /** 禁械科技主动技能「逆星脉冲」：Q 键 / 独立黄铜钴蓝按钮触发（拥有任意科技遗物即解锁） */
  public triggerTechSkill(): void {
    if (this.phase !== 'playing' || !TechSystem.hasAnyTechRelic(this.player.upgrades)) return;
    if (this.techSkillCd > 0) {
      this.techSkillBuffer = GameEngine.SKILL_BUFFER_WINDOW;
      return;
    }
    this.techSkillBuffer = 0;
    this.executeTechSkill();
  }

  private executeTechSkill(): void {
    if (this.phase !== 'playing' || this.techSkillCd > 0) return;
    const u = this.player.upgrades;
    if (!TechSystem.hasAnyTechRelic(u)) return;
    this.hitStopUntilMs = 0;
    const overclockLv = u.overclock_core ?? 0;
    const cdMult = Math.pow(0.7, overclockLv) * this.getVowSkillCdMult();
    this.techSkillCd = Math.max(2.5, GameEngine.TECH_SKILL_COOLDOWN * cdMult);
    this.vibrate(20);

    const room = this.getCurrentRoom();
    const hw = Math.max(80, room.width / 2 - 44);
    const hh = Math.max(80, room.height / 2 - 44);
    const triggered = this.techSystem.triggerActiveTechPulse(
      this.player.x,
      this.player.y,
      this.player.aimAngle,
      this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
      {
        pylon: u.tesla_pylon ?? 0,
        rail: u.rail_capacitor ?? 0,
        gravity: u.gravity_well ?? 0,
        emp: u.emp_pulse ?? 0,
        drone: u.drone_turret ?? 0,
        overclock: overclockLv
      },
      this.enemies,
      this.enemyProjectiles,
      (x, y) => ({
        x: Math.max(-hw, Math.min(hw, x)),
        y: Math.max(-hh, Math.min(hh, y))
      }),
      (e, dmg) => this.damageEnemy(e, dmg, this.player.x, this.player.y, 190, false, false, false, 'tech'),
      this.getTechMetaMults()
    );
    // 科技反制克苏鲁主线：禁械脉冲推进附近禁封星碑镇压并小幅回退群星归位度
    const obRes = this.eldritchSystem.techPulseSuppressObelisk(this.player.x, this.player.y);
    if (obRes === 'cleansed') {
      this.handleObeliskCleansed(this.eldritchSystem.obelisk?.x ?? this.player.x, this.eldritchSystem.obelisk?.y ?? this.player.y);
    } else if (obRes === 'boosted') {
      this.spawnFloatingText(this.player.x, this.player.y - 66, '禁械锁碑 +55%!', '#8ef8ff', 0.96);
    }
    if (this.eldritchSystem.alignment > 0) {
      this.shiftAlignmentAndNotify(-4);
    }
    // V1.2 禁械脉冲逆星反噬：每次释放消耗 5 点心智（澄明定心期间免疫）
    this.shiftSanity(-5, { quiet: true });
    this.sound.playNova();
    this.addShake(0.14, 3.8);
    this.spawnParticles(this.player.x, this.player.y, '#7bf5ff', 16, 175);
    const label = triggered.length > 0 ? `禁械脉冲 · ${triggered[0]}!` : '逆星脉冲!';
    this.spawnFloatingText(this.player.x, this.player.y - 46, label, '#7bf5ff', 1.15);
    this.emitHud();
  }

  // === V1.2 心智系统（0~100）与炙星鱼干喂猫净化 ===
  private getSanityValue(): number {
    return Math.max(0, Math.min(100, Math.round(this.player?.sanity ?? 100)));
  }

  private getSanityTier(val = this.getSanityValue()): SanityTier {
    if (val >= 70) return 'lucid';
    if (val >= 35) return 'uneasy';
    if (val >= 1) return 'frayed';
    return 'shattered';
  }

  private shiftSanity(delta: number, opts?: { ignoreCalm?: boolean; quiet?: boolean }): number {
    if (!this.player || delta === 0) return 0;
    if (delta < 0 && !opts?.ignoreCalm && (this.player.calmTimer ?? 0) > 0) {
      if (!opts?.quiet) {
        this.spawnFloatingText(this.player.x, this.player.y - 42, '澄明护心', '#ffe49e', 0.9);
      }
      return 0;
    }
    // V1.3 支持小数心智侵蚀（如 -0.6 / -1.2 / -1.3），通过小数累计池防四舍五入失真
    let intDelta = 0;
    if (delta < 0 && !Number.isInteger(delta)) {
      this.sanityDrainAccum += -delta;
      const whole = Math.floor(this.sanityDrainAccum);
      if (whole <= 0) return 0;
      this.sanityDrainAccum -= whole;
      intDelta = -whole;
    } else {
      intDelta = Math.round(delta);
      if (delta > 0) this.sanityDrainAccum = 0;
    }
    const prev = this.getSanityValue();
    const prevTier = this.getSanityTier(prev);
    const next = Math.max(0, Math.min(100, prev + intDelta));
    this.player.sanity = next;
    if (next > 0) this.shatteredPulseTimer = 0;
    if (this.phase === 'playing' && next < 60 && !this.ftueFlags.sanityTip) {
      this.ftueFlags.sanityTip = true;
      saveFtueFlags(this.ftueFlags);
      this.callbacks.onChestOpened(
        this.isTouchOrCompactViewport()
          ? '心智偏低：点右下角鱼干可喂猫稳神'
          : '心智偏低：按 C 或点击右下角鱼干可喂猫稳神'
      );
    }
    const nextTier = this.getSanityTier(next);
    if (!opts?.quiet && nextTier !== prevTier) {
      if (nextTier === 'uneasy' && prevTier === 'lucid') {
        this.triggerAlert('👁 心智动摇：全伤害 +12%，但敌方弹速 +10%！');
      } else if (nextTier === 'frayed' && (prevTier === 'lucid' || prevTier === 'uneasy')) {
        this.triggerAlert(
          this.isTouchOrCompactViewport()
            ? '⚠ 心智溃散：全伤害 +25% / 承伤 +25%！点鱼干喂猫净化'
            : '⚠ 心智溃散：全伤害 +25% / 承伤 +25%！按 C 喂猫吃鱼干净化'
        );
        // V2.0 心智首次跌破 35% 唤醒 1 条随机活体古神纠缠
        const awakened = this.hauntSystem.addRandomHaunt(() => this.v2Rng.next());
        if (awakened) {
          this.triggerAlert(`⛓ 理智裂隙招来古神纠缠【${HAUNT_DEFS[awakened].name}】：${HAUNT_DEFS[awakened].shortRule}`);
          this.sayCat('喵呜!! 有东西跟着我们进影子里了!');
        }
      } else if (nextTier === 'shattered') {
        this.triggerAlert('☠ 心智蚀心：低语持续侵蚀生命！快喂小猫吃炙星鱼干');
      }
    }
    return next - prev;
  }

  private grantDriedFish(amount: number, sourceLabel: string): void {
    if (amount <= 0) return;
    this.player.driedFish = (this.player.driedFish ?? 0) + amount;
    this.spawnFloatingText(this.player.x, this.player.y - 44, `🐟 +${amount} 炙星鱼干`, '#ffd166', 1.15);
    this.callbacks.onChestOpened(`${sourceLabel}：获得 🐟 ${amount} 份炙星鱼干（按 C 喂猫净化心智）！`);
  }

  public triggerFeedCatFish(): boolean {
    if (this.phase !== 'playing') return false;
    const fishCount = this.player.driedFish ?? 0;
    if (fishCount <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 34, '没有炙星鱼干了喵', '#aab8d4', 1.0);
      this.sayCat('喵呜…鱼干已经吃光啦!');
      return false;
    }
    if (this.gameMode === 'story') this.markFtueDone('sanity');
    const curSan = this.getSanityValue();
    if (curSan >= 100 && (this.player.calmTimer ?? 0) > 0.25) {
      // V2.0 高心智喂猫可消耗 1 份炙星鱼干压制本房全部古神纠缠
      if (this.hauntSystem.suppressForCurrentRoom()) {
        this.player.driedFish = fishCount - 1;
        this.sound.playSparkle();
        this.spawnParticles(this.player.x, this.player.y, '#ffd166', 16, 150);
        this.spawnFloatingText(this.player.x, this.player.y - 42, '🐟 鱼干压制 · 本房纠缠退散!', '#ffe066', 1.18);
        this.sayCat('呼噜呼噜~这间房里的坏东西不敢靠近啦!');
        this.triggerAlert('🐟 已消耗 1 份炙星鱼干，本房间古神纠缠已被暂时压制！');
        this.emitHud();
        return true;
      }
      this.spawnFloatingText(this.player.x, this.player.y - 34, '心智已满，先省着鱼干', '#7bf5ff', 1.0);
      this.sayCat('喵~现在很清醒，鱼干留着吧!');
      return false;
    }
    this.player.driedFish = fishCount - 1;
    const gained = this.shiftSanity(45, { ignoreCalm: true, quiet: true });
    // V2.0 若心智原本已较高（>=80%），喂鱼干同步压制本房古神纠缠
    const suppressed = curSan >= 80 ? this.hauntSystem.suppressForCurrentRoom() : false;
    this.shatteredPulseTimer = 0;
    this.player.calmTimer = Math.max(this.player.calmTimer ?? 0, 3.0);
    if (suppressed) {
      this.triggerAlert('🐟 高心智喂猫顺带压制了本房古神纠缠！');
    }
    // 小猫跃到主角身侧蹭脸 + 金色肉球与暖橙光晕
    this.cat.x = this.player.x + (this.player.facing >= 0 ? 15 : -15);
    this.cat.y = this.player.y + 4;
    this.cat.pounceTimer = 0.28;
    this.novas.push({
      x: this.player.x,
      y: this.player.y,
      maxRadius: 72,
      timer: 0.36,
      maxTimer: 0.36,
      color: '#ffd166'
    });
    this.spawnParticles(this.player.x, this.player.y, '#ffd166', 14, 150);
    this.spawnParticles(this.cat.x, this.cat.y, '#ff9f43', 10, 120);
    this.catPawPrints.push({
      x: this.cat.x,
      y: this.cat.y,
      radius: 22,
      timer: 0.7,
      maxTimer: 0.7
    });
    this.sound.playChest();
    const barks = ['喵！别听它的，吃口暖的！', '呼噜呼噜…我拉住你啦！', '炙星鱼干真香，清醒点喵！'];
    const barkRng = this.forkRng(`cat:fish:${this.stage.stageNumber}:${++this.rngCounters.event}`);
    this.sayCat(barks[Math.floor(barkRng.next() * barks.length)]);
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 42,
      gained > 0 ? `🐟 澄明定心 · 心智 +${gained}` : '🐟 澄明定心 · 3s护心',
      '#ffe066',
      1.18
    );
    this.emitHud();
    return true;
  }

  /** V5.0 调整「群星归位」降临度，跨阶位时弹出克苏鲁主线叙事横幅 */
  private shiftAlignmentAndNotify(delta: number, quiet = false): void {
    // V1.3 P2 星蚀 IV 阶+：正向归位增速 +40%
    const adjDelta = delta > 0 && this.ascensionLevel >= 4 ? Math.round(delta * 1.4) : delta;
    const crossed = this.eldritchSystem.shiftAlignment(adjDelta);
    if (crossed && !quiet) {
      this.sound.playLevelUp();
      this.addShake(0.22, 5.2);
      this.triggerAlert(`${crossed.bannerTitle} ${crossed.bannerQuote}`);
      this.sayCat(crossed.tier >= 2 ? '喵呜! 天顶的眼睛睁开了!' : '喵...风里好冷');
    }
  }

  private handleObeliskCleansed(ox: number, oy: number): void {
    this.sound.playLevelUp();
    this.sound.playSparkle();
    this.shiftAlignmentAndNotify(-15, true);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 16);
    this.spawnPickup('gold', ox - 20, oy + 18, 6);
    this.spawnPickup('xp_large', ox + 20, oy + 18, 22);
    this.novas.push({ x: ox, y: oy, maxRadius: 210, timer: 0.45, maxTimer: 0.45, color: '#7bf5ff' });
    this.spawnParticles(ox, oy, '#7bf5ff', 22, 180);
    this.spawnFloatingText(ox, oy - 36, '星碑镇压! 归位-15% · HP+16', '#8ef8ff', 1.15);
    this.triggerAlert('✦ 成功镇压禁封星碑！群星归位度 -15%，恢复 16 生命');
    const bpRng = this.forkRng(`loot:blueprint:obelisk_cleanse:${this.stage.stageNumber}:${this.getCurrentRoom().key}`);
    if (bpRng.next() < 0.5) {
      this.grantTechBlueprint(1, '镇压禁封星碑');
    }
    // V1.3 观测之誓：每次镇压星碑获得 1 次免费遗物重随
    if (this.activeVowId === 'observatory') {
      this.obsFreeRerolls += 1;
      this.spawnFloatingText(this.player.x, this.player.y - 52, '⚙ 免费遗物重随 +1', '#7cf6ff', 1.1);
    }
    this.emitHud();
  }

  private handleObeliskShattered(ox: number, oy: number): void {
    this.sound.playNova();
    this.addShake(0.24, 6.5);
    this.shiftAlignmentAndNotify(18);
    this.novas.push({ x: ox, y: oy, maxRadius: 175, timer: 0.42, maxTimer: 0.42, color: '#ff5982' });
    this.spawnParticles(ox, oy, '#ff5982', 26, 200);
    this.spawnFloatingText(ox, oy - 36, '逆星暴走! 裂隙精英现身!', '#ff6e8a', 1.2);
    this.triggerAlert('⚠ 星碑碎裂！降临度 +18%，高赏金裂隙精英已被唤醒！');
    const pool: EnemyId[] = this.stage.stageNumber >= 2 ? ['knight', 'skeleton', 'acolyte'] : ['skeleton', 'bat', 'slime'];
    const curRoom = this.getCurrentRoom();
    const obRng = this.forkRng(`event:obelisk:${this.stage.stageNumber}:${curRoom.key}`);
    const pick = pool[Math.floor(obRng.next() * pool.length)];
    const encounter = getStageEncounterConfig(this.stage.stageNumber);
    this.spawnRoomEnemyAt(pick, ox, oy, encounter.hpMultiplier, true, curRoom, obRng);
    const bpRng = this.forkRng(`loot:blueprint:obelisk_shatter:${this.stage.stageNumber}:${curRoom.key}`);
    if (bpRng.next() < 0.5) {
      this.grantTechBlueprint(1, '击碎禁封星碑');
    }
    this.emitHud();
  }

  private applyItemUpgradeEffects(itemId: import('../types').UpgradeItemId): void {
    // V2.0 记录最近新获机制道具供「哑剧面具」进入新战斗房免费复刻
    this.v2RelicRuntime.recordRelicPicked(itemId);
    // 自动将已邂逅的圣物/诅咒记入永久图鉴
    if (!this.metaSave.discoveredItems) this.metaSave.discoveredItems = [];
    if (!this.metaSave.discoveredItems.includes(itemId)) {
      this.metaSave.discoveredItems.push(itemId);
      saveMetaData(this.metaSave);
    }

    // 邂逅任意新猫裔圣物或累计邂逅 5 件圣物时解锁「残页 V · 丢失的第九枚铃」
    if (
      itemId === 'cat_eye' ||
      itemId === 'cat_collar' ||
      itemId === 'cat_overdrive' ||
      this.metaSave.discoveredItems.length >= 5
    ) {
      this.unlockLorePage('page_5');
    }

    if (itemId === 'vitality') {
      this.player.maxHp += 22;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 22);
    } else if (itemId === 'iron_bastion') {
      // V1.4 重做：移除移速惩罚，改为进房与脱战再生 12×Lv 铁壁护壳 + 破壳震退
      const lv = this.player.upgrades.iron_bastion ?? 1;
      this.ironBastionShield = lv * 12;
      this.ironBastionCd = 0;
      this.spawnFloatingText(this.player.x, this.player.y - 34, `🛡 铁壁护壳 ${this.ironBastionShield}`, '#a5b1c2', 1.1);
    } else if (itemId === 'lightning_rod' || itemId === 'storm_afterimage' || itemId === 'bipolar_arc' || itemId === 'valgoth_brand') {
      this.unlockLorePage('page_22');
      const stormOwned = (['chain_bolt', 'volt_capacitor', 'lightning_rod', 'storm_afterimage', 'bipolar_arc', 'valgoth_brand'] as const).filter(
        (k) => (this.player.upgrades[k] ?? 0) > 0
      ).length;
      if (stormOwned >= 2) this.unlockLorePage('page_23');
      if (itemId === 'valgoth_brand') {
        this.unlockLorePage('page_24');
        this.spawnFloatingText(this.player.x, this.player.y - 38, '⚡ 裂穹盲主已注视此地', '#d8f6ff', 1.25);
        this.sayCat('喵呜!! 天上好像睁开了另一只眼睛……毛都炸起来啦!');
      } else {
        this.spawnFloatingText(this.player.x, this.player.y - 32, `⚡ ${UPGRADE_ITEM_CONFIGS[itemId].name}`, '#8ffaff', 1.1);
      }
    } else if (itemId === 'cat_eye') {
      this.player.maxHp = Math.max(25, this.player.maxHp - 15);
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
      this.spawnFloatingText(this.player.x, this.player.y - 32, '第九目开启! 暴击&微追踪', '#9ee356', 1.15);
      this.sayCat('喵...别一直盯着我看~');
    } else if (itemId === 'cat_collar') {
      this.spawnFloatingText(this.player.x, this.player.y - 32, '断印金铃! 危急护主', '#ffe066', 1.15);
      this.sayCat('喵!铃铛丢掉啦!');
    } else if (itemId === 'nova_dash') {
      this.player.maxHp = Math.max(30, this.player.maxHp - 15);
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
      this.spawnFloatingText(this.player.x, this.player.y - 32, '上限-15 | 受伤爆发', '#ff9e2c', 1.1);
    } else if (itemId === 'glass_cannon') {
      this.player.maxHp = Math.max(25, Math.round(this.player.maxHp * 0.8));
      this.player.hp = Math.min(this.player.hp, this.player.maxHp);
      this.spawnFloatingText(this.player.x, this.player.y - 32, '琉璃重炮！极脆极强', '#ff4769', 1.2);
    } else if (itemId === 'blood_pact') {
      this.player.maxHp = Math.max(25, this.player.maxHp - 15);
      this.player.hp = Math.max(1, Math.min(this.player.maxHp, this.player.hp - 20));
      this.spawnFloatingText(this.player.x, this.player.y - 32, '血契缔结！攻速暴涨', '#ff4769', 1.2);
    } else if (itemId === 'orbit_shield') {
      const targetCount = this.player.upgrades.orbit_shield;
      while (this.orbitBlades.cooldowns.length < targetCount) {
        this.orbitBlades.cooldowns.push(0);
      }
    } else if (itemId === 'cat_bond') {
      this.sayCat('喵呜~变强啦!');
    } else if (itemId === 'cat_overdrive') {
      this.sayCat('喵!看本喵输出!');
    } else if (itemId === 'greed_curse') {
      this.spawnFloatingText(this.player.x, this.player.y - 32, '⚠ 魔物已变得更狂暴', '#dc8cff', 1.15);
    }

    // 隐藏共鸣（致敬嗝屁猫 3 件套！）：凑齐 3 种不同猫裔圣物触发觉醒
    if (!this.catResonanceNotified && this.isCatResonanceActive()) {
      this.catResonanceNotified = true;
      this.sound.playLevelUp();
      this.spawnParticles(this.cat.x, this.cat.y, '#ffe066', 22, 160);
      this.spawnFloatingText(this.cat.x, this.cat.y - 38, '🐾 觉醒：叛逆喵裔之眷!', '#ffe066', 1.3);
      this.sayCat('喵呜!!本喵觉醒啦!');
      this.callbacks.onChestOpened('🐾 隐藏共鸣觉醒【叛逆喵裔之眷】！攻速 +25%、猫爪齐射 +1！');
    }

    const prevSyns = this.activeSynergyIds.length;
    this.checkSynergies();
    if (
      this.activeSynergyIds.length > prevSyns &&
      (this.hasSynergy('storm_prism_cage') ||
        this.hasSynergy('cinder_thunder') ||
        this.hasSynergy('cat_thunder_pounce') ||
        this.hasSynergy('eclipse_thunder'))
    ) {
      this.unlockLorePage('page_25');
    }
  }

  private initLobbyAvatar(hero: HeroConfig, catVariant: CatVariant): void {
    const bonusHp = (this.metaSave.talents.meta_hp ?? 0) * 15;
    this.player = {
      heroId: hero.id,
      x: CAMP_SPAWN.x,
      y: CAMP_SPAWN.y,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      radius: 14,
      hp: hero.maxHp + bonusHp,
      maxHp: hero.maxHp + bonusHp,
      xp: 0,
      xpToNext: 24,
      level: 1,
      baseMoveSpeed: hero.moveSpeed,
      basePickupRadius: 72,
      invulnTimer: 0,
      hitFlashTimer: 0,
      animTimer: 0,
      fireCooldown: 0,
      catFireCooldown: 0,
      hurtRageTimer: 0,
      upgrades: this.createEmptyUpgrades(),
      kills: 0,
      totalDamageDealt: 0
    };

    this.cat = {
      variant: catVariant,
      x: CAMP_SPAWN.x + 42,
      y: CAMP_SPAWN.y + 10,
      vx: 0,
      vy: 0,
      facing: 1,
      animTimer: 0,
      pounceTimer: 0,
      speechText: '喵~欢迎回营地!',
      speechTimer: 2.5
    };

    this.camX = CAMP_SPAWN.x;
    this.camY = CAMP_SPAWN.y;
  }

  public selectLobbyHero(heroId: string): void {
    const hero = HERO_CONFIGS.find((h) => h.id === heroId);
    if (!hero) return;
    this.selectedHeroId = hero.id;
    this.player.heroId = hero.id;
    this.player.baseMoveSpeed = hero.moveSpeed;
    const bonusHp = (this.metaSave.talents.meta_hp ?? 0) * 15;
    this.player.maxHp = hero.maxHp + bonusHp;
    this.player.hp = this.player.maxHp;
    this.sound.playLevelUp();
    this.spawnParticles(this.player.x, this.player.y, '#ffe066', 14, 140);
    this.spawnFloatingText(this.player.x, this.player.y - 32, `出战：${hero.name.split('·')[0].trim()}`, '#ffe066', 1.15);
    this.sayCat('喵~换好队友啦!');
    this.emitHud();
  }

  public toggleLobbyCatVariant(variant?: CatVariant): void {
    this.selectedCatVariant =
      variant ?? (this.selectedCatVariant === 'classic_tabby' ? 'orange_tabby' : 'classic_tabby');
    this.cat.variant = this.selectedCatVariant;
    this.metaSave.catPetCount = (this.metaSave.catPetCount ?? 0) + 1;
    saveMetaData(this.metaSave);
    if (this.metaSave.catPetCount >= 5) {
      this.unlockLorePage('page_11', true);
    }
    this.sound.playCatMeow();
    this.sound.playChest();
    this.spawnParticles(this.cat.x, this.cat.y, '#ff94ad', 12, 110);
    this.sayCat(this.selectedCatVariant === 'classic_tabby' ? '喵!我是经典狸花!' : '喵!我是橘纹大橘!');
    this.emitHud();
  }

  public getSelectedHeroId(): string {
    return this.selectedHeroId;
  }

  public getSelectedCatVariant(): CatVariant {
    return this.selectedCatVariant;
  }

  public activateLobbySpot(spotId: LobbySpotId): void {
    if (spotId === 'hero_knight') this.selectLobbyHero('knight');
    else if (spotId === 'hero_ranger') this.selectLobbyHero('ranger');
    else if (spotId === 'hero_mage') this.selectLobbyHero('mage');
    else if (spotId === 'cat_nest') this.toggleLobbyCatVariant();
    else if (spotId === 'altar') this.callbacks.onOpenLobbyModal('altar');
    else if (spotId === 'archive') this.callbacks.onOpenLobbyModal('archive');
    else if (spotId === 'boss_rush') {
      if (this.callbacks.onOpenBossRush) this.callbacks.onOpenBossRush();
      else this.callbacks.onChestOpened('⚔ 请从主界面「星烬死斗」进入');
    } else if (spotId === 'portal_new') {
      if (this.callbacks.onRequestStartNewGame) this.callbacks.onRequestStartNewGame('normal');
      else this.startNewGame(this.selectedHeroId, this.selectedCatVariant);
    } else if (spotId === 'portal_resume') this.resumeSavedRun();
    else if (spotId === 'portal_rift') {
      if (!this.metaSave.act1Cleared) {
        this.sound.playUiClick();
        this.spawnFloatingText(this.player.x, this.player.y - 36, '🔒 通关第一幕后开启', '#b8a8d9', 1.15);
        this.sayCat('喵~先打赢第3层卡尔萨斯!');
        return;
      }
      if (this.callbacks.onRequestStartRift) this.callbacks.onRequestStartRift();
      else this.startRiftRun(this.selectedHeroId, this.selectedCatVariant);
    } else if (spotId === 'reserved_forge') {
      this.callbacks.onOpenLobbyModal('forge');
    } else if (spotId === 'reserved_cat_shrine') {
      this.callbacks.onOpenLobbyModal('cat_shrine');
    } else {
      const spot = CAMP_SPOTS[spotId];
      if (spot?.reserved) {
        this.sound.playUiClick();
        this.spawnFloatingText(this.player.x, this.player.y - 36, '待重建区域', spot.accentColor ?? '#a69986', 1.05);
        if (spot.toastText) this.callbacks.onChestOpened(spot.toastText);
      }
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  // === V4.0a 双模式（剧情巡礼 / 随机轮回）与无阻塞教学 API ===
  public isRandomModeUnlocked(): boolean {
    return isRandomModeUnlocked(this.metaSave);
  }

  public isChaosTierUnlocked(): boolean {
    return isChaosTierUnlocked(this.metaSave);
  }

  private isChaosRun(): boolean {
    return this.gameMode === 'random' && this.isChaosTierUnlocked();
  }

  private unlockReversePage(pageId: string): void {
    if (!this.metaSave.discoveredReversePages) this.metaSave.discoveredReversePages = [];
    if (this.metaSave.discoveredReversePages.includes(pageId)) return;
    this.metaSave.discoveredReversePages.push(pageId);
    saveMetaData(this.metaSave);
    const page = REVERSE_LORE_PAGES.find((p) => p.id === pageId);
    if (page) {
      this.callbacks.onChestOpened(`逆页 ${page.numeral} · 《${page.title}》`);
    }
  }

  private getRoomMechanicCallbacks(): RoomMechanicCallbacks {
    return {
      clearEnemyBullets: (cx, cy, radius) => {
        this.enemyProjectiles = this.enemyProjectiles.filter((ep) => Math.hypot(ep.x - cx, ep.y - cy) > radius);
      },
      damageEnemy: (uid, dmg, label, stunSec) => {
        const target = this.enemies.find((en) => en.uid === uid && en.hp > 0);
        if (!target) return;
        if (stunSec && stunSec > 0) {
          target.paralyzeTimer = Math.max(target.paralyzeTimer ?? 0, stunSec);
        }
        this.spawnFloatingText(target.x, target.y - target.radius - 18, `${label} -${dmg}`, '#F2D28B', 1.15);
        this.damageEnemy(target, dmg, target.x, target.y, 0, true, true, true, 'other');
      },
      grantBonusLoot: (x, y, kind) => {
        if (kind === 'bounty') {
          this.spawnPickup('gold', x - 18, y, 16);
          this.spawnPickup('gold', x + 18, y, 16);
          this.spawnPickup('xp_large', x, y - 16, 40);
          if (this.player.hp > 0 && this.player.hp < this.player.maxHp) {
            const heal = this.applyVowHeal(8);
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
            this.spawnFloatingText(this.player.x, this.player.y - 36, `赏金回温 +${heal}`, '#ffbe76', 1.0);
          }
        } else {
          this.spawnPickup('gold', x - 16, y, 12);
          this.spawnPickup('xp_large', x + 16, y, 30);
        }
      },
      floatText: (x, y, text, color, scale = 1.0) => this.spawnFloatingText(x, y, text, color, scale),
      playSfx: (kind) => {
        if (kind === 'break') this.sound.playBossBreak();
        else if (kind === 'sparkle' || kind === 'bell') this.sound.playLevelUp();
        else this.sound.playHit();
      },
      addTrauma: (amount) => this.addShake(amount, Math.round(amount * 18))
    };
  }

  private getTrinityBossCallbacks(): TrinityArenaCallbacks {
    return {
      spawnEnemyProjectile: (x, y, ang, spd, dmg, kind, rad) =>
        this.spawnEnemyProjectile(x, y, ang, spd, dmg, kind, rad),
      spawnHazard: (kind, x, y, radius, damage, duration) =>
        this.spawnHazard(kind, x, y, radius, damage, duration),
      damageBoss: (amount, label) => {
        const boss = this.enemies.find(
          (en) => en.isBoss && (en.configId === 'boss_vesper' || en.configId === 'boss_orig_bell') && en.hp > 0
        );
        if (!boss) return;
        this.spawnFloatingText(boss.x, boss.y - boss.radius - 20, `${label} -${amount}`, '#7bf5ff', 1.25);
        this.damageEnemy(boss, amount, boss.x, boss.y, 0, true, true, true, 'storm');
      },
      addNova: (x, y, maxRadius, color, timer = 0.45) => {
        this.novas.push({ x, y, maxRadius, timer, maxTimer: timer, color });
      },
      addFloatingText: (x, y, text, color, scale = 1.0) => this.spawnFloatingText(x, y, text, color, scale),
      triggerAlert: (text) => this.triggerAlert(text),
      playBreakSfx: () => this.sound.playBossBreak(),
      playSparkleSfx: () => this.sound.playLevelUp()
    };
  }

  /** V4.1 混沌 C6 二周目后双门选择：settle 收刃结算 / continue 落第三刀直入 C7 司夜原钟 */
  public chooseC6Door(choice: 'settle' | 'continue'): void {
    if (!this.c6ChoicePending) return;
    this.c6ChoicePending = false;
    if (choice === 'settle') {
      this.lastTrinityEnding = null;
      this.finishVictory();
      return;
    }
    this.enterChaosStage7OrigBell();
  }

  private enterChaosStage7OrigBell(): void {
    this.stage = generateStage(7, this.runSeed);
    this.stage.theme = 'belfry';
    this.stage.stageName = CHAOS_STAGE_NAMES[7] ?? '第七声 · 钟腔合缝';
    const allRooms = Object.values(this.stage.rooms);
    const bossRoom = allRooms.find((r) => r.type === 'boss') ?? this.stage.rooms[this.stage.currentRoomKey];
    this.stage.currentRoomKey = bossRoom.key;
    bossRoom.visited = true;
    bossRoom.cleared = false;
    bossRoom.hasPortal = false;
    bossRoom.doors = { up: false, down: false, left: false, right: false };
    bossRoom.width = 960;
    bossRoom.height = 560;
    bossRoom.obstacles = [];
    bossRoom.traps = [];
    this.bossArenas.reset();
    this.trinityBosses.initForBoss('boss_orig_bell', bossRoom.width, bossRoom.height);
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.pickups = [];
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.catPawPrints = [];
    this.decals.clear();
    this.roomCandle = null;
    this.bossPhaseMap.clear();
    this.bossFirstControlImmuneUsed = false;
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.resetWave2State();
    this.resetRailCharge();
    this.resetRoomCocoon(bossRoom);
    this.eldritchSystem.clearRoomEffects();
    this.player.hp = this.player.maxHp;
    this.player.sanity = Math.max(this.player.sanity ?? 100, 80);
    this.player.x = 0;
    this.player.y = bossRoom.height / 2 - 70;
    this.player.vx = 0;
    this.player.vy = 0;
    this.cat.x = this.player.x - 28;
    this.cat.y = this.player.y + 8;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.roomTransitionGrace = 0.5;
    this.combatRng = this.forkRng(`combat:chaos7:orig_bell:${this.runSeed}`);
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.moonSealUsed = false;
    this.sound.setStageContext(7);
    this.sound.setScene('boss');
    this.updateWorldScale();
    this.populateRoomEnemies(bossRoom);
    this.triggerAlert(TRINITY_STAGE_EPITAPHS.C7);
    this.setPhase('playing');
    this.saveCurrentRun();
    this.emitHud();
  }

  public getPreferredMode(): GameModeId {
    return this.preferredMode === 'random' && this.isRandomModeUnlocked() ? 'random' : 'story';
  }

  public setPreferredMode(mode: GameModeId): boolean {
    if (mode === 'random' && !this.isRandomModeUnlocked()) return false;
    this.preferredMode = mode;
    this.emitHud();
    return true;
  }

  public getGameMode(): GameModeId {
    return this.gameMode;
  }

  public isCompactTouchHint(): boolean {
    return this.isTouchOrCompactViewport();
  }

  public hasFtueFlag(flag: FtueFlagId): boolean {
    return Boolean(this.metaSave.ftueFlags?.includes(flag));
  }

  public markFtueDone(flag: FtueFlagId): void {
    if (this.hasFtueFlag(flag)) return;
    if (!this.metaSave.ftueFlags) this.metaSave.ftueFlags = [];
    this.metaSave.ftueFlags.push(flag);
    saveMetaData(this.metaSave);
    this.emitHud();
  }

  /** V4.8 剧情模式新机制一次性微提示（触发即持久化销账，不阻塞操作） */
  public triggerFtueContextBeat(flag: FtueFlagId, durationSec = 5.5): boolean {
    if (this.gameMode !== 'story' || this.isBossRush || this.phase !== 'playing') return false;
    if (this.hasFtueFlag(flag)) return false;
    this.ftueContextHint = getFtueBeatHint(flag, this.isTouchOrCompactViewport());
    this.ftueContextTimer = durationSec;
    this.markFtueDone(flag);
    return true;
  }

  /** V4.8 一键重置全部新手引导（保留魂晶、遗物与进度） */
  public resetFtueFlags(): void {
    this.metaSave.ftueFlags = [];
    saveMetaData(this.metaSave);
    this.ftueFlags = {};
    try {
      window.localStorage.removeItem(FTUE_FLAGS_KEY);
    } catch {
      // 忽略存储异常
    }
    this.ftueMoveAccum = 0;
    this.ftueSanityBannerTimer = 0;
    this.ftueSanityPromptedThisRun = false;
    this.ftueContextHint = null;
    this.ftueContextTimer = 0;
    this.firstFloorCombatHintShown = false;
    this.emitHud();
  }

  private getActiveFtueHint(): string | null {
    if (this.gameMode !== 'story' || this.isBossRush || this.phase !== 'playing') return null;
    if (this.ftueContextTimer > 0 && this.ftueContextHint) {
      return this.ftueContextHint;
    }
    const isTouch = this.isTouchOrCompactViewport();
    const coreBasicsDone =
      this.hasFtueFlag('move') && this.hasFtueFlag('dash') && this.hasFtueFlag('pounce');
    if (!this.isRandomModeUnlocked() || !coreBasicsDone) {
      const room = this.getCurrentRoom();
      // V4.8 放宽基础键位引导至 S1–S2，避免玩家在第 1 层跳过后永远不再提示
      if (this.stage.stageNumber <= 2) {
        if (!this.hasFtueFlag('move')) return getFtueBeatHint('move', isTouch);
        if (room.type === 'combat' && !room.cleared && !this.hasFtueFlag('dash')) {
          return getFtueBeatHint('dash', isTouch);
        }
        if (room.type === 'combat' && !room.cleared && this.enemyProjectiles.length > 0 && !this.hasFtueFlag('pounce')) {
          return getFtueBeatHint('pounce', isTouch);
        }
      }
    }
    if (this.ftueSanityBannerTimer > 0 && !this.hasFtueFlag('sanity')) {
      return getFtueBeatHint('sanity', isTouch);
    }
    return null;
  }

  private updateBossMutators(dt: number, boss: EnemyInstance | null): void {
    if (this.gameMode !== 'random' || !boss || boss.hp <= 0 || this.activeBossMutators.length === 0) return;
    const hpRatio = boss.hp / Math.max(1, boss.maxHp);
    if (this.bossWardTimer > 0) {
      this.bossWardTimer = Math.max(0, this.bossWardTimer - dt);
      if (this.bossWardTimer === 0) boss.wardActive = false;
    }
    if (this.activeBossMutators.includes('mirror_phase')) {
      const trigger = (!this.bossMirrorDone70 && hpRatio <= 0.7) || (!this.bossMirrorDone35 && hpRatio <= 0.35);
      if (trigger) {
        if (hpRatio <= 0.35) this.bossMirrorDone35 = true;
        else this.bossMirrorDone70 = true;
        const room = this.getCurrentRoom();
        const nx = Math.max(-room.width / 2 + 120, Math.min(room.width / 2 - 120, -boss.x * 0.75));
        const ny = Math.max(-room.height / 2 + 100, Math.min(room.height / 2 - 100, -boss.y * 0.65));
        const oldX = boss.x;
        const oldY = boss.y;
        boss.x = nx;
        boss.y = ny;
        this.novas.push({ x: oldX, y: oldY, maxRadius: 72, timer: 0.32, maxTimer: 0.32, color: '#D8B4FE' });
        for (let k = 0; k < 4; k++) {
          this.spawnEnemyProjectile(oldX, oldY, (k * Math.PI) / 2 + 0.4, 185, Math.round(boss.damage * 0.65), 'orb', 6.8);
        }
        this.spawnFloatingText(nx, ny - boss.radius - 16, '镜相折跃!', '#D8B4FE', 1.1);
        this.sound.playSparkle();
      }
    }
    if (this.activeBossMutators.includes('haste_pulse') && hpRatio < 0.5) {
      boss.aiCooldown = Math.max(0, (boss.aiCooldown ?? 0) - dt * 0.22);
    }

    this.bossMutatorTimer -= dt;
    if (this.bossMutatorTimer > 0) return;
    this.bossMutatorTimer = this.activeBossMutators.includes('haste_pulse') && hpRatio < 0.5 ? 4.4 : 5.6;

    for (const mut of this.activeBossMutators) {
      if (mut === 'echo_bell') {
        this.spawnHazard('shock_ring', boss.x, boss.y, 108, Math.round(boss.damage * 0.68), 0.78);
      } else if (mut === 'frost_wake') {
        this.spawnHazard('wax_pool', boss.x, boss.y, 54, Math.round(boss.damage * 0.4), 3.6);
      } else if (mut === 'twin_volley') {
        const ang = Math.atan2(this.player.y - boss.y, this.player.x - boss.x);
        this.spawnEnemyProjectile(boss.x, boss.y, ang - 0.28, 195, Math.round(boss.damage * 0.68), 'frost', 7.0);
        this.spawnEnemyProjectile(boss.x, boss.y, ang + 0.28, 195, Math.round(boss.damage * 0.68), 'frost', 7.0);
      } else if (mut === 'gravity_tug') {
        const dx = boss.x - this.player.x;
        const dy = boss.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        this.player.x += (dx / d) * 32;
        this.player.y += (dy / d) * 32;
        this.spawnFloatingText(this.player.x, this.player.y - 30, '星渊牵引!', '#C77DFF', 0.95);
      } else if (mut === 'ward_cycle' && !boss.wardActive) {
        boss.wardActive = true;
        this.bossWardTimer = 2.5;
        this.spawnFloatingText(boss.x, boss.y - boss.radius - 16, '周期护膜!', '#7bf5ff', 1.0);
      } else if (mut === 'ember_brand') {
        this.spawnHazard('doom_blast', this.player.x, this.player.y, 56, Math.round(boss.damage * 0.72), 0.95);
      }
    }
  }

  public startNewGame(
    heroId: string = this.selectedHeroId,
    catVariant: CatVariant = this.selectedCatVariant,
    customSeed?: string,
    isDaily = false,
    chosenVow?: VowId,
    ascensionLevel = 0,
    modeOverride?: GameModeId
  ): void {
    this.sound.unlock();
    const slot: SaveSlotId = isDaily ? 'daily' : 'normal';
    this.activeSaveSlot = slot;
    this.currentLevelChoices = [];
    clearRunData(slot);
    this.lobbyModalOpen = false;
    this.selectedHeroId = heroId;
    this.selectedCatVariant = catVariant;
    const normalized = isDaily ? getDailySeed() : normalizeSeedInput(customSeed);
    this.runSeed = normalized || generateRunSeed();
    this.isDailyRun = isDaily;
    this.isBossRush = false;
    this.bossRushWave = 0;
    this.bossRushTotal = 9;
    this.bossRushPendingSpawn = false;
    this.bossRushCanExtend10 = false;
    this.valgothDefeated = false;
    this.valgothPendingSpawn = false;
    this.s9ChoiceAfterLevelUps = false;
    resetValgothArena(this.valgothArena, false);
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.c6ChoicePending = false;
    this.lastTrinityEnding = null;
    this.activeBossArenaTag = '';
    this.activeBossArenaBossId = '';
    this.activeBossMutators = [];
    const wantMode: GameModeId = isDaily
      ? 'story'
      : modeOverride === 'random' && this.isRandomModeUnlocked()
      ? 'random'
      : modeOverride === 'story'
      ? 'story'
      : this.getPreferredMode();
    this.gameMode = wantMode;
    this.preferredMode = wantMode;
    if (wantMode === 'random') {
      const ordRng = createSeededRng(`random:order:${this.runSeed}`);
      this.randomBossOrder = buildRandomBossOrder(() => ordRng.next());
      this.metaSave.randomRunsPlayed = (this.metaSave.randomRunsPlayed ?? 0) + 1;
      saveMetaData(this.metaSave);
    } else {
      this.randomBossOrder = [];
    }
    this.hitStopUntilMs = 0;
    this.trauma = 0;
    const safeAsc = isDaily ? 0 : Math.max(0, Math.min(this.getUnlockedMaxAscension(), Math.floor(ascensionLevel)));
    const hero = HERO_CONFIGS.find((h) => h.id === heroId) ?? HERO_CONFIGS[0];
    this.initNewRun(hero, catVariant, 1, isDaily ? undefined : chosenVow, null, safeAsc);
    if (wantMode === 'random') {
      const themeRng = createSeededRng(`random:theme:${this.runSeed}:1`);
      this.stage.theme = RANDOM_THEME_POOL[Math.floor(themeRng.next() * RANDOM_THEME_POOL.length)];
      this.stage.stageName = this.isChaosTierUnlocked()
        ? (CHAOS_STAGE_NAMES[1] ?? '第一声 · 错位轮回')
        : `轮回第 1 层 · 随机裂界`;
    }
    this.sound.setStageContext(this.stage.stageNumber);
    this.setPhase('playing');
    this.saveCurrentRun();
    this.emitHud();
  }

  public startDailyChallenge(): void {
    this.startNewGame(this.selectedHeroId, this.selectedCatVariant, getDailySeed(), true);
  }

  /** R3/R7.5 营地「裂隙之门」直入第 4 层群星裂隙或第 7 层逆星观测穹顶（仅清理普通槽，保持双槽隔离） */
  public startRiftRun(
    heroId: string = this.selectedHeroId,
    catVariant: CatVariant = this.selectedCatVariant,
    customSeed?: string,
    chosenVow?: VowId,
    startStage: 4 | 7 = 4,
    chosenObservatorySpared?: boolean | null,
    ascensionLevel = 0
  ): void {
    this.prefetchLateAssetsNow();
    this.sound.unlock();
    this.activeSaveSlot = 'normal';
    this.currentLevelChoices = [];
    clearRunData('normal');
    this.lobbyModalOpen = false;
    this.selectedHeroId = heroId;
    this.selectedCatVariant = catVariant;
    const normalized = normalizeSeedInput(customSeed);
    this.runSeed = normalized || generateRunSeed();
    this.isDailyRun = false;
    this.isBossRush = false;
    this.bossRushWave = 0;
    this.bossRushTotal = 9;
    this.bossRushPendingSpawn = false;
    this.bossRushCanExtend10 = false;
    this.valgothDefeated = false;
    this.valgothPendingSpawn = false;
    this.s9ChoiceAfterLevelUps = false;
    resetValgothArena(this.valgothArena, false);
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.c6ChoicePending = false;
    this.lastTrinityEnding = null;
    this.gameMode = 'story';
    this.randomBossOrder = [];
    this.activeBossArenaTag = '';
    this.activeBossArenaBossId = '';
    this.activeBossMutators = [];
    this.hitStopUntilMs = 0;
    this.trauma = 0;
    // V1.3.2 裂隙直入（第 4/7 层）强制标准难度 0 阶，防止跳过前两幕刷星蚀晋阶与征服者徽章
    void ascensionLevel;
    const safeAsc = 0;
    const hero = HERO_CONFIGS.find((h) => h.id === heroId) ?? HERO_CONFIGS[0];
    this.initNewRun(hero, catVariant, startStage, chosenVow, chosenObservatorySpared, safeAsc);
    this.triggerStageMemory(startStage);
    this.setPhase('playing');
    this.tryOpenPendingLevelUps();
    this.saveCurrentRun();
    this.emitHud();
  }

  /** V1.5 Round3：返回当前是否处于 Boss Rush「星烬死斗场」模式 */
  public getIsBossRush(): boolean {
    return this.isBossRush;
  }

  /** V1.5 Round3：启动 Boss Rush「星烬死斗场」（9 战连打 S1→S9，不触碰 normal/daily 局内存档槽） */
  public startBossRush(
    heroId: string = this.selectedHeroId,
    catVariant: CatVariant = this.selectedCatVariant,
    chosenVow?: VowId
  ): void {
    this.sound.unlock();
    this.currentLevelChoices = [];
    this.lobbyModalOpen = false;
    this.selectedHeroId = heroId;
    this.selectedCatVariant = catVariant;
    this.runSeed = generateRunSeed();
    this.isDailyRun = false;
    this.hitStopUntilMs = 0;
    this.trauma = 0;
    const hero = HERO_CONFIGS.find((h) => h.id === heroId) ?? HERO_CONFIGS[0];
    this.initNewRun(hero, catVariant, 1, chosenVow, null, 0);
    this.isBossRush = true;
    this.bossRushWave = 1;
    this.bossRushTotal = 9;
    this.bossRushPendingSpawn = false;
    this.bossRushCanExtend10 = false;
    this.valgothDefeated = false;
    this.valgothPendingSpawn = false;
    this.s9ChoiceAfterLevelUps = false;
    resetValgothArena(this.valgothArena, false);
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.c6ChoicePending = false;
    this.lastTrinityEnding = null;
    this.gameMode = 'story';
    this.randomBossOrder = [];
    this.activeBossArenaTag = '';
    this.activeBossArenaBossId = '';
    this.activeBossMutators = [];
    this.vowTier = 2;
    this.damageBreakdown = { weapon: 0, storm: 0, fire: 0, tech: 0, cat: 0, other: 0 };
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.vfxRng = createSeededRng(`vfx:bossrush:${this.runSeed}`);
    // 开局直入 S1 Boss 房，赠 2 次定向连选构筑雏形（含免费重随）
    this.enterBossRushWave(1, 2);
  }

  private enterBossRushWave(wave: number, draftCount: number): void {
    this.bossRushWave = wave;
    this.stage = generateStage(wave, this.runSeed);
    const allRooms = Object.values(this.stage.rooms);
    const bossRoom = allRooms.find((r) => r.type === 'boss') ?? this.stage.rooms[this.stage.currentRoomKey];
    this.stage.currentRoomKey = bossRoom.key;
    bossRoom.visited = true;
    bossRoom.cleared = false;
    bossRoom.hasPortal = false;
    bossRoom.doors = { up: false, down: false, left: false, right: false };
    if (wave === 10) {
      bossRoom.width = VALGOTH_ARENA_WIDTH;
      bossRoom.height = VALGOTH_ARENA_HEIGHT;
      bossRoom.obstacles = [];
      bossRoom.traps = [];
      resetValgothArena(this.valgothArena, true);
    } else {
      resetValgothArena(this.valgothArena, false);
    }

    // 清理上一战残留弹幕、陷阱、雷影、双极电弧与地面掉落
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.pickups = [];
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.catPawPrints = [];
    this.decals.clear();
    this.footstepDistAcc = 0;
    this.roomCandle = null;
    this.bossPhaseMap.clear();
    this.bossFirstControlImmuneUsed = false;
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.resetWave2State();
    this.resetRailCharge();
    this.resetRoomCocoon(bossRoom);
    this.eldritchSystem.clearRoomEffects();
    this.eldritchSystem.enterRoom(
      'boss',
      false,
      bossRoom.width,
      bossRoom.height,
      bossRoom.gx * 31 + bossRoom.gy * 17 + wave * 13 + (this.runSeed.charCodeAt(0) || 7)
    );

    // 玩家与伴生猫落位于 Boss 房下方中轴
    this.player.x = 0;
    this.player.y = bossRoom.height / 2 - 54;
    this.player.vx = 0;
    this.player.vy = 0;
    this.cat.x = this.player.x - this.player.facing * 26;
    this.cat.y = this.player.y + 10;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.roomTransitionGrace = 0.45;
    this.combatRng = this.forkRng(`combat:bossrush:${wave}:${bossRoom.key}`);
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.moonSealUsed = false;

    const enterBastionLv = this.player.upgrades.iron_bastion ?? 0;
    if (enterBastionLv > 0) {
      this.ironBastionShield = enterBastionLv * 12;
      this.ironBastionCd = 0;
    }
    const enterBellLv = this.player.upgrades.echo_bell ?? 0;
    if (enterBellLv > 0) {
      this.echoBellTimer = 4 + enterBellLv * 2;
      this.echoBellFirstCritReady = true;
    }

    // 第 4 战起誓约自动晋升 III 阶
    if (wave >= 4 && this.vowTier < 3) {
      this.vowTier = 3;
      this.spawnFloatingText(this.player.x, this.player.y - 54, '⚡ 誓约晋升 III 阶!', '#ffd166', 1.35);
    }

    this.sound.setStageContext(wave);
    this.sound.setScene('boss');
    this.updateWorldScale();

    if (draftCount > 0) {
      this.bossRushPendingSpawn = true;
      this.player.pendingLevelUps = (this.player.pendingLevelUps ?? 0) + draftCount;
      this.obsFreeRerolls = Math.max(this.obsFreeRerolls, 1);
      this.setPhase('playing');
      this.tryOpenPendingLevelUps();
      this.emitHud();
      return;
    }
    this.setPhase('playing');
    this.spawnBossRushWaveBoss();
  }

  private spawnBossRushWaveBoss(): void {
    this.bossRushPendingSpawn = false;
    const room = this.getCurrentRoom();
    this.populateRoomEnemies(room);
    const enc = getStageEncounterConfig(this.bossRushWave);
    this.triggerAlert(`⚔ 星烬死斗场 · 第 ${this.bossRushWave}/${this.bossRushTotal} 战：${enc.bossConfig.name}`);
    this.emitHud();
  }

  private flushBossRushPendingSpawn(): boolean {
    if (this.isBossRush && this.bossRushPendingSpawn && this.phase === 'playing' && (this.player.pendingLevelUps ?? 0) <= 0) {
      this.spawnBossRushWaveBoss();
      return true;
    }
    if (!this.isBossRush && this.valgothPendingSpawn && this.phase === 'playing' && (this.player.pendingLevelUps ?? 0) <= 0) {
      this.spawnStage10ValgothBoss();
      return true;
    }
    return false;
  }

  /** V1.6 判定主线第 9 层击败母神后是否满足裂穹终章入口条件（与 lore.ts storm_deicide 口径 100% 对齐） */
  private isStormDeicideEligible(): boolean {
    const u = this.player.upgrades;
    const stormCoreCount = (['chain_bolt', 'lightning_rod', 'storm_afterimage', 'bipolar_arc', 'valgoth_brand'] as const)
      .reduce((acc, id) => acc + ((u[id] ?? 0) > 0 ? 1 : 0), 0);
    return (this.activeVowId === 'storm' && stormCoreCount >= 2) || ((u.valgoth_brand ?? 0) > 0 && this.valgothStrikeCount >= 1);
  }

  /** V1.6 主线第 9 层裂穹抉择：false 正常结算雷殛弑神结局；true 踏入第 10 层雷狱穹顶迎战瓦尔戈斯 */
  public chooseS9StormOption(enterValgoth: boolean): void {
    if (this.phase !== 's9_storm_choice') return;
    if (this.isBossRush) {
      this.chooseBossRushExtend10(enterValgoth);
      return;
    }
    if (!enterValgoth) {
      this.finishVictory();
      return;
    }
    this.enterStage10Valgoth();
  }

  /** V1.6 Boss Rush 第 9 战胜后延伸挑战第 10 战瓦尔戈斯（先保底落袋 9 战奖励，第 10 战落败不吞奖励） */
  public chooseBossRushExtend10(extend: boolean): void {
    if (this.phase !== 's9_storm_choice' || !this.isBossRush) return;
    this.bossRushCanExtend10 = false;
    // 先保底落袋第 9 战 10+45 魂晶与 9 连战通关记录
    const wave9Bonus = 55;
    this.metaSave.shards += wave9Bonus;
    this.metaSave.bossRushClears = (this.metaSave.bossRushClears ?? 0) + 1;
    const prevBest = this.metaSave.bestBossRushSec ?? 0;
    const clearSec = Math.max(0.1, Number(this.elapsedSeconds.toFixed(2)));
    if (prevBest <= 0 || clearSec < prevBest) {
      this.metaSave.bestBossRushSec = clearSec;
    }
    saveMetaData(this.metaSave);

    if (!extend) {
      this.runEndedCommitted = true;
      this.spawnFloatingText(this.player.x, this.player.y - 48, `🏆 死斗全通! 💎+${wave9Bonus}`, '#ffe066', 1.4);
      this.emitHud();
      this.setPhase('victory');
      return;
    }

    this.bossRushTotal = 10;
    const healAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.45));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
    this.shiftSanity(20, { ignoreCalm: true, quiet: true });
    this.unlockLorePage('page_27', true);
    this.spawnFloatingText(this.player.x, this.player.y - 48, `⚡ 延伸死斗第 10 战! +${healAmt} HP / +20 心智`, '#8fe8ff', 1.35);
    this.enterBossRushWave(10, 1);
  }

  private enterStage10Valgoth(): void {
    this.stage = generateStage(10, this.runSeed);
    const allRooms = Object.values(this.stage.rooms);
    const bossRoom = allRooms.find((r) => r.type === 'boss') ?? this.stage.rooms[this.stage.currentRoomKey];
    this.stage.currentRoomKey = bossRoom.key;
    bossRoom.visited = true;
    bossRoom.cleared = false;
    bossRoom.hasPortal = false;
    bossRoom.doors = { up: false, down: false, left: false, right: false };
    bossRoom.width = VALGOTH_ARENA_WIDTH;
    bossRoom.height = VALGOTH_ARENA_HEIGHT;
    bossRoom.obstacles = [];
    bossRoom.traps = [];
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.c6ChoicePending = false;
    resetValgothArena(this.valgothArena, true);

    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.pickups = [];
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.catPawPrints = [];
    this.decals.clear();
    this.footstepDistAcc = 0;
    this.roomCandle = null;
    this.bossPhaseMap.clear();
    this.bossFirstControlImmuneUsed = false;
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.resetWave2State();
    this.resetRailCharge();
    this.resetRoomCocoon(bossRoom);
    this.eldritchSystem.clearRoomEffects();

    // 进场强回 100% 血与 100 心智 + 解锁残页 27 + 赠 1 次终战三选一（含 1 次免费重随）
    this.player.hp = this.player.maxHp;
    this.player.sanity = 100;
    this.player.x = 0;
    this.player.y = bossRoom.height / 2 - 58;
    this.player.vx = 0;
    this.player.vy = 0;
    this.cat.x = this.player.x - this.player.facing * 26;
    this.cat.y = this.player.y + 10;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.roomTransitionGrace = 0.5;
    this.combatRng = this.forkRng(`combat:stage10:valgoth:${this.runSeed}`);
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.moonSealUsed = false;

    this.unlockLorePage('page_27', true);
    this.sound.setStageContext(10);
    this.sound.setScene('boss');
    this.updateWorldScale();

    this.valgothPendingSpawn = true;
    this.player.pendingLevelUps = (this.player.pendingLevelUps ?? 0) + 1;
    this.obsFreeRerolls = Math.max(this.obsFreeRerolls, 1);
    this.setPhase('playing');
    this.tryOpenPendingLevelUps();
    this.emitHud();
  }

  private spawnStage10ValgothBoss(): void {
    this.valgothPendingSpawn = false;
    const room = this.getCurrentRoom();
    this.populateRoomEnemies(room);
    this.triggerAlert('⚡ 第 10 层 · 雷狱穹顶：裂穹盲主 · 瓦尔戈斯降临！（引诱雷矛劈击四角避雷柱以反制）');
    this.emitHud();
  }

  private getValgothArenaHooks(): ValgothArenaHooks {
    return {
      damagePlayer: (amt, sx, sy) => this.damagePlayer(amt, sx, sy),
      shiftSanity: (delta) => this.shiftSanity(delta),
      applyBossCounterDamage: (boss, trueDmgRatio, vulnDuration, stunDuration, isBacklashBonus) => {
        const raw = Math.max(120, Math.round(boss.maxHp * trueDmgRatio));
        // 转阶段锁血保护：防止逆流雷戟跳过瓦尔戈斯 68% / 35% 破防台词与避雷柱重置
        let nextHp = Math.max(1, boss.hp - raw);
        if (boss.configId === 'boss_valgoth') {
          const stageDone = this.bossPhaseMap.get(boss.uid) ?? 0;
          const lockRatio = stageDone === 0 ? 0.68 : stageDone === 1 ? 0.35 : 0;
          if (lockRatio > 0) {
            const lockHp = Math.ceil(boss.maxHp * lockRatio);
            if (boss.hp > lockHp && nextHp < lockHp) {
              nextHp = lockHp;
            }
          }
        }
        const applied = Math.max(0, boss.hp - nextHp);
        boss.hp = nextHp;
        boss.hitFlashTimer = 0.22;
        boss.shockVulnTimer = Math.max(boss.shockVulnTimer ?? 0, vulnDuration);
        boss.stunned = true;
        boss.aiState = 'recover';
        boss.aiTimer = Math.max(boss.aiTimer ?? 0, stunDuration);
        this.damageBreakdown.storm += applied;
        this.player.totalDamageDealt += applied;
        this.spawnFloatingText(
          boss.x,
          boss.y - boss.radius - 18,
          isBacklashBonus ? `⚡ 盲主逆流 -${applied}` : `⚡ 避雷逆流 -${applied}`,
          isBacklashBonus ? '#ffe8a3' : '#8fe8ff',
          1.35
        );
      },
      spawnFloatingText: (x, y, txt, col, sc) => this.spawnFloatingText(x, y, txt, col, sc),
      spawnParticles: (x, y, col, cnt, spd) => this.spawnParticles(x, y, col, cnt, spd),
      triggerHitStop: (ms) => { this.hitStopUntilMs = Math.max(this.hitStopUntilMs, performance.now() + ms); },
      addShake: (dur, inten) => this.addShake(dur, inten),
      playPylonCharge: () => this.sound.playPylonCharge(),
      playSkybreakStorm: () => this.sound.playSkybreakStorm()
    };
  }

  private handleBossRushWaveCleared(): void {
    if (this.bossRushWave === 10) {
      // V1.6 死斗场第 10 战击杀瓦尔戈斯：追加 +35 魂晶（总计 170）、解锁徽章与残页 28、记录 10 连战最佳耗时
      this.metaSave.shards += 35;
      this.valgothDefeated = true;
      this.bossRushCanExtend10 = false;
      this.sound.playTrueDawnBell();
      triggerValgothDawnFx(this.valgothArena);
      this.unlockLorePage('page_28', true);
      this.grantUnlock('valgoth_slayer', '🔓 永久解锁终章徽章【裂穹弑主】：在死斗场击败第 10 层裂穹盲主·瓦尔戈斯');
      const prevBest10 = this.metaSave.bestBossRush10Sec ?? 0;
      const clearSec10 = Math.max(0.1, Number(this.elapsedSeconds.toFixed(2)));
      if (prevBest10 <= 0 || clearSec10 < prevBest10) {
        this.metaSave.bestBossRush10Sec = clearSec10;
      }
      saveMetaData(this.metaSave);
      this.runEndedCommitted = true;
      this.spawnFloatingText(this.player.x, this.player.y - 48, '🌅 裂穹全通! 💎+35', '#ffe8a3', 1.45);
      this.emitHud();
      this.setPhase('victory');
      return;
    }

    // V1.6 死斗场第 9 战胜利且已解锁 valgoth_slayer 或本局持有盲主雷印：弹出第 10 战延伸抉择
    if (
      this.bossRushWave === 9 &&
      (this.hasUnlock('valgoth_slayer') || (this.player.upgrades.valgoth_brand ?? 0) > 0)
    ) {
      this.bossRushCanExtend10 = true;
      this.setPhase('s9_storm_choice');
      this.emitHud();
      return;
    }

    const isFinalWave = this.bossRushWave >= this.bossRushTotal;
    // 每胜 1 战 +10 魂晶，全通（第 9 战）额外 +45 魂晶（单局满额 135 魂晶）
    const waveShards = 10 + (isFinalWave ? 45 : 0);
    this.metaSave.shards += waveShards;

    if (isFinalWave) {
      // 不污染主线进度：不改 bestStage / victories / maxAscensionCleared / heroVictories / act1Cleared / act2Cleared / endingsUnlocked
      this.metaSave.bossRushClears = (this.metaSave.bossRushClears ?? 0) + 1;
      const prevBest = this.metaSave.bestBossRushSec ?? 0;
      const clearSec = Math.max(0.1, Number(this.elapsedSeconds.toFixed(2)));
      if (prevBest <= 0 || clearSec < prevBest) {
        this.metaSave.bestBossRushSec = clearSec;
      }
      saveMetaData(this.metaSave);
      this.runEndedCommitted = true;
      this.spawnFloatingText(this.player.x, this.player.y - 48, `🏆 死斗全通! 💎+${waveShards}`, '#ffe066', 1.4);
      this.emitHud();
      this.setPhase('victory');
      return;
    }

    saveMetaData(this.metaSave);
    // 回 35% 最大生命 + 15 心智（上限 100）
    const healAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.35));
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
    this.shiftSanity(15, { ignoreCalm: true, quiet: true });
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 44,
      `第 ${this.bossRushWave} 战胜! 💎+10 / +${healAmt} HP / +15 心智`,
      '#7bf5ff',
      1.2
    );
    this.enterBossRushWave(this.bossRushWave + 1, 1);
  }

  public getRunSeed(): string {
    return this.runSeed;
  }

  /** V1.3 P2 获取当前账号已解锁的最高可挑战星蚀阶数（首次通关第 9 层解锁星蚀 I，逐阶推进至 V） */
  public getUnlockedMaxAscension(): number {
    if ((this.metaSave.victories ?? 0) <= 0) return 0;
    const cleared = this.metaSave.maxAscensionCleared ?? 0;
    return Math.min(5, Math.max(1, cleared + 1));
  }

  /** V1.3 P2 独立重置 Tier 1~3 遗物解锁（保留魂晶、天赋、武器等级、禁械等级与星蚀阶数） */
  public resetRelicUnlocksOnly(): void {
    const tierIds = new Set<string>();
    for (const id of UPGRADE_ITEM_IDS) {
      const cfg = UPGRADE_ITEM_CONFIGS[id];
      if (cfg.unlockId && cfg.unlockTier && cfg.unlockTier >= 1 && cfg.unlockTier <= 3) {
        tierIds.add(cfg.unlockId);
      }
    }
    this.metaSave.unlocks = (this.metaSave.unlocks ?? []).filter((u) => !tierIds.has(u));
    this.metaSave.catDenVisits = 0;
    this.metaSave.shrineInteractions = 0;
    this.metaSave.shrineBloodSacrifices = 0;
    this.metaSave.flawlessRoomsCleared = 0;
    this.metaSave.cursedRoomsCleared = 0;
    saveMetaData(this.metaSave);
    this.emitHud();
  }

  /** R9 生成誓约自选面板预演用的新种子 */
  public generatePreviewSeed(): string {
    return generateRunSeed();
  }

  /** R9 与 initNewRun 严格同源的今日星象被禁流派预览（使用同一 fork('ban') 逻辑） */
  public previewBannedArchetype(seed: string): ItemArchetype | null {
    const normalized = normalizeSeedInput(seed) || seed;
    if (!normalized) return null;
    const banRng = createSeededRng(normalized).fork('ban');
    return BANNABLE_ARCHETYPES[Math.floor(banRng.next() * BANNABLE_ARCHETYPES.length)] ?? null;
  }

  /** R9 查询当前局内生效的今日星象禁用流派（营地未开局时返回 null） */
  public getCurrentBannedArchetype(): ItemArchetype | null {
    return this.phase !== 'lobby' ? this.bannedArchetype : null;
  }

  private forkRng(salt: string): SeededRng {
    return this.runRng.fork(salt);
  }

  public getIsDailyRun(): boolean {
    return this.isDailyRun;
  }

  public hasSavedRun(slot: SaveSlotId = 'normal'): RunSaveData | null {
    return loadRunData(slot);
  }

  public loadAllRunSlots(): { normal: RunSaveData | null; daily: RunSaveData | null } {
    return loadAllRunSlots();
  }

  public resumeSavedRun(slot: SaveSlotId = 'normal'): boolean {
    const saved = loadRunData(slot);
    if (!saved) return false;
    this.sound.unlock();

    this.isBossRush = false;
    this.bossRushWave = 0;
    this.bossRushPendingSpawn = false;
    this.activeSaveSlot = slot;
    this.selectedCatVariant = saved.catVariant;
    this.elapsedSeconds = saved.elapsedSeconds;
    this.endlessMode = saved.endlessMode;
    // V4.0a 复原局内模式与随机轮回 Boss 顺序（旧档缺失时明确默认 story）
    this.gameMode = saved.gameMode === 'random' ? 'random' : 'story';
    this.randomBossOrder =
      this.gameMode === 'random' && Array.isArray(saved.randomBossOrder)
        ? saved.randomBossOrder.filter((id): id is EnemyId => id in ENEMY_CONFIGS)
        : [];
    this.runSeed = saved.runSeed || saved.stage.seed || generateRunSeed();
    this.runRng = createSeededRng(this.runSeed);
    const flags = saved.runFlags ?? {};
    const readCounter = (k: string): number =>
      typeof flags[k] === 'number' && Number.isFinite(flags[k] as number)
        ? Math.max(0, Math.floor(flags[k] as number))
        : 0;
    this.rngCounters = {
      chest: readCounter('rng_chest'),
      crate: readCounter('rng_crate'),
      drop: readCounter('rng_drop'),
      combat: readCounter('rng_combat'),
      gaze: readCounter('rng_gaze'),
      event: readCounter('rng_event'),
      levelup: readCounter('rng_levelup')
    };
    this.firstFloorCombatHintShown = Boolean(flags.hint_f1_combat);
    // R4 誓约与今日星象复原（旧档缺失时明确默认 none / null）
    const rawVow = flags.activeVow;
    this.activeVowId = typeof rawVow === 'string' && rawVow in VOW_CONFIGS ? (rawVow as VowId) : 'none';
    const rawBan = flags.bannedArchetype;
    this.bannedArchetype =
      typeof rawBan === 'string' && rawBan in ARCHETYPE_META ? (rawBan as ItemArchetype) : null;
    // R5a 潮汐相位复原（旧档缺失时明确默认 ebb / 0）
    const rawTide = flags.tidePhase;
    this.tidePhase = rawTide === 'ebb' || rawTide === 'rising' || rawTide === 'high' ? rawTide : 'ebb';
    const rawTideTimer = Number(flags.tideTimer);
    this.tideTimer = Number.isFinite(rawTideTimer) && rawTideTimer >= 0 ? rawTideTimer : 0;
    // R5b 沉眠之茧活体墙与逆星中枢抉择复原（旧档缺失时明确给默认值）
    this.cocoonSealActive = Boolean(flags.cocoonSealActive);
    this.cocoonSealed = Boolean(flags.cocoonSealed);
    const rawCocoonTimer = Number(flags.cocoonSealTimer);
    this.cocoonSealTimer = Number.isFinite(rawCocoonTimer) && rawCocoonTimer >= 0 ? rawCocoonTimer : 0;
    const rawCocoonMax = Number(flags.cocoonSealMaxHp);
    this.cocoonSealMaxHp = Number.isFinite(rawCocoonMax) && rawCocoonMax > 0 ? rawCocoonMax : 120;
    const rawCocoonHp = Number(flags.cocoonSealHp);
    this.cocoonSealHp = Number.isFinite(rawCocoonHp) && rawCocoonHp >= 0 ? rawCocoonHp : (this.cocoonSealed ? this.cocoonSealMaxHp : 0);
    this.cocoonHitCooldown = 0;
    this.observatorySpared = typeof flags.observatorySpared === 'boolean' ? flags.observatorySpared : null;
    this.observatoryEventDone = Boolean(flags.observatoryEventDone);
    const rawShopStage = Number(flags.shopDiscountStage);
    this.shopDiscountStage = Number.isFinite(rawShopStage) && rawShopStage > 0 ? Math.floor(rawShopStage) : 0;
    const rawShopTimer = Number(flags.shopDiscountTimer);
    this.shopDiscountTimer = Number.isFinite(rawShopTimer) && rawShopTimer > 0 ? rawShopTimer : 0;
    const rawCatBlessStage = Number(flags.catBlessingStage);
    this.catBlessingStage = Number.isFinite(rawCatBlessStage) && rawCatBlessStage > 0 ? Math.floor(rawCatBlessStage) : 0;
    const rawReforgeStage = Number(flags.actVowReforgedStage);
    this.actVowReforgedStage = Number.isFinite(rawReforgeStage) && rawReforgeStage > 0 ? Math.floor(rawReforgeStage) : 0;
    const rawFishShopStage = Number(flags.shopFishBoughtStage);
    this.shopFishBoughtStage = Number.isFinite(rawFishShopStage) && rawFishShopStage > 0 ? Math.floor(rawFishShopStage) : 0;
    const rawForgeStage = Number(flags.shopForgeStage);
    this.shopForgeStage = Number.isFinite(rawForgeStage) && rawForgeStage > 0 ? Math.floor(rawForgeStage) : 0;
    const rawForgeCount = Number(flags.shopForgeCount);
    this.shopForgeCount = Number.isFinite(rawForgeCount) && rawForgeCount > 0 ? Math.floor(rawForgeCount) : 0;
    const rawBlindStage = Number(flags.shopBlindStage);
    this.shopBlindStage = Number.isFinite(rawBlindStage) && rawBlindStage > 0 ? Math.floor(rawBlindStage) : 0;
    const rawRelicRun = Number(flags.shopRelicBoughtRun);
    this.shopRelicBoughtRun = Number.isFinite(rawRelicRun) && rawRelicRun > 0 ? Math.floor(rawRelicRun) : 0;
    const rawRelicStage = Number(flags.shopRelicBoughtStage);
    this.shopRelicBoughtStage = Number.isFinite(rawRelicStage) && rawRelicStage > 0 ? Math.floor(rawRelicStage) : 0;
    const rawIncenseStage = Number(flags.shopIncenseStage);
    this.shopIncenseStage = Number.isFinite(rawIncenseStage) && rawIncenseStage > 0 ? Math.floor(rawIncenseStage) : 0;
    const rawHealStage = Number(flags.shopHealStage);
    this.shopHealStage = Number.isFinite(rawHealStage) && rawHealStage > 0 ? Math.floor(rawHealStage) : 0;
    const rawHealCount = Number(flags.shopHealCount);
    this.shopHealCount = Number.isFinite(rawHealCount) && rawHealCount > 0 ? Math.floor(rawHealCount) : 0;
    const rawKeyStage = Number(flags.shopKeyStage);
    this.shopKeyStage = Number.isFinite(rawKeyStage) && rawKeyStage > 0 ? Math.floor(rawKeyStage) : 0;
    const rawKeyCount = Number(flags.shopKeyCount);
    this.shopKeyCount = Number.isFinite(rawKeyCount) && rawKeyCount > 0 ? Math.floor(rawKeyCount) : 0;
    const rawCatnipStage = Number(flags.shopCatnipStage);
    this.shopCatnipStage = Number.isFinite(rawCatnipStage) && rawCatnipStage > 0 ? Math.floor(rawCatnipStage) : 0;
    const rawRecycleStage = Number(flags.shopRecycleStage);
    this.shopRecycleStage = Number.isFinite(rawRecycleStage) && rawRecycleStage > 0 ? Math.floor(rawRecycleStage) : 0;
    const rawRecycleCount = Number(flags.shopRecycleCount);
    this.shopRecycleCount = Number.isFinite(rawRecycleCount) && rawRecycleCount > 0 ? Math.floor(rawRecycleCount) : 0;
    const rawCatDenFishStage = Number(flags.catDenFishStage);
    this.catDenFishStage = Number.isFinite(rawCatDenFishStage) && rawCatDenFishStage > 0 ? Math.floor(rawCatDenFishStage) : 0;
    const rawHearthCounter = Number(flags.hearthRoomCounter);
    this.hearthRoomCounter = Number.isFinite(rawHearthCounter) && rawHearthCounter > 0 ? Math.floor(rawHearthCounter) : 0;
    const rawCatBellCd = Number(flags.catBellRoomCooldown);
    this.catBellRoomCooldown = Number.isFinite(rawCatBellCd) && rawCatBellCd > 0 ? Math.floor(rawCatBellCd) : 0;
    const rawVowTier = Number(flags.vowTier);
    this.vowTier = rawVowTier === 2 || rawVowTier === 3 ? rawVowTier : 1;
    const rawObsRerolls = Number(flags.obsFreeRerolls);
    this.obsFreeRerolls = Number.isFinite(rawObsRerolls) && rawObsRerolls > 0 ? Math.floor(rawObsRerolls) : 0;
    const rawBmStage = Number(flags.shopBlackMarketStage);
    this.shopBlackMarketStage = Number.isFinite(rawBmStage) && rawBmStage > 0 ? Math.floor(rawBmStage) : 0;
    const rawAsc = Number(flags.ascensionLevel);
    this.ascensionLevel = Number.isFinite(rawAsc) && rawAsc > 0 ? Math.min(5, Math.floor(rawAsc)) : 0;
    this.bossFirstControlImmuneUsed = Boolean(flags.bossFirstControlImmuneUsed);
    const rawValgothStrikes = Number(flags.valgothStrikeCount);
    this.valgothStrikeCount = Number.isFinite(rawValgothStrikes) && rawValgothStrikes > 0 ? Math.floor(rawValgothStrikes) : 0;
    const savedDb = saved.damageBreakdown;
    const safeDmg = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
    this.damageBreakdown = {
      weapon: safeDmg(savedDb?.weapon),
      storm: safeDmg(savedDb?.storm),
      fire: safeDmg(savedDb?.fire),
      tech: safeDmg(savedDb?.tech),
      cat: safeDmg(savedDb?.cat),
      other: safeDmg(savedDb?.other)
    };
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.valgothBrandTimer = 0;
    this.emberHeatStacks = 0;
    this.emberTempShield = 0;
    this.stormLeapTimer = 0;
    this.stormStandTimer = 0;
    this.stormLeashSanTimer = 0;
    this.stormCdRefundUsed = false;
    this.stormTrailTimer = 0;
    this.stormTrailTickTimer = 0;
    this.obsOverclockStacks = 0;
    this.sanityDrainAccum = 0;
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.lockedChestHintTimer = 0;
    this.shatteredPulseTimer = 0;
    this.sanityWhisperTimer = 10;
    this.resetWave2State();
    this.stageMemoryTimer = 0;
    this.stageMemoryKind = null;
    this.isDailyRun = slot === 'daily' ? true : Boolean(saved.isDailyRun);
    this.hitStopUntilMs = 0;
    this.trauma = 0;
    this.stage = saved.stage;
    this.sound.setStageContext(this.stage.stageNumber);
    this.combatRng = this.forkRng(
      `combat:${this.stage.stageNumber}:${this.stage.currentRoomKey}:${++this.rngCounters.combat}`
    );
    for (const r of Object.values(this.stage.rooms)) {
      r.traps = r.traps ?? [];
      r.eventUsed = Boolean(r.eventUsed);
      r.locked = Boolean(r.locked);
      r.objective = r.objective ?? null;
    }
    this.runEndedCommitted = false;
    this.bossAlertTimer = 0;
    this.bossAlertText = null;
    this.mouseFiring = false;
    this.portalArmTimer = 0.6;
    this.roomTransitionGrace = 0.3;

    const restoredHeroSkillCd = Number.isFinite(saved.heroSkillCd) ? Math.max(0, saved.heroSkillCd!) : 0;
    const restoredCatSkillCd = Number.isFinite(saved.catSkillCd) ? Math.max(0, saved.catSkillCd!) : 0;
    const restoredTechSkillCd = Number.isFinite(saved.techSkillCd) ? Math.max(0, saved.techSkillCd!) : 0;

    this.player = {
      ...saved.player,
      hurtRageTimer: 0,
      gold: Number.isFinite(saved.player.gold) ? Math.max(0, Math.floor(saved.player.gold!)) : 0,
      keys: Number.isFinite(saved.player.keys) ? Math.max(0, Math.floor(saved.player.keys!)) : 1,
      driedFish: Number.isFinite(saved.player.driedFish) ? Math.max(0, Math.floor(saved.player.driedFish!)) : 0,
      sanity: Number.isFinite(saved.player.sanity) ? Math.max(0, Math.min(100, Math.round(saved.player.sanity!))) : 100,
      calmTimer: Number.isFinite(saved.player.calmTimer) ? Math.max(0, saved.player.calmTimer!) : 0,
      forgeDamageBonus: Number.isFinite(saved.player.forgeDamageBonus) ? Math.max(0, saved.player.forgeDamageBonus!) : 0,
      pendingLevelUps: Number.isFinite(saved.player.pendingLevelUps) ? Math.max(0, Math.floor(saved.player.pendingLevelUps!)) : 0,
      skillCooldown: restoredHeroSkillCd,
      catSkillCooldown: restoredCatSkillCd,
      upgrades: {
        ...this.createEmptyUpgrades(),
        ...(saved.player.upgrades ?? {})
      }
    };
    this.cat = { ...saved.cat };
    this.bossEchoes = Array.isArray(saved.bossEchoes) ? [...saved.bossEchoes] : [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.orbitBlades = {
      angle: 0,
      cooldowns: Array(this.player.upgrades.orbit_shield ?? 0).fill(0)
    };
    this.playerInPoison = false;
    this.silkZones = [];
    this.empBursts = [];
    this.prismBeams = [];
    this.tideWaves = [];
    this.playerInSilk = false;
    this.playerTideSlowTimer = 0;
    this.dashGhosts = [];
    this.heroNovaFx = [];
    this.lightnings = [];
    this.novas = [];
    this.catPawPrints = [];
    this.decals.clear();
    this.footstepDistAcc = 0;
    this.particles = [];
    this.floatingTexts = [];

    this.enemies = saved.enemies.map((e) => ({
      uid: this.uidCounter++,
      configId: e.configId,
      x: e.x,
      y: e.y,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: e.hp,
      maxHp: e.maxHp,
      speed: e.speed,
      damage: e.damage,
      radius: e.radius,
      scale: e.scale,
      xpValue: e.xpValue,
      knockbackResist: e.knockbackResist,
      hitFlashTimer: 0,
      animOffset: this.vfxRng.next() * 10,
      isBoss: e.isBoss,
      isElite: e.isElite,
      ...(e.affix ? { affix: e.affix } : {}),
      ...(e.secondAffix ? { secondAffix: e.secondAffix } : {})
    }));

    this.pickups = saved.pickups.map((p) => ({
      uid: this.uidCounter++,
      kind: p.kind,
      x: p.x,
      y: p.y,
      value: p.value,
      magnetized: false,
      bobOffset: this.vfxRng.next() * Math.PI * 2
    }));

    this.camX = this.player.x;
    this.camY = this.player.y;
    // 恢复本局机制状态（静默同步已有协同与猫裔共鸣，避免读档瞬间满屏刷屏）
    this.activeSynergyIds = [];
    this.checkSynergies(true);
    this.catResonanceNotified = this.isCatResonanceActive();
    this.heroGuardTimer = Number.isFinite(saved.heroGuardTimer) ? Math.max(0, saved.heroGuardTimer!) : 0;
    this.knightRiposteCd = 0;
    this.rangerHitStreak = 0;
    this.rangerStreakTimer = 0;
    this.rangerGaleTimer = 0;
    this.heroSkillCd = restoredHeroSkillCd;
    this.dashTimer = Number.isFinite(saved.dashTimer) ? Math.max(0, saved.dashTimer!) : 0;
    this.catSkillCd = restoredCatSkillCd;
    this.techSkillCd = restoredTechSkillCd;
    this.heroSkillBuffer = 0;
    this.catSkillBuffer = 0;
    this.techSkillBuffer = 0;
    this.roomDamaged = Boolean(saved.roomDamaged);
    this.roomObjectiveFailed = Boolean(saved.roomObjectiveFailed);
    this.techSystem.reset();
    if (saved.alignment !== undefined || saved.alignmentTier !== undefined || saved.obelisk !== undefined) {
      this.eldritchSystem.restoreSnapshot({
        alignment: saved.alignment,
        lastTier: saved.alignmentTier,
        obelisk: saved.obelisk ?? null
      });
    } else {
      this.eldritchSystem.resetRun();
    }
    this.roomTimer = Number.isFinite(saved.roomTimer) ? Math.max(0, saved.roomTimer!) : 0;
    this.moonSealUsed = Boolean(saved.moonSealUsed);
    this.echoBellTimer = Number.isFinite(saved.echoBellTimer) ? Math.max(0, saved.echoBellTimer!) : 0;
    this.bossPhaseMap.clear();
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.victoryAfterLevelUps = false;
    this.act1ClearAfterLevelUps = false;
    this.act2ClearAfterLevelUps = false;
    this.stageModifier = null;
    if (this.endlessMode) this.rollStageModifier();

    // 复原圣烛状态：严禁伪造 80/80 中间态
    const resumedRoom = this.getCurrentRoom();
    // V2.0 复原活体古神纠缠、哑剧面具记忆与当前房型机关变体
    this.v2Rng = this.forkRng(`v2:${this.stage.stageNumber}:${resumedRoom.key}`);
    const rawHauntIds = typeof flags.hauntIds === 'string' ? flags.hauntIds : '';
    const parsedHaunts = rawHauntIds
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is HauntId => s in HAUNT_DEFS);
    this.hauntSystem.restore(parsedHaunts);
    this.v2RelicRuntime.resetRun();
    const rawLastMech = typeof flags.lastPickedMechRelic === 'string' ? flags.lastPickedMechRelic.trim() : '';
    this.v2RelicRuntime.setLastPickedMechRelic(
      rawLastMech && rawLastMech in UPGRADE_ITEM_CONFIGS ? (rawLastMech as UpgradeItemId) : null
    );
    const isResumedCombatLike =
      resumedRoom.type === 'combat' || resumedRoom.type === 'boss' || resumedRoom.type === 'cursed';
    this.roomVariants.enterRoom(
      resumedRoom.type === 'combat' ? resumedRoom.combatVariant : null,
      resumedRoom.width,
      resumedRoom.height,
      resumedRoom.cleared,
      () => this.v2Rng.next(),
      this.stage.stageNumber
    );
    this.hauntSystem.enterRoom(
      isResumedCombatLike && !resumedRoom.cleared,
      resumedRoom.width,
      resumedRoom.height,
      () => this.v2Rng.next()
    );
    // V4.0a 复原未清随机 Boss 房的词缀与跨界剧场
    this.activeBossMutators = [];
    this.activeBossArenaTag = '';
    this.activeBossArenaBossId = '';
    if (resumedRoom.type === 'boss' && !resumedRoom.cleared) {
      const rawMuts = typeof flags.activeBossMutators === 'string' ? flags.activeBossMutators : '';
      this.activeBossMutators = rawMuts
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is BossMutatorId => s in BOSS_MUTATOR_DEFS);
      this.activeBossArenaTag = typeof flags.activeBossArenaTag === 'string' ? flags.activeBossArenaTag : '';
      const rawArenaId = typeof flags.activeBossArenaBossId === 'string' ? flags.activeBossArenaBossId.trim() : '';
      if (rawArenaId && rawArenaId in ENEMY_CONFIGS && rawArenaId !== 'boss_valgoth') {
        this.activeBossArenaBossId = rawArenaId as EnemyId;
        this.bossArenas.initForBoss(this.activeBossArenaBossId, resumedRoom.width, resumedRoom.height);
      }
    }
    this.v2PrevPlayerX = this.player.x;
    this.v2PrevPlayerY = this.player.y;
    // V2.1 复原已拆解唯一遗物、镀金列表与局内无槽属性补给
    this.v21RelicRuntime.resetRun();
    this.scrappedRelicIds = new Set(
      (typeof flags.scrappedRelics === 'string' ? flags.scrappedRelics : '')
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is UpgradeItemId => s in UPGRADE_ITEM_CONFIGS)
    );
    this.gildedRelicIds = new Set(
      (typeof flags.gildedRelics === 'string' ? flags.gildedRelics : '')
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is UpgradeItemId => s in UPGRADE_ITEM_CONFIGS)
    );
    const rawGildStage = Number(flags.shopGildStage);
    this.shopGildStage = Number.isFinite(rawGildStage) && rawGildStage > 0 ? Math.floor(rawGildStage) : 0;
    const rawGildCount = Number(flags.shopGildCount);
    this.shopGildCount = Number.isFinite(rawGildCount) && rawGildCount > 0 ? Math.floor(rawGildCount) : 0;
    this.runSupplyBuffs = { dmgFlat: 0, fireMult: 1, speedFlat: 0, maxHpFlat: 0, catDmgMult: 1 };
    if (typeof flags.runSupply === 'string' && flags.runSupply) {
      try {
        const parsed = JSON.parse(flags.runSupply) as Partial<RunSupplyBuffs>;
        this.runSupplyBuffs = {
          dmgFlat: Number.isFinite(Number(parsed.dmgFlat)) ? Number(parsed.dmgFlat) : 0,
          fireMult: Number.isFinite(Number(parsed.fireMult)) && Number(parsed.fireMult) > 0 ? Number(parsed.fireMult) : 1,
          speedFlat: Number.isFinite(Number(parsed.speedFlat)) ? Number(parsed.speedFlat) : 0,
          maxHpFlat: Number.isFinite(Number(parsed.maxHpFlat)) ? Number(parsed.maxHpFlat) : 0,
          catDmgMult: Number.isFinite(Number(parsed.catDmgMult)) && Number(parsed.catDmgMult) > 0 ? Number(parsed.catDmgMult) : 1
        };
      } catch { /* ignore corrupted legacy supply */ }
    }
    if (saved.roomCandle !== undefined) {
      this.roomCandle = saved.roomCandle ? { ...saved.roomCandle } : null;
    } else if (this.roomObjectiveFailed) {
      this.roomCandle = null;
    } else if (!resumedRoom.cleared && resumedRoom.objective?.kind === 'guard') {
      this.roomCandle = { x: 0, y: 0, hp: 110, maxHp: 110, flash: 0 };
    } else {
      this.roomCandle = null;
    }

    if (
      saved.phaseBeforeSave === 'levelup' &&
      Array.isArray(saved.pendingChoices) &&
      saved.pendingChoices.length > 0
    ) {
      this.currentLevelChoices = saved.pendingChoices.map((c) => ({ ...c }));
      this.setPhase('levelup');
      this.callbacks.onLevelUpChoices(this.currentLevelChoices);
    } else if (saved.phaseBeforeSave === 'act1_clear') {
      this.currentLevelChoices = [];
      this.setPhase('act1_clear');
    } else if (saved.phaseBeforeSave === 'act2_clear') {
      this.currentLevelChoices = [];
      this.setPhase('act2_clear');
    } else {
      this.currentLevelChoices = [];
      this.setPhase('playing');
      this.sayCat('喵~继续探险!');
    }
    this.emitHud();
    return true;
  }

  /**
   * 无尽模式：首次通关后，第 4 层起每层随机生效一条挑战规则
   */
  private rollStageModifier(): void {
    if (!this.hasUnlock('first_victory')) {
      this.stageModifier = null;
      return;
    }
    const modRng = this.forkRng(`modifier:${this.stage.stageNumber}`);
    this.stageModifier = ENDLESS_MODIFIERS[Math.floor(modRng.next() * ENDLESS_MODIFIERS.length)] ?? null;
  }

  public saveCurrentRun(): boolean {
    if (this.isBossRush) return false;
    if (
      this.phase !== 'playing' &&
      this.phase !== 'paused' &&
      this.phase !== 'levelup' &&
      this.phase !== 'act1_clear' &&
      this.phase !== 'act2_clear'
    ) {
      return false;
    }
    if (!this.player || this.player.hp <= 0) return false;

    const curRoom = this.getCurrentRoom();
    curRoom.savedPickups = this.pickups.map((p) => ({
      kind: p.kind,
      x: Math.round(p.x),
      y: Math.round(p.y),
      value: p.value
    }));

    const eldritchSnap = this.eldritchSystem.getSnapshot();
    const pendingChoices =
      this.phase === 'levelup' && this.currentLevelChoices.length > 0
        ? this.currentLevelChoices.map((c) => ({ ...c }))
        : undefined;

    const payload: RunSaveData = {
      version: 2,
      savedAt: Date.now(),
      slot: this.activeSaveSlot,
      heroId: this.player.heroId,
      catVariant: this.cat.variant,
      elapsedSeconds: this.elapsedSeconds,
      endlessMode: this.endlessMode,
      gameMode: this.gameMode,
      ...(this.randomBossOrder.length > 0 ? { randomBossOrder: [...this.randomBossOrder] } : {}),
      runSeed: this.runSeed,
      isDailyRun: this.isDailyRun,
      bossEchoes: [...this.bossEchoes],
      stage: this.stage,
      player: { ...this.player },
      cat: { ...this.cat },
      roomTimer: this.roomTimer,
      roomDamaged: this.roomDamaged,
      roomObjectiveFailed: this.roomObjectiveFailed,
      roomCandle: this.roomCandle ? { ...this.roomCandle } : null,
      moonSealUsed: this.moonSealUsed,
      echoBellTimer: this.echoBellTimer,
      heroSkillCd: this.heroSkillCd,
      catSkillCd: this.catSkillCd,
      techSkillCd: this.techSkillCd,
      heroGuardTimer: this.heroGuardTimer,
      dashTimer: this.dashTimer,
      alignment: eldritchSnap.alignment,
      alignmentTier: eldritchSnap.lastTier,
      obelisk: eldritchSnap.obelisk,
      phaseBeforeSave: this.phase,
      pendingChoices,
      runFlags: {
        rng_chest: this.rngCounters.chest,
        rng_crate: this.rngCounters.crate,
        rng_drop: this.rngCounters.drop,
        rng_combat: this.rngCounters.combat,
        rng_gaze: this.rngCounters.gaze,
        rng_event: this.rngCounters.event,
        rng_levelup: this.rngCounters.levelup,
        hint_f1_combat: this.firstFloorCombatHintShown,
        activeVow: this.activeVowId,
        ...(this.bannedArchetype ? { bannedArchetype: this.bannedArchetype } : {}),
        tidePhase: this.tidePhase,
        tideTimer: Number(this.tideTimer.toFixed(2)),
        cocoonSealActive: this.cocoonSealActive,
        cocoonSealed: this.cocoonSealed,
        cocoonSealTimer: Number(this.cocoonSealTimer.toFixed(2)),
        cocoonSealHp: Math.round(this.cocoonSealHp),
        cocoonSealMaxHp: this.cocoonSealMaxHp,
        ...(this.observatorySpared !== null ? { observatorySpared: this.observatorySpared } : {}),
        observatoryEventDone: this.observatoryEventDone,
        shopDiscountStage: this.shopDiscountStage,
        shopDiscountTimer: Number(this.shopDiscountTimer.toFixed(2)),
        catBlessingStage: this.catBlessingStage,
        actVowReforgedStage: this.actVowReforgedStage,
        shopFishBoughtStage: this.shopFishBoughtStage,
        shopForgeStage: this.shopForgeStage,
        shopForgeCount: this.shopForgeCount,
        shopBlindStage: this.shopBlindStage,
        shopRelicBoughtRun: this.shopRelicBoughtRun,
        shopRelicBoughtStage: this.shopRelicBoughtStage,
        shopIncenseStage: this.shopIncenseStage,
        shopHealStage: this.shopHealStage,
        shopHealCount: this.shopHealCount,
        shopKeyStage: this.shopKeyStage,
        shopKeyCount: this.shopKeyCount,
        shopCatnipStage: this.shopCatnipStage,
        shopRecycleStage: this.shopRecycleStage,
        shopRecycleCount: this.shopRecycleCount,
        catDenFishStage: this.catDenFishStage,
        hearthRoomCounter: this.hearthRoomCounter,
        catBellRoomCooldown: this.catBellRoomCooldown,
        vowTier: this.vowTier,
        obsFreeRerolls: this.obsFreeRerolls,
        shopBlackMarketStage: this.shopBlackMarketStage,
        ascensionLevel: this.ascensionLevel,
        bossFirstControlImmuneUsed: this.bossFirstControlImmuneUsed,
        valgothStrikeCount: this.valgothStrikeCount,
        hauntIds: this.hauntSystem.getIds().join(','),
        lastPickedMechRelic: this.v2RelicRuntime.getLastPickedMechRelic() ?? '',
        scrappedRelics: Array.from(this.scrappedRelicIds).join(','),
        gildedRelics: Array.from(this.gildedRelicIds).join(','),
        shopGildStage: this.shopGildStage,
        shopGildCount: this.shopGildCount,
        runSupply: JSON.stringify(this.runSupplyBuffs),
        activeBossMutators: this.activeBossMutators.join(','),
        activeBossArenaTag: this.activeBossArenaTag,
        activeBossArenaBossId: this.activeBossArenaBossId
      },
      damageBreakdown: { ...this.damageBreakdown },
      enemies: this.enemies.slice(0, 120).map((e) => ({
        configId: e.configId,
        x: Math.round(e.x),
        y: Math.round(e.y),
        hp: e.hp,
        maxHp: e.maxHp,
        speed: e.speed,
        damage: e.damage,
        radius: e.radius,
        scale: e.scale,
        xpValue: e.xpValue,
        knockbackResist: e.knockbackResist,
        isBoss: e.isBoss,
        isElite: e.isElite,
        ...(e.affix ? { affix: e.affix } : {}),
        ...(e.secondAffix ? { secondAffix: e.secondAffix } : {})
      })),
      pickups: curRoom.savedPickups
    };
    return saveRunData(payload, this.activeSaveSlot);
  }

  public getMetaSave(): MetaSaveData {
    return this.metaSave;
  }

  public upgradeMetaTalent(talentId: MetaTalentId): boolean {
    const cfg = META_TALENT_CONFIGS.find((t) => t.id === talentId);
    if (!cfg) return false;
    const curLv = this.metaSave.talents[talentId] ?? 0;
    if (curLv >= cfg.maxLevel) return false;
    const cost = getTalentUpgradeCost(cfg, curLv);
    if (this.metaSave.shards < cost) return false;

    this.metaSave.shards -= cost;
    this.metaSave.talents[talentId] = curLv + 1;
    saveMetaData(this.metaSave);
    this.sound.playLevelUp();
    return true;
  }

  /** R11.5 读取指定英雄专属武器的局外等级（0~5） */
  public getHeroWeaponLevel(heroId: string = this.player?.heroId ?? this.selectedHeroId): number {
    if (heroId !== 'knight' && heroId !== 'ranger' && heroId !== 'mage') return 0;
    const raw = this.metaSave.weaponLevels?.[heroId] ?? 0;
    return Number.isFinite(raw) ? Math.max(0, Math.min(5, Math.floor(raw))) : 0;
  }

  /** R11.5 在魂晶祭坛「英雄武备」页签消耗魂晶升级专属武器 */
  public upgradeHeroWeapon(heroId: HeroWeaponId): boolean {
    const cfg = HERO_WEAPON_META_CONFIGS[heroId];
    if (!cfg) return false;
    const curLv = this.getHeroWeaponLevel(heroId);
    if (curLv >= cfg.maxLevel) return false;
    const cost = getHeroWeaponUpgradeCost(curLv);
    if (cost <= 0 || this.metaSave.shards < cost) return false;

    this.metaSave.shards -= cost;
    this.metaSave.weaponLevels = {
      ...(this.metaSave.weaponLevels ?? {}),
      [heroId]: curLv + 1
    };
    saveMetaData(this.metaSave);
    this.sound.playLevelUp();
    this.emitHud();
    return true;
  }

  /** V1.9 读取英雄武器铭刻词条（仅 Lv.1+ 生效） */
  public getHeroWeaponEngrave(heroId: string = this.player?.heroId ?? this.selectedHeroId): WeaponEngraveId | null {
    if (heroId !== 'knight' && heroId !== 'ranger' && heroId !== 'mage') return null;
    if (this.getHeroWeaponLevel(heroId) < 1) return null;
    const val = this.metaSave.weaponEngravings?.[heroId];
    return val === 'keen' || val === 'ember' || val === 'storm' ? val : null;
  }

  /** V1.9 在东翼「淬烬铁匠铺」切换英雄武器铭刻（Lv.1+ 免费） */
  public setHeroWeaponEngrave(heroId: HeroWeaponId, engraveId: WeaponEngraveId): boolean {
    if (this.getHeroWeaponLevel(heroId) < 1) return false;
    this.metaSave.weaponEngravings = {
      ...(this.metaSave.weaponEngravings ?? {}),
      [heroId]: engraveId
    };
    saveMetaData(this.metaSave);
    this.sound.playUiClick();
    this.emitHud();
    return true;
  }

  /** V1.9 读取西翼「猫神祈愿龛」当前出征赐福 */
  public getActiveCatBlessing(): CatBlessingId | null {
    const val = this.metaSave.activeCatBlessing;
    return val === 'soft_paw' || val === 'fish_sense' || val === 'cat_eye' || val === 'nine_lives' ? val : null;
  }

  /** V1.9 选定猫神出征赐福（免费随时切换） */
  public setActiveCatBlessing(blessingId: CatBlessingId): void {
    this.metaSave.activeCatBlessing = blessingId;
    saveMetaData(this.metaSave);
    this.sound.playLevelUp();
    this.sayCat('喵~赐福已收下！');
    this.emitHud();
  }

  public getTechBlueprintCount(): number {
    return this.metaSave.techBlueprints ?? 0;
  }

  public getTechMetaLevel(id: UpgradeItemId): number {
    return this.metaSave.techLevels?.[id] ?? 0;
  }

  public getTechMetaStrengthMult(id: UpgradeItemId): number {
    const vowMult = this.activeVowId === 'observatory' ? 1.15 : 1;
    const tideTechMult = this.isTideStage() && this.tidePhase === 'ebb' ? 1.18 : 1;
    return getTechMetaMult(this.getTechMetaLevel(id)) * vowMult * tideTechMult;
  }

  private isTideStage(): boolean {
    return this.stage.theme === 'tide';
  }

  private getTidePhaseDuration(phase: TidePhase): number {
    return GameEngine.TIDE_DURATIONS[phase];
  }

  private updateTideCycle(dt: number): void {
    if (!this.isTideStage()) return;
    this.tideTimer += dt;
    const dur = this.getTidePhaseDuration(this.tidePhase);
    if (this.tideTimer >= dur) {
      this.tideTimer = 0;
      if (this.tidePhase === 'ebb') {
        this.tidePhase = 'rising';
        this.triggerAlert('⚠ 潮水正在漫入回廊！3 秒后进入涨潮');
        this.sound.playNova();
      } else if (this.tidePhase === 'rising') {
        this.tidePhase = 'high';
        this.triggerAlert('🌊 涨潮降临！移速 -12%，敌方弹速 +18%');
      } else {
        this.tidePhase = 'ebb';
        this.triggerAlert('✦ 落潮退去！移速 +8%，科技强度 +18%');
      }
    }
  }

  private isCocoonStage(): boolean {
    return this.stage.theme === 'cocoon';
  }

  private resetRoomCocoon(room: RoomData): void {
    if (this.isCocoonStage() && room.type === 'combat' && !room.cleared) {
      this.cocoonSealActive = true;
      this.cocoonSealed = false;
      this.cocoonSealTimer = GameEngine.COCOON_SEAL_TIME;
      this.cocoonSealHp = 0;
    } else {
      this.cocoonSealActive = false;
      this.cocoonSealed = false;
      this.cocoonSealTimer = 0;
      this.cocoonSealHp = 0;
    }
    this.cocoonHitCooldown = 0;
  }

  private triggerCocoonSeal(alertText?: string): void {
    this.cocoonSealActive = true;
    this.cocoonSealed = true;
    this.cocoonSealTimer = 0;
    this.cocoonSealHp = this.cocoonSealMaxHp;
    this.sound.playNova();
    this.triggerAlert(alertText ?? '🕸 活体岩壁已愈合出口！攻击或按 E 撕开琥珀茧膜！');
  }

  private updateCocoonSeal(dt: number): void {
    if (!this.isCocoonStage()) return;
    if (this.cocoonHitCooldown > 0) {
      this.cocoonHitCooldown = Math.max(0, this.cocoonHitCooldown - dt);
    }
    const room = this.getCurrentRoom();
    if (this.cocoonSealActive && !this.cocoonSealed) {
      if (room.cleared) {
        this.cocoonSealActive = false;
        this.cocoonSealTimer = 0;
        return;
      }
      this.cocoonSealTimer = Math.max(0, this.cocoonSealTimer - dt);
      if (this.cocoonSealTimer <= 0) {
        this.triggerCocoonSeal();
      }
      return;
    }
    if (this.cocoonSealed) {
      const halfW = room.width / 2;
      const halfH = room.height / 2;
      const nearDoor =
        (room.doors.up && Math.abs(this.player.x) <= DOOR_HALF_WIDTH + 56 && this.player.y <= -halfH + 110) ||
        (room.doors.down && Math.abs(this.player.x) <= DOOR_HALF_WIDTH + 56 && this.player.y >= halfH - 110) ||
        (room.doors.left && Math.abs(this.player.y) <= DOOR_HALF_WIDTH + 56 && this.player.x <= -halfW + 110) ||
        (room.doors.right && Math.abs(this.player.y) <= DOOR_HALF_WIDTH + 56 && this.player.x >= halfW - 110);
      const nearCenter = Math.hypot(this.player.x, this.player.y) <= 105;
      const pressingTear = this.keys.has('e') || this.isPlayerFiringNow || this.mouseFiring;
      if (pressingTear && (nearDoor || (room.cleared && nearCenter)) && this.cocoonHitCooldown <= 0) {
        this.cocoonHitCooldown = 0.28;
        this.cocoonSealHp = Math.max(0, this.cocoonSealHp - 40);
        this.sound.playHit();
        this.spawnParticles(this.player.x, this.player.y - 12, '#f59e0b', 10, 140);
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 34,
          this.cocoonSealHp > 0 ? `撕裂茧膜 -40 (${this.cocoonSealHp})` : '茧膜破裂！',
          '#fcd34d',
          1.12
        );
        if (this.cocoonSealHp <= 0) {
          this.cocoonSealed = false;
          this.cocoonSealActive = false;
          this.sound.playChest();
          this.triggerAlert('✨ 琥珀茧膜已撕裂，出口重新开启！');
        }
      }
    }
  }

  private getVowSkillCdMult(): number {
    const u = this.player?.upgrades;
    const itemCdMult = Math.pow(0.92, (u?.cinder_mantle ?? 0) + (u?.gale_feather ?? 0));
    const v21CdMult =
      this.hasSynergy('blasphemous_hound') &&
      this.getSanityValue() < 35 &&
      this.hauntSystem.activeHaunts.length > 0
        ? 0.5
        : 1;
    return (this.activeVowId === 'storm' ? 0.88 : 1) * itemCdMult * v21CdMult;
  }

  private applyVowHeal(baseAmount: number, source: 'default' | 'meat' | 'cat_den' | 'shrine' = 'default'): number {
    if (baseAmount <= 0) return 0;
    // V1.3 烬火之誓戒律：仅地图烤肉与猫窝回血减半（-50%），神龛/热汤/精英汲血全额保留
    const vowMult = this.activeVowId === 'ember' && (source === 'meat' || source === 'cat_den') ? 0.5 : 1;
    // V1.3 P2 星蚀 II 阶+：猫窝与神龛治疗效果 -25%
    const ascHealMult = this.ascensionLevel >= 2 && (source === 'cat_den' || source === 'shrine') ? 0.75 : 1;
    return Math.max(1, Math.round(baseAmount * vowMult * ascHealMult));
  }

  /** V1.3 营地「圣物契约墙」：消耗魂晶提前买断未解锁的 Tier 1~3 遗物 */
  public buyRelicUnlock(id: UpgradeItemId): boolean {
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    if (!cfg || !cfg.unlockId || !cfg.unlockShardCost || cfg.unlockShardCost <= 0) return false;
    if (this.hasUnlock(cfg.unlockId)) return false;
    if (this.metaSave.shards < cfg.unlockShardCost) return false;
    this.metaSave.shards -= cfg.unlockShardCost;
    if (!this.metaSave.unlocks) this.metaSave.unlocks = [];
    this.metaSave.unlocks.push(cfg.unlockId);
    saveMetaData(this.metaSave);
    this.sound.playLevelUp();
    this.emitHud();
    return true;
  }

  public upgradeTechMeta(id: UpgradeItemId): boolean {
    const cfg = TECH_META_CONFIGS[id];
    if (!cfg) return false;
    const curLv = this.getTechMetaLevel(id);
    if (curLv >= cfg.maxMetaLevel) return false;
    const cost = getTechMetaUpgradeCost(id, curLv);
    const curBlueprints = this.getTechBlueprintCount();
    if (curBlueprints < cost.blueprints || this.metaSave.shards < cost.shards) return false;

    this.metaSave.techBlueprints = curBlueprints - cost.blueprints;
    this.metaSave.shards -= cost.shards;
    if (!this.metaSave.techLevels) this.metaSave.techLevels = {};
    this.metaSave.techLevels[id] = curLv + 1;
    saveMetaData(this.metaSave);
    this.unlockLorePage('page_9', true);
    this.sound.playLevelUp();
    return true;
  }

  public resetAllSaves(): void {
    clearAllSaves();
    this.metaSave = loadMetaSave();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.saveCurrentRun();
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public continueEndless(): void {
    this.endlessMode = true;

    const room = this.getCurrentRoom();
    room.hasPortal = true;
    this.portalArmTimer = 0.8;
    this.setPhase('playing');
    this.triggerAlert(`✨ 无尽传送门已开启！走入中央前往第 ${this.stage.stageNumber + 1} 层`);
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R3 第一幕终结算 → 继续主线深入第 4 层群星裂隙（不强制开启无尽模式） */
  public continueIntoRift(): void {
    const room = this.getCurrentRoom();
    room.hasPortal = true;
    this.portalArmTimer = 0.8;
    this.setPhase('playing');
    this.triggerAlert('🌌 裂隙传送门已开启！踏入前往第 4 层「群星裂隙」（击破后直达全新第 5 层「潮汐回廊」！）');
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R3 第一幕终结算 → 发放魂晶、清理当前槽存档并返回已点亮裂隙之门的营地 */
  public settleAct1AndReturnLobby(): void {
    this.commitRunRewards(true);
    this.enterLobby();
  }

  /** R7 第二幕终结算 → 继续主线深入第 7 层逆星观测穹顶 */
  public continueIntoAct3(): void {
    const room = this.getCurrentRoom();
    room.hasPortal = true;
    this.portalArmTimer = 0.8;
    this.setPhase('playing');
    this.triggerAlert('🔭 第三幕传送门已开启！踏入中央前往第 7 层 · 逆星观测穹顶');
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R7 第二幕终结算 → 发放魂晶、清理当前槽存档并返回营地 */
  public settleAct2AndReturnLobby(): void {
    this.commitRunRewards(true);
    this.enterLobby();
  }

  public returnToMenu(): void {
    if (
      !this.isBossRush &&
      (this.phase === 'playing' ||
        this.phase === 'paused' ||
        this.phase === 'levelup' ||
        this.phase === 'act1_clear' ||
        this.phase === 'act2_clear')
    ) {
      this.saveCurrentRun();
    }
    this.isBossRush = false;
    this.bossRushWave = 0;
    this.bossRushPendingSpawn = false;
    this.enterLobby();
  }

  public getLevelUpRerollCost(): number {
    if (this.obsFreeRerolls > 0) return 0;
    return 12 + this.levelRerollCount * 6;
  }

  public getPlayerGold(): number {
    return this.player?.gold ?? 0;
  }

  public rerollLevelUpChoices(): boolean {
    const cost = this.getLevelUpRerollCost();
    const gold = this.player.gold ?? 0;
    if (this.phase !== 'levelup' || gold < cost) return false;
    if (this.obsFreeRerolls > 0) {
      this.obsFreeRerolls -= 1;
    } else {
      this.player.gold = gold - cost;
    }
    this.lastOfferedItemIds = new Set(
      this.currentLevelChoices.map((c) => c.itemId).filter((id): id is import('../types').UpgradeItemId => Boolean(id))
    );
    this.levelRerollCount += 1;
    this.sound.playUiClick();
    const fresh = this.generateUpgradeOptions(true);
    this.currentLevelChoices = fresh;
    this.callbacks.onLevelUpChoices(fresh);
    this.saveCurrentRun();
    this.emitHud();
    return true;
  }

  public skipLevelUpChoice(): void {
    if (this.phase !== 'levelup') return;
    this.sound.playCoin();
    const heal = this.applyVowHeal(18);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.player.gold = (this.player.gold ?? 0) + 8;
    this.spawnFloatingText(this.player.x, this.player.y - 26, `+${heal} 生命 / +8 余烬`, '#e6c67c', 1.15);
    this.currentLevelChoices = [];
    this.setPhase('playing');
    const pendingFinale = this.victoryAfterLevelUps || this.act1ClearAfterLevelUps || this.act2ClearAfterLevelUps;
    if ((this.player.pendingLevelUps ?? 0) > 0 && pendingFinale) {
      this.tryOpenPendingLevelUps();
      if (this.phase === 'levelup') {
        this.saveCurrentRun();
        this.emitHud();
        return;
      }
    }
    if (this.act1ClearAfterLevelUps) {
      this.finishAct1Clear();
      return;
    }
    if (this.act2ClearAfterLevelUps) {
      this.finishAct2Clear();
      return;
    }
    if (this.s9ChoiceAfterLevelUps) {
      this.s9ChoiceAfterLevelUps = false;
      this.setPhase('s9_storm_choice');
      this.emitHud();
      return;
    }
    if (this.victoryAfterLevelUps) {
      this.finishVictory();
      return;
    }
    this.tryOpenPendingLevelUps();
    if (this.flushBossRushPendingSpawn()) return;
    this.saveCurrentRun();
    this.emitHud();
  }

  public applyUpgradeChoice(option: UpgradeOption): void {
    // V1.4 五层定向抽卡：记录被跳过选项的衰减计数，重置被选中项
    for (const offered of this.currentLevelChoices) {
      if (offered.kind === 'item' && offered.itemId && offered.itemId !== option.itemId) {
        this.itemSkipCounts[offered.itemId] = Math.min(4, (this.itemSkipCounts[offered.itemId] ?? 0) + 1);
      }
    }
    if (option.kind === 'item' && option.itemId) {
      this.itemSkipCounts[option.itemId] = 0;
      const cur = this.player.upgrades[option.itemId];
      if (cur < 1) {
        this.player.upgrades[option.itemId] = 1;
        this.applyItemUpgradeEffects(option.itemId);
      }
    } else if (option.kind === 'supply' && option.supplyId) {
      this.applyRunSupply(option.supplyId);
    } else if (option.kind === 'heal') {
      const healAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.4));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} 生命`, '#06d6a0', 1.2);
    }

    this.lastOfferedItemIds.clear();
    this.currentLevelChoices = [];
    this.setPhase('playing');

    // 还有攒着的升级就继续发；全部发完后若在等待幕间或通关结算，则进入结算
    const pendingFinale = this.victoryAfterLevelUps || this.s9ChoiceAfterLevelUps || this.act1ClearAfterLevelUps || this.act2ClearAfterLevelUps;
    if ((this.player.pendingLevelUps ?? 0) > 0 && pendingFinale) {
      this.tryOpenPendingLevelUps();
      if (this.phase === 'levelup') {
        this.saveCurrentRun();
        this.emitHud();
        return;
      }
    }
    if (this.act1ClearAfterLevelUps) {
      this.finishAct1Clear();
      return;
    }
    if (this.act2ClearAfterLevelUps) {
      this.finishAct2Clear();
      return;
    }
    if (this.s9ChoiceAfterLevelUps) {
      this.s9ChoiceAfterLevelUps = false;
      this.setPhase('s9_storm_choice');
      this.emitHud();
      return;
    }
    if (this.victoryAfterLevelUps) {
      this.finishVictory();
      return;
    }
    this.tryOpenPendingLevelUps();
    if (this.flushBossRushPendingSpawn()) return;
    this.saveCurrentRun();
    this.emitHud();
  }

  private commitRunRewards(isVictory: boolean): number {
    if (this.runEndedCommitted) return 0;
    if (this.isBossRush) {
      this.runEndedCommitted = true;
      saveMetaData(this.metaSave);
      return 0;
    }
    this.runEndedCommitted = true;

    // 魂晶仅按积极战斗与推层结算发放，并乘算 V1.3 P2 星蚀收益加成（+25% ~ +125%）
    const baseShards = Math.max(
      3,
      Math.floor(this.player.kills / 3) +
        (this.stage.stageNumber - 1) * 14 +
        (isVictory ? 45 : 0)
    );
    const earnedShards = Math.round(baseShards * getAscensionConfig(this.ascensionLevel).shardMult);
    this.metaSave.shards += earnedShards;
    this.metaSave.totalKills += this.player.kills;
    this.metaSave.bestTimeSeconds = Math.max(this.metaSave.bestTimeSeconds, this.elapsedSeconds);
    this.metaSave.bestLevel = Math.max(this.metaSave.bestLevel, this.player.level);
    this.metaSave.bestStage = Math.max(this.metaSave.bestStage, this.stage.stageNumber);
    this.metaSave.runsPlayed += 1;
    if (isVictory) {
      this.metaSave.victories += 1;
      const curAsc = this.ascensionLevel;
      if (curAsc > (this.metaSave.maxAscensionCleared ?? 0)) {
        this.metaSave.maxAscensionCleared = curAsc;
      }
      const hid = this.player.heroId as 'knight' | 'ranger' | 'mage';
      if (hid === 'knight' || hid === 'ranger' || hid === 'mage') {
        if (!this.metaSave.heroBestAct) this.metaSave.heroBestAct = {};
        if (!this.metaSave.heroVictories) this.metaSave.heroVictories = {};
        if (!this.metaSave.heroMaxAscension) this.metaSave.heroMaxAscension = {};
        this.metaSave.heroBestAct[hid] = 3;
        this.metaSave.heroVictories[hid] = (this.metaSave.heroVictories[hid] ?? 0) + 1;
        this.metaSave.heroMaxAscension[hid] = Math.max(this.metaSave.heroMaxAscension[hid] ?? 0, curAsc);
      }
      if (curAsc >= 5) {
        this.grantUnlock('ascension_conqueror', '🌑 荣膺终极徽章【星蚀征服者】！');
      }
    }
    saveMetaData(this.metaSave);
    clearRunData(this.activeSaveSlot);
    return earnedShards;
  }

  private initNewRun(
    hero: HeroConfig,
    catVariant: CatVariant,
    startStage = 1,
    chosenVow?: VowId,
    chosenObservatorySpared?: boolean | null,
    ascensionLevel = 0
  ): void {
    this.ascensionLevel = Math.max(0, Math.min(5, Math.floor(ascensionLevel)));
    this.bossFirstControlImmuneUsed = false;
    const isRiftStart = startStage >= 4;
    const isAct3Start = startStage >= 7;
    this.elapsedSeconds = 0;
    this.endlessMode = false;
    this.runEndedCommitted = false;
    this.autoSaveTimer = 0;
    this.bossAlertTimer = 0;
    this.bossAlertText = null;
    this.mouseFiring = false;
    this.portalArmTimer = 0;
    this.roomTransitionGrace = 0;

    this.stage = generateStage(startStage, this.runSeed);
    this.runRng = createSeededRng(this.runSeed);
    this.rngCounters = { chest: 0, crate: 0, drop: 0, combat: 0, gaze: 0, event: 0, levelup: 0 };
    this.firstFloorCombatHintShown = false;
    this.ftueMoveAccum = 0;
    this.ftueSanityBannerTimer = 0;
    this.ftueSanityPromptedThisRun = false;
    this.ftueContextHint = null;
    this.ftueContextTimer = 0;
    // R4 确定性派生本局誓约与今日星象（每日挑战同日全端保证同誓约、同禁流派）
    const vowRng = this.forkRng('vow');
    this.activeVowId =
      chosenVow && chosenVow in VOW_CONFIGS
        ? chosenVow
        : VOW_IDS[Math.floor(vowRng.next() * VOW_IDS.length)] ?? 'none';
    // 今日星象禁用流派仅从 BANNABLE_ARCHETYPES 抽取（避开基础生存 vanguard 与新禁械线 tech，防止把续航或整条新内容禁掉）
    const banRng = this.forkRng('ban');
    this.bannedArchetype =
      BANNABLE_ARCHETYPES[Math.floor(banRng.next() * BANNABLE_ARCHETYPES.length)] ?? null;
    this.combatRng = this.forkRng(`combat:${startStage}:0,0`);
    this.enemies = [];
    this.projectiles = [];
    this.lightnings = [];
    this.novas = [];
    this.catPawPrints = [];
    this.decals.clear();
    this.footstepDistAcc = 0;
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];

    const bonusHp = (this.metaSave.talents.meta_hp ?? 0) * 15;
    const bonusCatMagnet = (this.metaSave.talents.meta_cat ?? 0) * 15;
    // V1.3 无誓之誓：开局 +25 余烬与 +1 把星铜钥匙
    const vowStartGold = this.activeVowId === 'none' ? 25 : 0;
    const vowStartKeys = this.activeVowId === 'none' ? 2 : 1;

    this.player = {
      heroId: hero.id,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      aimAngle: 0,
      radius: 14,
      hp: hero.maxHp + bonusHp,
      maxHp: hero.maxHp + bonusHp,
      xp: 0,
      xpToNext: isAct3Start ? 150 : isRiftStart ? 90 : 20,
      level: isAct3Start ? 10 : isRiftStart ? 6 : 1,
      baseMoveSpeed: hero.moveSpeed,
      basePickupRadius: 103 + hero.pickupRadiusBonus + bonusCatMagnet,
      invulnTimer: 0,
      hitFlashTimer: 0,
      animTimer: 0,
      fireCooldown: 0,
      catFireCooldown: 0,
      hurtRageTimer: 0,
      upgrades: this.createEmptyUpgrades(),
      kills: 0,
      totalDamageDealt: 0,
      gold: (isAct3Start ? 60 : isRiftStart ? 30 : 0) + vowStartGold,
      keys: vowStartKeys,
      driedFish: 1,
      sanity: this.ascensionLevel >= 2 ? 85 : 100,
      calmTimer: 0,
      forgeDamageBonus: 0,
      pendingLevelUps: isAct3Start ? 3 : isRiftStart ? 2 : 0,
      skillCooldown: 0,
      catSkillCooldown: 0
    };
    // V1.3 观测之誓：开局自带 1 台 Lv.1「临时原型观测机」（解决 0 蓝图尴尬）
    if (this.activeVowId === 'observatory' && (this.player.upgrades.drone_turret ?? 0) === 0) {
      this.player.upgrades.drone_turret = 1;
    }
    // V1.9 西翼「猫神祈愿龛」出征赐福生效
    const blessing = getCatBlessingConfig(this.getActiveCatBlessing());
    if (blessing) {
      if (blessing.startShield) {
        this.player.upgrades.orbit_shield = (this.player.upgrades.orbit_shield ?? 0) + blessing.startShield;
      }
      if (blessing.startFish) {
        this.player.driedFish = (this.player.driedFish ?? 0) + blessing.startFish;
      }
      if (blessing.startKey) {
        this.player.keys = (this.player.keys ?? 0) + blessing.startKey;
      }
      if (blessing.startMaxHpBonus) {
        this.player.maxHp += blessing.startMaxHpBonus;
        this.player.hp += blessing.startMaxHpBonus;
      }
      if (blessing.startMoveSpeedBonus) {
        this.player.baseMoveSpeed *= 1 + blessing.startMoveSpeedBonus;
      }
    }
    // V1.9 东翼「淬烬铁匠铺」武器铭刻轻量移速修正
    const engraveStart = getWeaponEngraveConfig(this.getHeroWeaponEngrave(hero.id));
    if (engraveStart && engraveStart.moveSpeedBonus > 0) {
      this.player.baseMoveSpeed *= 1 + engraveStart.moveSpeedBonus;
    }
    this.enemyProjectiles = [];
    this.hazards = [];
    this.orbitBlades = { angle: 0, cooldowns: [] };
    this.playerInPoison = false;
    this.silkZones = [];
    this.empBursts = [];
    this.prismBeams = [];
    this.tideWaves = [];
    this.playerInSilk = false;
    this.playerTideSlowTimer = 0;
    this.dashGhosts = [];
    this.heroNovaFx = [];
    this.catBellUsedThisRoom = false;
    this.catResonanceNotified = false;
    this.bossEchoes = [];
    // 机制扩展状态归零
    this.activeSynergyIds = [];
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomCandle = null;
    this.pillarCrashHintShown = false;
    this.heroGuardTimer = 0;
    this.guardBlockFlash = 0;
    this.guardExpandTimer = 0;
    this.knightRiposteCd = 0;
    this.rangerHitStreak = 0;
    this.rangerStreakTimer = 0;
    this.rangerGaleTimer = 0;
    this.dashGhosts = [];
    this.heroNovaFx = [];
    this.heroSkillCd = 0;
    this.dashTimer = 0;
    this.catSkillCd = 0;
    this.techSkillCd = 0;
    this.heroSkillBuffer = 0;
    this.catSkillBuffer = 0;
    this.techSkillBuffer = 0;
    this.moonSealUsed = false;
    this.techSystem.reset();
    this.eldritchSystem.resetRun();
    this.hauntSystem.resetRun();
    this.v2RelicRuntime.resetRun();
    this.v21RelicRuntime.resetRun();
    this.scrappedRelicIds.clear();
    this.gildedRelicIds.clear();
    this.runSupplyBuffs = { dmgFlat: 0, fireMult: 1, speedFlat: 0, maxHpFlat: 0, catDmgMult: 1 };
    this.shopGildStage = 0;
    this.shopGildCount = 0;
    this.v2Rng = this.forkRng(`v2:${startStage}:0,0`);
    this.roomVariants.enterRoom(null, 0, 0, true, () => 0.5);
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.roomMechanics.reset();
    this.c6ChoicePending = false;
    this.v2PrevPlayerX = 0;
    this.v2PrevPlayerY = 0;
    this.echoBellTimer = 0;
    this.echoBellFirstCritReady = false;
    this.stormWardTimer = 0;
    this.stormWardCd = 0;
    this.ironBastionShield = 0;
    this.ironBastionCd = 0;
    this.valgothBrandTimer = 0;
    this.valgothProcCount = 0;
    this.valgothStrikeCount = 0;
    this.valgothBacklashBuffTimer = 0;
    this.damageBreakdown = { weapon: 0, storm: 0, fire: 0, tech: 0, cat: 0, other: 0 };
    this.itemSkipCounts = {};
    this.lastOfferedItemIds.clear();
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.sound.setStageContext(this.stage.stageNumber);
    this.resetWave2State();
    this.shopDiscountStage = 0;
    this.shopDiscountTimer = 0;
    this.catBlessingStage = 0;
    this.actVowReforgedStage = 0;
    this.shatteredPulseTimer = 0;
    this.sanityWhisperTimer = 10;
    this.shopFishBoughtStage = 0;
    this.shopForgeStage = 0;
    this.shopForgeCount = 0;
    this.shopBlindStage = 0;
    this.shopRelicBoughtRun = 0;
    this.shopRelicBoughtStage = 0;
    this.shopIncenseStage = 0;
    this.shopHealStage = 0;
    this.shopHealCount = 0;
    this.shopKeyStage = 0;
    this.shopKeyCount = 0;
    this.shopCatnipStage = 0;
    this.shopRecycleStage = 0;
    this.shopRecycleCount = 0;
    this.catDenFishStage = 0;
    this.hearthRoomCounter = 0;
    this.catBellRoomCooldown = 0;
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.lockedChestHintTimer = 0;
    // V1.3 P1 誓约三阶与专属状态重置
    this.vowTier = startStage >= 7 ? 3 : startStage >= 4 ? 2 : 1;
    this.emberHeatStacks = 0;
    this.emberTempShield = 0;
    this.stormLeapTimer = 0;
    this.stormStandTimer = 0;
    this.stormLeashSanTimer = 0;
    this.stormCdRefundUsed = false;
    this.stormTrailTimer = 0;
    this.stormTrailTickTimer = 0;
    this.obsFreeRerolls = 0;
    this.obsOverclockStacks = 0;
    this.shopBlackMarketStage = 0;
    this.sanityDrainAccum = 0;
    this.stageMemoryTimer = 0;
    this.stageMemoryKind = null;
    this.bossPhaseMap.clear();
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;
    this.stageModifier = null;
    this.victoryAfterLevelUps = false;
    this.act1ClearAfterLevelUps = false;
    this.act2ClearAfterLevelUps = false;
    this.tidePhase = 'ebb';
    this.tideTimer = 0;
    this.cocoonSealActive = false;
    this.cocoonSealed = false;
    this.cocoonSealTimer = 0;
    this.cocoonSealHp = 0;
    this.cocoonHitCooldown = 0;
    this.observatorySpared = isAct3Start
      ? chosenObservatorySpared !== undefined
        ? chosenObservatorySpared
        : (this.metaSave.observatorySpared ?? null)
      : null;
    this.observatoryEventDone = isAct3Start;
    this.levelRerollCount = 0;
    this.unlockLorePage('page_1');
    if (isRiftStart) {
      this.unlockLorePage('page_8', true);
    }
    if (isAct3Start) {
      this.unlockLorePage('page_13', true);
      this.unlockLorePage('page_15', true);
      this.unlockLorePage('page_18', true);
    }

    this.cat = {
      variant: catVariant,
      x: -36,
      y: 16,
      vx: 0,
      vy: 0,
      facing: 1,
      animTimer: 0,
      pounceTimer: 0,
      speechText: '喵~探索地牢!',
      speechTimer: 2.5
    };

    this.camX = 0;
    this.camY = 0;
    if (this.gameMode === 'random') {
      if (this.isChaosRun()) {
        this.triggerAlert(`${CHAOS_STAGE_NAMES[this.stage.stageNumber] ?? `第 ${this.stage.stageNumber} 声`} — 跨界生态位混编与双词缀已就绪`);
      } else {
        this.triggerAlert(`轮回第 ${this.stage.stageNumber} 层 · 随机裂界 — 跨界首领剧场与词缀已就绪`);
      }
    } else {
      this.triggerAlert(`${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}`);
    }
  }

  private getCurrentRoom(): RoomData {
    return this.stage.rooms[this.stage.currentRoomKey];
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.moveStick = null;
      this.aimStick = null;
      this.mouseFiring = false;
      this.resetRailCharge();
    }
    this.updateWorldScale();
    if (phase === 'lobby') this.sound.setScene('lobby');
    else if (phase === 'paused' || phase === 'levelup' || phase === 'event') this.sound.setScene('paused');
    else if (phase === 'playing') {
      const room = this.getCurrentRoom();
      this.sound.setScene(
        room.type === 'boss' && !room.cleared ? 'boss' : room.type === 'cat_den' ? 'cat_den' : 'dungeon'
      );
    } else {
      this.sound.setScene('paused');
    }
    // 先同步最新 HUD 快照（确保幕间与结算弹窗拿到最新 phase / canReforgeVow / buildTags），再切换弹窗
    this.emitHud();
    this.callbacks.onPhaseChange(phase);
  }

  // === 输入绑定 ===
  private onResize = (): void => {
    this.handleResize();
  };

  private isTouchOrCompactViewport(): boolean {
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return this.isTouchMode || coarse || this.viewW <= 720 || this.viewH <= 520;
  }

  private shouldShowSticks(): boolean {
    if (this.settings.stickMode === 'hidden') return false;
    if (this.settings.stickMode === 'always' || this.settingsPreviewActive) return true;
    return this.isTouchOrCompactViewport();
  }

  private getStickAnchors(): { moveX: number; moveY: number; aimX: number; aimY: number } {
    const marginX = Math.max(38, Math.min(this.viewW * 0.35, this.settings.stickMarginX));
    const marginY = Math.max(38, Math.min(this.viewH * 0.45, this.settings.stickMarginY));
    const leftX = marginX;
    const rightX = this.viewW - marginX;
    const y = this.viewH - marginY;
    if (this.settings.swapSticks) {
      return { moveX: rightX, moveY: y, aimX: leftX, aimY: y };
    }
    return { moveX: leftX, moveY: y, aimX: rightX, aimY: y };
  }

  private updateWorldScale(): void {
    const isShortLandscape = this.viewH <= 520 && this.viewW > this.viewH;
    const isNarrowPortrait = this.viewW <= 600;
    const zoom = Math.max(0.5, Math.min(1.35, this.settings.zoomMultiplier));

    let sceneW = 920 + WALL_THICKNESS * 2 + 24;
    let sceneH = 600 + WALL_THICKNESS * 2 + 24;
    if (this.phase !== 'lobby' && this.stage) {
      const room = this.getCurrentRoom();
      sceneW = room.width + WALL_THICKNESS * 2 + 24;
      sceneH = room.height + WALL_THICKNESS * 2 + 24;
    }

    if (isShortLandscape) {
      // 手机横屏适度拉近镜头，配合平滑跟随相机让角色与怪物清晰有压迫感
      const fillWidthScale = this.viewW / sceneW;
      const base = Math.max(0.88, Math.min(1.24, fillWidthScale * 1.18));
      this.worldScale = Math.max(0.55, Math.min(1.6, base * zoom));
      this.camOffsetY = 0;
      return;
    }

    const topPad = isNarrowPortrait ? 104 : 88;
    const bottomPad = isNarrowPortrait ? 128 : 22;
    const sidePad = isNarrowPortrait ? 10 : 28;

    const availW = Math.max(200, this.viewW - sidePad * 2);
    const availH = Math.max(180, this.viewH - topPad - bottomPad);
    const fitScale = Math.min(availW / sceneW, availH / sceneH);

    // 桌面/中等宽度完整展现左右高清哥特侧墙与四向拱门，不裁切场景骨架；窄竖屏适度放大保手感
    const base = isNarrowPortrait
      ? Math.max(0.62, Math.min(1.08, fitScale * 1.42))
      : this.viewW < 980
      ? Math.max(0.76, Math.min(1.02, fitScale * 0.99))
      : Math.max(0.92, Math.min(1.26, fitScale * 1.06));
    this.worldScale = Math.max(0.5, Math.min(1.65, base * zoom));
    this.camOffsetY = Math.round((topPad - bottomPad) * 0.5);
  }

  private getActiveDpr(): number {
    if (this.webglStage) {
      return this.webglStage.getTargetResolution();
    }
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  private handleResize(): void {
    const dpr = this.getActiveDpr();
    const vv = window.visualViewport;
    this.viewW = Math.round(vv?.width || window.innerWidth);
    this.viewH = Math.round(vv?.height || window.innerHeight);
    this.updateWorldScale();

    this.currentDpr = dpr;
    this.canvas.width = Math.max(1, Math.round(this.viewW * dpr));
    this.canvas.height = Math.max(1, Math.round(this.viewH * dpr));
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.webglStage?.resize(this.viewW, this.viewH);
  }

  private normalizeKey(e: KeyboardEvent): string {
    const codeMap: Record<string, string> = {
      KeyW: 'w',
      KeyA: 'a',
      KeyS: 's',
      KeyD: 'd',
      KeyE: 'e',
      KeyQ: 'q',
      KeyF: 'f',
      KeyP: 'p',
      KeyR: 'r',
      ShiftLeft: 'shift',
      ShiftRight: 'shift',
      Space: ' ',
      ArrowUp: 'arrowup',
      ArrowDown: 'arrowdown',
      ArrowLeft: 'arrowleft',
      ArrowRight: 'arrowright',
      Escape: 'escape'
    };
    return codeMap[e.code] ?? e.key.toLowerCase();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const key = this.normalizeKey(e);
    this.keys.add(key);

    if (key === 'arrowup' || key === 'arrowdown' || key === 'arrowleft' || key === 'arrowright') {
      this.mouseAimActive = false;
    }

    if (key === 'escape' || key === 'p') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      } else if (this.phase === 'lobby' && this.lobbyModalOpen) {
        this.setLobbyModalOpen(false);
        this.callbacks.onPhaseChange('lobby');
      }
    } else if ((key === 'e' || key === ' ') && this.phase === 'lobby' && !this.lobbyModalOpen) {
      if (this.currentLobbyPrompt) {
        e.preventDefault();
        this.activateLobbySpot(this.currentLobbyPrompt.spotId);
      }
    } else if (key === ' ' && this.phase === 'playing') {
      // 猫扑技能（过滤长按重复事件，绝不干扰 WASD 移动）
      e.preventDefault();
      if (!e.repeat) this.triggerCatPounce();
    } else if (key === 'shift' && this.phase === 'playing') {
      // 英雄专属主动技能
      e.preventDefault();
      if (!e.repeat) this.triggerHeroSkill();
    } else if (key === 'q' && this.phase === 'playing') {
      // 禁械科技主动技能
      e.preventDefault();
      if (!e.repeat) this.triggerTechSkill();
    } else if (key === 'c' && this.phase === 'playing') {
      // V1.2 喂小猫吃炙星鱼干净化心智
      e.preventDefault();
      if (!e.repeat) this.triggerFeedCatFish();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(this.normalizeKey(e));
    this.keys.delete(e.key.toLowerCase());
  };

  private bindInputs(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    window.visualViewport?.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) {
        // 鼠标右键：英雄专属主动技能
        this.triggerHeroSkill();
        return;
      }
      if (e.button !== 0) return;
      if (this.phase !== 'playing' && !(this.phase === 'lobby' && !this.lobbyModalOpen)) return;
      this.sound.unlock();
      this.mouseScreenX = e.clientX;
      this.mouseScreenY = e.clientY;
      this.mouseInside = true;
      this.mouseFiring = true;
    });

    window.addEventListener('mousemove', (e) => {
      this.mouseScreenX = e.clientX;
      this.mouseScreenY = e.clientY;
      this.mouseInside = true;
      this.mouseAimActive = true;
      this.isTouchMode = false;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.mouseFiring = false;
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseFiring = false;
    });

    // 右键已用于释放英雄技能，在战斗与营地漫游时屏蔽浏览器右键菜单（含技能按钮与边缘 HUD）
    window.addEventListener('contextmenu', (e) => {
      if (this.phase === 'playing' || (this.phase === 'lobby' && !this.lobbyModalOpen)) {
        e.preventDefault();
      }
    });

    window.addEventListener('beforeunload', () => {
      this.saveCurrentRun();
    });

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (this.phase !== 'playing' && !(this.phase === 'lobby' && !this.lobbyModalOpen)) return;
        e.preventDefault();
        this.sound.unlock();
        this.isTouchMode = true;
        this.mouseInside = false;
        this.mouseAimActive = false;

        const anchors = this.getStickAnchors();
        const isFixed = this.settings.stickBehavior === 'fixed';
        for (const touch of Array.from(e.changedTouches)) {
          const isMoveSide = this.settings.swapSticks
            ? touch.clientX >= this.viewW * 0.5
            : touch.clientX < this.viewW * 0.5;
          if (isMoveSide && !this.moveStick) {
            this.moveStick = {
              touchId: touch.identifier,
              startX: isFixed ? anchors.moveX : touch.clientX,
              startY: isFixed ? anchors.moveY : touch.clientY,
              currX: touch.clientX,
              currY: touch.clientY
            };
          } else if (!isMoveSide && !this.aimStick) {
            this.aimStick = {
              touchId: touch.identifier,
              startX: isFixed ? anchors.aimX : touch.clientX,
              startY: isFixed ? anchors.aimY : touch.clientY,
              currX: touch.clientX,
              currY: touch.clientY
            };
          }
        }
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (this.phase !== 'playing' && !(this.phase === 'lobby' && !this.lobbyModalOpen)) return;
        for (const touch of Array.from(e.changedTouches)) {
          if (this.moveStick && touch.identifier === this.moveStick.touchId) {
            this.moveStick.currX = touch.clientX;
            this.moveStick.currY = touch.clientY;
          }
          if (this.aimStick && touch.identifier === this.aimStick.touchId) {
            this.aimStick.currX = touch.clientX;
            this.aimStick.currY = touch.clientY;
          }
        }
      },
      { passive: true }
    );

    const handleTouchEnd = (e: TouchEvent) => {
      for (const touch of Array.from(e.changedTouches)) {
        if (this.moveStick && touch.identifier === this.moveStick.touchId) {
          this.moveStick = null;
        }
        if (this.aimStick && touch.identifier === this.aimStick.touchId) {
          this.aimStick = null;
        }
      }
    };
    window.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('touchcancel', handleTouchEnd);
  }

  // === 属性计算 ===
  private getHeroConfig(): HeroConfig {
    return HERO_CONFIGS.find((h) => h.id === this.player.heroId) ?? HERO_CONFIGS[0];
  }

  private getDamageMultiplier(): number {
    const u = this.player.upgrades;
    const metaBonus = (this.metaSave.talents.meta_might ?? 0) * 0.08;
    // V1.3 烬火之誓：每损失 10% 生命全伤 +4%；无誓之誓 II 阶：每持有 30 余烬 +6%（上限 +30%）
    const missingHpPct = Math.max(0, (this.player.maxHp - this.player.hp) / Math.max(1, this.player.maxHp));
    const emberVowBonus = this.activeVowId === 'ember' ? Math.floor(missingHpPct * 10) * 0.04 : 0;
    const noneVowBonus =
      this.activeVowId === 'none' && this.vowTier >= 2
        ? Math.min(0.3, Math.floor((this.player.gold ?? 0) / 30) * 0.06)
        : 0;
    const vowBonus = emberVowBonus + noneVowBonus;
    const wepLv = this.getHeroWeaponLevel(this.player.heroId);
    const wepDmgBonus =
      wepLv * (this.player.heroId === 'ranger' ? 0.035 : this.player.heroId === 'mage' ? 0.045 : 0.05);
    const engraveDmg = getWeaponEngraveConfig(this.getHeroWeaponEngrave(this.player.heroId));
    const engraveDmgBonus = engraveDmg ? engraveDmg.dmgMult - 1 : 0;
    const forgeBonus = (this.player.forgeDamageBonus ?? 0) + engraveDmgBonus;
    // V1.3 心智三段双轨增伤：动摇 (35~69%) 全伤 +12%，溃散 (<35%) 全伤 +25%
    const sanTier = this.getSanityTier();
    const sanDmgBonus = sanTier === 'frayed' || sanTier === 'shattered' ? 0.25 : sanTier === 'uneasy' ? 0.12 : 0;
    const valgothBuff = this.valgothBacklashBuffTimer > 0 ? 0.15 : 0;
    const bonus =
      metaBonus +
      vowBonus +
      wepDmgBonus +
      forgeBonus +
      sanDmgBonus +
      valgothBuff +
      (u.might ?? 0) * 0.14 +
      (u.cinder_mantle ?? 0) * 0.16 * this.v21RelicRuntime.getGildMult('cinder_mantle', this.gildedRelicIds) +
      (u.pyre_flask ?? 0) * 0.2 * this.v21RelicRuntime.getGildMult('pyre_flask', this.gildedRelicIds) +
      (u.crimson_edge ?? 0) * 0.14 * this.v21RelicRuntime.getGildMult('crimson_edge', this.gildedRelicIds) +
      (u.glass_cannon ?? 0) * 0.65 * this.v21RelicRuntime.getGildMult('glass_cannon', this.gildedRelicIds) +
      (u.heavy_caliber ?? 0) * 0.58 * this.v21RelicRuntime.getGildMult('heavy_caliber', this.gildedRelicIds);
    const penalty =
      (u.multishot ?? 0) * 0.1 +
      (u.homing ?? 0) * 0.05 +
      (u.piercing ?? 0) * 0.05 +
      (u.ricochet ?? 0) * 0.05 +
      (u.orbit_shield ?? 0) * 0.06 +
      (u.cat_overdrive ?? 0) * 0.18;
    const v21Mods = this.v21RelicRuntime.getStatModifiers({
      upgrades: u,
      gilded: this.gildedRelicIds,
      vx: this.player.vx,
      vy: this.player.vy,
      aimAngle: this.player.aimAngle,
      px: this.player.x,
      py: this.player.y,
      catX: this.cat.x,
      catY: this.cat.y,
      sanity: this.getSanityValue(),
      hauntCount: this.hauntSystem.activeHaunts.length,
      hasBlasphemousHoundSynergy: this.hasSynergy('blasphemous_hound')
    });
    const rawMult = Math.max(0.35, (1 + bonus - penalty) * v21Mods.dmgMult);
    // V4.4 去割草软递减：超过 2.4x 后超出部分按 55% 折算，保留成长感并杜绝 15x 蒸发一切
    return rawMult > 2.4 ? 2.4 + (rawMult - 2.4) * 0.55 : rawMult;
  }

  private getFireInterval(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    let mult = Math.pow(0.89, u.tears_up ?? 0);
    if (this.player.heroId === 'ranger') {
      const rangerWepLv = this.getHeroWeaponLevel('ranger');
      if (rangerWepLv > 0) mult /= 1 + rangerWepLv * 0.025;
    }
    const engraveRate = getWeaponEngraveConfig(this.getHeroWeaponEngrave(this.player.heroId));
    if (engraveRate && engraveRate.fireRateBonus > 0) {
      mult /= 1 + engraveRate.fireRateBonus;
    }
    mult *= Math.pow(0.75, u.blood_pact ?? 0);
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      mult *= 0.68;
    }
    // V1.3 烬火之誓 III 阶「燃魂」：生命 <= 45% 时射速 +25%
    if (this.activeVowId === 'ember' && this.vowTier >= 3 && this.player.hp / Math.max(1, this.player.maxHp) <= 0.45) {
      mult *= 0.8;
    }
    mult *= Math.pow(1.1, u.multishot ?? 0);
    mult *= Math.pow(1.05, u.chain_bolt ?? 0);
    mult *= Math.pow(1.18, u.heavy_caliber ?? 0);
    if (this.isCatResonanceActive()) {
      mult *= 0.8;
    }
    // 回响钟铛：清房后的短时间内射击更密集
    if (this.echoBellTimer > 0) {
      mult *= 0.75;
    }
    // 超频冷却芯 & 蓄雷电容：提升射速（[R8 Balance] 对齐超频冷却芯文案 +20% 射速）
    if ((u.overclock_core ?? 0) > 0) {
      mult *= Math.pow(0.83, u.overclock_core);
    }
    if ((u.volt_capacitor ?? 0) > 0) {
      mult *= Math.pow(0.92, u.volt_capacitor) / (this.gildedRelicIds.has('volt_capacitor') ? 1.03 : 1);
    }
    // V2.0 献祭篝火阵：站在中央圆环内射速 +20%
    if (this.roomVariants.isPlayerInEmberCircle(this.player.x, this.player.y)) {
      mult *= 0.8;
    }
    // V2.1 局内补给（发条油膏）+ 倒悬圣像 / 折门铁栓 / 猫窝暖垫 / 失律沙漏
    mult *= this.runSupplyBuffs.fireMult;
    const v21Mods = this.v21RelicRuntime.getStatModifiers({
      upgrades: u,
      gilded: this.gildedRelicIds,
      vx: this.player.vx,
      vy: this.player.vy,
      aimAngle: this.player.aimAngle,
      px: this.player.x,
      py: this.player.y,
      catX: this.cat.x,
      catY: this.cat.y,
      sanity: this.getSanityValue(),
      hauntCount: this.hauntSystem.activeHaunts.length,
      hasBlasphemousHoundSynergy: this.hasSynergy('blasphemous_hound')
    });
    mult *= v21Mods.fireIntervalMult;
    return Math.max(0.11, hero.fireInterval * 0.42, hero.fireInterval * mult);
  }

  private getShotSpeed(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const mageSpeedBonus = this.player.heroId === 'mage' && this.getHeroWeaponLevel('mage') >= 2 ? 0.12 : 0;
    const mult =
      1 +
      mageSpeedBonus +
      (u.tears_up ?? 0) * 0.06 +
      (u.gale_feather ?? 0) * 0.12 -
      (u.homing ?? 0) * 0.1 -
      (u.boomerang ?? 0) * 0.15 -
      (u.heavy_caliber ?? 0) * 0.12;
    return hero.shotSpeed * Math.max(0.45, mult);
  }

  private getShotRange(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const engraveRange = getWeaponEngraveConfig(this.getHeroWeaponEngrave(this.player.heroId))?.rangeBonus ?? 0;
    const mult =
      1 +
      engraveRange +
      (u.range_crit ?? 0) * 0.16 +
      (u.ricochet ?? 0) * 0.08 -
      (u.ember_burst ?? 0) * 0.12 -
      (u.boomerang ?? 0) * 0.1;
    return hero.shotRange * Math.max(0.5, mult);
  }

  private getCritChance(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const synergyBonus = (this.hasSynergy('phantom_eye') ? 0.1 : 0) + (this.hasSynergy('eye_of_storm') ? 0.12 : 0);
    const vowCrit = this.activeVowId === 'observatory' ? 0.05 : 0;
    const passiveCrit = this.player.heroId === 'ranger' && this.rangerGaleTimer > 0 ? 0.12 : 0;
    const wepCrit = this.player.heroId === 'ranger' && this.getHeroWeaponLevel('ranger') >= 2 ? 0.05 : 0;
    const engraveCrit = getWeaponEngraveConfig(this.getHeroWeaponEngrave(this.player.heroId))?.critBonus ?? 0;
    // V1.3 心智清醒 (>=70%) 暴击率 +5%
    const lucidCrit = this.getSanityTier() === 'lucid' ? 0.05 : 0;
    const v21Crit =
      this.v21RelicRuntime.gateBoltTimer > 0 && (u.gate_bolt ?? 0) > 0
        ? 0.1 * this.v21RelicRuntime.getGildMult('gate_bolt', this.gildedRelicIds)
        : 0;
    const curRoomForCrit = this.getCurrentRoom();
    const archDaisCrit = isPointOnCentralDais(
      this.player.x,
      this.player.y,
      curRoomForCrit.archetype,
      curRoomForCrit.width,
      curRoomForCrit.height
    )
      ? 0.1
      : 0;
    const arenaShadowCrit = this.bossArenas.getPlayerCritBonus();
    return Math.min(
      0.85,
      hero.critChance +
        (u.range_crit ?? 0) * 0.08 +
        (u.glass_cannon ?? 0) * 0.1 +
        (u.cat_eye ?? 0) * 0.14 +
        synergyBonus +
        vowCrit +
        passiveCrit +
        wepCrit +
        engraveCrit +
        lucidCrit +
        v21Crit +
        archDaisCrit +
        arenaShadowCrit
    );
  }

  private getMoveSpeed(): number {
    const u = this.player.upgrades;
    const metaSpeed = 1 + (this.metaSave.talents.meta_speed ?? 0) * 0.05;
    // V1.3 荒雷之誓「雷跃」期间移速 +20%
    const vowSpeed =
      (this.activeVowId === 'storm' && this.stormLeapTimer > 0 ? 1.2 : 1) * (this.hasSynergy('eye_of_storm') ? 1.1 : 1);
    const passiveSpeed = this.player.heroId === 'ranger' && this.rangerGaleTimer > 0 ? 1.08 : 1;
    const mult =
      1 +
      (u.swiftness ?? 0) * 0.09 +
      (u.gale_feather ?? 0) * 0.1 +
      (u.blood_pact ?? 0) * 0.1 +
      (u.storm_afterimage ?? 0) * 0.05 -
      (u.heavy_caliber ?? 0) * 0.09 -
      (u.vitality ?? 0) * 0.03 -
      (u.cat_collar ?? 0) * 0.04;
    const poisonSlow = this.playerInPoison ? 0.72 : 1;
    // 茧丝减速区与潮汐水波减速（冲刺翻滚期间免疫）
    const silkSlow = this.playerInSilk && this.dashTimer <= 0 ? 0.78 : 1;
    const tideWaveSlow = this.playerTideSlowTimer > 0 && this.dashTimer <= 0 ? 0.85 : 1;
    // 守誓举盾期间适度减速，保持边走边挡的流畅衔接
    const guardSlow = this.heroGuardTimer > 0 ? 0.72 : 1;
    const tideSpeed = this.isTideStage() ? (this.tidePhase === 'high' ? 0.88 : this.tidePhase === 'ebb' ? 1.08 : 1) : 1;
    const v21Spd = this.v21RelicRuntime.getStatModifiers({
      upgrades: u,
      gilded: this.gildedRelicIds,
      vx: this.player.vx,
      vy: this.player.vy,
      aimAngle: this.player.aimAngle,
      px: this.player.x,
      py: this.player.y,
      catX: this.cat.x,
      catY: this.cat.y,
      sanity: this.getSanityValue(),
      hauntCount: this.hauntSystem.activeHaunts.length,
      hasBlasphemousHoundSynergy: this.hasSynergy('blasphemous_hound')
    }).moveSpeedMult;
    const val = (this.player.baseMoveSpeed + this.runSupplyBuffs.speedFlat) * metaSpeed * vowSpeed * passiveSpeed * tideSpeed * v21Spd * Math.max(0.55, mult) * poisonSlow * silkSlow * tideWaveSlow * guardSlow;
    return Number.isFinite(val) ? val : 195;
  }

  private getPickupRadius(): number {
    const u = this.player.upgrades;
    return this.player.basePickupRadius * (1 + (u.magnet ?? 0) * 0.35 + (u.hearth_charm ?? 0) * 0.15);
  }

  /** 统一更新角色动作衰减与转身弹性恢复（严格回归 1.0 不糊像素） */
  private updateHeroAnimTimers(dt: number): void {
    if (this.heroRecoil > 0) this.heroRecoil = Math.max(0, this.heroRecoil - dt * 5.8);
    if (this.heroMuzzleFlash > 0) this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt);
    if (this.heroAttackAnim > 0) {
      this.heroAttackAnim = Math.max(0, this.heroAttackAnim - dt / this.heroAttackMax);
    }
    if (this.heroRailReleaseFlash > 0) {
      this.heroRailReleaseFlash = Math.max(0, this.heroRailReleaseFlash - dt / 0.24);
    }
    if (this.heroFacingScale < 1) {
      this.heroFacingScale = Math.min(1, this.heroFacingScale + dt / 0.1);
      if (this.heroFacingScale > 0.995) this.heroFacingScale = 1;
    }
  }

  /** 切换水平面向时触发轻量转身弹性过渡，避免单帧生硬翻转 */
  private setHeroFacing(nextFacing: 1 | -1): void {
    if (this.player.facing !== nextFacing) {
      this.player.facing = nextFacing;
      this.heroFacingScale = 0.35;
    }
  }

  /** 当前是否由瞄准/开火/蓄力接管角色面向（此时禁止移动覆盖面向） */
  private isAimControllingFacing(): boolean {
    return this.isPlayerFiringNow || this.railCharging || this.heroAimActive;
  }

  // === 营地大厅逻辑（自由走动、试射木桩、交互设施）===
  private updateLobby(dt: number): void {
    if (this.lobbyPortalCooldown > 0) {
      this.lobbyPortalCooldown = Math.max(0, this.lobbyPortalCooldown - dt);
    }
    this.updateHeroAnimTimers(dt);

    this.updatePlayer(dt);
    this.updateManualShooting(dt);
    this.updateCatCompanion(dt);
    this.updateLobbyProjectiles(dt);
    this.updateEffects(dt);

    for (const d of this.lobbyDummies) {
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt);
      if (d.wobble > 0) d.wobble = Math.max(0, d.wobble - dt);
    }

    // 摄像机居中锁定或按「十字星庭」大世界边界阻尼跟随
    const halfWorldW = this.viewW / (2 * this.worldScale);
    const halfWorldH = this.viewH / (2 * this.worldScale);
    const halfBoundsW = (CAMP_WORLD_BOUNDS.maxX - CAMP_WORLD_BOUNDS.minX) / 2;
    const halfBoundsH = (CAMP_WORLD_BOUNDS.maxY - CAMP_WORLD_BOUNDS.minY) / 2;

    const targetCamX =
      halfWorldW >= halfBoundsW
        ? 0
        : Math.max(CAMP_WORLD_BOUNDS.minX + halfWorldW, Math.min(CAMP_WORLD_BOUNDS.maxX - halfWorldW, this.player.x));
    const targetCamY =
      halfWorldH >= halfBoundsH
        ? 0
        : Math.max(CAMP_WORLD_BOUNDS.minY + halfWorldH, Math.min(CAMP_WORLD_BOUNDS.maxY - halfWorldH, this.player.y));

    const lerp = 1 - Math.exp(-10 * dt);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;

    // 自动走入北翼主传送门或回溯裂隙触发开局
    if (this.lobbyPortalCooldown <= 0) {
      const portalNew = CAMP_SPOTS.portal_new;
      if (Math.hypot(this.player.x - portalNew.x, this.player.y - portalNew.y) < 36) {
        this.lobbyPortalCooldown = 1.2;
        if (this.callbacks.onRequestStartNewGame) this.callbacks.onRequestStartNewGame('normal');
        else this.startNewGame(this.selectedHeroId, this.selectedCatVariant);
        return;
      }
      const portalResume = CAMP_SPOTS.portal_resume;
      if (this.hasSavedRun() && Math.hypot(this.player.x - portalResume.x, this.player.y - portalResume.y) < 34) {
        this.resumeSavedRun();
        return;
      }
    }

    this.currentLobbyPrompt = this.computeNearestLobbyPrompt();

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private computeNearestLobbyPrompt(): LobbyInteractPrompt | null {
    const px = this.player.x;
    const py = this.player.y;
    const hasSave = Boolean(this.hasSavedRun());
    const heroLabels: Record<'knight' | 'ranger' | 'mage', { label: string; action: string }> = {
      knight: { label: '星辉骑士 · 艾伦（圣银剑气弹）', action: '切换为骑士' },
      ranger: { label: '暗影游侠 · 琳（疾风连矢）', action: '切换为游侠' },
      mage: { label: '秘法贤者 · 索菲亚（奥术星泪）', action: '切换为贤者' }
    };

    const candidates: Array<{ x: number; y: number; r: number; prompt: LobbyInteractPrompt }> = CAMP_HERO_SEATS.map(
      (seat) => {
        const spot = CAMP_SPOTS[seat.spotId];
        const meta = heroLabels[seat.heroId];
        return {
          x: spot.x,
          y: spot.y,
          r: spot.radius,
          prompt: {
            spotId: seat.spotId,
            label: meta.label,
            actionText: this.selectedHeroId === seat.heroId ? '✓ 已出战此角色' : meta.action,
            accentColor: seat.accent
          }
        };
      }
    );

    candidates.push(
      {
        x: CAMP_SPOTS.cat_nest.x,
        y: CAMP_SPOTS.cat_nest.y,
        r: CAMP_SPOTS.cat_nest.radius,
        prompt: {
          spotId: 'cat_nest',
          label: '暖心猫窝（切换出战花色）',
          actionText: this.selectedCatVariant === 'classic_tabby' ? '切换为橘纹大橘' : '切换为经典狸花',
          accentColor: '#ff94ad'
        }
      },
      {
        x: CAMP_SPOTS.archive.x,
        y: CAMP_SPOTS.archive.y,
        r: CAMP_SPOTS.archive.radius,
        prompt: {
          spotId: 'archive',
          label: '冒险日志与存档水晶',
          actionText: '查看战绩 / 存档管理',
          accentColor: '#7bf5ff'
        }
      },
      {
        x: CAMP_SPOTS.altar.x,
        y: CAMP_SPOTS.altar.y,
        r: CAMP_SPOTS.altar.radius,
        prompt: {
          spotId: 'altar',
          label: `星烬祭坛（魂晶 💎 ${this.metaSave.shards}）`,
          actionText: '打开永久强化',
          accentColor: '#e0aaff'
        }
      },
      {
        x: CAMP_SPOTS.portal_new.x,
        y: CAMP_SPOTS.portal_new.y,
        r: CAMP_SPOTS.portal_new.radius,
        prompt: {
          spotId: 'portal_new',
          label: '地牢传送门（第 1 层 · 幽暗石窟）',
          actionText: '进入地牢冒险',
          accentColor: '#ffe066'
        }
      },
      {
        x: CAMP_SPOTS.portal_rift.x,
        y: CAMP_SPOTS.portal_rift.y,
        r: CAMP_SPOTS.portal_rift.radius,
        prompt: this.metaSave.act1Cleared
          ? {
              spotId: 'portal_rift',
              label: this.metaSave.act2Cleared
                ? '裂隙之门（直入第 4 / 7 层）'
                : '裂隙之门（直入第 4 层 · 群星裂隙）',
              actionText: this.metaSave.act2Cleared ? '选择跃迁层数' : '踏入群星裂隙',
              accentColor: '#c77dff'
            }
          : {
              spotId: 'portal_rift',
              label: '裂隙之门（封印中）',
              actionText: '通关第一幕后开启',
              accentColor: '#7b6f99'
            }
      },
      {
        x: CAMP_SPOTS.boss_rush.x,
        y: CAMP_SPOTS.boss_rush.y,
        r: CAMP_SPOTS.boss_rush.radius,
        prompt: {
          spotId: 'boss_rush',
          label: CAMP_SPOTS.boss_rush.label ?? '星烬死斗石碑（十连战重塑）',
          actionText: CAMP_SPOTS.boss_rush.actionText ?? '选择誓约并开启死斗',
          accentColor: CAMP_SPOTS.boss_rush.accentColor ?? '#c9a6ff'
        }
      }
    );

    if (hasSave) {
      candidates.push({
        x: CAMP_SPOTS.portal_resume.x,
        y: CAMP_SPOTS.portal_resume.y,
        r: CAMP_SPOTS.portal_resume.radius,
        prompt: {
          spotId: 'portal_resume',
          label: '时空回溯裂隙（检测到未完成战局）',
          actionText: '继续上次冒险',
          accentColor: '#4da892'
        }
      });
    }

    for (const spot of Object.values(CAMP_SPOTS)) {
      if (!spot.reserved) continue;
      candidates.push({
        x: spot.x,
        y: spot.y,
        r: spot.radius,
        prompt: {
          spotId: spot.spotId,
          label: spot.label ?? '待重建区域',
          actionText: spot.actionText ?? '查看规划',
          accentColor: spot.accentColor ?? '#a69986'
        }
      });
    }

    let best: LobbyInteractPrompt | null = null;
    let bestDist = Infinity;
    for (const c of candidates) {
      const d = Math.hypot(px - c.x, py - c.y);
      if (d <= c.r && d < bestDist) {
        bestDist = d;
        best = c.prompt;
      }
    }
    return best;
  }

  private updateLobbyProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (
        p.life <= 0 ||
        p.x < CAMP_WORLD_BOUNDS.minX + 12 ||
        p.x > CAMP_WORLD_BOUNDS.maxX - 12 ||
        p.y < CAMP_WORLD_BOUNDS.minY + 12 ||
        p.y > CAMP_WORLD_BOUNDS.maxY - 12
      ) {
        this.spawnParticles(p.x, p.y, p.trailColor, 4, 70);
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const d of this.lobbyDummies) {
        if (Math.hypot(p.x - d.x, p.y - d.y) <= p.radius + 18) {
          d.flash = 0.1;
          d.wobble = 0.25;
          const isArmor = d.tag === 'armor';
          if (isArmor) this.sound.playBlock();
          else this.sound.playHit();
          const rawDmg = p.isCrit ? p.damage * 1.65 : p.damage;
          const dmg = Math.max(1, Math.round(isArmor ? rawDmg * 0.7 : rawDmg));
          this.spawnParticles(p.x, p.y, p.trailColor, 4, 95);
          this.spawnParticles(p.x, p.y, isArmor ? '#9eb4c4' : '#d4a359', 4, 115);
          this.spawnFloatingText(
            d.x + (this.vfxRng.next() - 0.5) * 14,
            d.y - 26,
            isArmor ? `🛡 ${dmg}` : p.isCrit ? `${dmg}!` : `${dmg}`,
            p.isCrit ? '#ffd166' : isArmor ? '#b4cbd8' : '#ffffff',
            p.isCrit ? 1.25 : 1.0
          );
          this.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  // === 主更新逻辑 ===
  private getV21Callbacks(): V21Callbacks {
    return {
      damageEnemy: (uid, dmg, srcX, srcY, kb, label) => {
        const enemy = this.enemies.find((e) => e.uid === uid && e.hp > 0);
        if (!enemy) return;
        this.damageEnemy(enemy, dmg, srcX, srcY, kb, false, true, false, 'other');
        if (label && enemy.hp > 0) {
          this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 8, label, '#ffd166', 0.94);
        }
      },
      healPlayer: (amount, label) => {
        if (this.player.hp <= 0) return;
        const h = this.applyVowHeal(amount);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + h);
        if (label) this.spawnFloatingText(this.player.x, this.player.y - 34, label, '#7bf5c7', 0.9);
      },
      spawnPlayerShot: (x, y, vx, vy, dmg, radius, color, homing, pierce, visualStyle) => {
        if (this.projectiles.length >= 430) return;
        this.projectiles.push({
          uid: this.uidCounter++,
          fromCat: false,
          isMagePassive: true,
          spriteId: 'proj_tear',
          relicVisual: visualStyle,
          x,
          y,
          vx,
          vy,
          radius,
          damage: dmg,
          isCrit: false,
          pierceLeft: pierce ?? 1,
          bounceLeft: 0,
          homingStrength: homing ?? 0,
          chainLevel: 0,
          emberLevel: 0,
          life: 1.5,
          maxLife: 1.5,
          hitEnemyIds: new Set(),
          trailColor: color,
          angle: Math.atan2(vy, vx),
          scale: 1.15
        });
      },
      freezeEnemies: (cx, cy, radius, durationSec) => {
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - cx, e.y - cy) <= radius + e.radius) {
            if (e.isBoss) {
              e.slowTimer = Math.max(e.slowTimer ?? 0, durationSec);
            } else {
              e.slowTimer = Math.max(e.slowTimer ?? 0, durationSec);
              e.aiState = 'recover';
              e.aiTimer = Math.max(e.aiTimer ?? 0, durationSec * 0.85);
            }
          }
        }
      },
      floatText: (x, y, text, color, scale) => this.spawnFloatingText(x, y, text, color, scale ?? 1),
      playSfx: (kind) => {
        if (kind === 'ice') this.sound.playShieldReflect();
        else if (kind === 'keyblade') this.sound.playCrit();
        else if (kind === 'frenzy') this.sound.playNova();
        else if (kind === 'feather') this.sound.playDash();
        else if (kind === 'cat_bristle') this.sound.playCatMeow();
        else this.sound.playSparkle();
      }
    };
  }

  private isRelicEligibleForPool(id: UpgradeItemId): boolean {
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    if (!cfg || cfg.retiredFromRelicPool || V21_RETIRED_STAT_IDS.has(id)) return false;
    if (this.scrappedRelicIds.has(id)) return false;
    if ((this.player.upgrades[id] ?? 0) >= 1) return false;
    if (!this.isItemUnlocked(id)) return false;
    if (this.activeVowId === 'observatory' && cfg.category === 'curse') return false;
    return true;
  }

  private applyRunSupply(supplyId: RunSupplyId): void {
    this.sound.playChest();
    if (supplyId === 'whetstone') {
      this.runSupplyBuffs.dmgFlat += 4;
      this.spawnFloatingText(this.player.x, this.player.y - 30, '🗡 基础伤害 +4', '#ffd166', 1.15);
    } else if (supplyId === 'clockwork_oil') {
      this.runSupplyBuffs.fireMult *= 0.91;
      this.spawnFloatingText(this.player.x, this.player.y - 30, '⚙ 攻击速度 +10%', '#7bf5ff', 1.15);
    } else if (supplyId === 'feather_insole') {
      this.runSupplyBuffs.speedFlat += 16;
      this.spawnFloatingText(this.player.x, this.player.y - 30, '🪶 移动速度 +16', '#5eead4', 1.15);
    } else if (supplyId === 'crimson_chalice') {
      this.runSupplyBuffs.maxHpFlat += 20;
      this.player.maxHp += 20;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
      this.spawnFloatingText(this.player.x, this.player.y - 30, '🍷 最大生命 +20', '#ff7aa2', 1.15);
    }
  }

  private getHauntCallbacks(): HauntCallbacks {
    return {
      damageEnemy: (uid, dmg, labelColor, text, stunSec) => {
        const enemy = this.enemies.find((e) => e.uid === uid && e.hp > 0);
        if (!enemy) return;
        this.damageEnemy(enemy, dmg, this.player.x, this.player.y, 60, false, true, true, 'other');
        this.v21RelicRuntime.onEnvOrHauntHitEnemy(
          this.player.upgrades,
          this.gildedRelicIds,
          this.player.x,
          this.player.y,
          enemy.x,
          enemy.y,
          this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
          this.enemies,
          this.getV21Callbacks()
        );
        if (stunSec && enemy.hp > 0 && !enemy.isBoss) {
          enemy.aiState = 'recover';
          enemy.aiTimer = Math.max(enemy.aiTimer ?? 0, stunSec);
        }
        if (text && enemy.hp > 0) {
          this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 10, text, labelColor, 0.92);
        }
      },
      damagePlayer: (dmg, sourceLabel) => {
        if (this.player.invulnTimer > 0) return;
        const collarMult = (this.player.upgrades.blasphemous_collar ?? 0) > 0 ? 1.15 : 1;
        const finalDmg = Math.max(dmg, Math.round(dmg * collarMult));
        this.damagePlayer(finalDmg);
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 24,
          collarMult > 1 ? `${sourceLabel} (+15%)` : sourceLabel,
          '#ff99ac',
          0.9
        );
      },
      floatText: (x, y, text, color, scale) => this.spawnFloatingText(x, y, text, color, scale ?? 1),
      playSfx: (kind) => {
        if (kind === 'bite') this.sound.playPlayerHurt();
        else if (kind === 'bell') this.sound.playBossBreak();
        else if (kind === 'beam') this.sound.playLaserBeam(false);
        else if (kind === 'boom') this.sound.playExplosion();
        else this.sound.playSparkle();
      },
      addTrauma: (amount) => this.addShake(Math.min(0.45, amount * 0.65), Math.min(10, amount * 18))
    };
  }

  private getBossArenaCallbacks(): BossArenaCallbacks {
    return {
      damageBoss: (boss, dmg, label, color, stunSec, vulnSec) => {
        if (!boss || boss.hp <= 0) return;
        if (vulnSec && vulnSec > 0) {
          this.bossArenas.bossVulnerableTimer = Math.max(this.bossArenas.bossVulnerableTimer, vulnSec);
        }
        this.damageEnemy(boss, dmg, boss.x, boss.y, 0, false, true, true, 'other');
        if (stunSec && stunSec > 0 && !this.tryConsumeBossFirstControlImmune(boss)) {
          boss.stunned = true;
          boss.aiState = 'recover';
          boss.aiTimer = Math.max(boss.aiTimer ?? 0, stunSec);
        }
        this.spawnFloatingText(boss.x, boss.y - boss.radius - 20, label, color, 1.2);
      },
      healBoss: (boss, amount, label) => {
        if (!boss || boss.hp <= 0) return;
        boss.hp = Math.min(boss.maxHp, boss.hp + amount);
        this.spawnFloatingText(boss.x, boss.y - boss.radius - 16, label, '#ff6b81', 0.96);
      },
      damagePlayer: (amount, srcX, srcY, label) => {
        if (this.player.invulnTimer > 0) return;
        this.damagePlayer(amount, srcX, srcY);
        if (label) this.spawnFloatingText(this.player.x, this.player.y - 30, label, '#ff4769', 1.0);
      },
      applyPlayerSlow: (durationSec) => {
        this.playerTideSlowTimer = Math.max(this.playerTideSlowTimer, durationSec);
      },
      healSanity: (amount, label) => {
        this.shiftSanity(amount, { ignoreCalm: true, quiet: true });
        this.spawnFloatingText(this.player.x, this.player.y - 36, label, '#c77dff', 1.05);
      },
      clearEnemyBullets: (cx, cy, radius) => {
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = this.enemyProjectiles[i];
          if (Math.hypot(ep.x - cx, ep.y - cy) <= radius) {
            this.enemyProjectiles.splice(i, 1);
          }
        }
      },
      applyPlayerDrift: (dx, dy) => {
        this.player.x += dx;
        this.player.y += dy;
      },
      floatText: (x, y, text, color, scale = 1.05) => this.spawnFloatingText(x, y, text, color, scale),
      playSfx: (kind) => {
        if (kind === 'bell') this.sound.playBossBreak();
        else if (kind === 'boom' || kind === 'break') this.sound.playNova();
        else if (kind === 'ice') this.sound.playShieldReflect();
        else if (kind === 'stun') this.sound.playHit();
        else this.sound.playSparkle();
      },
      addTrauma: (amt) => this.addTrauma(amt)
    };
  }

  private getVariantCallbacks(): VariantCallbacks {
    return {
      damageEnemy: (uid, dmg, srcX, srcY, kb, label) => {
        const enemy = this.enemies.find((e) => e.uid === uid && e.hp > 0);
        if (!enemy) return;
        this.damageEnemy(enemy, dmg, srcX, srcY, kb, false, true, false, 'other');
        this.v21RelicRuntime.onEnvOrHauntHitEnemy(
          this.player.upgrades,
          this.gildedRelicIds,
          this.player.x,
          this.player.y,
          enemy.x,
          enemy.y,
          this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
          this.enemies,
          this.getV21Callbacks()
        );
        if (label && enemy.hp > 0) {
          this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 8, label, '#ffd166', 0.95);
        }
      },
      damagePlayer: (dmg, sourceLabel) => {
        if (this.player.invulnTimer > 0) return;
        this.damagePlayer(dmg);
        this.spawnFloatingText(this.player.x, this.player.y - 24, sourceLabel, '#ff9e6b', 0.95);
      },
      pushPlayerTo: (x, y) => {
        this.player.x = x;
        this.player.y = y;
        this.v2PrevPlayerX = x;
        this.v2PrevPlayerY = y;
      },
      floatText: (x, y, text, color) => this.spawnFloatingText(x, y, text, color, 1.05),
      onBonusReward: (kind) => {
        if (kind === 'ember_circle') {
          this.spawnPickup('chest', 0, -28, 1);
          this.spawnPickup('gold', -34, 10, 12);
          this.spawnPickup('xp_large', 34, 10, 35);
          this.callbacks.onChestOpened('🔥 献祭篝火阵满充：圣物宝箱与余烬已降临！');
        } else {
          this.spawnPickup('chest', this.player.x, Math.min(this.player.y - 36, 40), 1);
          this.spawnPickup('gold', this.player.x + 30, this.player.y, 10);
          this.spawnPickup('key', this.player.x - 30, this.player.y, 1);
          this.callbacks.onChestOpened('🎁 贪婪铁笼限时夺宝成功：鎏金宝箱已开启！');
        }
      },
      playSfx: (kind) => {
        if (kind === 'mirror') this.sound.playShieldReflect();
        else if (kind === 'collapse') this.sound.playCrateBreak();
        else if (kind === 'pendulum') this.sound.playBlock();
        else if (kind === 'reward') this.sound.playChest();
        else this.sound.playPause(true);
      },
      addTrauma: (amount) => this.addShake(Math.min(0.4, amount * 0.6), Math.min(9, amount * 16))
    };
  }

  private getV2RelicCallbacks(): V2RelicCallbacks {
    return {
      damageEnemy: (uid, dmg, color, slowSec, label, kb) => {
        const enemy = this.enemies.find((e) => e.uid === uid && e.hp > 0);
        if (!enemy) return;
        this.damageEnemy(enemy, dmg, this.player.x, this.player.y, kb ?? 95, false, false, false, 'other');
        if (this.hasSynergy('borrowed_soul') && (label?.includes('烛') || label?.includes('焚渊'))) {
          this.v21RelicRuntime.onEnvOrHauntHitEnemy(
            this.player.upgrades,
            this.gildedRelicIds,
            this.player.x,
            this.player.y,
            enemy.x,
            enemy.y,
            this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
            this.enemies,
            this.getV21Callbacks()
          );
        }
        if (slowSec && slowSec > 0 && enemy.hp > 0 && !enemy.isBoss) {
          enemy.slowTimer = Math.max(enemy.slowTimer ?? 0, slowSec);
        }
        if (label && enemy.hp > 0) {
          this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 10, label, color, 0.94);
        }
      },
      damagePlayer: (dmg, sourceLabel) => {
        if (this.player.invulnTimer > 0) return;
        this.damagePlayer(dmg);
        this.spawnFloatingText(this.player.x, this.player.y - 24, sourceLabel, '#ff8a3d', 0.95);
      },
      spawnPlayerShot: (x, y, vx, vy, dmg, radius, color, homing, visualStyle) => {
        if (this.projectiles.length >= 420) return;
        this.projectiles.push({
          uid: this.uidCounter++,
          fromCat: false,
          isMagePassive: true,
          spriteId: 'proj_tear',
          relicVisual: visualStyle,
          x,
          y,
          vx,
          vy,
          radius,
          damage: dmg,
          isCrit: false,
          pierceLeft: 1,
          bounceLeft: 0,
          homingStrength: homing ?? 0,
          chainLevel: 0,
          emberLevel: 0,
          life: 1.4,
          maxLife: 1.4,
          hitEnemyIds: new Set(),
          trailColor: color,
          angle: Math.atan2(vy, vx),
          scale: 1.15
        });
      },
      floatText: (x, y, text, color, scale) => this.spawnFloatingText(x, y, text, color, scale ?? 1),
      playSfx: (kind) => {
        if (kind === 'bell') this.sound.playSparkle();
        else if (kind === 'coin') this.sound.playCoinBag();
        else if (kind === 'moth') this.sound.playShoot('arcane_tear');
        else if (kind === 'boom') this.sound.playExplosion();
        else if (kind === 'cloak') this.sound.playDash();
        else if (kind === 'anklet') this.sound.playShieldReflect();
        else if (kind === 'scythe') this.sound.playCrit();
        else this.sound.playSparkle();
      },
      addTrauma: (amount) => this.addShake(Math.min(0.45, amount * 0.6), Math.min(9, amount * 16))
    };
  }

  private update(dt: number): void {
    this.elapsedSeconds += dt;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.portalArmTimer > 0) this.portalArmTimer = Math.max(0, this.portalArmTimer - dt);
    if (this.roomTransitionGrace > 0) this.roomTransitionGrace = Math.max(0, this.roomTransitionGrace - dt);
    if (this.eventCooldown > 0) this.eventCooldown = Math.max(0, this.eventCooldown - dt);
    this.updateHeroAnimTimers(dt);
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      this.player.hurtRageTimer = Math.max(0, (this.player.hurtRageTimer ?? 0) - dt);
    }
    // 主动技能冷却、举盾、回响钟铛与圣烛受击闪烁
    this.heroSkillCd = Math.max(0, this.heroSkillCd - dt);
    this.player.skillCooldown = this.heroSkillCd;
    this.catSkillCd = Math.max(0, this.catSkillCd - dt);
    this.player.catSkillCooldown = this.catSkillCd;
    this.techSkillCd = Math.max(0, this.techSkillCd - dt);
    this.consumeBufferedSkills();
    if (this.heroGuardTimer > 0) this.heroGuardTimer = Math.max(0, this.heroGuardTimer - dt);
    if (this.guardBlockFlash > 0) this.guardBlockFlash = Math.max(0, this.guardBlockFlash - dt);
    if (this.guardExpandTimer > 0) this.guardExpandTimer = Math.max(0, this.guardExpandTimer - dt);
    if (this.knightRiposteCd > 0) this.knightRiposteCd = Math.max(0, this.knightRiposteCd - dt);
    if (this.rangerStreakTimer > 0) {
      this.rangerStreakTimer = Math.max(0, this.rangerStreakTimer - dt);
      if (this.rangerStreakTimer === 0) this.rangerHitStreak = 0;
    }
    if (this.rangerGaleTimer > 0) this.rangerGaleTimer = Math.max(0, this.rangerGaleTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      this.dashGhosts[i].timer -= dt;
      if (this.dashGhosts[i].timer <= 0) this.dashGhosts.splice(i, 1);
    }
    for (let i = this.heroNovaFx.length - 1; i >= 0; i--) {
      this.heroNovaFx[i].timer -= dt;
      if (this.heroNovaFx[i].timer <= 0) this.heroNovaFx.splice(i, 1);
    }
    if (this.echoBellTimer > 0) this.echoBellTimer = Math.max(0, this.echoBellTimer - dt);
    if (this.shopDiscountTimer > 0) this.shopDiscountTimer = Math.max(0, this.shopDiscountTimer - dt);
    if ((this.player.calmTimer ?? 0) > 0) {
      this.player.calmTimer = Math.max(0, (this.player.calmTimer ?? 0) - dt);
    }
    // V1.2 心智蚀心（0%）周期低语脉冲（每 4.0s 扣 3 HP，最低锁 1 HP 绝不即死）与恍惚/狂乱无害低语
    const curSanTier = this.getSanityTier();
    if (curSanTier === 'shattered' && (this.player.calmTimer ?? 0) <= 0) {
      this.shatteredPulseTimer += dt;
      if (this.shatteredPulseTimer >= 4.0) {
        this.shatteredPulseTimer = 0;
        if (this.player.hp > 1) {
          this.player.hp = Math.max(1, this.player.hp - 3);
          this.player.hitFlashTimer = 0.14;
          this.spawnFloatingText(this.player.x, this.player.y - 34, '蚀心低语 -3', '#c77dff', 1.05);
        } else {
          this.spawnFloatingText(this.player.x, this.player.y - 34, '蚀心低语…', '#c77dff', 0.95);
        }
        this.spawnParticles(this.player.x, this.player.y, '#9d4edd', 6, 80);
      }
    } else if (curSanTier === 'uneasy' || curSanTier === 'frayed') {
      this.sanityWhisperTimer -= dt;
      if (this.sanityWhisperTimer <= 0) {
        this.sanityWhisperTimer = curSanTier === 'frayed' ? 10 : 15;
        const whispers = ['“星群正在靠近…”', '“听见钟声了吗…”', '“回头看看阴影…”', '“别松开灯火…”'];
        const pick = whispers[Math.floor(this.combatRng.next() * whispers.length)];
        this.spawnFloatingText(this.player.x, this.player.y - 46, pick, '#c77dff', 0.85);
      }
    }
    if (this.stageMemoryTimer > 0) {
      this.stageMemoryTimer = Math.max(0, this.stageMemoryTimer - dt);
      if (this.stageMemoryTimer === 0) this.stageMemoryKind = null;
    }
    if (this.roomCandle && this.roomCandle.flash > 0) {
      this.roomCandle.flash = Math.max(0, this.roomCandle.flash - dt);
    }

    const curRoom = this.getCurrentRoom();
    if (!curRoom.cleared && curRoom.objective?.kind === 'timed') {
      this.roomTimer += dt;
    }
    for (const box of curRoom.obstacles) {
      if (box.hitFlashTimer && box.hitFlashTimer > 0) {
        box.hitFlashTimer = Math.max(0, box.hitFlashTimer - dt);
      }
    }

    if (this.bossAlertTimer > 0) {
      this.bossAlertTimer = Math.max(0, this.bossAlertTimer - dt);
      if (this.bossAlertTimer === 0) {
        this.bossAlertText = null;
      }
    }

    this.updateTideCycle(dt);
    this.updateCocoonSeal(dt);
    this.updatePlayer(dt);
    this.updateManualShooting(dt);
    this.updateCatCompanion(dt);
    if (this.valgothArena.active) {
      const valgothBoss = this.enemies.find((en) => en.configId === 'boss_valgoth' && en.hp > 0) ?? null;
      updateValgothArena(
        this.valgothArena,
        dt,
        this.player.x,
        this.player.y,
        this.player.radius,
        valgothBoss,
        this.getValgothArenaHooks()
      );
    }
    this.updateProjectiles(dt);
    this.updateEnemyProjectiles(dt);
    // V2.0 更新战斗房机关变体 / 6 大活体古神惩罚 / 10 件跨流派机制道具
    {
      const v2Room = this.getCurrentRoom();
      const rawMoveDist = Math.hypot(this.player.x - this.v2PrevPlayerX, this.player.y - this.v2PrevPlayerY);
      const movedDist = rawMoveDist > 120 ? 0 : rawMoveDist;
      this.v2PrevPlayerX = this.player.x;
      this.v2PrevPlayerY = this.player.y;
      const isCombatActive =
        !v2Room.cleared &&
        (v2Room.type === 'combat' || v2Room.type === 'boss' || v2Room.type === 'cursed') &&
        this.enemies.length > 0;
      const enemyRefs = this.enemies.map((e) => ({
        uid: e.uid,
        x: e.x,
        y: e.y,
        radius: e.radius,
        hp: e.hp,
        maxHp: e.maxHp,
        isBoss: e.isBoss
      }));
      this.roomVariants.update(
        dt,
        v2Room.width,
        v2Room.height,
        isCombatActive,
        this.player.x,
        this.player.y,
        this.player.radius,
        this.player.invulnTimer > 0,
        enemyRefs,
        this.getVariantCallbacks()
      );
      const hauntRm = this.hauntSystem.update({
        dt,
        roomW: v2Room.width,
        roomH: v2Room.height,
        playerX: this.player.x,
        playerY: this.player.y,
        playerMoving: movedDist > 0.8 || Math.hypot(this.player.vx, this.player.vy) > 10,
        playerAimAngle: this.player.aimAngle,
        playerInvuln: this.player.invulnTimer > 0,
        isCombatActive,
        enemies: enemyRefs,
        enemyProjectiles: this.enemyProjectiles,
        rng: () => this.v2Rng.next(),
        callbacks: this.getHauntCallbacks()
      });
      const relicRm = this.v2RelicRuntime.update(
        dt,
        v2Room.width,
        v2Room.height,
        this.player.x,
        this.player.y,
        movedDist,
        this.player.invulnTimer > 0,
        this.player.upgrades,
        this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
        enemyRefs,
        this.enemyProjectiles,
        this.getV2RelicCallbacks(),
        isCombatActive,
        () => this.v2Rng.next(),
        {
          hasInfernoMothSea: this.hasSynergy('inferno_moth_sea'),
          hasBorrowedSoul: this.hasSynergy('borrowed_soul'),
          gildedIds: this.gildedRelicIds
        }
      );
      this.v21RelicRuntime.update(
        dt,
        isCombatActive,
        this.player.upgrades,
        this.gildedRelicIds,
        this.player.keys ?? 0,
        this.player.x,
        this.player.y,
        this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
        this.stage.stageNumber,
        enemyRefs,
        this.getV21Callbacks()
      );
      if (this.bossArenas.activeBossId) {
        const activeBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
        this.bossArenas.update({
          dt,
          roomW: v2Room.width,
          roomH: v2Room.height,
          playerX: this.player.x,
          playerY: this.player.y,
          playerRadius: this.player.radius,
          boss: activeBoss,
          tidePhase: this.tidePhase,
          alignment: this.eldritchSystem.alignment,
          enemyProjectiles: this.enemyProjectiles,
          playerProjectiles: this.projectiles,
          cb: this.getBossArenaCallbacks()
        });
        this.updateBossMutators(dt, activeBoss);
      }
      if (this.trinityBosses.activeBossId) {
        const tBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
        this.trinityBosses.update(dt, tBoss, this.player.x, this.player.y, this.enemyProjectiles, this.getTrinityBossCallbacks());
      }
      if (this.roomMechanics.activeMechanic) {
        this.roomMechanics.update(dt, this.player.x, this.player.y, this.enemies, this.getRoomMechanicCallbacks());
      }
      // V4.0a/V4.8 剧情模式无阻塞教学销账（修复 sanity 每帧无限复读，仅本局提示 1 次）
      if (this.gameMode === 'story' && !this.isBossRush) {
        if (this.ftueContextTimer > 0) {
          this.ftueContextTimer = Math.max(0, this.ftueContextTimer - dt);
          if (this.ftueContextTimer === 0) this.ftueContextHint = null;
        }
        if (!this.hasFtueFlag('move') && movedDist > 0.6) {
          this.ftueMoveAccum += dt;
          if (this.ftueMoveAccum >= 1.5) this.markFtueDone('move');
        }
        if (this.ftueSanityBannerTimer > 0) {
          this.ftueSanityBannerTimer = Math.max(0, this.ftueSanityBannerTimer - dt);
        } else if (
          !this.hasFtueFlag('sanity') &&
          !this.ftueSanityPromptedThisRun &&
          (this.getSanityValue() < 75 || this.hauntSystem.getIds().length > 0)
        ) {
          this.ftueSanityPromptedThisRun = true;
          this.ftueSanityBannerTimer = 5.0;
        }
      }
      if (hauntRm.length > 0 || relicRm.length > 0) {
        const merged = Array.from(new Set([...hauntRm, ...relicRm])).sort((a, b) => b - a);
        for (let ri = 0; ri < merged.length; ri++) {
          const idx = merged[ri];
          if (idx >= 0 && idx < this.enemyProjectiles.length) {
            this.enemyProjectiles.splice(idx, 1);
          }
        }
      }
    }
    this.updateHazards(dt);
    this.updateR8Effects(dt);
    this.updateOrbitBlades(dt);
    this.updateEnemies(dt);
    this.updateWave2Reinforcements(dt);
    this.updateTraps(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);
    const tu = this.player.upgrades;
    // V1.3 观测之誓：心智 <50% 时禁械频率 -30%，II 阶频率 +25%，III 阶命中附带减速
    let techDtMult = 1;
    if (this.activeVowId === 'observatory') {
      if (this.getSanityValue() < 50) techDtMult *= 0.7;
      if (this.vowTier >= 2) techDtMult *= 1.25;
    }
    const obsSlowOnHit = this.activeVowId === 'observatory' && this.vowTier >= 3;
    this.techSystem.update(
      dt * techDtMult,
      performance.now() / 1000,
      this.phase === 'playing',
      this.isPlayerFiringNow,
      this.player.x,
      this.player.y,
      this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
      {
        pylon: tu.tesla_pylon ?? 0,
        rail: tu.rail_capacitor ?? 0,
        gravity: tu.gravity_well ?? 0,
        drone: tu.drone_turret ?? 0,
        hasCoilGridSynergy: this.hasSynergy('star_coil_grid')
      },
      this.enemies,
      this.enemyProjectiles,
      (e, dmg, stun) => {
        this.damageEnemy(e, dmg, this.player.x, this.player.y, 40, false, false, false, 'tech');
        if (obsSlowOnHit && e.hp > 0 && !e.isBoss) {
          e.slowTimer = Math.max(e.slowTimer ?? 0, 1.4);
        }
        if (stun && e.hp > 0 && !e.isBoss) {
          e.aiState = 'recover';
          e.aiTimer = Math.max(e.aiTimer ?? 0, 0.35);
        }
      },
      (e, dmg) => {
        this.damageEnemy(e, dmg, this.player.x, this.player.y, 30, false, false, false, 'tech');
        if (obsSlowOnHit && e.hp > 0 && !e.isBoss) {
          e.slowTimer = Math.max(e.slowTimer ?? 0, 1.4);
        }
      },
      this.getTechMetaMults()
    );
    // V5.0 克苏鲁降临系统：禁封星碑驻留镇压 & 高降临度「古神凝视」裂隙扫射眼
    const activeRoom = this.getCurrentRoom();
    this.eldritchSystem.update(
      dt,
      activeRoom.type === 'combat' && !activeRoom.cleared,
      this.player.x,
      this.player.y,
      this.keys.has('e'),
      activeRoom.width,
      activeRoom.height,
      (ox, oy) => this.handleObeliskCleansed(ox, oy),
      (gx, gy, rad, dmg) => {
        if (Math.hypot(this.player.x - gx, this.player.y - gy) <= rad + this.player.radius * 0.6) {
          this.damagePlayer(dmg);
        }
        this.spawnParticles(gx, gy, '#cf8aff', 14, 150);
      },
      () =>
        this.forkRng(
          `eldritch:gaze:${this.stage.stageNumber}:${activeRoom.key}:${++this.rngCounters.gaze}`
        ).next()
    );
    this.checkPortalEntry();
    this.checkRoomEventTrigger();

    const room = this.getCurrentRoom();
    const halfWorldW = this.viewW / (2 * this.worldScale);
    const halfWorldH = this.viewH / (2 * this.worldScale);
    const boundW = room.width / 2 + WALL_THICKNESS + 24;
    const boundH = room.height / 2 + WALL_THICKNESS + 24;

    const targetCamX =
      halfWorldW >= boundW ? 0 : Math.max(-(boundW - halfWorldW), Math.min(boundW - halfWorldW, this.player.x));
    const targetCamY =
      halfWorldH >= boundH ? 0 : Math.max(-(boundH - halfWorldH), Math.min(boundH - halfWorldH, this.player.y));

    const lerp = 1 - Math.exp(-10 * dt);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }

    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 10) {
      this.autoSaveTimer = 0;
      this.saveCurrentRun();
    }
  }

  private updatePlayer(dt: number): void {
    // 疾影翻滚：短时间内沿翻滚方向冲刺，采样翠绿幻影残影队列与落点风环
    if (this.dashTimer > 0) {
      const prevDash = this.dashTimer;
      this.player.vx = this.dashDirX * 1050;
      this.player.vy = this.dashDirY * 1050;
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      this.player.animTimer += dt * 14;
      this.dashTrailTimer -= dt;
      if (this.dashTrailTimer <= 0) {
        this.dashTrailTimer = 0.024;
        this.dashGhosts.push({
          x: this.player.x,
          y: this.player.y,
          facing: this.player.facing,
          frame: Math.floor(this.player.animTimer) % 4,
          timer: 0.24,
          maxTimer: 0.24
        });
        if (this.dashGhosts.length > 7) this.dashGhosts.shift();
      }
      this.resolvePlayerRoomCollision();
      // 最后一帧在落点展开翡翠收束波
      if (prevDash - dt <= 0) {
        this.novas.push({
          x: this.player.x,
          y: this.player.y,
          maxRadius: 34,
          timer: 0.22,
          maxTimer: 0.22,
          color: '#7dffcd'
        });
        this.spawnParticles(this.player.x, this.player.y, '#7dffcd', 8, 120);
      }
      return;
    }

    const input = this.readMoveInput();
    const dx = input.x;
    const dy = input.y;
    const speedScale = input.scale;

    const len = Math.hypot(dx, dy);
    const moveSpeed = this.getMoveSpeed() * speedScale;
    if (len > 0) {
      const nx = dx / len;
      const ny = dy / len;
      this.player.vx = nx * moveSpeed;
      this.player.vy = ny * moveSpeed;
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      // 智能面向优先级：未主动攻击/蓄力/鼠标瞄准时，面向与脚底箭头平滑跟随走位方向
      if (!this.isAimControllingFacing()) {
        if (Math.abs(nx) > 0.1) {
          this.setHeroFacing(nx >= 0 ? 1 : -1);
        }
        const moveAngle = Math.atan2(ny, nx);
        const angleDiff = Math.atan2(
          Math.sin(moveAngle - this.player.aimAngle),
          Math.cos(moveAngle - this.player.aimAngle)
        );
        const turnLerp = 1 - Math.exp(-14 * dt);
        this.player.aimAngle += angleDiff * turnLerp;
      }
      this.player.animTimer += dt * 8;

      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.13;
        this.particles.push({
          x: this.player.x + (this.vfxRng.next() - 0.5) * 10,
          y: this.player.y + 18,
          vx: -nx * 24 + (this.vfxRng.next() - 0.5) * 14,
          vy: -ny * 24 - 8,
          size: 4,
          color: 'rgba(170, 184, 212, 0.55)',
          life: 0.25,
          maxLife: 0.25
        });
      }
      if (this.phase === 'playing') {
        const stepDx = this.player.x - this.lastFootX;
        const stepDy = this.player.y - this.lastFootY;
        const stepDist = Math.hypot(stepDx, stepDy);
        if (stepDist > 120) {
          this.footstepDistAcc = 0;
        } else {
          this.footstepDistAcc += stepDist;
          if (this.footstepDistAcc >= 36) {
            this.footstepDistAcc = 0;
            this.decals.addDecal('footstep', this.player.x, this.player.y + 10, {
              radius: 5.5,
              angle: Math.atan2(dy, dx),
              seed: this.vfxRng.next() * 1000
            });
          }
        }
        this.lastFootX = this.player.x;
        this.lastFootY = this.player.y;
      }
    } else {
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.animTimer += dt * 2;
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }
    if (this.player.hitFlashTimer > 0) {
      this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    }
    if (this.bossWindowTimer > 0) {
      this.bossWindowTimer = Math.max(0, this.bossWindowTimer - dt);
      if (this.bossWindowTimer <= 0) {
        this.bossWindowDmg = 0;
      }
    }
    if (this.lockedChestHintTimer > 0) {
      this.lockedChestHintTimer = Math.max(0, this.lockedChestHintTimer - dt);
    }
    // V1.3 荒雷之誓：雷跃倒计时、站立 >1.2s 雷噬戒律、III 阶高压雷弧路径电击
    if (this.stormLeapTimer > 0) {
      this.stormLeapTimer = Math.max(0, this.stormLeapTimer - dt);
    }
    if (this.activeVowId === 'storm' && this.phase === 'playing') {
      const curRoom = this.getCurrentRoom();
      const inActiveCombat =
        !curRoom.cleared && (curRoom.type === 'combat' || curRoom.type === 'boss' || curRoom.type === 'cursed');
      const isStanding = Math.hypot(this.player.vx, this.player.vy) < 10;
      if (inActiveCombat && isStanding) {
        this.stormStandTimer += dt;
        if (this.stormStandTimer > 1.2) {
          this.stormLeashSanTimer += dt;
          if (this.stormLeashSanTimer >= 1.0) {
            this.stormLeashSanTimer -= 1.0;
            this.shiftSanity(-1, { quiet: true });
            this.spawnFloatingText(this.player.x, this.player.y - 44, '⚡ 雷噬 -1 心智', '#63d2ff', 0.85);
          }
        }
      } else {
        this.stormStandTimer = 0;
        this.stormLeashSanTimer = 0;
      }
      if (this.stormTrailTimer > 0) {
        this.stormTrailTimer = Math.max(0, this.stormTrailTimer - dt);
        this.stormTrailTickTimer -= dt;
        if (this.stormTrailTickTimer <= 0) {
          this.stormTrailTickTimer = 0.4;
          const arcDmg = Math.max(8, Math.round(this.getHeroConfig().baseDamage * this.getDamageMultiplier() * 0.45));
          for (const e of [...this.enemies]) {
            if (e.hp > 0 && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 120) {
              this.damageEnemy(e, arcDmg, this.player.x, this.player.y, 40, false, false, false, 'storm');
            }
          }
          this.spawnParticles(this.player.x, this.player.y, '#63d2ff', 4, 80);
        }
      }
    } else {
      this.stormStandTimer = 0;
      this.stormLeashSanTimer = 0;
      this.stormTrailTimer = 0;
    }

    // V1.4 避雷护膜、铁壁护壳、盲主余雷增伤、雷影残步、双极电弧、盲主雷烙与敌人感电/星痕/灼烧倒计时
    if (this.stormWardTimer > 0) this.stormWardTimer = Math.max(0, this.stormWardTimer - dt);
    if (this.stormWardCd > 0) this.stormWardCd = Math.max(0, this.stormWardCd - dt);
    if (this.valgothBacklashBuffTimer > 0) this.valgothBacklashBuffTimer = Math.max(0, this.valgothBacklashBuffTimer - dt);
    const bastionLv = this.player.upgrades.iron_bastion ?? 0;
    if (bastionLv > 0 && this.ironBastionShield <= 0 && this.ironBastionCd > 0) {
      this.ironBastionCd = Math.max(0, this.ironBastionCd - dt);
      if (this.ironBastionCd <= 0) {
        this.ironBastionShield = bastionLv * 12;
        this.spawnFloatingText(this.player.x, this.player.y - 44, `🛡 护壳再生 (${this.ironBastionShield})`, '#a5b1c2', 0.92);
      }
    }
    // V1.5 雷霆遗物效应、双极电弧/裂穹雷狱电塔锚点、盲主雷印与元素状态步进（委托 combatEffects.ts）
    const weaponBaseDmg = this.getHeroConfig().baseDamage * this.getDamageMultiplier();
    const voltLv = this.player.upgrades.volt_capacitor ?? 0;
    const voltMult = 1 + voltLv * 0.22;
    updateStormAfterimages(this.stormAfterimages, this.bipolarArcs, dt, {
      playerX: this.player.x,
      playerY: this.player.y,
      enemies: this.enemies,
      hasCatThunderPounce: this.hasSynergy('cat_thunder_pounce'),
      onDamageEnemy: (e, dmg, sx, sy, kb, crit, ignShield, ignWard) =>
        this.damageEnemy(e, dmg, sx, sy, kb, crit, ignShield, ignWard, 'storm'),
      onApplyShock: (e, stacks, baseDmg) => this.applyShockStack(e, stacks, baseDmg),
      onCatThunderPounce: (target, arcStartX, arcStartY) => {
        const pounceDmg = Math.max(24, Math.round(weaponBaseDmg * 0.9 * voltMult));
        this.cat.x = target.x + (target.x >= this.player.x ? -18 : 18);
        this.cat.y = target.y;
        this.damageEnemy(target, pounceDmg, arcStartX, arcStartY, 100, false, true, false, 'cat');
        this.applyShockStack(target, 2, pounceDmg);
        this.bipolarArcs.push({
          x1: arcStartX,
          y1: arcStartY,
          x2: target.x,
          y2: target.y,
          timer: 0.28,
          maxTimer: 0.28,
          color: '#ffe680',
          isPersistent: false
        });
        this.spawnParticles(target.x, target.y, '#ffe680', 10, 150);
        this.sound.playCatPounce();
        this.spawnFloatingText(target.x, target.y - target.radius - 20, '⚡🐾 炸毛电扑!', '#ffe680', 1.18);
      },
      onSpawnParticles: (x, y, color, count, spd) => this.spawnParticles(x, y, color, count, spd),
      onPlayLightning: () => this.sound.playLightning()
    });
    updateBipolarArcsAndPylonCages(this.bipolarArcs, dt, {
      enemies: this.enemies,
      pylons: this.techSystem.pylons,
      hasStormPrismCage: this.hasSynergy('storm_prism_cage'),
      bipolarLevel: this.player.upgrades.bipolar_arc ?? 0,
      voltCapacitorLevel: voltLv,
      weaponBaseDamage: weaponBaseDmg,
      onDamageEnemy: (e, dmg, sx, sy, kb, crit, ignShield, ignWard) =>
        this.damageEnemy(e, dmg, sx, sy, kb, crit, ignShield, ignWard, 'storm'),
      onApplyShock: (e, stacks, baseDmg) => this.applyShockStack(e, stacks, baseDmg)
    });
    const valgothState = { timer: this.valgothBrandTimer, procCount: this.valgothProcCount };
    updateValgothBrand(dt, valgothState, {
      brandLevel: this.player.upgrades.valgoth_brand ?? 0,
      voltCapacitorLevel: voltLv,
      weaponBaseDamage: weaponBaseDmg,
      playerX: this.player.x,
      playerY: this.player.y,
      playerMaxHp: this.player.maxHp,
      playerSanity: this.player.sanity ?? 100,
      isPlaying: this.phase === 'playing',
      enemies: this.enemies,
      hasEclipseThunder: this.hasSynergy('eclipse_thunder'),
      onTriggerValgothPillar: (tx, ty, dmg, r, isBrand, applyParalyze) =>
        this.triggerValgothPillar(tx, ty, dmg, r, isBrand, applyParalyze),
      onEclipseThunderBonus: (target) => {
        const healAmt = Math.max(4, Math.round(this.player.maxHp * 0.04));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        if (target.hp > 0) this.applyShockStack(target, 1, weaponBaseDmg);
        this.spawnFloatingText(this.player.x, this.player.y - 38, `🌙⚡ 月蚀汲血 +${healAmt}`, '#d8f6ff', 1.05);
      },
      onSpawnBacklashHazard: (x, y, dmg) => {
        this.hazards.push({
          uid: this.uidCounter++,
          kind: 'valgoth_backlash',
          x,
          y,
          radius: 52,
          damage: dmg,
          timer: 0.75,
          maxTimer: 0.75,
          triggered: false
        });
        this.spawnFloatingText(x, y - 54, '⚡ 盲主余雷反噬!', '#d8f6ff', 1.0);
      }
    });
    this.valgothBrandTimer = valgothState.timer;
    this.valgothProcCount = valgothState.procCount;
    updateEnemyElementalStatuses(this.enemies, dt, (e, tickDmg) =>
      this.damageEnemy(e, tickDmg, e.x, e.y, 0, false, true, true, 'fire')
    );

    this.resolvePlayerRoomCollision();
  }

  /**
   * 玩家与房间障碍物、四面墙壁碰撞解析及门口跨房切换
   */
  private resolvePlayerRoomCollision(): void {
    if (this.phase === 'lobby') {
      for (const box of CAMP_OBSTACLES) {
        this.pushCircleOutOfBox(this.player, this.player.radius, box);
      }
      const clamped = clampPointToCamp(this.player.x, this.player.y, this.player.radius);
      this.player.x = clamped.x;
      this.player.y = clamped.y;
      return;
    }

    const room = this.getCurrentRoom();
    for (const box of room.obstacles) {
      this.pushCircleOutOfBox(this.player, this.player.radius, box);
    }

    const halfW = room.width / 2;
    const halfH = room.height / 2;
    const r = this.player.radius;

    // 当房间已清理且未在切换缓冲期时，允许走入已开启的大门切换到相邻房间
    if (room.cleared && this.roomTransitionGrace <= 0) {
      // 上锁的门：没有钥匙时把玩家推回房间内
      const lockedDir = this.getLockedDoorDir(room, halfW, halfH, r);
      if (lockedDir === 'up') {
        this.player.y = -halfH + r + 8;
      } else if (lockedDir === 'down') {
        this.player.y = halfH - r - 8;
      } else if (lockedDir === 'left') {
        this.player.x = -halfW + r + 8;
      } else if (lockedDir === 'right') {
        this.player.x = halfW - r - 8;
      }

      if (lockedDir) {
        if (this.bossAlertTimer <= 0) {
          this.sound.playHit();
          this.triggerAlert('🔒 这扇门上了锁：需要 1 把钥匙（木箱与精英守卫可能掉落，余烬坊也有售）');
        }
      } else if (this.cocoonSealed) {
        const atDoor =
          (room.doors.up && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y <= -halfH + r + 4) ||
          (room.doors.down && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y >= halfH - r - 4) ||
          (room.doors.left && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x <= -halfW + r + 4) ||
          (room.doors.right && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x >= halfW - r - 4);
        if (atDoor && this.bossAlertTimer <= 0) {
          this.sound.playHit();
          this.triggerAlert(`🕸 出口被琥珀茧膜封堵！攻击或按 E 撕开茧膜（剩余 ${Math.ceil(this.cocoonSealHp)} HP）`);
        }
      } else if (room.doors.up && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y <= -halfH + r + 2) {
        if (this.player.y <= -halfH + 4) {
          this.transitionToAdjacentRoom('up');
          return;
        }
      } else if (room.doors.down && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y >= halfH - r - 2) {
        if (this.player.y >= halfH - 4) {
          this.transitionToAdjacentRoom('down');
          return;
        }
      } else if (room.doors.left && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x <= -halfW + r + 2) {
        if (this.player.x <= -halfW + 4) {
          this.transitionToAdjacentRoom('left');
          return;
        }
      } else if (room.doors.right && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x >= halfW - r - 2) {
        if (this.player.x >= halfW - 4) {
          this.transitionToAdjacentRoom('right');
          return;
        }
      }
    }

    // 边界墙限位（在可通行门洞范围外阻挡）
    const doorsOpen = room.cleared && !this.cocoonSealed;
    const inHorzDoor = doorsOpen && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 10;
    const inVertDoor = doorsOpen && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 10;

    if (!(inHorzDoor && room.doors.up)) {
      this.player.y = Math.max(-halfH + r, this.player.y);
    }
    if (!(inHorzDoor && room.doors.down)) {
      this.player.y = Math.min(halfH - r, this.player.y);
    }
    if (!(inVertDoor && room.doors.left)) {
      this.player.x = Math.max(-halfW + r, this.player.x);
    }
    if (!(inVertDoor && room.doors.right)) {
      this.player.x = Math.min(halfW - r, this.player.x);
    }
    // V3.0 非矩形房型（八角切壁/十字扶壁/双桥深渊/矮石护栏）与 Boss 剧场实心底座碰撞
    const playerAirborne = this.dashTimer > 0 || this.cat.pounceTimer > 0;
    resolveEntityAgainstArch(this.player, r, room.archetype, room.width, room.height, playerAirborne);
    for (const col of this.bossArenas.getSolidColliders()) {
      this.pushCircleOutOfBox(this.player, r, col);
    }
  }

  /** 玩家是否正站在通往上锁房间的门洞里；返回该方向或 null */
  private getLockedDoorDir(room: RoomData, halfW: number, halfH: number, r: number): Direction | null {
    const dirs: Array<{ dir: Direction; inside: boolean; key: string }> = [
      {
        dir: 'up',
        inside: room.doors.up && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y <= -halfH + r + 2,
        key: roomKey(room.gx, room.gy - 1)
      },
      {
        dir: 'down',
        inside: room.doors.down && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 6 && this.player.y >= halfH - r - 2,
        key: roomKey(room.gx, room.gy + 1)
      },
      {
        dir: 'left',
        inside: room.doors.left && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x <= -halfW + r + 2,
        key: roomKey(room.gx - 1, room.gy)
      },
      {
        dir: 'right',
        inside: room.doors.right && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 6 && this.player.x >= halfW - r - 2,
        key: roomKey(room.gx + 1, room.gy)
      }
    ];
    const hasKey = (this.player.keys ?? 0) > 0;
    for (const d of dirs) {
      const neighbor = this.stage.rooms[d.key];
      // 没有钥匙才把玩家挡回来；有钥匙则放行，进入时自动消耗开锁
      if (d.inside && neighbor?.locked && !neighbor.visited && !hasKey) return d.dir;
    }
    return null;
  }

  private pushCircleOutOfBox(entity: { x: number; y: number }, radius: number, box: ObstacleBox): void {
    const minX = box.x - box.w / 2;
    const maxX = box.x + box.w / 2;
    const minY = box.y - box.h / 2;
    const maxY = box.y + box.h / 2;

    const closestX = Math.max(minX, Math.min(entity.x, maxX));
    const closestY = Math.max(minY, Math.min(entity.y, maxY));

    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.001) {
        const push = radius - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      } else {
        // 圆心落入矩形内部时，沿最近边推出
        const dLeft = Math.abs(entity.x - minX);
        const dRight = Math.abs(maxX - entity.x);
        const dTop = Math.abs(entity.y - minY);
        const dBottom = Math.abs(maxY - entity.y);
        const m = Math.min(dLeft, dRight, dTop, dBottom);
        if (m === dLeft) entity.x = minX - radius;
        else if (m === dRight) entity.x = maxX + radius;
        else if (m === dTop) entity.y = minY - radius;
        else entity.y = maxY + radius;
      }
    }
  }

  private transitionToAdjacentRoom(dir: Direction): void {
    const curRoom = this.getCurrentRoom();
    curRoom.savedPickups = this.pickups.map((p) => ({
      kind: p.kind,
      x: Math.round(p.x),
      y: Math.round(p.y),
      value: p.value
    }));

    const delta: Record<Direction, { dx: number; dy: number }> = {
      up: { dx: 0, dy: -1 },
      down: { dx: 0, dy: 1 },
      left: { dx: -1, dy: 0 },
      right: { dx: 1, dy: 0 }
    };

    const nextKey = roomKey(curRoom.gx + delta[dir].dx, curRoom.gy + delta[dir].dy);
    const nextRoom = this.stage.rooms[nextKey];
    if (!nextRoom) return;
    const firstVisit = !nextRoom.visited;

    // 上锁的门：首次进入消耗 1 把钥匙
    if (firstVisit && nextRoom.locked) {
      if ((this.player.keys ?? 0) <= 0) return;
      this.player.keys = (this.player.keys ?? 0) - 1;
      nextRoom.locked = false;
      this.sound.playChest();
      this.triggerAlert('🔓 用钥匙打开了上锁的门');
      this.sayCat('喵!钥匙真好用!');
    }

    this.stage.currentRoomKey = nextKey;
    nextRoom.visited = true;

    // 清理上一房残留弹幕与特效
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.playerInPoison = false;
    this.silkZones = [];
    this.empBursts = [];
    this.prismBeams = [];
    this.tideWaves = [];
    this.playerInSilk = false;
    this.playerTideSlowTimer = 0;
    this.knightRiposteCd = 0;
    this.rangerHitStreak = 0;
    this.rangerStreakTimer = 0;
    this.rangerGaleTimer = 0;
    this.dashGhosts = [];
    this.heroNovaFx = [];
    this.catBellUsedThisRoom = false;
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.enemies = [];
    this.resetWave2State();
    this.stageMemoryTimer = 0;
    this.stageMemoryKind = null;

    // 从对应入口进入新房间
    const entryOffset = 46;
    if (dir === 'up') {
      this.player.x = 0;
      this.player.y = nextRoom.height / 2 - entryOffset;
    } else if (dir === 'down') {
      this.player.x = 0;
      this.player.y = -nextRoom.height / 2 + entryOffset;
    } else if (dir === 'left') {
      this.player.x = nextRoom.width / 2 - entryOffset;
      this.player.y = 0;
    } else {
      this.player.x = -nextRoom.width / 2 + entryOffset;
      this.player.y = 0;
    }

    this.cat.x = this.player.x - this.player.facing * 26;
    this.cat.y = this.player.y + 10;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.roomTransitionGrace = 0.35;
    this.resetRailCharge();
    this.resetRoomCocoon(nextRoom);
    this.eldritchSystem.enterRoom(
      nextRoom.type,
      nextRoom.cleared,
      nextRoom.width,
      nextRoom.height,
      nextRoom.gx * 31 + nextRoom.gy * 17 + this.stage.stageNumber * 13 + (this.runSeed.charCodeAt(0) || 7)
    );

    // 恢复房间地面道具
    this.sound.setScene(
      nextRoom.type === 'boss' && !nextRoom.cleared ? 'boss' : nextRoom.type === 'cat_den' ? 'cat_den' : 'dungeon'
    );
    this.pickups = nextRoom.savedPickups.map((p) => ({
      uid: this.uidCounter++,
      kind: p.kind,
      x: p.x,
      y: p.y,
      value: p.value,
      magnetized: false,
      bobOffset: this.vfxRng.next() * Math.PI * 2
    }));

    if (nextRoom.type === 'treasure' && firstVisit) {
      this.triggerAlert('🎁 发现隐藏宝箱房！');
      this.sayCat('喵~有大宝箱!');
    } else if (nextRoom.type === 'shrine' && firstVisit) {
      this.triggerAlert('🍖 发现猫猫补给神龛！');
      this.sayCat('喵!有烤肉吃!');
    } else if (nextRoom.type === 'altar' && firstVisit) {
      this.triggerAlert('🕯️ 发现神秘暗影祭坛！走近可缔结契约');
      this.sayCat('喵...有点神秘!');
    } else if (nextRoom.type === 'cat_den' && firstVisit) {
      this.triggerAlert('🌸 发现幻梦猫窝！这里满是粉色棉花糖和打盹的小猫~');
      this.sayCat('喵呜~回家啦!');
    } else if (nextRoom.type === 'shop' && firstVisit) {
      this.shopDiscountStage = this.stage.stageNumber;
      this.shopDiscountTimer = 60;
      this.triggerAlert('🔥 余烬坊限时 7 折开启（60 秒内交易有效）！');
      this.sayCat('喵~有暖烘烘的余烬炉!');
    } else if (nextRoom.type === 'secret' && firstVisit) {
      this.triggerAlert('👁 发现隐秘暗室！尘封的藏宝与古卷正等着你');
      this.sayCat('喵!居然藏着密室!');
      this.metaSave.shards += 12;
      saveMetaData(this.metaSave);
      this.spawnFloatingText(0, -34, '密室发现! 💎+12', '#dc8cff', 1.25);
      const secretFishRng = this.forkRng(`loot:fish:secret:${this.stage.stageNumber}:${nextRoom.key}`);
      if (secretFishRng.next() < 0.15) {
        this.grantDriedFish(1, '隐秘暗室暗格');
      }
    } else if (nextRoom.type === 'cursed' && firstVisit) {
      // 渎神密室：付出生命与心智换取战利品（V1.3 校准扣 8 点心智）
      const bloodCost = Math.max(1, Math.round(this.player.maxHp * 0.2));
      this.player.hp = Math.max(1, this.player.hp - bloodCost);
      this.shiftSanity(-8, { ignoreCalm: true, quiet: true });
      this.player.hitFlashTimer = 0.16;
      this.addShake(0.22, 6);
      this.sound.playPlayerHurt();
      this.spawnFloatingText(this.player.x, this.player.y - 28, `-${bloodCost} HP / -8 心智`, '#ef476f', 1.15);
      this.triggerAlert('🩸 渎神密室：石门吸走了你两成生命与 8 点心智，但里面堆满战利品');
      this.sayCat('喵呜...这里好冷!');
      this.grantUnlock('enter_cursed', '🔓 永久解锁新道具【贪财猫爪】：此后会出现在三选一与宝箱中');
    } else if (nextRoom.type === 'vault' && firstVisit) {
      this.triggerAlert('⛓ 发现渎神宝库！走近紫焰铁笼可免费摘取重宝，但会背上活体古神纠缠');
      this.sayCat('喵呜…笼子里的光好香又好吓人!');
    }

    // V1.3 校准版进战斗房心智侵蚀（第 1 层起温和生效：Act1 -0.6 / Act2 -1.3 / Act3 -2.0，归位>=50%额外×1.25）
    if (!nextRoom.cleared && nextRoom.type === 'combat') {
      const stg = this.stage.stageNumber;
      const baseDrain = stg >= 7 ? 2.0 : stg >= 4 ? 1.3 : 0.6;
      const alignSanMult = this.eldritchSystem.alignment >= 50 ? 1.25 : 1;
      this.shiftSanity(-baseDrain * alignSanMult);
    }

    // 每进入一个房间重置目标、爪印特效与月印护符状态，并派生本房战斗子 RNG
    this.catPawPrints = [];
    this.decals.clear();
    this.footstepDistAcc = 0;
    this.combatRng = this.forkRng(`combat:${this.stage.stageNumber}:${nextRoom.key}`);
    this.v2Rng = this.forkRng(`v2:${this.stage.stageNumber}:${nextRoom.key}`);
    this.v2PrevPlayerX = this.player.x;
    this.v2PrevPlayerY = this.player.y;
    const isNextCombatLike = nextRoom.type === 'combat' || nextRoom.type === 'boss' || nextRoom.type === 'cursed';
    this.bossArenas.reset();
    this.trinityBosses.reset();
    this.roomMechanics.reset();
    this.activeBossArenaTag = '';
    this.activeBossArenaBossId = '';
    this.activeBossMutators = [];
    this.roomVariants.enterRoom(
      nextRoom.type === 'combat' ? nextRoom.combatVariant : null,
      nextRoom.width,
      nextRoom.height,
      nextRoom.cleared,
      () => this.v2Rng.next(),
      this.stage.stageNumber
    );
    if (nextRoom.type === 'combat' && nextRoom.archetype && !nextRoom.cleared) {
      const ad = ROOM_ARCH_DEFS[nextRoom.archetype];
      this.spawnFloatingText(this.player.x, this.player.y - 52, `${ad.name} · ${ad.shortHint}`, ad.accentHex, 0.92);
    }
    this.hauntSystem.enterRoom(
      isNextCombatLike && !nextRoom.cleared,
      nextRoom.width,
      nextRoom.height,
      () => this.v2Rng.next()
    );
    if (isNextCombatLike && !nextRoom.cleared) {
      this.v2RelicRuntime.onEnterCombatRoom(
        this.player.upgrades,
        this.player.x,
        this.player.y,
        this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
        () => this.v2Rng.next(),
        this.getV2RelicCallbacks()
      );
      this.v21RelicRuntime.onEnterCombatRoom(
        this.player.upgrades,
        this.gildedRelicIds,
        this.player.keys ?? 0,
        this.player.x,
        this.player.y,
        this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
        this.enemies,
        this.getV21Callbacks()
      );
    } else {
      this.v2RelicRuntime.clearRoom();
      this.v21RelicRuntime.clearRoom();
    }
    if (!nextRoom.cleared && nextRoom.type === 'combat' && nextRoom.combatVariant) {
      const vDef = COMBAT_VARIANT_DEFS[nextRoom.combatVariant];
      this.triggerAlert(`⛨ 机关房【${vDef.name}】：${vDef.shortHint}`);
    }
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.roomCandle = null;
    this.moonSealUsed = false;
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    // V1.4 铁壁护符重做：进房立刻充能 12×Lv 铁壁护壳
    const enterBastionLv = this.player.upgrades.iron_bastion ?? 0;
    if (enterBastionLv > 0) {
      this.ironBastionShield = enterBastionLv * 12;
      this.ironBastionCd = 0;
    }
    // V1.4 回响钟铛重做：进入未清理战斗/首领/渎神房立刻触发攻速爆发 + 首击必暴
    const enterBellLv = this.player.upgrades.echo_bell ?? 0;
    if (enterBellLv > 0 && !nextRoom.cleared && (nextRoom.type === 'combat' || nextRoom.type === 'boss' || nextRoom.type === 'cursed')) {
      this.echoBellTimer = 4 + enterBellLv * 2;
      this.echoBellFirstCritReady = true;
      this.spawnFloatingText(this.player.x, this.player.y - 44, '🔔 回响钟鸣! 首击必暴', '#ffd166', 1.05);
    }
    // V1.3 灶火护符改为每清理 2 间战斗房触发（见 onRoomCleared），进房不再白嫖回血
    if (!nextRoom.cleared && nextRoom.type === 'combat' && nextRoom.objective) {
      const obj = nextRoom.objective;
      if (obj.kind === 'flawless') {
        this.triggerAlert('🎯 房间目标：无伤清理本房 → 额外奖励圣物宝箱');
      } else if (obj.kind === 'timed') {
        this.triggerAlert(`🎯 房间目标：${obj.timeLimit ?? 35} 秒内清理本房 → 额外奖励余烬与经验`);
      } else {
        this.roomCandle = { x: 0, y: 0, hp: 110, maxHp: 110, flash: 0 };
        this.triggerAlert('🎯 房间目标：别让魔物靠近中央圣烛 → 额外奖励圣物宝箱与余烬');
      }
      this.sayCat('喵!这次有点特别!');
    }

    // 【首层节奏引导】：去重旧顶部 alert，统一交由 ftue-toast-bar + 一次性飘字自适应双端文案
    if (
      this.stage.stageNumber === 1 &&
      !nextRoom.cleared &&
      nextRoom.type === 'combat' &&
      !this.firstFloorCombatHintShown
    ) {
      this.firstFloorCombatHintShown = true;
      if (!this.hasFtueFlag('pounce')) {
        const isTouch = this.isTouchOrCompactViewport();
        this.spawnFloatingText(
          this.player.x,
          this.player.y - 48,
          isTouch ? '猫扑钮：清弹' : '空格：猫扑清弹',
          '#ffe066',
          1.05
        );
        this.sayCat(isTouch ? '喵! 点猫扑让我扑过去清弹!' : '喵! 按空格让我扑过去清弹!');
      }
    }

    if (!nextRoom.cleared) {
      this.populateRoomEnemies(nextRoom);
      if (nextRoom.type === 'combat' && nextRoom.combatMechanic) {
        this.roomMechanics.initRoom(
          nextRoom.combatMechanic,
          nextRoom.width,
          nextRoom.height,
          this.enemies,
          this.stage.stageNumber,
          () => this.v2Rng.next()
        );
        const mDef = ROOM_MECHANIC_DEFS[nextRoom.combatMechanic];
        if (this.roomMechanics.activeMechanic) {
          const mechFlag: FtueFlagId =
            nextRoom.combatMechanic === 'ward_totem'
              ? 'room_ward_totem'
              : nextRoom.combatMechanic === 'blackout_brazier'
                ? 'room_blackout_brazier'
                : nextRoom.combatMechanic === 'bounty_mark'
                  ? 'room_bounty_mark'
                  : 'room_linked_twins';
          // 首次遭遇用底部无阻塞微提示给完整解法，非首次才用顶部简短 alert，避免同屏双条重复
          if (!this.triggerFtueContextBeat(mechFlag, 5.5)) {
            this.triggerAlert(`${mDef.name}：${mDef.shortHint}`);
          }
        }
      }
    }

    this.updateWorldScale();
    this.saveCurrentRun();
    this.emitHud();
    // 攒着的升级在安全换房时结算（新房间未清理时不会打断战斗）
    if (nextRoom.cleared) this.tryOpenPendingLevelUps();
  }

  private populateRoomEnemies(room: RoomData): void {
    const encounter = getStageEncounterConfig(this.stage.stageNumber);

    if (room.type === 'boss') {
      const baseB = encounter.bossConfig;
      const isChaosTrinityBoss = this.isChaosRun() && !this.isBossRush && (this.stage.stageNumber === 6 || this.stage.stageNumber === 7);
      if (isChaosTrinityBoss) {
        const trinityId: 'boss_vesper' | 'boss_orig_bell' = this.stage.stageNumber === 6 ? 'boss_vesper' : 'boss_orig_bell';
        const tCfg = ENEMY_CONFIGS[trinityId];
        const ascBossHpMult = this.ascensionLevel >= 3 ? 1.35 : 1;
        const ascDmgMult = getAscensionConfig(this.ascensionLevel).enemyDmgMult;
        const tMaxHp = Math.round(tCfg.baseHp * ascBossHpMult);
        this.bossFirstControlImmuneUsed = false;
        this.activeBossMutators = [];
        this.activeBossArenaTag = CHAOS_STAGE_NAMES[this.stage.stageNumber] ?? '';
        this.activeBossArenaBossId = '';
        this.bossArenas.reset();
        this.trinityBosses.initForBoss(trinityId, room.width, room.height);
        this.enemies.push({
          uid: this.uidCounter++,
          configId: trinityId,
          x: 0,
          y: -60,
          vx: 0,
          vy: 0,
          facing: 1,
          hp: tMaxHp,
          maxHp: tMaxHp,
          speed: tCfg.speed,
          damage: Math.round(tCfg.damage * ascDmgMult),
          radius: tCfg.radius,
          scale: tCfg.scale,
          xpValue: tCfg.xpValue,
          knockbackResist: tCfg.knockbackResist,
          hitFlashTimer: 0,
          animOffset: 0,
          isBoss: true,
          isElite: false,
          aiState: 'chase',
          aiTimer: 0,
          aiCooldown: 2.0,
          shieldAngle: 0,
          bossPatternIdx: 0
        });
        this.sound.playBossBreak();
        this.triggerAlert(TRINITY_BOSS_PHASE_LINES[trinityId]);
        this.callbacks.onBossRitual?.({
          kind: 'intro',
          name: tCfg.name,
          subtitle: this.activeBossArenaTag || (trinityId === 'boss_vesper' ? '第六声 · 逆蜡回廊' : '第七声 · 钟腔合缝')
        });
        return;
      }
      const isRandomBoss = this.gameMode === 'random' && !this.isBossRush && this.stage.stageNumber <= 9 && this.randomBossOrder.length >= 9;
      const chosenBossId: EnemyId = isRandomBoss ? this.randomBossOrder[this.stage.stageNumber - 1] : baseB.id;
      const cfg = ENEMY_CONFIGS[chosenBossId] ?? ENEMY_CONFIGS[baseB.id];
      const b = isRandomBoss
        ? { ...baseB, id: chosenBossId, name: cfg.name, radius: cfg.radius, scale: cfg.scale }
        : baseB;
      // 若第 2 层领主感知到「裂钟回响」，速度 +10% 并额外惊醒一名骸骨射手！
      const hasBell = this.bossEchoes.includes('bell_echo');
      const hasFrost = this.bossEchoes.includes('warden_frost');
      const speedMult = b.id === 'boss_warden' && hasBell ? 1.1 : 1;
      const ascBossHpMult = this.ascensionLevel >= 3 ? 1.35 : 1;
      const ascDmgMult = getAscensionConfig(this.ascensionLevel).enemyDmgMult;
      const bossMaxHp = Math.round(b.hp * ascBossHpMult);
      this.bossFirstControlImmuneUsed = false;
      this.activeBossMutators = [];
      this.activeBossArenaTag = '';
      this.activeBossArenaBossId = '';
      this.bossMirrorDone70 = false;
      this.bossMirrorDone35 = false;
      this.bossMutatorTimer = 4.5;
      this.bossWardTimer = 0;
      if (isRandomBoss && chosenBossId !== 'boss_valgoth') {
        const plan = rollRandomBossEncounter(chosenBossId, this.isChaosTierUnlocked(), () => this.v2Rng.next());
        this.activeBossMutators = plan.mutators;
        this.activeBossArenaTag = plan.arenaTag;
        this.activeBossArenaBossId = plan.arenaBossId;
        this.bossArenas.initForBoss(plan.arenaBossId, room.width, room.height);
        const mutNames = plan.mutators.map((m) => BOSS_MUTATOR_DEFS[m].name).join(' · ');
        this.triggerAlert(`轮回首领 · ${cfg.name} ｜ ${plan.arenaTag} [${mutNames}]`);
      } else if (b.id !== 'boss_valgoth') {
        this.activeBossArenaBossId = b.id;
        this.bossArenas.initForBoss(b.id, room.width, room.height);
        this.triggerFtueContextBeat('boss_ward', 5.5);
      } else {
        this.bossArenas.reset();
      }

      this.enemies.push({
        uid: this.uidCounter++,
        configId: b.id,
        x: 0,
        y: -40,
        vx: 0,
        vy: 0,
        facing: 1,
        hp: bossMaxHp,
        maxHp: bossMaxHp,
        speed: cfg.speed * (1 + (this.stage.stageNumber - 1) * 0.08) * speedMult,
        damage: Math.round(cfg.damage * (1 + (this.stage.stageNumber - 1) * 0.15) * ascDmgMult),
        radius: b.radius,
        scale: b.scale,
        xpValue: 180 + this.stage.stageNumber * 60,
        knockbackResist: 0.9,
        hitFlashTimer: 0,
        animOffset: 0,
        isBoss: true,
        isElite: false,
        aiState: 'chase',
        aiTimer: 0,
        aiCooldown: 2.0,
        shieldAngle: 0,
        bossPatternIdx: 0
      });

      // 首领随从
      b.adds.forEach((addId, idx) => {
        const angle = (idx * Math.PI * 2) / Math.max(1, b.adds.length);
        this.spawnRoomEnemyAt(
          addId,
          Math.cos(angle) * 140,
          Math.sin(angle) * 110 - 30,
          encounter.hpMultiplier,
          false,
          room
        );
      });
      if (b.id === 'boss_warden' && hasBell) {
        this.spawnRoomEnemyAt('skeleton', 0, -145, encounter.hpMultiplier, false, room);
      }

      if (isRandomBoss) {
        const mutSummary = this.activeBossMutators.map((m) => BOSS_MUTATOR_DEFS[m].name).join(' · ');
        this.sayCat('喵!!随机首领登场!');
        this.sound.playBossBreak();
        this.callbacks.onBossRitual?.({
          kind: 'intro',
          name: b.name,
          subtitle: `${this.activeBossArenaTag || '随机裂界'}${mutSummary ? ` ｜ ${mutSummary}` : ''}`
        });
        return;
      }
      if (b.id === 'boss_bell') {
        this.triggerAlert(`🔔 「${b.name}」低语：“退下……别吵醒沉眠的钟声。”`);
        this.sayCat('喵!破铜钟好吵!');
      } else if (b.id === 'boss_warden') {
        const heroHint = this.player.heroId === 'knight' ? '艾伦，' : '';
        this.triggerAlert(
          hasBell
            ? `❄ 「${b.name}」：“${heroHint}莫尔斯的钟断了么……让我试试你的誓言！”`
            : `❄ 本层首领「${b.name}」举起了寒霜巨盾！`
        );
        this.sayCat('喵!好大的冰盾!');
      } else if (b.id === 'boss_reaper') {
        if (hasBell && hasFrost) {
          this.triggerAlert(`☠ 「${b.name}」：“莫尔斯与维克托的回响……还有第九只眼，都来了么？”`);
        } else {
          this.triggerAlert(`☠ 「${b.name}」低语：“……第九只眼，连你的金铃也扔了吗？”`);
        }
        this.sayCat('喵呜!!别碰我的鱼干!');
      } else if (b.id === 'boss_eye') {
        this.triggerAlert(`👁 「${b.name}」震颤低语：“……回来吧，我最小的那只眼……”`);
        this.sayCat('喵!!休想把我拉回去!');
      } else if (b.id === 'boss_sirena') {
        this.triggerAlert(`🌊 「${b.name}」轻声吟唱：“……嘘，别怕，潮水会把所有钟声都吞没。”`);
        this.sayCat('喵呜!!别唱催眠曲!');
      } else if (b.id === 'boss_mara') {
        this.triggerAlert(`🦋 「${b.name}」轻声低语：“……外面那么冷，让我替你们缝一床不会醒来的梦吧。”`);
        this.sayCat('喵呜!!别把我包进茧里!');
      } else {
        this.triggerAlert(`☠ 本层首领「${b.name}」挡住了去路！`);
        this.sayCat('喵!!大Boss!');
      }
      const bossSubtitleMap: Record<string, string> = {
        boss_bell: '“退下……别吵醒沉眠的钟声。”',
        boss_warden: hasBell ? '“莫尔斯的钟断了么……让我试试你的誓言！”' : '寒霜巨盾已立 · 守墓统领降临',
        boss_reaper: hasBell && hasFrost ? '“莫尔斯与维克托的回响……都来了么？”' : '“第九只眼，连你的金铃也扔了吗？”',
        boss_eye: '“……回来吧，我最小的那只眼……”',
        boss_sirena: '“嘘，别怕，潮水会把所有钟声都吞没。”',
        boss_mara: '“外面那么冷，让我替你们缝一床不会醒来的梦。”',
        boss_valgoth: '裂穹盲主降临 · 借古铜避雷柱倒灌神雷'
      };
      this.sound.playBossBreak();
      this.callbacks.onBossRitual?.({
        kind: 'intro',
        name: b.name,
        subtitle: bossSubtitleMap[b.id] ?? `第 ${this.stage.stageNumber} 层守关首领`
      });
      return;
    }

    // 普通战斗房：按手写组合 + 站位生成（躲在掩体后的射手、两翼的盾兵、贴墙的蝙蝠群等）
    const stageNum = this.stage.stageNumber;
    const encRng = this.forkRng(`encounter:${stageNum}:${room.key}`);
    const usableRecipes = ENCOUNTER_RECIPES.filter((r) => r.minStage <= stageNum);
    const recipe = usableRecipes[Math.floor(encRng.next() * usableRecipes.length)] ?? ENCOUNTER_RECIPES[0];
    const baseEliteChance = this.modifierActive('elite_surge') ? 0.44 : 0.22;
    const eliteChance = Math.min(0.85, baseEliteChance + (this.ascensionLevel >= 1 ? 0.15 : 0));
    const hasElite = (stageNum >= 2 && encRng.next() < eliteChance) || (room.type === 'cursed' && this.ascensionLevel >= 5);

    // 先展开生成清单（混沌 C1-C5 走生态位配额刷怪器），再执行 V1.4 机制软上限
    const spawnQueue: Array<{ id: EnemyId; placement: PlacementKind }> =
      this.isChaosRun() && stageNum <= 5
        ? buildChaosRoomRoster(stageNum, () => encRng.next())
        : [];
    if (spawnQueue.length === 0) {
      for (const group of recipe.groups) {
        for (let i = 0; i < group.count; i++) spawnQueue.push({ id: group.id, placement: group.placement });
      }
    }
    // V1.4 & V4.6 特色机制怪混入（按层段注入并严格执行单房软上限）
    if ((stageNum === 2 || stageNum === 3 || stageNum === 4 || stageNum === 6) && encRng.next() < 0.42) {
      if (!spawnQueue.some((s) => s.id === 'burrow_worm')) {
        spawnQueue.push({ id: 'burrow_worm', placement: 'scatter' });
      }
    }
    if ((stageNum === 3 || stageNum === 6) && encRng.next() < 0.42 && !spawnQueue.some((s) => s.id === 'mine_weaver')) {
      spawnQueue.push({ id: 'mine_weaver', placement: 'scatter' });
    }
    if (stageNum === 4 && encRng.next() < 0.38 && !spawnQueue.some((s) => s.id === 'prism_eye')) {
      spawnQueue.push({ id: 'prism_eye', placement: 'edge' });
    }
    if ((stageNum === 4 || stageNum === 7) && encRng.next() < 0.4 && !spawnQueue.some((s) => s.id === 'mirror_warden')) {
      spawnQueue.push({ id: 'mirror_warden', placement: 'flank' });
    }
    if ((stageNum === 5 || stageNum === 6) && encRng.next() < 0.38 && !spawnQueue.some((s) => s.id === 'gulper_sac')) {
      spawnQueue.push({ id: 'gulper_sac', placement: 'edge' });
    }
    if ((stageNum === 5 || stageNum === 7 || stageNum === 8) && encRng.next() < 0.36 && !spawnQueue.some((s) => s.id === 'tether_prism')) {
      spawnQueue.push({ id: 'tether_prism', placement: 'flank' });
      spawnQueue.push({ id: 'tether_prism', placement: 'flank' });
    }
    if ((stageNum === 7 || stageNum === 8 || stageNum === 9) && encRng.next() < 0.36 && !spawnQueue.some((s) => s.id === 'effigy_binder')) {
      spawnQueue.push({ id: 'effigy_binder', placement: 'cover' });
    }
    let burrowCnt = 0;
    let prismCnt = 0;
    let mirrorCnt = 0;
    let gulperCnt = 0;
    let weaverCnt = 0;
    let binderCnt = 0;
    const cappedQueue: Array<{ id: EnemyId; placement: PlacementKind }> = [];
    for (const item of spawnQueue) {
      if (item.id === 'burrow_worm') {
        if (burrowCnt >= 1 || burrowCnt + prismCnt >= 2) continue;
        burrowCnt++;
      } else if (item.id === 'prism_eye') {
        if (prismCnt >= 2 || burrowCnt + prismCnt >= 2) continue;
        prismCnt++;
      } else if (item.id === 'mirror_warden') {
        if (mirrorCnt >= 1) continue;
        mirrorCnt++;
      } else if (item.id === 'gulper_sac') {
        if (gulperCnt >= 1) continue;
        gulperCnt++;
      } else if (item.id === 'mine_weaver') {
        if (weaverCnt >= 1) continue;
        weaverCnt++;
      } else if (item.id === 'effigy_binder') {
        if (binderCnt >= 1) continue;
        binderCnt++;
      }
      cappedQueue.push(item);
    }
    spawnQueue.length = 0;
    spawnQueue.push(...cappedQueue);

    const eliteIdxSet = new Set<number>();
    if (hasElite) {
      const eliteCandidates = spawnQueue
        .map((s, idx) => (s.id === 'acolyte' || s.id === 'tether_prism' || s.id === 'effigy_binder' ? -1 : idx))
        .filter((idx) => idx >= 0);
      if (eliteCandidates.length > 0) {
        const pick1 = eliteCandidates.splice(Math.floor(encRng.next() * eliteCandidates.length), 1)[0];
        if (pick1 !== undefined) eliteIdxSet.add(pick1);
        // V1.3 P2 星蚀 V 阶：诅咒房必刷双精英
        if (room.type === 'cursed' && this.ascensionLevel >= 5 && eliteCandidates.length > 0) {
          const pick2 = eliteCandidates[Math.floor(encRng.next() * eliteCandidates.length)];
          if (pick2 !== undefined) eliteIdxSet.add(pick2);
        }
      }
    }

    this.resetWave2State();
    const spawnedTethers: EnemyInstance[] = [];
    for (let i = 0; i < spawnQueue.length; i++) {
      const entry = spawnQueue[i];
      const isEl = eliteIdxSet.has(i);
      const radius = ENEMY_CONFIGS[entry.id].radius * (isEl ? 1.3 : 1);
      const pos = this.findSpawnPosition(entry.placement, room, radius, encRng);
      const created = this.spawnRoomEnemyAt(entry.id, pos.x, pos.y, encounter.hpMultiplier, isEl, room, encRng);
      if (entry.id === 'tether_prism' && created) spawnedTethers.push(created);
    }
    for (let t = 0; t + 1 < spawnedTethers.length; t += 2) {
      spawnedTethers[t].tetherPartnerUid = spawnedTethers[t + 1].uid;
      spawnedTethers[t + 1].tetherPartnerUid = spawnedTethers[t].uid;
    }

    // R11 第 2~9 层普通战斗房：分层专属第 2 波增援队列（第 2~4 层 2~4 只 / 第 5~9 层收敛为 2~3 只，靠机制区分）
    if (room.type === 'combat' && stageNum >= 2 && spawnQueue.length > 0) {
      const w2Rng = this.forkRng(`encounter_w2:${stageNum}:${room.key}`);
      const w2Count =
        stageNum <= 4
          ? Math.max(2, Math.min(4, Math.round(spawnQueue.length * 0.5)))
          : Math.max(2, Math.min(3, Math.round(spawnQueue.length * 0.35)));
      const preferred = spawnQueue.filter((s) => s.id !== 'acolyte' && s.id !== 'drowned_acolyte');
      const pool = preferred.length > 0 ? preferred : spawnQueue;
      this.pendingWave2Queue = [];
      for (let i = 0; i < w2Count; i++) {
        const picked = pool[Math.floor(w2Rng.next() * pool.length)] ?? pool[0];
        const forcedPlacement: PlacementKind =
          stageNum === 5 ? 'flank' : stageNum === 6 ? 'edge' : picked.placement;
        this.pendingWave2Queue.push({ id: picked.id, placement: forcedPlacement });
      }
      this.roomWave1Total = spawnQueue.length;
      this.roomWave2HpMult = encounter.hpMultiplier;
      this.roomWave2Spawned = false;
    }

    if (hasElite && eliteIdxSet.size > 0) {
      this.triggerAlert(eliteIdxSet.size >= 2 ? '⚠ 星蚀诅咒：房间内出现了双精英守卫！' : '⚠ 房间内出现了精英守卫！');
    }
  }

  /**
   * 按站位方式寻找出生点：
   * cover（躲在石柱/木箱后面）· edge（贴墙远端）· flank（左右两翼）· scatter（随机散布）
   * 所有站位都避开玩家出生点、障碍物，以及守护房中央的圣烛
   */
  private findSpawnPosition(
    placement: PlacementKind,
    room: RoomData,
    radius: number,
    rng: SeededRng
  ): { x: number; y: number } {
    const halfW = room.width / 2;
    const halfH = room.height / 2;
    const guardRoom = room.objective?.kind === 'guard';
    const isFree = (x: number, y: number, minPlayerDist: number): boolean => {
      if (Math.abs(x) > halfW - radius - 16 || Math.abs(y) > halfH - radius - 16) return false;
      if (Math.hypot(x - this.player.x, y - this.player.y) < minPlayerDist) return false;
      if (guardRoom && Math.hypot(x, y) < 120) return false;
      const archSafe = resolveArchSafePoint(x, y, radius + 4, room.archetype, room.width, room.height);
      if (Math.hypot(archSafe.x - x, archSafe.y - y) > 4) return false;
      return !room.obstacles.some(
        (b) => Math.abs(x - b.x) < b.w / 2 + radius + 6 && Math.abs(y - b.y) < b.h / 2 + radius + 6
      );
    };
    const scatter = (): { x: number; y: number } => {
      for (let a = 0; a < 18; a++) {
        const rx = (rng.next() - 0.5) * (room.width - 130);
        const ry = (rng.next() - 0.5) * (room.height - 130);
        if (isFree(rx, ry, 170)) return { x: rx, y: ry };
      }
      return { x: (rng.next() - 0.5) * (room.width - 130), y: (rng.next() - 0.5) * (room.height - 130) };
    };

    for (let attempt = 0; attempt < 14; attempt++) {
      let x = 0;
      let y = 0;
      if (placement === 'cover') {
        const covers = room.obstacles.filter((b) => b.kind !== 'brazier');
        if (covers.length === 0) return scatter();
        const b = covers[Math.floor(rng.next() * covers.length)];
        const side = Math.floor(rng.next() * 4);
        const off = (side % 2 === 0 ? b.w : b.h) / 2 + radius + 12;
        x = b.x + (side === 0 ? off : side === 1 ? -off : 0);
        y = b.y + (side === 2 ? off : side === 3 ? -off : 0);
      } else if (placement === 'edge') {
        const side = Math.floor(rng.next() * 4);
        if (side === 0) {
          x = (rng.next() - 0.5) * (room.width - 160);
          y = -halfH + 70;
        } else if (side === 1) {
          x = (rng.next() - 0.5) * (room.width - 160);
          y = halfH - 70;
        } else if (side === 2) {
          x = -halfW + 70;
          y = (rng.next() - 0.5) * (room.height - 160);
        } else {
          x = halfW - 70;
          y = (rng.next() - 0.5) * (room.height - 160);
        }
      } else if (placement === 'flank') {
        x = (rng.next() < 0.5 ? 1 : -1) * (halfW - 110);
        y = (rng.next() - 0.5) * (room.height - 200);
      } else {
        return scatter();
      }
      if (isFree(x, y, 170)) return { x, y };
    }
    return scatter();
  }

  private spawnRoomEnemyAt(
    id: EnemyId,
    x: number,
    y: number,
    hpMult: number,
    isElite: boolean,
    room: RoomData,
    rng: SeededRng = this.combatRng
  ): EnemyInstance {
    const cfg = ENEMY_CONFIGS[id];
    const stageNum = this.stage.stageNumber;
    // 无尽挑战规则：铁壁（生命 +25%）与无情（伤害 +20%），并对高层叠层设置安全上限防止 TTK/单发失控
    // [R8 Balance] 抬升小怪血量倍率上限至 6.5，避免第 8~9 层提前撞顶失真
    const hpMultWithModifier = Math.min(6.5, hpMult * (this.modifierActive('ironhide') ? 1.25 : 1));
    const stageDmgMult = Math.min(
      2.35,
      1 + (stageNum - 1) * 0.2 + (stageNum >= 4 ? 0.1 : 0) + (stageNum >= 7 ? 0.1 : 0)
    );
    const dmgMultWithModifier = Math.min(
      3.4,
      stageDmgMult *
        (this.modifierActive('no_mercy') ? 1.2 : 1) *
        getAscensionConfig(this.ascensionLevel).enemyDmgMult
    );
    const eliteHpFactor = isElite ? (stageNum >= 5 ? 2.0 : 2.4) : 1;
    const mult = hpMultWithModifier * eliteHpFactor;
    const maxHp = Math.round(cfg.baseHp * mult);
    const alignTier = this.eldritchSystem.getTierInfo();
    const affix = this.eldritchSystem.rollAffix(isElite, rng.next());
    const secondAffix = this.eldritchSystem.rollSecondAffix(
      isElite,
      affix,
      this.eldritchSystem.alignment,
      rng.next()
    );
    const enemy: EnemyInstance = {
      uid: this.uidCounter++,
      configId: id,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: 1,
      hp: maxHp,
      maxHp,
      speed: cfg.speed * (isElite ? 1.12 : 0.94 + rng.next() * 0.12) * alignTier.enemySpeedMult,
      damage: Math.round(cfg.damage * (isElite ? 1.25 : 1) * dmgMultWithModifier * alignTier.enemyDmgMult),
      radius: cfg.radius * (isElite ? 1.3 : 1),
      scale: cfg.scale * (isElite ? 1.3 : 1),
      xpValue: Math.round(cfg.xpValue * (isElite ? 3 : 1) * alignTier.rewardMult),
      knockbackResist: isElite ? Math.min(0.85, cfg.knockbackResist + 0.25) : cfg.knockbackResist,
      hitFlashTimer: 0,
      animOffset: this.vfxRng.next() * 10,
      isBoss: false,
      isElite,
      affix,
      ...(secondAffix ? { secondAffix } : {}),
      aiState: 'chase',
      aiTimer: 0,
      aiCooldown: id === 'skeleton' ? 1.4 + rng.next() * 1.2 : 1.8 + rng.next() * 1.6,
      shieldAngle: 0
    };

    for (const box of room.obstacles) {
      this.pushCircleOutOfBox(enemy, enemy.radius, box);
    }
    this.enemies.push(enemy);
    return enemy;
  }

  private checkPortalEntry(): void {
    const room = this.getCurrentRoom();
    if (!room.hasPortal || this.portalArmTimer > 0) return;
    if (this.cocoonSealed) {
      if (Math.hypot(this.player.x, this.player.y) <= 44 && this.bossAlertTimer <= 0) {
        this.sound.playHit();
        this.triggerAlert(`🕸 出口被琥珀茧膜封堵！攻击或按 E 撕开茧膜（剩余 ${Math.ceil(this.cocoonSealHp)} HP）`);
      }
      return;
    }
    if (Math.hypot(this.player.x, this.player.y) <= 34) {
      this.advanceToNextStage();
    }
  }

  private getSpikeState(phaseOffset: number): 'retracted' | 'warning' | 'extended' {
    const cycle = (this.elapsedSeconds + phaseOffset) % 4.4;
    if (cycle < 2.2) return 'retracted';
    if (cycle < 3.0) return 'warning';
    return 'extended';
  }

  private updateTraps(dt: number): void {
    const room = this.getCurrentRoom();
    if (room.cleared || room.traps.length === 0) return;

    this.enemyTrapTick = Math.max(0, this.enemyTrapTick - dt);
    const hitEnemiesThisTick = this.enemyTrapTick <= 0;
    if (hitEnemiesThisTick) {
      this.enemyTrapTick = 0.55;
    }

    for (const trap of room.traps) {
      if (this.getSpikeState(trap.phaseOffset) !== 'extended') continue;

      if (
        this.player.invulnTimer <= 0 &&
        Math.abs(this.player.x - trap.x) < trap.w / 2 + 4 &&
        Math.abs(this.player.y - trap.y) < trap.h / 2 + 4
      ) {
        this.damagePlayer(10);
      }

      if (hitEnemiesThisTick) {
        for (const e of [...this.enemies]) {
          if (e.hp <= 0 || e.isBoss || e.configId === 'bat') continue;
          if (
            Math.abs(e.x - trap.x) < trap.w / 2 + e.radius * 0.6 &&
            Math.abs(e.y - trap.y) < trap.h / 2 + e.radius * 0.6
          ) {
            this.damageEnemy(e, 8, trap.x, trap.y, 40);
          }
        }
      }
    }
  }

  private checkRoomEventTrigger(): void {
    const room = this.getCurrentRoom();
    if (this.eventCooldown > 0) return;
    // R5b 第 6 层起始房北侧：逆星中枢密室 · 零号差分机「赫耳墨斯」关键抉择
    if (
      this.isCocoonStage() &&
      room.type === 'start' &&
      !this.observatoryEventDone &&
      Math.hypot(this.player.x, this.player.y - -140) <= 54
    ) {
      this.activeEventType = 'observatory';
      const choices: RoomEventChoice[] = [
        {
          id: 'observatory_spare',
          title: '保留并重启「零号差分机 · 赫耳墨斯」',
          badge: '主线抉择 · 观测',
          badgeColor: '#6ce8ff',
          description:
            '保留逆星观测站核心，获得 +1 禁械蓝图与 +15 生命，并在后续第 7~9 层开启「黄铜观测」主线分支。'
        },
        {
          id: 'observatory_destroy',
          title: '彻底断电拆解逆星中枢',
          badge: '主线抉择 · 篝火',
          badgeColor: '#ffd166',
          description:
            '拆解黄铜主机，立刻获得 +2 禁械蓝图、💎 80 星烬魂晶与 +25 生命，由人间篝火独自面对终幕。'
        },
        {
          id: 'leave',
          title: '暂缓决定，稍后再回来查看',
          badge: '稍后抉择',
          badgeColor: '#9e95b5',
          description: '离开黄铜控制台，稍后仍可在第 6 层起始房北侧再次互动。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'observatory',
        title: '⚙ 逆星中枢密室 · 零号差分机「赫耳墨斯」',
        subtitle:
          '半埋在琥珀茧壁中的黄铜主机仍在微弱滴答作响：“后来者，请决定观测站的去留——你的选择将改写终幕。”',
        choices
      });
      return;
    }
    if (room.eventUsed) return;
    if (
      room.type !== 'altar' &&
      room.type !== 'cat_den' &&
      room.type !== 'shop' &&
      room.type !== 'shrine' &&
      room.type !== 'vault'
    )
      return;
    if (Math.hypot(this.player.x, this.player.y) > 48) return;

    this.activeEventType = room.type;
    if (room.type === 'vault') {
      const fullHaunts = this.hauntSystem.activeHaunts.length >= 2;
      const bloodCost = Math.max(1, Math.round(this.player.hp * 0.18));
      const choices: RoomEventChoice[] = [
        {
          id: 'vault_claim',
          title: '强启紫焰锁链 · 夺取禁藏',
          badge: fullHaunts ? `免费重宝 · 献祭 ${bloodCost} HP` : '免费重宝 · 唤醒 1 条古神纠缠',
          badgeColor: '#ff5c93',
          description: fullHaunts
            ? `已背负 2 条古神纠缠（上限），改为献祭 ${bloodCost} 点生命免费夺取 1 件机制/高阶遗物与 15 余烬！`
            : '零余烬代价直接夺取 1 件未满机制/高阶遗物与 15 余烬，但会惊醒 1 条活体古神纠缠跟随你（可用圣泉/鱼干/跨幕首领净化）。'
        },
        {
          id: 'leave',
          title: '掩上铁笼，冷静退开',
          badge: '安全离开',
          badgeColor: '#9e95b5',
          description: '不惊动古神纠缠，稍后可随时返回开启。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'vault',
        title: '⛓ 渎神宝库 · 枷锁中的赠礼',
        subtitle: '缠绕紫焰铁链的石笼里躺着一枚仍在呼吸的遗物：“拿走它不用一枚余烬……只是影子里的主顾会跟上你。”',
        choices
      });
      return;
    }
    if (room.type === 'shop') {
      this.lastWorkshopResult = undefined;
      this.openEmberWorkshopModal();
      return;
    }
    if (room.type === 'shrine') {
      const canBloodOffer = this.player.hp > 30;
      const bloodCost = Math.max(1, Math.round(this.player.hp * 0.28));
      const canSuppressAlign = (this.player.gold ?? 0) >= 15 && this.eldritchSystem.alignment > 0;
      const shrineHealAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.25), 'shrine');
      const shrineAscNote = this.ascensionLevel >= 2 ? '（受星蚀衰减）' : '';
      const choices: RoomEventChoice[] = [
        {
          id: 'shrine_heal',
          title: '饮下圣泉清露',
          badge: `免费回复 ${shrineHealAmt} HP`,
          badgeColor: '#44f5ad',
          description: `立刻免费回复 ${shrineHealAmt} 点生命值${shrineAscNote}，稳妥续航。`
        },
        {
          id: 'shrine_blood',
          title: '献血求匣（泉底暗匣）',
          badge: `消耗 ${bloodCost} HP`,
          badgeColor: '#ff6b81',
          description: canBloodOffer
            ? `献祭当前 28% 生命（${bloodCost} 点），立刻从泉底换取 1 个圣物宝箱！`
            : '当前生命过低（需大于 30 点）无法献血。',
          disabled: !canBloodOffer
        },
        {
          id: 'shrine_align',
          title: '燃烬镇星（压制归位）',
          badge: '15 余烬 · 归位-20%',
          badgeColor: '#7bf5ff',
          description: canSuppressAlign
            ? '消耗 15 余烬注入星泉，立刻压低 20% 群星归位度，削弱母神凝视。'
            : (this.player.gold ?? 0) < 15
              ? '当前余烬不足 15。'
              : '当前群星归位度已为 0%，无需镇压。',
          disabled: !canSuppressAlign
        },
        ...(this.hauntSystem.activeHaunts.length > 0
          ? [
              {
                id: 'shrine_purify_haunt',
                title: `泉光驱邪（净化【${HAUNT_DEFS[this.hauntSystem.activeHaunts[0]].name}】）`,
                badge: '免费净化纠缠 · +10 心智',
                badgeColor: '#ff99ac',
                description: `借圣泉清辉立刻驱散最早缠身的古神纠缠【${HAUNT_DEFS[this.hauntSystem.activeHaunts[0]].name}】，并回复 10 点心智。`
              }
            ]
          : []),
        {
          id: 'leave',
          title: '暂不献祭，留待稍后',
          badge: '安全离开',
          badgeColor: '#9e95b5',
          description: '不消耗圣泉机会，稍后可再次回到神龛中央。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'shrine',
        title: '⛲ 圣泉神龛 · 抉择之泉',
        subtitle: '泉水映出你肩上的伤痕与行囊里的圣物：“你可以安稳饮水，也可以用一点代价换取更深的锋芒。”',
        choices
      });
      return;
    }
    if (room.type === 'altar') {
      const canTradeMaxHp = this.player.maxHp >= 50;
      const choices: RoomEventChoice[] = [
        {
          id: 'pact_power',
          title: '暗影力量契约',
          badge: '上限 -25 HP / 心智 -18',
          badgeColor: '#c77dff',
          description: canTradeMaxHp
            ? '献祭 25 点最大生命上限并承受 -18 心智侵蚀，立刻随机获得 2 项强力弹幕改造！'
            : '当前最大生命上限不足（需至少 50 点）。',
          disabled: !canTradeMaxHp
        },
        {
          id: 'pact_level',
          title: '鲜血汲取仪式',
          badge: '生命 -35% / 心智 -12',
          badgeColor: '#ef476f',
          description: '献祭当前 35% 生命值并承受 -12 心智侵蚀，立刻获得一次升级三选一突破机会！',
          disabled: this.player.hp <= 10
        },
        {
          id: 'leave',
          title: '拒绝契约，退后离开',
          badge: '安全离开',
          badgeColor: '#9e95b5',
          description: '不作任何交易，保留当前生命与心智继续探索地牢。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'altar',
        title: '🕯️ 亵渎祭坛 · 星海低语',
        subtitle: '潮湿的石碑渗出黑墨与海盐气息，一个熟悉又陌生的声音在耳畔轻语：“以一点体温与理智，换取群星的注视吧。”',
        choices
      });
    } else {
      const catPartyHeal = this.applyVowHeal(20, 'cat_den');
      const catBlessHeal = this.applyVowHeal(12, 'cat_den');
      const catHealReasons: string[] = [];
      if (this.activeVowId === 'ember') catHealReasons.push('烬火');
      if (this.ascensionLevel >= 2) catHealReasons.push('星蚀');
      const catHealNote = catHealReasons.length > 0 ? `（受${catHealReasons.join('/')}衰减）` : '';
      const choices: RoomEventChoice[] = [
        {
          id: 'cat_party',
          title: '共享猫薄荷派对',
          badge: `回 ${catPartyHeal} HP · 特训+1`,
          badgeColor: '#06d6a0',
          description: `立刻回复 ${catPartyHeal} 点生命${catHealNote}，且你的狸花猫伙伴直接获得【狸花猫特训 +1】！`
        },
        {
          id: 'cat_loot',
          title: '敲开猫猫藏宝罐',
          badge: '余烬 · 钥匙 · 经验',
          badgeColor: '#ffd166',
          description: '在猫窝中央爆出余烬、大经验宝石与 1 把星铜钥匙！'
        },
        {
          id: 'cat_nap',
          title: '和猫猫打个盹',
          badge: '永久魂晶',
          badgeColor: '#7bf5ff',
          description: '立即获得 💎 15 星烬魂晶（直接存入永久档案）并提升移速！'
        },
        {
          id: 'cat_bless',
          title: '顺毛撸猫 3 秒 · 喵灵祝祷',
          badge: `回 ${catBlessHeal} HP · 猫扑CD-20%`,
          badgeColor: '#ff94ad',
          description: `回复 ${catBlessHeal} 点生命${catHealNote}，本层猫扑冷却缩减 20%，并计入撸猫亲密度！`
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'cat_den',
        title: '🐾 幻梦猫窝 · 守夜喵灵',
        subtitle: '只有这里听不见深海的钟声。年长的橘猫舔着爪子，额头的 M 形印记在暗处微光闪烁。',
        choices
      });
    }
  }

  public resolveRoomEvent(choiceId: string): void {
    const room = this.getCurrentRoom();
    if (choiceId === 'leave') {
      this.eventCooldown = 2.5;
      this.activeEventType = null;
      this.lastWorkshopResult = undefined;
      this.setPhase('playing');
      return;
    }

    if (this.activeEventType === 'altar') {
      room.eventUsed = true;
      this.activeEventType = null;
      this.unlockLorePage('page_4');
      if (choiceId === 'pact_power') {
        this.player.maxHp = Math.max(25, this.player.maxHp - 25);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp);

        const modPool: UpgradeItemId[] = UPGRADE_ITEM_IDS.filter((id) => this.isRelicEligibleForPool(id));

        const altarRng = this.forkRng(
          `event:altar:${this.stage.stageNumber}:${room.key}:${++this.rngCounters.event}`
        );
        const gained: string[] = [];
        for (let k = 0; k < 2; k++) {
          if (modPool.length === 0) break;
          const idx = Math.floor(altarRng.next() * modPool.length);
          const id = modPool.splice(idx, 1)[0];
          this.player.upgrades[id] += 1;
          gained.push(`${UPGRADE_ITEM_CONFIGS[id].name} Lv.${this.player.upgrades[id]}`);
        }
        this.checkSynergies();
        this.shiftAlignmentAndNotify(10);
        this.shiftSanity(-18, { ignoreCalm: true, quiet: true });
        this.sound.playChest();
        const msg = gained.length > 0 ? `契约达成（心智 -18）：获得 ${gained.join(' + ')}！` : '契约达成（心智 -18）：获得 100 经验！';
        if (gained.length === 0) this.gainXp(100);
        this.callbacks.onChestOpened(msg);
        this.setPhase('playing');
      } else if (choiceId === 'pact_level') {
        const cost = Math.max(1, Math.round(this.player.hp * 0.35));
        this.player.hp = Math.max(1, this.player.hp - cost);
        this.shiftSanity(-12, { ignoreCalm: true, quiet: true });
        this.sound.playLevelUp();
        const choices = this.generateUpgradeOptions();
        this.currentLevelChoices = choices;
        this.setPhase('levelup');
        this.callbacks.onLevelUpChoices(choices);
        this.saveCurrentRun();
        return;
      }
    } else if (this.activeEventType === 'cat_den') {
      room.eventUsed = true;
      this.activeEventType = null;
      this.unlockLorePage('page_2');
      // V1.3 累计拜访猫窝计数，满 3 次永久解锁【断印金铃】
      this.metaSave.catDenVisits = (this.metaSave.catDenVisits ?? 0) + 1;
      saveMetaData(this.metaSave);
      if (this.metaSave.catDenVisits >= 3) {
        this.grantUnlock('visit_cat_den_3', '🔓 永久解锁新道具【断印金铃】：累计拜访幻梦猫窝 3 次达成');
      }
      // V1.3 幻梦猫窝呼噜声安抚：归位度 -18% 且心智 +18（原 +35）
      this.shiftAlignmentAndNotify(-18, true);
      const sanRestored = this.shiftSanity(18, { ignoreCalm: true, quiet: true });
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 52,
        sanRestored > 0 ? `喵灵安抚 · 心智+${sanRestored}` : '喵灵安抚 · 归位-18%',
        '#ff94ad',
        1.05
      );
      // V1.2 每层幻梦猫窝免费赠 1 份炙星鱼干
      if (this.catDenFishStage !== this.stage.stageNumber) {
        this.catDenFishStage = this.stage.stageNumber;
        this.grantDriedFish(1, '幻梦猫窝赠礼');
      }
      this.sound.playChest();
      if (choiceId === 'cat_party') {
        const partyHeal = this.applyVowHeal(20, 'cat_den');
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + partyHeal);
        this.runSupplyBuffs.catDmgMult = Number((this.runSupplyBuffs.catDmgMult + 0.12).toFixed(2));
        this.sayCat('喵呜~薄荷太香啦!');
        this.callbacks.onChestOpened(`猫猫祝福：回复 ${partyHeal} 生命、+18 心智，猫猫攻击永久 +12%（不占遗物格）！`);
      } else if (choiceId === 'cat_loot') {
        // V1.3 压缩猫窝白送免费宝箱与烤肉，改为余烬 + 经验 + 钥匙
        this.spawnPickup('gold', -34, 0, 10);
        this.spawnPickup('xp_large', 38, 12, 30);
        this.spawnPickup('key', 0, -34, 1);
        this.sayCat('喵~好多宝贝!');
        this.callbacks.onChestOpened('猫猫藏宝罐碎裂，心智 +18 并掉出余烬、星铜钥匙与经验！');
      } else if (choiceId === 'cat_nap') {
        this.runSupplyBuffs.speedFlat += 16;
        this.metaSave.shards += 15;
        saveMetaData(this.metaSave);
        this.sayCat('呼噜呼噜~好暖和!');
        this.callbacks.onChestOpened('猫窝小憩：心智 +18、获得 💎 15 星烬魂晶，移动速度永久 +16（不占遗物格）！');
      } else if (choiceId === 'cat_bless') {
        this.catBlessingStage = this.stage.stageNumber;
        const healAmt = this.applyVowHeal(12, 'cat_den');
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.metaSave.catPetCount = (this.metaSave.catPetCount ?? 0) + 1;
        saveMetaData(this.metaSave);
        if (this.metaSave.catPetCount >= 5) {
          this.unlockLorePage('page_11');
        }
        this.sayCat('呼噜呼噜~本层全力出击!');
        this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} HP · 猫扑CD-20%`, '#ff94ad', 1.15);
        this.callbacks.onChestOpened(`喵灵祝祷：回复 ${healAmt} 生命、+18 心智，本层猫扑冷却 -20%！`);
      }
      this.setPhase('playing');
    } else if (this.activeEventType === 'shrine') {
      room.eventUsed = true;
      this.activeEventType = null;
      this.sound.playChest();
      // V1.3 累计神龛交互计数，满 3 次永久解锁【灶火护符】
      this.metaSave.shrineInteractions = (this.metaSave.shrineInteractions ?? 0) + 1;
      saveMetaData(this.metaSave);
      if (this.metaSave.shrineInteractions >= 3) {
        this.grantUnlock('use_shrine_3', '🔓 永久解锁新道具【灶火护符】：累计与圣泉神龛交互 3 次达成');
      }
      if (choiceId === 'shrine_heal') {
        const healAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.25), 'shrine');
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} HP`, '#44f5ad', 1.2);
        this.callbacks.onChestOpened(`圣泉饮露：免费回复 ${healAmt} 点生命！`);
      } else if (choiceId === 'shrine_blood' && this.player.hp > 30) {
        const hpCost = Math.max(1, Math.round(this.player.hp * 0.28));
        this.player.hp = Math.max(1, this.player.hp - hpCost);
        this.spawnPickup('chest', this.player.x, this.player.y - 42, 1);
        this.metaSave.shrineBloodSacrifices = (this.metaSave.shrineBloodSacrifices ?? 0) + 1;
        saveMetaData(this.metaSave);
        if (this.metaSave.shrineBloodSacrifices >= 3) {
          this.grantUnlock('shrine_blood_3', '🔓 永久解锁新道具【血契祭礼】：累计在神龛献血 3 次达成');
        }
        this.spawnFloatingText(this.player.x, this.player.y - 28, `献血 -${hpCost} HP · 圣物宝箱`, '#ff6b81', 1.15);
        this.callbacks.onChestOpened(`献血求匣：献祭 ${hpCost} 点生命，泉底浮出 1 个圣物宝箱！`);
      } else if (choiceId === 'shrine_align' && (this.player.gold ?? 0) >= 15) {
        this.player.gold = (this.player.gold ?? 0) - 15;
        this.shiftAlignmentAndNotify(-20, true);
        this.spawnFloatingText(this.player.x, this.player.y - 28, '🕯-15 · 归位-20%', '#7bf5ff', 1.15);
        this.callbacks.onChestOpened('燃烬镇星：消耗 15 余烬，群星归位度降低 20%！');
      } else if (choiceId === 'shrine_purify_haunt') {
        const purified = this.hauntSystem.purifyOldest();
        this.shiftSanity(10, { ignoreCalm: true, quiet: true });
        if (purified) {
          this.sound.playSparkle();
          this.spawnFloatingText(this.player.x, this.player.y - 30, `✨ 净化【${HAUNT_DEFS[purified].name}】`, '#7bf5c7', 1.2);
          this.callbacks.onChestOpened(`泉光驱邪：已净化古神纠缠【${HAUNT_DEFS[purified].name}】并回复 10 心智！`);
        }
      }
      this.emitHud();
      this.setPhase('playing');
    } else if (this.activeEventType === 'vault') {
      room.eventUsed = true;
      this.activeEventType = null;
      if (choiceId === 'vault_claim') {
        const vaultRng = this.forkRng(`event:vault:${this.stage.stageNumber}:${room.key}:${++this.rngCounters.event}`);
        const mechIds = UPGRADE_ITEM_IDS.filter(
          (id) =>
            this.isRelicEligibleForPool(id) &&
            (id === 'inverse_bell' ||
              id === 'living_candle' ||
              id === 'fire_moth' ||
              id === 'magnet_watch' ||
              id === 'echo_coin' ||
              id === 'split_cloak' ||
              id === 'bone_anklet' ||
              id === 'mirror_shard' ||
              id === 'ember_scythe' ||
              id === 'mime_mask' ||
              id === 'inverted_idol' ||
              id === 'gate_bolt' ||
              id === 'blood_thorn' ||
              id === 'thin_ice_veil' ||
              id === 'cat_scratch_charm' ||
              id === 'cat_warm_pad' ||
              id === 'arrhythmia_hourglass' ||
              id === 'brass_skeleton_key' ||
              id === 'blasphemous_collar' ||
              id === 'borrowed_blade')
        );
        const allPool = UPGRADE_ITEM_IDS.filter((id) => this.isRelicEligibleForPool(id));
        const pool = mechIds.length > 0 && vaultRng.next() < 0.72 ? mechIds : allPool;
        let rewardText = '35 余烬';
        if (pool.length > 0) {
          const picked = pool[Math.floor(vaultRng.next() * pool.length)];
          this.player.upgrades[picked] += 1;
          this.applyItemUpgradeEffects(picked);
          this.checkSynergies();
          rewardText = `【${UPGRADE_ITEM_CONFIGS[picked].name} Lv.${this.player.upgrades[picked]}】`;
          this.player.gold = (this.player.gold ?? 0) + 15;
        } else {
          this.player.gold = (this.player.gold ?? 0) + 35;
        }
        const newHaunt = this.hauntSystem.addRandomHaunt(() => this.v2Rng.next());
        this.sound.playChest();
        if (newHaunt) {
          this.addShake(0.24, 6);
          this.callbacks.onChestOpened(
            `⛓ 渎神宝库启封：获得 ${rewardText} + 15 余烬，但唤醒古神纠缠【${HAUNT_DEFS[newHaunt].name}】！`
          );
          this.spawnFloatingText(this.player.x, this.player.y - 36, `⛓ 纠缠降临：${HAUNT_DEFS[newHaunt].name}`, '#ff5c93', 1.18);
          this.sayCat('喵呜!! 拿到宝贝啦，快留意影子里的新麻烦!');
        } else {
          const cost = Math.max(1, Math.round(this.player.hp * 0.18));
          this.player.hp = Math.max(1, this.player.hp - cost);
          this.callbacks.onChestOpened(`⛓ 渎神宝库启封：获得 ${rewardText} + 15 余烬（献祭 ${cost} 生命）！`);
        }
      }
      this.emitHud();
      this.setPhase('playing');
    } else if (this.activeEventType === 'shop') {
      const keepWorkshopOpen = this.resolveEmberWorkshopChoice(choiceId, room);
      if (keepWorkshopOpen) {
        this.saveCurrentRun();
        this.emitHud();
        this.openEmberWorkshopModal();
        return;
      }
      this.emitHud();
      if (this.phase === 'event') {
        this.setPhase('playing');
      }
    } else if (this.activeEventType === 'observatory') {
      this.activeEventType = null;
      this.observatoryEventDone = true;
      this.unlockLorePage('page_16');
      this.sound.playChest();
      if (choiceId === 'observatory_spare') {
        this.observatorySpared = true;
        this.metaSave.observatorySpared = true;
        saveMetaData(this.metaSave);
        this.grantTechBlueprint(1, '重启零号差分机');
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.applyVowHeal(15));
        this.sayCat('喵~黄铜机器醒过来啦!');
        this.callbacks.onChestOpened('⚙ 已保留并重启逆星观测站：获得 1 份禁械蓝图与 15 生命！');
      } else if (choiceId === 'observatory_destroy') {
        this.observatorySpared = false;
        this.metaSave.observatorySpared = false;
        saveMetaData(this.metaSave);
        this.grantTechBlueprint(2, '拆解逆星中枢');
        this.metaSave.shards += 80;
        saveMetaData(this.metaSave);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.applyVowHeal(25));
        this.sayCat('喵!烤火才最暖和!');
        this.callbacks.onChestOpened('🔥 已断电拆解逆星中枢：获得 2 份禁械蓝图、💎 80 魂晶与 25 生命！');
      }
      this.emitHud();
      this.setPhase('playing');
    }

    this.saveCurrentRun();
    this.emitHud();
  }

  // === V1.2.2 余烬坊（方案 C1：交易限购 + 跨层递增 + 防套利回收 + 概率强化炉） ===
  private getShopFishPrice(): number {
    const rng = this.forkRng(`shop:fishPrice:${this.stage.stageNumber}`);
    const base = 36 + Math.floor(rng.next() * 11); // 36~46 余烬
    return this.getShopPrice(base);
  }

  private getRecycleRefund(id: UpgradeItemId): number {
    const cfg = UPGRADE_ITEM_CONFIGS[id];
    if (cfg.category === 'curse') return 18;
    if (cfg.maxLevel <= 2) return 20;
    return 14;
  }

  /** V1.2.2 显示端与扣款端严格同源的价格与限购快照 */
  private getWorkshopCatalogState() {
    const stageNum = this.stage.stageNumber;
    const forgeUsed = this.shopForgeStage === stageNum ? this.shopForgeCount : 0;
    const healUsed = this.shopHealStage === stageNum ? this.shopHealCount : 0;
    const keyUsed = this.shopKeyStage === stageNum ? this.shopKeyCount : 0;
    const recycleUsed = this.shopRecycleStage === stageNum ? this.shopRecycleCount : 0;
    return {
      stageNum,
      pFish: this.getShopFishPrice(),
      pIncense: this.getShopPrice(28),
      pRelic: this.getShopPrice(60 + 25 * this.shopRelicBoughtRun, { allowTimedDiscount: false, allowVowDiscount: false }),
      pRelicNext: this.getShopPrice(60 + 25 * (this.shopRelicBoughtRun + 1), { allowTimedDiscount: false, allowVowDiscount: false }),
      pHeal: this.getShopPrice(24),
      pKey: this.getShopPrice(20),
      pPurify: this.getShopPrice(48),
      pCatnip: this.getShopPrice(45),
      pTemper: this.getShopPrice(24 + 8 * forgeUsed, { allowTimedDiscount: false, allowVowDiscount: false }),
      pTemper1: this.getShopPrice(24, { allowTimedDiscount: false, allowVowDiscount: false }),
      pTemper2: this.getShopPrice(32, { allowTimedDiscount: false, allowVowDiscount: false }),
      pBlind: this.getShopPrice(38, { allowTimedDiscount: false, allowVowDiscount: false }),
      pBm: this.getShopPrice(45, { allowTimedDiscount: false, allowVowDiscount: false }),
      fishSoldOut: this.shopFishBoughtStage === stageNum,
      relicSoldOut: this.shopRelicBoughtStage === stageNum,
      incenseSoldOut: this.shopIncenseStage === stageNum,
      catnipSoldOut: this.shopCatnipStage === stageNum,
      blindSoldOut: this.shopBlindStage === stageNum,
      healUsed,
      healRem: Math.max(0, 2 - healUsed),
      keyUsed,
      keyRem: Math.max(0, 2 - keyUsed),
      forgeUsed,
      forgeRem: Math.max(0, 2 - forgeUsed),
      recycleUsed,
      recycleRem: Math.max(0, 2 - recycleUsed)
    };
  }

  private openEmberWorkshopModal(): void {
    const embers = this.player.gold ?? 0;
    const sanity = this.getSanityValue();
    const cat = this.getWorkshopCatalogState();
    const discountOn = this.isShopDiscountActive();
    const discountTag = discountOn ? ` · 🔥 限时7折 · 剩余 ${Math.ceil(this.shopDiscountTimer)}s` : '';
    const curseIds = UPGRADE_ITEM_IDS.filter(
      (id) => UPGRADE_ITEM_CONFIGS[id].category === 'curse' && (this.player.upgrades[id] ?? 0) > 0
    );
    const recyclableIds = UPGRADE_ITEM_IDS.filter(
      (id) => (this.player.upgrades[id] ?? 0) > 0 && !UPGRADE_ITEM_CONFIGS[id].retiredFromRelicPool
    )
      .sort((a, b) => {
        const ca = UPGRADE_ITEM_CONFIGS[a].category === 'curse' ? 0 : 1;
        const cb = UPGRADE_ITEM_CONFIGS[b].category === 'curse' ? 0 : 1;
        return ca - cb;
      })
      .slice(0, 3);
    const gildableIds = UPGRADE_ITEM_IDS.filter(
      (id) =>
        (this.player.upgrades[id] ?? 0) > 0 &&
        !this.gildedRelicIds.has(id) &&
        !UPGRADE_ITEM_CONFIGS[id].retiredFromRelicPool &&
        GILDABLE_RELIC_IDS.has(id)
    ).slice(0, 3);
    const gildUsed = this.shopGildStage === this.stage.stageNumber ? this.shopGildCount : 0;
    const gildRem = Math.max(0, 2 - gildUsed);
    const gildPrice = this.getShopPrice(30 + gildUsed * 15, { allowTimedDiscount: false });

    const catMaxed = false;
    const choices: RoomEventChoice[] = [
      {
        id: 'shop_fish',
        group: '🔥 余烬交易',
        title: cat.fishSoldOut ? '🐟 炙星鱼干（本层已售罄）' : '🐟 炙星鱼干（限量 1/层）',
        badge: cat.fishSoldOut ? '已售罄' : `🕯 ${cat.pFish} 余烬`,
        badgeColor: '#ffd166',
        description: '按 C 喂猫恢复 +45 心智并获得 3 秒「澄明定心」（免疫掉 San 与 15% 减伤）。',
        disabled: cat.fishSoldOut || embers < cat.pFish
      },
      {
        id: 'shop_incense',
        group: '🔥 余烬交易',
        title: cat.incenseSoldOut ? '🕯 宁神安魂熏香（本层已购）' : '🕯 宁神安魂熏香（限 1/层）',
        badge: cat.incenseSoldOut ? '已售罄' : `🕯 ${cat.pIncense} 余烬`,
        badgeColor: '#7bf5ff',
        description: `立刻恢复 +25 心智（当前心智 ${sanity}%）。`,
        disabled: cat.incenseSoldOut || embers < cat.pIncense || sanity >= 100
      },
      {
        id: 'shop_relic',
        group: '🔥 余烬交易',
        title: cat.relicSoldOut ? '古旧圣物箱（本层已购）' : '古旧圣物箱（本层限 1 次）',
        badge: cat.relicSoldOut ? `已售罄 · 下次 🕯 ${cat.pRelic}` : `🕯 ${cat.pRelic} 余烬`,
        badgeColor: '#ffd166',
        description: cat.relicSoldOut
          ? `本层圣物箱已开封；后续层再次购入需 🕯 ${cat.pRelic} 余烬（不享 7 折）。`
          : `立刻开启一次升级三选一突破机会（整局跨层递增，不享 7 折，下次需 🕯 ${cat.pRelicNext}）。`,
        disabled: cat.relicSoldOut || embers < cat.pRelic
      },
      {
        id: 'shop_heal',
        group: '🔥 余烬交易',
        title: cat.healRem <= 0 ? '炉边热汤与烤肉（本层已售罄）' : `炉边热汤与烤肉（剩 ${cat.healRem}/2 次）`,
        badge: cat.healRem <= 0 ? '已售罄' : `🕯 ${cat.pHeal} 余烬`,
        badgeColor: '#44f5ad',
        description: '立刻回复 50% 最大生命值。',
        disabled: cat.healRem <= 0 || embers < cat.pHeal
      },
      {
        id: 'shop_key',
        group: '🔥 余烬交易',
        title: cat.keyRem <= 0 ? '锈蚀铁钥匙（本层已售罄）' : `锈蚀铁钥匙（剩 ${cat.keyRem}/2 次）`,
        badge: cat.keyRem <= 0 ? '已售罄' : `🕯 ${cat.pKey} 余烬`,
        badgeColor: '#aab8d4',
        description: '获得 1 把钥匙，用于打开上锁的宝箱房。',
        disabled: cat.keyRem <= 0 || embers < cat.pKey
      },
      {
        id: 'shop_purify',
        group: '🔥 余烬交易',
        title: '银水净化（移除诅咒）',
        badge: `🕯 ${cat.pPurify} 余烬`,
        badgeColor: '#7bf5ff',
        description:
          curseIds.length > 0
            ? `随机移除 1 层诅咒（如【${UPGRADE_ITEM_CONFIGS[curseIds[0]].name}】），回复 25 生命与 +15 心智！`
            : '当前未携带任何双刃剑诅咒。',
        disabled: embers < cat.pPurify || curseIds.length === 0
      },
      {
        id: 'shop_catnip',
        group: '🔥 余烬交易',
        title: catMaxed
          ? '幻梦猫薄荷护符（已满级）'
          : cat.catnipSoldOut
            ? '幻梦猫薄荷护符（本层已购）'
            : '幻梦猫薄荷护符（限 1/层）',
        badge: catMaxed ? '已满级' : cat.catnipSoldOut ? '已售罄' : `🕯 ${cat.pCatnip} 余烬`,
        badgeColor: '#ff94ad',
        description: '小猫伙伴获得本局永久【猫攻 +12%】（不占遗物格子）！',
        disabled: catMaxed || cat.catnipSoldOut || embers < cat.pCatnip
      }
    ];
    // V1.3 无誓之誓 III 阶：解锁「黑市第 4 栏」直购高阶稀有遗物
    if (this.activeVowId === 'none' && this.vowTier >= 3) {
      const bmSoldOut = this.shopBlackMarketStage === this.stage.stageNumber;
      choices.push({
        id: 'shop_black_market',
        group: '🔥 余烬交易',
        title: bmSoldOut ? '🕯 黑市密匣 · 稀有高阶遗物（本层已购）' : '🕯 黑市密匣 · 稀有高阶遗物（无誓 III 阶专属）',
        badge: bmSoldOut ? '已售罄' : `🕯 ${cat.pBm} 余烬`,
        badgeColor: '#e6c67c',
        description: '直接随机购入 1 件已解锁的高阶（Tier 2~3）遗物并立即生效，每层限 1 次（不享 7 折）。',
        disabled: bmSoldOut || embers < cat.pBm
      });
    }

    const recycleGroupLabel = `♻ 献祭拆解 · 永久移出本局池（剩 ${cat.recycleRem}/2 次）`;
    if (recyclableIds.length > 0) {
      for (const rid of recyclableIds) {
        const rCfg = UPGRADE_ITEM_CONFIGS[rid];
        const refund = Math.max(22, this.getRecycleRefund(rid) + 8);
        const isCurse = rCfg.category === 'curse';
        choices.push({
          id: `shop_recycle:${rid}`,
          group: recycleGroupLabel,
          title: `献祭拆解【${rCfg.name}】`,
          badge: cat.recycleRem <= 0 ? '本层已满' : `+🕯 ${refund} 余烬`,
          badgeColor: '#6ee7b7',
          description: isCurse
            ? `拆解诅咒遗物返还 ${refund} 余烬、归位 -10%、心智 +10，且本局绝不再刷出！`
            : `彻底拆解该唯一遗物换取 ${refund} 余烬，且本局绝不再刷回！`,
          disabled: cat.recycleRem <= 0
        });
      }
    } else {
      choices.push({
        id: 'shop_recycle_none',
        group: recycleGroupLabel,
        title: '暂无可拆解遗物',
        badge: '需持有遗物',
        badgeColor: '#9e95b5',
        description: '持有任意唯一遗物后，可在此献祭拆解换取余烬并永久移出本局池。',
        disabled: true
      });
    }

    const gildGroupLabel = `✦ 镀金淬炼 · 核心效果×1.35（本层剩 ${gildRem}/2 次）`;
    if (gildableIds.length > 0) {
      for (const gid of gildableIds) {
        const gCfg = UPGRADE_ITEM_CONFIGS[gid];
        choices.push({
          id: `shop_gild:${gid}`,
          group: gildGroupLabel,
          title: `镀金淬炼【${gCfg.name}】`,
          badge: gildRem <= 0 ? '本层已满' : `🕯 ${gildPrice} 余烬`,
          badgeColor: '#ffd166',
          description: `为这件唯一遗物镶上永恒金边，核心伤害、频率、范围或护盾强度 ×1.35（每件仅限一次）。`,
          disabled: gildRem <= 0 || embers < gildPrice
        });
      }
    } else {
      choices.push({
        id: 'shop_gild_none',
        group: gildGroupLabel,
        title: '暂无可镀金的唯一遗物',
        badge: '需可淬炼件',
        badgeColor: '#9e95b5',
        description: '持有输出、机制、雷霆或猫猫系唯一遗物后，可在此耗余烬镀金淬炼（×1.35）。',
        disabled: true
      });
    }

    choices.push(
      {
        id: 'shop_forge_temper',
        group: '🎲 局内基础淬炼（不享 7 折 · 不占格）',
        title: `染血磨刀淬火（本层剩 ${cat.forgeRem}/2 次）`,
        badge: cat.forgeRem <= 0 ? '已达上限' : `🕯 ${cat.pTemper} 余烬`,
        badgeColor: '#ff9f43',
        description: `60% 大成（武器基础伤 +10%） · 25% 溅伤（+4% 且心智 -6） · 15% 反噬（心智 -10）。`,
        disabled: cat.forgeRem <= 0 || embers < cat.pTemper
      },
      {
        id: 'shop_forge_blind',
        group: '🎲 局内基础淬炼（不享 7 折 · 不占格）',
        title: cat.blindSoldOut ? '盲炉赌件（本层已锻）' : '盲炉赌件（每层限 1 次）',
        badge: cat.blindSoldOut ? '已使用' : `🕯 ${cat.pBlind} 余烬`,
        badgeColor: '#c77dff',
        description:
          '45% 随机未拥有唯一机制遗物 · 35% 得 1 份🐟炙星鱼干 + 退 12 余烬 · 20% 灰烬诅咒（心智 -12 且归位 +10%）。',
        disabled: cat.blindSoldOut || embers < cat.pBlind
      },
      {
        id: 'leave',
        title: '挥爪告别，离开余烬坊',
        badge: '离开摊位',
        badgeColor: '#9e95b5',
        description: '保留余烬继续探索地牢（本层可随时返回交易或锻打）。'
      }
    );

    const forgeBonusPct = Math.round((this.player.forgeDamageBonus ?? 0) * 100);
    const forgeTag = forgeBonusPct > 0 ? ` · ⚔ 锻打+${forgeBonusPct}%` : '';
    this.activeEventType = 'shop';
    this.setPhase('event');
    this.callbacks.onRoomEvent({
      roomType: 'shop',
      title: '🔥 余烬坊 · 流浪猫商',
      subtitle: `🕯 ${embers} 余烬 · 🐟 ${this.player.driedFish ?? 0} 鱼干 · 🧠 心智 ${sanity}%${forgeTag}${discountTag}  |  “在群星落下之前，只有余烬、鱼干和滚烫的锻炉最实在，喵。”`,
      choices,
      resultBanner: this.lastWorkshopResult
    });
  }

  private resolveEmberWorkshopChoice(choiceId: string, room: RoomData): boolean {
    const embers = this.player.gold ?? 0;
    const cat = this.getWorkshopCatalogState();
    const stageNum = cat.stageNum;

    if (choiceId === 'shop_fish' && !cat.fishSoldOut && embers >= cat.pFish) {
      this.player.gold = embers - cat.pFish;
      this.shopFishBoughtStage = stageNum;
      this.sound.playChest();
      this.grantDriedFish(1, '余烬坊购得');
      this.lastWorkshopResult = { text: '🐟 已购得 1 份【炙星鱼干】！战斗中按 C 或点右下角按钮喂猫定心。', tone: 'win' };
      return true;
    }
    if (choiceId === 'shop_incense' && !cat.incenseSoldOut && embers >= cat.pIncense && this.getSanityValue() < 100) {
      this.player.gold = embers - cat.pIncense;
      this.shopIncenseStage = stageNum;
      this.sound.playGem();
      const gained = this.shiftSanity(25, { ignoreCalm: true, quiet: true });
      this.spawnFloatingText(this.player.x, this.player.y - 26, `宁神熏香 · 心智+${gained}`, '#7bf5ff', 1.15);
      const msg = `点燃宁神熏香：心智恢复 +${gained}！`;
      this.lastWorkshopResult = { text: `💨 ${msg}`, tone: 'info' };
      this.callbacks.onChestOpened(msg);
      return true;
    }
    if (choiceId === 'shop_relic' && !cat.relicSoldOut && embers >= cat.pRelic) {
      this.player.gold = embers - cat.pRelic;
      this.shopRelicBoughtRun += 1;
      this.shopRelicBoughtStage = stageNum;
      this.activeEventType = null;
      this.lastWorkshopResult = undefined;
      this.sound.playGem();
      const choices = this.generateUpgradeOptions();
      this.currentLevelChoices = choices;
      this.setPhase('levelup');
      this.callbacks.onLevelUpChoices(choices);
      this.saveCurrentRun();
      return false;
    }
    if (choiceId === 'shop_heal' && cat.healRem > 0 && embers >= cat.pHeal) {
      this.player.gold = embers - cat.pHeal;
      this.shopHealStage = stageNum;
      this.shopHealCount = cat.healUsed + 1;
      const healAmt = this.applyVowHeal(Math.round(this.player.maxHp * 0.5));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.sound.playChest();
      this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} HP`, '#44f5ad', 1.2);
      const msg = `炉边热汤：回复 ${healAmt} 点生命！`;
      this.lastWorkshopResult = { text: `🍲 ${msg}`, tone: 'win' };
      this.callbacks.onChestOpened(msg);
      return true;
    }
    if (choiceId === 'shop_key' && cat.keyRem > 0 && embers >= cat.pKey) {
      this.player.gold = embers - cat.pKey;
      this.shopKeyStage = stageNum;
      this.shopKeyCount = cat.keyUsed + 1;
      this.player.keys = (this.player.keys ?? 0) + 1;
      this.sound.playKeyPickup();
      const msg = '购得 1 把锈蚀铁钥匙！';
      this.lastWorkshopResult = { text: `🔑 ${msg}`, tone: 'info' };
      this.callbacks.onChestOpened(msg);
      return true;
    }
    if (choiceId === 'shop_purify' && embers >= cat.pPurify) {
      const curseIds = UPGRADE_ITEM_IDS.filter(
        (id) => UPGRADE_ITEM_CONFIGS[id].category === 'curse' && (this.player.upgrades[id] ?? 0) > 0
      );
      if (curseIds.length > 0) {
        this.player.gold = embers - cat.pPurify;
        const shopRng = this.forkRng(`event:shop:${stageNum}:${room.key}:${++this.rngCounters.event}`);
        const targetId = curseIds[Math.floor(shopRng.next() * curseIds.length)];
        this.player.upgrades[targetId] -= 1;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.applyVowHeal(25));
        this.shiftSanity(15, { ignoreCalm: true, quiet: true });
        this.checkSynergies();
        this.sound.playChest();
        const msg = `银水净化：移除 1 层【${UPGRADE_ITEM_CONFIGS[targetId].name}】，回复 25 生命与 +15 心智！`;
        this.lastWorkshopResult = { text: `✨ ${msg}`, tone: 'win' };
        this.callbacks.onChestOpened(msg);
      }
      return true;
    }
    if (choiceId === 'shop_catnip' && !cat.catnipSoldOut && embers >= cat.pCatnip) {
      this.player.gold = embers - cat.pCatnip;
      this.shopCatnipStage = stageNum;
      this.runSupplyBuffs.catDmgMult = Number((this.runSupplyBuffs.catDmgMult + 0.12).toFixed(2));
      this.sound.playChest();
      const msg = `猫猫狂喜：本局猫猫攻击永久 +12%（累计 ×${this.runSupplyBuffs.catDmgMult.toFixed(2)}，不占遗物格）！`;
      this.lastWorkshopResult = { text: `🐾 ${msg}`, tone: 'win' };
      this.callbacks.onChestOpened(msg);
      return true;
    }
    if (choiceId === 'shop_black_market' && this.activeVowId === 'none' && this.vowTier >= 3) {
      const bmSoldOut = this.shopBlackMarketStage === stageNum;
      const pBm = cat.pBm;
      if (!bmSoldOut && embers >= pBm) {
        const rarePool = UPGRADE_ITEM_IDS.filter(
          (id) => this.isRelicEligibleForPool(id) && (UPGRADE_ITEM_CONFIGS[id].unlockTier ?? 0) >= 2
        );
        const fallbackPool =
          rarePool.length > 0 ? rarePool : UPGRADE_ITEM_IDS.filter((id) => this.isRelicEligibleForPool(id));
        if (fallbackPool.length > 0) {
          this.player.gold = embers - pBm;
          this.shopBlackMarketStage = stageNum;
          const bmRng = this.forkRng(`event:shop:blackmarket:${stageNum}:${room.key}:${++this.rngCounters.event}`);
          const picked = fallbackPool[Math.floor(bmRng.next() * fallbackPool.length)];
          this.player.upgrades[picked] += 1;
          this.applyItemUpgradeEffects(picked);
          this.checkSynergies();
          this.sound.playChest();
          const msg = `🕯 黑市成交：购得高阶唯一遗物【${UPGRADE_ITEM_CONFIGS[picked].name}】！`;
          this.lastWorkshopResult = { text: msg, tone: 'win' };
          this.callbacks.onChestOpened(msg);
        }
      }
      return true;
    }
    if (choiceId.startsWith('shop_gild:')) {
      const targetId = choiceId.slice('shop_gild:'.length) as UpgradeItemId;
      const gildUsed = this.shopGildStage === stageNum ? this.shopGildCount : 0;
      const gildPrice = this.getShopPrice(30 + gildUsed * 15, { allowTimedDiscount: false });
      if (
        gildUsed < 2 &&
        embers >= gildPrice &&
        (this.player.upgrades[targetId] ?? 0) > 0 &&
        !this.gildedRelicIds.has(targetId) &&
        GILDABLE_RELIC_IDS.has(targetId)
      ) {
        this.player.gold = embers - gildPrice;
        this.shopGildStage = stageNum;
        this.shopGildCount = gildUsed + 1;
        this.gildedRelicIds.add(targetId);
        this.sound.playGildForge();
        const msg = `✦ 镀金淬炼成功：【${UPGRADE_ITEM_CONFIGS[targetId].name}】核心效果 ×1.35 并镶金边！`;
        this.lastWorkshopResult = { text: msg, tone: 'gild' };
        this.callbacks.onChestOpened(msg);
      }
      return true;
    }
    if (choiceId.startsWith('shop_recycle:')) {
      const targetId = choiceId.slice('shop_recycle:'.length) as UpgradeItemId;
      if (cat.recycleRem > 0 && (this.player.upgrades[targetId] ?? 0) > 0) {
        const cfg = UPGRADE_ITEM_CONFIGS[targetId];
        const refund = Math.max(22, this.getRecycleRefund(targetId) + 8);
        this.shopRecycleStage = stageNum;
        this.shopRecycleCount = cat.recycleUsed + 1;
        this.player.upgrades[targetId] = 0;
        this.gildedRelicIds.delete(targetId);
        this.scrappedRelicIds.add(targetId);
        this.player.gold = embers + refund;
        this.checkSynergies();
        this.sound.playCoinBag();
        if (cfg.category === 'curse') {
          this.shiftAlignmentAndNotify(-10, true);
          this.shiftSanity(10, { ignoreCalm: true, quiet: true });
          const msg = `♻ 献祭拆解诅咒【${cfg.name}】：返还 🕯 ${refund} 余烬，归位 -10%、心智 +10，本局绝不再刷！`;
          this.lastWorkshopResult = { text: msg, tone: 'win' };
          this.callbacks.onChestOpened(msg);
        } else {
          const msg = `♻ 献祭拆解【${cfg.name}】：返还 🕯 ${refund} 余烬，已永久移出本局池！`;
          this.lastWorkshopResult = { text: msg, tone: 'info' };
          this.callbacks.onChestOpened(msg);
        }
      }
      return true;
    }
    if (choiceId === 'shop_forge_temper') {
      if (cat.forgeRem > 0 && embers >= cat.pTemper) {
        this.player.gold = embers - cat.pTemper;
        this.shopForgeStage = stageNum;
        this.shopForgeCount = cat.forgeUsed + 1;
        const rng = this.forkRng(`event:shop:temper:${stageNum}:${room.key}:${++this.rngCounters.event}`);
        const roll = rng.next();
        if (roll < 0.6) {
          this.player.forgeDamageBonus = (this.player.forgeDamageBonus ?? 0) + 0.1;
          const totalPct = Math.round(this.player.forgeDamageBonus * 100);
          this.sound.playLevelUp();
          this.spawnFloatingText(this.player.x, this.player.y - 30, '🔥 淬烬大成 · 伤害 +10%!', '#ffd166', 1.2);
          const msg = `🔥 淬烬锻打大成！武器基础伤害 +10%（本局累计 +${totalPct}%）`;
          this.lastWorkshopResult = { text: msg, tone: 'win' };
          this.callbacks.onChestOpened(msg);
        } else if (roll < 0.85) {
          this.player.forgeDamageBonus = (this.player.forgeDamageBonus ?? 0) + 0.04;
          const totalPct = Math.round(this.player.forgeDamageBonus * 100);
          this.shiftSanity(-6, { ignoreCalm: true, quiet: true });
          this.sound.playHit();
          const msg = `⚡ 火星溅伤：武器基础伤害 +4%（累计 +${totalPct}%），心智 -6`;
          this.lastWorkshopResult = { text: msg, tone: 'warn' };
          this.callbacks.onChestOpened(msg);
        } else {
          this.shiftSanity(-10, { ignoreCalm: true, quiet: true });
          this.sound.playPlayerHurt();
          const msg = '💨 炉火反噬：本次锻打失败，心智 -10！';
          this.lastWorkshopResult = { text: msg, tone: 'fail' };
          this.callbacks.onChestOpened(msg);
        }
      }
      return true;
    }
    if (choiceId === 'shop_forge_blind') {
      if (!cat.blindSoldOut && embers >= cat.pBlind) {
        this.player.gold = embers - cat.pBlind;
        this.shopBlindStage = stageNum;
        const rng = this.forkRng(`event:shop:blind:${stageNum}:${room.key}:${++this.rngCounters.event}`);
        const roll = rng.next();
        if (roll < 0.45) {
          const strongPool = UPGRADE_ITEM_IDS.filter(
            (id) => this.isRelicEligibleForPool(id) && UPGRADE_ITEM_CONFIGS[id].category === 'tear_mod'
          );
          const fallbackPool = UPGRADE_ITEM_IDS.filter((id) => this.isRelicEligibleForPool(id));
          const pool = strongPool.length > 0 ? strongPool : fallbackPool;
          if (pool.length > 0) {
            const picked = pool[Math.floor(rng.next() * pool.length)];
            this.player.upgrades[picked] += 1;
            this.applyItemUpgradeEffects(picked);
            this.checkSynergies();
            this.sound.playLevelUp();
            const msg = `🎲 盲炉重铸成功：获得【${UPGRADE_ITEM_CONFIGS[picked].name} Lv.${this.player.upgrades[picked]}】！`;
            this.lastWorkshopResult = { text: msg, tone: 'win' };
            this.callbacks.onChestOpened(msg);
          } else {
            this.player.gold = (this.player.gold ?? 0) + cat.pBlind;
            const msg = `🎲 遗物已全部满级，炉火退还了 ${cat.pBlind} 余烬！`;
            this.lastWorkshopResult = { text: msg, tone: 'info' };
            this.callbacks.onChestOpened(msg);
          }
        } else if (roll < 0.8) {
          this.player.gold = (this.player.gold ?? 0) + 12;
          this.sound.playChest();
          this.grantDriedFish(1, '盲炉拾珍（并退还 12 余烬）');
          this.lastWorkshopResult = { text: '🐟 盲炉拾珍：获得 1 份【炙星鱼干】并退还 12 余烬！', tone: 'win' };
        } else {
          this.shiftSanity(-12, { ignoreCalm: true, quiet: true });
          this.shiftAlignmentAndNotify(10);
          this.sound.playPlayerHurt();
          const msg = '👁 盲炉触发灰烬诅咒：心智 -12，群星归位 +10%！';
          this.lastWorkshopResult = { text: msg, tone: 'fail' };
          this.callbacks.onChestOpened(msg);
        }
      }
      return true;
    }
    return false;
  }

  private advanceToNextStage(): void {
    this.prefetchLateAssetsNow();
    const nextNum = this.stage.stageNumber + 1;
    // 无尽推进实时写入永久最高层数记录
    if (nextNum > this.metaSave.bestStage) {
      this.metaSave.bestStage = nextNum;
      saveMetaData(this.metaSave);
    }
    if (nextNum === 4) {
      this.unlockLorePage('page_8');
    } else if (nextNum === 5) {
      this.unlockLorePage('page_13');
    } else if (nextNum === 6) {
      this.unlockLorePage('page_15');
    } else if (nextNum === 7) {
      this.unlockLorePage('page_18');
    } else if (nextNum === 8) {
      this.unlockLorePage('page_19');
    } else if (nextNum === 9) {
      this.triggerAlert('👁 梦核共鸣 · 法则反转：低降临母神深眠减伤(0.72x)，高降临(≥50%)核心暴露受击×1.55！');
    }
    this.tidePhase = 'ebb';
    this.tideTimer = 0;
    this.cocoonSealActive = false;
    this.cocoonSealed = false;
    this.cocoonSealTimer = 0;
    this.cocoonSealHp = 0;
    this.cocoonHitCooldown = 0;
    this.resetWave2State();
    this.shopDiscountStage = 0;
    this.shopDiscountTimer = 0;
    this.stage = generateStage(nextNum, this.runSeed);
    this.sound.setStageContext(this.stage.stageNumber);
    this.sound.playPortal();
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.lightnings = [];
    this.novas = [];
    this.pickups = [];
    this.particles = [];
    this.silkZones = [];
    this.empBursts = [];
    this.prismBeams = [];
    this.tideWaves = [];
    this.playerInSilk = false;
    this.playerTideSlowTimer = 0;
    this.knightRiposteCd = 0;
    this.rangerHitStreak = 0;
    this.rangerStreakTimer = 0;
    this.rangerGaleTimer = 0;
    this.dashGhosts = [];
    this.heroNovaFx = [];
    this.stormAfterimages = [];
    this.bipolarArcs = [];
    this.valgothBrandTimer = 0;
    this.player.x = 0;
    this.player.y = 0;
    const stageHeal = Math.min(20, Math.round((this.player.maxHp - this.player.hp) * 0.2));
    const appliedStageHeal = this.applyVowHeal(stageHeal);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + appliedStageHeal);
    // V1.3 禁械侵蚀代价：跨层时每装备 1 件禁械遗物额外 -3 心智
    const ownedTechTypes = TECH_ITEM_IDS.reduce((acc, tid) => acc + ((this.player.upgrades[tid] ?? 0) > 0 ? 1 : 0), 0);
    if (ownedTechTypes > 0) {
      this.shiftSanity(-ownedTechTypes * 3, { quiet: true });
    }
    // 跨幕重置观测之誓 II 阶本幕临时超频层数
    if (nextNum === 4 || nextNum === 7) {
      this.obsOverclockStacks = 0;
    }
    this.cat.x = -36;
    this.cat.y = 16;
    this.camX = 0;
    this.camY = 0;
    this.portalArmTimer = 0;
    this.roomTransitionGrace = 0.4;
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.roomCandle = null;
    this.moonSealUsed = false;
    this.eldritchSystem.clearRoomEffects();
    this.shiftAlignmentAndNotify(10);
    this.echoBellTimer = 0;
    this.bossPhaseMap.clear();
    this.bossWindowDmg = 0;
    this.bossWindowTimer = 0;

    this.sound.playLevelUp();
    const healNote = appliedStageHeal > 0 ? `（回复 ${appliedStageHeal} 生命）` : '';
    if (this.isChaosRun()) {
      if (nextNum >= 7) {
        this.enterChaosStage7OrigBell();
        return;
      }
      const themeRng = createSeededRng(`random:theme:${this.runSeed}:${nextNum}`);
      this.stage.theme = nextNum === 6 ? 'belfry' : RANDOM_THEME_POOL[Math.floor(themeRng.next() * RANDOM_THEME_POOL.length)];
      this.stage.stageName = CHAOS_STAGE_NAMES[nextNum] ?? `第 ${nextNum} 声 · 错位轮回`;
      this.metaSave.randomBestStage = Math.max(this.metaSave.randomBestStage ?? 0, nextNum);
      saveMetaData(this.metaSave);
      this.triggerAlert(
        nextNum === 6
          ? `进入 ${this.stage.stageName} — ${TRINITY_STAGE_EPITAPHS.C6}${healNote}`
          : `进入 ${this.stage.stageName}${healNote}`
      );
    } else if (this.gameMode === 'random') {
      const themeRng = createSeededRng(`random:theme:${this.runSeed}:${nextNum}`);
      this.stage.theme = RANDOM_THEME_POOL[Math.floor(themeRng.next() * RANDOM_THEME_POOL.length)];
      this.stage.stageName = `轮回第 ${nextNum} 层 · 随机裂界`;
      this.metaSave.randomBestStage = Math.max(this.metaSave.randomBestStage ?? 0, nextNum);
      saveMetaData(this.metaSave);
      this.triggerAlert(`进入 ${this.stage.stageName}${healNote}`);
    } else if (this.endlessMode && nextNum >= 4) {
      // 无尽模式：首次通关后，每层随机生效一条挑战规则
      this.rollStageModifier();
      if (this.stageModifier) {
        this.triggerAlert(
          `进入 ${this.stage.stageName} — 本层挑战规则【${this.stageModifier.name}】：${this.stageModifier.desc}`
        );
      } else {
        this.triggerAlert(`进入 ${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}${healNote}`);
      }
    } else {
      this.triggerAlert(`进入 ${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}${healNote}`);
    }
    this.triggerStageMemory(nextNum);
    this.sayCat(`喵~到达第${nextNum}层!`);
    this.saveCurrentRun();
    this.emitHud();
  }

  private triggerAlert(text: string): void {
    this.bossAlertText = text;
    this.bossAlertTimer = 3.5;
  }

  // === 手动弹幕射击 ===
  private updateManualShooting(dt: number): void {
    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    this.player.catFireCooldown = Math.max(0, this.player.catFireCooldown - dt);

    let aimX = 0;
    let aimY = 0;
    let isFiring = false;

    if (this.keys.has('arrowup')) aimY -= 1;
    if (this.keys.has('arrowdown')) aimY += 1;
    if (this.keys.has('arrowleft')) aimX -= 1;
    if (this.keys.has('arrowright')) aimX += 1;

    if (aimX !== 0 || aimY !== 0) {
      isFiring = true;
      this.player.aimAngle = Math.atan2(aimY, aimX);
    } else if (this.aimStick) {
      isFiring = true;
      const adx = this.aimStick.currX - this.aimStick.startX;
      const ady = this.aimStick.currY - this.aimStick.startY;
      if (Math.hypot(adx, ady) > 8) {
        this.player.aimAngle = Math.atan2(ady, adx);
      }
    } else if (this.mouseFiring) {
      const worldMouseX = this.camX + (this.mouseScreenX - this.viewW / 2) / this.worldScale;
      const worldMouseY = this.camY + (this.mouseScreenY - this.viewH / 2 - this.camOffsetY) / this.worldScale;
      const dx = worldMouseX - this.player.x;
      const dy = worldMouseY - this.player.y;
      if (Math.hypot(dx, dy) > 4) {
        isFiring = true;
        this.player.aimAngle = Math.atan2(dy, dx);
      }
    }

    const hasRail = (this.player.upgrades.rail_capacitor ?? 0) > 0;

    if (!isFiring) {
      // 电磁蓄能炮：松手释放（蓄力 >= 0.22 发射，否则取消不发）
      if (hasRail && this.railCharging) {
        const chargeRatio = this.techSystem.railCharge;
        this.railCharging = false;
        if (chargeRatio >= 0.22) {
          this.fireRailCannon(this.player.aimAngle, chargeRatio);
        } else {
          this.techSystem.railCharge = 0;
        }
      }
      this.isPlayerFiringNow = false;
      // 未开火时，桌面端若移动过鼠标则让手持武器与朝向自然追踪光标
      if (!this.isTouchMode && this.mouseInside && this.mouseAimActive) {
        const worldMouseX = this.camX + (this.mouseScreenX - this.viewW / 2) / this.worldScale;
        const worldMouseY = this.camY + (this.mouseScreenY - this.viewH / 2 - this.camOffsetY) / this.worldScale;
        const dx = worldMouseX - this.player.x;
        const dy = worldMouseY - this.player.y;
        if (Math.hypot(dx, dy) > 8) {
          this.isPlayerFiringNow = true;
          this.heroAimActive = true;
          this.player.aimAngle = Math.atan2(dy, dx);
          const hoverCos = Math.cos(this.player.aimAngle);
          if (Math.abs(hoverCos) > 0.14) {
            this.setHeroFacing(hoverCos >= 0 ? 1 : -1);
          }
          return;
        }
      }
      this.heroAimActive = false;
      return;
    }

    this.isPlayerFiringNow = true;
    this.heroAimActive = true;
    const cos = Math.cos(this.player.aimAngle);
    if (Math.abs(cos) > 0.14) {
      this.setHeroFacing(cos >= 0 ? 1 : -1);
    }

    if (hasRail) {
      // 《以撒》硫磺火式蓄力：按住持续充能并实时调整瞄准方向，完全替代普通弹幕
      this.railCharging = true;
      const heroBaseInterval = Math.max(0.12, this.getHeroConfig().fireInterval);
      const rateRatio = this.getFireInterval() / heroBaseInterval;
      const overclockLv = this.player.upgrades.overclock_core ?? 0;
      const chargeTime = Math.max(0.26, Math.min(0.88, 0.62 * rateRatio * Math.pow(0.86, overclockLv)));
      this.techSystem.railCharge = Math.min(1, this.techSystem.railCharge + dt / chargeTime);
    } else if (this.player.fireCooldown <= 0) {
      this.player.fireCooldown = this.getFireInterval();
      this.firePlayerVolley(this.player.aimAngle);
    }

    if (this.player.catFireCooldown <= 0) {
      const catLv = this.player.upgrades.cat_bond;
      const overdriveLv = this.player.upgrades.cat_overdrive;
      const catRateMult = (1.25 - catLv * 0.1) * Math.pow(0.65, overdriveLv);
      this.player.catFireCooldown = Math.max(0.14, this.getFireInterval() * catRateMult);
      this.fireCatVolley(this.player.aimAngle);
    }
  }

  private fireRailCannon(baseAngle: number, chargeRatio: number): void {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const room = this.getCurrentRoom();
    const damage = hero.baseDamage * this.getDamageMultiplier();
    const critChance = this.getCritChance();
    const railRng = this.forkRng(
      `combat:rail:${this.stage.stageNumber}:${room.key}:${++this.rngCounters.combat}`
    );

    const res = this.techSystem.fireRailBeam(
      this.player.x,
      this.player.y,
      baseAngle,
      u.rail_capacitor,
      damage,
      this.hasSynergy('singularity_rail'),
      this.enemies,
      (e, dmg, isCrit, nx, ny) => {
        this.damageEnemy(
          e,
          dmg,
          this.player.x - nx * 40,
          this.player.y - ny * 40,
          260,
          isCrit,
          true,
          false,
          'tech'
        );
      },
      {
        multishot: u.multishot ?? 0,
        ricochet: u.ricochet ?? 0,
        homing: (u.homing ?? 0) + (u.cat_eye ?? 0),
        ember: u.ember_burst ?? 0,
        chainBolt: u.chain_bolt ?? 0,
        heavyCaliber: u.heavy_caliber ?? 0,
        piercing: u.piercing ?? 0,
        critChance,
        chargeRatio,
        metaMult: this.getTechMetaStrengthMult('rail_capacitor'),
        roomHalfW: room.width / 2,
        roomHalfH: room.height / 2,
        rngFn: () => railRng.next(),
        onSpawnEmberTrail: (x, y, emberDmg) => {
          this.spawnHazard('ember_trail', x, y, 18, emberDmg, 2.0, true);
        },
        onTriggerChain: (enemy, chainDmg) => {
          this.triggerChainLightning(enemy.x, enemy.y, chainDmg, enemy.uid);
        }
      }
    );

    // 奇点引力锚：每第 4 发蓄能炮同样触发微型奇点
    if ((u.gravity_well ?? 0) > 0) {
      this.techSystem.volleyCount++;
      if (this.techSystem.volleyCount % 4 === 0) {
        const wx = Math.max(-room.width / 2 + 56, Math.min(room.width / 2 - 56, this.player.x + Math.cos(baseAngle) * 185));
        const wy = Math.max(-room.height / 2 + 56, Math.min(room.height / 2 - 56, this.player.y + Math.sin(baseAngle) * 185));
        this.techSystem.spawnGravityWell(wx, wy, u.gravity_well);
      }
    }

    this.heroRecoil = res.overcharged ? 1.0 : 0.76;
    this.heroAttackAnim = 1;
    this.heroRailReleaseFlash = res.overcharged ? 1.0 : 0.72;
    this.heroMuzzleFlash = res.overcharged ? 0.14 : 0.09;
    this.heroMuzzleAngle = baseAngle;
    this.sound.playLightning();
    this.addShake(res.overcharged ? 0.22 : 0.13, res.overcharged ? 6.8 : 3.8);
    if (res.overcharged && res.hitCount > 0) {
      this.hitStopUntilMs = Math.max(this.hitStopUntilMs, performance.now() + 45);
    }
    if (res.overcharged) {
      this.spawnFloatingText(this.player.x, this.player.y - 44, '磁轨过载!', '#8ffaff', 1.12);
    }
  }

  private firePlayerVolley(baseAngle: number): void {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const wepLv = this.getHeroWeaponLevel(hero.id);
    const isSword = hero.shotStyle === 'sword_wave';
    const isArrow = hero.shotStyle === 'ranger_arrow';
    const isMage = !isSword && !isArrow;
    const count = 1 + u.multishot;
    const arrowMultiDmgMult = isArrow && count > 1 ? 0.92 : 1;
    const damage = (hero.baseDamage + this.runSupplyBuffs.dmgFlat) * this.getDamageMultiplier() * arrowMultiDmgMult;
    const speed = this.getShotSpeed();
    const maxLife = this.getShotRange();
    const critChance = this.getCritChance();
    const bloodThornPierce =
      this.v21RelicRuntime.bloodThornTimer > 0 && (u.blood_thorn ?? 0) > 0
        ? Math.round(2 * this.v21RelicRuntime.getGildMult('blood_thorn', this.gildedRelicIds))
        : 0;
    const greedyAutoCrit = this.v21RelicRuntime.rollGreedyPawAutoCrit(u, this.player.gold ?? 0, this.gildedRelicIds);
    const radius =
      (isSword ? 12 * (1 + wepLv * 0.04) : 9) *
      (1 + u.might * 0.06 + u.heavy_caliber * 0.38);
    const pierce =
      1 +
      (u.piercing ? 2 : 0) +
      bloodThornPierce +
      ((u.crimson_edge ?? 0) > 0 ? 1 : 0) +
      (isSword ? 1 + (wepLv >= 2 ? 1 : 0) : 0);

    // R11.5 形态层永远只归英雄，道具仅作用于修饰色与 mods 附魔叠加层
    const spriteId: SpriteId = isSword ? 'proj_sword' : isArrow ? 'proj_dagger' : 'proj_tear';
    const baseColor = isSword ? '#7bf5ff' : isArrow ? '#44f5ad' : '#9fd4ff';
    const mods = {
      ember: u.ember_burst > 0,
      homing: u.homing > 0,
      chain: u.chain_bolt > 0,
      heavy: u.heavy_caliber > 0,
      critBoost: (u.crimson_edge ?? 0) > 0 || (u.cat_eye ?? 0) > 0
    };
    let trailColor = baseColor;
    if (mods.ember) {
      trailColor = '#ff9e2c';
    } else if (mods.homing) {
      trailColor = '#dc8cff';
    } else if (mods.chain) {
      trailColor = '#7bf5ff';
    }

    // R11.5 发射方式按三英雄差异化：宽扇形剑气 / 紧凑连珠速箭 / 密集星泪散射
    const spreadStep = isSword ? (count === 2 ? 0.18 : 0.22) : isArrow ? 0.075 : 0.095;
    const startOffset = -((count - 1) * spreadStep) / 2;
    const inheritVx = this.player.vx * 0.25;
    const inheritVy = this.player.vy * 0.25;

    // 奇点引力锚：每第 4 次射击在瞄准方向张开微型奇点
    if ((u.gravity_well ?? 0) > 0) {
      this.techSystem.volleyCount++;
      if (this.techSystem.volleyCount % 4 === 0) {
        const room = this.getCurrentRoom();
        const wx = Math.max(-room.width / 2 + 56, Math.min(room.width / 2 - 56, this.player.x + Math.cos(baseAngle) * 185));
        const wy = Math.max(-room.height / 2 + 56, Math.min(room.height / 2 - 56, this.player.y + Math.sin(baseAngle) * 185));
        this.techSystem.spawnGravityWell(wx, wy, u.gravity_well);
      }
    }

    const centerIdx = (count - 1) / 2;
    const baseScale =
      (isSword ? 1.55 * (1 + wepLv * 0.04) : 2.15 * (1 + u.might * 0.05)) *
      (1 + u.heavy_caliber * 0.38) *
      (mods.heavy ? (isSword ? 1.12 : isMage ? 1.18 : 1.0) : 1.0);
    const trailScale = isArrow ? (mods.heavy ? 1.45 : 1.12) : isSword ? (mods.heavy ? 1.1 : 1.0) : 1.0;

    for (let i = 0; i < count; i++) {
      if (this.projectiles.length >= 400) break;
      const offsetIdx = i - centerIdx;
      const angle = baseAngle + startOffset + i * spreadStep;
      const shotSpeed = isArrow && count > 1 ? speed * (1 + (i % 2 === 0 ? 0.04 : -0.02)) : speed;
      const spawnDist = isArrow && count > 1 ? 16 + i * 7 : 16;
      const vx = Math.cos(angle) * shotSpeed + inheritVx;
      const vy = Math.sin(angle) * shotSpeed + inheritVy;
      const visualAngle = isSword ? Math.atan2(vy, vx) + Math.PI / 2 : Math.atan2(vy, vx);
      const perShotScale = isSword
        ? baseScale * (1 - Math.min(0.18, Math.abs(offsetIdx) * 0.08))
        : baseScale;

      this.projectiles.push({
        uid: this.uidCounter++,
        fromCat: false,
        spriteId,
        x: this.player.x + Math.cos(angle) * spawnDist,
        y: this.player.y + Math.sin(angle) * spawnDist,
        vx,
        vy,
        radius,
        damage,
        isCrit: greedyAutoCrit || this.combatRng.next() < critChance,
        isGreedyAutoCrit: greedyAutoCrit,
        pierceLeft: pierce,
        bounceLeft: u.ricochet,
        shardBounceLeft: this.v2RelicRuntime.getMirrorShardBounces(u.mirror_shard ?? 0),
        homingStrength: u.homing * 4.5 + (u.cat_eye ?? 0) * 2.2 + (isMage ? wepLv * 0.6 : 0),
        chainLevel: u.chain_bolt,
        emberLevel: u.ember_burst,
        life: maxLife,
        maxLife,
        hitEnemyIds: new Set(),
        trailColor,
        angle: visualAngle,
        scale: perShotScale,
        isBoomerang: u.boomerang > 0,
        returning: false,
        mods,
        trailScale
      });
    }

    // 生成对应武器的动态挥砍刀光 / 弓弦气浪 / 奥术施法弧光（形态 style 永不改变）
    const swingSign = this.heroSwingSign;
    if (this.slashArcs.length >= 16) this.slashArcs.shift();
    const swordArcMult = isSword ? (wepLv >= 4 ? 1.18 : 1) * (mods.ember ? 1.08 : 1) : 1;
    const arrowHomingStretch = isArrow && mods.homing ? 1.18 : 1;
    this.slashArcs.push({
      x: this.player.x + Math.cos(baseAngle) * (isSword ? 14 : 18),
      y: this.player.y + Math.sin(baseAngle) * (isSword ? 14 : 18),
      angle: baseAngle,
      swingSign,
      radius: (isSword ? 42 * swordArcMult : isArrow ? 26 * arrowHomingStretch : 30) * (1 + u.heavy_caliber * 0.22),
      arcSpan: isSword ? 2.15 * swordArcMult : isArrow ? 1.15 : 1.45,
      color: isArrow && mods.homing ? '#dc8cff' : trailColor,
      coreColor: isSword ? '#fffdf5' : isArrow ? '#e8fff5' : '#f2fbff',
      style: isSword ? 'sword' : isArrow ? 'arrow' : 'arcane',
      timer: isSword ? 0.165 : 0.125,
      maxTimer: isSword ? 0.165 : 0.125
    });
    if (isSword && this.vfxRng.next() < 0.26) {
      this.decals.addDecal('slash', this.player.x + Math.cos(baseAngle) * 26, this.player.y + Math.sin(baseAngle) * 26, {
        radius: 28,
        angle: baseAngle,
        seed: this.vfxRng.next() * 1000
      });
    }
    // 挥砍刀尖飞溅 2 粒轻盈火星
    if (isSword && this.particles.length < 340) {
      for (let s = 0; s < 2; s++) {
        const sa = baseAngle + swingSign * (0.45 + s * 0.45);
        const spd = 110 + this.combatRng.next() * 80;
        this.particles.push({
          x: this.player.x + Math.cos(sa) * 32,
          y: this.player.y + Math.sin(sa) * 32,
          vx: Math.cos(sa + swingSign * 0.5) * spd,
          vy: Math.sin(sa + swingSign * 0.5) * spd,
          size: 2,
          color: s === 0 ? '#ffffff' : trailColor,
          life: 0.16,
          maxLife: 0.16,
          kind: 'spark',
          length: 9,
          drag: 9,
          additive: true
        });
      }
    }

    this.heroRecoil = 1;
    // V2.0 叠加触发逆鸣丧钟（每第 4 击）、窃火飞蛾（每第 3 击）、回声铜币（每第 8 击）与 Boss 房活体烛台
    this.v2RelicRuntime.setGildedIds(this.gildedRelicIds);
    this.v2RelicRuntime.onPlayerFire(
      u,
      this.player.x,
      this.player.y,
      baseAngle,
      damage,
      () => this.v2Rng.next(),
      this.getV2RelicCallbacks(),
      this.getCurrentRoom().type === 'boss'
    );
    this.heroAttackAnim = 1;
    this.heroSwingSign *= -1;
    this.heroMuzzleFlash = 0.085;
    this.heroMuzzleAngle = baseAngle;
    this.sound.playShoot(this.getHeroConfig().shotStyle);
  }

  private fireCatVolley(baseAngle: number): void {
    const catLv = this.player.upgrades.cat_bond;
    const u = this.player.upgrades;
    const overdriveLv = u.cat_overdrive;
    const dreamPack = this.hasSynergy('dream_pack');
    const count =
      1 + Math.floor(catLv / 2) + overdriveLv + (this.isCatResonanceActive() ? 1 : 0) + (dreamPack ? 1 : 0);
    const metaCatMult = 1 + (this.metaSave.talents.meta_cat ?? 0) * 0.2;
    // 平衡猫系输出占比：未选「橘猫暴走」时小猫作为强力副C并部分同步主角的诅咒代价
    const catDmgBase =
      (9 + catLv * 7.5 * this.v21RelicRuntime.getGildMult('cat_bond', this.gildedRelicIds)) *
      this.runSupplyBuffs.catDmgMult;
    const overdriveMult = 1 + overdriveLv * 0.4 * this.v21RelicRuntime.getGildMult('cat_overdrive', this.gildedRelicIds);
    const damage =
      catDmgBase *
      metaCatMult *
      overdriveMult *
      (overdriveLv > 0 ? 1 : Math.max(0.55, Math.min(1.85, this.getDamageMultiplier())));
    // V2.1 猫抓护符：有炸毛层数时直接倾泻全量追踪爪弹散射！
    if (
      this.v21RelicRuntime.consumeCatBristleVolley(
        u,
        this.gildedRelicIds,
        this.cat.x,
        this.cat.y,
        baseAngle,
        damage,
        this.getV21Callbacks()
      )
    ) {
      this.cat.pounceTimer = 0.25;
      return;
    }
    const speed = 440;
    const maxLife = 0.85 + catLv * 0.12;
    const spreadStep = 0.18;
    const startOffset = -((count - 1) * spreadStep) / 2;

    this.cat.pounceTimer = 0.18;

    for (let i = 0; i < count; i++) {
      if (this.projectiles.length >= 400) break;
      const angle = baseAngle + startOffset + i * spreadStep;
      this.projectiles.push({
        uid: this.uidCounter++,
        fromCat: true,
        spriteId: 'proj_cat_paw',
        x: this.cat.x + Math.cos(angle) * 10,
        y: this.cat.y + Math.sin(angle) * 10,
        vx: Math.cos(angle) * speed + this.player.vx * 0.15,
        vy: Math.sin(angle) * speed + this.player.vy * 0.15,
        radius: 8,
        damage,
        isCrit: this.combatRng.next() < (dreamPack ? 0.38 : 0.15),
        pierceLeft: 1,
        bounceLeft: u.ricochet > 0 ? 1 : 0,
        homingStrength: dreamPack ? Math.max(u.homing * 3.5, 4.2) : Math.max(u.homing * 3.5, catLv >= 1 ? 2.6 : 0),
        chainLevel: 0,
        emberLevel: 0,
        life: maxLife,
        maxLife,
        hitEnemyIds: new Set(),
        trailColor: '#ffe066',
        angle: Math.atan2(Math.sin(angle) * speed + this.player.vy * 0.15, Math.cos(angle) * speed + this.player.vx * 0.15),
        scale: 2.0
      });
    }
  }

  private updateCatCompanion(dt: number): void {
    const restOffsetX = -this.player.facing * 36;
    const restOffsetY = 16;
    const targetX = this.player.x + restOffsetX;
    const targetY = this.player.y + restOffsetY;

    const dx = targetX - this.cat.x;
    const dy = targetY - this.cat.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 4) {
      const followSpeed = Math.min(340, dist * 5.2);
      this.cat.vx = (dx / dist) * followSpeed;
      this.cat.vy = (dy / dist) * followSpeed;
      this.cat.x += this.cat.vx * dt;
      this.cat.y += this.cat.vy * dt;
      if (Math.abs(this.cat.vx) > 12) {
        this.cat.facing = this.cat.vx >= 0 ? 1 : -1;
      }
      this.cat.animTimer += dt * (dist > 28 ? 9 : 4);
    } else {
      this.cat.vx = 0;
      this.cat.vy = 0;
      this.cat.facing = this.player.facing;
      this.cat.animTimer += dt * 2.2;
    }

    if (this.cat.pounceTimer > 0) this.cat.pounceTimer = Math.max(0, this.cat.pounceTimer - dt);
    if (this.cat.speechTimer > 0) {
      this.cat.speechTimer = Math.max(0, this.cat.speechTimer - dt);
      if (this.cat.speechTimer === 0) this.cat.speechText = null;
    }

    const catFetchRadius = 85 + this.player.upgrades.cat_bond * 40;
    for (const item of this.pickups) {
      if (item.kind !== 'chest' && !item.magnetized) {
        const d = Math.hypot(item.x - this.cat.x, item.y - this.cat.y);
        if (d < catFetchRadius) {
          item.magnetized = true;
        }
      }
    }
  }

  private sayCat(text: string): void {
    this.cat.speechText = text;
    this.cat.speechTimer = 2.0;
  }

  // === 弹幕碰撞（含墙壁、掩体碰撞与反弹）===
  private updateProjectiles(dt: number): void {
    const room = this.getCurrentRoom();
    const halfW = room.width / 2;
    const halfH = room.height / 2;
    // 防御重入：击杀 Boss（如 Boss Rush 切波）会同步重建 projectiles/enemies 数组并切换房间
    const projList = this.projectiles;
    const enemyList = this.enemies;

    for (let i = projList.length - 1; i >= 0; i--) {
      if (this.projectiles !== projList || this.enemies !== enemyList || this.getCurrentRoom() !== room) return;
      const p = projList[i];
      if (!p) continue;

      if (p.homingStrength > 0 && this.enemies.length > 0) {
        let best: EnemyInstance | null = null;
        let bestDistSq = 280 * 280;
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.hitEnemyIds.has(e.uid)) continue;
          const dSq = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = e;
          }
        }
        if (best) {
          const speed = Math.hypot(p.vx, p.vy) || 1;
          const desiredAngle = Math.atan2(best.y - p.y, best.x - p.x);
          const curAngle = Math.atan2(p.vy, p.vx);
          let diff = desiredAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = p.homingStrength * dt;
          const nextAngle = curAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
          p.vx = Math.cos(nextAngle) * speed;
          p.vy = Math.sin(nextAngle) * speed;
          if (p.spriteId === 'proj_sword') p.angle = nextAngle + Math.PI / 2;
          else if (p.spriteId === 'proj_dagger' || p.spriteId === 'proj_cat_paw') p.angle = nextAngle;
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // V2.0 镜像弹幕廊斜镜反射（玩家弹 ×1.3 伤并染金光）
      {
        const pRef = {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          radius: p.radius,
          damage: p.damage,
          isEnemy: false,
          reflected: p.reflected
        };
        if (this.roomVariants.tryReflectProjectile(pRef)) {
          p.x = pRef.x;
          p.vx = pRef.vx;
          p.vy = pRef.vy;
          p.reflected = true;
          p.damage *= 1.3;
          p.trailColor = '#ffe066';
          if (p.spriteId === 'proj_sword') p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
          else if (p.spriteId === 'proj_dagger' || p.spriteId === 'proj_cat_paw') p.angle = Math.atan2(p.vy, p.vx);
          this.sound.playShieldReflect();
          this.spawnParticles(p.x, p.y, '#ffe066', 4, 80);
        }
      }

      // V2.0 回声铜币击碎：分裂 3 发（金钟弹雨协同 5 发）追踪金弹
      if (
        !p.fromCat &&
        this.v2RelicRuntime.tryHitEchoCoin(
          p.x,
          p.y,
          p.damage,
          this.enemies,
          this.getV2RelicCallbacks(),
          this.hasSynergy('golden_bell_rain'),
          this.v21RelicRuntime.getGildMult('echo_coin', this.gildedRelicIds)
        )
      ) {
        const pIdx = projList.indexOf(p);
        if (pIdx >= 0) projList.splice(pIdx, 1);
        continue;
      }

      // 协同「燃烧火线」：贯通的火弹飞过之处留下灼烧地面（只伤魔物）
      if (
        !p.fromCat &&
        p.emberLevel > 0 &&
        this.hasSynergy('fire_line') &&
        this.phase === 'playing' &&
        this.combatRng.next() < dt * 16
      ) {
        this.spawnHazard('ember_trail', p.x, p.y, 16, p.damage * 0.25, 1.8, true);
      }

      // V5.0 击中禁封星碑：激进打碎引发「逆星暴走」召唤高赏金裂隙精英
      const ob = this.eldritchSystem.obelisk;
      if (ob && ob.state === 'active' && Math.hypot(p.x - ob.x, p.y - (ob.y - 14)) <= 26 + p.radius * 0.6) {
        const res = this.eldritchSystem.damageObelisk(p.damage);
        if (res !== 'ignored') {
          this.sound.playHit();
          this.spawnParticles(p.x, p.y, '#cf8aff', 5, 95);
          if (res === 'shattered') {
            this.handleObeliskShattered(ob.x, ob.y);
          }
          if (p.pierceLeft <= 1) {
            this.projectiles.splice(i, 1);
            continue;
          }
          p.pierceLeft -= 1;
        }
      }

      // V1.6 第 10 层双极锚球受击判定
      if (this.valgothArena.active && this.valgothArena.bipolarPair) {
        const valgothBoss = this.enemies.find((en) => en.configId === 'boss_valgoth' && en.hp > 0) ?? null;
        const orbHit = damageValgothBipolarOrbs(
          this.valgothArena,
          p.x,
          p.y,
          p.radius,
          p.damage,
          valgothBoss,
          this.getValgothArenaHooks()
        );
        if (orbHit) {
          this.sound.playHit();
          this.spawnParticles(p.x, p.y, '#a7f3ff', 5, 110);
          if (p.pierceLeft <= 1) {
            this.projectiles.splice(i, 1);
            continue;
          }
          p.pierceLeft -= 1;
        }
      }

      // V4.4 房间解题机制可交互物件（护主骨碑 / 熄灯铜盆）
      if (this.roomMechanics.activeMechanic) {
        if (this.roomMechanics.hitObjectAt(p.x, p.y, p.radius, p.damage, this.enemies, this.getRoomMechanicCallbacks())) {
          if (p.pierceLeft <= 1) {
            this.projectiles.splice(i, 1);
            continue;
          }
          p.pierceLeft -= 1;
        }
      }

      // V3.0 Boss 剧场可破坏地标（S3 魂瓮 / S6 纺锤）受击判定
      if (this.bossArenas.activeBossId) {
        const curBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
        if (this.bossArenas.hitLandmarkAt(p.x, p.y, p.radius, p.damage, curBoss, this.getBossArenaCallbacks())) {
          this.sound.playHit();
          if (p.pierceLeft <= 1) {
            this.projectiles.splice(i, 1);
            continue;
          }
          p.pierceLeft -= 1;
        }
      }

      // 检测撞墙或撞障碍物（含可破坏木箱受击与破碎掉落 + V3.0 非矩形墙体挡弹）
      let hitWallAxis: 'x' | 'y' | null = null;
      let hitCrate: ObstacleBox | null = null;
      if (p.x < -halfW + 4 || p.x > halfW - 4) hitWallAxis = 'x';
      else if (p.y < -halfH + 4 || p.y > halfH - 4) hitWallAxis = 'y';
      else if (pointHitsArchProjectileWall(p.x, p.y, p.radius * 0.45, room.archetype, room.width, room.height, false)) {
        hitWallAxis = Math.abs(p.vx) > Math.abs(p.vy) ? 'x' : 'y';
      } else {
        for (const box of room.obstacles) {
          const pad = p.radius * 0.45;
          if (
            p.x >= box.x - box.w / 2 - pad &&
            p.x <= box.x + box.w / 2 + pad &&
            p.y >= box.y - box.h / 2 - pad &&
            p.y <= box.y + box.h / 2 + pad
          ) {
            const wasOutX = prevX < box.x - box.w / 2 - pad || prevX > box.x + box.w / 2 + pad;
            hitWallAxis = wasOutX ? 'x' : 'y';
            if (box.kind === 'crate') {
              hitCrate = box;
            }
            break;
          }
        }
      }

      if (hitCrate && hitCrate.hp !== undefined) {
        hitCrate.hp -= p.damage;
        hitCrate.hitFlashTimer = 0.09;
        this.sound.playHit();
        this.spawnParticles(p.x, p.y, '#e39a24', 5, 95);

        if (hitCrate.hp <= 0) {
          const cIdx = room.obstacles.indexOf(hitCrate);
          if (cIdx !== -1) {
            room.obstacles.splice(cIdx, 1);
          }
          this.sound.playCrateBreak();
          this.feedback('small', hitCrate.x, hitCrate.y, '#c49658');
          this.spawnParticles(hitCrate.x, hitCrate.y, '#8a5036', 12, 130);
          const crateRng = this.forkRng(
            `loot:crate:${this.stage.stageNumber}:${room.key}:${++this.rngCounters.crate}`
          );
          const lootRoll = crateRng.next();
          // V1.3 木箱战利品：烤肉 7%(20HP) / 磁石 8% / 钥匙 10% / 余烬 16% / 经验 59%
          if (lootRoll < 0.07) {
            this.spawnPickup('meat', hitCrate.x, hitCrate.y, 20);
          } else if (lootRoll < 0.15) {
            this.spawnPickup('magnet_orb', hitCrate.x, hitCrate.y, 1);
          } else if (lootRoll < 0.25) {
            this.spawnPickup('key', hitCrate.x, hitCrate.y, 1);
          } else if (lootRoll < 0.41) {
            this.spawnPickup('gold', hitCrate.x, hitCrate.y, 2 + Math.min(3, Math.ceil(this.stage.stageNumber / 3)));
          } else {
            this.spawnPickup(crateRng.next() < 0.35 ? 'xp_medium' : 'xp_small', hitCrate.x, hitCrate.y, 12);
          }
        }

        if (p.pierceLeft > 1) {
          p.pierceLeft -= 1;
          continue;
        }
      }

      if (hitWallAxis) {
        const useShardBounce = p.bounceLeft <= 0 && (p.shardBounceLeft ?? 0) > 0;
        if (p.bounceLeft > 0 || useShardBounce) {
          if (p.bounceLeft > 0) p.bounceLeft -= 1;
          else p.shardBounceLeft = (p.shardBounceLeft ?? 1) - 1;
          if (useShardBounce) {
            p.damage *= this.gildedRelicIds.has('mirror_shard') ? 1.35 : 1.25;
            p.trailColor = '#7bf5ff';
          }
          p.x = prevX;
          p.y = prevY;
          if (hitWallAxis === 'x') p.vx = -p.vx;
          else p.vy = -p.vy;
          if (p.spriteId === 'proj_sword') p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
          else if (p.spriteId === 'proj_dagger' || p.spriteId === 'proj_cat_paw') p.angle = Math.atan2(p.vy, p.vx);
          this.spawnParticles(p.x, p.y, p.trailColor, 3, 60);
          continue;
        } else {
          this.spawnParticles(p.x, p.y, p.trailColor, 5, 80);
          if (p.emberLevel > 0) {
            this.triggerEmberExplosion(p.x, p.y, p.damage * 0.5, p.emberLevel);
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life <= 0) {
        if (p.isBoomerang && !p.returning) {
          p.returning = true;
          p.life = p.maxLife * 1.15;
          p.hitEnemyIds.clear();
          p.pierceLeft = Math.max(2, p.pierceLeft + 1);
          // 协同「流星回旋锤」：回程的巨弹体积变大，命中造成 1.6 倍伤害
          if (this.hasSynergy('meteor_hammer')) {
            p.radius *= 1.5;
            p.scale *= 1.3;
          }
          continue;
        }
        this.spawnParticles(p.x, p.y, p.trailColor, 5, 85);
        if (p.emberLevel > 0) {
          this.triggerEmberExplosion(p.x, p.y, p.damage * 0.55, p.emberLevel);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.isBoomerang && p.returning) {
        const bdx = this.player.x - p.x;
        const bdy = this.player.y - p.y;
        const bdist = Math.hypot(bdx, bdy);
        if (bdist < 22) {
          this.projectiles.splice(i, 1);
          continue;
        }
        const retSpeed = Math.max(380, Math.hypot(p.vx, p.vy) * 1.04);
        p.vx = (bdx / bdist) * retSpeed;
        p.vy = (bdy / bdist) * retSpeed;
        p.angle += 0.38;
      }

      let removed = false;
      // V4.6 拖线布雷蛛反制：己方子弹可远程点爆 silk_mine 丝雷，对周围敌人造成高额爆破伤害且零自伤
      for (let hi = this.hazards.length - 1; hi >= 0; hi--) {
        const mh = this.hazards[hi];
        if (!mh || mh.kind !== 'silk_mine') continue;
        const mdx = mh.x - p.x;
        const mdy = mh.y - p.y;
        const mr = mh.radius + p.radius + 4;
        if (mdx * mdx + mdy * mdy <= mr * mr) {
          this.hazards.splice(hi, 1);
          const blastRadius = 88;
          const blastDmg = Math.max(24, Math.round(p.damage * 2.1 + this.stage.stageNumber * 6));
          this.novas.push({ x: mh.x, y: mh.y, maxRadius: blastRadius, timer: 0.28, maxTimer: 0.28, color: '#E0863B' });
          this.spawnParticles(mh.x, mh.y, '#E0863B', 14, 175);
          this.spawnParticles(mh.x, mh.y, '#9E2B33', 8, 130);
          this.spawnFloatingText(mh.x, mh.y - 18, '💥 丝雷引爆!', '#E0863B', 1.05);
          this.sound.playNova();
          for (const target of [...this.enemies]) {
            if (target.hp <= 0) continue;
            if (Math.hypot(target.x - mh.x, target.y - mh.y) <= blastRadius + target.radius) {
              this.damageEnemy(target, blastDmg, mh.x, mh.y, 140, true, true, false, 'weapon');
              if (this.projectiles !== projList || this.enemies !== enemyList || this.getCurrentRoom() !== room) return;
            }
          }
          if (p.pierceLeft > 0) {
            p.pierceLeft -= 1;
          } else {
            removed = true;
            this.projectiles.splice(i, 1);
          }
          break;
        }
      }
      if (removed) continue;
      const enemyLen = this.enemies.length;
      for (let ei = 0; ei < enemyLen; ei++) {
        const enemy = this.enemies[ei];
        if (!enemy || enemy.hp <= 0 || p.hitEnemyIds.has(enemy.uid)) continue;

        const hitDx = enemy.x - p.x;
        const hitDy = enemy.y - p.y;
        const hitR = enemy.radius + p.radius;
        if (hitDx * hitDx + hitDy * hitDy <= hitR * hitR) {
          p.hitEnemyIds.add(enemy.uid);
          // 流星回旋锤：回程伤害 ×1.6
          const meteorMult = p.returning && this.hasSynergy('meteor_hammer') ? 1.6 : 1;
          // V1.4 回响钟铛首击必暴 + 烬火瓶对灼烧目标额外 +10% 暴击判定
          let hitIsCrit = p.isCrit;
          if (!p.fromCat && this.echoBellFirstCritReady) {
            this.echoBellFirstCritReady = false;
            hitIsCrit = true;
          } else if (!hitIsCrit && (this.player.upgrades.pyre_flask ?? 0) > 0 && (enemy.burnTimer ?? 0) > 0 && this.combatRng.next() < 0.1) {
            hitIsCrit = true;
          }
          // V1.3 观测之誓 III 阶：每件已激活禁械提供 +10% 暴击伤害
          const obsCritDmgBonus =
            this.activeVowId === 'observatory' && this.vowTier >= 3
              ? TECH_ITEM_IDS.reduce((acc, tid) => acc + ((this.player.upgrades[tid] ?? 0) > 0 ? 1 : 0), 0) * 0.1
              : 0;
          const critScale = 1.65 + (this.player.upgrades.crimson_edge ?? 0) * 0.35 + obsCritDmgBonus;
          const distMult = this.v21RelicRuntime.getDistanceDamageMult(
            this.player.upgrades,
            this.gildedRelicIds,
            this.player.x,
            this.player.y,
            enemy.x,
            enemy.y
          );
          if (hitIsCrit && (this.player.upgrades.range_crit ?? 0) > 0) {
            p.pierceLeft += 1;
          }
          const finalDmg =
            (hitIsCrit ? p.damage * critScale * (p.isGreedyAutoCrit ? this.v21RelicRuntime.getGreedyPawCritBonus(this.gildedRelicIds) : 1) : p.damage) *
            meteorMult *
            distMult;
          this.v21RelicRuntime.onPlayerHitEnemy(
            this.player.upgrades,
            this.gildedRelicIds,
            () => this.v2Rng.next(),
            this.getV21Callbacks()
          );
          const kbForce = (p.fromCat ? 70 : 125) * (1 + this.player.upgrades.heavy_caliber * 0.75);
          const bypassShield = p.pierceLeft > 0 || (this.player.upgrades.piercing ?? 0) > 0;
          const knightBossMult =
            !p.fromCat &&
            this.player.heroId === 'knight' &&
            this.getHeroWeaponLevel('knight') >= 4 &&
            (enemy.isBoss || enemy.isElite)
              ? 1.1
              : 1;
          this.damageEnemy(enemy, finalDmg * knightBossMult, p.x, p.y, kbForce, hitIsCrit, bypassShield, false, p.fromCat ? 'cat' : 'weapon');
          if (this.projectiles !== projList || this.enemies !== enemyList || this.getCurrentRoom() !== room) return;
          this.spawnParticles(p.x, p.y, p.trailColor, 4, 90);
          // V1.4 重做遗物：星光棱镜暴击标记 3s 星痕；烬火瓶附加 3s 灼烧
          if (hitIsCrit && (this.player.upgrades.starlight_lens ?? 0) > 0) {
            enemy.starMarkTimer = 3.0;
          }
          const pyreLv = this.player.upgrades.pyre_flask ?? 0;
          if (pyreLv > 0 && enemy.hp > 0) {
            enemy.burnTimer = 3.0;
            enemy.burnDps = Math.max(6, Math.round(p.damage * 0.28 * pyreLv));
          }
          // V2.0 余烬收割镰：自带轻灼烧，不覆盖更强的柴薪油瓶灼烧
          const scytheLv = this.player.upgrades.ember_scythe ?? 0;
          if (scytheLv > 0 && enemy.hp > 0) {
            enemy.burnTimer = Math.max(enemy.burnTimer ?? 0, 2.0);
            enemy.burnDps = Math.max(enemy.burnDps ?? 0, Math.max(5, Math.round(p.damage * 0.16 * scytheLv)));
          }
          // V1.3 烬火之誓：主武器暴击叠加余温
          if (hitIsCrit && !p.fromCat && this.activeVowId === 'ember') {
            this.addEmberHeat(1, enemy.x, enemy.y);
          }

          // R9/R11.5 三英雄专属被动触发（仅主武器弹幕，排除猫弹与索菲亚被动派生弹防递归）
          if (!p.fromCat && !p.isMagePassive) {
            if (this.player.heroId === 'ranger') {
              this.rangerStreakTimer = 2.4;
              const streakNeed = this.getHeroWeaponLevel('ranger') >= 4 ? 3 : 4;
              if (this.rangerGaleTimer > 0) {
                this.rangerGaleTimer = Math.min(3.0, this.rangerGaleTimer + 0.6);
              } else {
                this.rangerHitStreak += 1;
                if (this.rangerHitStreak >= streakNeed) {
                  this.rangerHitStreak = 0;
                  this.rangerGaleTimer = 3.0;
                  this.spawnFloatingText(this.player.x, this.player.y - 36, '疾风!', '#5cffb8', 1.05);
                  if (!this.settings.reduceFlash) {
                    this.spawnParticles(this.player.x, this.player.y, '#5cffb8', 8, 120);
                  }
                }
              }
            } else if (this.player.heroId === 'mage' && enemy.hp > 0) {
              const nextMark = (enemy.mageMarkCount ?? 0) + 1;
              if (nextMark >= 3) {
                enemy.mageMarkCount = 0;
                const heroCfg = this.getHeroConfig();
                const mageLv4 = this.getHeroWeaponLevel('mage') >= 4;
                const passiveMult = mageLv4 ? 0.38 : 0.45;
                const passiveDmg = Math.max(6, Math.round(heroCfg.baseDamage * this.getDamageMultiplier() * passiveMult));
                const sideSigns = mageLv4 ? [-1, 1] : [this.uidCounter % 2 === 0 ? 1 : -1];
                const toEnemy = Math.atan2(enemy.y - this.player.y, enemy.x - this.player.x);
                for (const sideSign of sideSigns) {
                  if (this.projectiles.length >= 395) break;
                  const spawnX = this.player.x + Math.cos(toEnemy + sideSign * 1.1) * 18;
                  const spawnY = this.player.y + Math.sin(toEnemy + sideSign * 1.1) * 18;
                  const launchAng = Math.atan2(enemy.y - spawnY, enemy.x - spawnX);
                  this.projectiles.push({
                    uid: this.uidCounter++,
                    fromCat: false,
                    isMagePassive: true,
                    spriteId: 'proj_tear',
                    x: spawnX,
                    y: spawnY,
                    vx: Math.cos(launchAng) * 410,
                    vy: Math.sin(launchAng) * 410,
                    radius: 6,
                    damage: passiveDmg,
                    isCrit: false,
                    pierceLeft: 1,
                    bounceLeft: 0,
                    homingStrength: 5.2,
                    chainLevel: 0,
                    emberLevel: 0,
                    life: 1.1,
                    maxLife: 1.1,
                    hitEnemyIds: new Set(),
                    trailColor: '#dc8cff',
                    angle: launchAng,
                    scale: 1.45,
                    mods: { homing: true }
                  });
                  if (!this.settings.reduceFlash) {
                    this.spawnParticles(spawnX, spawnY, '#f0c8ff', 4, 80);
                  }
                }
              } else {
                enemy.mageMarkCount = nextMark;
              }
            }
          }

          const voltMult = 1 + (this.player.upgrades.volt_capacitor ?? 0) * 0.22;
          // V1.4 引雷针 & 荒雷之誓 I 阶感电叠层（满 4 层触发苍白落雷柱）
          const rodLv = this.player.upgrades.lightning_rod ?? 0;
          const stormLeapActive = !p.fromCat && this.activeVowId === 'storm' && this.stormLeapTimer > 0;
          if (!p.fromCat && (rodLv > 0 || stormLeapActive)) {
            const stacksToAdd = (rodLv > 0 ? 1 : 0) + (stormLeapActive ? 1 : 0);
            this.applyShockStack(enemy, stacksToAdd, p.damage);
          }
          // V1.4/V1.5 双极雷核：暴击或技能雷跃命中时拉起 2.6s 持续双极电弧（委托 combatEffects.ts）
          const bipolarLv = this.player.upgrades.bipolar_arc ?? 0;
          if (bipolarLv > 0 && !p.fromCat && (hitIsCrit || stormLeapActive) && enemy.hp > 0) {
            const dps = Math.max(
              12,
              Math.round(this.getHeroConfig().baseDamage * this.getDamageMultiplier() * 0.45 * (1 + 0.2 * (bipolarLv - 1)) * voltMult)
            );
            const arcTarget = upsertEnemyBipolarArc(
              this.bipolarArcs,
              enemy,
              this.enemies,
              dps,
              this.hasSynergy('storm_prism_cage')
            );
            if (arcTarget) {
              this.applyShockStack(arcTarget, 1, p.damage);
            }
          }
          // V1.3 荒雷之誓「雷跃」期间主武器命中必触发 1 次链雷弹跳，II 阶同时返还 35% 技能冷却
          if (stormLeapActive) {
            this.triggerChainLightning(enemy.x, enemy.y, p.damage * 0.48 * voltMult, enemy.uid);
            this.tryStormCdRefund();
          } else if (p.chainLevel > 0) {
            let chance = p.chainLevel === 1 ? 0.28 : p.chainLevel === 2 ? 0.52 : 0.75;
            // 协同「折跃雷弧」：弹幕曾发生折射弹跳后，触发落雷概率翻倍（最高 95%）
            if (this.hasSynergy('thunder_bounce') && p.hitEnemyIds.size > 1) {
              chance = Math.min(0.95, chance * 2);
            }
            if (this.combatRng.next() < chance) {
              this.triggerChainLightning(enemy.x, enemy.y, p.damage * (0.36 + p.chainLevel * 0.12) * voltMult, enemy.uid);
            }
          } else if (p.isCrit && this.hasSynergy('eye_of_storm') && this.combatRng.next() < 0.35) {
            this.triggerChainLightning(enemy.x, enemy.y, p.damage * 0.45 * voltMult, enemy.uid);
          }
          if (this.projectiles !== projList || this.enemies !== enemyList || this.getCurrentRoom() !== room) return;

          // 协同「幻梦追猎」：暴击命中时向附近另一名敌人溅射 1 道星屑追击弹
          if (p.isCrit && !p.fromCat && this.hasSynergy('phantom_eye') && this.projectiles.length < 380) {
            const sub = this.findBounceTarget(enemy.x, enemy.y, new Set([enemy.uid]));
            if (sub) {
              const ang = Math.atan2(sub.y - enemy.y, sub.x - enemy.x);
              this.projectiles.push({
                uid: this.uidCounter++,
                fromCat: true,
                spriteId: 'proj_tear_homing',
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 460,
                vy: Math.sin(ang) * 460,
                radius: 6,
                damage: Math.max(8, Math.round(p.damage * 0.55)),
                isCrit: false,
                pierceLeft: 1,
                bounceLeft: 0,
                homingStrength: 5.0,
                chainLevel: 0,
                emberLevel: 0,
                life: 0.7,
                maxLife: 0.7,
                hitEnemyIds: new Set([enemy.uid]),
                trailColor: '#8fe6e8',
                angle: ang,
                scale: 1.5
              });
            }
          }

          if (p.emberLevel > 0) {
            this.triggerEmberExplosion(p.x, p.y, p.damage * (0.38 + p.emberLevel * 0.14), p.emberLevel);
            if (this.projectiles !== projList || this.enemies !== enemyList || this.getCurrentRoom() !== room) return;
          }

          p.pierceLeft -= 1;
          if (p.pierceLeft <= 0 && !p.returning) {
            if (p.bounceLeft > 0) {
              p.bounceLeft -= 1;
              p.pierceLeft = 1;
              const nextTarget = this.findBounceTarget(p.x, p.y, p.hitEnemyIds);
              if (nextTarget) {
                const spd = Math.hypot(p.vx, p.vy) || 400;
                const ang = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
                p.vx = Math.cos(ang) * spd;
                p.vy = Math.sin(ang) * spd;
                p.angle =
                  p.spriteId === 'proj_sword'
                    ? ang + Math.PI / 2
                    : p.spriteId === 'proj_dagger' || p.spriteId === 'proj_cat_paw'
                    ? ang
                    : 0;
                continue;
              }
            }

            const curIdx = projList.indexOf(p);
            if (curIdx >= 0) projList.splice(curIdx, 1);
            removed = true;
            break;
          }
        }
      }

      if (removed) continue;
    }
  }

  private findBounceTarget(x: number, y: number, excludeIds: Set<number>): EnemyInstance | null {
    let best: EnemyInstance | null = null;
    let bestDistSq = 260 * 260;
    for (const e of this.enemies) {
      if (e.hp <= 0 || excludeIds.has(e.uid)) continue;
      const dSq = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = e;
      }
    }
    return best;
  }

  private triggerChainLightning(
    tx: number,
    ty: number,
    damage: number,
    primaryEnemyId: number,
    depth = 0
  ): void {
    const segments: Array<{ x: number; y: number }> = [];
    const topY = ty - 160;
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      segments.push({
        x: tx + (s === 5 ? 0 : (this.vfxRng.next() - 0.5) * 24),
        y: topY + (ty - topY) * t
      });
    }

    const boltRadius = depth > 0 ? 54 : 62;
    if (this.lightnings.length > 35) this.lightnings.shift();
    this.lightnings.push({
      x: tx,
      y: ty,
      radius: boltRadius,
      timer: 0.2,
      maxTimer: 0.2,
      segments
    });
    if (depth === 0) {
      this.decals.addDecal('lightning', tx, ty, { radius: 32, seed: this.vfxRng.next() * 1000 });
    }

    const struck: EnemyInstance[] = [];
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.uid === primaryEnemyId) continue;
      if (Math.hypot(e.x - tx, e.y - ty) <= boltRadius + 16 + e.radius) {
        this.damageEnemy(e, damage, tx, ty, 60, false, false, false, 'storm');
        struck.push(e);
      }
    }

    // 协同「雷网」：首次落雷劈中的魔物会再向外跳一次，命中更远的魔物
    if (depth === 0 && this.hasSynergy('storm_net')) {
      for (const e of struck) {
        if (e.hp <= 0) continue;
        this.triggerChainLightning(e.x, e.y, damage * 0.5, e.uid, depth + 1);
      }
    }
    this.sound.playLightning();
  }

  private triggerEmberExplosion(x: number, y: number, damage: number, level: number): void {
    const radius = 46 + level * 18;
    if (this.novas.length > 45) this.novas.shift();
    this.novas.push({
      x,
      y,
      maxRadius: radius,
      timer: 0.24,
      maxTimer: 0.24,
      color: '#ff9e2c'
    });
    this.decals.addDecal('scorch', x, y, { radius: Math.min(48, radius * 0.65), seed: this.vfxRng.next() * 1000 });
    this.spawnParticles(x, y, '#ff9e2c', 7, 130);

    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, damage, x, y, 130, false, false, false, 'fire');
      }
    }
    this.sound.playExplosion();
  }

  // === 敌方弹幕 / 地面预警 / 毒潭 / 星穹护刃 ===
  private spawnEnemyProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    style: EnemyProjectile['style'],
    radius = 6.5,
    maxLife = 2.6
  ): void {
    if (this.enemyProjectiles.length >= 160) return;
    const tideProjMult = this.isTideStage() && this.tidePhase === 'high' ? 1.18 : 1;
    // V1.3 心智动摇 (35~69%) 敌弹 +10%，群星归位 Tier 3 (75%+) 敌弹 +20%，星蚀 I 阶+ 敌弹 +10%
    const sanTier = this.getSanityTier();
    const sanProjMult = sanTier === 'uneasy' ? 1.1 : 1;
    const alignProjMult = this.eldritchSystem.alignment >= 75 ? 1.2 : 1;
    const ascProjMult = this.ascensionLevel >= 1 ? 1.1 : 1;
    const effSpeed = speed * tideProjMult * sanProjMult * alignProjMult * ascProjMult;
    this.enemyProjectiles.push({
      uid: this.uidCounter++,
      x,
      y,
      vx: Math.cos(angle) * effSpeed,
      vy: Math.sin(angle) * effSpeed,
      radius,
      damage: Math.round(damage),
      life: maxLife,
      maxLife,
      style,
      angle
    });
  }

  private spawnHazard(
    kind: TelegraphHazard['kind'],
    x: number,
    y: number,
    radius: number,
    damage: number,
    duration: number,
    friendly = false
  ): void {
    if (this.hazards.length >= 40) this.hazards.shift();
    this.hazards.push({
      uid: this.uidCounter++,
      kind,
      x,
      y,
      radius,
      damage: Math.round(damage),
      timer: duration,
      maxTimer: duration,
      triggered: false,
      tickCooldown: 0.2,
      friendly
    });
  }

  private updateEnemyProjectiles(dt: number): void {
    const room = this.getCurrentRoom();
    const halfW = room.width / 2;
    const halfH = room.height / 2;

    // 遍历快照：命中玩家时「逆境血爆」等效果会重建 enemyProjectiles，
    // 若按旧数组下标继续遍历会取到 undefined 并让游戏循环中断
    const snapshot = [...this.enemyProjectiles];
    const removeProjectile = (ep: EnemyProjectile): void => {
      const idx = this.enemyProjectiles.indexOf(ep);
      if (idx >= 0) this.enemyProjectiles.splice(idx, 1);
    };

    for (const ep of snapshot) {
      if (!this.enemyProjectiles.includes(ep)) continue;
      // V2.0 磁铁怀表：移动脉冲或危急停步均会减速圈内敌弹（Lv1=40% / Lv2=45% / Lv3=50%）
      const magnetLv = this.player.upgrades.magnet_watch ?? 0;
      const epStep =
        magnetLv > 0 &&
        this.v2RelicRuntime.isSlowFieldActive(magnetLv) &&
        Math.hypot(ep.x - this.player.x, ep.y - this.player.y) <= this.v2RelicRuntime.getSlowFieldRadius(magnetLv)
          ? dt * this.v2RelicRuntime.getSlowFactor(magnetLv)
          : dt;
      ep.x += ep.vx * epStep;
      ep.y += ep.vy * epStep;
      ep.life -= dt;
      if (ep.style === 'scythe') ep.angle += epStep * 11;
      // V2.0 镜像弹幕廊斜镜反射敌弹
      {
        const epRef = {
          x: ep.x,
          y: ep.y,
          vx: ep.vx,
          vy: ep.vy,
          radius: ep.radius,
          damage: ep.damage,
          isEnemy: true,
          reflected: ep.reflected
        };
        if (this.roomVariants.tryReflectProjectile(epRef)) {
          ep.x = epRef.x;
          ep.vx = epRef.vx;
          ep.vy = epRef.vy;
          ep.reflected = true;
          ep.angle = Math.atan2(ep.vy, ep.vx);
          this.sound.playShieldReflect();
        }
      }

      if (ep.life <= 0 || ep.x < -halfW + 6 || ep.x > halfW - 6 || ep.y < -halfH + 6 || ep.y > halfH - 6) {
        if (ep.style === 'silk') this.spawnSilkZone(ep.x, ep.y);
        this.spawnParticles(ep.x, ep.y, ep.style === 'frost' || ep.style === 'acoustic' ? '#7bf5ff' : ep.style === 'silk' ? '#f4b942' : '#ff4769', 3, 55);
        removeProjectile(ep);
        continue;
      }

      // 房间石柱与木箱 + V3.0 非矩形实心墙/矮石护栏可作为战术掩体挡掉敌方弹幕！
      let blocked = pointHitsArchProjectileWall(ep.x, ep.y, ep.radius * 0.4, room.archetype, room.width, room.height, true);
      if (!blocked) {
        for (const box of room.obstacles) {
          if (
            ep.x >= box.x - box.w / 2 - ep.radius * 0.4 &&
            ep.x <= box.x + box.w / 2 + ep.radius * 0.4 &&
            ep.y >= box.y - box.h / 2 - ep.radius * 0.4 &&
            ep.y <= box.y + box.h / 2 + ep.radius * 0.4
          ) {
            blocked = true;
            this.spawnParticles(ep.x, ep.y, ep.style === 'silk' ? '#f4b942' : '#aab8d4', 4, 70);
            break;
          }
        }
      }
      if (blocked) {
        if (ep.style === 'silk') this.spawnSilkZone(ep.x, ep.y);
        removeProjectile(ep);
        continue;
      }

      // 命中玩家判定
      if (Math.hypot(ep.x - this.player.x, ep.y - this.player.y) < ep.radius + this.player.radius - 2) {
        if (ep.style === 'silk') this.spawnSilkZone(ep.x, ep.y);
        if (this.player.invulnTimer <= 0) {
          this.damagePlayer(ep.damage, ep.x, ep.y);
        }
        this.spawnParticles(ep.x, ep.y, ep.style === 'silk' ? '#f4b942' : '#ff4769', 6, 95);
        removeProjectile(ep);
      }
    }
  }

  private updateHazards(dt: number): void {
    this.playerInPoison = false;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;

      if (h.kind === 'ember_trail') {
        // 友方燃烧火线：周期性灼烧站在上面的魔物，不伤玩家
        h.tickCooldown = (h.tickCooldown ?? 0) - dt;
        if (h.tickCooldown <= 0) {
          h.tickCooldown = 0.45;
          for (const e of [...this.enemies]) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - h.x, e.y - h.y) <= h.radius + e.radius * 0.5) {
              this.damageEnemy(e, h.damage, h.x, h.y, 20);
            }
          }
        }
        if (h.timer <= 0) {
          this.hazards.splice(i, 1);
        }
        continue;
      }

      if (h.kind === 'poison_pool' || h.kind === 'wax_pool') {
        const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (d < h.radius + this.player.radius * 0.5) {
          this.playerInPoison = true;
          h.tickCooldown = (h.tickCooldown ?? 0) - dt;
          if (h.tickCooldown <= 0 && this.player.invulnTimer <= 0) {
            h.tickCooldown = 0.7;
            this.damagePlayer(h.damage);
          }
        }
        if (h.timer <= 0) {
          this.hazards.splice(i, 1);
        }
      } else if (h.kind === 'boss_rail_line') {
        if (h.timer <= 0 && !h.triggered) {
          h.triggered = true;
          const x2 = h.x2 ?? h.x + 300;
          const y2 = h.y2 ?? h.y;
          const ldx = x2 - h.x;
          const ldy = y2 - h.y;
          const lenSq = Math.max(1, ldx * ldx + ldy * ldy);
          const t = Math.max(0, Math.min(1, ((this.player.x - h.x) * ldx + (this.player.y - h.y) * ldy) / lenSq));
          const px = h.x + ldx * t;
          const py = h.y + ldy * t;
          if (Math.hypot(this.player.x - px, this.player.y - py) < h.radius + this.player.radius * 0.45 && this.player.invulnTimer <= 0) {
            this.damagePlayer(h.damage, px, py);
          }
          // V1.6 贯通雷戟在真正劈落瞬间判定是否擦过 idle 避雷柱触发逆流雷戟（杜绝预警同帧抢跑）
          if (this.valgothArena.active) {
            const vBoss = this.enemies.find((en) => en.configId === 'boss_valgoth' && en.hp > 0) ?? null;
            tryTriggerPylonByBossLine(this.valgothArena, h.x, h.y, x2, y2, vBoss, this.getValgothArenaHooks());
          }
          this.addShake(0.16, 4.5);
          this.sound.playLightning();
          this.hazards.splice(i, 1);
        }
      } else if (h.kind === 'valgoth_backlash') {
        if (h.timer <= 0 && !h.triggered) {
          h.triggered = true;
          // V1.6 避雷柱劫雷：站立在空闲古铜避雷柱旁可吸收盲主反噬副雷，免除扣血/扣San并向瓦尔戈斯反打 5.2% 真实雷伤
          const valgothBoss = this.valgothArena.active
            ? this.enemies.find((en) => en.configId === 'boss_valgoth' && en.hp > 0) ?? null
            : null;
          const interceptedByPylon = this.valgothArena.active
            ? interceptValgothBacklash(this.valgothArena, this.player.x, this.player.y, valgothBoss, this.getValgothArenaHooks())
            : false;
          if (!interceptedByPylon) {
            const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
            if (d < h.radius + this.player.radius * 0.45) {
              // V1.4 荒雷 III 阶高压雷弧路径可将盲主反噬雷转化为 4s +15% 全伤增益
              if (this.activeVowId === 'storm' && this.vowTier >= 3 && this.stormTrailTimer > 0) {
                this.valgothBacklashBuffTimer = 4.0;
                this.spawnFloatingText(this.player.x, this.player.y - 44, '⚡ 汲取余雷 +15%伤害!', '#d8f6ff', 1.15);
              } else if (this.player.invulnTimer <= 0) {
                this.damagePlayer(h.damage, h.x, h.y);
                if (!this.hasSynergy('eclipse_thunder')) {
                  this.shiftSanity(-4);
                }
              }
            }
          }
          this.novas.push({ x: h.x, y: h.y, maxRadius: h.radius, timer: 0.25, maxTimer: 0.25, color: '#d8f6ff' });
          this.decals.addDecal('lightning', h.x, h.y, { radius: Math.min(46, h.radius * 0.65), seed: this.vfxRng.next() * 1000 });
          this.spawnParticles(h.x, h.y, '#c9f2ff', 12, 160);
          this.sound.playLightning();
          this.hazards.splice(i, 1);
        }
      } else if (h.kind === 'silk_mine') {
        const armed = h.maxTimer - h.timer >= 0.45;
        const distPlayer = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if ((armed && distPlayer < h.radius + this.player.radius * 0.55) || h.timer <= 0) {
          if (distPlayer < h.radius + 16 && this.player.invulnTimer <= 0) {
            this.damagePlayer(h.damage, h.x, h.y);
          }
          this.novas.push({ x: h.x, y: h.y, maxRadius: h.radius + 18, timer: 0.24, maxTimer: 0.24, color: '#9E2B33' });
          this.spawnParticles(h.x, h.y, '#9E2B33', 10, 145);
          this.sound.playNova();
          this.hazards.splice(i, 1);
        }
      } else if (h.timer <= 0 && !h.triggered) {
        h.triggered = true;
        const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (d < h.radius + this.player.radius * 0.45 && this.player.invulnTimer <= 0) {
          this.damagePlayer(h.damage);
        }
        // V1.6 落雷九宫/盲眼天罚在真正落雷爆炸瞬间判定是否劈中 idle 避雷柱
        if (this.valgothArena.active && h.kind === 'doom_blast') {
          const vBoss = this.enemies.find((en) => en.configId === 'boss_valgoth' && en.hp > 0) ?? null;
          tryTriggerPylonByBossHit(this.valgothArena, h.x, h.y, h.radius, vBoss, this.getValgothArenaHooks());
        }
        // V3.0 S1 破钟共鸣 / S7 齿轮卡死联动
        if (this.bossArenas.activeBossId && (h.kind === 'shock_ring' || h.kind === 'doom_blast')) {
          const aBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
          if (aBoss) {
            this.bossArenas.onBossShockwave(h.x, h.y, h.radius, aBoss, this.getBossArenaCallbacks());
          }
        }
        this.novas.push({
          x: h.x,
          y: h.y,
          maxRadius: h.radius,
          timer: 0.28,
          maxTimer: 0.28,
          color: h.kind === 'doom_blast' ? '#dc8cff' : '#ff9e2c'
        });
        this.decals.addDecal(h.kind === 'doom_blast' ? 'lightning' : 'scorch', h.x, h.y, {
          radius: Math.min(46, h.radius * 0.65),
          seed: this.vfxRng.next() * 1000
        });
        this.spawnParticles(h.x, h.y, h.kind === 'doom_blast' ? '#dc8cff' : '#ff9e2c', 12, 160);
        this.addShake(0.14, 4);
        this.sound.playNova();
        this.hazards.splice(i, 1);
      }
    }
  }

  /** R8: 茧丝减速区生成（单房上限 6 片，超出移除最早一片） */
  private spawnSilkZone(x: number, y: number): void {
    if (this.silkZones.length >= 6) {
      this.silkZones.shift();
    }
    this.silkZones.push({ x, y, radius: 28, timer: 2.4, maxTimer: 2.4 });
  }

  /** R8: 棱镜射线对房间墙体与石柱/木箱障碍物的截断求交 */
  private castPrismRay(
    x1: number,
    y1: number,
    angle: number,
    maxDist: number,
    room: RoomData
  ): { x: number; y: number } {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const halfW = room.width / 2 - 8;
    const halfH = room.height / 2 - 8;
    let bestT = maxDist;

    if (Math.abs(dx) > 1e-6) {
      const tx = ((dx > 0 ? halfW : -halfW) - x1) / dx;
      if (tx > 0 && tx < bestT) bestT = tx;
    }
    if (Math.abs(dy) > 1e-6) {
      const ty = ((dy > 0 ? halfH : -halfH) - y1) / dy;
      if (ty > 0 && ty < bestT) bestT = ty;
    }

    for (const box of room.obstacles) {
      const minX = box.x - box.w / 2;
      const maxX = box.x + box.w / 2;
      const minY = box.y - box.h / 2;
      const maxY = box.y + box.h / 2;
      let tmin = 0;
      let tmax = bestT;
      if (Math.abs(dx) < 1e-6) {
        if (x1 < minX || x1 > maxX) continue;
      } else {
        let t1 = (minX - x1) / dx;
        let t2 = (maxX - x1) / dx;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dy) < 1e-6) {
        if (y1 < minY || y1 > maxY) continue;
      } else {
        let t1 = (minY - y1) / dy;
        let t2 = (maxY - y1) / dy;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin > 0 && tmin < bestT) {
        bestT = tmin;
      }
    }
    // V3.0 十字回廊/八角壁/S4方尖碑遮蔽棱镜射线与扫射光束
    for (const col of this.bossArenas.getSolidColliders()) {
      const minX = col.x - col.w / 2;
      const maxX = col.x + col.w / 2;
      const minY = col.y - col.h / 2;
      const maxY = col.y + col.h / 2;
      let tmin = 0;
      let tmax = bestT;
      if (Math.abs(dx) < 1e-6) {
        if (x1 < minX || x1 > maxX) continue;
      } else {
        let t1 = (minX - x1) / dx;
        let t2 = (maxX - x1) / dx;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(dy) < 1e-6) {
        if (y1 < minY || y1 > maxY) continue;
      } else {
        let t1 = (minY - y1) / dy;
        let t2 = (maxY - y1) / dy;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin > 0 && tmin < bestT) {
        bestT = tmin;
      }
    }
    if (room.archetype === 'cruciform_alcove' || room.archetype === 'octagon_nave') {
      const step = 12;
      for (let d = step; d < bestT; d += step) {
        if (pointHitsArchProjectileWall(x1 + dx * d, y1 + dy * d, 2, room.archetype, room.width, room.height, false)) {
          bestT = d;
          break;
        }
      }
    }
    return { x: x1 + dx * bestT, y: y1 + dy * bestT };
  }

  /** 点到线段最短距离 */
  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq <= 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  }

  /** R8: 更新茧丝减速区、潮汐水波、逆星铜卫死亡 EMP 脉冲与棱镜激光 */
  private updateR8Effects(dt: number): void {
    this.playerInSilk = false;
    if (this.playerTideSlowTimer > 0) {
      this.playerTideSlowTimer = Math.max(0, this.playerTideSlowTimer - dt);
    }

    for (let i = this.silkZones.length - 1; i >= 0; i--) {
      const z = this.silkZones[i];
      z.timer -= dt;
      if (Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.radius + this.player.radius * 0.45) {
        this.playerInSilk = true;
      }
      if (z.timer <= 0) {
        this.silkZones.splice(i, 1);
      }
    }

    for (let i = this.tideWaves.length - 1; i >= 0; i--) {
      const w = this.tideWaves[i];
      w.timer -= dt;
      const progress = Math.min(1, 1 - w.timer / w.maxTimer);
      w.radius = 14 + (w.maxRadius - 14) * progress;
      if (!w.hitPlayer && this.dashTimer <= 0) {
        const d = Math.hypot(this.player.x - w.x, this.player.y - w.y);
        if (Math.abs(d - w.radius) <= 14 + this.player.radius * 0.45) {
          w.hitPlayer = true;
          this.playerTideSlowTimer = Math.max(this.playerTideSlowTimer, 1.2);
          this.spawnFloatingText(this.player.x, this.player.y - 26, '潮汐迟缓', '#7bf5ff', 0.9);
        }
      }
      if (w.timer <= 0) {
        this.tideWaves.splice(i, 1);
      }
    }

    for (let i = this.empBursts.length - 1; i >= 0; i--) {
      const b = this.empBursts[i];
      b.timer -= dt;
      if (b.timer <= 0) {
        this.empBursts.splice(i, 1);
        for (const other of [...this.enemies]) {
          if (other.hp <= 0) continue;
          if (Math.hypot(other.x - b.x, other.y - b.y) <= b.radius + other.radius) {
            const immuneCc = this.tryConsumeBossFirstControlImmune(other);
            if (!immuneCc) {
              other.paralyzeTimer = Math.max(other.paralyzeTimer ?? 0, 1.1);
            }
            this.damageEnemy(other, b.damage, b.x, b.y, 120, false, true, true);
            if (other.hp > 0 && !immuneCc) {
              this.spawnFloatingText(other.x, other.y - other.radius - 14, '⚡ EMP瘫痪!', '#7bf5ff', 0.95);
            }
          }
        }
        this.shiftAlignmentAndNotify(-1, false);
        this.novas.push({
          x: b.x,
          y: b.y,
          maxRadius: b.radius,
          timer: 0.34,
          maxTimer: 0.34,
          color: '#5ee0ff'
        });
        this.spawnParticles(b.x, b.y, '#7bf5ff', 14, 175);
        this.addShake(0.14, 4);
        this.sound.playNova();
      }
    }

    for (let i = this.prismBeams.length - 1; i >= 0; i--) {
      const beam = this.prismBeams[i];
      beam.timer -= dt;
      if (!beam.hitPlayer && this.player.invulnTimer <= 0 && this.dashTimer <= 0) {
        const d = this.pointToSegmentDist(this.player.x, this.player.y, beam.x1, beam.y1, beam.x2, beam.y2);
        if (d <= this.player.radius + 5) {
          beam.hitPlayer = true;
          this.damagePlayer(beam.damage, beam.x1, beam.y1);
        }
      }
      if (beam.timer <= 0) {
        this.prismBeams.splice(i, 1);
      }
    }
  }

  private updateOrbitBlades(dt: number): void {
    const count = this.player.upgrades.orbit_shield;
    if (count <= 0) return;
    while (this.orbitBlades.cooldowns.length < count) {
      this.orbitBlades.cooldowns.push(0);
    }

    this.orbitBlades.angle += dt * 3.1;
    const orbitR = 46;

    for (let i = 0; i < count; i++) {
      if (this.orbitBlades.cooldowns[i] > 0) {
        this.orbitBlades.cooldowns[i] = Math.max(0, this.orbitBlades.cooldowns[i] - dt);
        continue;
      }

      const ang = this.orbitBlades.angle + (i * Math.PI * 2) / count;
      const bx = this.player.x + Math.cos(ang) * orbitR;
      const by = this.player.y + Math.sin(ang) * orbitR;

      // 优先格挡一颗敌方弹幕
      let consumed = false;
      for (let j = this.enemyProjectiles.length - 1; j >= 0; j--) {
        const ep = this.enemyProjectiles[j];
        if (Math.hypot(ep.x - bx, ep.y - by) < ep.radius + 14) {
          this.enemyProjectiles.splice(j, 1);
          this.orbitBlades.cooldowns[i] = 2.6;
          this.spawnParticles(bx, by, '#7bf5ff', 8, 120);
          this.spawnFloatingText(bx, by - 12, '抵消!', '#7bf5ff', 0.9);
          this.sound.playHit();
          consumed = true;
          break;
        }
      }
      if (consumed) continue;

      // 割伤贴脸怪物
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - bx, e.y - by) < e.radius + 12) {
          if (this.combatRng.next() < dt * 5.5) {
            this.damageEnemy(e, 14 + count * 4, this.player.x, this.player.y, 110);
          }
        }
      }
    }
  }

  // === 怪物追击、机制AI（蓄力突袭/远程骨弹/举盾格挡/Boss多阶段）、绕柱与碰撞 ===
  private updateEnemies(dt: number): void {
    const room = this.getCurrentRoom();
    const halfW = room.width / 2;
    const halfH = room.height / 2;
    const greedSpeedMult = 1 + this.player.upgrades.greed_curse * 0.16;
    // 无尽挑战规则「狂潮」：魔物移动速度 +15%
    const modifierSpeedMult = this.modifierActive('frenzy') ? 1.15 : 1;
    const nowSecSim = this.elapsedSeconds;
    const enemyList = this.enemies;
    const count = enemyList.length;

    for (let i = 0; i < count; i++) {
      if (this.enemies !== enemyList || this.getCurrentRoom() !== room) return;
      const e = enemyList[i];
      if (!e || e.hp <= 0) continue;
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      }
      if (e.hitSquashTimer && e.hitSquashTimer > 0) {
        e.hitSquashTimer = Math.max(0, e.hitSquashTimer - dt);
      }
      if (e.spawnFadeTimer && e.spawnFadeTimer > 0) {
        e.spawnFadeTimer = Math.max(0, e.spawnFadeTimer - dt);
      }
      if (e.slowTimer && e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
      }
      // V1.2 第 4~9 层 Boss 50% 血量二阶段锁血转场无敌（暂停移动与攻击）
      if (e.phase2InvulnTimer && e.phase2InvulnTimer > 0) {
        e.phase2InvulnTimer = Math.max(0, e.phase2InvulnTimer - dt);
        e.vx *= Math.exp(-10 * dt);
        e.vy *= Math.exp(-10 * dt);
        if (e.phase2InvulnTimer <= 0) {
          this.spawnParticles(e.x, e.y, '#c77dff', 14, 175);
        }
        continue;
      }

      // R8 EMP 瘫痪状态：停止移动、中断蓄力与光环
      if (e.paralyzeTimer && e.paralyzeTimer > 0) {
        e.paralyzeTimer = Math.max(0, e.paralyzeTimer - dt);
        if (e.aiState !== 'chase' && e.aiState !== 'recover') {
          e.aiState = 'chase';
        }
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= Math.exp(-8 * dt);
        e.vy *= Math.exp(-8 * dt);
        for (const box of room.obstacles) {
          this.pushCircleOutOfBox(e, e.radius, box);
        }
        e.x = Math.max(-halfW + e.radius, Math.min(halfW - e.radius, e.x));
        e.y = Math.max(-halfH + e.radius, Math.min(halfH - e.radius, e.y));
        continue;
      }

      // 守护圣烛：靠近圣烛的近战魔物会被圣烛吸引，转而啃噬它（射手、侍僧与法术怪不受影响）
      const candle = this.roomCandle;
      const candleDist = candle && candle.hp > 0 ? Math.hypot(candle.x - e.x, candle.y - e.y) : Infinity;
      const targetsCandle =
        candle !== null &&
        !e.isBoss &&
        e.configId !== 'skeleton' &&
        e.configId !== 'acolyte' &&
        e.configId !== 'drowned_acolyte' &&
        e.configId !== 'silk_skeleton' &&
        e.configId !== 'tide_choirist' &&
        e.configId !== 'prism_eye' &&
        e.configId !== 'dream_moth' &&
        candleDist < 190 &&
        candleDist < Math.hypot(this.player.x - e.x, this.player.y - e.y);
      // V2.0 折影斗篷假身真正嘲讽 280px 内非首领敌怪（复用雷影仇恨逻辑）
      const decoyPos = !e.isBoss ? this.v2RelicRuntime.getDecoyTarget() : null;
      const decoyTaunt = decoyPos && Math.hypot(decoyPos.x - e.x, decoyPos.y - e.y) <= 280 ? decoyPos : null;
      const tauntImg = decoyTaunt ?? findTauntAfterimage(e, this.stormAfterimages, 260);
      const targetX = tauntImg ? tauntImg.x : targetsCandle && candle ? candle.x : this.player.x;
      const targetY = tauntImg ? tauntImg.y : targetsCandle && candle ? candle.y : this.player.y;
      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const state = e.aiState ?? 'chase';
      if (e.stunned && state !== 'recover') e.stunned = false;
      e.aiTimer = (e.aiTimer ?? 0) - dt;
      e.aiCooldown = (e.aiCooldown ?? 1.5) - dt;

      let moveX = 0;
      let moveY = 0;
      const obsSlowMult = e.slowTimer && e.slowTimer > 0 ? 0.65 : 1;
      const effSpeed = e.speed * greedSpeedMult * modifierSpeedMult * obsSlowMult;

      if (e.isBoss && (e.configId === 'boss_vesper' || e.configId === 'boss_orig_bell')) {
        if ((e.paralyzeTimer ?? 0) <= 0 && dist > 180) {
          moveX = nx * effSpeed * (e.configId === 'boss_orig_bell' ? 0.28 : 0.42);
          moveY = ny * effSpeed * (e.configId === 'boss_orig_bell' ? 0.28 : 0.42);
        }
        e.facing = dx >= 0 ? 1 : -1;
      } else if (e.isBoss) {
        const arenaSpd = this.bossArenas.activeBossId === e.configId ? this.bossArenas.getBossSpeedBonusMult() : 1;
        const bossMove = updateBossAI(e, state, dx, dy, nx, ny, effSpeed * arenaSpd, {
          dt,
          nowSecSim,
          elapsedSeconds: this.elapsedSeconds,
          room,
          halfW,
          halfH,
          playerX: this.player.x,
          playerY: this.player.y,
          playerRadius: this.player.radius,
          playerInvulnTimer: this.player.invulnTimer,
          bossEchoes: this.bossEchoes,
          tidePhase: this.tidePhase,
          alignment: this.eldritchSystem.alignment,
          enemiesCount: this.enemies.length,
          combatRng: this.combatRng,
          spawnHazard: (kind, x, y, radius, damage, duration) => this.spawnHazard(kind, x, y, radius, damage, duration),
          pushHazard: (hz) => this.hazards.push({ uid: this.uidCounter++, ...hz }),
          spawnRoomEnemyAt: (cid, x, y, hpScale, isElite, rm) => this.spawnRoomEnemyAt(cid, x, y, hpScale, isElite, rm),
          spawnEnemyProjectile: (x, y, ang, spd, dmg, kind, rad) => {
            if (e.configId === 'boss_august' && this.bossArenas.bossJamTurretTimer > 0) return;
            this.spawnEnemyProjectile(x, y, ang, spd, dmg, kind, rad);
          },
          castPrismRay: (x, y, ang, maxD, rm) => this.castPrismRay(x, y, ang, maxD, rm),
          damagePlayer: (amt, sx, sy) => this.damagePlayer(amt, sx, sy),
          applyPlayerTideSlow: (dur) => { this.playerTideSlowTimer = Math.max(this.playerTideSlowTimer, dur); },
          spawnFloatingText: (x, y, txt, col, sc) => this.spawnFloatingText(x, y, txt, col, sc),
          sayCat: (txt) => this.sayCat(txt),
          playBossBreak: () => this.sound.playBossBreak(),
          playNova: () => this.sound.playNova(),
          playShootEnemy: () => this.sound.playShoot('enemy'),
          playLaserBeam: (charging) => this.sound.playLaserBeam(charging),
          playTideWave: () => this.sound.playTideWave(),
          valgoth: this.valgothArena.active
            ? {
                onBossJavelinLine: (x1, y1, x2, y2) => {
                  tryTriggerPylonByBossLine(this.valgothArena, x1, y1, x2, y2, e, this.getValgothArenaHooks());
                },
                onBossStrikeAt: (x, y, radius) => {
                  tryTriggerPylonByBossHit(this.valgothArena, x, y, radius, e, this.getValgothArenaHooks());
                },
                spawnBipolarOrbs: (baseAngle) => {
                  spawnValgothBipolarOrbs(this.valgothArena, e, baseAngle);
                },
                startGridStorm: (damage) => {
                  startValgothGridStorm(this.valgothArena, damage);
                },
                startTempest: (activeSec, dmgPerTick) => {
                  startValgothTempest(this.valgothArena, activeSec, dmgPerTick, this.player.x, this.player.y);
                },
                resetCycleCounter: () => {
                  this.valgothArena.cycleCounterCount = 0;
                },
                hasActiveTempest: () => this.valgothArena.tempest !== null,
                hasActiveBipolarOrbs: () => this.valgothArena.bipolarPair !== null,
                getNearestIdlePylon: () => {
                  let best: { x: number; y: number } | null = null;
                  let bestD = Infinity;
                  for (const pyObj of this.valgothArena.pylons) {
                    if (pyObj.state !== 'idle') continue;
                    const d = Math.hypot(pyObj.x - this.player.x, pyObj.y - this.player.y);
                    if (d < bestD) {
                      bestD = d;
                      best = { x: pyObj.x, y: pyObj.y };
                    }
                  }
                  return best;
                }
              }
            : undefined
        });
        moveX = bossMove.moveX;
        moveY = bossMove.moveY;
      } else {
        const mobMove = updateEnemyAI(e, state, dx, dy, dist, nx, ny, effSpeed, {
          dt,
          room,
          halfW,
          halfH,
          playerX: this.player.x,
          playerY: this.player.y,
          playerRadius: this.player.radius,
          playerInvulnTimer: this.player.invulnTimer,
          enemies: this.enemies,
          acolyteAuraRadius: GameEngine.ACOLYTE_AURA_RADIUS,
          isTideStage: this.isTideStage(),
          tidePhase: this.tidePhase,
          isAcolyteAuraSuppressed: this.techSystem.isAcolyteAuraSuppressed(),
          alignment: this.eldritchSystem.alignment,
          combatRng: this.combatRng,
          spawnHazard: (kind, x, y, radius, damage, duration) => this.spawnHazard(kind, x, y, radius, damage, duration),
          spawnRoomEnemyAt: (cid, x, y, hpScale, isElite, rm) => this.spawnRoomEnemyAt(cid, x, y, hpScale, isElite, rm),
          spawnEnemyProjectile: (x, y, ang, spd, dmg, kind, rad) => {
            if (e.configId === 'boss_august' && this.bossArenas.bossJamTurretTimer > 0) return;
            this.spawnEnemyProjectile(x, y, ang, spd, dmg, kind, rad);
          },
          pushNova: (x, y, maxRadius, duration, color) => this.novas.push({ x, y, maxRadius, timer: duration, maxTimer: duration, color }),
          pushTideWave: (x, y, maxRadius, duration) => this.tideWaves.push({ x, y, radius: 14, maxRadius, timer: duration, maxTimer: duration, hitPlayer: false }),
          pushPrismBeam: (x1, y1, x2, y2, duration, damage) => this.prismBeams.push({ x1, y1, x2, y2, timer: duration, maxTimer: duration, damage, hitPlayer: false }),
          castPrismRay: (x, y, ang, maxD, rm) => this.castPrismRay(x, y, ang, maxD, rm),
          damagePlayer: (amt, sx, sy) => this.damagePlayer(amt, sx, sy),
          spawnParticles: (x, y, col, cnt, spd) => this.spawnParticles(x, y, col, cnt, spd),
          spawnFloatingText: (x, y, txt, col, sc) => this.spawnFloatingText(x, y, txt, col, sc),
          addShake: (dur, inten) => this.addShake(dur, inten),
          playNova: () => this.sound.playNova(),
          playShootEnemy: () => this.sound.playShoot('enemy'),
          playSparkle: () => this.sound.playSparkle(),
          playLaserBeam: (charging) => this.sound.playLaserBeam(charging),
          playBurrow: (emerge) => this.sound.playBurrow(emerge),
          playAbsorb: () => this.sound.playAbsorb(),
          onTetherLinkBreak: (x, y, reason) => {
            this.sound.playLinkBreak();
            this.feedback('small', x, y, '#7bf5ff');
            this.spawnParticles(x, y, '#7bf5ff', 12, 160);
            this.spawnFloatingText(x, y - 22, reason === 'cc' ? '⚡ 硬控断链!' : '⚡ 双生断链!', '#7bf5ff', 1.12);
          }
        });
        moveX = mobMove.moveX;
        moveY = mobMove.moveY;
      }

      e.x += (moveX + e.vx) * dt;
      e.y += (moveY + e.vy) * dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);

      // 冲锋撞柱：蓄力冲刺的盾骑、逆星铜卫、镜面盾卫与首领一头撞上石柱会长时间眩晕，镜面盾卫还会碎镜
      if (state === 'dash' && (e.isBoss || e.configId === 'knight' || e.configId === 'brass_sentinel' || e.configId === 'mirror_warden')) {
        const crashed = room.obstacles.some((box) => {
          if (box.kind !== 'pillar') return false;
          const closestX = Math.max(box.x - box.w / 2, Math.min(e.x, box.x + box.w / 2));
          const closestY = Math.max(box.y - box.h / 2, Math.min(e.y, box.y + box.h / 2));
          return Math.hypot(e.x - closestX, e.y - closestY) < e.radius;
        });
        if (crashed) {
          const immuneCc = this.tryConsumeBossFirstControlImmune(e);
          e.aiState = 'recover';
          e.aiTimer = immuneCc ? 0.8 : e.isBoss ? 2.2 : e.configId === 'mirror_warden' ? 1.7 : 1.6;
          if (!immuneCc) {
            e.stunned = true;
            if (e.configId === 'mirror_warden') e.mirrorBrokenTimer = 4.2;
          }
          this.addShake(0.2, 5);
          this.sound.playNova();
          this.spawnParticles(e.x, e.y, e.configId === 'mirror_warden' ? '#8FD4DE' : '#aab8d4', 12, 170);
          if (!immuneCc) {
            this.spawnFloatingText(e.x, e.y - e.radius - 18, e.configId === 'mirror_warden' ? '💥 镜盾碎裂!' : '💥 撞柱眩晕!', '#7bf5ff', 1.2);
          }
          if (!this.pillarCrashHintShown) {
            this.pillarCrashHintShown = true;
            this.callbacks.onChestOpened(
              '💡 站到石柱旁引诱蓄力冲锋的盾骑、镜盾卫与首领：它们撞上石柱会长时间眩晕，并吃到更多伤害！'
            );
          }
        }
      }

      for (const box of room.obstacles) {
        this.pushCircleOutOfBox(e, e.radius, box);
      }
      for (const col of this.bossArenas.getSolidColliders()) {
        this.pushCircleOutOfBox(e, e.radius, col);
      }
      const archHit = resolveEntityAgainstArch(e, e.radius, room.archetype, room.width, room.height, isFlyingEnemy(e.configId));
      const hitOuterWall = e.x <= -halfW + e.radius || e.x >= halfW - e.radius || e.y <= -halfH + e.radius || e.y >= halfH - e.radius;
      if ((archHit.hitWall || (hitOuterWall && e.configId === 'mirror_warden')) && state === 'dash' && (e.isBoss || e.configId === 'knight' || e.configId === 'brass_sentinel' || e.configId === 'mirror_warden')) {
        const immuneCc = this.tryConsumeBossFirstControlImmune(e);
        e.aiState = 'recover';
        e.aiTimer = immuneCc ? 0.8 : e.isBoss ? 2.0 : e.configId === 'mirror_warden' ? 1.7 : 1.5;
        if (!immuneCc) {
          e.stunned = true;
          if (e.configId === 'mirror_warden') e.mirrorBrokenTimer = 4.2;
        }
        this.addShake(0.18, 4.5);
        this.sound.playNova();
        this.spawnParticles(e.x, e.y, e.configId === 'mirror_warden' ? '#8FD4DE' : '#B8924E', 10, 150);
        if (!immuneCc) this.spawnFloatingText(e.x, e.y - e.radius - 18, e.configId === 'mirror_warden' ? '💥 镜盾碎裂!' : '💥 撞壁眩晕!', '#F2D28B', 1.15);
      }

      e.x = Math.max(-halfW + e.radius, Math.min(halfW - e.radius, e.x));
      e.y = Math.max(-halfH + e.radius, Math.min(halfH - e.radius, e.y));

      if (targetsCandle && candle && candle.hp > 0) {
        // 啃噬圣烛：按真实到圣烛距离判定，避免雷影嘲讽时隔空啃烛
        if (Math.hypot(candle.x - e.x, candle.y - e.y) < e.radius + 14) {
          candle.hp = Math.max(0, candle.hp - e.damage * dt * 0.9);
          candle.flash = 0.1;
        }
      } else if (
        Math.hypot(this.player.x - e.x, this.player.y - e.y) < e.radius + this.player.radius - 3 &&
        this.player.invulnTimer <= 0 &&
        !(e.spawnFadeTimer && e.spawnFadeTimer > 0) &&
        e.aiState !== 'burrow' &&
        e.aiState !== 'burrow_warn' &&
        !e.isEgg
      ) {
        this.damagePlayer(e.damage, e.x, e.y);
      }
    }

    // 守护目标失败：圣烛熄灭（房间仍需清理，只是失去额外奖励）
    if (this.roomCandle && this.roomCandle.hp <= 0) {
      this.roomCandle = null;
      this.failRoomObjective('🕯 圣烛熄灭了……额外奖励已失去，清理完房间仍可继续前进');
    }
    // 限时目标失败
    const objective = room.objective;
    if (
      !room.cleared &&
      objective?.kind === 'timed' &&
      this.roomTimer >= (objective.timeLimit ?? 35) &&
      !this.roomObjectiveFailed
    ) {
      this.failRoomObjective('⏰ 时间到……额外奖励已失去，清理完房间仍可继续前进');
    }

    for (let i = 0; i < count; i++) {
      const a = this.enemies[i];
      if (!a) continue;
      for (let j = i + 1; j < Math.min(count, i + 16); j++) {
        const b = this.enemies[j];
        if (!b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = (a.radius + b.radius) * 0.78;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.01 && distSq < minDist * minDist) {
          const d = Math.sqrt(distSq);
          const overlap = (minDist - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyInstance,
    rawDamage: number,
    srcX: number,
    srcY: number,
    knockbackForce: number,
    isCrit = false,
    ignoreShield = false,
    ignoreWard = false,
    source: DamageSourceKey = 'weapon'
  ): void {
    if (enemy.hp <= 0) return;
    // V1.4 潜地潜伏状态无敌（钻地蠕虫）
    if (enemy.aiState === 'burrow') {
      return;
    }
    // V1.2 Boss 二阶段转场无敌期间免疫伤害
    if (enemy.isBoss && (enemy.phase2InvulnTimer ?? 0) > 0) {
      if (enemy.hitFlashTimer <= 0) {
        enemy.hitFlashTimer = 0.14;
        this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 10, '威压免疫', '#dc8cff', 0.9);
      }
      return;
    }
    // V1.4 梦蛾 & V4.6 吞弹肥囊怪吸弹窗口判定
    let dmg = Math.max(1, Math.round(rawDamage));
    if (!ignoreShield && enemy.configId === 'dream_moth' && enemy.aiState === 'absorb_bullets') {
      enemy.absorbCount = Math.min(4, (enemy.absorbCount ?? 0) + 1);
      dmg = Math.max(1, Math.round(dmg * 0.4));
      this.sound.playAbsorb();
    } else if (enemy.configId === 'gulper_sac' && enemy.aiState === 'absorb_bullets') {
      const gHitAng = Math.atan2(srcY - enemy.y, srcX - enemy.x);
      let gDiff = Math.abs(gHitAng - (enemy.shieldAngle ?? 0));
      if (gDiff > Math.PI) gDiff = Math.PI * 2 - gDiff;
      if (!ignoreShield && gDiff <= 1.85) {
        enemy.absorbCount = Math.min(5, (enemy.absorbCount ?? 0) + 1);
        dmg = Math.max(1, Math.round(dmg * 0.25));
        this.sound.playAbsorb();
      } else {
        enemy.aiState = 'recover';
        enemy.aiTimer = 1.2;
        enemy.absorbCount = 0;
        dmg = Math.max(1, Math.round(dmg * 1.4));
        this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 14, '破囊暴击!', '#6ce8ff', 1.08);
        this.feedback('small', enemy.x, enemy.y, '#6ce8ff');
      }
    }
    // 黑铁盾骑、逆星铜卫、镜面盾卫与寒霜圣骸领主正面举盾格挡机制（硬直/瘫痪、绕背或穿透/双极电弧可无视正面盾）
    let blocked = false;
    // 撞柱眩晕的敌人受到的伤害提高 + V3.0 Boss 剧场破甲易伤 (+25%)
    if (enemy.stunned) dmg = Math.max(1, Math.round(dmg * 1.5));
    if (enemy.isBoss && this.bossArenas.activeBossId) {
      const arenaMult = this.bossArenas.getBossDamageTakenMult(enemy.configId, this.tidePhase, enemy.wardActive);
      if (arenaMult !== 1) dmg = Math.max(1, Math.round(dmg * arenaMult));
    }
    // V4.6 房间机制减伤与替死纸偶师链接减伤联合下限保护：Math.max(0.35, combinedMult)
    const roomMult = this.roomMechanics.activeMechanic
      ? this.roomMechanics.getEnemyDamageTakenMult(enemy.uid, this.enemies)
      : 1;
    const effigyLinked =
      !ignoreWard &&
      !enemy.isBoss &&
      enemy.configId !== 'effigy_binder' &&
      this.enemies.some((b) => b.hp > 0 && b.configId === 'effigy_binder' && b.effigyTargetUid === enemy.uid);
    const effigyMult = effigyLinked ? 0.45 : 1;
    const combinedDrMult = roomMult < 1 || effigyMult < 1 ? Math.max(0.35, roomMult * effigyMult) : roomMult;
    if (combinedDrMult !== 1) {
      dmg = Math.max(1, Math.round(dmg * combinedDrMult));
    }
    // V1.4 感电易伤 (+12%) & 星光棱镜星痕易伤 (+12%/Lv)
    if ((enemy.shockVulnTimer ?? 0) > 0) dmg = Math.max(1, Math.round(dmg * 1.12));
    if ((enemy.starMarkTimer ?? 0) > 0) {
      const lensLv = Math.max(1, this.player.upgrades.starlight_lens ?? 1);
      dmg = Math.max(1, Math.round(dmg * (1 + 0.12 * lensLv)));
    }
    // 溺海颂灯僧与 S5 海妖退潮期易伤
    if (enemy.configId === 'drowned_acolyte' && this.isTideStage() && this.tidePhase === 'ebb') {
      dmg = Math.max(1, Math.round(dmg * 1.2));
    }
    if (enemy.configId === 'boss_sirena' && this.isTideStage() && this.tidePhase === 'ebb') {
      dmg = Math.max(1, Math.round(dmg * 1.25));
    }
    // 浮游观测机「弱点解析」标记：受击 +25% 伤害
    const markMult = this.techSystem.getMarkedDamageMult(enemy.uid);
    if (markMult > 1) dmg = Math.max(1, Math.round(dmg * markMult));
    // 执灯侍僧 / 溺海颂灯僧光环：附近的魔物受到的伤害降低（首领与侍僧自身不受庇护）
    const warded =
      !ignoreWard &&
      enemy.configId !== 'acolyte' &&
      enemy.configId !== 'drowned_acolyte' &&
      !enemy.isBoss &&
      this.isEnemyWarded(enemy);
    if (warded) dmg = Math.max(1, Math.round(dmg * GameEngine.ACOLYTE_WARD_MULT));
    const hasShield =
      enemy.configId === 'knight' ||
      enemy.configId === 'boss_warden' ||
      enemy.configId === 'brass_sentinel' ||
      (enemy.configId === 'mirror_warden' && (enemy.mirrorBrokenTimer ?? 0) <= 0);
    const shieldActive =
      hasShield &&
      enemy.aiState !== 'recover' &&
      !enemy.stunned &&
      !(enemy.paralyzeTimer && enemy.paralyzeTimer > 0) &&
      !ignoreShield;
    if (shieldActive) {
      const hitAngle = Math.atan2(srcY - enemy.y, srcX - enemy.x);
      const shieldAng = enemy.shieldAngle ?? 0;
      let diff = Math.abs(hitAngle - shieldAng);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      // V4.6 镜面反弹盾卫：正面直射子弹反弹为猩红敌弹
      if (enemy.configId === 'mirror_warden' && diff < 0.96) {
        blocked = true;
        dmg = Math.max(1, Math.round(dmg * 0.2));
        this.sound.playShieldReflect();
        this.spawnParticles(enemy.x + Math.cos(shieldAng) * enemy.radius, enemy.y + Math.sin(shieldAng) * enemy.radius, '#9E2B33', 6, 120);
        if (this.enemyProjectiles.length < 220) {
          const retAng = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
          this.spawnEnemyProjectile(
            enemy.x + Math.cos(retAng) * (enemy.radius + 9),
            enemy.y + Math.sin(retAng) * (enemy.radius + 9),
            retAng,
            235,
            Math.max(9, Math.round(enemy.damage * 0.9)),
            'orb',
            6.2
          );
        }
      } else if (enemy.configId === 'knight' && enemy.aiState === 'shield_reflect' && diff < 0.96) {
        // V1.4 黑铁盾骑 110° 举盾反弹（aiState==='shield_reflect' 时反弹 1 发慢速银弹）
        blocked = true;
        dmg = Math.max(1, Math.round(dmg * 0.25));
        this.sound.playShieldReflect();
        if (this.enemyProjectiles.length < 220) {
          const retAng = Math.atan2(this.player.y - enemy.y, this.player.x - enemy.x);
          this.spawnEnemyProjectile(
            enemy.x + Math.cos(retAng) * (enemy.radius + 8),
            enemy.y + Math.sin(retAng) * (enemy.radius + 8),
            retAng,
            205,
            Math.max(8, Math.round(enemy.damage * 0.85)),
            'orb',
            6
          );
        }
      } else if (diff < 1.2) {
        blocked = true;
        dmg = Math.max(1, Math.round(dmg * 0.45));
        // V1.4 逆星铜卫正面吃满 3 发过载触发短震退
        if (enemy.configId === 'brass_sentinel') {
          enemy.overloadHits = (enemy.overloadHits ?? 0) + 1;
          if (enemy.overloadHits >= 3) {
            enemy.overloadHits = 0;
            this.sound.playShieldReflect();
            this.novas.push({ x: enemy.x, y: enemy.y, maxRadius: 78, timer: 0.24, maxTimer: 0.24, color: '#7bf5ff' });
            this.decals.addDecal('frost', enemy.x, enemy.y, { radius: 38, seed: enemy.uid * 4.1 });
            if (Math.hypot(this.player.x - enemy.x, this.player.y - enemy.y) <= 84 && this.player.invulnTimer <= 0) {
              this.damagePlayer(Math.max(8, Math.round(enemy.damage * 0.7)), enemy.x, enemy.y);
            }
          }
        }
      } else if (enemy.configId === 'brass_sentinel' && diff > 2.2) {
        // V1.4 绕背命中逆星铜卫核心：1.35x 易伤并短暂麻痹（触发破盾顿帧）
        dmg = Math.max(1, Math.round(dmg * 1.35));
        enemy.paralyzeTimer = Math.max(enemy.paralyzeTimer ?? 0, 0.8);
        this.feedback('small', enemy.x, enemy.y, '#7bf5ff');
      }
    }
    // V4.5 第 9 层母神护膜主减伤已统一由 bossArenas.getBossDamageTakenMult 接管，避免双重叠乘
    // V1.2 难度重构 D：第 4~9 层 Boss 防瞬秒单次软帽（超出部分按 25% 折算）
    if (enemy.isBoss && this.stage.stageNumber >= 4) {
      const capRatio =
        enemy.configId === 'boss_valgoth'
          ? 0.052
          : this.stage.stageNumber >= 7 || enemy.configId === 'boss_mother'
          ? 0.055
          : 0.065;
      const softCap = Math.max(20, Math.round(enemy.maxHp * capRatio));
      if (dmg > softCap) {
        dmg = Math.round(softCap + (dmg - softCap) * 0.25);
      }
    }
    // V4.5 Boss 1 秒窗口 DPS 阻尼：硬莽时压住瞬秒平推；解开剧场破防/眩晕期间大幅放宽窗口奖励玩家！
    if (enemy.isBoss) {
      if (this.bossWindowTimer <= 0) {
        this.bossWindowDmg = 0;
        this.bossWindowTimer = 1.0;
      }
      const isVuln = this.bossArenas.bossVulnerableTimer > 0 || Boolean(enemy.stunned);
      const baseRatio = this.stage.stageNumber >= 4 ? (enemy.configId === 'boss_valgoth' ? 0.048 : 0.046) : 0.058;
      const winRatio = isVuln ? baseRatio * 1.8 : baseRatio;
      const overflowKeep = isVuln ? 0.35 : 0.12;
      const windowCap = Math.max(40, Math.round(enemy.maxHp * winRatio));
      if (this.bossWindowDmg >= windowCap) {
        dmg = Math.max(1, Math.round(dmg * overflowKeep));
      } else if (this.bossWindowDmg + dmg > windowCap) {
        const rem = windowCap - this.bossWindowDmg;
        dmg = Math.max(1, Math.round(rem + (dmg - rem) * overflowKeep));
      }
      this.bossWindowDmg += dmg;
    }
    // V1.2/V1.3/V1.3.2 第 4~9 层 Boss 二阶段锁血转场（归位 Tier 3 提前至 65%，星蚀 III 阶+ 提前至 60% 并追加强化弹幕）
    if (enemy.isBoss && this.stage.stageNumber >= 4 && !enemy.phase2Triggered) {
      const p2Ratio = Math.max(
        this.eldritchSystem.alignment >= 75 ? 0.65 : 0.5,
        this.ascensionLevel >= 3 ? 0.6 : 0.5
      );
      const halfHp = Math.ceil(enemy.maxHp * p2Ratio);
      if (enemy.hp > halfHp && enemy.hp - dmg <= halfHp) {
        dmg = Math.max(1, enemy.hp - halfHp);
        enemy.phase2Triggered = true;
        enemy.phase2InvulnTimer = 1.05;
        for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
          const ep = this.enemyProjectiles[pi];
          if (Math.hypot(ep.x - enemy.x, ep.y - enemy.y) <= 240) {
            this.enemyProjectiles.splice(pi, 1);
          }
        }
        this.addShake(0.32, 8);
        this.sound.playNova();
        this.novas.push(
          { x: enemy.x, y: enemy.y, maxRadius: 150, timer: 0.55, maxTimer: 0.55, color: '#c77dff' },
          { x: enemy.x, y: enemy.y, maxRadius: 105, timer: 0.42, maxTimer: 0.42, color: '#ff5c7c' }
        );
        this.spawnParticles(enemy.x, enemy.y, '#c77dff', 22, 210);
        this.triggerAlert('☠ 首领二阶段苏醒！旧日威压爆发！');
        this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 16, '二阶段 · 威压解放!', '#ff7aa2', 1.3);
        const isAsc3Plus = this.ascensionLevel >= 3;
        const ringCount = isAsc3Plus ? 14 : 10;
        for (let k = 0; k < ringCount; k++) {
          const ang = (k / ringCount) * Math.PI * 2 + 0.18;
          this.spawnEnemyProjectile(enemy.x, enemy.y, ang, 175, Math.max(10, enemy.damage * 0.78), 'orb', 7.2, 2.8);
        }
        if (isAsc3Plus) {
          const innerCount = 7;
          for (let k = 0; k < innerCount; k++) {
            const ang = ((k + 0.5) / innerCount) * Math.PI * 2 + 0.18;
            this.spawnEnemyProjectile(enemy.x, enemy.y, ang, 175 * 0.68, Math.max(10, enemy.damage * 0.72), 'stardust', 6.8, 3.2);
          }
        }
      }
    }

    // V2.0 余烬收割镰：对 ≤25% 血量首领附加 +20% 处决伤害
    if ((this.player.upgrades.ember_scythe ?? 0) > 0 && enemy.isBoss && enemy.maxHp > 0 && enemy.hp / enemy.maxHp <= 0.25) {
      dmg = Math.round(dmg * 1.2);
    }

    const actualDmg = Math.max(0, Math.min(enemy.hp, dmg));
    enemy.lastHitCritOrSkill = isCrit || source === 'cat' || source === 'tech';
    enemy.lastHitStatusOrEnv = source === 'fire' || source === 'other' || (enemy.burnTimer ?? 0) > 0;
    enemy.hp -= dmg;
    // V2.0 余烬收割镰：直接斩杀 ≤18% 血量非首领敌人并触发追击收割弧光
    if (
      (this.player.upgrades.ember_scythe ?? 0) > 0 &&
      enemy.hp > 0 &&
      !enemy.isBoss &&
      enemy.maxHp > 0 &&
      enemy.hp / enemy.maxHp <= 0.18
    ) {
      const execHp = Math.ceil(enemy.hp);
      this.player.totalDamageDealt += execHp;
      this.damageBreakdown.other += execHp;
      enemy.lastHitStatusOrEnv = true;
      enemy.hp = 0;
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 14, '⚰ 斩杀!', '#ffd166', 1.12);
    }
    enemy.hitFlashTimer = isCrit ? 0.13 : 0.1;
    enemy.hitSquashTimer = isCrit ? 0.16 : 0.13;
    enemy.hitCritFlash = isCrit;
    this.player.totalDamageDealt += actualDmg;
    this.damageBreakdown[source] += actualDmg;

    const dx = enemy.x - srcX;
    const dy = enemy.y - srcY;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    enemy.hitDirX = nx;
    enemy.hitDirY = ny;
    const kb = knockbackForce * (blocked ? 0.38 : isCrit ? 1.18 : 1.05) * (1 - enemy.knockbackResist);
    enemy.vx += nx * kb;
    enemy.vy += ny * kb;

    const impactX = enemy.x - nx * enemy.radius * 0.35;
    const impactY = enemy.y - ny * enemy.radius * 0.35;
    const impactAngle = Math.atan2(ny, nx);
    const impactColor = blocked ? '#b8d0f0' : isCrit ? '#ffd166' : '#ffe6b8';
    this.spawnHitImpact(impactX, impactY, impactAngle, impactColor, isCrit, blocked, kb >= 60);

    if (blocked) {
      this.sound.playBlock();
      if (enemy.hp > 0) {
        this.feedback('small', impactX, impactY, undefined, nx, ny);
      }
    } else if (isCrit) {
      this.sound.playCrit();
      if (enemy.hp > 0) {
        this.feedback('medium', impactX, impactY, '#e8c474', nx, ny);
      }
    } else {
      const hitStyle =
        this.selectedHeroId === 'knight' ? 'sword' : this.selectedHeroId === 'ranger' ? 'arrow' : 'default';
      this.sound.playHit(hitStyle);
      if (enemy.hp > 0) {
        this.feedback('micro', impactX, impactY, undefined, nx, ny);
      }
    }
    const dmgLabel = blocked ? `格挡 ${dmg}` : warded ? `庇护 ${dmg}` : isCrit ? `${dmg}!` : `${dmg}`;
    const dmgColor = blocked ? '#aab8d4' : warded ? '#44f5ad' : isCrit ? '#ffd166' : '#ffffff';
    this.spawnFloatingText(
      enemy.x + (this.vfxRng.next() - 0.5) * 12,
      enemy.y - enemy.radius,
      dmgLabel,
      dmgColor,
      blocked || warded ? 0.85 : isCrit ? 1.28 : 0.96
    );

    if (enemy.hp <= 0) {
      this.bossPhaseMap.delete(enemy.uid);
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
      }
      this.onEnemyKilled(enemy);
    } else if (enemy.isBoss && enemy.maxHp > 0) {
      // Boss 破防转阶段：血量首次跌破 60% / 30% 时进入 2.2s 硬直易伤并清近身弹幕 + 爆补给
      const ratio = enemy.hp / enemy.maxHp;
      const stageDone = this.bossPhaseMap.get(enemy.uid) ?? 0;
      const p2Thresh = enemy.configId === 'boss_valgoth' ? 0.68 : 0.6;
      const p3Thresh = enemy.configId === 'boss_valgoth' ? 0.35 : 0.3;
      if ((stageDone === 0 && ratio <= p2Thresh) || (stageDone === 1 && ratio <= p3Thresh)) {
        const nextStage = stageDone + 1;
        this.bossPhaseMap.set(enemy.uid, nextStage);
        if (enemy.configId === 'boss_valgoth' && this.valgothArena.active) {
          this.valgothArena.bossPhaseTier = (nextStage + 1) as 2 | 3;
          resetValgothPylonsToIdle(this.valgothArena);
          this.novas.push({
            x: enemy.x,
            y: enemy.y,
            maxRadius: 240,
            timer: 0.55,
            maxTimer: 0.55,
            color: nextStage === 2 ? '#ffe8a3' : '#8fe8ff'
          });
          if (nextStage === 2) {
            this.triggerAlert('⚡ 瓦尔戈斯撕裂穹顶！「裂穹天雷」即将降临，引诱雷击充能避雷柱以获取庇护！');
          }
        } else if (enemy.configId === 'boss_sirena' && this.isTideStage()) {
          this.tidePhase = this.tidePhase === 'high' ? 'ebb' : 'high';
          this.tideTimer = 0;
          this.novas.push({
            x: enemy.x,
            y: enemy.y,
            maxRadius: 210,
            timer: 0.5,
            maxTimer: 0.5,
            color: '#5eead4'
          });
          if (nextStage === 2) {
            this.triggerAlert('🌊 塞壬娜拉动星潮！回廊潮汐相位强行逆转！');
          }
        } else if (enemy.configId === 'boss_mara' && this.isCocoonStage()) {
          this.triggerCocoonSeal(
            nextStage === 1
              ? BOSS_PHASE_LINES.boss_mara
              : '🕸 玛拉再次织下厚重琥珀茧膜封锁出口！'
          );
          this.novas.push({
            x: enemy.x,
            y: enemy.y,
            maxRadius: 210,
            timer: 0.5,
            maxTimer: 0.5,
            color: '#f59e0b'
          });
        }
        if (nextStage === 1) {
          const trinityLine =
            enemy.configId === 'boss_vesper' || enemy.configId === 'boss_orig_bell'
              ? TRINITY_BOSS_PHASE_LINES[enemy.configId]
              : null;
          const phaseLine =
            trinityLine ?? (this.gameMode === 'random' ? null : getBossPhaseLine(enemy.configId, this.observatorySpared));
          if (phaseLine) {
            this.triggerAlert(phaseLine);
          } else if (this.gameMode === 'random') {
            this.triggerAlert(`轮回首领「${ENEMY_CONFIGS[enemy.configId]?.name ?? '首领'}」进入二阶段狂暴！`);
          }
          this.addHitStop(0.14);
          this.callbacks.onBossRitual?.({
            kind: 'phase2',
            name: ENEMY_CONFIGS[enemy.configId]?.name ?? '首领',
            subtitle: phaseLine ?? (this.gameMode === 'random' ? '轮回狂暴 · 二阶段觉醒' : '深渊躁动 · 第二阶段觉醒')
          });
        }
        enemy.aiState = 'recover';
        enemy.aiTimer = enemy.configId === 'boss_valgoth' ? (nextStage === 1 ? 1.15 : 1.2) : 2.2;
        enemy.stunned = true;
        this.enemyProjectiles = this.enemyProjectiles.filter(
          (ep) => Math.hypot(ep.x - enemy.x, ep.y - enemy.y) > 150
        );
        this.feedback('large', enemy.x, enemy.y, '#e6c67c');
        this.sound.playBossBreak();
        this.novas.push({
          x: enemy.x,
          y: enemy.y,
          maxRadius: 150,
          timer: 0.42,
          maxTimer: 0.42,
          color: '#e6c67c'
        });
        this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 16, '破防虚弱！伤害×1.5', '#ffd166', 1.3);
        this.spawnPickup(nextStage === 1 ? 'meat' : 'gold', enemy.x + 28, enemy.y + 18, nextStage === 1 ? 26 : 16);
      }
    }
  }

  private onEnemyKilled(enemy: EnemyInstance): void {
    this.player.kills += 1;
    // V2.0 古神影猫击杀续命 + 活体烛台/回声铜币/余烬收割镰
    this.hauntSystem.onEnemyKilled();
    if (this.roomMechanics.activeMechanic) {
      this.roomMechanics.onEnemyKilled(enemy.uid, enemy.x, enemy.y, this.enemies, this.getRoomMechanicCallbacks());
    }
    this.v2RelicRuntime.onEnemyKilled(
      this.player.upgrades,
      enemy.x,
      enemy.y,
      Boolean(enemy.lastHitCritOrSkill),
      Boolean(enemy.lastHitStatusOrEnv),
      this.enemies,
      this.getHeroConfig().baseDamage * this.getDamageMultiplier(),
      () => this.v2Rng.next(),
      this.getV2RelicCallbacks()
    );
    // 协同「血契狂潮」：每次击杀魔物汲取 3 点生命
    if (this.hasSynergy('crimson_rush') && !enemy.isMini && this.player.hp > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
    }
    // R6 协同「灰烬炼狱」：击杀魔物在尸骸处引爆小型余烬火环
    if (this.hasSynergy('cinder_inferno') && !enemy.isMini) {
      const blastR = 78;
      const blastDmg = 28 + this.stage.stageNumber * 4;
      this.novas.push({ x: enemy.x, y: enemy.y, maxRadius: blastR, timer: 0.26, maxTimer: 0.26, color: '#ff8a3d' });
      this.decals.addDecal('scorch', enemy.x, enemy.y, { radius: 34, seed: enemy.uid * 5.3 });
      for (const other of [...this.enemies]) {
        if (other.uid === enemy.uid || other.hp <= 0) continue;
        if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= blastR + other.radius) {
          this.damageEnemy(other, blastDmg, enemy.x, enemy.y, 110);
        }
      }
    }
    this.sound.playKill(enemy.isBoss || enemy.isElite);
    const killColor = enemy.isBoss ? '#c77dff' : enemy.isElite ? '#ffd166' : '#ef476f';
    if (!enemy.isBoss && this.activeBossMutators.includes('volatile_adds') && this.phase === 'playing') {
      this.spawnHazard('doom_blast', enemy.x, enemy.y, 48, Math.max(8, Math.round(enemy.damage * 0.7)), 0.85);
    }
    if (enemy.isBoss) {
      this.decals.addDecal('boss_seal', enemy.x, enemy.y + 6, {
        radius: 58,
        seed: enemy.uid * 3.17,
        pinned: true
      });
    } else {
      const isBoneEnemy =
        enemy.configId === 'skeleton' ||
        enemy.configId === 'silk_skeleton' ||
        enemy.configId === 'brass_sentinel' ||
        enemy.configId === 'knight';
      this.decals.addDecal(isBoneEnemy ? 'bone' : 'ichor', enemy.x, enemy.y + 5, {
        radius: enemy.isElite ? 28 : 20,
        seed: enemy.uid * 3.17
      });
    }
    this.decals.addDeathGhost({
      x: enemy.x,
      y: enemy.y,
      radius: enemy.radius,
      color: killColor,
      isBoss: enemy.isBoss,
      isElite: enemy.isElite,
      dirX: enemy.hitDirX,
      dirY: enemy.hitDirY,
      seed: enemy.uid * 2.13
    });
    if (enemy.isBoss) {
      this.feedback('large', enemy.x, enemy.y, killColor, enemy.hitDirX, enemy.hitDirY);
    } else if (enemy.isElite) {
      this.feedback('medium', enemy.x, enemy.y, killColor, enemy.hitDirX, enemy.hitDirY);
    } else {
      this.feedback('small', enemy.x, enemy.y, undefined, enemy.hitDirX, enemy.hitDirY);
    }
    this.particles.push({
      x: enemy.x,
      y: enemy.y,
      vx: 0,
      vy: 0,
      size: enemy.isBoss ? 3.5 : 2,
      color: killColor,
      life: enemy.isBoss ? 0.34 : 0.2,
      maxLife: enemy.isBoss ? 0.34 : 0.2,
      kind: 'ring',
      maxRadius: enemy.isBoss ? 86 : enemy.isElite ? 48 : 30,
      additive: true
    });
    const emberCount = enemy.isBoss ? 22 : enemy.isElite ? 12 : 7;
    for (let k = 0; k < emberCount; k++) {
      const ang = this.vfxRng.next() * Math.PI * 2;
      const spd = (enemy.isBoss ? 210 : 125) * (0.45 + this.vfxRng.next() * 0.75);
      const maxLife = 0.28 + this.vfxRng.next() * 0.28;
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: enemy.isBoss ? 3 + (k % 3) : 2 + (k % 2),
        color: k % 3 === 0 ? '#fff2cc' : killColor,
        life: maxLife,
        maxLife,
        kind: 'ember',
        gravity: 280,
        drag: 3.2,
        additive: k % 2 === 0
      });
    }

    const greedLv = this.player.upgrades.greed_curse;

    // V4.6 替死纸偶师阵亡反噬：绯线崩断对链接目标造成 18% 最大生命反噬伤 + 1.8s 眩晕
    if (enemy.configId === 'effigy_binder' && enemy.effigyTargetUid !== undefined && this.phase === 'playing') {
      const linkedUid = enemy.effigyTargetUid;
      enemy.effigyTargetUid = undefined;
      const ally = this.enemies.find((other) => other.uid === linkedUid && other.hp > 0);
      if (ally) {
        ally.stunned = true;
        ally.aiState = 'recover';
        ally.aiTimer = Math.max(ally.aiTimer ?? 0, 1.8);
        const backlash = Math.max(18, Math.round(ally.maxHp * 0.18));
        this.damageEnemy(ally, backlash, enemy.x, enemy.y, 40, true, true, true, 'weapon');
        this.spawnParticles(ally.x, ally.y, '#9E2B33', 14, 150);
        this.spawnFloatingText(ally.x, ally.y - ally.radius - 16, '🩸 纸偶反噬!', '#ff6b7a', 1.12);
        this.sound.playNova();
      }
    }

    // 毒液史莱姆机制：非迷你体/非虫卵/非孵化小蛛死亡后分裂出 2 只高速小史莱姆 + 留下短暂毒液洼地
    if (
      enemy.configId === 'slime' &&
      !enemy.isMini &&
      !enemy.isEgg &&
      !enemy.isSpiderling &&
      !enemy.isBoss &&
      this.phase === 'playing'
    ) {
      this.spawnHazard('poison_pool', enemy.x, enemy.y, 40, Math.max(4, Math.round(enemy.damage * 0.65)), 3.6);
      const room = this.getCurrentRoom();
      const miniHp = Math.max(12, Math.round(enemy.maxHp * 0.45));
      for (const side of [-1, 1]) {
        const mini: EnemyInstance = {
          uid: this.uidCounter++,
          configId: 'slime',
          x: enemy.x + side * 16,
          y: enemy.y + (this.combatRng.next() - 0.5) * 8,
          vx: side * 95,
          vy: (this.combatRng.next() - 0.5) * 60,
          facing: side > 0 ? 1 : -1,
          hp: miniHp,
          maxHp: miniHp,
          speed: enemy.speed * 1.38,
          damage: Math.max(5, Math.round(enemy.damage * 0.7)),
          radius: 10,
          scale: 1.55,
          xpValue: 3,
          knockbackResist: 0,
          hitFlashTimer: 0.1,
          animOffset: this.vfxRng.next() * 10,
          isBoss: false,
          isElite: false,
          isMini: true,
          aiState: 'chase'
        };
        for (const box of room.obstacles) {
          this.pushCircleOutOfBox(mini, mini.radius, box);
        }
        this.enemies.push(mini);
      }
    }

    // R8 逆星铜卫死亡电容过载：0.65s 预警环 → 95px 小型 EMP 仅炸敌方 + 瘫痪 1.1s + 归位 -1%
    if (enemy.configId === 'brass_sentinel' && this.phase === 'playing') {
      const hpMult = getStageEncounterConfig(this.stage.stageNumber).hpMultiplier;
      this.empBursts.push({
        x: enemy.x,
        y: enemy.y,
        radius: 95,
        timer: 0.65,
        maxTimer: 0.65,
        damage: Math.round(45 * hpMult)
      });
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 12, '⚡ 电容过载!', '#7bf5ff', 1.05);
    }

    // R8 忘却梦蛾在高降临度（>=50%）下击杀有 45% 概率掉落「镇星微尘」
    if (
      enemy.configId === 'dream_moth' &&
      this.eldritchSystem.alignment >= 50 &&
      this.phase === 'playing' &&
      this.combatRng.next() < 0.45
    ) {
      this.spawnPickup('stardust', enemy.x + 14, enemy.y - 10, 8);
    }

    // V1.3 烬火之誓：击杀叠余温 & III 阶燃魂护盾
    if (this.activeVowId === 'ember' && this.phase === 'playing') {
      this.addEmberHeat(1, enemy.x, enemy.y);
      if (this.vowTier >= 3 && this.player.hp / Math.max(1, this.player.maxHp) <= 0.45) {
        this.emberTempShield = Math.min(20, this.emberTempShield + 2);
      }
    }

    if (enemy.isBoss) {
      this.spawnPickup('chest', enemy.x, Math.min(enemy.y, -48), 1);
      this.spawnPickup('gold', enemy.x + 34, enemy.y, 16);
      // V1.2 击杀 Boss 恢复 +20 心智，且 60% 掉落 1 份炙星鱼干
      const bossSan = this.shiftSanity(20, { ignoreCalm: true, quiet: true });
      if (bossSan > 0) {
        this.spawnFloatingText(this.player.x, this.player.y - 46, `首领陨落 · 心智+${bossSan}`, '#7bf5ff', 1.05);
      }
      const bossFishRng = this.forkRng(`loot:fish:boss:${this.stage.stageNumber}:${enemy.configId}`);
      if (bossFishRng.next() < 0.6) {
        this.grantDriedFish(1, '首领战利品');
      }
      if (this.activeVowId === 'observatory' && this.vowTier >= 2) {
        this.obsOverclockStacks = Math.min(3, this.obsOverclockStacks + 1);
        this.spawnFloatingText(this.player.x, this.player.y - 52, `⚙ 禁械超频 ×${this.obsOverclockStacks}`, '#7cf6ff', 1.1);
      }
    } else if (enemy.isElite) {
      // V1.3 烬火之誓：击杀精英触发余温汲血 +6 HP
      if (this.activeVowId === 'ember') {
        const leech = this.applyVowHeal(6);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + leech);
        this.spawnFloatingText(this.player.x, this.player.y - 46, `🔥 余温汲血 +${leech} HP`, '#ff8a5b', 1.1);
      }
      if (this.activeVowId === 'observatory' && this.vowTier >= 2) {
        this.obsOverclockStacks = Math.min(3, this.obsOverclockStacks + 1);
        this.spawnFloatingText(this.player.x, this.player.y - 52, `⚙ 禁械超频 ×${this.obsOverclockStacks}`, '#7cf6ff', 1.1);
      }
      // V1.3 精英击杀：必掉 4 魂晶 + 1 钥匙 + 6 余烬；宝箱改为 12% 概率，炙星鱼干 20% 概率
      this.metaSave.shards += 4;
      saveMetaData(this.metaSave);
      const eliteLootRng = this.forkRng(
        `loot:elite:${this.stage.stageNumber}:${this.getCurrentRoom().key}:${++this.rngCounters.drop}`
      );
      if (eliteLootRng.next() < 0.12) {
        this.spawnPickup('chest', enemy.x, enemy.y, 1);
      }
      this.spawnPickup('key', enemy.x + 26, enemy.y + 10, 1);
      this.spawnPickup('gold', enemy.x - 26, enemy.y + 10, 6);
      if (eliteLootRng.next() < 0.2) {
        this.grantDriedFish(1, '精英战利品');
      }
      if (enemy.affix) {
        // 镇星微尘：击杀词缀精英压制降临度 -8% 并小幅回血
        this.shiftAlignmentAndNotify(-8, true);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
        this.spawnFloatingText(enemy.x, enemy.y - 26, '镇星微尘 · 归位-8%', '#8ef8ff', 1.0);
        if (enemy.affix === 'frenzy' || enemy.secondAffix === 'frenzy') {
          // 狂热词缀临终十字骨弹
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            this.enemyProjectiles.push({
              uid: this.uidCounter++,
              x: enemy.x,
              y: enemy.y,
              vx: Math.cos(a) * 145,
              vy: Math.sin(a) * 145,
              radius: 7,
              damage: 10,
              life: 3.2,
              maxLife: 3.2,
              style: 'orb',
              angle: a
            });
          }
        }
      }
    } else if (!enemy.isMini) {
      const dropRng = this.forkRng(
        `loot:drop:${this.stage.stageNumber}:${this.getCurrentRoom().key}:${++this.rngCounters.drop}`
      );
      const roll = dropRng.next();
      // V1.3 压缩小怪烤肉掉率与单块回复量：3% / 32 HP -> 1.5% / 22 HP
      const meatChance = 0.015 * (1 + greedLv * 1.4);
      const chestChance = greedLv > 0 ? 0.035 * greedLv : 0;
      // V1.2.2 方案 C1：收敛普通怪余烬掉率与高层单枚金额，保持余烬坊取舍张力
      const goldChance = 0.12;
      if (roll < chestChance) {
        this.spawnPickup('chest', enemy.x, enemy.y, 1);
      } else if (roll < chestChance + meatChance) {
        this.spawnPickup('meat', enemy.x, enemy.y, 22);
      } else if (roll < chestChance + meatChance + goldChance) {
        this.spawnPickup('gold', enemy.x, enemy.y, 2 + Math.floor(dropRng.next() * 2) + Math.min(3, Math.floor(this.stage.stageNumber / 3)));
      } else {
        const xpKind: PickupKind =
          enemy.xpValue >= 22 ? 'xp_large' : enemy.xpValue >= 10 ? 'xp_medium' : 'xp_small';
        this.spawnPickup(xpKind, enemy.x, enemy.y, enemy.xpValue);
      }
    } else {
      this.spawnPickup('xp_small', enemy.x, enemy.y, enemy.xpValue);
    }

    // V2.9 Boss 战「合」：击杀慢镜 0.42s + 微顿帧 + 暗金爆闪残影（无论是否有残余小怪均触发）
    if (enemy.isBoss) {
      this.bossKillSlowmoTimer = 0.42;
      this.addHitStop(0.22);
      this.callbacks.onBossRitual?.({
        kind: 'kill',
        name: ENEMY_CONFIGS[enemy.configId]?.name ?? '首领'
      });
    }

    // 检查当前房间是否全部清空（若有待刷的第 2 波增援则暂不判清房）
    const room = this.getCurrentRoom();
    if (!room.cleared && this.enemies.length === 0 && !this.hasPendingWave2()) {
      this.addHitStop(enemy.isBoss ? 0.13 : enemy.isElite ? 0.065 : 0.045);
      this.onRoomCleared(room);
    }
  }

  private onRoomCleared(room: RoomData): void {
    room.cleared = true;
    this.sound.playChest();
    this.roomCandle = null;
    this.eldritchSystem.clearRoomEffects();
    this.shiftAlignmentAndNotify(room.type === 'boss' ? 12 : 5);
    // V2.7 清房微反馈：轻震与开放门拱开启光粒同步
    if (room.type !== 'boss') {
      this.addShake(0.16, 4.2);
      const halfW = room.width / 2;
      const halfH = room.height / 2;
      const openDoors: Array<[number, number]> = [];
      if (room.doors.up) openDoors.push([0, -halfH + 14]);
      if (room.doors.down) openDoors.push([0, halfH - 14]);
      if (room.doors.left) openDoors.push([-halfW + 14, 0]);
      if (room.doors.right) openDoors.push([halfW - 14, 0]);
      for (let i = 0; i < openDoors.length; i++) {
        const [dx, dy] = openDoors[i];
        this.spawnParticles(dx, dy, '#e6c275', 8, 96);
        this.spawnParticles(dx, dy, '#8fd4de', 4, 72);
      }
    }
    // V2.0 机关房限时夺宝结算（贪婪铁笼）
    this.roomVariants.onRoomCleared(this.getVariantCallbacks());
    // V2.1 鎏金抓钩：清房自动吸回全房余烬；不熄灶火：每座未毁火盆爆经验或微疗火星
    if ((this.player.upgrades.greedy_paw ?? 0) > 0) {
      for (const p of this.pickups) {
        if (p.kind === 'gold') p.magnetized = true;
      }
    }
    if ((this.player.upgrades.hearth_charm ?? 0) > 0 && room.type !== 'boss') {
      const injured = this.player.hp < this.player.maxHp * 0.9;
      const g = this.v21RelicRuntime.getGildMult('hearth_charm', this.gildedRelicIds);
      let spawned = 0;
      for (const box of room.obstacles) {
        if (box.kind === 'brazier' && spawned < 4) {
          spawned++;
          if (injured && this.v2Rng.next() < 0.25) {
            this.spawnPickup('meat', box.x, box.y + 16, Math.round(5 * g));
          } else {
            this.spawnPickup('xp_medium', box.x, box.y + 16, Math.round(16 * g));
          }
        }
      }
    }
    // V2.0 跨幕 Boss（第 3 / 6 / 9 层）击败自动净化最早 1 条古神纠缠
    if (
      room.type === 'boss' &&
      !this.isBossRush &&
      (this.stage.stageNumber === 3 || this.stage.stageNumber === 6 || this.stage.stageNumber === 9)
    ) {
      const purified = this.hauntSystem.purifyOldest();
      if (purified) {
        this.sound.playSparkle();
        this.triggerAlert(`✨ 跨幕破誓：首领陨落已自动净化古神纠缠【${HAUNT_DEFS[purified].name}】！`);
      }
    }

    // 自动吸附地面散落的经验宝石
    for (const p of this.pickups) {
      if (p.kind !== 'chest' && p.kind !== 'meat') {
        p.magnetized = true;
      }
    }

    // V1.4 回响钟铛已重做为进入战斗房立刻触发（见 enterRoom），清房时清空残余首击标记与房间解题机制
    this.echoBellFirstCritReady = false;
    this.roomMechanics.reset();
    this.echoBellFirstCritReady = false;

    if (room.type === 'boss') {
      if (this.isBossRush) {
        this.handleBossRushWaveCleared();
        return;
      }
      if (this.gameMode === 'random') {
        this.grantTechBlueprint(1, '击败轮回首领');
        if (this.isChaosRun()) {
          const sn = this.stage.stageNumber;
          if (sn >= 1 && sn <= 5) {
            this.unlockReversePage(`page_${28 + sn}`);
            room.hasPortal = true;
            this.portalArmTimer = 1.0;
            this.triggerAlert(`第 ${sn} 声已落。踏入中央传送门前往「${CHAOS_STAGE_NAMES[sn + 1] ?? `第 ${sn + 1} 声`}」`);
            this.tryOpenPendingLevelUps();
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
          if (sn === 6) {
            this.unlockReversePage('page_34');
            this.enemyProjectiles = [];
            this.hazards = [];
            const firstKill = !this.metaSave.vesperDefeated;
            this.metaSave.vesperDefeated = true;
            saveMetaData(this.metaSave);
            if (firstKill) {
              this.triggerAlert('第六声停驻。铆孔在门后咬合……');
              this.enterChaosStage7OrigBell();
              return;
            }
            this.c6ChoicePending = true;
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
          if (sn === 7) {
            const hasAllReverse = (this.metaSave.discoveredReversePages ?? []).length >= REVERSE_LORE_PAGES.length;
            const hasCatRelic = UPGRADE_ITEM_IDS.some(
              (id) => UPGRADE_ITEM_CONFIGS[id].archetype === 'cat' && (this.player.upgrades[id] ?? 0) > 0
            );
            const endId: 'true_seventh_chime' | 'cat_hearth_keep' =
              hasAllReverse && hasCatRelic ? 'cat_hearth_keep' : 'true_seventh_chime';
            this.lastTrinityEnding = endId;
            if (!this.metaSave.trinityEndings) this.metaSave.trinityEndings = [];
            if (!this.metaSave.trinityEndings.includes(endId)) {
              this.metaSave.trinityEndings.push(endId);
            }
            this.metaSave.chaosClearCount = (this.metaSave.chaosClearCount ?? 0) + 1;
            this.metaSave.randomBestStage = Math.max(this.metaSave.randomBestStage ?? 0, CHAOS_MAX_STAGE);
            saveMetaData(this.metaSave);
            this.sound.playTrueDawnBell();
            this.finishVictory();
            return;
          }
        } else {
          if (this.stage.stageNumber >= RANDOM_MAX_STAGE) {
            this.finishVictory();
            return;
          }
          room.hasPortal = true;
          this.portalArmTimer = 1.0;
          this.triggerAlert(`轮回第 ${this.stage.stageNumber} 层已清！踏入传送门前往第 ${this.stage.stageNumber + 1}/${RANDOM_MAX_STAGE} 层`);
          this.tryOpenPendingLevelUps();
          this.saveCurrentRun();
          this.emitHud();
          return;
        }
      }
      this.grantTechBlueprint(1, '击败首领');
      if (this.stage.stageNumber === 1) {
        this.unlockLorePage('page_3');
        this.grantUnlock('slay_stage1_boss', '🔓 永久解锁新道具【幽冥灵眸】：击败第 1 层首领达成');
        if (!this.bossEchoes.includes('bell_echo')) {
          this.bossEchoes.push('bell_echo');
          this.callbacks.onChestOpened('🔔 铭刻联动印记【裂钟回响】！第 2/3 层 Boss 将听见你的脚步');
        }
      } else if (this.stage.stageNumber === 2) {
        this.unlockLorePage('page_6');
        this.grantUnlock('slay_warden', '🔓 永久解锁新道具【月印护符】：此后会出现在三选一、宝箱与祭坛中');
        this.grantUnlock('clear_stage2', '🔓 永久解锁新道具【新月回旋】：突破第 2 层达成');
        if (!this.bossEchoes.includes('warden_frost')) {
          this.bossEchoes.push('warden_frost');
          this.callbacks.onChestOpened('❄ 铭刻联动印记【碎冠寒印】！死神将在终战唤醒双亡魂');
        }
      } else if (this.stage.stageNumber === 3) {
        this.unlockLorePage('page_7');
        this.grantUnlock('act1_clear', '🔓 永久解锁新道具【星烬火药】【雷霆附魔】：通关第一幕达成');
      } else if (this.stage.stageNumber === 4) {
        this.unlockLorePage('page_10');
        this.grantUnlock('slay_stage4_boss', '🔓 永久解锁新道具【蓄雷电容】：击败第 4 层首领达成');
      } else if (this.stage.stageNumber === 5) {
        this.unlockLorePage('page_14');
        this.grantUnlock('slay_stage5_boss', '🔓 永久解锁新道具【星穹护刃】：击败第 5 层首领达成');
      } else if (this.stage.stageNumber === 6) {
        this.unlockLorePage('page_17');
        this.grantUnlock('act2_clear', '🔓 永久解锁新道具【星光棱镜】【回响钟铛】【铅核巨弹】：通关第二幕达成');
        if (!this.metaSave.act2Cleared) {
          this.metaSave.act2Cleared = true;
          saveMetaData(this.metaSave);
        }
      }
      if ((this.player.sanity ?? 100) < 50) {
        this.grantUnlock('boss_low_sanity', '🔓 永久解锁新道具【橘猫暴走】：心智低于 50% 击败首领达成');
      }
      if (this.eldritchSystem.alignment >= 60) {
        this.grantUnlock('boss_high_alignment', '🔓 永久解锁新道具【第九目 · 橄榄瞳】：归位度 ≥ 60% 击败首领达成');
      }

      if (this.stage.stageNumber === 3 && !this.endlessMode) {
        // R3 第一幕终：先发完清房待选升级，再弹出第一幕终幕间抉择（不直接结束游戏）
        if ((this.player.pendingLevelUps ?? 0) > 0) {
          this.act1ClearAfterLevelUps = true;
          this.tryOpenPendingLevelUps();
          if (this.phase === 'levelup') {
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
        }
        this.finishAct1Clear();
        return;
      }

      if (this.stage.stageNumber === 6 && !this.endlessMode) {
        // R7 第 6 层「沉眠之茧」第二幕终：进入 act2_clear 幕间抉择继续第三幕或返回营地
        if ((this.player.pendingLevelUps ?? 0) > 0) {
          this.act2ClearAfterLevelUps = true;
          this.tryOpenPendingLevelUps();
          if (this.phase === 'levelup') {
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
        }
        this.finishAct2Clear();
        return;
      }
      if (this.stage.stageNumber === 9 && !this.endlessMode) {
        // V1.6 满足裂穹终章条件时，发完待选升级后弹出第 10 层雷狱穹顶进入抉择
        const canEnterValgoth = this.isStormDeicideEligible();
        if ((this.player.pendingLevelUps ?? 0) > 0) {
          if (canEnterValgoth) { this.s9ChoiceAfterLevelUps = true; } else { this.victoryAfterLevelUps = true; }
          this.tryOpenPendingLevelUps();
          if (this.phase === 'levelup') {
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
        }
        if (canEnterValgoth) {
          this.setPhase('s9_storm_choice');
          this.emitHud();
          return;
        }
        this.finishVictory();
        return;
      }
      if (this.stage.stageNumber === 10 && !this.endlessMode) {
        // V1.6 击败第 10 层裂穹盲主·瓦尔戈斯：触发白金破晓特效、解锁残页 28 与徽章、结算真结局
        this.valgothDefeated = true;
        this.sound.playTrueDawnBell();
        triggerValgothDawnFx(this.valgothArena);
        this.unlockLorePage('page_28', true);
        this.grantUnlock('valgoth_slayer', '🔓 永久解锁终章徽章【裂穹弑主】：击败第 10 层裂穹盲主·瓦尔戈斯达成');
        this.finishVictory();
        return;
      }
      room.hasPortal = true;
      this.portalArmTimer = 1.0;
      if (this.stage.stageNumber === 4 && !this.endlessMode) {
        this.triggerAlert('✨ 击破裂隙投影！踏入中央传送门深入第 5 层「潮汐回廊」');
      } else if (this.stage.stageNumber === 5 && !this.endlessMode) {
        this.triggerAlert('✨ 平息潮汐安眠曲！踏入中央传送门深入第 6 层「沉眠之茧」');
      } else if (this.stage.stageNumber === 7 && !this.endlessMode) {
        this.triggerAlert('✨ 校准逆星浑天仪！踏入中央传送门前往第 8 层「忘却钟楼」');
      } else if (this.stage.stageNumber === 8 && !this.endlessMode) {
        this.triggerAlert('✨ 震碎无瞳圣歌！踏入中央传送门直面第 9 层「母神梦核」');
      } else {
        this.triggerAlert(`✨ 击败首领！踏入中央传送门前往第 ${this.stage.stageNumber + 1} 层`);
      }
      this.sayCat('喵呜~打赢啦!');
    } else {
      // V1.3 清理战斗房/诅咒房时推进灶火护符计数、断印金铃冷却与行为解锁计数
      if (room.type === 'combat' || room.type === 'cursed') {
        if (this.catBellRoomCooldown > 0) {
          this.catBellRoomCooldown = Math.max(0, this.catBellRoomCooldown - 1);
        }
        this.hearthRoomCounter += 1;
        const hearthLv = this.player.upgrades.hearth_charm ?? 0;
        if (
          hearthLv > 0 &&
          this.hearthRoomCounter % 2 === 0 &&
          this.player.hp > 0 &&
          this.player.hp < this.player.maxHp
        ) {
          const healTable = [0, 5, 9, 13];
          const heal = this.applyVowHeal(healTable[Math.min(3, hearthLv)]);
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
          this.spawnFloatingText(this.player.x, this.player.y - 36, `灶火回温 +${heal}`, '#ffbe76', 1.05);
        }
        if (room.type === 'cursed') {
          this.metaSave.cursedRoomsCleared = (this.metaSave.cursedRoomsCleared ?? 0) + 1;
          saveMetaData(this.metaSave);
          if (this.metaSave.cursedRoomsCleared >= 3) {
            this.grantUnlock('clear_cursed_3', '🔓 永久解锁新道具【贪婪魔印】：累计清理 3 间诅咒房达成');
          }
        }
        if (!this.roomDamaged) {
          this.metaSave.flawlessRoomsCleared = (this.metaSave.flawlessRoomsCleared ?? 0) + 1;
          saveMetaData(this.metaSave);
          if (this.metaSave.flawlessRoomsCleared >= 10) {
            this.grantUnlock('flawless_10', '🔓 永久解锁新道具【猩红断刃】：累计无伤清理 10 间战斗房达成');
          }
        }
      }
      // 战斗房的额外目标：达成则发放额外奖励（失败不影响开门）
      if (room.type === 'combat' && room.objective) {
        if (this.roomObjectiveFailed) {
          this.spawnFloatingText(this.player.x, this.player.y - 34, '房间已清理！（目标未达成）', '#aab8d4', 1.05);
        } else {
          this.grantObjectiveReward(room.objective.kind);
        }
      } else {
        const clearRng = this.forkRng(`loot:clear:${this.stage.stageNumber}:${room.key}`);
        if (clearRng.next() < 0.16) {
          // V1.3 移除清房免费烤肉，改为 16% 概率掉落大经验球
          this.spawnPickup('xp_large', 0, 0, 35);
        }
      }
      this.spawnFloatingText(this.player.x, this.player.y - 34, '房间已清理！门已开启', '#06d6a0', 1.15);
      this.sayCat('喵~门开啦!');
    }

    this.tryOpenPendingLevelUps();
    this.saveCurrentRun();
    this.emitHud();
  }

  /** 战斗房额外目标达成后的奖励（V1.3 压缩免费宝箱，改为魂晶+余烬+12%宝箱） */
  private grantObjectiveReward(kind: 'flawless' | 'timed' | 'guard'): void {
    const px = this.player.x;
    const py = this.player.y;
    const objRng = this.forkRng(`loot:obj:${this.stage.stageNumber}:${this.getCurrentRoom().key}:${kind}`);
    if (kind === 'flawless') {
      this.metaSave.shards += 3;
      saveMetaData(this.metaSave);
      this.spawnPickup('gold', px - 28, py - 18, 8);
      const gotChest = objRng.next() < 0.12;
      if (gotChest) {
        this.spawnPickup('chest', px + 30, py - 20, 1);
      }
      this.callbacks.onChestOpened(
        gotChest ? '🎯 无伤清理达成！奖励：💎 3 魂晶、8 余烬与额外圣物宝箱' : '🎯 无伤清理达成！奖励：💎 3 魂晶与 8 余烬'
      );
    } else if (kind === 'timed') {
      this.spawnPickup('gold', px + 34, py - 18, 5);
      this.spawnPickup('gold', px - 34, py - 18, 5);
      this.spawnPickup('xp_large', px, py - 36, 30);
      this.callbacks.onChestOpened('🎯 限时清理达成！奖励：10 余烬与大量经验');
    } else {
      this.metaSave.shards += 3;
      saveMetaData(this.metaSave);
      this.spawnPickup('gold', px - 32, py - 18, 8);
      const gotChest = objRng.next() < 0.12;
      if (gotChest) {
        this.spawnPickup('chest', px + 30, py - 20, 1);
      }
      this.callbacks.onChestOpened(
        gotChest ? '🎯 圣烛守住了！奖励：💎 3 魂晶、8 余烬与额外圣物宝箱' : '🎯 圣烛守住了！奖励：💎 3 魂晶与 8 余烬'
      );
    }
    this.spawnParticles(px, py, '#ffe066', 16, 150);
    this.spawnFloatingText(px, py - 44, '🎯 目标达成！', '#ffe066', 1.25);
    this.sayCat('喵!干得漂亮!');
  }

  /** R3 第一幕终（第 3 层卡尔萨斯击败后）幕间结算：点亮营地裂隙之门，交由玩家抉择继续深潜或回营 */
  private finishAct1Clear(): void {
    this.act1ClearAfterLevelUps = false;
    this.metaSave.act1Cleared = true;
    const h1 = this.player.heroId as 'knight' | 'ranger' | 'mage';
    if (h1 === 'knight' || h1 === 'ranger' || h1 === 'mage') {
      if (!this.metaSave.heroBestAct) this.metaSave.heroBestAct = {};
      this.metaSave.heroBestAct[h1] = Math.max(this.metaSave.heroBestAct[h1] ?? 0, 1);
    }
    if (this.stage.stageNumber > this.metaSave.bestStage) {
      this.metaSave.bestStage = this.stage.stageNumber;
    }
    saveMetaData(this.metaSave);
    if (this.player.heroId === 'ranger') {
      this.unlockLorePage('page_11', true);
    }
    if (this.selectedCatVariant === 'orange_tabby' || (this.player.upgrades.cat_overdrive ?? 0) > 0) {
      this.unlockLorePage('page_20', true);
    }
    this.grantUnlock(
      'act1_clear',
      '🔓 第一幕突破！永久解锁新道具【星烬火药】【雷霆附魔】，并点亮营地「裂隙之门」'
    );
    this.setPhase('act1_clear');
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R7 第二幕终（第 6 层玛拉击败后）幕间结算：交由玩家抉择直闯第三幕或返回营地 */
  private finishAct2Clear(): void {
    this.act2ClearAfterLevelUps = false;
    this.metaSave.act2Cleared = true;
    const h2 = this.player.heroId as 'knight' | 'ranger' | 'mage';
    if (h2 === 'knight' || h2 === 'ranger' || h2 === 'mage') {
      if (!this.metaSave.heroBestAct) this.metaSave.heroBestAct = {};
      this.metaSave.heroBestAct[h2] = Math.max(this.metaSave.heroBestAct[h2] ?? 0, 2);
    }
    if (this.stage.stageNumber > this.metaSave.bestStage) {
      this.metaSave.bestStage = this.stage.stageNumber;
    }
    saveMetaData(this.metaSave);
    if (this.selectedCatVariant === 'orange_tabby' || (this.player.upgrades.cat_overdrive ?? 0) > 0) {
      this.unlockLorePage('page_20', true);
    }
    this.grantUnlock(
      'act2_clear',
      '🔓 第二幕突破！永久解锁新道具【星光棱镜】【回响钟铛】【铅核巨弹】'
    );
    this.setPhase('act2_clear');
    this.saveCurrentRun();
    this.emitHud();
  }

  /** R7 第三幕终幕结算：写入战绩、按优先级判定并持久化 4 大终幕结局，并保留开启无尽模式入口 */
  private finishVictory(): void {
    this.victoryAfterLevelUps = false;
    if (this.selectedCatVariant === 'orange_tabby' || (this.player.upgrades.cat_overdrive ?? 0) > 0) {
      this.unlockLorePage('page_20', true);
    }
    const techItemCount = TECH_ITEM_IDS.reduce((acc, tid) => acc + ((this.player.upgrades[tid] ?? 0) > 0 ? 1 : 0), 0);
    const hasTechSynergy = this.activeSynergyIds.some(
      (id) => id === 'star_coil_grid' || id === 'singularity_rail' || id === 'ninth_eye_protocol'
    );
    const ending = getEndingEpitaph({
      catResonanceActive: this.isCatResonanceActive(),
      curseCount: this.getCurseCount(),
      catVariant: this.selectedCatVariant,
      catNestInteracted: (this.metaSave.catPetCount ?? 0) > 0,
      observatorySpared: this.observatorySpared,
      techItemCount,
      hasTechSynergy,
      activeVow: { id: this.activeVowId, name: '', color: '', shortDesc: '' },
      alignment: { pct: Math.round(this.eldritchSystem.alignment), tier: 0, name: '', desc: '', color: '' },
      valgothStrikeCount: this.valgothStrikeCount,
      valgothDefeated: this.valgothDefeated,
      upgrades: UPGRADE_ITEM_IDS.filter((id) => this.player.upgrades[id] > 0).map((id) => ({
        id,
        name: UPGRADE_ITEM_CONFIGS[id].name,
        icon: UPGRADE_ITEM_CONFIGS[id].icon,
        level: this.player.upgrades[id],
        category: UPGRADE_ITEM_CONFIGS[id].category
      }))
    } as unknown as HudSnapshot);
    const unlocked = Array.isArray(this.metaSave.endingsUnlocked) ? [...this.metaSave.endingsUnlocked] : [];
    if (!unlocked.includes(ending.id)) {
      unlocked.push(ending.id);
      this.metaSave.endingsUnlocked = unlocked;
      saveMetaData(this.metaSave);
    }
    if (unlocked.length >= 2) {
      this.unlockLorePage('page_21', true);
    }
    this.commitRunRewards(true);
    this.grantUnlock(
      'first_victory',
      '🔓 首次通关！永久解锁【随机轮回 · 终局混沌双词缀】与新道具【琉璃重炮】【回响钟铛】'
    );
    if (this.gameMode === 'random') {
      this.metaSave.randomVictories = (this.metaSave.randomVictories ?? 0) + 1;
      this.metaSave.randomBestStage = Math.max(this.metaSave.randomBestStage ?? 0, this.stage.stageNumber);
      saveMetaData(this.metaSave);
    }
    this.emitHud();
    this.setPhase('victory');
  }

  private damagePlayer(amount: number, srcX?: number, srcY?: number): void {
    const u = this.player.upgrades;

    // 守誓举盾（骑士专属技能）：挡下来自瞄准方向正面的一切伤害，并触发被动「断誓反震」
    if (this.heroGuardTimer > 0 && srcX !== undefined && srcY !== undefined) {
      let diff = Math.abs(Math.atan2(srcY - this.player.y, srcX - this.player.x) - this.player.aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.75) {
        this.sound.playBlock();
        this.guardBlockFlash = 0.24;
        const sx = this.player.x + Math.cos(this.player.aimAngle) * 34;
        const sy = this.player.y + Math.sin(this.player.aimAngle) * 34;
        this.novas.push({ x: sx, y: sy, maxRadius: 36, timer: 0.2, maxTimer: 0.2, color: '#fff3a8' });
        this.spawnParticles(sx, sy, '#7bf5ff', 10, 175);
        this.spawnParticles(sx, sy, '#ffe066', 6, 150);
        this.addShake(0.06, 2.2);

        if (this.player.heroId === 'knight' && this.knightRiposteCd <= 0) {
          this.knightRiposteCd = 0.35;
          const coneRange = this.getHeroWeaponLevel('knight') >= 4 ? 130 : 110;
          const halfCone = (55 * Math.PI) / 180;
          const aim = this.player.aimAngle;
          // 清除扇形内敌方弹幕
          for (let pi = this.enemyProjectiles.length - 1; pi >= 0; pi--) {
            const ep = this.enemyProjectiles[pi];
            const dist = Math.hypot(ep.x - this.player.x, ep.y - this.player.y);
            if (dist <= coneRange + ep.radius) {
              let aDiff = Math.abs(Math.atan2(ep.y - this.player.y, ep.x - this.player.x) - aim);
              if (aDiff > Math.PI) aDiff = Math.PI * 2 - aDiff;
              if (aDiff <= halfCone) {
                if (!this.settings.reduceFlash) {
                  this.spawnParticles(ep.x, ep.y, '#fff3a8', 3, 95);
                }
                this.enemyProjectiles.splice(pi, 1);
              }
            }
          }
          // 对扇形内敌人造成 1.4x 圣银反击波伤害并强力击退
          const heroCfg = this.getHeroConfig();
          const riposteDmg = Math.max(1, Math.round(heroCfg.baseDamage * this.getDamageMultiplier() * 1.4));
          for (let ei = 0; ei < this.enemies.length; ei++) {
            const e = this.enemies[ei];
            if (!e || e.hp <= 0) continue;
            const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
            if (dist <= coneRange + e.radius) {
              let aDiff = Math.abs(Math.atan2(e.y - this.player.y, e.x - this.player.x) - aim);
              if (aDiff > Math.PI) aDiff = Math.PI * 2 - aDiff;
              if (aDiff <= halfCone) {
                this.damageEnemy(e, riposteDmg, this.player.x, this.player.y, 260, false, true);
              }
            }
          }
          // 圣银金弧斩击视觉（尊重 reduceFlash）
          if (this.slashArcs.length >= 16) this.slashArcs.shift();
          this.slashArcs.push({
            x: this.player.x + Math.cos(aim) * 12,
            y: this.player.y + Math.sin(aim) * 12,
            angle: aim,
            swingSign: this.heroSwingSign,
            radius: 102,
            arcSpan: halfCone * 2,
            color: this.settings.reduceFlash ? '#c9b46e' : '#ffe47a',
            coreColor: this.settings.reduceFlash ? '#f5ecc8' : '#ffffff',
            style: 'sword',
            timer: 0.24,
            maxTimer: 0.24
          });
          this.spawnFloatingText(this.player.x, this.player.y - 36, '反震!', '#fff0a6', 1.2);
        } else {
          this.spawnFloatingText(this.player.x, this.player.y - 34, '格挡!', '#ffe066', 1.15);
        }
        // V1.3 荒雷之誓 II 阶：成功格挡返还 35% 技能冷却
        this.tryStormCdRefund();
        return;
      }
    }

    // V1.3 荒雷之誓戒律「雷噬」：仅站立不动 >1.2s 时承伤 +15%
    const vowDmgTaken = this.activeVowId === 'storm' && this.stormStandTimer > 1.2 ? 1.15 : 1;
    // V1.4 重做铁壁护符：被动减伤 5%/Lv（搭配进房再生护壳）
    const bastionReduce = Math.max(0.85, 1 - (u.iron_bastion ?? 0) * 0.05);
    const calmReduce = (this.player.calmTimer ?? 0) > 0 ? 0.85 : 1;
    const sanTier = this.getSanityTier();
    // V1.3 心智溃散 (<35%) 承伤 +25%
    const sanDmgMult = sanTier === 'frayed' || sanTier === 'shattered' ? 1.25 : 1;
    const dmgTakenMult =
      (1 + u.glass_cannon * 0.2) * (1 + u.greed_curse * 0.22) * vowDmgTaken * bastionReduce * calmReduce * sanDmgMult;
    let finalAmount = Math.max(1, Math.round(amount * dmgTakenMult));
    // V1.4 荒雷之誓 II 阶「避雷护膜」：技能后 1.2s 内抵消单次 <=18 伤害（或吸收 18 点）
    if (this.stormWardTimer > 0 && finalAmount > 0) {
      const wardAbsorb = Math.min(18, finalAmount);
      finalAmount -= wardAbsorb;
      this.stormWardTimer = 0;
      this.novas.push({ x: this.player.x, y: this.player.y, maxRadius: 56, timer: 0.2, maxTimer: 0.2, color: '#9ff5ff' });
      this.spawnFloatingText(this.player.x, this.player.y - 52, `⚡ 避雷护膜 -${wardAbsorb}`, '#9ff5ff', 1.05);
      if (finalAmount <= 0) {
        this.player.invulnTimer = 0.28;
        return;
      }
    }
    // V1.4 铁壁护壳吸收伤害；破壳时震退周围敌人并进入 8s 再生冷却
    if (this.ironBastionShield > 0 && finalAmount > 0) {
      const shellAbsorb = Math.min(this.ironBastionShield, finalAmount);
      this.ironBastionShield -= shellAbsorb;
      finalAmount -= shellAbsorb;
      this.spawnFloatingText(this.player.x, this.player.y - 46, `🛡 护壳 -${shellAbsorb}`, '#a5b1c2', 1.0);
      if (this.ironBastionShield <= 0) {
        this.ironBastionCd = 8.0;
        this.novas.push({ x: this.player.x, y: this.player.y, maxRadius: 96, timer: 0.24, maxTimer: 0.24, color: '#c8d6e5' });
        for (const e of [...this.enemies]) {
          if (e.hp > 0 && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 110) {
            this.damageEnemy(e, 14 * Math.max(1, u.iron_bastion ?? 1), this.player.x, this.player.y, 260, false, false, false, 'other');
          }
        }
      }
      if (finalAmount <= 0) {
        this.player.invulnTimer = 0.28;
        return;
      }
    }
    // V1.3 校准版受击心智侵蚀（降速 30%：第1幕 -1.2 / 第2幕 -2.5 / 第3幕 -3.8，Boss房 +0.8，归位>=50%额外×1.25）
    const curRoom = this.getCurrentRoom();
    const stg = this.stage.stageNumber;
    const baseHitSan = stg >= 7 ? 3.8 : stg >= 4 ? 2.5 : 1.2;
    const alignSanMult = this.eldritchSystem.alignment >= 50 ? 1.25 : 1;
    const hitSanDrain = (baseHitSan + (curRoom.type === 'boss' ? 0.8 : 0)) * alignSanMult;
    if (hitSanDrain > 0) {
      this.shiftSanity(-hitSanDrain);
    }
    // 无尽高层叠加伤害词缀与诅咒时提供柔和单次封顶保护，防止满血一击暴毙
    if (this.endlessMode && this.stage.stageNumber >= 4) {
      finalAmount = Math.min(finalAmount, Math.max(18, Math.round(this.player.maxHp * 0.6)));
    }
    // 月印护符：每间房首次受到的伤害减半
    if ((u.moon_seal ?? 0) > 0 && !this.moonSealUsed) {
      this.moonSealUsed = true;
      finalAmount = Math.max(1, Math.round(finalAmount * 0.5));
      this.spawnFloatingText(this.player.x, this.player.y - 40, '月印庇护', '#dc8cff', 1.1);
    }
    // V2.1 薄冰护膜抵挡全额伤害并冻结周围敌怪；血偿荆棘触发 4s 猩红贯穿狂暴
    if (
      finalAmount > 0 &&
      this.v21RelicRuntime.onPlayerDamaged(
        u,
        this.gildedRelicIds,
        this.player.x,
        this.player.y,
        this.hasSynergy('frost_blood_revenge'),
        this.getV21Callbacks()
      )
    ) {
      this.player.invulnTimer = 0.55;
      return;
    }
    // V1.3 烬火之誓 III 阶「燃魂」临时护盾优先吸收伤害
    if (this.emberTempShield > 0 && finalAmount > 0) {
      const absorbed = Math.min(this.emberTempShield, finalAmount);
      this.emberTempShield -= absorbed;
      finalAmount -= absorbed;
      if (absorbed > 0) {
        this.spawnFloatingText(this.player.x, this.player.y - 48, `燃魂护盾 -${absorbed}`, '#ff9f43', 0.95);
      }
    }

    // 无伤目标：本房间首次受伤即判定失败
    if (!this.roomDamaged) {
      this.roomDamaged = true;
      const room = this.getCurrentRoom();
      if (this.phase === 'playing' && !room.cleared && room.objective?.kind === 'flawless') {
        this.failRoomObjective('💔 你受伤了……无伤目标失败，清理完房间仍可继续前进');
      }
    }

    this.player.hp = Math.max(0, this.player.hp - finalAmount);
    // V1.3 收紧受击无敌帧：0.52s -> 0.36s
    this.player.invulnTimer = 0.36;
    this.player.hitFlashTimer = 0.16;
    this.sound.playPlayerHurt();
    this.vibrate(40);
    this.feedback('large', this.player.x, this.player.y, '#d65564');
    this.spawnFloatingText(this.player.x, this.player.y - 24, `-${finalAmount}`, '#ef476f', 1.2);
    this.sayCat('喵呜!!');

    // V1.3 断印金铃机制：触发后进入 2 间战斗房冷却，受伤时小猫扑出震退近敌并回血（8 / 14）
    if ((u.cat_collar ?? 0) > 0 && !this.catBellUsedThisRoom && this.catBellRoomCooldown <= 0 && this.player.hp > 0) {
      this.catBellUsedThisRoom = true;
      this.catBellRoomCooldown = 2;
      const heal = this.applyVowHeal(u.cat_collar === 1 ? 8 : 14);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.cat.pounceTimer = 0.35;
      this.novas.push({
        x: this.cat.x,
        y: this.cat.y,
        maxRadius: 115,
        timer: 0.32,
        maxTimer: 0.32,
        color: '#ffe066'
      });
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - this.cat.x, e.y - this.cat.y) <= 130) {
          this.damageEnemy(e, 22 * u.cat_collar, this.cat.x, this.cat.y, 240, false, false, false, 'cat');
        }
      }
      this.sayCat('喵!退开不许碰!');
      this.spawnFloatingText(this.player.x, this.player.y - 44, `断印金铃! +${heal}HP`, '#ffe066', 1.15);
    }

    // 逆境血爆机制：受伤瞬间清空周围敌方弹幕、击退怪物并短暂狂暴加攻速
    if (u.nova_dash > 0 && this.player.hp > 0) {
      const blastR = 135 + u.nova_dash * 45;
      this.enemyProjectiles = this.enemyProjectiles.filter(
        (ep) => Math.hypot(ep.x - this.player.x, ep.y - this.player.y) > blastR
      );
      this.novas.push({
        x: this.player.x,
        y: this.player.y,
        maxRadius: blastR,
        timer: 0.35,
        maxTimer: 0.35,
        color: '#ff4769'
      });
      for (const e of [...this.enemies]) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= blastR) {
          this.damageEnemy(e, 26 * u.nova_dash, this.player.x, this.player.y, 260, false, false, false, 'other');
        }
      }
      this.player.hurtRageTimer = 3.0;
      this.spawnFloatingText(this.player.x, this.player.y - 42, '血爆! 狂暴攻速!', '#ff9e2c', 1.15);
      this.sound.playNova();

      // 协同「刃环爆发」：血爆时所有星穹护刃立刻复原，并在各自位置爆斩
      if (this.hasSynergy('blade_nova') && u.orbit_shield > 0) {
        this.orbitBlades.cooldowns = this.orbitBlades.cooldowns.map(() => 0);
        for (let b = 0; b < this.orbitBlades.cooldowns.length; b++) {
          const bladeAngle = this.orbitBlades.angle + (b * Math.PI * 2) / this.orbitBlades.cooldowns.length;
          const bx = this.player.x + Math.cos(bladeAngle) * 46;
          const by = this.player.y + Math.sin(bladeAngle) * 46;
          this.novas.push({ x: bx, y: by, maxRadius: 58, timer: 0.26, maxTimer: 0.26, color: '#7bf5ff' });
          for (const e of [...this.enemies]) {
            if (e.hp <= 0) continue;
            if (Math.hypot(e.x - bx, e.y - by) <= 58 + e.radius) {
              this.damageEnemy(e, 30 + this.orbitBlades.cooldowns.length * 10, bx, by, 220);
            }
          }
        }
      }
    }

    if (this.player.hp <= 0) {
      this.sound.playGameOver();
      this.commitRunRewards(false);
      this.emitHud();
      this.setPhase('gameover');
    }
  }

  // === 拾取与升级系统 ===
  private spawnPickup(kind: PickupKind, x: number, y: number, value: number): void {
    const room = this.getCurrentRoom();
    const clampX = Math.max(-room.width / 2 + 28, Math.min(room.width / 2 - 28, x));
    const clampY = Math.max(-room.height / 2 + 28, Math.min(room.height / 2 - 28, y));

    this.pickups.push({
      uid: this.uidCounter++,
      kind,
      x: clampX,
      y: clampY,
      value,
      magnetized: false,
      bobOffset: this.vfxRng.next() * Math.PI * 2
    });
  }

  private updatePickups(dt: number): void {
    const attractRadius = this.getPickupRadius();

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      const dx = this.player.x - item.x;
      const dy = this.player.y - item.y;
      const dist = Math.hypot(dx, dy);

      if (item.kind !== 'chest' && dist < attractRadius) {
        item.magnetized = true;
      }

      if (item.magnetized && dist > 1) {
        const pullSpeed = 520;
        item.x += (dx / dist) * pullSpeed * dt;
        item.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist < this.player.radius + 14) {
        // V1.3 上锁宝箱（value === 2）：优先扣 1 把钥匙，其次允许 15 余烬强拆，都不足则保留不消耗
        if (item.kind === 'chest' && item.value === 2) {
          if ((this.player.keys ?? 0) > 0) {
            this.player.keys = (this.player.keys ?? 0) - 1;
            this.spawnFloatingText(this.player.x, this.player.y - 34, '🔑 -1 钥匙 · 开启上锁宝箱', '#ffe066', 1.1);
            this.pickups.splice(i, 1);
            this.collectPickup(item);
            if (this.phase !== 'playing') return;
          } else if ((this.player.gold ?? 0) >= 15) {
            this.player.gold = (this.player.gold ?? 0) - 15;
            this.spawnFloatingText(this.player.x, this.player.y - 34, '🕯 -15 余烬 · 强拆上锁宝箱', '#ffbe76', 1.1);
            this.pickups.splice(i, 1);
            this.collectPickup(item);
            if (this.phase !== 'playing') return;
          } else if (this.lockedChestHintTimer <= 0) {
            this.lockedChestHintTimer = 1.6;
            this.spawnFloatingText(this.player.x, this.player.y - 34, '🔒 需 1 把钥匙或 15 余烬开启', '#ff9f68', 1.05);
          }
          continue;
        }
        this.pickups.splice(i, 1);
        this.collectPickup(item);
        if (this.phase !== 'playing') return;
      }
    }
  }

  private collectPickup(item: PickupInstance): void {
    // V2.0 窥视之眼：捡大经验球、治疗烤肉或开箱时触发墙边预警激光
    if (item.kind === 'xp_large' || item.kind === 'meat' || item.kind === 'chest') {
      const r = this.getCurrentRoom();
      this.hauntSystem.onResourcePickup(this.player.x, this.player.y, r.width, r.height, () => this.v2Rng.next());
    }
    if (item.kind === 'xp_small' || item.kind === 'xp_medium' || item.kind === 'xp_large') {
      this.sound.playGem();
      this.gainXp(item.value);
    } else if (item.kind === 'meat') {
      this.sound.playHeal();
      const healAmt = this.applyVowHeal(item.value, 'meat');
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.spawnFloatingText(this.player.x, this.player.y - 24, `+${healAmt} HP`, '#06d6a0', 1.15);
      this.sayCat('好香的肉!');
    } else if (item.kind === 'magnet_orb') {
      this.sound.playSparkle();
      for (const p of this.pickups) {
        if (p.kind !== 'chest') p.magnetized = true;
      }
      this.spawnFloatingText(this.player.x, this.player.y - 26, '全图经验磁吸!', '#4cc9f0', 1.2);
    } else if (item.kind === 'gold') {
      // 金币：局内货币，在赎罪黑市消费；贪财猫爪提高拾取量并在拾取时回血
      const pawLv = this.player.upgrades.greedy_paw ?? 0;
      const gained = Math.round(item.value * (1 + pawLv * 0.5));
      this.player.gold = (this.player.gold ?? 0) + gained;
      if (gained >= 12) {
        this.sound.playCoinBag();
      } else {
        this.sound.playCoin();
      }
      this.spawnFloatingText(this.player.x + 10, this.player.y - 24, `+${gained} 余烬`, '#ffd166', 0.95);
      if (pawLv > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.applyVowHeal(pawLv * 2));
      }
    } else if (item.kind === 'key') {
      this.player.keys = (this.player.keys ?? 0) + 1;
      this.sound.playKeyPickup();
      this.spawnFloatingText(this.player.x, this.player.y - 24, '+1 钥匙', '#aab8d4', 1.05);
      this.sayCat('喵!捡到钥匙!');
    } else if (item.kind === 'stardust') {
      this.sound.playSparkle();
      this.shiftAlignmentAndNotify(-8, true);
      const healAmt = this.applyVowHeal(item.value || 8);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.spawnParticles(this.player.x, this.player.y, '#8ef8ff', 14, 140);
      this.spawnFloatingText(this.player.x, this.player.y - 28, `镇星微尘 · 归位-8% +${healAmt}HP`, '#8ef8ff', 1.1);
    } else if (item.kind === 'chest') {
      this.openChest();
    }
  }

  private openChest(): void {
    this.sound.playChest();
    const rawUpgradable = UPGRADE_ITEM_IDS.filter((id) => this.isRelicEligibleForPool(id));
    const nonBanned = this.bannedArchetype
      ? rawUpgradable.filter((id) => UPGRADE_ITEM_CONFIGS[id].archetype !== this.bannedArchetype)
      : rawUpgradable;
    const upgradable = nonBanned.length > 0 ? nonBanned : rawUpgradable;

    if (upgradable.length > 0) {
      const chestRng = this.forkRng(
        `loot:chest:${this.stage.stageNumber}:${this.getCurrentRoom().key}:${++this.rngCounters.chest}`
      );
      // V1.4 宝箱统一接入定向权重（誓约 + 已持有深化 + 协同临门），告别纯均匀盲抽
      let totalW = 0;
      const weights = upgradable.map((id) => {
        const curLv = this.player.upgrades[id] ?? 0;
        const hint = this.computeSynergyHint(id);
        let w = this.getVowItemWeight(id);
        if (curLv > 0) w *= 1.8;
        if (hint?.state === 'ready') w *= 2.6;
        else if (hint?.state === 'missing') w *= 1.4;
        totalW += w;
        return w;
      });
      let roll = chestRng.next() * totalW;
      let picked = upgradable[0];
      for (let i = 0; i < upgradable.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          picked = upgradable[i];
          break;
        }
      }
      this.player.upgrades[picked] += 1;
      this.applyItemUpgradeEffects(picked);
      const cfg = UPGRADE_ITEM_CONFIGS[picked];
      const lv = this.player.upgrades[picked];
      const msg = `宝箱开启：获得【${cfg.name} Lv.${lv}】！`;
      this.spawnFloatingText(this.player.x, this.player.y - 30, msg, '#ffd166', 1.3);
      this.callbacks.onChestOpened(msg);
      this.sayCat('喵!开宝箱咯!');
    } else {
      const healAmt = this.applyVowHeal(45);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
      this.gainXp(45);
      const msg = `宝箱开启：回复 ${healAmt} 生命并获得大量经验！`;
      this.spawnFloatingText(this.player.x, this.player.y - 30, msg, '#ffd166', 1.25);
      this.callbacks.onChestOpened(msg);
    }
    const curRoom = this.getCurrentRoom();
    if (curRoom.type === 'treasure') {
      const bpRng = this.forkRng(
        `loot:blueprint:chest:${this.stage.stageNumber}:${curRoom.key}:${this.rngCounters.chest}`
      );
      if (bpRng.next() < 0.35) {
        this.grantTechBlueprint(1, '开启宝箱房');
      }
    }
    if (curRoom.type === 'treasure' || curRoom.type === 'secret') {
      const fishChestRng = this.forkRng(`loot:fish:chest:${this.stage.stageNumber}:${curRoom.key}:${this.rngCounters.chest}`);
      if (fishChestRng.next() < 0.15) {
        this.grantDriedFish(1, '宝箱暗格');
      }
    }
    this.saveCurrentRun();
  }

  private gainXp(amount: number): void {
    const xpMult =
      (1 + (this.metaSave.talents.meta_xp ?? 0) * 0.12) *
      (1 + this.player.upgrades.greed_curse * 0.55) *
      (1 + (this.player.upgrades.starlight_lens ?? 0) * 0.15);
    this.player.xp += Math.round(amount * xpMult);
    // 升级不再打断战斗：先记入待选，等房间清理后再统一三选一
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      // V1.2 难度重构 A：拉陡 5 级后升级曲线，延后成型节点但不砍构筑上限
      this.player.xpToNext = Math.round(28 + this.player.level * 22 + Math.pow(this.player.level, 1.65) * 7);
      this.player.pendingLevelUps = (this.player.pendingLevelUps ?? 0) + 1;
    }
    this.tryOpenPendingLevelUps();
  }

  /** R4/R6 计算三选一卡片的四态精简协同提示（委托 draftSystem.ts） */
  private computeSynergyHint(itemId: UpgradeItemId): UpgradeOption['synergyHint'] {
    return computeDraftSynergyHint(itemId, this.player.upgrades, this.activeSynergyIds);
  }

  /** R4/V1.3 按当前誓约计算道具抽样权重（委托 draftSystem.ts） */
  private getVowItemWeight(itemId: UpgradeItemId): number {
    return getDraftVowItemWeight(itemId, this.activeVowId);
  }

  /** V1.4/V1.5 五层定向构筑抽卡引擎（委托 draftSystem.ts） */
  private generateUpgradeOptions(isReroll = false): UpgradeOption[] {
    const levelRng = this.forkRng(
      `levelup:${this.player.level}:${this.levelRerollCount}:${++this.rngCounters.levelup}`
    );
    const ownedRelicCount = UPGRADE_ITEM_IDS.reduce(
      (acc, id) => acc + ((this.player.upgrades[id] ?? 0) > 0 ? 1 : 0),
      0
    );
    const isFirstCombatDraft =
      (this.metaSave.runsPlayed ?? 0) === 0 &&
      (this.metaSave.victories ?? 0) === 0 &&
      this.player.level <= 2 &&
      ownedRelicCount === 0;
    return generateDirectedUpgradeOptions(
      {
        upgrades: this.player.upgrades,
        activeSynergyIds: this.activeSynergyIds,
        activeVowId: this.activeVowId,
        bannedArchetype: this.bannedArchetype,
        lastOfferedItemIds: this.lastOfferedItemIds,
        scrappedRelicIds: this.scrappedRelicIds,
        itemSkipCounts: this.itemSkipCounts,
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        playerLevel: this.player.level,
        isReroll,
        isFirstCombatDraft,
        isItemUnlocked: (id) => this.isItemUnlocked(id)
      },
      levelRng
    );
  }

  // === 特效与飘字（O(1) swap-pop 原地回收，避免大量粒子 splice 造成的数组搬移）===
  private updateEffects(dt: number): void {
    const lightnings = this.lightnings;
    for (let i = lightnings.length - 1; i >= 0; i--) {
      lightnings[i].timer -= dt;
      if (lightnings[i].timer <= 0) {
        lightnings[i] = lightnings[lightnings.length - 1];
        lightnings.pop();
      }
    }

    const novas = this.novas;
    for (let i = novas.length - 1; i >= 0; i--) {
      novas[i].timer -= dt;
      if (novas[i].timer <= 0) {
        novas[i] = novas[novas.length - 1];
        novas.pop();
      }
    }

    const pawPrints = this.catPawPrints;
    for (let i = pawPrints.length - 1; i >= 0; i--) {
      pawPrints[i].timer -= dt;
      if (pawPrints[i].timer <= 0) {
        pawPrints[i] = pawPrints[pawPrints.length - 1];
        pawPrints.pop();
      }
    }
    this.decals.update(dt);

    const slashArcs = this.slashArcs;
    for (let i = slashArcs.length - 1; i >= 0; i--) {
      slashArcs[i].timer -= dt;
      if (slashArcs[i].timer <= 0) {
        slashArcs[i] = slashArcs[slashArcs.length - 1];
        slashArcs.pop();
      }
    }

    const particles = this.particles;
    const defaultDecay = Math.exp(-5 * dt);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) {
        p.vy += p.gravity * dt;
      }
      const decay = p.drag === undefined || p.drag === 5 ? defaultDecay : Math.exp(-p.drag * dt);
      p.vx *= decay;
      p.vy *= decay;
      p.life -= dt;
      if (p.life <= 0) {
        particles[i] = particles[particles.length - 1];
        particles.pop();
      }
    }

    const floatingTexts = this.floatingTexts;
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts[i] = floatingTexts[floatingTexts.length - 1];
        floatingTexts.pop();
      }
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    if (this.particles.length > 350) {
      this.particles.splice(0, this.particles.length - 320);
    }
    for (let i = 0; i < count; i++) {
      const angle = this.vfxRng.next() * Math.PI * 2;
      const spd = speed * (0.4 + this.vfxRng.next() * 0.7);
      const maxLife = 0.25 + this.vfxRng.next() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.floor(this.vfxRng.next() * 4),
        color,
        life: maxLife,
        maxLife
      });
    }
  }

  /**
   * 生成细腻的分层命中粒子：定向拉伸火花 + 瞬时十字斩击闪光 + 暴击/格挡冲击环 + 击退脚下尘雾
   */
  private spawnHitImpact(
    x: number,
    y: number,
    dirAngle: number,
    color: string,
    isCrit: boolean,
    blocked: boolean,
    heavyKnockback: boolean
  ): void {
    if (this.particles.length > 340) {
      this.particles.splice(0, this.particles.length - 300);
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: isCrit ? 16 : blocked ? 11 : 10,
      color: isCrit ? '#fff3b0' : blocked ? '#cfe5ff' : '#ffffff',
      life: isCrit ? 0.11 : 0.08,
      maxLife: isCrit ? 0.11 : 0.08,
      kind: 'slash_mark',
      angle: dirAngle + (this.vfxRng.next() - 0.5) * 0.45,
      additive: true
    });

    const sparkCount = isCrit ? 9 : blocked ? 6 : 5;
    const spread = blocked ? 1.5 : 0.85;
    const baseAng = blocked ? dirAngle + Math.PI : dirAngle;
    for (let i = 0; i < sparkCount; i++) {
      const ang = baseAng + (this.vfxRng.next() - 0.5) * spread;
      const spd = (isCrit ? 260 : 190) * (0.55 + this.vfxRng.next() * 0.65);
      const maxLife = (isCrit ? 0.22 : 0.16) + this.vfxRng.next() * 0.08;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isCrit ? 2.2 : 1.7,
        color: i === 0 ? '#ffffff' : color,
        life: maxLife,
        maxLife,
        kind: 'spark',
        length: isCrit ? 13 : 9,
        drag: 8.5,
        additive: true
      });
    }

    if (isCrit || blocked) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: isCrit ? 2.2 : 1.6,
        color: isCrit ? '#ffd166' : '#a8d5ff',
        life: 0.18,
        maxLife: 0.18,
        kind: 'ring',
        maxRadius: isCrit ? 34 : 22,
        additive: true
      });
    }

    if (heavyKnockback) {
      for (let d = 0; d < 3; d++) {
        const ang = dirAngle + Math.PI + (this.vfxRng.next() - 0.5) * 1.1;
        const spd = 28 + this.vfxRng.next() * 40;
        this.particles.push({
          x: x + (this.vfxRng.next() - 0.5) * 8,
          y: y + 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 8,
          size: 4 + this.vfxRng.next() * 3,
          color: '#b8b2a6',
          life: 0.24,
          maxLife: 0.24,
          kind: 'smoke',
          drag: 4.5
        });
      }
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    // 玩家关闭伤害数字时，仅保留中文状态提示（如 格挡! / 眩晕!），隐藏纯数字跳字
    if (!this.settings.showDamageNumbers && /^[+\-]?\d+$/.test(text.trim())) {
      return;
    }
    if (this.floatingTexts.length > 90) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      x,
      y,
      vy: -36,
      text,
      color,
      scale,
      life: 0.65,
      maxLife: 0.65
    });
  }

  /**
   * 统一 4 档分级打击反馈总线（micro / small / medium / large）
   * 集中管理分层顿帧（带高频节流防卡顿）、trauma² 震屏、定向镜头冲击与暴击微缩放
   */
  private feedback(
    tier: 'micro' | 'small' | 'medium' | 'large',
    x: number,
    y: number,
    color?: string,
    dirX = 0,
    dirY = 0
  ): void {
    const shakeMult = Math.max(0, this.settings.screenShake);
    const applyPunch = (mag: number) => {
      if (shakeMult <= 0 || (dirX === 0 && dirY === 0)) return;
      this.camPunchX = Math.max(-12, Math.min(12, this.camPunchX + dirX * mag * shakeMult));
      this.camPunchY = Math.max(-12, Math.min(12, this.camPunchY + dirY * mag * shakeMult));
    };

    if (tier === 'micro') {
      this.addTrauma(0.08);
      applyPunch(2.6);
      const now = performance.now();
      if (now - this.lastMicroHitStopMs >= 55) {
        this.lastMicroHitStopMs = now;
        this.addHitStop(0.016);
      }
      return;
    }
    if (tier === 'small') {
      this.addTrauma(0.16);
      applyPunch(4.2);
      this.addHitStop(0.026);
      if (color) this.spawnParticles(x, y, color, 4, 85);
      return;
    }
    if (tier === 'medium') {
      this.addTrauma(0.34);
      applyPunch(6.5);
      this.hitZoom = Math.min(0.016, Math.max(this.hitZoom, 0.009 * shakeMult));
      this.addHitStop(0.044);
      if (color) this.spawnParticles(x, y, color, 8, 130);
      return;
    }
    this.addTrauma(0.64);
    applyPunch(9.5);
    this.hitZoom = Math.min(0.022, Math.max(this.hitZoom, 0.015 * shakeMult));
    this.addHitStop(0.082);
    if (color) this.spawnParticles(x, y, color, 14, 175);
  }

  private addTrauma(amount: number): void {
    if (this.settings.screenShake <= 0) return;
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  private addHitStop(durationSec: number): void {
    if (durationSec <= 0) return;
    const deadline = performance.now() + durationSec * 1000;
    this.hitStopUntilMs = Math.max(this.hitStopUntilMs, deadline);
  }

  private addShake(duration: number, intensity: number): void {
    if (this.settings.screenShake <= 0) return;
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * this.settings.screenShake);
    // 将旧式震屏调用同步映射至 trauma² 曲线，兼顾柔和衰减
    this.addTrauma(Math.min(0.55, intensity * 0.065));
  }

  /** V1.5/V1.6 异步预加载双新怪与第 10 层裂穹盲主 4 帧高清图集 */
  private preloadV15EnemyAtlases(): void {
    if (typeof Image === 'undefined') return;
    (['burrow_worm', 'tether_prism'] as const).forEach((id) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = V15_ENEMY_ATLAS_URIS[id];
      this.v15EnemyAtlases[id] = img;
    });
    const valgothImg = new Image();
    valgothImg.decoding = 'async';
    valgothImg.src = V16_VALGOTH_URIS.bossAtlas;
    this.v15EnemyAtlases.boss_valgoth = valgothImg;
  }

  /** V1.5/V1.6 绘制 4 帧高清图集（支持受击离屏白闪合成与挤压/倾斜） */
  private drawV15EnemyAtlasFrame(
    ctx: CanvasRenderingContext2D,
    id: 'burrow_worm' | 'tether_prism' | 'boss_valgoth',
    frameIndex: number,
    x: number,
    y: number,
    drawSize: number,
    flipX: boolean,
    flash: boolean,
    tilt: number,
    squashX: number,
    squashY: number,
    anchorY: number,
    flashColor: string
  ): boolean {
    const img = this.v15EnemyAtlases[id];
    if (!img || !img.complete || img.naturalWidth < 128) return false;
    const fw = Math.floor(img.naturalWidth / 4);
    const fh = img.naturalHeight;
    const sx = (Math.max(0, Math.floor(frameIndex)) % 4) * fw;
    ctx.save();
    ctx.translate(x, y);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.scale((flipX ? -1 : 1) * squashX, squashY);
    const dx = -drawSize * 0.5;
    const dy = -drawSize * anchorY;
    if (flash && typeof document !== 'undefined') {
      if (!this.v15EnemyFlashCanvas) {
        this.v15EnemyFlashCanvas = document.createElement('canvas');
      }
      if (this.v15EnemyFlashCanvas.width !== fw || this.v15EnemyFlashCanvas.height !== fh) {
        this.v15EnemyFlashCanvas.width = fw;
        this.v15EnemyFlashCanvas.height = fh;
      }
      const fctx = this.v15EnemyFlashCanvas.getContext('2d');
      if (fctx) {
        fctx.clearRect(0, 0, fw, fh);
        fctx.globalCompositeOperation = 'source-over';
        fctx.drawImage(img, sx, 0, fw, fh, 0, 0, fw, fh);
        fctx.globalCompositeOperation = 'source-in';
        fctx.fillStyle = flashColor;
        fctx.fillRect(0, 0, fw, fh);
        fctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.v15EnemyFlashCanvas, 0, 0, fw, fh, dx, dy, drawSize, drawSize);
      } else {
        ctx.drawImage(img, sx, 0, fw, fh, dx, dy, drawSize, drawSize);
      }
    } else {
      ctx.drawImage(img, sx, 0, fw, fh, dx, dy, drawSize, drawSize);
    }
    ctx.restore();
    return true;
  }

  // === HUD 状态广播 ===
  private emitHud(): void {
    if (this.phase === 'lobby') {
      this.callbacks.onHudUpdate({
        phase: 'lobby',
        elapsedSeconds: 0,
        stageNumber: 1,
        stageName: '星烬营地',
        roomType: 'start',
        roomCleared: true,
        clearedCount: 0,
        totalCombatAndBossRooms: 0,
        minimapRooms: [],
        hp: Math.ceil(this.player.hp),
        maxHp: this.player.maxHp,
        xp: 0,
        xpToNext: 20,
        level: 1,
        kills: 0,
        totalDamage: 0,
        upgrades: [],
        bossAlert: null,
        activeBoss: null,
        lobbyHeroId: this.selectedHeroId,
        lobbyCatVariant: this.selectedCatVariant,
        lobbyPrompt: this.currentLobbyPrompt,
        isBossRush: false,
        bossRushWave: 0,
        bossRushTotal: this.bossRushTotal,
        bossRushBestSec: this.metaSave.bestBossRushSec ?? 0,
        bossRushBest10Sec: this.metaSave.bestBossRush10Sec ?? 0,
        valgothDefeated: false,
        bossRushCanExtend10: false
      });
      return;
    }

    const room = this.getCurrentRoom();
    const allRooms = Object.values(this.stage.rooms);
    const combatOrBoss = allRooms.filter((r) => r.type === 'combat' || r.type === 'boss');
    const clearedCount = combatOrBoss.filter((r) => r.cleared).length;

    // 计算小地图可见房间（已访问的房间 + 其紧邻房间）
    const visibleKeys = new Set<string>();
    for (const r of allRooms) {
      if (r.visited) {
        visibleKeys.add(r.key);
        if (r.doors.up) visibleKeys.add(roomKey(r.gx, r.gy - 1));
        if (r.doors.down) visibleKeys.add(roomKey(r.gx, r.gy + 1));
        if (r.doors.left) visibleKeys.add(roomKey(r.gx - 1, r.gy));
        if (r.doors.right) visibleKeys.add(roomKey(r.gx + 1, r.gy));
      }
    }

    const minimapRooms: MinimapRoomInfo[] = Array.from(visibleKeys)
      .map((k) => this.stage.rooms[k])
      .filter((r): r is RoomData => Boolean(r))
      .map((r) => ({
        gx: r.gx,
        gy: r.gy,
        type: r.type,
        visited: r.visited,
        cleared: r.cleared,
        isCurrent: r.key === room.key,
        doors: r.doors,
        // 未探索的房间不显示房型（首领房、渎神密室与渎神宝库除外）
        hiddenType: !r.visited && r.type !== 'boss' && r.type !== 'cursed' && r.type !== 'vault',
        locked: Boolean(r.locked) && !r.visited
      }));

    const boss = this.enemies.find((e) => e.isBoss);
    const bossTitle = boss
      ? (ENEMY_CONFIGS[boss.configId]?.name ?? getStageEncounterConfig(this.stage.stageNumber).bossConfig.name)
      : '';

    const upgrades = UPGRADE_ITEM_IDS.filter((id) => this.player.upgrades[id] > 0).map((id) => ({
      id,
      name: UPGRADE_ITEM_CONFIGS[id].name,
      icon: UPGRADE_ITEM_CONFIGS[id].icon,
      level: this.player.upgrades[id],
      gilded: this.gildedRelicIds.has(id),
      archetype: UPGRADE_ITEM_CONFIGS[id].archetype
    }));

    const playerStatuses: NonNullable<HudSnapshot['playerStatuses']> = [];
    if (this.emberTempShield > 0) {
      playerStatuses.push({
        id: 'shield',
        label: `护盾 +${Math.ceil(this.emberTempShield)}`,
        tone: 'shield',
        icon: 'shield',
        tooltip: '烬火临时护盾：优先吸收即将受到的伤害'
      });
    }
    if (this.heroGuardTimer > 0) {
      playerStatuses.push({
        id: 'guard',
        label: '举盾格挡',
        tone: 'shield',
        icon: 'shield',
        timerText: `${this.heroGuardTimer.toFixed(1)}s`,
        tooltip: '守誓举盾生效中：正面格挡与高额减伤'
      });
    }
    if (this.dashTimer > 0) {
      playerStatuses.push({
        id: 'dash',
        label: '冲刺',
        tone: 'buff',
        icon: 'speed',
        tooltip: '冲刺机动中：无视丝网减速'
      });
    }
    if ((this.player.calmTimer ?? 0) > 0) {
      playerStatuses.push({
        id: 'calm',
        label: '澄明定心',
        tone: 'buff',
        icon: 'sanity',
        timerText: `${Math.ceil(this.player.calmTimer ?? 0)}s`,
        tooltip: '免疫掉 San，受到伤害 -15%'
      });
    }
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      playerStatuses.push({
        id: 'rage',
        label: '余烬狂怒',
        tone: 'buff',
        icon: 'ember',
        timerText: `${(this.player.hurtRageTimer ?? 0).toFixed(1)}s`,
        tooltip: '受击触发狂怒增伤'
      });
    }
    if (this.isCatResonanceActive()) {
      playerStatuses.push({
        id: 'cat_res',
        label: '猫灵共鸣',
        tone: 'buff',
        icon: 'cat',
        tooltip: '叛逆喵裔之眷已激活'
      });
    }
    if (this.playerTideSlowTimer > 0) {
      playerStatuses.push({
        id: 'tide_slow',
        label: '潮汐迟缓',
        tone: 'debuff',
        icon: 'speed',
        timerText: `${this.playerTideSlowTimer.toFixed(1)}s`,
        tooltip: '移速暂时降低'
      });
    }
    if (this.playerInSilk && this.dashTimer <= 0) {
      playerStatuses.push({
        id: 'silk_slow',
        label: '丝网缠足',
        tone: 'debuff',
        icon: 'vault',
        tooltip: '处于减速丝网中，移速 -22%（猫扑/冲刺可挣脱）'
      });
    }
    const sanTierNow = this.getSanityTier();
    if (sanTierNow === 'shattered') {
      playerStatuses.push({
        id: 'san_shat',
        label: '心智溃散',
        tone: 'debuff',
        icon: 'haunt',
        tooltip: '每 4 秒心悸扣 3 血，受伤 +20%，按 C 喂猫稳住心神！'
      });
    } else if (sanTierNow === 'frayed') {
      playerStatuses.push({
        id: 'san_fray',
        label: '心智失衡',
        tone: 'warn',
        icon: 'sanity',
        tooltip: '受伤 +20%，回复效率 -25%（暴击率 +8%）'
      });
    } else if (sanTierNow === 'uneasy') {
      playerStatuses.push({
        id: 'san_uneasy',
        label: '心智躁动',
        tone: 'warn',
        icon: 'sanity',
        tooltip: '暴击率 +8%，敌方弹速 +8%'
      });
    }
    const curseCnt = this.getCurseCount();
    if (curseCnt > 0) {
      playerStatuses.push({
        id: 'curse',
        label: `诅咒 ×${curseCnt}`,
        tone: 'debuff',
        icon: 'cursed',
        tooltip: `当前持有 ${curseCnt} 件诅咒圣物`
      });
    }

    const bossStatuses: Array<{ label: string; tone: 'buff' | 'debuff' | 'warn' | 'shield' }> = [];
    if (boss) {
      if (boss.wardActive) bossStatuses.push({ label: '护膜减伤', tone: 'shield' });
      if ((boss.phase2InvulnTimer ?? 0) > 0) bossStatuses.push({ label: '转阶段', tone: 'warn' });
      if (boss.stunned || (boss.paralyzeTimer ?? 0) > 0) bossStatuses.push({ label: '眩晕瘫痪', tone: 'buff' });
      if ((boss.shockVulnTimer ?? 0) > 0 || (boss.starMarkTimer ?? 0) > 0) bossStatuses.push({ label: '易伤', tone: 'buff' });
      if ((boss.burnTimer ?? 0) > 0) bossStatuses.push({ label: '灼烧', tone: 'debuff' });
      if ((boss.slowTimer ?? 0) > 0) bossStatuses.push({ label: '霜迟缓', tone: 'debuff' });
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      elapsedSeconds: this.elapsedSeconds,
      stageNumber: this.stage.stageNumber,
      stageName: this.stage.stageName,
      roomType: room.type,
      roomCleared: room.cleared,
      clearedCount,
      totalCombatAndBossRooms: combatOrBoss.length,
      minimapRooms,
      heroId: this.player.heroId,
      shield: Math.max(0, Math.round(this.emberTempShield)),
      playerStatuses,
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      xp: this.player.xp,
      xpToNext: this.player.xpToNext,
      level: this.player.level,
      kills: this.player.kills,
      totalDamage: this.player.totalDamageDealt,
      upgrades,
      bossAlert: this.bossAlertText,
      catResonanceActive: this.isCatResonanceActive(),
      curseCount: this.getCurseCount(),
      bossEchoes: [...this.bossEchoes],
      gold: this.player.gold ?? 0,
      keys: this.player.keys ?? 0,
      pendingLevelUps: this.player.pendingLevelUps ?? 0,
      skill: {
        name: this.getHeroConfig().skillName,
        cooldown: this.heroSkillCd,
        maxCooldown: Math.max(
          0.8,
          this.getHeroConfig().skillCooldown * Math.pow(0.7, this.player.upgrades.overclock_core ?? 0) * this.getVowSkillCdMult()
        )
      },
      catSkill: {
        name: '猫扑',
        cooldown: this.catSkillCd,
        maxCooldown: this.getCatSkillMaxCd()
      },
      techSkill: {
        active: TechSystem.hasAnyTechRelic(this.player.upgrades),
        name: '禁械脉冲',
        cooldown: this.techSkillCd,
        maxCooldown: Math.max(
          2.5,
          GameEngine.TECH_SKILL_COOLDOWN * Math.pow(0.7, this.player.upgrades.overclock_core ?? 0) * this.getVowSkillCdMult()
        )
      },
      alignment: (() => {
        const info = this.eldritchSystem.getTierInfo();
        return {
          pct: Math.round(this.eldritchSystem.alignment),
          tier: info.tier,
          name: info.name,
          desc: info.shortDesc,
          color: info.color
        };
      })(),
      roomObjective: this.getRoomObjectiveHudText(),
      synergies: SYNERGY_CONFIGS.filter((s) => this.activeSynergyIds.includes(s.id)).map((s) => s.name),
      stageModifier: this.stageModifier?.name ?? null,
      runSeed: this.runSeed,
      isDailyRun: this.isDailyRun,
      activeVow: (() => {
        const v = VOW_CONFIGS[this.activeVowId];
        return { id: v.id, name: v.name, color: v.color, shortDesc: v.shortDesc, tier: this.vowTier };
      })(),
      ascensionLevel: this.ascensionLevel,
      valgothStrikeCount: this.valgothStrikeCount,
      damageBreakdown: { ...this.damageBreakdown },
      isBossRush: this.isBossRush,
      bossRushWave: this.isBossRush ? this.bossRushWave : 0,
      bossRushTotal: this.bossRushTotal,
      bossRushBestSec: this.metaSave.bestBossRushSec ?? 0,
      bossRushBest10Sec: this.metaSave.bestBossRush10Sec ?? 0,
      valgothDefeated: this.valgothDefeated,
      bossRushCanExtend10: this.bossRushCanExtend10,
      bannedArchetype: this.bannedArchetype
        ? {
            id: this.bannedArchetype,
            name: ARCHETYPE_META[this.bannedArchetype].name,
            color: ARCHETYPE_META[this.bannedArchetype].color
          }
        : null,
      tideState: this.isTideStage()
        ? {
            phase: this.tidePhase,
            timer: this.tideTimer,
            duration: this.getTidePhaseDuration(this.tidePhase)
          }
        : null,
      cocoonState:
        this.isCocoonStage() && (this.cocoonSealActive || this.cocoonSealed)
          ? {
              active: this.cocoonSealActive,
              sealed: this.cocoonSealed,
              timer: this.cocoonSealTimer,
              hp: this.cocoonSealHp,
              maxHp: this.cocoonSealMaxHp
            }
          : null,
      alignmentInverted: this.stage.stageNumber === 9 || this.stage.theme === 'dreamcore',
      catVariant: this.selectedCatVariant,
      catNestInteracted: (this.metaSave.catPetCount ?? 0) > 0,
      observatorySpared: this.observatorySpared,
      techItemCount: TECH_ITEM_IDS.reduce((acc, tid) => acc + ((this.player.upgrades[tid] ?? 0) > 0 ? 1 : 0), 0),
      hasTechSynergy: this.activeSynergyIds.some(
        (id) => id === 'star_coil_grid' || id === 'singularity_rail' || id === 'ninth_eye_protocol'
      ),
      endingsUnlocked: [...(this.metaSave.endingsUnlocked ?? [])],
      canReforgeVow:
        (this.phase === 'act1_clear' || this.phase === 'act2_clear') &&
        this.actVowReforgedStage !== this.stage.stageNumber,
      buildTags: this.computeBuildTags(),
      driedFish: this.player.driedFish ?? 0,
      sanity: this.getSanityValue(),
      sanityTier: this.getSanityTier(),
      calmActive: (this.player.calmTimer ?? 0) > 0,
      combatVariantBadge: this.roomVariants.getHudBadge(),
      hauntBadges: this.hauntSystem.getHudItems(),
      gameMode: this.gameMode,
      randomModeUnlocked: this.isRandomModeUnlocked(),
      chaosTierUnlocked: this.isChaosTierUnlocked(),
      randomArenaTag: this.activeBossArenaTag || undefined,
      activeMutators: this.activeBossMutators.map((m) => ({
        name: BOSS_MUTATOR_DEFS[m].name,
        color: BOSS_MUTATOR_DEFS[m].color
      })),
      ftueHint: this.getActiveFtueHint(),
      chaosLayer: this.isChaosRun() ? this.stage.stageNumber : undefined,
      chaosMaxLayer: this.isChaosRun() ? CHAOS_MAX_STAGE : undefined,
      c6ChoicePending: this.c6ChoicePending,
      trinityEnding: this.lastTrinityEnding,
      trinityEndingsUnlocked: [...(this.metaSave.trinityEndings ?? [])],
      activeBoss: boss
        ? {
            name: bossTitle,
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
            subtitle: (() => {
              const base = this.isChaosRun()
                ? (CHAOS_STAGE_NAMES[this.stage.stageNumber] ?? `混沌 C${this.stage.stageNumber}`)
                : this.gameMode === 'random' && this.activeBossArenaTag
                ? this.activeBossArenaTag
                : `第 ${this.stage.stageNumber} 层 · 守关首领`;
              const hint = this.bossArenas.getArenaHintLabel(this.tidePhase, boss.wardActive);
              return hint ? `${base} · ${hint}` : base;
            })(),
            statuses: bossStatuses
          }
        : null,
      lobbyHeroId: this.selectedHeroId,
      lobbyCatVariant: this.selectedCatVariant,
      lobbyPrompt: this.currentLobbyPrompt
    });
  }

  // === 房间地牢渲染 ===
  private render(): void {
    const targetDpr = this.getActiveDpr();
    if (Math.abs(targetDpr - this.currentDpr) > 0.01) {
      this.handleResize();
    }
    this.ctx.setTransform(this.currentDpr, 0, 0, this.currentDpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    if (this.phase === 'lobby') {
      this.renderLobby();
      return;
    }
    const ctx = this.ctx;

    const theme = this.stage.theme;
    const wallPal = THEME_WALL_PALETTES[theme];
    const room = this.getCurrentRoom();

    // 房间外虚空背景（猫猫房切换柔和莓紫梦境背景）
    ctx.fillStyle = room.type === 'cat_den' ? CAT_DEN_VOID_BG : wallPal.voidBg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const traumaPower = this.trauma * this.trauma * Math.max(0, this.settings.screenShake);
    const traumaX = traumaPower > 0.001 ? Math.sin(this.traumaTime * 1.7) * 9 * traumaPower : 0;
    const traumaY = traumaPower > 0.001 ? Math.sin(this.traumaTime * 2.3) * 6.5 * traumaPower : 0;
    const shakeX = traumaX + this.camPunchX + (this.shakeTimer > 0 ? (this.vfxRng.next() - 0.5) * this.shakeIntensity * 0.6 : 0);
    const shakeY = traumaY + this.camPunchY + (this.shakeTimer > 0 ? (this.vfxRng.next() - 0.5) * this.shakeIntensity * 0.6 : 0);
    const effectiveScale = this.worldScale * (1 + this.hitZoom);

    ctx.save();
    ctx.translate(Math.round(this.viewW / 2), Math.round(this.viewH / 2 + this.camOffsetY));
    ctx.scale(effectiveScale, effectiveScale);
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(-this.camY + shakeY));

    // 1. 房间石砖地面（严格铺在房间范围内）
    let pattern = this.groundPatterns.get(theme);
    if (!pattern) {
      const created = ctx.createPattern(getGroundTileCanvas(theme), 'repeat');
      if (created) {
        this.groundPatterns.set(theme, created);
        pattern = created;
      }
    }

    const halfW = room.width / 2;
    const halfH = room.height / 2;
    const nowSec = performance.now() / 1000;
    const isCatDen = room.type === 'cat_den';

    if (isCatDen) {
      renderCatDenFloorAndProps(ctx, room, nowSec);
    } else if (theme === 'crypt' && this.renderCryptV4Floor(ctx, room)) {
      // 幽暗石窟 V4 破损石板与中央铜纹罗盘法阵已绘制
    } else if (isExtraThemeV4(theme) && this.renderExtraThemeV4Floor(ctx, room, theme)) {
      // 第 2/3/4 层（寒霜骨牢 / 深渊魔殿 / 群星裂隙）V4 主题地板与墙角 AO 已绘制
    } else {
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(-halfW, -halfH, room.width, room.height);
      } else {
        ctx.fillStyle = '#252136';
        ctx.fillRect(-halfW, -halfH, room.width, room.height);
      }
      // 1.5 房间内墙 AO 柔和阴影与复古装饰贴花（碎砖、小骨、苔藓、符文圆阵）
      this.renderRoomFloorDecals(ctx, room, wallPal);
    }

    // 1.8 V1.9.2 动态战斗地面残痕（严格位于地板之后、石墙/陷阱/实体/弹幕之前）
    if (!isCatDen) {
      this.decals.renderFloorDecals(ctx, this.settings.reduceFlash);
    }

    // 2. V4.0a 起点房操作指引已统一收敛至底部无阻塞 #ftue-toast-bar（按 5 拍逐步引导并持久化销账，避免与场景文字重叠）

    // 3. 房间石墙与四向大门（立体砖砌、壁灯火把、石拱门与锁门铁栅）
    this.renderRoomWallsAndDoors(ctx, room, wallPal, nowSec);
    if (
      room.cleared &&
      !room.hasPortal &&
      this.stage.stageNumber === 1 &&
      (room.type === 'start' || this.player.kills <= 14)
    ) {
      renderExitDoorGuides(ctx, room, nowSec, this.settings.reduceFlash);
    }

    // 3.5 地面伸缩尖刺陷阱与奇遇祭坛/猫窝中心装置
    this.renderRoomTraps(ctx, room);
    this.renderRoomCenterFeature(ctx, room, nowSec);
    if (this.valgothArena.active) {
      renderValgothArenaFloor(ctx, this.valgothArena, room.width / 2, room.height / 2, nowSec);
    }
    // V3.0 非矩形房型地面轮廓层 + S1~S9 Boss 专属剧场地面层
    if (!isCatDen && room.archetype) {
      const onDais = isPointOnCentralDais(this.player.x, this.player.y, room.archetype, room.width, room.height);
      renderRoomArchFloor(ctx, room.archetype, room.width, room.height, theme, nowSec, onDais);
    }
    if (this.bossArenas.activeBossId) {
      const renderBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
      this.bossArenas.renderFloor(ctx, room.width, room.height, renderBoss, this.tidePhase, this.eldritchSystem.alignment);
    }
    if (this.trinityBosses.activeBossId) {
      this.trinityBosses.renderFloor(ctx, nowSec, room.width, room.height);
    }
    // V2.0 地面机关层（钟摆轨道/崩落裂隙/篝火阵）+ 古神预警红环/激光 + 机制道具地面光环
    this.roomVariants.renderFloor(ctx, room.width, room.height);
    if (this.roomMechanics.activeMechanic) {
      this.roomMechanics.renderFloor(ctx, this.enemies, nowSec);
    }
    this.hauntSystem.renderFloor(ctx);
    this.v2RelicRuntime.renderFloor(ctx, this.player.x, this.player.y, this.player.upgrades.magnet_watch ?? 0);
    this.v21RelicRuntime.renderFloor(
      ctx,
      this.player.upgrades,
      this.gildedRelicIds,
      this.cat.x,
      this.cat.y,
      this.player.x,
      this.player.y
    );

    // 4. 房间内部可碰撞掩体障碍物（石柱、火盆、可破坏木箱）
    this.renderRoomObstacles(ctx, room, wallPal);

    // 5. 下一层传送门（击败本层 Boss 后生成于中央）
    if (room.hasPortal) {
      this.renderStagePortal(ctx, nowSec);
    }

    // 6. 星烬爆炸火环（渐变冲击波 + 同色径向光晕 + 外散火星锐芒，告别生硬粗圆圈与硬塞橙盘）
    for (const nova of this.novas) {
      const progress = Math.max(0, Math.min(1, 1 - nova.timer / Math.max(0.01, nova.maxTimer)));
      const ease = 1 - Math.pow(1 - progress, 2.4);
      const r = Math.max(6, nova.maxRadius * (0.18 + 0.82 * ease));
      const fade = Math.pow(1 - progress, 1.35);
      const color = nova.color || '#ff8a3d';
      ctx.save();
      ctx.translate(nova.x, nova.y);
      ctx.globalCompositeOperation = 'lighter';

      // (a) 柔和同色径向能量扩散光池（V1.5 离屏缓存光晕）
      drawCachedRingGlow(ctx, 0, 0, r * 1.08, color, fade * 0.28);

      // (b) 渐薄的主冲击波光弧（外宽柔边 + 内细炽芯）
      ctx.globalAlpha = fade * 0.72;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, 5.2 * (1 - progress * 0.72));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.8;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = Math.max(0.8, 1.8 * (1 - progress * 0.65));
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, r - 3 * (1 - progress)), 0, Math.PI * 2);
      ctx.stroke();

      // (c) 8 道沿外围迸发的短促碎芒火花（确定性相位，零 Math.random）
      const seed = (nova.x * 0.13 + nova.y * 0.07) % (Math.PI * 2);
      const rayLen = Math.max(3, 12 * (1 - progress * 0.7));
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 1.6 * (1 - progress * 0.6);
      ctx.lineCap = 'round';
      ctx.globalAlpha = fade * 0.68;
      for (let i = 0; i < 8; i++) {
        const a = seed + (i / 8) * Math.PI * 2 + progress * 0.25;
        const r0 = Math.max(2, r - rayLen * 0.35);
        const r1 = r + rayLen * (i % 2 === 0 ? 0.95 : 0.6);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6.5 猫扑落地金色肉球爪印光环
    for (const paw of this.catPawPrints) {
      const progress = 1 - paw.timer / paw.maxTimer;
      const alpha = Math.max(0, 1 - progress) * 0.88;
      ctx.save();
      ctx.translate(paw.x, paw.y);
      ctx.globalAlpha = alpha;

      // 外圈金色波纹光环
      ctx.strokeStyle = '#ffd84d';
      ctx.lineWidth = 3 * (1 - progress * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, paw.radius * (0.72 + 0.28 * progress), 0, Math.PI * 2);
      ctx.stroke();

      // 中心金色肉球主垫 + 四枚趾垫
      const s = 1 + progress * 0.14;
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(255, 224, 102, 0.42)';
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 1.6;
      // 主肉球
      ctx.beginPath();
      ctx.ellipse(0, 6, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 四枚趾球
      const toes: Array<[number, number, number]> = [
        [-16, -6, -0.35],
        [-6, -13, -0.12],
        [6, -13, 0.12],
        [16, -6, 0.35]
      ];
      for (const [tx, ty, rot] of toes) {
        ctx.beginPath();
        ctx.ellipse(tx, ty, 5.2, 6.6, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. 掉落物（宝箱 / 金币 / 钥匙 / 烤肉 / 磁力宝珠优先使用 V4 像素精灵）
    for (const item of this.pickups) {
      const bob = Math.sin(nowSec * 5 + item.bobOffset) * 2.5;
      const v4Key: DungeonPropV4Key | null =
        item.kind === 'chest' ||
        item.kind === 'gold' ||
        item.kind === 'key' ||
        item.kind === 'meat' ||
        item.kind === 'magnet_orb'
          ? item.kind
          : null;
      const propImg = v4Key ? getDungeonPropV4Image(v4Key) : null;
      if (propImg) {
        const isChest = item.kind === 'chest';
        ctx.save();
        if (isChest) {
          drawSteppedLightPool(ctx, item.x, item.y - 2, 42 + Math.sin(nowSec * 4 + item.bobOffset) * 4, '255, 198, 76', 0.2, {
            steps: 2,
            softRimAlpha: 0.05
          });
          ctx.fillStyle = 'rgba(8, 6, 16, 0.52)';
          ctx.beginPath();
          ctx.ellipse(item.x, item.y + 14, 20, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          const drawW = 48;
          const drawH = Math.round(drawW * (propImg.naturalHeight / propImg.naturalWidth));
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(propImg, Math.round(item.x - drawW / 2), Math.round(item.y + bob - drawH / 2 - 4), drawW, drawH);
        } else {
          if (item.kind === 'magnet_orb') {
            drawSteppedLightPool(ctx, item.x, item.y + bob, 26, '84, 214, 255', 0.22, { steps: 2, softRimAlpha: 0.05 });
          } else if (item.kind === 'gold' || item.kind === 'key') {
            drawSteppedLightPool(ctx, item.x, item.y + bob, 20, '255, 212, 92', 0.14, { steps: 2, softRimAlpha: 0.04 });
          }
          ctx.fillStyle = 'rgba(8, 6, 16, 0.45)';
          ctx.beginPath();
          ctx.ellipse(item.x, item.y + 12, 10, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          const targetMax = item.kind === 'magnet_orb' ? 30 : 28;
          const scaleRatio = targetMax / Math.max(propImg.naturalWidth, propImg.naturalHeight);
          const drawW = Math.max(12, Math.round(propImg.naturalWidth * scaleRatio));
          const drawH = Math.max(12, Math.round(propImg.naturalHeight * scaleRatio));
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(propImg, Math.round(item.x - drawW / 2), Math.round(item.y + bob - drawH / 2), drawW, drawH);
        }
        ctx.restore();
        continue;
      }
      if (item.kind === 'stardust') {
        drawSteppedLightPool(ctx, item.x, item.y + bob, 24 + Math.sin(nowSec * 6 + item.bobOffset) * 3, '142, 248, 255', 0.25, {
          steps: 2,
          softRimAlpha: 0.06
        });
      }
      const scale = item.kind === 'chest' ? 3 : item.kind === 'stardust' ? 2.4 : 2.3;
      ctx.fillStyle = 'rgba(10, 8, 18, 0.42)';
      ctx.beginPath();
      ctx.ellipse(item.x, item.y + 11, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPixelSprite(ctx, item.kind, item.x, item.y + bob, scale);
    }

    // 7.5 地面危险预警、燃烧火线与有机毒液洼地（已拆至 hazardRenderer.ts）
    renderGroundHazards(ctx, this.hazards, nowSec);
    // V1.4 新增预警渲染：熔蜡池、盲主反噬雷圈、Boss 十字/网格星轨射线预警
    for (const h of this.hazards) {
      if (h.kind === 'wax_pool') {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 196, 86, 0.28)';
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'valgoth_backlash') {
        const prog = 1 - Math.max(0, h.timer / Math.max(0.01, h.maxTimer));
        ctx.save();
        ctx.fillStyle = 'rgba(180, 240, 255, 0.16)';
        ctx.strokeStyle = '#d8f6ff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * prog, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'boss_rail_line') {
        const prog = 1 - Math.max(0, h.timer / Math.max(0.01, h.maxTimer));
        const x2 = h.x2 ?? h.x + 300;
        const y2 = h.y2 ?? h.y;
        ctx.save();
        ctx.strokeStyle = prog > 0.72 ? 'rgba(255, 86, 112, 0.92)' : 'rgba(123, 245, 255, 0.65)';
        ctx.lineWidth = 3 + prog * 10;
        ctx.setLineDash(prog > 0.72 ? [] : [10, 6]);
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'silk_mine') {
        const armed = h.maxTimer - h.timer >= 0.45;
        const pulse = 1 + Math.sin(nowSec * (armed ? 10 : 5)) * 0.08;
        ctx.save();
        ctx.strokeStyle = '#151319';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = armed ? 'rgba(158, 43, 51, 0.34)' : 'rgba(158, 43, 51, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#9E2B33';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let s = 0; s < 4; s++) {
          const a = (s * Math.PI) / 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(h.x + Math.cos(a) * 6, h.y + Math.sin(a) * 6);
          ctx.lineTo(h.x + Math.cos(a) * (h.radius - 3), h.y + Math.sin(a) * (h.radius - 3));
          ctx.stroke();
        }
        ctx.fillStyle = '#151319';
        ctx.beginPath();
        ctx.arc(h.x, h.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = armed ? '#ff5c6c' : '#9E2B33';
        ctx.beginPath();
        ctx.arc(h.x, h.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff4ec';
        ctx.beginPath();
        ctx.arc(h.x, h.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // 7.55 R8 新增地面效果：茧丝减速区 / 溺海潮汐水波 / 逆星铜卫死亡 EMP 倒计时环
    for (const z of this.silkZones) {
      const fade = Math.min(1, z.timer / 0.5);
      ctx.save();
      ctx.globalAlpha = 0.34 * fade;
      ctx.fillStyle = '#e5a93c';
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.68 * fade;
      ctx.strokeStyle = '#ffdf85';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y);
        ctx.lineTo(z.x + Math.cos(a) * z.radius, z.y + Math.sin(a) * z.radius);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const w of this.tideWaves) {
      const alpha = Math.max(0, w.timer / w.maxTimer);
      ctx.save();
      ctx.globalAlpha = 0.22 * alpha;
      ctx.strokeStyle = '#5ee0ff';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.78 * alpha;
      ctx.strokeStyle = '#c8f8ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const b of this.empBursts) {
      const progress = Math.min(1, 1 - b.timer / b.maxTimer);
      ctx.save();
      ctx.globalAlpha = 0.14 + progress * 0.2;
      ctx.fillStyle = '#4cc9f0';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // 7.55 R11 分层专属第 2 波增援地板预警（按当前层数差异化渲染，尊重 reduceFlash）
    if (this.wave2TelegraphTimer > 0 && this.wave2TelegraphSpots.length > 0) {
      const progress = 1 - Math.max(0, Math.min(1, this.wave2TelegraphTimer / 0.9));
      const reduceFlash = this.settings.reduceFlash;
      const pulse = reduceFlash ? 0.65 : 0.55 + 0.45 * Math.sin(nowSec * 14);
      const stg = this.stage.stageNumber;
      for (let si = 0; si < this.wave2TelegraphSpots.length; si++) {
        const spot = this.wave2TelegraphSpots[si];
        const outerR = Math.max(18, spot.radius + 10);
        const innerR = outerR * (0.35 + 0.65 * progress);
        ctx.save();
        if (stg === 2) {
          // 第 2 层寒霜骨牢：青白冰晶双环
          ctx.globalAlpha = (reduceFlash ? 0.42 : 0.75) * pulse;
          ctx.strokeStyle = '#7bf5ff';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#d8f8ff';
          ctx.fillStyle = `rgba(123, 245, 255, ${(reduceFlash ? 0.1 : 0.2 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (stg === 3) {
          // 第 3 层深渊魔殿：暗绯祭印双环
          ctx.globalAlpha = (reduceFlash ? 0.42 : 0.74) * pulse;
          ctx.strokeStyle = '#c92a42';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([7, 4]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ff6b81';
          ctx.fillStyle = `rgba(176, 32, 56, ${(reduceFlash ? 0.12 : 0.24 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (stg === 4) {
          // 第 4 层群星裂隙：紫金十字星轨折跃落点
          ctx.globalAlpha = (reduceFlash ? 0.44 : 0.78) * pulse;
          ctx.strokeStyle = '#d6b8ff';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, nowSec * 2, nowSec * 2 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 2.2;
          const arm = outerR * (0.65 + 0.35 * progress);
          ctx.beginPath();
          ctx.moveTo(spot.x - arm, spot.y);
          ctx.lineTo(spot.x + arm, spot.y);
          ctx.moveTo(spot.x, spot.y - arm);
          ctx.lineTo(spot.x, spot.y + arm);
          ctx.stroke();
        } else if (stg === 5) {
          // 第 5 层潮汐回廊：青蓝海潮涟漪预警
          ctx.globalAlpha = (reduceFlash ? 0.42 : 0.74) * pulse;
          ctx.strokeStyle = '#4dd0e1';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR * (0.75 + 0.35 * progress), 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#a6f6ff';
          ctx.fillStyle = `rgba(77, 208, 225, ${(reduceFlash ? 0.1 : 0.2 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (stg === 6) {
          // 第 6 层沉眠之茧：琥珀茧丝网纹
          ctx.globalAlpha = (reduceFlash ? 0.44 : 0.76) * pulse;
          ctx.strokeStyle = '#f6c46d';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#e2a856';
          ctx.fillStyle = `rgba(226, 168, 86, ${(reduceFlash ? 0.1 : 0.2 * pulse).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k;
            ctx.beginPath();
            ctx.moveTo(spot.x, spot.y);
            ctx.lineTo(spot.x + Math.cos(a) * outerR, spot.y + Math.sin(a) * outerR);
            ctx.stroke();
          }
        } else if (stg === 7) {
          // 第 7 层逆星观测穹顶：黄铜准星 + 可被石柱截断的校准细线
          ctx.globalAlpha = (reduceFlash ? 0.44 : 0.76) * pulse;
          ctx.strokeStyle = '#f6c46d';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          const aimAng = Math.atan2(this.player.y - spot.y, this.player.x - spot.x);
          if (si < 2) {
            const endPt = this.castPrismRay(spot.x, spot.y, aimAng, 780, room);
            ctx.strokeStyle = reduceFlash ? 'rgba(246, 196, 109, 0.45)' : 'rgba(255, 209, 102, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([7, 6]);
            ctx.beginPath();
            ctx.moveTo(spot.x, spot.y);
            ctx.lineTo(endPt.x, endPt.y);
            ctx.stroke();
          }
        } else if (stg === 8) {
          // 第 8 层无瞳钟楼：鎏金铜钟纹双环
          ctx.globalAlpha = (reduceFlash ? 0.44 : 0.78) * pulse;
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#d4a359';
          ctx.fillStyle = `rgba(255, 209, 102, ${(reduceFlash ? 0.1 : 0.2 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // 第 9 层梦魇核心及无尽层：紫金折影双环
          ctx.globalAlpha = (reduceFlash ? 0.44 : 0.76) * pulse;
          ctx.strokeStyle = '#c77dff';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, outerR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#ffe066';
          ctx.fillStyle = `rgba(199, 125, 255, ${(reduceFlash ? 0.12 : 0.22 * pulse).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // 7.6 禁械科技底层：奇点引力锚、黄铜电弧信标塔、高压电弧链与 EMP 环
    this.techSystem.renderBackLayer(ctx, this.player.x, this.player.y, nowSec);
    // 7.7 V5.0 克苏鲁降临底层：古神凝视巨眼警示区 & 禁封星碑底座引导圈
    this.eldritchSystem.renderBackLayer(ctx, nowSec);
    this.eldritchSystem.renderObeliskBody(ctx, nowSec);

    // 7.8 守护目标：房间中央的圣烛（魔物会靠近啃噬，血条见底即熄灭）
    if (this.roomCandle) {
      const c = this.roomCandle;
      const lit = c.hp > 0;
      const candleImg = getDungeonPropV4Image('sacred_candle');
      ctx.save();
      if (candleImg) {
        if (lit) {
          drawSteppedLightPool(ctx, c.x, c.y - 22, 66 + Math.sin(nowSec * 6) * 5, '255, 210, 96', 0.24, {
            steps: 3,
            softRimAlpha: 0.06
          });
        }
        ctx.fillStyle = 'rgba(8, 6, 16, 0.5)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 22, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        const drawH = 66;
        const drawW = Math.max(24, Math.round(drawH * (candleImg.naturalWidth / candleImg.naturalHeight)));
        const drawX = Math.round(c.x - drawW / 2);
        const drawY = Math.round(c.y + 23 - drawH);
        const candleSource = !lit
          ? getFilteredCanvas('sacred_candle:dim', candleImg, 'brightness(0.55) saturate(0.35)')
          : c.flash > 0
            ? getFilteredCanvas('sacred_candle:flash', candleImg, 'brightness(1.85) contrast(1.15)')
            : candleImg;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(candleSource, drawX, drawY, drawW, drawH);
        ctx.restore();
        if (lit) {
          const sway = Math.sin(nowSec * 11) * 1.8;
          const flameY = drawY - 4;
          ctx.fillStyle = '#ff8c24';
          ctx.beginPath();
          ctx.ellipse(c.x + sway * 0.45, flameY - 3, 5.5, 10.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe675';
          ctx.beginPath();
          ctx.ellipse(c.x + sway * 0.3, flameY - 1, 2.8, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const bw = 56;
        const barY = drawY - 22;
        ctx.fillStyle = '#09070e';
        ctx.fillRect(c.x - bw / 2 - 1, barY, bw + 2, 7);
        ctx.fillStyle = c.flash > 0 ? '#ffffff' : '#ffe066';
        ctx.fillRect(c.x - bw / 2, barY + 1, bw * Math.max(0, c.hp / c.maxHp), 5);
      } else {
        ctx.fillStyle = 'rgba(10, 8, 18, 0.42)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 20, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#522c1f';
        ctx.fillRect(c.x - 14, c.y + 12, 28, 8);
        ctx.fillStyle = '#8a5036';
        ctx.fillRect(c.x - 12, c.y + 12, 24, 3);
        ctx.fillStyle = lit ? '#e8f1ff' : '#636c8c';
        ctx.fillRect(c.x - 7, c.y - 10, 14, 24);
        ctx.fillStyle = lit ? '#ffffff' : '#aab8d4';
        ctx.fillRect(c.x - 4, c.y - 10, 4, 24);
        if (lit) {
          const sway = Math.sin(nowSec * 11) * 2;
          ctx.fillStyle = '#ff9e2c';
          ctx.beginPath();
          ctx.ellipse(c.x + sway * 0.4, c.y - 22, 6, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe066';
          ctx.beginPath();
          ctx.ellipse(c.x + sway * 0.3, c.y - 19, 3, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.12 + Math.sin(nowSec * 6) * 0.03;
          ctx.fillStyle = '#ffe066';
          ctx.beginPath();
          ctx.arc(c.x, c.y - 16, 46, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        const bw = 56;
        ctx.fillStyle = '#09070e';
        ctx.fillRect(c.x - bw / 2 - 1, c.y - 48, bw + 2, 7);
        ctx.fillStyle = c.flash > 0 ? '#ffffff' : '#ffe066';
        ctx.fillRect(c.x - bw / 2, c.y - 47, bw * Math.max(0, c.hp / c.maxHp), 5);
      }
      ctx.restore();
    }

    // 8. 怪物实体
    for (const enemy of this.enemies) {
      const cfg = ENEMY_CONFIGS[enemy.configId];
      const animPhase = nowSec * 6 + enemy.animOffset;
      const frameIdx = ((Math.floor(animPhase) % 2) + 2) % 2;
      const spriteId = cfg.spriteFrames[frameIdx];

      // 执灯侍僧 / 溺海颂灯僧的庇护光环（瘫痪或退潮期不生效）
      if (
        (enemy.configId === 'acolyte' || enemy.configId === 'drowned_acolyte') &&
        !this.techSystem.isAcolyteAuraSuppressed() &&
        !(enemy.paralyzeTimer && enemy.paralyzeTimer > 0)
      ) {
        const isDrowned = enemy.configId === 'drowned_acolyte';
        const isEbb = isDrowned && this.isTideStage() && this.tidePhase === 'ebb';
        if (!isEbb) {
          const auraR = isDrowned && this.isTideStage() && this.tidePhase === 'high' ? 175 : GameEngine.ACOLYTE_AURA_RADIUS;
          const auraColor = isDrowned ? '#5ee0ff' : '#44f5ad';
          ctx.save();
          ctx.globalAlpha = 0.14 + Math.sin(nowSec * 3 + enemy.uid) * 0.05;
          ctx.fillStyle = auraColor;
          ctx.beginPath();
          ctx.arc(enemy.x, enemy.y, auraR, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.52;
          ctx.strokeStyle = auraColor;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 8]);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 冲锋预警轨迹（血蝠绯红细线 / 黑铁重骑、逆星铜卫与 Boss 橙红宽带）
      if (enemy.aiState === 'windup' && enemy.aimDirX !== undefined && enemy.aimDirY !== undefined) {
        const isHeavy = enemy.configId === 'knight' || enemy.configId === 'brass_sentinel' || enemy.isBoss;
        const len = isHeavy ? 185 : 155;
        ctx.save();
        ctx.strokeStyle = isHeavy ? 'rgba(255, 158, 44, 0.65)' : 'rgba(255, 71, 105, 0.72)';
        ctx.lineWidth = isHeavy ? enemy.radius * 1.4 : 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.x + enemy.aimDirX * len, enemy.y + enemy.aimDirY * len);
        ctx.stroke();
        ctx.restore();
      }

      // R8 潮歌水妖咏唱双环扩散波纹预警
      if (enemy.configId === 'tide_choirist' && enemy.aiState === 'chant_windup') {
        const prog = 1 - Math.max(0, (enemy.aiTimer ?? 0) / 0.85);
        ctx.save();
        ctx.strokeStyle = '#7bf5ff';
        ctx.globalAlpha = 0.35 + prog * 0.55;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 18 + prog * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.25 + prog * 0.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 28 + prog * 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // V1.4 棱镜观测眼校准瞄准虚线（前 0.75s 钴蓝轻追踪，后 0.25s 锁定变红金高亮，且被掩体截断）
      if (enemy.configId === 'prism_eye' && enemy.aiState === 'laser_aim') {
        const locked = (enemy.aiTimer ?? 0) <= 0.25;
        const aimAng = enemy.prismAimAngle ?? 0;
        const endPt = this.castPrismRay(enemy.x, enemy.y, aimAng, 820, room);
        ctx.save();
        ctx.strokeStyle = locked ? 'rgba(255, 86, 112, 0.95)' : 'rgba(104, 212, 255, 0.72)';
        ctx.lineWidth = locked ? 3.2 : 1.8;
        ctx.setLineDash(locked ? [10, 4] : [6, 8]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(endPt.x, endPt.y);
        ctx.stroke();
        ctx.restore();
      }
      // V1.4/V1.5 钻地蠕虫：多层土屑波纹与破土裂纹预警环
      if (enemy.configId === 'burrow_worm' && enemy.aiState === 'burrow') {
        ctx.save();
        drawCachedGlow(ctx, enemy.x, enemy.y, 24, '#8c6b48', 0.3);
        ctx.strokeStyle = 'rgba(214, 178, 134, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(enemy.x, enemy.y + 4, 16 + Math.sin(nowSec * 12) * 3, 9 + Math.sin(nowSec * 12) * 1.8, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 4; k++) {
          const a = nowSec * 5 + (k * Math.PI) / 2;
          ctx.fillStyle = '#c4a070';
          ctx.fillRect(enemy.x + Math.cos(a) * 10 - 1.5, enemy.y + Math.sin(a) * 5 - 1.5, 3, 3);
        }
        ctx.restore();
        continue;
      }
      if (enemy.configId === 'burrow_worm' && enemy.aiState === 'burrow_warn') {
        const prog = 1 - Math.max(0, (enemy.aiTimer ?? 0) / 0.7);
        const r = 16 + prog * 18;
        ctx.save();
        drawCachedGlow(ctx, enemy.x, enemy.y, r + 10, '#ffbe55', 0.36 * prog + 0.15);
        ctx.fillStyle = 'rgba(196, 128, 64, 0.24)';
        ctx.strokeStyle = '#ffbe55';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(enemy.x, enemy.y + 3, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 破土裂纹射线与颤动土砾
        ctx.strokeStyle = '#ffe599';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + 0.3;
          ctx.beginPath();
          ctx.moveTo(enemy.x + Math.cos(a) * 4, enemy.y + Math.sin(a) * 2.5);
          ctx.lineTo(enemy.x + Math.cos(a) * (r * (0.65 + prog * 0.35)), enemy.y + Math.sin(a) * (r * 0.62));
          ctx.stroke();
        }
        ctx.restore();
        continue;
      }
      // V1.4/V1.5 双生束缚棱镜：外青晕 + 内白芯 + 电弧跃动节点 + 断链微提示
      if (enemy.configId === 'tether_prism' && enemy.tetherPartnerUid) {
        const partner = this.enemies.find((o) => o.uid === enemy.tetherPartnerUid && o.hp > 0);
        if (partner && enemy.uid < partner.uid && (enemy.aiState === 'windup' || enemy.tetherActive)) {
          ctx.save();
          if (enemy.tetherActive) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(72, 224, 255, 0.42)';
            ctx.lineWidth = 14;
            ctx.beginPath();
            ctx.moveTo(enemy.x, enemy.y);
            ctx.lineTo(partner.x, partner.y);
            ctx.stroke();
            ctx.strokeStyle = '#7bf5ff';
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            const mx = (enemy.x + partner.x) * 0.5;
            const my = (enemy.y + partner.y) * 0.5;
            for (let s = 1; s <= 3; s++) {
              const frac = ((s / 4) + nowSec * 0.9) % 1;
              const sx = enemy.x + (partner.x - enemy.x) * frac;
              const sy = enemy.y + (partner.y - enemy.y) * frac + Math.sin(nowSec * 30 + s * 4) * 3;
              ctx.fillStyle = '#e8fbff';
              ctx.beginPath();
              ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
            ctx.font = '700 10px "Noto Sans SC", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#a8f8ff';
            ctx.fillText('⚡断链', mx, my - 10);
          } else {
            ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
            ctx.lineWidth = 2.4;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(enemy.x, enemy.y);
            ctx.lineTo(partner.x, partner.y);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      // V1.4 执灯侍僧可见治疗连线
      if (enemy.configId === 'acolyte' && enemy.aiState === 'windup' && enemy.healTargetUid) {
        const ally = this.enemies.find((o) => o.uid === enemy.healTargetUid && o.hp > 0);
        if (ally) {
          ctx.save();
          ctx.strokeStyle = 'rgba(68, 245, 173, 0.78)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      // V1.4/V1.5 黑铁盾骑 110° 反弹亮弧 + 🛡盾反微提示
      if (enemy.configId === 'knight' && enemy.aiState === 'shield_reflect') {
        const sa = enemy.shieldAngle ?? 0;
        ctx.save();
        drawCachedRingGlow(ctx, enemy.x, enemy.y, enemy.radius + 14, '#c8f4ff', 0.35);
        ctx.strokeStyle = 'rgba(123, 245, 255, 0.55)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, sa - 0.96, sa + 0.96);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, sa - 0.88, sa + 0.88);
        ctx.stroke();
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e8f6ff';
        ctx.fillText('🛡盾反', enemy.x, enemy.y - enemy.radius - 16);
        ctx.restore();
      }
      // V4.6 镜面反弹盾卫正面弧镜预警（严格使用古铜+绯红警示，禁用金边）
      if (enemy.configId === 'mirror_warden' && (enemy.mirrorBrokenTimer ?? 0) <= 0 && !enemy.stunned && enemy.aiState !== 'recover') {
        const sa = enemy.shieldAngle ?? 0;
        ctx.save();
        ctx.strokeStyle = '#151319';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, sa - 0.96, sa + 0.96);
        ctx.stroke();
        ctx.strokeStyle = '#9E2B33';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, sa - 0.92, sa + 0.92);
        ctx.stroke();
        ctx.strokeStyle = '#DDD0B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, sa - 0.78, sa + 0.78);
        ctx.stroke();
        ctx.restore();
      }
      // V4.6 吞弹肥囊怪鼓囊吸弹绯红预警圈 + 5发计数点
      if (enemy.configId === 'gulper_sac' && enemy.aiState === 'absorb_bullets') {
        const absorbed = enemy.absorbCount ?? 0;
        ctx.save();
        ctx.strokeStyle = '#151319';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#9E2B33';
        ctx.fillStyle = 'rgba(158, 43, 51, 0.22)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let k = 0; k < 5; k++) {
          const px = enemy.x + (k - 2) * 8;
          const py = enemy.y - enemy.radius - 16;
          ctx.fillStyle = k < absorbed ? '#ff5c6c' : '#151319';
          ctx.strokeStyle = '#DDD0B8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      // V4.6 替死纸偶师绯红减伤链接线与庇护环
      if (enemy.configId === 'effigy_binder' && enemy.effigyTargetUid !== undefined) {
        const ally = this.enemies.find((other) => other.uid === enemy.effigyTargetUid && other.hp > 0);
        if (ally) {
          ctx.save();
          ctx.strokeStyle = '#151319';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
          ctx.strokeStyle = '#9E2B33';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#9E2B33';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(ally.x, ally.y, ally.radius + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      // V1.4/V1.5 梦蛾紫金符文吸弹圈 + ✋停火微提示
      if (enemy.configId === 'dream_moth' && enemy.aiState === 'absorb_bullets') {
        ctx.save();
        drawCachedGlow(ctx, enemy.x, enemy.y, enemy.radius + 20, '#c77dff', 0.38);
        ctx.strokeStyle = '#ffe08a';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 13, nowSec * 2.4, nowSec * 2.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#dc8cff';
        ctx.fillStyle = 'rgba(180, 100, 255, 0.2)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe08a';
        ctx.fillText('✋停火', enemy.x, enemy.y - enemy.radius - 16);
        ctx.restore();
      }
      // V1.4/V1.5 琥珀虫卵呼吸脉冲 + 裂纹进度环 + 🥚清卵微提示
      if (enemy.isEgg) {
        const prog = 1 - Math.max(0, (enemy.eggTimer ?? 0) / 3.5);
        const pulse = 1 + Math.sin(nowSec * (8 + prog * 14)) * 0.08;
        ctx.save();
        drawCachedGlow(ctx, enemy.x, enemy.y, 22, '#ffbe55', 0.34 + prog * 0.25);
        ctx.fillStyle = 'rgba(255, 184, 72, 0.9)';
        ctx.strokeStyle = '#fff5c0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(enemy.x, enemy.y, (10 + prog * 3) * pulse, (13 + prog * 3) * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = prog > 0.7 ? '#ff5c7c' : '#ffe066';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();
        ctx.font = '700 9px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff1a8';
        ctx.fillText('🥚清卵', enemy.x, enemy.y - 20);
        ctx.restore();
        continue;
      }
      if (enemy.configId === 'boss_mother' && enemy.wardActive) {
        const wr = enemy.radius + 14 + Math.sin(nowSec * 6) * 2;
        ctx.save();
        drawCachedRingGlow(ctx, enemy.x, enemy.y, wr + 10, '#c77dff', 0.42);
        ctx.strokeStyle = '#e8c4ff';
        ctx.fillStyle = 'rgba(180, 110, 255, 0.14)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(216, 246, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, wr + 5, nowSec * 1.4, nowSec * 1.4 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // V1.4/V1.5 Boss 硫磺扫射光束：多层炽核 + 柱截断火花
      if (enemy.isBoss && enemy.aiState === 'boss_sweep') {
        const firing = (enemy.aiTimer ?? 0) <= 1.05;
        const endPt = this.castPrismRay(enemy.x, enemy.y, enemy.prismAimAngle ?? 0, 780, room);
        ctx.save();
        if (firing) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = 'rgba(255, 58, 96, 0.36)';
          ctx.lineWidth = 30;
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(endPt.x, endPt.y);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 92, 124, 0.9)';
          ctx.lineWidth = 16;
          ctx.stroke();
          ctx.strokeStyle = '#fff5f8';
          ctx.lineWidth = 6;
          ctx.stroke();
          drawCachedGlow(ctx, endPt.x, endPt.y, 26, '#ff5c7c', 0.72);
        } else {
          ctx.strokeStyle = 'rgba(255, 190, 85, 0.8)';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(enemy.x, enemy.y);
          ctx.lineTo(endPt.x, endPt.y);
          ctx.stroke();
        }
        ctx.restore();
      }
      // V1.4/V1.5 八目风车射线：四臂多层紫金白芯 + 截断火花
      if (enemy.isBoss && enemy.aiState === 'boss_windmill') {
        const firing = (enemy.aiTimer ?? 0) <= 1.55;
        ctx.save();
        if (firing) ctx.globalCompositeOperation = 'lighter';
        for (let arm = 0; arm < 4; arm++) {
          const ang = (enemy.prismAimAngle ?? 0) + (arm * Math.PI) / 2;
          const endPt = this.castPrismRay(enemy.x, enemy.y, ang, 640, room);
          if (firing) {
            ctx.strokeStyle = 'rgba(199, 125, 255, 0.38)';
            ctx.lineWidth = 24;
            ctx.beginPath();
            ctx.moveTo(enemy.x, enemy.y);
            ctx.lineTo(endPt.x, endPt.y);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(224, 152, 255, 0.9)';
            ctx.lineWidth = 12;
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.stroke();
            drawCachedGlow(ctx, endPt.x, endPt.y, 20, '#dc8cff', 0.65);
          } else {
            ctx.strokeStyle = 'rgba(220, 140, 255, 0.62)';
            ctx.lineWidth = 2.8;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(enemy.x, enemy.y);
            ctx.lineTo(endPt.x, endPt.y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      // V1.4/V1.5 塞壬娜潮墙：双层浪沫波峰 + 安全缺口导引箭 + ↗穿缺口微提示
      if (enemy.isBoss && enemy.aiState === 'boss_wave') {
        const wx = enemy.bossWaveX ?? 0;
        const g1 = enemy.bossWaveGap1 ?? -100;
        const g2 = enemy.bossWaveGap2 ?? 100;
        const halfH = room.height / 2 - 10;
        const moving = (enemy.aiTimer ?? 0) <= 1.9;
        const segs: Array<[number, number]> = [
          [-halfH, Math.min(g1, g2) - 52],
          [Math.min(g1, g2) + 52, Math.max(g1, g2) - 52],
          [Math.max(g1, g2) + 52, halfH]
        ];
        ctx.save();
        for (const [y1, y2] of segs) {
          if (y2 <= y1) continue;
          if (moving) {
            ctx.strokeStyle = 'rgba(62, 196, 255, 0.38)';
            ctx.lineWidth = 28;
            ctx.beginPath();
            ctx.moveTo(wx, y1);
            ctx.lineTo(wx, y2);
            ctx.stroke();
            ctx.strokeStyle = '#5ee0ff';
            ctx.lineWidth = 14;
            ctx.stroke();
            ctx.strokeStyle = '#e8fbff';
            ctx.lineWidth = 4;
            ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(94, 224, 255, 0.55)';
            ctx.lineWidth = 4;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(wx, y1);
            ctx.lineTo(wx, y2);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        for (const gy of [g1, g2]) {
          ctx.strokeStyle = 'rgba(110, 255, 200, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(wx, gy - 44);
          ctx.lineTo(wx, gy + 44);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#7bffcc';
          ctx.fillText('↗穿缺口', wx, gy + 4);
        }
        ctx.restore();
      }

      // R8 忘却梦蛾瞬移落点紫金虚线圆预警
      if (
        enemy.configId === 'dream_moth' &&
        enemy.aiState === 'blink_windup' &&
        enemy.blinkTargetX !== undefined &&
        enemy.blinkTargetY !== undefined
      ) {
        const prog = 1 - Math.max(0, (enemy.aiTimer ?? 0) / 0.55);
        ctx.save();
        ctx.strokeStyle = 'rgba(218, 148, 255, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.blinkTargetX, enemy.blinkTargetY);
        ctx.stroke();
        ctx.strokeStyle = '#ffe08a';
        ctx.fillStyle = 'rgba(186, 108, 255, 0.18)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(enemy.blinkTargetX, enemy.blinkTargetY, 18 + (1 - prog) * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      const isFloatingEnemy =
        enemy.configId === 'bat' ||
        enemy.configId === 'prism_eye' ||
        enemy.configId === 'dream_moth' ||
        enemy.configId === 'boss_eye' ||
        enemy.configId === 'boss_chorus' ||
        enemy.configId === 'tether_prism';
      const hoverBobHint = isFloatingEnemy || enemy.configId === 'tide_choirist' || enemy.isBoss
        ? Math.sin(animPhase * 1.5) * 4
        : 0;
      // V2.2 双层椭圆接地接触阴影
      drawGroundedShadow(ctx, enemy.x, enemy.y + enemy.radius * 0.92, enemy.radius, {
        floating: isFloatingEnemy,
        hoverOffset: hoverBobHint,
        boss: enemy.isBoss
      });
      // 保留批次标记用于统一色温分级管线
      void getEnemyBatch(enemy.configId);

      if (enemy.isBoss) {
        ctx.strokeStyle = 'rgba(220, 140, 255, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + enemy.radius * 0.55, enemy.radius + 8 + Math.sin(nowSec * 4) * 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (enemy.isElite) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + enemy.radius * 0.6, enemy.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      let squashX = 1;
      let squashY = 1;
      let tilt = 0;
      let bobY = 0;
      let hitJitterX = 0;
      let hitJitterY = 0;
      if (enemy.configId === 'slime') {
        const s = Math.sin(animPhase * 1.4);
        squashX = 1 + s * 0.09;
        squashY = 1 - s * 0.09;
      } else if (
        enemy.configId === 'bat' ||
        enemy.configId === 'tide_choirist' ||
        enemy.configId === 'prism_eye' ||
        enemy.configId === 'dream_moth' ||
        enemy.isBoss
      ) {
        bobY = Math.sin(animPhase * 1.5) * 4;
      } else {
        tilt = Math.sin(animPhase * 1.3) * 0.06;
        bobY = -Math.abs(Math.sin(animPhase * 1.3)) * 2.5;
      }

      // 受击瞬间物理挤压拉伸 + 高频微颤（V2.2 接入 getHitSquashScale 与 HIT_FLASH_WARM_HEX）
      if (enemy.hitSquashTimer && enemy.hitSquashTimer > 0) {
        const gradeSquash = getHitSquashScale(enemy.hitSquashTimer, 0.14);
        const horizHit = Math.abs(enemy.hitDirX ?? 1) >= Math.abs(enemy.hitDirY ?? 0);
        const ampScale = enemy.hitCritFlash ? 1.25 : 1;
        if (horizHit) {
          squashX *= 1 - (gradeSquash.sx - 1) * ampScale;
          squashY *= 1 + (1 - gradeSquash.sy) * ampScale;
        } else {
          squashX *= 1 + (gradeSquash.sx - 1) * ampScale;
          squashY *= 1 - (1 - gradeSquash.sy) * ampScale;
        }
        const k = Math.min(1, enemy.hitSquashTimer / 0.14);
        tilt += (enemy.hitDirX ?? 0) * Math.sin(k * Math.PI * 0.85) * 0.14;
      }
      if (enemy.hitFlashTimer > 0.035) {
        const vib = Math.sin(nowSec * 140 + enemy.uid * 3.1) * (enemy.hitCritFlash ? 2.4 : 1.6);
        hitJitterX = -(enemy.hitDirY ?? 0) * vib + (enemy.hitDirX ?? 1) * 1.2;
        hitJitterY = (enemy.hitDirX ?? 1) * vib;
      }

      const enemyAtlasKey = enemy.isBoss ? enemy.configId : `enemy_${enemy.configId}`;
      const isActionPose =
        enemy.aiState === 'windup' ||
        enemy.aiState === 'shoot_windup' ||
        enemy.aiState === 'dash' ||
        enemy.aiState === 'chant_windup' ||
        enemy.aiState === 'laser_aim' ||
        enemy.aiState === 'laser_fire' ||
        enemy.aiState === 'blink_windup' ||
        enemy.aiState === 'absorb_bullets' ||
        enemy.aiState === 'shield_reflect';
      let enemyFrameIdx: 0 | 1 | 2 | 3 = isActionPose
        ? 3
        : Math.floor(animPhase * (enemy.isBoss ? 1.15 : 1.35)) % 2 === 0
        ? 1
        : 2;
      if (!isActionPose && (enemy.configId === 'bat' || enemy.configId === 'dream_moth')) {
        const batSeq: Array<0 | 1 | 2> = [0, 1, 2, 1];
        enemyFrameIdx = batSeq[((Math.floor(animPhase * 1.8) % 4) + 4) % 4];
      } else if (!isActionPose && enemy.configId === 'slime') {
        const slimeSeq: Array<0 | 1 | 2> = [0, 1, 2, 1];
        enemyFrameIdx = slimeSeq[((Math.floor(animPhase * 1.35) % 4) + 4) % 4];
      }
      const enemyDrawSize = enemy.isBoss
        ? Math.round(enemy.radius * 4.15)
        : enemy.configId === 'acolyte' || enemy.configId === 'drowned_acolyte'
        ? Math.round(enemy.radius * 4.4)
        : enemy.configId === 'bat' || enemy.configId === 'dream_moth'
        ? Math.round(enemy.radius * 4.25)
        : enemy.configId === 'skeleton' || enemy.configId === 'silk_skeleton'
        ? Math.round(enemy.radius * 4.2)
        : enemy.configId === 'knight' || enemy.configId === 'brass_sentinel'
        ? Math.round(enemy.radius * 4.05)
        : Math.round(enemy.radius * 4.15);
      const enemyAnchorY =
        enemy.configId === 'boss_eye' ||
        enemy.configId === 'boss_sirena' ||
        enemy.configId === 'boss_mara' ||
        enemy.configId === 'boss_august' ||
        enemy.configId === 'boss_chorus' ||
        enemy.configId === 'boss_mother' ||
        enemy.configId === 'boss_orig_bell' ||
        enemy.configId === 'prism_eye'
          ? 0.5
          : enemy.configId === 'bat' || enemy.configId === 'dream_moth' || enemy.configId === 'tide_choirist'
          ? 0.54
          : 0.64;
      const isHitFlashing = enemy.hitFlashTimer > 0;
      const isWindupFlashing =
        enemy.aiState === 'windup' && enemy.configId !== 'acolyte' && enemy.configId !== 'drowned_acolyte';
      const enemyFlashColor = isHitFlashing
        ? this.settings.reduceFlash
          ? enemy.hitCritFlash
            ? '#b58d46'
            : '#8d7a6e'
          : enemy.hitCritFlash
          ? '#fff1a8'
          : HIT_FLASH_WARM_HEX
        : this.settings.reduceFlash
        ? '#b8906e'
        : '#ffcf9e';

      const isSpawnFading = Boolean(enemy.spawnFadeTimer && enemy.spawnFadeTimer > 0);
      if (isSpawnFading) {
        const fadeProg = 1 - Math.max(0, Math.min(1, (enemy.spawnFadeTimer ?? 0) / 0.6));
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.75 * fadeProg;
        // R11 第 9 层残影显形紫金微晕
        ctx.strokeStyle = '#d6b8ff';
        ctx.fillStyle = `rgba(255, 224, 102, ${((this.settings.reduceFlash ? 0.1 : 0.2) * (1 - fadeProg)).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius + 6 + (1 - fadeProg) * 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const v15AtlasId =
        enemy.configId === 'burrow_worm' ||
        enemy.configId === 'tether_prism' ||
        enemy.configId === 'boss_valgoth'
          ? enemy.configId
          : null;
      const v15FrameIdx = v15AtlasId
        ? v15AtlasId === 'boss_valgoth'
          ? enemy.aiState === 'recover' || enemy.stunned
            ? 3
            : enemy.aiState === 'dash' || enemy.aiState === 'laser_fire'
            ? 2
            : enemy.aiState === 'windup'
            ? 1
            : 0
          : v15AtlasId === 'burrow_worm'
          ? enemy.aiState === 'recover'
            ? 3
            : enemy.aiState === 'burrow'
            ? 2
            : enemy.aiState === 'burrow_warn'
            ? 1
            : Math.floor(animPhase) % 2
          : enemy.tetherActive || enemy.aiState === 'laser_fire'
          ? 3
          : enemy.aiState === 'windup'
          ? 2
          : enemy.aiState === 'chase'
          ? 1
          : 0
        : 0;
      const v15AtlasDrawn =
        v15AtlasId !== null &&
        this.drawV15EnemyAtlasFrame(
          ctx,
          v15AtlasId,
          v15FrameIdx,
          enemy.x + hitJitterX,
          enemy.y + bobY + hitJitterY,
          enemyDrawSize,
          enemy.facing < 0,
          isHitFlashing || isWindupFlashing,
          tilt,
          squashX,
          squashY,
          enemyAnchorY,
          enemyFlashColor
        );

      const entityAtlasDrawn =
        v15AtlasDrawn ||
        (isEntityAtlasId(enemyAtlasKey) &&
          drawEntityAtlasFrame(
            ctx,
            enemyAtlasKey,
            enemyFrameIdx,
            enemy.x + hitJitterX,
            enemy.y + bobY + hitJitterY,
            enemyDrawSize,
            enemy.facing < 0,
            isHitFlashing || isWindupFlashing,
            tilt,
            squashX,
            squashY,
            enemyAnchorY,
            enemyFlashColor
          ));

      if (!entityAtlasDrawn) {
        drawPixelSprite(
          ctx,
          spriteId,
          enemy.x + hitJitterX,
          enemy.y + bobY + hitJitterY,
          enemy.scale,
          enemy.facing < 0,
          isHitFlashing || enemy.aiState === 'windup',
          tilt,
          squashX,
          squashY
        );
      }

      if (isSpawnFading) {
        ctx.restore();
      }

      // 黑铁盾骑、逆星铜卫与寒霜圣骸领主正面举盾弧光（绕背、穿透或等硬直/瘫痪期打满全额伤害！）
      if (
        (enemy.configId === 'knight' || enemy.configId === 'boss_warden' || enemy.configId === 'brass_sentinel') &&
        enemy.aiState !== 'recover' &&
        !enemy.stunned &&
        !(enemy.paralyzeTimer && enemy.paralyzeTimer > 0)
      ) {
        const shAng = enemy.shieldAngle ?? 0;
        ctx.save();
        ctx.strokeStyle =
          enemy.configId === 'boss_warden' ? '#7bf5ff' : enemy.configId === 'brass_sentinel' ? '#e6a84c' : '#ffe066';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + bobY, enemy.radius + 5, shAng - 0.85, shAng + 0.85);
        ctx.stroke();
        ctx.strokeStyle = '#e8f1ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + bobY, enemy.radius + 5, shAng - 0.7, shAng + 0.7);
        ctx.stroke();
        ctx.restore();
      }

      // R8 忘却梦蛾高降临度（>=50%）狂化紫红描边光环
      if (enemy.configId === 'dream_moth' && this.eldritchSystem.alignment >= 50) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 72, 168, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + bobY, enemy.radius + 5 + Math.sin(nowSec * 9) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // V1.3.2 观测之誓 III 阶禁械减速淡青脚底微光
      if (enemy.slowTimer && enemy.slowTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(123, 245, 255, 0.75)';
        ctx.fillStyle = 'rgba(123, 245, 255, 0.16)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(enemy.x, enemy.y + enemy.radius * 0.72, enemy.radius + 4, (enemy.radius + 4) * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // R8 EMP 瘫痪电弧提示
      if (enemy.paralyzeTimer && enemy.paralyzeTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#7bf5ff';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + bobY, enemy.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#7bf5ff';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ 瘫痪', enemy.x, enemy.y - enemy.radius - 18);
        ctx.restore();
      } else if (enemy.aiState === 'shoot_windup') {
        // 远程发射蓄力提示（头顶闪烁红点）
        ctx.save();
        const r = 4 + Math.sin(nowSec * 36) * 2;
        ctx.fillStyle = enemy.configId === 'silk_skeleton' ? '#f4b942' : '#ff4769';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y - enemy.radius - 10, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y - enemy.radius - 10, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (
        enemy.aiState === 'recover' &&
        (enemy.configId === 'knight' || enemy.configId === 'brass_sentinel' || enemy.isBoss)
      ) {
        ctx.save();
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#7bf5ff';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.stunned ? '眩晕!' : '破绽!', enemy.x, enemy.y - enemy.radius - 18);
        ctx.restore();
      }

      if (!enemy.isBoss) {
        renderEnemyMicroHpBar(
          ctx,
          enemy.x,
          enemy.y,
          enemy.radius,
          enemy.hp,
          enemy.maxHp,
          enemy.isElite,
          enemy.hitFlashTimer > 0
        );
      }
      this.eldritchSystem.renderEnemyAffix(ctx, enemy, nowSec);
    }

    // 9. 狸花猫伙伴（动态摇摆长尾 + 灵动眨眼 + 跳跃）
    this.renderCatEntity(ctx, {
      x: this.cat.x,
      y: this.cat.y,
      vx: this.cat.vx,
      vy: this.cat.vy,
      facing: this.cat.facing,
      variant: this.cat.variant,
      animTimer: this.cat.animTimer,
      scale: 2.45,
      nowSec,
      pouncing: this.cat.pounceTimer > 0,
      speechText: this.cat.speechText,
      blinkPhase: 0.7
    });

    // 9.9 角色脚底攻击方向提醒（细锐方向箭头 + 轻淡引导弧，蓄能/受击动态变色）
    this.renderHeroAimIndicator(ctx, nowSec);

    // 9.95 游侠「疾影翻滚」幻影残影队列与法师/游侠星阵爆环
    this.renderDashGhostsAndNovaFx(ctx);

    // 10. 玩家角色（动态披风 + 3/4侧身呼吸跨步 + 独立持械瞄准与后坐火花）
    const hero = this.getHeroConfig();
    // R9 琳被动「鸦羽疾风」脚底克制翡翠微风环（尊重 reduceFlash）
    if (this.player.heroId === 'ranger' && this.rangerGaleTimer > 0) {
      const galeFade = Math.min(1, this.rangerGaleTimer * 1.4);
      const alphaScale = this.settings.reduceFlash ? 0.45 : 0.85;
      ctx.save();
      ctx.translate(this.player.x, this.player.y + 15);
      ctx.scale(1, 0.48);
      ctx.strokeStyle = '#5cffb8';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.55 * galeFade * alphaScale;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + Math.sin(nowSec * 9) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
      const rot = nowSec * 5.2;
      ctx.globalAlpha = 0.82 * galeFade * alphaScale;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 28, rot, rot + 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 28, rot + Math.PI, rot + Math.PI + 1.35);
      ctx.stroke();
      ctx.restore();
    }
    this.renderHeroEntity(ctx, {
      hero,
      x: this.player.x,
      y: this.player.y,
      vx: this.player.vx,
      vy: this.player.vy,
      facing: this.player.facing,
      aimAngle: this.player.aimAngle,
      isAiming: this.heroAimActive,
      recoil: this.heroRecoil,
      swingSign: this.heroSwingSign,
      muzzleFlash: this.heroMuzzleFlash,
      muzzleAngle: this.heroMuzzleAngle,
      animTimer: this.player.animTimer,
      hitFlash: this.player.hitFlashTimer > 0,
      scale: 2.45,
      nowSec,
      showRing: true,
      ringColor: (this.player.hurtRageTimer ?? 0) > 0 ? 'rgba(255, 71, 105, 0.85)' : 'rgba(123, 245, 255, 0.35)',
      facingScale: this.heroFacingScale,
      attackAnim: this.heroAttackAnim,
      railCharge: (this.player.upgrades.rail_capacitor ?? 0) > 0 && this.railCharging ? this.techSystem.railCharge : 0,
      railReleaseFlash: this.heroRailReleaseFlash
    });
    // 10.05 电磁蓄能炮实时蓄力瞄准引导线（含墙壁折射预览）
    if ((this.player.upgrades.rail_capacitor ?? 0) > 0 && this.techSystem.railCharge > 0.02) {
      const curRoom = this.getCurrentRoom();
      this.techSystem.renderRailAimGuide(
        ctx,
        this.player.x,
        this.player.y,
        this.player.aimAngle,
        curRoom.width / 2,
        curRoom.height / 2,
        this.player.upgrades.ricochet ?? 0,
        nowSec,
        (this.player.upgrades.ember_burst ?? 0) > 0
      );
    }
    // 10.1 禁械科技前景层：贯通光束、浮游观测机与弱点解析准星
    this.techSystem.renderFrontLayer(
      ctx,
      this.player.x,
      this.player.y,
      this.player.upgrades.drone_turret ?? 0,
      this.player.upgrades.rail_capacitor ?? 0,
      nowSec,
      this.enemies
    );

    // 10.2 武器动态挥砍刀光 / 弓弦气浪 / 奥术施法弧光（月牙渐细刀痕）
    for (const arc of this.slashArcs) {
      const progress = 1 - arc.timer / arc.maxTimer;
      const fade = Math.max(0, 1 - progress * progress);
      const sweepEase = 1 - Math.pow(1 - Math.min(1, progress * 1.45), 3);
      const halfSpan = arc.arcSpan * 0.5;
      const startA = arc.angle - arc.swingSign * halfSpan;
      const headA = startA + arc.swingSign * arc.arcSpan * sweepEase;
      const tailA = startA + arc.swingSign * arc.arcSpan * Math.max(0, sweepEase - (arc.style === 'sword' ? 0.68 : 0.55));
      const segs = 12;
      const rOuter = arc.radius * (0.94 + progress * 0.14);

      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      // 外层元素色柔光刀弧（由尾到锋渐粗再收尖）
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const mid = (t0 + t1) * 0.5;
        const a0 = tailA + (headA - tailA) * t0;
        const a1 = tailA + (headA - tailA) * t1;
        const taper = Math.sin(Math.pow(mid, 0.72) * Math.PI);
        const baseW = arc.style === 'sword' ? 11 : arc.style === 'arrow' ? 5.5 : 7.5;
        ctx.strokeStyle = arc.color;
        ctx.globalAlpha = fade * (0.18 + 0.62 * taper);
        ctx.lineWidth = Math.max(1, baseW * taper * (1 - progress * 0.35));
        ctx.beginPath();
        ctx.arc(0, 0, rOuter, Math.min(a0, a1), Math.max(a0, a1));
        ctx.stroke();
      }

      // 内层炽白锐利刀锋高光线
      for (let s = 2; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const mid = (t0 + t1) * 0.5;
        const a0 = tailA + (headA - tailA) * t0;
        const a1 = tailA + (headA - tailA) * t1;
        const taper = Math.sin(Math.pow(mid, 0.8) * Math.PI);
        ctx.strokeStyle = arc.coreColor;
        ctx.globalAlpha = fade * 0.92 * taper;
        ctx.lineWidth = Math.max(0.8, (arc.style === 'sword' ? 3.4 : 2.1) * taper);
        ctx.beginPath();
        ctx.arc(0, 0, rOuter + 1.5, Math.min(a0, a1), Math.max(a0, a1));
        ctx.stroke();
      }
      ctx.restore();
    }

    // V1.6 第 10 层雷狱穹顶避雷柱、双极锚球、网格雷暴与裂穹天雷
    if (this.valgothArena.active) {
      renderValgothArenaProps(ctx, this.valgothArena, nowSec);
      for (const p of this.valgothArena.pylons) {
        if (p.state === 'idle') {
          renderValgothPylonHint(ctx, p.x, p.y, nowSec, this.settings.reduceFlash);
        }
      }
    }
    if (this.bossArenas.activeBossId) {
      const renderBoss = this.enemies.find((en) => en.isBoss && en.hp > 0) ?? null;
      this.bossArenas.renderProps(ctx, renderBoss);
    }

    // 10.4 守誓举盾（骑士专属技能）：多层圣银符文弧形巨盾 + 鎏金圣徽 + 格挡白金闪击
    if (this.heroGuardTimer > 0) {
      this.renderKnightGuardShield(ctx, nowSec);
    }

    // 10.5 星穹护刃（环绕旋转，冷却中变虚影）
    const bladeCount = this.player.upgrades.orbit_shield;
    if (bladeCount > 0) {
      for (let i = 0; i < bladeCount; i++) {
        const ang = this.orbitBlades.angle + (i * Math.PI * 2) / bladeCount;
        const bx = this.player.x + Math.cos(ang) * 46;
        const by = this.player.y + Math.sin(ang) * 46;
        const onCd = (this.orbitBlades.cooldowns[i] ?? 0) > 0;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + Math.PI / 2);
        ctx.globalAlpha = onCd ? 0.25 : 0.95;
        ctx.fillStyle = '#110c1e';
        ctx.fillRect(-5, -11, 10, 22);
        ctx.fillStyle = onCd ? '#636c8c' : '#7bf5ff';
        ctx.fillRect(-3, -9, 6, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1.5, -8, 3, 12);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(-5, 5, 10, 3);
        ctx.restore();
      }
    }

    const curHpRatio = Math.max(0, Math.min(1, this.player.hp / Math.max(1, this.player.maxHp)));
    if (this.playerHpGhost < curHpRatio) {
      this.playerHpGhost = curHpRatio;
    } else if (this.playerHpGhost > curHpRatio) {
      this.playerHpGhost = Math.max(curHpRatio, this.playerHpGhost - 0.0085);
    }
    const hpW = 50;
    const hpH = 6;
    const hpX = this.player.x - hpW / 2;
    const hpY = this.player.y + 28;
    const isCalm = (this.player.calmTimer ?? 0) > 0;
    const isGuard = this.heroGuardTimer > 0 || this.emberTempShield > 0;
    const isLowHp = curHpRatio <= 0.3;
    ctx.fillStyle = '#09070e';
    ctx.fillRect(hpX - 1.5, hpY - 1.5, hpW + 3, hpH + 3);
    ctx.fillStyle = isCalm ? '#6ce8ff' : isGuard ? '#f2d28b' : isLowHp ? '#f05a5a' : '#4a3d38';
    ctx.fillRect(hpX - 0.75, hpY - 0.75, hpW + 1.5, hpH + 1.5);
    ctx.fillStyle = '#241822';
    ctx.fillRect(hpX, hpY, hpW, hpH);
    if (this.playerHpGhost > curHpRatio + 0.005) {
      ctx.fillStyle = '#ffe5bd';
      ctx.fillRect(hpX, hpY, hpW * this.playerHpGhost, hpH);
    }
    ctx.fillStyle = isLowHp ? '#ef4444' : curHpRatio <= 0.6 ? '#e0863b' : '#c93a4d';
    ctx.fillRect(hpX, hpY, hpW * curHpRatio, hpH);
    if (this.emberTempShield > 0) {
      const shRatio = Math.min(1, this.emberTempShield / Math.max(20, this.player.maxHp * 0.25));
      ctx.fillStyle = '#f2d28b';
      ctx.fillRect(hpX, hpY - 2.2, hpW * shRatio, 2);
    }
    let dotX = hpX + 3;
    const dotY = hpY + hpH + 3.5;
    if (this.playerTideSlowTimer > 0 || (this.playerInSilk && this.dashTimer <= 0)) {
      ctx.fillStyle = '#7bf5ff';
      ctx.fillRect(dotX - 1.5, dotY - 1.5, 3, 3);
      dotX += 5;
    }
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      ctx.fillStyle = '#ff8a3d';
      ctx.fillRect(dotX - 1.5, dotY - 1.5, 3, 3);
    }

    // 11. 弹幕投射物（R11.5 三层武器表达：本体形态永不替换 + 通用附魔修饰层）
    for (const p of this.projectiles) {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.38)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      const spd = Math.hypot(p.vx, p.vy) || 1;
      const trailLen = Math.min(48, Math.max(14, spd * 0.052 * (p.trailScale ?? 1)));
      const tx = p.x - (p.vx / spd) * trailLen;
      const ty = p.y - (p.vy / spd) * trailLen;
      const reduceFlash = this.settings.reduceFlash;
      const mods = p.mods;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
      grad.addColorStop(0, p.isCrit ? '#fff3b0' : p.trailColor);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.globalAlpha = p.isCrit ? 0.72 : 0.54;
      ctx.lineWidth = (p.isCrit ? 4.4 : 3.2) * (mods?.heavy ? 1.38 : 1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();

      // 修饰层底层：重弹稳固光环 & 追踪紫金星环
      if (mods?.heavy || mods?.homing) {
        ctx.save();
        if (mods.heavy) {
          ctx.strokeStyle = 'rgba(230, 188, 110, 0.55)';
          ctx.fillStyle = 'rgba(38, 26, 18, 0.28)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(8, p.radius * 0.95), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (mods.homing) {
          ctx.strokeStyle = '#6ce8ff';
          ctx.globalAlpha = reduceFlash ? 0.28 : 0.44;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(9, p.radius + 3), nowSec * 4 + p.uid, nowSec * 4 + p.uid + Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (p.relicVisual) {
        const rr = Math.max(5.5, p.radius);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        if (p.relicVisual === 'key_blade') {
          // 铜齿万能匙：古铜键柄 + 曜白尖锋 + 钥匙双齿（一眼可辨友军）
          ctx.fillStyle = '#f2d28b';
          ctx.fillRect(-rr * 1.15, -1.6, rr * 1.9, 3.2);
          ctx.fillStyle = '#fffdf2';
          ctx.beginPath();
          ctx.moveTo(rr * 1.45, 0);
          ctx.lineTo(rr * 0.45, -rr * 0.55);
          ctx.lineTo(rr * 0.45, rr * 0.55);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#d4a857';
          ctx.fillRect(-rr * 0.65, 1.6, 2.5, 3.2);
          ctx.fillRect(-rr * 0.2, 1.6, 2.5, 2.6);
          ctx.strokeStyle = '#fffdf2';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-rr * 1.25, 0, rr * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.relicVisual === 'coin_split') {
          // 回声铜币分裂金弹：亮金羽刃 + 星白芯（无圆球黑框）
          ctx.fillStyle = 'rgba(255, 232, 148, 0.35)';
          ctx.beginPath();
          ctx.arc(0, 0, rr * 1.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f6cb64';
          ctx.beginPath();
          ctx.moveTo(rr * 1.35, 0);
          ctx.lineTo(-rr * 0.15, -rr * 0.68);
          ctx.lineTo(-rr * 0.95, 0);
          ctx.lineTo(-rr * 0.15, rr * 0.68);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fffdf5';
          ctx.beginPath();
          ctx.moveTo(rr * 0.85, 0);
          ctx.lineTo(-rr * 0.1, -rr * 0.32);
          ctx.lineTo(-rr * 0.48, 0);
          ctx.lineTo(-rr * 0.1, rr * 0.32);
          ctx.closePath();
          ctx.fill();
        } else if (p.relicVisual === 'candle_flame') {
          // 活体烛台火舌：暖金泪滴尖焰（无红黑边）
          ctx.fillStyle = '#f5b84c';
          ctx.beginPath();
          ctx.moveTo(rr * 1.3, 0);
          ctx.quadraticCurveTo(0, -rr * 0.88, -rr * 1.05, 0);
          ctx.quadraticCurveTo(0, rr * 0.88, rr * 1.3, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff7d6';
          ctx.beginPath();
          ctx.moveTo(rr * 0.72, 0);
          ctx.quadraticCurveTo(0, -rr * 0.42, -rr * 0.52, 0);
          ctx.quadraticCurveTo(0, rr * 0.42, rr * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.relicVisual === 'mime_star') {
          // 哑剧星屑：清透冰青四角星菱（绝不撞敌方紫球）
          ctx.fillStyle = '#7bf0ff';
          ctx.beginPath();
          ctx.moveTo(rr * 1.25, 0);
          ctx.lineTo(rr * 0.2, -rr * 0.22);
          ctx.lineTo(0, -rr * 1.05);
          ctx.lineTo(-rr * 0.2, -rr * 0.22);
          ctx.lineTo(-rr * 1.25, 0);
          ctx.lineTo(-rr * 0.2, rr * 0.22);
          ctx.lineTo(0, rr * 1.05);
          ctx.lineTo(rr * 0.2, rr * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f2feff';
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.34, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.relicVisual === 'cat_bristle') {
          // 猫抓炸毛针刺：青白双色锐爪弧
          ctx.fillStyle = '#9ff5ff';
          ctx.beginPath();
          ctx.moveTo(rr * 1.35, 0);
          ctx.lineTo(-rr * 0.85, -rr * 0.58);
          ctx.lineTo(-rr * 0.45, 0);
          ctx.lineTo(-rr * 0.85, rr * 0.58);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff9d6';
          ctx.fillRect(-rr * 0.3, -1.2, rr * 1.15, 2.4);
        } else if (p.relicVisual === 'golden_arc') {
          // 借刀镰刃追踪金弧：清亮圣金双弯月
          ctx.strokeStyle = '#ffe89c';
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.arc(-rr * 0.3, 0, rr * 0.95, -1.1, 1.1);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          // bell_reflect 逆鸣丧钟反甩弹：银白亮青共鸣环
          ctx.strokeStyle = '#8ff5ff';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.88, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#f2feff';
          ctx.beginPath();
          ctx.arc(0, 0, rr * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        const hdProj = p.spriteId === 'proj_cat_paw' ? getHdCatProjectileImage() : getHdProjectileImage(p.spriteId);
        if (hdProj) {
          const sizeUnit = p.spriteId === 'proj_sword' ? 24 : p.spriteId === 'proj_dagger' ? 19 : p.spriteId === 'proj_cat_paw' ? 15 : 14;
          const drawSize = sizeUnit * p.scale;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.drawImage(hdProj, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
          ctx.restore();
        } else {
          drawPixelSprite(ctx, p.spriteId, p.x, p.y, p.scale, false, false, p.angle);
        }
      }

      // 修饰层表层：烬火火边弧晕 & 连锁雷弧微电火花（确定性相位，零 Math.random）
      if (mods?.ember || mods?.chain) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (mods.ember) {
          const flamePulse = reduceFlash ? 0.65 : 0.55 + 0.45 * Math.sin(nowSec * 18 + p.uid * 1.7);
          ctx.globalAlpha = (reduceFlash ? 0.26 : 0.46) * flamePulse;
          ctx.strokeStyle = '#ff9e2c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(8, p.radius + 2.5), p.angle - 1.1, p.angle + 1.1);
          ctx.stroke();
          ctx.strokeStyle = '#ffe066';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(6, p.radius), p.angle - 0.7, p.angle + 0.7);
          ctx.stroke();
        }
        if (mods.chain) {
          const arcPhase = nowSec * 16 + p.uid * 2.3;
          const r = Math.max(8, p.radius + 3);
          const a0 = arcPhase;
          const a1 = arcPhase + 1.3;
          const midR = r + 3.5 * Math.sin(arcPhase * 2.1);
          const midA = (a0 + a1) * 0.5;
          ctx.globalAlpha = reduceFlash ? 0.38 : 0.72;
          ctx.strokeStyle = '#7bf5ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(a0) * r, p.y + Math.sin(a0) * r);
          ctx.lineTo(p.x + Math.cos(midA) * midR, p.y + Math.sin(midA) * midR);
          ctx.lineTo(p.x + Math.cos(a1) * r, p.y + Math.sin(a1) * r);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 11.5 敌方高危弹幕（统一铁律：黑曜厚外环 + 猩红/品红/毒绯警示主色 + 刺白热核，与友军青/金/白彻底隔离）
    const epPulse = 0.88 + 0.12 * Math.sin(nowSec * 14);
    for (const ep of this.enemyProjectiles) {
      ctx.save();
      ctx.translate(ep.x, ep.y);
      ctx.rotate(ep.angle);
      if (ep.style === 'scythe') {
        // 深渊紫红黑衬镰弧
        ctx.strokeStyle = '#160414';
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 3, -Math.PI * 0.65, Math.PI * 0.4);
        ctx.stroke();
        ctx.strokeStyle = '#ff2a85';
        ctx.lineWidth = 4.4;
        ctx.stroke();
        ctx.strokeStyle = '#ffe8f2';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (ep.style === 'frost') {
        // 寒渊棱锥：加厚黑曜底 + 品红危险外沿 + 锐白冰尖（不再撞友军青弹）
        ctx.fillStyle = '#14030d';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 4, 0);
        ctx.lineTo(-ep.radius * 0.7 - 2.5, -ep.radius * 0.85 - 2.5);
        ctx.lineTo(-ep.radius - 2.5, 0);
        ctx.lineTo(-ep.radius * 0.7 - 2.5, ep.radius * 0.85 + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2e88';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 1.5, 0);
        ctx.lineTo(-ep.radius * 0.7, -ep.radius * 0.72);
        ctx.lineTo(-ep.radius, 0);
        ctx.lineTo(-ep.radius * 0.7, ep.radius * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d9f4ff';
        ctx.beginPath();
        ctx.moveTo(ep.radius * 0.72, 0);
        ctx.lineTo(-ep.radius * 0.35, -ep.radius * 0.38);
        ctx.lineTo(-ep.radius * 0.55, 0);
        ctx.lineTo(-ep.radius * 0.35, ep.radius * 0.38);
        ctx.closePath();
        ctx.fill();
      } else if (ep.style === 'bone') {
        // 黑曜骨矢：厚棱梭形骨刺（明显区分于纤细茧针）
        ctx.fillStyle = '#16030a';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 4, 0);
        ctx.lineTo(0, -5.8);
        ctx.lineTo(-ep.radius - 4, 0);
        ctx.lineTo(0, 5.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2957';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 1.5, 0);
        ctx.lineTo(0, -3.4);
        ctx.lineTo(-ep.radius - 1.5, 0);
        ctx.lineTo(0, 3.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff5f7';
        ctx.fillRect(-ep.radius * 0.55, -1.1, ep.radius * 1.1, 2.2);
      } else if (ep.style === 'silk') {
        // 猩红茧丝飞针：纤长尾叉飞针
        ctx.fillStyle = '#1a020b';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 5.5, 0);
        ctx.lineTo(-ep.radius - 3.5, -4.2);
        ctx.lineTo(-ep.radius + 0.5, 0);
        ctx.lineTo(-ep.radius - 3.5, 4.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2e63';
        ctx.beginPath();
        ctx.moveTo(ep.radius + 3.2, 0);
        ctx.lineTo(-ep.radius - 1.5, -2.5);
        ctx.lineTo(-ep.radius + 1.2, 0);
        ctx.lineTo(-ep.radius - 1.5, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd6e0';
        ctx.fillRect(-ep.radius * 0.4, -0.9, ep.radius * 1.15, 1.8);
      } else if (ep.style === 'acoustic') {
        // 尖啸音刃：告别撞冰环的青弧，改深紫品红厚衬边弧刃
        ctx.strokeStyle = '#16021c';
        ctx.lineWidth = 7.0;
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 1.8, -Math.PI * 0.58, Math.PI * 0.58);
        ctx.stroke();
        ctx.strokeStyle = '#f038ff';
        ctx.lineWidth = 4.0;
        ctx.stroke();
        ctx.strokeStyle = '#fff0ff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (ep.style === 'stardust') {
        // 星噬弹：告别撞哑剧星屑的紫金球，改赤绯黑核异端眼弹
        ctx.fillStyle = '#160208';
        ctx.beginPath();
        ctx.arc(0, 0, (ep.radius + 3.0) * epPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff1e56';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff85a2';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#160208';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 经典猩红敌弹 orb：加厚黑曜轮廓 + 高饱和红圈 + 刺白亮点
        ctx.fillStyle = '#160208';
        ctx.beginPath();
        ctx.arc(0, 0, (ep.radius + 3.0) * epPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2957';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-1.2, -1.2, ep.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 11.6 R8 棱镜观测眼穿透激光束（钴蓝黄铜外光晕 + 炽白核心）
    for (const beam of this.prismBeams) {
      const alpha = Math.max(0, beam.timer / beam.maxTimer);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.42 * alpha;
      ctx.strokeStyle = '#5ee0ff';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
      ctx.globalAlpha = 0.88 * alpha;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // 12. 闪电链
    // V1.4 裂穹瞬影（人形苍白雷影 + 嘲讽波纹）& 双极雷核持续电弧渲染
    for (const img of this.stormAfterimages) {
      const fade = Math.min(1, Math.max(0, img.timer / 0.45));
      const ripple = (nowSec * 1.45) % 1;
      const pulse = 0.88 + 0.12 * Math.sin(nowSec * 14);
      ctx.save();
      ctx.globalAlpha = fade;
      // 嘲讽扩散波纹
      ctx.strokeStyle = 'rgba(159, 245, 255, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(img.x, img.y, 18 + ripple * 46, 0, Math.PI * 2);
      ctx.stroke();
      // 竖直苍白雷光柱底座（V1.5 离屏缓存光晕）
      drawCachedGlow(ctx, img.x, img.y, 26 * pulse, '#7bf5ff', 0.72);
      // 苍白人形残影剪影（头部 + 披风躯干）
      ctx.fillStyle = 'rgba(216, 246, 255, 0.85)';
      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(img.x, img.y - 12, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(img.x - 9, img.y + 11);
      ctx.lineTo(img.x - 5, img.y - 5);
      ctx.lineTo(img.x + 5, img.y - 5);
      ctx.lineTo(img.x + 9, img.y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (let ai = 0; ai < this.bipolarArcs.length; ai++) {
      const arc = this.bipolarArcs[ai];
      const alpha = arc.isPersistent
        ? Math.min(1, Math.max(0.35, arc.timer / 0.4))
        : Math.max(0.2, arc.timer / Math.max(0.01, arc.maxTimer));
      const segs = 4;
      const dx = arc.x2 - arc.x1;
      const dy = arc.y2 - arc.y1;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      ctx.save();
      ctx.globalAlpha = alpha;
      const drawArcPath = () => {
        ctx.beginPath();
        ctx.moveTo(arc.x1, arc.y1);
        for (let s = 1; s < segs; s++) {
          const t = s / segs;
          const jitter = Math.sin(nowSec * 52 + s * 3.7 + ai * 2.1) * (arc.isPersistent ? 11 : 14);
          ctx.lineTo(arc.x1 + dx * t + px * jitter, arc.y1 + dy * t + py * jitter);
        }
        ctx.lineTo(arc.x2, arc.y2);
      };
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.isPersistent ? 5.2 : 6;
      drawArcPath();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = arc.isPersistent ? 2.0 : 2.4;
      drawArcPath();
      ctx.stroke();
      if (arc.isPersistent) {
        ctx.fillStyle = 'rgba(216, 246, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(arc.x1, arc.y1, 4.5, 0, Math.PI * 2);
        ctx.arc(arc.x2, arc.y2, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const bolt of this.lightnings) {
      const alpha = bolt.timer / bolt.maxTimer;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(123, 245, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#22b8cf';
      ctx.lineWidth = 7;
      ctx.beginPath();
      bolt.segments.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // 13. 分层战斗粒子（WebGL 就绪时将发光火花/余烬/冲击环/斩击十字交由 PixiJS GPU 加法层原生渲染）
    const useGpuVfx = this.webglStage.isReady();
    for (const pt of this.particles) {
      if (useGpuVfx && PixiGpuVfxLayer.isGpuHandledParticle(pt)) continue;
      const ratio = Math.max(0, pt.life / pt.maxLife);
      const kind = pt.kind ?? 'pixel';
      ctx.save();
      if (pt.additive) ctx.globalCompositeOperation = 'lighter';

      if (kind === 'spark') {
        const spd = Math.hypot(pt.vx, pt.vy) || 1;
        const len = (pt.length ?? 10) * (0.35 + ratio * 0.85);
        const sx = pt.x - (pt.vx / spd) * len;
        const sy = pt.y - (pt.vy / spd) * len;
        ctx.globalAlpha = Math.min(1, ratio * 1.35);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1, pt.size * ratio);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      } else if (kind === 'slash_mark') {
        const arm = pt.size * (0.65 + (1 - ratio) * 0.55);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.angle ?? 0);
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.2, 2.8 * ratio);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-arm, 0);
        ctx.lineTo(arm, 0);
        ctx.moveTo(0, -arm * 0.52);
        ctx.lineTo(0, arm * 0.52);
        ctx.stroke();
      } else if (kind === 'ring') {
        const progress = 1 - ratio;
        const radius = Math.max(2, (pt.maxRadius ?? 28) * (0.25 + 0.75 * (1 - (1 - progress) * (1 - progress))));
        ctx.globalAlpha = ratio * 0.82;
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(0.8, pt.size * ratio);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind === 'smoke') {
        const r = pt.size * (0.7 + (1 - ratio) * 0.85);
        ctx.globalAlpha = ratio * 0.36;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'ember') {
        const sz = Math.max(1.5, pt.size * (0.45 + ratio * 0.55));
        ctx.globalAlpha = Math.min(1, ratio * 1.2);
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x - sz * 0.5), Math.round(pt.y - sz * 0.5), sz, sz);
      } else {
        ctx.globalAlpha = ratio;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 13.5 幽暗石窟及第 2~4 层 V4 前景残墙遮挡层（自动避让南门通道，不遮挡地面与石板法阵）
    if (!isCatDen) {
      if (theme === 'crypt') {
        this.renderCryptV4Foreground(ctx, room);
      } else if (isExtraThemeV4(theme)) {
        this.renderExtraThemeV4Foreground(ctx, room, theme);
      }
    }

    // 13.8 V1.9.2 敌人击杀消散残影（实体之后、飘字与 HUD 之前）
    this.roomVariants.renderProps(ctx, room.width, room.height);
    this.hauntSystem.renderEntities(ctx, this.player.x, this.player.y);
    this.v2RelicRuntime.renderEntities(ctx);
    const v21MoveLen = Math.hypot(this.player.vx, this.player.vy);
    const v21InvertedActive =
      (this.player.upgrades.inverted_idol ?? 0) > 0 &&
      v21MoveLen > 20 &&
      (this.player.vx / v21MoveLen) * Math.cos(this.player.aimAngle) +
        (this.player.vy / v21MoveLen) * Math.sin(this.player.aimAngle) <
        -0.2;
    this.v21RelicRuntime.renderPlayerAura(ctx, this.player.x, this.player.y, {
      catX: this.cat.x,
      catY: this.cat.y,
      invertedIdolActive: v21InvertedActive,
      hauntCount: this.hauntSystem.getIds().length,
      hasCollar: (this.player.upgrades.blasphemous_collar ?? 0) > 0,
      hasHourglass: (this.player.upgrades.arrhythmia_hourglass ?? 0) > 0,
      sanity: this.player.sanity ?? 100,
      gilded: this.gildedRelicIds
    });
    this.decals.renderDeathGhosts(ctx, nowSec, this.settings.reduceFlash);

    // 14. 伤害飘字
    ctx.font = '900 13px "Press Start 2P", "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(ft.x), Math.round(ft.y));
      ctx.scale(ft.scale, ft.scale);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(7, 9, 13, 0.92)';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // 14.8 主角周身柔和暖琥珀提灯/烛光光晕 + 主题专属飘浮氛围粒子（A+C 氛围签名）
    ctx.save();
    ctx.translate(Math.round(this.viewW / 2), Math.round(this.viewH / 2 + this.camOffsetY));
    ctx.scale(effectiveScale, effectiveScale);
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(-this.camY + shakeY));
    const lanternFlicker = 1 + Math.sin(nowSec * 6.5) * 0.03 + Math.sin(nowSec * 13.7) * 0.015;
    if (isCatDen) {
      drawSteppedLightPool(ctx, this.player.x, this.player.y + 4, 118 * lanternFlicker, '255, 198, 220', 0.22, {
        softRimAlpha: 0.08,
        squashY: 0.86
      });
      renderCatDenAmbientParticles(ctx, room, nowSec);
    } else {
      drawSteppedLightPool(
        ctx,
        this.player.x,
        this.player.y + 4,
        114 * lanternFlicker,
        theme === 'ossuary' ? '143, 230, 232' : '238, 184, 98',
        0.17,
        { softRimAlpha: 0.06, squashY: 0.86 }
      );

      // R5a 第 5 层「潮汐回廊」涨落潮星潮水纹覆层
      if (theme === 'tide') {
        const rHalfW = room.width / 2;
        const rHalfH = room.height / 2;
        ctx.save();
        if (this.tidePhase === 'high') {
          ctx.fillStyle = 'rgba(20, 128, 162, 0.14)';
          ctx.fillRect(-rHalfW, -rHalfH, room.width, room.height);
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.34)';
          ctx.lineWidth = 2;
          for (let w = 0; w < 5; w++) {
            const wy = -rHalfH + ((w * 118 + nowSec * 28) % room.height);
            ctx.beginPath();
            ctx.moveTo(-rHalfW + 12, wy);
            for (let wx = -rHalfW + 32; wx <= rHalfW - 12; wx += 48) {
              ctx.lineTo(wx, wy + Math.sin(wx * 0.03 + nowSec * 3.4 + w) * 4.5);
            }
            ctx.stroke();
          }
        } else if (this.tidePhase === 'rising') {
          const pulse = 0.16 + Math.sin(nowSec * 8.5) * 0.1;
          ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(3)})`;
          ctx.lineWidth = 10;
          ctx.strokeRect(-rHalfW + 5, -rHalfH + 5, room.width - 10, room.height - 10);
        } else {
          ctx.fillStyle = 'rgba(153, 246, 228, 0.28)';
          for (let s = 0; s < 10; s++) {
            const sx = -rHalfW + 36 + ((s * 137) % Math.max(40, room.width - 72));
            const sy = -rHalfH + 36 + ((s * 89) % Math.max(40, room.height - 72));
            const tw = 0.35 + Math.sin(nowSec * 4.2 + s * 1.7) * 0.3;
            ctx.globalAlpha = Math.max(0.08, tw);
            ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
          }
        }
        ctx.restore();
      }

      // R5b 第 6 层「沉眠之茧」逆星中枢黄铜控制台与活体茧膜封门渲染
      if (theme === 'cocoon') {
        const rHalfW = room.width / 2;
        const rHalfH = room.height / 2;
        ctx.save();
        if (room.type === 'start') {
          const cx = 0;
          const cy = -140;
          const pulse = 0.72 + Math.sin(nowSec * 4.2) * 0.25;
          const isEngineActive = !this.observatoryEventDone || this.observatorySpared === true;
          const diffImg = getDiffEngineImage(isEngineActive);

          // 脚下柔和接地阴影与活跃态青蓝星象呼吸光环
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.ellipse(cx, cy + 32, 34, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isEngineActive
            ? `rgba(92, 225, 255, ${(this.observatoryEventDone ? 0.14 : 0.22 * pulse).toFixed(3)})`
            : 'rgba(110, 122, 138, 0.16)';
          ctx.beginPath();
          ctx.arc(cx, cy, isEngineActive ? 42 + Math.sin(nowSec * 3.1) * 2.5 : 36, 0, Math.PI * 2);
          ctx.fill();

          if (diffImg) {
            const drawSz = 92;
            const prevSmooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(diffImg, Math.round(cx - drawSz / 2), Math.round(cy - drawSz / 2), drawSz, drawSz);
            if (isEngineActive) {
              // 星象玻璃表盘与电弧的极轻微青蓝辉光呼吸，与暗褐环境拉开层级
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const gAlpha = this.observatoryEventDone ? 0.14 : 0.22 * pulse;
              drawCachedGlow(ctx, cx, cy - 2, 28, '#6ee8ff', gAlpha);
              ctx.restore();
            }
            ctx.imageSmoothingEnabled = prevSmooth;
          } else {
            ctx.strokeStyle = isEngineActive ? '#f59e0b' : '#788496';
            ctx.lineWidth = 3;
            ctx.strokeRect(cx - 24, cy - 18, 48, 36);
            ctx.fillStyle = isEngineActive ? '#2a2216' : '#262d38';
            ctx.fillRect(cx - 22, cy - 16, 44, 32);
            ctx.fillStyle = isEngineActive ? '#6ce8ff' : '#8fa1b5';
            ctx.fillRect(cx - 14, cy - 9, 28, 12);
          }

          ctx.fillStyle = this.observatoryEventDone
            ? (this.observatorySpared ? '#7ce8ff' : '#9ca3af')
            : '#fcd34d';
          ctx.font = 'bold 12px "Noto Sans SC", monospace';
          ctx.textAlign = 'center';
          const diffLabel = this.observatoryEventDone
            ? this.observatorySpared ? '赫耳墨斯 · 已重启' : '逆星中枢 · 已拆解'
            : '零号差分机 · 走近抉择';
          ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          ctx.lineWidth = 3;
          ctx.strokeText(diffLabel, cx, cy - 48);
          ctx.fillText(diffLabel, cx, cy - 48);
        }
        if (this.cocoonSealed) {
          const sealPulse = 0.65 + Math.sin(nowSec * 6.5) * 0.25;
          ctx.fillStyle = `rgba(217, 119, 6, ${(0.42 * sealPulse).toFixed(3)})`;
          ctx.strokeStyle = '#fcd34d';
          ctx.lineWidth = 3;
          if (room.doors.up) {
            ctx.fillRect(-DOOR_HALF_WIDTH, -rHalfH - 6, DOOR_HALF_WIDTH * 2, 22);
            ctx.strokeRect(-DOOR_HALF_WIDTH, -rHalfH - 6, DOOR_HALF_WIDTH * 2, 22);
          }
          if (room.doors.down) {
            ctx.fillRect(-DOOR_HALF_WIDTH, rHalfH - 16, DOOR_HALF_WIDTH * 2, 22);
            ctx.strokeRect(-DOOR_HALF_WIDTH, rHalfH - 16, DOOR_HALF_WIDTH * 2, 22);
          }
          if (room.doors.left) {
            ctx.fillRect(-rHalfW - 6, -DOOR_HALF_WIDTH, 22, DOOR_HALF_WIDTH * 2);
            ctx.strokeRect(-rHalfW - 6, -DOOR_HALF_WIDTH, 22, DOOR_HALF_WIDTH * 2);
          }
          if (room.doors.right) {
            ctx.fillRect(rHalfW - 16, -DOOR_HALF_WIDTH, 22, DOOR_HALF_WIDTH * 2);
            ctx.strokeRect(rHalfW - 16, -DOOR_HALF_WIDTH, 22, DOOR_HALF_WIDTH * 2);
          }
        }
        ctx.restore();
      }

      if (!this.webglStage.isReady()) {
        const ambientColor =
          theme === 'ossuary'
            ? '#b8e8f2'
            : theme === 'abyss'
            ? '#e88b45'
            : theme === 'rift'
            ? '#8fe6e8'
            : theme === 'tide'
            ? '#5eead4'
            : theme === 'cocoon'
            ? '#fbbf24'
            : theme === 'observatory'
            ? '#7fd8ff'
            : theme === 'belfry'
            ? '#c9c2e8'
            : theme === 'dreamcore'
            ? '#e879f9'
            : '#e6bc6a';
        const rHalfW = room.width / 2;
        const rHalfH = room.height / 2;
        for (let i = 0; i < 16; i++) {
          const px = -rHalfW + ((i * 97 + nowSec * (6 + (i % 4) * 2.5)) % room.width);
          const driftY = theme === 'ossuary' ? nowSec * (10 + (i % 3) * 4) : -nowSec * (7 + (i % 3) * 3);
          const py = -rHalfH + ((((i * 61 + driftY) % room.height) + room.height) % room.height);
          const alpha = 0.16 + Math.sin(nowSec * 2.6 + i * 1.4) * 0.12;
          ctx.globalAlpha = Math.max(0.05, alpha);
          ctx.fillStyle = ambientColor;
          ctx.fillRect(Math.round(px), Math.round(py), i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
        }
      }
    }
    if (this.roomMechanics.activeMechanic) {
      this.roomMechanics.renderOverlay(ctx, room.width, room.height, this.player.x, this.player.y, this.player.aimAngle, this.enemies, nowSec);
    }
    ctx.restore();

    // 15. 冷峻板岩暗角（WebGL 就绪时交由 GPU 管线统一渲染，避免双重压暗）
    if (!this.webglStage.isReady()) {
      drawAmbientVignette(
        ctx,
        this.viewW,
        this.viewH,
        isCatDen ? '148, 66, 104' : '8, 12, 17',
        isCatDen ? 0.28 : 0.42
      );
    }

    // 15.3 V1.2 心智掉 San 屏幕边缘紫绯呼吸暗角（尊重 reduceFlash，严守 save/restore 配对）
    if (this.phase === 'playing') {
      const sanTier = this.getSanityTier();
      const calmOn = (this.player.calmTimer ?? 0) > 0;
      if (calmOn) {
        ctx.save();
        const calmAlpha = this.settings.reduceFlash ? 0.1 : 0.14 + Math.sin(nowSec * 4.2) * 0.04;
        const g = ctx.createRadialGradient(
          this.viewW * 0.5,
          this.viewH * 0.5,
          Math.min(this.viewW, this.viewH) * 0.36,
          this.viewW * 0.5,
          this.viewH * 0.5,
          Math.max(this.viewW, this.viewH) * 0.72
        );
        g.addColorStop(0, 'rgba(255, 224, 120, 0)');
        g.addColorStop(1, `rgba(255, 214, 112, ${calmAlpha.toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.restore();
      } else if (sanTier !== 'lucid') {
        ctx.save();
        const pulse = this.settings.reduceFlash ? 0.5 : 0.5 + 0.5 * Math.sin(nowSec * (sanTier === 'shattered' ? 4.2 : 2.2));
        const edgeAlpha =
          sanTier === 'uneasy'
            ? 0.12 + pulse * 0.06
            : sanTier === 'frayed'
            ? 0.22 + pulse * 0.1
            : 0.32 + pulse * 0.14;
        const rgb = sanTier === 'uneasy' ? '122, 58, 178' : sanTier === 'frayed' ? '156, 36, 114' : '142, 18, 58';
        const g = ctx.createRadialGradient(
          this.viewW * 0.5,
          this.viewH * 0.5,
          Math.min(this.viewW, this.viewH) * 0.3,
          this.viewW * 0.5,
          this.viewH * 0.5,
          Math.max(this.viewW, this.viewH) * 0.72
        );
        g.addColorStop(0, `rgba(${rgb}, 0)`);
        g.addColorStop(1, `rgba(${rgb}, ${edgeAlpha.toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.restore();
      }
    }

    // 15.5 R10 跨幕视觉记忆点（第 4 层星渊帷幕 / 第 7 层钟楼熄烛）
    if (this.stageMemoryTimer > 0 && this.stageMemoryKind) {
      const total = 3.2;
      const elapsed = total - this.stageMemoryTimer;
      const progress = Math.max(0, Math.min(1, elapsed / total));
      const reduceFlash = this.settings.reduceFlash;
      ctx.save();
      if (this.stageMemoryKind === 'rift_stars') {
        const fade = Math.sin(progress * Math.PI);
        const veilAlpha = (reduceFlash ? 0.14 : 0.24) * fade;
        const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
        grad.addColorStop(0, `rgba(43, 22, 68, ${veilAlpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(110, 71, 28, ${(veilAlpha * 0.85).toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.viewW, this.viewH);

        const starCount = 28;
        for (let i = 0; i < starCount; i++) {
          const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
          const ry0 = ((Math.sin(i * 78.233 + 1.7) * 19341.123) % 1 + 1) % 1;
          const sx = rx * this.viewW;
          const sy = ((ry0 - progress * 0.24) % 1 + 1) % 1 * this.viewH;
          const r = 1.4 + (i % 3) * 0.8;
          const twinkle = reduceFlash ? 0.7 : 0.55 + 0.45 * Math.sin(elapsed * 5 + i * 1.9);
          ctx.globalAlpha = fade * twinkle * (reduceFlash ? 0.55 : 0.85);
          ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#d6b8ff';
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (this.stageMemoryKind === 'belfry_blackout') {
        if (elapsed <= 1.3) {
          const p = elapsed / 1.3;
          const dimAlpha = (reduceFlash ? 0.28 : 0.54) * Math.sin(p * Math.PI);
          ctx.fillStyle = `rgba(6, 7, 14, ${dimAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, this.viewW, this.viewH);
        } else {
          const p = (elapsed - 1.3) / (total - 1.3);
          const glowAlpha = (reduceFlash ? 0.14 : 0.24) * Math.sin(p * Math.PI);
          drawCachedGlow(ctx, this.viewW * 0.5, this.viewH * 0.45, Math.max(this.viewW, this.viewH) * 0.52, '#ffda80', glowAlpha);
        }
      }
      ctx.restore();
    }

    // V1.6 击败瓦尔戈斯后的白金破晓转场遮罩
    if (this.valgothArena.dawnFxTimer > 0) {
      renderValgothDawnOverlay(ctx, this.valgothArena, this.viewW, this.viewH);
    }

    // 16. 桌面鼠标准星
    if (this.phase === 'playing' && this.mouseInside && !this.isTouchMode) {
      const mx = Math.round(this.mouseScreenX);
      const my = Math.round(this.mouseScreenY);
      ctx.save();
      ctx.strokeStyle = this.mouseFiring ? '#ffe066' : 'rgba(123, 245, 255, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = this.mouseFiring ? '#ffe066' : '#ffffff';
      ctx.fillRect(mx - 1, my - 1, 2, 2);
      ctx.restore();
    }

    // 17. 移动端双虚拟摇杆（遵循设置中的显示模式、位置偏移、大小、透明度与左右手互换）
    if ((this.phase === 'playing' || this.settingsPreviewActive) && this.shouldShowSticks()) {
      const a = this.getStickAnchors();
      this.renderVirtualStick(
        ctx,
        this.moveStick,
        a.moveX,
        a.moveY,
        '移动',
        'rgba(123, 245, 255, 0.8)',
        'rgba(123, 245, 255, 0.25)'
      );
      this.renderVirtualStick(
        ctx,
        this.aimStick,
        a.aimX,
        a.aimY,
        '射击',
        'rgba(255, 209, 102, 0.88)',
        'rgba(255, 110, 102, 0.28)'
      );
    }

    // 18. PixiJS WebGL 实时暗场光照 + GPU 选择性 Bloom 辉光 + 重击色差后处理
    if (this.webglStage.isReady()) {
      const camWorldX = Math.round(this.camX - shakeX);
      const camWorldY = Math.round(this.camY - shakeY);
      const lights: WebGLLight[] = [];
      const emitters: GpuEmitterPoint[] = [];

      // 主角随身暖琥珀提灯 / 寒霜灯火（照亮四周砖石并拉出 2.5D 砖边立体高光，柔化中心峰值防止猫毛与剑锋过曝）
      if (isCatDen) {
        this.pushWorldLight(lights, this.player.x, this.player.y + 4, 305 * lanternFlicker, 1.0, 0.84, 0.90, 0.78, camWorldX, camWorldY, effectiveScale, 0.90);
      } else if (theme === 'ossuary') {
        this.pushWorldLight(lights, this.player.x, this.player.y + 4, 310 * lanternFlicker, 0.52, 0.90, 1.0, 0.90, camWorldX, camWorldY, effectiveScale, 0.90);
      } else {
        this.pushWorldLight(lights, this.player.x, this.player.y + 4, 310 * lanternFlicker, 1.0, 0.72, 0.34, 0.94, camWorldX, camWorldY, effectiveScale, 0.90);
      }

      // 特殊房间核心光源与 GPU 体积光晕（黑市双灯笼 / 契约祭坛 / 神龛）
      if (room.type === 'shop') {
        this.pushWorldLight(lights, -64, -34, 165 * lanternFlicker, 1.0, 0.64, 0.22, 1.25, camWorldX, camWorldY, effectiveScale, 0.88);
        this.pushWorldLight(lights, 64, -34, 165 * lanternFlicker, 1.0, 0.64, 0.22, 1.25, camWorldX, camWorldY, effectiveScale, 0.88);
        emitters.push(
          { x: -64, y: -42, color: 0xffa838, radius: 74, intensity: 0.95, sparks: true, seed: 1.1 },
          { x: 64, y: -42, color: 0xffa838, radius: 74, intensity: 0.95, sparks: true, seed: 2.7 }
        );
      } else if (room.type === 'altar' || room.type === 'shrine' || room.type === 'cursed') {
        this.pushWorldLight(lights, 0, -24, 210 * lanternFlicker, 0.88, 0.44, 1.0, 1.18, camWorldX, camWorldY, effectiveScale, 0.88);
        emitters.push({ x: 0, y: -28, color: 0xc978ff, radius: 92, intensity: 0.9, sparks: true, seed: 4.3 });
      } else if (room.type === 'treasure') {
        this.pushWorldLight(lights, 0, -18, 195 * lanternFlicker, 1.0, 0.80, 0.32, 1.15, camWorldX, camWorldY, effectiveScale, 0.88);
        emitters.push({ x: 0, y: -22, color: 0xffd65c, radius: 85, intensity: 0.85, sparks: true, seed: 5.2 });
      }

      // 守护圣烛光源
      if (this.roomCandle && this.roomCandle.hp > 0) {
        this.pushWorldLight(lights, this.roomCandle.x, this.roomCandle.y - 6, 190 * lanternFlicker, 1.0, 0.78, 0.36, 1.18, camWorldX, camWorldY, effectiveScale, 0.88);
        emitters.push({ x: this.roomCandle.x, y: this.roomCandle.y - 12, color: 0xffc65c, radius: 76, intensity: 0.9, sparks: true, seed: 3.3 });
      }

      // Boss 房通关下层传送门
      if (room.type === 'boss' && room.cleared) {
        this.pushWorldLight(lights, 0, -40, 240, 0.38, 0.92, 1.0, 1.4, camWorldX, camWorldY, effectiveScale, 0.9);
        emitters.push({ x: 0, y: -44, color: 0x62f2ff, radius: 118, intensity: 1.05, sparks: true, seed: 6.1 });
      }

      // 房间火盆光源 + GPU 体积光晕 + 上升炽热火星
      for (const box of room.obstacles) {
        if (box.kind === 'brazier') {
          const bf = 1 + Math.sin(nowSec * 9.5 + box.x * 0.1) * 0.06;
          this.pushWorldLight(lights, box.x, box.y - 6, 230 * bf, 1.0, 0.56, 0.18, 1.38, camWorldX, camWorldY, effectiveScale, 0.86);
          emitters.push({
            x: box.x,
            y: box.y - 14,
            color: theme === 'ossuary' ? 0x6ce8ff : 0xff8b2b,
            radius: 96,
            intensity: 1.05,
            sparks: true,
            seed: box.x * 0.13 + box.y * 0.07
          });
        }
      }

      // 闪电链瞬时强光
      for (const bolt of this.lightnings) {
        const alpha = Math.max(0, bolt.timer / bolt.maxTimer);
        this.pushWorldLight(lights, bolt.x, bolt.y, Math.max(165, bolt.radius * 2.4), 0.46, 0.96, 1.0, 1.5 * alpha, camWorldX, camWorldY, effectiveScale, 1.0);
      }

      // 武器挥砍刀光瞬时闪光
      for (const arc of this.slashArcs) {
        const ratio = Math.max(0, arc.timer / Math.max(0.001, arc.maxTimer));
        const ax = arc.x + Math.cos(arc.angle) * (arc.radius * 0.48);
        const ay = arc.y + Math.sin(arc.angle) * (arc.radius * 0.48);
        const isArcane = arc.style === 'arcane';
        this.pushWorldLight(
          lights,
          ax,
          ay,
          Math.max(135, arc.radius * 2.1),
          isArcane ? 0.56 : 1.0,
          isArcane ? 0.88 : 0.80,
          isArcane ? 1.0 : 0.42,
          1.15 * ratio,
          camWorldX,
          camWorldY,
          effectiveScale,
          1.0
        );
      }

      // 房间通道门溢光（优先亮起特殊门与探索门）
      const doorOffsets: Array<[Direction, number, number]> = [
        ['up', 0, -halfH + 14],
        ['down', 0, halfH - 14],
        ['left', -halfW + 14, 0],
        ['right', halfW - 14, 0]
      ];
      for (const [dir, dx, dy] of doorOffsets) {
        if (!room.doors[dir]) continue;
        const locked = !room.cleared;
        if (locked) {
          this.pushWorldLight(lights, dx, dy, 130, 1.0, 0.22, 0.28, 0.78, camWorldX, camWorldY, effectiveScale, 0.9);
        } else {
          const col: [number, number, number] =
            theme === 'ossuary'
              ? [0.46, 0.88, 1.0]
              : theme === 'rift'
              ? [0.68, 0.54, 1.0]
              : theme === 'tide'
              ? [0.36, 0.92, 0.84]
              : theme === 'cocoon'
              ? [0.96, 0.68, 0.24]
              : theme === 'observatory'
              ? [0.50, 0.85, 1.0]
              : theme === 'belfry'
              ? [0.76, 0.72, 0.92]
              : theme === 'dreamcore'
              ? [0.92, 0.44, 0.92]
              : [1.0, 0.70, 0.30];
          this.pushWorldLight(lights, dx, dy, 152, col[0], col[1], col[2], 0.88, camWorldX, camWorldY, effectiveScale, 0.9);
        }
      }

      // 玩家亮色投射物（火球 / 闪电 / 暴击弹幕）动态随行微光
      for (let i = 0; i < this.projectiles.length && lights.length < 14; i++) {
        const p = this.projectiles[i];
        if (p.emberLevel > 0 || p.isCrit) {
          this.pushWorldLight(lights, p.x, p.y, 108, 1.0, 0.66, 0.28, 0.78, camWorldX, camWorldY, effectiveScale, 1.0);
        } else if (p.chainLevel > 0 || i % 2 === 0) {
          this.pushWorldLight(lights, p.x, p.y, 88, 0.58, 0.92, 1.0, 0.58, camWorldX, camWorldY, effectiveScale, 1.0);
        }
      }

      // 敌方高危弹幕微红/冰蓝警示光
      for (let i = 0; i < this.enemyProjectiles.length && lights.length < 16; i += 2) {
        const ep = this.enemyProjectiles[i];
        const isFrost = ep.style === 'frost';
        this.pushWorldLight(lights, ep.x, ep.y, 82, isFrost ? 0.46 : 1.0, isFrost ? 0.92 : 0.26, isFrost ? 1.0 : 0.38, 0.60, camWorldX, camWorldY, effectiveScale, 1.0);
      }

      this.webglStage.renderFrame(lights, this.getWebGLMoodProfile(theme, isCatDen), this.trauma, nowSec, {
        particles: this.particles,
        camera: {
          camX: camWorldX,
          camY: camWorldY,
          camOffsetY: this.camOffsetY,
          scale: effectiveScale,
          viewW: this.viewW,
          viewH: this.viewH
        },
        theme,
        isCatDen,
        emitters,
        reduceFlash: this.settings.reduceFlash
      });
    }
  }

  // === 复古 16-bit 建筑与环境辅助绘制 ===
  private renderPixelFlame(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    nowSec: number,
    seed: number,
    variant: 'fire' | 'soul' = 'fire'
  ): void {
    const f1 = Math.sin(nowSec * 12 + seed) * 1.4;
    const f2 = Math.cos(nowSec * 16 + seed * 1.7) * 1.2;
    const cOuter = variant === 'soul' ? '#2342a6' : '#c93c14';
    const cMid = variant === 'soul' ? '#1fb7cf' : '#ff9e2c';
    const cCore = variant === 'soul' ? '#e8f1ff' : '#ffe066';
    const cSpark = variant === 'soul' ? '#7bf5ff' : '#ff9e2c';

    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    // 外层烈焰
    ctx.fillStyle = cOuter;
    ctx.fillRect(-7 * scale, -6 * scale, 14 * scale, 11 * scale);
    ctx.fillRect((-5 + f1 * 0.4) * scale, (-11 - Math.abs(f2)) * scale, 10 * scale, 6 * scale);
    // 中层亮焰
    ctx.fillStyle = cMid;
    ctx.fillRect(-5 * scale, -5 * scale, 10 * scale, 9 * scale);
    ctx.fillRect((-3 + f2 * 0.5) * scale, (-9 - Math.abs(f1)) * scale, 6 * scale, 6 * scale);
    // 焰心
    ctx.fillStyle = cCore;
    ctx.fillRect(-2.5 * scale, -3 * scale, 5 * scale, 6 * scale);
    // 向上飘散的火星
    for (let i = 0; i < 2; i++) {
      const p = (nowSec * 1.4 + seed * 0.3 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = i === 0 ? cCore : cSpark;
      const sx = (Math.sin(nowSec * 6 + seed + i * 3) * 5 + (i === 0 ? -2 : 2)) * scale;
      const sy = (-8 - p * 18) * scale;
      ctx.fillRect(sx, sy, 2 * scale, 2 * scale);
    }
    ctx.restore();
  }

  private renderWallTorch(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    nowSec: number,
    seed: number,
    variant: 'fire' | 'soul' = 'fire'
  ): void {
    const flicker = 0.88 + Math.sin(nowSec * 10 + seed) * 0.12;
    const glowRgb = variant === 'soul' ? '76, 201, 240' : '255, 158, 44';
    ctx.save();
    // 离散像素暖光扩散到地面
    drawSteppedLightPool(ctx, x, y + 6, 56 * flicker, glowRgb, 0.22 * flicker, {
      steps: 3,
      softRimAlpha: 0.05
    });

    // 铸铁壁挂托架
    ctx.fillStyle = '#110c1e';
    ctx.fillRect(x - 5, y - 2, 10, 14);
    ctx.fillStyle = '#4f5573';
    ctx.fillRect(x - 4, y + 1, 8, 5);
    ctx.fillStyle = '#8a5036';
    ctx.fillRect(x - 2, y + 4, 4, 7);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(x - 3, y + 1, 6, 2);
    ctx.restore();

    this.renderPixelFlame(ctx, x, y - 2, 0.58, nowSec, seed, variant);
  }

  private renderDetailedWalls(
    ctx: CanvasRenderingContext2D,
    roomW: number,
    roomH: number,
    wallPal: ThemeWallPalette,
    nowSec: number,
    skipNorthTorchX: number[] = []
  ): void {
    const hw = roomW / 2;
    const hh = roomH / 2;
    const wt = WALL_THICKNESS;
    const faceH = 18;

    // 0) 墙壁内侧地面 AO 柔和环境阴影（极大提升立体感）
    ctx.save();
    ctx.fillStyle = 'rgba(8, 6, 16, 0.42)';
    ctx.fillRect(-hw, -hh, roomW, 12);
    ctx.fillStyle = 'rgba(8, 6, 16, 0.2)';
    ctx.fillRect(-hw, -hh + 12, roomW, 10);
    ctx.fillRect(-hw, -hh, 10, roomH);
    ctx.fillRect(hw - 10, -hh, 10, roomH);
    ctx.fillRect(-hw, hh - 8, roomW, 8);
    ctx.restore();

    // 1) 外围墙体深色轮廓基座
    ctx.fillStyle = wallPal.mortar;
    ctx.fillRect(-hw - wt - 3, -hh - wt - 3, roomW + wt * 2 + 6, wt + 3);
    ctx.fillRect(-hw - wt - 3, hh, roomW + wt * 2 + 6, wt + 3);
    ctx.fillRect(-hw - wt - 3, -hh, wt + 3, roomH);
    ctx.fillRect(hw, -hh, wt + 3, roomH);

    // 2) 四周城墙顶面砌石（交错大石块 + 高光顶棱）
    const drawBrickStrip = (sx: number, sy: number, sw: number, sh: number, horiz: boolean) => {
      ctx.fillStyle = wallPal.wallTop;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = wallPal.mortar;
      if (horiz) {
        const step = 44;
        for (let bx = sx + step; bx < sx + sw - 6; bx += step) {
          ctx.fillRect(bx, sy, 2, sh);
          ctx.fillStyle = wallPal.wallTopHi;
          ctx.fillRect(bx + 2, sy + 2, 2, sh - 6);
          ctx.fillStyle = wallPal.mortar;
        }
        ctx.fillStyle = wallPal.wallTopHi;
        ctx.fillRect(sx + 2, sy + 2, sw - 4, 3);
        ctx.fillStyle = wallPal.wallFaceLo;
        ctx.fillRect(sx + 2, sy + sh - 3, sw - 4, 3);
      } else {
        const step = 44;
        for (let by = sy + step; by < sy + sh - 6; by += step) {
          ctx.fillRect(sx, by, sw, 2);
          ctx.fillStyle = wallPal.wallTopHi;
          ctx.fillRect(sx + 2, by + 2, sw - 6, 2);
          ctx.fillStyle = wallPal.mortar;
        }
        ctx.fillStyle = wallPal.wallTopHi;
        ctx.fillRect(sx + 2, sy + 2, 3, sh - 4);
        ctx.fillStyle = wallPal.wallFaceLo;
        ctx.fillRect(sx + sw - 3, sy + 2, 3, sh - 4);
      }
    };

    drawBrickStrip(-hw - wt, -hh - wt, roomW + wt * 2, wt - faceH, true);
    drawBrickStrip(-hw - wt, hh, roomW + wt * 2, wt, true);
    drawBrickStrip(-hw - wt, -hh, wt, roomH, false);
    drawBrickStrip(hw, -hh, wt, roomH, false);

    // 3) 北墙朝南的 2.5D 垂直立体砖墙立面（复古地牢最有质感的一笔！）
    const nfY = -hh - faceH;
    ctx.fillStyle = wallPal.wallFace;
    ctx.fillRect(-hw, nfY, roomW, faceH);
    ctx.fillStyle = wallPal.wallFaceLo;
    ctx.fillRect(-hw, nfY + faceH - 4, roomW, 4);
    ctx.fillStyle = wallPal.mortar;
    ctx.fillRect(-hw, nfY + 8, roomW, 2);
    for (let bx = -hw + 28; bx < hw - 8; bx += 36) {
      ctx.fillRect(bx, nfY, 2, 8);
      ctx.fillRect(bx + 18, nfY + 10, 2, 8);
    }
    // 顶檐高光压线
    ctx.fillStyle = wallPal.wallBorder;
    ctx.fillRect(-hw - wt, nfY - 2, roomW + wt * 2, 2);

    // 内墙收口细线
    ctx.strokeStyle = wallPal.wallBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(-hw, -hh, roomW, roomH);

    // 4) 四角厚重石柱墩帽（带凹槽与金色/青铜铆钉角）
    const corners = [
      { cx: -hw - wt / 2, cy: -hh - wt / 2 },
      { cx: hw + wt / 2, cy: -hh - wt / 2 },
      { cx: -hw - wt / 2, cy: hh + wt / 2 },
      { cx: hw + wt / 2, cy: hh + wt / 2 }
    ];
    for (const c of corners) {
      const s = wt + 6;
      ctx.fillStyle = wallPal.mortar;
      ctx.fillRect(c.cx - s / 2, c.cy - s / 2, s, s);
      ctx.fillStyle = wallPal.wallTop;
      ctx.fillRect(c.cx - s / 2 + 2, c.cy - s / 2 + 2, s - 4, s - 6);
      ctx.fillStyle = wallPal.wallTopHi;
      ctx.fillRect(c.cx - s / 2 + 4, c.cy - s / 2 + 4, s - 8, 4);
      ctx.fillRect(c.cx - s / 2 + 4, c.cy - s / 2 + 4, 4, s - 10);
      ctx.fillStyle = wallPal.wallFaceLo;
      ctx.fillRect(c.cx - s / 2 + 2, c.cy + s / 2 - 6, s - 4, 4);
      // 角落小金属饰钉
      ctx.fillStyle = '#e39a24';
      ctx.fillRect(c.cx - 4, c.cy - 4, 8, 8);
      ctx.fillStyle = wallPal.accentGlow;
      ctx.fillRect(c.cx - 2, c.cy - 2, 4, 4);
    }

    // 5) 北墙壁挂动态火把（避开门洞与特殊中心建筑）
    const torchPositions = [-hw * 0.62, -hw * 0.3, hw * 0.3, hw * 0.62];
    torchPositions.forEach((tx, idx) => {
      const tooClose = skipNorthTorchX.some((sx) => Math.abs(sx - tx) < 62);
      if (!tooClose) {
        this.renderWallTorch(ctx, tx, -hh - 10, nowSec, idx * 1.9, wallPal.torchFlame);
      }
    });
  }

  private renderRoomFloorDecals(ctx: CanvasRenderingContext2D, room: RoomData, wallPal: ThemeWallPalette): void {
    const hw = room.width / 2;
    const hh = room.height / 2;
    const seedBase = (room.gx + 17) * 73 + (room.gy + 23) * 139 + this.stage.stageNumber * 31;
    const pseudo = (n: number) => {
      const x = Math.sin(seedBase + n * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    ctx.save();
    // 起点房 & Boss 房中央复古石雕圆阵
    if (room.type === 'start' || room.type === 'boss') {
      const r = room.type === 'boss' ? 128 : 88;
      const strokeCol =
        room.type === 'boss' ? 'rgba(255, 71, 105, 0.28)' : 'rgba(123, 245, 255, 0.16)';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r - 12, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 12), Math.sin(a) * (r - 12));
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
    }

    // 伪随机复古地砖碎石、干苔与小骨头
    const count = 9;
    for (let i = 0; i < count; i++) {
      const dx = (pseudo(i * 3 + 1) - 0.5) * (room.width - 110);
      const dy = (pseudo(i * 3 + 2) - 0.5) * (room.height - 100);
      const kind = i % 3;
      if (kind === 0) {
        // 碎砖片
        ctx.fillStyle = wallPal.wallTop;
        ctx.fillRect(dx, dy, 6, 4);
        ctx.fillStyle = wallPal.wallFaceLo;
        ctx.fillRect(dx + 1, dy + 3, 5, 2);
        ctx.fillRect(dx + 8, dy + 2, 4, 3);
      } else if (kind === 1) {
        // 小白骨 / 枯枝
        ctx.fillStyle = 'rgba(220, 212, 200, 0.38)';
        ctx.fillRect(dx, dy, 10, 2);
        ctx.fillRect(dx - 2, dy - 1, 2, 4);
        ctx.fillRect(dx + 10, dy - 1, 2, 4);
      } else {
        // 角落暗苔或余烬灰印
        ctx.fillStyle = this.stage.theme === 'abyss' ? 'rgba(214, 87, 21, 0.16)' : 'rgba(51, 117, 99, 0.22)';
        ctx.fillRect(dx - 6, dy - 3, 12, 6);
        ctx.fillRect(dx - 3, dy - 5, 6, 10);
      }
    }

    // 门口石阶铺垫
    ctx.fillStyle = wallPal.wallTop;
    if (room.doors.up) ctx.fillRect(-DOOR_HALF_WIDTH + 4, -hh, DOOR_HALF_WIDTH * 2 - 8, 10);
    if (room.doors.down) ctx.fillRect(-DOOR_HALF_WIDTH + 4, hh - 10, DOOR_HALF_WIDTH * 2 - 8, 10);
    if (room.doors.left) ctx.fillRect(-hw, -DOOR_HALF_WIDTH + 4, 10, DOOR_HALF_WIDTH * 2 - 8);
    if (room.doors.right) ctx.fillRect(hw - 10, -DOOR_HALF_WIDTH + 4, 10, DOOR_HALF_WIDTH * 2 - 8);
    ctx.restore();
  }

  /**
   * 以素材原始宽高比水平居中并向两侧镜像平铺（消除宽房间强制拉伸导致的模糊与压扁变形，且接缝100%连续）
   */
  private drawHorizMirrorTiled(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    minX: number,
    maxX: number,
    drawY: number,
    tileH: number
  ): void {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const tileW = Math.max(32, Math.round(tileH * (img.naturalWidth / img.naturalHeight)));
    const halfW = tileW / 2;

    // 中心块（正方向）
    ctx.drawImage(img, Math.round(-halfW), drawY, tileW, tileH);

    // 向左镜像延伸
    let leftEdge = -halfW;
    let step = 1;
    while (leftEdge > minX - 2) {
      const nextLeft = leftEdge - tileW;
      if (step % 2 === 1) {
        ctx.save();
        ctx.translate(Math.round(leftEdge), drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, tileW, tileH);
        ctx.restore();
      } else {
        ctx.drawImage(img, Math.round(nextLeft), drawY, tileW, tileH);
      }
      leftEdge = nextLeft;
      step++;
    }

    // 向右镜像延伸
    let rightEdge = halfW;
    step = 1;
    while (rightEdge < maxX + 2) {
      if (step % 2 === 1) {
        ctx.save();
        ctx.translate(Math.round(rightEdge + tileW), drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, tileW, tileH);
        ctx.restore();
      } else {
        ctx.drawImage(img, Math.round(rightEdge), drawY, tileW, tileH);
      }
      rightEdge += tileW;
      step++;
    }
  }

  /**
   * 以素材原始宽高比纵向平铺侧墙（消除竖向拉伸导致的石块变形与模糊）
   */
  private drawVertTiled(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    topY: number,
    drawW: number,
    totalH: number
  ): void {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const tileH = Math.max(48, Math.round(drawW * (img.naturalHeight / img.naturalWidth)));
    for (let y = topY; y < topY + totalH; y += tileH) {
      ctx.drawImage(img, x, y, drawW, tileH);
    }
  }

  private ensureFloorCache(w: number, h: number): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    const iw = Math.max(1, Math.ceil(w));
    const ih = Math.max(1, Math.ceil(h));
    if (!this.floorCacheCanvas) {
      this.floorCacheCanvas = document.createElement('canvas');
      this.floorCacheCtx = this.floorCacheCanvas.getContext('2d');
    }
    if (!this.floorCacheCanvas || !this.floorCacheCtx) return null;
    if (this.floorCacheCanvas.width !== iw || this.floorCacheCanvas.height !== ih) {
      this.floorCacheCanvas.width = iw;
      this.floorCacheCanvas.height = ih;
      this.floorCacheKey = '';
    }
    return this.floorCacheCtx;
  }

  private renderCryptV4Floor(ctx: CanvasRenderingContext2D, room: RoomData): boolean {
    const floorPattern = getCryptFloorPattern(ctx);
    if (!floorPattern) return false;
    const hw = room.width / 2;
    const hh = room.height / 2;
    const sealImg = getCryptV4Image('crypt_floor_seal');
    const cacheKey = `crypt:${room.width}x${room.height}:${room.type}:${sealImg ? 1 : 0}`;
    const cacheCtx = this.ensureFloorCache(room.width, room.height);

    if (cacheCtx && this.floorCacheCanvas) {
      if (this.floorCacheKey !== cacheKey) {
        const bctx = cacheCtx;
        bctx.save();
        bctx.setTransform(1, 0, 0, 1, hw, hh);
        bctx.imageSmoothingEnabled = true;
        bctx.imageSmoothingQuality = 'high';
        bctx.fillStyle = '#25333a';
        bctx.fillRect(-hw, -hh, room.width, room.height);
        const bakedPattern = getCryptFloorPattern(bctx) ?? floorPattern;
        bctx.fillStyle = bakedPattern;
        bctx.fillRect(-hw, -hh, room.width, room.height);

        // 中央高清哥特浮雕法阵（圆形比例完美居中，不遮挡四角火盆）
        if (sealImg) {
          const aspect = sealImg.naturalHeight / Math.max(1, sealImg.naturalWidth);
          const sealW = aspect > 0.85
            ? Math.min(room.width * 0.42, room.height * 0.56, 310)
            : Math.min(room.width * 0.54, 420);
          const sealH = sealW * aspect;
          bctx.globalAlpha = room.type === 'boss' ? 0.68 : 0.48;
          bctx.drawImage(sealImg, Math.round(-sealW / 2), Math.round(-sealH / 2), Math.round(sealW), Math.round(sealH));
          bctx.globalAlpha = 1;
        }

        // 四周墙角柔和环境遮蔽（AO）一次性烘焙进离屏缓存
        const topGrad = bctx.createLinearGradient(0, -hh, 0, -hh + 44);
        topGrad.addColorStop(0, 'rgba(9, 14, 18, 0.68)');
        topGrad.addColorStop(1, 'rgba(9, 14, 18, 0)');
        bctx.fillStyle = topGrad;
        bctx.fillRect(-hw, -hh, room.width, 44);

        const botGrad = bctx.createLinearGradient(0, hh, 0, hh - 34);
        botGrad.addColorStop(0, 'rgba(9, 14, 18, 0.52)');
        botGrad.addColorStop(1, 'rgba(9, 14, 18, 0)');
        bctx.fillStyle = botGrad;
        bctx.fillRect(-hw, hh - 34, room.width, 34);

        const leftGrad = bctx.createLinearGradient(-hw, 0, -hw + 28, 0);
        leftGrad.addColorStop(0, 'rgba(9, 14, 18, 0.55)');
        leftGrad.addColorStop(1, 'rgba(9, 14, 18, 0)');
        bctx.fillStyle = leftGrad;
        bctx.fillRect(-hw, -hh, 28, room.height);

        const rightGrad = bctx.createLinearGradient(hw, 0, hw - 28, 0);
        rightGrad.addColorStop(0, 'rgba(9, 14, 18, 0.55)');
        rightGrad.addColorStop(1, 'rgba(9, 14, 18, 0)');
        bctx.fillStyle = rightGrad;
        bctx.fillRect(hw - 28, -hh, 28, room.height);
        bctx.restore();
        this.floorCacheKey = cacheKey;
      }

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.floorCacheCanvas, -hw, -hh, room.width, room.height);
      ctx.imageSmoothingEnabled = prevSmooth;
      return true;
    }
    return false;
  }

  private renderCryptV4Walls(ctx: CanvasRenderingContext2D, room: RoomData, nowSec: number): boolean {
    const frameImg = getCryptV4Image('crypt_frame');
    const wallImg = getCryptV4Image('crypt_wall');
    if (!frameImg || !wallImg) return false;

    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;
    const totalW = room.width + wt * 2;
    const flicker = 0.88 + Math.sin(nowSec * 8.5) * 0.12;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // 墙体外框暗石底衬（仅绘四周边框，严禁盖住室内石板地面与罗盘法阵！）
    ctx.fillStyle = '#141d22';
    ctx.fillRect(-hw - wt - 4, -hh - wt - 4, totalW + 8, wt + 8);
    ctx.fillRect(-hw - wt - 4, hh - 2, totalW + 8, wt + 6);
    ctx.fillRect(-hw - wt - 4, -hh, wt + 6, room.height);
    ctx.fillRect(hw - 2, -hh, wt + 6, room.height);

    // 1. 左墙（按原始比例纵向平铺裁剪）与右墙（水平镜像）
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw - wt, -hh, wt + 3, room.height);
    ctx.clip();
    this.drawVertTiled(ctx, wallImg, -hw - wt, -hh, wt + 3, room.height);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(hw - 3, -hh, wt + 3, room.height);
    ctx.clip();
    ctx.translate(hw + wt, -hh);
    ctx.scale(-1, 1);
    this.drawVertTiled(ctx, wallImg, 0, 0, wt + 3, room.height);
    ctx.restore();

    // 1b. 左右侧墙内沿地面投影（三阶暗影过渡，消除墙地硬割裂并增强立体纵深）
    ctx.fillStyle = 'rgba(8, 12, 16, 0.42)';
    ctx.fillRect(-hw + 3, -hh, 5, room.height);
    ctx.fillRect(hw - 8, -hh, 5, room.height);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.22)';
    ctx.fillRect(-hw + 8, -hh, 6, room.height);
    ctx.fillRect(hw - 14, -hh, 6, room.height);
    ctx.fillStyle = 'rgba(8, 12, 16, 0.10)';
    ctx.fillRect(-hw + 14, -hh, 7, room.height);
    ctx.fillRect(hw - 21, -hh, 7, room.height);

    // 2. 顶部哥特墙带（拱门铜钟 + 烛龛 + 红旗），与房间同宽按原始比例绘制
    const frameH = Math.max(wt + 28, Math.round(totalW * (frameImg.naturalHeight / frameImg.naturalWidth)));
    const frameTopY = -hh + 6 - frameH;
    ctx.drawImage(frameImg, -hw - wt, frameTopY, totalW, frameH);

    // 3. 下墙暗色石砌基座（供南门与前景残墙依托，压暗顶沿避免刺眼亮缝）
    ctx.fillStyle = '#1b262c';
    ctx.fillRect(-hw - wt, hh, totalW, wt);
    ctx.fillStyle = '#25333a';
    ctx.fillRect(-hw - wt, hh, totalW, 2);
    ctx.fillStyle = '#10181d';
    ctx.fillRect(-hw - wt, hh + wt - 4, totalW, 4);

    // 4. 顶部烛龛暖光光晕（#ff9e2c / #ffe9a6）投射至地面
    const candleRatios = [0.132, 0.328, 0.376, 0.624, 0.672, 0.868];
    for (let i = 0; i < candleRatios.length; i++) {
      const cx = -hw - wt + totalW * candleRatios[i];
      const cy = -hh - 6;
      const pulse = 0.86 + Math.sin(nowSec * 7.8 + i * 1.4) * 0.14;
      drawSteppedLightPool(ctx, cx, cy + 16, 48 * pulse, '255, 158, 44', 0.16 * pulse, {
        steps: 3,
        softRimAlpha: 0.05
      });
    }

    // 5. 左右墙体壁挂烛台暖光
    const sconceRatios = [0.09, 0.27, 0.47, 0.67, 0.86];
    for (let i = 0; i < sconceRatios.length; i++) {
      const sy = -hh + room.height * sconceRatios[i];
      const pulse = 0.88 + Math.sin(nowSec * 9.2 + i * 1.9) * 0.12;
      drawSteppedLightPool(ctx, -hw + 2, sy, 36 * pulse * flicker, '255, 185, 86', 0.13 * pulse, {
        steps: 2,
        softRimAlpha: 0.04
      });
      drawSteppedLightPool(ctx, hw - 2, sy, 36 * pulse * flicker, '255, 185, 86', 0.13 * pulse, {
        steps: 2,
        softRimAlpha: 0.04
      });
    }

    ctx.restore();
    return true;
  }

  private renderCryptV4Foreground(ctx: CanvasRenderingContext2D, room: RoomData): void {
    const fgFull = getCryptV4Image('crypt_fg_full');
    const fgGap = getCryptV4Image('crypt_fg_gap');
    if (!fgFull && !fgGap) return;

    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;
    const totalW = room.width + wt * 2;
    const bottomEdgeY = hh + wt + 2;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (fgFull) {
      const fullH = Math.min(82, Math.max(56, Math.round(wt * 1.65)));
      const drawY = bottomEdgeY - fullH;
      ctx.globalAlpha = 0.94;
      ctx.save();
      ctx.beginPath();
      if (!room.doors.down) {
        ctx.rect(-hw - wt, drawY - 2, totalW, fullH + 4);
      } else {
        const gapHalf = DOOR_HALF_WIDTH + 6;
        ctx.rect(-hw - wt, drawY - 2, hw + wt - gapHalf, fullH + 4);
        ctx.rect(gapHalf, drawY - 2, hw + wt - gapHalf, fullH + 4);
      }
      ctx.clip();
      this.drawHorizMirrorTiled(ctx, fgFull, -hw - wt, hw + wt, drawY, fullH);
      ctx.restore();
    }

    // 仅在无南门时在中央按原始比例补充矮残墙纹理，避免扁平压缩
    if (fgGap && !room.doors.down) {
      const maxGapH = 54;
      const aspect = fgGap.naturalWidth / fgGap.naturalHeight;
      const gapW = Math.min(room.width * 0.56, 460, Math.round(maxGapH * aspect));
      const gapH = Math.round(gapW / aspect);
      ctx.globalAlpha = 0.65;
      ctx.drawImage(fgGap, Math.round(-gapW / 2), bottomEdgeY - gapH, Math.round(gapW), gapH);
    }
    ctx.restore();
  }

  private renderExtraThemeV4Floor(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    theme: ExtraThemeV4Id
  ): boolean {
    const floorPattern = getThemeV4FloorPattern(ctx, theme);
    if (!floorPattern) return false;
    const hw = room.width / 2;
    const hh = room.height / 2;
    const sealImg = getThemeV4Image(theme, 'floor_seal');
    const cacheKey = `extra:${theme}:${room.width}x${room.height}:${room.type}:${sealImg ? 1 : 0}`;
    const cacheCtx = this.ensureFloorCache(room.width, room.height);

    if (cacheCtx && this.floorCacheCanvas) {
      if (this.floorCacheKey !== cacheKey) {
        const baseFill =
          theme === 'ossuary'
            ? '#1a2736'
            : theme === 'abyss'
            ? '#1c1218'
            : theme === 'tide'
            ? '#0c1a26'
            : theme === 'cocoon'
            ? '#1c1510'
            : theme === 'observatory'
            ? '#121b28'
            : theme === 'belfry'
            ? '#191624'
            : theme === 'dreamcore'
            ? '#1a0e22'
            : '#14182a';
        const centerRgb =
          theme === 'ossuary'
            ? '143, 230, 232'
            : theme === 'abyss'
            ? '232, 92, 56'
            : theme === 'tide'
            ? '94, 234, 212'
            : theme === 'cocoon'
            ? '245, 178, 72'
            : theme === 'observatory'
            ? '112, 214, 255'
            : theme === 'belfry'
            ? '202, 194, 232'
            : theme === 'dreamcore'
            ? '226, 108, 250'
            : '123, 245, 255';
        const bctx = cacheCtx;
        bctx.save();
        bctx.setTransform(1, 0, 0, 1, hw, hh);
        bctx.imageSmoothingEnabled = true;
        bctx.imageSmoothingQuality = 'high';
        bctx.fillStyle = baseFill;
        bctx.fillRect(-hw, -hh, room.width, room.height);
        const bakedPattern = getThemeV4FloorPattern(bctx, theme) ?? floorPattern;
        bctx.fillStyle = bakedPattern;
        bctx.fillRect(-hw, -hh, room.width, room.height);

        // 第 2~4 层已升级 512x512 低噪高清石板地砖，仅叠加极克制氛围着色以保留精雕细节
        const toneTint =
          theme === 'ossuary'
            ? 'rgba(14, 26, 38, 0.08)'
            : theme === 'abyss'
            ? 'rgba(24, 10, 14, 0.06)'
            : theme === 'observatory'
            ? 'rgba(16, 26, 40, 0.08)'
            : theme === 'belfry'
            ? 'rgba(24, 20, 34, 0.09)'
            : theme === 'dreamcore'
            ? 'rgba(32, 12, 38, 0.08)'
            : 'rgba(14, 18, 34, 0.10)';
        bctx.fillStyle = toneTint;
        bctx.fillRect(-hw, -hh, room.width, room.height);

        // 中央高清主题浮雕法阵（优先使用 V4.7 480x480 精雕透明石刻；未加载时回退几何刻纹）
        if (sealImg) {
          const aspect = sealImg.naturalHeight / Math.max(1, sealImg.naturalWidth);
          const sealW = aspect > 0.85
            ? Math.min(room.width * 0.42, room.height * 0.56, 310)
            : Math.min(room.width * 0.54, 420);
          const sealH = sealW * aspect;
          bctx.globalAlpha = room.type === 'boss' ? 0.68 : 0.48;
          bctx.drawImage(sealImg, Math.round(-sealW / 2), Math.round(-sealH / 2), Math.round(sealW), Math.round(sealH));
          bctx.globalAlpha = 1;
        } else {
        const sealR = Math.min(room.width * 0.21, room.height * 0.28, 138);
        bctx.save();
        bctx.globalAlpha = room.type === 'boss' ? 0.85 : 0.62;
        const primaryStroke =
          theme === 'ossuary' ? '#8ec9d4' : theme === 'abyss' ? '#c97949' : '#b7a0e8';
        const secondaryStroke =
          theme === 'ossuary' ? '#4a6e82' : theme === 'abyss' ? '#6e2824' : '#5e7fb8';
        bctx.fillStyle = 'rgba(6, 10, 16, 0.34)';
        bctx.beginPath();
        bctx.arc(0, 0, sealR + 6, 0, Math.PI * 2);
        bctx.fill();
        bctx.strokeStyle = secondaryStroke;
        bctx.lineWidth = 4;
        bctx.beginPath();
        bctx.arc(0, 0, sealR, 0, Math.PI * 2);
        bctx.stroke();
        bctx.strokeStyle = primaryStroke;
        bctx.lineWidth = 1.6;
        bctx.beginPath();
        bctx.arc(0, 0, sealR - 8, 0, Math.PI * 2);
        bctx.stroke();
        bctx.beginPath();
        bctx.arc(0, 0, sealR * 0.62, 0, Math.PI * 2);
        bctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const isCard = i % 2 === 0;
          bctx.strokeStyle = isCard ? primaryStroke : secondaryStroke;
          bctx.lineWidth = isCard ? 2 : 1.2;
          bctx.beginPath();
          bctx.moveTo(Math.cos(a) * sealR * 0.34, Math.sin(a) * sealR * 0.34);
          bctx.lineTo(Math.cos(a) * (isCard ? sealR + 12 : sealR - 10), Math.sin(a) * (isCard ? sealR + 12 : sealR - 10));
          bctx.stroke();
        }
        bctx.strokeStyle = primaryStroke;
        bctx.lineWidth = 1.8;
        bctx.beginPath();
        const sides = theme === 'ossuary' ? 8 : theme === 'abyss' ? 6 : 5;
        const step = theme === 'rift' ? 2 : 1;
        for (let i = 0; i <= sides; i++) {
          const idx = (i * step) % sides;
          const a = (idx / sides) * Math.PI * 2 - Math.PI / 2;
          const px = Math.cos(a) * sealR * 0.56;
          const py = Math.sin(a) * sealR * 0.56;
          if (i === 0) bctx.moveTo(px, py);
          else bctx.lineTo(px, py);
        }
        bctx.closePath();
        bctx.stroke();
        bctx.fillStyle = `rgba(${centerRgb}, 0.24)`;
        bctx.beginPath();
        bctx.arc(0, 0, sealR * 0.14, 0, Math.PI * 2);
        bctx.fill();
        bctx.strokeStyle = primaryStroke;
        bctx.lineWidth = 1.4;
        bctx.stroke();
        bctx.restore();
        }

        // 中央微弱主题氛围光晕（一次性烘焙）
        const glow = bctx.createRadialGradient(0, 0, 20, 0, 0, Math.min(room.width, room.height) * 0.48);
        glow.addColorStop(0, `rgba(${centerRgb}, ${theme === 'abyss' ? 0.08 : 0.06})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        bctx.fillStyle = glow;
        bctx.fillRect(-hw, -hh, room.width, room.height);

        // 四周墙角柔和环境遮蔽（AO）
        const topGrad = bctx.createLinearGradient(0, -hh, 0, -hh + 44);
        topGrad.addColorStop(0, 'rgba(6, 8, 16, 0.66)');
        topGrad.addColorStop(1, 'rgba(6, 8, 16, 0)');
        bctx.fillStyle = topGrad;
        bctx.fillRect(-hw, -hh, room.width, 44);

        const botGrad = bctx.createLinearGradient(0, hh, 0, hh - 34);
        botGrad.addColorStop(0, 'rgba(6, 8, 16, 0.48)');
        botGrad.addColorStop(1, 'rgba(6, 8, 16, 0)');
        bctx.fillStyle = botGrad;
        bctx.fillRect(-hw, hh - 34, room.width, 34);

        const leftGrad = bctx.createLinearGradient(-hw, 0, -hw + 28, 0);
        leftGrad.addColorStop(0, 'rgba(6, 8, 16, 0.50)');
        leftGrad.addColorStop(1, 'rgba(6, 8, 16, 0)');
        bctx.fillStyle = leftGrad;
        bctx.fillRect(-hw, -hh, 28, room.height);

        const rightGrad = bctx.createLinearGradient(hw, 0, hw - 28, 0);
        rightGrad.addColorStop(0, 'rgba(6, 8, 16, 0.50)');
        rightGrad.addColorStop(1, 'rgba(6, 8, 16, 0)');
        bctx.fillStyle = rightGrad;
        bctx.fillRect(hw - 28, -hh, 28, room.height);
        bctx.restore();
        this.floorCacheKey = cacheKey;
      }

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.floorCacheCanvas, -hw, -hh, room.width, room.height);
      ctx.imageSmoothingEnabled = prevSmooth;
      return true;
    }
    return false;
  }

  private renderExtraThemeV4TopWall(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    theme: ExtraThemeV4Id,
    nowSec: number
  ): void {
    const frameImg = getThemeV4Image(theme, 'frame');
    if (!frameImg) return;
    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;
    const totalW = room.width + wt * 2;
    // 固定合理顶墙高度并按素材原始宽高比居中镜像平铺，彻底消除横向2.5倍压扁变形与放大模糊
    const frameH = Math.min(118, Math.max(wt + 48, 108));
    const frameTopY = -hh + 6 - frameH;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.beginPath();
    ctx.rect(-hw - wt, frameTopY, totalW, frameH);
    ctx.clip();
    this.drawHorizMirrorTiled(ctx, frameImg, -hw - wt, hw + wt, frameTopY, frameH);
    ctx.restore();

    // 墙龛动态微光（魂火 / 血焰 / 星灯 / 琥珀）
    const glowRgb =
      theme === 'ossuary'
        ? '143, 230, 232'
        : theme === 'abyss'
        ? '255, 92, 56'
        : theme === 'tide'
        ? '94, 234, 212'
        : theme === 'cocoon'
        ? '245, 178, 72'
        : theme === 'observatory'
        ? '112, 214, 255'
        : theme === 'belfry'
        ? '202, 194, 232'
        : theme === 'dreamcore'
        ? '226, 108, 250'
        : '123, 245, 255';
    const ratios =
      theme === 'ossuary'
        ? [0.09, 0.27, 0.73, 0.91]
        : theme === 'abyss'
        ? [0.09, 0.28, 0.5, 0.72, 0.91]
        : [0.08, 0.25, 0.5, 0.75, 0.92];
    for (let i = 0; i < ratios.length; i++) {
      const cx = -hw - wt + totalW * ratios[i];
      const pulse = 0.85 + Math.sin(nowSec * 7.2 + i * 1.6) * 0.15;
      drawSteppedLightPool(ctx, cx, -hh + 10, (i === Math.floor(ratios.length / 2) && theme !== 'ossuary' ? 58 : 44) * pulse, glowRgb, 0.14 * pulse, {
        steps: 3,
        softRimAlpha: 0.04
      });
    }
    ctx.restore();
  }

  private renderExtraThemeV4Walls(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    theme: ExtraThemeV4Id,
    nowSec: number
  ): boolean {
    const frameImg = getThemeV4Image(theme, 'frame');
    const wallImg = getThemeWallV4Image(theme, 'side_wall');
    if (!frameImg || !wallImg) return false;

    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;
    const totalW = room.width + wt * 2;
    const flicker = 0.88 + Math.sin(nowSec * 8.2) * 0.12;

    const underlayColor =
      theme === 'ossuary'
        ? '#111a24'
        : theme === 'abyss'
        ? '#160d12'
        : theme === 'tide'
        ? '#08121b'
        : theme === 'cocoon'
        ? '#140e0a'
        : theme === 'observatory'
        ? '#0c141f'
        : theme === 'belfry'
        ? '#13101d'
        : theme === 'dreamcore'
        ? '#14091b'
        : '#101222';
    const bottomBaseColor =
      theme === 'ossuary'
        ? '#172330'
        : theme === 'abyss'
        ? '#1c1015'
        : theme === 'tide'
        ? '#0f202e'
        : theme === 'cocoon'
        ? '#241910'
        : theme === 'observatory'
        ? '#152232'
        : theme === 'belfry'
        ? '#1e1a2c'
        : theme === 'dreamcore'
        ? '#22102c'
        : '#15182e';
    const bottomRimColor =
      theme === 'ossuary'
        ? '#2c4154'
        : theme === 'abyss'
        ? '#3d1d22'
        : theme === 'tide'
        ? '#254a61'
        : theme === 'cocoon'
        ? '#5c3c1b'
        : theme === 'observatory'
        ? '#385d7c'
        : theme === 'belfry'
        ? '#453e61'
        : theme === 'dreamcore'
        ? '#5e2c6b'
        : '#2e335c';
    const bottomEdgeColor =
      theme === 'ossuary'
        ? '#090f16'
        : theme === 'abyss'
        ? '#0b0608'
        : theme === 'tide'
        ? '#060c12'
        : theme === 'cocoon'
        ? '#0d0805'
        : theme === 'observatory'
        ? '#070c14'
        : theme === 'belfry'
        ? '#0c0914'
        : theme === 'dreamcore'
        ? '#0c0512'
        : '#090a14';
    const glowRgb =
      theme === 'ossuary'
        ? '143, 230, 232'
        : theme === 'abyss'
        ? '255, 92, 56'
        : theme === 'tide'
        ? '94, 234, 212'
        : theme === 'cocoon'
        ? '245, 178, 72'
        : theme === 'observatory'
        ? '112, 214, 255'
        : theme === 'belfry'
        ? '202, 194, 232'
        : theme === 'dreamcore'
        ? '226, 108, 250'
        : '123, 245, 255';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // 沿用第 1 层修复后的四周边框暗底衬做法（仅绘四周边框，绝不覆盖地面与石板法阵）
    ctx.fillStyle = underlayColor;
    ctx.fillRect(-hw - wt - 4, -hh - wt - 4, totalW + 8, wt + 8);
    ctx.fillRect(-hw - wt - 4, hh - 2, totalW + 8, wt + 6);
    ctx.fillRect(-hw - wt - 4, -hh, wt + 6, room.height);
    ctx.fillRect(hw - 2, -hh, wt + 6, room.height);

    const sideGapHalf = DOOR_HALF_WIDTH + 2;

    // 1. 左侧墙体（按原始比例纵向平铺裁剪，若有西侧门则自动避让门洞通道）
    ctx.save();
    ctx.beginPath();
    if (room.doors.left) {
      ctx.rect(-hw - wt, -hh, wt + 3, Math.max(0, hh - sideGapHalf));
      ctx.rect(-hw - wt, sideGapHalf, wt + 3, Math.max(0, hh - sideGapHalf));
    } else {
      ctx.rect(-hw - wt, -hh, wt + 3, room.height);
    }
    ctx.clip();
    this.drawVertTiled(ctx, wallImg, -hw - wt, -hh, wt + 3, room.height);
    ctx.restore();

    // 2. 右侧墙体（水平镜像 + 按原始比例纵向平铺裁剪，若有东侧门则自动避让门洞通道）
    ctx.save();
    ctx.beginPath();
    if (room.doors.right) {
      ctx.rect(hw - 3, -hh, wt + 3, Math.max(0, hh - sideGapHalf));
      ctx.rect(hw - 3, sideGapHalf, wt + 3, Math.max(0, hh - sideGapHalf));
    } else {
      ctx.rect(hw - 3, -hh, wt + 3, room.height);
    }
    ctx.clip();
    ctx.translate(hw + wt, -hh);
    ctx.scale(-1, 1);
    this.drawVertTiled(ctx, wallImg, 0, 0, wt + 3, room.height);
    ctx.restore();

    // 3. 底部矮墙石基（南门通道处由门拱覆盖，前景残墙叠于其上）
    ctx.fillStyle = bottomBaseColor;
    ctx.fillRect(-hw - wt, hh, totalW, wt);
    ctx.fillStyle = bottomRimColor;
    ctx.fillRect(-hw - wt, hh, totalW, 3);
    ctx.fillStyle = bottomEdgeColor;
    ctx.fillRect(-hw - wt, hh + wt - 4, totalW, 4);

    // 4. 左右侧墙龛柔光（避开门洞中轴）
    for (const wy of [-room.height * 0.27, room.height * 0.27]) {
      drawSteppedLightPool(ctx, -hw + 10, wy, 42 * flicker, glowRgb, 0.13 * flicker, {
        steps: 3,
        softRimAlpha: 0.035
      });
      drawSteppedLightPool(ctx, hw - 10, wy, 42 * flicker, glowRgb, 0.13 * flicker, {
        steps: 3,
        softRimAlpha: 0.035
      });
    }
    ctx.restore();

    // 5. 顶部主题 V4 主墙带（压住左右墙顶角无缝衔接）
    this.renderExtraThemeV4TopWall(ctx, room, theme, nowSec);
    return true;
  }

  private renderExtraThemeV4Foreground(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    theme: ExtraThemeV4Id
  ): void {
    const fgFull = getThemeWallV4Image(theme, 'fg_full');
    if (!fgFull) return;
    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;
    const totalW = room.width + wt * 2;
    const bottomEdgeY = hh + wt + 2;
    // 以素材原始高度 1:1 比例水平镜像平铺，彻底消除 2.5~3 倍横向拉糊
    const fullH = Math.min(68, Math.max(52, fgFull.naturalHeight));
    const drawY = bottomEdgeY - fullH;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    if (!room.doors.down) {
      ctx.rect(-hw - wt, drawY - 2, totalW, fullH + 4);
    } else {
      const gapHalf = DOOR_HALF_WIDTH + 6;
      ctx.rect(-hw - wt, drawY - 2, hw + wt - gapHalf, fullH + 4);
      ctx.rect(gapHalf, drawY - 2, hw + wt - gapHalf, fullH + 4);
    }
    ctx.clip();
    this.drawHorizMirrorTiled(ctx, fgFull, -hw - wt, hw + wt, drawY, fullH);
    ctx.restore();
  }

  private renderRoomWallsAndDoors(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    wallPal: ThemeWallPalette,
    nowSec: number
  ): void {
    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;

    // 共用立体城墙与壁挂火把（猫猫房改绘粉色奶油糖果墙与暖黄串灯，1~4 层均启用 V4 主题墙体）
    if (room.type === 'cat_den') {
      renderCatDenWallsAndStringLights(ctx, room, nowSec);
    } else if (this.stage.theme === 'crypt' && this.renderCryptV4Walls(ctx, room, nowSec)) {
      // 幽暗石窟 V4 顶部哥特墙带 + 左右石柱烛台墙体已绘制
    } else if (isExtraThemeV4(this.stage.theme) && this.renderExtraThemeV4Walls(ctx, room, this.stage.theme, nowSec)) {
      // 第 2~4 层 V4 四周边框暗底衬 + 左右侧墙（避让侧门）+ 顶部主题墙带已绘制
    } else {
      this.renderDetailedWalls(ctx, room.width, room.height, wallPal, nowSec, room.doors.up ? [0] : []);
      if (isExtraThemeV4(this.stage.theme)) {
        this.renderExtraThemeV4TopWall(ctx, room, this.stage.theme, nowSec);
      }
    }

    // 绘制四向立体石砌门拱
    const doorDirs: Array<{ dir: Direction; dx: number; dy: number; x: number; y: number; w: number; h: number }> = [
      { dir: 'up', dx: 0, dy: -1, x: -DOOR_HALF_WIDTH, y: -hh - wt + 4, w: DOOR_HALF_WIDTH * 2, h: wt - 4 },
      { dir: 'down', dx: 0, dy: 1, x: -DOOR_HALF_WIDTH, y: hh, w: DOOR_HALF_WIDTH * 2, h: wt - 4 },
      { dir: 'left', dx: -1, dy: 0, x: -hw - wt + 4, y: -DOOR_HALF_WIDTH, w: wt - 4, h: DOOR_HALF_WIDTH * 2 },
      { dir: 'right', dx: 1, dy: 0, x: hw, y: -DOOR_HALF_WIDTH, w: wt - 4, h: DOOR_HALF_WIDTH * 2 }
    ];

    for (const d of doorDirs) {
      if (!room.doors[d.dir]) continue;
      const neighbor = this.stage.rooms[roomKey(room.gx + d.dx, room.gy + d.dy)];
      const nType: RoomType = neighbor?.type ?? 'combat';
      const lockedNeighbor = Boolean(neighbor?.locked) && !neighbor?.visited;
      // 路线取舍：未探索的房间不显示房型，只透露首领房、渎神密室与上锁的宝箱房
      const revealed = Boolean(neighbor?.visited) || nType === 'boss' || nType === 'cursed' || nType === 'treasure';

      let frameColor = '#aab8d4';
      let iconText = '';
      if (lockedNeighbor) {
        frameColor = '#e39a24';
        iconText = 'lock';
      } else if (nType === 'boss') {
        frameColor = '#ff4769';
        iconText = 'boss';
      } else if (nType === 'cursed') {
        frameColor = '#8c3dd9';
        iconText = 'cursed';
      } else if (nType === 'vault') {
        frameColor = '#ff5c93';
        iconText = 'vault';
      } else if (revealed && nType === 'treasure') {
        frameColor = '#ffe066';
        iconText = 'treasure';
      } else if (revealed && nType === 'shrine') {
        frameColor = '#44f5ad';
        iconText = 'shrine';
      } else if (revealed && nType === 'altar') {
        frameColor = '#c77dff';
        iconText = 'altar';
      } else if (revealed && nType === 'cat_den') {
        frameColor = '#ff94ad';
        iconText = 'cat_den';
      } else if (revealed && nType === 'shop') {
        frameColor = '#7bf5ff';
        iconText = 'shop';
      } else if (revealed && nType === 'secret') {
        frameColor = '#dc8cff';
        iconText = 'secret';
      }

      // 幽暗石窟 V4.2：四向哥特尖拱门框素材渲染（含氧化铜拱顶石与动态发光宝石）
      const archImg =
        room.type === 'cat_den'
          ? null
          : this.stage.theme === 'crypt'
          ? getCryptV4Image('door_arch')
          : isExtraThemeV4(this.stage.theme)
          ? getThemeV4Image(this.stage.theme, 'door_arch')
          : null;
      if (archImg) {
        const cx = d.x + d.w / 2;
        const cy = d.y + d.h / 2;
        const isVerticalWall = d.dir === 'left' || d.dir === 'right';
        const innerX = d.x + (isVerticalWall ? 4 : 8);
        const innerY = d.y + (isVerticalWall ? 8 : 4);
        const innerW = d.w - (isVerticalWall ? 8 : 16);
        const innerH = d.h - (isVerticalWall ? 16 : 8);
        const doorPhase = d.dx * 1.4 + d.dy * 2.1;
        const activeColor = room.cleared ? frameColor : '#ff4769';

        if (d.dir === 'up') {
          // 北门：完整释放正立面哥特尖拱比例（128×114px 宏伟立于北墙，配深邃逐层石阶走廊与低对比石门槛）
          drawDoorArchInteriorAndSpill(
            ctx,
            d.dir,
            innerX,
            innerY,
            innerW,
            innerH,
            activeColor,
            room.cleared,
            nowSec,
            doorPhase
          );
          if (!room.cleared) {
            drawCombatDoorSeal(ctx, d.dir, innerX, innerY, innerW, innerH, nowSec, doorPhase);
          }

          const archWSpan = d.w + 40;
          const drawArchH = Math.min(116, Math.round(archWSpan * (archImg.naturalHeight / archImg.naturalWidth)));
          const localHalfDepth = d.h / 2;

          ctx.save();
          ctx.translate(Math.round(cx), Math.round(cy));

          // 柔和压墙投影
          const sh = ctx.createRadialGradient(0, localHalfDepth + 2, 10, 0, localHalfDepth + 2, archWSpan * 0.56);
          sh.addColorStop(0, 'rgba(3, 4, 9, 0.58)');
          sh.addColorStop(1, 'rgba(3, 4, 9, 0)');
          ctx.fillStyle = sh;
          ctx.beginPath();
          ctx.ellipse(0, localHalfDepth + 4, archWSpan * 0.56, 15, 0, 0, Math.PI * 2);
          ctx.fill();

          // 门洞内逐层后退的深邃石阶走廊
          if (room.cleared) {
            const stairX = -innerW / 2;
            const stairTop = localHalfDepth - drawArchH * 0.54;
            for (let i = 0; i < 4; i++) {
              const t = i / 4;
              const yRow = localHalfDepth + 1 - t * (localHalfDepth - stairTop);
              const shrink = t * 11;
              ctx.fillStyle = `rgba(${28 - i * 5}, ${34 - i * 6}, ${44 - i * 7}, ${0.88 - i * 0.08})`;
              ctx.fillRect(stairX + shrink, yRow - 8, innerW - shrink * 2, 8);
              ctx.fillStyle = `rgba(195, 212, 232, ${(0.22 - i * 0.045).toFixed(3)})`;
              ctx.fillRect(stairX + shrink + 1, yRow - 8, innerW - shrink * 2 - 2, 1.4);
            }
          }

          // 正立面宏伟尖拱门框（完整比例，立体雕石券顶）
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(
            archImg,
            Math.round(-archWSpan / 2),
            Math.round(localHalfDepth + 4 - drawArchH),
            Math.round(archWSpan),
            drawArchH
          );

          // 贴地宽扁暗色石门槛（融进石砖地板，绝不惨白抢戏）
          const sw = innerW + 22;
          ctx.fillStyle = 'rgba(18, 22, 30, 0.92)';
          ctx.fillRect(-sw / 2, localHalfDepth + 1, sw, 8);
          ctx.fillStyle = 'rgba(92, 108, 130, 0.42)';
          ctx.fillRect(-sw / 2 + 2, localHalfDepth + 1, sw - 4, 2);

          // 拱顶切面发光宝石
          drawKeystoneGem(ctx, 0, Math.round(localHalfDepth + 4 - drawArchH * 0.86), activeColor, nowSec, doorPhase);
          ctx.restore();
        } else {
          // 南门 / 左右侧门：放弃旋转拍扁正立面贴纸，改绘真 2.5D 内嵌厚石门廊与透视石阶走廊！
          this.renderRecessedCorridorDoor(
            ctx,
            d,
            wallPal,
            activeColor,
            room.cleared,
            nowSec,
            doorPhase
          );
        }

        if (room.cleared) {
          if (revealed && nType === 'secret') {
            drawDoorWayfinderEmblem(ctx, cx, cy, 'secret', '', frameColor, nowSec, doorPhase);
          } else if (iconText) {
            drawDoorWayfinderEmblem(ctx, cx, cy, 'special', iconText, frameColor, nowSec, doorPhase);
          } else if (!neighbor?.visited) {
            drawDoorWayfinderEmblem(ctx, cx, cy, 'unexplored', '', frameColor, nowSec, doorPhase);
          }
        }
        continue;
      }

      // 两侧石砌门墩
      ctx.fillStyle = wallPal.mortar;
      if (d.dir === 'up' || d.dir === 'down') {
        ctx.fillRect(d.x - 10, d.y - 2, 12, d.h + 4);
        ctx.fillRect(d.x + d.w - 2, d.y - 2, 12, d.h + 4);
        ctx.fillStyle = wallPal.wallTopHi;
        ctx.fillRect(d.x - 8, d.y, 8, d.h);
        ctx.fillRect(d.x + d.w, d.y, 8, d.h);
        // 门墩顶部镶宝石灯
        ctx.fillStyle = room.cleared ? frameColor : '#ff4769';
        ctx.fillRect(d.x - 6, d.y + 4, 4, 4);
        ctx.fillRect(d.x + d.w + 2, d.y + 4, 4, 4);
      } else {
        ctx.fillRect(d.x - 2, d.y - 10, d.w + 4, 12);
        ctx.fillRect(d.x - 2, d.y + d.h - 2, d.w + 4, 12);
        ctx.fillStyle = wallPal.wallTopHi;
        ctx.fillRect(d.x, d.y - 8, d.w, 8);
        ctx.fillRect(d.x, d.y + d.h, d.w, 8);
        ctx.fillStyle = room.cleared ? frameColor : '#ff4769';
        ctx.fillRect(d.x + 4, d.y - 6, 4, 4);
        ctx.fillRect(d.x + 4, d.y + d.h + 2, 4, 4);
      }

      // 门洞深邃通道渐变与地面定向溢光
      drawDoorArchInteriorAndSpill(
        ctx,
        d.dir,
        d.x,
        d.y,
        d.w,
        d.h,
        room.cleared ? frameColor : '#ff4769',
        room.cleared,
        nowSec,
        d.dx * 1.4 + d.dy * 2.1
      );

      const fallbackPhase = d.dx * 1.4 + d.dy * 2.1;
      if (!room.cleared) {
        drawCombatDoorSeal(ctx, d.dir, d.x, d.y, d.w, d.h, nowSec, fallbackPhase);
      } else if (revealed && nType === 'secret') {
        drawDoorWayfinderEmblem(ctx, d.x + d.w / 2, d.y + d.h / 2, 'secret', '', frameColor, nowSec, fallbackPhase);
      } else if (iconText) {
        drawDoorWayfinderEmblem(ctx, d.x + d.w / 2, d.y + d.h / 2, 'special', iconText, frameColor, nowSec, fallbackPhase);
      } else if (!neighbor?.visited) {
        drawDoorWayfinderEmblem(ctx, d.x + d.w / 2, d.y + d.h / 2, 'unexplored', '', frameColor, nowSec, fallbackPhase);
      }
    }
  }

  private renderRoomObstacles(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    wallPal: ThemeWallPalette
  ): void {
    const nowSec = performance.now() / 1000;
    const flicker = 0.88 + Math.sin(nowSec * 9) * 0.12;

    for (const box of room.obstacles) {
      if (room.type === 'cat_den') {
        renderCatDenObstacle(ctx, box, nowSec);
        continue;
      }
      const x = box.x - box.w / 2;
      const y = box.y - box.h / 2;

      // 柔和落地投影
      ctx.fillStyle = 'rgba(8, 6, 16, 0.55)';
      ctx.fillRect(x + 3, y + 6, box.w, box.h - 2);

      // 第 2~4 层火盆与木箱复用 V4 精细像素贴图，通过离屏缓存主题色图避免每帧 ctx.filter 掉帧
      if (box.kind === 'brazier') {
        const glowRgb = wallPal.torchFlame === 'soul' ? '76, 201, 240' : '255, 158, 44';
        drawSteppedLightPool(ctx, box.x, box.y - 2, 74 * flicker, glowRgb, 0.26 * flicker, {
          steps: 3,
          softRimAlpha: 0.07
        });

        const drawW = Math.max(46, Math.round(box.w * 1.24));
        const drawH = Math.round(drawW * (155 / 120));
        const drewV4Brazier = drawCryptProp(
          ctx,
          'prop_brazier',
          box.x,
          box.y + box.h / 2 + 5,
          drawW,
          drawH,
          false,
          this.stage.theme
        );
        if (drewV4Brazier) {
          this.renderPixelFlame(ctx, box.x, box.y - box.h * 0.24, 0.85, nowSec, box.x * 0.1 + box.y * 0.2, wallPal.torchFlame);
          continue;
        }

        // 铸铁底座四脚与火盆碗身
        ctx.fillStyle = '#110c1e';
        ctx.fillRect(x, y + 2, box.w, box.h - 2);
        ctx.fillStyle = '#393f59';
        ctx.fillRect(x + 2, y + 4, box.w - 4, box.h - 6);
        // 铁盆顶口与黄铜铆钉边
        ctx.fillStyle = '#636c8c';
        ctx.fillRect(x + 1, y, box.w - 2, box.h - 10);
        ctx.fillStyle = '#241b38';
        ctx.fillRect(x + 5, y + 4, box.w - 10, box.h - 18);
        // 烧红炭底
        ctx.fillStyle = wallPal.torchFlame === 'soul' ? '#1fb7cf' : '#c93c14';
        ctx.fillRect(x + 7, y + 6, box.w - 14, box.h - 20);
        ctx.fillStyle = '#e39a24';
        ctx.fillRect(x + 3, y + box.h - 11, 4, 3);
        ctx.fillRect(x + box.w - 7, y + box.h - 11, 4, 3);

        // 动态跃动像素火焰
        this.renderPixelFlame(ctx, box.x, y + 8, 1.0, nowSec, box.x * 0.1 + box.y * 0.2, wallPal.torchFlame);
      } else if (box.kind === 'crate') {
        const drawW = Math.max(44, Math.round(box.w * 1.14));
        const drawH = Math.round(drawW * (120 / 112));
        const flashing = Boolean(box.hitFlashTimer && box.hitFlashTimer > 0);
        // 轻微暖金边晕提示可破坏补给木箱，提升昏暗角落的交互可读性
        if (!flashing) {
          drawSteppedLightPool(ctx, box.x, box.y + 1, 26, '214, 168, 92', 0.12, {
            steps: 2,
            softRimAlpha: 0.03
          });
        }
        const drewV4Crate = drawCryptProp(
          ctx,
          'prop_crate',
          box.x,
          box.y + box.h / 2 + 4,
          drawW,
          drawH,
          flashing,
          this.stage.theme
        );
        if (drewV4Crate) {
          if (!flashing && box.hp !== undefined && box.maxHp && box.hp < box.maxHp) {
            ctx.fillStyle = 'rgba(14, 10, 20, 0.85)';
            ctx.fillRect(box.x - 8, box.y - 5, 10, 3);
            ctx.fillRect(box.x - 2, box.y - 2, 9, 3);
            ctx.fillRect(box.x + 2, box.y + 1, 5, 3);
          }
          continue;
        }
        if (box.hitFlashTimer && box.hitFlashTimer > 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, box.w, box.h);
        } else {
          // 复古加固木箱（立体顶面 + 斜撑木条 + 四角黄铜包边铆钉）
          ctx.fillStyle = '#110c1e';
          ctx.fillRect(x - 1, y - 1, box.w + 2, box.h + 2);
          // 木箱底侧暗面
          ctx.fillStyle = '#47251a';
          ctx.fillRect(x, y + box.h - 9, box.w, 9);
          // 木箱顶面主木板
          ctx.fillStyle = '#8a5036';
          ctx.fillRect(x + 2, y + 2, box.w - 4, box.h - 11);
          // 顶板拼缝与受光亮边
          ctx.fillStyle = '#a86747';
          ctx.fillRect(x + 3, y + 3, box.w - 6, 3);
          ctx.fillStyle = '#522c1f';
          ctx.fillRect(x + 3, y + 9, box.w - 6, 2);
          ctx.fillRect(x + 3, y + 16, box.w - 6, 2);
          // 斜撑交叉木梁
          ctx.strokeStyle = '#6b3b28';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + 5, y + 5);
          ctx.lineTo(x + box.w - 5, y + box.h - 11);
          ctx.stroke();
          // 四角铜钉包边
          ctx.strokeStyle = '#d49a3a';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1.5, y + 1.5, box.w - 3, box.h - 3);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(x + 3, y + 3, 2, 2);
          ctx.fillRect(x + box.w - 5, y + 3, 2, 2);
          ctx.fillRect(x + 3, y + box.h - 5, 2, 2);
          ctx.fillRect(x + box.w - 5, y + box.h - 5, 2, 2);
          // 破损锯齿裂痕
          if (box.hp !== undefined && box.maxHp && box.hp < box.maxHp) {
            ctx.fillStyle = '#110c1e';
            ctx.fillRect(box.x - 7, box.y - 5, 10, 3);
            ctx.fillRect(box.x - 1, box.y - 2, 9, 3);
            ctx.fillRect(box.x + 2, box.y + 1, 5, 3);
          }
        }
      } else {
        if (this.stage.theme === 'crypt') {
          const drawW = Math.max(46, Math.min(58, Math.round(box.w * 1.08)));
          const drawH = Math.min(104, Math.max(82, Math.round(drawW * (160 / 59) * 0.72)));
          this.renderGroundedPillarBase(ctx, box.x, box.y, box.w, box.h, drawW, wallPal);
          if (drawCryptProp(ctx, 'prop_pillar', box.x, box.y + box.h / 2 + 2, drawW, drawH, false)) {
            this.renderPillarVolumeOverlay(ctx, box.x, box.y + box.h / 2 + 2, drawW, drawH);
            continue;
          }
        } else if (isExtraThemeV4(this.stage.theme)) {
          const pillarImg = getThemeV4Image(this.stage.theme, 'prop_pillar');
          if (pillarImg) {
            const drawW = Math.max(46, Math.min(60, Math.round(box.w * 1.08)));
            const aspectH = Math.round(drawW * (pillarImg.naturalHeight / Math.max(1, pillarImg.naturalWidth)));
            const drawH = Math.min(104, Math.max(78, Math.round(aspectH * 0.78)));
            const bottomY = box.y + box.h / 2 + 2;
            this.renderGroundedPillarBase(ctx, box.x, box.y, box.w, box.h, drawW, wallPal);
            ctx.save();
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(pillarImg, Math.round(box.x - drawW / 2), Math.round(bottomY - drawH), drawW, drawH);
            ctx.restore();
            this.renderPillarVolumeOverlay(ctx, box.x, bottomY, drawW, drawH);
            continue;
          }
        }
        // 2.5D 雕槽古石柱（厚石基座 + 竖纹立面 + 受光顶冠 + 镶角装饰）
        ctx.fillStyle = wallPal.mortar;
        ctx.fillRect(x - 1, y - 1, box.w + 2, box.h + 2);
        // 基座台阶
        ctx.fillStyle = wallPal.wallFaceLo;
        ctx.fillRect(x, y + box.h - 12, box.w, 12);
        ctx.fillStyle = wallPal.wallFace;
        ctx.fillRect(x + 2, y + box.h - 14, box.w - 4, 10);
        // 柱身竖向凹槽
        ctx.fillStyle = wallPal.mortar;
        ctx.fillRect(x + 7, y + box.h - 14, 2, 10);
        ctx.fillRect(x + box.w - 9, y + box.h - 14, 2, 10);
        // 顶冠受光石板
        ctx.fillStyle = wallPal.wallTop;
        ctx.fillRect(x + 1, y + 1, box.w - 2, box.h - 14);
        ctx.fillStyle = wallPal.wallTopHi;
        ctx.fillRect(x + 3, y + 3, box.w - 6, 4);
        ctx.fillRect(x + 3, y + 3, 4, box.h - 18);
        // 顶冠内刻凹方框与微弱苔藓
        ctx.strokeStyle = wallPal.wallBorder;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 6, box.w - 12, box.h - 24);
        if (this.stage.theme === 'crypt') {
          ctx.fillStyle = '#327565';
          ctx.fillRect(x + 2, y + box.h - 10, 6, 4);
        } else if (this.stage.theme === 'abyss') {
          ctx.fillStyle = '#d65715';
          ctx.fillRect(x + 4, y + box.h - 8, 5, 2);
        }
      }
    }
  }

  private renderRoomTraps(ctx: CanvasRenderingContext2D, room: RoomData): void {
    const nowSec = performance.now() / 1000;
    for (const trap of room.traps) {
      const x = trap.x - trap.w / 2;
      const y = trap.y - trap.h / 2;
      const state = room.cleared ? 'retracted' : this.getSpikeState(trap.phaseOffset);
      const trapImg = getDungeonPropV4Image(state === 'extended' ? 'trap_extended' : 'trap_retracted');

      if (trapImg) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (state === 'extended') {
          // 柔和危险地晕替代生硬 1px 调试红方框（V1.5 离屏缓存光晕）
          drawCachedGlow(ctx, trap.x, trap.y, Math.max(trap.w, trap.h) * 0.68, '#dc3048', 0.32);

          const drawW = trap.w + 8;
          const drawH = Math.round(drawW * (trapImg.naturalHeight / trapImg.naturalWidth));
          const drawX = Math.round(trap.x - drawW / 2);
          const drawY = Math.round(y + trap.h + 3 - drawH);
          ctx.drawImage(trapImg, drawX, drawY, drawW, drawH);
        } else {
          ctx.drawImage(trapImg, Math.round(x - 2), Math.round(y - 2), trap.w + 4, trap.h + 4);
          if (state === 'warning') {
            const pulse = 0.55 + Math.sin(nowSec * 22 + trap.phaseOffset) * 0.35;
            drawCachedGlow(ctx, trap.x, trap.y, Math.max(trap.w, trap.h) * 0.65, '#ffd05c', pulse * 0.36);
            for (let r = 0; r < 3; r++) {
              for (let c = 0; c < 3; c++) {
                const sx = x + 11 + c * ((trap.w - 22) / 2);
                const sy = y + 11 + r * ((trap.h - 22) / 2);
                ctx.fillStyle = '#ffe066';
                ctx.fillRect(sx - 2, sy - 3, 4, 4);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(sx - 1, sy - 4, 2, 2);
              }
            }
          }
        }
        ctx.restore();
        continue;
      }

      // 铸铁凹槽底座（降级兜底）
      ctx.fillStyle = '#0d0a16';
      ctx.fillRect(x - 1, y - 1, trap.w + 2, trap.h + 2);
      ctx.fillStyle = '#1f1c2e';
      ctx.fillRect(x + 1, y + 1, trap.w - 2, trap.h - 2);
      ctx.strokeStyle = state === 'extended' ? '#ff4769' : state === 'warning' ? '#ffe066' : '#4a4f6b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, trap.w - 2, trap.h - 2);
      // 四角固定螺栓
      ctx.fillStyle = '#636c8c';
      ctx.fillRect(x + 3, y + 3, 2, 2);
      ctx.fillRect(x + trap.w - 5, y + 3, 2, 2);
      ctx.fillRect(x + 3, y + trap.h - 5, 2, 2);
      ctx.fillRect(x + trap.w - 5, y + trap.h - 5, 2, 2);

      const cols = 3;
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = x + 10 + c * ((trap.w - 20) / 2);
          const sy = y + 10 + r * ((trap.h - 20) / 2);
          // 孔洞
          ctx.fillStyle = '#08060d';
          ctx.fillRect(sx - 3, sy - 2, 6, 4);
          if (state === 'warning') {
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(sx - 2, sy - 4, 4, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sx - 1, sy - 5, 2, 2);
          } else if (state === 'extended') {
            // 锋利锥形金属尖刺
            ctx.fillStyle = '#aab8d4';
            ctx.fillRect(sx - 3, sy - 5, 6, 6);
            ctx.fillStyle = '#e8f1ff';
            ctx.fillRect(sx - 2, sy - 10, 4, 7);
            ctx.fillStyle = '#ff4769';
            ctx.fillRect(sx - 1, sy - 12, 2, 4);
          }
        }
      }
    }
  }

  private renderRoomCenterFeature(ctx: CanvasRenderingContext2D, room: RoomData, nowSec: number): void {
    if (room.type === 'altar') {
      const pulse = 0.85 + Math.sin(nowSec * 4) * 0.15;
      const flicker = 0.88 + Math.sin(nowSec * 6.3) * 0.08 + Math.sin(nowSec * 13.1) * 0.04;
      const altarImg = getSpecialRoomV4Image('altar');

      if (!room.eventUsed) {
        ctx.fillStyle = `rgba(199, 125, 255, ${0.16 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(0, 6, 74 * pulse, 46 * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 140, 255, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 6, 62, 38, 0, nowSec * 0.8, nowSec * 0.8 + Math.PI * 1.55);
        ctx.stroke();
      }

      if (altarImg) {
        const drawW = 132;
        const drawH = Math.round((altarImg.naturalHeight / altarImg.naturalWidth) * drawW);
        const drawX = -drawW / 2;
        const drawY = -drawH + 30;

        ctx.save();
        // 地面接触阴影
        ctx.fillStyle = 'rgba(6, 4, 14, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, 24, 62, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        const altarSource = room.eventUsed
          ? getFilteredCanvas('blood_altar:used', altarImg, 'brightness(0.55) saturate(0.45)')
          : altarImg;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(altarSource, drawX, drawY, drawW, drawH);

        if (!room.eventUsed) {
          ctx.globalCompositeOperation = 'lighter';
          // 四角烛火暖光（V1.5 离屏缓存光晕）
          for (const [cx, cy] of [[-42, -32], [42, -32], [-54, 6], [54, 6]]) {
            drawCachedGlow(ctx, cx, cy, 18, '#ffce66', 0.42 * flicker);
          }
          // 中央铜盆上方悬浮暗影晶核
          const hoverY = -52 + Math.sin(nowSec * 3.8) * 3.5;
          drawCachedGlow(ctx, 0, hoverY, 22, '#e8afff', 0.65 * pulse);

          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = '#241038';
          ctx.beginPath();
          ctx.moveTo(0, hoverY - 10);
          ctx.lineTo(7, hoverY);
          ctx.lineTo(0, hoverY + 10);
          ctx.lineTo(-7, hoverY);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#dc8cff';
          ctx.beginPath();
          ctx.moveTo(0, hoverY - 8);
          ctx.lineTo(5, hoverY);
          ctx.lineTo(0, hoverY + 8);
          ctx.lineTo(-5, hoverY);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-1.5, hoverY - 4, 3, 6);
        }
        ctx.restore();
      } else {
        // 资源尚未就绪时的兜底绘制
        ctx.fillStyle = '#110c1e';
        ctx.fillRect(-34, -22, 68, 48);
        ctx.fillStyle = '#2b2042';
        ctx.fillRect(-30, -18, 60, 40);
        ctx.fillStyle = '#432e66';
        ctx.fillRect(-24, -14, 48, 30);
        ctx.fillStyle = room.eventUsed ? '#39324a' : '#780e2e';
        ctx.fillRect(-14, -12, 28, 28);
        ctx.fillStyle = room.eventUsed ? '#544a6b' : '#c9184a';
        ctx.fillRect(-10, -10, 20, 22);
      }

      if (!room.eventUsed) {
        const promptY = altarImg ? -86 : -34;
        ctx.save();
        ctx.font = '900 12px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(12, 8, 24, 0.9)';
        ctx.lineWidth = 3.5;
        ctx.strokeText('🕯️ 走近触发暗影契约', 0, promptY);
        ctx.fillStyle = '#e0aaff';
        ctx.fillText('🕯️ 走近触发暗影契约', 0, promptY);
        ctx.restore();
      }
    } else if (room.type === 'cat_den') {
      // 超大粉色棉花糖云窝 + 牛奶碟 + 粉毛线球 + 摇尾守夜喵灵长老
      renderCatDenCenterNest(ctx, 0, 4, nowSec);
      this.renderCatEntity(ctx, {
        x: 0,
        y: -4,
        vx: 0,
        vy: 0,
        facing: 1,
        variant: 'orange_tabby',
        animTimer: nowSec * 1.4,
        scale: 2.25,
        nowSec,
        blinkPhase: 1.5
      });

      if (!room.eventUsed) {
        ctx.save();
        ctx.font = '900 12px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(255, 245, 248, 0.92)';
        ctx.lineWidth = 3.5;
        ctx.strokeText('走近守夜喵灵打招呼', 0, -40);
        ctx.fillStyle = '#992d57';
        ctx.fillText('走近守夜喵灵打招呼', 0, -40);
        ctx.restore();
      }
    } else if (room.type === 'shop') {
      // 赎罪黑市木摊 + 红金棚顶 + 暖灯笼 + 流浪猫商（V4 精绘）
      const stallImg = getShopV4Image('stall_cat');
      const flicker = 0.88 + Math.sin(nowSec * 5.2) * 0.08 + Math.sin(nowSec * 11.7) * 0.04;

      if (stallImg) {
        const drawW = 148;
        const drawH = Math.round((stallImg.naturalHeight / stallImg.naturalWidth) * drawW);
        const drawX = -drawW / 2;
        const drawY = -drawH + 28;

        // 地面接触阴影
        ctx.save();
        ctx.fillStyle = 'rgba(6, 4, 14, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 22, 66, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // 双油灯与烛火暖光绘制辅助（V1.5 离屏缓存光晕）
        const drawLanternGlow = (gx: number, gy: number, radius: number, alpha: number) => {
          drawCachedGlow(ctx, gx, gy, radius, '#ffc65c', alpha * flicker);
        };

        // 底部暖光晕投射
        drawLanternGlow(-58, -18, 46, 0.42);
        drawLanternGlow(58, -18, 46, 0.42);

        // V4 赎罪黑市摊位与流浪猫商
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(stallImg, drawX, drawY, drawW, drawH);

        // 前景油灯与骷髅小蜡烛动态微光
        ctx.globalCompositeOperation = 'lighter';
        drawLanternGlow(-60, -40, 24, 0.34);
        drawLanternGlow(60, -40, 24, 0.34);
        drawLanternGlow(-26, -10, 14, 0.25);
        ctx.restore();
      } else {
        // 资源尚未就绪时的兜底绘制
        ctx.fillStyle = 'rgba(8, 6, 16, 0.48)';
        ctx.fillRect(-44, -18, 92, 46);
        ctx.fillStyle = '#522c1f';
        ctx.fillRect(-44, -22, 88, 40);
        this.renderCatEntity(ctx, {
          x: 0,
          y: -28,
          vx: 0,
          vy: 0,
          facing: 1,
          variant: 'classic_tabby',
          animTimer: nowSec * 1.1,
          scale: 1.9,
          nowSec,
          blinkPhase: 0.9
        });
      }

      if (!room.eventUsed) {
        const promptY = stallImg ? -124 : -56;
        ctx.save();
        ctx.font = '900 12px "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(12, 10, 22, 0.9)';
        ctx.lineWidth = 3.5;
        ctx.strokeText('🔥 走近交易 / 回收 / 强化（余烬坊）', 0, promptY);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('🔥 走近交易 / 回收 / 强化（余烬坊）', 0, promptY);
        ctx.restore();
      }
    } else if (room.type === 'secret') {
      // 隐秘暗室星眼石阵（V4 精绘）
      const pulse = 0.85 + Math.sin(nowSec * 3.5) * 0.15;
      const secretImg = getSpecialRoomV4Image('secret');
      ctx.save();
      if (secretImg) {
        const drawW = 148;
        const drawH = Math.round((secretImg.naturalHeight / secretImg.naturalWidth) * drawW);
        const drawX = -drawW / 2;
        const drawY = -drawH / 2;

        drawCachedGlow(ctx, 0, 2, 84, '#d88aff', 0.2 * pulse);

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(secretImg, drawX, drawY, drawW, drawH);

        // 中央星眼瞳孔金琥珀微光与外圈慢旋符环
        ctx.globalCompositeOperation = 'lighter';
        drawCachedGlow(ctx, 0, -1, 28, '#ffd666', 0.32 * pulse);

        ctx.strokeStyle = `rgba(220, 140, 255, ${0.24 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 76, 60, 0, nowSec * 0.45, nowSec * 0.45 + Math.PI * 1.25);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(220, 140, 255, ${0.42 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 62, 34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(-3, -10, 6, 20);
      }
      ctx.restore();
    } else if (room.type === 'cursed') {
      // 渎神密室：裂开的献祭石台 + 断柱铁链 + 紫纹裂隙（V4 精绘）
      const pulse = 0.8 + Math.sin(nowSec * 2.4) * 0.2;
      const cursedImg = getSpecialRoomV4Image('cursed');
      ctx.save();
      ctx.fillStyle = `rgba(140, 61, 217, ${0.18 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 6, 78 * pulse, 46 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      if (cursedImg) {
        const drawW = 144;
        const drawH = Math.round((cursedImg.naturalHeight / cursedImg.naturalWidth) * drawW);
        const drawX = -drawW / 2;
        const drawY = -drawH + 36;

        ctx.fillStyle = 'rgba(6, 4, 14, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, 26, 66, 20, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(cursedImg, drawX, drawY, drawW, drawH);

        // 符文裂隙呼吸微光（V1.5 离屏缓存光晕）
        ctx.globalCompositeOperation = 'lighter';
        drawCachedGlow(ctx, 0, -14, 42, '#d880ff', 0.34 * pulse);
      } else {
        ctx.fillStyle = '#170f26';
        ctx.fillRect(-44, -20, 88, 40);
        ctx.fillStyle = '#2e1d47';
        ctx.fillRect(-40, -16, 80, 32);
        ctx.fillStyle = '#3d2760';
        ctx.fillRect(-34, -12, 68, 24);
        ctx.strokeStyle = `rgba(160, 70, 255, ${0.55 + 0.35 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-26, -10);
        ctx.lineTo(-8, 2);
        ctx.lineTo(-16, 12);
        ctx.moveTo(24, -12);
        ctx.lineTo(8, 0);
        ctx.lineTo(18, 12);
        ctx.moveTo(-4, -6);
        ctx.lineTo(6, 6);
        ctx.stroke();
      }
      ctx.restore();
    } else if (room.type === 'vault') {
      // V2.2 渎神宝库：暗紫红裂纹地脉 + 祭坛凹痕 + 烛影渐晕 + 暗铁紫焰囚笼祭台
      const pulse = 0.8 + Math.sin(nowSec * 3.0) * 0.2;
      ctx.save();

      // 低亮度烛影渐晕底氛围（复用离屏 drawCachedGlow，零热路径 createRadialGradient 开销）
      ctx.save();
      ctx.scale(1, 0.68);
      drawCachedGlow(ctx, 0, 6, 172, room.eventUsed ? '#5a2e44' : '#b062e0', room.eventUsed ? 0.14 : 0.2 * pulse);
      drawCachedGlow(ctx, 0, 8, 128, '#9e2b33', room.eventUsed ? 0.1 : 0.18);
      ctx.restore();

      // 确定性紫红裂纹地脉（零 Math.random）
      const leyLines: ReadonlyArray<ReadonlyArray<[number, number]>> = [
        [[-38, 10], [-74, 24], [-108, 18], [-138, 36]],
        [[38, 10], [72, 26], [102, 16], [134, 34]],
        [[-22, 24], [-46, 56], [-62, 88]],
        [[22, 24], [48, 54], [70, 82]],
        [[-16, -24], [-34, -52], [-58, -72]],
        [[18, -24], [38, -50], [64, -68]]
      ];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = room.eventUsed ? 'rgba(110, 62, 84, 0.25)' : 'rgba(158, 43, 51, 0.35)';
      ctx.lineWidth = 3.2;
      for (const pts of leyLines) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }
      ctx.strokeStyle = room.eventUsed ? 'rgba(122, 88, 134, 0.18)' : `rgba(176, 98, 224, ${(0.25 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      for (const pts of leyLines) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.stroke();
      }

      // 中心祭坛凹痕（双层暗石台座）
      ctx.fillStyle = 'rgba(12, 8, 16, 0.58)';
      ctx.beginPath();
      ctx.ellipse(0, 8, 54, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = room.eventUsed ? 'rgba(92, 68, 86, 0.45)' : 'rgba(176, 98, 224, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = room.eventUsed ? 'rgba(90, 46, 68, 0.16)' : `rgba(255, 92, 147, ${0.22 * pulse})`;
      ctx.beginPath();
      ctx.ellipse(0, 6, 66 * pulse, 38 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      const vaultCageImg = getV24PropImage('vault_cage');
      if (vaultCageImg) {
        const drawW = 86;
        const drawH = Math.round((vaultCageImg.naturalHeight / vaultCageImg.naturalWidth) * drawW);
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = true;
        const drawSrc = room.eventUsed
          ? getFilteredCanvas('vault_cage:used', vaultCageImg, 'grayscale(0.75) brightness(0.65)')
          : vaultCageImg;
        ctx.drawImage(drawSrc, Math.round(-drawW / 2), Math.round(24 - drawH), drawW, drawH);
        ctx.imageSmoothingEnabled = prevSmooth;

        if (!room.eventUsed) {
          drawCachedGlow(ctx, 0, -34, 34 * pulse, '#ff7ab8', 0.3 * pulse);
          ctx.font = '900 12px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(12, 8, 24, 0.9)';
          ctx.lineWidth = 3.5;
          ctx.strokeText('强启渎神宝库', 0, Math.round(14 - drawH));
          ctx.fillStyle = '#ff99c2';
          ctx.fillText('强启渎神宝库', 0, Math.round(14 - drawH));
        }
      } else {
        ctx.fillStyle = '#241422';
        ctx.strokeStyle = room.eventUsed ? '#5a4452' : '#ff5c93';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-28, -22, 56, 40, 6);
        ctx.fill();
        ctx.stroke();

        // 铁笼竖栏
        ctx.strokeStyle = room.eventUsed ? '#6d5866' : '#c9b3c4';
        ctx.lineWidth = 2;
        for (const bx of [-16, -5, 5, 16]) {
          ctx.beginPath();
          ctx.moveTo(bx, -20);
          ctx.lineTo(bx, 16);
          ctx.stroke();
        }
        if (!room.eventUsed) {
          ctx.fillStyle = '#ff99c2';
          ctx.beginPath();
          ctx.arc(0, -2, 7 + pulse * 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff5fa';
          ctx.beginPath();
          ctx.arc(0, -2, 3.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '900 12px "Noto Sans SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(12, 8, 24, 0.9)';
          ctx.lineWidth = 3.5;
          ctx.strokeText('⛓ 走近强启渎神宝库', 0, -34);
          ctx.fillStyle = '#ff99c2';
          ctx.fillText('⛓ 走近强启渎神宝库', 0, -34);
        }
      }
      ctx.restore();
    }
  }

  private renderStagePortal(ctx: CanvasRenderingContext2D, nowSec: number): void {
    const pulse = 1 + Math.sin(nowSec * 3.2) * 0.06;
    const portalImg = getSpecialRoomV4Image('stage_portal');
    ctx.save();

    if (portalImg) {
      const drawW = 122;
      const drawH = Math.round((portalImg.naturalHeight / portalImg.naturalWidth) * drawW);
      const drawX = -drawW / 2;
      const drawY = -drawH / 2;

      // 柔和羽化地面阴影（V1.5 离屏缓存光晕）
      ctx.save();
      ctx.scale(1, 0.8);
      drawCachedGlow(ctx, 0, 7.5, 62, '#05040c', 0.62);
      ctx.restore();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(portalImg, drawX, drawY, drawW, drawH);

      // 中心星渊气旋与星尘微粒（替代生硬粗圆环）
      drawEtherealPortalVortex(ctx, 0, -1, 26, 21, '123, 245, 255', '208, 132, 255', nowSec, {
        groundSpillOffsetY: 22,
        groundSpillRadius: 72,
        moteCount: 10
      });
    } else {
      // 圆形石砌符文基座（兜底）
      ctx.fillStyle = '#110c1e';
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#36304d';
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = i % 2 === 0 ? '#564f75' : '#272338';
        ctx.fillRect(Math.cos(a) * 35 - 4, Math.sin(a) * 35 - 4, 8, 8);
        ctx.fillStyle = '#7bf5ff';
        ctx.fillRect(Math.cos(a) * 35 - 1.5, Math.sin(a) * 35 - 1.5, 3, 3);
      }

      ctx.fillStyle = '#0d0b24';
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(123, 245, 255, ${0.22 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, 28 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22, nowSec * 2.2, nowSec * 2.2 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#dc8cff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, -nowSec * 3.1, -nowSec * 3.1 + Math.PI * 1.2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 4 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    const promptY = portalImg ? -62 : -49;
    ctx.font = '900 12px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(12, 8, 24, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.strokeText('🌀 前往下一层', 0, promptY);
    ctx.fillStyle = '#ffe066';
    ctx.fillText('🌀 前往下一层', 0, promptY);
    ctx.restore();
  }

  private renderVirtualStick(
    ctx: CanvasRenderingContext2D,
    stick: TouchStick | null,
    defaultX: number,
    defaultY: number,
    label: string,
    knobColor: string,
    ringFill: string
  ): void {
    void knobColor;
    void ringFill;
    const cx = stick ? stick.startX : defaultX;
    const cy = stick ? stick.startY : defaultY;
    const s = Math.max(0.75, Math.min(1.35, this.settings.stickScale));
    const baseRadius = (this.viewH <= 520 ? 36 : 42) * s;
    const knobRadius = (this.viewH <= 520 ? 14 : 16) * s;
    const isMove = label === '移动';
    const accent = isMove ? '#9ac5cc' : '#e2be76';
    const coreFill = isMove ? '#314449' : '#5a4326';

    ctx.save();
    ctx.globalAlpha = stick ? Math.min(1, this.settings.stickOpacity + 0.42) : this.settings.stickOpacity;

    // 1. 双环锻铁罗盘座（暗铁内底 + 氧化古铜外圈 + 细内圈）
    ctx.fillStyle = 'rgba(14, 12, 13, 0.56)';
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2a2320';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = stick ? accent : '#8f6e3f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius - 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(143, 110, 63, 0.36)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius * 0.64, 0, Math.PI * 2);
    ctx.stroke();

    // 2. 8 方位古铜罗盘短刻度
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const isCardinal = i % 2 === 0;
      const rIn = baseRadius - (isCardinal ? 7.5 : 4.5);
      const rOut = baseRadius - 1.5;
      ctx.strokeStyle = isCardinal ? '#c9a15a' : 'rgba(143, 110, 63, 0.65)';
      ctx.lineWidth = isCardinal ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * rOut, cy + Math.sin(ang) * rOut);
      ctx.stroke();
    }

    let kx = cx;
    let ky = cy;
    if (stick) {
      const dx = stick.currX - stick.startX;
      const dy = stick.currY - stick.startY;
      const dist = Math.hypot(dx, dy);
      const clamp = Math.min(dist, baseRadius - knobRadius * 0.35);
      if (dist > 0) {
        kx = cx + (dx / dist) * clamp;
        ky = cy + (dy / dist) * clamp;
      }
    }

    // 3. 氧化古铜/烛金浮雕摇杆圆钮
    ctx.fillStyle = '#171312';
    ctx.beginPath();
    ctx.arc(kx, ky, knobRadius + 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = coreFill;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(kx, ky, knobRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(235, 226, 208, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(kx, ky, knobRadius * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    if (!stick) {
      ctx.font = '700 10.5px "Songti SC", "Noto Serif SC", "Noto Sans SC", serif';
      ctx.fillStyle = '#ebe2d0';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + 3.5);
    }
    ctx.restore();
  }

  // === 共用角色灵动渲染器（动态披风 / 呼吸跨步 / 独立持械瞄准与火花） ===
  private renderFlowingCape(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    vx: number,
    vy: number,
    heroId: string,
    nowSec: number,
    scaleRatio: number
  ): void {
    const palettes: Record<string, { main: string; hi: string; lo: string; trim?: string }> = {
      // A+C 古教团低饱和披风：炭褐风衣 / 暗绯鸦羽围巾 / 墨青古铜法袍
      knight: { main: '#4d413b', hi: '#6e5b52', lo: '#2f2724', trim: '#b89150' },
      ranger: { main: '#96283f', hi: '#c23f56', lo: '#591625', trim: '#d9cfbc' },
      mage: { main: '#255259', hi: '#3f7f87', lo: '#173438', trim: '#c7a258' }
    };
    const pal = palettes[heroId] ?? palettes.knight;
    const speed = Math.hypot(vx, vy);
    const windBias = -Math.max(-1.4, Math.min(1.4, vx / 140)) * 5.5;
    const dropBias = -Math.max(-1, Math.min(1, vy / 160)) * 3;
    const backDir = -facing;
    const swayA = Math.sin(nowSec * (speed > 20 ? 11 : 3.4) + (heroId === 'ranger' ? 1.2 : heroId === 'mage' ? 2.4 : 0));
    const swayB = Math.sin(nowSec * (speed > 20 ? 11 : 3.4) - 0.9 + (heroId === 'ranger' ? 1.2 : 0));

    const anchorX = x + backDir * 5.5 * scaleRatio;
    const anchorY = y - 1 * scaleRatio;
    const segs = [
      { dx: backDir * 3.5 + windBias * 0.35 + swayA * 1.4, dy: 4 + dropBias * 0.3, w: 9, h: 7, color: pal.hi },
      { dx: backDir * 7.2 + windBias * 0.72 + swayB * 2.5, dy: 9.5 + dropBias * 0.6, w: 10.5, h: 7.5, color: pal.main },
      { dx: backDir * 10.5 + windBias * 1.05 + swayA * 3.8, dy: 14.5 + dropBias * 0.9, w: 9, h: 5.5, color: pal.lo }
    ];

    ctx.save();
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      const sx = anchorX + s.dx * scaleRatio;
      const sy = anchorY + s.dy * scaleRatio;
      const sw = s.w * scaleRatio;
      const sh = s.h * scaleRatio;
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(Math.round(sx - sw / 2 - 1.5), Math.round(sy - sh / 2 - 1.5), Math.round(sw + 3), Math.round(sh + 3));
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(sx - sw / 2), Math.round(sy - sh / 2), Math.round(sw), Math.round(sh));
      if (pal.trim && i === 2) {
        ctx.fillStyle = pal.trim;
        ctx.fillRect(Math.round(sx - sw / 2), Math.round(sy + sh / 2 - 2.2), Math.round(sw), 2.2);
      } else if (i === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(Math.round(sx - sw / 2), Math.round(sy - sh / 2), Math.round(sw * 0.45), 2);
      }
    }
    ctx.restore();
  }

  private renderHeldWeapon(
    ctx: CanvasRenderingContext2D,
    hero: HeroConfig,
    x: number,
    y: number,
    aimAngle: number,
    facing: number,
    isAiming: boolean,
    recoil: number,
    swingSign: number,
    muzzleFlash: number,
    muzzleAngle: number,
    nowSec: number,
    scaleRatio: number
  ): void {
    const idleAngle = facing > 0 ? 0.28 + Math.sin(nowSec * 2.8) * 0.08 : Math.PI - 0.28 - Math.sin(nowSec * 2.8) * 0.08;
    const baseAngle = isAiming ? aimAngle : idleAngle;
    const handDist = 11.5 * scaleRatio;
    const recoilPull = recoil * (hero.shotStyle === 'sword_wave' ? 3 : 5.5) * scaleRatio;
    const hx = x + Math.cos(baseAngle) * (handDist - recoilPull);
    const hy = y + 3 * scaleRatio + Math.sin(baseAngle) * (handDist - recoilPull);

    ctx.save();
    ctx.translate(hx, hy);

    if (hero.shotStyle === 'sword_wave') {
      // 骑士：独立手持圣银长剑，开火时交替大幅挥砍并带剑光弧影
      const swingOffset = recoil > 0 ? swingSign * (1 - recoil) * 0.95 - swingSign * 0.48 : 0;
      const drawAngle = baseAngle + swingOffset;
      ctx.rotate(drawAngle + Math.PI / 2);
      if (recoil > 0.25) {
        ctx.save();
        ctx.strokeStyle = `rgba(230, 188, 106, ${recoil * 0.78})`;
        ctx.lineWidth = 4 * scaleRatio;
        ctx.beginPath();
        ctx.arc(0, -10 * scaleRatio, 18 * scaleRatio, -Math.PI * 0.78, -Math.PI * 0.22);
        ctx.stroke();
        ctx.restore();
      }
      drawPixelSprite(ctx, 'proj_sword', 0, -11 * scaleRatio, 1.48 * scaleRatio, false);
    } else if (hero.shotStyle === 'ranger_arrow') {
      // 鸦羽斥候：骨木复合弩 + 冷铁横弓 + 暗绯羽弩箭
      ctx.rotate(baseAngle);
      const drawPull = recoil > 0 ? (1 - recoil) * 1.5 : 3;
      const s = scaleRatio;
      // 弩臂（深色木托）
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(-5 * s, -2.5 * s, 16 * s, 5 * s);
      ctx.fillStyle = '#6e4e3a';
      ctx.fillRect(-4 * s, -1.5 * s, 14 * s, 3 * s);
      // 弩弦
      ctx.strokeStyle = '#d9cfbc';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(7 * s, -10.5 * s);
      ctx.lineTo((1.5 - drawPull * 0.4) * s, 0);
      ctx.lineTo(7 * s, 10.5 * s);
      ctx.stroke();
      // 冷铁横弓弧
      ctx.strokeStyle = '#110c1e';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(6 * s, -11 * s);
      ctx.quadraticCurveTo(12 * s, 0, 6 * s, 11 * s);
      ctx.stroke();
      ctx.strokeStyle = '#7d8a96';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(6 * s, -10.2 * s);
      ctx.quadraticCurveTo(11.4 * s, 0, 6 * s, 10.2 * s);
      ctx.stroke();
      // 架在弩槽上的骨白铁矢（发射瞬间隐去）
      if (recoil < 0.55) {
        ctx.fillStyle = '#d9cfbc';
        ctx.fillRect(0 * s, -0.9 * s, 12.5 * s, 1.8 * s);
        ctx.fillStyle = '#96283f';
        ctx.fillRect(10.5 * s, -2 * s, 3.6 * s, 4 * s);
      }
    } else {
      // 盲卷抄经僧：古铜星盘法杖 + 冰青星核
      const staffAngle = baseAngle + (recoil > 0 ? -recoil * 0.22 * facing : 0);
      ctx.rotate(staffAngle);
      const s = scaleRatio;
      const orbPulse = 1 + Math.sin(nowSec * 6.5) * 0.16 + recoil * 0.5;
      // 杖身
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(-6 * s, -2.2 * s, 20 * s, 4.4 * s);
      ctx.fillStyle = '#6b533b';
      ctx.fillRect(-5 * s, -1.3 * s, 18 * s, 2.6 * s);
      ctx.fillStyle = '#a88a54';
      ctx.fillRect(-4 * s, -1.3 * s, 16 * s, 1.1 * s);
      // 双环古铜星仪
      const orbX = 18 * s;
      const ringR = 6.2 * s;
      ctx.strokeStyle = '#110c1e';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.arc(orbX, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#c7a258';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.arc(orbX, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(orbX, 0);
      ctx.rotate(nowSec * 1.4);
      ctx.strokeStyle = '#e6bc6a';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR * 0.92, ringR * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // 冰青星核
      const orbR = 2.6 * s * orbPulse;
      ctx.fillStyle = 'rgba(143, 230, 232, 0.32)';
      ctx.beginPath();
      ctx.arc(orbX, 0, orbR * 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f9ea8';
      ctx.beginPath();
      ctx.arc(orbX, 0, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(orbX - 1 * s, -1 * s, 1.5 * s, 1.5 * s);
    }
    ctx.restore();

    // 射击火花（4角像素星芒）
    if (muzzleFlash > 0) {
      const fRatio = muzzleFlash / 0.085;
      const tipDist = (hero.shotStyle === 'sword_wave' ? 28 : 25) * scaleRatio;
      const fx = x + Math.cos(muzzleAngle) * tipDist;
      const fy = y + 3 * scaleRatio + Math.sin(muzzleAngle) * tipDist;
      const flashColor =
        hero.shotStyle === 'sword_wave'
          ? '#e6bc6a'
          : hero.shotStyle === 'ranger_arrow'
          ? '#7bf5ff'
          : '#8fe6e8';
      const arm = (6 + fRatio * 9) * scaleRatio;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.globalAlpha = Math.min(1, fRatio * 1.2);
      ctx.fillStyle = flashColor;
      ctx.fillRect(-arm, -2, arm * 2, 4);
      ctx.fillRect(-2, -arm, 4, arm * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-arm * 0.45, -arm * 0.45, arm * 0.9, arm * 0.9);
      ctx.restore();
    }
  }

  /** 角色脚底攻击方向提醒：细锐方向箭头 + 轻淡引导弧，随蓄能/瞄准/受击动态变色 */
  /** 渲染游侠「疾影翻滚」幻影残影队列、高速风刃，以及游侠/法师技能星阵爆环 */
  private renderDashGhostsAndNovaFx(ctx: CanvasRenderingContext2D): void {
    const hero = this.getHeroConfig();
    const reduce = this.settings.reduceFlash;

    // 1. 游侠幻影残影队列（复用真实精灵帧，翠绿青白着色渐隐）
    if (this.dashGhosts.length > 0) {
      for (const g of this.dashGhosts) {
        const lifeRatio = Math.max(0, g.timer / g.maxTimer);
        ctx.save();
        ctx.globalAlpha = lifeRatio * (reduce ? 0.34 : 0.56);
        // 残影脚下疾风椭圆辉光（V1.5 离屏缓存光晕）
        drawCachedGlow(ctx, g.x, g.y + 10, 24, '#44f5ad', 0.5);
        if (isEntityAtlasId(hero.id)) {
          drawEntityAtlasFrame(
            ctx,
            hero.id,
            (Math.max(0, Math.min(3, Math.floor(g.frame))) as 0 | 1 | 2 | 3),
            g.x,
            g.y - 2,
            56,
            g.facing < 0,
            true,
            0,
            1.06 - (1 - lifeRatio) * 0.14,
            0.96 + (1 - lifeRatio) * 0.08,
            0.62,
            '#44f5ad'
          );
        }
        ctx.restore();
      }
    }

    // 2. 冲刺进行中的高速风刃速度线
    if (this.dashTimer > 0) {
      const ang = Math.atan2(this.dashDirY, this.dashDirX);
      ctx.save();
      ctx.translate(this.player.x, this.player.y);
      ctx.rotate(ang);
      for (let i = -2; i <= 2; i++) {
        const oy = i * 9;
        const len = 34 + (2 - Math.abs(i)) * 12;
        const g = ctx.createLinearGradient(-len - 8, oy, 10, oy);
        g.addColorStop(0, 'rgba(68, 245, 173, 0)');
        g.addColorStop(0.65, reduce ? 'rgba(68, 245, 173, 0.45)' : 'rgba(125, 255, 205, 0.8)');
        g.addColorStop(1, reduce ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.95)');
        ctx.strokeStyle = g;
        ctx.lineWidth = i === 0 ? 3 : 1.8;
        ctx.beginPath();
        ctx.moveTo(-len - 8, oy);
        ctx.lineTo(10, oy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. 游侠起点十字风芒 & 法师「星泪新星」双层旋转八芒星阵
    for (const fx of this.heroNovaFx) {
      const p = 1 - Math.max(0, fx.timer / fx.maxTimer);
      const ease = 1 - Math.pow(1 - p, 2.6);
      const r = Math.max(6, fx.maxRadius * ease);
      const alpha = (1 - p) * (reduce ? 0.65 : 0.95);
      ctx.save();
      ctx.translate(fx.x, fx.y);
      ctx.globalAlpha = alpha;

      if (fx.color === '#44f5ad') {
        // 起点十字疾风星芒
        ctx.rotate(fx.rot);
        ctx.strokeStyle = '#d4ffef';
        ctx.lineWidth = 2.6 * (1 - p * 0.6);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const len = r * (i === 0 ? 1.15 : 0.65);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.strokeStyle = '#44f5ad';
        ctx.lineWidth = 3 * (1 - p * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, -1.1, 1.1);
        ctx.stroke();
      } else {
        // 法师：双层旋转八芒星阵 + 8 道星泪芒刺 + 圣白内环
        const spin = fx.rot + p * 1.45;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2.4 * (1 - p * 0.5);
        for (let layer = 0; layer < 2; layer++) {
          const rr = layer === 0 ? r * 0.92 : r * 0.68;
          const rot = layer === 0 ? spin : -spin * 0.85 + Math.PI / 4;
          ctx.beginPath();
          for (let i = 0; i <= 4; i++) {
            const a = rot + (i * Math.PI) / 2;
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // 外围 8 道放射星芒刺
        ctx.strokeStyle = reduce ? '#e8b4ff' : '#fff2ff';
        ctx.lineWidth = 2.2 * (1 - p * 0.6);
        for (let i = 0; i < 8; i++) {
          const a = spin + (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
          ctx.lineTo(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06);
          ctx.stroke();
        }
        // 星纹细虚线环
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = '#ffe6a3';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  /** 渲染骑士「守誓举盾」多层圣银符文巨盾 + 地面辉光 + 鎏金圣徽 + 格挡白金闪击 */
  private renderKnightGuardShield(ctx: CanvasRenderingContext2D, nowSec: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const aim = this.player.aimAngle;
    const halfSpan = 1.68;
    const baseR = 40;
    const expandP = this.guardExpandTimer > 0 ? 1 - this.guardExpandTimer / 0.28 : 1;
    const expandEase = 1 - Math.pow(1 - expandP, 3);
    const radius = baseR * (0.7 + 0.3 * expandEase);
    const fadeInOut = Math.min(1, this.heroGuardTimer * 4.5);
    const flashRatio = this.guardBlockFlash > 0 ? Math.min(1, this.guardBlockFlash / 0.24) : 0;
    const reduce = this.settings.reduceFlash;
    const pulse = 0.5 + 0.5 * Math.sin(nowSec * 12);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(aim);
    ctx.globalAlpha = fadeInOut;

    // 1. 地面圣银扇形护光投影（V1.5 离屏缓存光晕）
    drawCachedRingGlow(ctx, 0, 0, radius + 12, '#7bf5ff', (0.18 + flashRatio * 0.22) * (reduce ? 0.65 : 1));

    // 2. 厚重半透明圣银能量盾面（带扇环渐变厚度）
    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, -halfSpan, halfSpan);
    ctx.arc(0, 0, radius - 10, halfSpan, -halfSpan, true);
    ctx.closePath();
    const shieldGrad = ctx.createRadialGradient(0, 0, radius - 12, 0, 0, radius + 6);
    if (flashRatio > 0 && !reduce) {
      shieldGrad.addColorStop(0, 'rgba(255, 243, 168, 0.28)');
      shieldGrad.addColorStop(0.55, 'rgba(196, 249, 255, 0.65)');
      shieldGrad.addColorStop(1, 'rgba(255, 255, 255, 0.92)');
    } else {
      shieldGrad.addColorStop(0, 'rgba(72, 168, 224, 0.14)');
      shieldGrad.addColorStop(0.55, 'rgba(123, 245, 255, 0.42)');
      shieldGrad.addColorStop(1, 'rgba(218, 252, 255, 0.72)');
    }
    ctx.fillStyle = shieldGrad;
    ctx.fill();

    // 3. 外沿鎏金古教团护边 & 主体冰白刃线
    ctx.strokeStyle = flashRatio > 0 ? '#fff6bd' : '#f4d58d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 4, -halfSpan, halfSpan);
    ctx.stroke();

    ctx.strokeStyle = flashRatio > 0 ? '#ffffff' : '#9cf8ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, -halfSpan + 0.06, halfSpan - 0.06);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, radius, -halfSpan + 0.14, halfSpan - 0.14);
    ctx.stroke();

    // 4. 内圈流动圣纹虚线弧
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -nowSec * 36;
    ctx.strokeStyle = `rgba(255, 232, 163, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 9, -halfSpan + 0.12, halfSpan - 0.12);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. 两侧盾角尖翼饰
    for (const sgn of [-1, 1]) {
      const ea = sgn * halfSpan;
      const ex = Math.cos(ea) * (radius - 1);
      const ey = Math.sin(ea) * (radius - 1);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ea + (sgn > 0 ? Math.PI / 2 : -Math.PI / 2));
      ctx.fillStyle = '#f4d58d';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(5, 3);
      ctx.lineTo(0, 7);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6. 盾面双道高速巡游流光
    const sweep = ((nowSec * 2.2) % 1) * (halfSpan * 1.8) - halfSpan * 0.9;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1, sweep - 0.24, sweep + 0.24);
    ctx.stroke();

    // 7. 盾心居中暗金十字圣徽
    const cx = radius + 2;
    ctx.save();
    ctx.translate(cx, 0);
    const sc = 0.92 + pulse * 0.16 + flashRatio * 0.38;
    ctx.scale(sc, sc);
    ctx.fillStyle = '#1d2432';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(0, 8);
    ctx.lineTo(-7, 0);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flashRatio > 0 ? '#ffffff' : '#9cf8ff';
    ctx.fillRect(-1.5, -5, 3, 10);
    ctx.fillRect(-4.5, -1.5, 9, 3);
    ctx.restore();

    ctx.restore();
  }

  /**
   * 渲染南门/左右侧门的真 2.5D 内嵌厚石门廊（彻底告别将正立面贴图旋转拍扁当“纸片耳朵”）：
   * 含：面向房间的扇形地面溢光 + 透视石阶走廊 + 两侧厚重雕石门墩（受光顶面/暗面立面/古铜箍带/状态灯）+ 封门铁栅
   */
  private renderRecessedCorridorDoor(
    ctx: CanvasRenderingContext2D,
    d: { dir: Direction; x: number; y: number; w: number; h: number },
    wallPal: ThemeWallPalette,
    accentColor: string,
    cleared: boolean,
    nowSec: number,
    phase: number
  ): void {
    const cx = d.x + d.w / 2;
    const cy = d.y + d.h / 2;
    const isVerticalWall = d.dir === 'left' || d.dir === 'right';
    const openSpan = (isVerticalWall ? d.h : d.w) - 10; // 净通道宽
    const wallDepth = Math.max(40, isVerticalWall ? d.w + 10 : d.h + 12); // 真实厚墙体进深
    const pierW = 20; // 厚重石门墩宽度
    const pierExtraOut = 5; // 微微凸入室内边缘建立立体咬合
    const pulse = 0.72 + Math.sin(nowSec * 3.1 + phase) * 0.28;

    // 统一在本地坐标系中绘制：+Y 朝向室内地板，-Y 朝向深邃墙外走廊
    const rot =
      d.dir === 'down' ? Math.PI : d.dir === 'left' ? -Math.PI / 2 : Math.PI / 2;

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(rot);

    const innerEdgeY = wallDepth / 2 - 4;
    const outerEdgeY = -wallDepth / 2 - 2;

    // 1. 面向室内的扇形地面溢光（引导玩家一眼看清可通行方向）
    const hex = accentColor.replace('#', '');
    const ar = parseInt(hex.slice(0, 2), 16) || 170;
    const ag = parseInt(hex.slice(2, 4), 16) || 184;
    const ab = parseInt(hex.slice(4, 6), 16) || 212;
    const spillGrad = ctx.createRadialGradient(0, innerEdgeY, 4, 0, innerEdgeY + 8, openSpan * 0.92);
    spillGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(cleared ? 0.26 * pulse : 0.16 * pulse).toFixed(3)})`);
    spillGrad.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, ${(cleared ? 0.08 * pulse : 0.05 * pulse).toFixed(3)})`);
    spillGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.moveTo(-openSpan * 0.56, innerEdgeY - 2);
    ctx.lineTo(openSpan * 0.56, innerEdgeY - 2);
    ctx.lineTo(openSpan * 0.96, innerEdgeY + 46);
    ctx.lineTo(-openSpan * 0.96, innerEdgeY + 46);
    ctx.closePath();
    ctx.fill();

    // 2. 透视梯形深邃石阶走廊（4 级向暗处收窄的真实阶梯）
    ctx.fillStyle = '#07090f';
    ctx.fillRect(-openSpan / 2 - 2, outerEdgeY, openSpan + 4, innerEdgeY - outerEdgeY + 4);
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const y0 = innerEdgeY - t0 * (innerEdgeY - outerEdgeY);
      const y1 = innerEdgeY - t1 * (innerEdgeY - outerEdgeY);
      const inset0 = t0 * 8;
      const inset1 = t1 * 8;
      const shade = Math.max(12, 52 - i * 11);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 13})`;
      ctx.beginPath();
      ctx.moveTo(-openSpan / 2 + inset0, y0);
      ctx.lineTo(openSpan / 2 - inset0, y0);
      ctx.lineTo(openSpan / 2 - inset1, y1);
      ctx.lineTo(-openSpan / 2 + inset1, y1);
      ctx.closePath();
      ctx.fill();
      // 阶梯前棱磨损受光亮边
      ctx.strokeStyle = `rgba(198, 214, 236, ${(0.28 - i * 0.06).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-openSpan / 2 + inset0 + 1, y0 - 0.5);
      ctx.lineTo(openSpan / 2 - inset0 - 1, y0 - 0.5);
      ctx.stroke();
    }
    // 走廊深处两侧内壁暗角斜影
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = 'rgba(4, 5, 10, 0.55)';
      ctx.beginPath();
      ctx.moveTo(sgn * (openSpan / 2), innerEdgeY);
      ctx.lineTo(sgn * (openSpan / 2 - 8), outerEdgeY);
      ctx.lineTo(sgn * (openSpan / 2), outerEdgeY);
      ctx.closePath();
      ctx.fill();
    }

    // 3. 门廊上方压顶过梁石条（连接两墩形成厚实门框外口）
    ctx.fillStyle = '#0c0f17';
    ctx.fillRect(-openSpan / 2 - pierW, outerEdgeY - 3, openSpan + pierW * 2, 7);
    ctx.fillStyle = wallPal.wallFace;
    ctx.fillRect(-openSpan / 2 - pierW + 2, outerEdgeY - 2, openSpan + pierW * 2 - 4, 4);

    // 4. 室内入口微斜石门槛（明确踩过即切房）
    ctx.fillStyle = 'rgba(5, 6, 12, 0.6)';
    ctx.fillRect(-openSpan / 2 - 2, innerEdgeY, openSpan + 4, 7);
    ctx.fillStyle = wallPal.wallFaceLo;
    ctx.fillRect(-openSpan / 2 - 1, innerEdgeY - 2, openSpan + 2, 6);
    ctx.fillStyle = 'rgba(218, 232, 250, 0.30)';
    ctx.fillRect(-openSpan / 2 + 1, innerEdgeY - 2, openSpan - 2, 1.5);

    // 5. 未清房：重型垂直暗铁闸门 + 猩红符文横锁
    if (!cleared) {
      const gateY = innerEdgeY - 12;
      ctx.fillStyle = '#181c26';
      ctx.fillRect(-openSpan / 2, gateY - 4, openSpan, 8);
      ctx.fillStyle = '#394256';
      ctx.fillRect(-openSpan / 2, gateY - 3, openSpan, 2.5);
      // 垂直粗铁栏
      const barCount = 5;
      for (let i = 0; i < barCount; i++) {
        const bx = -openSpan / 2 + ((i + 0.5) * openSpan) / barCount;
        ctx.fillStyle = '#11141c';
        ctx.fillRect(bx - 2.5, outerEdgeY + 2, 5, innerEdgeY - outerEdgeY - 4);
        ctx.fillStyle = '#536078';
        ctx.fillRect(bx - 1, outerEdgeY + 3, 2, innerEdgeY - outerEdgeY - 6);
      }
      // 中央封印红光菱晶
      ctx.fillStyle = `rgba(255, 71, 105, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, gateY - 7);
      ctx.lineTo(7, gateY);
      ctx.lineTo(0, gateY + 7);
      ctx.lineTo(-7, gateY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe3e8';
      ctx.fillRect(-1.5, gateY - 2, 3, 4);
    }

    // 6. 左右两座厚重 2.5D 雕花石门墩（紧咬墙体，绝不悬空！）
    for (const sgn of [-1, 1]) {
      const px = sgn < 0 ? -openSpan / 2 - pierW : openSpan / 2;
      const pyTop = outerEdgeY - 2;
      const pH = innerEdgeY - outerEdgeY + pierExtraOut + 2;

      // 门墩外侧压墙接触暗影
      ctx.fillStyle = 'rgba(4, 5, 10, 0.56)';
      ctx.fillRect(px + (sgn < 0 ? -3 : 0), pyTop + 2, pierW + 3, pH + 3);

      // 门墩主体石块描边与立面
      ctx.fillStyle = wallPal.mortar;
      ctx.fillRect(px, pyTop, pierW, pH);
      // 面向室内的厚实前立面
      ctx.fillStyle = wallPal.wallFaceLo;
      ctx.fillRect(px + 2, innerEdgeY - 4, pierW - 4, pierExtraOut + 3);
      // 门墩受光顶面
      ctx.fillStyle = wallPal.wallTop;
      ctx.fillRect(px + 2, pyTop + 2, pierW - 4, pH - pierExtraOut - 4);
      // 左上受光切边与立体斜棱
      ctx.fillStyle = wallPal.wallTopHi;
      ctx.fillRect(px + 2, pyTop + 2, pierW - 4, 3);
      ctx.fillRect(sgn < 0 ? px + pierW - 5 : px + 2, pyTop + 2, 3, pH - 4);
      // 面向通道内侧的暗面厚度线
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(sgn < 0 ? px + pierW - 2 : px, pyTop + 2, 2, pH - 2);
      // 古铜铁箍带与铆钉
      const bandY = pyTop + Math.round(pH * 0.46);
      ctx.fillStyle = '#8b6e3c';
      ctx.fillRect(px + 1, bandY, pierW - 2, 4);
      ctx.fillStyle = '#e0bc72';
      ctx.fillRect(px + 2, bandY, pierW - 4, 1.5);
      ctx.fillStyle = '#241b12';
      ctx.fillRect(px + 4, bandY + 1.5, 2, 2);
      ctx.fillRect(px + pierW - 6, bandY + 1.5, 2, 2);
      // 门墩顶镶嵌切面状态灯宝石
      const gx = px + pierW / 2;
      const gy = innerEdgeY - 12;
      drawKeystoneGem(ctx, gx, gy, accentColor, nowSec, phase + sgn * 0.6);
    }

    ctx.restore();
  }

  /** 渲染立体石柱的斜向长投影、贴地双层 AO 接触影与八角石基座垫台 */
  private renderGroundedPillarBase(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    boxW: number,
    boxH: number,
    drawW: number,
    wallPal: ThemeWallPalette
  ): void {
    const baseY = cy + boxH / 2;
    const plinthW = Math.max(boxW + 6, drawW + 8);
    const plinthH = 12;

    ctx.save();
    // 1. 右下方斜向长投影（模拟统一左上主光源）
    const castGrad = ctx.createLinearGradient(cx, baseY - 2, cx + 26, baseY + 26);
    castGrad.addColorStop(0, 'rgba(4, 5, 10, 0.56)');
    castGrad.addColorStop(0.55, 'rgba(4, 5, 10, 0.24)');
    castGrad.addColorStop(1, 'rgba(4, 5, 10, 0)');
    ctx.fillStyle = castGrad;
    ctx.beginPath();
    ctx.moveTo(cx - plinthW * 0.44, baseY + 4);
    ctx.lineTo(cx + plinthW * 0.44, baseY - 6);
    ctx.lineTo(cx + plinthW * 0.72 + 16, baseY + 14);
    ctx.lineTo(cx - plinthW * 0.14 + 16, baseY + 22);
    ctx.closePath();
    ctx.fill();

    // 2. 紧贴底座的深色 AO 接触影
    ctx.fillStyle = 'rgba(4, 5, 10, 0.62)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, baseY + 3, plinthW * 0.54, Math.max(9, boxH * 0.2), 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. 立体倒角石基座垫台（暗面立面 + 略亮顶面 + 左上受光切边）
    const left = cx - plinthW / 2;
    ctx.fillStyle = wallPal.mortar;
    ctx.fillRect(left - 1, baseY - plinthH + 1, plinthW + 2, plinthH + 3);
    // 前立面暗阶
    ctx.fillStyle = wallPal.wallFaceLo;
    ctx.fillRect(left, baseY - 4, plinthW, 7);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(left, baseY + 1, plinthW, 2);
    // 顶面台阶
    ctx.fillStyle = wallPal.wallFace;
    ctx.fillRect(left + 1, baseY - plinthH + 2, plinthW - 2, plinthH - 6);
    // 受光前缘与左上高光棱线
    ctx.fillStyle = 'rgba(228, 238, 255, 0.22)';
    ctx.fillRect(left + 2, baseY - plinthH + 2, plinthW - 4, 2);
    ctx.fillStyle = 'rgba(228, 238, 255, 0.12)';
    ctx.fillRect(left + 2, baseY - 4, plinthW * 0.55, 1.5);
    ctx.restore();
  }

  /** 为立体石柱叠加柔和贴地柱脚 AO 暗环，不向透明边缘溢出矩形色块 */
  private renderPillarVolumeOverlay(
    ctx: CanvasRenderingContext2D,
    cx: number,
    bottomY: number,
    drawW: number,
    _drawH: number
  ): void {
    ctx.save();
    ctx.translate(cx, bottomY - 2);
    ctx.scale(1, 0.28);
    drawCachedGlow(ctx, 0, 0, drawW * 0.56, '#04050c', 0.44);
    ctx.restore();
  }

  private renderHeroAimIndicator(ctx: CanvasRenderingContext2D, nowSec: number): void {
    const isHurt = this.player.hitFlashTimer > 0;
    const isRailCharging = this.railCharging && this.techSystem.railCharge > 0.02;
    const isActive = this.heroAimActive || this.isPlayerFiringNow;
    const chargePulse = isRailCharging ? Math.sin(nowSec * 16) * 2.2 : 0;
    const baseR = 25 + (isRailCharging ? 2.5 + chargePulse : isActive ? 1 : 0);

    let arcStroke = 'rgba(196, 182, 146, 0.24)';
    let arrowFill = 'rgba(208, 194, 156, 0.36)';
    let arrowStroke = 'rgba(18, 22, 28, 0.45)';
    if (isHurt) {
      arcStroke = 'rgba(255, 86, 114, 0.58)';
      arrowFill = 'rgba(255, 110, 134, 0.88)';
      arrowStroke = 'rgba(64, 14, 24, 0.8)';
    } else if (isRailCharging) {
      const ready = this.techSystem.railCharge >= 0.98;
      arcStroke = ready ? 'rgba(143, 250, 255, 0.82)' : 'rgba(92, 218, 255, 0.62)';
      arrowFill = ready ? '#c4fdff' : '#7cf6ff';
      arrowStroke = 'rgba(14, 42, 58, 0.85)';
    } else if (isActive) {
      arcStroke = 'rgba(232, 206, 142, 0.52)';
      arrowFill = 'rgba(246, 224, 166, 0.84)';
      arrowStroke = 'rgba(26, 24, 18, 0.72)';
    }

    ctx.save();
    ctx.translate(this.player.x, this.player.y + 4);
    ctx.rotate(this.player.aimAngle);

    // 轻淡方向引导弧
    ctx.strokeStyle = arcStroke;
    ctx.lineWidth = isRailCharging ? 2.2 : 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, baseR, -0.44, 0.44);
    ctx.stroke();

    // 细锐方向箭头（chevron）
    const tipX = baseR + (isRailCharging ? 8.5 : 6.5);
    const tailX = baseR + 0.5;
    const wingY = isRailCharging ? 5.2 : 4.2;
    ctx.beginPath();
    ctx.moveTo(tipX, 0);
    ctx.lineTo(tailX, -wingY);
    ctx.lineTo(tailX + 2.2, 0);
    ctx.lineTo(tailX, wingY);
    ctx.closePath();
    ctx.fillStyle = arrowFill;
    ctx.fill();
    ctx.strokeStyle = arrowStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  /** 职业差异化攻击特效 + 蓄能炮发射冲击（支持按朝向分前后纵深层级绘制） */
  private renderHeroAttackFx(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    heroId: HeroConfig['id'],
    muzzleAngle: number,
    muzzleFlash: number,
    attackAnim: number,
    swingSign: number,
    railReleaseFlash: number,
    scaleRatio: number
  ): void {
    const cosA = Math.cos(muzzleAngle);
    const sinA = Math.sin(muzzleAngle);
    const fx = drawX + cosA * 27 * scaleRatio;
    const fy = drawY + sinA * 20 * scaleRatio - 2 * scaleRatio;

    // 1. 蓄能炮发射瞬间：方向性冲击环 + 高亮十字星芒
    if (railReleaseFlash > 0.04) {
      const p = 1 - railReleaseFlash;
      ctx.save();
      ctx.translate(Math.round(fx), Math.round(fy));
      ctx.rotate(muzzleAngle);
      ctx.globalAlpha = railReleaseFlash * 0.9;
      ctx.strokeStyle = '#92f8ff';
      ctx.lineWidth = Math.max(1.5, 3.2 * railReleaseFlash);
      ctx.beginPath();
      ctx.ellipse(
        (2 + p * 8) * scaleRatio,
        0,
        (4 + p * 7) * scaleRatio,
        (11 + p * 15) * scaleRatio,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      const starLong = (18 + railReleaseFlash * 16) * scaleRatio;
      const starWide = (7 + railReleaseFlash * 8) * scaleRatio;
      ctx.fillStyle = '#e8feff';
      ctx.beginPath();
      ctx.moveTo(-starLong * 0.35, 0);
      ctx.lineTo(0, -2.6 * scaleRatio);
      ctx.lineTo(starLong, 0);
      ctx.lineTo(0, 2.6 * scaleRatio);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -starWide);
      ctx.lineTo(2.4 * scaleRatio, 0);
      ctx.lineTo(0, starWide);
      ctx.lineTo(-2.4 * scaleRatio, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 2. 职业差异化近身攻击动势表现
    if (attackAnim > 0.05) {
      const progress = 1 - attackAnim;
      if (heroId === 'knight') {
        // 骑士挥砍：精致锐利的近身残影剑弧闪光
        const sweepStart = muzzleAngle - swingSign * (0.95 - progress * 0.35);
        const sweepEnd = muzzleAngle + swingSign * (0.55 + progress * 0.55);
        const anticlockwise = swingSign < 0;
        const arcR = (26 + progress * 7) * scaleRatio;
        ctx.save();
        ctx.translate(
          Math.round(drawX + cosA * 5 * scaleRatio),
          Math.round(drawY + sinA * 4 * scaleRatio - 2 * scaleRatio)
        );
        ctx.lineCap = 'round';
        ctx.globalAlpha = attackAnim * 0.42;
        ctx.strokeStyle = '#7bf5ff';
        ctx.lineWidth = (7.5 * attackAnim + 1.5) * scaleRatio;
        ctx.beginPath();
        ctx.arc(0, 0, arcR, sweepStart, sweepEnd, anticlockwise);
        ctx.stroke();
        ctx.globalAlpha = attackAnim * 0.92;
        ctx.strokeStyle = '#f4feff';
        ctx.lineWidth = Math.max(1.5, 2.8 * attackAnim * scaleRatio);
        ctx.beginPath();
        ctx.arc(0, 0, arcR + 1.5 * scaleRatio, sweepStart, sweepEnd, anticlockwise);
        ctx.stroke();
        ctx.restore();
      } else if (heroId === 'ranger') {
        // 游侠拉弓连射：弓弦震颤气浪尾迹 + 锐利十字星芒
        ctx.save();
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(muzzleAngle);
        ctx.globalAlpha = attackAnim * 0.85;
        ctx.strokeStyle = '#9efcd8';
        ctx.lineWidth = Math.max(1.2, 2.2 * attackAnim);
        ctx.beginPath();
        ctx.arc(-4 * scaleRatio, 0, (8 + progress * 8) * scaleRatio, -0.78, 0.78);
        ctx.stroke();
        const arm = (7 + attackAnim * 9) * scaleRatio;
        ctx.fillStyle = '#eafff5';
        ctx.fillRect(-arm * 0.4, -1.2 * scaleRatio, arm * 1.4, 2.4 * scaleRatio);
        ctx.fillRect(-1.2 * scaleRatio, -arm * 0.65, 2.4 * scaleRatio, arm * 1.3);
        ctx.restore();
      } else if (heroId === 'mage') {
        // 法师奥术施法：朝 aimAngle 前方浮现短暂扩张淡出的小型星环法印脉冲
        const ringR = (7 + progress * 13) * scaleRatio;
        ctx.save();
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(muzzleAngle + progress * 0.9);
        ctx.globalAlpha = attackAnim * 0.86;
        ctx.strokeStyle = '#8fe6e8';
        ctx.lineWidth = Math.max(1.2, 2.2 * attackAnim);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#e8feff';
        ctx.lineWidth = 1.2;
        const rIn = ringR * 0.72;
        ctx.beginPath();
        ctx.moveTo(-rIn, 0);
        ctx.lineTo(rIn, 0);
        ctx.moveTo(0, -rIn);
        ctx.lineTo(0, rIn);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. 开火瞬间极简利落的枪口星光点缀
    if (muzzleFlash > 0) {
      ctx.save();
      ctx.translate(Math.round(fx), Math.round(fy));
      ctx.fillStyle = heroId === 'mage' ? '#8fe6e8' : '#ffe6a3';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, 5.5 * (muzzleFlash / 0.085) * scaleRatio), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
    }
  }

  private renderHeroEntity(
    ctx: CanvasRenderingContext2D,
    opts: {
      hero: HeroConfig;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: number;
      aimAngle: number;
      isAiming: boolean;
      recoil: number;
      swingSign: number;
      muzzleFlash: number;
      muzzleAngle: number;
      animTimer: number;
      hitFlash: boolean;
      scale: number;
      nowSec: number;
      showRing?: boolean;
      ringColor?: string;
      facingScale?: number;
      attackAnim?: number;
      railCharge?: number;
      railReleaseFlash?: number;
    }
  ): void {
    const scaleRatio = opts.scale / 2.45;
    const speed = Math.hypot(opts.vx, opts.vy);
    const isMoving = speed > 5;
    const heroFrame = ((Math.floor(opts.animTimer) % 2) + 2) % 2;

    const facingScale = opts.facingScale ?? 1;
    const atk = Math.max(0, Math.min(1, opts.attackAnim ?? 0));
    const railCharge = Math.max(0, Math.min(1, opts.railCharge ?? 0));
    const railRel = Math.max(0, Math.min(1, opts.railReleaseFlash ?? 0));

    const aimCos = Math.cos(opts.aimAngle);
    const aimSin = Math.sin(opts.aimAngle);
    const isUpAim = aimSin < -0.52;
    const isDownAim = aimSin > 0.52;

    // 顺向冲刺 vs 倒步撤射体态区分
    const strafeDot = isMoving ? (opts.vx * aimCos + opts.vy * aimSin) / speed : 0;
    const isForwardSprint = isMoving && strafeDot > 0.45;
    const isBackpedal = isMoving && strafeDot < -0.45;

    // 呼吸与跨步小跃动 + 前倾/后仰角度
    const breath = Math.sin(opts.nowSec * 3.4 + opts.x * 0.02);
    const stride = isMoving ? Math.sin(opts.animTimer * 2.1) : 0;
    const bobAmp = isBackpedal ? 2.85 : isForwardSprint ? 4.35 : 4.0;
    let heroBob = isMoving
      ? -Math.abs(Math.sin(opts.animTimer * 2.1)) * bobAmp * scaleRatio
      : breath * 1.3 * scaleRatio;

    const moveLean = isMoving ? Math.max(-0.12, Math.min(0.12, opts.vx / 1600)) : 0;
    const strafeLean = isForwardSprint
      ? aimCos * 0.068
      : isBackpedal
        ? -aimCos * 0.055
        : 0;
    let heroTilt = moveLean + strafeLean + (isMoving ? stride * (isBackpedal ? 0.032 : 0.048) : 0);

    const squashBase = isMoving ? Math.sin(opts.animTimer * 4.2) * (isBackpedal ? 0.04 : 0.055) : breath * 0.022;
    let heroSquashX = 1 + squashBase + opts.recoil * 0.06;
    let heroSquashY = 1 - squashBase - opts.recoil * 0.05;

    // 攻击动作相位（起势 -> 发力 -> 回弹）与职业差异化肢体动势
    let offsetX = opts.recoil > 0 ? -aimCos * opts.recoil * 2.6 * scaleRatio : 0;
    let offsetY = opts.recoil > 0 ? -aimSin * opts.recoil * 1.8 * scaleRatio : 0;

    if (atk > 0.01 && railRel <= 0.04) {
      const p = 1 - atk;
      const lungePulse = Math.sin(Math.min(1, p * 2.4) * Math.PI) * atk;
      const pop = Math.pow(atk, 1.45);
      if (opts.hero.id === 'knight') {
        // 骑士：前扑垫步 (+4~6px) + 腰肩交替扭转倾斜
        offsetX += aimCos * lungePulse * 5.6 * scaleRatio;
        offsetY += aimSin * lungePulse * 4.2 * scaleRatio;
        heroTilt += opts.swingSign * pop * 0.17;
        heroSquashX += pop * 0.07;
        heroSquashY -= pop * 0.05;
      } else if (opts.hero.id === 'ranger') {
        // 游侠：肩部快速后仰压缩 + 纵向弹回
        offsetX -= aimCos * pop * 3.2 * scaleRatio;
        offsetY -= aimSin * pop * 2.0 * scaleRatio;
        heroTilt -= opts.facing * pop * 0.1;
        heroSquashX -= pop * 0.09;
        heroSquashY += pop * 0.11;
      } else if (opts.hero.id === 'mage') {
        // 法师：施法瞬间微悬浮抬升 (-4px) + 法袍柔倾
        heroBob -= Math.sin(atk * Math.PI) * 4.2 * scaleRatio;
        heroTilt += aimCos * pop * 0.09;
        heroSquashX -= pop * 0.04;
        heroSquashY += pop * 0.07;
      }
    }

    // 蓄能炮专属蓄力压低重心、后撤蓄势与高频微抖颤
    if (railCharge > 0.04) {
      const brace = railCharge * 5.8 * scaleRatio;
      const tremorAmp = railCharge > 0.35 ? ((railCharge - 0.35) / 0.65) * 1.65 * scaleRatio : 0;
      const tremorX = Math.sin(opts.nowSec * 64) * tremorAmp;
      const tremorY = Math.cos(opts.nowSec * 79) * tremorAmp * 0.75;
      offsetX += -aimCos * brace + tremorX;
      offsetY += -aimSin * brace * 0.8 + railCharge * 2.8 * scaleRatio + tremorY;
      heroSquashX += railCharge * 0.09;
      heroSquashY -= railCharge * 0.085;
      heroTilt -= opts.facing * railCharge * 0.07;
    }

    // 蓄能炮释放瞬间剧烈后坐回弹
    if (railRel > 0.02) {
      const kick = Math.pow(railRel, 1.3) * 6.5 * scaleRatio;
      offsetX -= aimCos * kick;
      offsetY -= aimSin * kick * 0.8;
      heroSquashX += railRel * 0.12;
      heroSquashY -= railRel * 0.1;
      heroTilt -= opts.facing * railRel * 0.11;
    }

    // 上下纵深姿态微调（朝上微仰、朝下微俯前压）
    if (opts.isAiming || atk > 0.05 || railCharge > 0.04) {
      if (isUpAim) {
        heroTilt -= opts.facing * 0.05;
        offsetY -= 1.4 * scaleRatio;
      } else if (isDownAim) {
        heroTilt += opts.facing * 0.055;
        offsetY += 1.8 * scaleRatio;
      }
    }

    // 丝滑转身压扁缩放（平时严格 1.0 不糊像素）
    heroSquashX *= facingScale;

    const drawX = opts.x + offsetX;
    const drawY = opts.y + heroBob + offsetY;

    if (opts.showRing) {
      ctx.strokeStyle = opts.ringColor ?? 'rgba(123, 245, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(opts.x, opts.y + 21 * scaleRatio, 18 * scaleRatio, 8 * scaleRatio, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 随跳跃与朝向纵深缩放的地面阴影
    const shadowScale =
      (isMoving ? Math.max(0.78, 1 - Math.abs(heroBob) * 0.04) : 1) * (isUpAim && opts.isAiming ? 0.9 : 1);
    ctx.fillStyle = 'rgba(10, 8, 18, 0.55)';
    ctx.beginPath();
    ctx.ellipse(
      opts.x,
      opts.y + 20 * scaleRatio,
      15 * scaleRatio * shadowScale,
      6.5 * scaleRatio * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // 朝上/斜上攻击时，将开火火花/法印/近身剑弧画在角色图集身后层级以呈现前后纵深
    const fxBehindHero = isUpAim && isEntityAtlasId(opts.hero.id);
    if (fxBehindHero) {
      this.renderHeroAttackFx(
        ctx,
        drawX,
        drawY,
        opts.hero.id,
        opts.muzzleAngle,
        opts.muzzleFlash,
        atk,
        opts.swingSign,
        railRel,
        scaleRatio
      );
    }

    // 优先使用 52x52 真 4 帧古教团主角精灵图集（自带动态披风与专属剑/弓/提灯法杖）
    const heroFrameIdx: 0 | 1 | 2 | 3 =
      opts.recoil > 0.08 || opts.muzzleFlash > 0 || atk > 0.15 || railCharge > 0.18
        ? 3
        : isMoving
        ? (Math.floor(opts.animTimer * 1.45) % 2 === 0 ? 1 : 2)
        : 0;
    const heroAtlasDrawn =
      isEntityAtlasId(opts.hero.id) &&
      drawEntityAtlasFrame(
        ctx,
        opts.hero.id,
        heroFrameIdx,
        drawX,
        drawY,
        Math.round(76 * scaleRatio),
        opts.facing < 0,
        opts.hitFlash,
        heroTilt,
        heroSquashX,
        heroSquashY,
        0.64
      );

    if (heroAtlasDrawn) {
      if (!fxBehindHero) {
        this.renderHeroAttackFx(
          ctx,
          drawX,
          drawY,
          opts.hero.id,
          opts.muzzleAngle,
          opts.muzzleFlash,
          atk,
          opts.swingSign,
          railRel,
          scaleRatio
        );
      }
      return;
    }

    // 兜底：图集首帧未解码完成时沿用旧精灵、披风与武器
    this.renderFlowingCape(ctx, drawX, drawY, opts.facing, opts.vx, opts.vy, opts.hero.id, opts.nowSec, scaleRatio);
    drawPixelSprite(
      ctx,
      opts.hero.spriteFrames[heroFrame],
      drawX,
      drawY,
      opts.scale,
      opts.facing < 0,
      opts.hitFlash,
      heroTilt,
      heroSquashX,
      heroSquashY
    );
    this.renderHeldWeapon(
      ctx,
      opts.hero,
      drawX,
      drawY,
      opts.aimAngle,
      opts.facing,
      opts.isAiming,
      opts.recoil,
      opts.swingSign,
      opts.muzzleFlash,
      opts.muzzleAngle,
      opts.nowSec,
      scaleRatio
    );
  }

  // === 共用猫猫伙伴渲染器（动态摇摆虎斑白尖长尾 + 自然眨眼 + 跳跃） ===
  private renderCatTail(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    variant: CatVariant,
    moving: boolean,
    nowSec: number,
    animPhase: number,
    scaleRatio: number
  ): void {
    const backDir = -facing;
    const freq = moving ? 10 : 3.2;
    const amp = moving ? 6.2 : 3.6;
    const wave = Math.sin(nowSec * freq + animPhase * 0.4);
    const wave2 = Math.sin(nowSec * freq - 0.8 + animPhase * 0.4);

    const baseCol = variant === 'orange_tabby' ? '#ff9e2c' : '#9c8876';
    const stripeCol = variant === 'orange_tabby' ? '#d65715' : '#4a3d36';
    const tipCol = '#ffffff'; // 经典白尾尖

    const points = [
      { dx: backDir * 8, dy: 5, r: 3.1, c: baseCol },
      { dx: backDir * 12 + wave * amp * 0.35, dy: 1.5, r: 2.9, c: stripeCol },
      { dx: backDir * 15 + wave * amp * 0.68, dy: -3.5, r: 2.7, c: baseCol },
      { dx: backDir * 14 + wave2 * amp * 0.92, dy: -8.5, r: 2.5, c: stripeCol },
      { dx: backDir * 11.5 + wave2 * amp * 1.15, dy: -12.5, r: 2.7, c: tipCol }
    ];

    ctx.save();
    for (const pt of points) {
      const px = x + pt.dx * scaleRatio;
      const py = y + pt.dy * scaleRatio;
      const pr = pt.r * scaleRatio;
      ctx.fillStyle = '#110c1e';
      ctx.beginPath();
      ctx.arc(px, py, pr + 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pt of points) {
      const px = x + pt.dx * scaleRatio;
      const py = y + pt.dy * scaleRatio;
      const pr = pt.r * scaleRatio;
      ctx.fillStyle = pt.c;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderCatEntity(
    ctx: CanvasRenderingContext2D,
    opts: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: number;
      variant: CatVariant;
      animTimer: number;
      scale: number;
      nowSec: number;
      pouncing?: boolean;
      speechText?: string | null;
      blinkPhase?: number;
    }
  ): void {
    const scaleRatio = opts.scale / 2.15;
    const catMoving = Math.hypot(opts.vx, opts.vy) > 15;
    // 4 帧精灵状态机：0=待机 | 1/2=小跑交替 | 3=飞扑攻击
    const frameIndex: 0 | 1 | 2 | 3 = opts.pouncing
      ? 3
      : catMoving
      ? (Math.floor(opts.animTimer * 1.45) % 2 === 0 ? 1 : 2)
      : 0;
    const catBob = catMoving
      ? -Math.abs(Math.sin(opts.animTimer * 2.1)) * 2.6 * scaleRatio
      : Math.sin(opts.nowSec * 3.2 + (opts.blinkPhase ?? 0)) * 0.9 * scaleRatio;
    const catTilt = opts.pouncing
      ? opts.facing * 0.08
      : catMoving
      ? Math.max(-0.08, Math.min(0.08, opts.vx / 1800))
      : 0;
    const squashX = opts.pouncing ? 1.12 : 1 + (catMoving ? Math.sin(opts.animTimer * 4.2) * 0.035 : 0);
    const squashY = opts.pouncing ? 0.92 : 1 - (catMoving ? Math.sin(opts.animTimer * 4.2) * 0.035 : 0);
    const drawY = opts.y + catBob;

    const shadowScale = catMoving ? Math.max(0.82, 1 - Math.abs(catBob) * 0.04) : 1;
    // 觉醒「叛逆喵裔之眷」共鸣时脚底绽放金色神印光环
    if (this.phase === 'playing' && this.isCatResonanceActive()) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.62 + Math.sin(opts.nowSec * 6) * 0.2})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(opts.x, opts.y + 15 * scaleRatio, 20 * scaleRatio, 9 * scaleRatio, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(10, 8, 18, 0.42)';
    ctx.beginPath();
    ctx.ellipse(opts.x, opts.y + 15 * scaleRatio, 15 * scaleRatio * shadowScale, 5.5 * scaleRatio * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 优先使用 48x48 真 4 帧像素精灵图集（自带生动尾巴与清晰虎斑/M 纹）
    const atlasDrawn = drawCatAtlasFrame(
      ctx,
      opts.variant,
      frameIndex,
      opts.x,
      drawY,
      Math.round(52 * scaleRatio),
      opts.facing < 0,
      catTilt,
      squashX,
      squashY
    );

    if (!atlasDrawn) {
      // 图集首帧尚未解码完成时的兜底旧像素精灵
      const catFrame = ((Math.floor(opts.animTimer) % 2) + 2) % 2;
      const catSprite: SpriteId =
        opts.variant === 'orange_tabby'
          ? catFrame === 0
            ? 'cat_orange_0'
            : 'cat_orange_1'
          : catFrame === 0
          ? 'cat_tabby_0'
          : 'cat_tabby_1';
      this.renderCatTail(ctx, opts.x, drawY, opts.facing, opts.variant, catMoving, opts.nowSec, opts.animTimer, scaleRatio);
      drawPixelSprite(ctx, catSprite, opts.x, drawY, opts.scale, opts.facing < 0, false, catTilt, squashX, squashY);
    }

    if (opts.speechText) {
      ctx.save();
      ctx.font = '700 11px "Noto Sans SC", sans-serif';
      const tw = ctx.measureText(opts.speechText).width + 14;
      // 向猫背后微微偏移并抬高，避免遮挡主角头顶（暗黑哥特羊皮细金边配色）
      const bubbleCx = opts.x - opts.facing * 18;
      const bx = bubbleCx - tw / 2;
      const by = opts.y - 54 * scaleRatio;
      ctx.fillStyle = 'rgba(31, 24, 21, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 19, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 158, 92, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = '#f2e4c4';
      ctx.textAlign = 'center';
      ctx.fillText(opts.speechText, bubbleCx, by + 13.5);
      ctx.restore();
    }
  }

  // === 星烬营地大厅渲染 ===
  // === 星烬营地大厅渲染（已抽离至 src/game/render/campRenderer.ts）===
  private renderLobby(): void {
    renderCampLobby({
      ctx: this.ctx,
      viewW: this.viewW,
      viewH: this.viewH,
      worldScale: this.worldScale,
      camOffsetY: this.camOffsetY,
      camX: this.camX,
      camY: this.camY,
      groundPatterns: this.groundPatterns,
      metaSave: this.metaSave,
      selectedHeroId: this.selectedHeroId,
      selectedCatVariant: this.selectedCatVariant,
      player: this.player,
      cat: this.cat,
      lobbyDummies: this.lobbyDummies,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      currentLobbyPrompt: this.currentLobbyPrompt,
      lobbyModalOpen: this.lobbyModalOpen,
      settingsPreviewActive: this.settingsPreviewActive,
      mouseInside: this.mouseInside,
      mouseFiring: this.mouseFiring,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      isTouchMode: this.isTouchMode,
      moveStick: this.moveStick,
      aimStick: this.aimStick,
      heroAimActive: this.heroAimActive,
      heroMuzzleAngle: this.heroMuzzleAngle,
      heroMuzzleFlash: this.heroMuzzleFlash,
      heroRecoil: this.heroRecoil,
      heroSwingSign: this.heroSwingSign,
      skipVignette: this.webglStage.isReady(),
      hasSavedRun: () => this.hasSavedRun(),
      getHeroConfig: () => this.getHeroConfig(),
      getStickAnchors: () => this.getStickAnchors(),
      shouldShowSticks: () => this.shouldShowSticks(),
      renderDetailedWalls: (ctx, roomW, roomH, wallPal, nowSec, skip) =>
        this.renderDetailedWalls(ctx, roomW, roomH, wallPal as ThemeWallPalette, nowSec, skip),
      renderPixelFlame: (ctx, x, y, scale, nowSec, seed, variant) =>
        this.renderPixelFlame(ctx, x, y, scale, nowSec, seed, variant),
      renderHeroEntity: (ctx, opts) =>
        this.renderHeroEntity(ctx, {
          ...opts,
          // 仅玩家操控的本体继承攻击/转身/蓄力动画，圆木墩上的两位未选中英雄保持静止
          facingScale: opts.isPlayer ? this.heroFacingScale : 1,
          attackAnim: opts.isPlayer ? this.heroAttackAnim : 0,
          railCharge: opts.isPlayer && (this.player.upgrades.rail_capacitor ?? 0) > 0 && this.railCharging ? this.techSystem.railCharge : 0,
          railReleaseFlash: opts.isPlayer ? this.heroRailReleaseFlash : 0
        }),
      renderCatEntity: (ctx, opts) => this.renderCatEntity(ctx, opts),
      renderVirtualStick: (ctx, stick, dx, dy, label, knob, fill) =>
        this.renderVirtualStick(ctx, stick, dx, dy, label, knob, fill)
    });

    // PixiJS WebGL 营地实时暖炉光照与星门辉光
    if (this.webglStage.isReady()) {
      const nowSec = performance.now() / 1000;
      const flicker = 1 + Math.sin(nowSec * 7.2) * 0.045 + Math.sin(nowSec * 14.3) * 0.025;
      const lights: WebGLLight[] = [];
      const emitters: GpuEmitterPoint[] = [];
      const camX = Math.round(this.camX);
      const camY = Math.round(this.camY);
      const scale = this.worldScale;

      // 从单一事实源 CAMP_LIGHTS 发射十字星庭动态光源与火星发射器
      for (const l of CAMP_LIGHTS) {
        if (lights.length >= 15) break;
        const isWarmFlame = l.r > 0.8 && l.b < 0.45;
        this.pushWorldLight(
          lights,
          l.x,
          l.y,
          l.radius * (isWarmFlame ? flicker : 1),
          l.r,
          l.g,
          l.b,
          l.intensity,
          camX,
          camY,
          scale,
          l.squashY ?? 0.88
        );
        if (l.emitterColor !== undefined && l.emitterRadius !== undefined) {
          emitters.push({
            x: l.x,
            y: l.y - 6,
            color: l.emitterColor,
            radius: l.emitterRadius,
            intensity: l.emitterIntensity ?? 0.85,
            sparks: true,
            seed: l.seed ?? 1.0
          });
        }
      }
      // 主角随身提灯微光
      this.pushWorldLight(lights, this.player.x, this.player.y + 4, 225 * flicker, 1.0, 0.74, 0.38, 1.02, camX, camY, scale, 0.88);
      // 营地试刀弹幕微光（总光源严格 <= 16）
      for (let i = 0; i < this.projectiles.length && lights.length < 16; i++) {
        const p = this.projectiles[i];
        this.pushWorldLight(lights, p.x, p.y, 92, 1.0, 0.74, 0.38, 0.70, camX, camY, scale, 1.0);
      }

      this.webglStage.renderFrame(lights, this.getWebGLMoodProfile('lobby', false), 0, nowSec, {
        particles: this.particles,
        camera: {
          camX,
          camY,
          camOffsetY: this.camOffsetY,
          scale,
          viewW: this.viewW,
          viewH: this.viewH
        },
        theme: 'lobby',
        isCatDen: false,
        emitters,
        reduceFlash: this.settings.reduceFlash
      });
    }
  }

  private pushWorldLight(
    lights: WebGLLight[],
    wx: number,
    wy: number,
    worldRadius: number,
    r: number,
    g: number,
    b: number,
    intensity: number,
    camX: number,
    camY: number,
    scale: number,
    squashY = 0.88
  ): void {
    if (lights.length >= 16 || this.viewW <= 0 || this.viewH <= 0) return;
    const sx = this.viewW * 0.5 + (wx - camX) * scale;
    const sy = this.viewH * 0.5 + this.camOffsetY + (wy - camY) * scale;
    const u = sx / this.viewW;
    const v = sy / this.viewH;
    const uvRadius = (worldRadius * scale) / this.viewH;
    if (u < -uvRadius || u > 1 + uvRadius || v < -uvRadius || v > 1 + uvRadius) return;
    lights.push({ u, v, radius: uvRadius, intensity, r, g, b, squashY });
  }

  private getWebGLMoodProfile(theme: string, isCatDen: boolean): WebGLMoodProfile {
    if (isCatDen) {
      return { ambientR: 0.84, ambientG: 0.78, ambientB: 0.86, vignette: 0.14, bloomStrength: 0.50, bloomThreshold: 0.78 };
    }
    switch (theme) {
      case 'lobby':
        return { ambientR: 0.58, ambientG: 0.52, ambientB: 0.52, vignette: 0.24, bloomStrength: 0.76, bloomThreshold: 0.72 };
      case 'ossuary':
        return { ambientR: 0.50, ambientG: 0.64, ambientB: 0.82, vignette: 0.22, bloomStrength: 0.76, bloomThreshold: 0.72 };
      case 'abyss':
        return { ambientR: 0.60, ambientG: 0.46, ambientB: 0.58, vignette: 0.24, bloomStrength: 0.80, bloomThreshold: 0.70 };
      case 'rift':
        return { ambientR: 0.52, ambientG: 0.52, ambientB: 0.78, vignette: 0.22, bloomStrength: 0.82, bloomThreshold: 0.70 };
      case 'tide':
        return { ambientR: 0.44, ambientG: 0.64, ambientB: 0.74, vignette: 0.22, bloomStrength: 0.80, bloomThreshold: 0.70 };
      case 'cocoon':
        return { ambientR: 0.62, ambientG: 0.52, ambientB: 0.40, vignette: 0.23, bloomStrength: 0.82, bloomThreshold: 0.70 };
      case 'observatory':
        return { ambientR: 0.48, ambientG: 0.58, ambientB: 0.78, vignette: 0.21, bloomStrength: 0.84, bloomThreshold: 0.70 };
      case 'belfry':
        return { ambientR: 0.54, ambientG: 0.50, ambientB: 0.68, vignette: 0.25, bloomStrength: 0.78, bloomThreshold: 0.72 };
      case 'dreamcore':
        return { ambientR: 0.62, ambientG: 0.40, ambientB: 0.68, vignette: 0.26, bloomStrength: 0.90, bloomThreshold: 0.68 };
      case 'crypt':
      default:
        return { ambientR: 0.53, ambientG: 0.63, ambientB: 0.80, vignette: 0.22, bloomStrength: 0.72, bloomThreshold: 0.72 };
    }
  }
}
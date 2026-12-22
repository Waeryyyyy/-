import {
  drawPixelSprite,
  getGroundTileCanvas,
  THEME_WALL_PALETTES,
  type ThemeWallPalette
} from '../assets/pixelSprites';
import { SoundEngine } from '../audio/soundEngine';
import {
  ENCOUNTER_RECIPES,
  ENDLESS_MODIFIERS,
  ENEMY_CONFIGS,
  getStageEncounterConfig,
  type PlacementKind,
  type StageModifier
} from '../config/enemies';
import { HERO_CONFIGS, SYNERGY_CONFIGS, UPGRADE_ITEM_CONFIGS, UPGRADE_ITEM_IDS } from '../config/weapons';
import { getStageEpitaph, LORE_PAGES } from '../config/lore';
import { generateStage, roomKey } from '../dungeon/dungeonGenerator';
import {
  clearAllSaves,
  clearRunData,
  getDefaultSettings,
  getTalentUpgradeCost,
  loadMetaSave,
  loadRunData,
  loadSettings,
  META_TALENT_CONFIGS,
  saveMetaData,
  saveRunData,
  saveSettings
} from '../storage/saveManager';
import type {
  BossEchoId,
  CatCompanionState,
  CatVariant,
  GameSettings,
  Direction,
  EnemyId,
  EnemyInstance,
  EnemyProjectile,
  FloatingText,
  GamePhase,
  HeroConfig,
  HudSnapshot,
  LightningBoltEffect,
  LobbyInteractPrompt,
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
  SpriteId,
  StageData,
  TelegraphHazard,
  UpgradeItemId,
  UpgradeOption
} from '../types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLevelUpChoices: (choices: UpgradeOption[]) => void;
  onRoomEvent: (modal: RoomEventModalData) => void;
  onOpenLobbyModal: (kind: 'heroes' | 'altar' | 'archive') => void;
  onPhaseChange: (phase: GamePhase) => void;
  onChestOpened: (message: string) => void;
}

interface LobbyDummy {
  x: number;
  y: number;
  flash: number;
  wobble: number;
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
  private lobbyDummies: LobbyDummy[] = [
    { x: 285, y: 75, flash: 0, wobble: 0 },
    { x: 285, y: 185, flash: 0, wobble: 0 }
  ];
  // 角色灵动动画瞬态（持械瞄准、射击后坐力、交替挥砍方向与火花）
  private heroRecoil = 0;
  private heroSwingSign = 1;
  private heroMuzzleFlash = 0;
  private heroMuzzleAngle = 0;
  private heroAimActive = false;
  private mouseAimActive = false;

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
  private activeEventType: 'altar' | 'cat_den' | 'shop' | null = null;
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
  private catBellUsedThisRoom = false;
  private catResonanceNotified = false;
  private lightnings: LightningBoltEffect[] = [];
  private novas: NovaEffect[] = [];
  private pickups: PickupInstance[] = [];
  private particles: ParticleInstance[] = [];
  private floatingTexts: FloatingText[] = [];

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
  // 英雄主动技能：骑士举盾 / 游侠翻滚
  private heroGuardTimer = 0;
  private heroSkillCd = 0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirY = 0;
  // 猫扑技能冷却
  private catSkillCd = 0;
  // 月印护符（每间房首次受伤减半）与回响钟铛（清房后攻速提升）
  private moonSealUsed = false;
  private echoBellTimer = 0;
  // 无尽模式当前层生效的挑战规则
  private stageModifier: StageModifier | null = null;
  // 通关结算被推迟：先把清房后待选的升级发完
  private victoryAfterLevelUps = false;

  /** [PLACEHOLDER · 待试玩] 猫扑技能冷却（秒），假设：每间房可用 1 次左右 */
  private static readonly CAT_SKILL_COOLDOWN = 6;
  /** 执灯侍僧光环半径与减伤（25% 减伤避免低 DPS 房拖成僵局） */
  private static readonly ACOLYTE_AURA_RADIUS = 150;
  private static readonly ACOLYTE_WARD_MULT = 0.75;

  private groundPatterns = new Map<string, CanvasPattern>();

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法初始化 2D Canvas 上下文');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;

    this.sound.setMuted(this.settings.muted);
    this.sound.setVolume(this.settings.volume);
    this.handleResize();
    this.bindInputs();
    this.initNewRun(HERO_CONFIGS[0], this.selectedCatVariant);
    this.enterLobby();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.settings = { ...this.settings, ...patch, version: 1 };
    saveSettings(this.settings);
    this.sound.setMuted(this.settings.muted);
    this.sound.setVolume(this.settings.volume);
    this.updateWorldScale();
    return this.getSettings();
  }

  public resetSettings(): GameSettings {
    this.settings = getDefaultSettings();
    saveSettings(this.settings);
    this.sound.setMuted(this.settings.muted);
    this.sound.setVolume(this.settings.volume);
    this.updateWorldScale();
    return this.getSettings();
  }

  public reloadSettingsAndMeta(): void {
    this.settings = loadSettings();
    this.metaSave = loadMetaSave();
    this.sound.setMuted(this.settings.muted);
    this.sound.setVolume(this.settings.volume);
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

      if (this.phase === 'lobby' && !this.lobbyModalOpen) {
        this.updateLobby(dt);
      } else if (this.phase === 'playing') {
        this.update(dt);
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

  private unlockLorePage(pageId: string): void {
    if (!this.metaSave.discoveredPages) this.metaSave.discoveredPages = [];
    if (this.metaSave.discoveredPages.includes(pageId)) return;
    this.metaSave.discoveredPages.push(pageId);
    saveMetaData(this.metaSave);
    const page = LORE_PAGES.find((p) => p.id === pageId);
    if (page && this.phase === 'playing') {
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

  /** 带解锁条件的道具在解锁前不会进入三选一、宝箱与祭坛池 */
  private isItemUnlocked(id: UpgradeItemId): boolean {
    const need = UPGRADE_ITEM_CONFIGS[id].unlockId;
    return !need || this.hasUnlock(need);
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

  /** 每次道具等级变化后调用：首次激活某条协同时播报，失去时同步移除 */
  private checkSynergies(): void {
    const active = this.getActiveSynergies();
    for (const id of active) {
      if (this.activeSynergyIds.includes(id)) continue;
      this.activeSynergyIds.push(id);
      const cfg = SYNERGY_CONFIGS.find((s) => s.id === id);
      if (!cfg) continue;
      this.sound.playLevelUp();
      this.spawnParticles(this.player.x, this.player.y, '#ffe066', 20, 170);
      this.spawnFloatingText(this.player.x, this.player.y - 46, `✨ 协同觉醒：${cfg.name}`, '#ffe066', 1.25);
      this.callbacks.onChestOpened(`✨ 道具协同觉醒【${cfg.name}】：${cfg.desc}`);
    }
    this.activeSynergyIds = this.activeSynergyIds.filter((id) => active.includes(id));
  }

  /** 执灯侍僧光环：附近有存活的侍僧时，魔物受到的伤害降低 */
  private isEnemyWarded(enemy: EnemyInstance): boolean {
    for (const e of this.enemies) {
      if (e.configId !== 'acolyte' || e.hp <= 0) continue;
      if (Math.hypot(e.x - enemy.x, e.y - enemy.y) <= GameEngine.ACOLYTE_AURA_RADIUS) return true;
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
      return failed ? '🎯 限时清理：❌ 已超时' : `🎯 限时清理 ${left}s → 金币与经验`;
    }
    const candleHp = this.roomCandle ? Math.ceil(this.roomCandle.hp) : 0;
    return failed ? '🎯 守护圣烛：❌ 已熄灭' : `🎯 守护圣烛 ${candleHp}/110 → 宝箱与金币`;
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

  /** 英雄专属主动技能：Shift / 鼠标右键 / HUD 技能按钮触发 */
  public triggerHeroSkill(): void {
    if (this.phase !== 'playing' || this.heroSkillCd > 0) return;
    const hero = this.getHeroConfig();
    this.heroSkillCd = hero.skillCooldown;
    this.player.skillCooldown = hero.skillCooldown;
    this.vibrate(18);

    if (hero.id === 'knight') {
      this.heroGuardTimer = 1.2;
      this.sound.playHit();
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
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.35);
      this.spawnParticles(this.player.x, this.player.y, '#44f5ad', 12, 150);
      this.spawnFloatingText(this.player.x, this.player.y - 34, '疾影翻滚!', '#44f5ad', 1.15);
      return;
    }

    // 秘法贤者：星泪新星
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
      timer: 0.38,
      maxTimer: 0.38,
      color: '#dc8cff'
    });
    this.sound.playNova();
    this.addShake(0.16, 5);
    this.spawnFloatingText(this.player.x, this.player.y - 34, '星泪新星!', '#dc8cff', 1.2);
  }

  /** 猫扑技能：Space / HUD 技能按钮触发，小猫扑向瞄准方向并震开怪群 */
  public triggerCatPounce(): void {
    if (this.phase !== 'playing' || this.catSkillCd > 0) return;
    this.catSkillCd = GameEngine.CAT_SKILL_COOLDOWN;
    this.player.catSkillCooldown = this.catSkillCd;
    this.vibrate(16);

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
        this.damageEnemy(e, damage, tx, ty, 320);
        // 非 Boss 被震得短暂僵直
        if (e.hp > 0 && !e.isBoss) {
          e.aiState = 'recover';
          e.aiTimer = Math.max(e.aiTimer ?? 0, 0.8);
        }
      }
    }
    this.enemyProjectiles = this.enemyProjectiles.filter((ep) => Math.hypot(ep.x - tx, ep.y - ty) > blastR);
    this.novas.push({ x: fromX, y: fromY, maxRadius: 30, timer: 0.2, maxTimer: 0.2, color: '#ffe066' });
    this.novas.push({ x: tx, y: ty, maxRadius: blastR, timer: 0.34, maxTimer: 0.34, color: '#ffe066' });
    this.spawnParticles(tx, ty, '#ffe066', 16, 180);
    this.sound.playNova();
    this.addShake(0.14, 4);
    this.spawnFloatingText(tx, ty - 30, '猫爪扑击!', '#ffe066', 1.2);
    this.sayCat('喵呜!! 看我的猫爪!');
    this.emitHud();
  }

  private applyItemUpgradeEffects(itemId: import('../types').UpgradeItemId): void {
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
      this.player.maxHp = Math.max(25, Math.round(this.player.maxHp * 0.72));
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

    this.checkSynergies();
  }

  private initLobbyAvatar(hero: HeroConfig, catVariant: CatVariant): void {
    const bonusHp = (this.metaSave.talents.meta_hp ?? 0) * 15;
    this.player = {
      heroId: hero.id,
      x: 0,
      y: 45,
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
      x: -36,
      y: 62,
      vx: 0,
      vy: 0,
      facing: 1,
      animTimer: 0,
      pounceTimer: 0,
      speechText: '喵~欢迎回营地!',
      speechTimer: 2.5
    };

    this.camX = 0;
    this.camY = 0;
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
    else if (spotId === 'portal_new') this.startNewGame(this.selectedHeroId, this.selectedCatVariant);
    else if (spotId === 'portal_resume') this.resumeSavedRun();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('orientationchange', this.onResize);
    window.visualViewport?.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  public startNewGame(heroId: string = this.selectedHeroId, catVariant: CatVariant = this.selectedCatVariant): void {
    this.sound.unlock();
    clearRunData();
    this.lobbyModalOpen = false;
    this.selectedHeroId = heroId;
    this.selectedCatVariant = catVariant;
    const hero = HERO_CONFIGS.find((h) => h.id === heroId) ?? HERO_CONFIGS[0];
    this.initNewRun(hero, catVariant);
    this.setPhase('playing');
    this.saveCurrentRun();
    this.emitHud();
  }

  public hasSavedRun(): RunSaveData | null {
    return loadRunData();
  }

  public resumeSavedRun(): boolean {
    const saved = loadRunData();
    if (!saved) return false;
    this.sound.unlock();

    this.selectedCatVariant = saved.catVariant;
    this.elapsedSeconds = saved.elapsedSeconds;
    this.endlessMode = saved.endlessMode;
    this.stage = saved.stage;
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

    this.player = {
      ...saved.player,
      hurtRageTimer: 0,
      gold: Number.isFinite(saved.player.gold) ? Math.max(0, Math.floor(saved.player.gold!)) : 0,
      keys: Number.isFinite(saved.player.keys) ? Math.max(0, Math.floor(saved.player.keys!)) : 1,
      pendingLevelUps: Number.isFinite(saved.player.pendingLevelUps) ? Math.max(0, Math.floor(saved.player.pendingLevelUps!)) : 0,
      skillCooldown: 0,
      catSkillCooldown: 0,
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
    this.lightnings = [];
    this.novas = [];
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
      animOffset: Math.random() * 10,
      isBoss: e.isBoss,
      isElite: e.isElite
    }));

    this.pickups = saved.pickups.map((p) => ({
      uid: this.uidCounter++,
      kind: p.kind,
      x: p.x,
      y: p.y,
      value: p.value,
      magnetized: false,
      bobOffset: Math.random() * Math.PI * 2
    }));

    this.camX = this.player.x;
    this.camY = this.player.y;
    // 恢复本局机制状态
    this.activeSynergyIds = [];
    this.checkSynergies();
    this.heroGuardTimer = 0;
    this.heroSkillCd = 0;
    this.dashTimer = 0;
    this.catSkillCd = 0;
    this.roomDamaged = false;
    this.roomTimer = 0;
    this.moonSealUsed = false;
    this.echoBellTimer = 0;
    this.victoryAfterLevelUps = false;
    this.stageModifier = null;
    if (this.endlessMode) this.rollStageModifier();
    this.roomCandle = null;
    const resumedRoom = this.getCurrentRoom();
    if (!resumedRoom.cleared && resumedRoom.objective?.kind === 'guard') {
      this.roomCandle = { x: 0, y: 0, hp: 80, maxHp: 80, flash: 0 };
    }
    this.setPhase('playing');
    this.sayCat('喵~继续探险!');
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
    this.stageModifier = ENDLESS_MODIFIERS[Math.floor(Math.random() * ENDLESS_MODIFIERS.length)] ?? null;
  }

  public saveCurrentRun(): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused' && this.phase !== 'levelup') {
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

    const payload: RunSaveData = {
      version: 1,
      savedAt: Date.now(),
      heroId: this.player.heroId,
      catVariant: this.cat.variant,
      elapsedSeconds: this.elapsedSeconds,
      endlessMode: this.endlessMode,
      bossEchoes: [...this.bossEchoes],
      stage: this.stage,
      player: { ...this.player },
      cat: { ...this.cat },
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
        isElite: e.isElite
      })),
      pickups: curRoom.savedPickups
    };
    return saveRunData(payload);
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
    this.triggerAlert('✨ 传送门已开启！走入中央前往第 4 层');
    this.saveCurrentRun();
    this.emitHud();
  }

  public returnToMenu(): void {
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.saveCurrentRun();
    }
    this.enterLobby();
  }

  public applyUpgradeChoice(option: UpgradeOption): void {
    if (option.kind === 'item' && option.itemId) {
      const cur = this.player.upgrades[option.itemId];
      const max = UPGRADE_ITEM_CONFIGS[option.itemId].maxLevel;
      if (cur < max) {
        this.player.upgrades[option.itemId] = cur + 1;
        this.applyItemUpgradeEffects(option.itemId);
      }
    } else if (option.kind === 'heal') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.4));
      this.spawnFloatingText(this.player.x, this.player.y - 26, '+回复生命', '#06d6a0', 1.2);
    }

    this.setPhase('playing');

    // 还有攒着的升级就继续发；全部发完后若在等待通关结算，则进入结算
    if ((this.player.pendingLevelUps ?? 0) > 0 && this.victoryAfterLevelUps) {
      this.tryOpenPendingLevelUps();
      if (this.phase === 'levelup') {
        this.saveCurrentRun();
        this.emitHud();
        return;
      }
    }
    if (this.victoryAfterLevelUps) {
      this.finishVictory();
      return;
    }
    this.tryOpenPendingLevelUps();
    this.saveCurrentRun();
    this.emitHud();
  }

  private commitRunRewards(isVictory: boolean): number {
    if (this.runEndedCommitted) return 0;
    this.runEndedCommitted = true;

    // 魂晶仅按积极战斗与推层结算发放，移除存活时间项以防安全房挂机刷取
    const earnedShards = Math.max(
      3,
      Math.floor(this.player.kills / 3) +
        (this.stage.stageNumber - 1) * 14 +
        (isVictory ? 45 : 0)
    );
    this.metaSave.shards += earnedShards;
    this.metaSave.totalKills += this.player.kills;
    this.metaSave.bestTimeSeconds = Math.max(this.metaSave.bestTimeSeconds, this.elapsedSeconds);
    this.metaSave.bestLevel = Math.max(this.metaSave.bestLevel, this.player.level);
    this.metaSave.bestStage = Math.max(this.metaSave.bestStage, this.stage.stageNumber);
    this.metaSave.runsPlayed += 1;
    if (isVictory) {
      this.metaSave.victories += 1;
    }
    saveMetaData(this.metaSave);
    clearRunData();
    return earnedShards;
  }

  private initNewRun(hero: HeroConfig, catVariant: CatVariant): void {
    this.elapsedSeconds = 0;
    this.endlessMode = false;
    this.runEndedCommitted = false;
    this.autoSaveTimer = 0;
    this.bossAlertTimer = 0;
    this.bossAlertText = null;
    this.mouseFiring = false;
    this.portalArmTimer = 0;
    this.roomTransitionGrace = 0;

    this.stage = generateStage(1);
    this.enemies = [];
    this.projectiles = [];
    this.lightnings = [];
    this.novas = [];
    this.pickups = [];
    this.particles = [];
    this.floatingTexts = [];

    const bonusHp = (this.metaSave.talents.meta_hp ?? 0) * 15;
    const bonusCatMagnet = (this.metaSave.talents.meta_cat ?? 0) * 15;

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
      xpToNext: 20,
      level: 1,
      baseMoveSpeed: hero.moveSpeed,
      basePickupRadius: 68 + hero.pickupRadiusBonus + bonusCatMagnet,
      invulnTimer: 0,
      hitFlashTimer: 0,
      animTimer: 0,
      fireCooldown: 0,
      catFireCooldown: 0,
      hurtRageTimer: 0,
      upgrades: this.createEmptyUpgrades(),
      kills: 0,
      totalDamageDealt: 0,
      gold: 0,
      keys: 1,
      pendingLevelUps: 0,
      skillCooldown: 0,
      catSkillCooldown: 0
    };
    this.enemyProjectiles = [];
    this.hazards = [];
    this.orbitBlades = { angle: 0, cooldowns: [] };
    this.playerInPoison = false;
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
    this.heroSkillCd = 0;
    this.dashTimer = 0;
    this.catSkillCd = 0;
    this.moonSealUsed = false;
    this.echoBellTimer = 0;
    this.stageModifier = null;
    this.victoryAfterLevelUps = false;
    this.unlockLorePage('page_1');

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
    this.triggerAlert(`🏰 ${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}`);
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
    }
    this.updateWorldScale();
    this.callbacks.onPhaseChange(phase);
    this.emitHud();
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
      // 手机横屏按横向铺满视野为基线，叠加玩家自定义缩放倍率
      const fillWidthScale = this.viewW / sceneW;
      const base = Math.max(0.68, Math.min(1.05, fillWidthScale));
      this.worldScale = Math.max(0.38, Math.min(1.4, base * zoom));
      this.camOffsetY = 0;
      return;
    }

    const topPad = isNarrowPortrait ? 92 : 68;
    const bottomPad = isNarrowPortrait ? 128 : 14;
    const sidePad = isNarrowPortrait ? 12 : 24;

    const availW = Math.max(200, this.viewW - sidePad * 2);
    const availH = Math.max(180, this.viewH - topPad - bottomPad);
    const fitScale = Math.min(availW / sceneW, availH / sceneH);

    const base = isNarrowPortrait
      ? Math.max(0.32, Math.min(1.05, fitScale))
      : Math.max(0.72, Math.min(1.12, fitScale));
    this.worldScale = Math.max(0.3, Math.min(1.45, base * zoom));
    this.camOffsetY = Math.round((topPad - bottomPad) * 0.5);
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vv = window.visualViewport;
    this.viewW = Math.round(vv?.width || window.innerWidth);
    this.viewH = Math.round(vv?.height || window.innerHeight);
    this.updateWorldScale();

    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  private normalizeKey(e: KeyboardEvent): string {
    const codeMap: Record<string, string> = {
      KeyW: 'w',
      KeyA: 'a',
      KeyS: 's',
      KeyD: 'd',
      KeyE: 'e',
      KeyP: 'p',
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
      // 猫扑技能
      e.preventDefault();
      this.triggerCatPounce();
    } else if (key === 'shift' && this.phase === 'playing') {
      // 英雄专属主动技能
      e.preventDefault();
      this.triggerHeroSkill();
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
    const bonus =
      metaBonus +
      (u.might ?? 0) * 0.14 +
      (u.glass_cannon ?? 0) * 0.5 +
      (u.heavy_caliber ?? 0) * 0.42;
    const penalty =
      (u.multishot ?? 0) * 0.14 +
      (u.homing ?? 0) * 0.07 +
      (u.piercing ?? 0) * 0.07 +
      (u.ricochet ?? 0) * 0.06 +
      (u.orbit_shield ?? 0) * 0.08 +
      (u.cat_overdrive ?? 0) * 0.2;
    return Math.max(0.35, 1 + bonus - penalty);
  }

  private getFireInterval(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    let mult = Math.pow(0.91, u.tears_up ?? 0);
    mult *= Math.pow(0.75, u.blood_pact ?? 0);
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      mult *= 0.68;
    }
    mult *= Math.pow(1.08, u.multishot ?? 0);
    mult *= Math.pow(1.05, u.chain_bolt ?? 0);
    mult *= Math.pow(1.32, u.heavy_caliber ?? 0);
    if (this.isCatResonanceActive()) {
      mult *= 0.8;
    }
    // 回响钟铛：清房后的短时间内射击更密集
    if (this.echoBellTimer > 0) {
      mult *= 0.75;
    }
    return Math.max(0.11, hero.fireInterval * mult);
  }

  private getShotSpeed(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const mult =
      1 +
      (u.tears_up ?? 0) * 0.06 -
      (u.homing ?? 0) * 0.1 -
      (u.boomerang ?? 0) * 0.15 -
      (u.heavy_caliber ?? 0) * 0.2;
    return hero.shotSpeed * Math.max(0.45, mult);
  }

  private getShotRange(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const mult =
      1 +
      (u.range_crit ?? 0) * 0.16 +
      (u.ricochet ?? 0) * 0.08 -
      (u.ember_burst ?? 0) * 0.12 -
      (u.boomerang ?? 0) * 0.1;
    return hero.shotRange * Math.max(0.5, mult);
  }

  private getCritChance(): number {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    return Math.min(0.85, hero.critChance + (u.range_crit ?? 0) * 0.06 + (u.glass_cannon ?? 0) * 0.1 + (u.cat_eye ?? 0) * 0.14);
  }

  private getMoveSpeed(): number {
    const u = this.player.upgrades;
    const metaSpeed = 1 + (this.metaSave.talents.meta_speed ?? 0) * 0.05;
    const mult =
      1 +
      (u.swiftness ?? 0) * 0.09 +
      (u.blood_pact ?? 0) * 0.1 -
      (u.heavy_caliber ?? 0) * 0.09 -
      (u.vitality ?? 0) * 0.03 -
      (u.cat_collar ?? 0) * 0.04;
    const poisonSlow = this.playerInPoison ? 0.72 : 1;
    // 守誓举盾期间移动减半
    const guardSlow = this.heroGuardTimer > 0 ? 0.5 : 1;
    const val = this.player.baseMoveSpeed * metaSpeed * Math.max(0.55, mult) * poisonSlow * guardSlow;
    return Number.isFinite(val) ? val : 195;
  }

  private getPickupRadius(): number {
    return this.player.basePickupRadius * (1 + (this.player.upgrades.magnet ?? 0) * 0.35);
  }

  // === 营地大厅逻辑（自由走动、试射木桩、交互设施）===
  private updateLobby(dt: number): void {
    if (this.lobbyPortalCooldown > 0) {
      this.lobbyPortalCooldown = Math.max(0, this.lobbyPortalCooldown - dt);
    }
    if (this.heroRecoil > 0) this.heroRecoil = Math.max(0, this.heroRecoil - dt * 5.8);
    if (this.heroMuzzleFlash > 0) this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt);

    this.updatePlayer(dt);
    this.updateManualShooting(dt);
    this.updateCatCompanion(dt);
    this.updateLobbyProjectiles(dt);
    this.updateEffects(dt);

    for (const d of this.lobbyDummies) {
      if (d.flash > 0) d.flash = Math.max(0, d.flash - dt);
      if (d.wobble > 0) d.wobble = Math.max(0, d.wobble - dt);
    }

    // 摄像机居中锁定或跟随营地边界
    const lobbyW = 920;
    const lobbyH = 600;
    const halfWorldW = this.viewW / (2 * this.worldScale);
    const halfWorldH = this.viewH / (2 * this.worldScale);
    const boundW = lobbyW / 2 + WALL_THICKNESS + 24;
    const boundH = lobbyH / 2 + WALL_THICKNESS + 24;

    const targetCamX =
      halfWorldW >= boundW ? 0 : Math.max(-(boundW - halfWorldW), Math.min(boundW - halfWorldW, this.player.x));
    const targetCamY =
      halfWorldH >= boundH ? 0 : Math.max(-(boundH - halfWorldH), Math.min(boundH - halfWorldH, this.player.y));

    const lerp = 1 - Math.exp(-10 * dt);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;

    // 自动走入北侧传送门或存档裂隙触发开局
    if (this.lobbyPortalCooldown <= 0) {
      if (Math.hypot(this.player.x - 0, this.player.y - -248) < 30) {
        this.startNewGame(this.selectedHeroId, this.selectedCatVariant);
        return;
      }
      if (this.hasSavedRun() && Math.hypot(this.player.x - 155, this.player.y - -238) < 30) {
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

    const candidates: Array<{ x: number; y: number; r: number; prompt: LobbyInteractPrompt }> = [
      {
        x: -335,
        y: -85,
        r: 56,
        prompt: {
          spotId: 'hero_knight',
          label: '星辉骑士 · 艾伦（圣银剑气弹）',
          actionText: this.selectedHeroId === 'knight' ? '✓ 已出战此角色' : '切换为骑士',
          accentColor: '#7bf5ff'
        }
      },
      {
        x: -335,
        y: 45,
        r: 56,
        prompt: {
          spotId: 'hero_ranger',
          label: '暗影游侠 · 琳（疾风连矢）',
          actionText: this.selectedHeroId === 'ranger' ? '✓ 已出战此角色' : '切换为游侠',
          accentColor: '#44f5ad'
        }
      },
      {
        x: -245,
        y: 115,
        r: 56,
        prompt: {
          spotId: 'hero_mage',
          label: '秘法贤者 · 索菲亚（奥术星泪）',
          actionText: this.selectedHeroId === 'mage' ? '✓ 已出战此角色' : '切换为贤者',
          accentColor: '#dc8cff'
        }
      },
      {
        x: -210,
        y: 210,
        r: 60,
        prompt: {
          spotId: 'cat_nest',
          label: '暖心猫窝（切换出战花色）',
          actionText: this.selectedCatVariant === 'classic_tabby' ? '切换为橘纹大橘' : '切换为经典狸花',
          accentColor: '#ff94ad'
        }
      },
      {
        x: -250,
        y: -200,
        r: 64,
        prompt: {
          spotId: 'archive',
          label: '冒险日志与存档水晶',
          actionText: '查看战绩 / 存档管理',
          accentColor: '#7bf5ff'
        }
      },
      {
        x: 255,
        y: -190,
        r: 64,
        prompt: {
          spotId: 'altar',
          label: `星烬祭坛（魂晶 💎 ${this.metaSave.shards}）`,
          actionText: '打开永久强化',
          accentColor: '#e0aaff'
        }
      },
      {
        x: 0,
        y: -248,
        r: 66,
        prompt: {
          spotId: 'portal_new',
          label: '地牢传送门（第 1 层 · 幽暗石窟）',
          actionText: '进入地牢冒险',
          accentColor: '#ffe066'
        }
      }
    ];

    if (hasSave) {
      candidates.push({
        x: 155,
        y: -238,
        r: 64,
        prompt: {
          spotId: 'portal_resume',
          label: '时空回溯裂隙（检测到未完成战局）',
          actionText: '继续上次冒险',
          accentColor: '#06d6a0'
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
    const hw = 920 / 2;
    const hh = 600 / 2;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.x < -hw + 6 || p.x > hw - 6 || p.y < -hh + 6 || p.y > hh - 6) {
        this.spawnParticles(p.x, p.y, p.trailColor, 4, 70);
        this.projectiles.splice(i, 1);
        continue;
      }

      for (const d of this.lobbyDummies) {
        if (Math.hypot(p.x - d.x, p.y - d.y) <= p.radius + 18) {
          d.flash = 0.1;
          d.wobble = 0.25;
          this.sound.playHit();
          const dmg = Math.round(p.isCrit ? p.damage * 1.65 : p.damage);
          this.spawnParticles(p.x, p.y, p.trailColor, 4, 95);
          this.spawnParticles(p.x, p.y, '#d4a359', 4, 115); // 飞溅的稻草屑
          this.spawnFloatingText(
            d.x + (Math.random() - 0.5) * 14,
            d.y - 26,
            p.isCrit ? `${dmg}!` : `${dmg}`,
            p.isCrit ? '#ffd166' : '#ffffff',
            p.isCrit ? 1.25 : 1.0
          );
          this.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  // === 主更新逻辑 ===
  private update(dt: number): void {
    this.elapsedSeconds += dt;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.portalArmTimer > 0) this.portalArmTimer = Math.max(0, this.portalArmTimer - dt);
    if (this.roomTransitionGrace > 0) this.roomTransitionGrace = Math.max(0, this.roomTransitionGrace - dt);
    if (this.eventCooldown > 0) this.eventCooldown = Math.max(0, this.eventCooldown - dt);
    if (this.heroRecoil > 0) this.heroRecoil = Math.max(0, this.heroRecoil - dt * 5.8);
    if (this.heroMuzzleFlash > 0) this.heroMuzzleFlash = Math.max(0, this.heroMuzzleFlash - dt);
    if ((this.player.hurtRageTimer ?? 0) > 0) {
      this.player.hurtRageTimer = Math.max(0, (this.player.hurtRageTimer ?? 0) - dt);
    }
    // 主动技能冷却、举盾、回响钟铛与圣烛受击闪烁
    this.heroSkillCd = Math.max(0, this.heroSkillCd - dt);
    this.player.skillCooldown = this.heroSkillCd;
    this.catSkillCd = Math.max(0, this.catSkillCd - dt);
    this.player.catSkillCooldown = this.catSkillCd;
    if (this.heroGuardTimer > 0) this.heroGuardTimer = Math.max(0, this.heroGuardTimer - dt);
    if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
    if (this.echoBellTimer > 0) this.echoBellTimer = Math.max(0, this.echoBellTimer - dt);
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

    this.updatePlayer(dt);
    this.updateManualShooting(dt);
    this.updateCatCompanion(dt);
    this.updateProjectiles(dt);
    this.updateEnemyProjectiles(dt);
    this.updateHazards(dt);
    this.updateOrbitBlades(dt);
    this.updateEnemies(dt);
    this.updateTraps(dt);
    this.updatePickups(dt);
    this.updateEffects(dt);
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
    // 疾影翻滚：短时间内沿翻滚方向冲刺，不受常规移速限制
    if (this.dashTimer > 0) {
      this.player.vx = this.dashDirX * 1050;
      this.player.vy = this.dashDirY * 1050;
      this.player.x += this.player.vx * dt;
      this.player.y += this.player.vy * dt;
      this.player.animTimer += dt * 14;
      this.resolvePlayerRoomCollision();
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
      if (Math.abs(nx) > 0.1) {
        this.player.facing = nx >= 0 ? 1 : -1;
      }
      this.player.animTimer += dt * 8;

      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.13;
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 10,
          y: this.player.y + 18,
          vx: -nx * 24 + (Math.random() - 0.5) * 14,
          vy: -ny * 24 - 8,
          size: 4,
          color: 'rgba(170, 184, 212, 0.55)',
          life: 0.25,
          maxLife: 0.25
        });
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

    this.resolvePlayerRoomCollision();
  }

  /**
   * 玩家与房间障碍物、四面墙壁碰撞解析及门口跨房切换
   */
  private resolvePlayerRoomCollision(): void {
    if (this.phase === 'lobby') {
      const lobbyW = 920;
      const lobbyH = 600;
      // 营地内的实体碰撞物（篝火台、祭坛、档案桌、木桩）
      const lobbyBoxes: ObstacleBox[] = [
        { x: -245, y: -15, w: 38, h: 38, kind: 'brazier' },
        { x: -250, y: -200, w: 46, h: 34, kind: 'crate' },
        { x: 255, y: -190, w: 44, h: 40, kind: 'pillar' },
        { x: 285, y: 75, w: 30, h: 30, kind: 'crate' },
        { x: 285, y: 185, w: 30, h: 30, kind: 'crate' }
      ];
      for (const box of lobbyBoxes) {
        this.pushCircleOutOfBox(this.player, this.player.radius, box);
      }
      const r = this.player.radius;
      this.player.x = Math.max(-lobbyW / 2 + r, Math.min(lobbyW / 2 - r, this.player.x));
      this.player.y = Math.max(-lobbyH / 2 + r, Math.min(lobbyH / 2 - r, this.player.y));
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
          this.triggerAlert('🔒 这扇门上了锁：需要 1 把钥匙（木箱与精英守卫可能掉落，黑市也有售）');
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
    const inHorzDoor = room.cleared && Math.abs(this.player.x) <= DOOR_HALF_WIDTH - 10;
    const inVertDoor = room.cleared && Math.abs(this.player.y) <= DOOR_HALF_WIDTH - 10;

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
    this.catBellUsedThisRoom = false;
    this.lightnings = [];
    this.novas = [];
    this.particles = [];
    this.enemies = [];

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

    // 恢复房间地面道具
    this.pickups = nextRoom.savedPickups.map((p) => ({
      uid: this.uidCounter++,
      kind: p.kind,
      x: p.x,
      y: p.y,
      value: p.value,
      magnetized: false,
      bobOffset: Math.random() * Math.PI * 2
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
      this.triggerAlert('🐾 发现幻梦猫窝！走近守夜猫灵打招呼吧');
      this.sayCat('喵呜~找到猫窝了!');
    } else if (nextRoom.type === 'shop' && firstVisit) {
      this.triggerAlert('🪙 发现赎罪黑市！可用金币交换补给、钥匙或净化');
      this.sayCat('喵~有亮晶晶的摊位!');
    } else if (nextRoom.type === 'secret' && firstVisit) {
      this.triggerAlert('👁 发现隐秘暗室！尘封的藏宝与古卷正等着你');
      this.sayCat('喵!居然藏着密室!');
      this.metaSave.shards += 12;
      saveMetaData(this.metaSave);
      this.spawnFloatingText(0, -34, '密室发现! 💎+12', '#dc8cff', 1.25);
    } else if (nextRoom.type === 'cursed' && firstVisit) {
      // 渎神密室：付出生命换取战利品
      const bloodCost = Math.max(1, Math.round(this.player.maxHp * 0.2));
      this.player.hp = Math.max(1, this.player.hp - bloodCost);
      this.player.hitFlashTimer = 0.16;
      this.addShake(0.22, 6);
      this.sound.playPlayerHurt();
      this.spawnFloatingText(this.player.x, this.player.y - 28, `-${bloodCost}`, '#ef476f', 1.2);
      this.triggerAlert('🩸 渎神密室：石门吸走了你两成生命，但里面堆满战利品');
      this.sayCat('喵呜...这里好冷!');
      this.grantUnlock('enter_cursed', '🔓 永久解锁新道具【贪财猫爪】：此后会出现在三选一与宝箱中');
    }

    // 每进入一个房间重置目标与月印护符状态
    this.roomTimer = 0;
    this.roomDamaged = false;
    this.roomObjectiveFailed = false;
    this.roomCandle = null;
    this.moonSealUsed = false;
    if (!nextRoom.cleared && nextRoom.type === 'combat' && nextRoom.objective) {
      const obj = nextRoom.objective;
      if (obj.kind === 'flawless') {
        this.triggerAlert('🎯 房间目标：无伤清理本房 → 额外奖励圣物宝箱');
      } else if (obj.kind === 'timed') {
        this.triggerAlert(`🎯 房间目标：${obj.timeLimit ?? 35} 秒内清理本房 → 额外奖励金币与经验`);
      } else {
        this.roomCandle = { x: 0, y: 0, hp: 110, maxHp: 110, flash: 0 };
        this.triggerAlert('🎯 房间目标：别让魔物靠近中央圣烛 → 额外奖励圣物宝箱与金币');
      }
      this.sayCat('喵!这次有点特别!');
    }

    if (!nextRoom.cleared) {
      this.populateRoomEnemies(nextRoom);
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
      const b = encounter.bossConfig;
      const cfg = ENEMY_CONFIGS[b.id];
      // 若第 2 层领主感知到「裂钟回响」，速度 +10% 并额外惊醒一名骸骨射手！
      const hasBell = this.bossEchoes.includes('bell_echo');
      const hasFrost = this.bossEchoes.includes('warden_frost');
      const speedMult = b.id === 'boss_warden' && hasBell ? 1.1 : 1;

      this.enemies.push({
        uid: this.uidCounter++,
        configId: b.id,
        x: 0,
        y: -40,
        vx: 0,
        vy: 0,
        facing: 1,
        hp: b.hp,
        maxHp: b.hp,
        speed: cfg.speed * (1 + (this.stage.stageNumber - 1) * 0.08) * speedMult,
        damage: Math.round(cfg.damage * (1 + (this.stage.stageNumber - 1) * 0.15)),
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
      } else {
        this.triggerAlert(`☠ 本层首领「${b.name}」挡住了去路！`);
        this.sayCat('喵!!大Boss!');
      }
      return;
    }

    // 普通战斗房：按手写组合 + 站位生成（躲在掩体后的射手、两翼的盾兵、贴墙的蝙蝠群等）
    const stageNum = this.stage.stageNumber;
    const usableRecipes = ENCOUNTER_RECIPES.filter((r) => r.minStage <= stageNum);
    const recipe = usableRecipes[Math.floor(Math.random() * usableRecipes.length)] ?? ENCOUNTER_RECIPES[0];
    const eliteChance = this.modifierActive('elite_surge') ? 0.44 : 0.22;
    const hasElite = stageNum >= 2 && Math.random() < eliteChance;

    // 先展开生成清单，再随机指定一只非辅助怪成为精英守卫
    const spawnQueue: Array<{ id: EnemyId; placement: PlacementKind }> = [];
    for (const group of recipe.groups) {
      for (let i = 0; i < group.count; i++) spawnQueue.push({ id: group.id, placement: group.placement });
    }
    let eliteIdx = -1;
    if (hasElite) {
      const eliteCandidates = spawnQueue.map((s, idx) => (s.id === 'acolyte' ? -1 : idx)).filter((idx) => idx >= 0);
      eliteIdx = eliteCandidates[Math.floor(Math.random() * eliteCandidates.length)] ?? -1;
    }

    for (let i = 0; i < spawnQueue.length; i++) {
      const entry = spawnQueue[i];
      const radius = ENEMY_CONFIGS[entry.id].radius * (i === eliteIdx ? 1.3 : 1);
      const pos = this.findSpawnPosition(entry.placement, room, radius);
      this.spawnRoomEnemyAt(entry.id, pos.x, pos.y, encounter.hpMultiplier, i === eliteIdx, room);
    }

    if (hasElite && eliteIdx >= 0) {
      this.triggerAlert('⚠ 房间内出现了精英守卫！');
    }
  }

  /**
   * 按站位方式寻找出生点：
   * cover（躲在石柱/木箱后面）· edge（贴墙远端）· flank（左右两翼）· scatter（随机散布）
   * 所有站位都避开玩家出生点、障碍物，以及守护房中央的圣烛
   */
  private findSpawnPosition(placement: PlacementKind, room: RoomData, radius: number): { x: number; y: number } {
    const halfW = room.width / 2;
    const halfH = room.height / 2;
    const guardRoom = room.objective?.kind === 'guard';
    const isFree = (x: number, y: number, minPlayerDist: number): boolean => {
      if (Math.abs(x) > halfW - radius - 16 || Math.abs(y) > halfH - radius - 16) return false;
      if (Math.hypot(x - this.player.x, y - this.player.y) < minPlayerDist) return false;
      if (guardRoom && Math.hypot(x, y) < 120) return false;
      return !room.obstacles.some(
        (b) => Math.abs(x - b.x) < b.w / 2 + radius + 6 && Math.abs(y - b.y) < b.h / 2 + radius + 6
      );
    };
    const scatter = (): { x: number; y: number } => {
      for (let a = 0; a < 18; a++) {
        const rx = (Math.random() - 0.5) * (room.width - 130);
        const ry = (Math.random() - 0.5) * (room.height - 130);
        if (isFree(rx, ry, 170)) return { x: rx, y: ry };
      }
      return { x: (Math.random() - 0.5) * (room.width - 130), y: (Math.random() - 0.5) * (room.height - 130) };
    };

    for (let attempt = 0; attempt < 14; attempt++) {
      let x = 0;
      let y = 0;
      if (placement === 'cover') {
        const covers = room.obstacles.filter((b) => b.kind !== 'brazier');
        if (covers.length === 0) return scatter();
        const b = covers[Math.floor(Math.random() * covers.length)];
        const side = Math.floor(Math.random() * 4);
        const off = (side % 2 === 0 ? b.w : b.h) / 2 + radius + 12;
        x = b.x + (side === 0 ? off : side === 1 ? -off : 0);
        y = b.y + (side === 2 ? off : side === 3 ? -off : 0);
      } else if (placement === 'edge') {
        const side = Math.floor(Math.random() * 4);
        if (side === 0) {
          x = (Math.random() - 0.5) * (room.width - 160);
          y = -halfH + 70;
        } else if (side === 1) {
          x = (Math.random() - 0.5) * (room.width - 160);
          y = halfH - 70;
        } else if (side === 2) {
          x = -halfW + 70;
          y = (Math.random() - 0.5) * (room.height - 160);
        } else {
          x = halfW - 70;
          y = (Math.random() - 0.5) * (room.height - 160);
        }
      } else if (placement === 'flank') {
        x = (Math.random() < 0.5 ? 1 : -1) * (halfW - 110);
        y = (Math.random() - 0.5) * (room.height - 200);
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
    room: RoomData
  ): void {
    const cfg = ENEMY_CONFIGS[id];
    const stageNum = this.stage.stageNumber;
    // 无尽挑战规则：铁壁（生命 +25%）与无情（伤害 +20%），并对高层叠层设置安全上限防止 TTK/单发失控
    const hpMultWithModifier = Math.min(5.2, hpMult * (this.modifierActive('ironhide') ? 1.25 : 1));
    const stageDmgMult = Math.min(2.2, 1 + (stageNum - 1) * 0.22);
    const dmgMultWithModifier = Math.min(2.6, stageDmgMult * (this.modifierActive('no_mercy') ? 1.2 : 1));
    const eliteHpFactor = isElite ? (stageNum >= 5 ? 2.0 : 2.4) : 1;
    const mult = hpMultWithModifier * eliteHpFactor;
    const maxHp = Math.round(cfg.baseHp * mult);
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
      speed: cfg.speed * (isElite ? 1.12 : 0.94 + Math.random() * 0.12),
      damage: Math.round(cfg.damage * (isElite ? 1.25 : 1) * dmgMultWithModifier),
      radius: cfg.radius * (isElite ? 1.3 : 1),
      scale: cfg.scale * (isElite ? 1.3 : 1),
      xpValue: cfg.xpValue * (isElite ? 3 : 1),
      knockbackResist: isElite ? Math.min(0.85, cfg.knockbackResist + 0.25) : cfg.knockbackResist,
      hitFlashTimer: 0,
      animOffset: Math.random() * 10,
      isBoss: false,
      isElite,
      aiState: 'chase',
      aiTimer: 0,
      aiCooldown: id === 'skeleton' ? 1.4 + Math.random() * 1.2 : 1.8 + Math.random() * 1.6,
      shieldAngle: 0
    };

    for (const box of room.obstacles) {
      this.pushCircleOutOfBox(enemy, enemy.radius, box);
    }
    this.enemies.push(enemy);
  }

  private checkPortalEntry(): void {
    const room = this.getCurrentRoom();
    if (!room.hasPortal || this.portalArmTimer > 0) return;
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
    if (room.eventUsed || this.eventCooldown > 0) return;
    if (room.type !== 'altar' && room.type !== 'cat_den' && room.type !== 'shop') return;
    if (Math.hypot(this.player.x, this.player.y) > 48) return;

    this.activeEventType = room.type;
    if (room.type === 'shop') {
      // 黑市改用局内金币消费（星烬魂晶只用于营地祭坛的永久强化）
      const gold = this.player.gold ?? 0;
      const curseIds = UPGRADE_ITEM_IDS.filter(
        (id) => UPGRADE_ITEM_CONFIGS[id].category === 'curse' && (this.player.upgrades[id] ?? 0) > 0
      );
      const choices: RoomEventChoice[] = [
        {
          id: 'shop_relic',
          title: '购买古旧圣物箱',
          badge: '🪙 45 金币',
          badgeColor: '#ffd166',
          description: '立刻开启一次升级三选一突破机会！',
          disabled: gold < 45
        },
        {
          id: 'shop_heal',
          title: '赎罪热汤与烤肉',
          badge: '🪙 20 金币',
          badgeColor: '#44f5ad',
          description: '立刻回复 50% 最大生命值。',
          disabled: gold < 20
        },
        {
          id: 'shop_key',
          title: '锈蚀铁钥匙',
          badge: '🪙 18 金币',
          badgeColor: '#aab8d4',
          description: '获得 1 把钥匙，用于打开上锁的宝箱房。',
          disabled: gold < 18
        },
        {
          id: 'shop_purify',
          title: '银水净化（移除诅咒）',
          badge: '🪙 45 金币',
          badgeColor: '#7bf5ff',
          description:
            curseIds.length > 0
              ? `随机移除 1 层双刃剑诅咒（如【${UPGRADE_ITEM_CONFIGS[curseIds[0]].name}】）并回复 25 生命！`
              : '当前未携带任何双刃剑诅咒。',
          disabled: gold < 45 || curseIds.length === 0
        },
        {
          id: 'shop_catnip',
          title: '幻梦猫薄荷护符',
          badge: '🪙 35 金币',
          badgeColor: '#ff94ad',
          description: '狸花猫伙伴立刻获得【狸花猫特训 +1】！',
          disabled: gold < 35 || this.player.upgrades.cat_bond >= UPGRADE_ITEM_CONFIGS.cat_bond.maxLevel
        },
        {
          id: 'leave',
          title: '挥爪告别，暂不购买',
          badge: '离开摊位',
          badgeColor: '#9e95b5',
          description: '保留金币继续探索地牢。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'shop',
        title: `🪙 赎罪黑市 · 流浪猫商（当前 🪙${gold}）`,
        subtitle: '“在群星落下之前，只有温暖的汤和晶莹的碎石最实在，喵。”',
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
          badge: '上限 -25 HP',
          badgeColor: '#c77dff',
          description: canTradeMaxHp
            ? '献祭 25 点最大生命上限，立刻随机获得 2 项强力弹幕改造！'
            : '当前最大生命上限不足（需至少 50 点）。',
          disabled: !canTradeMaxHp
        },
        {
          id: 'pact_level',
          title: '鲜血汲取仪式',
          badge: '当前生命 -35%',
          badgeColor: '#ef476f',
          description: '献祭当前 35% 生命值，立刻获得一次升级三选一突破机会！',
          disabled: this.player.hp <= 10
        },
        {
          id: 'leave',
          title: '拒绝契约，退后离开',
          badge: '安全离开',
          badgeColor: '#9e95b5',
          description: '不作任何交易，保留当前生命继续探索地牢。'
        }
      ];
      this.setPhase('event');
      this.callbacks.onRoomEvent({
        roomType: 'altar',
        title: '🕯️ 亵渎祭坛 · 星海低语',
        subtitle: '潮湿的石碑渗出黑墨与海盐气息，一个熟悉又陌生的声音在耳畔轻语：“以一点体温，换取群星的注视吧。”',
        choices
      });
    } else {
      const choices: RoomEventChoice[] = [
        {
          id: 'cat_party',
          title: '共享猫薄荷派对',
          badge: '免费祝福',
          badgeColor: '#06d6a0',
          description: '立刻回复 50 点生命，且你的狸花猫伙伴直接获得【狸花猫特训 +1】！'
        },
        {
          id: 'cat_loot',
          title: '敲开猫猫藏宝罐',
          badge: '丰厚战利品',
          badgeColor: '#ffd166',
          description: '在猫窝中央爆出一堆大经验宝石、回血烤肉与额外惊喜！'
        },
        {
          id: 'cat_nap',
          title: '和猫猫打个盹',
          badge: '永久魂晶',
          badgeColor: '#7bf5ff',
          description: '立即获得 💎 15 星烬魂晶（直接存入永久档案）并提升移速！'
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

        const modPool: UpgradeItemId[] = (
          ['multishot', 'homing', 'piercing', 'chain_bolt', 'ember_burst', 'ricochet'] as UpgradeItemId[]
        ).filter((id) => this.player.upgrades[id] < UPGRADE_ITEM_CONFIGS[id].maxLevel);

        const gained: string[] = [];
        for (let k = 0; k < 2; k++) {
          if (modPool.length === 0) break;
          const idx = Math.floor(Math.random() * modPool.length);
          const id = modPool.splice(idx, 1)[0];
          this.player.upgrades[id] += 1;
          gained.push(`${UPGRADE_ITEM_CONFIGS[id].name} Lv.${this.player.upgrades[id]}`);
        }
        this.checkSynergies();
        this.sound.playChest();
        const msg = gained.length > 0 ? `契约达成：获得 ${gained.join(' + ')}！` : '契约达成：获得 100 经验！';
        if (gained.length === 0) this.gainXp(100);
        this.callbacks.onChestOpened(msg);
        this.setPhase('playing');
      } else if (choiceId === 'pact_level') {
        const cost = Math.max(1, Math.round(this.player.hp * 0.35));
        this.player.hp = Math.max(1, this.player.hp - cost);
        this.sound.playLevelUp();
        const choices = this.generateUpgradeOptions();
        this.setPhase('levelup');
        this.callbacks.onLevelUpChoices(choices);
        this.saveCurrentRun();
        return;
      }
    } else if (this.activeEventType === 'cat_den') {
      room.eventUsed = true;
      this.activeEventType = null;
      this.unlockLorePage('page_2');
      this.sound.playChest();
      if (choiceId === 'cat_party') {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
        if (this.player.upgrades.cat_bond < UPGRADE_ITEM_CONFIGS.cat_bond.maxLevel) {
          this.player.upgrades.cat_bond += 1;
        }
        this.sayCat('喵呜~薄荷太香啦!');
        this.callbacks.onChestOpened('猫猫祝福：回复 50 生命，狸花猫特训等级 +1！');
      } else if (choiceId === 'cat_loot') {
        this.spawnPickup('chest', 0, -34, 1);
        this.spawnPickup('meat', -38, 12, 40);
        this.spawnPickup('xp_large', 38, 12, 30);
        this.spawnPickup('xp_medium', 0, 36, 18);
        this.sayCat('喵~好多宝贝!');
        this.callbacks.onChestOpened('猫猫藏宝罐碎裂，掉出一堆宝物！');
      } else if (choiceId === 'cat_nap') {
        if (this.player.upgrades.swiftness < UPGRADE_ITEM_CONFIGS.swiftness.maxLevel) {
          this.player.upgrades.swiftness += 1;
        }
        this.metaSave.shards += 15;
        saveMetaData(this.metaSave);
        this.sayCat('呼噜呼噜~好暖和!');
        this.callbacks.onChestOpened('猫窝小憩：获得 💎 15 星烬魂晶，移动速度提升！');
      }
      this.setPhase('playing');
    } else if (this.activeEventType === 'shop') {
      room.eventUsed = true;
      this.activeEventType = null;
      this.sound.playChest();
      if (choiceId === 'shop_relic' && (this.player.gold ?? 0) >= 45) {
        this.player.gold = (this.player.gold ?? 0) - 45;
        this.sound.playGem();
        const choices = this.generateUpgradeOptions();
        this.setPhase('levelup');
        this.callbacks.onLevelUpChoices(choices);
        this.saveCurrentRun();
        return;
      } else if (choiceId === 'shop_heal' && (this.player.gold ?? 0) >= 20) {
        this.player.gold = (this.player.gold ?? 0) - 20;
        const healAmt = Math.round(this.player.maxHp * 0.5);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.spawnFloatingText(this.player.x, this.player.y - 26, `+${healAmt} HP`, '#44f5ad', 1.2);
        this.callbacks.onChestOpened(`购买热汤：回复 ${healAmt} 点生命！`);
      } else if (choiceId === 'shop_key' && (this.player.gold ?? 0) >= 18) {
        this.player.gold = (this.player.gold ?? 0) - 18;
        this.player.keys = (this.player.keys ?? 0) + 1;
        this.callbacks.onChestOpened('买了 1 把钥匙：可以打开上锁的宝箱房了');
      } else if (choiceId === 'shop_purify' && (this.player.gold ?? 0) >= 45) {
        const curseIds = UPGRADE_ITEM_IDS.filter(
          (id) => UPGRADE_ITEM_CONFIGS[id].category === 'curse' && (this.player.upgrades[id] ?? 0) > 0
        );
        if (curseIds.length > 0) {
          this.player.gold = (this.player.gold ?? 0) - 45;
          const targetId = curseIds[Math.floor(Math.random() * curseIds.length)];
          this.player.upgrades[targetId] -= 1;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
          this.checkSynergies();
          this.callbacks.onChestOpened(`赎罪净化：移除了 1 层【${UPGRADE_ITEM_CONFIGS[targetId].name}】并回复 25 生命！`);
        }
      } else if (choiceId === 'shop_catnip' && (this.player.gold ?? 0) >= 35) {
        this.player.gold = (this.player.gold ?? 0) - 35;
        if (this.player.upgrades.cat_bond < UPGRADE_ITEM_CONFIGS.cat_bond.maxLevel) {
          this.player.upgrades.cat_bond += 1;
          this.applyItemUpgradeEffects('cat_bond');
        }
        this.callbacks.onChestOpened('猫猫狂喜：狸花猫特训等级 +1！');
      }
      this.emitHud();
      this.setPhase('playing');
    }

    this.saveCurrentRun();
    this.emitHud();
  }

  private advanceToNextStage(): void {
    const nextNum = this.stage.stageNumber + 1;
    // 无尽推进实时写入永久最高层数记录
    if (nextNum > this.metaSave.bestStage) {
      this.metaSave.bestStage = nextNum;
      saveMetaData(this.metaSave);
    }
    this.stage = generateStage(nextNum);
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.hazards = [];
    this.lightnings = [];
    this.novas = [];
    this.pickups = [];
    this.particles = [];
    this.player.x = 0;
    this.player.y = 0;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 25);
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
    this.echoBellTimer = 0;

    this.sound.playLevelUp();
    if (this.endlessMode && nextNum >= 4) {
      // 无尽模式：首次通关后，每层随机生效一条挑战规则
      this.rollStageModifier();
      if (this.stageModifier) {
        this.triggerAlert(
          `🏰 进入 ${this.stage.stageName} — 本层挑战规则【${this.stageModifier.name}】：${this.stageModifier.desc}`
        );
      } else {
        this.triggerAlert(`🏰 进入 ${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}（回复 25 生命）`);
      }
    } else {
      this.triggerAlert(`🏰 进入 ${this.stage.stageName} — ${getStageEpitaph(this.stage.stageNumber)}（回复 25 生命）`);
    }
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

    if (!isFiring) {
      // 未开火时，桌面端若移动过鼠标则让手持武器与朝向自然追踪光标
      if (!this.isTouchMode && this.mouseInside && this.mouseAimActive) {
        const worldMouseX = this.camX + (this.mouseScreenX - this.viewW / 2) / this.worldScale;
        const worldMouseY = this.camY + (this.mouseScreenY - this.viewH / 2 - this.camOffsetY) / this.worldScale;
        const dx = worldMouseX - this.player.x;
        const dy = worldMouseY - this.player.y;
        if (Math.hypot(dx, dy) > 8) {
          this.heroAimActive = true;
          this.player.aimAngle = Math.atan2(dy, dx);
          if (Math.abs(Math.cos(this.player.aimAngle)) > 0.25) {
            this.player.facing = Math.cos(this.player.aimAngle) >= 0 ? 1 : -1;
          }
          return;
        }
      }
      this.heroAimActive = false;
      return;
    }

    this.heroAimActive = true;
    const cos = Math.cos(this.player.aimAngle);
    if (Math.abs(cos) > 0.15) {
      this.player.facing = cos >= 0 ? 1 : -1;
    }

    if (this.player.fireCooldown <= 0) {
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

  private firePlayerVolley(baseAngle: number): void {
    const hero = this.getHeroConfig();
    const u = this.player.upgrades;
    const count = 1 + u.multishot;
    const damage = hero.baseDamage * this.getDamageMultiplier();
    const speed = this.getShotSpeed();
    const maxLife = this.getShotRange();
    const critChance = this.getCritChance();
    const radius =
      (hero.shotStyle === 'sword_wave' ? 12 : 9) *
      (1 + u.might * 0.06 + u.heavy_caliber * 0.38);
    const pierce = 1 + u.piercing + (hero.shotStyle === 'sword_wave' ? 1 : 0);

    let spriteId: SpriteId = 'proj_tear';
    let trailColor = '#7bf5ff';
    if (u.ember_burst > 0) {
      spriteId = 'proj_tear_fire';
      trailColor = '#ff9e2c';
    } else if (u.homing > 0) {
      spriteId = 'proj_tear_homing';
      trailColor = '#dc8cff';
    } else if (hero.shotStyle === 'sword_wave') {
      spriteId = 'proj_sword';
      trailColor = '#7bf5ff';
    } else if (hero.shotStyle === 'ranger_arrow') {
      spriteId = 'proj_dagger';
      trailColor = '#44f5ad';
    }

    const spreadStep = count === 2 ? 0.11 : 0.14;
    const startOffset = -((count - 1) * spreadStep) / 2;
    const inheritVx = this.player.vx * 0.25;
    const inheritVy = this.player.vy * 0.25;

    for (let i = 0; i < count; i++) {
      if (this.projectiles.length >= 400) break;
      const angle = baseAngle + startOffset + i * spreadStep;
      const vx = Math.cos(angle) * speed + inheritVx;
      const vy = Math.sin(angle) * speed + inheritVy;
      const visualAngle =
        spriteId === 'proj_sword' ? Math.atan2(vy, vx) + Math.PI / 2 : Math.atan2(vy, vx);

      this.projectiles.push({
        uid: this.uidCounter++,
        fromCat: false,
        spriteId,
        x: this.player.x + Math.cos(angle) * 16,
        y: this.player.y + Math.sin(angle) * 16,
        vx,
        vy,
        radius,
        damage,
        isCrit: Math.random() < critChance,
        pierceLeft: pierce,
        bounceLeft: u.ricochet,
        homingStrength: u.homing * 4.5 + (u.cat_eye ?? 0) * 2.2,
        chainLevel: u.chain_bolt,
        emberLevel: u.ember_burst,
        life: maxLife,
        maxLife,
        hitEnemyIds: new Set(),
        trailColor,
        angle: visualAngle,
        scale: (spriteId === 'proj_sword' ? 1.55 : 2.15 * (1 + u.might * 0.05)) * (1 + u.heavy_caliber * 0.38),
        isBoomerang: u.boomerang > 0,
        returning: false
      });
    }

    this.heroRecoil = 1;
    this.heroSwingSign *= -1;
    this.heroMuzzleFlash = 0.085;
    this.heroMuzzleAngle = baseAngle;
    this.sound.playShoot();
  }

  private fireCatVolley(baseAngle: number): void {
    const catLv = this.player.upgrades.cat_bond;
    const u = this.player.upgrades;
    const overdriveLv = u.cat_overdrive;
    const count = 1 + Math.floor(catLv / 2) + overdriveLv + (this.isCatResonanceActive() ? 1 : 0);
    const metaCatMult = 1 + (this.metaSave.talents.meta_cat ?? 0) * 0.2;
    // 平衡猫系输出占比：未选「橘猫暴走」时小猫作为强力副C并部分同步主角的诅咒代价
    const catDmgBase = 9 + catLv * 4.5;
    const overdriveMult = 1 + overdriveLv * 0.4;
    const damage =
      catDmgBase *
      metaCatMult *
      overdriveMult *
      (overdriveLv > 0 ? 1 : Math.max(0.55, Math.min(1.85, this.getDamageMultiplier())));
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
        isCrit: Math.random() < 0.15,
        pierceLeft: 1,
        bounceLeft: u.ricochet > 0 ? 1 : 0,
        homingStrength: Math.max(u.homing * 3.5, catLv >= 1 ? 2.6 : 0),
        chainLevel: 0,
        emberLevel: 0,
        life: maxLife,
        maxLife,
        hitEnemyIds: new Set(),
        trailColor: '#ffe066',
        angle: 0,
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

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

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
          else if (p.spriteId === 'proj_dagger') p.angle = nextAngle;
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      // 协同「燃烧火线」：贯通的火弹飞过之处留下灼烧地面（只伤魔物）
      if (
        !p.fromCat &&
        p.emberLevel > 0 &&
        this.hasSynergy('fire_line') &&
        this.phase === 'playing' &&
        Math.random() < dt * 16
      ) {
        this.spawnHazard('ember_trail', p.x, p.y, 16, p.damage * 0.25, 1.8, true);
      }

      // 检测撞墙或撞障碍物（含可破坏木箱受击与破碎掉落）
      let hitWallAxis: 'x' | 'y' | null = null;
      let hitCrate: ObstacleBox | null = null;
      if (p.x < -halfW + 4 || p.x > halfW - 4) hitWallAxis = 'x';
      else if (p.y < -halfH + 4 || p.y > halfH - 4) hitWallAxis = 'y';
      else {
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
          this.spawnParticles(hitCrate.x, hitCrate.y, '#8a5036', 12, 130);
          const lootRoll = Math.random();
          // [PLACEHOLDER · 待试玩] 木箱战利品：烤肉 22% / 磁石 8% / 钥匙 10% / 金币 28% / 经验 32%
          if (lootRoll < 0.22) {
            this.spawnPickup('meat', hitCrate.x, hitCrate.y, 28);
          } else if (lootRoll < 0.3) {
            this.spawnPickup('magnet_orb', hitCrate.x, hitCrate.y, 1);
          } else if (lootRoll < 0.4) {
            this.spawnPickup('key', hitCrate.x, hitCrate.y, 1);
          } else if (lootRoll < 0.68) {
            this.spawnPickup('gold', hitCrate.x, hitCrate.y, 5 + Math.min(10, this.stage.stageNumber));
          } else {
            this.spawnPickup(Math.random() < 0.35 ? 'xp_medium' : 'xp_small', hitCrate.x, hitCrate.y, 12);
          }
        }

        if (p.pierceLeft > 1) {
          p.pierceLeft -= 1;
          continue;
        }
      }

      if (hitWallAxis) {
        if (p.bounceLeft > 0) {
          p.bounceLeft -= 1;
          p.x = prevX;
          p.y = prevY;
          if (hitWallAxis === 'x') p.vx = -p.vx;
          else p.vy = -p.vy;
          if (p.spriteId === 'proj_sword') p.angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
          else if (p.spriteId === 'proj_dagger') p.angle = Math.atan2(p.vy, p.vx);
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
      const enemySnapshot = [...this.enemies];
      for (const enemy of enemySnapshot) {
        if (enemy.hp <= 0 || p.hitEnemyIds.has(enemy.uid)) continue;

        const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (dist <= enemy.radius + p.radius) {
          p.hitEnemyIds.add(enemy.uid);
          // 流星回旋锤：回程伤害 ×1.6
          const meteorMult = p.returning && this.hasSynergy('meteor_hammer') ? 1.6 : 1;
          const finalDmg = (p.isCrit ? p.damage * 1.65 : p.damage) * meteorMult;
          const kbForce = (p.fromCat ? 70 : 125) * (1 + this.player.upgrades.heavy_caliber * 0.75);
          this.damageEnemy(enemy, finalDmg, p.x, p.y, kbForce, p.isCrit);
          this.spawnParticles(p.x, p.y, p.trailColor, 4, 90);

          if (p.chainLevel > 0) {
            const chance = p.chainLevel === 1 ? 0.28 : p.chainLevel === 2 ? 0.52 : 0.75;
            if (Math.random() < chance) {
              this.triggerChainLightning(enemy.x, enemy.y, p.damage * (0.36 + p.chainLevel * 0.12), enemy.uid);
            }
          }

          if (p.emberLevel > 0) {
            this.triggerEmberExplosion(p.x, p.y, p.damage * (0.38 + p.emberLevel * 0.14), p.emberLevel);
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
                  p.spriteId === 'proj_sword' ? ang + Math.PI / 2 : p.spriteId === 'proj_dagger' ? ang : 0;
                continue;
              }
            }

            this.projectiles.splice(i, 1);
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
        x: tx + (s === 5 ? 0 : (Math.random() - 0.5) * 24),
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

    const struck: EnemyInstance[] = [];
    for (const e of [...this.enemies]) {
      if (e.hp <= 0 || e.uid === primaryEnemyId) continue;
      if (Math.hypot(e.x - tx, e.y - ty) <= boltRadius + 16 + e.radius) {
        this.damageEnemy(e, damage, tx, ty, 60);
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
    this.spawnParticles(x, y, '#ff9e2c', 7, 130);

    for (const e of [...this.enemies]) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, damage, x, y, 130);
      }
    }
    this.sound.playNova();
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
    this.enemyProjectiles.push({
      uid: this.uidCounter++,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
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
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.life -= dt;
      if (ep.style === 'scythe') ep.angle += dt * 11;

      if (ep.life <= 0 || ep.x < -halfW + 6 || ep.x > halfW - 6 || ep.y < -halfH + 6 || ep.y > halfH - 6) {
        this.spawnParticles(ep.x, ep.y, ep.style === 'frost' ? '#7bf5ff' : '#ff4769', 3, 55);
        removeProjectile(ep);
        continue;
      }

      // 房间石柱与木箱可作为战术掩体挡掉敌方弹幕！
      let blocked = false;
      for (const box of room.obstacles) {
        if (
          ep.x >= box.x - box.w / 2 - ep.radius * 0.4 &&
          ep.x <= box.x + box.w / 2 + ep.radius * 0.4 &&
          ep.y >= box.y - box.h / 2 - ep.radius * 0.4 &&
          ep.y <= box.y + box.h / 2 + ep.radius * 0.4
        ) {
          blocked = true;
          this.spawnParticles(ep.x, ep.y, '#aab8d4', 4, 70);
          break;
        }
      }
      if (blocked) {
        removeProjectile(ep);
        continue;
      }

      // 命中玩家判定
      if (Math.hypot(ep.x - this.player.x, ep.y - this.player.y) < ep.radius + this.player.radius - 2) {
        if (this.player.invulnTimer <= 0) {
          this.damagePlayer(ep.damage, ep.x, ep.y);
        }
        this.spawnParticles(ep.x, ep.y, '#ff4769', 6, 95);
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

      if (h.kind === 'poison_pool') {
        const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (d < h.radius + this.player.radius * 0.5) {
          this.playerInPoison = true;
          h.tickCooldown = (h.tickCooldown ?? 0) - dt;
          if (h.tickCooldown <= 0 && this.player.invulnTimer <= 0) {
            h.tickCooldown = 0.65;
            this.damagePlayer(h.damage);
          }
        }
        if (h.timer <= 0) {
          this.hazards.splice(i, 1);
        }
      } else if (h.timer <= 0 && !h.triggered) {
        h.triggered = true;
        const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
        if (d < h.radius + this.player.radius * 0.45 && this.player.invulnTimer <= 0) {
          this.damagePlayer(h.damage);
        }
        this.novas.push({
          x: h.x,
          y: h.y,
          maxRadius: h.radius,
          timer: 0.28,
          maxTimer: 0.28,
          color: h.kind === 'doom_blast' ? '#dc8cff' : '#ff9e2c'
        });
        this.spawnParticles(h.x, h.y, h.kind === 'doom_blast' ? '#dc8cff' : '#ff9e2c', 12, 160);
        this.addShake(0.14, 4);
        this.sound.playNova();
        this.hazards.splice(i, 1);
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
          if (Math.random() < dt * 5.5) {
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
    const count = this.enemies.length;

    for (let i = 0; i < count; i++) {
      const e = this.enemies[i];
      if (!e || e.hp <= 0) continue;
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      }

      // 守护圣烛：靠近圣烛的近战魔物会被圣烛吸引，转而啃噬它（射手与侍僧不受影响）
      const candle = this.roomCandle;
      const candleDist = candle && candle.hp > 0 ? Math.hypot(candle.x - e.x, candle.y - e.y) : Infinity;
      const targetsCandle =
        candle !== null &&
        !e.isBoss &&
        e.configId !== 'skeleton' &&
        e.configId !== 'acolyte' &&
        candleDist < 190 &&
        candleDist < Math.hypot(this.player.x - e.x, this.player.y - e.y);
      const targetX = targetsCandle && candle ? candle.x : this.player.x;
      const targetY = targetsCandle && candle ? candle.y : this.player.y;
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
      const effSpeed = e.speed * greedSpeedMult * modifierSpeedMult;

      if (e.isBoss) {
        // === 四位独立 Boss + 跨层回响联动机制 ===
        const hasBellEcho = this.bossEchoes.includes('bell_echo');
        const hasFrostEcho = this.bossEchoes.includes('warden_frost');
        const hpRatio = e.hp / Math.max(1, e.maxHp);

        if (state === 'chase') {
          moveX = nx * effSpeed;
          moveY = ny * effSpeed;
          e.facing = dx >= 0 ? 1 : -1;
          e.shieldAngle = Math.atan2(dy, dx);

          if (e.aiCooldown <= 0) {
            const pattern = (e.bossPatternIdx ?? 0) % 3;
            e.bossPatternIdx = pattern + 1;
            e.aimDirX = nx;
            e.aimDirY = ny;

            if (e.configId === 'boss_bell') {
              // 第 1 层：司钟修道士 · 莫尔斯（破钟声波环 + 8向蜡泪弹 + 召唤熔蜡史莱姆）
              if (pattern === 0) {
                this.spawnHazard('shock_ring', e.x, e.y, 118, e.damage * 0.85, 0.72);
                e.aiState = 'recover';
                e.aiTimer = 0.5;
                e.aiCooldown = 3.0;
                this.sound.playNova();
                this.spawnFloatingText(e.x, e.y - 36, '当——! 裂钟震荡', '#ffe066', 1.15);
              } else if (pattern === 1) {
                e.aiState = 'shoot_windup';
                e.aiTimer = 0.55;
                e.aiCooldown = 3.1;
              } else {
                if (this.enemies.length < 6) {
                  this.spawnRoomEnemyAt('slime', e.x - 42, e.y + 18, 1.0, false, room);
                  this.spawnRoomEnemyAt('slime', e.x + 42, e.y + 18, 1.0, false, room);
                }
                e.aiCooldown = 3.2;
              }
            } else if (e.configId === 'boss_warden') {
              // 第 2 层：寒霜圣骸领主 · 维克托（冰盾重冲 + 冰霜十字弹 + 延时霜爆；若携带裂钟回响则继承声波震环！）
              if (pattern === 0) {
                e.aiState = 'windup';
                e.aiTimer = 0.68;
                e.aiCooldown = 3.4;
              } else if (pattern === 1) {
                e.aiState = 'shoot_windup';
                e.aiTimer = 0.52;
                e.aiCooldown = 3.0;
              } else {
                this.spawnHazard('doom_blast', this.player.x, this.player.y, 62, e.damage * 0.88, 1.0);
                if (hasBellEcho) {
                  this.spawnHazard('shock_ring', e.x, e.y, 108, e.damage * 0.72, 0.68);
                  this.spawnFloatingText(e.x, e.y - 36, '裂钟回响!', '#ffe066', 1.1);
                }
                if (hpRatio < 0.55 && this.enemies.length < 6) {
                  this.spawnRoomEnemyAt('skeleton', e.x - 48, e.y + 18, 1.0, false, room);
                }
                e.aiCooldown = 2.9;
              }
            } else if (e.configId === 'boss_reaper') {
              // 第 3 层：深渊死神 · 卡尔萨斯（三阶段继承莫尔斯与维克托的招牌招式！）
              if (pattern === 0) {
                e.aiState = 'shoot_windup';
                e.aiTimer = 0.58;
                e.aiCooldown = 3.1;
              } else if (pattern === 1) {
                for (let k = 0; k < 3; k++) {
                  const ox = (Math.random() - 0.5) * 95;
                  const oy = (Math.random() - 0.5) * 95;
                  this.spawnHazard('doom_blast', this.player.x + ox, this.player.y + oy, 56, e.damage * 0.9, 1.0 + k * 0.25);
                }
                // 66% 血量以下唤醒「司钟回响」叠加破钟声波震环
                if (hpRatio < 0.66 && hasBellEcho) {
                  this.spawnHazard('shock_ring', e.x, e.y, 125, e.damage * 0.8, 0.75);
                  this.spawnFloatingText(e.x, e.y - 42, '唤醒 · 司钟回响!', '#ffe066', 1.15);
                }
                e.aiCooldown = 3.0;
                this.sayCat('喵!快躲紫圈!');
              } else {
                if (this.enemies.length < 7) {
                  this.spawnRoomEnemyAt('skeleton', e.x + 55, e.y, 1.0, false, room);
                }
                // 33% 血量以下唤醒「圣骸回响」叠加冰霜十字弹幕
                if (hpRatio < 0.35 && hasFrostEcho) {
                  for (let s = 0; s < 8; s++) {
                    this.spawnEnemyProjectile(e.x, e.y, (s * Math.PI) / 4, 210, e.damage * 0.75, 'frost', 7.5);
                  }
                  this.spawnFloatingText(e.x, e.y - 42, '唤醒 · 圣骸寒印!', '#7bf5ff', 1.15);
                }
                e.aiState = 'windup';
                e.aiTimer = 0.62;
                e.aiCooldown = 3.2;
              }
            } else {
              // 第 4 层+：尤格之瞳 · 裂隙投影（双层反向螺旋星海 + 4 连厄运爆圈 + 凝视冲锋）
              if (pattern === 0) {
                e.aiState = 'shoot_windup';
                e.aiTimer = 0.5;
                e.aiCooldown = 2.6;
              } else if (pattern === 1) {
                for (let k = 0; k < 4; k++) {
                  const a = (k * Math.PI) / 2 + nowSecSim;
                  this.spawnHazard(
                    'doom_blast',
                    this.player.x + Math.cos(a) * 46,
                    this.player.y + Math.sin(a) * 46,
                    58,
                    e.damage * 0.9,
                    0.95 + k * 0.18
                  );
                }
                e.aiCooldown = 2.8;
              } else {
                e.aiState = 'windup';
                e.aiTimer = 0.58;
                e.aiCooldown = 2.9;
              }
            }
          }
        } else if (state === 'windup') {
          e.facing = (e.aimDirX ?? 1) >= 0 ? 1 : -1;
          e.shieldAngle = Math.atan2(e.aimDirY ?? 0, e.aimDirX ?? 1);
          if (e.aiTimer <= 0) {
            e.aiState = 'dash';
            e.aiTimer = 0.48;
            this.sound.playNova();
          }
        } else if (state === 'dash') {
          moveX = (e.aimDirX ?? nx) * effSpeed * 3.6;
          moveY = (e.aimDirY ?? ny) * effSpeed * 3.6;
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.85;
            this.spawnHazard('shock_ring', e.x, e.y, 82, e.damage * 0.72, 0.28);
          }
        } else if (state === 'shoot_windup') {
          if (e.aiTimer <= 0) {
            const baseAng = Math.atan2(dy, dx);
            if (e.configId === 'boss_eye') {
              for (let s = 0; s < 14; s++) {
                const ang = baseAng + (s * Math.PI * 2) / 14;
                this.spawnEnemyProjectile(e.x, e.y, ang, 215, e.damage * 0.75, 'scythe', 7.5);
                this.spawnEnemyProjectile(e.x, e.y, ang + 0.22, 160, e.damage * 0.65, 'orb', 6.5);
              }
            } else if (e.configId === 'boss_reaper') {
              for (let s = 0; s < 12; s++) {
                const ang = baseAng + (s * Math.PI * 2) / 12;
                this.spawnEnemyProjectile(e.x, e.y, ang, 215, e.damage * 0.75, 'scythe', 7.5);
              }
            } else if (e.configId === 'boss_warden') {
              for (let s = 0; s < 10; s++) {
                const ang = baseAng + (s * Math.PI * 2) / 10;
                this.spawnEnemyProjectile(e.x, e.y, ang, 200, e.damage * 0.72, 'frost', 7.5);
              }
            } else {
              for (let s = 0; s < 8; s++) {
                const ang = baseAng + (s * Math.PI * 2) / 8;
                this.spawnEnemyProjectile(e.x, e.y, ang, 180, e.damage * 0.72, 'orb', 7.0);
              }
            }
            this.sound.playShoot();
            e.aiState = 'recover';
            e.aiTimer = 0.52;
          }
        } else if (state === 'recover') {
          if (e.aiTimer <= 0) e.aiState = 'chase';
        }
      } else if (e.configId === 'bat') {
        // === 血蝠：悬停蓄力红线预警 → 高速俯冲 ===
        if (state === 'chase') {
          moveX = nx * effSpeed;
          moveY = ny * effSpeed;
          e.facing = dx >= 0 ? 1 : -1;
          if (dist < 260 && dist > 60 && e.aiCooldown <= 0) {
            e.aiState = 'windup';
            e.aiTimer = 0.55;
            e.aimDirX = nx;
            e.aimDirY = ny;
            e.aiCooldown = 2.8 + Math.random() * 1.1;
          }
        } else if (state === 'windup') {
          moveX = -nx * 18;
          moveY = -ny * 18;
          if (e.aiTimer <= 0) {
            e.aiState = 'dash';
            e.aiTimer = 0.34;
          }
        } else if (state === 'dash') {
          moveX = (e.aimDirX ?? nx) * effSpeed * 3.1;
          moveY = (e.aimDirY ?? ny) * effSpeed * 3.1;
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.5;
          }
        } else if (state === 'recover') {
          if (e.aiTimer <= 0) e.aiState = 'chase';
        }
      } else if (e.configId === 'skeleton') {
        // === 骸骨射手：保持中距离游走 + 蓄力发射可躲骨弹 ===
        e.facing = dx >= 0 ? 1 : -1;
        if (state === 'chase') {
          if (dist > 225) {
            moveX = nx * effSpeed;
            moveY = ny * effSpeed;
          } else if (dist < 130) {
            moveX = -nx * effSpeed * 0.85;
            moveY = -ny * effSpeed * 0.85;
          } else {
            // 横向缓慢绕圈走位
            const strafeSign = e.uid % 2 === 0 ? 1 : -1;
            moveX = -ny * effSpeed * 0.55 * strafeSign;
            moveY = nx * effSpeed * 0.55 * strafeSign;
          }
          if (e.aiCooldown <= 0 && dist < 380) {
            e.aiState = 'shoot_windup';
            e.aiTimer = 0.52;
            e.aimDirX = nx;
            e.aimDirY = ny;
            e.aiCooldown = 2.4 + Math.random() * 0.9;
          }
        } else if (state === 'shoot_windup') {
          if (e.aiTimer <= 0) {
            const baseAng = Math.atan2(e.aimDirY ?? ny, e.aimDirX ?? nx);
            const shots = e.isElite ? [-0.22, 0, 0.22] : [0];
            for (const off of shots) {
              this.spawnEnemyProjectile(e.x, e.y - 2, baseAng + off, 235, e.damage * 0.9, 'bone', 6.2);
            }
            this.sound.playShoot();
            e.aiState = 'recover';
            e.aiTimer = 0.4;
          }
        } else if (state === 'recover') {
          if (e.aiTimer <= 0) e.aiState = 'chase';
        }
      } else if (e.configId === 'acolyte') {
        // === 执灯侍僧：不主动进攻，与玩家保持距离；周期性为周围魔物治疗（光环减伤见 isEnemyWarded）===
        e.facing = dx >= 0 ? 1 : -1;
        if (state === 'recover') {
          if (e.aiTimer <= 0) e.aiState = 'chase';
        } else {
          if (dist < 230) {
            moveX = -nx * effSpeed;
            moveY = -ny * effSpeed;
          } else if (dist > 360) {
            moveX = nx * effSpeed * 0.7;
            moveY = ny * effSpeed * 0.7;
          } else {
            const strafeSign = e.uid % 2 === 0 ? 1 : -1;
            moveX = -ny * effSpeed * 0.45 * strafeSign;
            moveY = nx * effSpeed * 0.45 * strafeSign;
          }
          // 每 5.5 秒祝祷一次，为光环内的非侍僧魔物回复 7% 最大生命，避免双侍僧互奶卡死
          if (e.aiCooldown <= 0) {
            e.aiCooldown = 5.5;
            let healed = 0;
            for (const ally of [...this.enemies]) {
              if (ally === e || ally.hp <= 0 || ally.isBoss || ally.configId === 'acolyte') continue;
              if (Math.hypot(ally.x - e.x, ally.y - e.y) <= GameEngine.ACOLYTE_AURA_RADIUS) {
                ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(1, Math.round(ally.maxHp * 0.07)));
                healed++;
              }
            }
            this.novas.push({
              x: e.x,
              y: e.y,
              maxRadius: GameEngine.ACOLYTE_AURA_RADIUS,
              timer: 0.3,
              maxTimer: 0.3,
              color: '#44f5ad'
            });
            if (healed > 0) {
              this.spawnFloatingText(e.x, e.y - e.radius - 12, `祝祷 +${healed}`, '#44f5ad', 0.95);
            }
          }
        }
      } else if (e.configId === 'knight') {
        // === 黑铁盾骑：正面举盾格挡 + 蓄力盾冲震地 ===
        if (state === 'chase') {
          moveX = nx * effSpeed;
          moveY = ny * effSpeed;
          e.facing = dx >= 0 ? 1 : -1;
          e.shieldAngle = Math.atan2(dy, dx);
          if (dist < 250 && dist > 65 && e.aiCooldown <= 0) {
            e.aiState = 'windup';
            e.aiTimer = 0.68;
            e.aimDirX = nx;
            e.aimDirY = ny;
            e.aiCooldown = 3.6 + Math.random() * 0.8;
          }
        } else if (state === 'windup') {
          e.shieldAngle = Math.atan2(e.aimDirY ?? dy, e.aimDirX ?? dx);
          if (e.aiTimer <= 0) {
            e.aiState = 'dash';
            e.aiTimer = 0.42;
            this.sound.playNova();
          }
        } else if (state === 'dash') {
          moveX = (e.aimDirX ?? nx) * effSpeed * 3.4;
          moveY = (e.aimDirY ?? ny) * effSpeed * 3.4;
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.88;
            this.spawnHazard('shock_ring', e.x, e.y, 58, e.damage * 0.65, 0.26);
          }
        } else if (state === 'recover') {
          // 冲锋结束后的硬直破绽期！
          if (e.aiTimer <= 0) e.aiState = 'chase';
        }
      } else {
        // === 毒液史莱姆：追击（死亡时分裂 + 留毒潭）===
        moveX = nx * effSpeed;
        moveY = ny * effSpeed;
        e.facing = dx >= 0 ? 1 : -1;
      }

      e.x += (moveX + e.vx) * dt;
      e.y += (moveY + e.vy) * dt;
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);

      // 冲锋撞柱：蓄力冲刺的盾骑与首领一头撞上石柱会长时间眩晕，期间受到的伤害提高
      if (state === 'dash' && (e.isBoss || e.configId === 'knight')) {
        const crashed = room.obstacles.some((box) => {
          if (box.kind !== 'pillar') return false;
          const closestX = Math.max(box.x - box.w / 2, Math.min(e.x, box.x + box.w / 2));
          const closestY = Math.max(box.y - box.h / 2, Math.min(e.y, box.y + box.h / 2));
          return Math.hypot(e.x - closestX, e.y - closestY) < e.radius;
        });
        if (crashed) {
          e.aiState = 'recover';
          e.aiTimer = e.isBoss ? 2.2 : 1.6;
          e.stunned = true;
          this.addShake(0.2, 5);
          this.sound.playNova();
          this.spawnParticles(e.x, e.y, '#aab8d4', 12, 170);
          this.spawnFloatingText(e.x, e.y - e.radius - 18, '💥 撞柱眩晕!', '#7bf5ff', 1.2);
          if (!this.pillarCrashHintShown) {
            this.pillarCrashHintShown = true;
            this.callbacks.onChestOpened(
              '💡 站到石柱旁引诱蓄力冲锋的盾骑与首领：它们撞上石柱会长时间眩晕，并吃到更多伤害！'
            );
          }
        }
      }

      for (const box of room.obstacles) {
        this.pushCircleOutOfBox(e, e.radius, box);
      }

      e.x = Math.max(-halfW + e.radius, Math.min(halfW - e.radius, e.x));
      e.y = Math.max(-halfH + e.radius, Math.min(halfH - e.radius, e.y));

      if (targetsCandle && candle && candle.hp > 0) {
        // 啃噬圣烛：按每秒伤害持续消耗圣烛生命
        if (dist < e.radius + 14) {
          candle.hp = Math.max(0, candle.hp - e.damage * dt * 0.9);
          candle.flash = 0.1;
        }
      } else if (dist < e.radius + this.player.radius - 3 && this.player.invulnTimer <= 0) {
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
    isCrit = false
  ): void {
    // 黑铁盾骑与寒霜圣骸领主正面举盾格挡机制（硬直破绽期或绕背可打满全额伤害！）
    let blocked = false;
    let dmg = Math.max(1, Math.round(rawDamage));
    // 撞柱眩晕的敌人受到的伤害提高
    if (enemy.stunned) dmg = Math.max(1, Math.round(dmg * 1.5));
    // 执灯侍僧光环：附近的魔物受到的伤害降低（首领不受庇护）
    const warded =
      enemy.configId !== 'acolyte' && !enemy.isBoss && this.isEnemyWarded(enemy);
    if (warded) dmg = Math.max(1, Math.round(dmg * GameEngine.ACOLYTE_WARD_MULT));
    if ((enemy.configId === 'knight' || enemy.configId === 'boss_warden') && enemy.aiState !== 'recover') {
      const hitAngle = Math.atan2(srcY - enemy.y, srcX - enemy.x);
      const shieldAng = enemy.shieldAngle ?? 0;
      let diff = Math.abs(hitAngle - shieldAng);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.2) {
        blocked = true;
        dmg = Math.max(1, Math.round(dmg * 0.45));
      }
    }

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.1;
    this.player.totalDamageDealt += dmg;

    const dx = enemy.x - srcX;
    const dy = enemy.y - srcY;
    const d = Math.hypot(dx, dy) || 1;
    const kb = knockbackForce * (blocked ? 0.35 : 1) * (1 - enemy.knockbackResist);
    enemy.vx += (dx / d) * kb;
    enemy.vy += (dy / d) * kb;

    this.sound.playHit();
    const dmgLabel = blocked ? `格挡 ${dmg}` : warded ? `庇护 ${dmg}` : isCrit ? `${dmg}!` : `${dmg}`;
    const dmgColor = blocked ? '#aab8d4' : warded ? '#44f5ad' : isCrit ? '#ffd166' : '#ffffff';
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 12,
      enemy.y - enemy.radius,
      dmgLabel,
      dmgColor,
      blocked || warded ? 0.85 : isCrit ? 1.25 : 0.95
    );

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.enemies.splice(idx, 1);
      }
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: EnemyInstance): void {
    this.player.kills += 1;
    this.spawnParticles(
      enemy.x,
      enemy.y,
      enemy.isBoss ? '#c77dff' : enemy.isElite ? '#ffd166' : '#ef476f',
      enemy.isBoss ? 28 : 7,
      enemy.isBoss ? 220 : 100
    );

    const greedLv = this.player.upgrades.greed_curse;

    // 毒液史莱姆机制：非迷你体死亡后分裂出 2 只高速小史莱姆 + 留下短暂毒液洼地
    if (enemy.configId === 'slime' && !enemy.isMini && !enemy.isBoss && this.phase === 'playing') {
      this.spawnHazard('poison_pool', enemy.x, enemy.y, 40, Math.max(4, Math.round(enemy.damage * 0.65)), 3.6);
      const room = this.getCurrentRoom();
      const miniHp = Math.max(12, Math.round(enemy.maxHp * 0.45));
      for (const side of [-1, 1]) {
        const mini: EnemyInstance = {
          uid: this.uidCounter++,
          configId: 'slime',
          x: enemy.x + side * 16,
          y: enemy.y + (Math.random() - 0.5) * 8,
          vx: side * 95,
          vy: (Math.random() - 0.5) * 60,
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
          animOffset: Math.random() * 10,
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

    if (enemy.isBoss) {
      this.spawnPickup('chest', enemy.x, Math.min(enemy.y, -48), 1);
      this.spawnPickup('gold', enemy.x + 34, enemy.y, 30);
    } else if (enemy.isElite) {
      this.spawnPickup('chest', enemy.x, enemy.y, 1);
      // 精英守卫必掉 1 把钥匙，并额外散落金币
      this.spawnPickup('key', enemy.x + 26, enemy.y + 10, 1);
      this.spawnPickup('gold', enemy.x - 26, enemy.y + 10, 12);
    } else if (!enemy.isMini) {
      const roll = Math.random();
      const meatChance = 0.03 * (1 + greedLv * 1.4);
      const chestChance = greedLv > 0 ? 0.035 * greedLv : 0;
      // 收敛局内金币掉率与高层单枚金额上限，防止中后期黑市经济通胀
      const goldChance = 0.22;
      if (roll < chestChance) {
        this.spawnPickup('chest', enemy.x, enemy.y, 1);
      } else if (roll < chestChance + meatChance) {
        this.spawnPickup('meat', enemy.x, enemy.y, 32);
      } else if (roll < chestChance + meatChance + goldChance) {
        this.spawnPickup('gold', enemy.x, enemy.y, 2 + Math.floor(Math.random() * 3) + Math.min(8, this.stage.stageNumber));
      } else {
        const xpKind: PickupKind =
          enemy.xpValue >= 22 ? 'xp_large' : enemy.xpValue >= 10 ? 'xp_medium' : 'xp_small';
        this.spawnPickup(xpKind, enemy.x, enemy.y, enemy.xpValue);
      }
    } else {
      this.spawnPickup('xp_small', enemy.x, enemy.y, enemy.xpValue);
    }

    // 检查当前房间是否全部清空
    const room = this.getCurrentRoom();
    if (!room.cleared && this.enemies.length === 0) {
      this.onRoomCleared(room);
    }
  }

  private onRoomCleared(room: RoomData): void {
    room.cleared = true;
    this.sound.playChest();
    this.roomCandle = null;

    // 自动吸附地面散落的经验宝石
    for (const p of this.pickups) {
      if (p.kind !== 'chest' && p.kind !== 'meat') {
        p.magnetized = true;
      }
    }

    // 回响钟铛：清理房间后的短时间内射击更密集
    if ((this.player.upgrades.echo_bell ?? 0) > 0) {
      this.echoBellTimer = 6;
    }

    if (room.type === 'boss') {
      if (this.stage.stageNumber === 1) {
        this.unlockLorePage('page_3');
        if (!this.bossEchoes.includes('bell_echo')) {
          this.bossEchoes.push('bell_echo');
          this.callbacks.onChestOpened('🔔 铭刻联动印记【裂钟回响】！第 2/3 层 Boss 将听见你的脚步');
        }
      } else if (this.stage.stageNumber === 2) {
        this.unlockLorePage('page_6');
        this.grantUnlock('slay_warden', '🔓 永久解锁新道具【月印护符】：此后会出现在三选一、宝箱与祭坛中');
        if (!this.bossEchoes.includes('warden_frost')) {
          this.bossEchoes.push('warden_frost');
          this.callbacks.onChestOpened('❄ 铭刻联动印记【碎冠寒印】！死神将在终战唤醒双亡魂');
        }
      } else if (this.stage.stageNumber >= 3) {
        this.unlockLorePage('page_7');
      }

      if (this.stage.stageNumber === 3 && !this.endlessMode) {
        // 先把清房后待选的升级发完，再进入通关结算
        if ((this.player.pendingLevelUps ?? 0) > 0) {
          this.victoryAfterLevelUps = true;
          this.tryOpenPendingLevelUps();
          if (this.phase === 'levelup') {
            this.saveCurrentRun();
            this.emitHud();
            return;
          }
        }
        this.finishVictory();
        return;
      }
      room.hasPortal = true;
      this.portalArmTimer = 1.0;
      this.triggerAlert(`✨ 击败首领！踏入中央传送门前往第 ${this.stage.stageNumber + 1} 层`);
      this.sayCat('喵呜~打赢啦!');
    } else {
      // 战斗房的额外目标：达成则发放额外奖励（失败不影响开门）
      if (room.type === 'combat' && room.objective) {
        if (this.roomObjectiveFailed) {
          this.spawnFloatingText(this.player.x, this.player.y - 34, '房间已清理！（目标未达成）', '#aab8d4', 1.05);
        } else {
          this.grantObjectiveReward(room.objective.kind);
        }
      } else if (Math.random() < 0.28) {
        // 没有额外目标的战斗房有概率掉落清房奖励
        this.spawnPickup(Math.random() < 0.5 ? 'meat' : 'xp_large', 0, 0, 35);
      }
      this.spawnFloatingText(this.player.x, this.player.y - 34, '房间已清理！门已开启', '#06d6a0', 1.15);
      this.sayCat('喵~门开啦!');
    }

    this.tryOpenPendingLevelUps();
    this.saveCurrentRun();
    this.emitHud();
  }

  /** 战斗房额外目标达成后的奖励（数值为 [PLACEHOLDER · 待试玩]） */
  private grantObjectiveReward(kind: 'flawless' | 'timed' | 'guard'): void {
    const px = this.player.x;
    const py = this.player.y;
    if (kind === 'flawless') {
      this.spawnPickup('chest', px + 30, py - 20, 1);
      this.callbacks.onChestOpened('🎯 无伤清理达成！奖励：圣物宝箱');
    } else if (kind === 'timed') {
      this.spawnPickup('gold', px + 34, py - 18, 12);
      this.spawnPickup('gold', px - 34, py - 18, 12);
      this.spawnPickup('xp_large', px, py - 36, 30);
      this.callbacks.onChestOpened('🎯 限时清理达成！奖励：24 金币与大量经验');
    } else {
      this.spawnPickup('chest', px + 30, py - 20, 1);
      this.spawnPickup('gold', px - 32, py - 18, 20);
      this.callbacks.onChestOpened('🎯 圣烛守住了！奖励：圣物宝箱与 20 金币');
    }
    this.spawnParticles(px, py, '#ffe066', 16, 150);
    this.spawnFloatingText(px, py - 44, '🎯 目标达成！', '#ffe066', 1.25);
    this.sayCat('喵!干得漂亮!');
  }

  /** 第 3 层通关结算：写入战绩并解锁无尽挑战规则与新道具 */
  private finishVictory(): void {
    this.victoryAfterLevelUps = false;
    this.commitRunRewards(true);
    this.grantUnlock(
      'first_victory',
      '🔓 首次通关！永久解锁新道具【回响钟铛】，并开启无尽模式的随机挑战规则'
    );
    this.emitHud();
    this.setPhase('victory');
  }

  private damagePlayer(amount: number, srcX?: number, srcY?: number): void {
    const u = this.player.upgrades;

    // 守誓举盾（骑士专属技能）：挡下来自瞄准方向正面的一切伤害
    if (this.heroGuardTimer > 0 && srcX !== undefined && srcY !== undefined) {
      let diff = Math.abs(Math.atan2(srcY - this.player.y, srcX - this.player.x) - this.player.aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.75) {
        this.sound.playHit();
        this.spawnParticles(this.player.x, this.player.y, '#7bf5ff', 8, 140);
        this.spawnFloatingText(this.player.x, this.player.y - 30, '格挡!', '#7bf5ff', 1.1);
        return;
      }
    }

    const dmgTakenMult = (1 + u.glass_cannon * 0.3) * (1 + u.greed_curse * 0.22);
    let finalAmount = Math.max(1, Math.round(amount * dmgTakenMult));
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

    // 无伤目标：本房间首次受伤即判定失败
    if (!this.roomDamaged) {
      this.roomDamaged = true;
      const room = this.getCurrentRoom();
      if (this.phase === 'playing' && !room.cleared && room.objective?.kind === 'flawless') {
        this.failRoomObjective('💔 你受伤了……无伤目标失败，清理完房间仍可继续前进');
      }
    }

    this.player.hp = Math.max(0, this.player.hp - finalAmount);
    this.player.invulnTimer = 0.52;
    this.player.hitFlashTimer = 0.16;
    this.sound.playPlayerHurt();
    this.vibrate(40);
    this.addShake(0.18, 6);
    this.spawnFloatingText(this.player.x, this.player.y - 24, `-${finalAmount}`, '#ef476f', 1.2);
    this.sayCat('喵呜!!');

    // 断印金铃机制：每房限 1 次，受伤时小猫扑出震退近敌并回血
    if ((u.cat_collar ?? 0) > 0 && !this.catBellUsedThisRoom && this.player.hp > 0) {
      this.catBellUsedThisRoom = true;
      const heal = 12 * u.cat_collar;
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
          this.damageEnemy(e, 22 * u.cat_collar, this.cat.x, this.cat.y, 240);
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
          this.damageEnemy(e, 26 * u.nova_dash, this.player.x, this.player.y, 260);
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
      bobOffset: Math.random() * Math.PI * 2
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
        this.pickups.splice(i, 1);
        this.collectPickup(item);
        if (this.phase !== 'playing') return;
      }
    }
  }

  private collectPickup(item: PickupInstance): void {
    if (item.kind === 'xp_small' || item.kind === 'xp_medium' || item.kind === 'xp_large') {
      this.sound.playGem();
      this.gainXp(item.value);
    } else if (item.kind === 'meat') {
      this.sound.playGem();
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.value);
      this.spawnFloatingText(this.player.x, this.player.y - 24, `+${item.value} HP`, '#06d6a0', 1.15);
      this.sayCat('好香的肉!');
    } else if (item.kind === 'magnet_orb') {
      this.sound.playChest();
      for (const p of this.pickups) {
        if (p.kind !== 'chest') p.magnetized = true;
      }
      this.spawnFloatingText(this.player.x, this.player.y - 26, '全图经验磁吸!', '#4cc9f0', 1.2);
    } else if (item.kind === 'gold') {
      // 金币：局内货币，在赎罪黑市消费；贪财猫爪提高拾取量并在拾取时回血
      const pawLv = this.player.upgrades.greedy_paw ?? 0;
      const gained = Math.round(item.value * (1 + pawLv * 0.5));
      this.player.gold = (this.player.gold ?? 0) + gained;
      this.sound.playGem();
      this.spawnFloatingText(this.player.x + 10, this.player.y - 24, `+${gained} 金币`, '#ffd166', 0.95);
      if (pawLv > 0) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + pawLv * 2);
      }
    } else if (item.kind === 'key') {
      this.player.keys = (this.player.keys ?? 0) + 1;
      this.sound.playChest();
      this.spawnFloatingText(this.player.x, this.player.y - 24, '+1 钥匙', '#aab8d4', 1.05);
      this.sayCat('喵!捡到钥匙!');
    } else if (item.kind === 'chest') {
      this.openChest();
    }
  }

  private openChest(): void {
    this.sound.playChest();
    const upgradable = UPGRADE_ITEM_IDS.filter(
      (id) =>
        this.player.upgrades[id] < UPGRADE_ITEM_CONFIGS[id].maxLevel && this.isItemUnlocked(id)
    );

    if (upgradable.length > 0) {
      const picked = upgradable[Math.floor(Math.random() * upgradable.length)];
      this.player.upgrades[picked] += 1;
      this.applyItemUpgradeEffects(picked);
      const cfg = UPGRADE_ITEM_CONFIGS[picked];
      const lv = this.player.upgrades[picked];
      const msg = `宝箱开启：获得【${cfg.name} Lv.${lv}】！`;
      this.spawnFloatingText(this.player.x, this.player.y - 30, msg, '#ffd166', 1.3);
      this.callbacks.onChestOpened(msg);
      this.sayCat('喵!开宝箱咯!');
    } else {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 45);
      this.gainXp(45);
      const msg = '宝箱开启：回复 45 生命并获得大量经验！';
      this.spawnFloatingText(this.player.x, this.player.y - 30, msg, '#ffd166', 1.25);
      this.callbacks.onChestOpened(msg);
    }
    this.saveCurrentRun();
  }

  private gainXp(amount: number): void {
    const xpMult = (1 + (this.metaSave.talents.meta_xp ?? 0) * 0.12) * (1 + this.player.upgrades.greed_curse * 0.55);
    this.player.xp += Math.round(amount * xpMult);
    // 升级不再打断战斗：先记入待选，等房间清理后再统一三选一
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.player.xpToNext = Math.round(24 + this.player.level * 18 + Math.pow(this.player.level, 1.4) * 5);
      this.player.pendingLevelUps = (this.player.pendingLevelUps ?? 0) + 1;
    }
    this.tryOpenPendingLevelUps();
  }

  private generateUpgradeOptions(): UpgradeOption[] {
    const tearMods: UpgradeOption[] = [];
    const curses: UpgradeOption[] = [];
    const others: UpgradeOption[] = [];

    for (const id of UPGRADE_ITEM_IDS) {
      const curLv = this.player.upgrades[id];
      const cfg = UPGRADE_ITEM_CONFIGS[id];
      if (curLv >= cfg.maxLevel) continue;
      if (!this.isItemUnlocked(id)) continue;

      const categoryLabel =
        cfg.category === 'tear_mod'
          ? '机制改造'
          : cfg.category === 'curse'
          ? '双刃剑·诅咒'
          : cfg.category === 'companion'
          ? '伙伴强化'
          : '数值强化';

      const opt: UpgradeOption = {
        id: `item_${id}`,
        kind: 'item',
        itemId: id,
        title: cfg.name,
        icon: cfg.icon,
        categoryLabel,
        category: cfg.category,
        isCurse: cfg.category === 'curse',
        currentLevel: curLv,
        nextLevel: curLv + 1,
        isNew: curLv === 0,
        description: cfg.summary,
        pros: cfg.pros,
        cons: cfg.cons,
        lore: cfg.lore
      };

      if (cfg.category === 'tear_mod') tearMods.push(opt);
      else if (cfg.category === 'curse') curses.push(opt);
      else others.push(opt);
    }

    const shuffle = <T,>(arr: T[]): T[] => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    shuffle(tearMods);
    shuffle(curses);
    shuffle(others);

    // 尽量让每次三选一同时提供“机制改造 + 双刃剑/取舍 + 数值/伙伴”，增强决策感！
    const picked: UpgradeOption[] = [];
    if (tearMods.length > 0) picked.push(tearMods.shift()!);
    if (curses.length > 0 && Math.random() < 0.78) picked.push(curses.shift()!);
    if (others.length > 0 && picked.length < 3) picked.push(others.shift()!);

    const rest = shuffle([...tearMods, ...curses, ...others]);
    while (picked.length < 3 && rest.length > 0) {
      picked.push(rest.shift()!);
    }
    shuffle(picked);

    while (picked.length < 3) {
      picked.push({
        id: `heal_${picked.length}`,
        kind: 'heal',
        title: '美味烤鱼干',
        icon: 'meat',
        categoryLabel: '生命恢复',
        currentLevel: 0,
        nextLevel: 1,
        isNew: false,
        description: '所有道具已满级！立即回复 40% 最大生命值。',
        pros: '立刻回复 40% 最大生命值'
      });
    }

    return picked;
  }

  // === 特效与飘字 ===
  private updateEffects(dt: number): void {
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].timer -= dt;
      if (this.lightnings[i].timer <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.novas.length - 1; i >= 0; i--) {
      this.novas[i].timer -= dt;
      if (this.novas[i].timer <= 0) this.novas.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5 * dt);
      p.vy *= Math.exp(-5 * dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number): void {
    if (this.particles.length > 350) {
      this.particles.splice(0, this.particles.length - 320);
    }
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.7);
      const maxLife = 0.25 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.floor(Math.random() * 4),
        color,
        life: maxLife,
        maxLife
      });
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

  private addShake(duration: number, intensity: number): void {
    if (this.settings.screenShake <= 0) return;
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * this.settings.screenShake);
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
        lobbyPrompt: this.currentLobbyPrompt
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
        // 未探索的房间不显示房型（首领房与渎神密室除外）
        hiddenType: !r.visited && r.type !== 'boss' && r.type !== 'cursed',
        locked: Boolean(r.locked) && !r.visited
      }));

    const boss = this.enemies.find((e) => e.isBoss);
    const bossTitle = boss ? getStageEncounterConfig(this.stage.stageNumber).bossConfig.name : '';

    const upgrades = UPGRADE_ITEM_IDS.filter((id) => this.player.upgrades[id] > 0).map((id) => ({
      id,
      name: UPGRADE_ITEM_CONFIGS[id].name,
      icon: UPGRADE_ITEM_CONFIGS[id].icon,
      level: this.player.upgrades[id]
    }));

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
        maxCooldown: this.getHeroConfig().skillCooldown
      },
      catSkill: { name: '猫扑', cooldown: this.catSkillCd, maxCooldown: GameEngine.CAT_SKILL_COOLDOWN },
      roomObjective: this.getRoomObjectiveHudText(),
      synergies: SYNERGY_CONFIGS.filter((s) => this.activeSynergyIds.includes(s.id)).map((s) => s.name),
      stageModifier: this.stageModifier?.name ?? null,
      activeBoss: boss
        ? {
            name: bossTitle,
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp
          }
        : null,
      lobbyHeroId: this.selectedHeroId,
      lobbyCatVariant: this.selectedCatVariant,
      lobbyPrompt: this.currentLobbyPrompt
    });
  }

  // === 房间地牢渲染 ===
  private render(): void {
    if (this.phase === 'lobby') {
      this.renderLobby();
      return;
    }
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const theme = this.stage.theme;
    const wallPal = THEME_WALL_PALETTES[theme];
    const room = this.getCurrentRoom();

    // 房间外虚空背景
    ctx.fillStyle = wallPal.voidBg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2 + this.camOffsetY);
    ctx.scale(this.worldScale, this.worldScale);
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

    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(-halfW, -halfH, room.width, room.height);
    } else {
      ctx.fillStyle = '#252136';
      ctx.fillRect(-halfW, -halfH, room.width, room.height);
    }

    // 1.5 房间内墙 AO 柔和阴影与复古装饰贴花（碎砖、小骨、苔藓、符文圆阵）
    const nowSec = performance.now() / 1000;
    this.renderRoomFloorDecals(ctx, room, wallPal);

    // 2. 起点房操作指引符文（移动端触屏隐藏桌面键盘提示）
    if (room.type === 'start' && !this.isTouchOrCompactViewport()) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.font = '700 13px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD 移动 · 方向键/鼠标 射击 · 空格=猫扑 · Shift/右键=英雄技能', 0, -108);
      ctx.restore();
    }

    // 3. 房间石墙与四向大门（立体砖砌、壁灯火把、石拱门与锁门铁栅）
    this.renderRoomWallsAndDoors(ctx, room, wallPal, nowSec);

    // 3.5 地面伸缩尖刺陷阱与奇遇祭坛/猫窝中心装置
    this.renderRoomTraps(ctx, room);
    this.renderRoomCenterFeature(ctx, room, nowSec);

    // 4. 房间内部可碰撞掩体障碍物（石柱、火盆、可破坏木箱）
    this.renderRoomObstacles(ctx, room, wallPal);

    // 5. 下一层传送门（击败本层 Boss 后生成于中央）
    if (room.hasPortal) {
      this.renderStagePortal(ctx, nowSec);
    }

    // 6. 星烬爆炸火环
    for (const nova of this.novas) {
      const progress = 1 - nova.timer / nova.maxTimer;
      const r = nova.maxRadius * (0.2 + 0.8 * progress);
      ctx.save();
      ctx.globalAlpha = (1 - progress) * 0.82;
      ctx.strokeStyle = nova.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(nova.x, nova.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(nova.x, nova.y, Math.max(4, r - 5), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 159, 28, 0.16)';
      ctx.fill();
      ctx.restore();
    }

    // 7. 掉落物
    for (const item of this.pickups) {
      const bob = Math.sin(nowSec * 5 + item.bobOffset) * 2.5;
      const scale = item.kind === 'chest' ? 3 : 2.3;
      ctx.fillStyle = 'rgba(10, 8, 18, 0.42)';
      ctx.beginPath();
      ctx.ellipse(item.x, item.y + 11, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      drawPixelSprite(ctx, item.kind, item.x, item.y + bob, scale);
    }

    // 7.5 地面危险预警与毒液洼地
    for (const h of this.hazards) {
      ctx.save();
      if (h.kind === 'ember_trail') {
        // 友方燃烧火线：橙红余烬地面 + 跳动的小火苗
        const fade = Math.min(1, h.timer / 0.6);
        ctx.globalAlpha = 0.22 + fade * 0.45;
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 2, h.radius, h.radius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        const flick = (nowSec * 9 + h.uid) % 1;
        ctx.globalAlpha = fade * (1 - flick);
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(h.x + Math.sin(h.uid) * 6, h.y - flick * 8, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }
      if (h.kind === 'poison_pool') {
        const fade = Math.min(1, h.timer / 0.8);
        ctx.globalAlpha = fade * 0.72;
        ctx.fillStyle = '#0b6e4e';
        ctx.beginPath();
        ctx.ellipse(h.x, h.y + 4, h.radius, h.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#44f5ad';
        ctx.lineWidth = 2;
        ctx.stroke();
        // 冒泡效果
        ctx.fillStyle = '#7bf5ff';
        const b1 = (nowSec * 3 + h.uid) % 1;
        ctx.beginPath();
        ctx.arc(h.x + Math.sin(h.uid) * h.radius * 0.35, h.y + 4 - b1 * 6, 2.5 + b1 * 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const progress = Math.max(0, Math.min(1, 1 - h.timer / Math.max(0.01, h.maxTimer)));
        const col = h.kind === 'doom_blast' ? '#dc8cff' : '#ff9e2c';
        ctx.fillStyle = h.kind === 'doom_blast' ? 'rgba(140, 61, 217, 0.2)' : 'rgba(255, 158, 44, 0.18)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = h.kind === 'doom_blast' ? 'rgba(220, 140, 255, 0.38)' : 'rgba(255, 110, 44, 0.38)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * progress, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7.8 守护目标：房间中央的圣烛（魔物会靠近啃噬，血条见底即熄灭）
    if (this.roomCandle) {
      const c = this.roomCandle;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 8, 18, 0.42)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 20, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#522c1f';
      ctx.fillRect(c.x - 14, c.y + 12, 28, 8);
      ctx.fillStyle = '#8a5036';
      ctx.fillRect(c.x - 12, c.y + 12, 24, 3);
      const lit = c.hp > 0;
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
      ctx.restore();
    }

    // 8. 怪物实体
    for (const enemy of this.enemies) {
      const cfg = ENEMY_CONFIGS[enemy.configId];
      const animPhase = nowSec * 6 + enemy.animOffset;
      const frameIdx = ((Math.floor(animPhase) % 2) + 2) % 2;
      const spriteId = cfg.spriteFrames[frameIdx];

      // 执灯侍僧的庇护光环：范围内的魔物受到的伤害降低（先杀侍僧！）
      if (enemy.configId === 'acolyte') {
        ctx.save();
        ctx.globalAlpha = 0.16 + Math.sin(nowSec * 3 + enemy.uid) * 0.05;
        ctx.fillStyle = '#44f5ad';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, GameEngine.ACOLYTE_AURA_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = '#44f5ad';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.stroke();
        ctx.restore();
      }

      // 冲锋预警轨迹（血蝠绯红细线 / 黑铁重骑与 Boss 橙红宽带）
      if (enemy.aiState === 'windup' && enemy.aimDirX !== undefined && enemy.aimDirY !== undefined) {
        const isHeavy = enemy.configId === 'knight' || enemy.isBoss;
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

      ctx.fillStyle = 'rgba(10, 8, 18, 0.5)';
      ctx.beginPath();
      ctx.ellipse(
        enemy.x,
        enemy.y + enemy.radius * 0.92,
        enemy.radius * 0.85,
        enemy.radius * 0.36,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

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
      if (enemy.configId === 'slime') {
        const s = Math.sin(animPhase * 1.4);
        squashX = 1 + s * 0.09;
        squashY = 1 - s * 0.09;
      } else if (enemy.configId === 'bat' || enemy.isBoss) {
        bobY = Math.sin(animPhase * 1.5) * 4;
      } else {
        tilt = Math.sin(animPhase * 1.3) * 0.06;
        bobY = -Math.abs(Math.sin(animPhase * 1.3)) * 2.5;
      }

      drawPixelSprite(
        ctx,
        spriteId,
        enemy.x,
        enemy.y + bobY,
        enemy.scale,
        enemy.facing < 0,
        enemy.hitFlashTimer > 0 || enemy.aiState === 'windup',
        tilt,
        squashX,
        squashY
      );

      // 黑铁盾骑与寒霜圣骸领主正面举盾弧光（绕背或等硬直期打满全额伤害！）
      if ((enemy.configId === 'knight' || enemy.configId === 'boss_warden') && enemy.aiState !== 'recover') {
        const shAng = enemy.shieldAngle ?? 0;
        ctx.save();
        ctx.strokeStyle = enemy.configId === 'boss_warden' ? '#7bf5ff' : '#ffe066';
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

      // 远程发射蓄力提示（头顶闪烁红点）
      if (enemy.aiState === 'shoot_windup') {
        ctx.save();
        const r = 4 + Math.sin(nowSec * 36) * 2;
        ctx.fillStyle = '#ff4769';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y - enemy.radius - 10, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y - enemy.radius - 10, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (enemy.aiState === 'recover' && (enemy.configId === 'knight' || enemy.isBoss)) {
        ctx.save();
        ctx.font = '700 10px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#7bf5ff';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.stunned ? '眩晕!' : '破绽!', enemy.x, enemy.y - enemy.radius - 18);
        ctx.restore();
      }

      if (enemy.hp < enemy.maxHp && !enemy.isBoss) {
        const bw = enemy.radius * 2.1;
        const bx = enemy.x - bw / 2;
        const by = enemy.y - enemy.radius - 14;
        ctx.fillStyle = '#09070e';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
        ctx.fillStyle = enemy.isElite ? '#ffe066' : '#ff4769';
        ctx.fillRect(bx, by, bw * Math.max(0, enemy.hp / enemy.maxHp), 3);
      }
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
      scale: 2.15,
      nowSec,
      pouncing: this.cat.pounceTimer > 0,
      speechText: this.cat.speechText,
      blinkPhase: 0.7
    });

    // 10. 玩家角色（动态披风 + 3/4侧身呼吸跨步 + 独立持械瞄准与后坐火花）
    const hero = this.getHeroConfig();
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
      ringColor: (this.player.hurtRageTimer ?? 0) > 0 ? 'rgba(255, 71, 105, 0.85)' : 'rgba(123, 245, 255, 0.35)'
    });

    // 10.4 守誓举盾（骑士专属技能）：朝向瞄准方向的弧形圣银盾
    if (this.heroGuardTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.heroGuardTimer * 4);
      ctx.strokeStyle = '#7bf5ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 34, this.player.aimAngle - 1.75, this.player.aimAngle + 1.75);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, 34, this.player.aimAngle - 1.6, this.player.aimAngle + 1.6);
      ctx.stroke();
      ctx.restore();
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

    const hpW = 46;
    const hpX = this.player.x - hpW / 2;
    const hpY = this.player.y + 28;
    ctx.fillStyle = '#09070e';
    ctx.fillRect(hpX - 1, hpY - 1, hpW + 2, 7);
    ctx.fillStyle = '#332944';
    ctx.fillRect(hpX, hpY, hpW, 5);
    ctx.fillStyle = '#ff4769';
    ctx.fillRect(hpX, hpY, hpW * Math.max(0, this.player.hp / this.player.maxHp), 5);

    // 11. 弹幕投射物
    for (const p of this.projectiles) {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.38)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 6, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      const spd = Math.hypot(p.vx, p.vy) || 1;
      ctx.save();
      ctx.strokeStyle = p.trailColor;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / spd) * 16, p.y - (p.vy / spd) * 16);
      ctx.stroke();
      ctx.restore();

      drawPixelSprite(ctx, p.spriteId, p.x, p.y, p.scale, false, false, p.angle);
    }

    // 11.5 敌方高亮弹幕（高对比白芯红/紫/冰霜外框，清晰可躲）
    for (const ep of this.enemyProjectiles) {
      ctx.save();
      ctx.translate(ep.x, ep.y);
      ctx.rotate(ep.angle);
      if (ep.style === 'scythe') {
        ctx.strokeStyle = '#dc8cff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 3, -Math.PI * 0.65, Math.PI * 0.4);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (ep.style === 'frost') {
        ctx.fillStyle = '#110c1e';
        ctx.fillRect(-ep.radius - 2, -ep.radius * 0.65 - 2, ep.radius * 2 + 4, ep.radius * 1.3 + 4);
        ctx.fillStyle = '#7bf5ff';
        ctx.fillRect(-ep.radius, -ep.radius * 0.65, ep.radius * 2, ep.radius * 1.3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-ep.radius * 0.5, -ep.radius * 0.3, ep.radius, ep.radius * 0.6);
      } else if (ep.style === 'bone') {
        ctx.fillStyle = '#110c1e';
        ctx.fillRect(-ep.radius - 2, -3.5, ep.radius * 2 + 4, 7);
        ctx.fillStyle = '#ff4769';
        ctx.fillRect(-ep.radius, -2.5, ep.radius * 2, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-ep.radius * 0.65, -1.2, ep.radius * 1.3, 2.4);
      } else {
        ctx.fillStyle = '#110c1e';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff4769';
        ctx.beginPath();
        ctx.arc(0, 0, ep.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-1.5, -1.5, ep.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 12. 闪电链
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

    // 13. 像素粒子
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 14. 伤害飘字
    ctx.font = '900 13px "Press Start 2P", "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(ft.x), Math.round(ft.y));
      ctx.scale(ft.scale, ft.scale);
      ctx.fillStyle = '#09070e';
      ctx.fillText(ft.text, 2, 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // 14.8 主角周身柔和暖琥珀提灯/烛光光晕 + 主题专属飘浮氛围粒子（A+C 氛围签名）
    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2 + this.camOffsetY);
    ctx.scale(this.worldScale, this.worldScale);
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(-this.camY + shakeY));
    const lanternFlicker = 1 + Math.sin(nowSec * 9.5) * 0.04;
    const heroGlow = ctx.createRadialGradient(
      this.player.x,
      this.player.y - 2,
      6,
      this.player.x,
      this.player.y - 2,
      105 * lanternFlicker
    );
    heroGlow.addColorStop(0, theme === 'ossuary' ? 'rgba(143, 230, 232, 0.14)' : 'rgba(230, 188, 106, 0.16)');
    heroGlow.addColorStop(0.55, 'rgba(230, 188, 106, 0.05)');
    heroGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = heroGlow;
    ctx.beginPath();
    ctx.arc(this.player.x, this.player.y - 2, 105 * lanternFlicker, 0, Math.PI * 2);
    ctx.fill();

    const ambientColor =
      theme === 'ossuary'
        ? '#b8e8f2'
        : theme === 'abyss'
        ? '#e88b45'
        : theme === 'rift'
        ? '#8fe6e8'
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
    ctx.restore();

    // 15. 冷峻板岩柔和暗角
    const grad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.34,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.8
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(8, 12, 17, 0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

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
    // 暖光扩散到地面
    const grad = ctx.createRadialGradient(x, y + 6, 4, x, y + 6, 56 * flicker);
    grad.addColorStop(0, `rgba(${glowRgb}, ${0.26 * flicker})`);
    grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y + 6, 56 * flicker, 0, Math.PI * 2);
    ctx.fill();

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

  private renderRoomWallsAndDoors(
    ctx: CanvasRenderingContext2D,
    room: RoomData,
    wallPal: ThemeWallPalette,
    nowSec: number
  ): void {
    const hw = room.width / 2;
    const hh = room.height / 2;
    const wt = WALL_THICKNESS;

    // 共用立体城墙与壁挂火把（北门开启时避开北门区域）
    this.renderDetailedWalls(ctx, room.width, room.height, wallPal, nowSec, room.doors.up ? [0] : []);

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
        iconText = '🔒';
      } else if (nType === 'boss') {
        frameColor = '#ff4769';
        iconText = '☠';
      } else if (nType === 'cursed') {
        frameColor = '#8c3dd9';
        iconText = '⚠';
      } else if (revealed && nType === 'treasure') {
        frameColor = '#ffe066';
        iconText = '🎁';
      } else if (revealed && nType === 'shrine') {
        frameColor = '#44f5ad';
        iconText = '🍖';
      } else if (revealed && nType === 'altar') {
        frameColor = '#c77dff';
        iconText = '🕯';
      } else if (revealed && nType === 'cat_den') {
        frameColor = '#ff94ad';
        iconText = '🐾';
      } else if (revealed && nType === 'shop') {
        frameColor = '#7bf5ff';
        iconText = '$';
      } else if (revealed && nType === 'secret') {
        frameColor = '#dc8cff';
        iconText = '?';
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

      // 门洞深邃通道底色
      ctx.fillStyle = room.cleared ? '#0e0b18' : '#260d15';
      ctx.fillRect(d.x, d.y, d.w, d.h);

      // 内框发光描边
      ctx.strokeStyle = room.cleared ? frameColor : '#ff4769';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);

      if (!room.cleared) {
        // 战斗封门：带横梁与铆钉的重型红光铁栅
        ctx.fillStyle = '#4a1826';
        ctx.fillRect(d.x + 2, d.y + 2, d.w - 4, d.h - 4);
        if (d.dir === 'up' || d.dir === 'down') {
          ctx.fillStyle = '#ff4769';
          for (let bx = d.x + 11; bx < d.x + d.w - 8; bx += 15) {
            ctx.fillRect(bx, d.y + 3, 4, d.h - 6);
            ctx.fillStyle = '#ffb3c1';
            ctx.fillRect(bx + 1, d.y + 3, 1, d.h - 6);
            ctx.fillStyle = '#ff4769';
          }
          ctx.fillStyle = '#2b2640';
          ctx.fillRect(d.x + 2, d.y + d.h / 2 - 3, d.w - 4, 6);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(d.x + d.w / 2 - 4, d.y + d.h / 2 - 4, 8, 8);
        } else {
          ctx.fillStyle = '#ff4769';
          for (let by = d.y + 11; by < d.y + d.h - 8; by += 15) {
            ctx.fillRect(d.x + 3, by, d.w - 6, 4);
            ctx.fillStyle = '#ffb3c1';
            ctx.fillRect(d.x + 3, by + 1, d.w - 6, 1);
            ctx.fillStyle = '#ff4769';
          }
          ctx.fillStyle = '#2b2640';
          ctx.fillRect(d.x + d.w / 2 - 3, d.y + 2, 6, d.h - 4);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(d.x + d.w / 2 - 4, d.y + d.h / 2 - 4, 8, 8);
        }
      } else {
        // 门开启时提示特殊房间图标；未探索的房间只显示问号
        const label = iconText || (!neighbor?.visited ? '?' : '');
        if (label) {
          ctx.save();
          ctx.font = '900 14px "Noto Sans SC", sans-serif';
          ctx.fillStyle = label === '?' ? '#aab8d4' : frameColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, d.x + d.w / 2, d.y + d.h / 2);
          ctx.restore();
        }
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
      const x = box.x - box.w / 2;
      const y = box.y - box.h / 2;

      // 柔和落地投影
      ctx.fillStyle = 'rgba(8, 6, 16, 0.55)';
      ctx.fillRect(x + 3, y + 6, box.w, box.h - 2);

      if (box.kind === 'brazier') {
        const glowRgb = wallPal.torchFlame === 'soul' ? '76, 201, 240' : '255, 158, 44';
        const grad = ctx.createRadialGradient(box.x, box.y - 2, 6, box.x, box.y - 2, 66 * flicker);
        grad.addColorStop(0, `rgba(${glowRgb}, ${0.28 * flicker})`);
        grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(box.x, box.y - 2, 66 * flicker, 0, Math.PI * 2);
        ctx.fill();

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
    for (const trap of room.traps) {
      const x = trap.x - trap.w / 2;
      const y = trap.y - trap.h / 2;
      const state = room.cleared ? 'retracted' : this.getSpikeState(trap.phaseOffset);

      // 铸铁凹槽底座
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
      if (!room.eventUsed) {
        ctx.fillStyle = `rgba(199, 125, 255, ${0.18 * pulse})`;
        ctx.beginPath();
        ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 140, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 42, nowSec * 0.8, nowSec * 0.8 + Math.PI * 1.6);
        ctx.stroke();
      }
      // 双层黑曜石阶梯祭坛
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(-34, -22, 68, 48);
      ctx.fillStyle = '#2b2042';
      ctx.fillRect(-30, -18, 60, 40);
      ctx.fillStyle = '#432e66';
      ctx.fillRect(-24, -14, 48, 30);
      // 祭坛红帷幔
      ctx.fillStyle = room.eventUsed ? '#39324a' : '#780e2e';
      ctx.fillRect(-14, -12, 28, 28);
      ctx.fillStyle = room.eventUsed ? '#544a6b' : '#c9184a';
      ctx.fillRect(-10, -10, 20, 22);
      // 四角小蜡烛
      for (const [cx, cy] of [[-26, -14], [26, -14], [-26, 16], [26, 16]]) {
        ctx.fillStyle = '#e8f1ff';
        ctx.fillRect(cx - 2, cy - 5, 4, 6);
        if (!room.eventUsed) {
          ctx.fillStyle = '#ff9e2c';
          ctx.fillRect(cx - 2, cy - 9, 4, 4);
          ctx.fillStyle = '#ffe066';
          ctx.fillRect(cx - 1, cy - 8, 2, 2);
        }
      }
      // 中央悬浮暗影晶核
      if (!room.eventUsed) {
        const hover = Math.sin(nowSec * 4) * 3;
        ctx.fillStyle = '#dc8cff';
        ctx.fillRect(-6, -10 + hover, 12, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3, -8 + hover, 5, 8);
      }

      if (!room.eventUsed) {
        ctx.save();
        ctx.font = '900 12px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#e0aaff';
        ctx.textAlign = 'center';
        ctx.fillText('🕯️ 走近触发暗影契约', 0, -34);
        ctx.restore();
      }
    } else if (room.type === 'cat_den') {
      // 编织竹篮暖心猫窝 + 毛线球 + 小鱼干碗 + 摇尾长老猫猫
      this.renderCatNestProp(ctx, 0, 4);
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
        ctx.fillStyle = '#ffe066';
        ctx.textAlign = 'center';
        ctx.fillText('🐾 走近打招呼', 0, -38);
        ctx.restore();
      }
    } else if (room.type === 'shop') {
      // 赎罪黑市木摊 + 红金棚顶 + 暖灯笼 + 流浪猫商
      ctx.fillStyle = 'rgba(8, 6, 16, 0.48)';
      ctx.fillRect(-44, -18, 92, 46);
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(-46, -24, 92, 44);
      ctx.fillStyle = '#522c1f';
      ctx.fillRect(-44, -22, 88, 40);
      ctx.fillStyle = '#1a4c5c';
      ctx.fillRect(-40, -14, 80, 26);
      ctx.fillStyle = '#e39a24';
      ctx.fillRect(-40, 10, 80, 3);
      // 摊位上的小商品光点
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(-28, -4, 10, 10);
      ctx.fillStyle = '#44f5ad';
      ctx.fillRect(-5, -4, 10, 10);
      ctx.fillStyle = '#7bf5ff';
      ctx.fillRect(18, -4, 10, 10);
      // 猫商在柜台后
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
      if (!room.eventUsed) {
        ctx.save();
        ctx.font = '900 12px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#7bf5ff';
        ctx.textAlign = 'center';
        ctx.fillText('🪙 走近交易（消耗金币）', 0, -56);
        ctx.restore();
      }
    } else if (room.type === 'secret') {
      // 隐秘暗室星眼石阵
      const pulse = 0.85 + Math.sin(nowSec * 3.5) * 0.15;
      ctx.save();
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
      ctx.restore();
    } else if (room.type === 'cursed') {
      // 渎神密室：裂开的献祭石台 + 紫色血纹
      const pulse = 0.8 + Math.sin(nowSec * 2.4) * 0.2;
      ctx.fillStyle = 'rgba(140, 61, 217, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 70 * pulse, 38 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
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
  }

  private renderCatNestProp(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(x, y);
    // 垫在柳条筐下的暗褐磨损旧麻布毯
    ctx.fillStyle = 'rgba(42, 34, 28, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-2, 4, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // 落地阴影
    ctx.fillStyle = 'rgba(6, 10, 14, 0.58)';
    ctx.beginPath();
    ctx.ellipse(2, 7, 39, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // 暗褐柳条编织圆筐（深沉做旧，告别鲜艳糖果色）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(0, 3, 39, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#402c1e';
    ctx.beginPath();
    ctx.ellipse(0, 2, 37, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#634631';
    ctx.beginPath();
    ctx.ellipse(0, -1, 35, 18.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a684a';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // 内部温暖旧羊皮灰褐毛毯（末世里唯一柔软的小角落）
    ctx.fillStyle = '#5c4b41';
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d695a';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 25, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5a38e';
    ctx.beginPath();
    ctx.ellipse(0, -0.5, 18, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 粗陶土碗 + 烤焦小鱼干（替换亮蓝塑料碗）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(42, 8, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f3c30';
    ctx.beginPath();
    ctx.ellipse(42, 7.5, 8.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7d624d';
    ctx.beginPath();
    ctx.ellipse(42, 5.5, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(42, 5.5, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4a36e';
    ctx.fillRect(38, 4, 8, 2.4);
    ctx.fillStyle = '#8c6e42';
    ctx.fillRect(36, 3.5, 2.5, 3.5);
    ctx.fillRect(45.5, 3, 2, 4);
    // 低饱和暗绯旧毛线球 + 拖出细线
    ctx.strokeStyle = '#9e4e59';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-36, 11);
    ctx.quadraticCurveTo(-28, 20, -19, 16);
    ctx.stroke();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.arc(-40, 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e242e';
    ctx.beginPath();
    ctx.arc(-40, 10.5, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8c3846';
    ctx.beginPath();
    ctx.arc(-41, 9.2, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c48f96';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-43.5, 8);
    ctx.lineTo(-37.5, 12);
    ctx.moveTo(-42.5, 12);
    ctx.lineTo(-38, 7.5);
    ctx.stroke();
    ctx.restore();
  }

  private renderStagePortal(ctx: CanvasRenderingContext2D, nowSec: number): void {
    const pulse = 1 + Math.sin(nowSec * 5) * 0.08;
    ctx.save();
    // 圆形石砌符文基座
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

    // 深邃星渊漩涡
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

    ctx.font = '900 12px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#ffe066';
    ctx.textAlign = 'center';
    ctx.fillText('🌀 前往下一层', 0, -49);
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
    const cx = stick ? stick.startX : defaultX;
    const cy = stick ? stick.startY : defaultY;
    const s = Math.max(0.75, Math.min(1.35, this.settings.stickScale));
    const baseRadius = (this.viewH <= 520 ? 36 : 42) * s;
    const knobRadius = (this.viewH <= 520 ? 14 : 16) * s;

    ctx.save();
    ctx.globalAlpha = stick ? Math.min(1, this.settings.stickOpacity + 0.45) : this.settings.stickOpacity;
    ctx.fillStyle = ringFill;
    ctx.strokeStyle = knobColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    let kx = cx;
    let ky = cy;
    if (stick) {
      const dx = stick.currX - stick.startX;
      const dy = stick.currY - stick.startY;
      const dist = Math.hypot(dx, dy);
      const clamp = Math.min(dist, baseRadius);
      if (dist > 0) {
        kx = cx + (dx / dist) * clamp;
        ky = cy + (dy / dist) * clamp;
      }
    }

    ctx.fillStyle = knobColor;
    ctx.beginPath();
    ctx.arc(kx, ky, knobRadius, 0, Math.PI * 2);
    ctx.fill();

    if (!stick) {
      ctx.font = '700 11px "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + 4);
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
    }
  ): void {
    const scaleRatio = opts.scale / 2.45;
    const speed = Math.hypot(opts.vx, opts.vy);
    const isMoving = speed > 5;
    const heroFrame = ((Math.floor(opts.animTimer) % 2) + 2) % 2;

    // 呼吸与跨步小跃动 + 前倾角度
    const breath = Math.sin(opts.nowSec * 3.4 + opts.x * 0.02);
    const stride = isMoving ? Math.sin(opts.animTimer * 2.1) : 0;
    const heroBob = isMoving
      ? -Math.abs(Math.sin(opts.animTimer * 2.1)) * 4 * scaleRatio
      : breath * 1.3 * scaleRatio;
    const lean = isMoving ? Math.max(-0.12, Math.min(0.12, opts.vx / 1600)) : 0;
    const heroTilt = lean + (isMoving ? stride * 0.045 : 0);
    const squashBase = isMoving ? Math.sin(opts.animTimer * 4.2) * 0.055 : breath * 0.022;
    const recoilSquash = opts.recoil * 0.08;
    const heroSquashX = 1 + squashBase + recoilSquash;
    const heroSquashY = 1 - squashBase - recoilSquash * 0.8;

    // 开火瞬间的身体微幅后坐力
    const kickX = opts.recoil > 0 ? -Math.cos(opts.aimAngle) * opts.recoil * 3.2 * scaleRatio : 0;
    const kickY = opts.recoil > 0 ? -Math.sin(opts.aimAngle) * opts.recoil * 2.2 * scaleRatio : 0;
    const drawX = opts.x + kickX;
    const drawY = opts.y + heroBob + kickY;

    if (opts.showRing) {
      ctx.strokeStyle = opts.ringColor ?? 'rgba(123, 245, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(opts.x, opts.y + 21 * scaleRatio, 18 * scaleRatio, 8 * scaleRatio, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 随跳跃缩放的地面阴影
    const shadowScale = isMoving ? Math.max(0.78, 1 - Math.abs(heroBob) * 0.04) : 1;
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

    // 1) 身后动态披风/围巾
    this.renderFlowingCape(ctx, drawX, drawY, opts.facing, opts.vx, opts.vy, opts.hero.id, opts.nowSec, scaleRatio);

    // 2) 3/4 侧身主角精灵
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

    // 3) 独立手持瞄准武器与开火火花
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
    const catFrame = ((Math.floor(opts.animTimer) % 2) + 2) % 2;
    const catSprite: SpriteId =
      opts.variant === 'orange_tabby'
        ? catFrame === 0
          ? 'cat_orange_0'
          : 'cat_orange_1'
        : catFrame === 0
        ? 'cat_tabby_0'
        : 'cat_tabby_1';
    const catMoving = Math.hypot(opts.vx, opts.vy) > 15;
    const catBob = catMoving
      ? -Math.abs(Math.sin(opts.animTimer * 2.1)) * 3.5 * scaleRatio
      : Math.sin(opts.nowSec * 3.8 + (opts.blinkPhase ?? 0)) * 1.1 * scaleRatio;
    const catTilt = catMoving ? Math.max(-0.1, Math.min(0.1, opts.vx / 1500)) : 0;
    const squashX = opts.pouncing ? 1.16 : 1 + (catMoving ? Math.sin(opts.animTimer * 4.2) * 0.04 : 0);
    const squashY = opts.pouncing ? 0.88 : 1 - (catMoving ? Math.sin(opts.animTimer * 4.2) * 0.04 : 0);
    const drawY = opts.y + catBob;

    const shadowScale = catMoving ? Math.max(0.8, 1 - Math.abs(catBob) * 0.04) : 1;
    // 觉醒「叛逆喵裔之眷」共鸣时脚底绽放金色神印光环
    if (this.phase === 'playing' && this.isCatResonanceActive()) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.62 + Math.sin(opts.nowSec * 6) * 0.2})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(opts.x, opts.y + 15 * scaleRatio, 17 * scaleRatio, 8 * scaleRatio, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(10, 8, 18, 0.45)';
    ctx.beginPath();
    ctx.ellipse(opts.x, opts.y + 15 * scaleRatio, 12 * scaleRatio * shadowScale, 5 * scaleRatio * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1) 身后动态摇摆虎斑长尾
    this.renderCatTail(ctx, opts.x, drawY, opts.facing, opts.variant, catMoving, opts.nowSec, opts.animTimer, scaleRatio);

    // 2) 猫猫本体精灵
    drawPixelSprite(
      ctx,
      catSprite,
      opts.x,
      drawY,
      opts.scale,
      opts.facing < 0,
      false,
      catTilt,
      squashX,
      squashY
    );

    // 3) 偶尔自然闭眼眨眼（每 4.2 秒眨一次 0.14 秒）
    const blinkCycle = (opts.nowSec + (opts.blinkPhase ?? 0)) % 4.2;
    if (blinkCycle > 4.06 && !opts.pouncing) {
      const furColor = opts.variant === 'orange_tabby' ? '#ff9e2c' : '#d4c3b0';
      const eyeYOffset = (catFrame === 0 ? -2.0 : -1.0) * opts.scale;
      const eyeXOffset = 4.5 * opts.scale;
      ctx.save();
      ctx.translate(opts.x, drawY);
      ctx.rotate(catTilt);
      ctx.fillStyle = furColor;
      ctx.fillRect(-eyeXOffset - 1.5 * opts.scale, eyeYOffset - 1.1 * opts.scale, 3 * opts.scale, 2.4 * opts.scale);
      ctx.fillRect(eyeXOffset - 1.5 * opts.scale, eyeYOffset - 1.1 * opts.scale, 3 * opts.scale, 2.4 * opts.scale);
      ctx.fillStyle = '#110c1e';
      ctx.fillRect(-eyeXOffset - 1.1 * opts.scale, eyeYOffset + 0.1 * opts.scale, 2.2 * opts.scale, 0.75 * opts.scale);
      ctx.fillRect(eyeXOffset - 1.1 * opts.scale, eyeYOffset + 0.1 * opts.scale, 2.2 * opts.scale, 0.75 * opts.scale);
      ctx.restore();
    }

    if (opts.speechText) {
      ctx.save();
      ctx.font = '700 11px "Noto Sans SC", sans-serif';
      const tw = ctx.measureText(opts.speechText).width + 12;
      // 向猫背后微微偏移并抬高，避免遮挡主角头顶
      const bubbleCx = opts.x - opts.facing * 18;
      const bx = bubbleCx - tw / 2;
      const by = opts.y - 46 * scaleRatio;
      ctx.fillStyle = 'rgba(20, 16, 31, 0.94)';
      ctx.fillRect(bx, by, tw, 19);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, tw, 19);
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = 'center';
      ctx.fillText(opts.speechText, bubbleCx, by + 13.5);
      ctx.restore();
    }
  }

  // === 星烬营地大厅渲染 ===
  private renderLobby(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    const wallPal = THEME_WALL_PALETTES.crypt;
    const nowSec = performance.now() / 1000;
    const flicker = 0.88 + Math.sin(nowSec * 9) * 0.12;

    ctx.fillStyle = wallPal.voidBg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const lobbyW = 920;
    const lobbyH = 600;
    const hw = lobbyW / 2;
    const hh = lobbyH / 2;

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2 + this.camOffsetY);
    ctx.scale(this.worldScale, this.worldScale);
    ctx.translate(Math.round(-this.camX), Math.round(-this.camY));

    // 1. 营地石砖地面
    let pattern = this.groundPatterns.get('crypt');
    if (!pattern) {
      const created = ctx.createPattern(getGroundTileCanvas('crypt'), 'repeat');
      if (created) {
        this.groundPatterns.set('crypt', created);
        pattern = created;
      }
    }
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(-hw, -hh, lobbyW, lobbyH);
    }

    // 1.5 末日废墟焦土、深邃裂地断缝、坍塌瓦砾堆、尖木桩防线与枯黄荒草（最后的幸存地气质）
    // 多层柔和不规则灰烬薄斑（去生硬大黑椭圆感）
    const ashPatches = [
      { x: -120, y: 120, rx: 115, ry: 48, r: 0.18, c: 'rgba(14, 18, 22, 0.22)' },
      { x: -85, y: 100, rx: 68, ry: 34, r: -0.25, c: 'rgba(18, 17, 15, 0.18)' },
      { x: 195, y: 40, rx: 105, ry: 42, r: -0.14, c: 'rgba(16, 18, 20, 0.20)' },
      { x: -320, y: -140, rx: 92, ry: 44, r: 0.22, c: 'rgba(20, 19, 18, 0.22)' },
      { x: 330, y: -120, rx: 88, ry: 38, r: -0.18, c: 'rgba(12, 16, 20, 0.20)' }
    ];
    for (const ap of ashPatches) {
      ctx.save();
      ctx.translate(ap.x, ap.y);
      ctx.rotate(ap.r);
      ctx.fillStyle = ap.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, ap.rx, ap.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 裂地石缝
    ctx.strokeStyle = 'rgba(8, 11, 14, 0.8)';
    ctx.lineWidth = 2.4;
    const drawCrack = (pts: Array<[number, number]>) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    };
    drawCrack([[-390, -20], [-340, -10], [-305, 18], [-270, 8]]);
    drawCrack([[130, 150], [175, 130], [210, 146], [238, 128]]);
    drawCrack([[-135, 190], [-100, 170], [-65, 185], [-40, 162]]);
    drawCrack([[210, -85], [250, -68], [285, -78]]);
    // 四角坍塌碎石瓦砾堆
    const rubbleClusters = [
      { cx: -420, cy: -210, s: 1 },
      { cx: 418, cy: -185, s: 0.9 },
      { cx: -425, cy: 145, s: 1.05 },
      { cx: 422, cy: 235, s: 0.95 },
      { cx: -145, cy: -268, s: 0.75 },
      { cx: 295, cy: -275, s: 0.8 }
    ];
    for (const rc of rubbleClusters) {
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(rc.cx - 16 * rc.s, rc.cy - 6 * rc.s, 32 * rc.s, 14 * rc.s);
      ctx.fillStyle = '#33404b';
      ctx.fillRect(rc.cx - 14 * rc.s, rc.cy - 5 * rc.s, 14 * rc.s, 9 * rc.s);
      ctx.fillStyle = '#495866';
      ctx.fillRect(rc.cx - 12 * rc.s, rc.cy - 5 * rc.s, 10 * rc.s, 3 * rc.s);
      ctx.fillStyle = '#29333c';
      ctx.fillRect(rc.cx + 2 * rc.s, rc.cy - 3 * rc.s, 12 * rc.s, 9 * rc.s);
      ctx.fillStyle = '#586978';
      ctx.fillRect(rc.cx - 3 * rc.s, rc.cy - 10 * rc.s, 9 * rc.s, 7 * rc.s);
    }
    // 东西两侧真·幸存者斜刺拒马防线（交叉木桩 + 绑麻绳横梁，告别一排棕色小方块）
    for (const side of [-1, 1]) {
      for (const cy of [-62, 72]) {
        const bx = side * 428;
        ctx.fillStyle = 'rgba(6, 10, 14, 0.48)';
        ctx.beginPath();
        ctx.ellipse(bx, cy + 20, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // 纵横木梁
        ctx.strokeStyle = '#0c1015';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(bx, cy - 22);
        ctx.lineTo(bx, cy + 22);
        ctx.stroke();
        ctx.strokeStyle = '#523826';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, cy - 22);
        ctx.lineTo(bx, cy + 22);
        ctx.stroke();
        // 三根交叉斜尖木刺指向外侧
        for (const oy of [-14, 0, 14]) {
          ctx.strokeStyle = '#0c1015';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(bx - side * 12, cy + oy - 4);
          ctx.lineTo(bx + side * 16, cy + oy + 4);
          ctx.stroke();
          ctx.strokeStyle = '#6e4c34';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(bx - side * 12, cy + oy - 4);
          ctx.lineTo(bx + side * 14, cy + oy + 3.5);
          ctx.stroke();
          // 浅色削尖木刺端
          ctx.fillStyle = '#b59472';
          ctx.fillRect(bx + side * 12 - 1, cy + oy + 2, 3, 2.5);
        }
        // 麻绳交叉绑结
        ctx.fillStyle = '#a8906d';
        ctx.fillRect(bx - 2, cy - 16, 4, 3);
        ctx.fillRect(bx - 2, cy - 2, 4, 3);
        ctx.fillRect(bx - 2, cy + 12, 4, 3);
      }
    }
    // 枯黄/灰苔荒草与散落旧残页
    const tufts: Array<[number, number]> = [
      [-155, 82], [-345, -145], [148, 228], [345, -92], [-72, -165], [182, 42], [-290, 165], [220, 210]
    ];
    for (const [gx, gy] of tufts) {
      ctx.fillStyle = '#4f5438';
      ctx.fillRect(gx - 4, gy, 2, 5);
      ctx.fillRect(gx, gy - 2, 2, 7);
      ctx.fillRect(gx + 3, gy + 1, 2, 4);
      ctx.fillStyle = '#7d7850';
      ctx.fillRect(gx, gy - 2, 2, 2);
    }
    for (const [px, py, rot] of [[-125, -45, 0.3], [140, 118, -0.4], [-310, 88, 0.6], [70, 200, -0.2]]) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-6, -4, 12, 9);
      ctx.fillStyle = '#c4b69c';
      ctx.fillRect(-5, -3, 10, 7);
      ctx.fillStyle = '#70624c';
      ctx.fillRect(-3, -1, 6, 1);
      ctx.fillRect(-3, 1, 4, 1);
      ctx.restore();
    }

    // 2. 立体石砌营地城墙、壁挂火把、干枯藤蔓与残破战旗
    this.renderDetailedWalls(ctx, lobbyW, lobbyH, wallPal, nowSec, [0, 155]);

    // 墙面自然垂落的干枯灰绿藤蔓（末日风蚀感）
    const drawIvy = (ix: number, iy: number, len: number) => {
      for (let k = 0; k < len; k++) {
        const lx = ix + Math.sin(k * 1.4 + ix) * 3;
        const ly = iy + k * 7;
        ctx.fillStyle = '#1f261f';
        ctx.fillRect(lx - 4, ly, 8, 6);
        ctx.fillStyle = k % 2 === 0 ? '#3a4233' : '#57573f';
        ctx.fillRect(lx - 3, ly, 6, 4);
        if (k % 3 === 0) {
          ctx.fillStyle = '#7a7052';
          ctx.fillRect(lx - 2, ly, 3, 2);
        }
      }
    };
    drawIvy(-370, -hh - 14, 5);
    drawIvy(-165, -hh - 16, 4);
    drawIvy(220, -hh - 16, 5);
    drawIvy(352, -hh - 14, 4);

    // 北墙褪色撕裂的暗绯旧战旗
    for (const bx of [-110, 108]) {
      ctx.fillStyle = 'rgba(6, 10, 14, 0.45)';
      ctx.fillRect(bx - 12, -hh - 18, 26, 36);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(bx - 14, -hh - 22, 28, 34);
      ctx.fillStyle = '#5c412d';
      ctx.fillRect(bx - 16, -hh - 23, 32, 4);
      ctx.fillStyle = '#a88a54';
      ctx.fillRect(bx - 17, -hh - 23, 3, 4);
      ctx.fillRect(bx + 14, -hh - 23, 3, 4);
      ctx.fillStyle = '#3b1822';
      ctx.fillRect(bx - 12, -hh - 19, 24, 26);
      ctx.fillStyle = '#5e2432';
      ctx.fillRect(bx - 9, -hh - 17, 18, 20);
      // 暗金残缺星烬十字
      ctx.fillStyle = '#b89150';
      ctx.fillRect(bx - 2, -hh - 13, 4, 13);
      ctx.fillRect(bx - 6, -hh - 8, 12, 3.5);
      // 撕裂破损底角
      ctx.fillStyle = '#3b1822';
      ctx.fillRect(bx - 12, -hh + 7, 7, 8);
      ctx.fillRect(bx + 5, -hh + 7, 7, 6);
      ctx.fillStyle = '#1b242c';
      ctx.fillRect(bx - 2, -hh + 2, 5, 6);
    }

    // 墙角精雕营地设施（拱顶修道院经架 / 立体透视木桶堆 / 锻铁武器盾牌架 / 破损补给箱与麻袋）
    // 左上角：哥特尖拱修道院旧经架 (-415, -248)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-415, -230, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawBookArch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(-444 + inset, -232);
      ctx.lineTo(-444 + inset, -270);
      ctx.quadraticCurveTo(-415, -294 + inset, -386 - inset, -270);
      ctx.lineTo(-386 - inset, -232);
      ctx.closePath();
    };
    ctx.fillStyle = '#0c1015';
    drawBookArch(-2);
    ctx.fill();
    ctx.fillStyle = '#3d2b20';
    drawBookArch(0);
    ctx.fill();
    ctx.strokeStyle = '#6e523d';
    ctx.lineWidth = 1.5;
    drawBookArch(1);
    ctx.stroke();
    ctx.fillStyle = '#1b1410';
    ctx.fillRect(-438, -268, 46, 12);
    ctx.fillRect(-438, -252, 46, 13);
    // 木隔板与倾斜歪倒古卷
    ctx.fillStyle = '#52392b';
    ctx.fillRect(-440, -255, 50, 3);
    ctx.fillRect(-440, -239, 50, 3);
    const bookCols = ['#5e2a34', '#3b4a59', '#3f5247', '#8c7250', '#4a3d4f', '#6b4e38'];
    for (let i = 0; i < 6; i++) {
      if (i === 2) continue;
      ctx.save();
      ctx.translate(-434 + i * 7.2, -256);
      if (i === 4) ctx.rotate(0.24);
      ctx.fillStyle = bookCols[i];
      ctx.fillRect(0, -10 - (i % 2) * 2, 5, 10 + (i % 2) * 2);
      ctx.fillStyle = 'rgba(230, 188, 106, 0.25)';
      ctx.fillRect(1, -9, 1.2, 8);
      ctx.restore();
      ctx.save();
      ctx.translate(-434 + i * 7.2, -240);
      if (i === 1) ctx.rotate(-0.2);
      ctx.fillStyle = bookCols[(i + 3) % 6];
      ctx.fillRect(0, -9 - ((i + 1) % 2) * 2, 5, 9 + ((i + 1) % 2) * 2);
      ctx.restore();
    }
    // 右角细蛛网 + 顶檐滴蜡微火 + 地上摊开残书
    ctx.strokeStyle = 'rgba(214, 207, 194, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-396, -267);
    ctx.lineTo(-389, -260);
    ctx.moveTo(-392, -267);
    ctx.lineTo(-389, -264);
    ctx.stroke();
    ctx.fillStyle = '#d9cfbc';
    ctx.fillRect(-434, -281, 4, 6);
    this.renderPixelFlame(ctx, -432, -285, 0.34, nowSec, 3.2, 'fire');
    ctx.fillStyle = '#c4b69c';
    ctx.fillRect(-409, -230, 14, 5);
    ctx.fillStyle = '#70624c';
    ctx.fillRect(-402, -230, 1.5, 5);

    // 右上角：立体透视铁箍酒桶堆 + 地面黄铜提灯 (408, -242)
    const drawBarrel = (bx: number, by: number, scale = 1) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(2, 13, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#4f3524';
      ctx.beginPath();
      ctx.roundRect(-9.5, -9, 19, 20, 5);
      ctx.fill();
      // 竖木板明暗条纹
      ctx.fillStyle = '#6e4c34';
      ctx.fillRect(-7, -8, 4, 18);
      ctx.fillStyle = '#3b271a';
      ctx.fillRect(3, -8, 4, 18);
      // 顶盖椭圆木面
      ctx.fillStyle = '#7d5a3f';
      ctx.beginPath();
      ctx.ellipse(0, -9, 9.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b271a';
      ctx.lineWidth = 1;
      ctx.stroke();
      // 上下锻铁箍圈与铆钉
      ctx.fillStyle = '#39424a';
      ctx.fillRect(-10, -4, 20, 2.8);
      ctx.fillRect(-10, 5, 20, 2.8);
      ctx.fillStyle = '#8c7250';
      ctx.fillRect(-6, -3.5, 2, 1.8);
      ctx.fillRect(4, 5.5, 2, 1.8);
      ctx.restore();
    };
    drawBarrel(394, -238, 0.96);
    drawBarrel(421, -234, 1.02);
    drawBarrel(407, -258, 0.92);
    // 桶旁地面小黄铜风灯（柔和微光）
    const lntGrad = ctx.createRadialGradient(382, -222, 2, 382, -222, 28 * flicker);
    lntGrad.addColorStop(0, `rgba(230, 188, 106, ${0.24 * flicker})`);
    lntGrad.addColorStop(1, 'rgba(230, 188, 106, 0)');
    ctx.fillStyle = lntGrad;
    ctx.beginPath();
    ctx.arc(382, -222, 28 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(378, -227, 8, 10);
    ctx.fillStyle = '#8c7250';
    ctx.fillRect(379, -226, 6, 2);
    ctx.fillRect(379, -219, 6, 2);
    ctx.fillStyle = '#e8c474';
    ctx.fillRect(380, -224, 4, 5);

    // 右下角：A 字锻铁武器架 + 锈重剑 / 长柄缚布矛 / 暗绯残十字鸢形盾 (404, 162)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(404, 174, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // 锻铁 A 字横架
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(382, 172);
    ctx.lineTo(388, 138);
    ctx.moveTo(426, 172);
    ctx.lineTo(420, 138);
    ctx.moveTo(380, 158);
    ctx.lineTo(428, 158);
    ctx.stroke();
    ctx.strokeStyle = '#4e5861';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(382, 172);
    ctx.lineTo(388, 138);
    ctx.moveTo(426, 172);
    ctx.lineTo(420, 138);
    ctx.moveTo(380, 158);
    ctx.lineTo(428, 158);
    ctx.stroke();
    // 斜靠锈重剑
    ctx.save();
    ctx.translate(392, 154);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-2.5, -18, 5, 32);
    ctx.fillStyle = '#9aa8b3';
    ctx.fillRect(-1.5, -17, 3, 24);
    ctx.fillStyle = '#c7a258';
    ctx.fillRect(-5, 6, 10, 2.5);
    ctx.fillStyle = '#4f3524';
    ctx.fillRect(-1.5, 8.5, 3, 6);
    ctx.restore();
    // 斜靠长柄铁矛（绑暗绯布条）
    ctx.save();
    ctx.translate(403, 152);
    ctx.rotate(0.14);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-1.8, -20, 3.6, 38);
    ctx.fillStyle = '#6e4c34';
    ctx.fillRect(-1, -13, 2, 30);
    ctx.fillStyle = '#b8c4cc';
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(3, -13);
    ctx.lineTo(-3, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8c3242';
    ctx.fillRect(-2, -13, 4, 2.5);
    ctx.restore();
    // 裂纹铁包边鸢形盾（绘暗绯残十字）
    ctx.save();
    ctx.translate(418, 158);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(9, -8);
    ctx.lineTo(7, 4);
    ctx.lineTo(0, 12);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-9, -8);
    ctx.closePath();
    ctx.fillStyle = '#0c1015';
    ctx.fill();
    ctx.fillStyle = '#36414a';
    ctx.scale(0.84, 0.86);
    ctx.fill();
    ctx.strokeStyle = '#9e8254';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#7d2836';
    ctx.fillRect(-1.8, -7, 3.6, 15);
    ctx.fillRect(-6, -2, 12, 3);
    ctx.restore();

    // 左下角：斜木筋破损补给箱与束口灰褐麻袋 (-405, 225)
    ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-408, 238, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // 立体补给箱（顶面透视 + 斜木筋交叉）
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-432, 206, 36, 32);
    ctx.fillStyle = '#402b1e';
    ctx.fillRect(-430, 217, 32, 19);
    ctx.fillStyle = '#63432d';
    ctx.fillRect(-430, 208, 32, 10);
    ctx.strokeStyle = '#8a684a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-428, 219);
    ctx.lineTo(-400, 234);
    ctx.moveTo(-400, 219);
    ctx.lineTo(-428, 234);
    ctx.stroke();
    ctx.strokeStyle = '#7d623b';
    ctx.strokeRect(-429, 209, 30, 26);
    // 鼓囊囊的束口旧麻袋
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(-384, 227, 13.5, 11.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e6050';
    ctx.beginPath();
    ctx.ellipse(-384, 228, 12, 10, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9e8e78';
    ctx.beginPath();
    ctx.ellipse(-386, 225, 9, 6.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4d3a2c';
    ctx.fillRect(-388, 216, 8, 2.5);
    ctx.fillStyle = '#7d6a54';
    ctx.fillRect(-389, 212, 10, 4);

    // 3. 残破烧焦的暗绯旧长幡步道（彻底告别崭新皇家红地毯，边缘撕裂并沾满灰烬斑痕）
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-78, -244);
    ctx.lineTo(78, -244);
    ctx.lineTo(82, -180);
    ctx.lineTo(72, -110);
    ctx.lineTo(84, -30);
    ctx.lineTo(75, 42);
    ctx.lineTo(70, 86);
    ctx.lineTo(48, 78);
    ctx.lineTo(26, 90);
    ctx.lineTo(-4, 79);
    ctx.lineTo(-34, 92);
    ctx.lineTo(-56, 76);
    ctx.lineTo(-78, 86);
    ctx.lineTo(-73, 20);
    ctx.lineTo(-82, -55);
    ctx.lineTo(-74, -145);
    ctx.closePath();
    ctx.fillStyle = '#331720';
    ctx.fill();
    ctx.strokeStyle = '#7d623b';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 内层磨损暗纹布面与残存古铜菱纹
    ctx.clip();
    ctx.fillStyle = '#471e29';
    ctx.fillRect(-68, -238, 136, 326);
    ctx.strokeStyle = 'rgba(184, 145, 80, 0.16)';
    ctx.lineWidth = 1.6;
    for (let ry = -195; ry <= 45; ry += 60) {
      ctx.beginPath();
      ctx.moveTo(0, ry - 20);
      ctx.lineTo(32, ry);
      ctx.lineTo(0, ry + 20);
      ctx.lineTo(-32, ry);
      ctx.closePath();
      ctx.stroke();
    }
    // 烧灼焦洞与灰烬斑痕（露出底下的冷色破石）
    ctx.fillStyle = 'rgba(20, 26, 32, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-42, -96, 18, 11, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(46, 18, 22, 13, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 14, 18, 0.45)';
    ctx.beginPath();
    ctx.ellipse(16, -155, 28, 14, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 步道两侧细高锻铁三爪风烛台（滴蜡白梗 + 暖琥珀微光）
    for (const [lx, ly] of [[-102, -160], [102, -156], [-98, -26], [104, -34]]) {
      const lGrad = ctx.createRadialGradient(lx, ly - 10, 2, lx, ly - 10, 38 * flicker);
      lGrad.addColorStop(0, `rgba(235, 180, 96, ${0.24 * flicker})`);
      lGrad.addColorStop(1, 'rgba(235, 180, 96, 0)');
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.arc(lx, ly - 10, 38 * flicker, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 8, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#39424a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx - 5, ly + 7);
      ctx.lineTo(lx, ly + 3);
      ctx.lineTo(lx + 5, ly + 7);
      ctx.moveTo(lx, ly + 4);
      ctx.lineTo(lx, ly - 7);
      ctx.stroke();
      ctx.fillStyle = '#9e8254';
      ctx.fillRect(lx - 4, ly - 8, 8, 2);
      ctx.fillStyle = '#ece2cd';
      ctx.fillRect(lx - 2, ly - 14, 4, 6);
      this.renderPixelFlame(ctx, lx, ly - 17, 0.28, nowSec, lx * 0.1 + ly * 0.05, 'fire');
    }

    // 4. 北侧地牢传送门（哥特尖拱门廊 + 放射楔石 + 刻槽圆柱 + 半圆符文阶梯 + 虚空星涡）
    const portalPulse = 1 + Math.sin(nowSec * 4.5) * 0.08;
    // 门前弧形半圆双层符文石阶
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, -214, 68, 22, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(0, -222, 64, 20, 0, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#2d3842';
    ctx.beginPath();
    ctx.ellipse(0, -222, 60, 17, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#5c6b78';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -222, 58, 15.5, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.fillStyle = '#3b4854';
    ctx.beginPath();
    ctx.ellipse(0, -222, 46, 11.5, 0, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#a88a54';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -222, 43, 9.5, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // 哥特尖拱石门外轮廓（厚重立体石框）
    const drawGothicArch = (inset: number) => {
      ctx.beginPath();
      ctx.moveTo(-62 + inset, -220);
      ctx.lineTo(-62 + inset, -256);
      ctx.quadraticCurveTo(-56 + inset, -296 + inset * 0.6, 0, -312 + inset * 0.85);
      ctx.quadraticCurveTo(56 - inset, -296 + inset * 0.6, 62 - inset, -256);
      ctx.lineTo(62 - inset, -220);
      ctx.closePath();
    };
    ctx.fillStyle = '#0a0e13';
    drawGothicArch(-3);
    ctx.fill();
    ctx.fillStyle = '#37444f';
    drawGothicArch(0);
    ctx.fill();
    ctx.strokeStyle = '#6e5a44';
    ctx.lineWidth = 2;
    drawGothicArch(1);
    ctx.stroke();

    // 放射状拱券楔石（voussoirs）
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const ang = Math.PI + t * Math.PI;
      const rx = Math.cos(ang) * 46;
      const ry = -256 + Math.sin(ang) * 40 - Math.sin(t * Math.PI) * 8;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#495866' : '#3a4752';
      ctx.strokeStyle = '#141a20';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-7, -6, 14, 12);
      ctx.strokeRect(-7, -6, 14, 12);
      ctx.fillStyle = 'rgba(230, 188, 106, 0.25)';
      ctx.fillRect(-5, -5, 10, 2);
      ctx.restore();
    }

    // 尖拱内门洞（深邃星空虚空）
    ctx.fillStyle = '#070a0f';
    drawGothicArch(17);
    ctx.fill();
    ctx.strokeStyle = '#a88a54';
    ctx.lineWidth = 1.8;
    drawGothicArch(17);
    ctx.stroke();

    // 门洞内部柔光星涡 + 浮升幽光粒子
    ctx.save();
    drawGothicArch(18);
    ctx.clip();
    const pGrad = ctx.createRadialGradient(0, -254, 4, 0, -254, 48 * portalPulse);
    pGrad.addColorStop(0, `rgba(143, 230, 232, ${0.42 * portalPulse})`);
    pGrad.addColorStop(0.55, `rgba(63, 127, 135, ${0.22 * portalPulse})`);
    pGrad.addColorStop(1, 'rgba(7, 10, 15, 0)');
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(0, -254, 52 * portalPulse, 0, Math.PI * 2);
    ctx.fill();
    // 三层反向旋涡丝线
    ctx.strokeStyle = '#7ac6cf';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -254, 28, nowSec * 1.9, nowSec * 1.9 + Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = '#c7a258';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -254, 18, -nowSec * 2.8, -nowSec * 2.8 + Math.PI * 1.25);
    ctx.stroke();
    ctx.strokeStyle = '#e6dfd1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -254, 9, nowSec * 3.9, nowSec * 3.9 + Math.PI * 1.15);
    ctx.stroke();
    // 核心光点与门洞浮升微粒
    ctx.fillStyle = '#fff6e5';
    ctx.beginPath();
    ctx.arc(0, -254, 4.2 * portalPulse, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const py = -224 - ((nowSec * 18 + i * 14) % 72);
      const px = Math.sin(nowSec * 2.2 + i * 1.7) * 18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(143, 230, 232, 0.7)' : 'rgba(230, 188, 106, 0.65)';
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    ctx.restore();

    // 两侧雕槽石柱 + 柱头柱础 + 垂挂小铁链
    for (const side of [-1, 1]) {
      const px = side * 52;
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(px - 10, -270, 20, 52);
      ctx.fillStyle = '#33404b';
      ctx.fillRect(px - 8, -266, 16, 44);
      ctx.fillStyle = '#586a78';
      ctx.fillRect(px - 6, -266, 4, 44);
      ctx.fillStyle = '#141a20';
      ctx.fillRect(px + 1, -266, 2, 44);
      // 柱头与柱础（古铜包环）
      ctx.fillStyle = '#8c7250';
      ctx.fillRect(px - 11, -270, 22, 5);
      ctx.fillRect(px - 11, -222, 22, 5);
      ctx.fillStyle = '#c7a258';
      ctx.fillRect(px - 10, -269, 20, 1.5);
      // 柱顶铸铁火碗与魂火
      ctx.fillStyle = '#1c242b';
      ctx.beginPath();
      ctx.arc(px, -272, 7, 0, Math.PI);
      ctx.fill();
      this.renderPixelFlame(ctx, px, -276, 0.5, nowSec, side < 0 ? 1.1 : 2.7, 'soul');
    }

    // 拱顶尖塔楔石徽记（菱形古铜印 + 冰青核心）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(0, -320);
    ctx.lineTo(11, -307);
    ctx.lineTo(0, -294);
    ctx.lineTo(-11, -307);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8c7250';
    ctx.beginPath();
    ctx.moveTo(0, -317);
    ctx.lineTo(8.5, -307);
    ctx.lineTo(0, -297);
    ctx.lineTo(-8.5, -307);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(0, -312);
    ctx.lineTo(4, -307);
    ctx.lineTo(0, -302);
    ctx.lineTo(-4, -307);
    ctx.closePath();
    ctx.fill();

    ctx.font = '900 12px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#e6bc6a';
    ctx.textAlign = 'center';
    ctx.fillText('地牢传送门（走入开战）', 0, -326);

    // 5. 若存在未完成战局，显示青铜日晷时空回溯裂隙（12刻度 + 双指针 + 微光）
    if (this.hasSavedRun()) {
      const rx = 155;
      const ry = -238;
      ctx.fillStyle = 'rgba(6, 10, 14, 0.5)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + 10, 38, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.arc(rx, ry, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#20303a';
      ctx.beginPath();
      ctx.arc(rx, ry, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9e8254';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 29, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        ctx.strokeStyle = i % 3 === 0 ? '#e6bc6a' : 'rgba(143, 230, 232, 0.45)';
        ctx.lineWidth = i % 3 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(a) * 23, ry + Math.sin(a) * 23);
        ctx.lineTo(rx + Math.cos(a) * 28, ry + Math.sin(a) * 28);
        ctx.stroke();
      }
      ctx.strokeStyle = '#5f9e95';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rx, ry, 18, -nowSec * 2.2, -nowSec * 2.2 + Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#e6bc6a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(-nowSec * 1.4) * 12, ry + Math.sin(-nowSec * 1.4) * 12);
      ctx.stroke();
      ctx.fillStyle = '#ece5d8';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '900 12px "Noto Sans SC", sans-serif';
      ctx.fillStyle = '#8cc4b9';
      ctx.fillText('继续上次冒险', rx, -279);
    }

    // 6. 左上角：胡桃木弧形腿抄经存档桌 (-250, -200) — 读经架 / 古铜烛台 / 绕金环存档晶石
    ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-250, -176, 46, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // 旧圆木凳
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.ellipse(-250, -167, 11, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#63432d';
    ctx.beginPath();
    ctx.ellipse(-250, -169, 9.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // 桌腿支撑（有透视镂空，告别整块死板矩形）
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-284, -196, 10, 20);
    ctx.fillRect(-226, -196, 10, 20);
    ctx.fillStyle = '#402a1d';
    ctx.fillRect(-282, -195, 6, 17);
    ctx.fillRect(-224, -195, 6, 17);
    ctx.fillRect(-276, -184, 52, 3);
    // 桌面主体（圆角倒边透视木板）
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.roundRect(-290, -222, 80, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#66432e';
    ctx.beginPath();
    ctx.roundRect(-288, -220, 76, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#8a6244';
    ctx.fillRect(-285, -220, 70, 3);
    // 暗青斜垂桌旗（古铜流苏）
    ctx.fillStyle = '#1b3d45';
    ctx.fillRect(-261, -219, 22, 30);
    ctx.fillStyle = '#275963';
    ctx.fillRect(-259, -219, 18, 24);
    ctx.fillStyle = '#c7a258';
    ctx.fillRect(-261, -191, 22, 2);
    // 斜木读经架 + 翻开羊皮经卷 + 羽毛笔墨水瓶
    ctx.save();
    ctx.translate(-270, -208);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#0c1015';
    ctx.fillRect(-11, -9, 22, 17);
    ctx.fillStyle = '#d9cfbc';
    ctx.fillRect(-10, -8, 20, 15);
    ctx.fillStyle = '#a39682';
    ctx.fillRect(-1, -8, 2, 15);
    ctx.fillStyle = '#9e2a3b';
    ctx.fillRect(-1, 5, 2, 5);
    ctx.fillStyle = '#4a3122';
    ctx.fillRect(-8, -5, 5, 1.5);
    ctx.fillRect(-8, -2, 4, 1.5);
    ctx.fillRect(3, -5, 5, 1.5);
    ctx.restore();
    ctx.fillStyle = '#1c242b';
    ctx.fillRect(-255, -207, 5, 6);
    ctx.fillStyle = '#ece5d8';
    ctx.fillRect(-253, -216, 2, 9);
    // 桌边小蜡台
    ctx.fillStyle = '#ece2cd';
    ctx.fillRect(-282, -225, 3, 5);
    this.renderPixelFlame(ctx, -280.5, -227, 0.28, nowSec, 2.1, 'fire');
    // 浮空冰青棱面存档水晶（外绕细金环）
    const crystalBob = Math.sin(nowSec * 3.8) * 2.5;
    ctx.fillStyle = 'rgba(143, 230, 232, 0.2)';
    ctx.beginPath();
    ctx.arc(-230, -208 + crystalBob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 162, 88, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-230, -208 + crystalBob, 12, 4.5, nowSec * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(-230, -220 + crystalBob);
    ctx.lineTo(-222, -208 + crystalBob);
    ctx.lineTo(-230, -196 + crystalBob);
    ctx.lineTo(-238, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f9ea8';
    ctx.beginPath();
    ctx.moveTo(-230, -218 + crystalBob);
    ctx.lineTo(-224, -208 + crystalBob);
    ctx.lineTo(-230, -198 + crystalBob);
    ctx.lineTo(-236, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(-230, -216 + crystalBob);
    ctx.lineTo(-226, -208 + crystalBob);
    ctx.lineTo(-230, -206 + crystalBob);
    ctx.lineTo(-234, -208 + crystalBob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(-232, -213 + crystalBob, 2.5, 4);
    ctx.font = '700 12px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#d6cfc2';
    ctx.fillText('冒险日志与存档', -250, -236);

    // 7. 右上角：真正的八角三层切角星烬祭坛 (255, -190) + 符文星碑 + 双环古铜星仪
    const ax = 255;
    const ay = -190;
    const drawOctagon = (cx: number, cy: number, r: number, flatY = 0.82) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * flatY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const altarGrad = ctx.createRadialGradient(ax, ay, 8, ax, ay, 74 * flicker);
    altarGrad.addColorStop(0, `rgba(214, 174, 98, ${0.26 * flicker})`);
    altarGrad.addColorStop(1, 'rgba(214, 174, 98, 0)');
    ctx.fillStyle = altarGrad;
    ctx.beginPath();
    ctx.arc(ax, ay, 74 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // 地面放射星阵与 8 枚刻纹石碑节点
    ctx.strokeStyle = 'rgba(184, 145, 80, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ax, ay, 54, 44, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + nowSec * 0.12;
      const sx = ax + Math.cos(a) * 52;
      const sy = ay + Math.sin(a) * 42;
      ctx.fillStyle = i % 2 === 0 ? '#c7a258' : '#6fb8c2';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }

    // 三层八角切角石台 + 阴影
    ctx.fillStyle = 'rgba(6, 10, 14, 0.52)';
    drawOctagon(ax, ay + 6, 46);
    ctx.fill();
    ctx.fillStyle = '#0c1015';
    drawOctagon(ax, ay, 44);
    ctx.fill();
    ctx.fillStyle = '#2d3740';
    drawOctagon(ax, ay - 2, 41);
    ctx.fill();
    ctx.strokeStyle = '#5c6b78';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#3b4854';
    drawOctagon(ax, ay - 5, 32);
    ctx.fill();
    ctx.strokeStyle = '#8c7250';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#182129';
    drawOctagon(ax, ay - 8, 22);
    ctx.fill();
    ctx.strokeStyle = '#c7a258';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 四角细铁烛台与跳跃火苗
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const cx = ax + Math.cos(a) * 38;
      const cy = ay - 4 + Math.sin(a) * 30;
      ctx.fillStyle = '#ece5d8';
      ctx.fillRect(cx - 2, cy - 5, 4, 7);
      this.renderPixelFlame(ctx, cx, cy - 8, 0.24, nowSec, i * 1.4, 'fire');
    }

    // 浮空双环斜向古铜星仪 + 棱面晶簇核心
    const shardBob = Math.sin(nowSec * 3.4) * 3.2;
    const coreY = ay - 14 + shardBob;
    ctx.strokeStyle = 'rgba(230, 188, 106, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(ax, coreY, 22, 7.5, nowSec * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(143, 230, 232, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ax, coreY, 19, 6.5, -nowSec * 1.1 + 1.1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 17);
    ctx.lineTo(ax + 10, coreY);
    ctx.lineTo(ax, coreY + 17);
    ctx.lineTo(ax - 10, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f7f87';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 14);
    ctx.lineTo(ax + 7.5, coreY);
    ctx.lineTo(ax, coreY + 14);
    ctx.lineTo(ax - 7.5, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fe6e8';
    ctx.beginPath();
    ctx.moveTo(ax, coreY - 12);
    ctx.lineTo(ax + 4.5, coreY);
    ctx.lineTo(ax, coreY + 2);
    ctx.lineTo(ax - 4.5, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff6e5';
    ctx.fillRect(ax - 1.5, coreY - 8, 3, 5);
    ctx.fillStyle = '#e6c67c';
    ctx.fillText(`星烬祭坛 (魂晶 ${this.metaSave.shards})`, ax, ay - 46);

    // 8. 左侧：末日石砌大营火 (-245, -15) — 扁圆灰石灶 + 交叉焦柴 + 摇曳多层火舌 + 铁三角炖锅
    const campX = -245;
    const campY = -15;
    const campGrad = ctx.createRadialGradient(campX, campY, 12, campX, campY, 188 * flicker);
    campGrad.addColorStop(0, `rgba(235, 148, 62, ${0.38 * flicker})`);
    campGrad.addColorStop(0.42, `rgba(176, 98, 38, ${0.14 * flicker})`);
    campGrad.addColorStop(1, 'rgba(235, 148, 62, 0)');
    ctx.fillStyle = campGrad;
    ctx.beginPath();
    ctx.arc(campX, campY, 188 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // 一旁斜叠的劈柴堆（带浅木年轮断面）
    for (const [lx, ly, ang] of [[-294, -18, -0.35], [-288, -10, 0.12], [-290, -15, -0.08]]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-10, -4, 20, 8);
      ctx.fillStyle = '#4d3324';
      ctx.fillRect(-9, -3, 18, 6);
      ctx.fillStyle = '#704c36';
      ctx.fillRect(-9, -3, 16, 2.5);
      ctx.fillStyle = '#c49d74';
      ctx.beginPath();
      ctx.ellipse(8, 0, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 圆形炭灰焦坑阴影
    ctx.fillStyle = 'rgba(6, 9, 13, 0.65)';
    ctx.beginPath();
    ctx.ellipse(campX, campY + 3, 33, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // 深色灰烬底坑
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.ellipse(campX, campY + 1, 25, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241c1a';
    ctx.beginPath();
    ctx.ellipse(campX, campY, 19, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 9 块自然扁平椭圆灰石（高低错落围成真实石灶，彻底告别正方块积木！）
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI * 2) / 9 + 0.15;
      const sx = campX + Math.cos(a) * 25;
      const sy = campY + Math.sin(a) * 18;
      const rw = 8.5 + (i % 3) * 1.4;
      const rh = 6 + (i % 2) * 1.2;
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1.5, rw + 1.5, rh + 1.5, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#4d565e' : '#3d454d';
      ctx.beginPath();
      ctx.ellipse(sx, sy, rw, rh, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(195, 200, 195, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sx - 1.5, sy - 1.8, rw * 0.55, rh * 0.42, a * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 炭火余烬红光底垫
    ctx.fillStyle = `rgba(215, 76, 22, ${0.42 + Math.sin(nowSec * 6) * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(campX, campY + 1, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 根斜向交叉焦炭枯柴 + 发红碳尖
    const logs: Array<[number, number, number]> = [
      [-1.5, 2, -0.58],
      [1.5, 2, 0.62],
      [0, -1, 0.14],
      [-1, -2, -2.75]
    ];
    for (const [ox, oy, ang] of logs) {
      ctx.save();
      ctx.translate(campX + ox, campY + oy);
      ctx.rotate(ang);
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-15, -3.5, 30, 7);
      ctx.fillStyle = '#33221a';
      ctx.fillRect(-14, -2.5, 28, 5);
      ctx.fillStyle = '#573a29';
      ctx.fillRect(-13, -2.5, 19, 2);
      ctx.fillStyle = '#c74c20';
      ctx.fillRect(6, -1.5, 5, 3);
      ctx.restore();
    }

    // 柔和摇曳多层火舌（暗橙外焰 -> 琥珀中焰 -> 暖白金芯）
    const sw1 = Math.sin(nowSec * 9.5) * 3.5;
    const sw2 = Math.cos(nowSec * 12.2 + 1.1) * 2.5;
    const drawTongue = (ox: number, oy: number, w: number, h: number, sway: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(campX + ox - w, campY + oy);
      ctx.quadraticCurveTo(campX + ox - w * 0.9, campY + oy - h * 0.55, campX + ox + sway, campY + oy - h);
      ctx.quadraticCurveTo(campX + ox + w * 0.9, campY + oy - h * 0.55, campX + ox + w, campY + oy);
      ctx.closePath();
      ctx.fill();
    };
    drawTongue(0, 1, 13, 28 + Math.sin(nowSec * 11) * 3, sw1, '#b84218');
    drawTongue(-6, 2, 7, 17 + Math.cos(nowSec * 10) * 2.5, sw2 * 0.8, '#d46822');
    drawTongue(7, 2, 6.5, 15 + Math.sin(nowSec * 13) * 2, -sw2 * 0.7, '#d46822');
    drawTongue(0, 1, 8.5, 21 + Math.cos(nowSec * 14) * 2.5, sw2 * 0.7, '#e89835');
    drawTongue(0, 1, 4.5, 12 + Math.sin(nowSec * 16) * 1.5, sw1 * 0.4, '#f7dea0');

    // 右上方铁三角架 + 挂钩铁链 + 深灰圆肚铸铁炖锅（不挡火芯！）
    const potX = campX + 34;
    const potY = campY - 6;
    ctx.strokeStyle = '#0c1015';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(potX - 16, potY + 18);
    ctx.lineTo(potX, potY - 18);
    ctx.lineTo(potX + 16, potY + 18);
    ctx.stroke();
    ctx.strokeStyle = '#4e5861';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(potX - 16, potY + 18);
    ctx.lineTo(potX, potY - 18);
    ctx.lineTo(potX + 16, potY + 18);
    ctx.stroke();
    // 垂挂细链
    ctx.strokeStyle = '#737d85';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(potX, potY - 17);
    ctx.lineTo(potX, potY - 4);
    ctx.stroke();
    // 铸铁圆肚锅与微温炖汤
    ctx.fillStyle = '#0c1015';
    ctx.beginPath();
    ctx.arc(potX, potY + 3, 10.5, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#262d33';
    ctx.beginPath();
    ctx.arc(potX, potY + 3, 8.8, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#404b54';
    ctx.beginPath();
    ctx.ellipse(potX, potY + 3, 9.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b57435';
    ctx.beginPath();
    ctx.ellipse(potX, potY + 3, 6.8, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // 柔和飘散白蒸汽
    for (let k = 0; k < 2; k++) {
      const sp = (nowSec * 0.75 + k * 0.5) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - sp) * 0.35;
      ctx.fillStyle = '#d9d6cf';
      ctx.beginPath();
      ctx.arc(potX + Math.sin(nowSec * 2.5 + k * 2) * 3.5, potY - 2 - sp * 18, 2.2 + sp * 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const heroSeats: Array<{ config: HeroConfig; x: number; y: number; name: string }> = [
      { config: HERO_CONFIGS[0], x: -335, y: -85, name: '艾伦 · 守夜人' },
      { config: HERO_CONFIGS[1], x: -335, y: 45, name: '琳 · 斥候' },
      { config: HERO_CONFIGS[2], x: -245, y: 115, name: '索菲亚 · 抄经僧' }
    ];
    for (const seat of heroSeats) {
      // 英雄脚下的复古圆木墩坐垫（带年轮木心）
      ctx.fillStyle = '#110c1e';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 18, 17, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#522c1f';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 17, 15, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c28b63';
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 15, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a5036';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(seat.x, seat.y + 15, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const isActive = this.selectedHeroId === seat.config.id;
      if (isActive) {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(seat.x, seat.y + 17, 21, 10, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = '700 11px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#ffe066';
        ctx.fillText(`${seat.name} [出战中]`, seat.x, seat.y - 24);
      } else {
        this.renderHeroEntity(ctx, {
          hero: seat.config,
          x: seat.x,
          y: seat.y,
          vx: 0,
          vy: 0,
          facing: 1,
          aimAngle: 0.25,
          isAiming: false,
          recoil: 0,
          swingSign: 1,
          muzzleFlash: 0,
          muzzleAngle: 0,
          animTimer: 0,
          hitFlash: false,
          scale: 2.35,
          nowSec
        });
        ctx.font = '700 11px "Noto Sans SC", sans-serif';
        ctx.fillStyle = '#aab8d4';
        ctx.fillText(seat.name, seat.x, seat.y - 34);
      }
    }

    // 9. 左下：编织圆竹篮暖心猫窝 (-210, 210)
    this.renderCatNestProp(ctx, -210, 212);
    const idleCatVariant: CatVariant =
      this.selectedCatVariant === 'classic_tabby' ? 'orange_tabby' : 'classic_tabby';
    this.renderCatEntity(ctx, {
      x: -210,
      y: 205,
      vx: 0,
      vy: 0,
      facing: 1,
      variant: idleCatVariant,
      animTimer: nowSec * 1.4,
      scale: 2.0,
      nowSec,
      blinkPhase: 2.1
    });
    ctx.font = '700 11px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#d6cfc2';
    ctx.fillText('猫窝（切换伙伴花色）', -210, 174);

    // 10. 右下：末日废墟训练土坪 + 捆草破麻布试剑假人（彻底告别游乐场白红黄靶子与虚线椭圆！）
    ctx.fillStyle = 'rgba(26, 22, 18, 0.34)';
    ctx.beginPath();
    ctx.ellipse(285, 130, 56, 86, 0.08, 0, Math.PI * 2);
    ctx.fill();
    // 地面散落的枯草碎屑与断箭
    ctx.fillStyle = '#7a6847';
    ctx.fillRect(248, 122, 6, 2);
    ctx.fillRect(316, 148, 7, 2);
    ctx.fillRect(264, 202, 8, 2);
    ctx.fillStyle = '#4a3122';
    ctx.fillRect(304, 102, 11, 2);
    ctx.fillStyle = '#7d3440';
    ctx.fillRect(313, 101, 3, 4);

    for (const d of this.lobbyDummies) {
      const tilt = d.wobble > 0 ? Math.sin(d.wobble * 45) * 0.18 : 0;
      const isFlashing = d.flash > 0;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(tilt);

      // 落地柔和投影
      ctx.fillStyle = 'rgba(6, 10, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(1, 20, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 粗壮十字木桩底座与斜撑
      ctx.fillStyle = '#0c1015';
      ctx.fillRect(-4, -14, 8, 34);
      ctx.fillRect(-16, -6, 32, 6);
      ctx.fillRect(-12, 16, 24, 5);
      ctx.fillStyle = '#523826';
      ctx.fillRect(-3, -12, 6, 31);
      ctx.fillRect(-14, -5, 28, 4);
      ctx.fillRect(-10, 17, 20, 3);
      ctx.fillStyle = '#75533a';
      ctx.fillRect(-2, -12, 2, 29);

      // 捆扎麻布稻草躯干（圆润梯形轮廓 + 交叉麻绳 + 剑痕）
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.roundRect(-11, -9, 22, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#7a6549';
      ctx.beginPath();
      ctx.roundRect(-9.5, -7.5, 19, 19, 5);
      ctx.fill();
      ctx.fillStyle = '#998260';
      ctx.beginPath();
      ctx.roundRect(-8, -7, 10, 16, 4);
      ctx.fill();
      // 束紧麻绳圈
      ctx.strokeStyle = '#3d2c1e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -1);
      ctx.lineTo(9, -1);
      ctx.moveTo(-9, 6);
      ctx.lineTo(9, 6);
      ctx.stroke();
      // 胸口斜砍剑痕
      ctx.strokeStyle = '#291e17';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-5, -4);
      ctx.lineTo(5, 4);
      ctx.moveTo(4, -5);
      ctx.lineTo(-2, 1);
      ctx.stroke();

      // 顶部微歪的裂纹锈铁旧头盔 + 破旧暗绯布条
      ctx.fillStyle = '#0c1015';
      ctx.beginPath();
      ctx.arc(0, -14, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#474f57';
      ctx.beginPath();
      ctx.arc(0, -14, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e7880';
      ctx.beginPath();
      ctx.arc(-2, -16, 4, 0, Math.PI * 2);
      ctx.fill();
      // 头盔眼缝与破布条
      ctx.fillStyle = '#14191f';
      ctx.fillRect(-5, -14, 10, 2.2);
      ctx.fillStyle = '#7d2836';
      ctx.fillRect(-6, -18, 12, 2.5);
      ctx.fillRect(4, -17, 5, 2.2);
      // 躯干斜插的破旧箭矢
      ctx.fillStyle = '#523826';
      ctx.fillRect(5, -2, 9, 1.8);
      ctx.fillStyle = '#8c3242';
      ctx.fillRect(12, -3.5, 3, 4.5);

      // 受击反馈：贴合假人轮廓的柔和暖白高光与微金冲击环
      if (isFlashing) {
        const fAlpha = Math.min(0.72, (d.flash / 0.1) * 0.72);
        ctx.fillStyle = `rgba(245, 232, 200, ${fAlpha})`;
        ctx.beginPath();
        ctx.roundRect(-9.5, -7.5, 19, 19, 5);
        ctx.fill();
        ctx.strokeStyle = `rgba(230, 188, 106, ${fAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 1, 14 + (1 - d.flash / 0.1) * 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    ctx.font = '700 11px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#c4b69c';
    ctx.fillText('试剑假人（方向键/鼠标开火）', 285, 36);

    // 11. 若当前靠近某个互动区域，绘制高亮提示光环
    if (this.currentLobbyPrompt) {
      const ringMap: Record<LobbySpotId, { x: number; y: number; r: number }> = {
        hero_knight: { x: -335, y: -85, r: 30 },
        hero_ranger: { x: -335, y: 45, r: 30 },
        hero_mage: { x: -245, y: 115, r: 30 },
        cat_nest: { x: -210, y: 210, r: 42 },
        archive: { x: -250, y: -200, r: 38 },
        altar: { x: 255, y: -190, r: 38 },
        portal_new: { x: 0, y: -248, r: 44 },
        portal_resume: { x: 155, y: -238, r: 36 }
      };
      const target = ringMap[this.currentLobbyPrompt.spotId];
      ctx.strokeStyle = this.currentLobbyPrompt.accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(target.x, target.y, target.r + Math.sin(nowSec * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 12. 玩家与狸花猫伙伴（复用共用灵动渲染器）
    this.renderCatEntity(ctx, {
      x: this.cat.x,
      y: this.cat.y,
      vx: this.cat.vx,
      vy: this.cat.vy,
      facing: this.cat.facing,
      variant: this.cat.variant,
      animTimer: this.cat.animTimer,
      scale: 2.15,
      nowSec,
      pouncing: this.cat.pounceTimer > 0,
      speechText: this.cat.speechText,
      blinkPhase: 0.7
    });

    const hero = this.getHeroConfig();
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
      hitFlash: false,
      scale: 2.45,
      nowSec,
      showRing: true,
      ringColor: 'rgba(123, 245, 255, 0.35)'
    });

    // 13. 大厅试射弹幕、粒子与木桩飘字
    for (const p of this.projectiles) {
      drawPixelSprite(ctx, p.spriteId, p.x, p.y, p.scale, false, false, p.angle);
    }
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = '900 13px "Press Start 2P", "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(ft.x), Math.round(ft.y));
      ctx.scale(ft.scale, ft.scale);
      ctx.fillStyle = '#09070e';
      ctx.fillText(ft.text, 2, 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    // 13.5 末日灰烬雪与篝火上升暖火星 + 幽冷暮雾暗角（强冷暖宿命感）
    for (let i = 0; i < 24; i++) {
      const ashX = -460 + ((((i * 91 + nowSec * (11 + (i % 4) * 3.5)) % 920) + 920) % 920);
      const ashY = -300 + ((((i * 67 + nowSec * (14 + (i % 3) * 5)) % 600) + 600) % 600);
      const isWarm = i % 5 === 0;
      ctx.globalAlpha = isWarm ? 0.45 : 0.28 + Math.sin(nowSec * 2 + i) * 0.12;
      ctx.fillStyle = isWarm ? '#e8a85a' : '#b8c0c7';
      ctx.fillRect(Math.round(ashX), Math.round(ashY), isWarm ? 2 : 3, 2);
    }
    ctx.globalAlpha = 1;
    // 篝火升腾暖橙火星
    for (let i = 0; i < 8; i++) {
      const fx = -245 + Math.sin(nowSec * 2.6 + i * 1.9) * 18;
      const fy = -18 - ((nowSec * 26 + i * 15) % 96);
      ctx.globalAlpha = Math.max(0, 1 - ((-18 - fy) / 96)) * 0.8;
      ctx.fillStyle = i % 2 === 0 ? '#e8c474' : '#e88b45';
      ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 末日冷灰暮雾暗角（突出中央篝火这一束最后的暖意）
    const fogGrad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.28,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.82
    );
    fogGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fogGrad.addColorStop(1, 'rgba(6, 10, 14, 0.50)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // 14. 桌面准星或移动端双摇杆
    if (!this.lobbyModalOpen && this.mouseInside && !this.isTouchMode) {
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

    if ((!this.lobbyModalOpen || this.settingsPreviewActive) && this.shouldShowSticks()) {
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
  }
}

import { CAT_BLESSINGS, HERO_WEAPON_LABELS, WEAPON_ENGRAVINGS } from '../config/sanctuary';
import { createSpriteIconCanvas } from '../assets/pixelSprites';
import { TECH_ACTIVE_BTN_URI, getTechItemIconUri } from '../assets/techV4Assets';
import { ABYSS_V5_URIS } from '../assets/abyssV5Assets';
import { getHeroWeaponIconUri } from '../assets/artPass1Assets';
import { getArtPass2ItemIconUri } from '../assets/artPass2Assets';
import { getArtPass3ItemIconUri } from '../assets/artPass3Assets';
import { getV15ItemIconUri } from '../assets/v15Assets';
import { getV22ItemIconUri } from '../assets/v22RelicIcons';
import { getHeroPortraitUri } from '../assets/heroPortraitsV27Assets';
import { V28_ASSET_URIS } from '../assets/v28Assets';
import { V29_ASSET_URIS } from '../assets/v29Assets';
import { renderGothicIcon, replaceCommonEmojisWithSvg } from './gothicIcons';
import { renderGothicMinimap, type MinimapRoomEntry } from './minimapRenderer';
import { generateAndDownloadRunPoster, renderDamageBreakdownHtml } from './dpsPoster';
import {
  ARCHETYPE_META,
  getHeroWeaponUpgradeCost,
  getTechMetaMult,
  getTechMetaUpgradeCost,
  HERO_CONFIGS,
  HERO_WEAPON_META_CONFIGS,
  ASCENSION_CONFIGS,
  getAscensionConfig,
  HERO_WEAPON_META_IDS,
  SYNERGY_CONFIGS,
  TECH_ITEM_IDS,
  TECH_META_CONFIGS,
  TEST_UNLOCK_ALL_TECH,
  UPGRADE_ITEM_CONFIGS,
  UPGRADE_ITEM_IDS,
  VOW_CONFIGS,
  VOW_IDS
} from '../config/weapons';
import { ACT1_FINALE_INFO, ACT2_FINALE_INFO, BESTIARY_LORE, ENDING_LEDGER, getEndingEpitaph, LORE_PAGES, WORLD_CHRONICLES } from '../config/lore';
import { REVERSE_LORE_PAGES, TRINITY_CHRONICLE_NOTE, TRINITY_ENDINGS } from '../config/trinityLore';
import type { GameEngine } from '../engine/GameEngine';
import {
  exportSaveBundle,
  getTalentUpgradeCost,
  importSaveBundle,
  META_TALENT_CONFIGS
} from '../storage/saveManager';
import type {
  CatVariant,
  GamePhase,
  GameSettings,
  HudSnapshot,
  ItemArchetype,
  LobbySpotId,
  MinimapRoomInfo,
  RoomEventChoice,
  RoomEventModalData,
  RoomType,
  SaveSlotId,
  SpriteId,
  UpgradeItemId,
  UpgradeOption,
  VowId
} from '../types';

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  start: '起始大厅',
  combat: '魔物试炼房',
  treasure: '🎁 宝箱房',
  shrine: '🍖 补给神龛',
  altar: '🕯️ 亵渎祭坛',
  cat_den: '🐾 幻梦猫窝',
  shop: '🔥 余烬坊',
  secret: '👁 隐秘暗室',
  boss: '☠ 首领殿堂',
  cursed: '⚠ 渎神密室',
  vault: '⛓ 渎神宝库'
};

// 统一古铜细线单色 SVG 图标（彻底取代花哨系统彩色 emoji）
const UI_SVG = {
  heroes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3L5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3z"/><path d="M9 11h6M12 8v8"/></svg>',
  altar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7z"/></svg>',
  scroll: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 9h7M8 13h7M8 17h4"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12l2 2v16l-8-4-8 4V5l2-2z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>',
  portal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  resume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  paw: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3 0-5.5 2.4-5.5 5 0 1.8 1.5 3 3.2 3 1 0 1.7-.4 2.3-.4s1.3.4 2.3.4c1.7 0 3.2-1.2 3.2-3 0-2.6-2.5-5-5.5-5z"/></svg>',
  skill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>'
};

const KEY_HELP_HTML = replaceCommonEmojisWithSvg(
  `
  <div class="gothic-inset-slate" style="text-align:left; font-size:12px; line-height:1.8; margin:10px 0;">
    <div style="color:#e2be76; font-weight:900; margin-bottom:2px;">⌨ 操作</div>
    <div><b>WASD</b> 移动 · <b>方向键 / 鼠标</b> 瞄准射击 · <b>E</b> 互动 · <b>C</b> 喂猫鱼干 · <b>Tab</b> 放大地图 · <b>ESC</b> 暂停</div>
    <div><b>Shift / 鼠标右键</b> 英雄主动技 · <b>空格</b> 猫扑（也可点右下角按钮）</div>
    <div style="color:#9e95b5;">升级三选一在清房后统一结算；未探索门口浮现星芒罗盘纹章，上锁门需钥匙开启</div>
  </div>
`,
  13
);

/**
 * UI 管理器：负责营地大厅快捷 HUD、互动提示、祭坛/档案/角色弹窗、地牢小地图与结算界面
 */
export class UIManager {
  private root: HTMLElement;
  private engine: GameEngine;
  private currentChoices: UpgradeOption[] = [];
  private currentEventChoices: RoomEventChoice[] = [];
  private confirmResetPending = false;
  private activeLobbyModal: 'heroes' | 'altar' | 'archive' | 'forge' | 'cat_shrine' | null = null;
  private selectedAscensionLevel = 0;
  private confirmResetRelicsPending = false;
  private archiveTab: 'lore' | 'codex' | 'save' = 'lore';
  private archiveReturnToPause = false;
  private latestHudSnapshot?: HudSnapshot;
  private altarTab: 'talents' | 'tech' | 'weapons' | 'relics' = 'talents';
  private altarScrollTopByTab: Record<'talents' | 'tech' | 'weapons' | 'relics', number> = {
    talents: 0,
    tech: 0,
    weapons: 0,
    relics: 0
  };
  private workshopScrollTop = 0;
  private codexFilter: 'all' | ItemArchetype = 'all';
  private activeLobbySpotId: LobbySpotId | null = null;
  private settingsOpen = false;
  private settingsTab: 'display' | 'controls' | 'audio' | 'about' = 'display';
  private settingsResumePlaying = false;
  private settingsFromLobby = false;
  private bigMapOpen = false;
  private bigMapResumePlaying = false;
  private itemDetailOpen = false;
  private itemDetailResumePlaying = false;
  private itemDetailReturnToPause = false;
  private activeDetailItemId: UpgradeItemId | null = null;
  private activeDetailItemLevel = 1;
  private activeDetailItemGilded = false;
  private slotsExpanded = false;

  private lobbyHudContainer!: HTMLElement;
  private lobbyLoadoutTextEl!: HTMLElement;
  private lobbyPromptBtn!: HTMLButtonElement;
  private lobbyResumeBtn!: HTMLButtonElement;
  private lobbyResumeDailyBtn!: HTMLButtonElement;

  private hudContainer!: HTMLElement;
  private modalContainer!: HTMLElement;
  private toastContainer!: HTMLElement;

  private xpFillEl!: HTMLElement;
  private xpLabelEl!: HTMLElement;
  private timerEl!: HTMLElement;
  private waveEl!: HTMLElement;
  private killsEl!: HTMLElement;
  private hpPillEl!: HTMLElement;
  private hpFillEl!: HTMLElement;
  private hpGhostEl!: HTMLElement;
  private hpShieldEl!: HTMLElement;
  private hpShieldTagEl!: HTMLElement;
  private hpTextEl!: HTMLElement;
  private portraitImgEl!: HTMLImageElement;
  private portraitFrameEl!: HTMLElement;
  private playerStatusRailEl!: HTMLElement;
  private lowHpVignetteEl!: HTMLElement;
  private minimapTitleEl!: HTMLElement;
  private minimapCountEl!: HTMLElement;
  private minimapProgFillEl!: HTMLElement;
  private bossHpGhostEl!: HTMLElement;
  private bossSubEl!: HTMLElement;
  private bossStatusRailEl!: HTMLElement;
  private lastPortraitHeroId = '';
  private lastHpPct = 100;
  private lastBossHpPct = 100;
  private lastBossName = '';
  private lastPlayerStatusSig = '';
  private lastBossStatusSig = '';
  private hpGhostTimer: number | null = null;
  private bossHpGhostTimer: number | null = null;
  private entryVeilEl!: HTMLElement;
  private lastPhase: GamePhase = 'lobby';
  private slotsEl!: HTMLElement;
  private slotsToggleBtn!: HTMLButtonElement;
  private slotsCountEl!: HTMLElement;
  private buildDrawerEl!: HTMLElement;
  private buildSynCountEl!: HTMLElement;
  private buildSynSectionEl!: HTMLElement;
  private buildBadgeSectionEl!: HTMLElement;
  private buildSlotsSectionEl!: HTMLElement;
  private buildDrawerCaretEl!: HTMLElement;
  private priorityBadgeEl!: HTMLElement;
  private lastSynergyListSig = '';
  private minimapBoxEl!: HTMLElement;
  private minimapCanvas!: HTMLCanvasElement;
  private minimapCtx!: CanvasRenderingContext2D;
  private bossBarWrapEl!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private bossHpFillEl!: HTMLElement;
  private alertEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private lobbyMuteBtn!: HTMLButtonElement;
  private lastSlotsSignature = '';
  private lastMinimapSignature = '';
  private lastSkillSig = '';

  private skillBarEl!: HTMLElement;
  private techSkillBtn!: HTMLButtonElement;
  private fishSkillBtn!: HTMLButtonElement;
  private heroSkillBtn!: HTMLButtonElement;
  private catSkillBtn!: HTMLButtonElement;
  private objectiveEl!: HTMLElement;
  private synergyEl!: HTMLElement;
  private goldPillEl!: HTMLElement;
  private goldNumEl!: HTMLElement;
  private fishPillEl!: HTMLElement;
  private fishNumEl!: HTMLElement;
  private sanityPillEl!: HTMLElement;
  private sanityTextEl!: HTMLElement;
  private sanityBarFillEl!: HTMLElement;
  private keysPillEl!: HTMLElement;
  private keysNumEl!: HTMLElement;
  private pendingPillEl!: HTMLElement;
  private pendingNumEl!: HTMLElement;
  private alignmentPillEl!: HTMLElement;
  private alignmentTextEl!: HTMLElement;
  private alignmentEyeEl!: HTMLElement;
  private vowStarRowEl!: HTMLElement;
  private vowBadgeEl!: HTMLElement;
  private banBadgeEl!: HTMLElement;
  private tideBadgeEl!: HTMLElement;
  private variantBadgeEl!: HTMLElement;
  private hauntBadgesEl!: HTMLElement;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.buildBaseLayout();
    this.applyVisualSettings(this.engine.getSettings());
    this.bindHotkeys();
    if (this.engine.consumeMetaBackupRecovered()) {
      this.showToast('⚠ 检测到主存档异常，已自动从备份槽恢复进度！');
    }
  }

  private buildBaseLayout(): void {
    this.root.innerHTML = '';

    // === 1. 营地大厅轻量顶部/底部操作栏（不遮挡营地场景，玩家可自由漫游试射）===
    this.lobbyHudContainer = document.createElement('div');
    this.lobbyHudContainer.className = 'lobby-hud';
    this.lobbyHudContainer.innerHTML = `
      <div class="lobby-top">
        <div class="lobby-title-card">
          <div class="lobby-title">${UI_SVG.heroes.replace('svg', 'svg style="width:15px;height:15px;"')} 暗夜星烬 · 星烬营地</div>
          <div id="lobby-loadout" class="lobby-loadout">出战：断誓守夜人 · 经典狸花猫 · 魂晶 0</div>
        </div>
        <div class="lobby-actions">
          <button class="icon-btn" id="lobby-btn-heroes">${UI_SVG.heroes}<span>换角色</span></button>
          <button class="icon-btn btn-arcane" id="lobby-btn-altar">${UI_SVG.altar}<span>祭坛</span></button>
          <button class="icon-btn btn-parchment" id="lobby-btn-archive">${UI_SVG.scroll}<span>圣卷/存档</span></button>
          <button class="icon-btn" id="lobby-btn-settings" title="设置">${UI_SVG.settings}</button>
          <button class="icon-btn" id="lobby-btn-fullscreen" title="全屏横屏游玩">${UI_SVG.fullscreen}</button>
          <button class="icon-btn" id="lobby-btn-mute" title="切换音效">${UI_SVG.soundOn}</button>
        </div>
      </div>
      <div class="lobby-bottom">
        <button id="lobby-prompt-btn" class="lobby-prompt-btn" style="display:none;"></button>
        <div class="lobby-cta-row">
          <div class="mode-toggle-group" id="lobby-mode-toggle" title="剧情巡礼含 5 拍引导与完整叙事；通关第一幕 (S3) 解锁随机轮回">
            <button type="button" class="mode-pill-btn is-active" id="mode-btn-story">剧情巡礼</button>
            <button type="button" class="mode-pill-btn is-locked" id="mode-btn-random">随机轮回</button>
          </div>
          <button class="primary-btn lobby-cta-btn lobby-cta-resume" id="lobby-btn-resume" style="display:none;">${UI_SVG.resume}<span>继续上次冒险</span></button>
          <button class="primary-btn lobby-cta-btn lobby-cta-resume-daily btn-iron-daily" id="lobby-btn-resume-daily" style="display:none;">${UI_SVG.resume}<span>继续每日挑战</span></button>
          <button class="primary-btn lobby-cta-btn" id="lobby-btn-enter">${UI_SVG.portal}<span>进入地牢（第1层）</span></button>
          <button class="icon-btn lobby-secondary-cta btn-gold" id="lobby-btn-bossrush" title="星烬死斗场（连战重塑 9 大 Boss，不覆盖主线存档）">⚔ 星烬死斗</button>
          <button class="icon-btn lobby-secondary-cta btn-arcane" id="lobby-btn-daily" title="今日挑战（全球同日同种子地牢）">✦ 今日种子</button>
        </div>
        <div class="lobby-hint">
          营地内可用 WASD 自由走动、方向键/鼠标打木桩试射，走近设施按 [E] 或直接点击上方按钮交互。地牢内 Shift=英雄技、空格=猫扑
        </div>
      </div>
    `;

    // === 2. 地牢战斗 HUD ===
    this.hudContainer = document.createElement('div');
    this.hudContainer.className = 'hud-top';
    this.hudContainer.style.display = 'none';
    this.hudContainer.innerHTML = `
      <div class="hud-stats-row hud-v4-grid">
        <div class="hud-left hud-v4-left">
          <div class="vital-cluster">
            <div class="hero-portrait-frame" id="hud-portrait-frame" data-tier="high">
              <img class="hero-portrait-img" id="hud-portrait-img" alt="" draggable="false" />
              <span class="xp-level-badge pixel-font" id="hud-level">LV.1</span>
            </div>
            <div class="vital-bars">
              <div class="vital-hp-bar hp-pill" id="hud-hp-pill" data-tier="high" title="当前生命值与护盾状态">
                <span class="hp-ghost-fill" id="hud-hp-ghost" style="width:100%"></span>
                <span class="hp-pill-fill" id="hud-hp-fill" style="width:100%"></span>
                <span class="hp-shield-fill" id="hud-hp-shield" style="width:0%"></span>
                <span class="hp-ticks" aria-hidden="true"><i></i><i></i><i></i></span>
                <span class="hp-pill-inner">
                  ${renderGothicIcon('heart', 13)}
                  <span id="hud-hp">100/100</span>
                  <span class="hp-shield-tag" id="hud-hp-shield-tag" style="display:none;"></span>
                </span>
              </div>
              <div class="vital-sub-row">
                <div class="stat-pill sanity-pill vital-sanity" id="hud-sanity" data-tier="lucid" title="心智 100%（澄明）">
                  <span class="sanity-icon">${renderGothicIcon('sanity', 11)}</span>
                  <span class="sanity-micro-bar"><span class="sanity-micro-fill" id="hud-sanity-fill" style="width:100%"></span></span>
                  <span class="sanity-text" id="hud-sanity-text">澄明 100%</span>
                </div>
              </div>
              <div class="xp-bar-wrapper vital-xp-bar" title="升级经验进度">
                <div class="xp-bar-fill" id="hud-xp-fill"></div>
              </div>
              <div class="vital-resources-row">
                <div class="stat-pill alignment-pill res-chip" id="hud-alignment" title="群星归位 · 克苏鲁降临度">
                  <span class="alignment-eye-slot" id="hud-alignment-eye">${renderGothicIcon('alignment', 11)}</span>
                  <span id="hud-alignment-text">微澜 0%</span>
                </div>
                <div class="stat-pill res-chip" title="本局击杀魔物数">${renderGothicIcon('skull', 11)} <span id="hud-kills">0</span></div>
                <div class="stat-pill res-chip" id="hud-gold" style="display:none; color:#f2d28b;" title="余烬（在余烬坊交易、回收与镀金）">${renderGothicIcon('ember', 11)} <span id="hud-gold-num">0</span></div>
                <div class="stat-pill fish-pill res-chip" id="hud-fish" style="display:none;" title="炙星鱼干（按 C 喂猫：+45 心智 & 3s 澄明定心）">${renderGothicIcon('fish', 11)} <span id="hud-fish-num">0</span></div>
                <div class="stat-pill res-chip" id="hud-keys" style="display:none; color:#e6c67c;" title="黄铜钥匙">${renderGothicIcon('key', 11)} <span id="hud-keys-num">0</span></div>
                <div class="stat-pill res-chip is-pending" id="hud-pending" style="display:none;" title="清理完当前房间后统一结算升级">${renderGothicIcon('star', 11)} <span id="hud-pending-num">0</span></div>
              </div>
            </div>
          </div>
          <div class="hud-compact-rail" id="hud-compact-rail">
            <span class="vow-micro-badge hud-vow-pin" id="hud-vow-badge" style="display:none;"></span>
            <span class="vow-micro-badge hud-priority-badge" id="hud-priority-badge" style="display:none;"></span>
            <button type="button" class="icon-btn slots-toggle-btn hud-build-toggle" id="btn-slots-toggle" title="展开/收起构筑、联动与印记（快捷键 B）" aria-expanded="false">
              ${UI_SVG.bag}
              <span class="build-toggle-label">构筑 <b id="slots-count">0</b></span>
              <span class="build-toggle-syn" id="hud-build-syn-count" style="display:none;">· 联动 0</span>
              <span class="build-toggle-caret" id="hud-build-caret">▾</span>
            </button>
            <div class="player-status-rail" id="hud-player-statuses" style="display:none;"></div>
            <div class="hud-build-drawer" id="hud-build-drawer" style="display:none;">
              <div class="hud-drawer-section" id="hud-drawer-badges-sec" style="display:none;">
                <div class="hud-drawer-heading">契约 · 局态印记</div>
                <div class="vow-star-row hud-v4-badges" id="hud-vow-star">
                  <span class="vow-micro-badge is-ban" id="hud-ban-badge" style="display:none;"></span>
                  <span class="vow-micro-badge is-tide" id="hud-tide-badge" style="display:none;"></span>
                  <span class="vow-micro-badge is-mode-random" id="hud-mode-badge" style="display:none;"></span>
                  <span class="vow-micro-badge is-variant" id="hud-variant-badge" style="display:none;"></span>
                  <span id="hud-mutator-badges" style="display:none; gap:4px; align-items:center; flex-wrap:wrap;"></span>
                  <span id="hud-haunt-badges" style="display:none; gap:4px; align-items:center; flex-wrap:wrap;"></span>
                </div>
              </div>
              <div class="hud-drawer-section" id="hud-drawer-syn-sec" style="display:none;">
                <div class="hud-drawer-heading">已激活联动</div>
                <div class="synergy-text hud-v4-synergy hud-drawer-syn-list" id="hud-synergy" style="display:none;"></div>
              </div>
              <div class="hud-drawer-section" id="hud-drawer-slots-sec">
                <div class="hud-drawer-heading">已获遗物（点击查详情）</div>
                <div class="slots-wrap hud-loadout-dock">
                  <div class="slot-strip" id="hud-slots"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="hud-center hud-v4-center">
          <div class="hud-center-plate">
            <span class="timer-text pixel-font" id="hud-timer">00:00</span>
            <span class="plate-sep"></span>
            <span class="wave-text" id="hud-wave">第 1 层 · 幽暗石窟</span>
          </div>
          <div class="objective-text" id="hud-objective" style="display:none;"></div>
          <div id="hud-boss-wrap" class="boss-hp-wrap" style="display:none;">
            <div class="boss-hp-head">
              <div class="boss-hp-title-col">
                <div id="hud-boss-name" class="boss-hp-name"></div>
                <div id="hud-boss-sub" class="boss-hp-sub"></div>
              </div>
              <div class="boss-status-rail" id="hud-boss-statuses"></div>
            </div>
            <div class="boss-hp-track">
              <div id="hud-boss-hp-ghost" class="boss-hp-ghost"></div>
              <div id="hud-boss-hp" class="boss-hp-fill"></div>
              <span class="boss-phase-tick" style="left:65%;" title="二阶段阈值"></span>
              <span class="boss-phase-tick" style="left:35%;" title="狂暴阈值"></span>
            </div>
          </div>
        </div>

        <div class="hud-right hud-v4-right">
          <div class="minimap-panel">
            <div class="minimap-meta-row">
              <span class="minimap-title" id="hud-minimap-title">星盘勘探</span>
              <span class="minimap-count" id="hud-minimap-count">1/1</span>
            </div>
            <div class="minimap-box" id="hud-minimap-box" role="button" tabindex="-1" title="点击或按 Tab 展开放大地图（鎏金=当前 / ?=未探索 / 锁印=上锁 / 绯红=Boss / 紫=宝库）">
              <canvas class="minimap-canvas" id="hud-minimap" width="156" height="106"></canvas>
              <span class="minimap-expand-hint" aria-hidden="true">Tab ⤢</span>
            </div>
            <div class="minimap-prog-track"><span class="minimap-prog-fill" id="hud-minimap-prog" style="width:0%"></span></div>
          </div>
          <div class="hud-tool-strip">
            <button class="icon-btn" id="btn-save" title="立即保存战局进度">${UI_SVG.save}<span class="btn-text">存档</span></button>
            <button class="icon-btn" id="btn-settings" title="设置（缩放 / 摇杆 / 音量）">${UI_SVG.settings}</button>
            <button class="icon-btn" id="btn-fullscreen" title="全屏游玩">${UI_SVG.fullscreen}</button>
            <button class="icon-btn" id="btn-mute" title="切换音效">${UI_SVG.soundOn}</button>
            <button class="icon-btn" id="btn-pause" title="暂停 (ESC)">${UI_SVG.pause}<span class="btn-text">暂停</span></button>
          </div>
        </div>
      </div>
    `;

    this.lowHpVignetteEl = document.createElement('div');
    this.lowHpVignetteEl.className = 'low-hp-vignette';
    this.lowHpVignetteEl.style.display = 'none';

    this.alertEl = document.createElement('div');
    this.alertEl.className = 'boss-banner';
    this.alertEl.style.display = 'none';

    this.toastContainer = document.createElement('div');
    this.toastContainer.className = 'toast-stack';

    this.modalContainer = document.createElement('div');
    this.modalContainer.className = 'modal-overlay';
    this.modalContainer.style.display = 'none';

    // 主动技能栏：禁械技（拥有科技遗物后自动解锁）+ 猫扑 + 英雄技（键盘与触屏零延迟瞬发）
    this.skillBarEl = document.createElement('div');
    this.skillBarEl.className = 'skill-bar';
    this.skillBarEl.style.display = 'none';
    this.skillBarEl.innerHTML = `
      <button class="skill-btn is-tech-skill" id="btn-tech-skill" style="display:none;" title="禁械脉冲（Q）">
        <span class="skill-face">${UI_SVG.skill}</span>
        <span class="skill-label">禁械脉冲</span>
        <span class="skill-key">Q</span>
        <span class="skill-cd"></span>
        <span class="skill-cd-text"></span>
      </button>
      <button class="skill-btn is-fish-skill" id="btn-fish-skill" title="喂猫吃炙星鱼干（C）：+45 心智 & 3s 澄明定心">
        <span class="skill-face">${renderGothicIcon('fish', 16)}</span>
        <span class="skill-label">喂猫</span>
        <span class="skill-key">C</span>
        <span class="fish-count-badge" id="btn-fish-count">0</span>
      </button>
      <button class="skill-btn" id="btn-cat-skill" title="猫扑（空格）">
        <span class="skill-face">${UI_SVG.paw}</span>
        <span class="skill-label">猫扑</span>
        <span class="skill-key">空格</span>
        <span class="skill-cd"></span>
        <span class="skill-cd-text"></span>
      </button>
      <button class="skill-btn" id="btn-hero-skill" title="英雄主动技（Shift / 鼠标右键）">
        <span class="skill-face">${UI_SVG.skill}</span>
        <span class="skill-label"></span>
        <span class="skill-key">Shift</span>
        <span class="skill-cd"></span>
        <span class="skill-cd-text"></span>
      </button>
    `;

    this.entryVeilEl = document.createElement('div');
    this.entryVeilEl.id = 'dungeon-entry-veil';
    this.entryVeilEl.className = 'dungeon-entry-veil';
    this.entryVeilEl.setAttribute('aria-hidden', 'true');

    this.root.appendChild(this.entryVeilEl);
    this.root.appendChild(this.lobbyHudContainer);
    this.root.appendChild(this.lowHpVignetteEl);
    this.root.appendChild(this.hudContainer);
    this.root.appendChild(this.alertEl);
    this.root.appendChild(this.modalContainer);
    this.root.appendChild(this.toastContainer);
    this.root.appendChild(this.skillBarEl);

    this.lobbyLoadoutTextEl = this.lobbyHudContainer.querySelector('#lobby-loadout')!;
    this.lobbyPromptBtn = this.lobbyHudContainer.querySelector('#lobby-prompt-btn')!;
    this.lobbyResumeBtn = this.lobbyHudContainer.querySelector('#lobby-btn-resume')!;
    this.lobbyResumeDailyBtn = this.lobbyHudContainer.querySelector('#lobby-btn-resume-daily')!;
    this.lobbyMuteBtn = this.lobbyHudContainer.querySelector('#lobby-btn-mute')!;

    this.xpFillEl = this.hudContainer.querySelector('#hud-xp-fill')!;
    this.xpLabelEl = this.hudContainer.querySelector('#hud-level')!;
    this.timerEl = this.hudContainer.querySelector('#hud-timer')!;
    this.waveEl = this.hudContainer.querySelector('#hud-wave')!;
    this.killsEl = this.hudContainer.querySelector('#hud-kills')!;
    this.hpPillEl = this.hudContainer.querySelector('#hud-hp-pill')!;
    this.hpFillEl = this.hudContainer.querySelector('#hud-hp-fill')!;
    this.hpGhostEl = this.hudContainer.querySelector('#hud-hp-ghost')!;
    this.hpShieldEl = this.hudContainer.querySelector('#hud-hp-shield')!;
    this.hpShieldTagEl = this.hudContainer.querySelector('#hud-hp-shield-tag')!;
    this.hpTextEl = this.hudContainer.querySelector('#hud-hp')!;
    this.portraitFrameEl = this.hudContainer.querySelector('#hud-portrait-frame')!;
    this.portraitImgEl = this.hudContainer.querySelector('#hud-portrait-img')!;
    this.playerStatusRailEl = this.hudContainer.querySelector('#hud-player-statuses')!;
    this.minimapTitleEl = this.hudContainer.querySelector('#hud-minimap-title')!;
    this.minimapCountEl = this.hudContainer.querySelector('#hud-minimap-count')!;
    this.minimapProgFillEl = this.hudContainer.querySelector('#hud-minimap-prog')!;
    this.bossHpGhostEl = this.hudContainer.querySelector('#hud-boss-hp-ghost')!;
    this.bossSubEl = this.hudContainer.querySelector('#hud-boss-sub')!;
    this.bossStatusRailEl = this.hudContainer.querySelector('#hud-boss-statuses')!;
    this.slotsEl = this.hudContainer.querySelector('#hud-slots')!;
    this.slotsToggleBtn = this.hudContainer.querySelector('#btn-slots-toggle')!;
    this.slotsCountEl = this.hudContainer.querySelector('#slots-count')!;
    this.buildDrawerEl = this.hudContainer.querySelector('#hud-build-drawer')!;
    this.buildSynCountEl = this.hudContainer.querySelector('#hud-build-syn-count')!;
    this.buildSynSectionEl = this.hudContainer.querySelector('#hud-drawer-syn-sec')!;
    this.buildBadgeSectionEl = this.hudContainer.querySelector('#hud-drawer-badges-sec')!;
    this.buildSlotsSectionEl = this.hudContainer.querySelector('#hud-drawer-slots-sec')!;
    this.buildDrawerCaretEl = this.hudContainer.querySelector('#hud-build-caret')!;
    this.priorityBadgeEl = this.hudContainer.querySelector('#hud-priority-badge')!;
    this.minimapBoxEl = this.hudContainer.querySelector('#hud-minimap-box')!;
    this.minimapCanvas = this.hudContainer.querySelector('#hud-minimap')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.bossBarWrapEl = this.hudContainer.querySelector('#hud-boss-wrap')!;
    this.bossNameEl = this.hudContainer.querySelector('#hud-boss-name')!;
    this.bossHpFillEl = this.hudContainer.querySelector('#hud-boss-hp')!;
    this.muteBtn = this.hudContainer.querySelector('#btn-mute')!;
    this.objectiveEl = this.hudContainer.querySelector('#hud-objective')!;
    this.synergyEl = this.hudContainer.querySelector('#hud-synergy')!;
    this.goldPillEl = this.hudContainer.querySelector('#hud-gold')!;
    this.goldNumEl = this.hudContainer.querySelector('#hud-gold-num')!;
    this.fishPillEl = this.hudContainer.querySelector('#hud-fish')!;
    this.fishNumEl = this.hudContainer.querySelector('#hud-fish-num')!;
    this.sanityPillEl = this.hudContainer.querySelector('#hud-sanity')!;
    this.sanityTextEl = this.hudContainer.querySelector('#hud-sanity-text')!;
    this.sanityBarFillEl = this.hudContainer.querySelector('#hud-sanity-fill')!;
    this.keysPillEl = this.hudContainer.querySelector('#hud-keys')!;
    this.keysNumEl = this.hudContainer.querySelector('#hud-keys-num')!;
    this.pendingPillEl = this.hudContainer.querySelector('#hud-pending')!;
    this.pendingNumEl = this.hudContainer.querySelector('#hud-pending-num')!;
    this.alignmentPillEl = this.hudContainer.querySelector('#hud-alignment')!;
    this.alignmentTextEl = this.hudContainer.querySelector('#hud-alignment-text')!;
    this.alignmentEyeEl = this.hudContainer.querySelector('#hud-alignment-eye')!;
    this.vowStarRowEl = this.hudContainer.querySelector('#hud-vow-star')!;
    this.vowBadgeEl = this.hudContainer.querySelector('#hud-vow-badge')!;
    this.banBadgeEl = this.hudContainer.querySelector('#hud-ban-badge')!;
    this.tideBadgeEl = this.hudContainer.querySelector('#hud-tide-badge')!;
    this.variantBadgeEl = this.hudContainer.querySelector('#hud-variant-badge')!;
    this.hauntBadgesEl = this.hudContainer.querySelector('#hud-haunt-badges')!;
    this.alignmentEyeEl.innerHTML = `<img src="${ABYSS_V5_URIS.eye}" alt="" draggable="false" />`;
    this.techSkillBtn = this.skillBarEl.querySelector('#btn-tech-skill')!;
    const techIconFace = this.techSkillBtn.querySelector('.skill-face')!;
    techIconFace.innerHTML = `<img class="tech-skill-icon" src="${TECH_ACTIVE_BTN_URI}" alt="" draggable="false" />`;
    this.fishSkillBtn = this.skillBarEl.querySelector('#btn-fish-skill')!;
    this.heroSkillBtn = this.skillBarEl.querySelector('#btn-hero-skill')!;
    this.catSkillBtn = this.skillBarEl.querySelector('#btn-cat-skill')!;

    // 大厅交互绑定
    this.lobbyHudContainer.querySelector('#lobby-btn-heroes')!.addEventListener('click', () => {
      this.openLobbyModal('heroes');
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-altar')!.addEventListener('click', () => {
      this.openLobbyModal('altar');
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-archive')!.addEventListener('click', () => {
      this.openLobbyModal('archive');
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-settings')!.addEventListener('click', () => {
      this.openSettingsModal('controls', true);
    });
    this.lobbyMuteBtn.addEventListener('click', () => this.toggleMute());
    const lobbyFsBtn = this.lobbyHudContainer.querySelector('#lobby-btn-fullscreen') as HTMLButtonElement;
    const hudFsBtn = this.hudContainer.querySelector('#btn-fullscreen') as HTMLButtonElement;
    if (!document.documentElement.requestFullscreen) {
      lobbyFsBtn.style.display = 'none';
      hudFsBtn.style.display = 'none';
    } else {
      lobbyFsBtn.addEventListener('click', () => this.toggleFullscreen());
      hudFsBtn.addEventListener('click', () => this.toggleFullscreen());
    }
    this.lobbyPromptBtn.addEventListener('click', () => {
      if (this.activeLobbySpotId) {
        this.engine.activateLobbySpot(this.activeLobbySpotId);
      }
    });
    this.lobbyResumeBtn.addEventListener('click', () => {
      if (!this.engine.resumeSavedRun('normal')) {
        this.showToast('⚠ 未找到有效的普通冒险存档');
      }
    });
    this.lobbyResumeDailyBtn.addEventListener('click', () => {
      if (!this.engine.resumeSavedRun('daily')) {
        this.showToast('⚠ 未找到有效的今日挑战存档');
      }
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-enter')!.addEventListener('click', () => {
      this.requestStartWithOverwriteCheck('normal');
    });
    const modeStoryBtn = this.lobbyHudContainer.querySelector('#mode-btn-story') as HTMLButtonElement | null;
    const modeRandomBtn = this.lobbyHudContainer.querySelector('#mode-btn-random') as HTMLButtonElement | null;
    modeStoryBtn?.addEventListener('click', () => {
      this.engine.setPreferredMode('story');
    });
    modeRandomBtn?.addEventListener('click', () => {
      if (!this.engine.isRandomModeUnlocked()) {
        this.showToast('通关第一幕（第 3 层）即可解锁【随机轮回】模式！');
        return;
      }
      this.engine.setPreferredMode('random');
      this.showToast(
        this.engine.isChaosTierUnlocked()
          ? '已切换【随机轮回 · 终局混沌】（跨界剧场 + 双词缀）'
          : '已切换【随机轮回】（零对白 · 跨界 Boss 剧场混搭）'
      );
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-bossrush')!.addEventListener('click', () => {
      this.openVowPickerModal({ bossRush: true });
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-daily')!.addEventListener('click', () => {
      this.requestStartWithOverwriteCheck('daily');
    });

    // 地牢 HUD 交互绑定
    this.hudContainer.querySelector('#btn-save')!.addEventListener('click', () => {
      if (this.engine.saveCurrentRun()) {
        this.showToast('💾 战局进度已保存！（切换房间或每10秒会自动存档）');
      }
    });
    this.hudContainer.querySelector('#btn-settings')!.addEventListener('click', () => {
      this.openSettingsModal('controls', false);
    });
    this.minimapBoxEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleBigMapModal();
    });
    this.slotsToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.slotsExpanded = !this.slotsExpanded;
      this.applySlotsVisibility();
    });
    this.buildDrawerEl.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('pointerdown', (e) => {
      if (!this.slotsExpanded) return;
      if (this.engine.getSettings().slotsMode === 'expanded') return;
      const t = e.target as Node | null;
      if (t && (this.buildDrawerEl.contains(t) || this.slotsToggleBtn.contains(t))) return;
      if (t && (t as HTMLElement).closest?.('.item-detail-backdrop')) return;
      this.slotsExpanded = false;
      this.applySlotsVisibility();
    });
    this.muteBtn.addEventListener('click', () => this.toggleMute());
    this.hudContainer.querySelector('#btn-pause')!.addEventListener('click', () => {
      this.engine.togglePause();
    });
    // 阻止技能栏触控冒泡到画布或长按弹出浏览器右键菜单；改用 pointerdown/touchstart 零延迟瞬发，避免多指按住摇杆时吞 click
    this.skillBarEl.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: false });
    this.skillBarEl.addEventListener('contextmenu', (e) => e.preventDefault());
    const bindInstantSkill = (btn: HTMLButtonElement, fn: () => void) => {
      let lastFireAt = 0;
      const fire = (e: Event) => {
        e.stopPropagation();
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        if (now - lastFireAt < 75) return;
        lastFireAt = now;
        fn();
      };
      btn.addEventListener('pointerdown', fire);
      btn.addEventListener('touchstart', fire, { passive: false });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    };
    bindInstantSkill(this.techSkillBtn, () => this.engine.triggerTechSkill());
    bindInstantSkill(this.fishSkillBtn, () => this.engine.triggerFeedCatFish());
    bindInstantSkill(this.heroSkillBtn, () => this.engine.triggerHeroSkill());
    bindInstantSkill(this.catSkillBtn, () => this.engine.triggerCatPounce());
  }

  private toggleMute(): void {
    const nextMuted = !this.engine.sound.isMuted();
    const s = this.engine.updateSettings({ muted: nextMuted });
    this.applyVisualSettings(s);
  }

  private applyVisualSettings(s: GameSettings): void {
    const iconHtml = s.muted ? UI_SVG.soundOff : UI_SVG.soundOn;
    this.muteBtn.innerHTML = iconHtml;
    this.lobbyMuteBtn.innerHTML = iconHtml;

    this.root.style.setProperty('--hud-opacity', `${s.hudOpacity}`);
    this.root.style.setProperty('--skill-offset-x', `${s.skillOffsetX}px`);
    this.root.style.setProperty('--skill-offset-y', `${s.skillOffsetY}px`);
    this.root.style.setProperty('--skill-scale', `${s.skillScale}`);
    this.applySlotsVisibility();
  }

  private applySlotsVisibility(): void {
    const mode = this.engine.getSettings().slotsMode;
    const count = this.slotsEl.children.length;
    const synCount = this.latestHudSnapshot?.synergies?.length ?? 0;
    const hasExtraBadges = this.hasDrawerBadgesVisible();
    this.slotsCountEl.textContent = `${count}`;
    if (synCount > 0) {
      this.buildSynCountEl.style.display = 'inline';
      this.buildSynCountEl.textContent = `· 联动 ${synCount}`;
    } else {
      this.buildSynCountEl.style.display = 'none';
    }

    this.buildSlotsSectionEl.style.display = count > 0 && mode !== 'hidden' ? 'flex' : 'none';
    this.slotsEl.classList.remove('is-hidden', 'is-popover');

    const nothingInDrawer = (count === 0 || mode === 'hidden') && synCount === 0 && !hasExtraBadges;
    if (mode === 'hidden' && synCount === 0 && !hasExtraBadges) {
      this.slotsToggleBtn.style.display = 'none';
      this.buildDrawerEl.style.display = 'none';
      this.buildDrawerEl.classList.remove('is-pinned');
      return;
    }
    if (nothingInDrawer) {
      this.slotsToggleBtn.style.display = 'none';
      this.buildDrawerEl.style.display = 'none';
      this.buildDrawerEl.classList.remove('is-pinned');
      this.slotsToggleBtn.setAttribute('aria-expanded', 'false');
      return;
    }

    if (mode === 'expanded') {
      this.slotsToggleBtn.style.display = 'inline-flex';
      this.slotsToggleBtn.classList.add('is-active');
      this.slotsToggleBtn.setAttribute('aria-expanded', 'true');
      this.buildDrawerCaretEl.textContent = '▴';
      this.buildDrawerEl.style.display = 'flex';
      this.buildDrawerEl.classList.add('is-pinned');
      return;
    }

    // auto 模式（默认）：无论持有几件装备/联动，左上角默认仅保留紧凑折叠按钮，点击或按 B 悬浮展开
    this.buildDrawerEl.classList.remove('is-pinned');
    this.slotsToggleBtn.style.display = 'inline-flex';
    this.slotsToggleBtn.classList.toggle('is-active', this.slotsExpanded);
    this.slotsToggleBtn.setAttribute('aria-expanded', String(this.slotsExpanded));
    if (this.slotsExpanded) {
      this.engine.markFtueDone('build_drawer');
    }
    this.buildDrawerCaretEl.textContent = this.slotsExpanded ? '▴' : '▾';
    this.buildDrawerEl.style.display = this.slotsExpanded ? 'flex' : 'none';
  }

  private hasDrawerBadgesVisible(): boolean {
    const modeBadge = this.hudContainer.querySelector('#hud-mode-badge') as HTMLElement | null;
    const mutBadges = this.hudContainer.querySelector('#hud-mutator-badges') as HTMLElement | null;
    return Boolean(
      this.banBadgeEl.style.display !== 'none' ||
        this.tideBadgeEl.style.display !== 'none' ||
        this.variantBadgeEl.style.display !== 'none' ||
        this.hauntBadgesEl.style.display !== 'none' ||
        (modeBadge && modeBadge.style.display !== 'none') ||
        (mutBadges && mutBadges.style.display !== 'none')
    );
  }

  private toggleFullscreen(): void {
    const doc = document as Document & { exitFullscreen?: () => Promise<void> };
    const el = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
    if (!doc.fullscreenElement) {
      el.requestFullscreen?.()
        .then(() => {
          const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          orient?.lock?.('landscape').catch(() => {});
        })
        .catch(() => {});
    } else {
      doc.exitFullscreen?.().catch(() => {});
    }
  }

  private bindHotkeys(): void {
    window.addEventListener(
      'keydown',
      (e) => {
        const lower = e.key.toLowerCase();
        // Tab / M：战斗中切换放大版地牢全图；Esc 优先关闭放大地图或道具详注浮卡
        if (lower === 'tab' || lower === 'm') {
          const canToggle =
            this.bigMapOpen ||
            (this.latestHudSnapshot?.phase === 'playing' &&
              !this.settingsOpen &&
              !this.itemDetailOpen &&
              this.hudContainer.style.display !== 'none');
          if (canToggle) {
            e.preventDefault();
            e.stopPropagation();
            if (!e.repeat) this.toggleBigMapModal();
            return;
          }
        }
        if (lower === 'b' && !e.repeat) {
          const canFold =
            this.latestHudSnapshot?.phase === 'playing' &&
            !this.settingsOpen &&
            !this.itemDetailOpen &&
            this.hudContainer.style.display !== 'none' &&
            this.slotsToggleBtn.style.display !== 'none';
          if (canFold) {
            e.preventDefault();
            e.stopPropagation();
            this.slotsExpanded = !this.slotsExpanded;
            this.applySlotsVisibility();
            return;
          }
        }
        if (lower === 'escape') {
          if (this.itemDetailOpen) {
            e.preventDefault();
            e.stopPropagation();
            this.closeItemDetailModal();
            return;
          }
          if (this.bigMapOpen) {
            e.preventDefault();
            e.stopPropagation();
            this.closeBigMapModal();
            return;
          }
          if (this.slotsExpanded && this.engine.getSettings().slotsMode !== 'expanded') {
            e.preventDefault();
            e.stopPropagation();
            this.slotsExpanded = false;
            this.applySlotsVisibility();
            return;
          }
        }

        if (e.key !== '1' && e.key !== '2' && e.key !== '3') return;
        const idx = Number(e.key) - 1;

        if (this.currentChoices.length > 0 && this.currentChoices[idx]) {
          const picked = this.currentChoices[idx];
          this.currentChoices = [];
          this.engine.applyUpgradeChoice(picked);
          return;
        }

        if (this.currentEventChoices.length > 0 && this.currentEventChoices[idx]) {
          const picked = this.currentEventChoices[idx];
          if (!picked.disabled) {
            this.currentEventChoices = [];
            this.engine.resolveRoomEvent(picked.id);
          }
        }
      },
      true
    );
  }

  public updateHud(s: HudSnapshot): void {
    this.latestHudSnapshot = s;
    if (s.phase === 'lobby') {
      this.lobbyHudContainer.style.display = 'flex';
      this.hudContainer.style.display = 'none';
      this.skillBarEl.style.display = 'none';
      this.alertEl.style.display = 'none';
      this.lowHpVignetteEl.style.display = 'none';
      this.refreshLobbyHudBar(s);
      return;
    }

    this.lobbyHudContainer.style.display = 'none';
    this.hudContainer.style.display = 'flex';
    const previewSkills = this.settingsOpen && this.settingsTab === 'controls';
    this.skillBarEl.style.display = s.phase === 'playing' || previewSkills ? 'flex' : 'none';

    const xpPct = Math.min(100, (s.xp / Math.max(1, s.xpToNext)) * 100);
    this.xpFillEl.style.width = `${xpPct}%`;
    this.xpLabelEl.textContent = `LV.${s.level}`;

    this.timerEl.textContent = this.formatTime(s.elapsedSeconds);
    const roomLabel = replaceCommonEmojisWithSvg(ROOM_TYPE_LABELS[s.roomType], 11);
    const echoBadges = (s.bossEchoes ?? [])
      .map((e) => (e === 'bell_echo' ? '裂钟' : '碎冠'))
      .join(' ');
    const modifierBadge = s.stageModifier ? ` · ${s.stageModifier}` : '';
    this.waveEl.innerHTML = `${roomLabel} (${s.clearedCount}/${s.totalCombatAndBossRooms})${
      echoBadges ? ` · ${echoBadges}` : ''
    }${modifierBadge}`;
    this.minimapTitleEl.textContent = s.stageName;
    const exploredCount = s.minimapRooms.filter((r) => r.visited).length;
    const totalRooms = Math.max(1, s.minimapRooms.length);
    this.minimapCountEl.textContent = `已探 ${exploredCount}/${totalRooms}`;
    this.minimapProgFillEl.style.width = `${Math.min(100, (exploredCount / totalRooms) * 100).toFixed(1)}%`;

    // 英雄肖像绑定（仅换人时更新 src）
    const curHeroId = s.heroId ?? this.engine.getSelectedHeroId();
    if (curHeroId !== this.lastPortraitHeroId) {
      this.lastPortraitHeroId = curHeroId;
      const uri = getHeroPortraitUri(curHeroId);
      if (uri) this.portraitImgEl.src = uri;
    }

    // 血条 + 延迟掉血残影 + 独立护盾层 + 低血暗角呼吸预警
    const shieldVal = Math.max(0, Math.round(s.shield ?? 0));
    this.hpTextEl.textContent = `${s.hp}/${s.maxHp}`;
    const hpPct = s.maxHp > 0 ? Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100)) : 0;
    this.hpFillEl.style.width = `${hpPct.toFixed(1)}%`;
    if (hpPct < this.lastHpPct - 0.5) {
      const ghostFrom = this.lastHpPct;
      this.hpGhostEl.style.transition = 'none';
      this.hpGhostEl.style.width = `${ghostFrom.toFixed(1)}%`;
      if (this.hpGhostTimer) window.clearTimeout(this.hpGhostTimer);
      this.hpGhostTimer = window.setTimeout(() => {
        this.hpGhostEl.style.transition = 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
        this.hpGhostEl.style.width = `${hpPct.toFixed(1)}%`;
      }, 150);
    } else if (hpPct > this.lastHpPct) {
      this.hpGhostEl.style.transition = 'none';
      this.hpGhostEl.style.width = `${hpPct.toFixed(1)}%`;
    }
    this.lastHpPct = hpPct;
    if (shieldVal > 0) {
      const shPct = Math.min(100, (shieldVal / Math.max(20, s.maxHp * 0.35)) * 100);
      this.hpShieldEl.style.width = `${shPct.toFixed(1)}%`;
      this.hpShieldTagEl.style.display = 'inline';
      this.hpShieldTagEl.textContent = `+${shieldVal}`;
    } else {
      this.hpShieldEl.style.width = '0%';
      this.hpShieldTagEl.style.display = 'none';
    }
    const hpTier = hpPct <= 30 ? 'low' : hpPct <= 60 ? 'mid' : 'high';
    if (this.hpPillEl.dataset.tier !== hpTier) {
      this.hpPillEl.dataset.tier = hpTier;
    }
    this.portraitFrameEl.dataset.tier = s.calmActive ? 'calm' : shieldVal > 0 ? 'shield' : hpTier;
    this.lowHpVignetteEl.style.display = s.phase === 'playing' && hpPct > 0 && hpPct <= 30 ? 'block' : 'none';
    this.killsEl.textContent = `${s.kills}`;

    // 实时 Buff / Debuff 状态徽章行
    const statuses = s.playerStatuses ?? [];
    const stSig = statuses.map((st) => `${st.id}:${st.label}:${st.timerText ?? ''}`).join('|');
    if (stSig !== this.lastPlayerStatusSig) {
      this.lastPlayerStatusSig = stSig;
      if (statuses.length > 0) {
        const shown = statuses.slice(0, 2);
        const extra = statuses.length - shown.length;
        this.playerStatusRailEl.style.display = 'flex';
        this.playerStatusRailEl.innerHTML =
          shown
            .map(
              (st) =>
                `<span class="status-chip is-${st.tone}" title="${st.tooltip ?? st.label}">${renderGothicIcon(
                  st.icon as Parameters<typeof renderGothicIcon>[0],
                  11
                )}<span>${st.label}${st.timerText ? ` ${st.timerText}` : ''}</span></span>`
            )
            .join('') +
          (extra > 0
            ? `<span class="status-chip is-mini" title="${statuses.slice(2).map((x) => x.label).join('、')}">+${extra}</span>`
            : '');
      } else {
        this.playerStatusRailEl.style.display = 'none';
        this.playerStatusRailEl.innerHTML = '';
      }
    }

    // 局内余烬 / 炙星鱼干 / 心智 / 钥匙 / 待结算升级
    this.goldNumEl.textContent = `${s.gold ?? 0}`;
    this.goldPillEl.style.display = (s.gold ?? 0) > 0 ? 'flex' : 'none';
    const fishCount = s.driedFish ?? 0;
    this.fishNumEl.textContent = `${fishCount}`;
    this.fishPillEl.style.display = fishCount > 0 ? 'flex' : 'none';

    const sanVal = Math.max(0, Math.min(100, Math.round(s.sanity ?? 100)));
    const sanTier = s.sanityTier ?? 'lucid';
    const calmActive = Boolean(s.calmActive);
    const tierMeta: Record<string, { name: string; desc: string }> = {
      lucid: { name: '澄明', desc: '心智平稳，无负面状态' },
      uneasy: { name: '躁动', desc: '暴击率 +8%，诅咒/科技伤 +10%，敌方弹速 +8%' },
      frayed: { name: '失衡', desc: '受到伤害 +20%，回复效率 -25%（暴击 +8%，诅咒/科技 +10%）' },
      shattered: { name: '溃散', desc: '每 4 秒心悸扣 3 血（最低留 1 HP），受伤 +20%，回复 -25%，请尽快按 C 喂猫！' }
    };
    const tm = tierMeta[sanTier] ?? tierMeta.lucid;
    this.sanityTextEl.textContent = calmActive ? `定心 ${sanVal}%` : `${tm.name} ${sanVal}%`;
    this.sanityBarFillEl.style.width = `${sanVal}%`;
    this.sanityPillEl.dataset.tier = sanTier;
    this.sanityPillEl.classList.toggle('is-calm', calmActive);
    this.sanityPillEl.title = calmActive
      ? `心智 ${sanVal}%（✨ 澄明定心中：免疫掉 San、减伤 15%）`
      : `心智 ${sanVal}%（${tm.name}）：${tm.desc}`;

    this.keysNumEl.textContent = `${s.keys ?? 0}`;
    this.keysPillEl.style.display = (s.keys ?? 0) > 0 ? 'flex' : 'none';
    this.pendingNumEl.textContent = `${s.pendingLevelUps ?? 0}`;
    this.pendingPillEl.style.display = (s.pendingLevelUps ?? 0) > 0 ? 'flex' : 'none';

    if (s.alignment) {
      this.alignmentTextEl.textContent = `${s.alignment.name} ${s.alignment.pct}%`;
      this.alignmentPillEl.title = `群星归位（${s.alignment.pct}% · ${s.alignment.name}）：${s.alignment.desc}`;
      this.alignmentPillEl.style.setProperty('--align-color', s.alignment.color);
      this.alignmentPillEl.dataset.tier = `${s.alignment.tier}`;
      this.alignmentEyeEl.style.transform = `scale(${(0.95 + s.alignment.tier * 0.08).toFixed(2)})`;
    }

    // R4/R5a/R5b/V1.3-P2/V2.0 顶部状态栏：誓约 + 星蚀阶 + 今日星象禁用流派 + 潮汐相位/茧膜 + 房型变体 + 古神纠缠徽章
    if (
      s.activeVow ||
      (s.ascensionLevel ?? 0) > 0 ||
      s.bannedArchetype ||
      s.tideState ||
      s.cocoonState ||
      s.combatVariantBadge ||
      (s.hauntBadges && s.hauntBadges.length > 0)
    ) {
      this.vowStarRowEl.style.display = 'flex';
      if (s.activeVow) {
        const ascTag = (s.ascensionLevel ?? 0) > 0 ? ` · 🌑${s.ascensionLevel}` : '';
        const tierR = s.activeVow.tier === 3 ? ' III' : s.activeVow.tier === 2 ? ' II' : '';
        const brPrefix = s.isBossRush ? `⚔ 死斗 ${s.bossRushWave ?? 1}/${s.bossRushTotal ?? 9} · ` : '';
        const vowRaw = `${brPrefix}${s.activeVow.name}${tierR}${s.isBossRush ? '' : ascTag}`;
        this.vowBadgeEl.style.display = 'inline-flex';
        if (this.vowBadgeEl.dataset.raw !== vowRaw) {
          this.vowBadgeEl.dataset.raw = vowRaw;
          this.vowBadgeEl.innerHTML = replaceCommonEmojisWithSvg(vowRaw, 12);
        }
        this.vowBadgeEl.title = `${s.activeVow.name}${tierR}：${s.activeVow.shortDesc}${
          (s.ascensionLevel ?? 0) > 0 ? ` | 当前难度：${getAscensionConfig(s.ascensionLevel!).name}` : ''
        }`;
        this.vowBadgeEl.style.setProperty('--badge-color', s.activeVow.color);
      } else {
        this.vowBadgeEl.style.display = 'none';
      }
      if (s.bannedArchetype) {
        const banRaw = `🚫 禁:${s.bannedArchetype.name}`;
        this.banBadgeEl.style.display = 'inline-flex';
        if (this.banBadgeEl.dataset.raw !== banRaw) {
          this.banBadgeEl.dataset.raw = banRaw;
          this.banBadgeEl.innerHTML = replaceCommonEmojisWithSvg(banRaw, 12);
        }
        this.banBadgeEl.title = `今日星象禁用流派：本局三选一池排除【${s.bannedArchetype.name}】主归属道具`;
        this.banBadgeEl.style.setProperty('--badge-color', s.bannedArchetype.color);
      } else {
        this.banBadgeEl.style.display = 'none';
      }
      if (s.tideState) {
        const rem = Math.max(1, Math.ceil(s.tideState.duration - s.tideState.timer));
        this.tideBadgeEl.style.display = 'inline-flex';
        let tideRaw = '';
        if (s.tideState.phase === 'high') {
          tideRaw = `🌊 涨潮 ${rem}s`;
          this.tideBadgeEl.title = '涨潮相位：玩家移速 -12%，敌方弹速 +18%';
          this.tideBadgeEl.style.setProperty('--badge-color', '#38bdf8');
        } else if (s.tideState.phase === 'rising') {
          tideRaw = `⚠ 涨潮将至 ${rem}s`;
          this.tideBadgeEl.title = '潮水预警：即将进入涨潮相位，注意走位';
          this.tideBadgeEl.style.setProperty('--badge-color', '#facc15');
        } else {
          tideRaw = `✦ 落潮 ${rem}s`;
          this.tideBadgeEl.title = '落潮相位：玩家移速 +8%，科技强度 +18%';
          this.tideBadgeEl.style.setProperty('--badge-color', '#5eead4');
        }
        if (this.tideBadgeEl.dataset.raw !== tideRaw) {
          this.tideBadgeEl.dataset.raw = tideRaw;
          this.tideBadgeEl.innerHTML = replaceCommonEmojisWithSvg(tideRaw, 12);
        }
      } else if (s.cocoonState) {
        this.tideBadgeEl.style.display = 'inline-flex';
        let cocRaw = '';
        if (s.cocoonState.sealed) {
          cocRaw = `🕸 茧膜封门 ${Math.ceil(s.cocoonState.hp)}/${s.cocoonState.maxHp}`;
          this.tideBadgeEl.title = '活体岩壁已封门：靠近出口攻击或按 E 撕开琥珀茧膜';
          this.tideBadgeEl.style.setProperty('--badge-color', '#f59e0b');
        } else {
          const rem = Math.max(1, Math.ceil(s.cocoonState.timer));
          cocRaw = `⏳ 活体封门 ${rem}s`;
          this.tideBadgeEl.title = '沉眠之茧活体岩壁正在愈合：倒计时归零前清房可免封门';
          this.tideBadgeEl.style.setProperty('--badge-color', '#fbbf24');
        }
        if (this.tideBadgeEl.dataset.raw !== cocRaw) {
          this.tideBadgeEl.dataset.raw = cocRaw;
          this.tideBadgeEl.innerHTML = replaceCommonEmojisWithSvg(cocRaw, 12);
        }
      } else {
        this.tideBadgeEl.style.display = 'none';
      }
      if (s.combatVariantBadge) {
        const varRaw = `⛨ ${s.combatVariantBadge.name} · ${s.combatVariantBadge.status}`;
        this.variantBadgeEl.style.display = 'inline-flex';
        if (this.variantBadgeEl.dataset.raw !== varRaw) {
          this.variantBadgeEl.dataset.raw = varRaw;
          this.variantBadgeEl.innerHTML = replaceCommonEmojisWithSvg(varRaw, 12);
        }
        this.variantBadgeEl.title = `房型机关【${s.combatVariantBadge.name}】：${s.combatVariantBadge.status}`;
        this.variantBadgeEl.style.setProperty('--badge-color', s.combatVariantBadge.color);
      } else {
        this.variantBadgeEl.style.display = 'none';
      }
      if (s.hauntBadges && s.hauntBadges.length > 0) {
        this.hauntBadgesEl.style.display = 'inline-flex';
        this.hauntBadgesEl.innerHTML = replaceCommonEmojisWithSvg(
          s.hauntBadges
            .map((h) => {
              const cls = `vow-micro-badge is-haunt${h.urgent ? ' is-urgent' : ''}${h.suppressed ? ' is-suppressed' : ''}`;
              const label = h.suppressed ? `⛓ ${h.name}(压制)` : `⛓ ${h.name}${h.timerText ? ` ${h.timerText}` : ''}`;
              return `<span class="${cls}" style="--badge-color:${h.color};" title="古神纠缠：${h.name}（圣泉净化/跨幕首领/高心智鱼干可驱散或压制）">${label}</span>`;
            })
            .join(''),
          11
        );
      } else {
        this.hauntBadgesEl.style.display = 'none';
        this.hauntBadgesEl.innerHTML = '';
      }
      const modeBadgeEl = this.hudContainer.querySelector('#hud-mode-badge') as HTMLElement | null;
      const mutBadgesEl = this.hudContainer.querySelector('#hud-mutator-badges') as HTMLElement | null;
      if (modeBadgeEl) {
        if (s.chaosLayer && s.chaosMaxLayer) {
          modeBadgeEl.style.display = 'inline-flex';
          modeBadgeEl.textContent = `混沌 C${s.chaosLayer}/C${s.chaosMaxLayer}`;
        } else if (s.gameMode === 'random') {
          modeBadgeEl.style.display = 'inline-flex';
          modeBadgeEl.textContent = s.randomArenaTag ? `轮回 · ${s.randomArenaTag}` : '随机轮回';
        } else {
          modeBadgeEl.style.display = 'none';
        }
      }
      if (mutBadgesEl) {
        if (s.activeMutators && s.activeMutators.length > 0) {
          mutBadgesEl.style.display = 'inline-flex';
          mutBadgesEl.innerHTML = s.activeMutators
            .map((m) => `<span class="vow-micro-badge is-mutator" style="--badge-color:${m.color};">${m.name}</span>`)
            .join('');
        } else {
          mutBadgesEl.style.display = 'none';
          mutBadgesEl.innerHTML = '';
        }
      }
    } else {
      this.vowStarRowEl.style.display = 'none';
    }
    const showBadgesSec = this.hasDrawerBadgesVisible();
    this.buildBadgeSectionEl.style.display = showBadgesSec ? 'flex' : 'none';
    // 抽屉外仅透出最多 1 枚紧急动态微章（茧膜封门 > 涨潮 > 紧急纠缠 > 房型机关）
    let priText = '';
    let priColor = '#e6c67c';
    let priTitle = '';
    if (s.cocoonState) {
      priText = s.cocoonState.sealed ? `茧封 ${Math.ceil(s.cocoonState.hp)}` : `封门 ${Math.max(1, Math.ceil(s.cocoonState.timer))}s`;
      priColor = '#f59e0b';
      priTitle = this.tideBadgeEl.title;
    } else if (s.tideState && s.tideState.phase !== 'ebb') {
      const rem = Math.max(1, Math.ceil(s.tideState.duration - s.tideState.timer));
      priText = s.tideState.phase === 'high' ? `涨潮 ${rem}s` : `潮将至 ${rem}s`;
      priColor = s.tideState.phase === 'high' ? '#38bdf8' : '#facc15';
      priTitle = this.tideBadgeEl.title;
    } else if (s.hauntBadges && s.hauntBadges.some((h) => h.urgent && !h.suppressed)) {
      const uh = s.hauntBadges.find((h) => h.urgent && !h.suppressed)!;
      priText = uh.timerText ? `${uh.name} ${uh.timerText}` : uh.name;
      priColor = uh.color;
      priTitle = `紧急古神纠缠：${uh.name}`;
    } else if (s.combatVariantBadge) {
      priText = s.combatVariantBadge.name;
      priColor = s.combatVariantBadge.color;
      priTitle = this.variantBadgeEl.title;
    }
    if (priText) {
      this.priorityBadgeEl.style.display = 'inline-flex';
      this.priorityBadgeEl.textContent = priText;
      this.priorityBadgeEl.title = priTitle;
      this.priorityBadgeEl.style.setProperty('--badge-color', priColor);
    } else {
      this.priorityBadgeEl.style.display = 'none';
    }
    let ftueBar = document.getElementById('ftue-toast-bar');
    if (s.ftueHint) {
      if (!ftueBar) {
        ftueBar = document.createElement('div');
        ftueBar.id = 'ftue-toast-bar';
        ftueBar.className = 'ftue-toast-bar';
        document.body.appendChild(ftueBar);
      }
      ftueBar.textContent = s.ftueHint;
      ftueBar.style.display = 'block';
    } else if (ftueBar) {
      ftueBar.style.display = 'none';
    }

    // V4.1 C6 二周目后双门选择浮层（仅状态变化时创建/移除，零热路径 DOM 抖动）
    const existingC6 = document.getElementById('c6-choice-overlay');
    if (s.c6ChoicePending && s.phase === 'playing') {
      if (!existingC6) {
        const overlay = document.createElement('div');
        overlay.id = 'c6-choice-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:260;display:flex;align-items:center;justify-content:center;background:rgba(10,8,12,0.72);backdrop-filter:blur(3px);padding:16px;';
        overlay.innerHTML = `
          <div class="pixel-panel" style="max-width:560px;width:100%;pointer-events:auto;">
            <div class="panel-title" style="color:#e8c284;"><span>第六声停驻 · 逆蜡之门</span></div>
            <div class="panel-subtitle" style="color:#d6cfc2;">蜡油悬在半空。再往前一步，三处旧铆孔便会咬合。</div>
            <div class="storm-choice-grid">
              <div class="storm-choice-card is-dawn">
                <div class="storm-choice-head">就此收刃</div>
                <div class="storm-choice-desc">收好已拾得的账页与魂晶，不碰第七声的门环，直接落幕结算。</div>
                <button class="primary-btn storm-choice-btn-dawn" id="btn-c6-settle">就此收刃</button>
              </div>
              <div class="storm-choice-card is-valgoth">
                <span class="gothic-wax-seal" aria-hidden="true"></span>
                <div class="storm-choice-head">落第三刀</div>
                <div class="storm-choice-desc">推门直入 C7「钟腔合缝」，正面迎战三联圣骸 · 司夜原钟。</div>
                <button class="primary-btn storm-choice-btn-valgoth" id="btn-c6-continue">落第三刀</button>
              </div>
            </div>
          </div>
        `;
        overlay.querySelector('#btn-c6-settle')?.addEventListener('click', () => {
          overlay.remove();
          this.engine.chooseC6Door('settle');
        });
        overlay.querySelector('#btn-c6-continue')?.addEventListener('click', () => {
          overlay.remove();
          this.engine.chooseC6Door('continue');
        });
        document.body.appendChild(overlay);
      }
    } else if (existingC6) {
      existingC6.remove();
    }

    // 房间目标 / 已激活协同
    if (s.roomObjective) {
      this.objectiveEl.style.display = 'block';
      this.objectiveEl.textContent = s.roomObjective;
    } else {
      this.objectiveEl.style.display = 'none';
    }
    const synNames = s.synergies ?? [];
    const synSig = synNames.join('|');
    if (synSig !== this.lastSynergyListSig) {
      this.lastSynergyListSig = synSig;
      if (synNames.length > 0) {
        this.buildSynSectionEl.style.display = 'flex';
        this.synergyEl.style.display = 'flex';
        this.synergyEl.innerHTML = synNames
          .map((name) => {
            const cfg = SYNERGY_CONFIGS.find((c) => c.name === name);
            const desc = cfg?.desc ?? '';
            return `<div class="hud-syn-card"><div class="hud-syn-name">${renderGothicIcon('star', 11)}<span>${name}</span></div>${
              desc ? `<div class="hud-syn-desc">${desc}</div>` : ''
            }</div>`;
          })
          .join('');
      } else {
        this.buildSynSectionEl.style.display = 'none';
        this.synergyEl.style.display = 'none';
        this.synergyEl.innerHTML = '';
      }
      this.applySlotsVisibility();
    }

    // 技能冷却环（包含「禁械脉冲」+「🐟 喂猫鱼干」+「猫扑」+「英雄技」）
    const techActive = Boolean(s.techSkill?.active);
    this.techSkillBtn.style.display = techActive ? 'flex' : 'none';
    const skillSig = `${s.skill?.name}|${Math.ceil((s.skill?.cooldown ?? 0) * 10)}|${
      s.skill?.maxCooldown
    }|${Math.ceil((s.catSkill?.cooldown ?? 0) * 10)}|${s.catSkill?.maxCooldown}|${techActive ? 1 : 0}|${Math.ceil(
      (s.techSkill?.cooldown ?? 0) * 10
    )}|${s.techSkill?.maxCooldown ?? 8}|f${fishCount}|${sanTier}|${sanVal < 60 ? 1 : 0}|${calmActive ? 1 : 0}`;
    if (skillSig !== this.lastSkillSig) {
      this.lastSkillSig = skillSig;
      if (techActive) {
        this.paintSkillButton(
          this.techSkillBtn,
          s.techSkill?.name ?? '禁械脉冲',
          s.techSkill?.cooldown ?? 0,
          s.techSkill?.maxCooldown ?? 8
        );
      }
      const fishBadge = this.fishSkillBtn.querySelector('#btn-fish-count') as HTMLElement | null;
      if (fishBadge) fishBadge.textContent = `${fishCount}`;
      this.fishSkillBtn.classList.toggle('is-ready', fishCount > 0);
      this.fishSkillBtn.classList.toggle('is-empty', fishCount <= 0);
      this.fishSkillBtn.classList.toggle('is-urgent', fishCount > 0 && sanVal < 60);
      this.fishSkillBtn.title =
        fishCount > 0
          ? `喂猫吃炙星鱼干（C · 余 ${fishCount} 条）：+45 心智 & 3s 澄明定心`
          : '暂无炙星鱼干（首领/精英/暗室/宝箱/余烬坊/猫窝可获）';
      this.paintSkillButton(this.heroSkillBtn, s.skill?.name ?? '', s.skill?.cooldown ?? 0, s.skill?.maxCooldown ?? 1);
      this.paintSkillButton(this.catSkillBtn, s.catSkill?.name ?? '猫扑', s.catSkill?.cooldown ?? 0, s.catSkill?.maxCooldown ?? 6);
    }

    if (s.activeBoss) {
      const bPct = Math.max(0, Math.min(100, (s.activeBoss.hp / Math.max(1, s.activeBoss.maxHp)) * 100));
      this.bossBarWrapEl.style.display = 'block';
      this.bossNameEl.innerHTML = `${s.activeBoss.name} <span class="boss-hp-num">${s.activeBoss.hp} / ${s.activeBoss.maxHp}</span>`;
      this.bossSubEl.textContent = s.activeBoss.subtitle ?? '';
      this.bossHpFillEl.style.width = `${bPct.toFixed(1)}%`;
      if (s.activeBoss.name !== this.lastBossName || bPct > this.lastBossHpPct) {
        this.bossHpGhostEl.style.transition = 'none';
        this.bossHpGhostEl.style.width = `${bPct.toFixed(1)}%`;
      } else if (bPct < this.lastBossHpPct - 0.3) {
        this.bossHpGhostEl.style.transition = 'none';
        this.bossHpGhostEl.style.width = `${this.lastBossHpPct.toFixed(1)}%`;
        if (this.bossHpGhostTimer) window.clearTimeout(this.bossHpGhostTimer);
        this.bossHpGhostTimer = window.setTimeout(() => {
          this.bossHpGhostEl.style.transition = 'width 0.48s cubic-bezier(0.22, 1, 0.36, 1)';
          this.bossHpGhostEl.style.width = `${bPct.toFixed(1)}%`;
        }, 160);
      }
      this.lastBossName = s.activeBoss.name;
      this.lastBossHpPct = bPct;
      const bSt = s.activeBoss.statuses ?? [];
      const bMut = s.activeMutators ?? [];
      const bSig = `${bSt.map((x) => x.label).join(',')}|${bMut.map((x) => x.name).join(',')}`;
      if (bSig !== this.lastBossStatusSig) {
        this.lastBossStatusSig = bSig;
        this.bossStatusRailEl.innerHTML = [
          ...bSt.map((x) => `<span class="status-chip is-${x.tone} is-mini">${x.label}</span>`),
          ...bMut.map(
            (m) =>
              `<span class="status-chip is-warn is-mini" style="border-color:${m.color};color:${m.color};">${m.name}</span>`
          )
        ].join('');
      }
    } else {
      this.bossBarWrapEl.style.display = 'none';
      this.lastBossName = '';
      this.lastBossStatusSig = '';
    }

    if (s.bossAlert) {
      this.alertEl.style.display = 'block';
      this.alertEl.textContent = s.bossAlert;
      const isDanger = /^[☠⚠💔🩸]/.test(s.bossAlert) || s.bossAlert.includes('首领');
      this.alertEl.classList.toggle('is-info', !isDanger);
    } else {
      this.alertEl.style.display = 'none';
    }

    const mapSig = s.minimapRooms
      .map(
        (r) =>
          `${r.gx},${r.gy}:${r.visited ? 1 : 0}${r.cleared ? 1 : 0}${r.isCurrent ? 1 : 0}${r.locked ? 'L' : ''}${
            r.hiddenType ? 'H' : 'V'
          }${r.type}`
      )
      .join('|');
    if (mapSig !== this.lastMinimapSignature) {
      this.lastMinimapSignature = mapSig;
      this.drawMinimap(s.minimapRooms);
    }

    if (s.phase === 'playing' && s.upgrades.length >= 2 && this.engine.getGameMode() === 'story' && !this.engine.hasFtueFlag('build_drawer')) {
      this.engine.triggerFtueContextBeat('build_drawer', 5.5);
    }

    const sig = s.upgrades.map((u) => `${u.id}:${u.gilded ? 'G' : 'U'}`).join(',');
    if (sig !== this.lastSlotsSignature) {
      this.lastSlotsSignature = sig;
      this.slotsEl.innerHTML = '';
      for (const item of s.upgrades) {
        const box = document.createElement('button');
        box.type = 'button';
        box.className = 'slot-box is-clickable';
        if (getTechItemIconUri(item.id)) box.classList.add('is-tech-slot');
        if (item.gilded) box.classList.add('is-gilded');
        if (item.archetype) box.dataset.arch = item.archetype;
        const archName = item.archetype ? ARCHETYPE_META[item.archetype]?.name : '';
        box.title = `${item.name}${archName ? ` · ${archName}` : ''}${item.gilded ? ' [镀金 ×1.35]' : ''}（点击查看详情）`;
        box.appendChild(this.createItemIconNode(item.id, item.icon, 2));
        if (item.gilded) {
          const star = document.createElement('span');
          star.className = 'slot-gild-star gild-crown-badge';
          star.innerHTML = renderGothicIcon('gild', 10);
          box.appendChild(star);
        }
        box.addEventListener('click', (e) => {
          e.stopPropagation();
          this.openItemDetailModal(item.id, item.level, false, Boolean(item.gilded));
        });
        this.slotsEl.appendChild(box);
      }
      this.applySlotsVisibility();
    }
    // 动态徽章增减时保持按钮显隐准确
    if (this.buildDrawerEl.style.display !== 'none' || this.slotsToggleBtn.style.display === 'none') {
      this.applySlotsVisibility();
    }
  }

  /** 创建道具图标节点：优先使用 V2.2 / 96×96 高清透明底 WebP（保留点阵 Canvas 兜底） */
  private createItemIconNode(itemId: string | undefined | null, fallbackSprite: SpriteId, scale: number): HTMLElement {
    const hdUri =
      getV22ItemIconUri(itemId) ??
      getV15ItemIconUri(itemId) ??
      getTechItemIconUri(itemId) ??
      getArtPass2ItemIconUri(itemId) ??
      getArtPass3ItemIconUri(itemId);
    if (hdUri) {
      const img = document.createElement('img');
      img.className = 'tech-hd-icon';
      img.src = hdUri;
      img.alt = '';
      img.draggable = false;
      return img;
    }
    return createSpriteIconCanvas(fallbackSprite, scale);
  }

  /** 刷新一个技能按钮的名称、冷却遮罩与剩余秒数 */
  private paintSkillButton(btn: HTMLButtonElement, name: string, cooldown: number, maxCooldown: number): void {
    const label = btn.querySelector('.skill-label')!;
    const mask = btn.querySelector('.skill-cd') as HTMLElement;
    const cdText = btn.querySelector('.skill-cd-text')!;
    const ready = cooldown <= 0;
    label.textContent = name;
    btn.classList.toggle('is-ready', ready);
    btn.title = ready ? `${name}：已就绪` : `${name}：冷却中 ${cooldown.toFixed(1)}s`;
    if (ready) {
      mask.style.background = 'transparent';
      cdText.textContent = '';
    } else {
      const pct = Math.min(100, (cooldown / Math.max(0.01, maxCooldown)) * 100);
      mask.style.background = `conic-gradient(rgba(6, 4, 12, 0.78) ${pct}%, transparent ${pct}%)`;
      cdText.textContent = cooldown >= 1 ? `${Math.ceil(cooldown)}` : cooldown.toFixed(1);
    }
  }

  private refreshLobbyHudBar(s: HudSnapshot): void {
    const hero = HERO_CONFIGS.find((h) => h.id === (s.lobbyHeroId ?? this.engine.getSelectedHeroId())) ?? HERO_CONFIGS[0];
    const catName =
      (s.lobbyCatVariant ?? this.engine.getSelectedCatVariant()) === 'classic_tabby'
        ? '经典狸花猫'
        : '橘纹大橘';
    const meta = this.engine.getMetaSave();
    this.lobbyLoadoutTextEl.textContent = `出战：${hero.name.split('·')[0].trim()}（${hero.shotStyleName}） · ${catName} · 魂晶 ${meta.shards}`;

    const slots = this.engine.loadAllRunSlots();
    if (slots.normal) {
      const savedHero = HERO_CONFIGS.find((h) => h.id === slots.normal!.heroId);
      this.lobbyResumeBtn.style.display = 'inline-flex';
      this.lobbyResumeBtn.innerHTML = `${UI_SVG.resume}<span>继续冒险 (第${slots.normal.stage.stageNumber}层 · ${
        savedHero?.name.split('·')[0].trim() ?? '冒险者'
      } · LV.${slots.normal.player.level})</span>`;
    } else {
      this.lobbyResumeBtn.style.display = 'none';
    }

    if (slots.daily) {
      const dailyHero = HERO_CONFIGS.find((h) => h.id === slots.daily!.heroId);
      this.lobbyResumeDailyBtn.style.display = 'inline-flex';
      this.lobbyResumeDailyBtn.innerHTML = `${UI_SVG.resume}<span>继续每日 (第${slots.daily.stage.stageNumber}层 · ${
        dailyHero?.name.split('·')[0].trim() ?? '冒险者'
      } · LV.${slots.daily.player.level})</span>`;
    } else {
      this.lobbyResumeDailyBtn.style.display = 'none';
    }

    if (s.lobbyPrompt && !this.activeLobbyModal) {
      this.activeLobbySpotId = s.lobbyPrompt.spotId;
      this.lobbyPromptBtn.style.display = 'inline-block';
      this.lobbyPromptBtn.style.borderColor = s.lobbyPrompt.accentColor;
      this.lobbyPromptBtn.textContent = `[E / 点击] ${s.lobbyPrompt.label} → ${s.lobbyPrompt.actionText}`;
    } else {
      this.activeLobbySpotId = null;
      this.lobbyPromptBtn.style.display = 'none';
    }
    const modeStoryEl = this.lobbyHudContainer.querySelector('#mode-btn-story');
    const modeRandomEl = this.lobbyHudContainer.querySelector('#mode-btn-random') as HTMLButtonElement | null;
    const enterSpan = this.lobbyHudContainer.querySelector('#lobby-btn-enter span');
    if (modeStoryEl && modeRandomEl) {
      const unlocked = Boolean(s.randomModeUnlocked ?? this.engine.isRandomModeUnlocked());
      const pref = this.engine.getPreferredMode();
      modeStoryEl.classList.toggle('is-active', pref === 'story');
      modeRandomEl.classList.toggle('is-active', pref === 'random' && unlocked);
      modeRandomEl.classList.toggle('is-locked', !unlocked);
      modeRandomEl.textContent = unlocked
        ? (s.chaosTierUnlocked || this.engine.isChaosTierUnlocked() ? '混沌轮回' : '随机轮回')
        : '随机轮回 · S3解锁';
      if (enterSpan) {
        enterSpan.textContent = pref === 'random' && unlocked ? '开启随机轮回' : '进入地牢（第1层）';
      }
    }
  }

  /** 若对应槽位已有未完局，弹出轻量确认框避免静默覆盖；普通模式确认后弹出誓约四选一面板 */
  public requestStartWithOverwriteCheck(slot: SaveSlotId): void {
    const existing = this.engine.hasSavedRun(slot);
    if (!existing) {
      if (slot === 'daily') this.engine.startDailyChallenge();
      else this.openVowPickerModal();
      return;
    }

    const hero = HERO_CONFIGS.find((h) => h.id === existing.heroId);
    const slotLabel = slot === 'daily' ? '今日挑战' : '普通冒险';
    const resumeLabel = slot === 'daily' ? '继续该每日存档' : '继续该存档';

    this.engine.setLobbyModalOpen(true);
    this.modalContainer.innerHTML = '';
    this.modalContainer.style.display = 'flex';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '460px';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="panel-title" style="color:#f4c67a;">⚠ 已有未完局的${slotLabel}存档</div>
      <div style="color:#d6cfc2; font-size:13px; line-height:1.7; margin:10px 0 16px;">
        检测到第 <b>${existing.stage.stageNumber}</b> 层 · <b>${hero?.name.split('·')[0].trim() ?? '冒险者'}</b> · LV.<b>${existing.player.level}</b>（${this.formatTime(existing.elapsedSeconds)}）<br/>
        开启新局将只覆盖<b>${slotLabel}</b>槽位，不影响另一槽位存档。
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center;">
        <button class="primary-btn btn-wax-confirm" id="btn-ov-resume">▶ ${resumeLabel}</button>
        <button class="icon-btn" id="btn-ov-overwrite" style="border-color:#c94a5a; color:#ff9aa6; padding:10px 16px; font-weight:800;">覆盖并开新局</button>
        <button class="icon-btn" id="btn-ov-cancel" style="padding:10px 16px;">取消</button>
      </div>
    `;
    const close = () => {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
      this.engine.setLobbyModalOpen(false);
    };
    panel.querySelector('#btn-ov-resume')!.addEventListener('click', () => {
      close();
      if (!this.engine.resumeSavedRun(slot)) {
        this.showToast('⚠ 未找到有效存档');
      }
    });
    panel.querySelector('#btn-ov-overwrite')!.addEventListener('click', () => {
      close();
      if (slot === 'daily') this.engine.startDailyChallenge();
      else this.openVowPickerModal();
    });
    panel.querySelector('#btn-ov-cancel')!.addEventListener('click', close);
    this.modalContainer.appendChild(panel);
  }

  /** R9 普通开局与裂隙直入「誓约四选一」面板 + 今日星象一句话说明（每日挑战不弹此面板） */
  public openVowPickerModal(options?: {
    customSeed?: string;
    startStage?: 1 | 4 | 7;
    observatorySpared?: boolean | null;
    bossRush?: boolean;
  }): void {
    const isBossRush = Boolean(options?.bossRush);
    const startStage = options?.startStage ?? 1;
    const isRiftJump = !isBossRush && startStage >= 4;
    const previewSeed = options?.customSeed || this.engine.generatePreviewSeed();
    const bannedArch = isBossRush ? null : this.engine.previewBannedArchetype(previewSeed);
    const banMeta = bannedArch ? ARCHETYPE_META[bannedArch] : null;
    const maxAsc = this.engine.getUnlockedMaxAscension();
    if (this.selectedAscensionLevel > maxAsc) {
      this.selectedAscensionLevel = maxAsc;
    }
    let pickedAsc = isRiftJump || isBossRush ? 0 : this.selectedAscensionLevel;

    this.engine.setLobbyModalOpen(true);
    this.modalContainer.innerHTML = '';
    this.modalContainer.style.display = 'flex';

    const panel = document.createElement('div');
    panel.className = 'pixel-panel vow-picker-panel';
    const metaForBr = this.engine.getMetaSave();
    const brBest9 = (metaForBr.bestBossRushSec ?? 0) > 0 ? `9战最快 ${this.formatTime(metaForBr.bestBossRushSec!)}` : '';
    const brBest10 = (metaForBr.bestBossRush10Sec ?? 0) > 0 ? `10战最快 ${this.formatTime(metaForBr.bestBossRush10Sec!)}` : '';
    const brParts = [brBest9, brBest10].filter(Boolean);
    const brBestText =
      brParts.length > 0
        ? `（${brParts.join(' · ')} · 通关 ${metaForBr.bossRushClears ?? 0} 次）`
        : '';
    const titleText = isBossRush
      ? '⚔ 星烬死斗场 · 选择死斗誓约'
      : startStage === 7
      ? '⚙ 第 7 层裂隙跃迁 · 选择本局誓约'
      : startStage === 4
      ? '🌌 第 4 层裂隙跃迁 · 选择本局誓约'
      : '📜 踏入地宫 · 选择本局誓约';

    const renderAscSelector = () => {
      const wrap = panel.querySelector<HTMLElement>('#asc-picker-wrap');
      if (!wrap) return;
      if (isBossRush) {
        wrap.innerHTML = `
          <div class="asc-picker-desc" style="color:#ffd1dc;">
            <b>连战重塑 S1～S9 九位首领</b>：誓约直达 <b>II 阶</b>（第 4 战晋升 <b>III 阶</b>），开局赠 2 次定向三选一与免费重随；每胜 1 战回 35% 血、+15 心智、<b>+10 魂晶</b>（全通再 +45），<b>不覆盖主线存档</b>${brBestText}。
          </div>
        `;
        return;
      }
      const curCfg = getAscensionConfig(pickedAsc);
      const btns = ASCENSION_CONFIGS.map((cfg) => {
        const locked = isRiftJump ? cfg.level > 0 : cfg.level > maxAsc;
        const active = cfg.level === pickedAsc;
        return `<button type="button" class="asc-chip ${active ? 'is-active' : ''}" data-asc="${cfg.level}" ${
          locked ? 'disabled' : ''
        } style="--asc-color:${cfg.color};">${locked ? '🔒 ' : cfg.level > 0 ? '🌑 ' : ''}${cfg.level}</button>`;
      }).join('');
      const shardBonusPct = Math.round((curCfg.shardMult - 1) * 100);
      const lockHint = isRiftJump
        ? '<span style="color:#a69986;">（裂隙跃迁仅支持标准难度；挑战星蚀阶梯请从第 1 层完整出征）</span>'
        : maxAsc === 0
          ? '<span style="color:#a69986;">（首通第 9 层后解锁星蚀 I~V）</span>'
          : '';
      wrap.innerHTML = replaceCommonEmojisWithSvg(
        `
        <div class="asc-picker-head">
          <span style="font-size:12px; font-weight:900; color:#e6c67c;">🌑 星蚀难度阶梯：</span>
          <div class="asc-chip-row">${btns}</div>
        </div>
        <div class="asc-picker-desc" style="color:${curCfg.color};">
          <b>${curCfg.name}</b>：${curCfg.shortDesc}${shardBonusPct > 0 ? ` · <span style="color:#ffe066;">魂晶 +${shardBonusPct}%</span>` : ''}
          ${lockHint}
        </div>
      `,
        12
      );
      wrap.querySelectorAll<HTMLButtonElement>('[data-asc]').forEach((b) => {
        b.addEventListener('click', () => {
          if (isRiftJump) return;
          const lv = Number(b.dataset.asc);
          if (lv <= maxAsc) {
            pickedAsc = lv;
            this.selectedAscensionLevel = lv;
            renderAscSelector();
          }
        });
      });
    };

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title" style="color:#f4c67a;"><span>${titleText}</span></div>
      ${
        banMeta
          ? `<div class="vow-starsign-banner" style="border-color:${banMeta.color}66;">
               <span style="color:#ffe066;">✦ 本局星象：</span>
               <span class="vow-starsign-pill" style="color:${banMeta.color}; border-color:${banMeta.color};">【${banMeta.icon} ${banMeta.name}】</span>
               <span>隐入长夜 — 本局不再刷出该流派强化</span>
             </div>`
          : ''
      }
      <div class="asc-picker-wrap" id="asc-picker-wrap"></div>
      <div class="vow-cards-grid" id="vow-cards-grid"></div>
      <div class="vow-picker-footer">
        <span style="font-size:11px; color:#a69986;">点击任意誓约立即出征（每日挑战由今日种子固定派发）</span>
        <button class="icon-btn" id="btn-vow-cancel" style="padding:8px 16px;">取消返回</button>
      </div>
    `,
      14
    );
    renderAscSelector();

    const close = () => {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
      this.engine.setLobbyModalOpen(false);
    };

    const grid = panel.querySelector('#vow-cards-grid')!;
    for (const vowId of VOW_IDS) {
      const cfg = VOW_CONFIGS[vowId];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'vow-card';
      card.style.setProperty('--vow-color', cfg.color);
      card.innerHTML = replaceCommonEmojisWithSvg(
        `
        <div class="vow-card-head">
          <span class="vow-card-icon">${cfg.icon}</span>
          <span class="vow-card-name" style="color:${cfg.color};">${cfg.name}</span>
        </div>
        <div class="vow-card-desc">${cfg.tier1Desc ?? cfg.shortDesc}</div>
        ${cfg.vowRuleDesc ? `<div style="font-size:11px; color:#ffb3be; margin-top:4px;">⚖ 戒律：${cfg.vowRuleDesc}</div>` : ''}
        ${cfg.tier2Desc ? `<div style="font-size:11px; color:#8ef8ff; margin-top:3px;">✦ Ⅱ阶：${cfg.tier2Desc}</div>` : ''}
        <div class="vow-card-quote">${cfg.quote}</div>
      `,
        15
      );
      card.addEventListener('click', () => {
        close();
        if (isBossRush) {
          this.engine.startBossRush(undefined, undefined, vowId as VowId);
        } else if (startStage === 4 || startStage === 7) {
          this.engine.startRiftRun(
            undefined,
            undefined,
            previewSeed,
            vowId as VowId,
            startStage,
            options?.observatorySpared,
            0
          );
        } else {
          this.engine.startNewGame(undefined, undefined, previewSeed, false, vowId as VowId, pickedAsc);
        }
      });
      grid.appendChild(card);
    }

    panel.querySelector('#btn-vow-cancel')!.addEventListener('click', close);
    this.modalContainer.appendChild(panel);
  }

  /** R3/R7.5 裂隙之门直入第 4 层（或通关第二幕后可选直入第 7 层），并保护普通存档槽 */
  public requestStartRiftWithOverwriteCheck(): void {
    const existing = this.engine.hasSavedRun('normal');
    const meta = this.engine.getMetaSave();
    const act2Cleared = Boolean(meta.act2Cleared);

    if (!existing && !act2Cleared) {
      this.openVowPickerModal({ startStage: 4 });
      return;
    }

    const hero = existing ? HERO_CONFIGS.find((h) => h.id === existing.heroId) : undefined;
    const defaultSpared = meta.observatorySpared !== false;
    this.engine.setLobbyModalOpen(true);
    this.modalContainer.innerHTML = '';
    this.modalContainer.style.display = 'flex';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '500px';
    panel.style.textAlign = 'center';
    panel.innerHTML = `
      <div class="panel-title" style="color:#d8a6ff;">🌌 裂隙之门 · 跃迁选择</div>
      ${
        existing
          ? `<div style="color:#d6cfc2; font-size:12.5px; line-height:1.65; margin:8px 0 12px;">
               检测到普通冒险槽存在未完局：第 <b>${existing.stage.stageNumber}</b> 层 · <b>${hero?.name.split('·')[0].trim() ?? '冒险者'}</b> · LV.<b>${existing.player.level}</b>（${this.formatTime(existing.elapsedSeconds)}）<br/>
               跃迁开局将只覆盖<b>普通冒险</b>槽位，不影响今日挑战存档。
             </div>`
          : `<div style="color:#d6cfc2; font-size:12.5px; line-height:1.65; margin:8px 0 12px;">
               已解锁第二幕通关印记，可选择直入第 4 层或第 7 层体验第三幕终局与多重结局。
             </div>`
      }
      ${
        act2Cleared
          ? `<div class="gothic-inset-slate" style="margin:6px 0 14px; font-size:12px; color:#9ac5cc; display:flex; align-items:center; justify-content:center; gap:14px; flex-wrap:wrap;">
               <span>第 7 层观测站历史状态：</span>
               <label style="cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                 <input type="radio" name="rift-obs" value="spare" ${defaultSpared ? 'checked' : ''} /> ⚙ 保留重启
               </label>
               <label style="cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                 <input type="radio" name="rift-obs" value="destroy" ${!defaultSpared ? 'checked' : ''} /> 🔥 断电拆解
               </label>
             </div>`
          : ''
      }
      <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center;">
        ${
          existing
            ? `<button class="primary-btn btn-wax-confirm" id="btn-rift-resume">▶ 继续普通存档</button>`
            : ''
        }
        <button class="icon-btn" id="btn-rift-s4" style="border-color:#c77dff; color:#e0b8ff; padding:10px 15px; font-weight:800;">🌌 第 4 层 · 群星裂隙 (Lv.6)</button>
        ${
          act2Cleared
            ? `<button class="icon-btn" id="btn-rift-s7" style="border-color:#6ce8ff; color:#a8f3ff; padding:10px 15px; font-weight:800;">⚙ 第 7 层 · 逆星观测穹顶 (Lv.10)</button>`
            : ''
        }
        <button class="icon-btn" id="btn-rift-cancel" style="padding:10px 16px;">取消</button>
      </div>
    `;
    const close = () => {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
      this.engine.setLobbyModalOpen(false);
    };
    const resumeBtn = panel.querySelector('#btn-rift-resume');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        close();
        if (!this.engine.resumeSavedRun('normal')) {
          this.showToast('⚠ 未找到有效存档');
        }
      });
    }
    panel.querySelector('#btn-rift-s4')!.addEventListener('click', () => {
      close();
      this.openVowPickerModal({ startStage: 4 });
    });
    const s7Btn = panel.querySelector('#btn-rift-s7');
    if (s7Btn) {
      s7Btn.addEventListener('click', () => {
        const sel = panel.querySelector<HTMLInputElement>('input[name="rift-obs"]:checked')?.value;
        const obsChoice = sel === 'destroy' ? false : true;
        close();
        this.openVowPickerModal({ startStage: 7, observatorySpared: obsChoice });
      });
    }
    panel.querySelector('#btn-rift-cancel')!.addEventListener('click', close);
    this.modalContainer.appendChild(panel);
  }

  private toMinimapEntries(rooms: MinimapRoomInfo[]): MinimapRoomEntry[] {
    return rooms.map((r) => {
      const neighbors: Array<{ gx: number; gy: number }> = [];
      if (r.doors.right) neighbors.push({ gx: r.gx + 1, gy: r.gy });
      if (r.doors.down) neighbors.push({ gx: r.gx, gy: r.gy + 1 });
      if (r.doors.left) neighbors.push({ gx: r.gx - 1, gy: r.gy });
      if (r.doors.up) neighbors.push({ gx: r.gx, gy: r.gy - 1 });
      return {
        key: `${r.gx},${r.gy}`,
        gx: r.gx,
        gy: r.gy,
        type: r.type,
        visited: r.visited,
        revealed: true,
        hiddenType: Boolean(r.hiddenType),
        locked: Boolean(r.locked),
        cleared: r.cleared,
        isCurrent: r.isCurrent,
        hasPortal: r.type === 'boss' && r.cleared,
        neighbors
      };
    });
  }

  private drawMinimap(rooms: MinimapRoomInfo[]): void {
    const ctx = this.minimapCtx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 156;
    const h = 106;
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.minimapCanvas.width !== targetW || this.minimapCanvas.height !== targetH) {
      this.minimapCanvas.width = targetW;
      this.minimapCanvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderGothicMinimap(ctx, {
      rooms: this.toMinimapEntries(rooms),
      width: w,
      height: h,
      expanded: false,
      nowSec: performance.now() * 0.001
    });
  }

  public playDungeonEntryTransition(): void {
    if (!this.entryVeilEl) return;
    this.entryVeilEl.classList.remove('is-playing');
    // 强制重排以重启 CSS 过渡动画（零 JS 帧循环负担）
    void this.entryVeilEl.offsetWidth;
    this.entryVeilEl.classList.add('is-playing');
  }

  public showPhaseModal(phase: GamePhase, latestHud?: HudSnapshot): void {
    const prevPhase = this.lastPhase;
    this.lastPhase = phase;
    if (this.settingsOpen || this.bigMapOpen || this.itemDetailOpen) return;
    if (phase === 'playing') {
      if (prevPhase === 'lobby') {
        this.playDungeonEntryTransition();
      }
      this.activeLobbyModal = null;
      this.modalContainer.classList.remove('is-preview');
      this.modalContainer.style.display = 'none';
      this.skillBarEl.style.display = 'flex';
      return;
    }

    this.skillBarEl.style.display = 'none';
    this.modalContainer.classList.remove('is-preview');
    if (phase === 'lobby') {
      this.confirmResetPending = false;
      this.activeLobbyModal = null;
      this.modalContainer.style.display = 'none';
      return;
    }

    this.modalContainer.style.display = 'flex';
    if (phase === 'paused') {
      this.renderPauseMenu();
    } else if (phase === 'act1_clear') {
      this.renderAct1ClearMenu(latestHud);
    } else if (phase === 'act2_clear') {
      this.renderAct2ClearMenu(latestHud);
    } else if (phase === 's9_storm_choice') {
      this.renderS9StormChoiceMenu(latestHud);
    } else if (phase === 'gameover' || phase === 'victory') {
      this.renderEndMenu(phase === 'victory', latestHud);
    }
  }

  public openLobbyModal(kind: 'heroes' | 'altar' | 'archive' | 'forge' | 'cat_shrine'): void {
    this.activeLobbyModal = kind;
    this.archiveReturnToPause = false;
    this.confirmResetPending = false;
    this.engine.setLobbyModalOpen(true);
    this.modalContainer.style.display = 'flex';

    if (kind === 'heroes') this.renderHeroPickerModal();
    else if (kind === 'altar') this.renderAltarMenu();
    else if (kind === 'forge') this.renderForgeModal();
    else if (kind === 'cat_shrine') this.renderCatShrineModal();
    else this.renderArchiveModal();
  }

  /** V1.9 东翼「淬烬铁匠铺」：武器等级淬炼 + Lv.1+ 免费铭刻词条三选一 */
  private renderForgeModal(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel is-shop';
    panel.style.maxWidth = '760px';
    const meta = this.engine.getMetaSave();

    const rowsHtml = (['knight', 'ranger', 'mage'] as const)
      .map((hid) => {
        const cfg = HERO_WEAPON_META_CONFIGS[hid];
        const lv = this.engine.getHeroWeaponLevel(hid);
        const isMax = lv >= cfg.maxLevel;
        const cost = isMax ? 0 : getHeroWeaponUpgradeCost(lv);
        const canBuy = !isMax && meta.shards >= cost;
        const curEngrave = this.engine.getHeroWeaponEngrave(hid);
        const engraveBtns = WEAPON_ENGRAVINGS.map((eng) => {
          const active = curEngrave === eng.id;
          const locked = lv < 1;
          return `<button type="button" class="icon-btn ${active ? 'btn-gold' : ''}" data-engrave-hero="${hid}" data-engrave-id="${eng.id}" ${locked ? 'disabled' : ''} style="font-size:11px; padding:4px 9px; ${active ? 'border-color:#e6c67c; color:#ffe9b0;' : ''}" title="${eng.desc}">${eng.badge} ${eng.name}${active ? ' ✓' : ''}</button>`;
        }).join('');
        return `
          <div class="altar-row is-forge" style="flex-direction:column; align-items:stretch; gap:8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <div>
                <div style="font-size:14px; font-weight:900; color:#f4d492;">${HERO_WEAPON_LABELS[hid]} <span class="gothic-tag-bronze" style="margin-left:6px;">Lv.${lv} / ${cfg.maxLevel}</span></div>
                <div style="font-size:11.5px; color:#c8baa2; margin-top:3px;">${cfg.perLevelDesc} · Lv.2 ${cfg.milestoneLv2} · Lv.4 ${cfg.milestoneLv4}</div>
              </div>
              <button type="button" class="primary-btn ${canBuy ? 'btn-wax-confirm' : ''}" data-forge-upgrade="${hid}" ${canBuy ? '' : 'disabled'} style="font-size:12px; padding:7px 14px; white-space:nowrap;">${isMax ? '已达满阶' : `淬炼 (${renderGothicIcon('gild', 12)} ${cost})`}</button>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
              <span style="font-size:11px; color:#a69986;">${lv < 1 ? '🔒 淬炼至 Lv.1 解锁铭刻：' : '出征铭刻（免费切换）：'}</span>
              ${engraveBtns}
            </div>
          </div>`;
      })
      .join('');

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <span class="gothic-wax-seal is-sm" aria-hidden="true"></span>
      <div class="panel-title" style="color:#f4b872;"><span>⚒ 淬烬铁匠铺</span></div>
      <div class="panel-subtitle">当前魂晶 💎 <b style="color:#e6c67c;">${meta.shards}</b> · 淬炼等级永久保留，Lv.1+ 可免费切换铭刻词条</div>
      <div style="display:flex; flex-direction:column; gap:10px; max-height:60vh; overflow:auto; padding-right:2px;">${rowsHtml}</div>
      <div style="display:flex; justify-content:center; margin-top:4px;">
        <button type="button" class="icon-btn" id="btn-forge-close" style="padding:7px 18px;">返回营地</button>
      </div>`,
      14
    );

    panel.querySelectorAll<HTMLButtonElement>('[data-forge-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hid = btn.dataset.forgeUpgrade as 'knight' | 'ranger' | 'mage';
        if (this.engine.upgradeHeroWeapon(hid)) {
          this.showToast(`⚒ ${HERO_WEAPON_LABELS[hid]} 淬炼成功！`);
          this.renderForgeModal();
        }
      });
    });
    panel.querySelectorAll<HTMLButtonElement>('[data-engrave-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hid = btn.dataset.engraveHero as 'knight' | 'ranger' | 'mage';
        const eid = btn.dataset.engraveId as 'keen' | 'ember' | 'storm';
        if (this.engine.setHeroWeaponEngrave(hid, eid)) {
          const eng = WEAPON_ENGRAVINGS.find((e) => e.id === eid);
          this.showToast(`✦ 已为 ${HERO_WEAPON_LABELS[hid]} 铭刻【${eng?.name ?? eid}】`);
          this.renderForgeModal();
        }
      });
    });
    panel.querySelector('#btn-forge-close')?.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
  }

  /** V1.9 西翼「猫神祈愿龛」：免费四选一猫神出征赐福 */
  private renderCatShrineModal(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel is-shrine';
    panel.style.maxWidth = '680px';
    const active = this.engine.getActiveCatBlessing();

    const cardsHtml = CAT_BLESSINGS.map((b) => {
      const isSelected = active === b.id;
      return `
        <button type="button" class="altar-row ${isSelected ? 'is-unlocked' : ''}" data-blessing-id="${b.id}" style="cursor:pointer; text-align:left; width:100%; ${isSelected ? 'border-color:#e6c67c;' : ''}">
          <div style="display:flex; align-items:center; gap:12px;">
            <div class="altar-icon-well" style="font-size:20px;">${b.icon}</div>
            <div>
              <div style="font-size:14px; font-weight:900; color:${isSelected ? '#ffe9b0' : '#eadec6'};">${b.name}${isSelected ? ' · 已受佑 ✓' : ''}</div>
              <div style="font-size:12px; color:#c8baa2; margin-top:2px;">${b.desc}</div>
            </div>
          </div>
          <span class="gothic-tag-bronze">${isSelected ? '当前生效' : '祈愿切换'}</span>
        </button>`;
    }).join('');

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <span class="gothic-wax-seal is-sm" aria-hidden="true"></span>
      <div class="workshop-header-row" style="margin-bottom:4px;">
        <div class="workshop-merchant-portrait" style="border-color:#e6c275;"><img src="${V29_ASSET_URIS.catShrine}" alt="猫神圣像" decoding="async" /></div>
        <div class="workshop-header-text">
          <div class="panel-title" style="color:#f5c2c6;"><span>🐾 猫神祈愿龛</span></div>
          <div class="panel-subtitle">每日香火免费 · 选定一项轻盈赐福随行下一次地牢出征</div>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:9px;">${cardsHtml}</div>
      <div style="display:flex; justify-content:center; margin-top:6px;">
        <button type="button" class="icon-btn" id="btn-cat-shrine-close" style="padding:7px 18px;">返回营地</button>
      </div>`,
      16
    );

    panel.querySelectorAll<HTMLButtonElement>('[data-blessing-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = btn.dataset.blessingId as 'soft_paw' | 'fish_sense' | 'cat_eye' | 'nine_lives';
        this.engine.setActiveCatBlessing(bid);
        const cfg = CAT_BLESSINGS.find((x) => x.id === bid);
        this.showToast(`🐾 猫神赐福已切换为【${cfg?.name ?? bid}】`);
        this.renderCatShrineModal();
      });
    });
    panel.querySelector('#btn-cat-shrine-close')?.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
  }

  private closeLobbyModal(): void {
    this.activeLobbyModal = null;
    this.confirmResetPending = false;
    this.modalContainer.style.display = 'none';
    this.engine.setLobbyModalOpen(false);
  }

  private renderHeroPickerModal(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.cssText = 'gap: 10px; padding: 14px 20px; max-height: 94vh; overflow-y: auto;';

    const curHeroId = this.engine.getSelectedHeroId();
    const curCat = this.engine.getSelectedCatVariant();

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title"><span>👥 选择出战英雄与猫猫伙伴</span></div>
      <div class="hero-grid" id="hero-grid"></div>
      <div class="cat-picker-bar">
        <span style="font-size:13px; font-weight:900; color:#e2be76;">🐾 伙伴花色：</span>
        <div id="cat-picker" style="display:flex; gap:10px; flex-wrap:wrap;"></div>
      </div>
      <button class="primary-btn" id="btn-close-heroes">✓ 确认返回营地</button>
    `,
      16
    );

    const grid = panel.querySelector('#hero-grid')!;
    const meta = this.engine.getMetaSave();
    const hasValgothSlayer = (meta.unlocks ?? []).includes('valgoth_slayer');
    for (const hero of HERO_CONFIGS) {
      const hid = hero.id as 'knight' | 'ranger' | 'mage';
      const bestAct = meta.heroBestAct?.[hid] ?? 0;
      const wins = meta.heroVictories?.[hid] ?? 0;
      const bestAsc = meta.heroMaxAscension?.[hid] ?? 0;
      const badgeParts: string[] = [];
      if (bestAct >= 1) badgeParts.push(`<span class="hero-ms-badge is-act">M${bestAct}</span>`);
      if (wins > 0) badgeParts.push(`<span class="hero-ms-badge is-win">👑×${wins}</span>`);
      if (bestAsc > 0) badgeParts.push(`<span class="hero-ms-badge is-asc">🌑${bestAsc}</span>`);
      if (hasValgothSlayer) badgeParts.push(`<span class="hero-ms-badge is-slayer" title="已击败第 10 层裂穹盲主·瓦尔戈斯">⚡弑雷者</span>`);
      const badgeRow =
        badgeParts.length > 0
          ? `<div class="hero-ms-row">${badgeParts.join('')}</div>`
          : `<div class="hero-ms-row"><span class="hero-ms-badge is-none">尚未破幕</span></div>`;

      const card = document.createElement('div');
      card.className = `hero-card ${hero.id === curHeroId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="hero-preview-box"></div>
        <div class="hero-name">${hero.name}</div>
        ${badgeRow}
        <div class="hero-weapon-tag">弹幕流派：${hero.shotStyleName}</div>
        <div class="hero-skill-tag">⚡ 主动技「${hero.skillName}」· 冷却 ${hero.skillCooldown}s（Shift / 右键）</div>
        <div class="hero-desc">${hero.description}</div>
        ${hero.lore ? `<div class="lore-quote hero-lore-quote">“${hero.lore}”</div>` : ''}
      `;
      const previewBox = card.querySelector('.hero-preview-box')!;
      const portraitUri = getHeroPortraitUri(hero.id);
      if (portraitUri) {
        const img = document.createElement('img');
        img.className = 'hero-portrait-img';
        img.src = portraitUri;
        img.alt = hero.name;
        img.decoding = 'async';
        previewBox.appendChild(img);
        const pip = createSpriteIconCanvas(hero.spriteFrames[0], 2);
        pip.className = 'hero-sprite-pip';
        previewBox.appendChild(pip);
      } else {
        previewBox.appendChild(createSpriteIconCanvas(hero.spriteFrames[0], 3));
      }
      card.addEventListener('click', () => {
        this.engine.selectLobbyHero(hero.id);
        this.renderHeroPickerModal();
      });
      grid.appendChild(card);
    }

    const catChoices: Array<{ id: CatVariant; label: string; sprite: SpriteId }> = [
      { id: 'classic_tabby', label: '经典狸花猫（黑棕虎斑）', sprite: 'cat_tabby_0' },
      { id: 'orange_tabby', label: '橘纹狸花（大橘）', sprite: 'cat_orange_0' }
    ];
    const catPicker = panel.querySelector('#cat-picker')!;
    for (const catOpt of catChoices) {
      const btn = document.createElement('button');
      const active = curCat === catOpt.id;
      btn.className = `icon-btn cat-choice-btn${active ? ' is-active' : ''}`;
      const iconCanvas = createSpriteIconCanvas(catOpt.sprite, 2);
      iconCanvas.style.cssText = 'width:26px; height:26px; image-rendering:pixelated;';
      btn.appendChild(iconCanvas);
      const span = document.createElement('span');
      span.textContent = catOpt.label;
      btn.appendChild(span);
      btn.addEventListener('click', () => {
        this.engine.toggleLobbyCatVariant(catOpt.id);
        this.renderHeroPickerModal();
      });
      catPicker.appendChild(btn);
    }

    panel.querySelector('#btn-close-heroes')!.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
  }

  private renderArchiveModal(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '760px';

    const meta = this.engine.getMetaSave();
    const discoveredSet = new Set(meta.discoveredItems ?? []);
    const unlockSet = new Set(meta.unlocks ?? []);

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title" style="color:#7bf5ff;"><span>📜 暗夜圣卷 · 编年史与存档</span></div>
      <div class="archive-tabs">
        <button class="archive-tab ${this.archiveTab === 'lore' ? 'active' : ''}" data-tab="lore">🕯️ 世界编年史</button>
        <button class="archive-tab ${this.archiveTab === 'codex' ? 'active' : ''}" data-tab="codex">📖 圣物图鉴 (${discoveredSet.size}/${UPGRADE_ITEM_IDS.length})</button>
        <button class="archive-tab ${this.archiveTab === 'save' ? 'active' : ''}" data-tab="save">💾 战绩与存档</button>
      </div>
      <div id="archive-body" class="archive-body"></div>
      <div style="display:flex; justify-content:flex-end;">
        <button class="primary-btn" id="btn-close-archive">${this.archiveReturnToPause ? '← 返回暂停' : '← 返回营地'}</button>
      </div>
    `,
      15
    );

    panel.querySelectorAll<HTMLButtonElement>('.archive-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.archiveTab = (btn.dataset.tab as 'lore' | 'codex' | 'save') ?? 'lore';
        this.confirmResetPending = false;
        this.renderArchiveModal();
      });
    });

    const body = panel.querySelector('#archive-body')!;

    if (this.archiveTab === 'lore') {
      const wrap = document.createElement('div');
      wrap.className = 'lore-scroll';

      // V1.6 可收集的 28 张隐藏主线残页拼图区（按三幕 + 裂穹外典分组）
      const discoveredPages = new Set(meta.discoveredPages ?? []);
      const allPagesComplete = discoveredPages.size >= LORE_PAGES.length;
      const pagesHeader = document.createElement('div');
      pagesHeader.className = 'lore-section-title';
      pagesHeader.style.cssText = 'color:#ffe066; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;';
      pagesHeader.innerHTML = replaceCommonEmojisWithSvg(
        `<span style="display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;"><span>📜 散落的圣卷残页 (${discoveredPages.size}/${LORE_PAGES.length})</span>${allPagesComplete ? '<span class="lore-complete-badge">✦ 残卷已完缮</span>' : ''}</span><span style="font-size:11px; color:#b8a8d9; font-weight:400;">散落于三幕地宫与雷狱穹顶，集齐可拼出「苍白星烬」与破晓黎明的真相</span>`,
        13
      );
      wrap.appendChild(pagesHeader);

      const pageActGroups = [
        { label: '第一幕 · 沉钟与裂隙（I ～ XII）', color: '#e6c67c', pages: LORE_PAGES.slice(0, 12) },
        { label: '第二幕 · 潮汐与虫茧（XIII ～ XVII）', color: '#6ce8ff', pages: LORE_PAGES.slice(12, 17) },
        { label: '第三幕 · 九目之外（XVIII ～ XXI）', color: '#d8a6ff', pages: LORE_PAGES.slice(17, 21) },
        { label: '裂穹外典 · 盲主雷霆（XXII ～ XXVIII）', color: '#9ff5ff', pages: LORE_PAGES.slice(21) }
      ];
      for (const actGroup of pageActGroups) {
        const gotCount = actGroup.pages.filter((p) => discoveredPages.has(p.id)).length;
        const actHeader = document.createElement('div');
        actHeader.className = 'lore-act-header';
        actHeader.style.borderLeftColor = actGroup.color;
        actHeader.innerHTML = `<span style="color:${actGroup.color};">${actGroup.label}</span><span class="lore-act-count">已收集 ${gotCount}/${actGroup.pages.length}</span>`;
        wrap.appendChild(actHeader);

        const pagesGrid = document.createElement('div');
        pagesGrid.className = 'lore-pages-grid';
        for (const page of actGroup.pages) {
          const unlocked = discoveredPages.has(page.id);
          const pc = document.createElement('div');
          pc.className = `lore-page-card ${unlocked ? 'unlocked' : 'locked'}`;
          if (unlocked) {
            pc.innerHTML = `
              <div class="lore-page-head">残页 ${page.numeral} · 《${page.title}》</div>
              <div class="lore-quote" style="font-size:11px;">${page.quote}</div>
              <div class="lore-section-body" style="font-size:12px;">${page.body}</div>
            `;
          } else {
            pc.innerHTML = `
              <span class="gothic-wax-seal" aria-hidden="true"></span>
              <div class="lore-page-head" style="color:#9c9182;">残页 ${page.numeral} · [封蜡未启]</div>
              <div style="font-size:11px; color:#8f7e6c; font-style:italic;">寻获线索：${page.hint}</div>
            `;
          }
          pagesGrid.appendChild(pc);
        }
        wrap.appendChild(pagesGrid);
      }

      const worldHeader = document.createElement('div');
      worldHeader.className = 'lore-section-title';
      worldHeader.style.cssText = 'margin-top:8px; color:#7bf5ff;';
      worldHeader.textContent = '🕯️ 公开残卷与三层风物';
      wrap.appendChild(worldHeader);

      for (const sec of WORLD_CHRONICLES) {
        const card = document.createElement('div');
        card.className = 'lore-section-card';
        card.innerHTML = `
          <div class="lore-section-tag">${sec.tag}</div>
          <div class="lore-section-title">${sec.title}</div>
          <div class="lore-quote">${sec.quote}</div>
          <div class="lore-section-body">${sec.body}</div>
        `;
        wrap.appendChild(card);
      }

      const bestiaryTitle = document.createElement('div');
      bestiaryTitle.className = 'lore-section-title';
      bestiaryTitle.style.cssText = 'margin-top:6px; color:#ff8fa3;';
      bestiaryTitle.textContent = '☠ 亵渎圣堂魔物志';
      wrap.appendChild(bestiaryTitle);

      const bGrid = document.createElement('div');
      bGrid.className = 'bestiary-grid';
      for (const b of BESTIARY_LORE) {
        const bc = document.createElement('div');
        bc.className = 'bestiary-card';
        bc.innerHTML = `
          <div style="font-weight:900; color:#e6bc6a; font-size:13px;">${b.name} <span style="color:#a69986; font-weight:400; font-size:11px;">· ${b.title}</span></div>
          <div style="font-size:12px; color:#d6cfc2; line-height:1.5; margin-top:4px;">${b.lore}</div>
        `;
        bGrid.appendChild(bc);
      }
      wrap.appendChild(bGrid);

      // R7 终幕结局图谱（4 大结局解锁进度与触发条件）
      const unlockedEndings = new Set(meta.endingsUnlocked ?? []);
      const endTitle = document.createElement('div');
      endTitle.className = 'lore-section-title';
      endTitle.style.cssText = 'margin-top:10px; color:#ffe066;';
      endTitle.textContent = `🌟 终幕结局图谱 (${unlockedEndings.size}/${ENDING_LEDGER.length})`;
      wrap.appendChild(endTitle);

      const endGrid = document.createElement('div');
      endGrid.className = 'bestiary-grid';
      for (const ed of ENDING_LEDGER) {
        const got = unlockedEndings.has(ed.id);
        const ec = document.createElement('div');
        ec.className = 'bestiary-card';
        ec.style.borderColor = got ? ed.color : '#3b354a';
        ec.style.opacity = got ? '1' : '0.72';
        ec.innerHTML = `
          <div style="font-weight:900; color:${got ? ed.color : '#9d95b0'}; font-size:13px; display:flex; justify-content:space-between; gap:6px;">
            <span>${ed.title}</span>
            <span style="font-size:10px; color:${got ? '#44f5ad' : '#85789e'};">${got ? '✓ 已达成' : '未达成'}</span>
          </div>
          <div style="font-size:11px; color:#d8cbb4; margin-top:4px;">达成条件：${ed.conditionHint}</div>
          ${got ? `<div class="lore-quote" style="font-size:11.5px; margin-top:4px;">${ed.quote}</div>` : ''}
        `;
        endGrid.appendChild(ec);
      }
      wrap.appendChild(endGrid);

      // V4.1 独立分组：混沌终局逆页（XXIX–XXXIV）与三位一体结局（绝不改动 LORE_PAGES.length=28 与 ENDING_LEDGER.length=6）
      const revDiscovered = new Set(meta.discoveredReversePages ?? []);
      const revHeader = document.createElement('div');
      revHeader.className = 'lore-section-title';
      revHeader.style.cssText = 'margin-top:12px; color:#d8d2c5;';
      revHeader.textContent = `逆页 · 司夜原钟（${revDiscovered.size}/${REVERSE_LORE_PAGES.length}）`;
      wrap.appendChild(revHeader);

      const noteCard = document.createElement('div');
      noteCard.className = 'lore-section-card';
      noteCard.innerHTML = `
        <div class="lore-section-tag">${TRINITY_CHRONICLE_NOTE.tag}</div>
        <div class="lore-section-title">${TRINITY_CHRONICLE_NOTE.title}</div>
        <div class="lore-quote">${TRINITY_CHRONICLE_NOTE.quote}</div>
        <div class="lore-section-body">${TRINITY_CHRONICLE_NOTE.body}</div>
      `;
      wrap.appendChild(noteCard);

      const revGrid = document.createElement('div');
      revGrid.className = 'lore-pages-grid';
      for (const page of REVERSE_LORE_PAGES) {
        const unlocked = revDiscovered.has(page.id);
        const pc = document.createElement('div');
        pc.className = `lore-page-card ${unlocked ? 'unlocked' : 'locked'}`;
        if (unlocked) {
          pc.innerHTML = `
            <div class="lore-page-head">逆页 ${page.numeral} · 《${page.title}》</div>
            <div class="lore-quote" style="font-size:11px;">${page.quote}</div>
            <div class="lore-section-body" style="font-size:12px;">${page.body}</div>
          `;
        } else {
          pc.innerHTML = `
            <span class="gothic-wax-seal" aria-hidden="true"></span>
            <div class="lore-page-head" style="color:#9c9182;">逆页 ${page.numeral} · [封蜡未启]</div>
            <div style="font-size:11px; color:#8f7e6c; font-style:italic;">寻获线索：${page.hint}</div>
          `;
        }
        revGrid.appendChild(pc);
      }
      wrap.appendChild(revGrid);

      const trinitySet = new Set(meta.trinityEndings ?? []);
      const trHeader = document.createElement('div');
      trHeader.className = 'lore-section-title';
      trHeader.style.cssText = 'margin-top:10px; color:#e8c284;';
      trHeader.textContent = `混沌终局 · 三位一体（${trinitySet.size}/${TRINITY_ENDINGS.length}）`;
      wrap.appendChild(trHeader);

      const trGrid = document.createElement('div');
      trGrid.className = 'bestiary-grid';
      for (const te of TRINITY_ENDINGS) {
        const got = trinitySet.has(te.id);
        const tc = document.createElement('div');
        tc.className = 'bestiary-card';
        tc.style.borderColor = got ? te.color : '#3b354a';
        tc.style.opacity = got ? '1' : '0.72';
        tc.innerHTML = `
          <div style="font-weight:900; color:${got ? te.color : '#9d95b0'}; font-size:13px; display:flex; justify-content:space-between; gap:6px;">
            <span>${te.title}</span>
            <span style="font-size:10px; color:${got ? '#44f5ad' : '#85789e'};">${got ? '已达成' : '未达成'}</span>
          </div>
          <div style="font-size:11px; color:#d8cbb4; margin-top:4px;">达成条件：${te.conditionHint}</div>
          ${got ? `<div class="lore-quote" style="font-size:11.5px; margin-top:4px;">${te.quote}</div>` : ''}
        `;
        trGrid.appendChild(tc);
      }
      wrap.appendChild(trGrid);

      body.appendChild(wrap);
    } else if (this.archiveTab === 'codex') {
      const archetypeOrder: ItemArchetype[] = ['ember', 'storm', 'tech', 'cat', 'curse', 'blade', 'arcane', 'vanguard'];
      const filterBar = document.createElement('div');
      filterBar.className = 'codex-filters';
      const filters: Array<{ id: 'all' | ItemArchetype; label: string; color?: string }> = [
        { id: 'all', label: `全部 (${discoveredSet.size}/${UPGRADE_ITEM_IDS.length})` },
        ...archetypeOrder.map((arch) => {
          const meta = ARCHETYPE_META[arch];
          const idsInArch = UPGRADE_ITEM_IDS.filter((id) => UPGRADE_ITEM_CONFIGS[id].archetype === arch);
          const foundInArch = idsInArch.filter((id) => discoveredSet.has(id)).length;
          return { id: arch, label: `${meta.icon} ${meta.name} ${foundInArch}/${idsInArch.length}`, color: meta.color };
        })
      ];
      for (const f of filters) {
        const fb = document.createElement('button');
        fb.className = `codex-filter-btn ${this.codexFilter === f.id ? 'active' : ''}`;
        if (f.color && this.codexFilter === f.id) fb.style.borderColor = f.color;
        fb.textContent = f.label;
        fb.addEventListener('click', () => {
          this.codexFilter = f.id;
          this.renderArchiveModal();
        });
        filterBar.appendChild(fb);
      }
      body.appendChild(filterBar);

      const resonanceHint = document.createElement('div');
      resonanceHint.style.cssText =
        'font-size:11px; color:#ffe066; background:rgba(255,224,102,0.08); border:1px dashed rgba(255,224,102,0.35); padding:6px 10px; margin-bottom:10px;';
      resonanceHint.textContent =
        '🐾 隐藏共鸣传闻：单局集齐 3 件不同的猫裔圣物（狸花猫特训 / 橘猫暴走 / 第九目·橄榄瞳 / 断印金铃），将唤醒【叛逆喵裔之眷】！';
      body.appendChild(resonanceHint);

      // 道具协同配方
      const synTitle = document.createElement('div');
      synTitle.className = 'lore-section-title';
      synTitle.style.cssText = 'color:#ff94ad; margin:4px 0 6px;';
      synTitle.textContent = '🔗 圣物协同：同时持有指定组合即自动激活';
      body.appendChild(synTitle);
      const synGrid = document.createElement('div');
      synGrid.className = 'codex-grid';
      for (const syn of SYNERGY_CONFIGS) {
        const need = syn.requires
          .map((rq) => `${UPGRADE_ITEM_CONFIGS[rq.id].name}${rq.level > 1 ? ` Lv.${rq.level}` : ''}`)
          .join(' + ');
        const card = document.createElement('div');
        card.className = 'codex-card';
        card.style.borderColor = '#ff94ad';
        card.innerHTML = `
          <div style="font-size:13px; font-weight:900; color:#ff94ad;">${syn.name}</div>
          <div style="font-size:11px; color:#ffe066; margin-top:3px;">配方：${need}</div>
          <div style="font-size:11px; color:#d6cfe8; margin-top:3px; line-height:1.5;">${syn.desc}</div>
        `;
        synGrid.appendChild(card);
      }
      body.appendChild(synGrid);

      const groupsToRender: ItemArchetype[] =
        this.codexFilter === 'all' ? archetypeOrder : [this.codexFilter];

      const activeBannedArch = this.engine.getCurrentBannedArchetype();
      for (const arch of groupsToRender) {
        const idsInArch = UPGRADE_ITEM_IDS.filter((id) => UPGRADE_ITEM_CONFIGS[id].archetype === arch);
        if (idsInArch.length === 0) continue;
        const meta = ARCHETYPE_META[arch];
        const foundCount = idsInArch.filter((id) => discoveredSet.has(id)).length;
        const banLabel = this.engine.getIsDailyRun() ? '今日禁用' : '本局禁用';
        const bannedTag = activeBannedArch === arch ? `<span class="codex-banned-badge">${banLabel}</span>` : '';

        const grpHead = document.createElement('div');
        grpHead.className = 'codex-archetype-header';
        grpHead.style.borderLeftColor = meta.color;
        grpHead.innerHTML = `<span style="color:${meta.color}; display:inline-flex; align-items:center; gap:6px;">${meta.icon} ${meta.name}流派 ${bannedTag}</span><span class="codex-archetype-count">已邂逅 ${foundCount} / ${idsInArch.length}</span>`;
        body.appendChild(grpHead);

        const grid = document.createElement('div');
        grid.className = 'codex-grid';
        for (const id of idsInArch) {
          const cfg = UPGRADE_ITEM_CONFIGS[id];
          const discovered = discoveredSet.has(id);
          const isCurse = cfg.category === 'curse';
          const isTech = cfg.category === 'tech';
          const lockedByUnlock = isTech
            ? !TEST_UNLOCK_ALL_TECH && this.engine.getTechMetaLevel(id) <= 0
            : Boolean(cfg.unlockId) && !unlockSet.has(cfg.unlockId!);
          const catLabel = isTech
            ? '禁械·科技'
            : cfg.category === 'tear_mod'
            ? '机制改造'
            : isCurse
            ? '双刃剑·诅咒'
            : cfg.category === 'companion'
            ? '猫猫伙伴'
            : '数值强化';
          const badgeCls = isTech
            ? 'badge-tech'
            : isCurse
            ? 'badge-curse'
            : cfg.category === 'tear_mod'
            ? 'badge-mech'
            : 'badge-lv';

          const card = document.createElement('div');
          card.className = `codex-card ${isTech ? 'is-tech' : isCurse ? 'is-curse' : ''}`;
          card.innerHTML = `
            <div class="codex-head">
              <div class="upgrade-icon-box" style="width:38px; height:38px;"></div>
              <div style="flex:1; min-width:0;">
                <div style="font-size:13px; font-weight:900; color:#fff; display:flex; justify-content:space-between; align-items:center; gap:4px;">
                  <span>${cfg.name}</span>
                  <span style="font-size:10px; color:${discovered ? '#44f5ad' : '#85789e'};">${
                    lockedByUnlock ? '🔒 未解锁' : discovered ? '已邂逅' : '未邂逅'
                  }</span>
                </div>
                <span class="upgrade-badge ${badgeCls}" style="font-size:10px;">${meta.icon} ${meta.name} · ${catLabel} · Lv.${cfg.maxLevel}</span>
              </div>
            </div>
            ${lockedByUnlock ? `<div class="upgrade-con" style="font-size:11px;">🔒 解锁条件：${cfg.unlockHint ?? ''}</div>` : ''}
            ${lockedByUnlock ? '' : cfg.pros ? `<div class="upgrade-pro" style="font-size:11px;">＋ ${cfg.pros}</div>` : ''}
            ${lockedByUnlock ? '' : cfg.cons ? `<div class="upgrade-con" style="font-size:11px;">－ ${cfg.cons}</div>` : ''}
            ${lockedByUnlock ? '' : cfg.lore ? `<div class="lore-quote" style="font-size:11px; margin-top:2px;">${cfg.lore}</div>` : ''}
          `;
          card.querySelector('.upgrade-icon-box')!.appendChild(this.createItemIconNode(cfg.id, cfg.icon, 2));
          if (lockedByUnlock) card.style.opacity = '0.62';
          grid.appendChild(card);
        }
        body.appendChild(grid);
      }
    } else {
      const slots = this.engine.loadAllRunSlots();
      const renderSlotCard = (
        slot: SaveSlotId,
        label: string,
        accent: string,
        resumeText: string,
        data: ReturnType<GameEngine['hasSavedRun']>
      ): string => {
        if (!data) {
          return `
            <div class="save-slot-card is-empty${slot === 'daily' ? ' is-daily' : ''}">
              <div style="color:${accent}; font-weight:900; margin-bottom:4px;">${label}</div>
              <div style="color:#9c9182;">当前没有进行中的${slot === 'daily' ? '每日挑战' : '普通冒险'}存档。</div>
            </div>
          `;
        }
        const hero = HERO_CONFIGS.find((h) => h.id === data.heroId);
        const btnId = slot === 'daily' ? 'btn-archive-resume-daily' : 'btn-archive-resume-normal';
        return `
          <div class="save-slot-card${slot === 'daily' ? ' is-daily' : ''}">
            <div style="color:${accent}; font-weight:900; margin-bottom:6px;">💾 ${label}：第 ${
              data.stage.stageNumber
            } 层 · ${hero?.name.split('·')[0].trim() ?? '冒险者'} · LV.${data.player.level} · ${this.formatTime(
              data.elapsedSeconds
            )}</div>
            <button class="primary-btn ${slot === 'daily' ? 'btn-iron-daily' : 'btn-wax-confirm'}" id="${btnId}" style="padding:8px 18px; font-size:13px;">▶ ${resumeText}</button>
          </div>
        `;
      };

      const hasConqueror = (meta.unlocks ?? []).includes('ascension_conqueror') || (meta.maxAscensionCleared ?? 0) >= 5;
      const hasValgothSlayer = (meta.unlocks ?? []).includes('valgoth_slayer');
      const heroMilestonesHtml = HERO_CONFIGS.map((h) => {
        const hid = h.id as 'knight' | 'ranger' | 'mage';
        const act = meta.heroBestAct?.[hid] ?? 0;
        const wins = meta.heroVictories?.[hid] ?? 0;
        const asc = meta.heroMaxAscension?.[hid] ?? 0;
        return `<div class="hero-archive-pill"><b>${h.name.split('·')[0].trim()}</b><span>${
          act > 0 ? `第${act}幕` : '未破幕'
        } · 👑${wins} · 🌑${asc}</span></div>`;
      }).join('');
      const br10BestSec = meta.bestBossRush10Sec ?? 0;
      body.innerHTML = `
        <div class="summary-grid">
          <div class="summary-item"><span>最高到达层数</span><span class="summary-value">第 ${meta.bestStage} 层</span></div>
          <div class="summary-item"><span>最佳存活时间</span><span class="summary-value">${this.formatTime(meta.bestTimeSeconds)}</span></div>
          <div class="summary-item"><span>累计击杀魔物</span><span class="summary-value">${meta.totalKills}</span></div>
          <div class="summary-item"><span>通关 / 魂晶 / 星蚀</span><span class="summary-value">${replaceCommonEmojisWithSvg(`🏆${meta.victories} · 💎${meta.shards} · 🌑${meta.maxAscensionCleared ?? 0}/5`, 13)}</span></div>
        </div>
        ${
          hasValgothSlayer
            ? `<div class="valgoth-slayer-banner">⚡ 终极荣誉徽章已点亮 ·【弑雷者】双神皆陨${
                br10BestSec > 0 ? `（死斗 10 战最快 ${this.formatTime(br10BestSec)}）` : '（Boss Rush 已常驻解锁第 10 战）'
              }</div>`
            : ''
        }
        ${
          hasConqueror
            ? '<div style="margin-top:8px; padding:6px 10px; border:1.5px solid #ff4769; background:rgba(255,71,105,0.12); color:#ffb3be; font-size:12px; font-weight:900; text-align:center;">🌑 终极徽章已点亮 · 星蚀征服者（通关星蚀 V）</div>'
            : ''
        }
        <div class="hero-archive-row">${heroMilestonesHtml}</div>
        <div style="display:flex; flex-direction:column; gap:8px; margin-top:10px;">
          ${renderSlotCard('normal', '普通冒险存档', '#7eb896', '继续冒险', slots.normal)}
          ${renderSlotCard('daily', '今日挑战存档', '#c4a1ff', '继续每日', slots.daily)}
        </div>
        <div style="margin-top:12px;">
          <button class="icon-btn" id="btn-reset-save" style="border-color:#9e192a; color:#ff8fa3;">
            ${this.confirmResetPending ? '⚠ 再次点击确认清空全部存档' : '🗑 重置全部存档'}
          </button>
        </div>
      `;

      const resumeNormalBtn = body.querySelector('#btn-archive-resume-normal');
      if (resumeNormalBtn) {
        resumeNormalBtn.addEventListener('click', () => {
          this.closeLobbyModal();
          this.engine.resumeSavedRun('normal');
        });
      }
      const resumeDailyBtn = body.querySelector('#btn-archive-resume-daily');
      if (resumeDailyBtn) {
        resumeDailyBtn.addEventListener('click', () => {
          this.closeLobbyModal();
          this.engine.resumeSavedRun('daily');
        });
      }

      body.querySelector('#btn-reset-save')!.addEventListener('click', () => {
        if (!this.confirmResetPending) {
          this.confirmResetPending = true;
          this.renderArchiveModal();
        } else {
          this.confirmResetPending = false;
          this.engine.resetAllSaves();
          this.showToast('🗑 全部本地存档已重置');
          this.renderArchiveModal();
        }
      });
    }

    panel.querySelector('#btn-close-archive')!.addEventListener('click', () => {
      if (this.archiveReturnToPause) {
        this.archiveReturnToPause = false;
        this.renderPauseMenu();
      } else {
        this.closeLobbyModal();
      }
    });
    this.modalContainer.appendChild(panel);
  }

  private renderAltarMenu(highlightId?: string): void {
    const prevList = this.modalContainer.querySelector<HTMLElement>('#altar-list');
    if (prevList) {
      this.altarScrollTopByTab[this.altarTab] = prevList.scrollTop;
    }
    const savedScroll = this.altarScrollTopByTab[this.altarTab] ?? 0;

    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel altar-panel';
    panel.style.maxWidth = '660px';

    const meta = this.engine.getMetaSave();
    const blueprints = this.engine.getTechBlueprintCount();
    const isTechTab = this.altarTab === 'tech';
    const isWeaponsTab = this.altarTab === 'weapons';
    const isRelicsTab = this.altarTab === 'relics';

    const titleColor = isTechTab ? '#7cf6ff' : isWeaponsTab ? '#f4c67a' : isRelicsTab ? '#6ee7b7' : '#e0aaff';
    const titleText = isTechTab
      ? '⚙ 禁械工坊 · 蓝图解锁与科技强化'
      : isWeaponsTab
      ? '⚔ 英雄武备 · 专属武器淬炼'
      : isRelicsTab
      ? '📜 圣物契约墙 · 遗物解锁与魂晶买断'
      : '🔮 星烬祭坛 · 永久存档强化';
    const subtitleHtml = isTechTab
      ? `消耗【禁械蓝图】与【星烬魂晶】解锁并永久强化禁械科技（每级 +10% 科技强度）。当前拥有：<strong style="color:#7cf6ff; white-space:nowrap;">📜 ${blueprints}</strong> · <strong style="color:#e6bc6a; white-space:nowrap;">💎 ${meta.shards}</strong>`
      : isWeaponsTab
      ? `消耗【星烬魂晶】淬炼三位英雄的专属武器，达到 Lv.2 与 Lv.4 将解锁质变里程碑。当前拥有：<strong style="color:#e6bc6a; white-space:nowrap;">💎 ${meta.shards}</strong>`
      : isRelicsTab
      ? `达成对应里程碑可免费解锁高阶遗物，部分遗物亦支持消耗【星烬魂晶】提前买断入池。当前拥有：<strong style="color:#e6bc6a; white-space:nowrap;">💎 ${meta.shards}</strong>`
      : `每次冒险结束都会获得【星烬魂晶】，用于永久提升基础战力与狸花猫亲密度。当前拥有：<strong style="color:#e6bc6a; white-space:nowrap;">💎 ${meta.shards}</strong>`;

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title" style="color:${titleColor};"><span>${titleText}</span></div>
      <div class="archive-tabs" style="margin-bottom:8px;">
        <button class="archive-tab ${this.altarTab === 'talents' ? 'active' : ''}" data-altar-tab="talents">🔮 星烬强化</button>
        <button class="archive-tab ${isTechTab ? 'active' : ''}" data-altar-tab="tech">⚙ 禁械工坊</button>
        <button class="archive-tab ${isWeaponsTab ? 'active' : ''}" data-altar-tab="weapons">⚔ 英雄武备</button>
        <button class="archive-tab ${isRelicsTab ? 'active' : ''}" data-altar-tab="relics">📜 圣物契约</button>
      </div>
      <div class="panel-subtitle">${subtitleHtml}</div>
      ${
        isTechTab && TEST_UNLOCK_ALL_TECH
          ? '<div class="gothic-inset-slate" style="margin-bottom:8px; border-color:#4d94a8; color:#b6f4ff; font-size:12px; font-weight:700;">🧪 测试模式：全部禁械已默认入池解锁，仍可消耗图纸与魂晶测试升级</div>'
          : ''
      }
      <div id="altar-list" style="display:flex; flex-direction:column; gap:10px; max-height:52vh; overflow-y:auto; padding-right:4px;"></div>
      <div style="display:flex; justify-content:flex-end; margin-top:8px;">
        <button class="primary-btn" id="btn-back-menu">← 返回营地</button>
      </div>
    `,
      14
    );

    panel.querySelectorAll<HTMLButtonElement>('[data-altar-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const curList = panel.querySelector<HTMLElement>('#altar-list');
        if (curList) {
          this.altarScrollTopByTab[this.altarTab] = curList.scrollTop;
        }
        this.altarTab = (btn.dataset.altarTab as 'talents' | 'tech' | 'weapons' | 'relics') ?? 'talents';
        this.renderAltarMenu();
      });
    });

    const list = panel.querySelector('#altar-list')!;
    if (this.altarTab === 'talents') {
      for (const cfg of META_TALENT_CONFIGS) {
        const lv = meta.talents[cfg.id] ?? 0;
        const isMax = lv >= cfg.maxLevel;
        const cost = getTalentUpgradeCost(cfg, lv);
        const canBuy = !isMax && meta.shards >= cost;

        const row = document.createElement('div');
        row.className = highlightId === `talent:${cfg.id}` ? 'altar-row altar-row-flash' : 'altar-row';
        row.innerHTML = `
          <div>
            <div style="font-size:15px; font-weight:900; color:#ece5d8;">${cfg.name} <span style="color:#e6bc6a; font-size:12px;">Lv.${lv}/${cfg.maxLevel}</span></div>
            <div style="font-size:12px; color:#a69986; margin-top:2px;">${cfg.description}</div>
          </div>
          <button class="icon-btn" ${canBuy ? '' : 'disabled'} style="min-width:110px; ${
          canBuy ? 'border-color:#b89150; color:#e6bc6a;' : 'opacity:0.45; cursor:not-allowed;'
        }">${isMax ? '已满级' : `${renderGothicIcon('gild', 12)} ${cost} 升级`}</button>
        `;

        const buyBtn = row.querySelector('button')!;
        buyBtn.addEventListener('click', () => {
          if (this.engine.upgradeMetaTalent(cfg.id)) {
            this.showToast(`✨ ${cfg.name} 升至 Lv.${lv + 1}`);
            this.renderAltarMenu(`talent:${cfg.id}`);
          }
        });
        list.appendChild(row);
      }
    } else if (isWeaponsTab) {
      for (const heroId of HERO_WEAPON_META_IDS) {
        const cfg = HERO_WEAPON_META_CONFIGS[heroId];
        const lv = this.engine.getHeroWeaponLevel(heroId);
        const isMax = lv >= cfg.maxLevel;
        const cost = getHeroWeaponUpgradeCost(lv);
        const canBuy = !isMax && meta.shards >= cost;
        const wepIconUri = getHeroWeaponIconUri(heroId);
        const row = document.createElement('div');
        row.className = highlightId === `wep:${heroId}` ? 'altar-row is-forge altar-row-flash' : 'altar-row is-forge';
        row.style.flexWrap = 'wrap';
        row.style.borderColor = `${cfg.color}77`;
        row.innerHTML = `
          <div class="altar-icon-well" style="border-color:${cfg.color}88;">
            <img src="${wepIconUri}" alt="${cfg.weaponName}" draggable="false" style="width:42px; height:42px; image-rendering:pixelated; object-fit:contain;" />
          </div>
          <div style="flex:1; min-width:190px; display:flex; flex-direction:column; gap:5px;">
            <div style="font-size:15px; font-weight:900; color:${cfg.color};">
              ${cfg.weaponName}
              <span style="color:#c8d1dc; font-size:11.5px; font-weight:700; margin-left:4px;">(${cfg.heroName})</span>
              <span style="color:#e6bc6a; font-size:12px; margin-left:6px;">Lv.${lv}/${cfg.maxLevel}</span>
            </div>
            <div style="font-size:12px; color:#b8c4d0;">${cfg.perLevelDesc}</div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:2px;">
              <span class="altar-milestone-pill${lv >= 2 ? ' is-reached' : ''}">${lv >= 2 ? '✦ ' : ''}${cfg.milestoneLv2}</span>
              <span class="altar-milestone-pill${lv >= 4 ? ' is-reached' : ''}">${lv >= 4 ? '✦ ' : ''}${cfg.milestoneLv4}</span>
            </div>
          </div>
          <button class="icon-btn" ${canBuy ? '' : 'disabled'} style="min-width:112px; flex-shrink:0; ${
          canBuy ? 'border-color:#b89150; color:#e6bc6a;' : 'opacity:0.45; cursor:not-allowed;'
        }">${isMax ? '已满级' : `${renderGothicIcon('gild', 12)} ${cost} 淬炼`}</button>
        `;

        const buyBtn = row.querySelector('button')!;
        buyBtn.addEventListener('click', () => {
          if (this.engine.upgradeHeroWeapon(heroId)) {
            this.showToast(`⚔ ${cfg.weaponName} 淬炼至 Lv.${lv + 1}`);
            this.renderAltarMenu(`wep:${heroId}`);
          }
        });
        list.appendChild(row);
      }
    } else if (this.altarTab === 'tech') {
      for (const techId of TECH_ITEM_IDS) {
        const itemCfg = UPGRADE_ITEM_CONFIGS[techId];
        const metaCfg = TECH_META_CONFIGS[techId];
        if (!itemCfg || !metaCfg) continue;
        const lv = this.engine.getTechMetaLevel(techId);
        const isMax = lv >= metaCfg.maxMetaLevel;
        const cost = getTechMetaUpgradeCost(techId, lv);
        const canBuy = !isMax && blueprints >= cost.blueprints && meta.shards >= cost.shards;
        const bonusPct = Math.round((getTechMetaMult(lv) - 1) * 100);
        const actionLabel = isMax
          ? '已满级'
          : `📜${cost.blueprints} 💎${cost.shards} ${lv === 0 && !TEST_UNLOCK_ALL_TECH ? '解锁' : '强化'}`;

        const row = document.createElement('div');
        row.className = highlightId === `tech:${techId}` ? 'altar-row is-tech altar-row-flash' : 'altar-row is-tech';

        const left = document.createElement('div');
        left.style.cssText = 'display:flex; align-items:center; gap:10px; min-width:0;';
        const iconNode = this.createItemIconNode(itemCfg.id, itemCfg.icon, 2);
        iconNode.style.flexShrink = '0';
        const info = document.createElement('div');
        info.innerHTML = `
          <div style="font-size:14px; font-weight:900; color:#eaf8ff;">${itemCfg.name}
            <span style="color:#7cf6ff; font-size:12px; margin-left:4px;">Lv.${lv}/${metaCfg.maxMetaLevel}</span>
            <span style="color:#e6bc6a; font-size:11px; margin-left:6px;">${
              bonusPct > 0 ? `强度 +${bonusPct}%` : '基础强度'
            }</span>
          </div>
          <div style="font-size:12px; color:#96b6c8; margin-top:2px;">${itemCfg.pros ?? itemCfg.lore ?? ''}</div>
        `;
        left.appendChild(iconNode);
        left.appendChild(info);

        const buyBtn = document.createElement('button');
        buyBtn.className = 'icon-btn';
        buyBtn.disabled = !canBuy;
        buyBtn.style.cssText = `min-width:132px; flex-shrink:0; ${
          canBuy ? 'border-color:#5ecdf5; color:#9ef6ff;' : 'opacity:0.45; cursor:not-allowed;'
        }`;
        buyBtn.innerHTML = replaceCommonEmojisWithSvg(actionLabel, 12);
        buyBtn.addEventListener('click', () => {
          if (this.engine.upgradeTechMeta(techId)) {
            this.showToast(`⚙ ${itemCfg.name} 强化至 Lv.${lv + 1}`);
            this.renderAltarMenu(`tech:${techId}`);
          }
        });

        row.appendChild(left);
        row.appendChild(buyBtn);
        list.appendChild(row);
      }
    } else if (this.altarTab === 'relics') {
      const unlocks = new Set(meta.unlocks ?? []);
      const tierGroups: Array<{ tier: 1 | 2 | 3; label: string; color: string }> = [
        { tier: 1, label: 'Ⅰ 阶 · 初入深渊（第一幕里程碑 / 探索）', color: '#7bf5ff' },
        { tier: 2, label: 'Ⅱ 阶 · 深层突破（第二幕里程碑 / 挑战）', color: '#e0aaff' },
        { tier: 3, label: 'Ⅲ 阶 · 终局异质（诅咒 / 高阶构筑）', color: '#ff8a5b' }
      ];
      for (const grp of tierGroups) {
        const items = UPGRADE_ITEM_IDS.filter(
          (id) => UPGRADE_ITEM_CONFIGS[id].category !== 'tech' && UPGRADE_ITEM_CONFIGS[id].unlockTier === grp.tier
        );
        if (items.length === 0) continue;
        const header = document.createElement('div');
        header.style.cssText = `font-size:12px; font-weight:900; color:${grp.color}; padding:4px 2px 0; border-bottom:1px solid ${grp.color}44;`;
        header.textContent = grp.label;
        list.appendChild(header);

        for (const id of items) {
          const cfg = UPGRADE_ITEM_CONFIGS[id];
          const isUnlocked =
            !cfg.unlockId ||
            unlocks.has(cfg.unlockId) ||
            (id === 'echo_bell' && (unlocks.has('first_victory') || unlocks.has('act2_clear')));
          const shardCost = cfg.unlockShardCost ?? 0;
          const canBuyOut = !isUnlocked && shardCost > 0 && meta.shards >= shardCost;

          const row = document.createElement('div');
          row.className = `altar-row ${isUnlocked ? 'is-unlocked' : 'is-locked'}${highlightId === `relic:${id}` ? ' altar-row-flash' : ''}`;

          const left = document.createElement('div');
          left.style.cssText = 'display:flex; align-items:center; gap:10px; min-width:0;';
          const iconBox = document.createElement('div');
          iconBox.className = 'altar-icon-well';
          const iconNode = this.createItemIconNode(cfg.id, cfg.icon, 2);
          iconNode.style.maxWidth = '42px';
          iconNode.style.maxHeight = '42px';
          iconNode.style.objectFit = 'contain';
          if (!isUnlocked) {
            iconNode.style.filter = 'grayscale(1) brightness(0.45)';
          }
          iconBox.appendChild(iconNode);
          const info = document.createElement('div');
          info.style.minWidth = '0';
          info.innerHTML = `
            <div style="font-size:14px; font-weight:900; color:${isUnlocked ? '#ece5d8' : '#9aa4b5'};">
              ${cfg.name}
              <span style="font-size:11px; margin-left:6px; color:${isUnlocked ? '#44f5ad' : '#ffb3be'};">${
                isUnlocked ? '✓ 已入池' : '🔒 未解锁'
              }</span>
            </div>
            <div style="font-size:11.5px; color:${isUnlocked ? '#a69986' : '#d8cbb4'}; margin-top:2px; line-height:1.35;">
              ${isUnlocked ? cfg.summary : `解锁条件：${cfg.unlockHint ?? '探索深渊解锁'}`}
            </div>
          `;
          left.appendChild(iconBox);
          left.appendChild(info);

          const right = document.createElement('div');
          right.style.cssText = 'flex-shrink:0;';
          if (isUnlocked) {
            right.innerHTML = `<span style="font-size:12px; font-weight:800; color:#44f5ad; padding:4px 8px;">已解锁</span>`;
          } else if (shardCost > 0) {
            const btn = document.createElement('button');
            btn.className = 'icon-btn';
            btn.disabled = !canBuyOut;
            btn.style.cssText = `min-width:96px; white-space:nowrap; ${
              canBuyOut ? 'border-color:#e6bc6a; color:#ffe066;' : 'opacity:0.45; cursor:not-allowed;'
            }`;
            btn.innerHTML = replaceCommonEmojisWithSvg(`💎 ${shardCost} 买断`, 12);
            btn.addEventListener('click', () => {
              if (this.engine.buyRelicUnlock(id)) {
                this.showToast(`🔓 已提前解锁圣物【${cfg.name}】，此后将进入局内遗物池！`);
                this.renderAltarMenu(`relic:${id}`);
              }
            });
            right.appendChild(btn);
          } else {
            right.innerHTML = `<span style="font-size:11px; color:#8892a4; padding:4px 6px;">成就解锁</span>`;
          }

          row.appendChild(left);
          row.appendChild(right);
          list.appendChild(row);
        }
      }
    }

    panel.querySelector('#btn-back-menu')!.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
    // 恢复升级/强化/淬炼前的列表滚动位置，避免每次操作都弹回顶部
    const newList = panel.querySelector<HTMLElement>('#altar-list');
    if (newList && savedScroll > 0) {
      newList.scrollTop = savedScroll;
    }
  }

  public showUpgradeChoices(choices: UpgradeOption[]): void {
    this.currentChoices = choices;
    this.modalContainer.style.display = 'flex';
    this.modalContainer.innerHTML = '';

    const panel = document.createElement('div');
    panel.className = 'pixel-panel is-levelup';

    const title = document.createElement('div');
    title.className = 'panel-title';
    title.innerHTML = `${renderGothicIcon('star', 18)} 升级突破 · 改造你的弹幕`;

    const sub = document.createElement('div');
    sub.className = 'panel-subtitle';
    const isTouchHint = this.engine.isCompactTouchHint();
    if (this.engine.getGameMode() === 'story' && !this.engine.hasFtueFlag('relic')) {
      sub.textContent = isTouchHint
        ? '唯一机制遗物（不升阶不重复）· 余烬坊可镀金 ×1.35 · 点选抉择'
        : '唯一机制遗物（不升阶不重复）· 余烬坊可镀金 ×1.35 · 按 [1][2][3] 选择';
      this.engine.markFtueDone('relic');
    } else {
      sub.textContent = isTouchHint ? '点击圣物卡完成契约抉择' : '点击圣物卡或按数字键 [1] [2] [3] 契约抉择';
    }

    const list = document.createElement('div');
    list.className = 'upgrade-list';
    list.dataset.count = String(choices.length);

    choices.forEach((opt, idx) => {
      const card = document.createElement('div');
      const isTech = opt.category === 'tech';
      const isHeal = opt.kind === 'heal';
      const isSupply = opt.kind === 'supply';
      card.className = `upgrade-card is-tarot ${isTech ? 'is-tech' : isHeal ? 'is-heal' : isSupply ? 'is-supply' : opt.isCurse ? 'is-curse' : opt.isNew ? 'is-new' : ''}`;
      card.style.setProperty('--card-idx', String(idx));

      const badgeClass = isHeal
        ? 'badge-heal'
        : isSupply
        ? 'badge-supply'
        : isTech
        ? 'badge-tech'
        : opt.isCurse
        ? 'badge-curse'
        : opt.category === 'tear_mod'
        ? 'badge-mech'
        : opt.isNew
        ? 'badge-new'
        : 'badge-lv';
      const badgeText = isHeal
        ? '生命恢复'
        : isSupply
        ? '局内补给 · 不占格'
        : `${opt.categoryLabel} · 唯一`;

      const prosHtml = opt.pros ? `<div class="upgrade-pro">＋ ${opt.pros}</div>` : '';
      const consHtml = opt.cons ? `<div class="upgrade-con">－ 代价：${opt.cons}</div>` : '';
      const synergyHtml = opt.synergyHint
        ? `<div class="upgrade-synergy-hint is-${opt.synergyHint.state}" title="${opt.synergyHint.text}">${opt.synergyHint.text}</div>`
        : '';
      const loreHtml = opt.lore ? `<div class="lore-quote upgrade-lore">${opt.lore}</div>` : '';

      card.innerHTML = replaceCommonEmojisWithSvg(
        `
        ${opt.isNew ? '<span class="gothic-wax-seal" aria-hidden="true"></span>' : ''}
        <span class="upgrade-hotkey">${idx + 1}</span>
        <div class="upgrade-header">
          <div class="upgrade-icon-box"></div>
          <div class="upgrade-head-meta">
            <div class="upgrade-title">${opt.title}</div>
            <span class="upgrade-badge ${badgeClass}">${badgeText}</span>
          </div>
        </div>
        <div class="upgrade-card-divider"></div>
        <div class="upgrade-desc">${opt.description}</div>
        <div class="upgrade-effects">
          ${synergyHtml}
          ${prosHtml}
          ${consHtml}
        </div>
        ${loreHtml}
        <div class="upgrade-card-foot">择取此印 [${idx + 1}]</div>
      `,
        13
      );

      const iconBox = card.querySelector('.upgrade-icon-box')!;
      iconBox.appendChild(this.createItemIconNode(opt.itemId, opt.icon, 3));

      card.addEventListener('click', () => {
        this.currentChoices = [];
        this.engine.applyUpgradeChoice(opt);
      });
      list.appendChild(card);
    });

    const utilRow = document.createElement('div');
    utilRow.className = 'upgrade-util-bar';
    const rerollCost = this.engine.getLevelUpRerollCost();
    const gold = this.engine.getPlayerGold();
    const rerollBtn = document.createElement('button');
    rerollBtn.className = 'icon-btn';
    rerollBtn.style.cssText = 'padding:8px 16px; font-size:12px;';
    rerollBtn.disabled = gold < rerollCost;
    rerollBtn.innerHTML = `${renderGothicIcon('recycle', 13)} 重随选项（${rerollCost} 余烬 · 当前 ${gold}）`;
    if (gold < rerollCost) rerollBtn.style.opacity = '0.5';
    rerollBtn.addEventListener('click', () => {
      this.engine.rerollLevelUpChoices();
    });
    const skipBtn = document.createElement('button');
    skipBtn.className = 'icon-btn btn-parchment';
    skipBtn.style.cssText = 'padding:8px 16px; font-size:12px;';
    skipBtn.textContent = '跳过（+18 生命 / +8 余烬）';
    skipBtn.addEventListener('click', () => {
      this.currentChoices = [];
      this.engine.skipLevelUpChoice();
    });
    utilRow.appendChild(rerollBtn);
    utilRow.appendChild(skipBtn);

    panel.appendChild(title);
    panel.appendChild(sub);
    panel.appendChild(list);
    panel.appendChild(utilRow);
    this.modalContainer.appendChild(panel);
  }

  public showRoomEventModal(modal: RoomEventModalData): void {
    const isShop = modal.roomType === 'shop';
    const isAltar = modal.roomType === 'altar';
    const isShrine = modal.roomType === 'shrine';
    const isVault = modal.roomType === 'vault';
    const prevScrollEl = isShop ? this.modalContainer.querySelector<HTMLElement>('#workshop-scroll-body') : null;
    if (isShop && prevScrollEl) {
      this.workshopScrollTop = prevScrollEl.scrollTop;
    } else if (!isShop) {
      this.workshopScrollTop = 0;
    }
    const savedShopScroll = isShop ? this.workshopScrollTop : 0;

    this.currentEventChoices = modal.choices;
    this.modalContainer.style.display = 'flex';
    this.modalContainer.innerHTML = '';

    const panel = document.createElement('div');
    const themeCls = isShop ? 'is-shop' : isAltar ? 'is-altar' : isShrine ? 'is-shrine' : isVault ? 'is-vault' : 'is-event';
    panel.className = `pixel-panel ${themeCls}`;
    panel.style.cssText = isShop
      ? 'width:min(95vw, 840px); max-width:840px; max-height:92vh; overflow:hidden; display:flex; flex-direction:column; gap:10px;'
      : 'max-width:650px; max-height:92vh; overflow-y:auto;';

    const title = document.createElement('div');
    title.className = 'panel-title';
    title.style.color = isAltar ? '#e0aaff' : isShop ? '#ffc478' : isShrine ? '#7bf5c7' : isVault ? '#ff5c93' : '#ffe066';
    title.style.flexShrink = '0';
    title.innerHTML = `<span>${replaceCommonEmojisWithSvg(modal.title, 16)}</span>`;

    const sub = document.createElement('div');
    sub.className = 'panel-subtitle';
    sub.style.flexShrink = '0';
    sub.innerHTML = replaceCommonEmojisWithSvg(modal.subtitle, 13);

    const scrollBody = isShop ? document.createElement('div') : panel;
    if (isShop) {
      scrollBody.id = 'workshop-scroll-body';
      scrollBody.className = 'workshop-scroll-body';
    }

    const list = document.createElement('div');
    list.className = isShop ? 'workshop-grid' : 'event-choice-list';

    let leaveOpt: { opt: RoomEventModalData['choices'][number]; idx: number } | null = null;
    let lastGroup = '';
    modal.choices.forEach((opt, idx) => {
      if (isShop && opt.id === 'leave') {
        leaveOpt = { opt, idx };
        return;
      }
      if (opt.group && opt.group !== lastGroup) {
        lastGroup = opt.group;
        const groupHdr = document.createElement('div');
        groupHdr.className = 'workshop-group-header';
        if (isShop) groupHdr.style.gridColumn = '1 / -1';
        groupHdr.textContent = opt.group;
        list.appendChild(groupHdr);
      }
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `${isShop ? 'workshop-card' : 'event-choice-card'} ${opt.disabled ? 'is-disabled' : ''}`;
      card.disabled = Boolean(opt.disabled);

      const badgeTextColor = '#120e18';
      card.innerHTML = replaceCommonEmojisWithSvg(
        `
        <span class="choice-key-seal">${idx + 1}</span>
        <div class="choice-main">
          <div class="choice-head-row">
            <div class="choice-title">${opt.title}</div>
            <span class="choice-badge" style="background:${opt.badgeColor}; color:${badgeTextColor};">${opt.badge}</span>
          </div>
          <div class="choice-desc">${opt.description}</div>
        </div>
        <span class="choice-arrow">${opt.disabled ? '—' : '▸'}</span>
      `,
        13
      );

      card.addEventListener('click', () => {
        if (opt.disabled) return;
        if (isShop) {
          this.workshopScrollTop = scrollBody.scrollTop;
        }
        this.currentEventChoices = [];
        this.engine.resolveRoomEvent(opt.id);
      });
      list.appendChild(card);
    });

    const headerPortraitUri = isShop
      ? V28_ASSET_URIS.catMerchant
      : isAltar
      ? V29_ASSET_URIS.altarPriest
      : modal.roomType === 'cat_den'
      ? V29_ASSET_URIS.catShrine
      : '';
    const headerPortraitAlt = isShop ? '余烬坊流浪猫商' : isAltar ? '亵渎祭坛黑袍神官' : '幻梦猫窝圣猫';
    if (headerPortraitUri) {
      const headerRow = document.createElement('div');
      headerRow.className = 'workshop-header-row';
      const portraitWrap = document.createElement('div');
      portraitWrap.className = 'workshop-merchant-portrait';
      if (isAltar) portraitWrap.style.borderColor = '#b48ce2';
      else if (modal.roomType === 'cat_den') portraitWrap.style.borderColor = '#e6c275';
      const mImg = document.createElement('img');
      mImg.src = headerPortraitUri;
      mImg.alt = headerPortraitAlt;
      mImg.decoding = 'async';
      portraitWrap.appendChild(mImg);
      const textWrap = document.createElement('div');
      textWrap.className = 'workshop-header-text';
      textWrap.appendChild(title);
      textWrap.appendChild(sub);
      headerRow.appendChild(portraitWrap);
      headerRow.appendChild(textWrap);
      panel.appendChild(headerRow);
    } else {
      panel.appendChild(title);
      panel.appendChild(sub);
    }
    if (modal.resultBanner) {
      const banner = document.createElement('div');
      banner.className = `workshop-result-banner is-${modal.resultBanner.tone}`;
      banner.textContent = modal.resultBanner.text;
      panel.appendChild(banner);
    }
    if (isShop) {
      scrollBody.appendChild(list);
      panel.appendChild(scrollBody);
      if (leaveOpt) {
        const { opt, idx } = leaveOpt as { opt: RoomEventModalData['choices'][number]; idx: number };
        const footer = document.createElement('div');
        footer.className = 'workshop-footer';
        const leaveBtn = document.createElement('button');
        leaveBtn.type = 'button';
        leaveBtn.className = 'icon-btn btn-parchment workshop-leave-btn';
        leaveBtn.innerHTML = `<span>${opt.title}</span><span class="workshop-leave-key">[${idx + 1}]</span>`;
        leaveBtn.title = opt.description;
        leaveBtn.addEventListener('click', () => {
          this.currentEventChoices = [];
          this.engine.resolveRoomEvent(opt.id);
        });
        footer.appendChild(leaveBtn);
        panel.appendChild(footer);
      }
    } else {
      panel.appendChild(list);
    }
    this.modalContainer.appendChild(panel);
    if (isShop && savedShopScroll > 0) {
      scrollBody.scrollTop = savedShopScroll;
    }
  }

  /** V2.9 Boss 战「起—转—合」非阻塞式暗黑哥特仪式演出（复用单个浮层容器，零挡操作） */
  public showBossRitual(ev: { kind: 'intro' | 'phase2' | 'kill'; name: string; subtitle?: string }): void {
    let layer = document.getElementById('boss-ritual-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'boss-ritual-layer';
      layer.className = 'boss-ritual-layer';
      document.body.appendChild(layer);
    }
    layer.innerHTML = '';
    if (ev.kind === 'intro') {
      const vig = document.createElement('div');
      vig.className = 'boss-edge-vignette';
      const plaque = document.createElement('div');
      plaque.className = 'boss-ritual-plaque';
      plaque.innerHTML = `
        <div class="boss-ritual-line"></div>
        <div class="boss-ritual-diamond"></div>
        <div class="boss-ritual-name">${ev.name}</div>
        ${ev.subtitle ? `<div class="boss-ritual-sub">${ev.subtitle}</div>` : ''}
        <div class="boss-ritual-line"></div>
      `;
      layer.appendChild(vig);
      layer.appendChild(plaque);
    } else if (ev.kind === 'phase2') {
      const vig = document.createElement('div');
      vig.className = 'boss-edge-vignette';
      const strip = document.createElement('div');
      strip.className = 'boss-phase-strip';
      strip.textContent = ev.subtitle ? `${ev.name} · ${ev.subtitle}` : `${ev.name} · 第二阶段`;
      layer.appendChild(vig);
      layer.appendChild(strip);
    } else {
      const flash = document.createElement('div');
      flash.className = 'boss-kill-flash';
      layer.appendChild(flash);
    }
  }

  public showToast(message: string): void {
    const cleanMsg = message.trim();
    if (!cleanMsg) return;

    // 同文案去重：刷新现有条目的存在时间而非堆叠刷屏
    const existing = Array.from(this.toastContainer.children).find(
      (node) => node.textContent === cleanMsg
    ) as (HTMLElement & { __toastTimer?: number }) | undefined;
    if (existing) {
      if (existing.__toastTimer) window.clearTimeout(existing.__toastTimer);
      existing.classList.remove('is-fading');
      existing.__toastTimer = window.setTimeout(() => {
        existing.classList.add('is-fading');
        window.setTimeout(() => existing.remove(), 220);
      }, 2400);
      return;
    }

    // 同屏最多保留 2 条 Toast，超出立即淘汰最旧一条，避免遮挡战斗画面
    while (this.toastContainer.children.length >= 2) {
      const oldest = this.toastContainer.firstElementChild as (HTMLElement & { __toastTimer?: number }) | null;
      if (!oldest) break;
      if (oldest.__toastTimer) window.clearTimeout(oldest.__toastTimer);
      oldest.remove();
    }

    const el = document.createElement('div') as HTMLDivElement & { __toastTimer?: number };
    el.className = 'toast-item';
    el.textContent = cleanMsg;
    this.toastContainer.appendChild(el);
    el.__toastTimer = window.setTimeout(() => {
      el.classList.add('is-fading');
      window.setTimeout(() => el.remove(), 220);
    }, 2400);
  }

  private formatTime(totalSec: number): string {
    const mins = Math.floor(totalSec / 60)
      .toString()
      .padStart(2, '0');
    const secs = Math.floor(totalSec % 60)
      .toString()
      .padStart(2, '0');
    return `${mins}:${secs}`;
  }

  // === 放大版地牢全图面板（点击小地图 / Tab / M） ===
  private toggleBigMapModal(): void {
    if (this.bigMapOpen) {
      this.closeBigMapModal();
    } else {
      this.openBigMapModal(true);
    }
  }

  private openBigMapModal(fromPlaying: boolean): void {
    const rooms = this.latestHudSnapshot?.minimapRooms ?? [];
    if (rooms.length === 0) return;
    const alreadyOpen = this.bigMapOpen;
    this.bigMapOpen = true;
    if (!alreadyOpen) {
      this.bigMapResumePlaying = fromPlaying && this.latestHudSnapshot?.phase === 'playing';
      if (this.bigMapResumePlaying) {
        this.engine.togglePause();
      }
    }
    this.skillBarEl.style.display = 'none';
    this.modalContainer.style.display = 'flex';
    this.renderBigMapModal();
  }

  private closeBigMapModal(): void {
    const resume = this.bigMapResumePlaying;
    this.bigMapOpen = false;
    this.bigMapResumePlaying = false;
    if (resume) {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
      this.skillBarEl.style.display = 'flex';
      this.engine.togglePause();
    } else {
      this.modalContainer.style.display = 'flex';
      this.renderPauseMenu();
    }
  }

  private renderBigMapModal(): void {
    const rooms = this.latestHudSnapshot?.minimapRooms ?? [];
    const visitedCount = rooms.filter((r) => r.visited).length;
    const stageLabel = this.latestHudSnapshot?.stageName || `第 ${this.latestHudSnapshot?.stageNumber ?? 1} 层`;

    this.modalContainer.innerHTML = '';
    const backdrop = document.createElement('div');
    backdrop.className = 'qol-backdrop-close';
    backdrop.addEventListener('click', () => this.closeBigMapModal());
    this.modalContainer.appendChild(backdrop);

    const panel = document.createElement('div');
    panel.className = 'pixel-panel big-map-panel';
    panel.addEventListener('click', (e) => e.stopPropagation());

    panel.innerHTML = `
      <div class="big-map-head">
        <div class="big-map-title-wrap">
          <div class="panel-title big-map-title"><span>${renderGothicIcon('compass', 18)} ${stageLabel} · 全图勘探</span></div>
          <div style="font-size:11.5px; color:#9e9382; margin-top:2px;">已踏足 ${visitedCount} 间（当前可见 ${rooms.length} 间）· 按 <b>Tab / Esc</b> 或点空白关闭</div>
        </div>
        <button class="icon-btn" id="btn-big-map-close" style="padding:6px 12px; font-size:12px; flex-shrink:0; white-space:nowrap;">✕ 关闭</button>
      </div>
      <div class="big-map-canvas-wrap">
        <canvas id="big-map-canvas" width="520" height="320"></canvas>
      </div>
      <div class="big-map-legend">
        <span><i style="background:#e6c275; border-color:#ddd0b8;"></i>当前</span>
        <span><i style="background:#c9404a;"></i>首领</span>
        <span><i style="background:#e6c275;"></i>宝箱</span>
        <span><i style="background:#df7e38;"></i>余烬坊</span>
        <span><i style="background:#8fd4de;"></i>祭坛</span>
        <span><i style="background:#9e2b33;"></i>渎神</span>
        <span><i style="background:#c86bff;"></i>宝库</span>
        <span><i style="background:#f0b37e;"></i>猫窝</span>
        <span><i style="background:#4a9e7e;"></i>神龛</span>
        <span><i style="background:#b4a5d6;"></i>暗室</span>
        <span><i style="background:#262124; border-color:#b8924e;"></i>上锁</span>
      </div>
    `;
    panel.querySelector('#btn-big-map-close')!.addEventListener('click', () => this.closeBigMapModal());
    this.modalContainer.appendChild(panel);

    const canvas = panel.querySelector('#big-map-canvas') as HTMLCanvasElement;
    this.drawBigMapCanvas(canvas, rooms);
  }

  private drawBigMapCanvas(canvas: HTMLCanvasElement, rooms: MinimapRoomInfo[]): void {
    const ctx = canvas.getContext('2d');
    if (!ctx || rooms.length === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wrapW = Math.min(520, Math.max(290, window.innerWidth - 64));
    const wrapH = Math.min(330, Math.max(230, Math.round(window.innerHeight * 0.46)));
    canvas.style.width = `${wrapW}px`;
    canvas.style.height = `${wrapH}px`;
    canvas.width = Math.round(wrapW * dpr);
    canvas.height = Math.round(wrapH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, wrapW, wrapH);
    renderGothicMinimap(ctx, {
      rooms: this.toMinimapEntries(rooms),
      width: wrapW,
      height: wrapH,
      expanded: true,
      nowSec: performance.now() * 0.001,
      titleText: '星盘勘探图'
    });
  }

  // === 已拥有道具/圣物点击详注浮卡 ===
  private openItemDetailModal(itemId: UpgradeItemId, level: number, returnToPause: boolean, gilded = false): void {
    const cfg = UPGRADE_ITEM_CONFIGS[itemId];
    if (!cfg) return;
    this.activeDetailItemId = itemId;
    this.activeDetailItemLevel = level;
    this.activeDetailItemGilded = gilded;
    this.itemDetailReturnToPause = returnToPause;
    const alreadyOpen = this.itemDetailOpen;
    this.itemDetailOpen = true;
    if (!alreadyOpen) {
      this.itemDetailResumePlaying = !returnToPause && this.latestHudSnapshot?.phase === 'playing';
      if (this.itemDetailResumePlaying) {
        this.engine.togglePause();
      }
    }
    this.skillBarEl.style.display = 'none';
    this.modalContainer.style.display = 'flex';
    this.renderItemDetailModal();
  }

  private closeItemDetailModal(): void {
    const resume = this.itemDetailResumePlaying;
    const toPause = this.itemDetailReturnToPause;
    this.itemDetailOpen = false;
    this.itemDetailResumePlaying = false;
    this.itemDetailReturnToPause = false;
    this.activeDetailItemId = null;

    if (toPause) {
      this.modalContainer.style.display = 'flex';
      this.renderPauseMenu();
    } else if (resume) {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
      this.skillBarEl.style.display = 'flex';
      this.engine.togglePause();
    } else {
      this.modalContainer.innerHTML = '';
      this.modalContainer.style.display = 'none';
    }
  }

  private renderItemDetailModal(): void {
    const itemId = this.activeDetailItemId;
    if (!itemId) return;
    const cfg = UPGRADE_ITEM_CONFIGS[itemId];
    const level = this.activeDetailItemLevel;
    const gilded = this.activeDetailItemGilded;
    const arch = ARCHETYPE_META[cfg.archetype];
    const isTech = Boolean(getTechItemIconUri(itemId));
    const ownedMap = new Map((this.latestHudSnapshot?.upgrades ?? []).map((u) => [u.id, u.level]));

    const synHtml = SYNERGY_CONFIGS.filter((syn) => syn.requires.some((r) => r.id === itemId))
      .map((syn) => {
        const active = syn.requires.every((r) => (ownedMap.get(r.id) ?? 0) >= r.level);
        const missing = syn.requires
          .filter((r) => (ownedMap.get(r.id) ?? 0) < r.level)
          .map((r) => `${UPGRADE_ITEM_CONFIGS[r.id].name} Lv.${r.level}`)
          .join('、');
        return `<div class="item-detail-syn ${active ? 'is-active' : ''}">
          <span style="font-weight:900; color:${active ? '#44f5ad' : '#e6bc6a'};">${active ? '✦ 已共鸣' : '◇ 协同'}「${syn.name}」</span>
          <span style="color:#d8cbb4; font-size:11px;">${active ? syn.desc : `尚缺：${missing}`}</span>
        </div>`;
      })
      .join('');

    this.modalContainer.innerHTML = '';
    const backdrop = document.createElement('div');
    backdrop.className = 'qol-backdrop-close';
    backdrop.addEventListener('click', () => this.closeItemDetailModal());
    this.modalContainer.appendChild(backdrop);

    const panel = document.createElement('div');
    panel.className = `pixel-panel item-detail-panel${gilded ? ' is-gilded' : ''}`;
    panel.style.borderColor = gilded ? '#e6c275' : isTech ? '#5ce1ff' : arch.color;
    panel.addEventListener('click', (e) => e.stopPropagation());

    panel.innerHTML = `
      <div class="item-detail-head">
        <div class="item-detail-icon ${isTech ? 'is-tech-slot' : ''}${gilded ? ' is-gilded' : ''}" id="item-detail-icon-slot"></div>
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <span style="font-size:17px; font-weight:900; color:#f4ecdb;">${cfg.name}</span>
            <span class="upgrade-badge" style="background:${arch.color}; color:#110c1e;">${replaceCommonEmojisWithSvg(arch.icon, 11)} ${arch.name}</span>
            <span class="gothic-tag-bronze" style="${gilded ? 'border-color:#ffd166;color:#ffe066;' : ''}">${gilded ? `${renderGothicIcon('gild', 11)} 镀金唯一 · ×1.35` : level > 0 ? '唯一遗物' : '图鉴未获'}</span>
          </div>
          <div style="font-size:12px; color:#d8cbb4; margin-top:4px; line-height:1.45;">${cfg.summary}</div>
        </div>
        <button class="icon-btn" id="btn-item-detail-close" style="padding:5px 10px; font-size:12px; align-self:flex-start;">✕</button>
      </div>
      <div class="item-detail-body">
        <div class="item-detail-block">
          <div class="item-detail-label">${gilded ? '镀金淬炼效果' : '唯一规则'}</div>
          <div style="font-size:12px; color:#ece5d8; line-height:1.5;">${gilded ? '已接受余烬坊镀金淬炼：核心伤害、频率、范围或护盾强度 ×1.35。' : cfg.perLevelDesc}</div>
        </div>
        ${cfg.pros ? `<div class="item-detail-line is-pro">＋ ${cfg.pros}</div>` : ''}
        ${cfg.cons ? `<div class="item-detail-line is-con">－ ${cfg.cons}</div>` : ''}
        ${synHtml ? `<div class="item-detail-block" style="gap:5px; display:flex; flex-direction:column;">${synHtml}</div>` : ''}
        ${cfg.lore ? `<div class="lore-quote" style="font-size:11.5px; margin-top:2px;">${cfg.lore}</div>` : ''}
      </div>
      <div style="text-align:right; font-size:11px; color:#8b95a5; margin-top:6px;">点空白处或按 <b>Esc</b> 继续</div>
    `;

    const iconSlot = panel.querySelector('#item-detail-icon-slot')!;
    iconSlot.appendChild(this.createItemIconNode(itemId, cfg.icon, 3));
    panel.querySelector('#btn-item-detail-close')!.addEventListener('click', () => this.closeItemDetailModal());
    this.modalContainer.appendChild(panel);
  }

  private renderPauseMenu(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '460px';

    const ownedUpgrades = this.latestHudSnapshot?.upgrades ?? [];
    const ownedHtml =
      ownedUpgrades.length > 0
        ? `<div class="pause-relics-wrap">
            <div class="pause-relics-title">${renderGothicIcon('crown', 13)} 当前持有圣物（${ownedUpgrades.length} 件 · 点击查看详注）</div>
            <div class="pause-relics-strip" id="pause-relics-strip"></div>
          </div>`
        : '';

    panel.innerHTML = `
      <div class="panel-title">游戏已暂停</div>
      <div class="panel-subtitle">进度已自动存档，可随时保存或返回营地</div>
      ${ownedHtml}
      ${KEY_HELP_HTML}
      <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
        <button class="primary-btn" id="btn-resume">继续冒险</button>
        <button class="icon-btn" id="btn-pause-map" style="padding:10px 16px; font-size:14px;">${renderGothicIcon('compass', 14)} 全图</button>
        <button class="icon-btn" id="btn-pause-codex" style="padding:10px 16px; font-size:14px;">${renderGothicIcon('star', 14)} 圣物图鉴</button>
        <button class="icon-btn btn-arcane" id="btn-pause-settings" style="padding:10px 16px; font-size:14px;">设置</button>
        <button class="icon-btn btn-verdant" id="btn-pause-save" style="padding:10px 16px; font-size:14px;">立即存档</button>
        <button class="icon-btn" id="btn-restart" style="padding:10px 16px; font-size:14px;">${renderGothicIcon('ember', 14)} 保存回营地</button>
      </div>
    `;

    const pauseStrip = panel.querySelector('#pause-relics-strip');
    if (pauseStrip) {
      for (const item of ownedUpgrades) {
        const box = document.createElement('button');
        box.type = 'button';
        box.className = 'slot-box is-clickable';
        if (getTechItemIconUri(item.id)) box.classList.add('is-tech-slot');
        if (item.gilded) box.classList.add('is-gilded');
        box.title = `${item.name}${item.gilded ? ' [镀金 ×1.35]' : ''}（唯一遗物，点击查看详情）`;
        box.appendChild(this.createItemIconNode(item.id, item.icon, 2));
        if (item.gilded) {
          const crown = document.createElement('span');
          crown.className = 'slot-gild-star gild-crown-badge';
          crown.innerHTML = renderGothicIcon('gild', 10);
          box.appendChild(crown);
        }
        const lv = document.createElement('span');
        lv.className = 'slot-level';
        lv.textContent = `${item.level}`;
        box.appendChild(lv);
        box.addEventListener('click', () => {
          this.openItemDetailModal(item.id, item.level, true, Boolean(item.gilded));
        });
        pauseStrip.appendChild(box);
      }
    }

    panel.querySelector('#btn-resume')!.addEventListener('click', () => this.engine.togglePause());
    panel.querySelector('#btn-pause-map')!.addEventListener('click', () => {
      this.openBigMapModal(false);
    });
    panel.querySelector('#btn-pause-codex')!.addEventListener('click', () => {
      this.archiveReturnToPause = true;
      this.archiveTab = 'codex';
      this.renderArchiveModal();
    });
    panel.querySelector('#btn-pause-settings')!.addEventListener('click', () => {
      this.openSettingsModal('display', false, true);
    });
    panel.querySelector('#btn-pause-save')!.addEventListener('click', () => {
      if (this.engine.saveCurrentRun()) {
        this.showToast('💾 战局进度已保存！');
      }
    });
    panel.querySelector('#btn-restart')!.addEventListener('click', () => {
      this.engine.returnToMenu();
    });
    this.modalContainer.appendChild(panel);
  }

  // === 设置中心（画面缩放 / 摇杆与技能自定义 / 音频与存档迁移 / 关于与致谢）===
  public openSettingsModal(
    initialTab: 'display' | 'controls' | 'audio' | 'about' = 'display',
    fromLobby = false,
    fromPause = false
  ): void {
    this.settingsTab = initialTab;
    this.settingsFromLobby = fromLobby;
    if (!this.settingsOpen) {
      this.settingsResumePlaying = !fromLobby && !fromPause && this.hudContainer.style.display !== 'none';
    }
    this.settingsOpen = true;

    if (fromLobby) {
      this.engine.setLobbyModalOpen(true);
    } else if (this.settingsResumePlaying) {
      this.engine.togglePause();
    }

    this.engine.setSettingsPreview(initialTab === 'display' || initialTab === 'controls');
    this.skillBarEl.style.display = initialTab === 'controls' ? 'flex' : 'none';
    this.modalContainer.style.display = 'flex';
    this.renderSettingsModal();
  }

  private closeSettingsModal(): void {
    const fromLobby = this.settingsFromLobby;
    const resumePlaying = this.settingsResumePlaying;
    this.settingsOpen = false;
    this.settingsResumePlaying = false;
    this.confirmResetRelicsPending = false;
    this.engine.setSettingsPreview(false);
    this.modalContainer.classList.remove('is-preview');

    if (fromLobby) {
      this.engine.setLobbyModalOpen(false);
      this.modalContainer.style.display = 'none';
      this.skillBarEl.style.display = 'none';
    } else if (resumePlaying) {
      this.modalContainer.style.display = 'none';
      this.engine.togglePause();
    } else {
      this.modalContainer.style.display = 'flex';
      this.renderPauseMenu();
    }
  }

  private renderSettingsModal(): void {
    const s = this.engine.getSettings();
    const isPreview = this.settingsTab === 'display' || this.settingsTab === 'controls';
    this.modalContainer.classList.toggle('is-preview', isPreview);
    this.engine.setSettingsPreview(isPreview);
    this.skillBarEl.style.display = this.settingsTab === 'controls' ? 'flex' : 'none';

    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel settings-panel';

    const tabBtn = (id: 'display' | 'controls' | 'audio' | 'about', label: string) =>
      `<button class="archive-tab ${this.settingsTab === id ? 'active' : ''}" data-stab="${id}">${label}</button>`;

    const seg = (name: string, options: Array<{ value: string; label: string }>, current: string) =>
      `<div class="seg-group">${options
        .map(
          (o) =>
            `<button class="seg-btn ${current === o.value ? 'active' : ''}" data-seg="${name}" data-val="${o.value}">${o.label}</button>`
        )
        .join('')}</div>`;

    let bodyHtml = '';
    if (this.settingsTab === 'display') {
      bodyHtml = `
        <div class="settings-grid">
          <div class="setting-row setting-span2">
            <div class="setting-label">画面缩放 <b id="val-zoom">${Math.round(s.zoomMultiplier * 100)}%</b></div>
            <div class="setting-control">
              <input class="setting-slider" id="set-zoom" type="range" min="50" max="135" step="5" value="${Math.round(s.zoomMultiplier * 100)}" />
              <div class="seg-group">
                <button class="seg-btn" data-zoom="75">全景</button>
                <button class="seg-btn" data-zoom="100">标准</button>
                <button class="seg-btn" data-zoom="120">放大</button>
              </div>
            </div>
          </div>
          <div class="setting-row setting-span2">
            <div class="setting-label">光影画质 <span style="opacity:.68;font-weight:400;">（自动：PC 高画质 / 手机均衡）</span></div>
            ${seg(
              'graphicsQuality',
              [
                { value: 'auto', label: '自动' },
                { value: 'high', label: '高 (WebGL)' },
                { value: 'balanced', label: '均衡' },
                { value: 'low', label: '流畅 (2D)' }
              ],
              s.graphicsQuality ?? 'auto'
            )}
          </div>
          <div class="setting-row">
            <div class="setting-label">屏幕震动</div>
            ${seg('screenShake', [{ value: '0', label: '关' }, { value: '0.5', label: '弱' }, { value: '1', label: '标准' }], String(s.screenShake))}
          </div>
          <div class="setting-row">
            <div class="setting-label">减少强闪光</div>
            ${seg('reduceFlash', [{ value: 'false', label: '关闭' }, { value: 'true', label: '开启' }], String(Boolean(s.reduceFlash)))}
          </div>
          <div class="setting-row">
            <div class="setting-label">伤害数字飘字</div>
            ${seg('showDamageNumbers', [{ value: 'true', label: '开启' }, { value: 'false', label: '隐藏' }], String(s.showDamageNumbers))}
          </div>
          <div class="setting-row">
            <div class="setting-label">战斗中道具栏</div>
            ${seg('slotsMode', [{ value: 'auto', label: '横屏折叠' }, { value: 'expanded', label: '始终展开' }, { value: 'hidden', label: '隐藏' }], s.slotsMode)}
          </div>
          <div class="setting-row">
            <div class="setting-label">界面透明度 <b id="val-hud-op">${Math.round(s.hudOpacity * 100)}%</b></div>
            <input class="setting-slider" id="set-hud-op" type="range" min="50" max="100" step="5" value="${Math.round(s.hudOpacity * 100)}" />
          </div>
        </div>
      `;
    } else if (this.settingsTab === 'controls') {
      bodyHtml = `
        <div class="settings-grid">
          <div class="setting-row">
            <div class="setting-label">虚拟摇杆显示</div>
            ${seg('stickMode', [{ value: 'auto', label: '自动' }, { value: 'always', label: '常显' }, { value: 'hidden', label: '隐藏' }], s.stickMode)}
          </div>
          <div class="setting-row">
            <div class="setting-label">摇杆操控方式</div>
            ${seg('stickBehavior', [{ value: 'follow', label: '跟随落点' }, { value: 'fixed', label: '固定位置' }], s.stickBehavior)}
          </div>
          <div class="setting-row">
            <div class="setting-label">左右手互换</div>
            ${seg('swapSticks', [{ value: 'false', label: '左移右射' }, { value: 'true', label: '左射右移' }], String(s.swapSticks))}
          </div>
          <div class="setting-row">
            <div class="setting-label">触控震动反馈</div>
            ${seg('haptics', [{ value: 'true', label: '开启' }, { value: 'false', label: '关闭' }], String(s.haptics))}
          </div>
          <div class="setting-row">
            <div class="setting-label">摇杆左右边距 <b id="val-sx">${s.stickMarginX}px</b></div>
            <input class="setting-slider" id="set-sx" type="range" min="38" max="160" step="2" value="${s.stickMarginX}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">摇杆距底高度 <b id="val-sy">${s.stickMarginY}px</b></div>
            <input class="setting-slider" id="set-sy" type="range" min="38" max="170" step="2" value="${s.stickMarginY}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">摇杆大小 <b id="val-ss">${Math.round(s.stickScale * 100)}%</b></div>
            <input class="setting-slider" id="set-ss" type="range" min="75" max="135" step="5" value="${Math.round(s.stickScale * 100)}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">摇杆透明度 <b id="val-so">${Math.round(s.stickOpacity * 100)}%</b></div>
            <input class="setting-slider" id="set-so" type="range" min="20" max="95" step="5" value="${Math.round(s.stickOpacity * 100)}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">技能左移 <b id="val-kx">${s.skillOffsetX}px</b></div>
            <input class="setting-slider" id="set-kx" type="range" min="0" max="280" step="4" value="${s.skillOffsetX}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">技能上移 <b id="val-ky">${s.skillOffsetY}px</b></div>
            <input class="setting-slider" id="set-ky" type="range" min="0" max="200" step="4" value="${s.skillOffsetY}" />
          </div>
          <div class="setting-row setting-span2">
            <div class="setting-label">技能按钮大小 <b id="val-ks">${Math.round(s.skillScale * 100)}%</b></div>
            <input class="setting-slider" id="set-ks" type="range" min="80" max="125" step="5" value="${Math.round(s.skillScale * 100)}" />
          </div>
        </div>
      `;
    } else if (this.settingsTab === 'audio') {
      bodyHtml = `
        <div class="settings-grid">
          <div class="setting-row">
            <div class="setting-label">总开关</div>
            ${seg('muted', [{ value: 'false', label: '开启' }, { value: 'true', label: '静音' }], String(s.muted))}
          </div>
          <div class="setting-row">
            <div class="setting-label">背景配乐（BGM）</div>
            ${seg('musicMuted', [{ value: 'false', label: '开启' }, { value: 'true', label: '关闭' }], String(Boolean(s.musicMuted)))}
          </div>
          <div class="setting-row">
            <div class="setting-label">总音量 <b id="val-vol">${Math.round(s.volume * 100)}%</b></div>
            <input class="setting-slider" id="set-vol" type="range" min="0" max="100" step="5" value="${Math.round(s.volume * 100)}" />
          </div>
          <div class="setting-row">
            <div class="setting-label">背景音乐（BGM） <b id="val-bgm-vol">${Math.round((s.musicVolume ?? 0.78) * 100)}%</b></div>
            <input class="setting-slider" id="set-bgm-vol" type="range" min="0" max="100" step="2" value="${Math.round((s.musicVolume ?? 0.78) * 100)}" />
          </div>
          <div class="setting-row setting-span2">
            <div class="setting-label">战斗音效（SFX） <b id="val-sfx-vol">${Math.round((s.sfxVolume ?? 1.0) * 100)}%</b></div>
            <input class="setting-slider" id="set-sfx-vol" type="range" min="0" max="100" step="5" value="${Math.round((s.sfxVolume ?? 1.0) * 100)}" />
            <div style="font-size:11px; color:#a69986; margin-top:4px; line-height:1.4;">原声配乐已内置并随营地预加载；切换幕章与首领战自动无缝衔接。</div>
          </div>
          <div class="setting-row setting-span2">
            <div class="setting-label">存档导出 / 导入（换设备或跨网址迁移进度）</div>
            <textarea id="settings-io-text" class="settings-io-box" placeholder="点「导出存档」生成备份文本，或粘贴备份文本后点「导入存档」"></textarea>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button class="icon-btn btn-gold" id="btn-export-save">📤 导出存档</button>
              <button class="icon-btn btn-verdant" id="btn-import-save">📥 导入存档</button>
              <button class="icon-btn" id="btn-reset-ftue" style="border-color:#7c90a8; color:#d7e5f5;">
                ↺ 重置新手引导
              </button>
              <button class="icon-btn" id="btn-reset-relic-unlocks" style="border-color:#9e6b3b; color:#ffd19c;">
                ${this.confirmResetRelicsPending ? '⚠ 确认仅重置遗物解锁' : '↺ 重置遗物解锁（留魂晶）'}
              </button>
            </div>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="about-grid">
          <div class="about-card">
            <div class="about-card-title">《暗夜星烬 · Ember Survivors》 v4.8</div>
            <div class="about-card-text">
              <div>开发与设计：暗夜星烬项目组</div>
              <div>纯单机免费作品 · 无内购 · 无广告追踪 · 适龄参考：12+</div>
            </div>
          </div>
          <div class="about-card about-advisory">
            <div class="about-card-title">健康游戏忠告</div>
            <div class="about-card-text about-advisory-lines">
              <div>抵制不良游戏，拒绝盗版游戏。</div>
              <div>注意自我保护，谨防受骗上当。</div>
              <div>适度游戏益脑，沉迷游戏伤身。</div>
              <div>合理安排时间，享受健康生活。</div>
            </div>
          </div>
          <div class="about-card">
            <div class="about-card-title">隐私与数据说明</div>
            <div class="about-card-text">
              <div>• 游戏存档、遗物图鉴与设置仅保存在设备本地（浏览器 <code>localStorage</code>），不会上传至任何服务器。</div>
              <div>• 不请求相机、麦克风、相册、定位或通讯录权限，无账号体系与第三方统计 SDK。</div>
              <div>• 部分静态像素纹理与 6 首背景音乐采用 AI 辅助工具离线预生成，并经人工筛选调优；游戏运行时零生成式 AI 接口调用。</div>
            </div>
          </div>
          <div class="about-card">
            <div class="about-card-title">开源与第三方组件致谢</div>
            <div class="about-card-text">
              <div>• PixiJS (v8.24.0) — MIT License</div>
              <div>• plinkfx 物理合成音效引擎与预设 — MIT / CC0 1.0 (maximilianfeix/plinkfx)</div>
              <div>• Noto Serif SC 衬线中文字体子集 (© 2017–2023 Adobe) — SIL OFL 1.1</div>
            </div>
          </div>
        </div>
      `;
    }

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="settings-head">
        <div class="panel-title" style="text-align:left; font-size:17px;"><span>⚙ 游戏设置</span></div>
        <div style="display:flex; gap:6px;">
          <button class="icon-btn" id="btn-settings-reset" title="恢复全部默认设置">↺ 默认</button>
          <button class="primary-btn" id="btn-settings-close" style="padding:5px 14px; font-size:13px;">✓ 完成</button>
        </div>
      </div>
      <div class="archive-tabs settings-tabs">
        ${tabBtn('display', '画面')}
        ${tabBtn('controls', '摇杆与技能')}
        ${tabBtn('audio', '音频与存档')}
        ${tabBtn('about', '关于与致谢')}
      </div>
      <div class="settings-body">${bodyHtml}</div>
      <div style="text-align:center; font-size:10px; color:#a69986; padding-top:4px; letter-spacing:0.6px;">暗夜星烬 · Ember Survivors · v4.8 (20270102)</div>
    `,
      14
    );

    panel.querySelector('#btn-settings-close')!.addEventListener('click', () => this.closeSettingsModal());
    panel.querySelector('#btn-settings-reset')!.addEventListener('click', () => {
      const next = this.engine.resetSettings();
      this.applyVisualSettings(next);
      this.showToast('↺ 已恢复默认设置');
      this.renderSettingsModal();
    });

    panel.querySelectorAll('[data-stab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settingsTab = (btn as HTMLElement).dataset.stab as 'display' | 'controls' | 'audio' | 'about';
        this.confirmResetRelicsPending = false;
        this.renderSettingsModal();
      });
    });

    const patchAndApply = (patch: Partial<GameSettings>) => {
      const next = this.engine.updateSettings(patch);
      this.applyVisualSettings(next);
    };

    const bindRange = (id: string, valId: string, fmt: (n: number) => string, onVal: (n: number) => void) => {
      const el = panel.querySelector(`#${id}`) as HTMLInputElement | null;
      const valEl = panel.querySelector(`#${valId}`);
      el?.addEventListener('input', () => {
        const n = Number(el.value);
        if (valEl) valEl.textContent = fmt(n);
        onVal(n);
      });
    };

    bindRange('set-zoom', 'val-zoom', (n) => `${n}%`, (n) => patchAndApply({ zoomMultiplier: n / 100 }));
    bindRange('set-hud-op', 'val-hud-op', (n) => `${n}%`, (n) => patchAndApply({ hudOpacity: n / 100 }));
    bindRange('set-sx', 'val-sx', (n) => `${n}px`, (n) => patchAndApply({ stickMarginX: n }));
    bindRange('set-sy', 'val-sy', (n) => `${n}px`, (n) => patchAndApply({ stickMarginY: n }));
    bindRange('set-ss', 'val-ss', (n) => `${n}%`, (n) => patchAndApply({ stickScale: n / 100 }));
    bindRange('set-so', 'val-so', (n) => `${n}%`, (n) => patchAndApply({ stickOpacity: n / 100 }));
    bindRange('set-kx', 'val-kx', (n) => `${n}px`, (n) => patchAndApply({ skillOffsetX: n }));
    bindRange('set-ky', 'val-ky', (n) => `${n}px`, (n) => patchAndApply({ skillOffsetY: n }));
    bindRange('set-ks', 'val-ks', (n) => `${n}%`, (n) => patchAndApply({ skillScale: n / 100 }));
    bindRange('set-vol', 'val-vol', (n) => `${n}%`, (n) => {
      patchAndApply({ volume: n / 100 });
      this.engine.sound.playHit();
    });
    bindRange('set-bgm-vol', 'val-bgm-vol', (n) => `${n}%`, (n) => {
      patchAndApply({ musicVolume: n / 100 });
    });
    bindRange('set-sfx-vol', 'val-sfx-vol', (n) => `${n}%`, (n) => {
      patchAndApply({ sfxVolume: n / 100 });
      this.engine.sound.playHit();
    });

    panel.querySelectorAll('[data-zoom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const z = Number((btn as HTMLElement).dataset.zoom);
        patchAndApply({ zoomMultiplier: z / 100 });
        this.renderSettingsModal();
      });
    });

    panel.querySelectorAll('[data-seg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn as HTMLElement;
        const name = el.dataset.seg!;
        const val = el.dataset.val!;
        if (name === 'screenShake') patchAndApply({ screenShake: Number(val) });
        else if (name === 'graphicsQuality') patchAndApply({ graphicsQuality: val as GameSettings['graphicsQuality'] });
        else if (name === 'reduceFlash') patchAndApply({ reduceFlash: val === 'true' });
        else if (name === 'showDamageNumbers') patchAndApply({ showDamageNumbers: val === 'true' });
        else if (name === 'slotsMode') patchAndApply({ slotsMode: val as GameSettings['slotsMode'] });
        else if (name === 'stickMode') patchAndApply({ stickMode: val as GameSettings['stickMode'] });
        else if (name === 'stickBehavior') patchAndApply({ stickBehavior: val as GameSettings['stickBehavior'] });
        else if (name === 'swapSticks') patchAndApply({ swapSticks: val === 'true' });
        else if (name === 'haptics') patchAndApply({ haptics: val === 'true' });
        else if (name === 'muted') patchAndApply({ muted: val === 'true' });
        else if (name === 'musicMuted') patchAndApply({ musicMuted: val === 'true' });
        this.renderSettingsModal();
      });
    });

    panel.querySelector('#btn-export-save')?.addEventListener('click', () => {
      const box = panel.querySelector('#settings-io-text') as HTMLTextAreaElement;
      const text = exportSaveBundle();
      box.value = text;
      box.select();
      navigator.clipboard?.writeText(text).then(
        () => this.showToast('📤 已导出并复制到剪贴板！'),
        () => this.showToast('📤 已生成存档文本，请长按全选复制')
      );
    });

    panel.querySelector('#btn-import-save')?.addEventListener('click', () => {
      const box = panel.querySelector('#settings-io-text') as HTMLTextAreaElement;
      const res = importSaveBundle(box.value);
      this.showToast(res.message);
      if (res.ok) {
        this.engine.reloadSettingsAndMeta();
        this.applyVisualSettings(this.engine.getSettings());
        this.renderSettingsModal();
      }
    });

    panel.querySelector('#btn-reset-ftue')?.addEventListener('click', () => {
      this.engine.resetFtueFlags();
      this.showToast('↺ 已重置新手引导（下一次剧情模式即重新分步提示）');
    });

    panel.querySelector('#btn-reset-relic-unlocks')?.addEventListener('click', () => {
      if (!this.confirmResetRelicsPending) {
        this.confirmResetRelicsPending = true;
        this.renderSettingsModal();
      } else {
        this.confirmResetRelicsPending = false;
        this.engine.resetRelicUnlocksOnly();
        this.showToast('↺ 已重置 Tier 1~3 遗物解锁（魂晶与星蚀进度完整保留）');
        this.renderSettingsModal();
      }
    });

    this.modalContainer.appendChild(panel);
  }

  /** R3 第一幕终（击败第 3 层卡尔萨斯后）幕间结算弹窗 */
  /** R11 渲染本局构筑标签微徽章行（适配竖屏与横屏自动换行） */
  private renderBuildTagsHtml(hud?: HudSnapshot): string {
    const tags = hud?.buildTags;
    if (!tags || tags.length === 0) return '';
    return `<div class="build-tags-row">${tags
      .map(
        (t) =>
          `<span class="build-tag-pill" style="color:${t.color}; border-color:${t.color}66;">${t.label}</span>`
      )
      .join('')}</div>`;
  }

  /** R11/V1.3 幕间「坚守升阶（I→II→III阶） / 温和代价重立誓约」区块 HTML */
  private renderActVowBarHtml(hud?: HudSnapshot): string {
    const vow = hud?.activeVow;
    const curVowId: VowId = vow?.id ?? 'none';
    const curTier = vow?.tier ?? 1;
    const tierRoman = curTier === 3 ? 'III' : curTier === 2 ? 'II' : 'I';
    const nextTier = Math.min(3, curTier + 1) as 1 | 2 | 3;
    const nextRoman = nextTier === 3 ? 'III' : 'II';
    const curCfg = VOW_CONFIGS[curVowId];
    const canReforge = Boolean(hud?.canReforgeVow);
    return `
      <div class="act-vow-bar" id="act-vow-bar">
        <div class="act-vow-bar-top">
          <span>当前誓约：<strong style="color:${curCfg.color};">${curCfg.icon} ${curCfg.name} ${tierRoman}阶</strong></span>
          ${
            canReforge
              ? `<button class="icon-btn" id="btn-act-reforge-vow" style="padding:4px 10px; font-size:11.5px; border-color:#f4c67a; color:#ffe066; font-weight:800;">⚖ 坚守升阶 / 重立誓约</button>`
              : `<span style="font-size:11px; font-weight:800; color:#44f5ad;">✓ 本幕已定誓</span>`
          }
        </div>
        <div class="act-vow-hint">坚守原誓将晋升至 ${nextRoman} 阶解锁新法则；改立其他誓约则从 I 阶起步（HP-10% / 归位+8%）</div>
        <div class="act-vow-reforge-grid" id="act-vow-reforge-grid" style="display:none;">
          ${VOW_IDS.map((vid) => {
            const cfg = VOW_CONFIGS[vid];
            const isCur = vid === curVowId;
            const badgeHtml = isCur
              ? `<span class="act-vow-reforge-badge" style="color:#44f5ad; border:1px solid #44f5ad66; background:rgba(6,214,160,0.12);">坚守 · 升至 ${nextRoman} 阶</span>`
              : `<span class="act-vow-reforge-badge" style="color:#ffb3be; border:1px solid #ef476f66; background:rgba(239,71,111,0.12);">改立 I 阶 · HP-10% / 归位+8%</span>`;
            const detailDesc = isCur
              ? nextTier === 2
                ? `升阶新法则：${cfg.tier2Desc ?? cfg.shortDesc}`
                : `升阶新法则：${cfg.tier3Desc ?? cfg.shortDesc}`
              : cfg.tier1Desc ?? cfg.shortDesc;
            return `
              <button type="button" class="act-vow-reforge-card ${isCur ? 'is-current' : ''}" data-vow-id="${vid}" style="border-color:${cfg.color}77;">
                <div class="act-vow-reforge-head">
                  <span style="color:${cfg.color};">${cfg.icon} ${cfg.name}</span>
                  ${badgeHtml}
                </div>
                <div class="act-vow-reforge-desc">${detailDesc}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  private bindActVowReforge(panel: HTMLElement, onRefreshed: (nextHud?: HudSnapshot) => void): void {
    const toggleBtn = panel.querySelector<HTMLButtonElement>('#btn-act-reforge-vow');
    const grid = panel.querySelector<HTMLElement>('#act-vow-reforge-grid');
    if (!toggleBtn || !grid) return;
    toggleBtn.addEventListener('click', () => {
      grid.style.display = grid.style.display === 'none' ? 'grid' : 'none';
    });
    grid.querySelectorAll<HTMLButtonElement>('.act-vow-reforge-card').forEach((card) => {
      card.addEventListener('click', () => {
        const vid = card.dataset.vowId as VowId | undefined;
        if (!vid || !(vid in VOW_CONFIGS)) return;
        this.engine.reforgeVowAtActClear(vid);
        onRefreshed(this.latestHudSnapshot);
      });
    });
  }

  private renderAct1ClearMenu(hud?: HudSnapshot): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '560px';

    const activeHud = hud ?? this.latestHudSnapshot;
    const alignmentPct = activeHud?.alignment?.pct ?? 0;
    const alignmentName = activeHud?.alignment?.name ?? '星沉静夜';
    const alignmentColor = activeHud?.alignment?.color ?? '#9fd4ff';

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title" style="color:#e6c67c;"><span>🕯️ ${ACT1_FINALE_INFO.title}</span></div>
      <div class="panel-subtitle" style="color:#d6cfc2;">${ACT1_FINALE_INFO.subtitle}</div>
      <div class="gothic-parchment-quote" style="border-color:#9e78b8; display:flex; flex-direction:column; gap:6px;">
        <div style="font-size:12px; font-weight:800; color:#d8a6ff; text-align:center;">—— 盲眼大主教 · 卡尔萨斯绝笔 ——</div>
        <div class="lore-quote" style="text-align:center; font-size:12.5px; line-height:1.65;">${ACT1_FINALE_INFO.quote}</div>
      </div>
      ${this.renderBuildTagsHtml(activeHud)}
      ${this.renderActVowBarHtml(activeHud)}
      <div class="summary-grid">
        <div class="summary-item"><span>击杀魔物</span><span class="summary-value">${activeHud?.kills ?? 0}</span></div>
        <div class="summary-item"><span>探索耗时</span><span class="summary-value">${this.formatTime(activeHud?.elapsedSeconds ?? 0)}</span></div>
        <div class="summary-item"><span>当前等级</span><span class="summary-value">LV.${activeHud?.level ?? 1}</span></div>
        <div class="summary-item"><span>群星降临度</span><span class="summary-value" style="color:${alignmentColor};">${alignmentPct}% · ${alignmentName}</span></div>
      </div>
      <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:4px;">
        <button class="primary-btn btn-rift-purple" id="btn-act1-rift">🌌 深入第 4 层 · 群星裂隙</button>
        <button class="icon-btn" id="btn-act1-lobby" style="padding:12px 18px; font-size:14px; border-color:#e6c67c; color:#f4d58d; font-weight:800;">🔥 带回余烬 · 返回营地</button>
      </div>
    `,
      16
    );

    this.bindActVowReforge(panel, (nextHud) => this.renderAct1ClearMenu(nextHud));
    panel.querySelector('#btn-act1-rift')!.addEventListener('click', () => {
      this.engine.continueIntoRift();
    });
    panel.querySelector('#btn-act1-lobby')!.addEventListener('click', () => {
      this.engine.settleAct1AndReturnLobby();
    });
    this.modalContainer.appendChild(panel);
  }

  /** R7 第二幕终（击败第 6 层玛拉后）幕间结算弹窗 */
  private renderAct2ClearMenu(hud?: HudSnapshot): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '560px';

    const activeHud = hud ?? this.latestHudSnapshot;
    const alignmentPct = activeHud?.alignment?.pct ?? 0;
    const alignmentName = activeHud?.alignment?.name ?? '星沉静夜';
    const alignmentColor = activeHud?.alignment?.color ?? '#9fd4ff';

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      <div class="panel-title" style="color:#f6c46d;"><span>🦋 ${ACT2_FINALE_INFO.title}</span></div>
      <div class="panel-subtitle" style="color:#d6cfc2;">${ACT2_FINALE_INFO.subtitle}</div>
      <div class="gothic-parchment-quote" style="border-color:#c9a15a; display:flex; flex-direction:column; gap:6px;">
        <div style="font-size:12px; font-weight:800; color:#f6c46d; text-align:center;">—— 茧壳织梦者 · 玛拉余音 ——</div>
        <div class="lore-quote" style="text-align:center; font-size:12.5px; line-height:1.65;">${ACT2_FINALE_INFO.quote}</div>
      </div>
      ${this.renderBuildTagsHtml(activeHud)}
      ${this.renderActVowBarHtml(activeHud)}
      <div class="summary-grid">
        <div class="summary-item"><span>击杀魔物</span><span class="summary-value">${activeHud?.kills ?? 0}</span></div>
        <div class="summary-item"><span>探索耗时</span><span class="summary-value">${this.formatTime(activeHud?.elapsedSeconds ?? 0)}</span></div>
        <div class="summary-item"><span>当前等级</span><span class="summary-value">LV.${activeHud?.level ?? 1}</span></div>
        <div class="summary-item"><span>群星降临度</span><span class="summary-value" style="color:${alignmentColor};">${alignmentPct}% · ${alignmentName}</span></div>
      </div>
      <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:4px;">
        <button class="primary-btn btn-obs-brass" id="btn-act2-act3">🔭 深入第三幕 · 逆星观测穹顶</button>
        <button class="icon-btn" id="btn-act2-lobby" style="padding:12px 18px; font-size:14px; border-color:#e6c67c; color:#f4d58d; font-weight:800;">🔥 结算返回营地</button>
      </div>
    `,
      16
    );

    this.bindActVowReforge(panel, (nextHud) => this.renderAct2ClearMenu(nextHud));
    panel.querySelector('#btn-act2-act3')!.addEventListener('click', () => {
      this.engine.continueIntoAct3();
    });
    panel.querySelector('#btn-act2-lobby')!.addEventListener('click', () => {
      this.engine.settleAct2AndReturnLobby();
    });
    this.modalContainer.appendChild(panel);
  }

  /** V1.6 第 9 层击破母神后（或死斗第 9 战后）的裂穹抉择弹窗 */
  private renderS9StormChoiceMenu(hud?: HudSnapshot): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel storm-choice-panel';

    const activeHud = hud ?? this.latestHudSnapshot;
    const isBossRush = Boolean(activeHud?.isBossRush ?? this.engine.getIsBossRush());

    panel.innerHTML = replaceCommonEmojisWithSvg(
      isBossRush
        ? `
        <div class="panel-title" style="color:#9ff5ff;"><span>⚡ 死斗九战已破 · 裂穹双神终局</span></div>
        <div class="panel-subtitle" style="color:#d8e6f0;">母神既陨，云隙中的苍白雷戟再次对你低鸣——是否继续踏入第 10 战？</div>
        <div class="storm-choice-grid">
          <div class="storm-choice-card is-dawn">
            <div class="storm-choice-head">🛡 9 战圆满收官</div>
            <div class="storm-choice-desc">就此稳稳收剑结算，立即领取死斗第 9 战与全通奖励。</div>
            <div class="storm-choice-perks">• 单局满额 <b>135 魂晶</b><br>• 计入死斗 9 战通关纪录<br>• 绝不污染主线进度</div>
            <button class="primary-btn storm-choice-btn-dawn" id="btn-s9-choice-stop">9 战圆满收官</button>
          </div>
          <div class="storm-choice-card is-valgoth">
            <span class="gothic-wax-seal" aria-hidden="true"></span>
            <div class="storm-choice-head">⚡ 开启隐藏第 10 战 · 双神终局</div>
            <div class="storm-choice-desc">迎战「裂穹盲主 · 瓦尔戈斯」，检验避雷柱导雷反制与终局构筑！</div>
            <div class="storm-choice-perks">• 先行落盘保底 9 战奖励<br>• 回复 <b>45% 生命 + 20 心智</b> + 1 次终局三选一<br>• 击败额外 <b>+35 魂晶</b>（满额 170）与【弑雷者】</div>
            <button class="primary-btn storm-choice-btn-valgoth" id="btn-s9-choice-enter">踏入第 10 战 · 正面弑雷</button>
          </div>
        </div>
      `
        : `
        <div class="panel-title" style="color:#fff0a8;"><span>⚡ 苍穹裂开 · 裂穹盲主之门</span></div>
        <div class="panel-subtitle" style="color:#d8e6f0;">沉眠母神已坠落无波之海，而云端上那道引雷之门正为你敞开……</div>
        <div class="storm-choice-grid">
          <div class="storm-choice-card is-dawn">
            <div class="storm-choice-head">🌅 止步苍白黎明（第 5 结局）</div>
            <div class="storm-choice-desc">以此刻之身安全落幕，记录【裂穹弑神录 · 苍白黎明】，稳收本局魂晶与星蚀阶数。</div>
            <div class="storm-choice-perks">• 立即结算第 5 结局 <b>storm_deicide</b><br>• 安全写入主线通关 / 星蚀 / 魂晶<br>• 可随后直接开启无尽模式</div>
            <button class="primary-btn storm-choice-btn-dawn" id="btn-s9-choice-stop">止步苍白黎明</button>
          </div>
          <div class="storm-choice-card is-valgoth">
            <span class="gothic-wax-seal" aria-hidden="true"></span>
            <div class="storm-choice-head">⚡ 踏入雷狱穹顶 · 正面弑雷</div>
            <div class="storm-choice-desc">进入隐藏第 10 层单间终局竞技场，以古铜避雷柱倒灌神雷，亲手终结双神长夜！</div>
            <div class="storm-choice-perks">• 进场强制 <b>满血 + 满心智</b> + 终局三选一（含重随）<br>• 战败仍保留前 9 层所有已获奖励<br>• 胜利解锁第 6 真结局 <b>true_dawn</b> 与永久徽章【弑雷者】</div>
            <button class="primary-btn storm-choice-btn-valgoth" id="btn-s9-choice-enter">踏入第 10 层 · 正面弑雷</button>
          </div>
        </div>
      `,
      16
    );

    panel.querySelector('#btn-s9-choice-stop')!.addEventListener('click', () => {
      if (isBossRush) this.engine.chooseBossRushExtend10(false);
      else this.engine.chooseS9StormOption(false);
    });
    panel.querySelector('#btn-s9-choice-enter')!.addEventListener('click', () => {
      if (isBossRush) this.engine.chooseBossRushExtend10(true);
      else this.engine.chooseS9StormOption(true);
    });
    this.modalContainer.appendChild(panel);
  }

  private renderEndMenu(isVictory: boolean, hud?: HudSnapshot): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '560px';

    const activeHud = hud ?? this.latestHudSnapshot;
    const isBossRush = Boolean(activeHud?.isBossRush ?? this.engine.getIsBossRush());
    const brWave = activeHud?.bossRushWave ?? 1;
    const brTotal = activeHud?.bossRushTotal ?? 9;
    const brBest =
      brTotal >= 10
        ? activeHud?.bossRushBest10Sec ?? this.engine.getMetaSave().bestBossRush10Sec ?? 0
        : activeHud?.bossRushBestSec ?? this.engine.getMetaSave().bestBossRushSec ?? 0;
    const meta = this.engine.getMetaSave();
    const isValgothSlayer = (meta.unlocks ?? []).includes('valgoth_slayer') || Boolean(activeHud?.valgothDefeated);
    const trinityEndObj =
      isVictory && !isBossRush && activeHud?.trinityEnding
        ? TRINITY_ENDINGS.find((t) => t.id === activeHud.trinityEnding) ?? null
        : null;
    const ending = trinityEndObj ?? (isVictory && !isBossRush ? getEndingEpitaph(activeHud) : null);
    const unlockedSet = new Set(meta.endingsUnlocked ?? activeHud?.endingsUnlocked ?? []);
    const runSeed = activeHud?.runSeed || this.engine.getRunSeed();
    const dailyTag = (activeHud?.isDailyRun ?? this.engine.getIsDailyRun()) ? ' · 今日挑战' : '';
    const nextEndlessStage = (activeHud?.stageNumber ?? 9) + 1;

    const endingsLedgerHtml =
      isVictory && !isBossRush
        ? `<div class="gothic-inset-slate" style="padding:8px 10px; display:flex; flex-direction:column; gap:4px; font-size:11px;">
           <div style="font-weight:800; color:#e6c67c;">🌟 终幕结局收集进度 (${unlockedSet.size}/${ENDING_LEDGER.length})</div>
           ${ENDING_LEDGER.map((ed) => {
             const got = unlockedSet.has(ed.id);
             const isCur = ending?.id === ed.id;
             return `<div style="display:flex; justify-content:space-between; gap:6px; color:${got ? ed.color : '#8b95a5'};">
               <span>${isCur ? '▶ ' : ''}${ed.title}</span>
               <span>${got ? '✓ 已解锁' : '未解锁'}</span>
             </div>`;
           }).join('')}
         </div>`
        : '';

    const isTrueDawnEnd = isVictory && !isBossRush && ending?.id === 'true_dawn';
    const endTitle = isBossRush
      ? isVictory
        ? `⚔ 星烬死斗场 · ${brTotal} 连斩全通`
        : `💀 星烬死斗场 · 止步第 ${brWave}/${brTotal} 战`
      : trinityEndObj
      ? trinityEndObj.title
      : isTrueDawnEnd
      ? '🌅 终极真结局 · 双神皆陨'
      : isVictory
      ? '🌟 母神梦核 · 终幕通关'
      : '💀 力竭倒下 · 探索结束';

    panel.innerHTML = replaceCommonEmojisWithSvg(
      `
      ${isVictory ? `<img class="end-crest-badge" src="${V28_ASSET_URIS.crestSeal}" alt="残钟圣所火漆印玺" decoding="async" />` : ''}
      <div class="panel-title" style="color:${isTrueDawnEnd ? '#fff0a8' : isVictory ? '#ffd166' : '#ef476f'}">
        <span>${endTitle}</span>
      </div>
      ${
        activeHud?.valgothDefeated
          ? `<div class="valgoth-slayer-banner">⚡ 终极荣誉徽章【弑雷者】已铭刻 · 破晓由你亲手夺回！</div>`
          : ''
      }
      ${
        isBossRush
          ? `<div class="panel-subtitle" style="color:#ffd1dc;">用时 <b>${this.formatTime(activeHud?.elapsedSeconds ?? 0)}</b>${
              brBest > 0 ? ` · 历史最快 <b>${this.formatTime(brBest)}</b>` : ''
            } · 已发放魂晶（不污染主线进度）</div>`
          : ending
          ? `<div class="gothic-parchment-quote" style="position:relative; border-color:${ending.color}; padding:10px 14px; display:flex; flex-direction:column; gap:4px;">
               ${isTrueDawnEnd ? '<span class="gothic-wax-seal" aria-hidden="true"></span>' : ''}
               <div style="font-size:14px; font-weight:900; color:${ending.color}; text-align:center;">${ending.title}</div>
               <div class="lore-quote" style="text-align:center; font-size:12px;">${ending.quote}</div>
             </div>`
          : `<div class="panel-subtitle">战绩已写入永久档案，可返回营地的【星烬祭坛】强化基础属性！</div>`
      }
      ${this.renderBuildTagsHtml(activeHud)}
      ${renderDamageBreakdownHtml(activeHud)}
      ${endingsLedgerHtml}
      <div class="summary-grid">
        <div class="summary-item"><span>${isBossRush ? '死斗进度' : '到达层数'}</span><span class="summary-value">${isBossRush ? `第 ${brWave}/${brTotal} 战` : `第 ${activeHud?.stageNumber ?? 1} 层`}</span></div>
        <div class="summary-item"><span>最终等级</span><span class="summary-value">LV.${activeHud?.level ?? 1}</span></div>
        <div class="summary-item"><span>击杀魔物</span><span class="summary-value">${activeHud?.kills ?? 0}</span></div>
        <div class="summary-item"><span>当前魂晶</span><span class="summary-value">${renderGothicIcon('gild', 13)} ${meta.shards}</span></div>
      </div>
      ${
        isBossRush
          ? ''
          : `<div class="gothic-inset-slate" style="display:flex; align-items:center; justify-content:center; gap:10px; flex-wrap:wrap; padding:7px 12px; font-size:12px; color:#d8cbb4;">
               <span>本局种子${dailyTag}：<strong style="color:#e6c67c; letter-spacing:1px;">${runSeed}</strong></span>
               <button class="icon-btn" id="btn-copy-seed" style="padding:3px 9px; font-size:11px;">复制</button>
               <button class="icon-btn" id="btn-replay-seed" style="padding:3px 9px; font-size:11px;">同种子重开</button>
             </div>`
      }
      <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
        ${isVictory && !isBossRush ? `<button class="primary-btn btn-verdigris" id="btn-endless">🔥 开启无尽模式（前往第 ${nextEndlessStage} 层+）</button>` : ''}
        <button class="icon-btn" id="btn-save-poster" style="padding:12px 16px; font-size:14px; border-color:#7bf5ff; color:#c8f8ff; font-weight:800;">📸 保存战绩海报</button>
        <button class="primary-btn" id="btn-retry">${isBossRush ? '⚔ 再战死斗场' : '↻ 再来一局'}</button>
        <button class="icon-btn" id="btn-menu" style="padding:12px 20px; font-size:15px;">🏕 返回星烬营地</button>
      </div>
    `,
      15
    );

    panel.querySelector('#btn-retry')!.addEventListener('click', () => {
      if (isBossRush) this.openVowPickerModal({ bossRush: true });
      else if (activeHud?.isDailyRun) this.engine.startDailyChallenge();
      else this.openVowPickerModal();
    });
    panel.querySelector('#btn-replay-seed')?.addEventListener('click', () => {
      this.engine.startNewGame(undefined, undefined, runSeed, Boolean(activeHud?.isDailyRun));
    });
    panel.querySelector('#btn-copy-seed')?.addEventListener('click', () => {
      try {
        void navigator.clipboard?.writeText(runSeed);
        this.showToast(`已复制种子码：${runSeed}`);
      } catch {
        this.showToast(`种子码：${runSeed}`);
      }
    });
    panel.querySelector('#btn-menu')!.addEventListener('click', () => {
      this.engine.returnToMenu();
    });
    const posterBtn = panel.querySelector<HTMLButtonElement>('#btn-save-poster');
    if (posterBtn) {
      posterBtn.addEventListener('click', () => {
        const heroId = this.engine.getSelectedHeroId();
        const heroCfg = HERO_CONFIGS.find((h) => h.id === heroId) ?? HERO_CONFIGS[0];
        void generateAndDownloadRunPoster({
          isVictory,
          endingTitle: isBossRush
            ? isVictory
              ? `星烬死斗场 · ${brTotal} 连斩全通`
              : `星烬死斗场 · 止步第 ${brWave}/${brTotal} 战`
            : ending
            ? ending.title
            : isVictory
            ? '终幕通关'
            : '力竭倒下 · 探索结束',
          endingColor: isBossRush ? (isVictory ? '#ffd166' : '#ff8e9e') : ending ? ending.color : isVictory ? '#ffd166' : '#ef476f',
          heroId,
          heroName: heroCfg?.name ?? '守夜人',
          timeText: this.formatTime(activeHud?.elapsedSeconds ?? 0),
          hud: activeHud,
          isValgothSlayer,
          crestUri: V28_ASSET_URIS.crestSeal
        }).then(() => {
          this.showToast('📸 已生成并导出 720×960 高清战绩海报！');
        });
      });
    }
    const endlessBtn = panel.querySelector('#btn-endless');
    if (endlessBtn) {
      endlessBtn.addEventListener('click', () => this.engine.continueEndless());
    }

    this.modalContainer.appendChild(panel);
  }
}

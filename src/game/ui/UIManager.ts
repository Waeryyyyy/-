import { createSpriteIconCanvas } from '../assets/pixelSprites';
import { HERO_CONFIGS, SYNERGY_CONFIGS, UPGRADE_ITEM_CONFIGS, UPGRADE_ITEM_IDS } from '../config/weapons';
import { BESTIARY_LORE, getEndingEpitaph, LORE_PAGES, WORLD_CHRONICLES } from '../config/lore';
import type { GameEngine } from '../engine/GameEngine';
import { getTalentUpgradeCost, META_TALENT_CONFIGS } from '../storage/saveManager';
import type {
  CatVariant,
  GamePhase,
  HudSnapshot,
  LobbySpotId,
  MinimapRoomInfo,
  RoomEventChoice,
  RoomEventModalData,
  RoomType,
  SpriteId,
  UpgradeOption
} from '../types';

const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  start: '起始大厅',
  combat: '魔物试炼房',
  treasure: '🎁 宝箱房',
  shrine: '🍖 补给神龛',
  altar: '🕯️ 亵渎祭坛',
  cat_den: '🐾 幻梦猫窝',
  shop: '🪙 赎罪黑市',
  secret: '👁 隐秘暗室',
  boss: '☠ 首领殿堂',
  cursed: '⚠ 渎神密室'
};

const KEY_HELP_HTML = `
  <div style="text-align:left; font-size:12px; color:#d6cfe8; background:#14101f; border:2px solid #3c3254; padding:8px 12px; line-height:1.8; margin:10px 0;">
    <div style="color:#ffd166; font-weight:900; margin-bottom:2px;">⌨ 操作</div>
    <div><b>WASD</b> 移动 · <b>方向键 / 鼠标</b> 瞄准射击 · <b>E</b> 互动 · <b>ESC</b> 暂停</div>
    <div><b>Shift / 鼠标右键</b> 英雄主动技 · <b>空格</b> 猫扑（也可点右下角按钮）</div>
    <div style="color:#9e95b5;">升级三选一在清房后统一结算；没探索的房间门口只显示 ?，上锁的门需要钥匙</div>
  </div>
`;

/**
 * UI 管理器：负责营地大厅快捷 HUD、互动提示、祭坛/档案/角色弹窗、地牢小地图与结算界面
 */
export class UIManager {
  private root: HTMLElement;
  private engine: GameEngine;
  private currentChoices: UpgradeOption[] = [];
  private currentEventChoices: RoomEventChoice[] = [];
  private confirmResetPending = false;
  private activeLobbyModal: 'heroes' | 'altar' | 'archive' | null = null;
  private archiveTab: 'lore' | 'codex' | 'save' = 'lore';
  private codexFilter: 'all' | 'tear_mod' | 'curse' | 'other' = 'all';
  private activeLobbySpotId: LobbySpotId | null = null;

  private lobbyHudContainer!: HTMLElement;
  private lobbyLoadoutTextEl!: HTMLElement;
  private lobbyPromptBtn!: HTMLButtonElement;
  private lobbyResumeBtn!: HTMLButtonElement;

  private hudContainer!: HTMLElement;
  private modalContainer!: HTMLElement;
  private toastContainer!: HTMLElement;

  private xpFillEl!: HTMLElement;
  private xpLabelEl!: HTMLElement;
  private timerEl!: HTMLElement;
  private waveEl!: HTMLElement;
  private killsEl!: HTMLElement;
  private hpTextEl!: HTMLElement;
  private slotsEl!: HTMLElement;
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
  private heroSkillBtn!: HTMLButtonElement;
  private catSkillBtn!: HTMLButtonElement;
  private objectiveEl!: HTMLElement;
  private synergyEl!: HTMLElement;
  private goldPillEl!: HTMLElement;
  private goldNumEl!: HTMLElement;
  private keysPillEl!: HTMLElement;
  private keysNumEl!: HTMLElement;
  private pendingPillEl!: HTMLElement;
  private pendingNumEl!: HTMLElement;

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
    this.buildBaseLayout();
    this.bindHotkeys();
  }

  private buildBaseLayout(): void {
    this.root.innerHTML = '';

    // === 1. 营地大厅轻量顶部/底部操作栏（不遮挡营地场景，玩家可自由漫游试射）===
    this.lobbyHudContainer = document.createElement('div');
    this.lobbyHudContainer.style.cssText =
      'position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column; justify-content:space-between; padding:12px 16px;';
    this.lobbyHudContainer.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
        <div style="pointer-events:auto; background:rgba(20,16,31,0.9); border:2px solid #4e426b; padding:7px 14px; box-shadow:0 3px 0 #09070e;">
          <div style="font-size:15px; font-weight:900; color:#ffd166;">⚔ 暗夜星烬 · 星烬营地</div>
          <div id="lobby-loadout" style="font-size:12px; color:#d6cfe8; margin-top:2px;">出战：星辉骑士 · 经典狸花猫 · 💎 0</div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; position:relative; z-index:20; pointer-events:auto;">
          <button class="icon-btn" id="lobby-btn-heroes">👥 换角色</button>
          <button class="icon-btn" id="lobby-btn-altar" style="border-color:#c77dff; color:#e0aaff;">🔮 祭坛</button>
          <button class="icon-btn" id="lobby-btn-archive" style="border-color:#7bf5ff; color:#7bf5ff;">📜 圣卷/存档</button>
          <button class="icon-btn" id="lobby-btn-mute" title="切换音效">🔊</button>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; align-items:center; gap:8px; margin-bottom:4px;">
        <button id="lobby-prompt-btn" style="display:none; pointer-events:auto; cursor:pointer; background:rgba(20,16,31,0.95); color:#fff; border:2px solid #ffd166; padding:7px 16px; font-size:13px; font-weight:900; box-shadow:0 4px 0 #09070e;"></button>
        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
          <button class="primary-btn" id="lobby-btn-resume" style="display:none; pointer-events:auto; padding:9px 20px; font-size:14px; background:linear-gradient(180deg, #06d6a0 0%, #059669 100%);">▶ 继续上次冒险</button>
          <button class="primary-btn" id="lobby-btn-enter" style="pointer-events:auto; padding:9px 22px; font-size:14px;">🌀 进入地牢（第1层）</button>
        </div>
        <div style="font-size:11px; color:rgba(244,241,234,0.72); background:rgba(15,13,22,0.72); padding:3px 10px; border:1px solid #3c3254;">
          营地内可用 WASD 自由走动、方向键/鼠标打木桩试射，走近设施按 [E] 或直接点击上方按钮交互。地牢内 Shift=英雄技、空格=猫扑
        </div>
      </div>
    `;

    // === 2. 地牢战斗 HUD ===
    this.hudContainer = document.createElement('div');
    this.hudContainer.className = 'hud-top';
    this.hudContainer.style.display = 'none';
    this.hudContainer.innerHTML = `
      <div class="xp-bar-wrapper">
        <div class="xp-bar-fill" id="hud-xp-fill"></div>
        <div class="xp-level-badge pixel-font" id="hud-level">LV.1</div>
      </div>
      <div class="hud-stats-row">
        <div class="hud-left">
          <div class="minimap-box" title="地牢小地图（蓝框=当前 / ?=未探索 / 金边=上锁 / 红=Boss / 紫=渎神密室）">
            <canvas class="minimap-canvas" id="hud-minimap" width="112" height="78"></canvas>
          </div>
          <div class="slot-strip" id="hud-slots"></div>
        </div>
        <div class="hud-center">
          <div class="timer-text pixel-font" id="hud-timer">00:00</div>
          <div class="wave-text" id="hud-wave">第 1 层 · 幽暗石窟</div>
          <div class="objective-text" id="hud-objective" style="display:none;"></div>
          <div class="synergy-text" id="hud-synergy" style="display:none;"></div>
          <div id="hud-boss-wrap" style="display:none; width: 260px; margin-top: 6px; background: #14101f; border: 2px solid #ffd166; padding: 3px;">
            <div id="hud-boss-name" style="font-size: 11px; text-align:center; font-weight:900; color:#ffd166; margin-bottom:2px;"></div>
            <div style="width:100%; height:10px; background:#2b121b;">
              <div id="hud-boss-hp" style="height:100%; width:100%; background:#ef476f;"></div>
            </div>
          </div>
        </div>
        <div class="hud-right">
          <div class="stat-pill">❤️ <span id="hud-hp">100/100</span></div>
          <div class="stat-pill">💀 <span id="hud-kills">0</span></div>
          <div class="stat-pill" id="hud-gold" style="display:none; border-color:#e39a24; color:#ffe066;">🪙 <span id="hud-gold-num">0</span></div>
          <div class="stat-pill" id="hud-keys" style="display:none; border-color:#e39a24; color:#ffe066;">🔑 <span id="hud-keys-num">0</span></div>
          <div class="stat-pill" id="hud-pending" style="display:none; border-color:#06d6a0; color:#06d6a0;" title="清理完当前房间后统一结算">✨ 待升级 <span id="hud-pending-num">0</span></div>
          <button class="icon-btn" id="btn-save" title="立即保存战局进度">💾 存档</button>
          <button class="icon-btn" id="btn-mute" title="切换音效">🔊</button>
          <button class="icon-btn" id="btn-pause" title="暂停 (ESC)">⏸ 暂停</button>
        </div>
      </div>
    `;

    this.alertEl = document.createElement('div');
    this.alertEl.className = 'boss-banner';
    this.alertEl.style.display = 'none';

    this.toastContainer = document.createElement('div');
    this.toastContainer.style.cssText =
      'position:absolute; bottom:24px; left:50%; transform:translateX(-50%); display:flex; flex-direction:column; gap:6px; align-items:center; pointer-events:none; z-index:30;';

    this.modalContainer = document.createElement('div');
    this.modalContainer.className = 'modal-overlay';
    this.modalContainer.style.display = 'none';

    // 主动技能栏：英雄技 + 猫扑（键盘与触屏都可用）
    this.skillBarEl = document.createElement('div');
    this.skillBarEl.className = 'skill-bar';
    this.skillBarEl.style.display = 'none';
    this.skillBarEl.innerHTML = `
      <button class="skill-btn" id="btn-cat-skill" title="猫扑（空格）">
        <span class="skill-face">🐾</span>
        <span class="skill-label">猫扑</span>
        <span class="skill-key">空格</span>
        <span class="skill-cd"></span>
        <span class="skill-cd-text"></span>
      </button>
      <button class="skill-btn" id="btn-hero-skill" title="英雄主动技（Shift / 鼠标右键）">
        <span class="skill-face">⚡</span>
        <span class="skill-label"></span>
        <span class="skill-key">Shift</span>
        <span class="skill-cd"></span>
        <span class="skill-cd-text"></span>
      </button>
    `;

    this.root.appendChild(this.lobbyHudContainer);
    this.root.appendChild(this.hudContainer);
    this.root.appendChild(this.alertEl);
    this.root.appendChild(this.toastContainer);
    this.root.appendChild(this.modalContainer);
    this.root.appendChild(this.skillBarEl);

    this.lobbyLoadoutTextEl = this.lobbyHudContainer.querySelector('#lobby-loadout')!;
    this.lobbyPromptBtn = this.lobbyHudContainer.querySelector('#lobby-prompt-btn')!;
    this.lobbyResumeBtn = this.lobbyHudContainer.querySelector('#lobby-btn-resume')!;
    this.lobbyMuteBtn = this.lobbyHudContainer.querySelector('#lobby-btn-mute')!;

    this.xpFillEl = this.hudContainer.querySelector('#hud-xp-fill')!;
    this.xpLabelEl = this.hudContainer.querySelector('#hud-level')!;
    this.timerEl = this.hudContainer.querySelector('#hud-timer')!;
    this.waveEl = this.hudContainer.querySelector('#hud-wave')!;
    this.killsEl = this.hudContainer.querySelector('#hud-kills')!;
    this.hpTextEl = this.hudContainer.querySelector('#hud-hp')!;
    this.slotsEl = this.hudContainer.querySelector('#hud-slots')!;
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
    this.keysPillEl = this.hudContainer.querySelector('#hud-keys')!;
    this.keysNumEl = this.hudContainer.querySelector('#hud-keys-num')!;
    this.pendingPillEl = this.hudContainer.querySelector('#hud-pending')!;
    this.pendingNumEl = this.hudContainer.querySelector('#hud-pending-num')!;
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
    this.lobbyMuteBtn.addEventListener('click', () => this.toggleMute());
    this.lobbyPromptBtn.addEventListener('click', () => {
      if (this.activeLobbySpotId) {
        this.engine.activateLobbySpot(this.activeLobbySpotId);
      }
    });
    this.lobbyResumeBtn.addEventListener('click', () => {
      if (!this.engine.resumeSavedRun()) {
        this.showToast('⚠ 未找到有效存档');
      }
    });
    this.lobbyHudContainer.querySelector('#lobby-btn-enter')!.addEventListener('click', () => {
      this.engine.startNewGame();
    });

    // 地牢 HUD 交互绑定
    this.hudContainer.querySelector('#btn-save')!.addEventListener('click', () => {
      if (this.engine.saveCurrentRun()) {
        this.showToast('💾 战局进度已保存！（切换房间或每10秒会自动存档）');
      }
    });
    this.muteBtn.addEventListener('click', () => this.toggleMute());
    this.hudContainer.querySelector('#btn-pause')!.addEventListener('click', () => {
      this.engine.togglePause();
    });
    // 阻止技能栏触控冒泡到画布或长按弹出浏览器右键菜单
    this.skillBarEl.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    this.skillBarEl.addEventListener('contextmenu', (e) => e.preventDefault());
    this.heroSkillBtn.addEventListener('click', () => this.engine.triggerHeroSkill());
    this.catSkillBtn.addEventListener('click', () => this.engine.triggerCatPounce());
  }

  private toggleMute(): void {
    const nextMuted = !this.engine.sound.isMuted();
    this.engine.sound.setMuted(nextMuted);
    const label = nextMuted ? '🔇' : '🔊';
    this.muteBtn.textContent = label;
    this.lobbyMuteBtn.textContent = label;
  }

  private bindHotkeys(): void {
    window.addEventListener('keydown', (e) => {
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
    });
  }

  public updateHud(s: HudSnapshot): void {
    if (s.phase === 'lobby') {
      this.lobbyHudContainer.style.display = 'flex';
      this.hudContainer.style.display = 'none';
      this.skillBarEl.style.display = 'none';
      this.alertEl.style.display = 'none';
      this.refreshLobbyHudBar(s);
      return;
    }

    this.lobbyHudContainer.style.display = 'none';
    this.hudContainer.style.display = 'flex';
    this.skillBarEl.style.display = s.phase === 'playing' ? 'flex' : 'none';

    const xpPct = Math.min(100, (s.xp / Math.max(1, s.xpToNext)) * 100);
    this.xpFillEl.style.width = `${xpPct}%`;
    this.xpLabelEl.textContent = `LV.${s.level}`;

    this.timerEl.textContent = this.formatTime(s.elapsedSeconds);
    const roomLabel = ROOM_TYPE_LABELS[s.roomType];
    const echoBadges = (s.bossEchoes ?? [])
      .map((e) => (e === 'bell_echo' ? '🔔裂钟' : '❄碎冠'))
      .join(' ');
    const modifierBadge = s.stageModifier ? ` · ⚡${s.stageModifier}` : '';
    this.waveEl.textContent = `${s.stageName} · ${roomLabel} (${s.clearedCount}/${s.totalCombatAndBossRooms})${
      echoBadges ? ` · [${echoBadges}]` : ''
    }${modifierBadge}`;
    this.hpTextEl.textContent = `${s.hp}/${s.maxHp}`;
    this.killsEl.textContent = `${s.kills}`;

    // 局内金币 / 钥匙 / 待结算升级
    this.goldNumEl.textContent = `${s.gold ?? 0}`;
    this.goldPillEl.style.display = (s.gold ?? 0) > 0 ? 'flex' : 'none';
    this.keysNumEl.textContent = `${s.keys ?? 0}`;
    this.keysPillEl.style.display = (s.keys ?? 0) > 0 ? 'flex' : 'none';
    this.pendingNumEl.textContent = `${s.pendingLevelUps ?? 0}`;
    this.pendingPillEl.style.display = (s.pendingLevelUps ?? 0) > 0 ? 'flex' : 'none';

    // 房间目标 / 已激活协同
    if (s.roomObjective) {
      this.objectiveEl.style.display = 'block';
      this.objectiveEl.textContent = s.roomObjective;
    } else {
      this.objectiveEl.style.display = 'none';
    }
    if (s.synergies && s.synergies.length > 0) {
      this.synergyEl.style.display = 'block';
      this.synergyEl.textContent = `🔗 ${s.synergies.join(' · ')}`;
    } else {
      this.synergyEl.style.display = 'none';
    }

    // 技能冷却环
    const skillSig = `${s.skill?.name}|${Math.ceil((s.skill?.cooldown ?? 0) * 10)}|${
      s.skill?.maxCooldown
    }|${Math.ceil((s.catSkill?.cooldown ?? 0) * 10)}|${s.catSkill?.maxCooldown}`;
    if (skillSig !== this.lastSkillSig) {
      this.lastSkillSig = skillSig;
      this.paintSkillButton(this.heroSkillBtn, s.skill?.name ?? '', s.skill?.cooldown ?? 0, s.skill?.maxCooldown ?? 1);
      this.paintSkillButton(this.catSkillBtn, s.catSkill?.name ?? '猫扑', s.catSkill?.cooldown ?? 0, s.catSkill?.maxCooldown ?? 6);
    }

    if (s.activeBoss) {
      this.bossBarWrapEl.style.display = 'block';
      this.bossNameEl.textContent = `${s.activeBoss.name} (${s.activeBoss.hp}/${s.activeBoss.maxHp})`;
      this.bossHpFillEl.style.width = `${(s.activeBoss.hp / Math.max(1, s.activeBoss.maxHp)) * 100}%`;
    } else {
      this.bossBarWrapEl.style.display = 'none';
    }

    if (s.bossAlert) {
      this.alertEl.style.display = 'block';
      this.alertEl.textContent = s.bossAlert;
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

    const sig = s.upgrades.map((u) => `${u.id}:${u.level}`).join(',');
    if (sig !== this.lastSlotsSignature) {
      this.lastSlotsSignature = sig;
      this.slotsEl.innerHTML = '';
      for (const item of s.upgrades) {
        const box = document.createElement('div');
        box.className = 'slot-box';
        box.title = `${item.name} Lv.${item.level}`;
        box.appendChild(createSpriteIconCanvas(item.icon, 2));
        const lv = document.createElement('span');
        lv.className = 'slot-level';
        lv.textContent = `${item.level}`;
        box.appendChild(lv);
        this.slotsEl.appendChild(box);
      }
    }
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
    this.lobbyLoadoutTextEl.textContent = `出战：${hero.name.split('·')[0].trim()}（${hero.shotStyleName}） · 🐾${catName} · 💎 ${meta.shards}`;

    const saved = this.engine.hasSavedRun();
    if (saved) {
      const savedHero = HERO_CONFIGS.find((h) => h.id === saved.heroId);
      this.lobbyResumeBtn.style.display = 'inline-block';
      this.lobbyResumeBtn.textContent = `↻ 继续冒险 (第${saved.stage.stageNumber}层 · ${
        savedHero?.name.split('·')[0].trim() ?? '冒险者'
      } · LV.${saved.player.level})`;
    } else {
      this.lobbyResumeBtn.style.display = 'none';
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
  }

  private drawMinimap(rooms: MinimapRoomInfo[]): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const cur = rooms.find((r) => r.isCurrent) ?? rooms[0];
    if (!cur) return;

    const cellW = 16;
    const cellH = 11;
    const gap = 3;
    const stepX = cellW + gap;
    const stepY = cellH + gap;
    const centerX = w / 2 - cellW / 2;
    const centerY = h / 2 - cellH / 2;

    for (const r of rooms) {
      const rx = Math.round(centerX + (r.gx - cur.gx) * stepX);
      const ry = Math.round(centerY + (r.gy - cur.gy) * stepY);

      ctx.fillStyle = '#4e426b';
      if (r.doors.right) ctx.fillRect(rx + cellW, ry + Math.floor(cellH / 2) - 1, gap, 2);
      if (r.doors.down) ctx.fillRect(rx + Math.floor(cellW / 2) - 1, ry + cellH, 2, gap);

      if (r.isCurrent) ctx.fillStyle = '#22b8cf';
      else if (r.visited) ctx.fillStyle = '#636c8c';
      else ctx.fillStyle = '#28223a';
      ctx.fillRect(rx, ry, cellW, cellH);

      // 上锁的房间用金色描边
      ctx.strokeStyle = r.isCurrent ? '#ffffff' : r.locked ? '#e39a24' : r.visited ? '#9e95b5' : '#4e426b';
      ctx.lineWidth = r.locked ? 1.5 : 1;
      ctx.strokeRect(rx + 0.5, ry + 0.5, cellW - 1, cellH - 1);

      // 路线取舍：没去过且不属于「一看就知道」的房间不显示房型标记
      const revealType = r.visited || !r.hiddenType;
      let dotColor = '';
      if (!revealType) {
        ctx.fillStyle = '#7d7596';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', rx + cellW / 2, ry + cellH / 2 + 0.5);
      } else if (r.type === 'boss') dotColor = '#ff4769';
      else if (r.type === 'cursed') dotColor = '#8c3dd9';
      else if (r.type === 'treasure') dotColor = '#ffe066';
      else if (r.type === 'shrine') dotColor = '#44f5ad';
      else if (r.type === 'altar') dotColor = '#c77dff';
      else if (r.type === 'cat_den') dotColor = '#ff94ad';
      else if (r.type === 'shop') dotColor = '#7bf5ff';
      else if (r.type === 'secret') dotColor = '#dc8cff';

      if (dotColor) {
        ctx.fillStyle = dotColor;
        ctx.fillRect(rx + Math.floor(cellW / 2) - 2, ry + Math.floor(cellH / 2) - 2, 4, 4);
      }
    }
  }

  public showPhaseModal(phase: GamePhase, latestHud?: HudSnapshot): void {
    if (phase === 'playing') {
      this.activeLobbyModal = null;
      this.modalContainer.style.display = 'none';
      this.skillBarEl.style.display = 'flex';
      return;
    }

    this.skillBarEl.style.display = 'none';
    if (phase === 'lobby') {
      this.confirmResetPending = false;
      this.activeLobbyModal = null;
      this.modalContainer.style.display = 'none';
      return;
    }

    this.modalContainer.style.display = 'flex';
    if (phase === 'paused') {
      this.renderPauseMenu();
    } else if (phase === 'gameover' || phase === 'victory') {
      this.renderEndMenu(phase === 'victory', latestHud);
    }
  }

  public openLobbyModal(kind: 'heroes' | 'altar' | 'archive'): void {
    this.activeLobbyModal = kind;
    this.confirmResetPending = false;
    this.engine.setLobbyModalOpen(true);
    this.modalContainer.style.display = 'flex';

    if (kind === 'heroes') this.renderHeroPickerModal();
    else if (kind === 'altar') this.renderAltarMenu();
    else this.renderArchiveModal();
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

    const curHeroId = this.engine.getSelectedHeroId();
    const curCat = this.engine.getSelectedCatVariant();

    panel.innerHTML = `
      <div class="panel-title">👥 选择出战英雄与猫猫伙伴</div>
      <div class="hero-grid" id="hero-grid"></div>
      <div style="display:flex; align-items:center; justify-content:center; gap:12px; flex-wrap:wrap; background:#14101f; border:2px solid #3c3254; padding:8px 14px;">
        <span style="font-size:13px; font-weight:900; color:#ffe066;">🐾 伙伴花色：</span>
        <div id="cat-picker" style="display:flex; gap:10px; flex-wrap:wrap;"></div>
      </div>
      <button class="primary-btn" id="btn-close-heroes">✓ 确认返回营地</button>
    `;

    const grid = panel.querySelector('#hero-grid')!;
    for (const hero of HERO_CONFIGS) {
      const card = document.createElement('div');
      card.className = `hero-card ${hero.id === curHeroId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="hero-preview-box"></div>
        <div class="hero-name">${hero.name}</div>
        <div class="hero-weapon-tag">弹幕流派：${hero.shotStyleName}</div>
        <div class="hero-skill-tag">⚡ 主动技「${hero.skillName}」· 冷却 ${hero.skillCooldown}s（Shift / 右键）</div>
        <div class="hero-desc">${hero.description}</div>
        ${hero.lore ? `<div class="lore-quote hero-lore-quote">“${hero.lore}”</div>` : ''}
      `;
      card.querySelector('.hero-preview-box')!.appendChild(createSpriteIconCanvas(hero.spriteFrames[0], 3));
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
      btn.className = 'icon-btn';
      btn.style.cssText = `display:flex; align-items:center; gap:8px; padding:5px 12px; border-color:${
        active ? '#ffd166' : '#4e426b'
      }; background:${active ? '#2d2642' : '#1b1726'};`;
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
    const savedRun = this.engine.hasSavedRun();
    const savedHero = savedRun ? HERO_CONFIGS.find((h) => h.id === savedRun.heroId) : null;

    panel.innerHTML = `
      <div class="panel-title" style="color:#7bf5ff;">📜 暗夜圣卷 · 编年史与存档</div>
      <div class="archive-tabs">
        <button class="archive-tab ${this.archiveTab === 'lore' ? 'active' : ''}" data-tab="lore">🕯️ 世界编年史</button>
        <button class="archive-tab ${this.archiveTab === 'codex' ? 'active' : ''}" data-tab="codex">📖 圣物图鉴 (${discoveredSet.size}/${UPGRADE_ITEM_IDS.length})</button>
        <button class="archive-tab ${this.archiveTab === 'save' ? 'active' : ''}" data-tab="save">💾 战绩与存档</button>
      </div>
      <div id="archive-body" class="archive-body"></div>
      <div style="display:flex; justify-content:flex-end;">
        <button class="primary-btn" id="btn-close-archive">← 返回营地</button>
      </div>
    `;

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

      // 可收集的 7 张隐藏主线残页拼图区
      const discoveredPages = new Set(meta.discoveredPages ?? []);
      const pagesHeader = document.createElement('div');
      pagesHeader.className = 'lore-section-title';
      pagesHeader.style.cssText = 'color:#ffe066; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;';
      pagesHeader.innerHTML = `<span>📜 散落的圣卷残页 (${discoveredPages.size}/${LORE_PAGES.length})</span><span style="font-size:11px; color:#b8a8d9; font-weight:400;">散落于地宫各处，集齐可拼出「苍白星烬」与狸花猫身世的真相</span>`;
      wrap.appendChild(pagesHeader);

      const pagesGrid = document.createElement('div');
      pagesGrid.className = 'lore-pages-grid';
      for (const page of LORE_PAGES) {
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
            <div class="lore-page-head" style="color:#9e95b5;">残页 ${page.numeral} · [封蜡未启]</div>
            <div style="font-size:11px; color:#85789e; font-style:italic;">寻获线索：${page.hint}</div>
          `;
        }
        pagesGrid.appendChild(pc);
      }
      wrap.appendChild(pagesGrid);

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
          <div style="font-weight:900; color:#ffd166; font-size:13px;">${b.name} <span style="color:#b8a8d9; font-weight:400; font-size:11px;">· ${b.title}</span></div>
          <div style="font-size:12px; color:#d6cfe8; line-height:1.5; margin-top:4px;">${b.lore}</div>
        `;
        bGrid.appendChild(bc);
      }
      wrap.appendChild(bGrid);
      body.appendChild(wrap);
    } else if (this.archiveTab === 'codex') {
      const filterBar = document.createElement('div');
      filterBar.className = 'codex-filters';
      const filters: Array<{ id: 'all' | 'tear_mod' | 'curse' | 'other'; label: string }> = [
        { id: 'all', label: `全部 (${UPGRADE_ITEM_IDS.length})` },
        { id: 'tear_mod', label: '机制改造' },
        { id: 'curse', label: '双刃剑·诅咒' },
        { id: 'other', label: '数值与伙伴' }
      ];
      for (const f of filters) {
        const fb = document.createElement('button');
        fb.className = `codex-filter-btn ${this.codexFilter === f.id ? 'active' : ''}`;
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

      const grid = document.createElement('div');
      grid.className = 'codex-grid';
      const filteredIds = UPGRADE_ITEM_IDS.filter((id) => {
        const cat = UPGRADE_ITEM_CONFIGS[id].category;
        if (this.codexFilter === 'all') return true;
        if (this.codexFilter === 'other') return cat === 'stat' || cat === 'companion';
        return cat === this.codexFilter;
      });

      for (const id of filteredIds) {
        const cfg = UPGRADE_ITEM_CONFIGS[id];
        const discovered = discoveredSet.has(id);
        const lockedByUnlock = Boolean(cfg.unlockId) && !unlockSet.has(cfg.unlockId!);
        const isCurse = cfg.category === 'curse';
        const catLabel =
          cfg.category === 'tear_mod'
            ? '机制改造'
            : isCurse
            ? '双刃剑·诅咒'
            : cfg.category === 'companion'
            ? '猫猫伙伴'
            : '数值强化';
        const badgeCls = isCurse ? 'badge-curse' : cfg.category === 'tear_mod' ? 'badge-mech' : 'badge-lv';

        const card = document.createElement('div');
        card.className = `codex-card ${isCurse ? 'is-curse' : ''}`;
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
              <span class="upgrade-badge ${badgeCls}" style="font-size:10px;">${catLabel} · 上限Lv.${cfg.maxLevel}</span>
            </div>
          </div>
          ${lockedByUnlock ? `<div class="upgrade-con" style="font-size:11px;">🔒 解锁条件：${cfg.unlockHint ?? ''}</div>` : ''}
          ${lockedByUnlock ? '' : cfg.pros ? `<div class="upgrade-pro" style="font-size:11px;">＋ ${cfg.pros}</div>` : ''}
          ${lockedByUnlock ? '' : cfg.cons ? `<div class="upgrade-con" style="font-size:11px;">－ ${cfg.cons}</div>` : ''}
          ${lockedByUnlock ? '' : cfg.lore ? `<div class="lore-quote" style="font-size:11px; margin-top:2px;">${cfg.lore}</div>` : ''}
        `;
        card.querySelector('.upgrade-icon-box')!.appendChild(createSpriteIconCanvas(cfg.icon, 2));
        if (lockedByUnlock) card.style.opacity = '0.62';
        grid.appendChild(card);
      }
      body.appendChild(grid);
    } else {
      body.innerHTML = `
        <div class="summary-grid">
          <div class="summary-item"><span>最高到达层数</span><span class="summary-value">第 ${meta.bestStage} 层</span></div>
          <div class="summary-item"><span>最佳存活时间</span><span class="summary-value">${this.formatTime(meta.bestTimeSeconds)}</span></div>
          <div class="summary-item"><span>累计击杀魔物</span><span class="summary-value">${meta.totalKills}</span></div>
          <div class="summary-item"><span>通关 / 魂晶</span><span class="summary-value">🏆${meta.victories} · 💎${meta.shards}</span></div>
        </div>
        <div style="background:#14101f; border:2px solid #3c3254; padding:12px 14px; font-size:13px; margin-top:10px;">
          ${
            savedRun
              ? `<div style="color:#06d6a0; font-weight:900; margin-bottom:8px;">💾 发现本地战局存档：第 ${
                  savedRun.stage.stageNumber
                } 层 · ${savedHero?.name ?? '冒险者'} · LV.${savedRun.player.level} · ${this.formatTime(
                  savedRun.elapsedSeconds
                )}</div>
                 <button class="primary-btn" id="btn-archive-resume" style="background:linear-gradient(180deg, #06d6a0 0%, #059669 100%); padding:9px 20px; font-size:14px;">▶ 立即继续上次冒险</button>`
              : `<div style="color:#9e95b5;">当前没有进行中的战局存档。进入地牢后会自动每 10 秒存档，也可随时手动存档。</div>`
          }
        </div>
        <div style="margin-top:12px;">
          <button class="icon-btn" id="btn-reset-save" style="border-color:#9e192a; color:#ff8fa3;">
            ${this.confirmResetPending ? '⚠ 再次点击确认清空全部存档' : '🗑 重置全部存档'}
          </button>
        </div>
      `;

      const resumeBtn = body.querySelector('#btn-archive-resume');
      if (resumeBtn) {
        resumeBtn.addEventListener('click', () => {
          this.closeLobbyModal();
          this.engine.resumeSavedRun();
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

    panel.querySelector('#btn-close-archive')!.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
  }

  private renderAltarMenu(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '640px';

    const meta = this.engine.getMetaSave();

    panel.innerHTML = `
      <div class="panel-title" style="color:#e0aaff;">🔮 星烬祭坛 · 永久存档强化</div>
      <div class="panel-subtitle">每次冒险结束都会获得【星烬魂晶】，用于永久提升基础战力与狸花猫亲密度。当前拥有：<strong style="color:#ffd166;">💎 ${meta.shards}</strong></div>
      <div id="altar-list" style="display:flex; flex-direction:column; gap:10px;"></div>
      <div style="display:flex; justify-content:flex-end;">
        <button class="primary-btn" id="btn-back-menu">← 返回营地</button>
      </div>
    `;

    const list = panel.querySelector('#altar-list')!;
    for (const cfg of META_TALENT_CONFIGS) {
      const lv = meta.talents[cfg.id] ?? 0;
      const isMax = lv >= cfg.maxLevel;
      const cost = getTalentUpgradeCost(cfg, lv);
      const canBuy = !isMax && meta.shards >= cost;

      const row = document.createElement('div');
      row.style.cssText =
        'display:flex; justify-content:space-between; align-items:center; gap:12px; background:#14101f; border:2px solid #3c3254; padding:10px 14px;';
      row.innerHTML = `
        <div>
          <div style="font-size:15px; font-weight:900; color:#fff;">${cfg.name} <span style="color:#ffd166; font-size:12px;">Lv.${lv}/${cfg.maxLevel}</span></div>
          <div style="font-size:12px; color:#9e95b5; margin-top:2px;">${cfg.description}</div>
        </div>
        <button class="icon-btn" ${canBuy ? '' : 'disabled'} style="min-width:110px; ${
        canBuy ? 'border-color:#ffd166; color:#ffd166;' : 'opacity:0.45; cursor:not-allowed;'
      }">${isMax ? '已满级' : `💎 ${cost} 升级`}</button>
      `;

      const buyBtn = row.querySelector('button')!;
      buyBtn.addEventListener('click', () => {
        if (this.engine.upgradeMetaTalent(cfg.id)) {
          this.renderAltarMenu();
        }
      });
      list.appendChild(row);
    }

    panel.querySelector('#btn-back-menu')!.addEventListener('click', () => this.closeLobbyModal());
    this.modalContainer.appendChild(panel);
  }

  public showUpgradeChoices(choices: UpgradeOption[]): void {
    this.currentChoices = choices;
    this.modalContainer.style.display = 'flex';
    this.modalContainer.innerHTML = '';

    const panel = document.createElement('div');
    panel.className = 'pixel-panel';

    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = '✨ 升级突破 · 改造你的弹幕';

    const sub = document.createElement('div');
    sub.className = 'panel-subtitle';
    sub.textContent = '点击卡片或按数字键 [1] [2] [3] 快速选择';

    const list = document.createElement('div');
    list.className = 'upgrade-list';

    choices.forEach((opt, idx) => {
      const card = document.createElement('div');
      card.className = `upgrade-card ${opt.isCurse ? 'is-curse' : opt.isNew ? 'is-new' : ''}`;

      const badgeClass =
        opt.kind === 'heal'
          ? 'badge-heal'
          : opt.isCurse
          ? 'badge-curse'
          : opt.category === 'tear_mod'
          ? 'badge-mech'
          : opt.isNew
          ? 'badge-new'
          : 'badge-lv';
      const badgeText =
        opt.kind === 'heal'
          ? '生命恢复'
          : opt.isNew
          ? `${opt.categoryLabel} · NEW`
          : `${opt.categoryLabel} · Lv.${opt.currentLevel} → Lv.${opt.nextLevel}`;

      const prosHtml = opt.pros ? `<div class="upgrade-pro">＋ ${opt.pros}</div>` : '';
      const consHtml = opt.cons ? `<div class="upgrade-con">－ 代价：${opt.cons}</div>` : '';
      const loreHtml = opt.lore ? `<div class="lore-quote upgrade-lore">${opt.lore}</div>` : '';

      card.innerHTML = `
        <span class="upgrade-hotkey">${idx + 1}</span>
        <div class="upgrade-header">
          <div class="upgrade-icon-box"></div>
          <div>
            <div class="upgrade-title">${opt.title}</div>
            <span class="upgrade-badge ${badgeClass}">${badgeText}</span>
          </div>
        </div>
        <div class="upgrade-desc">${opt.description}</div>
        ${prosHtml}
        ${consHtml}
        ${loreHtml}
      `;

      const iconBox = card.querySelector('.upgrade-icon-box')!;
      iconBox.appendChild(createSpriteIconCanvas(opt.icon, 3));

      card.addEventListener('click', () => {
        this.currentChoices = [];
        this.engine.applyUpgradeChoice(opt);
      });
      list.appendChild(card);
    });

    panel.appendChild(title);
    panel.appendChild(sub);
    panel.appendChild(list);
    this.modalContainer.appendChild(panel);
  }

  public showRoomEventModal(modal: RoomEventModalData): void {
    this.currentEventChoices = modal.choices;
    this.modalContainer.style.display = 'flex';
    this.modalContainer.innerHTML = '';

    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '640px';

    const title = document.createElement('div');
    title.className = 'panel-title';
    title.style.color =
      modal.roomType === 'altar' ? '#e0aaff' : modal.roomType === 'shop' ? '#7bf5ff' : '#ffe066';
    title.textContent = modal.title;

    const sub = document.createElement('div');
    sub.className = 'panel-subtitle';
    sub.textContent = modal.subtitle;

    const list = document.createElement('div');
    list.style.cssText = 'display:flex; flex-direction:column; gap:10px;';

    modal.choices.forEach((opt, idx) => {
      const card = document.createElement('button');
      card.className = 'upgrade-card';
      card.disabled = Boolean(opt.disabled);
      card.style.cssText = `text-align:left; opacity:${opt.disabled ? '0.45' : '1'}; cursor:${
        opt.disabled ? 'not-allowed' : 'pointer'
      }; border-color:${modal.roomType === 'altar' ? '#8c3dd9' : '#e39a24'};`;

      card.innerHTML = `
        <span class="upgrade-hotkey">${idx + 1}</span>
        <div style="display:flex; align-items:center; gap:10px;">
          <div class="upgrade-title">${opt.title}</div>
          <span class="upgrade-badge" style="background:${opt.badgeColor}; color:#110c1e;">${opt.badge}</span>
        </div>
        <div class="upgrade-desc">${opt.description}</div>
      `;

      card.addEventListener('click', () => {
        if (opt.disabled) return;
        this.currentEventChoices = [];
        this.engine.resolveRoomEvent(opt.id);
      });
      list.appendChild(card);
    });

    panel.appendChild(title);
    panel.appendChild(sub);
    panel.appendChild(list);
    this.modalContainer.appendChild(panel);
  }

  public showToast(message: string): void {
    const el = document.createElement('div');
    el.style.cssText =
      'background:rgba(27,23,38,0.94); border:2px solid #ffd166; color:#ffd166; padding:6px 16px; font-size:13px; font-weight:900; box-shadow:0 4px 0 #09070e;';
    el.textContent = message;
    this.toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3000);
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

  private renderPauseMenu(): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '460px';

    panel.innerHTML = `
      <div class="panel-title">⏸ 游戏已暂停</div>
      <div class="panel-subtitle">当前地牢与房间进度已自动存档，你可以随时保存或返回星烬营地</div>
      ${KEY_HELP_HTML}
      <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
        <button class="primary-btn" id="btn-resume">▶ 继续冒险</button>
        <button class="icon-btn" id="btn-pause-save" style="padding:12px 18px; font-size:15px; border-color:#06d6a0; color:#06d6a0;">💾 立即存档</button>
        <button class="icon-btn" id="btn-restart" style="padding:12px 18px; font-size:15px;">🏕 保存回营地</button>
      </div>
    `;

    panel.querySelector('#btn-resume')!.addEventListener('click', () => this.engine.togglePause());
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

  private renderEndMenu(isVictory: boolean, hud?: HudSnapshot): void {
    this.modalContainer.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'pixel-panel';
    panel.style.maxWidth = '540px';

    const meta = this.engine.getMetaSave();
    const ending = isVictory ? getEndingEpitaph(hud) : null;

    panel.innerHTML = `
      <div class="panel-title" style="color:${isVictory ? '#06d6a0' : '#ef476f'}">
        ${isVictory ? '🏆 深渊征服 · 讨伐成功！' : '💀 力竭倒下 · 探索结束'}
      </div>
      ${
        ending
          ? `<div style="background:#14101f; border:2px solid ${ending.color}; padding:10px 14px; display:flex; flex-direction:column; gap:4px;">
               <div style="font-size:14px; font-weight:900; color:${ending.color}; text-align:center;">${ending.title}</div>
               <div class="lore-quote" style="text-align:center; font-size:12px;">${ending.quote}</div>
             </div>`
          : `<div class="panel-subtitle">战绩已写入永久档案，可返回营地的【星烬祭坛】强化基础属性！</div>`
      }
      <div class="summary-grid">
        <div class="summary-item"><span>到达层数</span><span class="summary-value">第 ${hud?.stageNumber ?? 1} 层</span></div>
        <div class="summary-item"><span>最终等级</span><span class="summary-value">LV.${hud?.level ?? 1}</span></div>
        <div class="summary-item"><span>击杀魔物</span><span class="summary-value">${hud?.kills ?? 0}</span></div>
        <div class="summary-item"><span>当前魂晶</span><span class="summary-value">💎 ${meta.shards}</span></div>
      </div>
      <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap;">
        ${isVictory ? '<button class="primary-btn" id="btn-endless" style="background:linear-gradient(180deg, #06d6a0 0%, #059669 100%);">🔥 开启第 4 层传送门</button>' : ''}
        <button class="primary-btn" id="btn-retry">↻ 再来一局</button>
        <button class="icon-btn" id="btn-menu" style="padding:12px 20px; font-size:15px;">🏕 返回星烬营地</button>
      </div>
    `;

    panel.querySelector('#btn-retry')!.addEventListener('click', () => {
      this.engine.startNewGame();
    });
    panel.querySelector('#btn-menu')!.addEventListener('click', () => {
      this.engine.returnToMenu();
    });
    const endlessBtn = panel.querySelector('#btn-endless');
    if (endlessBtn) {
      endlessBtn.addEventListener('click', () => this.engine.continueEndless());
    }

    this.modalContainer.appendChild(panel);
  }
}

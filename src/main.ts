import './style.css';
import { applyGothicUiCssVars } from './game/assets/gothicUiAssets';
import { GameEngine } from './game/engine/GameEngine';
import { exportSaveBundle, loadAllRunSlots } from './game/storage/saveManager';
import type { HudSnapshot } from './game/types';
import { UIManager } from './game/ui/UIManager';
import { mountTitleScreen } from './game/ui/titleScreen';

let crashModalShown = false;

/** 弹出重器锻铁崩溃救援框，支持复制报错详情与一键导出存档，避免白屏死锁 */
function showCrashRescueModal(source: string, detail: string): void {
  if (crashModalShown || typeof document === 'undefined' || !document.body) return;
  crashModalShown = true;

  const overlay = document.createElement('div');
  overlay.id = 'crash-rescue-overlay';
  overlay.className = 'crash-rescue-overlay';
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-label', '运行异常救援');

  const safeText = `${source}\n${detail}`.slice(0, 2000);
  overlay.innerHTML = `
    <div class="crash-rescue-panel">
      <div class="crash-rescue-title">⚠ 星烬熄灭 · 捕获运行异常</div>
      <p class="crash-rescue-desc">游戏遇到未预期的错误，但您的存档仍安全保存在本地。可先导出存档备份，再刷新页面继续。</p>
      <pre class="crash-rescue-log"></pre>
      <div class="crash-rescue-actions">
        <button type="button" class="primary-btn" id="crash-btn-copy">复制报错</button>
        <button type="button" class="primary-btn btn-verdigris" id="crash-btn-export">导出存档</button>
        <button type="button" class="primary-btn btn-wax-confirm" id="crash-btn-reload">刷新重燃</button>
        <button type="button" class="icon-btn" id="crash-btn-dismiss">尝试忽略</button>
      </div>
      <div class="crash-rescue-status" id="crash-status"></div>
    </div>
  `;
  const logEl = overlay.querySelector('.crash-rescue-log');
  if (logEl) logEl.textContent = safeText;

  const statusEl = overlay.querySelector('#crash-status');
  const setStatus = (msg: string) => {
    if (statusEl) statusEl.textContent = msg;
  };

  overlay.querySelector('#crash-btn-copy')?.addEventListener('click', () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(safeText).then(
        () => setStatus('已复制报错详情至剪贴板'),
        () => setStatus('复制失败，请手动选中上方文本复制')
      );
    } else {
      setStatus('当前环境不支持自动复制，请手动选中上方文本');
    }
  });

  overlay.querySelector('#crash-btn-export')?.addEventListener('click', () => {
    try {
      const json = exportSaveBundle();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ember-survivors-rescue-${Date.now()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('已导出存档备份 JSON 文件');
    } catch {
      setStatus('导出失败，请勿清理浏览器缓存');
    }
  });

  overlay.querySelector('#crash-btn-reload')?.addEventListener('click', () => {
    window.location.reload();
  });

  overlay.querySelector('#crash-btn-dismiss')?.addEventListener('click', () => {
    crashModalShown = false;
    overlay.remove();
  });

  document.body.appendChild(overlay);
}

function installGlobalErrorGuard(): void {
  window.addEventListener('error', (event) => {
    const msg = event.error instanceof Error ? event.error.stack || event.error.message : event.message;
    // 忽略纯资源加载失败（如外部音频/图标）以免误弹崩溃框
    if (!msg && event.target && event.target !== window) return;
    showCrashRescueModal('运行错误 (window.error)', msg || '未知错误');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.stack || reason.message : String(reason ?? '未知 Promise 异常');
    showCrashRescueModal('异步异常 (unhandledrejection)', msg);
  });
}

function dismissBootLoader(): void {
  const loader = document.getElementById('boot-loader');
  if (!loader) return;
  loader.classList.add('is-done');
  window.setTimeout(() => loader.remove(), 400);
}

/**
 * 游戏入口引导
 */
function bootstrap(): void {
  installGlobalErrorGuard();
  applyGothicUiCssVars();
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiLayer = document.getElementById('ui-layer');

  if (!canvas || !uiLayer) {
    throw new Error('缺少必要的 #game-canvas 或 #ui-layer 挂载节点');
  }

  let latestHud: HudSnapshot | undefined;
  let uiManager: UIManager | undefined;

  const engine = new GameEngine(canvas, {
    onHudUpdate: (snapshot) => {
      latestHud = snapshot;
      uiManager?.updateHud(snapshot);
    },
    onLevelUpChoices: (choices) => {
      uiManager?.showUpgradeChoices(choices);
    },
    onRoomEvent: (modal) => {
      uiManager?.showRoomEventModal(modal);
    },
    onOpenLobbyModal: (kind) => {
      uiManager?.openLobbyModal(kind);
    },
    onOpenBossRush: () => {
      uiManager?.openVowPickerModal({ bossRush: true });
    },
    onPhaseChange: (phase) => {
      if (phase !== 'levelup' && phase !== 'event') {
        uiManager?.showPhaseModal(phase, latestHud);
      }
    },
    onChestOpened: (msg) => {
      uiManager?.showToast(msg);
    },
    onRequestStartNewGame: (slot) => {
      uiManager?.requestStartWithOverwriteCheck(slot);
    },
    onRequestStartRift: () => {
      uiManager?.requestStartRiftWithOverwriteCheck();
    },
    onBossRitual: (ev) => {
      uiManager?.showBossRitual(ev);
    }
  });

  uiManager = new UIManager(uiLayer, engine);
  uiManager.showPhaseModal('lobby');
  engine.startLoop();

  // 挂载暗黑哥特主视觉封面（点击任意入口即解锁移动端 AudioContext）
  const normalSave = loadAllRunSlots().normal;
  mountTitleScreen({
    resumeStage: normalSave ? normalSave.stage.stageNumber : null,
    versionLabel: 'v2.9',
    onUnlockAudio: () => {
      engine.unlockAudio();
    },
    onEnterCamp: () => {
      // 淡出露出已就绪的星烬营地
    },
    onContinueRun: () => {
      if (!engine.resumeSavedRun('normal')) {
        uiManager?.showToast('⚠ 未找到有效的普通冒险存档');
      }
    },
    onBossRush: () => {
      uiManager?.openVowPickerModal({ bossRush: true });
    }
  });

  // 首帧渲染就绪后优雅淡出黑曜石 Loading 遮罩
  window.requestAnimationFrame(() => {
    dismissBootLoader();
  });
}

bootstrap();

import './style.css';
import { applyGothicUiCssVars } from './game/assets/gothicUiAssets';
import { GameEngine } from './game/engine/GameEngine';
import type { HudSnapshot } from './game/types';
import { UIManager } from './game/ui/UIManager';

/**
 * 游戏入口引导
 */
function bootstrap(): void {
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
    }
  });

  uiManager = new UIManager(uiLayer, engine);
  uiManager.showPhaseModal('lobby');
  engine.startLoop();
}

bootstrap();

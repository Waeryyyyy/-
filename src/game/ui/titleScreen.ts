import { GOTHIC_UI_URIS } from '../assets/gothicUiAssets';
import { renderGothicIcon } from './gothicIcons';

export interface TitleScreenOptions {
  /** 存在有效普通冒险存档时显示「继续冒险」按钮及楼层摘要 */
  resumeStage?: number | null;
  versionLabel?: string;
  /** 进入营地前的音频上下文唤醒回调 */
  onUnlockAudio: () => void;
  onEnterCamp: () => void;
  onContinueRun: () => void;
  onBossRush: () => void;
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  warm: boolean;
}

/**
 * 暗黑哥特电影级主视觉封面（Title Screen）
 * - 零外链资源：复用 GOTHIC_UI_URIS 血蜡封印 / 铁梁分隔 / 玄武岩底纹
 * - 飘升余烬火花 Canvas 粒子（遵循 prefers-reduced-motion，关闭即停 RAF）
 * - 首次交互即刻唤醒 Web Audio 上下文，彻底解决 iOS / Android 自动静音限制
 */
export function mountTitleScreen(options: TitleScreenOptions): () => void {
  const existing = document.getElementById('title-screen-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'title-screen-overlay';
  overlay.className = 'title-screen-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', '暗夜星烬 主封面');

  const resumeHtml =
    options.resumeStage && options.resumeStage > 0
      ? `<button type="button" class="primary-btn title-btn btn-verdigris" id="title-btn-resume">${renderGothicIcon('star', 14)} 继续冒险（第 ${options.resumeStage} 层）</button>`
      : '';

  const versionText = options.versionLabel ?? 'v2.4';

  overlay.innerHTML = `
    <canvas class="title-ember-canvas" aria-hidden="true"></canvas>
    <div class="title-vignette" aria-hidden="true"></div>
    <div class="title-inner">
      <div class="title-crest-wrap" aria-hidden="true">
        <div class="title-crest-halo"></div>
        <img class="title-crest-seal" src="${GOTHIC_UI_URIS.waxSeal}" alt="" draggable="false" />
      </div>
      <div class="title-eyebrow">CHRONICLES OF THE ASHEN RELIQUARY</div>
      <h1 class="title-main-heading">暗夜星烬</h1>
      <div class="title-sub-heading">EMBER SURVIVORS</div>
      <div class="title-divider" aria-hidden="true"></div>
      <p class="title-tagline">熄灭之前，持火入渊</p>
      <div class="title-actions">
        <button type="button" class="primary-btn title-btn btn-wax-confirm title-btn-primary" id="title-btn-enter">踏入星烬营地</button>
        ${resumeHtml}
        <button type="button" class="primary-btn title-btn title-btn-secondary" id="title-btn-bossrush">${renderGothicIcon('sword', 14)} 星烬死斗</button>
      </div>
      <div class="title-meta-hint">${typeof window !== 'undefined' && 'ontouchstart' in window ? '轻触任意铭牌以唤醒声景' : '点击任意铭牌以唤醒声景 · 按 Enter 快速启程'}</div>
    </div>
    <div class="title-corner-ver">${versionText}</div>
    <div class="title-corner-credit">暗黑哥特像素肉鸽</div>
  `;

  document.body.appendChild(overlay);

  const canvas = overlay.querySelector<HTMLCanvasElement>('.title-ember-canvas')!;
  const ctx = canvas.getContext('2d');
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 1;
  let height = 1;
  let rafId = 0;
  let lastTs = 0;
  let disposed = false;
  const particles: EmberParticle[] = [];

  const resizeCanvas = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  const spawnParticle = (scatterY: boolean): EmberParticle => {
    const warm = Math.random() < 0.72;
    return {
      x: Math.random() * width,
      y: scatterY ? Math.random() * height : height + Math.random() * 48,
      vx: (Math.random() - 0.5) * 22,
      vy: -(24 + Math.random() * 52),
      size: warm ? 1.4 + Math.random() * 2.6 : 1.2 + Math.random() * 2.0,
      alpha: warm ? 0.35 + Math.random() * 0.6 : 0.14 + Math.random() * 0.25,
      life: 0,
      maxLife: 4.5 + Math.random() * 5.5,
      warm
    };
  };

  resizeCanvas();
  const targetCount = Math.min(68, Math.max(28, Math.floor((width * height) / 22000)));
  for (let i = 0; i < targetCount; i++) {
    particles.push(spawnParticle(true));
  }

  const drawFrame = (ts: number) => {
    if (disposed || !ctx) return;
    if (lastTs === 0) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    ctx.clearRect(0, 0, width, height);

    // 底部地牢炉火柔光（随时间微弱呼吸）
    const pulse = 0.86 + Math.sin(ts * 0.0014) * 0.14;
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 1.05,
      width * 0.04,
      width * 0.5,
      height * 0.96,
      Math.max(width, height) * 0.62
    );
    glow.addColorStop(0, `rgba(196, 86, 30, ${0.26 * pulse})`);
    glow.addColorStop(0.38, `rgba(116, 40, 22, ${0.14 * pulse})`);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // 飘升余烬火花与灰烬
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.life += dt;
      p.x += (p.vx + Math.sin(ts * 0.0012 + i) * 14) * dt;
      p.y += p.vy * dt;

      if (p.y < -24 || p.x < -30 || p.x > width + 30 || p.life >= p.maxLife) {
        particles[i] = spawnParticle(false);
        continue;
      }

      const progress = p.life / p.maxLife;
      const fade = Math.sin(Math.min(1, progress) * Math.PI);
      const curAlpha = p.alpha * fade;
      if (p.warm) {
        ctx.fillStyle = `rgba(246, 178, 86, ${curAlpha})`;
        ctx.shadowColor = 'rgba(232, 114, 42, 0.85)';
        ctx.shadowBlur = 7;
      } else {
        ctx.fillStyle = `rgba(198, 186, 168, ${curAlpha})`;
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.shadowBlur = 0;

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  const onResize = () => {
    resizeCanvas();
    if (reducedMotion) drawFrame(performance.now());
  };
  window.addEventListener('resize', onResize);
  drawFrame(performance.now());

  const dismiss = (action: () => void) => {
    if (disposed) return;
    disposed = true;
    try {
      options.onUnlockAudio();
    } catch {
      // 忽略音频解锁异常
    }
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    overlay.classList.add('is-leaving');
    action();
    window.setTimeout(() => {
      overlay.remove();
    }, 420);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (disposed) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      dismiss(options.onEnterCamp);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  overlay.querySelector('#title-btn-enter')?.addEventListener('click', () => {
    dismiss(options.onEnterCamp);
  });
  overlay.querySelector('#title-btn-resume')?.addEventListener('click', () => {
    dismiss(options.onContinueRun);
  });
  overlay.querySelector('#title-btn-bossrush')?.addEventListener('click', () => {
    dismiss(options.onBossRush);
  });

  return () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKeyDown);
    if (rafId) window.cancelAnimationFrame(rafId);
    overlay.remove();
  };
}

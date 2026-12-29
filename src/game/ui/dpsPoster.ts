/**
 * V1.5 局末「DPS 伤害构成拆解」共享视图配置 & 一键战绩海报 PNG 生成器（720×960 哥特暗金风）
 * 独立于 GameEngine 与 UI 样式表，零外部依赖；支持异步绘制高清透明底圣物图标与手机端下载。
 */
import type { HudSnapshot } from '../types';
import { getArtPass2ItemIconUri } from '../assets/artPass2Assets';
import { getArtPass3ItemIconUri } from '../assets/artPass3Assets';
import { getTechItemIconUri } from '../assets/techV4Assets';
import { getV15ItemIconUri } from '../assets/v15Assets';

export interface PosterDamageBreakdown {
  weapon: number;
  storm: number;
  fire: number;
  tech: number;
  cat: number;
  other: number;
}

export interface DamageSourceMeta {
  key: keyof PosterDamageBreakdown;
  label: string;
  color: string;
}

export const DAMAGE_SOURCE_META: DamageSourceMeta[] = [
  { key: 'weapon', label: '主武器', color: '#f4d58d' },
  { key: 'storm', label: '荒雷', color: '#7bf5ff' },
  { key: 'fire', label: '烬火', color: '#ff8e47' },
  { key: 'tech', label: '禁械', color: '#58c4ff' },
  { key: 'cat', label: '黑猫', color: '#e6b8ff' },
  { key: 'other', label: '其他', color: '#9aa7b8' }
];

/** 兼容早期未带 damageBreakdown 的快照读取 */
export function extractDamageBreakdown(hud?: HudSnapshot): PosterDamageBreakdown | null {
  const raw = (hud as (HudSnapshot & { damageBreakdown?: Partial<PosterDamageBreakdown> }) | undefined)?.damageBreakdown;
  if (!raw) return null;
  const bd: PosterDamageBreakdown = {
    weapon: Math.max(0, Math.round(raw.weapon ?? 0)),
    storm: Math.max(0, Math.round(raw.storm ?? 0)),
    fire: Math.max(0, Math.round(raw.fire ?? 0)),
    tech: Math.max(0, Math.round(raw.tech ?? 0)),
    cat: Math.max(0, Math.round(raw.cat ?? 0)),
    other: Math.max(0, Math.round(raw.other ?? 0))
  };
  const total = bd.weapon + bd.storm + bd.fire + bd.tech + bd.cat + bd.other;
  return total > 0 ? bd : null;
}

export function renderDamageBreakdownHtml(hud?: HudSnapshot): string {
  const bd = extractDamageBreakdown(hud);
  if (!bd) return '';
  const total = bd.weapon + bd.storm + bd.fire + bd.tech + bd.cat + bd.other;
  const sec = Math.max(1, hud?.elapsedSeconds ?? 1);
  const avgDps = Math.round(total / sec);
  const rows = DAMAGE_SOURCE_META.filter((m) => bd[m.key] > 0)
    .sort((a, b) => bd[b.key] - bd[a.key])
    .map((m) => {
      const val = bd[m.key];
      const pct = Math.max(1, Math.round((val / total) * 100));
      return `
        <div class="dps-row">
          <span class="dps-label" style="color:${m.color};">${m.label}</span>
          <div class="dps-bar-track"><div class="dps-bar-fill" style="width:${pct}%; background:${m.color};"></div></div>
          <span class="dps-val">${pct}% · ${val.toLocaleString()}</span>
        </div>
      `;
    })
    .join('');
  return `
    <div class="dps-panel">
      <div class="dps-head">
        <span>⚔ 伤害构成拆解</span>
        <span class="dps-total">总伤 ${total.toLocaleString()} · 均伤 ${avgDps.toLocaleString()}/s</span>
      </div>
      <div class="dps-rows">${rows}</div>
    </div>
  `;
}

function getAnyItemIconUri(itemId: string): string | null {
  return (
    getV15ItemIconUri(itemId) ??
    getTechItemIconUri(itemId) ??
    getArtPass2ItemIconUri(itemId) ??
    getArtPass3ItemIconUri(itemId)
  );
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export interface PosterInput {
  isVictory: boolean;
  endingTitle: string;
  endingColor: string;
  heroName: string;
  timeText: string;
  hud?: HudSnapshot;
}

/** 渲染 720×960 高清战绩海报 PNG 并触发下载，返回 dataURL 便于调试或预览 */
export async function generateAndDownloadRunPoster(input: PosterInput): Promise<string> {
  const W = 720;
  const H = 960;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const hud = input.hud;

  // 背景：暗夜星烬哥特渐变
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1018');
  bg.addColorStop(0.45, '#141a26');
  bg.addColorStop(1, '#0b0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 顶部星晕
  const glow = ctx.createRadialGradient(W / 2, 130, 10, W / 2, 130, 320);
  glow.addColorStop(0, input.isVictory ? 'rgba(244, 213, 141, 0.24)' : 'rgba(239, 71, 111, 0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 420);

  // 双重暗金装饰框
  ctx.strokeStyle = '#c89e4b';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 22, 22, W - 44, H - 44, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200, 158, 75, 0.38)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 32, 32, W - 64, H - 64, 10);
  ctx.stroke();

  // 标题区
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa7b8';
  ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  ctx.fillText('暗 夜 星 烬  ·  E M B E R   S U R V I V O R S', W / 2, 74);

  ctx.fillStyle = input.endingColor;
  ctx.font = 'bold 34px "Microsoft YaHei", sans-serif';
  ctx.fillText(input.endingTitle, W / 2, 126);

  const brTag = (hud as (HudSnapshot & { isBossRush?: boolean; bossRushWave?: number; bossRushTotal?: number }) | undefined);
  const heroLine = brTag?.isBossRush
    ? `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  死斗 ${brTag.bossRushWave ?? 1}/${brTag.bossRushTotal ?? 9}`
    : `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  ${
        (hud?.ascensionLevel ?? 0) > 0 ? `星蚀 ${hud!.ascensionLevel} 阶` : '标准星象'
      }`;
  ctx.fillStyle = '#d6cfc2';
  ctx.font = '600 18px "Microsoft YaHei", sans-serif';
  ctx.fillText(heroLine, W / 2, 164);

  // 4 宫格核心指标
  const stats = [
    { label: '抵达层数', value: `第 ${hud?.stageNumber ?? 1} 层`, color: '#ffe066' },
    { label: '击杀魔物', value: `${hud?.kills ?? 0}`, color: '#ff8e8e' },
    { label: '本局耗时', value: input.timeText, color: '#7bf5ff' },
    { label: '最终等级', value: `LV.${hud?.level ?? 1}`, color: '#b584ff' }
  ];
  const cardW = 152;
  const startX = (W - cardW * 4 - 16 * 3) / 2;
  stats.forEach((st, idx) => {
    const cx = startX + idx * (cardW + 16);
    const cy = 196;
    ctx.fillStyle = 'rgba(12, 16, 24, 0.85)';
    ctx.strokeStyle = 'rgba(200, 158, 75, 0.45)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, cx, cy, cardW, 76, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa7b8';
    ctx.font = '500 13px "Microsoft YaHei", sans-serif';
    ctx.fillText(st.label, cx + cardW / 2, cy + 28);
    ctx.fillStyle = st.color;
    ctx.font = 'bold 22px "Microsoft YaHei", sans-serif';
    ctx.fillText(st.value, cx + cardW / 2, cy + 58);
  });

  // 构筑标签行
  let cursorY = 304;
  const tags = (hud?.buildTags ?? []).slice(0, 5);
  if (tags.length > 0) {
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    const widths = tags.map((t) => Math.max(76, ctx.measureText(t.label).width + 26));
    const totalW = widths.reduce((a, b) => a + b, 0) + (tags.length - 1) * 10;
    let tx = (W - totalW) / 2;
    tags.forEach((t, i) => {
      const tw = widths[i];
      ctx.fillStyle = 'rgba(20, 26, 38, 0.9)';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, tx, cursorY, tw, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.fillText(t.label, tx + tw / 2, cursorY + 19);
      tx += tw + 10;
    });
    cursorY += 50;
  }

  // DPS 伤害构成拆解区块
  const bd = extractDamageBreakdown(hud);
  ctx.fillStyle = 'rgba(12, 16, 24, 0.88)';
  ctx.strokeStyle = 'rgba(123, 245, 255, 0.35)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 48, cursorY, W - 96, 242, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
  ctx.fillText('⚔ 伤害构成拆解 (DPS Breakdown)', 68, cursorY + 34);

  if (bd) {
    const total = bd.weapon + bd.storm + bd.fire + bd.tech + bd.cat + bd.other;
    const avgDps = Math.round(total / Math.max(1, hud?.elapsedSeconds ?? 1));
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8d6e5';
    ctx.font = '600 14px "Microsoft YaHei", sans-serif';
    ctx.fillText(`总伤 ${total.toLocaleString()} · 均伤 ${avgDps.toLocaleString()}/s`, W - 68, cursorY + 34);

    const sorted = DAMAGE_SOURCE_META.filter((m) => bd[m.key] > 0).sort((a, b) => bd[b.key] - bd[a.key]);
    sorted.slice(0, 6).forEach((m, idx) => {
      const val = bd[m.key];
      const pct = Math.max(1, Math.round((val / total) * 100));
      const ry = cursorY + 62 + idx * 29;
      ctx.textAlign = 'left';
      ctx.fillStyle = m.color;
      ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
      ctx.fillText(m.label, 68, ry + 13);

      const barX = 132;
      const barW = 365;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      drawRoundedRect(ctx, barX, ry, barW, 16, 6);
      ctx.fill();
      ctx.fillStyle = m.color;
      drawRoundedRect(ctx, barX, ry, Math.max(10, (barW * pct) / 100), 16, 6);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e6ecf5';
      ctx.font = '600 13px "Microsoft YaHei", sans-serif';
      ctx.fillText(`${pct}% · ${val.toLocaleString()}`, W - 68, ry + 13);
    });
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7c8799';
    ctx.font = '500 15px "Microsoft YaHei", sans-serif';
    ctx.fillText('本局无细分伤害记录（旧存档或开局即结束）', W / 2, cursorY + 130);
  }
  cursorY += 264;

  // 核心圣物图标阵列（最多展示 12 件，异步画入高清透明底 WebP）
  const upgrades = (hud?.upgrades ?? []).slice(0, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d8a6ff';
  ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
  ctx.fillText(`✦ 核心圣物 (${hud?.upgrades?.length ?? 0} 件)`, 48, cursorY + 18);
  cursorY += 32;

  const iconImgs = await Promise.all(
    upgrades.map(async (u) => {
      const uri = getAnyItemIconUri(u.id);
      return uri ? await loadImg(uri) : null;
    })
  );

  const cols = 6;
  const cell = 94;
  const gapX = (W - 96 - cols * cell) / (cols - 1);
  upgrades.forEach((u, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ix = 48 + col * (cell + gapX);
    const iy = cursorY + row * 94;
    ctx.fillStyle = 'rgba(18, 24, 34, 0.92)';
    ctx.strokeStyle = 'rgba(200, 158, 75, 0.42)';
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, ix, iy, cell, 82, 8);
    ctx.fill();
    ctx.stroke();

    const img = iconImgs[idx];
    if (img) {
      ctx.drawImage(img, ix + (cell - 48) / 2, iy + 6, 48, 48);
    } else {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(ix + cell / 2, iy + 30, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 11px "Microsoft YaHei", sans-serif';
    ctx.fillText(`${u.name.slice(0, 4)} L${u.level}`, ix + cell / 2, iy + 72);
  });

  // 底部种子与水印
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9aa7b8';
  ctx.font = '600 14px monospace';
  const seedText = hud?.runSeed || '--------';
  ctx.fillText(
    `${brTag?.isBossRush ? 'BOSS RUSH' : `SEED: ${seedText}`}${hud?.isDailyRun ? ' [DAILY]' : ''}   ·   v1.5 铸基・视听・死斗场`,
    W / 2,
    H - 54
  );

  const dataUrl = canvas.toDataURL('image/png');
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `暗夜星烬-战绩-${seedText}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    // 忽略受限环境下载异常
  }
  return dataUrl;
}

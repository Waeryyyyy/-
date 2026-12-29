/**
 * V1.5 局末「DPS 伤害构成拆解」共享视图配置 & 一键战绩海报 PNG 生成器（720×960 哥特暗金风）
 * 独立于 GameEngine 与 UI 样式表，零外部依赖；支持异步绘制高清透明底圣物图标与手机端下载。
 */
import type { HudSnapshot } from '../types';
import { getArtPass2ItemIconUri } from '../assets/artPass2Assets';
import { getArtPass3ItemIconUri } from '../assets/artPass3Assets';
import { getTechItemIconUri } from '../assets/techV4Assets';
import { getV15ItemIconUri } from '../assets/v15Assets';
import { GOTHIC_UI_URIS } from '../assets/gothicUiAssets';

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

export interface PosterInput {
  isVictory: boolean;
  endingTitle: string;
  endingColor: string;
  heroName: string;
  timeText: string;
  hud?: HudSnapshot;
  isValgothSlayer?: boolean;
}

function drawChamferedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c: number
): void {
  const ch = Math.min(c, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + ch, y);
  ctx.lineTo(x + w - ch, y);
  ctx.lineTo(x + w, y + ch);
  ctx.lineTo(x + w, y + h - ch);
  ctx.lineTo(x + w - ch, y + h);
  ctx.lineTo(x + ch, y + h);
  ctx.lineTo(x, y + h - ch);
  ctx.lineTo(x, y + ch);
  ctx.closePath();
}

/** 简易九宫格绘图：用于海报铺设锻铁铆钉古铜重框 */
function drawNineSlice(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  slice: number,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  edge: number
): void {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const cw = sw - slice * 2;
  const ch = sh - slice * 2;
  const dw = destW - edge * 2;
  const dh = destH - edge * 2;
  ctx.drawImage(img, 0, 0, slice, slice, destX, destY, edge, edge);
  ctx.drawImage(img, slice, 0, cw, slice, destX + edge, destY, dw, edge);
  ctx.drawImage(img, sw - slice, 0, slice, slice, destX + edge + dw, destY, edge, edge);
  ctx.drawImage(img, 0, slice, slice, ch, destX, destY + edge, edge, dh);
  ctx.drawImage(img, sw - slice, slice, slice, ch, destX + edge + dw, destY + edge, edge, dh);
  ctx.drawImage(img, 0, sh - slice, slice, slice, destX, destY + edge + dh, edge, edge);
  ctx.drawImage(img, slice, sh - slice, cw, slice, destX + edge, destY + edge + dh, dw, edge);
  ctx.drawImage(img, sw - slice, sh - slice, slice, slice, destX + edge + dw, destY + edge + dh, edge, edge);
}

/** 渲染 720×960 重器暗黑哥特战绩海报 PNG（教堂玄武岩 + 锻铁角铁重框 + 焦羊皮碑文 + 八芒血蜡御印） */
export async function generateAndDownloadRunPoster(input: PosterInput): Promise<string> {
  const W = 720;
  const H = 960;
  const SERIF = '"Songti SC", "STSong", "Source Han Serif SC", "Noto Serif SC", "SimSun", Georgia, serif';
  const SANS = '"Noto Sans SC", "Microsoft YaHei", sans-serif';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const hud = input.hud;

  const [stoneImg, frameImg, parchImg, waxImg, divImg] = await Promise.all([
    loadImg(GOTHIC_UI_URIS.stoneBg),
    loadImg(GOTHIC_UI_URIS.panelFrame),
    loadImg(GOTHIC_UI_URIS.parchmentBg),
    loadImg(GOTHIC_UI_URIS.waxSeal),
    loadImg(GOTHIC_UI_URIS.divider)
  ]);

  // 1. 烟熏教堂玄武岩石板平铺背景 + 烛火暗角
  ctx.fillStyle = '#141112';
  ctx.fillRect(0, 0, W, H);
  if (stoneImg) {
    const pat = ctx.createPattern(stoneImg, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
    }
  }
  const vig = ctx.createRadialGradient(W / 2, H * 0.42, 120, W / 2, H * 0.5, 620);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  vig.addColorStop(1, 'rgba(7, 5, 6, 0.82)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // 顶部星晕（真结局破晓暖金 / 常规胜利烛金 / 阵亡血蜡绯）
  const isTrueDawn = input.isVictory && input.endingColor.toLowerCase() === '#fff0a8';
  const glow = ctx.createRadialGradient(W / 2, 130, 10, W / 2, 130, 340);
  glow.addColorStop(
    0,
    isTrueDawn
      ? 'rgba(255, 236, 168, 0.28)'
      : input.isVictory
      ? 'rgba(226, 190, 118, 0.22)'
      : 'rgba(140, 35, 45, 0.28)'
  );
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 420);

  // 2. 九宫格锻铁铆钉古铜重型外框
  if (frameImg) {
    drawNineSlice(ctx, frameImg, 54, 8, 8, W - 16, H - 16, 40);
  } else {
    ctx.strokeStyle = '#8f6e3f';
    ctx.lineWidth = 4;
    drawChamferedRect(ctx, 22, 22, W - 44, H - 44, 14);
    ctx.stroke();
  }

  // 3. 衬线碑文标题区 + 锻铜铁梁分隔符
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a69986';
  ctx.font = `bold 15px ${SERIF}`;
  ctx.fillText('暗 夜 星 烬  ·  E M B E R   S U R V I V O R S', W / 2, 74);

  ctx.fillStyle = input.endingColor;
  ctx.font = `bold 34px ${SERIF}`;
  ctx.shadowColor = '#090708';
  ctx.shadowBlur = 10;
  ctx.fillText(input.endingTitle, W / 2, 124);
  ctx.shadowBlur = 0;

  if (divImg) {
    ctx.drawImage(divImg, W / 2 - 200, 134, 400, 20);
  }

  const brTag = (hud as (HudSnapshot & { isBossRush?: boolean; bossRushWave?: number; bossRushTotal?: number }) | undefined);
  const heroLine = brTag?.isBossRush
    ? `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  死斗 ${brTag.bossRushWave ?? 1}/${brTag.bossRushTotal ?? 9}`
    : `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  ${
        (hud?.ascensionLevel ?? 0) > 0 ? `星蚀 ${hud!.ascensionLevel} 阶` : '标准星象'
      }`;
  ctx.fillStyle = '#ebe2d0';
  ctx.font = `600 17px ${SANS}`;
  ctx.fillText(heroLine, W / 2, 174);

  // V1.6 【弑雷者】锻铜闪电铭牌
  const showSlayer = Boolean(input.isValgothSlayer || hud?.valgothDefeated);
  if (showSlayer) {
    const bw = 224;
    const bh = 26;
    const bx = W / 2 - bw / 2;
    const by = 184;
    ctx.fillStyle = 'rgba(42, 34, 24, 0.92)';
    ctx.strokeStyle = '#e2be76';
    ctx.lineWidth = 1.6;
    drawChamferedRect(ctx, bx, by, bw, bh, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff0b8';
    ctx.font = `bold 12px ${SERIF}`;
    ctx.fillText('⚡ 弑雷者 · VALGOTH SLAYER', W / 2, by + 17);
  }

  // 4 宫格核心指标（斜切黑曜石槽）
  const stats = [
    { label: '抵达层数', value: `第 ${hud?.stageNumber ?? 1} 层`, color: '#e2be76' },
    { label: '击杀魔物', value: `${hud?.kills ?? 0}`, color: '#d96e75' },
    { label: '本局耗时', value: input.timeText, color: '#9ac5cc' },
    { label: '最终等级', value: `LV.${hud?.level ?? 1}`, color: '#c4a6d8' }
  ];
  const cardW = 148;
  const startX = (W - cardW * 4 - 14 * 3) / 2;
  const cardY = showSlayer ? 222 : 198;
  stats.forEach((st, idx) => {
    const cx = startX + idx * (cardW + 14);
    ctx.fillStyle = 'rgba(18, 14, 14, 0.9)';
    ctx.strokeStyle = 'rgba(143, 110, 63, 0.72)';
    ctx.lineWidth = 1.5;
    drawChamferedRect(ctx, cx, cardY, cardW, 74, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a69986';
    ctx.font = `500 13px ${SANS}`;
    ctx.fillText(st.label, cx + cardW / 2, cardY + 26);
    ctx.fillStyle = st.color;
    ctx.font = `bold 22px ${SERIF}`;
    ctx.fillText(st.value, cx + cardW / 2, cardY + 57);
  });

  // 构筑标签行（斜切铜铁铭牌，零圆角）
  let cursorY = cardY + 90;
  const tags = (hud?.buildTags ?? []).slice(0, 5);
  if (tags.length > 0) {
    ctx.font = `bold 13px ${SANS}`;
    const widths = tags.map((t) => Math.max(76, ctx.measureText(t.label).width + 24));
    const totalW = widths.reduce((a, b) => a + b, 0) + (tags.length - 1) * 10;
    let tx = (W - totalW) / 2;
    tags.forEach((t, i) => {
      const tw = widths[i];
      ctx.fillStyle = 'rgba(26, 21, 18, 0.94)';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 1.4;
      drawChamferedRect(ctx, tx, cursorY, tw, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.fillText(t.label, tx + tw / 2, cursorY + 18);
      tx += tw + 10;
    });
    cursorY += 42;
  }

  // DPS 伤害构成拆解区块（焦烟羊皮卷轴底）
  const bd = extractDamageBreakdown(hud);
  if (parchImg) {
    const pPat = ctx.createPattern(parchImg, 'repeat');
    ctx.fillStyle = pPat ?? 'rgba(36, 28, 23, 0.92)';
  } else {
    ctx.fillStyle = 'rgba(36, 28, 23, 0.92)';
  }
  drawChamferedRect(ctx, 50, cursorY, W - 100, 238, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(184, 144, 78, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2be76';
  ctx.font = `bold 18px ${SERIF}`;
  ctx.fillText('⚔ 伤害构成拆解 (DPS Breakdown)', 72, cursorY + 34);

  if (bd) {
    const total = bd.weapon + bd.storm + bd.fire + bd.tech + bd.cat + bd.other;
    const avgDps = Math.round(total / Math.max(1, hud?.elapsedSeconds ?? 1));
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d8cbb4';
    ctx.font = `600 13px ${SANS}`;
    ctx.fillText(`总伤 ${total.toLocaleString()} · 均伤 ${avgDps.toLocaleString()}/s`, W - 72, cursorY + 34);

    const sorted = DAMAGE_SOURCE_META.filter((m) => bd[m.key] > 0).sort((a, b) => bd[b.key] - bd[a.key]);
    sorted.slice(0, 6).forEach((m, idx) => {
      const val = bd[m.key];
      const pct = Math.max(1, Math.round((val / total) * 100));
      const ry = cursorY + 60 + idx * 28;
      ctx.textAlign = 'left';
      ctx.fillStyle = m.color;
      ctx.font = `bold 14px ${SANS}`;
      ctx.fillText(m.label, 72, ry + 13);

      const barX = 136;
      const barW = 356;
      ctx.fillStyle = 'rgba(10, 8, 8, 0.68)';
      drawChamferedRect(ctx, barX, ry, barW, 15, 3);
      ctx.fill();
      ctx.fillStyle = m.color;
      drawChamferedRect(ctx, barX, ry, Math.max(10, (barW * pct) / 100), 15, 3);
      ctx.fill();

      ctx.textAlign = 'right';
      ctx.fillStyle = '#ebe2d0';
      ctx.font = `600 13px ${SANS}`;
      ctx.fillText(`${pct}% · ${val.toLocaleString()}`, W - 72, ry + 13);
    });
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a69986';
    ctx.font = `500 15px ${SANS}`;
    ctx.fillText('本局无细分伤害记录（旧存档或开局即结束）', W / 2, cursorY + 128);
  }
  cursorY += 256;

  // 核心圣物图标阵列（最多展示 12 件，黑曜石凹槽）
  const upgrades = (hud?.upgrades ?? []).slice(0, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2be76';
  ctx.font = `bold 17px ${SERIF}`;
  ctx.fillText(`✦ 契约圣物 (${hud?.upgrades?.length ?? 0} 件)`, 52, cursorY + 18);
  cursorY += 30;

  const iconImgs = await Promise.all(
    upgrades.map(async (u) => {
      const uri = getAnyItemIconUri(u.id);
      return uri ? await loadImg(uri) : null;
    })
  );

  const cols = 6;
  const cell = 92;
  const gapX = (W - 104 - cols * cell) / (cols - 1);
  upgrades.forEach((u, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ix = 52 + col * (cell + gapX);
    const iy = cursorY + row * 92;
    ctx.fillStyle = 'rgba(18, 14, 14, 0.92)';
    ctx.strokeStyle = 'rgba(143, 110, 63, 0.6)';
    ctx.lineWidth = 1.4;
    drawChamferedRect(ctx, ix, iy, cell, 80, 5);
    ctx.fill();
    ctx.stroke();

    const img = iconImgs[idx];
    if (img) {
      ctx.drawImage(img, ix + (cell - 48) / 2, iy + 6, 48, 48);
    } else {
      ctx.fillStyle = '#382f28';
      ctx.beginPath();
      ctx.arc(ix + cell / 2, iy + 30, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ebe2d0';
    ctx.font = `600 11px ${SANS}`;
    ctx.fillText(`${u.name.slice(0, 4)} L${u.level}`, ix + cell / 2, iy + 70);
  });

  // 右下角压盖八芒碎星余烬血蜡封印御印
  if (waxImg) {
    ctx.drawImage(waxImg, W - 152, H - 156, 94, 94);
  }

  // 底部种子与水印
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a69986';
  ctx.font = `600 13px monospace`;
  const seedText = hud?.runSeed || '--------';
  ctx.fillText(
    `${brTag?.isBossRush ? 'BOSS RUSH' : `SEED: ${seedText}`}${hud?.isDailyRun ? ' [DAILY]' : ''}   ·   v1.7 沉钟铸铁版`,
    W / 2,
    H - 58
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

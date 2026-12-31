/**
 * V1.5 局末「DPS 伤害构成拆解」共享视图配置 & 一键战绩海报 PNG 生成器（720×960 哥特暗金风）
 * 独立于 GameEngine 与 UI 样式表，零外部依赖；支持异步绘制高清透明底圣物图标与手机端下载。
 */
import type { HudSnapshot } from '../types';
import { getArtPass2ItemIconUri } from '../assets/artPass2Assets';
import { getArtPass3ItemIconUri } from '../assets/artPass3Assets';
import { getTechItemIconUri } from '../assets/techV4Assets';
import { getV15ItemIconUri } from '../assets/v15Assets';
import { getV22ItemIconUri } from '../assets/v22RelicIcons';
import { getHeroPortraitUri } from '../assets/heroPortraitsV27Assets';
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
        <span>伤害构成拆解</span>
        <span class="dps-total">总伤 ${total.toLocaleString()} · 均伤 ${avgDps.toLocaleString()}/s</span>
      </div>
      <div class="dps-rows">${rows}</div>
    </div>
  `;
}

function getAnyItemIconUri(itemId: string): string | null {
  return (
    getV22ItemIconUri(itemId) ??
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
  heroId?: string;
  heroName: string;
  timeText: string;
  hud?: HudSnapshot;
  isValgothSlayer?: boolean;
  crestUri?: string;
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

  const heroPortraitUri = input.heroId ? getHeroPortraitUri(input.heroId) : undefined;
  const [stoneImg, frameImg, parchImg, waxImg, divImg, portraitImg, crestImg] = await Promise.all([
    loadImg(GOTHIC_UI_URIS.stoneBg),
    loadImg(GOTHIC_UI_URIS.panelFrame),
    loadImg(GOTHIC_UI_URIS.parchmentBg),
    loadImg(GOTHIC_UI_URIS.waxSeal),
    loadImg(GOTHIC_UI_URIS.divider),
    heroPortraitUri ? loadImg(heroPortraitUri) : Promise.resolve(null),
    input.crestUri ? loadImg(input.crestUri) : Promise.resolve(null)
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

  // 3. 衬线碑文抬头区（V2.8 左侧嵌入暗黑哥特英雄半身肖像）+ 锻铜铁梁分隔符
  const showSlayer = Boolean(input.isValgothSlayer || hud?.valgothDefeated);
  const brTag = (hud as (HudSnapshot & { isBossRush?: boolean; bossRushWave?: number; bossRushTotal?: number }) | undefined);
  const heroLine = brTag?.isBossRush
    ? `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  死斗 ${brTag.bossRushWave ?? 1}/${brTag.bossRushTotal ?? 9}`
    : `${input.heroName}  ·  ${hud?.activeVow?.name ?? '无誓之誓'}  ·  ${
        (hud?.ascensionLevel ?? 0) > 0 ? `星蚀 ${hud!.ascensionLevel} 阶` : '标准星象'
      }`;

  if (portraitImg) {
    const px = 56;
    const py = 54;
    const ps = 104;
    ctx.fillStyle = '#151319';
    drawChamferedRect(ctx, px - 4, py - 4, ps + 8, ps + 8, 9);
    ctx.fill();
    ctx.save();
    drawChamferedRect(ctx, px, py, ps, ps, 7);
    ctx.clip();
    ctx.drawImage(portraitImg, px, py, ps, ps);
    ctx.restore();
    ctx.strokeStyle = isTrueDawn ? '#fff0a8' : '#e2be76';
    ctx.lineWidth = 2.4;
    drawChamferedRect(ctx, px - 2, py - 2, ps + 4, ps + 4, 8);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(26, 21, 27, 0.9)';
    ctx.lineWidth = 1.2;
    drawChamferedRect(ctx, px + 1, py + 1, ps - 2, ps - 2, 6);
    ctx.stroke();

    ctx.textAlign = 'left';
    const tx = px + ps + 22;
    ctx.fillStyle = '#a69986';
    ctx.font = `bold 13px ${SERIF}`;
    ctx.fillText('暗 夜 星 烬  ·  E M B E R   S U R V I V O R S', tx, 78);

    ctx.fillStyle = input.endingColor;
    ctx.font = `bold 31px ${SERIF}`;
    ctx.shadowColor = '#090708';
    ctx.shadowBlur = 10;
    ctx.fillText(input.endingTitle, tx, 118);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ebe2d0';
    ctx.font = `600 15px ${SANS}`;
    ctx.fillText(heroLine, tx, 148);

    if (showSlayer) {
      const bw = 204;
      const bh = 22;
      ctx.fillStyle = 'rgba(42, 34, 24, 0.92)';
      ctx.strokeStyle = '#e2be76';
      ctx.lineWidth = 1.4;
      drawChamferedRect(ctx, tx, 158, bw, bh, 5);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff0b8';
      ctx.font = `bold 11px ${SERIF}`;
      ctx.fillText('弑雷者 · VALGOTH SLAYER', tx + bw / 2, 173);
    }
    if (divImg) {
      ctx.drawImage(divImg, W / 2 - 210, 182, 420, 16);
    }
  } else {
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

    ctx.fillStyle = '#ebe2d0';
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(heroLine, W / 2, 174);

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
      ctx.fillText('弑雷者 · VALGOTH SLAYER', W / 2, by + 17);
    }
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
  const cardY = portraitImg ? 206 : showSlayer ? 222 : 198;
  ctx.textAlign = 'center';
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

  // V2.8 核心协同高亮徽章区 + 普通构筑标签行
  let cursorY = cardY + 88;
  const allTags = hud?.buildTags ?? [];
  const synergyTags = allTags.filter((t) => t.kind === 'synergy').slice(0, 4);
  const regularTags = allTags.filter((t) => t.kind !== 'synergy').slice(0, 4);
  const drawTagRow = (rowTags: typeof allTags, rowH: number, isSyn: boolean) => {
    if (rowTags.length === 0) return;
    ctx.font = `bold ${isSyn ? 12.5 : 12}px ${SANS}`;
    ctx.textAlign = 'center';
    const labels = rowTags.map((t) => (isSyn ? `✦ ${t.label}` : t.label));
    const widths = labels.map((lb) => Math.max(78, ctx.measureText(lb).width + 24));
    const totalW = widths.reduce((a, b) => a + b, 0) + (rowTags.length - 1) * 10;
    let tx = (W - totalW) / 2;
    rowTags.forEach((t, i) => {
      const tw = widths[i];
      ctx.fillStyle = isSyn ? 'rgba(56, 40, 18, 0.94)' : 'rgba(26, 21, 18, 0.94)';
      ctx.strokeStyle = isSyn ? '#f0c869' : t.color;
      ctx.lineWidth = isSyn ? 1.8 : 1.3;
      drawChamferedRect(ctx, tx, cursorY, tw, rowH, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isSyn ? '#fff0b8' : t.color;
      ctx.fillText(labels[i], tx + tw / 2, cursorY + rowH - 7);
      tx += tw + 10;
    });
    cursorY += rowH + 10;
  };
  drawTagRow(synergyTags, 26, true);
  drawTagRow(regularTags, 24, false);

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
  ctx.fillText('伤害构成拆解 (DPS Breakdown)', 72, cursorY + 34);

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

  // 核心圣物图标阵列（V2.8 优先置顶镀金遗物、全唯一制移除 L1、镀金暗金双边+皇冠角标）
  const rawUpgrades = hud?.upgrades ?? [];
  const sortedUpgrades = [...rawUpgrades].sort((a, b) => Number(Boolean(b.gilded)) - Number(Boolean(a.gilded)));
  const upgrades = sortedUpgrades.slice(0, 12);
  const gildedCount = rawUpgrades.filter((u) => u.gilded).length;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2be76';
  ctx.font = `bold 16.5px ${SERIF}`;
  ctx.fillText(
    `✦ 契约圣物 (${rawUpgrades.length} 件${gildedCount > 0 ? ` · 镀金 ${gildedCount}` : ''})`,
    52,
    cursorY + 16
  );
  cursorY += 26;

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
    const iy = cursorY + row * 90;
    const isGilded = Boolean(u.gilded);
    ctx.fillStyle = isGilded ? 'rgba(42, 30, 14, 0.94)' : 'rgba(18, 14, 14, 0.92)';
    ctx.strokeStyle = isGilded ? '#f3c86b' : 'rgba(143, 110, 63, 0.6)';
    ctx.lineWidth = isGilded ? 2.0 : 1.4;
    drawChamferedRect(ctx, ix, iy, cell, 78, 5);
    ctx.fill();
    ctx.stroke();
    if (isGilded) {
      ctx.strokeStyle = 'rgba(255, 228, 148, 0.45)';
      ctx.lineWidth = 1;
      drawChamferedRect(ctx, ix + 3, iy + 3, cell - 6, 72, 3);
      ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffe082';
      ctx.font = `bold 12px ${SERIF}`;
      ctx.fillText('✦', ix + cell - 6, iy + 15);
    }

    const img = iconImgs[idx];
    if (img) {
      ctx.drawImage(img, ix + (cell - 48) / 2, iy + 5, 48, 48);
    } else {
      ctx.fillStyle = '#382f28';
      ctx.beginPath();
      ctx.arc(ix + cell / 2, iy + 29, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = isGilded ? '#fff0b8' : '#ebe2d0';
    ctx.font = `600 11px ${SANS}`;
    const label = u.name.length > 5 ? u.name.slice(0, 5) : u.name;
    ctx.fillText(label, ix + cell / 2, iy + 68);
  });

  // 右下角压盖残钟圣所火漆印玺纹章（优先 crest_ember_seal，兜底 waxSeal）
  const sealToDraw = crestImg ?? waxImg;
  if (sealToDraw) {
    ctx.drawImage(sealToDraw, W - 150, H - 150, 92, 92);
  }

  // 底部种子与水印
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a69986';
  ctx.font = `600 13px monospace`;
  const seedText = hud?.runSeed || '--------';
  ctx.fillText(
    `${brTag?.isBossRush ? 'BOSS RUSH' : `SEED: ${seedText}`}${hud?.isDailyRun ? ' [DAILY]' : ''}   ·   v2.9 暗夜星烬`,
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

/**
 * V2.2 暗黑哥特单色 SVG 印章库（28 枚）+ Canvas 矢量房间印章
 * - 总文件体积 < 8 KB，继承 currentColor，任意 DPR 锐利
 * - 零随机调用、零 DOM 依赖、ctx.save/restore 严格闭合
 */

export type GothicIconId =
  | 'ember'
  | 'heart'
  | 'skull'
  | 'sanity'
  | 'fish'
  | 'key'
  | 'lightning'
  | 'shield'
  | 'sword'
  | 'crit'
  | 'speed'
  | 'cat'
  | 'crown'
  | 'star'
  | 'recycle'
  | 'lock'
  | 'vault'
  | 'boss'
  | 'shop'
  | 'shrine'
  | 'altar'
  | 'treasure'
  | 'secret'
  | 'cursed'
  | 'haunt'
  | 'alignment'
  | 'gild'
  | 'compass';

export const GOTHIC_ICON_PATHS: Record<GothicIconId, string> = {
  ember: '<path d="M12 3c2.4 3.1 5 5.4 5 9.2a5 5 0 0 1-10 0c0-2.1 1-3.8 2.2-5.1.1 1.4.8 2.3 1.7 2.8-.2-2.6.2-4.8 1.1-6.9z"/><path d="M12 18.2a2.2 2.2 0 0 0 2.1-2.2c0-1.2-.8-2.2-2.1-3.5-1.3 1.3-2.1 2.3-2.1 3.5a2.2 2.2 0 0 0 2.1 2.2z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10.2A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 7 3c0 5.7-7 10.2-7 10.2z"/><path d="M12 8.8v5.5M9.5 11.5h5"/>',
  skull: '<path d="M7 15.5V12a5 5 0 0 1 10 0v3.5l-1.8 1.5v2h-6.4v-2L7 15.5z"/><circle cx="9.8" cy="12" r="1.2"/><circle cx="14.2" cy="12" r="1.2"/><path d="M12 14l-.9 1.6h1.8L12 14z"/>',
  sanity: '<path d="M2.8 12s3.5-5.5 9.2-5.5 9.2 5.5 9.2 5.5-3.5 5.5-9.2 5.5S2.8 12 2.8 12z"/><circle cx="12" cy="12" r="2.6"/><path d="M12 4.2v1.6M12 18.2v1.6"/>',
  fish: '<path d="M16.5 12c-2.2-3.4-6.4-4.2-9.8-2.6L4 7.5v9l2.7-1.9c3.4 1.6 7.6.8 9.8-2.6z"/><path d="M16.5 12l3.5-2.8v5.6L16.5 12z"/><circle cx="9.5" cy="11.2" r=".9"/>',
  key: '<circle cx="8.2" cy="12" r="3.6"/><path d="M11.8 12H20M17 12v3M19.5 12v2.4"/>',
  lightning: '<path d="M13.2 2.8L5.5 13h5.3l-.9 8.2L18.5 11h-5.3l0-8.2z"/>',
  shield: '<path d="M12 3l7 3v5.4c0 4.6-2.9 8.1-7 9.6-4.1-1.5-7-5-7-9.6V6l7-3z"/><path d="M12 7v9.5M8.8 11h6.4"/>',
  sword: '<path d="M18.8 4.2l1 1-9.6 9.6-2-2 9.6-9.6zM6.5 14.2l3.3 3.3M5 19l3.1-3.1"/>',
  crit: '<path d="M12 2.8l2.2 6.2L20.5 11l-5.3 3.8 1.6 6.4L12 17.6 7.2 21.2l1.6-6.4L3.5 11l6.3-2L12 2.8z"/>',
  speed: '<path d="M4 13l5-5h4l-3 3h10M7 17l3-3h6"/>',
  cat: '<path d="M6 10V5l3.5 3h5L18 5v5c0 4.2-2.6 8-6 8s-6-3.8-6-8z"/><circle cx="9.8" cy="11.5" r=".9"/><circle cx="14.2" cy="11.5" r=".9"/><path d="M11 13.8l1 .8 1-.8"/>',
  crown: '<path d="M4 17l1.5-9 4.2 4L12 6l2.3 6 4.2-4L20 17H4z"/><path d="M4.5 19.5h15"/>',
  star: '<path d="M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5 12 3z"/>',
  recycle: '<path d="M7 9l2.5-4h5L17 9M17 15l-2.5 4h-5L7 15M4.5 12l2.5-3M19.5 12L17 15"/>',
  lock: '<rect x="6.5" y="10.5" width="11" height="9" rx="1.5"/><path d="M8.8 10.5V7.8a3.2 3.2 0 0 1 6.4 0v2.7M12 14v2.5"/>',
  vault: '<rect x="4.5" y="6" width="15" height="13" rx="1.5"/><path d="M4.5 10h15M8.5 6v13M15.5 6v13"/><circle cx="12" cy="14.2" r="1.4"/>',
  boss: '<path d="M12 3l2.2 3.2 3.8-1.2-1 4 3 2.5-3 2.5 1 4-3.8-1.2L12 20l-2.2-3.2L6 18l1-4-3-2.5 3-2.5-1-4 3.8 1.2L12 3z"/><circle cx="12" cy="11.5" r="2.2"/>',
  shop: '<path d="M12 4v16M7 20h10M5.5 8h13"/><path d="M6.5 8l-2.2 5a2.5 2.5 0 0 0 4.4 0L6.5 8zM17.5 8l-2.2 5a2.5 2.5 0 0 0 4.4 0L17.5 8z"/>',
  shrine: '<path d="M12 3v18M8 8h8M7 21h10M9 12h6"/>',
  altar: '<path d="M12 4c1.2 1.8 2 2.9 2 4.2a2 2 0 0 1-4 0c0-1.3.8-2.4 2-4.2z"/><path d="M8.5 12h7l-.8 8h-5.4l-.8-8zM6 20h12"/>',
  treasure: '<path d="M4.5 10.5A3.5 3.5 0 0 1 8 7h8a3.5 3.5 0 0 1 3.5 3.5V19h-15v-8.5z"/><path d="M4.5 12h15M10.5 12h3v2.6h-3z"/>',
  secret: '<path d="M3.5 12s3.5-5 8.5-5 8.5 5 8.5 5-3.5 5-8.5 5-8.5-5-8.5-5z"/><path d="M12 9.5l1.6 2.5-1.6 2.5-1.6-2.5z"/><path d="M5 5l14 14"/>',
  cursed: '<path d="M12 3.2c2.5 3.8 5.2 7 5.2 10.4a5.2 5.2 0 0 1-10.4 0C6.8 10.2 9.5 7 12 3.2z"/><path d="M12 10.5v5M9.8 12.6h4.4"/>',
  haunt: '<path d="M12 4a6.5 6.5 0 0 0-6.5 6.5V19l2.2-1.8 2.1 1.8 2.2-1.8 2.2 1.8 2.1-1.8 2.2 1.8v-8.5A6.5 6.5 0 0 0 12 4z"/><circle cx="9.6" cy="10.8" r="1"/><circle cx="14.4" cy="10.8" r="1"/>',
  alignment: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M12 7.5l3.2 4.5-3.2 4.5-3.2-4.5z"/>',
  gild: '<path d="M5 18l1.6-8L10 13l2-6 2 6 3.4-3L19 18H5z"/><path d="M6.5 20.5h11M12 3v2"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5 5.5-2.1z"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>'
};

export function renderGothicIcon(
  id: GothicIconId,
  size = 16,
  className = ''
): string {
  const path = GOTHIC_ICON_PATHS[id] ?? GOTHIC_ICON_PATHS.star;
  const cls = className ? `gothic-svg-icon ${className}` : 'gothic-svg-icon';
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

const EMOJI_TO_ICON: ReadonlyArray<[RegExp, GothicIconId]> = [
  [/🕯️?/g, 'altar'],
  [/❤️?|♥️?/g, 'heart'],
  [/💀|☠️?/g, 'skull'],
  [/🐟/g, 'fish'],
  [/🔑/g, 'key'],
  [/⚡/g, 'lightning'],
  [/🛡️?|⛨/g, 'shield'],
  [/🐾/g, 'cat'],
  [/♻️?/g, 'recycle'],
  [/🔒|🚫/g, 'lock'],
  [/✦|✨|❄️?/g, 'star'],
  [/👑|🏰/g, 'crown'],
  [/⚠️?/g, 'haunt'],
  [/🔥/g, 'ember'],
  [/🧭|🎮/g, 'compass'],
  [/⚔️?/g, 'sword'],
  [/👁️?|🔮/g, 'sanity'],
  [/🌟/g, 'gild'],
  [/📜|🔔/g, 'shrine'],
  [/⚖️?/g, 'shop'],
  [/🩸/g, 'cursed'],
  [/⚙️?|⏳|🖥️?/g, 'alignment'],
  [/🌌|🌑/g, 'haunt'],
  [/🌊/g, 'speed'],
  [/🕸️?|⛓️?/g, 'vault'],
  [/🎁|📤|📥|💾/g, 'treasure'],
  [/🔊/g, 'star'],
  [/💎/g, 'gild'],
  [/👥|🏆/g, 'crown'],
  [/📖/g, 'shrine'],
  [/⌨️?/g, 'compass'],
  [/🧪/g, 'sanity'],
  [/⚒️?/g, 'sword'],
  [/🔓/g, 'key'],
  [/🦋|🌅/g, 'star'],
  [/🔭/g, 'compass'],
  [/📸/g, 'sanity'],
  [/🏕️?/g, 'altar']
];

/** 保守替换已知高频原生彩色 Emoji 为单色哥特 SVG 印章 */
export function replaceCommonEmojisWithSvg(html: string, size = 14): string {
  if (!html) return html;
  let out = html;
  for (let i = 0; i < EMOJI_TO_ICON.length; i++) {
    const [re, id] = EMOJI_TO_ICON[i];
    out = out.replace(re, () => renderGothicIcon(id, size));
  }
  return out;
}

/** 供 Canvas 小地图与 Tab 全图绘制锋利矢量房间印章 */
export function drawGothicRoomGlyph(
  ctx: CanvasRenderingContext2D,
  type: string,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  const r = size * 0.48;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.1, size * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'boss') {
    // 骷髅头印章
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.62, Math.PI, 0, false);
    ctx.lineTo(r * 0.56, r * 0.36);
    ctx.lineTo(r * 0.3, r * 0.72);
    ctx.lineTo(-r * 0.3, r * 0.72);
    ctx.lineTo(-r * 0.56, r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#151319';
    ctx.beginPath();
    ctx.arc(-r * 0.24, -r * 0.08, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.24, -r * 0.08, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'vault') {
    // 宝库锁链菱印
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r * 0.82);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'shop') {
    // 商店天平
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, -r * 0.35);
    ctx.lineTo(r * 0.7, -r * 0.35);
    ctx.moveTo(0, -r * 0.68);
    ctx.lineTo(0, r * 0.68);
    ctx.moveTo(-r * 0.45, r * 0.68);
    ctx.lineTo(r * 0.45, r * 0.68);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-r * 0.62, r * 0.18, r * 0.22, 0, Math.PI);
    ctx.arc(r * 0.62, r * 0.18, r * 0.22, 0, Math.PI);
    ctx.stroke();
  } else if (type === 'cat_den') {
    // 猫窝爪印
    ctx.beginPath();
    ctx.ellipse(0, r * 0.26, r * 0.38, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.46, -r * 0.16, r * 0.16, 0, Math.PI * 2);
    ctx.arc(-r * 0.16, -r * 0.42, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.16, -r * 0.42, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.46, -r * 0.16, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'altar') {
    // 祭坛烛台
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, r * 0.68);
    ctx.lineTo(r * 0.52, r * 0.68);
    ctx.moveTo(0, r * 0.68);
    ctx.lineTo(0, -r * 0.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.quadraticCurveTo(r * 0.38, -r * 0.35, 0, -r * 0.05);
    ctx.quadraticCurveTo(-r * 0.38, -r * 0.35, 0, -r * 0.85);
    ctx.fill();
  } else if (type === 'shrine' || type === 'observatory') {
    // 圣坛星十字
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.lineTo(0, r * 0.82);
    ctx.moveTo(-r * 0.58, -r * 0.12);
    ctx.lineTo(r * 0.58, -r * 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.12, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'treasure') {
    // 宝箱
    ctx.strokeRect(-r * 0.68, -r * 0.45, r * 1.36, r * 1.0);
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.04);
    ctx.lineTo(r * 0.68, -r * 0.04);
    ctx.stroke();
    ctx.fillRect(-r * 0.16, -r * 0.16, r * 0.32, r * 0.3);
  } else if (type === 'secret') {
    // 隐藏裂眼
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, 0);
    ctx.quadraticCurveTo(0, -r * 0.66, r * 0.78, 0);
    ctx.quadraticCurveTo(0, r * 0.66, -r * 0.78, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'cursed') {
    // 诅咒血印
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.84);
    ctx.quadraticCurveTo(r * 0.68, r * 0.02, 0, r * 0.78);
    ctx.quadraticCurveTo(-r * 0.68, r * 0.02, 0, -r * 0.84);
    ctx.fill();
  } else {
    // 默认菱星印记
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.56, 0);
    ctx.lineTo(0, r * 0.56);
    ctx.lineTo(-r * 0.56, 0);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

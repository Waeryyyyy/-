// 第 2~9 层 V4 侧墙与前景残墙素材懒加载门面
import type { ExtraThemeV4Id } from './themeV4Assets';

export type ThemeWallV4Kind = 'side_wall' | 'fg_full';

const themeWallsV4Cache = new Map<string, HTMLImageElement>();
let loadPromise: Promise<void> | null = null;
let loaded = false;

/** 异步按需拉取第 2~9 层 V4 侧墙分块（幂等；离线单文件包自动内联） */
export function ensureThemeWallsV4Loaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (loadPromise) return loadPromise;
  if (typeof Image === 'undefined') return Promise.resolve();
  loadPromise = import('./themeWallsV4Data')
    .then(({ THEME_WALLS_V4_DATA }) => {
      (Object.keys(THEME_WALLS_V4_DATA) as ExtraThemeV4Id[]).forEach((theme) => {
        (Object.keys(THEME_WALLS_V4_DATA[theme]) as ThemeWallV4Kind[]).forEach((kind) => {
          const key = `${theme}:${kind}`;
          if (themeWallsV4Cache.has(key)) return;
          const img = new Image();
          img.decoding = 'async';
          img.src = THEME_WALLS_V4_DATA[theme][kind];
          themeWallsV4Cache.set(key, img);
        });
      });
      loaded = true;
    })
    .catch(() => {
      loadPromise = null;
    });
  return loadPromise;
}

export function preloadThemeWallsV4Assets(): void {
  void ensureThemeWallsV4Loaded();
}

export function getThemeWallV4Image(
  theme: ExtraThemeV4Id,
  kind: ThemeWallV4Kind
): HTMLImageElement | null {
  if (!loaded && !loadPromise) void ensureThemeWallsV4Loaded();
  const img = themeWallsV4Cache.get(`${theme}:${kind}`);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return img;
}

// 第 2~9 层（寒霜骨牢 / 深渊魔殿 / 群星裂隙 / 潮汐回廊 / 沉眠之茧 / 逆星观测穹顶 / 忘却钟楼 / 母神梦核）V4 美术素材懒加载门面
export type ExtraThemeV4Id = 'ossuary' | 'abyss' | 'rift' | 'tide' | 'cocoon' | 'observatory' | 'belfry' | 'dreamcore';
export type ThemeV4Kind = 'floor_tile' | 'frame' | 'prop_pillar' | 'door_arch' | 'floor_seal';

const imgCache: Partial<Record<string, HTMLImageElement>> = {};
const patternCache = new Map<string, { ctx: CanvasRenderingContext2D; pattern: CanvasPattern }>();
let loadPromise: Promise<void> | null = null;
let loaded = false;

export function isExtraThemeV4(theme: string): theme is ExtraThemeV4Id {
  return (
    theme === 'ossuary' ||
    theme === 'abyss' ||
    theme === 'rift' ||
    theme === 'tide' ||
    theme === 'cocoon' ||
    theme === 'observatory' ||
    theme === 'belfry' ||
    theme === 'dreamcore'
  );
}

/** 异步按需拉取第 2~9 层 V4 主题素材分块（幂等；单文件离线包内会自动内联为 Promise.resolve） */
export function ensureThemeV4Loaded(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (loadPromise) return loadPromise;
  if (typeof Image === 'undefined') return Promise.resolve();
  loadPromise = import('./themeV4Data')
    .then(({ THEME_V4_URIS }) => {
      (Object.keys(THEME_V4_URIS) as ExtraThemeV4Id[]).forEach((theme) => {
        (Object.keys(THEME_V4_URIS[theme]) as ThemeV4Kind[]).forEach((kind) => {
          const cacheKey = `${theme}_${kind}`;
          if (imgCache[cacheKey]) return;
          const img = new Image();
          img.decoding = 'async';
          img.src = THEME_V4_URIS[theme][kind];
          imgCache[cacheKey] = img;
        });
      });
      loaded = true;
    })
    .catch(() => {
      loadPromise = null;
    });
  return loadPromise;
}

export function preloadThemeV4Assets(): void {
  void ensureThemeV4Loaded();
}

export function getThemeV4Image(theme: ExtraThemeV4Id, kind: ThemeV4Kind): HTMLImageElement | null {
  if (!loaded && !loadPromise) void ensureThemeV4Loaded();
  const img = imgCache[`${theme}_${kind}`];
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return img;
}

export function getThemeV4FloorPattern(ctx: CanvasRenderingContext2D, theme: ExtraThemeV4Id): CanvasPattern | null {
  const img = getThemeV4Image(theme, 'floor_tile');
  if (!img) return null;
  const cached = patternCache.get(theme);
  if (cached && cached.ctx === ctx) return cached.pattern;
  const created = ctx.createPattern(img, 'repeat');
  if (!created) return null;
  if (typeof DOMMatrix !== 'undefined' && typeof created.setTransform === 'function') {
    // 512x512 高清无缝地砖按 0.58 缩放平铺，与第 1 层幽暗石窟保持完全一致的石板尺度与锐度
    created.setTransform(new DOMMatrix().scale(0.58, 0.58));
  }
  patternCache.set(theme, { ctx, pattern: created });
  return created;
}

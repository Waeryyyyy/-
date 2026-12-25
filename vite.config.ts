import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    open: false
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        // 拆出 pixi 渲染库与内联像素素材库，降低游戏逻辑更新时的缓存失效范围
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/node_modules/pixi.js/') || normalized.includes('/node_modules/@pixi/')) {
            return 'vendor-pixi';
          }
          if (normalized.includes('/src/game/assets/')) {
            return 'game-assets';
          }
          return undefined;
        }
      }
    }
  }
});

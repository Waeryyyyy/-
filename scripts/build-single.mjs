import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function buildSingleHtml() {
  const result = await esbuild.build({
    entryPoints: [resolve(rootDir, 'src/main.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    outdir: resolve(rootDir, 'dist-single'),
    write: false,
    loader: {
      '.css': 'css'
    }
  });

  let jsCode = '';
  let cssCode = '';

  for (const file of result.outputFiles) {
    if (file.path.endsWith('.js')) {
      jsCode += file.text;
    } else if (file.path.endsWith('.css')) {
      cssCode += file.text;
    }
  }

  // 完整匹配并移除外网字体 @import（URL 内含分号 wght@500;700;900，必须按引号边界匹配）
  cssCode = cssCode.replace(
    /@import\s*(?:url\(\s*)?(?:"[^"]*fonts\.googleapis\.com[^"]*"|'[^']*fonts\.googleapis\.com[^']*')\)?\s*;?/gi,
    ''
  );

  // 防止内联脚本中出现字面量 </script> 提前闭合标签
  const safeJsCode = jsCode.replace(/<\/script/gi, '<\\/script');

  const htmlTemplate = readFileSync(resolve(rootDir, 'index.html'), 'utf8');
  let finalHtml = htmlTemplate.replace(
    '</head>',
    `  <style>\n${cssCode}\n  </style>\n  </head>`
  );
  finalHtml = finalHtml.replace(
    /<script\s+type="module"\s+src="\/src\/main\.ts"><\/script>/i,
    `<script>\n${safeJsCode}\n</script>`
  );

  const outDir = resolve(rootDir, 'dist-single');
  mkdirSync(outDir, { recursive: true });
  const outPath = resolve(outDir, '暗夜星烬-EmberSurvivors.html');
  writeFileSync(outPath, finalHtml, 'utf8');

  const sizeKb = (Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(2);
  console.log(`✅ 单文件打包完成: ${outPath} (${sizeKb} KB)`);
}

buildSingleHtml().catch((err) => {
  console.error('❌ 单文件打包失败:', err);
  process.exit(1);
});

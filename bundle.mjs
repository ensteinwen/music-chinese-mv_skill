#!/usr/bin/env node
/**
 * 把 mv.template.html + audio.mjs / lyrics.mjs / themes.mjs + build.mjs 打包成单文件构建器 build_mv.mjs。
 * 单文件版不依赖这些源文件，用于仓库文件不完整时的兜底。
 *
 * 用法：node bundle.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = HERE;
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const LIB_FILES = ['audio.mjs', 'lyrics.mjs', 'themes.mjs'];
const BUILD_FILE = 'build.mjs';
const TEMPLATE_FILE = 'mv.template.html';

const sources = [...LIB_FILES, BUILD_FILE].map((rel) => ({ rel, src: read(rel) }));

/* 收集并合并 node: 内置模块的命名导入，避免重复声明 */
const imports = new Map();
for (const { src } of sources) {
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/g)) {
    const mod = m[2];
    if (!mod.startsWith('node:')) continue;
    const names = imports.get(mod) || new Set();
    m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => names.add(n));
    imports.set(mod, names);
  }
}

const importBlock = [...imports.entries()]
  .map(([mod, names]) => `import { ${[...names].join(', ')} } from '${mod}';`)
  .join('\n');

const template = read(TEMPLATE_FILE);
const templateBlock = `/* 模板已内联：mv.template.html */\nconst TEMPLATE_HTML = ${JSON.stringify(template)};`;

function stripModule(src) {
  return src
    .replace(/^import\s*\{[^}]*\}\s*from\s*['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^import\s+[^;]+;?\s*$/gm, '')
    .replace(/^export\s+/gm, '');
}

const libCode = LIB_FILES
  .map((rel, i) => {
    const src = sources[i].src;
    return `/* ── 内联：${rel} ── */\n${stripModule(src).trim()}`;
  })
  .join('\n\n');

const buildSrc = sources.at(-1).src
  .replace(/^#!.*\n/, '')
  .replace(/^const HERE = dirname\(fileURLToPath\(import\.meta\.url\)\);\s*$/m, '')
  .replace(/^const TEMPLATE = join\(HERE, 'mv\.template\.html'\);\s*$/m, '')
  .replace(/readFileSync\(TEMPLATE, 'utf8'\)/g, 'TEMPLATE_HTML');

const banner = `#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════
 * 复古粒子字幕 MV · 单文件构建器（自动生成，勿手改）
 * 由 bundle.mjs 从 mv.template.html + 各 .mjs 源文件打包。
 * 重新生成：node bundle.mjs
 * ═══════════════════════════════════════════════════════════════ */
`;

const output = `${banner}\n${importBlock}\n\n${templateBlock}\n\n${libCode}\n\n/* ── 构建入口：build.mjs ── */\n${stripModule(buildSrc).trim()}\n`;

const target = join(ROOT, 'build_mv.mjs');
writeFileSync(target, output);
console.log(`✓ 已生成 ${target}`);
console.log(`  体积 ${(Buffer.byteLength(output) / 1024).toFixed(1)} KB`);

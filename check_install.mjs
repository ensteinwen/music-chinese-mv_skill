#!/usr/bin/env node
/**
 * 复古粒子字幕 MV · 安装完整性自检（Node 版）
 *
 * 检查构建所需文件、空壳文件与工具链；在调用技能的第一步运行。
 * 只依赖 Node 内置模块，无任何 npm 依赖。
 *
 * 用法：
 *   node check_install.mjs
 *   node check_install.mjs --json
 *
 * 退出码：0 = 可构建；1 = 文件缺失或工具链不可用。
 */
import { readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));

const FILES = [
  ['SKILL.md', 1000, 'name:', true],
  ['README.md', 1000, 'particle-lyric-mv', false],
  ['templates/mv.template.html', 10000, '{{CFG_JSON}}', true],
  ['scripts/build.mjs', 5000, 'main();', true],
  ['scripts/lib/audio.mjs', 3000, 'rmsEnvelope', true],
  ['scripts/lib/lyrics.mjs', 5000, 'alignToEnergy', true],
  ['scripts/lib/themes.mjs', 5000, 'THEMES', true],
  ['build_mv.mjs', 30000, 'TEMPLATE_HTML', false],
  ['check_install.py', 1000, 'check_install', false],
  ['generate_mv.py', 3000, 'def main', false],
  ['examples/demo.lrc', 100, '[00:', false],
  ['examples/mv.config.json', 200, '"title"', false],
  ['examples/示例MV.html', 100000, 'data:audio', false],
];

const TOOLS = ['ffmpeg', 'ffprobe'];

function inspect(rel, minBytes, marker) {
  const path = join(ROOT, rel);
  let st;
  try {
    st = statSync(path);
  } catch {
    return { path: rel, status: 'MISS', detail: '文件不存在' };
  }
  if (!st.isFile()) return { path: rel, status: 'MISS', detail: '不是文件' };
  if (st.size < minBytes) {
    return { path: rel, status: 'BAD', detail: `仅 ${st.size} B，疑似空壳（期望 ≥${minBytes} B）` };
  }
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    return { path: rel, status: 'BAD', detail: `无法读取：${err.message}` };
  }
  if (marker && !text.includes(marker)) {
    return { path: rel, status: 'BAD', detail: `缺少关键标记 ${marker}` };
  }
  return { path: rel, status: 'OK', detail: `${st.size.toLocaleString('en-US')} B` };
}

function hasTool(name) {
  const r = spawnSync(name, ['-version'], { stdio: 'ignore', timeout: 15000 });
  return !r.error && r.status === 0;
}

function main() {
  const asJson = process.argv.includes('--json');
  const rows = FILES.map(([rel, size, marker]) => inspect(rel, size, marker));
  const byPath = Object.fromEntries(rows.map((r) => [r.path, r]));

  const modular = [
    'templates/mv.template.html',
    'scripts/build.mjs',
    'scripts/lib/audio.mjs',
    'scripts/lib/lyrics.mjs',
    'scripts/lib/themes.mjs',
  ].every((p) => byPath[p].status === 'OK');
  const standalone = byPath['build_mv.mjs'].status === 'OK';
  const core = byPath['SKILL.md'].status === 'OK';
  const tools = TOOLS.map((name) => ({ name, ok: hasTool(name) }));
  const toolsOk = tools.every((t) => t.ok);
  const ok = core && toolsOk && (modular || standalone);

  if (asJson) {
    console.log(JSON.stringify({ ok, core, modular, standalone, toolsOk, files: rows, tools, root: ROOT }, null, 2));
    process.exit(ok ? 0 : 1);
  }

  console.log('\n复古粒子字幕 MV · 安装完整性自检');
  console.log('='.repeat(56));
  FILES.forEach(([, , , required], i) => {
    const row = rows[i];
    const flag = { OK: '[OK]  ', MISS: '[MISS]', BAD: '[BAD] ' }[row.status];
    const tag = required ? '' : '（可选）';
    console.log(`${flag} ${row.path.padEnd(32)} ${row.detail}${tag}`);
  });

  console.log('-'.repeat(56));
  console.log(`模块化构建  ${modular ? '可用' : '不可用'}  (templates/ + scripts/lib/)`);
  console.log(`单文件构建  ${standalone ? '可用' : '不可用'}  (build_mv.mjs)`);
  console.log(`工具链      node     ${process.version}`);
  for (const t of tools) console.log(`工具链      ${t.name.padEnd(8)} ${t.ok ? 'OK' : '缺失'}`);

  console.log('-'.repeat(56));
  if (ok) {
    console.log('结论：完整，可构建。');
    if (!modular) console.log('提示：模块化文件缺失，请重新上传 templates/ 与 scripts/lib/；当前可先用 build_mv.mjs 兜底。');
    if (!standalone) console.log('提示：单文件构建器缺失，可运行 node scripts/bundle.mjs 重新生成。');
  } else {
    console.log('结论：不可构建，请先补齐缺失文件。');
    if (!core) console.log('· SKILL.md 缺失或损坏，请重新上传完整技能包。');
    if (!(modular || standalone)) {
      console.log('· 没有任何可用构建路径：需要 templates/ + scripts/lib/ + scripts/build.mjs，');
      console.log('  或根目录单文件 build_mv.mjs。');
      console.log('· 不要只上传 SKILL.md；GitHub 上传时请保留目录结构。');
    }
    if (!toolsOk) console.log(`· 缺少工具链：${tools.filter((t) => !t.ok).map((t) => t.name).join('、')}。安装后重试。`);
    console.log('\n修复后重新运行：node check_install.mjs');
  }
  console.log();
  process.exit(ok ? 0 : 1);
}

main();

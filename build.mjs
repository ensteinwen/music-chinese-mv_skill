#!/usr/bin/env node
/**
 * 复古粒子字幕 MV 构建器
 * 输入：歌曲音频 + 歌词（LRC/SRT/纯文本） + 作者信息
 * 输出：离线单文件 HTML（音频内嵌）或外链音频版
 *
 * 用法：
 *   node build.mjs --config mv.config.json
 *   node build.mjs --audio song.mp3 --lyrics song.lrc --title 歌名 --artist 作者 --out mv.html
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertMediaTools, probeDuration, rmsEnvelope, toDataURL, transcodeForEmbed, cleanup, voiceSpan
} from './audio.mjs';
import { parseLyrics, segmentVerses, distributeTiming, markTitle, toLyricJSON, alignToEnergy } from './lyrics.mjs';
import { THEMES, FORMATS, MOTION, resolveTheme } from './themes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, 'mv.template.html');

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
function flag(name) { return process.argv.includes(`--${name}`); }
function fail(msg) { console.error(`\n✗ ${msg}\n`); process.exit(1); }

function loadConfig() {
  const cp = arg('config');
  const base = cp ? resolve(dirname(cp), '.') : process.cwd();
  const c = cp ? JSON.parse(readFileSync(cp, 'utf8')) : {};
  return {
    audio: arg('audio', c.audio),
    lyrics: arg('lyrics', c.lyrics),
    lyricsFormat: arg('format', c.lyricsFormat),
    title: arg('title', c.title),
    artist: arg('artist', c.artist),
    composer: arg('composer', c.composer),
    lyricist: arg('lyricist', c.lyricist),
    out: arg('out', c.out),
    theme: arg('theme', c.theme) || 'cyber-blue',
    aspect: arg('aspect', c.aspect) || '16:9',
    externalAudio: flag('external-audio') || !!c.externalAudio,
    embedBitrate: Number(arg('bitrate', c.embedBitrate) || 128),
    noDeco: flag('no-deco') || !!c.noDeco,
    seed: Number(arg('seed', c.seed) || 20261209),
    label: arg('label', c.label) || 'MV',
    base,
    raw: c
  };
}

function safeName(s) {
  return String(s).replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'mv';
}

function adaptForFormat(motion, formatKey, W, H) {
  const m = JSON.parse(JSON.stringify(motion));
  if (formatKey === '16:9') return m;
  const scale = Math.min(W, H) / 360;
  /* 波点场密度随画布面积缩放，保持单点视觉尺寸一致 */
  m.bg.cols = Math.max(30, Math.round(110 * (W / 640)));
  m.bg.rows = Math.max(24, Math.round(26 * (H / 360)));
  m.rain.count = Math.max(10, Math.round(22 * (W / 640)) + Math.round(6 * (H / 360 - 1)));
  m.particle.spawnMin = Math.round(m.particle.spawnMin * scale);
  m.particle.spawnRange = Math.round(m.particle.spawnRange * scale);
  m.hud.blocks = m.hud.blocks.map((b, i) => ({
    x: i === 1 || i === 2 ? W - 118 + (i === 2 ? 10 : 0) : b.x,
    y: i === 2 || i === 3 ? H - 86 + (i === 3 ? 6 : 0) : b.y,
    lines: b.lines
  }));
  if (formatKey === '9:16') {
    m.deco.branches = [[6, 96, 96, -0.24, 4], [40, 44, 56, -0.85, 3], [120, 52, 44, 0.4, 2]];
    m.deco.petalCount = 7;
  }
  return m;
}

function main() {
  const cfg = loadConfig();
  if (!cfg.audio) fail('缺少音频：--audio <歌曲文件> 或 config.audio');
  if (!cfg.lyrics) fail('缺少歌词：--lyrics <lrc/srt/txt> 或 config.lyrics');
  if (!cfg.title) fail('缺少歌名：--title <歌名> 或 config.title');

  const audioPath = resolve(cfg.base, cfg.audio);
  const lyricsPath = resolve(cfg.base, cfg.lyrics);
  if (!existsSync(audioPath)) fail(`音频不存在：${audioPath}`);
  if (!existsSync(lyricsPath)) fail(`歌词文件不存在：${lyricsPath}`);

  const theme = resolveTheme(cfg.theme);
  if (!theme) fail(`主题不存在：${cfg.theme}，可选 ${Object.keys(THEMES).join(' / ')}`);
  const fmt = FORMATS[cfg.aspect];
  if (!fmt) fail(`画幅不支持：${cfg.aspect}，可选 ${Object.keys(FORMATS).join(' / ')}`);

  console.log('▸ 检查媒体工具链…');
  assertMediaTools();

  console.log('▸ 探测音频时长与能量包络…');
  const duration = probeDuration(audioPath);
  const env = rmsEnvelope(audioPath, 20);
  const span = voiceSpan(env);

  console.log('▸ 解析歌词…');
  const parsed = parseLyrics(readFileSync(lyricsPath, 'utf8'), cfg.lyricsFormat);
  if (!parsed.lines.length) fail('歌词解析结果为空，请检查文件格式');
  const A = cfg.raw.align || {};

  /* 先标点题句再分段：hook 锚点法需要知道首行是否为点题句（verse 0） */
  markTitle(parsed.lines, cfg.title);
  const seg = segmentVerses(parsed.lines, { minRepeat: A.minRepeat, linesPerVerse: A.linesPerVerse });

  const hasTiming = parsed.format !== 'plain';
  if (hasTiming) {
    /* LRC 常只给起始时间戳：末句 t1 必须补到曲终，否则尾句提前消散留空窗 */
    seg.lines.at(-1).t1 = null;
    alignToEnergy(seg.lines, env, A);
    seg.lines.at(-1).t1 = Number(duration.toFixed(2));
    console.log(`  时间轴来源：${parsed.format.toUpperCase()}（已按能量谷值微调边界，末句补至曲终）`);
  } else {
    distributeTiming(seg.lines, duration, env, { lead: Math.max(0.4, A.lead ?? span.start), tail: A.tail ?? 0.6 });
    console.log(`  时间轴来源：按字符权重自动铺设 + 能量谷值吸附（纯文本歌词，建议抽听切换点）`);
  }

  const lyricJSON = toLyricJSON(seg.lines);
  const endAt = lyricJSON.at(-1).t1;

  /* 音频内嵌 or 外链 */
  let audioSrc, tempDirs = [], embedFile = audioPath;
  if (cfg.externalAudio) {
    const outDir = dirname(resolve(process.cwd(), cfg.out || 'mv.html'));
    const dest = join(outDir, `${safeName(cfg.title)}${extname(audioPath) || '.mp3'}`);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(dest, readFileSync(audioPath));
    audioSrc = basename(dest);
    console.log(`▸ 外链音频模式：${basename(dest)}`);
  } else {
    console.log(`▸ 转码内嵌音频（AAC ${cfg.embedBitrate}kbps）…`);
    const t = transcodeForEmbed(audioPath, cfg.embedBitrate);
    tempDirs.push(t.dir); embedFile = t.file;
    audioSrc = toDataURL(embedFile);
    console.log(`  内嵌体积：${(Buffer.byteLength(audioSrc) / 1048576).toFixed(2)} MB`);
  }

  const motion = adaptForFormat(MOTION, cfg.aspect, fmt.w, fmt.h);
  const maxChars = cfg.raw.maxCharsPerRow || fmt.maxChars;
  const title = cfg.title;
  const roles = [
    cfg.artist && `制作/演唱：${cfg.artist}`,
    cfg.composer && `作曲：${cfg.composer}`,
    cfg.lyricist && `作词：${cfg.lyricist}`
  ].filter(Boolean).join(' · ');

  const CFG = {
    title,
    artist: cfg.artist || '',
    duration: Number(duration.toFixed(2)),
    width: fmt.w, height: fmt.h,
    seed: cfg.seed,
    outputName: `${safeName(title)}_MV.webm`,
    fontStack: motion.fontStack,
    lyrics: lyricJSON,
    palettes: theme.palettes,
    bg: { ...motion.bg, dotField: theme.canvas.dotField },
    particle: {
      ...motion.particle,
      maxCharsPerRow: maxChars
    },
    rain: { ...motion.rain, ...theme.rain },
    hud: { ...motion.hud, ...theme.hud },
    deco: { ...motion.deco, ...theme.deco, enabled: !cfg.noDeco }
  };

  const metaBits = [
    `${Math.round(duration)}S ${cfg.label}`,
    `${fmt.w * 3}×${fmt.h * 3}`,
    '60FPS',
    '复古数码',
    roles
  ].filter(Boolean).join(' · ');

  let html = readFileSync(TEMPLATE, 'utf8');
  const rootLines = Object.entries({
    bg: theme.root.bg, panel: theme.root.panel, line: theme.root.line, ink: theme.root.ink,
    bright: theme.root.bright, accent: theme.root.accent, dim: theme.root.dim,
    shadow: theme.root.shadow, 'grad-a': theme.root.gradA, 'grad-b': theme.root.gradB,
    glow: theme.root.glow, 'stage-w': fmt.stage, aspect: `${fmt.w}/${fmt.h}`
  }).map(([k, v]) => `  --${k}:${v};`).join('\n');

  const subs = {
    '{{PAGE_TITLE}}': `${title} · ${cfg.artist || '粒子MV'} · 复古粒子MV`,
    '{{SONG_TITLE}}': escapeHtml(title),
    '{{HEADER_META}}': escapeHtml(metaBits),
    '{{VERSE_LABEL}}': 'VERSE',
    '{{VERSE_TOTAL}}': `/${seg.verseCount}`,
    '{{TOTAL_LABEL}}': `0:${Math.round(duration)}`,
    '{{TIP_TEXT}}': `DOUBLE-CLICK 离线可用 · 歌词${hasTiming ? '按音频能量谷值逐句对齐' : '自动对齐音频能量谷值'} · 字幕像素粒子凝聚/消散`,
    '{{CANVAS_W}}': String(fmt.w),
    '{{CANVAS_H}}': String(fmt.h),
    '{{AUDIO_SRC}}': audioSrc,
    '{{THEME_ROOT}}': rootLines,
    '{{CFG_JSON}}': JSON.stringify(CFG)
  };
  /* 先替换长占位符，避免 AUDIO_SRC 内容吞掉后续标记 */
  for (const [k, v] of Object.entries(subs)) html = html.split(k).join(v);
  if (/\{\{[A-Z_]+\}\}/.test(html)) {
    fail(`模板占位符未替换完成：${html.match(/\{\{[A-Z_]+\}\}/g).slice(0, 5).join(', ')}`);
  }

  const outPath = resolve(process.cwd(), cfg.out || `${safeName(title)}_复古粒子MV.html`);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  cleanup(...tempDirs);

  const kb = Buffer.byteLength(html) / 1024;
  console.log('\n✓ 构建完成');
  console.log(`  产物      ${outPath}`);
  console.log(`  体积      ${kb > 1024 ? (kb / 1024).toFixed(2) + ' MB' : kb.toFixed(0) + ' KB'}`);
  console.log(`  时长      ${duration.toFixed(2)}s（字幕覆盖至 ${endAt.toFixed(2)}s）`);
  console.log(`  画幅      ${cfg.aspect} · ${fmt.w}×${fmt.h} · 字号自适应 ≤${CFG.particle.fontSize}px（下限 ${CFG.particle.minFontSize}px）· 每行≤${maxChars}字`);
  console.log(`  主题      ${theme.label}`);
  console.log(`  分段      ${seg.verseCount} 段（副歌指纹 ${seg.chorusCount} 组）`);
  console.log(`  人声区间  ${span.start.toFixed(2)}s – ${span.end.toFixed(2)}s`);
  console.log(`  字幕      ${lyricJSON.length} 行`);
  console.log(`  装饰层    ${cfg.noDeco ? '已关闭' : '檐角 · 梅枝 · 落花'}`);
  console.log('\n  打开 HTML → ▶ PLAY 播放；● RECORD · WEBM 可导出带音轨的 VP9/Opus 视频。');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

main();

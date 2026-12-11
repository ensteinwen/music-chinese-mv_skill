/**
 * 歌词解析 + 主歌/副歌分段 + 能量谷值时间轴对齐
 */

const TIME_TAG = /\[(\d{1,2}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;

function toSeconds(min, sec) {
  return Number(min) * 60 + Number(sec);
}

/** 解析 LRC：支持一行多时间戳、元数据标签 */
export function parseLRC(text) {
  const meta = {};
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const mInfo = line.match(/^\[([a-zA-Z#]+)\s*:\s*(.*)\]$/);
    if (mInfo) { meta[mInfo[1].toLowerCase()] = mInfo[2].trim(); continue; }
    const tags = [...line.matchAll(TIME_TAG)].map((m) => toSeconds(m[1], m[2]));
    if (!tags.length) continue;
    const content = line.replace(TIME_TAG, '').trim();
    if (!content) continue;
    for (const t of tags) lines.push({ t0: t, text: content });
  }
  lines.sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < lines.length; i++) {
    lines[i].t1 = i + 1 < lines.length ? lines[i + 1].t0 : null;
  }
  return { meta, lines };
}

/** 解析 SRT / VTT */
export function parseSRT(text) {
  const lines = [];
  const blocks = String(text).replace(/^WEBVTT.*$/m, '').split(/\r?\n\s*\r?\n/);
  for (const block of blocks) {
    const rows = block.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
    const idx = rows.findIndex((r) => r.includes('-->'));
    if (idx === -1) continue;
    const m = rows[idx].match(/(\d{1,2}:)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})\s*-->\s*(\d{1,2}:)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/);
    if (!m) continue;
    const at = (h, mi, s, ms) => (Number(h || 0) * 3600 + Number(mi) * 60 + Number(s)) + Number('0.' + ms);
    const content = rows.slice(idx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!content) continue;
    lines.push({ t0: at(m[1], m[2], m[3], m[4]), t1: at(m[5], m[6], m[7], m[8]), text: content });
  }
  lines.sort((a, b) => a.t0 - b.t0);
  return { meta: {}, lines };
}

/** 纯文本歌词：无时间戳，按 duration + 能量包络自动铺时间轴 */
export function parsePlain(text) {
  const rows = String(text).split(/\r?\n/).map((r) => r.trim()).filter((r) => r && !/^\[.*\]$/.test(r));
  return { meta: {}, lines: rows.map((t) => ({ t0: null, t1: null, text: t })) };
}

export function detectFormat(text) {
  if (/-->/.test(text)) return 'srt';
  if (TIME_TAG.test(text)) { TIME_TAG.lastIndex = 0; return 'lrc'; }
  TIME_TAG.lastIndex = 0;
  return 'plain';
}

export function parseLyrics(text, format) {
  const f = format || detectFormat(text);
  const r = f === 'srt' ? parseSRT(text) : f === 'lrc' ? parseLRC(text) : parsePlain(text);
  return { format: f, ...r };
}

/** 去掉标点与空白后的纯文字，用于副歌指纹比对 */
function fingerprint(s) {
  return [...String(s)].filter((c) => /[\p{L}\p{N}]/u.test(c)).join('').toLowerCase();
}

/**
 * 主歌/副歌分段（hook 锚点法）
 *
 * 反复出现的歌词行（如「我爱你」）是副歌锚点：**每一次锚点出现开启一个新的乐段**，
 * 其后的铺陈行归入该段，直到下一个锚点。连续多行的副歌块整体算一段。
 * 锚点之前（含点题句）为 verse 0，对应 HUD 的 IDLE 态与标题配色。
 * 这与参考成品 verse:0/1/2/3/4 的分组完全一致。
 */
export function segmentVerses(lines, opts = {}) {
  const fps = lines.map((l) => fingerprint(l.text));
  const counts = new Map();
  for (const fp of fps) if (fp) counts.set(fp, (counts.get(fp) || 0) + 1);
  const minRepeat = opts.minRepeat ?? 2;
  const isHook = (i) => { const fp = fps[i]; return !!fp && counts.get(fp) >= minRepeat; };

  let verse = 0;
  lines.forEach((l, i) => {
    const prevIsHook = i > 0 && isHook(i - 1);
    /* 锚点行开启新段；副歌块内连续锚点沿用同段 */
    if (isHook(i) && !prevIsHook) verse++;
    l.verse = verse;
    l.chorus = isHook(i);
  });

  const chorusCount = [...counts.values()].filter((n) => n >= minRepeat).length;

  /* 无任何重复行的歌（通谱体/念白）：按固定行数为一段，保证粒子仍有轮色 */
  if (verse === 0) {
    const per = opts.linesPerVerse ?? 4;
    let idx = 0;
    lines.forEach((l, i) => {
      if (i === 0 && l.title) { l.verse = 0; return; }
      l.verse = Math.floor(idx / per) + 1;
      idx++;
    });
    return { lines, verseCount: Math.max(1, Math.ceil(idx / per)), chorusCount: 0, fallback: true };
  }

  return { lines, verseCount: verse, chorusCount, fallback: false };
}

/**
 * 无时间戳歌词 → 按字符数权重铺满 duration，再吸附到能量谷值。
 * 短前奏/尾奏自动留白。
 */
export function distributeTiming(lines, duration, env, opts = {}) {
  const lead = opts.lead ?? Math.min(1.2, duration * 0.02);
  const tail = opts.tail ?? Math.min(0.6, duration * 0.01);
  const weights = lines.map((l) => Math.max(2, [...l.text].length));
  const total = weights.reduce((a, b) => a + b, 0);
  const span = Math.max(1, duration - lead - tail);
  let cursor = lead;
  lines.forEach((l, i) => {
    const w = (weights[i] / total) * span;
    l.t0 = cursor;
    l.t1 = i === lines.length - 1 ? Math.min(duration, cursor + w + tail) : cursor + w;
    cursor = l.t1;
  });
  return alignToEnergy(lines, env, opts);
}

/**
 * 已有时间戳的歌词 → 把边界吸附到音频能量谷值（句间停顿），
 * 使字幕切换与真实换气/乐句分界一致。
 */
export function alignToEnergy(lines, env, opts = {}) {
  const win = opts.window ?? 0.45;      // 谷值搜索半径（秒）
  const minGap = opts.minGap ?? 0.15;   // 相邻句最小间隔
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const next = lines[i + 1];
    if (l.t1 == null) l.t1 = next ? next.t0 : null;
    if (l.t1 == null) l.t1 = l.t0 + 3;
    if (env && env.values.length) {
      const lo = Math.max(l.t0 + minGap, l.t1 - win);
      const hi = next ? Math.min(l.t1 + win, next.t1 - minGap) : l.t1 + win * 0.5;
      if (hi > lo) {
        const snapped = findValleySafe(env, lo, hi);
        if (snapped != null) l.t1 = snapped;
      }
    }
    if (next && next.t0 < l.t1 + minGap * 0.4) next.t0 = l.t1 + minGap * 0.4;
  }
  return lines;
}

function findValleySafe(env, lo, hi) {
  const a = Math.max(0, Math.floor(lo * 1000 / env.hopMs));
  const b = Math.min(env.values.length - 1, Math.ceil(hi * 1000 / env.hopMs));
  if (b <= a) return null;
  let best = a, bestV = Infinity;
  for (let i = a; i <= b; i++) if (env.values[i] < bestV) { bestV = env.values[i]; best = i; }
  /* 谷值不明显（能量全程高位）时保留原边界，避免强行吸附造成错位 */
  return bestV > 0.55 ? null : best * env.hopMs / 1000;
}

/** 首行标记为 title（大字号居中呈现），与参考实现一致 */
export function markTitle(lines, songTitle) {
  if (!lines.length) return lines;
  const fp = fingerprint(songTitle || '');
  lines[0].title = fp ? fingerprint(lines[0].text) === fp : true;
  return lines;
}

export function toLyricJSON(lines) {
  return lines.map((l) => ({
    t0: Number(l.t0.toFixed(2)),
    t1: Number(l.t1.toFixed(2)),
    text: l.text,
    verse: l.verse,
    ...(l.title ? { title: true } : {}),
    ...(l.chorus ? { chorus: true } : {})
  }));
}

/**
 * 音频探测与能量包络分析
 * 依赖沙箱预装的 ffmpeg / ffprobe，无需任何 npm 包。
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';

const AUDIO_MIME = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'audio/mp4',
  '.aac': 'audio/aac', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.opus': 'audio/opus', '.flac': 'audio/flac', '.weba': 'audio/webm',
  '.webm': 'audio/webm', '.aiff': 'audio/aiff', '.amr': 'audio/amr'
};

function run(cmd, args, timeoutMs = 120000) {
  const r = spawnSync(cmd, args, { encoding: 'buffer', timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`${cmd} 执行失败：${r.error.message}`);
  if (r.status !== 0) {
    throw new Error(`${cmd} 退出码 ${r.status}：${(r.stderr || Buffer.alloc(0)).toString('utf8').slice(-800)}`);
  }
  return r.stdout;
}

export function assertMediaTools() {
  for (const tool of ['ffmpeg', 'ffprobe']) {
    const r = spawnSync(tool, ['-version'], { encoding: 'utf8', timeout: 15000 });
    if (r.error || r.status !== 0) {
      throw new Error(`未检测到 ${tool}，无法分析音频。请先确认沙箱媒体工具可用。`);
    }
  }
}

export function probeDuration(file) {
  const out = run('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file
  ], 30000).toString('utf8').trim();
  const d = Number(out);
  if (!Number.isFinite(d) || d <= 0) throw new Error(`无法解析音频时长：${out || '(空)'}`);
  return d;
}

/**
 * RMS 能量包络：ffmpeg 解码为单声道 PCM → 每 hopMs 计算均方根 → 归一化 0..1
 * @returns {{hopMs:number, values:number[]}}
 */
export function rmsEnvelope(file, hopMs = 20) {
  const dir = mkdtempSync(join(tmpdir(), 'mv-rms-'));
  try {
    const pcm = join(dir, 'raw.pcm');
    run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', pcm], 180000);
    const buf = readFileSync(pcm);
    const samplesPerHop = Math.max(1, Math.round((8000 * hopMs) / 1000));
    const n = Math.floor(buf.length / 2);
    const values = [];
    for (let start = 0; start < n; start += samplesPerHop) {
      let sum = 0, cnt = 0;
      for (let i = start; i < Math.min(start + samplesPerHop, n); i++) {
        const s = buf.readInt16LE(i * 2) / 32768;
        sum += s * s; cnt++;
      }
      values.push(cnt ? Math.sqrt(sum / cnt) : 0);
    }
    const max = values.reduce((a, b) => (b > a ? b : a), 0) || 1;
    return { hopMs, values: values.map((v) => v / max) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** 在 [lo,hi] 秒范围内寻找能量最低点（句间停顿），用于字幕边界吸附 */
export function findValley(env, lo, hi) {
  const a = Math.max(0, Math.floor(lo * 1000 / env.hopMs));
  const b = Math.min(env.values.length - 1, Math.ceil(hi * 1000 / env.hopMs));
  if (b <= a) return (lo + hi) / 2;
  let best = a, bestV = Infinity;
  for (let i = a; i <= b; i++) if (env.values[i] < bestV) { bestV = env.values[i]; best = i; }
  return best * env.hopMs / 1000;
}

/** 人声起止粗定位：首个/末个超过阈值的帧，用于裁掉前奏静音 */
export function voiceSpan(env, threshold = 0.12) {
  const idx = env.values.map((v, i) => (v >= threshold ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return { start: 0, end: env.values.length * env.hopMs / 1000 };
  return { start: idx[0] * env.hopMs / 1000, end: (idx.at(-1) + 1) * env.hopMs / 1000 };
}

export function toDataURL(file) {
  const ext = extname(file).toLowerCase();
  const mime = AUDIO_MIME[ext] || 'audio/mpeg';
  return `data:${mime};base64,${readFileSync(file).toString('base64')}`;
}

/**
 * 为离线单文件交付压缩音频（内嵌 base64 会让 HTML 膨胀约 1.37 倍）
 * @param {{bitrateKbps?:number}} opts
 */
export function transcodeForEmbed(file, bitrateKbps = 128) {
  const dir = mkdtempSync(join(tmpdir(), 'mv-embed-'));
  const out = join(dir, 'song.m4a');
  run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vn',
    '-c:a', 'aac', '-b:a', `${bitrateKbps}k`, '-movflags', '+faststart', out], 240000);
  return { file: out, dir, mime: 'audio/mp4' };
}

export function cleanup(...dirs) {
  for (const d of dirs) { try { rmSync(d, { recursive: true, force: true }); } catch { /* 忽略 */ } }
}

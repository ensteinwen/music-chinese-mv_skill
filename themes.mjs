/**
 * 视效主题：页面 CSS token + 画布渲染参数
 * 默认 cyber-blue 完整复刻参考成品「我爱你不问归期 · 复古粒子MV」。
 */

export const FORMATS = {
  '16:9': { w: 640, h: 360, stage: 'min(96vw,1180px)', maxChars: 12 },
  '9:16': { w: 360, h: 640, stage: 'min(96vw,460px)', maxChars: 7 },
  '4:3': { w: 560, h: 420, stage: 'min(96vw,1000px)', maxChars: 10 },
  '1:1': { w: 480, h: 480, stage: 'min(96vw,760px)', maxChars: 8 }
};

export const THEMES = {
  'cyber-blue': {
    label: '赛博靛蓝（默认 · 复刻参考成品）',
    root: {
      bg: '#05070f', panel: '#0a0e1c', line: '#1b2340', ink: '#8fa4d8',
      bright: '#cfe0ff', accent: '#6f8dff', dim: '#3a4a7a',
      shadow: '#16204a', gradA: '#2a3a7a', gradB: '#6f8dff', glow: 'rgba(111,141,255,.35)'
    },
    canvas: { dotField: '#02040a' },
    palettes: {
      0: ['#9db4ff', '#cfe0ff', '#6f8dff'],
      1: ['#6f8dff', '#8fb0ff', '#5a78e8'],
      2: ['#7fd0ff', '#a8e2ff', '#5fb0e8'],
      3: ['#b48cff', '#d4bcff', '#9a6ef0'],
      4: ['#7fd0ff', '#cfe0ff', '#6f8dff']
    },
    rain: { rgbHead: '127,208,255', rgbTail: '70,100,190' },
    hud: {
      frame: 'rgba(111,141,255,0.6)', innerFrame: 'rgba(60,80,160,0.35)',
      rgb: '110,140,230', statColor: 'rgba(143,164,216,0.85)',
      recOn: 'rgba(127,208,255,0.95)', recOff: 'rgba(127,208,255,0.3)',
      glitchColor: 'rgba(140,180,255,0.10)'
    },
    deco: {
      beam: '#26324f', beamHi: '#4a5c8a', beamDk: '#1b2440', tip: '#5a6ea8',
      tipHi: '#7f96d8', plinth: '#31405f', branch: '#3d3040', branchDk: '#2e2430',
      pinks: ['#d98aa2', '#e8a4b8', '#f0c0cc'], pinkCore: '#f5e3ea', bud: '#b06a82'
    }
  },

  'ink-gold': {
    label: '墨金古风（诗词/国风歌曲）',
    root: {
      bg: '#0a0806', panel: '#12100c', line: '#3a3222', ink: '#c8b48a',
      bright: '#f0e2c0', accent: '#d4a843', dim: '#6b5a38',
      shadow: '#2a2416', gradA: '#6b5220', gradB: '#d4a843', glow: 'rgba(212,168,67,.35)'
    },
    canvas: { dotField: '#060503' },
    palettes: {
      0: ['#f0e2c0', '#d4a843', '#b08830'],
      1: ['#d4a843', '#e8c86a', '#a87820'],
      2: ['#e8b060', '#f5d090', '#c08830'],
      3: ['#c8d8b0', '#9ab878', '#6b8848'],
      4: ['#f0e2c0', '#d4a843', '#8a6a28']
    },
    rain: { rgbHead: '232,200,106', rgbTail: '150,110,40' },
    hud: {
      frame: 'rgba(212,168,67,0.6)', innerFrame: 'rgba(140,110,50,0.35)',
      rgb: '200,160,90', statColor: 'rgba(200,180,138,0.85)',
      recOn: 'rgba(240,226,192,0.95)', recOff: 'rgba(240,226,192,0.3)',
      glitchColor: 'rgba(240,226,192,0.10)'
    },
    deco: {
      beam: '#4a3a1e', beamHi: '#7a6030', beamDk: '#2e2412', tip: '#a8843c',
      tipHi: '#d4a843', plinth: '#5a4626', branch: '#4a3420', branchDk: '#382618',
      pinks: ['#e8b0a0', '#f5cdb8', '#d0907c'], pinkCore: '#fdf0e0', bud: '#a86a52'
    }
  },

  'peach-blossom': {
    label: '桃粉柔光（情歌/甜系）',
    root: {
      bg: '#0d0710', panel: '#150c18', line: '#3a2040', ink: '#e0b8d0',
      bright: '#ffe4f0', accent: '#ff8fb8', dim: '#7a4868',
      shadow: '#2a1430', gradA: '#8a3868', gradB: '#ff8fb8', glow: 'rgba(255,143,184,.35)'
    },
    canvas: { dotField: '#08040a' },
    palettes: {
      0: ['#ffe4f0', '#ff8fb8', '#e06898'],
      1: ['#ff8fb8', '#ffb0cc', '#f06898'],
      2: ['#c8a0ff', '#e0c8ff', '#a878e8'],
      3: ['#ff9fb0', '#ffc8b8', '#e87888'],
      4: ['#ffe4f0', '#ff8fb8', '#a878e8']
    },
    rain: { rgbHead: '255,176,204', rgbTail: '180,90,140' },
    hud: {
      frame: 'rgba(255,143,184,0.6)', innerFrame: 'rgba(160,80,130,0.35)',
      rgb: '230,130,180', statColor: 'rgba(224,184,208,0.85)',
      recOn: 'rgba(255,228,240,0.95)', recOff: 'rgba(255,228,240,0.3)',
      glitchColor: 'rgba(255,228,240,0.10)'
    },
    deco: {
      beam: '#4a2440', beamHi: '#7a3c68', beamDk: '#2e1428', tip: '#a85888',
      tipHi: '#ff8fb8', plinth: '#5a2c4c', branch: '#4a2038', branchDk: '#38182c',
      pinks: ['#ffb0cc', '#ffd0e0', '#f090b0'], pinkCore: '#fff4f8', bud: '#c06888'
    }
  },

  'jade-mist': {
    label: '青玉烟雨（山水/禅意）',
    root: {
      bg: '#060d0c', panel: '#0c1816', line: '#1e3a36', ink: '#9ac8bc',
      bright: '#d8f0e8', accent: '#4fc8a8', dim: '#3a6a5e',
      shadow: '#14302c', gradA: '#1e6a58', gradB: '#4fc8a8', glow: 'rgba(79,200,168,.35)'
    },
    canvas: { dotField: '#030807' },
    palettes: {
      0: ['#d8f0e8', '#4fc8a8', '#2fa888'],
      1: ['#4fc8a8', '#80e0c8', '#28907a'],
      2: ['#a0d8f0', '#c8e8f8', '#68b0d0'],
      3: ['#c8e090', '#e0f0b8', '#98b860'],
      4: ['#d8f0e8', '#4fc8a8', '#68b0d0']
    },
    rain: { rgbHead: '128,224,200', rgbTail: '50,140,120' },
    hud: {
      frame: 'rgba(79,200,168,0.6)', innerFrame: 'rgba(40,120,100,0.35)',
      rgb: '90,180,160', statColor: 'rgba(154,200,188,0.85)',
      recOn: 'rgba(128,224,200,0.95)', recOff: 'rgba(128,224,200,0.3)',
      glitchColor: 'rgba(128,224,200,0.10)'
    },
    deco: {
      beam: '#22463e', beamHi: '#3e6e60', beamDk: '#16302a', tip: '#4e8a7a',
      tipHi: '#7fc8b0', plinth: '#2e5a4e', branch: '#3a2e28', branchDk: '#2a2220',
      pinks: ['#e8c0d0', '#f5d8e4', '#d0a0b8'], pinkCore: '#fdf4f8', bud: '#a87088'
    }
  },

  'crimson-noir': {
    label: '朱砂暗夜（戏腔/武侠）',
    root: {
      bg: '#0c0508', panel: '#160a10', line: '#401828', ink: '#d8a0b0',
      bright: '#ffe0e8', accent: '#e83a5a', dim: '#803048',
      shadow: '#30101c', gradA: '#8a1830', gradB: '#e83a5a', glow: 'rgba(232,58,90,.35)'
    },
    canvas: { dotField: '#080305' },
    palettes: {
      0: ['#ffe0e8', '#e83a5a', '#c02040'],
      1: ['#e83a5a', '#ff6880', '#b8203c'],
      2: ['#f0a030', '#ffc868', '#c87818'],
      3: ['#c890ff', '#e0c0ff', '#9a58e0'],
      4: ['#ffe0e8', '#e83a5a', '#f0a030']
    },
    rain: { rgbHead: '255,104,128', rgbTail: '170,40,70' },
    hud: {
      frame: 'rgba(232,58,90,0.6)', innerFrame: 'rgba(150,30,60,0.35)',
      rgb: '220,80,110', statColor: 'rgba(216,160,176,0.85)',
      recOn: 'rgba(255,104,128,0.95)', recOff: 'rgba(255,104,128,0.3)',
      glitchColor: 'rgba(255,104,128,0.10)'
    },
    deco: {
      beam: '#4a1828', beamHi: '#7a2c44', beamDk: '#2e0e1a', tip: '#a83858',
      tipHi: '#e83a5a', plinth: '#5a2030', branch: '#4a2418', branchDk: '#381c14',
      pinks: ['#f0b0a0', '#f8d0c0', '#d89078'], pinkCore: '#fff4f0', bud: '#b06048'
    }
  }
};

/** 粒子物理与镜头参数（与参考成品实测值一致） */
export const MOTION = {
  particle: {
    sampleStep: 2, alpha: 140,
    fontSize: 52, titleFontSize: 58, minFontSize: 22,
    titleY: 0.42, lyricY: 0.50,
    spawnMin: 120, spawnRange: 380, spawnSquash: 0.6,
    stagger: 0.25, k: 0.045, damp: 0.86,
    out: 0.75, burst: 2.4, rise: 0.6, disperseDamp: 0.985, idle: 1.5
  },
  bg: { rows: 26, cols: 110, f1: 0.020, f2: 0.11, f3: 0.008, f4: 0.045, f5: 0.30, amp: 0.6, s1: 0.75, s2: 0.45, s3: 0.30, th: 0.42 },
  rain: { count: 22, vMin: 26, vRange: 80, tailMin: 6, tailRange: 12, font: '9px monospace', edgeZone: 0.20, edgeBoost: 1.7 },
  hud: {
    margin: 10, corner: 16, hexFont: '8px monospace', statFont: '9px monospace',
    glitchChance: 0.02,
    blocks: [
      { x: 26, y: 34, lines: ['10110 1110 0', '0111010111 101', '1.10 0011000'] },
      { x: 522, y: 52, lines: ['0x1F 1101', '100111 0111', '10 011001'] },
      { x: 532, y: 274, lines: ['110101', '0011.1', '100111'] },
      { x: 30, y: 280, lines: ['0x1A 0110', '11 010010'] }
    ]
  },
  deco: {
    enabled: true, petalCount: 9,
    branches: [[6, 58, 120, -0.28, 4], [46, 26, 64, -0.9, 3], [150, 30, 52, 0.35, 2]]
  },
  fontStack: "'Microsoft YaHei','PingFang SC','Noto Sans SC',sans-serif"
};

export function resolveTheme(name) {
  const t = THEMES[name] || THEMES['cyber-blue'];
  return t;
}

# 复古粒子字幕 MV · particle-lyric-mv

把「歌曲音频 + 歌词 + 作者信息」一键转换成可播放、可录制、可离线分发的**复古像素粒子字幕 MV**。

产物是**单个 HTML 文件**：音频内嵌、双击即播，内置 WEBM 录制，适合小红书竖版视频、离线页面与批量内容生产。

<p align="center">
  <img src="assets/preview.svg" alt="复古粒子字幕 MV 视效示意" width="360">
</p>

<p align="center"><sub>视效示意：实际产物为 60FPS Canvas 动态渲染（粒子凝聚 / 爆散、二进制雨、HUD、梅枝落花）</sub></p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-6f8dff">
  <img alt="node" src="https://img.shields.io/badge/node-%E2%89%A518-4fc8a8">
  <img alt="ffmpeg" src="https://img.shields.io/badge/ffmpeg-required-d4a843">
  <img alt="output" src="https://img.shields.io/badge/output-single%20HTML-e83a5a">
</p>

---

## 特性

- **粒子字幕核心**：文字 → 像素采样 → 弹簧凝聚 → 句末爆散，粒子物理参数可调。
- **能量谷值对齐**：用 `ffmpeg` 解码 PCM 计算 RMS 包络，自动把每句边界吸附到换气/乐句的最低能量点；纯文本歌词按字符权重自动铺时间轴。
- **7 层视效叠加**：复古波点场、二进制雨、粒子字幕、HUD 角框、东方装饰（檐角 / 梅枝 / 落花）、CRT 扫描线、音轨与录制。
- **5 套主题**：赛博靛蓝、墨金古风、桃粉柔光、青玉烟雨、朱砂暗夜。
- **4 种画幅**：`16:9`、`9:16`、`4:3`、`1:1`，竖屏自动折行、重排 HUD。
- **离线单文件**：音频 base64 内嵌，双击即播；也可选外链音频减小体积。
- **内置 WEBM 导出**：浏览器内 `MediaRecorder` 录制画布 + 音轨，直接得到 VP9/Opus 视频。
- **零 npm 依赖**：只用 Node 内置模块 + 系统 `ffmpeg/ffprobe`。

## 快速开始

### 1. 环境要求

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | ≥ 18 | 运行构建脚本（ESM） |
| ffmpeg / ffprobe | 任意较新版本 | 探测时长、解码 PCM 算能量、转码内嵌 |
| Python | ≥ 3.8（可选） | 运行 `generate_mv.py` 一键脚本 |

```bash
# macOS
brew install node ffmpeg
# Ubuntu / Debian
sudo apt install nodejs ffmpeg
# Windows（任选其一）
winget install OpenJS.NodeJS ffmpeg
```

### 2. 构建

```bash
git clone <your-repo-url> particle-lyric-mv
cd particle-lyric-mv

node scripts/build.mjs \
  --audio "/path/to/song.mp3" \
  --lyrics "/path/to/song.lrc" \
  --title "歌名" \
  --artist "作者" \
  --theme cyber-blue \
  --aspect 9:16 \
  --out "dist/歌名_复古粒子MV.html"
```

也可以走 Python 一键脚本（参数完全一致，自动检查 node / ffmpeg 依赖）：

```bash
python3 generate_mv.py \
  --audio "/path/to/song.mp3" \
  --lyrics "/path/to/song.lrc" \
  --title "歌名" \
  --artist "作者" \
  --theme ink-gold \
  --aspect 9:16 \
  --out "dist/歌名_复古粒子MV.html" \
  --open
```

打开产物 HTML → 点 `▶ PLAY` 播放 → 点 `● RECORD · WEBM` 导出带音轨视频。

### 3. 用配置文件（批量生产推荐）

```bash
cp examples/mv.config.json my.config.json
# 修改 audio / lyrics / title 等字段后：
node scripts/build.mjs --config my.config.json
# 或
python3 generate_mv.py --config my.config.json --open
```

批量：

```bash
for f in configs/*.json; do node scripts/build.mjs --config "$f"; done
```

## 安装完整性自检

上传或安装后先运行自检，确认目录结构与工具链完整：

```bash
node check_install.mjs
# 或
python3 check_install.py
```

自检会逐项检查 `templates/`、`scripts/lib/`、`build_mv.mjs` 是否存在且不是空壳文件，并检查 `node / ffmpeg / ffprobe`；退出码 `0` 表示可构建。

若自检提示模块化文件缺失，可使用根目录的**单文件构建器**（模板与全部逻辑已内联，参数完全相同）：

```bash
node build_mv.mjs \
  --audio "song.mp3" --lyrics "song.lrc" \
  --title "歌名" --artist "作者" \
  --aspect 9:16 --out "dist/mv.html"
```

`build_mv.mjs` 由 `node scripts/bundle.mjs` 从模板与 `scripts/lib/` 生成；修改源码后请重新生成再发布。

## 输入契约

| 项 | 必需 | 说明 |
|---|---|---|
| 歌曲音频 | ✅ | `mp3 / m4a / aac / wav / ogg / flac / opus` |
| 歌词 | ✅ | `.lrc` / `.srt` / `.vtt` / `.txt`，格式可自动探测 |
| 歌名 `title` | ✅ | 用于标题、文件名与录制文件名 |
| 作者 `artist` | ⭕ | 制作 / 演唱署名，显示在页头 meta |
| 作曲 `composer` | ⭕ | 有版权信息时建议补齐 |
| 作词 `lyricist` | ⭕ | 有版权信息时建议补齐 |
| 主题 `theme` | ⭕ | 默认 `cyber-blue` |
| 画幅 `aspect` | ⭕ | 默认 `16:9`，小红书竖版用 `9:16` |

> 缺必需项时先向用户确认，不要猜歌名或编造歌词。

## 参数

### 命令行

| 参数 | 默认 | 说明 |
|---|---|---|
| `--config <file>` | — | JSON 配置；命令行参数优先 |
| `--audio <file>` | — | 歌曲音频路径 |
| `--lyrics <file>` | — | 歌词路径 |
| `--format <lrc\|srt\|plain>` | 自动 | 强制指定歌词格式 |
| `--title <str>` | — | 歌名 |
| `--artist <str>` | — | 制作 / 演唱 |
| `--composer <str>` | — | 作曲 |
| `--lyricist <str>` | — | 作词 |
| `--theme <name>` | `cyber-blue` | 见下方主题表 |
| `--aspect <ratio>` | `16:9` | `16:9 / 9:16 / 4:3 / 1:1` |
| `--out <file>` | `<歌名>_复古粒子MV.html` | 产物路径 |
| `--bitrate <kbps>` | `128` | 内嵌 AAC 码率 |
| `--external-audio` | 关 | 输出外链音频版（音频文件需随包分发） |
| `--no-deco` | 关 | 关闭檐角 / 梅枝 / 落花装饰层 |
| `--seed <int>` | `20261209` | 装饰确定性随机种子 |
| `--label <str>` | `MV` | 页头 meta 标签 |

### 配置字段

见 [reference/tuning.md](reference/tuning.md)，包含 `align`（`window` / `minGap` / `lead` / `tail`）与 `maxCharsPerRow` 等进阶字段。

## 主题

| key | 名称 | 适用 |
|---|---|---|
| `cyber-blue` | 赛博靛蓝（默认） | 流行、电子、数码感 |
| `ink-gold` | 墨金古风 | 国风、诗词、古风吟唱 |
| `peach-blossom` | 桃粉柔光 | 甜系情歌、少女向 |
| `jade-mist` | 青玉烟雨 | 山水、禅意、民谣 |
| `crimson-noir` | 朱砂暗夜 | 戏腔、武侠、强情绪 |

新增主题：在 `scripts/lib/themes.mjs` 的 `THEMES` 中照抄 `cyber-blue` 的字段结构（`root` / `canvas.dotField` / `palettes` / `rain` / `hud` / `deco`）即可。

## 竖屏适配（9:16）

`--aspect 9:16` 时脚本自动处理：

- 画布 `360×640`，字号按 `min(w,h)/360` 缩放；
- 每行最多 7 字，超出自动折行；
- 波点场行列、二进制雨列数按面积重算；
- HUD 代码块重新贴角，落花数量降到 7。

歌词普遍偏长时，可在 config 中把 `maxCharsPerRow` 调到 6，并同步减小 `particle.fontSize`。

## 目录结构

```
particle-lyric-mv/
├── SKILL.md                     # 技能定义（Agent 读取的入口）
├── README.md                    # 本文件
├── check_install.mjs            # 安装完整性自检（Node 版）
├── check_install.py             # 安装完整性自检（Python 版）
├── generate_mv.py               # Python 一键构建脚本（可选）
├── build_mv.mjs                 # 单文件构建器（模板与逻辑内联）
├── LICENSE
├── templates/
│   └── mv.template.html         # 视效模板（占位符注入）
├── scripts/
│   ├── build.mjs                # 构建主入口
│   ├── bundle.mjs               # 生成单文件 build_mv.mjs
│   └── lib/
│       ├── audio.mjs            # 时长 / RMS 包络 / 转码 / base64
│       ├── lyrics.mjs           # LRC/SRT/文本解析、分段、能量对齐
│       └── themes.mjs           # 5 套主题 + 粒子物理参数
├── reference/
│   └── tuning.md                # 调参速查与常见问题
├── examples/
│   ├── mv.config.json           # 配置样例
│   ├── 我爱你不问归期.lrc        # LRC 歌词样例
│   ├── demo.lrc                 # 示例 MV 歌词
│   ├── demo-song.m4a            # 示例合成音频（仅演示）
│   ├── 示例MV.html              # 可直接打开的示例产物
│   └── 示例说明.md              # 示例重建步骤
└── assets/
    └── preview.svg              # README 视效示意
```

## 作为 Agent 技能使用

本仓库根目录的 `SKILL.md` 同时是技能定义，包含完整工作流与验收清单。

```bash
# Claude Code / Claude Skills
cp -r particle-lyric-mv ~/.claude/skills/particle-lyric-mv

# Trae
mkdir -p .trae/skills && cp -r particle-lyric-mv .trae/skills/particle-lyric-mv
```

之后直接对 Agent 说「把这首歌做成粒子字幕 MV」，并附上音频与歌词即可。

## GitHub 上传检查

GitHub 的 “Add files via upload” **不会解压 zip**，也不会自动补齐目录。上传后仓库根目录至少应包含：

```
SKILL.md
README.md
check_install.mjs
templates/mv.template.html
scripts/build.mjs
scripts/lib/audio.mjs
scripts/lib/lyrics.mjs
scripts/lib/themes.mjs
build_mv.mjs
```

`examples/`、`reference/`、`assets/`、`generate_mv.py` 建议一并上传。

上传后在本机仓库根目录运行：

```bash
node check_install.mjs
```

看到「结论：完整，可构建」再调用技能。若只上传了 `SKILL.md`，Agent 会判定技能不可用，请按自检输出的缺失清单补齐，**不要让它按视效规范自行重写 MV**。

## 验收清单

构建成功 ≠ 完成，打开产物逐项检查：

1. 首屏有标题、页头 meta、VERSE 计数，画布非黑屏；
2. 点 `▶ PLAY` 有声音，字幕粒子在**乐句切换处**凝聚 / 消散；
3. 拖动进度条 seek 后粒子重建，不残留上一句；
4. 长句不溢出画布（竖屏尤其注意）；
5. `● RECORD · WEBM` 能开始 / 停止录制并下载 `.webm`。

## 常见问题

见 [reference/tuning.md](reference/tuning.md)。高频问题：

- **调用时报缺少 `templates/` 或 `scripts/`**：技能包上传不完整。运行 `node check_install.mjs` 查看缺失清单，按「GitHub 上传检查」补齐；应急可改用 `build_mv.mjs`。
- **字幕慢半拍**：LRC 时间戳本身偏移，预处理歌词偏移，不要改渲染逻辑。
- **粒子没散开就换句**：短句多的歌把 `particle.out` 降到 `0.4`。
- **HTML 太大**：base64 约 ×1.37；用 `--bitrate 96` 或 `--external-audio`。
- **录制无反应**：需要 Chrome / Edge 支持 `MediaRecorder` + VP9。

## 版权与合规

本工具只产出素材文件，**不代为上传、不代为发布**。

产物含他人词曲作品时，发布前请自行确认授权：

- 页头 meta 建议填写 `制作/演唱`、`作曲`、`作词`；
- 翻唱 / 二创需确认原曲信息网络传播权与改编权；
- 平台通常要求标注原唱与词曲作者。

## License

[MIT](LICENSE)

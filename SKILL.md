---
name: particle-lyric-mv
description: 把歌曲音频、LRC/SRT/文本歌词与作者信息转成复古像素粒子字幕 MV（离线单文件 HTML，Canvas 视效、能量谷值对齐、WEBM 录制）。当用户要求制作粒子字幕 MV、复古数码 MV、歌词凝聚消散视效或批量生成同类 MV 时使用。
---

# 复古粒子字幕 MV（particle-lyric-mv）

把「歌曲音频 + 歌词 + 作者信息」标准化转换成一款可播放、可录制、可离线分发的像素粒子 MV。产物是**单个 HTML 文件**：音频内嵌、双击即播、内置 WEBM 导出，符合小红书竖版小工具/离线页面的交付习惯。

## 何时使用

- 用户给一首歌 + 歌词，要"这种视效的 MV"（粒子凝聚成字幕、消散、复古数码、HUD 仪表、东方装饰）。
- 用户要批量把多首歌做成同一套视效的系列内容。
- 用户只要其中某一层（例如只保留粒子字幕、去掉赛博雨），需要按分层开关裁剪。

不适用：需要真实视频文件交付且不接受 WEBM 的场景（此时改用 `video-use` 技能做后期）；无音频输入的纯图文页面。

## 输入契约

| 项 | 必需 | 说明 |
|---|---|---|
| 歌曲音频 | ✅ | mp3/m4a/aac/wav/ogg/flac/opus；需沙箱可读 |
| 歌词 | ✅ | `.lrc` / `.srt` / `.vtt` / 纯文本 `.txt` 任一 |
| 歌名 `title` | ✅ | 用于标题、文件名、录制文件名 |
| 作者 `artist` | ⭕ | 制作/演唱署名，出现在页头 meta 与标题 |
| 作曲 `composer` / 作词 `lyricist` | ⭕ | 有版权信息时必须补齐（见「合规」） |
| 主题 `theme` | ⭕ | `cyber-blue`(默认) / `ink-gold` / `peach-blossom` / `jade-mist` / `crimson-noir` |
| 画幅 `aspect` | ⭕ | `16:9`(默认) / `9:16` / `4:3` / `1:1` |

缺必需项时**先问用户**，不要猜歌名或编造歌词。

## 标准流程

### 0. 安装完整性自检（先做，不可跳过）

```bash
node "<SKILL_DIR>/check_install.mjs"
# 没有 Node 时可用 Python 版：python3 "<SKILL_DIR>/check_install.py"
```

- 必须至少有一种构建路径可用：**模块化**（`templates/` + `scripts/lib/` + `scripts/build.mjs`）或**单文件**（`build_mv.mjs`）。
- 若自检失败：**停止**，把缺失清单原样反馈给用户，请其重新上传完整仓库（保留目录结构）或 `git clone` 后重试。
- **不要**因为模板或脚本缺失，就按"视效规范"自行重写一套 MV；那会偏离本技能的交付标准与调参口径。

### 1. 确认素材与目标形态

先确认三件事，任一不明确就提问：歌词是否带时间戳（决定走"解析"还是"自动对齐"）、交付画幅（小红书竖版通常是 `9:16`）、是否需要离线单文件（决定音频内嵌还是外链）。

### 2. 校验工具链与音频

```bash
node -e "console.log(process.version)" && ffmpeg -version | head -1 && ffprobe -version | head -1
```

`build.mjs` 内部会调用 `ffprobe` 取真实时长、`ffmpeg` 解码 PCM 计算 RMS 能量包络。**不要手写时长**——时长一律以 `ffprobe` 结果为准。

### 3. 生成或核对歌词时间轴

- **有 LRC/SRT**：直接解析。脚本会把每句的结束边界吸附到 ±0.45s 内的能量最低点（换气/乐句分界），谷值不明显（能量 >0.55）时保留原边界，避免强行吸附导致错位。
- **纯文本歌词**：按每句字符数权重铺满全曲时长，再逐边界吸附能量谷值。此时**必须提醒用户抽听几个切换点**，因为纯文本没有真实时间信息，自动铺设只能做到"大致贴合"。

### 4. 构建

```bash
node "<SKILL_DIR>/scripts/build.mjs" \
  --audio "<歌曲音频绝对路径>" \
  --lyrics "<歌词绝对路径>" \
  --title "<歌名>" \
  --artist "<作者>" \
  --theme ink-gold --aspect 9:16 \
  --out "dist/<歌名>_复古粒子MV.html"
```

或用配置文件（批量生产推荐）：

```bash
node "<SKILL_DIR>/scripts/build.mjs" --config "<绝对路径>/mv.config.json"
```

若自检提示模块化文件缺失（`templates/` 或 `scripts/lib/` 不可用），改用根目录单文件构建器，参数完全相同、模板与逻辑已内联：

```bash
node "<SKILL_DIR>/build_mv.mjs" \
  --audio "<歌曲音频绝对路径>" \
  --lyrics "<歌词绝对路径>" \
  --title "<歌名>" \
  --artist "<作者>" \
  --theme ink-gold --aspect 9:16 \
  --out "dist/<歌名>_复古粒子MV.html"
```

读取控制台输出的 `时长 / 分段 / 人声区间 / 字幕行数 / 体积`，逐项与用户给的信息核对。

### 5. 验收（不可省略）

必须真正打开产物检查，不能只看构建成功：

1. 首屏能看到标题、页头 meta、VERSE 计数，画布非黑屏；
2. 点 ▶ PLAY 后有声音，且字幕粒子在**乐句切换处**凝聚/消散，不是提前或滞后；
3. 拖动进度条 seek 后粒子能重建，不残留上一句；
4. 长句没有溢出画布（竖屏尤其注意，见「竖屏适配」）；
5. 点 ● RECORD · WEBM 能开始/停止录制并下载 `.webm`。

### 6. 交付

产物写入用户指定路径；未指定时写当前工作目录。向用户说明：文件是离线单文件、双击即播、内置录制按钮可导出带音轨视频。

## 视效分层规范

渲染为 7 层叠加，顺序固定，改层级会破坏观感：

| 层 | 函数 | 作用 | 关键参数 |
|---|---|---|---|
| 1 | `renderBG` | 复古波点场（三重正弦干涉底纹） | `bg.rows/cols`、`th=0.42` 阈值 |
| 2 | `drawRain` | 二进制雨（贴边 20% 加亮 1.7×） | `rain.count/vMin/tail` |
| 3 | `buildLine`+`updateParticles` | **粒子字幕核心**：文字→像素采样→弹簧凝聚→爆散 | `particle.k/damp/burst/out` |
| 4 | `drawHUD` | HUD 角框 + 代码块 + SIG/REC 状态 + 故障亮线 | `hud.blocks/glitchChance` |
| 5 | `drawStaticDeco`+`drawDeco` | 东方装饰：檐角、梅枝递归分叉、落花 | `deco.branches/petalCount` |
| 6 | CSS `.crt`/`.vignette` | 扫描线 + 暗角 | 模板固定 |
| 7 | `<audio>` + `MediaRecorder` | 音轨与 WEBM 导出 | `outputName` |

粒子字幕的物理模型是这套视效的灵魂，调参口径：

- `k=0.045, damp=0.86` → 凝聚手感。k 调大更"硬"、更小更"飘"。
- `out=0.75` → 句子结束前 0.75s 开始爆散，制造与下一句的呼吸间隙。
- `stagger=0.25` → 粒子形成时差，产生错落凝聚感；调大更散漫。
- `sampleStep=2, alpha=140` → 粒子密度。step=1 粒子数翻 4 倍，低端设备会掉帧。
- `spawnMin/spawnRange` → 粒子从画面中心多远的环带飞入。

装饰层使用 `mulberry32(seed)` 确定性伪随机，**同 seed 重建结果完全一致**；换 seed 即换一枝梅花的姿态，不要改成 `Math.random()`（会逐帧闪烁）。

## 竖屏适配（9:16）

小红书竖版必须走 `--aspect 9:16`，脚本已自动处理：

- 画布 360×640，粒子字号按 `min(w,h)/360` 缩放；
- 每行最多 7 字，超出自动折行（`maxCharsPerRow` 可在 config 覆盖）；
- 波点场行列、二进制雨列数按面积重算，避免竖屏过密；
- HUD 代码块重新贴角，落花数量降到 7。

若用户歌词句子普遍很长，把 `maxCharsPerRow` 调到 6 并同步减小 `particle.fontSize`。

## 小红书发布合规

这套模板的输出物含他人词曲作品，**发布前必须确认授权**：

- 页头 meta 一定带 `制作/演唱`、`作曲`、`作词`（有则必填）；`--composer/--lyricist` 传入即自动排版。
- 翻唱/二创需自行确认原曲信息网络传播权与改编权可用；平台通常要求标注原唱与词曲作者。
- 内嵌音频会让 HTML 体积 ≈ 音频 × 1.37（base64 开销）。若平台对离线包体积有限制，用 `--bitrate 96` 降码率，或改用 `--external-audio` 输出外链音频版（音频文件需一并随包分发）。
- 本技能**不代为上传、不代为发布**，只产出素材文件。

## 禁止事项

- 不手写或沿用上一次 `DUR`；时长一律 `ffprobe` 实测。
- 不把纯文本歌词的自动对齐结果当成精校成果交付而不提醒用户抽听。
- 不修改 `templates/mv.template.html` 里的渲染顺序；需要裁剪视效层时，改 `deco.enabled` / 主题参数或在 config 里加开关。
- 不引入 npm 依赖；本技能只依赖系统已安装的 `ffmpeg/ffprobe` 与 Node 内置模块。
- 不在未确认授权的情况下把他人完整歌曲内嵌进可分发文件。
- 不在自检失败时绕开本技能自行重写视效；先补齐文件，或用 `build_mv.mjs` 单文件构建器。

## 相关文件

- `README.md` — 仓库说明、安装、参数与合规
- `check_install.mjs` / `check_install.py` — 安装完整性自检（缺失文件 / 空壳 / 工具链）
- `generate_mv.py` — Python 一键构建脚本（可选包装，参数与 build.mjs 一致）
- `build_mv.mjs` — 单文件构建器（模板与逻辑内联，无目录依赖）
- `templates/mv.template.html` — 视效模板（占位符注入，勿直接改产物）
- `scripts/build.mjs` — 构建主入口
- `scripts/bundle.mjs` — 生成单文件 `build_mv.mjs`
- `scripts/lib/audio.mjs` — 时长探测、RMS 包络、转码、base64 内嵌
- `scripts/lib/lyrics.mjs` — LRC/SRT/纯文本解析、主副歌分段、能量对齐
- `scripts/lib/themes.mjs` — 5 套主题配色 + 粒子物理/波点场/雨/HUD/装饰参数
- `reference/tuning.md` — 调参速查与常见问题
- `examples/mv.config.json` — 配置样例
- `examples/示例MV.html` — 可直接打开的示例产物
- `examples/示例说明.md` — 示例素材与重建步骤

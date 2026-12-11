# 调参速查

## config 全字段

```json
{
  "audio": "song.m4a",
  "lyrics": "song.lrc",
  "lyricsFormat": "lrc",
  "title": "歌名",
  "artist": "作者",
  "composer": "作曲",
  "lyricist": "作词",
  "theme": "cyber-blue",
  "aspect": "9:16",
  "out": "dist/mv.html",
  "label": "MV",
  "seed": 20261209,
  "embedBitrate": 128,
  "externalAudio": false,
  "noDeco": false,
  "maxCharsPerRow": 7,
  "align": { "window": 0.45, "minGap": 0.15, "lead": 0.4, "tail": 0.6 }
}
```

`lyricsFormat` 留空即自动探测（含 `-->` → srt；含 `[mm:ss.xx]` → lrc；否则 plain）。

## 常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
| 字幕比人声慢半拍 | LRC 时间戳本身偏移 | 在 config 里给歌词整体加/减偏移（预处理 LRC 的 `[mm:ss.xx]`），不要改渲染逻辑 |
| 句子切换时粒子没散开就换下一句 | `particle.out` 大于句长 | 短句多的歌降到 `0.4` |
| 粒子太稀、字看不清 | `sampleStep=2` + `alpha=140` | `alpha` 降到 100，或 `fontSize` 调大 |
| 粒子太密导致掉帧 | 采样过细 | `sampleStep` 升到 3；`rain.count` 降到 12 |
| 长句溢出画布 | 折行阈值过高 | 降 `maxCharsPerRow`，或降 `particle.fontSize` |
| 竖屏底部 HUD 与字幕重叠 | `lyricY` 偏低 | 模板里 `particle.lyricY` 降到 0.44 |
| 梅花每帧抖动 | seed 被改成随机 | 恢复固定 `seed`，装饰层必须确定性 |
| HTML 体积过大传不上去 | base64 内嵌开销 ≈ ×1.37 | `--bitrate 96`；或 `--external-audio` 输出外链版 |
| 录制按钮无反应 | 浏览器不支持 `MediaRecorder`/VP9 | 换 Chrome/Edge；`onerror` 会在状态栏提示原因 |
| 首帧黑屏 | 音频未加载即渲染 | 正常现象，点 PLAY 后出现；需首帧预览图则另生成封面 |

## 主题选择口径

- `cyber-blue` — 默认，复刻参考成品。现代流行、电子、数码感。
- `ink-gold` — 诗词朗诵、国风、古风机朗吟唱。金色粒子 + 暖檐角。
- `peach-blossom` — 甜系情歌、少女向。
- `jade-mist` — 山水、禅意、民谣。
- `crimson-noir` — 戏腔、武侠、情绪强烈的歌。

新增主题只需在 `themes.mjs` 的 `THEMES` 加一项，字段结构照抄 `cyber-blue`：`root`（页面 CSS token）、`canvas.dotField`、`palettes`（按 verse 轮换的粒子三色组）、`rain`、`hud`、`deco`。

## 分段逻辑

`segmentVerses` 用「歌词指纹」判定副歌：去标点后的纯文字出现 ≥2 次即视为副歌，副歌复用首次出现的段号，相邻同段合并。页头 `VERSE x/N` 的 N 即合并后段数。

如果一首歌的副歌只出现一次（无重复），分段会退化为逐段递增，此时 `N` 偏大属正常；需要人工指定分段时，直接在 LRC 里用空行或 `[Verse]` / `[Chorus]` 标记行辅助，或改 `chorusFps` 判定阈值。

## 批量生产

一个目录放多组 `xxx.config.json`，循环调用：

```bash
for f in configs/*.json; do node "<SKILL_DIR>/build.mjs" --config "$f"; done
```

保持 `seed` 一致可让同一系列装饰形态统一；刻意换 `seed` 可让每首的梅枝姿态不同，避免系列内容看起来完全雷同。

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
复古粒子字幕 MV · Python 一键构建脚本

对 scripts/build.mjs 的轻量包装：检查依赖、透传参数、构建完成后可直接打开产物。
只使用 Python 标准库，无需 pip install。

用法：
    python generate_mv.py --audio song.mp3 --lyrics song.lrc --title "歌名" --artist "作者"
    python generate_mv.py --config mv.config.json
    python generate_mv.py --config mv.config.json --open

参数与 node scripts/build.mjs 完全一致，详见 README.md。
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BUILD_SCRIPT = ROOT / "scripts" / "build.mjs"


def fail(message: str) -> None:
    print(f"\n✗ {message}\n", file=sys.stderr)
    raise SystemExit(1)


def safe_name(value: str) -> str:
    """与 build.mjs 的 safeName 保持一致，用于推断默认产物路径。"""
    name = re.sub(r'[\\/:*?"<>|\s]+', "_", str(value)).strip("_")
    return name or "mv"


def check_tools() -> None:
    if not shutil.which("node"):
        fail("未检测到 Node.js（需要 ≥ 18）。请先安装：https://nodejs.org/")
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            fail(f"未检测到 {tool}，无法分析音频。macOS 可执行 brew install ffmpeg。")
    if not BUILD_SCRIPT.is_file():
        fail(f"构建脚本缺失：{BUILD_SCRIPT}")


def read_config(config_path: Path | None) -> dict:
    if not config_path:
        return {}
    try:
        return json.loads(config_path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        fail(f"配置文件不存在：{config_path}")
    except json.JSONDecodeError as exc:
        fail(f"配置文件不是合法 JSON：{config_path}（{exc}）")


def expected_output(args: argparse.Namespace, config: dict) -> Path | None:
    """推断产物路径，仅用于 --open；实际路径以 build.mjs 输出为准。"""
    if args.out:
        return (Path.cwd() / args.out).expanduser().resolve()
    if config.get("out"):
        return (Path.cwd() / config["out"]).expanduser().resolve()
    title = args.title or config.get("title")
    if not title:
        return None
    return (Path.cwd() / f"{safe_name(title)}_复古粒子MV.html").resolve()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="把歌曲音频 + 歌词 + 作者信息构建成复古像素粒子字幕 MV（离线单文件 HTML）。",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="示例：\n"
        "  python generate_mv.py --audio song.m4a --lyrics song.lrc --title 歌名 --artist 作者\n"
        "  python generate_mv.py --config mv.config.json --open",
    )
    parser.add_argument("--config", help="JSON 配置文件；命令行参数优先")
    parser.add_argument("--audio", help="歌曲音频路径")
    parser.add_argument("--lyrics", help="歌词路径（.lrc / .srt / .vtt / .txt）")
    parser.add_argument("--format", dest="lyrics_format", choices=["lrc", "srt", "plain"], help="强制歌词格式")
    parser.add_argument("--title", help="歌名")
    parser.add_argument("--artist", help="制作 / 演唱")
    parser.add_argument("--composer", help="作曲")
    parser.add_argument("--lyricist", help="作词")
    parser.add_argument("--theme", help="主题：cyber-blue / ink-gold / peach-blossom / jade-mist / crimson-noir")
    parser.add_argument("--aspect", help="画幅：16:9 / 9:16 / 4:3 / 1:1")
    parser.add_argument("--out", help="产物 HTML 路径")
    parser.add_argument("--bitrate", type=int, help="内嵌音频码率（kbps，默认 128）")
    parser.add_argument("--external-audio", action="store_true", help="输出外链音频版")
    parser.add_argument("--no-deco", action="store_true", help="关闭檐角 / 梅枝 / 落花装饰层")
    parser.add_argument("--seed", type=int, help="装饰确定性随机种子")
    parser.add_argument("--label", help="页头 meta 标签，默认 MV")
    parser.add_argument("--open", action="store_true", help="构建完成后用默认浏览器打开产物")
    return parser.parse_args()


def build_command(args: argparse.Namespace) -> list[str]:
    node = shutil.which("node") or "node"
    cmd = [node, str(BUILD_SCRIPT)]

    if args.config:
        cmd += ["--config", args.config]
    if args.audio:
        cmd += ["--audio", args.audio]
    if args.lyrics:
        cmd += ["--lyrics", args.lyrics]
    if args.lyrics_format:
        cmd += ["--format", args.lyrics_format]
    if args.title:
        cmd += ["--title", args.title]
    if args.artist:
        cmd += ["--artist", args.artist]
    if args.composer:
        cmd += ["--composer", args.composer]
    if args.lyricist:
        cmd += ["--lyricist", args.lyricist]
    if args.theme:
        cmd += ["--theme", args.theme]
    if args.aspect:
        cmd += ["--aspect", args.aspect]
    if args.out:
        cmd += ["--out", args.out]
    if args.bitrate is not None:
        cmd += ["--bitrate", str(args.bitrate)]
    if args.external_audio:
        cmd.append("--external-audio")
    if args.no_deco:
        cmd.append("--no-deco")
    if args.seed is not None:
        cmd += ["--seed", str(args.seed)]
    if args.label:
        cmd += ["--label", args.label]
    return cmd


def main() -> int:
    args = parse_args()
    check_tools()
    config = read_config(Path(args.config) if args.config else None)

    command = build_command(args)
    result = subprocess.run(command, cwd=Path.cwd())

    if result.returncode != 0:
        return result.returncode

    output = expected_output(args, config)
    if output and output.is_file():
        print(f"  打开产物  {output}")
        if args.open:
            webbrowser.open(output.as_uri())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

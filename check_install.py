#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
复古粒子字幕 MV · 安装完整性自检

检查技能包是否包含构建所需的全部文件、文件是否为空壳、工具链是否可用。
只使用 Python 标准库，可在调用技能的第一步运行。

用法：
    python3 check_install.py
    python3 check_install.py --json

退出码：0 = 可构建；1 = 文件缺失或工具链不可用。
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# (相对路径, 最小字节数, 关键标记, 是否核心)
FILES = [
    ("SKILL.md", 1000, "name:", True),
    ("README.md", 1000, "particle-lyric-mv", False),
    ("templates/mv.template.html", 10000, "{{CFG_JSON}}", True),
    ("scripts/build.mjs", 5000, "main();", True),
    ("scripts/lib/audio.mjs", 3000, "rmsEnvelope", True),
    ("scripts/lib/lyrics.mjs", 5000, "alignToEnergy", True),
    ("scripts/lib/themes.mjs", 5000, "THEMES", True),
    ("build_mv.mjs", 30000, "TEMPLATE_HTML", False),
    ("generate_mv.py", 3000, "def main", False),
    ("check_install.py", 1000, "check_install", False),
    ("check_install.mjs", 1500, "check_install", False),
    ("examples/demo.lrc", 100, "[00:", False),
    ("examples/mv.config.json", 200, '"title"', False),
    ("examples/示例MV.html", 100000, "data:audio", False),
]

TOOLS = ["node", "ffmpeg", "ffprobe"]


def inspect(rel: str, min_bytes: int, marker: str) -> dict:
    path = ROOT / rel
    if not path.is_file():
        return {"path": rel, "status": "MISS", "detail": "文件不存在"}
    size = path.stat().st_size
    if size < min_bytes:
        return {"path": rel, "status": "BAD", "detail": f"仅 {size} B，疑似空壳（期望 ≥{min_bytes} B）"}
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError as exc:
        return {"path": rel, "status": "BAD", "detail": f"无法读取：{exc}"}
    if marker and marker not in text:
        return {"path": rel, "status": "BAD", "detail": f"缺少关键标记 {marker!r}"}
    return {"path": rel, "status": "OK", "detail": f"{size:,} B"}


def tool_status(name: str) -> dict:
    found = shutil.which(name)
    return {"name": name, "ok": bool(found), "path": found or "未安装"}


def main() -> int:
    as_json = "--json" in sys.argv[1:]
    rows = [inspect(rel, size, marker) for rel, size, marker, _ in FILES]

    by_path = {row["path"]: row for row in rows}
    modular = all(
        by_path[p]["status"] == "OK"
        for p in (
            "templates/mv.template.html",
            "scripts/build.mjs",
            "scripts/lib/audio.mjs",
            "scripts/lib/lyrics.mjs",
            "scripts/lib/themes.mjs",
        )
    )
    standalone = by_path["build_mv.mjs"]["status"] == "OK"
    core = by_path["SKILL.md"]["status"] == "OK"
    tools = [tool_status(t) for t in TOOLS]
    tools_ok = all(t["ok"] for t in tools)
    ok = core and tools_ok and (modular or standalone)

    if as_json:
        print(json.dumps({
            "ok": ok,
            "core": core,
            "modular": modular,
            "standalone": standalone,
            "tools_ok": tools_ok,
            "files": rows,
            "tools": tools,
            "root": str(ROOT),
        }, ensure_ascii=False, indent=2))
        return 0 if ok else 1

    print("\n复古粒子字幕 MV · 安装完整性自检")
    print("=" * 56)
    for (rel, _, _, required), row in zip(FILES, rows):
        flag = {"OK": "[OK]  ", "MISS": "[MISS]", "BAD": "[BAD] "}[row["status"]]
        tag = "" if required else "（可选）"
        print(f"{flag} {rel:<32} {row['detail']}{tag}")

    print("-" * 56)
    print(f"模块化构建  {'可用' if modular else '不可用'}  (templates/ + scripts/lib/)")
    print(f"单文件构建  {'可用' if standalone else '不可用'}  (build_mv.mjs)")
    for t in tools:
        print(f"工具链      {t['name']:<8} {'OK  ' if t['ok'] else '缺失'} {t['path']}")

    print("-" * 56)
    if ok:
        print("结论：完整，可构建。")
        if not modular:
            print("提示：模块化文件缺失，请重新上传 templates/ 与 scripts/lib/；当前可先用 build_mv.mjs 兜底。")
        if not standalone:
            print("提示：单文件构建器缺失，可运行 node scripts/bundle.mjs 重新生成。")
    else:
        print("结论：不可构建，请先补齐缺失文件。")
        if not core:
            print("· SKILL.md 缺失或损坏，请重新上传完整技能包。")
        if not (modular or standalone):
            print("· 没有任何可用构建路径：需要 templates/ + scripts/lib/ + scripts/build.mjs，")
            print("  或根目录单文件 build_mv.mjs。")
            print("· 不要只上传 SKILL.md；GitHub 上传时请保留目录结构。")
        if not tools_ok:
            missing = "、".join(t["name"] for t in tools if not t["ok"])
            print(f"· 缺少工具链：{missing}。安装后重试。")
        print("\n修复后重新运行：python3 check_install.py")
    print()
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())

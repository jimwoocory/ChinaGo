# -*- coding: utf-8 -*-
"""小小棋友会 · 离线文件夹型课件构建脚本（index.html + video/*.mp4）
用法:
  python tools/build_lesson.py 01           # 构建第 1 课到 out/第01课_围棋的起源与规则/
  python tools/build_lesson.py 02           # 构建第 2 课到 out/第02课_棋子的气/
"""
import base64
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE_DIR = os.path.join(ROOT, "engine")
LESSONS_DIR = os.path.join(ROOT, "lessons")
OUT_DIR = os.path.join(ROOT, "out")


def js_unquoted_steps(steps_list):
    """生成键名不加引号、id 在首位的 JS 数组字面量，严格兼容一体机启动器正则。"""
    def q(s):
        return json.dumps(str(s), ensure_ascii=False)

    lines = ["["]
    for idx, st in enumerate(steps_list):
        parts = [f'id: {q(st["id"])}']
        if "minute" in st:
            parts.append(f'minute: {q(st["minute"])}')
        if "title" in st:
            parts.append(f'title: {q(st["title"])}')
        for k, v in st.items():
            if k in ("id", "minute", "title"):
                continue
            if re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", k):
                parts.append(f"{k}: {json.dumps(v, ensure_ascii=False)}")
        comma = "," if idx < len(steps_list) - 1 else ""
        lines.append("  { " + ", ".join(parts) + " }" + comma)
    lines.append("]")
    return "\n".join(lines)


def load_image_uris(asset_names):
    out = {}
    search_dirs = [
        os.path.join(ROOT, "assets", "ui"),
        os.path.join(ROOT, "assets", "characters"),
        os.path.join(ROOT, "assets", "scenes"),
    ]
    for name in asset_names:
        found = None
        for d in search_dirs:
            for ext in (".webp", ".png", ".jpg"):
                p = os.path.join(d, name + ext)
                if os.path.exists(p):
                    found = (p, ext)
                    break
            if found:
                break
        if not found:
            print(f"[WARN] missing image asset: {name}")
            continue
        p, ext = found
        mime = "image/webp" if ext == ".webp" else "image/png" if ext == ".png" else "image/jpeg"
        b64 = base64.b64encode(open(p, "rb").read()).decode("ascii")
        out[name] = f"data:{mime};base64,{b64}"
    return out


def load_voice_maps(audio_subdir):
    voice_uris = {}
    voice_durs = {}
    if not audio_subdir:
        return voice_uris, voice_durs
    script_path = os.path.join(LESSONS_DIR, f"{audio_subdir}_audio_script.json")
    dur_path = os.path.join(LESSONS_DIR, f"{audio_subdir}_audio_durations.json")
    ad = os.path.join(ROOT, "assets", "audio", audio_subdir)
    if not os.path.exists(script_path) or not os.path.isdir(ad):
        return voice_uris, voice_durs
    items = json.load(open(script_path, encoding="utf-8"))
    durs = json.load(open(dur_path, encoding="utf-8")) if os.path.exists(dur_path) else {}
    for it in items:
        cid = it["id"]
        text = it["text"]
        mp3_p = os.path.join(ad, f"{cid}.mp3")
        if os.path.exists(mp3_p):
            b64 = base64.b64encode(open(mp3_p, "rb").read()).decode("ascii")
            voice_uris[text] = f"data:audio/mpeg;base64,{b64}"
            voice_durs[text] = durs.get(cid, 0.0)
    return voice_uris, voice_durs


def copy_videos(video_ids, dest_video_dir):
    os.makedirs(dest_video_dir, exist_ok=True)
    # Remove stale mp4s not in video_ids
    keep = {f"{vid}.mp4" for vid in video_ids}
    for fn in os.listdir(dest_video_dir):
        if fn.endswith(".mp4") and fn not in keep:
            os.remove(os.path.join(dest_video_dir, fn))
    src_dir = os.path.join(ROOT, "assets", "video")
    copied = 0
    total_bytes = 0
    missing = []
    for vid in video_ids:
        sp = os.path.join(src_dir, f"{vid}.mp4")
        dp = os.path.join(dest_video_dir, f"{vid}.mp4")
        if os.path.isfile(sp):
            shutil.copy2(sp, dp)
            copied += 1
            total_bytes += os.path.getsize(dp)
        else:
            missing.append(vid)
    if missing:
        print(f"[WARN] missing transcoded videos ({len(missing)}): {', '.join(missing)}")
    return copied, total_bytes


def load_inline_videos(video_ids):
    src_dir = os.path.join(ROOT, "assets", "video")
    out = {}
    total_bytes = 0
    missing = []
    for vid in video_ids:
        sp = os.path.join(src_dir, f"{vid}.mp4")
        if os.path.isfile(sp):
            raw = open(sp, "rb").read()
            total_bytes += len(raw)
            out[vid] = base64.b64encode(raw).decode("ascii")
        else:
            missing.append(vid)
    if missing:
        print(f"[WARN] missing inline videos ({len(missing)}): {', '.join(missing)}")
    return out, total_bytes


def build(target, inline_videos=False, custom_out_dir=None):
    os.makedirs(OUT_DIR, exist_ok=True)
    meta_path = os.path.join(LESSONS_DIR, f"lesson{target}_meta.json")
    if not os.path.exists(meta_path):
        raise FileNotFoundError(f"Missing {meta_path}")
    meta = json.load(open(meta_path, encoding="utf-8"))
    lesson_js = open(os.path.join(LESSONS_DIR, f"lesson{target}.js"), encoding="utf-8").read()
    title = meta["title"]
    assets = meta["assets"]
    steps_list = meta["steps"]
    video_ids = meta.get("videos", [])
    voice_uris, voice_durs = load_voice_maps(meta.get("audioDir", f"l{target}"))

    folder_name = meta.get("outFolderName") or os.path.splitext(meta["outFileName"])[0]
    lesson_out_dir = custom_out_dir if custom_out_dir else os.path.join(OUT_DIR, folder_name)
    os.makedirs(lesson_out_dir, exist_ok=True)

    img_uris = load_image_uris(assets)
    css = open(os.path.join(ENGINE_DIR, "shell.css"), encoding="utf-8").read()
    engine_files = ["board.js", "audio.js", "records.js", "teacher.js", "freeboard.js", "story.js", "widgets.js", "cursor3d.js", "core.js"]
    engine_js = "\n\n".join(open(os.path.join(ENGINE_DIR, fn), encoding="utf-8").read() for fn in engine_files)

    steps_literal = js_unquoted_steps(steps_list)

    fav_tag = f'<link rel="icon" type="image/webp" href="{img_uris["brand_logo"]}" />' if "brand_logo" in img_uris else ""

    inline_vid_script = ""
    inline_v_bytes = 0
    if inline_videos:
        vid_b64_map, inline_v_bytes = load_inline_videos(video_ids)
        inline_vid_script = f"\nwindow.XXQY_VIDEOS = {json.dumps(vid_b64_map, ensure_ascii=False)};"

    html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<meta name="theme-color" content="#fffdf7" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<title>{title}</title>
{fav_tag}
<style>
{css}
</style>
</head>
<body>
<div id="appShell"></div>
<script>
const LESSON_STEPS = {steps_literal};
window.LESSON_STEPS = LESSON_STEPS;
</script>
<script>
window.XXQY_IMAGES = {json.dumps(img_uris, ensure_ascii=False)};
window.XXQY_VOICE = {json.dumps(voice_uris, ensure_ascii=False)};
window.XXQY_VOICE_DUR = {json.dumps(voice_durs, ensure_ascii=False)};{inline_vid_script}
</script>
<script>
{engine_js}
</script>
<script>
{lesson_js}
</script>
</body>
</html>
"""
    index_path = os.path.join(lesson_out_dir, "index.html")
    open(index_path, "w", encoding="utf-8").write(html)
    html_mb = os.path.getsize(index_path) / (1024 * 1024)
    if inline_videos:
        # Also sync any named *.html copy in custom_out_dir so both index.html and named HTML stay identical
        for fn in os.listdir(lesson_out_dir):
            if fn.lower().endswith(".html") and fn != "index.html":
                shutil.copy2(index_path, os.path.join(lesson_out_dir, fn))
        stale_vdir = os.path.join(lesson_out_dir, "video")
        if os.path.isdir(stale_vdir):
            shutil.rmtree(stale_vdir)
        stale_pdir = os.path.join(lesson_out_dir, "previews")
        if os.path.isdir(stale_pdir):
            shutil.rmtree(stale_pdir)
        v_copied, v_bytes = len(video_ids), 0
        print(
            f"BUILT STANDALONE WEB {lesson_out_dir} | index.html={html_mb:.2f} MB "
            f"(inlined {v_copied} videos = {inline_v_bytes/1024/1024:.2f} MB raw) | "
            f"imgs={len(img_uris)} voice={len(voice_uris)} steps={len(steps_list)}"
        )
    else:
        v_copied, v_bytes = copy_videos(video_ids, os.path.join(lesson_out_dir, "video"))
        try:
            from gen_phase_previews import generate_for_target
            generate_for_target(target, lesson_out_dir)
        except Exception as e:
            print(f"[WARN] phase preview generation skipped: {e}")
        vid_mb = v_bytes / (1024 * 1024)
        print(
            f"BUILT {lesson_out_dir} | index.html={html_mb:.2f} MB | "
            f"videos={v_copied}/{len(video_ids)} ({vid_mb:.2f} MB) | "
            f"total={(html_mb + vid_mb):.2f} MB | imgs={len(img_uris)} voice={len(voice_uris)} steps={len(steps_list)}"
        )


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("target", nargs="?", default="01")
    ap.add_argument("--inline-videos", action="store_true")
    ap.add_argument("--out-dir", default=None)
    ns = ap.parse_args()
    build(ns.target, inline_videos=ns.inline_videos, custom_out_dir=ns.out_dir)

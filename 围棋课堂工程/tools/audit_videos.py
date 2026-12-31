# -*- coding: utf-8 -*-
"""2fps (每 0.5 秒一帧) 高清视频审片联排图生成器
用法:
  python tools/audit_videos.py L1-V01 L1-V03
  python tools/audit_videos.py --all
"""
import glob
import json
import math
import os
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RET_DIR = os.path.join(ROOT, "video_prod", "returned")
MANIFEST_PATH = os.path.join(ROOT, "video_prod", "shots_manifest.json")


def get_font(size=18):
    for p in [
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\arialbd.ttf",
    ]:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def probe_video(mp4_path):
    cmd = [
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate",
        "-of", "json", mp4_path,
    ]
    r = subprocess.run(cmd, capture_output=True, text=True, check=True)
    info = json.loads(r.stdout)
    v_stream = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), {})
    a_stream = next((s for s in info.get("streams", []) if s.get("codec_type") == "audio"), None)
    fmt = info.get("format", {})
    return {
        "width": v_stream.get("width", 0),
        "height": v_stream.get("height", 0),
        "fps": v_stream.get("r_frame_rate", ""),
        "duration": round(float(fmt.get("duration", 0)), 2),
        "size_mb": round(int(fmt.get("size", 0)) / (1024 * 1024), 2),
        "has_audio": a_stream is not None,
    }


def audit_one(shot_id, mp4_path):
    meta = probe_video(mp4_path)
    frames_dir = os.path.join(RET_DIR, f"_frames_{shot_id}")
    os.makedirs(frames_dir, exist_ok=True)
    for old in glob.glob(os.path.join(frames_dir, "*.png")):
        os.remove(old)

    # Extract full 1280x720 at 2 fps (every 0.5s)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", mp4_path,
            "-vf", "fps=2",
            os.path.join(frames_dir, "f_%03d.png"),
        ],
        check=True,
    )
    frame_files = sorted(glob.glob(os.path.join(frames_dir, "f_*.png")))
    if not frame_files:
        raise RuntimeError(f"No frames extracted for {shot_id}")

    # Save 1 full-res 1280x720 mid-action frame for fine finger/face inspection
    mid_idx = len(frame_files) // 2
    mid_out = os.path.join(RET_DIR, f"audit_{shot_id}_fullmid.jpg")
    Image.open(frame_files[mid_idx]).convert("RGB").save(mid_out, quality=93)

    # Build 2x4 contact sheets (each tile 640x360 + 28px label header = 640x388)
    tile_w, tile_h, head_h = 640, 360, 28
    cols, rows_per_page = 2, 4
    per_page = cols * rows_per_page
    pages = math.ceil(len(frame_files) / per_page)
    font = get_font(17)
    sheet_paths = []

    for p in range(pages):
        chunk = frame_files[p * per_page : (p + 1) * per_page]
        rows = math.ceil(len(chunk) / cols)
        cw = cols * tile_w + (cols + 1) * 8
        ch = rows * (tile_h + head_h) + (rows + 1) * 8
        sheet = Image.new("RGB", (cw, ch), (26, 30, 38))
        draw = ImageDraw.Draw(sheet)
        for idx, fp in enumerate(chunk):
            g_idx = p * per_page + idx
            t_sec = g_idx * 0.5
            r = idx // cols
            c = idx % cols
            x0 = 8 + c * (tile_w + 8)
            y0 = 8 + r * (tile_h + head_h + 8)
            draw.rectangle([x0, y0, x0 + tile_w, y0 + head_h], fill=(42, 50, 66))
            lbl = f"{shot_id}  #{g_idx+1:02d}  t={t_sec:.1f}s / {meta['duration']:.2f}s  ({meta['width']}x{meta['height']})"
            draw.text((x0 + 10, y0 + 4), lbl, fill=(255, 236, 170), font=font)
            im = Image.open(fp).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
            sheet.paste(im, (x0, y0 + head_h))
        sp = os.path.join(RET_DIR, f"audit_{shot_id}_p{p+1}.jpg")
        sheet.save(sp, quality=92)
        sheet_paths.append(sp)

    print(
        f"[AUDIT] {shot_id}: {meta['width']}x{meta['height']} dur={meta['duration']}s "
        f"frames={len(frame_files)} sheets={len(sheet_paths)} audio={meta['has_audio']} ({meta['size_mb']} MB)"
    )
    return meta, sheet_paths


def main():
    manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))
    targets = sys.argv[1:]
    shots = manifest["shots"]
    if not targets or "--all" in targets:
        selected = shots
    else:
        tset = set(targets)
        selected = [s for s in shots if s["id"] in tset]

    for s in selected:
        sid = s["id"]
        candidates = [
            os.path.join(RET_DIR, f"{sid}.mp4"),
            os.path.join(RET_DIR, s.get("file", "")) if s.get("file") else "",
        ]
        mp4 = next((c for c in candidates if c and os.path.isfile(c)), None)
        if not mp4:
            print(f"[SKIP] {sid}: file not found yet")
            continue
        audit_one(sid, mp4)


if __name__ == "__main__":
    main()

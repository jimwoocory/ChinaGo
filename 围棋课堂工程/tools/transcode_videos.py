# -*- coding: utf-8 -*-
"""将审片通过的视频统一转码为无声 H.264 720p faststart MP4，输出至 assets/video/<SHOT_ID>.mp4"""
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RET_DIR = os.path.join(ROOT, "video_prod", "returned")
OUT_VIDEO_DIR = os.path.join(ROOT, "assets", "video")
MANIFEST_PATH = os.path.join(ROOT, "video_prod", "shots_manifest.json")


def transcode_all(only_ids=None):
    os.makedirs(OUT_VIDEO_DIR, exist_ok=True)
    manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))
    total_bytes = 0
    done = 0
    for s in manifest["shots"]:
        sid = s["id"]
        if only_ids and sid not in only_ids:
            continue
        if s.get("status") not in ("approved", "ready"):
            # Also allow if <sid>.mp4 exists and --force passed
            if "--force" not in sys.argv:
                continue
        candidates = [
            os.path.join(RET_DIR, f"{sid}.mp4"),
            os.path.join(RET_DIR, s.get("file", "")) if s.get("file") else "",
        ]
        src = next((c for c in candidates if c and os.path.isfile(c)), None)
        if not src:
            print(f"[MISS] {sid}")
            continue
        dst = os.path.join(OUT_VIDEO_DIR, f"{sid}.mp4")
        vf = (
            "scale=1336:752,crop=1280:720"
            if sid == "L1-V05"
            else "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2"
        )
        cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-i", src,
            "-an",
            "-vf", vf,
            "-r", "24",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-profile:v", "main",
            "-crf", "24",
            "-preset", "slow",
            "-movflags", "+faststart",
            dst,
        ]
        subprocess.run(cmd, check=True)
        sz = os.path.getsize(dst)
        total_bytes += sz
        done += 1
        print(f"[OK] {sid}.mp4 -> {sz / 1024:.0f} KB")
    print(f"TOTAL transcoded={done}, size={total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    ids = [a for a in sys.argv[1:] if not a.startswith("--")]
    transcode_all(set(ids) if ids else None)

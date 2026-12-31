# -*- coding: utf-8 -*-
"""绿幕角色抠图与场景 WebP 缩放工具
用法:
  python tools/matte.py                      # 批量处理 assets/raw/ 下所有角色与场景
  python tools/matte.py --preview            # 额外生成深/浅双底预览图到 out/matte_preview/
"""
import argparse
import os
import sys
import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "assets", "raw")
CHAR_DIR = os.path.join(ROOT, "assets", "characters")
SCENE_DIR = os.path.join(ROOT, "assets", "scenes")
PREV_DIR = os.path.join(ROOT, "out", "matte_preview")


def chroma_key_green(img_path, h_lo=35, h_hi=88, s_lo=70, v_lo=55):
    bgr = cv2.imdecode(np.fromfile(img_path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(img_path)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    # Identify chroma green background
    mask_bg = cv2.inRange(hsv, np.array([h_lo, s_lo, v_lo]), np.array([h_hi, 255, 255]))
    alpha = 255 - mask_bg

    # 1px erode to cut out any anti-aliased bright green rim, then 1.5px Gaussian feather
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    alpha = cv2.erode(alpha, kernel, iterations=1)
    alpha = cv2.GaussianBlur(alpha, (0, 0), sigmaX=1.2, sigmaY=1.2)
    alpha = np.where(alpha < 18, 0, alpha).astype(np.uint8)

    # Despill green channel wherever G exceeds max(R, B) on semi-transparent / edge zone
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    edge_zone = (alpha > 0) & (alpha < 252)
    # Also gently catch strong pure green reflections inside outer 5px ring
    dil = cv2.dilate((alpha == 0).astype(np.uint8), kernel, iterations=4) > 0
    spill = (edge_zone | dil) & (g > max_rb + 4)
    g = np.where(spill, max_rb, g)
    rgb[:, :, 1] = np.clip(g, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), alpha])
    # Trim transparent border with small 8px margin
    ys, xs = np.where(alpha > 20)
    if len(ys) > 0:
        h, w = alpha.shape
        y0 = max(0, int(ys.min()) - 8)
        y1 = min(h, int(ys.max()) + 8)
        x0 = max(0, int(xs.min()) - 8)
        x1 = min(w, int(xs.max()) + 8)
        rgba = rgba[y0:y1, x0:x1]

    pil = Image.fromarray(rgba, "RGBA")
    if pil.height > 720:
        nw = max(1, round(pil.width * 720 / pil.height))
        pil = pil.resize((nw, 720), Image.Resampling.LANCZOS)
    return pil


def process_all(preview=False):
    os.makedirs(CHAR_DIR, exist_ok=True)
    os.makedirs(SCENE_DIR, exist_ok=True)
    if preview:
        os.makedirs(PREV_DIR, exist_ok=True)

    if not os.path.isdir(RAW_DIR):
        print("RAW_DIR missing:", RAW_DIR)
        return

    for fn in sorted(os.listdir(RAW_DIR)):
        if not fn.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            continue
        stem = os.path.splitext(fn)[0]
        src = os.path.join(RAW_DIR, fn)
        if stem.startswith("scene_"):
            im = Image.open(src).convert("RGB").resize((1600, 900), Image.Resampling.LANCZOS)
            out_p = os.path.join(SCENE_DIR, f"{stem}.webp")
            im.save(out_p, format="WEBP", quality=80, method=6)
            print(f"SCENE: {stem}.webp {im.size} {os.path.getsize(out_p)/1024:.1f}KB")
        else:
            pil = chroma_key_green(src)
            out_p = os.path.join(CHAR_DIR, f"{stem}.webp")
            pil.save(out_p, format="WEBP", quality=82, alpha_quality=85, method=6)
            print(f"CHAR:  {stem}.webp {pil.size} {os.path.getsize(out_p)/1024:.1f}KB")
            if preview:
                for bg_name, bg_col in [("light", (255, 253, 247, 255)), ("dark", (28, 36, 52, 255))]:
                    canvas = Image.new("RGBA", (pil.width + 40, pil.height + 40), bg_col)
                    canvas.alpha_composite(pil, (20, 20))
                    canvas.convert("RGB").save(os.path.join(PREV_DIR, f"{stem}_{bg_name}.png"))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    args = ap.parse_args()
    process_all(preview=args.preview)

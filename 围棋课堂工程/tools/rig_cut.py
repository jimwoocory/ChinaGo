# -*- coding: utf-8 -*-
"""2D 骨骼/剪纸偶切件工具
用法:
  python tools/rig_cut.py --prep-src         # 准备 assets/rig_src/ 全分辨率抠图源
  python tools/rig_cut.py --grid NAME        # 生成带 25px/100px 坐标网格的参考图到 out/rig_grid/NAME.png
  python tools/rig_cut.py NAME               # 按 assets/rig/NAME.json 切件到 assets/rig/
"""
import argparse
import json
import os
import shutil
import sys
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "assets", "raw")
SRC_DIR = os.path.join(ROOT, "assets", "rig_src")
RIG_DIR = os.path.join(ROOT, "assets", "rig")
GRID_DIR = os.path.join(ROOT, "out", "rig_grid")

SCRATCH_CODEX = r"C:\Users\Administrator\.gemini\antigravity\brain\2c6edf52-bb7c-41b3-a07a-b080c2a48896\scratch\codex_assets"
MAX_SIDE = 900


def chroma_key_green_unscaled(img_path, h_lo=35, h_hi=88, s_lo=70, v_lo=55):
    """复用 matte.py 抠图参数，但不缩放到 720px，保留完整清晰度。"""
    bgr = cv2.imdecode(np.fromfile(img_path, dtype=np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(img_path)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    mask_bg = cv2.inRange(hsv, np.array([h_lo, s_lo, v_lo]), np.array([h_hi, 255, 255]))
    alpha = 255 - mask_bg

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    alpha = cv2.erode(alpha, kernel, iterations=1)
    alpha = cv2.GaussianBlur(alpha, (0, 0), sigmaX=1.2, sigmaY=1.2)
    alpha = np.where(alpha < 18, 0, alpha).astype(np.uint8)

    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    edge_zone = (alpha > 0) & (alpha < 252)
    dil = cv2.dilate((alpha == 0).astype(np.uint8), kernel, iterations=4) > 0
    spill = (edge_zone | dil) & (g > max_rb + 4)
    g = np.where(spill, max_rb, g)
    rgb[:, :, 1] = np.clip(g, 0, 255)

    rgba = np.dstack([rgb.astype(np.uint8), alpha])
    ys, xs = np.where(alpha > 20)
    if len(ys) > 0:
        h, w = alpha.shape
        y0 = max(0, int(ys.min()) - 10)
        y1 = min(h, int(ys.max()) + 10)
        x0 = max(0, int(xs.min()) - 10)
        x1 = min(w, int(xs.max()) + 10)
        rgba = rgba[y0:y1, x0:x1]
    return Image.fromarray(rgba, "RGBA")


def prep_sources():
    os.makedirs(SRC_DIR, exist_ok=True)
    copies = [
        ("qing.png", os.path.join(SCRATCH_CODEX, "40_Qing_full.png")),
        ("he.png", os.path.join(SCRATCH_CODEX, "45_He_full.png")),
    ]
    for dst_name, src_p in copies:
        dst_p = os.path.join(SRC_DIR, dst_name)
        shutil.copy2(src_p, dst_p)
        im = Image.open(dst_p)
        print(f"COPY  {dst_name}: {im.size} {im.mode}")

    mats = [
        ("yao.png", "yao_stand.jpg"),
        ("danzhu.png", "danzhu_stand.jpg"),
        ("yao_kneel.png", "yao_kneel_open.jpg"),
        ("danzhu_squat.png", "danzhu_squat.jpg"),
    ]
    for dst_name, raw_name in mats:
        src_p = os.path.join(RAW_DIR, raw_name)
        pil = chroma_key_green_unscaled(src_p)
        dst_p = os.path.join(SRC_DIR, dst_name)
        pil.save(dst_p, format="PNG")
        print(f"MATTE {dst_name}: {pil.size} {pil.mode}")


def load_work_rgba(name):
    p = os.path.join(SRC_DIR, f"{name}.png")
    if not os.path.exists(p):
        raise FileNotFoundError(p)
    im = Image.open(p).convert("RGBA")
    w, h = im.size
    m = max(w, h)
    if m > MAX_SIDE:
        scale = MAX_SIDE / m
        im = im.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.Resampling.LANCZOS)
    return im


def make_checker(w, h, cell=20, c1=(248, 245, 238, 255), c2=(230, 224, 212, 255)):
    yy, xx = np.indices((h, w))
    mask = ((xx // cell) + (yy // cell)) % 2 == 0
    bg = np.empty((h, w, 4), dtype=np.uint8)
    bg[mask] = c1
    bg[~mask] = c2
    return Image.fromarray(bg, "RGBA")


def draw_grid(name):
    os.makedirs(GRID_DIR, exist_ok=True)
    im = load_work_rgba(name)
    w, h = im.size
    bg = make_checker(w, h, cell=20)
    bg.alpha_composite(im)
    draw = ImageDraw.Draw(bg, "RGBA")

    # Minor 25px grid
    for x in range(0, w, 25):
        if x % 100 != 0:
            draw.line([(x, 0), (x, h)], fill=(40, 110, 200, 65), width=1)
    for y in range(0, h, 25):
        if y % 100 != 0:
            draw.line([(0, y), (w, y)], fill=(40, 110, 200, 65), width=1)

    # Major 100px grid
    try:
        font = ImageFont.truetype("arial.ttf", 14)
        font_sm = ImageFont.truetype("arial.ttf", 11)
    except Exception:
        font = ImageFont.load_default()
        font_sm = font

    for x in range(0, w, 100):
        draw.line([(x, 0), (x, h)], fill=(210, 40, 40, 150), width=1)
        label = str(x)
        draw.rectangle([x + 1, 2, x + 32, 18], fill=(255, 255, 255, 210))
        draw.text((x + 3, 2), label, fill=(180, 20, 20, 255), font=font)
        draw.rectangle([x + 1, h - 19, x + 32, h - 2], fill=(255, 255, 255, 210))
        draw.text((x + 3, h - 18), label, fill=(180, 20, 20, 255), font=font)
    for y in range(0, h, 100):
        draw.line([(0, y), (w, y)], fill=(210, 40, 40, 150), width=1)
        label = str(y)
        draw.rectangle([2, y + 1, 34, y + 17], fill=(255, 255, 255, 210))
        draw.text((4, y + 1), label, fill=(180, 20, 20, 255), font=font)
        draw.rectangle([w - 36, y + 1, w - 2, y + 17], fill=(255, 255, 255, 210))
        draw.text((w - 34, y + 1), label, fill=(180, 20, 20, 255), font=font)

    # Extra 50px tick marks along center band for easy reading
    for x in range(50, w, 100):
        draw.text((x - 8, 20), str(x), fill=(25, 80, 170, 190), font=font_sm)
    for y in range(50, h, 100):
        draw.text((38, y - 6), str(y), fill=(25, 80, 170, 190), font=font_sm)

    # Draw image bounding info banner
    draw.rectangle([w // 2 - 70, 2, w // 2 + 70, 20], fill=(20, 30, 50, 210))
    draw.text((w // 2 - 60, 3), f"{name}: {w}x{h}", fill=(255, 255, 255, 255), font=font)

    out_p = os.path.join(GRID_DIR, f"{name}.png")
    bg.convert("RGB").save(out_p, format="PNG")
    print(f"GRID  {out_p} ({w}x{h})")


def poly_mask(h, w, pts):
    m = np.zeros((h, w), dtype=np.uint8)
    arr = np.array(pts, dtype=np.int32).reshape((-1, 1, 2))
    cv2.fillPoly(m, [arr], 255)
    return m


def feather_alpha(alpha_u8, sigma=1.1):
    # Only soften edges slightly while keeping interior solidly opaque
    f = cv2.GaussianBlur(alpha_u8.astype(np.float32), (0, 0), sigmaX=sigma, sigmaY=sigma)
    # Keep solid interior near 255
    interior = cv2.erode((alpha_u8 > 240).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1)
    out = np.where(interior > 0, alpha_u8, f)
    return np.clip(out, 0, 255).astype(np.uint8)


def sample_skin_color(rgba, pt):
    sx, sy = int(round(pt[0])), int(round(pt[1]))
    h, w = rgba.shape[:2]
    x0, x1 = max(0, sx - 2), min(w, sx + 3)
    y0, y1 = max(0, sy - 2), min(h, sy + 3)
    patch = rgba[y0:y1, x0:x1]
    valid = patch[patch[:, :, 3] > 200][:, :3]
    if len(valid) == 0:
        valid = patch[:, :, :3].reshape(-1, 3)
    med = np.median(valid, axis=0)
    return [int(round(med[0])), int(round(med[1])), int(round(med[2]))]


def cut_rig(name):
    cfg_path = os.path.join(RIG_DIR, f"{name}.json")
    if not os.path.exists(cfg_path):
        raise FileNotFoundError(cfg_path)
    cfg = json.load(open(cfg_path, encoding="utf-8"))
    im = load_work_rgba(name)
    rgba = np.array(im, dtype=np.uint8)
    h, w = rgba.shape[:2]
    orig_alpha = rgba[:, :, 3]
    orig_bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)

    parts_cfg = cfg["parts"]
    part_masks = {}
    for p in parts_cfg:
        pname = p["name"]
        m = poly_mask(h, w, p["polygon"])
        # Optional rounded caps (useful at shoulders/hips to overlap cleanly inside torso)
        for cap in p.get("caps", []):
            cx, cy, r = cap
            cv2.circle(m, (int(round(cx)), int(round(cy))), int(round(r)), 255, -1)
        part_masks[pname] = m

    # Build torso with optional inpaint behind arms/legs
    torso_cfg = next((p for p in parts_cfg if p["name"] == "torso"), None)
    arm_leg_overlap_mask = np.zeros((h, w), dtype=np.uint8)
    if torso_cfg is not None:
        t_poly = part_masks["torso"]
        # Use configured inpaintPolys if provided; otherwise detect arm polygons overlapping torso
        inpaint_polys = cfg.get("inpaintPolys", torso_cfg.get("inpaintPolys", []))
        if inpaint_polys:
            for ip in inpaint_polys:
                arm_leg_overlap_mask = cv2.bitwise_or(arm_leg_overlap_mask, poly_mask(h, w, ip))
        else:
            for p in parts_cfg:
                if p.get("inpaintTorso"):
                    ov = cv2.bitwise_and(t_poly, part_masks[p["name"]])
                    arm_leg_overlap_mask = cv2.bitwise_or(arm_leg_overlap_mask, ov)

    # Precompute torso inpainted RGB if needed
    torso_rgb = rgba[:, :, :3].copy()
    torso_alpha_src = orig_alpha.copy()
    if torso_cfg is not None and np.any(arm_leg_overlap_mask > 0):
        # Expand inpaint mask slightly so arm edges don't bleed into shirt
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        inp_m = cv2.dilate(arm_leg_overlap_mask, k, iterations=1)
        # Also include any transparent pockets inside torso polygon near overlap
        inp_m = cv2.bitwise_and(inp_m, part_masks["torso"])
        # For Telea inpainting, avoid bleeding background black/green into shirt:
        # temporarily fill transparent pixels outside torso with nearest median shirt color
        valid_torso = (part_masks["torso"] > 0) & (orig_alpha > 200) & (inp_m == 0)
        work_bgr = orig_bgr.copy()
        if np.any(valid_torso):
            med_bgr = np.median(orig_bgr[valid_torso], axis=0).astype(np.uint8)
            work_bgr[orig_alpha <= 20] = med_bgr
            # Temporarily also mark pixels outside torso polygon as excluded via dilation trick
        inpainted_bgr = cv2.inpaint(work_bgr, inp_m, 6, cv2.INPAINT_TELEA)
        torso_rgb = cv2.cvtColor(inpainted_bgr, cv2.COLOR_BGR2RGB)
        # Force opaque alpha inside explicit inpaintPolys if opaqueInpaint is true (default True)
        if torso_cfg.get("opaqueInpaint", True):
            torso_alpha_src = np.where((inp_m > 0) & (part_masks["torso"] > 0), 255, orig_alpha).astype(np.uint8)

    # Cut & save each part
    os.makedirs(RIG_DIR, exist_ok=True)
    rig_parts_out = []
    bboxes = {}

    preview_tiles = []

    for p in parts_cfg:
        pname = p["name"]
        mask = part_masks[pname].copy()
        if p.get("subtractParts"):
            for sp in p["subtractParts"]:
                if sp in part_masks:
                    sub = part_masks[sp]
                    erode_px = p.get("subtractErode", 0)
                    if erode_px > 0:
                        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (erode_px * 2 + 1, erode_px * 2 + 1))
                        sub = cv2.erode(sub, k, iterations=1)
                    mask = cv2.bitwise_and(mask, 255 - sub)

        if pname == "torso":
            rgb_src = torso_rgb
            alpha_src = torso_alpha_src
            # Softly feather polygon clip edges (mask) and multiply with character alpha
            m_soft = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), sigmaX=1.0, sigmaY=1.0)
            part_a = np.clip(alpha_src.astype(np.float32) * m_soft, 0, 255).astype(np.uint8)
        else:
            rgb_src = rgba[:, :, :3].copy()
            alpha_src = orig_alpha.copy()
            # Optional cap color fill for rounded joint overlaps
            if p.get("solidCaps"):
                for cap in p["solidCaps"]:
                    cx, cy, r = cap
                    cm = np.zeros((h, w), dtype=np.uint8)
                    cv2.circle(cm, (int(round(cx)), int(round(cy))), int(round(r)), 255, -1)
                    # Sample median color of existing opaque pixels near cap
                    near = (cm > 0) & (orig_alpha > 200) & (part_masks[pname] > 0)
                    if np.any(near):
                        c_med = np.median(rgb_src[near], axis=0).astype(np.uint8)
                        fill_zone = (cm > 0) & (alpha_src < 180)
                        rgb_src[fill_zone] = c_med
                        alpha_src[fill_zone] = 255
                    mask = cv2.bitwise_or(mask, cm)

            m_soft = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), sigmaX=1.0, sigmaY=1.0)
            part_a = np.clip(alpha_src.astype(np.float32) * m_soft, 0, 255).astype(np.uint8)

        part_a = np.where(part_a < 10, 0, part_a).astype(np.uint8)
        ys, xs = np.where(part_a > 12)
        if len(ys) == 0:
            raise ValueError(f"Part {pname} of {name} is empty!")
        x0 = max(0, int(xs.min()) - 2)
        x1 = min(w, int(xs.max()) + 3)
        y0 = max(0, int(ys.min()) - 2)
        y1 = min(h, int(ys.max()) + 3)
        bboxes[pname] = (x0, y0, x1 - x0, y1 - y0)

        crop = np.dstack([rgb_src[y0:y1, x0:x1], part_a[y0:y1, x0:x1]])
        out_fn = f"{name}_{pname}.webp"
        out_p = os.path.join(RIG_DIR, out_fn)
        pil_crop = Image.fromarray(crop, "RGBA")
        pil_crop.save(out_p, format="WEBP", quality=85, alpha_quality=92, method=6)
        kb = os.path.getsize(out_p) / 1024

        px, py = p["pivot"]
        rig_parts_out.append({
            "name": pname,
            "img": f"{name}_{pname}",
            "w": x1 - x0,
            "h": y1 - y0,
            "x": x0,
            "y": y0,
            "pivot": [px, py],
            "pivotLocal": [round(px - x0, 2), round(py - y0, 2)],
            "parent": p.get("parent"),
            "z": p.get("z", 0),
            "kind": p.get("kind", pname),
        })
        print(f"PART  {out_fn}: {x1-x0}x{y1-y0} bbox=({x0},{y0}) pivot=({px},{py}) {kb:.1f}KB")
        preview_tiles.append((pname, pil_crop, (px - x0, py - y0)))

    # Compute head-local eyes & mouth
    hx0, hy0, hw, hh = bboxes["head"]
    eyes_out = []
    for e in cfg.get("eyes", []):
        eo = {
            "cx": round(e["cx"] - hx0, 2),
            "cy": round(e["cy"] - hy0, 2),
            "rx": e["rx"],
            "ry": e["ry"],
        }
        if "angle" in e:
            eo["angle"] = e["angle"]
        eyes_out.append(eo)

    mouth_cfg = cfg.get("mouth")
    mouth_out = None
    if mouth_cfg:
        mouth_out = {
            "cx": round(mouth_cfg["cx"] - hx0, 2),
            "cy": round(mouth_cfg["cy"] - hy0, 2),
            "w": mouth_cfg["w"],
            "h": mouth_cfg["h"],
        }
        if "color" in mouth_cfg:
            mouth_out["color"] = mouth_cfg["color"]

    skin = cfg.get("skin")
    if not skin and cfg.get("skinSample"):
        skin = sample_skin_color(rgba, cfg["skinSample"])

    # Determine root foot anchor (bottom-center of character in work coordinates)
    ys_all, xs_all = np.where(orig_alpha > 30)
    foot_y = int(ys_all.max())
    foot_x = cfg.get("footX", round((int(xs_all.min()) + int(xs_all.max())) / 2.0, 1))
    char_h = foot_y - int(ys_all.min())

    rig_out = {
        "name": name,
        "canvasW": w,
        "canvasH": h,
        "foot": [foot_x, foot_y],
        "charHeight": char_h,
        "upperCropY": cfg.get("upperCropY", round(int(ys_all.min()) + char_h * 0.62)),
        "skin": skin or [247, 214, 189],
        "eyes": eyes_out,
        "mouth": mouth_out,
        "parts": rig_parts_out,
    }
    for opt_k in ("legSwing", "armSwing"):
        if opt_k in cfg:
            rig_out[opt_k] = cfg[opt_k]
    rig_json_p = os.path.join(RIG_DIR, f"{name}.rig.json")
    with open(rig_json_p, "w", encoding="utf-8") as f:
        json.dump(rig_out, f, ensure_ascii=False, indent=2)
    print(f"RIG   {rig_json_p} foot={rig_out['foot']} charH={char_h} skin={rig_out['skin']}")

    # Save parts contact sheet for quick visual audit
    os.makedirs(GRID_DIR, exist_ok=True)
    tile_w, tile_h = 260, 260
    cols = min(3, len(preview_tiles))
    rows = (len(preview_tiles) + cols - 1) // cols
    sheet = make_checker(cols * tile_w, rows * tile_h, cell=16)
    sdraw = ImageDraw.Draw(sheet, "RGBA")
    for idx, (pname, pim, ploc) in enumerate(preview_tiles):
        r, c = divmod(idx, cols)
        ox, oy = c * tile_w, r * tile_h
        s = min((tile_w - 30) / pim.width, (tile_h - 40) / pim.height, 1.0)
        nw, nh = max(1, round(pim.width * s)), max(1, round(pim.height * s))
        rs = pim.resize((nw, nh), Image.Resampling.LANCZOS)
        dx = ox + (tile_w - nw) // 2
        dy = oy + 26 + (tile_h - 32 - nh) // 2
        sheet.alpha_composite(rs, (dx, dy))
        # Draw pivot crosshair
        ppx = dx + ploc[0] * s
        ppy = dy + ploc[1] * s
        sdraw.ellipse([ppx - 5, ppy - 5, ppx + 5, ppy + 5], outline=(230, 30, 30, 255), width=2)
        sdraw.line([(ppx - 8, ppy), (ppx + 8, ppy)], fill=(230, 30, 30, 255), width=1)
        sdraw.line([(ppx, ppy - 8), (ppx, ppy + 8)], fill=(230, 30, 30, 255), width=1)
        sdraw.rectangle([ox, oy, ox + tile_w, oy + 22], fill=(28, 36, 52, 210))
        sdraw.text((ox + 8, oy + 4), f"{pname} ({pim.width}x{pim.height})", fill=(255, 255, 255, 255))
    parts_p = os.path.join(GRID_DIR, f"{name}_parts.png")
    sheet.convert("RGB").save(parts_p, format="PNG")
    print(f"PARTS {parts_p}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("name", nargs="?")
    ap.add_argument("--prep-src", action="store_true")
    ap.add_argument("--grid", metavar="NAME")
    args = ap.parse_args()
    if args.prep_src:
        prep_sources()
    elif args.grid:
        draw_grid(args.grid)
    elif args.name:
        cut_rig(args.name)
    else:
        ap.print_help()

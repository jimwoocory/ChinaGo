# -*- coding: utf-8 -*-
"""为每节课的 6 个课堂阶段生成高清预览缩略图（640×260 WebP，2x 超采样抗锯齿），
供一体机选课大厅「课堂流程」6 张阶段卡片展示真实画面预览。
"""
import os
import subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")
OUT_DIR = os.path.join(ROOT, "out")

W, H = 640, 346
SS = 2
SW, SH = W * SS, H * SS


def get_font(size, bold=True):
    cands = (
        [r"C:\Windows\Fonts\msyhbd.ttc", r"C:\Windows\Fonts\simhei.ttf"]
        if bold
        else [r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf"]
    )
    for p in cands:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def extract_video_frame(vid_id, t_sec):
    mp4 = os.path.join(ASSETS, "video", f"{vid_id}.mp4")
    tmp = os.path.join(OUT_DIR, "audit", f"_tmp_prev_{vid_id}.png")
    os.makedirs(os.path.dirname(tmp), exist_ok=True)
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-ss", f"{t_sec:.2f}", "-i", mp4, "-frames:v", "1", tmp
    ])
    im = Image.open(tmp).convert("RGB")
    try:
        os.remove(tmp)
    except OSError:
        pass
    return im


def cover_crop(im, tw=W, th=H, y_bias=0.45):
    iw, ih = im.size
    scale = max(tw / iw, th / ih)
    nw, nh = int(round(iw * scale)), int(round(ih * scale))
    im_r = im.resize((nw, nh), Image.LANCZOS)
    ox = (nw - tw) // 2
    oy = int(round((nh - th) * y_bias))
    oy = max(0, min(nh - th, oy))
    return im_r.crop((ox, oy, ox + tw, oy + th))


def make_studio_backdrop(c_top=(255, 246, 224), c_bot=(234, 244, 255)):
    arr_top = c_top
    arr_bot = c_bot
    im = Image.new("RGBA", (SW, SH))
    px = im.load()
    for y in range(SH):
        t = y / max(1, SH - 1)
        r = int(arr_top[0] * (1 - t) + arr_bot[0] * t)
        g = int(arr_top[1] * (1 - t) + arr_bot[1] * t)
        b = int(arr_top[2] * (1 - t) + arr_bot[2] * t)
        for x in range(SW):
            px[x, y] = (r, g, b, 255)
    return im


def draw_stone(canvas, cx, cy, r, color="B", label=None, ring_color=None):
    # Soft drop shadow
    sh = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    sdr = ImageDraw.Draw(sh)
    sdr.ellipse([cx - r + 4, cy - r + 8, cx + r + 4, cy + r + 8], fill=(35, 22, 8, 72))
    sh = sh.filter(ImageFilter.GaussianBlur(6))
    canvas.alpha_composite(sh)

    dr = ImageDraw.Draw(canvas)
    if color == "B":
        dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(28, 32, 40, 255), outline=(14, 16, 20, 255), width=3)
        # Specular highlight
        hr = int(r * 0.36)
        dr.ellipse([cx - int(r * 0.52), cy - int(r * 0.54), cx - int(r * 0.52) + hr * 2, cy - int(r * 0.54) + int(hr * 1.5)], fill=(96, 104, 118, 175))
    else:
        dr.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(248, 244, 236, 255), outline=(198, 190, 174, 255), width=3)
        hr = int(r * 0.38)
        dr.ellipse([cx - int(r * 0.50), cy - int(r * 0.52), cx - int(r * 0.50) + hr * 2, cy - int(r * 0.52) + int(hr * 1.5)], fill=(255, 255, 255, 235))

    if ring_color:
        dr.ellipse([cx - r - 4, cy - r - 4, cx + r + 4, cy + r + 4], outline=ring_color, width=7)

    if label:
        f = get_font(int(r * 1.05), bold=True)
        txt_col = (255, 255, 255, 255) if color == "B" else (25, 44, 77, 255)
        bb = dr.textbbox((0, 0), str(label), font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        dr.text((cx - tw / 2, cy - th / 2 - bb[1] * 0.85), str(label), font=f, fill=txt_col)


def draw_mini_board(canvas, bx, by, bsize, n=5, stones=None, hl_lines=None, libs=None, crosses=None, rings=None):
    sh = Image.new("RGBA", (SW, SH), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([bx + 6, by + 10, bx + bsize + 6, by + bsize + 10], radius=34, fill=(60, 38, 14, 58))
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    canvas.alpha_composite(sh)

    dr = ImageDraw.Draw(canvas)
    dr.rounded_rectangle([bx, by, bx + bsize, by + bsize], radius=34, fill=(231, 191, 126, 255), outline=(176, 125, 63, 255), width=6)

    pad = int(bsize * 0.13)
    span = bsize - pad * 2
    step = span / (n - 1)
    ox, oy = bx + pad, by + pad

    for i in range(n):
        p = int(round(i * step))
        dr.line([(ox, oy + p), (ox + span, oy + p)], fill=(76, 52, 28, 230), width=4)
        dr.line([(ox + p, oy), (ox + p, oy + span)], fill=(76, 52, 28, 230), width=4)

    for ln in (hl_lines or []):
        col = ln.get("color", (40, 92, 224, 255))
        p = int(round(ln["idx"] * step))
        if ln["type"] == "h":
            dr.line([(ox, oy + p), (ox + span, oy + p)], fill=col, width=11)
        else:
            dr.line([(ox + p, oy), (ox + p, oy + span)], fill=col, width=11)

    stars = [(1, 1), (3, 1), (2, 2), (1, 3), (3, 3)] if n == 5 else [(2, 2)]
    mid = n // 2
    dr.ellipse([ox + mid * step - 7, oy + mid * step - 7, ox + mid * step + 7, oy + mid * step + 7], fill=(60, 38, 18, 255))

    for lb in (libs or []):
        fx, fy = ox + lb["from"][0] * step, oy + lb["from"][1] * step
        tx, ty = ox + lb["to"][0] * step, oy + lb["to"][1] * step
        jade = lb.get("jade", False)
        lcol = (33, 163, 107, 255) if jade else (245, 166, 35, 255)
        fcol = (54, 201, 137, 255) if jade else (255, 210, 87, 255)
        dr.line([(fx, fy), (tx, ty)], fill=lcol, width=9)
        lr = int(step * 0.25)
        dr.ellipse([tx - lr, ty - lr, tx + lr, ty + lr], fill=fcol, outline=(255, 255, 255, 255), width=4)
        if lb.get("label"):
            f = get_font(int(lr * 1.15), bold=True)
            tcol = (255, 255, 255, 255) if jade else (94, 56, 0, 255)
            bb = dr.textbbox((0, 0), lb["label"], font=f)
            dr.text((tx - (bb[2] - bb[0]) / 2, ty - (bb[3] - bb[1]) / 2 - bb[1] * 0.85), lb["label"], font=f, fill=tcol)

    sr = int(step * 0.41)
    for rg in (rings or []):
        rx, ry = ox + rg["x"] * step, oy + rg["y"] * step
        rr = int(sr * 1.12)
        col = rg.get("color", (40, 92, 224, 255))
        dr.ellipse([rx - rr, ry - rr, rx + rr, ry + rr], fill=(col[0], col[1], col[2], 42), outline=col, width=6)
        if rg.get("text"):
            f = get_font(int(sr * 0.95), bold=True)
            bb = dr.textbbox((0, 0), rg["text"], font=f)
            dr.text((rx - (bb[2] - bb[0]) / 2, ry - (bb[3] - bb[1]) / 2 - bb[1] * 0.85), rg["text"], font=f, fill=col)

    for st in (stones or []):
        sx, sy = int(round(ox + st["x"] * step)), int(round(oy + st["y"] * step))
        draw_stone(canvas, sx, sy, sr, st.get("c", "B"), st.get("label"), st.get("ring"))

    for cr in (crosses or []):
        cx, cy = int(round(ox + cr[0] * step)), int(round(oy + cr[1] * step))
        cr_r = int(sr * 0.58)
        dr.ellipse([cx - cr_r, cy - cr_r, cx + cr_r, cy + cr_r], fill=(217, 78, 78, 240), outline=(255, 255, 255, 255), width=4)
        d = int(cr_r * 0.45)
        dr.line([(cx - d, cy - d), (cx + d, cy + d)], fill=(255, 255, 255, 255), width=5)
        dr.line([(cx + d, cy - d), (cx - d, cy + d)], fill=(255, 255, 255, 255), width=5)


def draw_side_tag(canvas, x, y, title, sub, accent=(40, 92, 224, 255)):
    dr = ImageDraw.Draw(canvas)
    f1 = get_font(44, bold=True)
    f2 = get_font(28, bold=True)
    dr.rounded_rectangle([x, y, x + 12, y + 50], radius=6, fill=accent)
    dr.text((x + 26, y - 4), title, font=f1, fill=(25, 44, 77, 255))
    dr.text((x + 26, y + 60), sub, font=f2, fill=(84, 101, 126, 255))


def finalize_save(canvas_ss, out_webp):
    os.makedirs(os.path.dirname(out_webp), exist_ok=True)
    im = canvas_ss.convert("RGB").resize((W, H), Image.LANCZOS)
    im.save(out_webp, "WEBP", quality=88, method=6)


def generate_lesson01_previews(dest_dir):
    # Phase 1: 问好与故事 (L1-V03 Yao & Danzhu 3D clay village frame)
    f1 = cover_crop(extract_video_frame("L1-V03", 1.8), W, H, y_bias=0.38)
    os.makedirs(dest_dir, exist_ok=True)
    f1.save(os.path.join(dest_dir, "phase1.webp"), "WEBP", quality=88, method=6)

    # Phase 2: 认识棋盘 (黑先 + 天元与横竖交叉点 — 居中安全构图兼容宽幅卡片裁切)
    c2 = make_studio_backdrop((255, 247, 226), (233, 243, 255))
    draw_mini_board(
        c2, 196, 166, 360, n=5,
        hl_lines=[
            {"type": "h", "idx": 2, "color": (40, 92, 224, 255)},
            {"type": "v", "idx": 2, "color": (224, 109, 59, 255)},
        ],
        stones=[{"x": 2, "y": 2, "c": "B", "ring": (31, 163, 107, 255)}],
    )
    draw_side_tag(c2, 622, 290, "黑先 · 认识天元", "横线与竖线碰头叫交叉点", (40, 92, 224, 255))
    finalize_save(c2, os.path.join(dest_dir, "phase2.webp"))

    # Phase 3: 拿棋与练习 (儿童版3D标准执子手势 grip_3_hold + 中指指腹/食指指甲面标注与特写放大镜，居中安全区适配宽幅卡片)
    grip_raw = Image.open(os.path.join(ASSETS, "ui", "grip_3_hold.webp")).convert("RGBA")
    c3_ss = cover_crop(grip_raw, SW, SH, y_bias=0.45)
    dr3 = ImageDraw.Draw(c3_ss)
    oy3 = 13
    f_p3 = get_font(25, bold=True)
    # Middle finger pad callout (kept inside y >= 132 safe band)
    dr3.line([(794, 326 - oy3), (794, 178)], fill=(255, 255, 255, 240), width=7)
    dr3.line([(794, 326 - oy3), (794, 178)], fill=(23, 107, 76, 255), width=4)
    dr3.ellipse([785, 317 - oy3, 803, 335 - oy3], fill=(23, 107, 76, 255), outline=(255, 255, 255, 255), width=3)
    dr3.rounded_rectangle([660, 130, 928, 182], radius=26, fill=(23, 107, 76, 245), outline=(255, 255, 255, 240), width=3)
    dr3.text((688, 140), "中指指腹 · 在上", font=f_p3, fill=(255, 255, 255, 255))
    # Index fingernail callout (kept inside y <= 520 safe band)
    dr3.line([(788, 377 - oy3), (824, 468)], fill=(255, 255, 255, 240), width=7)
    dr3.line([(788, 377 - oy3), (824, 468)], fill=(200, 75, 40, 255), width=4)
    dr3.ellipse([779, 368 - oy3, 797, 386 - oy3], fill=(200, 75, 40, 255), outline=(255, 255, 255, 255), width=3)
    dr3.rounded_rectangle([686, 466, 982, 518], radius=26, fill=(200, 75, 40, 245), outline=(255, 255, 255, 240), width=3)
    dr3.text((712, 476), "食指指甲面 · 托棋", font=f_p3, fill=(255, 255, 255, 255))
    # 2.2x Circular magnifying loupe safely inset from right/top edge (1086, 306, r=104 -> x=982..1190, y=202..410)
    lx, ly, lr = 1086, 306, 104
    dr3.line([(848, 336 - oy3), (lx - 86, ly - 44)], fill=(255, 255, 255, 200), width=3)
    dr3.line([(848, 374 - oy3), (lx - 86, ly + 44)], fill=(255, 255, 255, 200), width=3)
    crop_loupe = grip_raw.crop((788 - 48, 354 - 48, 788 + 48, 354 + 48)).resize((lr * 2, lr * 2), Image.LANCZOS)
    mask_l = Image.new("L", (lr * 2, lr * 2), 0)
    ImageDraw.Draw(mask_l).ellipse([0, 0, lr * 2 - 1, lr * 2 - 1], fill=255)
    c3_ss.paste(crop_loupe, (lx - lr, ly - lr), mask_l)
    dr3 = ImageDraw.Draw(c3_ss)
    dr3.ellipse([lx - lr, ly - lr, lx + lr, ly + lr], outline=(255, 255, 255, 255), width=7)
    finalize_save(c3_ss, os.path.join(dest_dir, "phase3.webp"))

    # Phase 4: 接第五手 (两黑两白配对 + 第5手黑棋)
    c4 = make_studio_backdrop((241, 247, 255), (255, 247, 230))
    draw_mini_board(
        c4, 196, 166, 360, n=5,
        stones=[
            {"x": 1, "y": 1, "c": "B", "label": "1"},
            {"x": 3, "y": 1, "c": "W", "label": "2"},
            {"x": 1, "y": 3, "c": "B", "label": "3"},
            {"x": 3, "y": 3, "c": "W", "label": "4"},
            {"x": 2, "y": 2, "c": "B", "label": "5", "ring": (31, 163, 107, 255)},
        ],
    )
    draw_side_tag(c4, 622, 290, "一人一步轮流下", "接第五手与换色对弈游戏", (31, 163, 107, 255))
    finalize_save(c4, os.path.join(dest_dir, "phase4.webp"))

    # Phase 5: 数数融合 (3黑 + 2白 = 5颗 居中安全构图)
    c5 = make_studio_backdrop((255, 248, 224), (242, 249, 255))
    dr5 = ImageDraw.Draw(c5)
    dr5.rounded_rectangle([168, 148, 1112, 544], radius=38, fill=(255, 255, 255, 235), outline=(230, 222, 204, 255), width=4)
    for i in range(3):
        draw_stone(c5, 266 + i * 96, 304, 40, "B", str(i + 1))
    f_op = get_font(58, bold=True)
    dr5.text((548, 264), "+", font=f_op, fill=(40, 92, 224, 255))
    for i in range(2):
        draw_stone(c5, 650 + i * 96, 304, 40, "W", str(i + 4))
    dr5.text((836, 264), "=", font=f_op, fill=(31, 163, 107, 255))
    dr5.rounded_rectangle([908, 238, 1064, 370], radius=28, fill=(230, 247, 239, 255), outline=(31, 163, 107, 255), width=5)
    f_big = get_font(62, bold=True)
    dr5.text((932, 258), "5 颗", font=f_big, fill=(20, 119, 77, 255))
    f_cap = get_font(27, bold=True)
    dr5.text((298, 444), "分颜色相加扩展：3颗黑棋 + 2颗白棋 = 5颗棋子（总和）", font=f_cap, fill=(84, 101, 126, 255))
    finalize_save(c5, os.path.join(dest_dir, "phase5.webp"))

    # Phase 6: 复盘与收棋 (L1-V15 3D classroom bow & thank you)
    f6 = cover_crop(extract_video_frame("L1-V15", 2.2), W, H, y_bias=0.36)
    f6.save(os.path.join(dest_dir, "phase6.webp"), "WEBP", quality=88, method=6)


def generate_lesson02_previews(dest_dir):
    os.makedirs(dest_dir, exist_ok=True)
    # Phase 1: 问好与故事 (L2-V03 Yao & Danzhu bamboo courtyard)
    f1 = cover_crop(extract_video_frame("L2-V03", 2.0), W, H, y_bias=0.38)
    f1.save(os.path.join(dest_dir, "phase1.webp"), "WEBP", quality=88, method=6)

    # Phase 2: 认识气 (中间4气 + 斜角不算气)
    c2 = make_studio_backdrop((238, 249, 243), (255, 247, 228))
    draw_mini_board(
        c2, 196, 166, 360, n=5,
        stones=[{"x": 2, "y": 2, "c": "B"}],
        libs=[
            {"from": (2, 2), "to": (2, 1), "label": "1"},
            {"from": (2, 2), "to": (2, 3), "label": "2"},
            {"from": (2, 2), "to": (1, 2), "label": "3"},
            {"from": (2, 2), "to": (3, 2), "label": "4"},
        ],
        crosses=[(3, 1), (3, 3)],
    )
    draw_side_tag(c2, 622, 290, "顺着线找四口气", "上下左右紧挨 · 斜角不算气", (245, 159, 24, 255))
    finalize_save(c2, os.path.join(dest_dir, "phase2.webp"))

    # Phase 3: 桌上与游戏 (中间4 · 边上3 · 角上2 安全居中不裁切顶角棋子)
    c3 = make_studio_backdrop((255, 246, 224), (235, 244, 255))
    draw_mini_board(
        c3, 196, 166, 360, n=5,
        stones=[
            {"x": 2, "y": 2, "c": "B", "label": "4"},
            {"x": 0, "y": 2, "c": "B", "label": "3"},
            {"x": 4, "y": 0, "c": "B", "label": "2"},
        ],
        libs=[
            {"from": (2, 2), "to": (2, 1), "jade": True},
            {"from": (2, 2), "to": (2, 3), "jade": True},
            {"from": (2, 2), "to": (1, 2), "jade": True},
            {"from": (2, 2), "to": (3, 2), "jade": True},
            {"from": (4, 0), "to": (3, 0), "jade": True},
            {"from": (4, 0), "to": (4, 1), "jade": True},
        ],
    )
    draw_side_tag(c3, 622, 290, "位置不同气不同", "中间四 · 边上三 · 角上二", (31, 163, 107, 255))
    finalize_save(c3, os.path.join(dest_dir, "phase3.webp"))

    # Phase 4: 堵气关小窗 (两颗白棋挡住2口气，还剩2口气)
    c4 = make_studio_backdrop((241, 246, 255), (255, 245, 232))
    draw_mini_board(
        c4, 196, 166, 360, n=5,
        stones=[
            {"x": 2, "y": 2, "c": "B"},
            {"x": 2, "y": 1, "c": "W", "ring": (217, 78, 78, 255)},
            {"x": 3, "y": 2, "c": "W", "ring": (217, 78, 78, 255)},
        ],
        libs=[
            {"from": (2, 2), "to": (1, 2), "label": "1"},
            {"from": (2, 2), "to": (2, 3), "label": "2"},
        ],
    )
    draw_side_tag(c4, 622, 290, "白棋邻居来堵气", "关小窗游戏 · 还剩两口气", (217, 78, 78, 255))
    finalize_save(c4, os.path.join(dest_dir, "phase4.webp"))

    # Phase 5: 数学融合 (4 > 3 > 2 排序与 4 - 2 = 2)
    c5 = make_studio_backdrop((255, 249, 226), (236, 247, 241))
    dr5 = ImageDraw.Draw(c5)
    dr5.rounded_rectangle([168, 148, 1112, 544], radius=38, fill=(255, 255, 255, 235), outline=(230, 222, 204, 255), width=4)
    cards = [("中间 4 气", "4", (40, 92, 224, 255)), ("边上 3 气", "3", (31, 163, 107, 255)), ("角上 2 气", "2", (245, 159, 24, 255))]
    f_cmp = get_font(54, bold=True)
    f_lbl = get_font(28, bold=True)
    for idx, (lbl, num, col) in enumerate(cards):
        cx = 320 + idx * 320
        dr5.rounded_rectangle([cx - 108, 198, cx + 108, 396], radius=26, fill=(col[0], col[1], col[2], 24), outline=col, width=4)
        draw_stone(c5, cx - 38, 296, 38, "B", num)
        dr5.text((cx + 14, 278), "口气", font=f_lbl, fill=col)
        bb = dr5.textbbox((0, 0), lbl, font=f_lbl)
        dr5.text((cx - (bb[2] - bb[0]) / 2, 428), lbl, font=f_lbl, fill=(84, 101, 126, 255))
        if idx < 2:
            dr5.text((cx + 142, 260), "＞", font=f_cmp, fill=(120, 134, 156, 255))
    finalize_save(c5, os.path.join(dest_dir, "phase5.webp"))

    # Phase 6: 复盘与收棋 (L2-V06 children playing & reviewing happily over 1B+1W 9x9 board)
    f6 = cover_crop(extract_video_frame("L2-V06", 7.8), W, H, y_bias=0.38)
    f6.save(os.path.join(dest_dir, "phase6.webp"), "WEBP", quality=88, method=6)


def generate_for_target(target, lesson_out_dir):
    prev_dir = os.path.join(lesson_out_dir, "previews")
    if str(target).zfill(2) == "01":
        generate_lesson01_previews(prev_dir)
    elif str(target).zfill(2) == "02":
        generate_lesson02_previews(prev_dir)


if __name__ == "__main__":
    generate_for_target("01", os.path.join(OUT_DIR, "第01课_围棋的起源与规则"))
    generate_for_target("02", os.path.join(OUT_DIR, "第02课_棋子的气"))
    print("GENERATED ALL 12 PREVIEWS")

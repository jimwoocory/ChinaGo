# -*- coding: utf-8 -*-
"""一键编译教育触摸一体机桌面启动器 (围棋互动课堂.exe)"""
import base64, gzip, json, os, re, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
REPO = os.path.dirname(PROJ)
BOARD_DIR = os.path.join(REPO, "围棋互动课堂_机构一体机版")
CSC = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

def b64_webp(name):
    p = os.path.join(PROJ, "assets", "ui", f"{name}.webp")
    return "data:image/webp;base64," + base64.b64encode(open(p, "rb").read()).decode("ascii")

def main():
    os.makedirs(BOARD_DIR, exist_ok=True)
    hall_p = os.path.join(HERE, "launcher_hall.html")
    html = open(hall_p, "r", encoding="utf-8").read()

    cursor_assets = {
        "cursor_3d_arrow": b64_webp("cursor_3d_arrow"),
        "cursor_3d_hand":  b64_webp("cursor_3d_hand"),
        "stoneBlack":      b64_webp("stoneBlack"),
        "stoneWhite":      b64_webp("stoneWhite"),
    }
    cursor_js = open(os.path.join(PROJ, "engine", "cursor3d.js"), "r", encoding="utf-8").read()
    html = re.sub(r"<!-- QIJI_CURSOR3D_START -->.*?<!-- QIJI_CURSOR3D_END -->\s*", "", html, flags=re.S)
    inject = (
        "<!-- QIJI_CURSOR3D_START -->\n"
        f"<script>window.__QIJI_CURSOR_ASSETS__ = {json.dumps(cursor_assets, ensure_ascii=False)};</script>\n"
        f"<script>\n{cursor_js}\n</script>\n"
        "<!-- QIJI_CURSOR3D_END -->\n"
    )
    html = html.replace("</body>", inject + "</body>", 1)
    open(hall_p, "w", encoding="utf-8").write(html)

    gz_p = os.path.join(HERE, "launcher_hall.html.gz")
    gzip.open(gz_p, "wb", compresslevel=9).write(html.encode("utf-8"))

    exe_out = os.path.join(BOARD_DIR, "围棋互动课堂.exe")
    subprocess.check_call([
        CSC, "/nologo", "/target:winexe", "/platform:anycpu", "/optimize+",
        "/r:System.dll", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll", "/r:System.Web.Extensions.dll",
        "/r:System.IO.Compression.dll", "/r:System.IO.Compression.FileSystem.dll",
        f"/win32icon:{os.path.join(HERE, 'app.ico')}",
        f"/resource:{gz_p},GoClassroom.launcher_hall.html.gz",
        f"/resource:{os.path.join(HERE, 'app.ico')},GoClassroom.app.ico",
        f"/out:{exe_out}",
        os.path.join(HERE, "LauncherProgram.cs"),
    ])
    try: os.remove(gz_p)
    except OSError: pass
    subprocess.check_call([exe_out, "--smoke-test"])
    print("BUILT & VERIFIED:", exe_out)

if __name__ == "__main__":
    main()

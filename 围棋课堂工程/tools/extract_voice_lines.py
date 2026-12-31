# -*- coding: utf-8 -*-
"""扫描 lessons/lessonNN.js 与 lessons/lessonNN_meta.json，
收集全部需要配音的普通字符串字面量，输出 lessons/lNN_audio_script.json。
确保"写在界面上的字就是要念的字"。
用法:
  python tools/extract_voice_lines.py 01
  python tools/extract_voice_lines.py 02
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LESSONS = os.path.join(ROOT, "lessons")


def extract_for(num):
    num = str(num).zfill(2)
    meta_path = os.path.join(LESSONS, f"lesson{num}_meta.json")
    js_path = os.path.join(LESSONS, f"lesson{num}.js")
    out_path = os.path.join(LESSONS, f"l{num}_audio_script.json")

    meta = json.load(open(meta_path, encoding="utf-8"))
    js = open(js_path, encoding="utf-8").read()
    widgets_path = os.path.join(ROOT, "engine", "widgets.js")
    if os.path.exists(widgets_path):
        js += "\n" + open(widgets_path, encoding="utf-8").read()

    items = []
    seen = set()

    def add(who, text):
        if not text:
            return
        t = text.strip()
        if not t or "${" in t or t in seen:
            return
        seen.add(t)
        w = (who or "he").lower()
        if w == "friend":
            w = "qing"
        if w not in ("narrator", "qing", "he", "yao", "danzhu"):
            w = "he"
        items.append({"id": f"v{len(items) + 1:03d}", "who": w, "text": t})

    # 1. meta 里每个环节的 prompt 与 hint
    for st in meta.get("steps", []):
        add(st.get("host", "qing"), st.get("prompt", ""))
        add(st.get("host", "he"), st.get("hint", ""))

    # 2. 故事台词: who: "xxx", ... text: "..."
    for m in re.finditer(r'\{\s*start:[^}]*?who:\s*"([^"]+)"[^}]*?text:\s*"([^"]+)"', js):
        add(m.group(1), m.group(2))

    # 3. 问好卡片文字数组: ["Qing", "我是阿青", "gQ", "你好，..."]
    for m in re.finditer(r'\[\s*"(Qing|He)"\s*,\s*"[^"]+"\s*,\s*"[^"]+"\s*,\s*"([^"]+)"\s*\]', js):
        add(m.group(1), m.group(2))

    # 4. app.setHostFeedback("文字", tone, mood, "Qing"/"He")
    for m in re.finditer(r'app\.setHostFeedback\(\s*"([^"]+)"(?:\s*,\s*"[^"]*"(?:\s*,\s*"[^"]*"(?:\s*,\s*"([^"]+)")?)?)?', js):
        add(m.group(2) or "he", m.group(1))

    # 5. app.markDone("文字")
    for m in re.finditer(r'app\.markDone\(\s*"([^"]+)"\s*\)', js):
        add("he", m.group(1))

    # 6. app.say("文字", "qing"/"he")
    for m in re.finditer(r'app\.say\(\s*"([^"]+)"(?:\s*,\s*"([^"]+)")?\s*\)', js):
        add(m.group(2) or "he", m.group(1))

    # 7. 练习卡片说明 line: "..."、hostText 覆盖与执子口诀常量
    for m in re.finditer(r'\bline:\s*"([^"]+)"', js):
        add("he", m.group(1))
    for m in re.finditer(r'hostText\s*=\s*"([^"]+)"', js):
        add("he", m.group(1))
    for m in re.finditer(r'\bGRIP_CHANT_TEXT\s*=\s*"([^"]+)"', js):
        add("he", m.group(1))

    open(out_path, "w", encoding="utf-8").write(json.dumps(items, ensure_ascii=False, indent=2))
    print(f"EXTRACTED l{num}: {len(items)} unique voice lines -> {out_path}")


if __name__ == "__main__":
    extract_for(sys.argv[1])

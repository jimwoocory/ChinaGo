# -*- coding: utf-8 -*-
"""小小棋友会 · 多角色普通话配音合成脚本（带缓存、裁静音留80ms、24kHz单声道32k MP3）
用法:
  python tools/tts_build.py l01     # 读取 lessons/l01_audio_script.json -> assets/audio/l01/*.mp3
  python tools/tts_build.py l02     # 读取 lessons/l02_audio_script.json -> assets/audio/l02/*.mp3
"""
import asyncio
import hashlib
import json
import os
import subprocess
import sys
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE_DIR = os.path.join(ROOT, "assets", "audio", "_cache")

VOICE_PRESETS = {
    "narrator": {"voice": "zh-CN-XiaoxiaoNeural", "rate": "+0%", "pitch": "+0Hz"},
    "he":       {"voice": "zh-CN-XiaoyiNeural",   "rate": "+2%", "pitch": "+4Hz"},
    "qing":     {"voice": "zh-CN-YunxiaNeural",   "rate": "+0%", "pitch": "+0Hz"},
    "yao":      {"voice": "zh-CN-YunyangNeural",  "rate": "-6%", "pitch": "-2Hz"},
    "danzhu":   {"voice": "zh-CN-YunxiNeural",    "rate": "+4%", "pitch": "+12Hz"},
}


def tune_prosody(base_rate, base_pitch, text, mood=None):
    def parse_pct(s):
        return int(s.replace("%", "").replace("+", ""))
    def parse_hz(s):
        return int(s.replace("Hz", "").replace("+", ""))

    r = parse_pct(base_rate)
    p = parse_hz(base_pitch)
    t = text.strip()
    if mood == "praise" or any(w in t for w in ("答对啦", "太棒啦", "找到啦", "太厉害", "真棒", "真准", "真稳", "太聪明")):
        r += 5
        p += 3
    elif mood == "question" or t.endswith(("？", "?")):
        p += 4
    return f"{r:+d}%", f"{p:+d}Hz"


def probe_duration(mp3_path):
    try:
        out = subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", mp3_path],
            text=True
        ).strip()
        return round(float(out), 2)
    except Exception:
        return 0.0


def trim_and_encode(raw_mp3, out_mp3):
    # Trim leading/trailing silence, pad exactly 80ms each side, encode 24kHz mono 32kbps MP3
    af = (
        "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB,"
        "areverse,silenceremove=start_periods=1:start_silence=0.05:start_threshold=-42dB,areverse,"
        "adelay=80|80,apad=pad_dur=0.08"
    )
    subprocess.check_call([
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-i", raw_mp3, "-af", af,
        "-ar", "24000", "-ac", "1", "-b:a", "32k", out_mp3
    ])


async def synth_one(sem, item, out_dir):
    cid = item["id"]
    who = item.get("who", "narrator").lower()
    text = item["text"]
    mood = item.get("mood")
    preset = VOICE_PRESETS.get(who, VOICE_PRESETS["narrator"])
    rate, pitch = tune_prosody(preset["rate"], preset["pitch"], text, mood)

    sig = hashlib.sha1(f"{preset['voice']}|{rate}|{pitch}|{text}".encode("utf-8")).hexdigest()[:16]
    raw_cache = os.path.join(CACHE_DIR, f"{sig}.mp3")
    trim_cache = os.path.join(CACHE_DIR, f"{sig}_trim.mp3")
    out_mp3 = os.path.join(out_dir, f"{cid}.mp3")

    if not os.path.exists(raw_cache):
        async with sem:
            for attempt in range(3):
                try:
                    comm = edge_tts.Communicate(text=text, voice=preset["voice"], rate=rate, pitch=pitch)
                    await comm.save(raw_cache)
                    break
                except Exception as e:
                    if attempt == 2:
                        raise RuntimeError(f"TTS failed for {cid}: {e}")
                    await asyncio.sleep(1.5 * (attempt + 1))

    if not os.path.exists(trim_cache):
        trim_and_encode(raw_cache, trim_cache)

    import shutil
    shutil.copyfile(trim_cache, out_mp3)

    dur = probe_duration(out_mp3)
    return cid, dur


async def build_lesson_audio(tag):
    script_path = os.path.join(ROOT, "lessons", f"{tag}_audio_script.json")
    out_dir = os.path.join(ROOT, "assets", "audio", tag)
    os.makedirs(CACHE_DIR, exist_ok=True)
    os.makedirs(out_dir, exist_ok=True)

    items = json.load(open(script_path, encoding="utf-8"))
    sem = asyncio.Semaphore(4)
    tasks = [synth_one(sem, it, out_dir) for it in items]
    results = await asyncio.gather(*tasks)

    dur_map = {cid: dur for cid, dur in results}
    dur_path = os.path.join(ROOT, "lessons", f"{tag}_audio_durations.json")
    open(dur_path, "w", encoding="utf-8").write(json.dumps(dur_map, ensure_ascii=False, indent=2))
    total_kb = sum(os.path.getsize(os.path.join(out_dir, f"{cid}.mp3")) for cid, _ in results) / 1024
    print(f"AUDIO {tag}: {len(results)} clips, {total_kb/1024:.2f} MB total, total_dur={sum(dur_map.values()):.1f}s")


if __name__ == "__main__":
    asyncio.run(build_lesson_audio(sys.argv[1]))

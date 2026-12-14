# Codex(OpenAI)로 만든 합성 스크립트
"""눈 내리는 마을의 음악과 효과음을 파형에서 직접 만든다."""
import math
import random
import struct
import sys
import wave
from array import array
from functools import lru_cache
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "godot/assets/sounds/codex"
RATE = 22050
FX_RATE = 44100
TAU = math.tau

# 곡마다 으뜸음, 박 길이의 기준 BPM, 마디당 박, 마디 수, 화성, 선율을 정한다.
# 선율은 (박 위치, 음계상의 위치, 길이)이며 6/8의 한 박은 점4분음표다.
SCORES = {
    # 시작 화면: 왈츠의 둘째와 셋째 박 위로 작은 오르골이 돈다.
    "title": ("밤하늘 아래 느리게 도는 오르골 왈츠", 60, 76, 3, 20,
              [0, 5, 3, 4, 0], "box", [(0, 2, .8), (1, 4, .55), (1.75, 7, 1.1)]),
    # 광장: 선물을 모으는 짧은 뜯는 음과 썰매방울.
    "ch0": ("광장에서 선물을 모으는 피치카토와 썰매방울", 62, 104, 4, 21,
            [0, 3, 0, 4, 5, 3, 4], "pluck", [(0, 4, .55), (.75, 2, .45), (1.5, 0, .65), (3, 2, .7)]),
    # 우편함 골목: 단조의 낮은 발걸음 사이로 드문드문 빛이 난다.
    "ch1": ("우편함 골목을 살금살금 걷는 단조 피치카토", 57, 92, 4, 18,
            [0, 5, 2, 6, 3, 4], "pluck", [(.5, 2, .65), (2, 4, .75), (3.5, 3, .4)]),
    # 수선집: 재봉틀 바늘의 규칙적인 움직임과 길게 부는 선율.
    "ch2": ("재봉틀 박자 위로 흐르는 따뜻한 실내 선율", 58, 96, 4, 19,
            [0, 2, 3, 4, 5, 1, 4, 0], "reed", [(0, 2, 1.45), (1.5, 3, .45), (2, 4, 1.8)]),
    # 마당: 점4분음표 한 박을 셋으로 나누어 강아지가 뛰노는 느낌을 낸다.
    "ch3": ("강아지 콩이가 마당을 뛰어다니는 6/8박자", 65, 112, 2, 45,
            [0, 0, 3, 4, 0, 5, 1, 4], "wood", [(0, 2, .55), (2/3, 4, .3), (1, 7, .55), (5/3, 4, .3)]),
    # 정원: 천천히 겹치는 패드 화음과 조용한 응답 선율.
    "ch4": ("할머니네 정원에서 천천히 겹치는 패드 화음", 55, 80, 4, 16,
            [0, 2, 5, 3, 1, 4, 3, 4], "reed", [(.5, 4, 1.6), (2.5, 2, 1.4)]),
    # 출발 준비: 엇박의 밝은 화음과 방울이 선물 포장을 재촉한다.
    "ch5": ("선물 포장과 출발 준비를 위한 축제의 방울", 63, 100, 4, 20,
            [0, 3, 5, 4, 0], "wood", [(0, 0, .7), (1, 2, .4), (1.5, 4, .8), (2.75, 7, .45), (3.5, 6, .45)]),
    # 마지막 배달: 다섯 음의 종 동기를 패드가 길게 받친다.
    "ch6": ("마지막 배달을 비추는 다섯 음의 종과 패드", 59, 66, 4, 13,
            [0, 3, 5, 4, 0, 2, 3, 4, 5, 3, 1, 4, 0], "bell", [(0, 0, 1.1), (1.5, 2, .9), (3, 4, .95)]),
}

@lru_cache(maxsize=220)
def tone(voice, midi, frames, rate):
    freq = 440 * 2 ** ((midi - 69) / 12)
    # 기본음과 약한 배음만 더한다. 패드는 살짝 어긋난 두 현처럼 흔들린다.
    attack, decay, second, third = {
        "pad": (.38, .28, .15, .075), "reed": (.095, .75, .14, .09),
        "box": (.013, 3.1, .22, .09), "bell": (.018, 3.7, .24, .08),
        "wood": (.012, 4.3, .13, .12), "pluck": (.016, 4.5, .23, .10),
        "bass": (.026, 2.6, .26, .09), "jingle": (.012, 4.4, .30, .13),
    }[voice]
    partial = {"box": 2.01, "bell": 2.40, "wood": 2.72, "jingle": 2.56}.get(voice, 2)
    step = TAU * freq / rate
    att = min(attack * rate, frames * .32)
    release = frames * (.42 if voice in ("pad", "reed") else .22)
    result = array("f")
    for i in range(frames):
        phase = i * step
        env = min(1, i / att, (frames - 1 - i) / release)
        env = env * env * (3 - 2 * env) * math.exp(-decay * i / frames)
        body = math.sin(phase) + second * math.sin(partial * phase) + third * math.sin(3 * phase)
        if voice == "pad":
            body += .36 * math.sin(phase * 1.0017)
        result.append(env * body)
    return result

def place(buf, start, samples, gain):
    # 마디 끝을 넘는 음표의 릴리스도 처음으로 감는다.
    pos = start % len(buf)
    for x in samples:
        buf[pos] += gain * x
        pos += 1
        if pos == len(buf):
            pos = 0

def music(key, score):
    _, root, bpm, beats, bars, progression, lead, phrase = score
    beat = 60 / bpm
    buf = array("d", [0]) * round(RATE * beat * beats * bars)
    scale = (0, 2, 3, 5, 7, 8, 10) if key == "ch1" else (0, 2, 4, 5, 7, 9, 11)
    for bar in range(bars):
        chord = progression[bar % len(progression)]

        def note(voice, when, degree, length, gain, octave=0):
            octaves, index = divmod(degree, 7)
            midi = root + scale[index] + 12 * (octaves + octave)
            place(buf, round((bar * beats + when) * beat * RATE),
                  tone(voice, midi, round(length * beat * RATE), RATE), gain)

        bass_length = beats * .94 if key in ("ch4", "ch6") else .87
        note("bass", 0, chord, bass_length, .50, -1)
        melody = phrase
        if key == "ch6" and bar % 2:
            melody = [(.25, 6, 1.65), (2.25, 4, 1.7)]
        for idx, (when, interval, length) in enumerate(melody):
            variation = (0, 1, 0, -2)[(bar // 2) % 4] if idx == len(melody)-1 else 0
            note(lead, when, chord + interval + variation, length,
                 (.29 if key == "ch4" else .64) * (1 - .07 * idx))

        if key in ("ch4", "ch6"):
            for idx, degree in enumerate((0, 2, 4)):
                note("pad", idx * .045, (chord + degree + 3) % 7 - 3, beats + .65, .34)
        elif key == "title":
            for when in (1, 2):
                note("pluck", when, chord + 2, .84, .24)
                note("box", when + .025, chord + 4, .9, .14)
        elif key == "ch1":
            note("bass", 2.75, chord + 4, .57, .39, -1)
            if bar % 3 == 2:
                note("box", 1.25, chord + 7, 1.3, .20)
        elif key == "ch2":
            for stitch in range(8):
                note("wood", stitch / 2, chord + (0, 4)[stitch % 2], .31, .23, -1)
        elif key == "ch3":
            note("bass", 1, chord + 4, .6, .34, -1)
            for when in (1/3, 4/3):
                note("pluck", when, chord + 2, .45, .26)
        else:
            note("bass", 2, chord + 4, .85, .35, -1)
            for when in ((1, 3) if key == "ch0" else (.5, 1.5, 3)):
                for degree in (0, 2, 4):
                    note("pluck", when, chord + degree, .56, .15)
                note("jingle", when + .04, 11 + bar % 2, .43, .12)
    # 여러 지연선의 반사음이 곡 경계를 넘어 처음으로 돌아오게 한다.
    wet = array("d", buf)
    for seconds, gain in ((.071, .12), (.137, .08), (.223, .045), (.349, .025)):
        offset = round(seconds * RATE)
        place(wet, offset, buf, gain)
    return wet

# 반짝: 세 개의 작은 종이 점차 높아진다.
# 눈바람: 고정 시드 잡음을 부드러운 대역으로 거른다.
# 나타남: 한 번 튀었다 내려오는 둥근 음.
# 부드러운 종: 약한 비정수 배음을 가진 단음.
# 단추: 짧게 감쇠하는 두 나무 공명음.
# 시작: 위로 펼쳐지는 장3화음.
EFFECTS = {
    "sparkle": (.9, "별빛처럼 위로 흩어지는 세 종소리"),
    "whoosh": (.7, "휙 지나가는 부드러운 눈바람"),
    "pop": (.15, "선물이 톡 나타나는 둥근 소리"),
    "bell_soft": (1.2, "잔잔하게 사라지는 종 한 번"),
    "ui_click": (.1, "나무 단추를 누르는 짧은 소리"),
    "ui_start": (.8, "시작을 알리는 세 음 아르페지오"),
}

def effect(key, duration):
    n = round(duration * FX_RATE)
    buf = array("d", [0]) * n
    if key in ("whoosh", "pop", "ui_click"):
        rng = random.Random(251224)
        low = mid = 0
        for i in range(n):
            u = i / (n - 1)
            t = i / FX_RATE
            if key == "whoosh":
                low += (.055 + .13 * math.sin(math.pi*u)**2) * (rng.uniform(-1, 1) - low)
                mid += .026 * (low - mid)
                buf[i] = (low - mid) * math.sin(math.pi*u)**1.25
            elif key == "pop":
                phase = TAU * (245*t + 4.2 * (1-math.exp(-47*t)))
                buf[i] = math.sin(phase) * min(1, t/.006) * (1-u)**3
            else:
                buf[i] = (math.sin(TAU*590*t) + .29*math.sin(TAU*971*t)) * min(1,t/.003) * (1-u)**5
    else:
        pitches, onsets, voice = {
            "bell_soft": ([74], [0], "bell"),
            "ui_start": ([62, 66, 69], [0, .14, .29], "wood"),
            "sparkle": ([77, 81, 86], [0, .12, .26], "box"),
        }[key]
        for i, (pitch, onset) in enumerate(zip(pitches, onsets)):
            start = round(onset * FX_RATE)
            place(buf, start, tone(voice, pitch, n-start, FX_RATE), .83**i)
    return buf

def save(name, buf, rate, description, loop):
    peak = max(map(abs, buf))
    gain = 10**(-6.2/20) / peak
    if loop:
        rms = math.sqrt(sum(x*x for x in buf) / len(buf))
        gain = min(gain, 10**(-24/20) / rms)
    else:
        gain *= .55
    pcm = array("h", (round(x * gain * 32767) for x in buf))
    if sys.byteorder == "big":
        pcm.byteswap()
    path = OUT / (name + ".wav")
    with wave.open(str(path), "wb") as writer:
        writer.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        writer.writeframes(pcm.tobytes())
    if loop:
        # WAV의 smpl 청크에 첫 샘플부터 마지막 샘플까지 순방향 무한 루프를 기록한다.
        sampler = struct.pack("<15I", 0, 0, round(1e9/rate), 60, 0, 0, 0, 1, 0,
                              0, 0, 0, len(pcm)-1, 0, 0)
        with path.open("r+b") as stream:
            stream.seek(0, 2)
            stream.write(b"smpl" + struct.pack("<I", len(sampler)) + sampler)
            riff_size = stream.tell() - 8
            stream.seek(4)
            stream.write(struct.pack("<I", riff_size))
    return f"| {path.name} | {description} | {len(buf)/rate:.3f}초 | {'예' if loop else '아니요'} |"

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = ["# 마지막 선물의 음악과 효과음", "",
            "Codex(OpenAI)로 만든 합성 스크립트(tools/audio/make_sounds.py)로 생성. 외부 소리 없음.", "",
            "| 파일 | 설명 | 길이 | 루프 |", "|---|---|---:|---|"]
    for key, score in SCORES.items():
        rows.append(save("bgm_" + key, music(key, score), RATE, score[0], True))
    for key, (duration, description) in EFFECTS.items():
        rows.append(save("sfx_" + key, effect(key, duration), FX_RATE, description, False))
    (OUT / "README.md").write_bytes(("\n".join(rows) + "\n").encode("utf-8"))

if __name__ == "__main__":
    main()

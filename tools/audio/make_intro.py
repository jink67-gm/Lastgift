# Codex(OpenAI)로 만든 합성 스크립트
"""마지막 선물의 오프닝 시네마틱 음악과 효과음을 표준 라이브러리로 합성한다."""

import math
import random
import sys
import wave
from array import array
from functools import lru_cache
from pathlib import Path


OUT = Path(__file__).resolve().parents[2] / "godot/assets/sounds/codex"
RATE = 22050
FX_RATE = 44100
TAU = math.tau
SEED = 251224

TABLE_SIZE = 16384
MASK = TABLE_SIZE - 1
SINE = tuple(math.sin(TAU * i / TABLE_SIZE) for i in range(TABLE_SIZE))

MUSIC = {
    "bgm_intro1": (
        18.9,
        "별빛 아래 썰매의 여행, 눈보라와 추락, 광장을 가로지르는 별똥별",
    ),
    "bgm_intro2": (
        11.5,
        "눈밭에서 일어나는 두 요정과 흩어진 선물 사이로 돌아오는 희망의 선율",
    ),
}

# 길이(초), 최대 레벨(dBFS), 설명
EFFECTS = {
    "bells": (
        3.0, -12,
        "순록의 달리는 발걸음에 맞춰 흔들리는 썰매방울",
    ),
    "blizzard": (
        11.0, -10,
        "멀리서 밀려와 세차게 휘몰아치다가 잦아드는 눈보라",
    ),
    "bolt": (
        .9, -6,
        "금속 볼트가 빠져나와 공중에서 작게 부딪히며 구르는 소리",
    ),
    "rattle": (
        1.8, -6,
        "느슨해진 썰매 날이 나무 몸체에 부딪히는 덜컹거림",
    ),
    "fall": (
        2.4, -6,
        "썰매가 아래로 떨어지며 점점 거세지는 바람",
    ),
    "star": (
        2.6, -6,
        "별똥별이 밤하늘을 스치며 남기는 맑은 빛의 잔향",
    ),
    "pass": (
        2.2, -6,
        "방울과 나무가 흔들리며 가까이 지나쳐 멀어지는 썰매",
    ),
    "crash": (
        2.6, -3,
        "눈더미에 푹 파묻히는 썰매와 흩날리는 눈, 마지막 방울 한 번",
    ),
    "snap": (
        .9, -6,
        "빛의 밧줄이 끊어져 반짝이는 가루로 흩어지는 소리",
    ),
    "gallop": (
        2.5, -6,
        "두 순록이 눈 위를 달려 점차 멀어지는 발굽 소리",
    ),
    "daze": (
        2.5, -16,
        "정신을 차릴 때 들리는 먹먹한 정적과 희미한 울림",
    ),
    "roll": (
        .8, -10,
        "두꺼운 옷을 입고 눈밭에서 몸을 뒤척이는 소리",
    ),
    "press": (
        .5, -10,
        "벙어리장갑으로 쌓인 눈을 꾹 누르는 소리",
    ),
    "stand": (
        .9, -10,
        "몸을 일으키며 옷에서 떨어지는 눈과 두 번의 작은 발걸음",
    ),
    "shake": (
        .6, -14,
        "고개를 흔들어 머리에 묻은 가벼운 눈가루를 털어내는 소리",
    ),
}


def db_gain(db):
    return 10.0 ** (db / 20.0)


def dbfs(value):
    return 20.0 * math.log10(max(value, 1e-12))


def smooth(x):
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    return x * x * (3.0 - 2.0 * x)


def curve(points, t):
    if t <= points[0][0]:
        return points[0][1]
    for i in range(1, len(points)):
        end, b = points[i]
        if t <= end:
            start, a = points[i - 1]
            return a + (b - a) * smooth((t - start) / (end - start))
    return points[-1][1]


def frequency(midi):
    return 440.0 * 2.0 ** ((midi - 69) / 12.0)


def silence(seconds, rate):
    return array("d", [0.0]) * round(seconds * rate)


def place(buf, start, samples, gain):
    # 시네마틱에서는 끝을 넘어가는 소리를 처음으로 감지 않는다.
    first = max(0, -start)
    last = min(len(samples), len(buf) - start)
    for i in range(first, last):
        buf[start + i] += samples[i] * gain


def reflections(buf, rate, taps):
    dry = array("d", buf)
    for seconds, gain in taps:
        place(buf, round(seconds * rate), dry, gain)


def shape(buf, rate, points):
    for j in range(1, len(points)):
        t0, a = points[j - 1]
        t1, b = points[j]
        first = max(0, round(t0 * rate))
        last = min(len(buf), round(t1 * rate))
        span = max(1, last - first)
        if a == b:
            if a != 1:
                for i in range(first, last):
                    buf[i] *= a
        else:
            for i in range(first, last):
                x = (i - first) / span
                buf[i] *= a + (b - a) * x * x * (3 - 2 * x)


def fades(buf, rate, attack, release):
    a = min(len(buf), max(2, round(attack * rate)))
    b = min(len(buf), max(2, round(release * rate)))
    for i in range(a):
        buf[i] *= smooth(i / (a - 1))
    for i in range(b):
        buf[-1 - i] *= smooth(i / (b - 1))


def remove_dc(buf, rate):
    # 매우 낮은 주파수의 잡음과 직류 성분만 걷어낸다.
    factor = 1.0 - math.exp(-TAU * 15.0 / rate)
    low = 0.0
    for i, x in enumerate(buf):
        low += factor * (x - low)
        buf[i] = x - low


# make_sounds.py의 악기와 같은 기본 배음 및 감쇠 특성을 사용한다.
# 어택, 감쇠, 둘째 배음, 셋째 배음, 둘째 배음의 주파수 비율
VOICES = {
    "pad": (.38, .28, .15, .075, 2.0),
    "reed": (.095, .75, .14, .09, 2.0),
    "box": (.013, 3.1, .22, .09, 2.01),
    "bell": (.018, 3.7, .24, .08, 2.40),
    "wood": (.012, 4.3, .13, .12, 2.72),
    "pluck": (.016, 4.5, .23, .10, 2.0),
    "bass": (.026, 2.6, .26, .09, 2.0),
    "jingle": (.012, 4.4, .30, .13, 2.56),
    "trem": (.12, .32, .16, .065, 2.0),
    "drone": (.32, .14, .13, .04, 2.0),
    "glass": (.048, 3.0, .15, .055, 2.405),
}


@lru_cache(maxsize=160)
def tone(voice, midi, frames):
    attack, decay, second, third, ratio = VOICES[voice]
    step = TABLE_SIZE * frequency(midi) / RATE
    att = max(1.0, min(attack * RATE, frames * .32))
    sustained = voice in ("pad", "reed", "trem", "drone")
    release = frames * (.42 if sustained else .22)
    if voice == "drone":
        release = frames * .27

    result = array("f")
    append = result.append
    table = SINE
    mask = MASK
    decay_step = math.exp(-decay / max(1, frames))
    amplitude = 1.0
    trem_step = TABLE_SIZE * 7.15 / RATE

    for i in range(frames):
        phase = i * step
        env = min(1.0, i / att, (frames - 1 - i) / release)
        env = env * env * (3.0 - 2.0 * env)
        body = (
            table[int(phase) & mask]
            + second * table[int(phase * ratio) & mask]
            + third * table[int(phase * 3.0) & mask]
        )
        if voice in ("pad", "trem", "drone"):
            body += .36 * table[int(phase * 1.0017) & mask]
        if voice == "trem":
            body *= .71 + .29 * table[int(i * trem_step) & mask]
        elif voice == "glass":
            body += .17 * table[int(phase * 1.0032) & mask]
        append(env * amplitude * body)
        amplitude *= decay_step

    return result


class Score:
    def __init__(self, seconds, seed):
        self.buf = silence(seconds, RATE)
        self.rng = random.Random(seed)

    def note(self, voice, t, midi, duration, gain, loose=0.0):
        if loose:
            t += self.rng.uniform(-loose, loose)
        velocity = self.rng.uniform(.935, 1.065)
        frames = max(8, round(duration * RATE))
        place(
            self.buf,
            round(t * RATE),
            tone(voice, midi, frames),
            gain * velocity,
        )

    def chord(self, t, pitches, duration, gain, voice="pad", spread=.025):
        for i, midi in enumerate(pitches):
            self.note(
                voice, t + i * spread, midi, duration,
                gain * (1.0 - .055 * i), .004,
            )

    def phrase(self, t, beat, notes, gain, voice="box"):
        for when, pitch, length, accent in notes:
            self.note(
                voice, t + when * beat, pitch, length * beat,
                gain * accent, .006,
            )

    def room(self):
        reflections(
            self.buf, RATE,
            (
                (.043, .092), (.071, .113), (.109, .071),
                (.137, .069), (.181, .045), (.223, .048),
                (.287, .029), (.349, .026), (.441, .016),
                (.563, .010),
            ),
        )


# 네 마디의 짧은 동기. 장조의 3도에서 5도와 높은 으뜸음으로 열린다.
# 각 마디는 2박이며 음표는 (박 위치, MIDI 음높이, 길이, 세기)다.
THEME = (
    ((0, 78, 1.30, .92), (.75, 81, 1.05, .75), (1.5, 86, 1.4, 1.0)),
    ((0, 83, 1.24, .88), (1, 81, .92, .73), (1.5, 78, .85, .61)),
    ((0, 76, 1.35, .83), (.75, 79, 1.0, .72), (1.5, 83, 1.25, .89)),
    ((0, 81, 1.0, .85), (.75, 76, .85, .62), (1.25, 74, 1.6, .95)),
)


def intro1():
    s = Score(18.9, SEED + 101)
    note = s.note

    # 0.0–3.8  D장조, 별과 마을 불빛을 잇는 네 마디.
    beat = .475
    harmony = (
        (38, (50, 57, 62, 66)),
        (35, (47, 54, 62, 66)),
        (43, (50, 55, 59, 64)),
        (45, (52, 57, 62, 69)),
    )
    for bar, (root, chord) in enumerate(harmony):
        t = bar * .95
        s.chord(t - .025, chord, 1.53, .165)
        note("bass", t, root + 12, .93, .175)
        s.phrase(t + .018, beat, THEME[bar], .49)
        note("pluck", t + beat, chord[1] + 12, .38, .105, .008)
        for offset, pitch, volume in (
            (.19, 90, .042), (.50, 93, .063), (.81, 88, .037),
        ):
            note("jingle", t + offset, pitch, .24, volume, .013)

    # 3.8–7.0  카메라가 썰매 곁에 붙으면 같은 동기가 가볍게 도약한다.
    lift = (
        ((0, 81, 1.05, .93), (.75, 86, 1.12, 1), (1.5, 90, 1.18, .85)),
        ((0, 88, 1.25, .89), (.75, 86, .80, .73), (1.25, 83, 1.2, .87)),
        ((0, 79, 1.15, .86), (.75, 83, .95, .78), (1.5, 86, 1.25, .98)),
        ((0, 85, 1.08, .85), (.75, 81, .85, .72), (1.5, 78, 1.0, .82)),
    )
    for bar, (root, chord) in enumerate((
        (38, (54, 57, 62, 66)),
        (35, (54, 59, 62, 66)),
        (43, (55, 59, 62, 67)),
        (45, (52, 57, 61, 64)),
    )):
        t = 3.8 + .8 * bar
        s.chord(t - .065, chord, 1.16, .14)
        s.phrase(t, .4, lift[bar], .49)
        for j in range(2):
            q = t + .4 * j
            note("bass", q, root + (0 if j == 0 else 7), .47, .405, .005)
            note("pluck", q + .26, root + 12, .26, .205, .008)
            for k, pitch in enumerate(chord[1:]):
                note("pluck", q + .18 + k * .009, pitch + 12, .305, .116, .006)
            for dt, pitch, gain in (
                (.012, 90, .091), (.245, 93, .055), (.315, 88, .075),
            ):
                note("jingle", q + dt, pitch, .185, gain, .009)

    # 7.0–9.6  평행단조로 바뀌며 볼트가 빠지는 한 박을 비운다.
    s.chord(6.96, (50, 57, 62, 65), .98, .208, "trem")
    note("bass", 7.0, 38, .75, .34)
    for t, pitch, gain in (
        (7.01, 77, .39), (7.29, 81, .33), (7.56, 80, .22),
    ):
        note("box", t, pitch, .43, gain)
    for t, pitch, gain in (
        (7.025, 88, .08), (7.31, 86, .055), (7.65, 81, .036),
    ):
        note("jingle", t, pitch, .16, gain)

    # 7.8–8.2 留白 뒤의 불안한 재진입.
    for t, chord, root in (
        (8.20, (46, 53, 58, 62), 34),
        (8.88, (45, 52, 58, 61), 33),
    ):
        s.chord(t, chord, 1.02, .197, "trem", .018)
        note("bass", t, root, .77, .325)
        note("pluck", t + .31, root + 19, .31, .165)

    for t, pitch, gain in (
        (8.22, 77, .32), (8.49, 74, .27), (8.76, 70, .23),
        (8.94, 73, .29), (9.18, 76, .27), (9.41, 75, .22),
    ):
        note("box", t, pitch, .46, gain)
    note("jingle", 8.35, 85, .22, .047)
    note("jingle", 9.13, 82, .13, .029)

    # 9.6–12.0  반음과 온음이 섞인 하강음형을 점차 촘촘히 배치한다.
    descending = (86, 84, 83, 81, 80, 78, 76, 75, 73, 72, 70, 68, 67, 65, 63, 62)
    intervals = [1.0 - .64 * i / (len(descending) - 1)
                 for i in range(len(descending))]
    unit = 2.31 / sum(intervals)
    t = 9.6
    for i, pitch in enumerate(descending):
        u = i / (len(descending) - 1)
        step = intervals[i] * unit
        note("box", t, pitch, .44 - .19 * u, .365 - .14 * u)
        note("pluck", t + .012, pitch - 12, .33 - .12 * u, .195 - .053 * u)
        if i % 3 == 0:
            note("bass", t, pitch - 36, .55, .24 - .065 * u)
        t += step

    s.chord(9.54, (45, 50, 53, 60), 1.43, .15, "trem")
    s.chord(10.59, (42, 48, 54, 60), 1.55, .139, "trem")
    note("drone", 10.75, 38, 1.43, .163)

    # 12.0–13.8  광장의 넓은 정적.
    note("drone", 12.0, 38, 2.52, .035)
    note("pad", 12.18, 45, 2.27, .016)

    # 13.8–16.4  별똥별. 첫 동기를 높은 곳에서 길게 펼친다.
    s.chord(13.76, (57, 62, 69, 76), 2.83, .081, "pad", .063)
    for t, pitch, length, volume in (
        (13.82, 78, 1.31, .139),
        (14.07, 81, 1.28, .161),
        (14.34, 86, 1.41, .213),
        (14.62, 90, 1.25, .167),
        (14.89, 93, 1.11, .142),
        (15.19, 95, 1.03, .115),
        (15.48, 93, 1.02, .088),
        (15.77, 90, .91, .074),
        (16.03, 86, .74, .057),
    ):
        note("glass", t, pitch, length, volume)
        note("bell", t + .086, pitch - 12, length * .78, volume * .46)

    for i in range(13):
        t = 14.06 + i * .155
        pitch = (90, 93, 98, 95, 93)[i % 5]
        note("jingle", t, pitch, .32, .025 + .016 * math.sin(i * .24), .019)

    # 16.2–18.4  低음의 긴장과 현의 크레셴도. 충돌 직전 잘라낸다.
    note("drone", 16.13, 33, 3.1, .245)
    note("drone", 16.27, 40, 2.94, .155)
    s.chord(16.18, (45, 52, 57, 62), 2.91, .137, "trem", .044)
    s.chord(17.31, (46, 52, 58, 61), 2.22, .187, "trem", .027)

    for i, (t, pitch) in enumerate((
        (16.25, 38), (16.71, 40), (17.11, 41), (17.45, 43),
        (17.74, 45), (17.98, 46), (18.18, 48), (18.32, 49),
    )):
        note("bass", t, pitch, .57, .125 + .029 * i)
        note("pluck", t + .033, pitch + 12, .35, .064 + .012 * i)

    # 짧은 잔향도 화면의 정지와 쉼표를 따르도록 전체 버스에 적용한다.
    s.room()
    shape(s.buf, RATE, (
        (0, .89), (.24, .96), (3.7, .98), (4.03, 1.0),
        (6.85, 1.0), (7.03, .91), (7.735, .88),
        (7.80, .021), (8.177, .021), (8.228, .94),
        (9.53, .97), (10.92, .95), (11.52, .79),
        (11.93, .13), (12.0, .035), (12.19, .88),
        (13.72, .88), (14.51, 1.0), (15.97, .92),
        (16.26, .69), (17.18, .87), (18.10, 1.09),
        (18.382, 1.15), (18.400, .009), (18.49, .005),
        (18.72, .001), (18.9, 0),
    ))
    return s.buf


def intro2():
    s = Score(11.5, SEED + 102)
    note = s.note

    # 눈에 파묻힌 요정. 멀리서 울리는 오르골 한 음.
    note("box", .25, 78, 1.32, .078)
    note("pad", .46, 50, 1.63, .015)

    # 작은 움직임 하나마다 처음의 선율을 조금씩 되찾는다.
    for t, root, pitches, duration, volume in (
        (1.39, 38, (50, 57, 66), 1.63, .098),
        (2.91, 35, (47, 54, 62), 1.59, .114),
        (4.40, 43, (50, 55, 59), 1.53, .131),
        (5.69, 45, (52, 57, 62), 1.66, .148),
    ):
        s.chord(t, pitches, duration, volume, "pad", .061)
        note("bass", t + .036, root + 12, 1.01, volume * 1.32)

    fragments = (
        (1.45, 66, .86, .26),
        (1.99, 69, .75, .216),
        (2.98, 71, .91, .288),
        (3.53, 74, .83, .254),
        (4.46, 76, .92, .32),
        (4.94, 79, .75, .263),
        (5.76, 78, .87, .344),
        (6.20, 81, .77, .289),
        (6.58, 83, .72, .233),
    )
    for i, (t, pitch, length, volume) in enumerate(fragments):
        note("box", t, pitch, length, volume, .009)
        if i in (1, 3, 5, 7):
            note("pluck", t + .10, pitch - 12, .47, volume * .27, .012)

    # 선물들이 나타나는 순간부터 D장조 104 BPM의 광장 음악을 예고한다.
    beat = 60.0 / 104.0
    for t, root, pitches in (
        (6.91, 38, (50, 57, 62, 66)),
        (7.0 + 2 * beat, 43, (50, 55, 59, 62)),
        (7.0 + 3 * beat, 45, (52, 57, 61, 64)),
    ):
        s.chord(t, pitches, 1.52, .165, "pad", .03)
        note("bass", t + .025, root, .87, .279)
        note("pluck", t + .30, pitches[1] + 12, .39, .138)
        note("pluck", t + .32, pitches[2] + 12, .39, .106)

    s.phrase(7.0, beat, (
        (0, 78, 1.17, .91),
        (.75, 81, 1.04, .84),
        (1.5, 86, 1.34, 1.0),
        (2.25, 83, 1.0, .82),
        (2.75, 81, .93, .73),
        (3.35, 76, 1.05, .72),
        (4.0, 74, 1.76, .91),
    ), .443)

    for i, (offset, pitch) in enumerate((
        (.08, 90), (.49, 93), (.91, 98),
        (1.27, 95), (1.68, 93), (2.07, 88), (2.38, 86),
    )):
        note("bell", 7.0 + offset, pitch, .72, .088 + .012 * (i % 3))
        note("jingle", 7.055 + offset, pitch - 12, .30, .047, .007)

    # 광장 첫 마디의 D장조에 자연스럽게 이어지는 D–A–E 개방화음.
    s.chord(9.49, (38, 50, 57, 64, 69), 2.28, .143, "pad", .043)
    note("bass", 9.60, 38, 1.46, .235)
    for i, pitch in enumerate((62, 69, 76, 81)):
        note("pluck", 9.60 + i * beat / 2, pitch, .89, .175 - .018 * i)
    note("glass", 9.60 + beat, 86, 1.18, .086)

    s.room()
    shape(s.buf, RATE, (
        (0, .65), (1.32, .65), (1.62, .92),
        (3.78, .96), (5.54, .98), (6.91, 1.0),
        (7.37, 1.02), (9.36, 1.0), (9.75, .94),
        (10.39, .72), (10.98, .27), (11.5, 0),
    ))
    return s.buf


class Sound:
    """비주기성 잡음, 감쇠 공명, 짧은 충격음을 겹치는 모노 효과음 합성기."""

    def __init__(self, seconds, seed):
        self.duration = seconds
        self.rate = RATE if seconds > 3.0 else FX_RATE
        self.buf = silence(seconds, self.rate)
        self.rng = random.Random(seed)

    def mode(self, t, duration, hz, gain, decay=5.0, attack=.004,
             end_hz=None, phase=0.0):
        # 감쇠하는 물체의 공명 모드. 주파수를 바꾸면 낙하와 휨도 표현한다.
        rate = self.rate
        start = round(t * rate)
        frames = max(2, round(duration * rate))
        count = min(frames, len(self.buf) - start)
        if count <= 0:
            return

        table = SINE
        mask = MASK
        step = TABLE_SIZE * hz / rate
        change = 0.0 if end_hz is None else (
            TABLE_SIZE * (end_hz - hz) / (rate * frames)
        )
        p = phase * TABLE_SIZE
        amp = gain
        damping = math.exp(-decay / frames)
        att = max(1, round(attack * rate))
        release = max(2, round(min(.045, duration * .22) * rate))
        buf = self.buf
        for i in range(count):
            if start + i >= 0:
                env = min(1.0, i / att, (frames - 1 - i) / release)
                env = env * env * (3.0 - 2.0 * env)
                buf[start + i] += amp * env * table[int(p) & mask]
            p += step
            step += change
            amp *= damping

    def modes(self, t, duration, hz, gain, partials, attack=.004, bend=1.0):
        for ratio, level, decay in partials:
            f = hz * ratio
            if f < self.rate * .39:
                self.mode(
                    t, duration, f, gain * level, decay,
                    attack, f * bend, self.rng.uniform(0, .10),
                )

    def noise(self, t, duration, gain, low, high, attack=.012,
              decay=2.0, release=.25, end_low=None, end_high=None,
              flutter=0.0):
        # 两个低通的差构成柔和的带通，再平滑一次以保护高频。
        rate = self.rate
        start = round(t * rate)
        frames = max(2, round(duration * rate))
        count = min(frames, len(self.buf) - start)
        if count <= 0:
            return
        if end_low is None:
            end_low = low
        if end_high is None:
            end_high = high

        a = 1.0 - math.exp(-TAU * low / rate)
        b = 1.0 - math.exp(-TAU * high / rate)
        da = (1.0 - math.exp(-TAU * end_low / rate) - a) / frames
        db = (1.0 - math.exp(-TAU * end_high / rate) - b) / frames
        fast = slow = soft = 0.0
        amp = gain
        damping = math.exp(-decay / frames)
        att = max(1, round(attack * rate))
        rel = max(2, round(release * frames))
        rand = self.rng.random
        buf = self.buf
        step = TABLE_SIZE * flutter / rate
        p = self.rng.random() * TABLE_SIZE
        table = SINE
        mask = MASK

        for i in range(count):
            x = 2.0 * rand() - 1.0
            fast += b * (x - fast)
            slow += a * (fast - slow)
            soft += b * (fast - slow - soft)
            env = min(1.0, i / att, (frames - 1 - i) / rel)
            env *= env * (3.0 - 2.0 * env)
            if flutter:
                env *= .78 + .22 * table[int(p) & mask]
                p += step
            if start + i >= 0:
                buf[start + i] += amp * env * soft
            amp *= damping
            a += da
            b += db

    def air(self, points, low, high, whistle, speed=1.0):
        # 低음 난류와 넓게 퍼지는 바람에 움직이는 두 공명대를 섞는다.
        # 공명은 정현파 대신 잡음으로 구동하여 휘파람처럼 들리지 않게 한다.
        rate = self.rate
        buf = self.buf
        rand = self.rng.random
        n = len(buf)
        fast = slow = body = rumble = 0.0
        y1 = y2 = z1 = z2 = 0.0
        block = 96
        previous = points[0][1]
        angle = TAU / rate
        for start in range(0, n, block):
            stop = min(n, start + block)
            t = start / rate
            u = start / n
            v = t * speed
            target = curve(points, stop / rate)
            delta = (target - previous) / (stop - start)
            gust = (
                .82 + .095 * math.sin(2.17 * v + .7)
                + .065 * math.sin(4.61 * v)
                + .037 * math.sin(9.32 * v + 1.3)
            )
            lo = low[0] + (low[1] - low[0]) * u
            hi = high[0] + (high[1] - high[0]) * u
            hi *= 1 + .145 * math.sin(3.12 * v) + .06 * math.sin(8.3 * v)
            center = whistle[0] + (whistle[1] - whistle[0]) * u
            center *= 1 + .13 * math.sin(1.77 * v) + .042 * math.sin(4.3 * v)
            a = 1 - math.exp(-angle * lo)
            b = 1 - math.exp(-angle * hi)
            c = 1 - math.exp(-angle * (158 + 37 * math.sin(1.91 * v)))
            d = 1 - math.exp(-angle * 34)
            r = math.exp(-math.pi * (40 + .17 * center) / rate)
            r2 = math.exp(-math.pi * (69 + .25 * center) / rate)
            k = 2 * r * math.cos(angle * center)
            k2 = 2 * r2 * math.cos(angle * center * 1.84)
            rr = r * r
            rr2 = r2 * r2
            drive = (1 - r) * math.sin(angle * center)
            drive2 = (1 - r2) * math.sin(angle * center * 1.84)

            for i in range(start, stop):
                x = 2.0 * rand() - 1.0
                fast += b * (x - fast)
                slow += a * (fast - slow)
                body += c * (x - body)
                rumble += d * (body - rumble)
                y = drive * x + k * y1 - rr * y2
                z = drive2 * x + k2 * z1 - rr2 * z2
                y2, y1 = y1, y
                z2, z1 = z1, z
                previous += delta
                buf[i] += previous * gust * (
                    .88 * (fast - slow) + 1.27 * (body - rumble)
                    + 1.13 * y + .52 * z
                )
            previous = target

    def jingle(self, t, volume, pitch=1.0, duration=.31):
        # 방울 안의 작은 금속알이 여러 번 벽을 치는 불규칙한 소리.
        rng = self.rng
        fundamental = rng.choice((1038, 1173, 1321, 1478)) * pitch
        fundamental *= rng.uniform(.974, 1.026)
        for j, (dt, level) in enumerate(((0, 1.0), (.024, .58), (.063, .31))):
            dt += rng.uniform(0, .009)
            f = fundamental * (1.0 + .006 * j)
            self.modes(
                t + dt, duration * (1.0 - .13 * j), f, volume * level,
                ((1, .70, 5.2), (1.487, .41, 6.5),
                 (2.043, .26, 7.0), (2.68, .105, 8.5)),
                .0032,
            )
        self.noise(t, .084, volume * .48, 950, 4700, .004, 4.5)

    def wood(self, t, volume, pitch=1.0, duration=.22):
        self.modes(
            t, duration, 141 * pitch, volume,
            ((1, 1, 6.4), (1.83, .53, 7.5),
             (3.12, .27, 8.2), (4.66, .14, 9.0)),
            .004, .94,
        )
        self.noise(t, duration * .57, volume * 1.38, 170, 1720, .004, 5.1)

    def creak(self, t, duration, volume, pitch=1.0):
        # 木材承压时细小的粘滑脉冲逐渐靠拢。
        rng = self.rng
        step = 0.0
        while step < duration * .91:
            u = step / duration
            hz = pitch * (239 - 93 * u + 18 * math.sin(9 * u))
            level = volume * (.42 + .58 * math.sin(math.pi * u))
            self.modes(
                t + step, .087, hz, level * rng.uniform(.66, 1.0),
                ((1, 1.0, 5.7), (2.24, .36, 6.1), (3.71, .17, 7)),
                .003, .925,
            )
            step += max(.012, .037 - .018 * u) * rng.uniform(.79, 1.21)
        self.noise(t, duration, volume * 1.6, 175, 1150, .022, .9, .36)

    def snow(self, t, duration, volume, grains=12, compact=1.0):
        # 눈이 눌리는 낮은 마찰음과 아주 작은 얼음 알갱이의 파열음.
        rng = self.rng
        self.noise(
            t, duration, volume * 1.42, 95, 940 * compact,
            min(.035, duration * .16), 1.45, .42,
            68, 510 * compact, 14.0,
        )
        self.noise(
            t + .009, duration * .91, volume * .57,
            690, 3400 * compact, .019, 2.2, .45,
            470, 1910 * compact,
        )
        for _ in range(grains):
            u = rng.random() ** 1.42
            start = t + duration * .83 * u
            length = rng.uniform(.011, .043)
            gain = volume * rng.uniform(.085, .245) * (1 - .61 * u)
            hz = rng.uniform(360, 1070) * compact
            self.noise(
                start, length, gain * 2.15, hz, hz * 3.3,
                .0025, 3.0, .28,
            )
            self.mode(start, length, hz, gain * .28, 5.3, .002, hz * .73)

    def room(self, amount=.12):
        reflections(
            self.buf, self.rate,
            ((.032, amount), (.067, amount * .62),
             (.113, amount * .36), (.174, amount * .18)),
        )


def bells(s):
    rng = s.rng
    for cycle in range(7):
        base = .025 + cycle * .419
        for dt, gain, ratio in (
            (0, .63, .96), (.105, .36, 1.07), (.277, .53, 1.0),
        ):
            t = base + dt + rng.uniform(-.012, .012)
            s.jingle(t, gain * rng.uniform(.85, 1.08), ratio, .29)
            s.jingle(t + rng.uniform(.011, .037), gain * .36, ratio * .83, .23)
    s.room(.085)
    shape(s.buf, s.rate, (
        (0, 0), (.32, .8), (.65, 1), (2.29, .96),
        (2.65, .69), (3.0, 0),
    ))


def blizzard(s):
    s.air(
        ((0, 0), (.47, .22), (1.12, .82), (1.5, 1),
         (2.17, .89), (2.84, 1.03), (3.67, .82), (4.53, .99),
         (5.0, .91), (5.81, .71), (6.52, .76), (7.0, .68),
         (8.12, .5), (9.02, .29), (10.10, .12), (11, 0)),
        (95, 66), (1600, 1080), (315, 218), .82,
    )
    for t, length, gain, high in (
        (.28, 2.45, .19, 2600),
        (1.86, 2.14, .245, 3100),
        (3.54, 2.26, .23, 2750),
        (5.32, 2.06, .156, 2380),
        (6.81, 2.78, .117, 2180),
        (8.32, 2.30, .058, 1670),
    ):
        s.noise(
            t, length, gain, 480, high, length * .33,
            .35, .48, 270, high * .64, 2.7,
        )
    shape(s.buf, s.rate, ((0, 1), (7, 1), (9.5, .78), (11, 0)))


def bolt(s):
    s.creak(.012, .148, .17, 2.04)
    s.noise(.095, .105, .39, 620, 3100, .005, 3.5)
    s.wood(.142, .33, 1.67, .128)
    s.modes(
        .151, .61, 1086, .79,
        ((1, 1, 5.3), (1.71, .43, 6.1), (2.29, .26, 7.8),
         (3.04, .106, 8.5)), .0035, .992,
    )
    for t, hz, gain, length in (
        (.298, 1422, .33, .28),
        (.426, 1222, .27, .237),
        (.536, 1581, .191, .205),
        (.628, 1317, .137, .181),
        (.701, 1512, .079, .155),
    ):
        s.modes(
            t, length, hz, gain,
            ((1, 1, 5.6), (1.49, .34, 6.3), (2.17, .15, 7.2)),
            .003, .98,
        )
        s.noise(t, .035, gain * .51, 570, 2930, .002, 4.0)
    s.room(.104)


def rattle(s):
    rng = s.rng
    s.creak(.04, .57, .122, 1.1)
    s.creak(.91, .63, .135, .89)
    t = .032
    i = 0
    while t < 1.64:
        strength = (.56 + .28 * math.sin(i * 1.51) + .15 * rng.random())
        strength *= .76 + .24 * math.sin(math.pi * t / 1.8)
        s.wood(t, .53 * strength, rng.uniform(.83, 1.17), .19)
        for dt, gain in ((.009, .52), (.036, .24)):
            s.modes(
                t + dt, .19, rng.uniform(545, 696), strength * gain,
                ((1, .8, 5.5), (1.62, .37, 6.5),
                 (2.34, .22, 7.3), (3.41, .072, 8.1)), .0035,
            )
        t += rng.uniform(.071, .151) * (1.22 if i % 4 == 2 else 1)
        i += 1
    s.noise(.01, 1.71, .11, 175, 1280, .086, .27, .22, flutter=10.2)
    s.room(.069)


def fall(s):
    s.air(
        ((0, 0), (.22, .13), (.79, .34), (1.41, .57),
         (1.91, .84), (2.27, 1), (2.4, 0)),
        (48, 131), (520, 2830), (104, 390), 1.7,
    )
    s.noise(
        .025, 2.35, .40, 82, 420, .81, .07, .085,
        270, 2450, 5.1,
    )
    for i in range(8):
        u = i / 7
        t = .18 + 2.02 * (1 - (1 - u) ** 1.38)
        s.noise(
            t, .27 - .12 * u, .09 + .15 * u,
            130 + 210 * u, 670 + 1220 * u,
            .038, 1.03, .38,
        )
    shape(s.buf, s.rate, ((0, .38), (.83, .62), (2.22, 1), (2.4, 0)))


def star(s):
    s.noise(.012, 2.47, .16, 690, 3460, .57, .71, .48, 430, 1780)
    for i, midi in enumerate((74, 78, 81, 86, 90, 93, 98, 95, 93, 90, 86)):
        t = .055 + .148 * i
        level = (.148 + .19 * math.sin(math.pi * i / 11))
        f = frequency(midi)
        s.modes(
            t, .93 - .018 * i, f, level,
            ((1, 1, 4.9), (1.003, .27, 4.6),
             (2.01, .139, 6.6), (2.407, .077, 7.3)),
            .019, .997,
        )

    rng = s.rng
    for i in range(27):
        t = rng.uniform(.31, 2.21)
        hz = frequency(rng.choice((86, 90, 93, 95, 98, 102)))
        amp = .055 * math.sin(math.pi * t / 2.6) * rng.uniform(.52, 1.0)
        s.mode(t, rng.uniform(.14, .35), hz * rng.uniform(.995, 1.005),
               amp, 4.7, .012, hz * .989)
    s.room(.19)
    shape(s.buf, s.rate, (
        (0, 0), (.38, .59), (.95, 1), (1.38, .94),
        (1.91, .55), (2.6, 0),
    ))


def passing_sleigh(s):
    # 모노 음원에서는 거리, 음높이와 음색으로 접근과 이탈을 나타낸다.
    # 좌우 위치는 게임의 AudioStreamPlayer3D가 담당한다.
    s.air(
        ((0, 0), (.31, .23), (.72, .53), (.95, .95),
         (1.09, 1), (1.32, .66), (1.77, .23), (2.2, 0)),
        (61, 37), (1510, 760), (255, 123), 1.1,
    )
    s.noise(.09, 1.99, .48, 36, 310, .71, .28, .43, 28, 163)
    s.creak(.61, .73, .068, .74)
    rng = s.rng
    for i in range(12):
        t = .096 + i * .154 + rng.uniform(-.014, .014)
        distance = 1.0 / (1.0 + ((t - 1.02) / .45) ** 2)
        pitch = 1.115 - .249 * smooth((t - .77) / .55)
        s.jingle(t, .116 * distance, pitch, .245)
        if i % 2 == 0:
            s.jingle(t + .041, .065 * distance, pitch * .78, .26)
        s.wood(t + .024, .109 * distance, pitch * .85, .23)

    for i, f in enumerate((77, 119, 181)):
        s.mode(.51 + .03 * i, 1.14, f * 1.12, .052 / (i + 1),
               .58, .35, f * .78)
    s.room(.095)
    shape(s.buf, s.rate, (
        (0, 0), (.45, .71), (.97, 1), (1.21, .92),
        (1.63, .57), (2.2, 0),
    ))


def crash(s):
    # 눈이 먼저 충격을 흡수하고 그 뒤에 나무와 방울이 움직인다.
    s.noise(.004, .66, .96, 39, 540, .027, 3.4, .38, 29, 197)
    s.mode(.018, .72, 108, .81, 4.9, .017, 48)
    s.mode(.031, .83, 63, .52, 4.3, .026, 39)
    s.mode(.045, .51, 146, .26, 5.7, .013, 73)
    s.snow(.011, .66, .53, 29, .84)
    s.wood(.087, .39, .84, .34)
    s.wood(.164, .255, 1.18, .24)
    s.wood(.298, .168, .66, .31)
    s.creak(.103, .61, .165, .89)
    s.creak(.59, .39, .075, .71)

    # 푹신한 눈 위에 퍼지는 가벼운 파열음과 눈가루.
    for t, volume, high in (
        (.112, .39, 2140), (.196, .25, 1720), (.37, .14, 1450),
    ):
        s.noise(t, .126, volume, 370, high, .008, 4.8, .34)

    s.noise(.104, 1.63, .57, 260, 2700, .127, 2.1, .46, 120, 840, 5.8)
    s.noise(.32, 1.67, .225, 760, 3200, .14, 2.4, .45, 350, 1320)
    rng = s.rng
    for _ in range(31):
        u = rng.random()
        t = .37 + 1.51 * u
        s.noise(t, rng.uniform(.038, .105), .092 * (1 - .76 * u),
                310, rng.uniform(1200, 2530), .007, 3.2)

    s.wood(.91, .084, .87, .24)
    s.modes(
        1.39, 1.13, frequency(81), .168,
        ((1, 1, 4.2), (1.006, .21, 4.7),
         (2.4, .156, 5.2), (3.01, .072, 6.3)),
        .014, .998,
    )
    s.noise(1.386, .069, .052, 660, 2410, .006, 4.8)
    s.room(.104)


def snap(s):
    # 당겨지던 빛의 줄이 풀리며 짧은 공명과 잔입자로 분해된다.
    for i, hz in enumerate((392, 587.33, 783.99)):
        s.mode(.008 + .007 * i, .191, hz, .126 / (1 + .35 * i),
               .52, .067, hz * 1.17)
    s.noise(.129, .117, .56, 450, 3230, .005, 4.4, .28)
    s.modes(
        .143, .336, 932, .43,
        ((1, 1, 5.1), (1.503, .43, 6.3),
         (2.004, .21, 7.2), (2.67, .088, 8.0)),
        .004, .91,
    )
    rng = s.rng
    for i in range(20):
        u = i / 20
        t = .161 + .543 * u ** 1.34 + rng.uniform(0, .012)
        f = frequency(rng.choice((81, 86, 90, 93, 98, 102)))
        f *= rng.uniform(.988, 1.012)
        s.mode(t, rng.uniform(.103, .223), f,
               .121 * (1 - .75 * u), 4.1, .006, f * .975)
    s.noise(.153, .706, .113, 870, 4230, .021, 2.5, .48, 430, 1590)
    s.room(.132)


def gallop(s):
    rng = s.rng
    for animal, delay in enumerate((0.0, .176)):
        for cycle in range(6):
            base = .024 + cycle * .411 + delay
            for j, (offset, accent) in enumerate((
                (0, 1), (.079, .57), (.226, .78), (.278, .43),
            )):
                t = base + offset + rng.uniform(-.009, .009)
                if t > 2.39:
                    continue
                distance = math.exp(-.91 * t)
                gain = accent * distance * (1.0 if animal == 0 else .73)
                pitch = (1.0 if animal == 0 else 1.14) * rng.uniform(.93, 1.05)
                s.wood(t, gain * .38, pitch * .76, .148)
                s.mode(t + .004, .158, 116 * pitch, gain * .25,
                       5.8, .009, 79 * pitch)
                s.snow(t + .005, .134, gain * .37, 4, .89)
                if j == 0:
                    s.noise(t + .056, .13, gain * .21,
                            350, 1730, .012, 2.1)
    s.room(.054)
    shape(s.buf, s.rate, (
        (0, .77), (.075, 1), (1.35, .84), (2.19, .58), (2.5, 0),
    ))


def daze(s):
    s.noise(.014, 2.43, .91, 39, 390, .22, .54, .45, 68, 730)
    s.noise(.041, 2.32, .15, 290, 1230, .47, 1.06, .49, 180, 770)
    s.mode(.085, 2.31, 713, .078, 2.23, .22, 693)
    s.mode(.116, 2.16, 717, .038, 2.6, .31, 697)
    s.mode(.27, 1.91, 354, .034, 2.5, .19, 347)
    s.mode(.53, 1.77, 1042, .013, 3.1, .27, 1031)
    shape(s.buf, s.rate, (
        (0, 0), (.35, .82), (.73, 1), (1.51, .74),
        (2.12, .35), (2.5, 0),
    ))


def roll(s):
    s.noise(.009, .726, .83, 82, 710, .091, .77, .39, 150, 1270, 5.7)
    s.noise(.058, .575, .41, 470, 2760, .096, 1.2, .36, 220, 1090, 11.3)
    s.snow(.028, .339, .65, 14, .83)
    s.snow(.278, .39, .79, 17, 1.02)
    s.snow(.537, .213, .31, 7, .86)
    s.mode(.126, .26, 95, .112, 4.6, .029, 61)
    s.mode(.406, .277, 112, .147, 4.8, .023, 72)


def press(s):
    s.snow(.006, .425, .89, 23, .88)
    s.noise(.025, .347, .63, 73, 550, .035, 2.7, .32, 54, 270)
    s.noise(.089, .262, .28, 410, 1850, .026, 2.2, .37)
    s.mode(.037, .257, 133, .148, 4.6, .021, 76)
    s.mode(.107, .219, 226, .043, 5.3, .013, 128)
    s.snow(.284, .175, .196, 5, .74)


def stand(s):
    s.noise(.004, .737, .62, 125, 1230, .088, 1.1, .41, 270, 1940, 6.5)
    s.noise(.072, .548, .35, 680, 2730, .084, 1.3, .43, 390, 1310)
    s.snow(.016, .327, .41, 12, .87)
    for t, volume, f in ((.257, .82, 122), (.588, .71, 111)):
        s.snow(t, .269, volume, 12, .91)
        s.mode(t + .008, .215, f, volume * .237, 5.9, .015, f * .61)
        s.noise(t, .17, volume * .42, 56, 490, .013, 3.8)
    rng = s.rng
    for _ in range(13):
        t = rng.uniform(.17, .797)
        s.noise(t, rng.uniform(.042, .095), rng.uniform(.051, .13),
                640, rng.uniform(1720, 3100), .005, 3.7)


def shake(s):
    rng = s.rng
    for i, (t, level) in enumerate((
        (.008, .83), (.124, 1), (.246, .75), (.358, .51), (.46, .24),
    )):
        s.noise(t, .126, .65 * level, 275, 2150, .018,
                1.54, .41, 470, 3060, 15.2)
        s.noise(t + .013, .107, .39 * level, 890, 3600,
                .012, 2.3, .44, 610, 2210)
        if i < 3:
            s.noise(t + .003, .109, .32 * level, 99, 730,
                    .017, 2.0, .33)
    for _ in range(17):
        t = rng.uniform(.07, .532)
        s.noise(t, rng.uniform(.016, .048), rng.uniform(.039, .117),
                690, rng.uniform(1890, 3850), .003, 3.3)


RENDERERS = {
    "bells": bells,
    "blizzard": blizzard,
    "bolt": bolt,
    "rattle": rattle,
    "fall": fall,
    "star": star,
    "pass": passing_sleigh,
    "crash": crash,
    "snap": snap,
    "gallop": gallop,
    "daze": daze,
    "roll": roll,
    "press": press,
    "stand": stand,
    "shake": shake,
}


def effect(key, duration):
    seed = SEED + 300 + sum((i + 1) * ord(c) for i, c in enumerate(key))
    sound = Sound(duration, seed)
    RENDERERS[key](sound)
    return sound.buf, sound.rate


def levels(buf):
    peak = max(map(abs, buf))
    rms = math.sqrt(sum(x * x for x in buf) / len(buf))
    return peak, rms


def master_music(buf):
    # 전체 길이 기준 -22 dBFS RMS. 조용한 장면의 상대적인 크기는 유지한다.
    target = db_gain(-22.0)
    ceiling = db_gain(-3.35)
    peak, rms = levels(buf)
    if rms <= 1e-12:
        raise ValueError("음악 버퍼가 비어 있습니다.")

    gain = target / rms
    if peak * gain <= ceiling:
        for i in range(len(buf)):
            buf[i] *= gain
        return

    # 큰 순간에만 부드럽게 동작하는 연속적인 소프트 니.
    knee = db_gain(-6.4)
    width = ceiling - knee
    source = array("d", buf)
    for _ in range(5):
        energy = 0.0
        for i, x in enumerate(source):
            y = x * gain
            magnitude = abs(y)
            if magnitude > knee:
                magnitude = knee + width * math.tanh((magnitude - knee) / width)
                y = math.copysign(magnitude, y)
            buf[i] = y
            energy += y * y
        rms = math.sqrt(energy / len(buf))
        if abs(dbfs(rms) + 22.0) < .015:
            break
        gain *= target / max(rms, 1e-12)


def encode(buf, rate, peak_db=None):
    remove_dc(buf, rate)
    if peak_db is None:
        fades(buf, rate, .012, .055)
        master_music(buf)
    else:
        fades(buf, rate, .006, .027)
        peak = max(map(abs, buf))
        if peak <= 1e-12:
            raise ValueError("효과음 버퍼가 비어 있습니다.")
        gain = db_gain(peak_db) / peak
        for i in range(len(buf)):
            buf[i] *= gain

    pcm = array("h", (round(x * 32767.0) for x in buf))
    peak, rms = levels(pcm)
    peak_dbfs = dbfs(peak / 32767.0)
    rms_dbfs = dbfs(rms / 32767.0)
    if peak >= 32767:
        raise ValueError("PCM 최대 레벨을 초과했습니다.")
    if peak_db is None and peak_dbfs >= -3.0:
        raise ValueError("음악의 최대 레벨이 -3 dBFS 이상입니다.")
    if sys.byteorder == "big":
        pcm.byteswap()
    return pcm, peak_dbfs, rms_dbfs


def save(name, buf, rate, description, peak_db=None):
    pcm, peak, rms = encode(buf, rate, peak_db)
    path = OUT / (name + ".wav")
    # 배타적으로 새 파일을 열어 기존 게임 음원은 덮어쓰지 않는다.
    with path.open("xb") as stream:
        with wave.open(stream, "wb") as writer:
            writer.setparams((1, 2, rate, 0, "NONE", "not compressed"))
            writer.writeframes(pcm.tobytes())
    seconds = len(pcm) / rate
    row = f"| {path.name} | {description} | {seconds:.3f}초 |"
    return row, (path.name, seconds, peak, rms)


def main():
    names = list(MUSIC) + ["sfx_in_" + key for key in EFFECTS]
    destinations = [OUT / (name + ".wav") for name in names]
    readme = OUT / "README_intro.md"
    destinations.append(readme)

    existing = [p for p in destinations if p.exists() or p.is_symlink()]
    if existing:
        raise FileExistsError(
            "기존 파일을 보호하기 위해 생성을 중단합니다.\n"
            + "\n".join(str(p) for p in existing)
        )

    OUT.mkdir(parents=True, exist_ok=True)
    rows = [
        "# 마지막 선물 — 오프닝 시네마틱 음악과 효과음",
        "",
        "Codex(OpenAI)의 합성 스크립트 `tools/audio/make_intro.py`로 생성했습니다.",
        "외부 음원 없이 고정된 난수 시드와 파형 합성을 사용했습니다.",
        "",
        "모든 파일은 16비트 모노 PCM WAV이며 반복 재생하지 않습니다.",
        "음악과 3초를 넘는 효과음은 22,050 Hz, 나머지 효과음은 44,100 Hz입니다.",
        "",
        "## 배경음악",
        "",
        "| 파일 | 설명 | 길이 |",
        "|---|---|---:|",
    ]
    stats = []

    for name, renderer in (("bgm_intro1", intro1), ("bgm_intro2", intro2)):
        duration, description = MUSIC[name]
        buf = renderer()
        if len(buf) != round(duration * RATE):
            raise ValueError(f"{name}의 길이가 올바르지 않습니다.")
        row, report = save(name, buf, RATE, description)
        rows.append(row)
        stats.append(report)
        del buf

    tone.cache_clear()
    rows.extend((
        "",
        "## 효과음",
        "",
        "| 파일 | 설명 | 길이 |",
        "|---|---|---:|",
    ))

    for key, (duration, peak_db, description) in EFFECTS.items():
        buf, rate = effect(key, duration)
        if len(buf) != round(duration * rate):
            raise ValueError(f"{key}의 길이가 올바르지 않습니다.")
        row, report = save("sfx_in_" + key, buf, rate, description, peak_db)
        rows.append(row)
        stats.append(report)
        del buf

    rows.extend((
        "",
        "## 재생 안내",
        "",
        "- 첫 번째 음악은 7.8초에 한 박을 쉬고 18.4초에 급격히 멈춥니다.",
        "- 충돌음은 첫 번째 음악의 18.4초에 별도로 재생합니다.",
        "- 두 번째 음악은 D장조 104 BPM의 광장 음악으로 이어지도록 마무리됩니다.",
        "- 지나가는 썰매의 좌우 이동은 게임 내 3D 음원 위치로 표현합니다.",
        "",
    ))
    with readme.open("xb") as stream:
        stream.write("\n".join(rows).encode("utf-8"))

    print(f"{'File':<26} {'Seconds':>9} {'Peak dBFS':>12} {'RMS dBFS':>12}")
    for name, seconds, peak, rms in stats:
        print(f"{name:<26} {seconds:9.3f} {peak:12.2f} {rms:12.2f}")


if __name__ == "__main__":
    main()
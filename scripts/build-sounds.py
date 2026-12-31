"""Makes every sound in Ajuju from scratch: two drum loops and one file of short effects.

Needs numpy, scipy and ffmpeg. Run it from the repo: python3 scripts/build-sounds.py
Browsers keep these files for a year, so put changed sounds in a new folder (v2)
and update SOUND_PATH in src/lib/sound.ts.
"""
import json, os, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "sound", "v1")
rng = np.random.default_rng(11)
T = lambda d: np.arange(int(SR * d)) / SR
noise = lambda n: rng.standard_normal(n)
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)
def high(x, f): return sosfilt(butter(2, f, "high", fs=SR, output="sos"), x)
def low(x, f): return sosfilt(butter(2, f, "low", fs=SR, output="sos"), x)
def glide(f): return np.sin(2 * np.pi * np.cumsum(f) / SR)

# ---- instruments
def kick():
    t = T(.4); return glide(48 + 80 * np.exp(-t * 32)) * np.exp(-t * 9) + .12 * band(noise(len(t)), 1200, 4000) * np.exp(-t * 220)
def bass_drum():
    t = T(.4); return glide(76 + 30 * np.exp(-t * 40)) * np.exp(-t * 11) + .2 * low(noise(len(t)), 800) * np.exp(-t * 90)
def tone(f=235, v=1):
    t = T(.3); f *= rng.uniform(.99, 1.01)
    return (sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * d) for m, a, d in [(1, 1, 15), (1.59, .45, 23), (2.14, .26, 31), (2.65, .14, 40)]) * .65 + .22 * band(noise(len(t)), 700, 3000) * np.exp(-t * 130)) * v
def slap(v=1):
    t = T(.2); f = 430 * rng.uniform(.98, 1.02)
    return (sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * d) for m, a, d in [(1, .5, 34), (1.6, .4, 38), (2.3, .3, 44)]) * .6 + .55 * band(noise(len(t)), 1500, 6500) * np.exp(-t * 64)) * v * .8
def shaker(v=1, d=.08):
    t = T(d + .05); return high(noise(len(t)), 5200) * np.minimum(t / .014, 1) * np.exp(-t / d * 2.6) * v * .3
def bell(f=820, v=1, d=.35):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k) for m, a, k in [(1, .6, 15), (1.48, .4, 20), (2.71, .18, 34)]) * v * .4
def talking(path, d=.3, v=1):
    t = T(d); p = 2 * np.pi * np.cumsum(np.interp(t, np.linspace(0, d, len(path)), path)) / SR
    return (np.sin(p) + .34 * np.sin(2 * p) + .1 * np.sin(3 * p) + .2 * band(noise(len(t)), 500, 2500) * np.exp(-t * 150)) * np.exp(-t * 7) * np.minimum(1, (d - t) / .03) * v * .75
def balafon(f, v=1, d=.6):
    t = T(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 7.5) + .34 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 26) + .08 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 55) + .13 * band(noise(len(t)), 1200, 4500) * np.exp(-t * 260)) * np.minimum(1, (d - t) / .04) * v * .5
def deep(f, v=1):
    t = T(.5); p = 2 * np.pi * f * t; return np.tanh(1.5 * (np.sin(p) + .2 * np.sin(2 * p) * np.exp(-t * 20))) * np.exp(-t * 6) * np.minimum(1, t / .005) * v * .6

PENTA = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99]

# ---- loops. Everything wraps round, so the end runs into the start.
class Loop:
    def __init__(self, bpm, bars):
        self.step = 60 / bpm / 4; self.n = int(round(self.step * 16 * bars * SR)); self.dry = np.zeros((2, self.n)); self.wet = np.zeros((2, self.n))
    def put(self, s, bar, step, g=1, pan=0, wet=.2):
        at = int(((bar * 16 + step) * self.step + (.012 if step % 2 else 0) + rng.normal(0, .003)) * SR)
        i = (at + np.arange(len(s))) % self.n
        for ch, k in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))):
            np.add.at(self.dry[ch], i, s * g * k); np.add.at(self.wet[ch], i, s * g * k * wet)
    def save(self, name, level):
        t = T(1.0); room = np.array([low(high(noise(len(t)) * np.exp(-t * 6), 250), 6000) for _ in range(2)]); room /= np.sqrt((room ** 2).sum(1, keepdims=True))
        wet = np.fft.irfft(np.fft.rfft(self.wet, self.n) * np.fft.rfft(room, self.n), self.n)
        x = np.tanh((self.dry + wet * 1.5) * .8); x *= level / np.sqrt((x ** 2).mean()); x = np.clip(x, -.97, .97)
        # A second of the loop on both sides, so the padding an MP3 adds can't make a gap.
        write(name, np.concatenate([x[:, -SR:], x, x[:, :SR]], axis=1).T, "96k")
        return self.n / SR

def write(name, x, rate):
    wavfile.write("/tmp/_sound.wav", SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/_sound.wav", "-c:a", "libmp3lame", "-b:a", rate, f"{OUT}/{name}.mp3"], check=True)

def play_loop():
    m = Loop(116, 8)
    riffs = [[(0, 3), (3, 4), (6, 5), (8, 3), (11, 2), (14, 0)], [(0, 3), (3, 4), (6, 6), (8, 5), (12, 3)], [(0, 5), (3, 5), (6, 4), (8, 3), (11, 4), (14, 2)], [(0, 3), (4, 5), (6, 4), (8, 3), (12, 0)]]
    basses = [[(0, 73.42), (6, 73.42), (10, 87.31), (14, 98)], [(0, 73.42), (3, 73.42), (8, 65.41), (14, 73.42)]]
    for b in range(8):
        for i in range(16):
            if i in (0, 4, 8, 12): m.put(kick(), b, i, .6, 0, .03)
            m.put(shaker([1, .4, .65, .45][i % 4]), b, i, .7, .35)
            if i in (0, 3, 6, 10, 12): m.put(bell(820 if i in (0, 6, 12) else 1090, 1 if i == 0 else .7), b, i, .22, -.45)
            part = {0: "b", 3: "t", 6: "s", 8: "b", 10: "t", 11: "t", 14: "t"}.get(i)
            if part == "b": m.put(bass_drum(), b, i, .55, -.1)
            if part == "t": m.put(tone(228, rng.uniform(.7, 1)), b, i, .42, -.25)
            if part == "s": m.put(slap(), b, i, .32, -.1)
            if i in (2, 7, 10, 15): m.put(tone(330 if i % 4 == 2 else 285, rng.uniform(.6, .9)), b, i, .34, .3)
            if i in (4, 12): m.put(slap(), b, i, .26, .12)
        for i, k in riffs[b % 4]: m.put(balafon(PENTA[k]), b, i, .4, .15, .3)
        for i, f in basses[b % 2]: m.put(deep(f), b, i, .45, 0, .02)
        if b % 4 == 3:
            for i, p in [(2, [170, 250]), (5, [250, 175]), (10, [155, 240]), (13, [245, 160])]: m.put(talking(p), b, i, .34, .4)
    return m.save("play", .16)

def menu_loop():
    m = Loop(96, 8)
    tune = [[(0, 5), (4, 4), (6, 3), (10, 2)], [(0, 3), (6, 4), (8, 5)], [(0, 6), (4, 5), (6, 4), (10, 3), (14, 2)], [(0, 0), (6, 2), (8, 3)], [(0, 5), (4, 6), (6, 7), (10, 5)], [(0, 4), (6, 5), (8, 3)], [(0, 3), (4, 4), (6, 5), (10, 4), (14, 3)], [(0, 2), (6, 1), (8, 0)]]
    for b in range(8):
        for i in range(16):
            if i % 2 == 0: m.put(shaker([.8, .4, .6, .4][i // 2 % 4], .06), b, i, .5, .35)
            if i in (0, 8): m.put(bass_drum(), b, i, .42, 0)
            if i in (6, 10, 14): m.put(tone(300 if i == 10 else 255, rng.uniform(.6, .9)), b, i, .26, .3, .3)
            if i == 3 and b % 2: m.put(tone(350, .7), b, i, .22, -.3, .3)
        for i, k in tune[b]:
            m.put(balafon(PENTA[k], 1, .9), b, i, .46, -.1, .45); m.put(balafon(PENTA[k] / 2, .6, .9), b, i, .3, .25, .4)
        for i, f in [(0, 73.42), (10, 87.31 if b % 2 else 98)]: m.put(deep(f, .8), b, i, .34, 0, .02)
        if b in (3, 7): m.put(talking([180, 240, 190], .4), b, 12, .22, .4, .5)
    return m.save("menu", .13)

# ---- effects
def mix(*parts):
    n = max(int(a * SR) + len(s) for a, s, _ in parts); x = np.zeros(n)
    for a, s, g in parts: i = int(a * SR); x[i:i + len(s)] += s * g
    return x
def pop(f=520, d=.11):
    t = T(d); return glide(f * (1 + 1.1 * np.minimum(1, t / .04))) * np.exp(-t * 40)
def swish(d=.18, lo=900, hi=3600):
    t = T(d); return band(noise(len(t)), lo, hi) * np.sin(np.pi * t / d) ** 1.6 * .8
def notes(fs, gap=.08, v=1): return mix(*[(i * gap, balafon(f, v), 1) for i, f in enumerate(fs)])

EFFECTS = {
    "tap": mix((0, tone(520, .5)[: int(.09 * SR)], .5), (0, pop(380, .06), .35)),
    "note": balafon(523.25, 1.1),
    "right": mix((0, balafon(783.99, 1.2), 1), (.075, balafon(1174.66, 1.2), 1), (0, tone(420, .6), .5)),
    "wrong": mix((0, talking([205, 150], .28), .9), (.13, talking([160, 112], .34), .8)),
    "timeup": mix((0, talking([230, 90], .55), 1.1), (0, bass_drum(), .7)),
    "tick": bell(1500, .8, .1),
    "count": mix((0, bell(620, 1.2), 1), (0, tone(240), .7)),
    "go": mix((0, bell(1240, 1.2, .5), 1), (0, kick(), .7), (0, slap(), .7), (.09, slap(.8), .6)),
    "flip": mix((0, swish(.12, 1200, 5000), .5), (.05, tone(600, .5)[: int(.1 * SR)], .5)),
    "match": notes([587.33, 783.99, 1046.5], .06),
    "miss": mix((0, tone(200), .6), (.1, tone(165), .6)),
    "cross": mix((0, slap(1.1), .9), (0, tone(330), .4)),
    "nought": mix((0, tone(235, 1.1), .9), (0, bass_drum(), .4)),
    "key": tone(640, .7)[: int(.07 * SR)] * .6,
    "row": mix(*[(i * .055, tone(300 + i * 45, .8), .6) for i in range(5)]),
    "pick": mix((0, tone(300), .7), (0, swish(.14), .4)),
    "draw": mix((0, balafon(440), .9), (.14, balafon(440), .9)),
    "win": mix((0, notes([587.33, 698.46, 880, 1174.66], .1, 1.2), 1), (0, kick(), .7), (.4, kick(), .8), *[(i * .05, slap(.5 + i * .05), .4) for i in range(8)], (.4, slap(1.2), .8), (.4, bell(820, 1), .5), (.4, balafon(587.33), .7), (.6, talking([170, 260, 200], .5), .5)),
    "lose": mix((0, balafon(523.25), .9), (.16, balafon(440), .9), (.32, balafon(349.23), 1), (.32, talking([170, 125], .5), .4)),
    "done": notes([440, 587.33, 698.46], .1),
    "sticker": mix((0, notes([698.46, 880, 1174.66, 1396.9], .065, .9), 1), (.26, bell(2093, .7, .5), .5)),
    "join": mix((0, pop(430), .6), (.08, pop(640), .6), (0, tone(300, .5), .4)),
}

def effects():
    # Starts with a click at 0.1 s, which the app looks for. Some browsers add a
    # little silence to an MP3, and this shows exactly how much.
    parts, at, where = [(.1, np.ones(40) * .9, 1)], .3, {}
    for name, s in EFFECTS.items():
        s = s * (.6 / np.abs(s).max()); parts.append((at, s, 1)); where[name] = [round(at, 3), round(len(s) / SR, 3)]; at += len(s) / SR + .12
    write("effects", mix(*parts), "80k")
    return where

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    print(json.dumps({"play": play_loop(), "menu": menu_loop(), "effects": effects()}))

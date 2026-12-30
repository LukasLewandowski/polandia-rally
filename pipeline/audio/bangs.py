"""Bangs in the open exhaust, cut and layered from public domain recordings (docs/sounds.md): three strengths, six versions of each, as heard close behind the car and in its bare cabin.

    python pipeline/audio/bangs.py RECORDINGS OUT        numpy and scipy, some seconds
    python pipeline/audio/clips.py OUT public/assets/audio/bang.pack rate=128

RECORDINGS holds <number on Freesound>.wav (or .ogg, then ffmpeg is needed). A bang that is heard as a shot is one blow: up within a tenth of a millisecond, over after three, the whole spectrum up to 16 kHz in it, and then nearly nothing. What rings on at the same height for 15 ms is no shot any more but a dull grunt, so nothing here is pressed against a ceiling. Its parts:
    blow   the shock out of the pipe: one and a half waves with steep flanks (made here)
    hiss   the gas behind it: a breath of noise (made here)
    edge   the crack: high part of a bang that was recorded close by
    body   an anti-lag bang from the roadside, a little slower, or the bang of a car that revs
    tail   the same close bang as it is, with what ground and air do to it, far below the blow
    push   the gas that comes out: one low wave that gets lower
    after  in a third of them a second, weaker bang some hundredths of a second later"""
import os, subprocess, sys, wave
import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter

SR = 48000; SRC, OUT = sys.argv[1], sys.argv[2]; HAVE = {}
db = lambda x: 10 ** (x / 20)
ms = lambda t: int(round(t * SR / 1000))


def recording(i):
    if i not in HAVE:
        f = next(p for p in (os.path.join(SRC, f"{i}.{e}") for e in ("wav", "ogg")) if os.path.exists(p)); n = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-"], stdout=subprocess.PIPE, check=True).stdout
        HAVE[i] = np.frombuffer(n, "<f4").reshape(-1, 2).astype(np.float64)
    return HAVE[i]


def band(x, lo=None, hi=None, n=2):
    if lo: x = signal.sosfilt(signal.butter(n, lo, "high", fs=SR, output="sos"), x)
    if hi: x = signal.sosfilt(signal.butter(n, hi, "low", fs=SR, output="sos"), x)
    return x


def cut(i, t, long, ch=0, fine=False, keep=1.9):
    """`long` ms of recording i from t ms on, without the engine and the wind behind it: what sounded in the 25 ms before is taken off every band."""
    x = recording(i)[:, ch]; a = ms(t); y = x[a:a + ms(long)].copy(); n = 144 if fine else 384; spec = lambda q: signal.stft(q, SR, nperseg=n, noverlap=7 * n // 8)[2]
    floor = np.percentile(np.abs(spec(x[ms(t - 25):ms(t - 1.5)]))[:, 1:-1], 60, axis=1, keepdims=True); Z = spec(y); p = gaussian_filter(np.abs(Z) ** 2, (.6, .75)); m = gaussian_filter((p / (p + (floor * (2.6 if i in (478756, 828733) else keep)) ** 2 + 1e-15)) ** 1.3, (.6, .7))
    y = signal.istft(Z * m, SR, nperseg=n, noverlap=7 * n // 8)[1][:len(y)]; k = ms(.2 if fine else .4); y[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2; return y


def unit(x): return x / np.sqrt((x ** 2).sum())


def fall(x, hold, tau, end):
    """As it is for `hold` ms, then down by a factor e every `tau` ms; the last part `end` (0 … 1) fades out."""
    t = np.arange(len(x)) * 1000 / SR; x = x * np.exp(-np.maximum(t - hold, 0) / tau); k = int(len(x) * end); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return x


def slower(x, k): return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x) if k <= 1 else np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), band(x, None, 19000 / k, 4))


def push(f, tau, n):
    t = np.arange(n) / SR; ph = 2 * np.pi * f * (.72 * t + .0042 * (1 - np.exp(-t / .007))); return np.sin(ph) * np.exp(-t * 1000 / tau) * np.sin(np.clip(t * 1000 / 1.1, 0, 1) * np.pi / 2) ** 2


def put(y, x, at, g=1.0): a = ms(at); n = min(len(x), len(y) - a); y[a:a + n] += g * x[:n]


# body (recording, ms, length, channel), its speed; edge; tail; push Hz; second bang (…, after ms, dB)
R, D, P, L, V = 797835, 828733, 659559, 659548, 478756
BANK = {
    "hard": [((R, 5282.6, 52), .66, (D, 4178.94, 8, 1), (L, 6964.65, 90), 92, ((P, 6722.93, 12), 18.6, -9)), ((R, 1577.8, 60), .70, (L, 6964.65, 19), (L, 6764.0, 60), 104, None), ((V, 6547.9, 40), .96, (D, 5002.32, 7), (L, 6864.93, 70), 84, ((L, 6999.8, 10), 31, -11)),
             ((R, 1775.55, 50), .63, (P, 6854.88, 17), (L, 6964.65, 90), 98, ((P, 6888.88, 14), 24, -9)), ((R, 6738.7, 60), .72, (D, 4458.84, 7), (L, 6764.0, 60), 88, None), ((R, 7511.4, 60), .68, (L, 6864.93, 18), (L, 6964.65, 90), 110, ((R, 7708.6, 16), 14.2, -10))],
    "mid": [((R, 2182.2, 45), .78, (P, 6689.48, 18), (L, 6764.0, 60), 118, None), ((R, 4639.98, 40), .82, (D, 4268.0, 6, 1), (L, 6864.93, 70), 100, ((P, 6756.1, 10), 22.1, -10)), ((R, 1978.1, 40), .74, (L, 6864.93, 20), (L, 6964.65, 80), 112, None),
            ((R, 7110.48, 45), .80, (D, 4535.44, 6.8, 1), (L, 6764.0, 60), 124, None), ((V, 11347.42, 26), 1.05, (P, 6822.08, 16), (L, 6864.93, 70), 106, ((R, 5495.9, 15), 16.8, -12)), ((R, 6910.55, 40), .85, (P, 6921.56, 14), (L, 6964.65, 80), 99, None)],
    "soft": [((R, 2947.13, 30), 1.06, (L, 6763.0, 13), (L, 6764.0, 45), 137, None), ((R, 1224.9, 32), .94, (P, 6788.49, 11), (L, 6864.93, 45), 113, None), ((R, 2623.76, 28), 1.0, (D, 3683.76, 5.3, 1), (L, 6764.0, 45), 143, ((L, 6799.02, 10), 26.8, -12)),
             ((R, 4870.29, 28), .92, (P, 6985.91, 11), (L, 6864.93, 45), 132, None), ((R, 7294.68, 30), 1.02, (P, 7050.18, 10), (L, 6764.0, 45), 125, None), ((R, 1419.96, 30), .90, (D, 4357.10, 5.8, 1), (L, 6864.93, 45), 146, None)]}
# per strength: length ms, wave of the blow Hz and its fall ms, fall of the body ms, then against the blow in dB: hiss, edge, body, tail, push; height of the peak dB, highest frequency
KIND = {"hard": (280, 520, 2.3, 7.0, -12.0, -8.0, -4.5, -7.0, -5.5, -.5, 15000), "mid": (200, 600, 1.8, 5.0, -12.0, -8.0, -5.0, -8.0, -7.0, -5.5, 14000), "soft": (130, 750, 1.3, 3.5, -12.0, -8.0, -6.0, -11.0, -11.0, -11.0, 12000)}


def blow(f, tau, n, r):
    """A shock wave: the flanks are steep, the pipe swings back once or twice, a little different every time."""
    t = np.arange(n) / SR; w = f * r.uniform(.9, 1.12); x = np.tanh(3.2 * np.sin(2 * np.pi * w * (t + .00035 * (1 - np.exp(-t / .0008))))) * np.exp(-t * 1000 / (tau * r.uniform(.85, 1.2))); return x * (1 + .35 * band(r.standard_normal(n), 1500, 9000))


def bang(kind, k):
    (b, speed, e, tl, f, after), (long, wave_, fall_, tau, hg, eg, bg, tg, pg, _, top) = BANK[kind][k], KIND[kind]; n = ms(long); r = np.random.default_rng(100 * len(kind) + k); y = np.zeros(n); edge = cut(*e, fine=True)
    put(y, unit(blow(wave_, fall_, n, r)), 0); put(y, unit(band(r.standard_normal(n), 2500, top) * np.exp(-np.arange(n) / SR * 1000 / (1.3 * fall_))), .05, db(hg)); put(y, unit(fall(band(edge, 1200, top, 3), 1.5, 2.5, .6)), 0, db(eg))
    put(y, unit(fall(band(slower(cut(*b), speed), 160, 3000), 2, tau, .4)), .3, db(bg)); put(y, unit(fall(band(cut(*tl, keep=1.4), 200, 7000), 6, 5 * tau, .5)), .5, db(tg)); put(y, unit(push(f, 7 if kind == "hard" else 5, n)), .6, db(pg))
    if after: a, at, g = after; q = cut(*a, fine=True); put(y, unit(fall(band(q, 400, 12000), 1.5, 3, .6)) * np.sqrt((y[:ms(8)] ** 2).sum()), at, db(g - 7))
    return band(y + .4 * band(y, 1500, 7000, 1), 40)                                                    # where the ear is keenest: loud without being tall


def shell(x):
    """The same bang as the driver hears it: the crack comes through the gaps and the bare rear of the car nearly whole, floor, roof and rear wall throw it back within some milliseconds, the sheet metal rings a little. No low pass over all of it: that took the shot out of the bang."""
    def ring(f, tau): a, z = signal.iirpeak(f, np.pi * f * tau / 1000, fs=SR); return signal.lfilter(a, z, x)
    later = lambda q, t: np.r_[np.zeros(ms(t)), q][:len(q)]; high = band(x, 5000, None, 1); y = x - .35 * high; size = np.sqrt((y ** 2).sum())
    for t, g, hi in ((1.9, -.20, 6500), (3.4, .17, 5200), (5.3, -.13, 4200), (7.9, .10, 3400), (11.4, -.07, 2600)): y = y + later(g * band(x, 180, hi, 1), t)
    steel = ring(174, 9) + ring(303, 8) + .8 * ring(741, 7) + .8 * ring(1484, 8) + .6 * ring(2215, 7); return band(y + later(unit(steel) * size * db(-13), .5), 45)


def write(name, x, top):
    """The tips are rounded a little, so that a single needle does not decide how loud the blow is."""
    x = np.tanh(2.8 * x / np.abs(x).max()) / np.tanh(2.8) * db(top); k = ms(12); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for kind, (*_, level, _) in KIND.items():
        for k in range(6): x = bang(kind, k); write(f"bang_{kind}_{k}", x, level); write(f"bang_in_{kind}_{k}", shell(x), level)

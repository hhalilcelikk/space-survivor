#!/usr/bin/env python3
"""Turn ElevenLabs Music takes into seamless game loops.

  python3 tools/music-loop.py analyze take1.mp3 take2.mp3 ...   # tempo, loudness and the best loop of each take
  python3 tools/music-loop.py make foundry take.mp3              # writes music/foundry.mp3 and its entry in src/music.js

A track plays its intro once, then loops [A, B). A and B sit on bar lines, B - A is a whole number of
4-bar phrases, and the bar before B is crossfaded into the bar before A, so the jump from B back to A
lands exactly where the music would have carried on. Needs ffmpeg, numpy and librosa.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np

SR = 48000
HOP = 512
TARGET_LUFS = -16.0   # file level; the game sets the playback level from the measured value
ROOT = Path(__file__).resolve().parent.parent


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def loudness(x):
    """Integrated loudness (LUFS) and true peak (dBTP) via ffmpeg's ebur128 filter."""
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-',
                        '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       input=np.ascontiguousarray(x, np.float32).tobytes(), capture_output=True)
    err = p.stderr.decode()
    i = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', err)[-1])
    pk = float(re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', err)[-1])
    return i, pk


def beat_grid(mono):
    """Constant-tempo beat grid (period, phase, jitter) fitted through librosa's tracked beats."""
    oenv = librosa.onset.onset_strength(y=mono, sr=SR, hop_length=HOP)
    _, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=HOP, units='time')
    d = np.diff(beats)
    period = float(np.median(d))
    # count beats interval by interval: the frame-quantised median period is slightly off, so rounding the
    # distance from the first beat would slip by a whole beat over a long track
    idx = np.concatenate([[0], np.cumsum(np.maximum(1, np.round(d / period)))])
    M = np.vstack([idx, np.ones_like(idx)]).T
    keep = np.ones(len(beats), bool)
    for _ in range(3):
        (p, t0), *_ = np.linalg.lstsq(M[keep], beats[keep], rcond=None)
        res = beats - (t0 + p * idx)
        keep = np.abs(res) < max(0.025, 2.5 * np.std(res[keep]))
    jitter = float(np.std(res[keep]))
    t0 = t0 % p
    return float(p), float(t0), jitter


def features(x, p, t0):
    """Bar lines plus per-bar loudness, harmony (chroma) and timbre (MFCC)."""
    mono = x.mean(1)
    S = np.abs(librosa.stft(mono, n_fft=4096, hop_length=HOP))
    freqs = librosa.fft_frequencies(sr=SR, n_fft=4096)
    low = S[freqs < 150].sum(0)
    flux = np.maximum(0, np.diff(low, prepend=low[:1]))
    chroma = librosa.feature.chroma_stft(S=S ** 2, sr=SR, n_fft=4096)
    mfcc = librosa.feature.mfcc(S=librosa.power_to_db(librosa.feature.melspectrogram(S=S ** 2, sr=SR, n_fft=4096)), n_mfcc=13)
    dur = len(mono) / SR
    beats = t0 + p * np.arange(int((dur - t0) / p) + 1)
    bf = librosa.time_to_frames(beats, sr=SR, hop_length=HOP)
    bf = bf[bf < S.shape[1] - 1]
    beats = beats[:len(bf)]
    # downbeat: the beat phase with the strongest kicks and the biggest chord changes
    span = max(1, int(p * SR / HOP))
    ch_change = np.array([1 - cos(chroma[:, max(0, f - span):f].mean(1), chroma[:, f:f + span].mean(1)) for f in bf])
    kick = np.array([flux[f:f + 3].max() for f in bf])
    z = lambda v: (v - v.mean()) / (v.std() + 1e-9)
    score = [z(np.array([kick[ph::4].mean() for ph in range(4)]))[ph] + z(np.array([ch_change[ph::4].mean() for ph in range(4)]))[ph] for ph in range(4)]
    ph = int(np.argmax(score))
    bars = beats[ph::4]
    fr = librosa.time_to_frames(bars, sr=SR, hop_length=HOP)
    rms, ch, mf = [], [], []
    for s, e in zip(fr[:-1], fr[1:]):
        seg = mono[s * HOP:e * HOP]
        rms.append(20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9))
        ch.append(chroma[:, s:e].mean(1))
        mf.append(mfcc[:, s:e].mean(1))
    rms, ch, mf = np.array(rms), np.array(ch), np.array(mf)
    mf = (mf - mf.mean(0)) / (mf.std(0) + 1e-9)
    ch = ch / (np.linalg.norm(ch, axis=1, keepdims=True) + 1e-9)
    return bars[:len(rms) + 1], rms, np.hstack([ch * 2, mf / np.sqrt(13)])


def cos(a, b):
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))


def best_loop(bars, rms, feat, min_sec=60):
    """Pick bar indices (a, b): b - a a multiple of 4 bars, matching context before and after both points."""
    n = len(rms)
    ref = float(np.median(rms[n // 4: 3 * n // 4]))
    bar_s = float(np.median(np.diff(bars)))
    good = rms >= ref - 7
    min_bars = int(np.ceil(min_sec / bar_s / 4) * 4)
    best = None
    for a in range(2, int(n * 0.45)):
        if rms[a] < ref - 4 or not good[a - 2:a].all():
            continue
        for b in range(a + min_bars, n - 1, 4):
            if not good[b - 2:b].all():
                continue
            pre = (cos(feat[a - 1], feat[b - 1]) + cos(feat[a - 2], feat[b - 2])) / 2
            post = np.mean([cos(feat[a + k], feat[b + k]) for k in (0, 1) if b + k < n])
            lvl = abs(rms[a - 1] - rms[b - 1]) / 6 + abs(rms[a] - rms[min(b, n - 1)]) / 6
            s = 0.5 * pre + 0.35 * post + 0.15 * (b - a) / n - 0.05 * lvl
            if best is None or s > best[0]:
                best = (s, a, b, pre, post)
    return best, ref, bar_s


def align(mono, A, B, F, max_lag):
    """Shift B by up to max_lag samples so the bar before B lines up with the bar before A."""
    from scipy.signal import butter, sosfiltfilt
    sos = butter(4, 3000, 'low', fs=SR, output='sos')
    a = sosfiltfilt(sos, mono[A - F:A])
    best = (-2, 0)
    seg = sosfiltfilt(sos, mono[B - F - max_lag:B + max_lag])
    for lag in range(-max_lag, max_lag + 1, 4):
        b = seg[max_lag + lag:max_lag + lag + F]
        c = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))
        if c > best[0]:
            best = (c, lag)
    return best[1], best[0]


def plan(path):
    x = load(path)
    mono = x.mean(1)
    p, t0, jit = beat_grid(mono)
    bars, rms, feat = features(x, p, t0)
    pick, ref, bar_s = best_loop(bars, rms, feat)
    if pick is None:
        raise SystemExit(f'{path}: no usable loop found')
    s, a, b, pre, post = pick
    A, B = int(round(bars[a] * SR)), int(round(bars[b] * SR))
    F = int(round(bar_s * SR))
    # the grid is good to a few ms; only fine-tune the seam by up to 5 ms so the beats never flam
    lag, corr = align(mono, A, B, F, int(0.005 * SR))
    B += lag
    return dict(x=x, bpm=60 / p, jitter_ms=jit * 1000, bars=len(rms), bar_s=bar_s, a=a, b=b, A=A, B=B, F=F,
                score=s, pre=pre, post=post, corr=corr, lag_ms=lag / SR * 1000, rms=rms, ref=ref)


def render(P):
    """Intro + loop with the seam crossfade baked into the last bar, trimmed at B."""
    x, A, B, F = P['x'], P['A'], P['B'], P['F']
    y = x[:B].copy()
    t = np.linspace(0, 1, F, endpoint=False)[:, None]
    if P['corr'] > 0.6:
        g_out, g_in = 1 - t, t                                   # correlated bars: equal gain
    else:
        g_out, g_in = np.cos(t * np.pi / 2), np.sin(t * np.pi / 2)   # uncorrelated: equal power
    y[B - F:B] = x[B - F:B] * g_out + x[A - F:A] * g_in
    # drop leading silence (keeping the bar grid) and soften the first samples
    lead = np.argmax(np.abs(y).max(1) > 10 ** (-50 / 20))
    lead = max(0, lead - int(0.01 * SR))
    y = y[lead:]
    fade = min(len(y), int(0.005 * SR))
    y[:fade] *= np.linspace(0, 1, fade)[:, None]
    return y, A - lead, B - lead


def analyze(paths):
    for path in paths:
        P = plan(path)
        L, pk = loudness(P['x'])
        prof = ' '.join(f'{v:.0f}' for v in P['rms'][::2])
        print(f"{Path(path).name}: {len(P['x']) / SR:.1f}s  {P['bpm']:.1f} bpm (grid jitter {P['jitter_ms']:.1f} ms)  {P['bars']} bars  "
              f"{L:.1f} LUFS, peak {pk:.1f} dBTP")
        print(f"   loop bars {P['a']}-{P['b']} = {P['A'] / SR:.2f}s-{P['B'] / SR:.2f}s ({(P['B'] - P['A']) / SR:.1f}s)  score {P['score']:.3f} "
              f"(before {P['pre']:.2f}, after {P['post']:.2f})  seam corr {P['corr']:.2f}, nudge {P['lag_ms']:+.1f} ms")
        print(f'   bar loudness (dB, every 2nd bar): {prof}')


def make(name, path):
    P = plan(path)
    y, A, B = render(P)
    L, _ = loudness(y[A:B])
    g = 10 ** ((TARGET_LUFS - L) / 20)
    _, tp = loudness(y[A:B] * g)
    if tp > -1.0:
        g *= 10 ** ((-1.0 - tp) / 20)
    y = y * g
    L2, tp2 = loudness(y[A:B])
    out = ROOT / 'music' / f'{name}.mp3'
    out.parent.mkdir(exist_ok=True)
    tmp = out.with_suffix('.tmp.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-',
                    '-c:a', 'libmp3lame', '-q:a', '2', str(tmp)], input=np.ascontiguousarray(y, np.float32).tobytes(), check=True)
    tmp.replace(out)
    # the loop points and level the game reads
    js = ROOT / 'src' / 'music.js'
    data = {}
    if js.exists():
        m = re.search(r'MUSIC = (\{.*\});', js.read_text(), re.S)
        if m:
            data = json.loads(m.group(1))
    data[name] = {'src': f'music/{name}.mp3', 'loop': [round(A / SR, 7), round(B / SR, 7)], 'lufs': round(L2, 1), 'bpm': round(P['bpm'], 2)}
    js.write_text('// Written by tools/music-loop.py: each track plays its intro, then loops between loop[0] and loop[1] (seconds).\n'
                  '// lufs is the loop\'s measured loudness, so the game can play both looks at the same level.\n'
                  f'export const MUSIC = {json.dumps(data, indent=2)};\n')
    print(f'{out.relative_to(ROOT)}: {len(y) / SR:.1f}s, loop {A / SR:.3f}-{B / SR:.3f}s ({(B - A) / SR:.1f}s), '
          f'{L2:.1f} LUFS, peak {tp2:.1f} dBTP, {out.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    if len(sys.argv) >= 3 and sys.argv[1] == 'analyze':
        analyze(sys.argv[2:])
    elif len(sys.argv) == 4 and sys.argv[1] == 'make':
        make(sys.argv[2], sys.argv[3])
    else:
        print(__doc__)

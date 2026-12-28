#!/usr/bin/env python3
"""5.190 폭풍족의 번개 소리: 녹음 없이 계산으로 만든다. 짧게 갈라지는 소리(고르지 않은 불꽃 튐) 위에 낮은 울림을 겹친다.
쓰는 법: python3 -I scripts/audio/build_zap.py   (ffmpeg·numpy 필요)"""
import os, subprocess
import numpy as np
SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'audio', 'sfx')

def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR); X = np.fft.rfft(x)
    X *= (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4))
    return np.fft.irfft(X, len(x))

def zap(seed, sec=0.55):
    r = np.random.default_rng(seed); n = int(SR * sec); t = np.arange(n) / SR; y = np.zeros(n)
    # 첫 갈라짐: 아주 빠르게 솟는 넓은 잡음
    y += band(r.normal(size=n), 700, 7000) * np.exp(-t / 0.022) * 1.0
    # 뒤따르는 불꽃 튐: 간격이 고르지 않고 점점 뜸해진다
    at = 0.012
    while at < sec * 0.62:
        i = int(at * SR); m = min(n - i, int(SR * r.uniform(0.004, 0.02))); g = np.exp(-at / 0.13) * r.uniform(0.35, 1)
        y[i:i + m] += band(r.normal(size=n), 500, 5200)[:m] * np.exp(-np.arange(m) / (m * 0.35)) * g
        at += r.uniform(0.006, 0.03) * (1 + at * 5)
    # 낮은 울림
    y += band(r.normal(size=n), 60, 260) * np.exp(-t / 0.12) * 2.4 * (1 - np.exp(-t / 0.004))
    y *= np.minimum(1, (sec - t) / 0.06)
    y = np.tanh(y / np.max(np.abs(y)) * 1.6)
    return y / np.max(np.abs(y)) * 0.89

for i in range(3):
    pcm = (zap(5190 + i) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', os.path.join(OUT, f'zap_{i}.mp3')], input=pcm, check=True)

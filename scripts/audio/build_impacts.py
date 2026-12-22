#!/usr/bin/env python3
"""5.77 맞는 소리 새로 만들기: 공개 녹음(모두 CC0)에 계산으로 만든 소리(낮은 압력, 짧은 잡음, 전기 튐)를 겹쳐 public/audio/sfx 에 넣는다.
쓰는 법: python3 -I scripts/audio/build_impacts.py <받아 둔 원본 폴더>   (ffmpeg·numpy 필요. 원본 폴더 배치는 SRC 표)
5.57 의 소리는 대장간·주먹 녹음이라 총과 광선에 어울리지 않았다. 그 소리는 기사와 맨손 병력에게만 남긴다."""
import os, subprocess, sys
import numpy as np
SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'audio', 'sfx')
O = 'https://opengameart.org/content/'
SRC = {  # 짧은 이름: (폴더/파일 틀, 제목, 만든 이, 주소)
    'nin': ('starninjas_impact/x/impact.%s.ogg', '10 Impact/Shield Blocks', 'StarNinjas', O + '10-impactshield-blocks'),
    'qub': ('qubodup_impact/x/qubodupImpact/qubodupImpact%s.flac', 'Impact', 'qubodup', O + 'impact'),
    'kit': ('hf_sfx_kit/%s.wav', 'SFX Kit', 'wyzowl', 'https://huggingface.co/datasets/wyzowl/sfx-kit'),
    'ele': ('eleg/%s.wav', 'Electricity game sound pack', 'Faxcorp', O + 'electricity-game-sound-pack'),
    'stp': ('stomp/%s.flac', 'Mech stomp / step sound', 'HC', O + 'mech-stomp-step-sound'),
    'sab': ('sabre/%s.mp3', 'Light sabre sounds', 'aquinn', O + 'light-sabre-sounds'),
    'buz': ('buzz/%s.ogg', 'Electric Buzz', 'themightyglider', O + 'electric-buzz'),
    'brk': ('breaker/%s.wav', 'SFX Circuit Breaker', 'CleytonKauffman', O + 'sfx-circuit-breaker'),
    'min': ('mint/%s', 'SFXMint CC0 Sound Effects · Horror & Sci-Fi Game SFX Pack', 'flreey', 'https://huggingface.co/datasets/flreey/sfxmint-cc0-sound-effects'),
}
root = sys.argv[1]
rng = np.random.default_rng(577)   # 다시 만들어도 같은 소리가 나오게


def rec(src, name, rate=1.0, sec=.6, skip=None):
    """녹음 한 토막. 첫소리 바로 앞에서 자르고 꼭대기를 1로 맞춘다. skip: 앞에서 건너뛸 초 (이어지는 소리의 가운데를 쓸 때)"""
    f = os.path.join(root, SRC[src][0] % name)
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, np.float32).astype(float)
    if skip is None:
        h = 128; e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1))
        x = x[max(0, int(np.argmax(e > e.max() * .3)) * h - 100):]
    else:
        x = x[int(skip * SR):]
    x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)[:int(sec * SR)]
    n = min(60, len(x)); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x / (np.abs(x).max() + 1e-9)


T = lambda sec: np.arange(int(sec * SR)) / SR


def band(x, lo, hi):
    """lo~hi 사이만 남긴다 (가장자리는 완만하게)"""
    F = np.fft.rfft(x, len(x) * 2); f = np.fft.rfftfreq(len(x) * 2, 1 / SR) + 1e-6
    return np.fft.irfft(F / np.sqrt(1 + (lo / f) ** 6) / np.sqrt(1 + (f / hi) ** 6))[:len(x)]


def noise(lo, hi, decay, sec=None, attack=.001):
    t = T(sec or min(decay * 5, .8)); x = band(rng.standard_normal(len(t)), lo, hi) * np.exp(-t / decay) * np.minimum(1, t / attack)
    return x / np.abs(x).max()


def thump(f0, f1, decay, drop=.03):
    """낮은 압력: 높이가 f0 에서 f1 로 빠르게 떨어지는 쿵"""
    t = T(min(decay * 5, .9)); f = f1 + (f0 - f1) * np.exp(-t / drop)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    # 태블릿 스피커는 200Hz 아래를 거의 못 낸다. 파형을 눌러 배음을 만들면 작은 스피커에서도 '낮은 쿵'으로 들린다
    return (.45 * x + .55 * np.tanh(4 * x + .8)) * np.exp(-t / decay) * np.minimum(1, t / .0015)


def ring(freqs, decay):
    """단단한 몸의 울림. 높은 소리일수록 빨리 죽고, 음정으로 들리지 않게 어긋난 높이를 섞는다"""
    t = T(min(decay * 5, .9)); x = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * np.exp(-t / (decay * (freqs[0] / f) ** .6)) / (1 + i * .35) for i, f in enumerate(freqs))
    return x / np.abs(x).max() * np.minimum(1, t / .001)


def crackle(rate, lo, hi, decay, sec):
    """전기가 튀는 소리: 드문드문한 짧은 튐이 잦아든다"""
    n = int(sec * SR); p = np.exp(-np.arange(n) / SR / decay); hit = (rng.random(n) < rate / SR * p) * rng.uniform(.3, 1, n) * rng.choice([-1, 1], n)
    k = np.exp(-np.arange(200) / 28) * rng.standard_normal(200); x = band(np.convolve(hit, k)[:n], lo, hi)
    return x / (np.abs(x).max() + 1e-9)


def mix(*parts):
    """(소리, 크기, 늦추기 초) 를 겹친다"""
    n = max(len(p[0]) + int((p[2] if len(p) > 2 else 0) * SR) for p in parts); y = np.zeros(n)
    for p in parts:
        a = int((p[2] if len(p) > 2 else 0) * SR); y[a:a + len(p[0])] += p[0] * p[1]
    return y


def finish(x, sec):
    x = x[:int(sec * SR)].copy(); x = band(x, 32, 15000); m = int(len(x) * .5); x[-m:] *= np.linspace(1, 0, m) ** 1.4
    # 크기는 스피커로 실제 들리는 높이(200Hz 위)만으로 맞춘다. 낮은 음까지 치면 묵직한 소리일수록 작게 들린다
    k = SR // 20; c = np.concatenate([[0], np.cumsum(band(x, 200, 9000) ** 2)])
    x *= .2 / np.sqrt(max((c[k:] - c[:-k]).max() / k, 1e-12))
    return np.tanh(x / .95) * .95


J = lambda a, s=.08: a * rng.uniform(1 - s, 1 + s)
S = {}
# ── 때리는 느낌 (무기 층) ──
# 총알: 짧고 마른 '퍽'. 딱 소리 + 낮은 중간 몸통
S['feelBullet'] = .16, [mix((noise(1800, 6500, .005), .55), (noise(320, 1900, .02), 1), (thump(J(260), 120, .025, .012), .3), (rec('nin', n, r, .12), .7)) for n, r in ((2, .8), (3, .85), (5, .75), (7, .8))]
# 포탄·미사일: 가슴을 누르는 압력 + 늦게 흩어지는 파편
S['feelShell'] = .75, [mix((thump(J(170), J(52), .12, .035), .6), (noise(180, 1500, .08), 1), (noise(1200, 6000, .014), .5), (rec('kit', 'booms-and-bass/boom-hit-strong', r, .7), .3),
                          (rec('kit', 'impacts/impact-heavy-hard', r, .3), .3), (crackle(130, 500, 5000, .14, .5), .45, .05)) for r in (1, 1.12, .9)]
# 광선: 전기가 터지고 지글지글 타들어 간다
S['feelBeam'] = .34, [mix((noise(900, 3800, .018), .6), (rec('ele', 'crackleelectricityloop', .42, .32, s), .45), (rec('buz', 'buzz', .7, .3, .25 + s), .3), (crackle(420, 700, 6000, .09, .32), .6, .008),
                          (thump(J(340), 130, .04, .02), .4), (rec('min', 'owner-continuous-20260922-energy-pulse.mp3', 1.9, .25), .2)) for s in (.02, .09, .17)]
# 기계 주먹·강습: 유압으로 내리찍는 쿵 + 걸쇠 + 김 빠지는 소리
S['feelSlam'] = .55, [mix((rec('stp', 'stomp', r, .5), .6), (rec('min', 'impact-slam-35.mp3', r, .4), .35), (thump(J(150), 60, .08, .025), .45), (noise(300, 2200, .03), .85),
                          (rec('brk', b, .7, .12), .3, .012), (noise(1800, 5200, .07, .3, .04), .13, .1)) for r, b in ((1.25, 'switch on'), (1.1, 'switch off'), (1.4, 'switch on'))]
# 진동 칼날: 웅 하고 떨리는 날이 스치며 지진다
def vibro(f, s):
    t = T(.3); buzz = band(np.sign(np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * np.exp(-t / .05))) / SR)) * (1 + .5 * np.sin(2 * np.pi * 31 * t)), 90, 2600) * np.exp(-t / .07)
    return mix((buzz / np.abs(buzz).max(), .5), (rec('sab', 'light_sabre2', 1.2, .28, s), .35), (noise(1500, 6500, .03, None, .006), .5), (noise(300, 1300, .02), .5), (crackle(260, 1200, 7000, .06, .25), .35, .015), (thump(190, 80, .03, .015), .5))
S['feelVibro'] = .32, [vibro(118, 1.1), vibro(131, 1.3), vibro(109, 1.5)]
# 발톱·이빨: 거칠게 찢는 소리 (질척하지 않게)
S['feelClaw'] = .24, [mix((rec('qub', n, r, .22), .7), (noise(500, 2600, .03, None, .01), .6), (noise(900, 3600, .018), .45, .035), (thump(190, 90, .03, .015), .25)) for n, r in (('Meat02', .8), ('Meat02', .68), ('Wood', 1.1))]
# 던진 것·화살·뱉은 것: 가볍게 박히는 소리
S['feelDart'] = .16, [mix((rec('qub', 'Wood', r, .14), .6), (thump(J(300), 170, .02, .01), .35), (noise(500, 2400, .012), .5)) for r in (1.35, 1.2, 1.5)]
# ── 장갑판: 대장간 쇳소리 대신 두꺼운 판이 먹먹하게 받는 소리 ──
P = [310, 487, 733, 1130, 1690, 2510]
S['hitPlate'] = .26, [mix((ring([J(f, .06) * k for f in P], .04), .55), (rec('qub', 'Metal', r, .2), .4), (noise(400, 2600, .016), .7), (thump(190 * k, 100, .03, .012), .25), (rec('nin', n, .8, .15), .4)) for k, r, n in ((1, .6, 1), (.85, .52, 4), (1.15, .66, 6), (.93, .56, 8))]
S['hitPlateBig'] = .6, [mix((ring([J(f, .05) * k for f in P], .1), .55), (rec('qub', 'Metal', r, .4), .45), (rec('kit', 'impacts/impact-heavy-firm', .8, .3), .25), (noise(260, 2000, .05), .85), (thump(140, 60, .09, .03), .4),
                            (crackle(90, 900, 5200, .12, .4), .25, .04)) for k, r in ((.62, .42), (.54, .38), (.7, .47))]
# 튕겨 나가는 탄: 가끔만 섞는다
def rico(f0, f1, d):
    t = T(.34); f = f1 + (f0 - f1) * np.exp(-t / d)
    return mix((np.sin(2 * np.pi * np.cumsum(f * (1 + .012 * np.sin(2 * np.pi * 42 * t))) / SR) * np.exp(-t / .08), .5), (noise(1500, 5000, .03, .2), .35), (noise(300, 1400, .015), .6))
S['ricochet'] = .3, [rico(3100, 1350, .12), rico(2500, 1150, .1), rico(3500, 1700, .14)]
# ── 세력 색: 맞는 소리 위에 얇게 얹는다 ──
S['toneLight'] = .3, [mix((noise(1500, 5200, .07, None, .012), .5), (crackle(300, 900, 5000, .1, .3), .5), (ring([520 * k, 783 * k, 1311 * k], .06), .4)) for k in (1, 1.13)]            # 태양족: 달군 빛
S['toneGlass'] = .34, [ring([J(f, .03) * k for f in (690, 1163, 1871, 2790, 3950)], .07) for k in (1, .84)]                                                                          # 위상: 유리 울림
S['toneBio'] = .24, [mix((band(noise(180, 900, .05, None, .008) * (1 + .7 * np.sin(2 * np.pi * r * T(.25))), 120, 1200), 1), (thump(140, 70, .05, .03), .5)) for r in (46, 58)]              # 군체·심층: 근육이 울리는 낮은 떨림
S['toneScrap'] = .3, [mix(*[(ring([J(640, .3), J(1370, .3), J(2230, .3)], .014), a, d) for a, d in ((.6, 0), (.8, .045), (.5, .085), (.6, .12), (.3, .17))]) for _ in range(2)]               # 고철: 헐거운 부품이 덜그럭
S['toneFrost'] = .28, [mix((crackle(520, 1600, 8000, .05, .26), .7), (noise(2400, 7500, .012), .5), (ring([J(1480), J(2210), J(3170)], .03), .35)) for _ in range(2)]                          # 서리: 얼음 갈라짐
S['toneVoid'] = .42, [mix((noise(250, 1100, .12, None, .05), .7), (ring([J(196), J(277), J(415)], .12), .5)) for _ in range(2)]                                                           # 잔향·망령: 텅 빈 울림
S['toneHalo'] = .4, [ring([J(440, .02) * k, 880 * k, 1108 * k, 1661 * k], .12) for k in (1, .89)]                                                                                        # 천인: 맑은 종결

# ── 5.77 주먹과 쇠칼 (옛 대련 녹음 대신) ──
# 주먹: 살을 때리는 짧은 '짝' + 뼈까지 들어가는 중간 몸통 + 가슴을 치는 압력. 울림 없이 뚝 끊어야 요즘 소리로 들린다
S['feelFist'] = .24, [mix((noise(1400, 5200, .006), .7), (noise(260, 1500, .026), 1), (thump(J(230), 90, .04, .014), .32), (rec('qub', 'Meat02', r, .14), .5), (rec('nin', n, .62, .14), .45), (noise(500, 2200, .012), .4, .022))
                           for n, r in ((2, 1.0), (3, .9), (5, 1.1), (7, .95))]
# 센 주먹: 맞은 뒤 한 박자 늦게 땅과 옷이 흔들린다
S['feelFistBig'] = .5, [mix((noise(1200, 5000, .009), .7), (noise(200, 1300, .045), 1), (thump(J(180), 60, .09, .022), .4), (rec('kit', 'impacts/impact-heavy-hard', r, .3), .22), (rec('qub', 'Meat02', .7 * r, .2), .5),
                              (noise(300, 1600, .07, .35, .03), .25, .05), (crackle(80, 500, 3600, .1, .35), .2, .06)) for r in (1.05, .95, 1.15)]
# 쇠칼: 챙 하는 대장간 소리를 빼고, 날이 바람을 가르며 갑옷을 파고드는 소리
S['feelEdge'] = .3, [mix((band(noise(1100, 6200, .035, None, .012) * np.linspace(1, .4, int(.175 * SR)), 900, 6500), .8), (noise(350, 1900, .024), .9, .012), (thump(190, 85, .04, .015), .4, .012), (ring([1730 * k, 2590 * k, 3870 * k], .028), .16, .012), (rec('nin', n, .8, .16), .35, .012))
                          for n, k in ((2, 1), (3, .9), (7, 1.08))]
# 메치기: 사람만 한 몸이 땅에 처박힌다. 불붙은 폭발이 아니라 흙과 돌
S['slam'] = 1.0, [mix((rec('kit', 'impacts/impact-deep-hard', 1.1, .8), .4), (thump(J(130), 46, .18, .04), .42), (noise(200, 1600, .09), 1), (noise(900, 4200, .016), .5), (crackle(150, 350, 3800, .22, .9), .5, .04), (noise(250, 1500, .22, .9, .08), .22, .06)) for _ in range(2)]
# 도약·돌진: 큰 몸이 바람을 밀어낸다
S['leap'] = .5, [mix((rec('kit', 'whooshes/whoosh-medium-hard', r, .5), .8), (noise(220, 1400, .1, .45, .06), .5), (thump(130, 60, .06, .03), .3)) for r in (.8, .72)]

# ── 5.77 알림: 옛 게임기처럼 '삐' 음을 차례로 울리던 것을, 한꺼번에 피어오르는 화음과 묵직한 타격으로 ──
def pad(freqs, sec, attack, decay, dark=1800, bend=0.):
    """여러 악기가 함께 부는 듯한 화음: 살짝 어긋난 겹 음을 겹치고 높은 소리는 천천히 열렸다 닫힌다"""
    t = T(sec); y = np.zeros(len(t))
    for i, f in enumerate(freqs):
        for d in (-7, -2.5, 3, 8):
            ph = 2 * np.pi * np.cumsum(f * 2 ** (d / 1200) * (1 + bend * t / sec) * (1 + .0016 * np.sin(2 * np.pi * rng.uniform(3, 5.5) * t + rng.uniform(0, 6)))) / SR + rng.uniform(0, 6)
            y += sum(np.sin(h * ph) / h ** 1.3 * np.exp(-t / decay * (h - 1) * .35) for h in range(1, 7)) / (1 + i * .25)
    y = band(y, 60, dark) * (1 - np.exp(-t / attack)) * np.exp(-np.maximum(0, t - attack * 2) / decay)
    return y / np.abs(y).max()


def braam(f, sec, decay):
    """낮은 금관이 한꺼번에 부는 '부웅'"""
    t = T(sec); y = pad([f, f * 1.5, f * 2, f * 3], sec, .03, decay, 1500); return np.tanh(2.2 * y) * (1 - np.exp(-t / .02))


glass = lambda f, d: ring([f, f * 2.76, f * 1.5, f * 5.4], d)
S['ready'] = .5, [mix((glass(f, .09), .5), (pad([f / 2, f * .75], .45, .015, .1), .45), (noise(1800, 5200, .012), .22)) for f in (784, 698)]
S['upgrade'] = 1.3, [mix((rec('kit', 'mechanical/mechanical-latch-heavy', 1, .4), .4), (pad([196, 294, 392, 587], 1.3, .06, .4), .8), (noise(900, 4800, .22, .8, .16), .16), (thump(120, 55, .12), .4), (glass(1175, .16), .12, .07))]
S['captureWin'] = 1.7, [mix((rec('kit', 'cinematic-hits/cinematic-drum-big', 1.1, 1.2), .45), (pad([147, 220, 294, 370, 440], 1.7, .09, .55, 2400), .9), (noise(500, 3800, .25, .8, .2), .14))]
S['captureLose'] = 1.7, [mix((rec('kit', 'cinematic-hits/cinematic-slam-big', .9, 1.2), .45), (pad([110, 165, 233, 277], 1.7, .05, .5, 1300, -.06), .9))]
def klaxon(f):
    t = T(.24); e = np.minimum(1, t / .012) * np.minimum(1, (.24 - t) / .05); return np.tanh(2.5 * pad([f, f * 1.5, f * 2.02], .24, .004, 2, 2200)) * e
S['warn'] = .9, [mix((klaxon(233), .8), (klaxon(233), .7, .34), (thump(110, 60, .08), .5), (thump(110, 60, .08), .4, .34), (noise(700, 2600, .03), .2), (noise(700, 2600, .03), .2, .34))]
S['wave'] = 2.0, [mix((braam(73.4, 2, .65), .9), (rec('kit', 'cinematic-hits/cinematic-drum-massive', 1, 1.6), .45), (noise(200, 1400, .3, 1.2, .05), .2))]
S['ult'] = 2.2, [mix((rec('kit', 'reverse-whooshes/reverse-whoosh-short-strong', .85, .55), .6), (rec('kit', 'cinematic-hits/cinematic-slam-massive', 1, 1.6), .55, .5), (thump(110, 34, .35, .06), .8, .52), (braam(65.4, 1.6, .5), .5, .52), (noise(250, 2600, .2, .9, .01), .4, .52))]
S['skill'] = .95, [mix((noise(500, 3600, .13, .5, .16), .45), (thump(130, 55, .14, .04), .7, .18), (pad([f, f * 1.5, f * 2], .75, .02, .22, 2200), .5, .18), (noise(300, 1800, .05), .5, .18)) for f in (196, 220)]
S['jingleWin'] = 4.2, [mix((rec('kit', 'cinematic-hits/cinematic-drum-massive', 1, 2.5), .5), (pad([147, 220, 294], 2.2, .15, .9), .6), (pad([98, 196, 294, 370, 494], 2.4, .2, 1), .7, .75), (pad([147, 220, 294, 370, 440, 587], 2.7, .2, 1.1, 3000), 1, 1.5),
                          (rec('kit', 'cinematic-hits/cinematic-drum-big', 1, 2), .5, 1.5), (noise(700, 5200, .5, 2, .5), .12, 1.1))]
S['jingleLose'] = 4.0, [mix((rec('kit', 'cinematic-hits/cinematic-thunder-big', .9, 3), .4), (pad([110, 165, 262], 2, .12, .8, 1400), .8), (pad([87, 131, 208, 262], 3, .25, 1.1, 1200, -.03), .9, .95), (rec('kit', 'cinematic-hits/cinematic-slam-big', .8, 1.6), .5, .95))]
# ── 5.77 메뉴 단추: 실제 단추·걸쇠 녹음 ──
K = lambda n, r=1., sec=.2: rec('kit', 'interface/click-' + n, r, sec)
S['uiTap'] = .14, [mix((K('tap-soft', 1.1), .8), (noise(900, 3200, .006), .5), (thump(420, 260, .016, .01), .15))]
S['uiSelect'] = .18, [mix((K('button-soft', 1.2), .8), (noise(700, 3000, .008), .4), (thump(420, 280, .02, .012), .2), (glass(880, .03), .1))]
S['uiOpen'] = .4, [mix((K('latch-soft', .9), .6), (rec('kit', 'whooshes/whoosh-fast-medium', .7, .35), .45), (pad([220, 330], .4, .04, .1), .25))]
S['uiBack'] = .3, [mix((K('latch-soft', .7), .7), (noise(400, 1800, .05, .25, .02), .35), (thump(200, 110, .03), .35))]
S['uiConfirm'] = 1.1, [mix((K('button-medium', .8), .5), (rec('kit', 'mechanical/mechanical-lock-heavy', 1, .5), .4), (thump(140, 48, .16, .03), .8), (pad([147, 220, 294], 1.1, .05, .3), .6), (noise(200, 1500, .06), .5))]
S['uiBuy'] = .7, [mix((K('toggle-on-soft', .9), .6), (rec('kit', 'mechanical/mechanical-latch-heavy', 1.2, .3), .3), (pad([294, 440, 587], .7, .03, .18, 2600), .5), (glass(1175, .1), .13, .04))]

total = n = 0
for kind, (sec, items) in S.items():
    for i, x in enumerate(items):
        f = os.path.join(OUT, f'{kind}_{i}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', '-map_metadata', '-1', f], input=finish(x, sec).astype(np.float32).tobytes(), check=True)
        total += os.path.getsize(f); n += 1
print(n, 'files', total // 1024, 'KB', {k: len(v[1]) for k, v in S.items()})

#!/usr/bin/env python3
"""5.57 맞는 소리 만들기: 공개 녹음(모두 CC0)을 골라 앞뒤를 자르고 크기를 맞춰 public/audio/sfx 에 넣는다.
쓰는 법: python3 -I scripts/audio/build_hits.py <받아 둔 원본 폴더>   (ffmpeg·numpy 필요)
원본은 아래 PACKS 의 주소에서 받아 묶음 이름의 폴더에 풀어 둔다. 게임에 넣은 파일과 원본의 짝은 PICK 표가 곧 기록이다."""
import glob, os, subprocess, sys
import numpy as np
SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'audio', 'sfx')
O = 'https://opengameart.org/content/'
PACKS = {  # 폴더: (제목, 만든 이, 주소)
    '100-CC0-wood-metal-SFX': ('100 CC0 metal and wood SFX', 'rubberduck', O + '100-cc0-metal-and-wood-sfx'),
    'sfx_breaking_and_falling': ('75 CC0 breaking / falling / hit sfx', 'rubberduck', O + '75-cc0-breaking-falling-hit-sfx'),
    '80-CC0-RPG-SFX_0': ('80 CC0 RPG SFX', 'rubberduck', O + '80-cc0-rpg-sfx'),
    '100-CC0-SFX_0': ('100 CC0 SFX', 'rubberduck', O + '100-cc0-sfx'),
    'sfx_100_v2': ('100 CC0 SFX #2', 'rubberduck', O + '100-cc0-sfx-2'),
    '60-sci-fi-sfx_0': ('60 CC0 Sci-Fi SFX', 'rubberduck', O + '60-cc0-sci-fi-sfx'),
    '80-CC0-creature-sfx-2': ('80 CC0 creture SFX #2', 'rubberduck', O + '80-cc0-creture-sfx-2'),
    'kit': ('SFX Kit (whoosh)', 'wyzowl', 'https://huggingface.co/datasets/wyzowl/sfx-kit'),
    'sword_-_starninjas_1': ('20 Sword Sound Effects (Attacks and Clashes)', 'StarNinjas', O + '20-sword-sound-effects-attacks-and-clashes'),
    '25-CC0-bang-sfx': ('25 CC0 bang / firework SFX', 'rubberduck', O + '25-cc0-bang-firework-sfx'),
    'punches': ('37 hits/punches', 'qubodup', O + '37-hitspunches'),
}
W, B, R, H, V, F, C, A, K, G, P = PACKS
# 게임 파일 묶음: (긴 쪽 초, [(묶음, 원본 파일, 빠르기)])
SOFT = {'swingLight', 'swingBlade', 'swingHeavy', 'toss', 'flame', 'shotBow', 'shotSpit', 'dieGhost', 'dieBeast'}
PICK = {
    'hitMetal': (0.30, [(W, 'metal_hit_01', 1), (W, 'metal_hit_05', .85), (W, 'hammer_04', .8), (B, 'bfh1_metal_hit_06', 1)]),
    'hitMetalBig': (0.65, [(V, 'sfx100v2_metal_hit_01', 1), (B, 'bfh1_metal_hit_04', 1), (W, 'metal_slam_01', 1)]),
    'hitFlesh': (0.28, [(B, 'bfh1_hit_08', 1), (V, 'sfx100v2_hit_01', 1), (V, 'sfx100v2_hit_02', 1), (H, 'hit_04', .9)]),
    'hitFleshBig': (0.50, [(P, 'hit16', 1), (P, 'hit23', 1), (P, 'hit14', 1)]),
    'hitCrystal': (0.30, [(B, 'bfh1_glass_hit_01', .8), (B, 'bfh1_glass_hit_02', .75), (R, 'item_gem_02', .8), (H, 'glass_02', 1)]),
    'hitCrystalBig': (0.65, [(B, 'bfh1_glass_breaking_01', .75), (B, 'bfh1_glass_breaking_03', .7)]),
    'hitStone': (0.30, [(B, 'bfh1_rock_hit_01', .7), (B, 'bfh1_rock_falling_08', .85), (V, 'sfx100v2_stones_01', .65), (R, 'stones_04', .7)]),
    'hitStoneBig': (0.70, [(B, 'bfh1_rock_breaking_01', .75), (B, 'bfh1_rock_falling_02', .9)]),
    'hitGhost': (0.45, [(C, 'breath_02', .7), (V, 'sfx100v2_air_03', .4), (F, 'sfx_15a', .8)]),
    'hitGhostBig': (0.80, [(F, 'sfx_08a', .7), (F, 'sfx_08b', .62)]),
    'layBlade': (0.28, [(R, 'blade_01', .8), (R, 'blade_02', .8), (R, 'blade_03', .85)]),
    'layBlunt': (0.40, [(P, 'hit21', .9), (P, 'hit25', .9), (P, 'hit32', .85)]),
    # 5.58 휘두르기: 바람 소리는 차오르는 것이 맛이라 앞을 자르지 않는다 (SOFT)
    'swingLight': (0.20, [(A, 'whoosh-fast-soft', 1.2), (A, 'whoosh-fast-medium', 1.25), (A, 'whoosh-fast-soft', 1.4)]),
    'swingBlade': (0.28, [(A, 'whoosh-fast-hard', 1.1), (K, 'sword.3', .7), (K, 'sword.4', .65)]),
    'swingHeavy': (0.36, [(A, 'whoosh-medium-hard', .85), (A, 'whoosh-medium-medium', .8), (A, 'whoosh-fast-hard', .55)]),
    'toss': (0.24, [(A, 'whoosh-fast-medium', .9), (A, 'whoosh-fast-soft', .85), (A, 'whoosh-fast-soft', 1)]),
    'flame': (0.60, [(R, 'spell_fire_05', 1), (R, 'spell_fire_07', .9), (R, 'spell_fire_01', .7)]),
    'drum': (0.45, [(V, 'sfx100v2_wood_hit_02', .7), (B, 'bfh1_wood_hit_02', .7)]),
    # 5.60 발사
    'shotSniper': (0.55, [(G, 'bang_05', 1.05), (G, 'bang_08', 1.1), (G, 'shot_02', .8)]),
    'shotCannon': (0.80, [(G, 'cannon_02', .9), (G, 'cannon_04', .8), (G, 'bang_03', .85)]),
    'shotBow': (0.20, [(A, 'whoosh-fast-hard', 1.3), (A, 'whoosh-fast-medium', 1.45)]),
    'shotShard': (0.25, [(R, 'item_gem_01', 1), (R, 'item_gem_01', 1.25), (R, 'item_gem_03', .7)]),
    'shotSpit': (0.22, [(A, 'whoosh-fast-hard', .7), (A, 'whoosh-fast-medium', .65), (A, 'whoosh-fast-hard', .8)]),
    # 5.60 쓰러짐. 짐승은 낮게 으르렁거리는 것만 골랐다 (질척하거나 새된 소리는 쓰지 않는다)
    'dieHuman': (0.45, [(P, 'hit33', .95), (P, 'hit37', .85), (P, 'hit34', .9)]),
    'dieBeast': (0.55, [(C, 'monster_12', .9), (C, 'monster_10', .7), (R, 'creature_hurt_01', .85)]),
    'dieWood': (0.55, [(W, 'wood_breaking_01', .7), (W, 'wood_breaking_01', .6)]),
    'dieCrystal': (0.75, [(B, 'bfh1_glass_breaking_02', .75), (B, 'bfh1_glass_breaking_05', .65), (H, 'glass_04', .85)]),
    'dieStone': (0.75, [(B, 'bfh1_rock_falling_03', .7), (B, 'bfh1_rock_breaking_03', .6), (R, 'stones_02', .65)]),
    'dieGhost': (0.80, [(A, 'appear-dissolve', .7), (A, 'appear-poof', .6), (C, 'breath_02', .5)]),
}


def load(root, pack, name, rate):
    f = next(f for f in sorted(glob.glob(f'{root}/{pack}/**/{name}.*', recursive=True)) if not os.path.basename(f).startswith('._'))
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, np.float32).astype(np.float64)
    return np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)


def shape(x, sec, soft=False):
    h = SR // 200
    e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1))
    # 첫소리 바로 앞에서 자른다: 맞는 순간과 소리가 어긋나지 않게
    hot = int(np.argmax(e > e.max() * (.12 if soft else .3)))
    if soft and sec < .5:   # 휘두르기: 가장 센 순간이 시작 0.09초 안에 오게 (무기가 닿는 순간에 맞춘다)
        hot = max(hot, int(e.argmax()) - 18)
    x = x[max(0, hot * h - SR // 250):][:int(sec * SR)].copy()
    n = SR // 500
    x[:n] *= np.linspace(0, 1, n)
    m = int(len(x) * .55)
    x[-m:] *= np.linspace(1, 0, m) ** 1.5
    # 크기 맞추기: 가장 센 50ms 의 평균 세기를 같게, 꼭대기는 0.95 를 넘지 않게 부드럽게 눌러 준다
    k = SR // 20
    c = np.concatenate([[0], np.cumsum(x ** 2)])
    x *= .24 / np.sqrt(max((c[k:] - c[:-k]).max() / k, 1e-12)) if len(x) > k else 1
    return np.tanh(x / .95) * .95


root = sys.argv[1]
total = 0
for kind, (sec, items) in PICK.items():
    for i, (pack, name, rate) in enumerate(items):
        x = shape(load(root, pack, name, rate), sec, kind in SOFT)
        f = os.path.join(OUT, f'{kind}_{i}.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '80k', '-map_metadata', '-1', f],
                       input=x.astype(np.float32).tobytes(), check=True)
        total += os.path.getsize(f)
print(sum(len(v[1]) for v in PICK.values()), 'files', total // 1024, 'KB')

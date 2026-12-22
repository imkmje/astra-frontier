"""아레나 영웅의 사람 얼굴 자료를 만든다.
바탕: MakeHuman hm08 기본 몸과 모양 조절 자료 (CC0 1.0, Data Collection AB · Joel Palmius · Jonas Hauquier).
PyPI 의 anny 묶음을 풀면 anny/data/mpfb2 에 들어 있다.
쓰기: python3 -I scripts/arena/face.py <mpfb2 폴더> <낼 곳.ts>
왼쪽 반만 담고(오른쪽은 뒤집어 붙인다) 머리와 목만 남긴다. 자리는 두 눈 가운데가 원점, 단위 m.
"""
import base64, gzip, json, sys
import numpy as np
root, out = sys.argv[1], sys.argv[2]
# 중년 여성: 젊은 쪽과 나이 든 쪽을 섞고, 광대·턱·눈가를 다듬는다
MIX = {'macrodetails/caucasian-female-old': .7, 'macrodetails/caucasian-female-young': .3, 'macrodetails/universal-female-old-averagemuscle-averageweight': .7, 'macrodetails/universal-female-young-averagemuscle-averageweight': .3,
       'cheek/l-cheek-bones-incr': .6, 'cheek/r-cheek-bones-incr': .6, 'cheek/l-cheek-volume-incr': .3, 'cheek/r-cheek-volume-incr': .3, 'chin/chin-width-decr': .45, 'chin/chin-height-decr': .25, 'head/head-oval': .5, 'forehead/forehead-scale-vert-decr': .3, 'eyebrows/eyebrows-trans-up': .1, 'mouth/mouth-laugh-lines-in': .5,
       'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .45, 'nose/nose-scale-horiz-decr': .3, 'nose/nose-width3-decr': .3, 'eyes/l-eye-bag-incr': .3, 'eyes/r-eye-bag-incr': .3, 'eyes/l-eye-height2-decr': .55, 'eyes/r-eye-height2-decr': .55, 'eyes/l-eye-corner2-down': .3, 'eyes/r-eye-corner2-down': .3}
V, F, g, G = [], [], None, {}
for l in open(f'{root}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        q = [int(x.split('/')[0]) - 1 for x in p[1:]]
        (F if g == 'body' else G.setdefault(g, [])).append(q)
V = np.array(V); N = len(V)
def target(n):
    d = np.zeros((N, 3))
    for l in gzip.open(f'{root}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if p and p[0][0] != '#': d[int(p[0])] = [float(x) for x in p[1:4]]
    return d
for n, w in MIX.items(): V = V + w * target(n)
lip = sum(np.linalg.norm(target(f'mouth/mouth-{k}-volume-incr'), axis=1) for k in ('upperlip', 'lowerlip')); lip = np.clip(lip / lip.max() * 1.6, 0, 1)
eye = V[sorted({i for f in G['helper-l-eye'] for i in f})]; c = (eye.max(0) + eye.min(0)) / 2; r = (eye.max(0) - eye.min(0)).max() / 2
o = np.array([0, c[1], c[2]]); V = (V - o) / 10; c = (c - o) / 10; r /= 10
F = [f for f in F if all(V[i][0] > -1e-5 and V[i][1] > -.2 and V[i][2] > -.24 and abs(V[i][0]) < .1 for i in f)]
# 입안과 눈구멍 안쪽은 버린다: 겉에서 이어진 가장 큰 덩어리만 남긴다
F = [[*f, f[2]] if len(f) == 3 else f for f in F]
use = sorted({i for f in F for i in f}); ix = {v: k for k, v in enumerate(use)}
P = V[use]; Q = np.array([[ix[i] for i in f] for f in F]); L = lip[use]
print(len(P), '점', len(Q), '면', '머리', P.min(0), P.max(0), '눈', c, r)
S = 1 / 100000
raw = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
open(out, 'w').write('/** scripts/arena/face.py 가 만든 얼굴 자료 (손으로 고치지 않는다). 바탕: MakeHuman 기본 몸 (CC0 1.0) */\n'
  f'export const GRIDA_FACE = {{ step: {S}, eye: {json.dumps([round(float(x), 5) for x in (*c, r)])}, pos: \'{raw(np.round(P / S), "<i2")}\', quad: \'{raw(Q, "<u2")}\', lip: \'{raw(np.round(L * 255), "u1")}\' }};\n')

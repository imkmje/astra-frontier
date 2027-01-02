"""아레나 영웅의 얼굴 거푸집 자료(src/arena/hero/faceMold.ts)를 만든다.
바탕은 face.py 와 같다: MakeHuman hm08 기본 몸과 모양 조절 자료 (CC0 1.0), PyPI anny 묶음의 anny/data/mpfb2.
쓰기: python3 -I scripts/arena/facemold.py <mpfb2 폴더> [--all]
점의 차례와 면은 faceData.ts 와 같다. 영웅 파일의 mold({ ... }) 에 적힌 조절만 담는다. 새 조절을 써 보려면 --all 로 모두 담았다가 끝나면 다시 돌려 줄인다.
"""
import base64, glob, gzip, json, os, re, sys
import numpy as np
from PIL import Image
root, whole = sys.argv[1], '--all' in sys.argv
here = os.path.dirname(os.path.abspath(__file__)); hero = os.path.join(here, '../../src/arena/hero')
old = np.frombuffer(base64.b64decode(re.search(r"pos: '([^']+)'", open(f'{hero}/faceData.ts').read())[1]), '<i2').reshape(-1, 3) * 1e-5
V, UV, F, FT, g, G = [], [], [], [], None, {}
for l in open(f'{root}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        q = [int(x.split('/')[0]) - 1 for x in p[1:]]
        if g == 'body': F.append(q); FT.append([int(x.split('/')[1]) - 1 for x in p[1:]])
        else: G.setdefault(g, []).append(q)
V = np.array(V); N = len(V)
def target(n):
    d = np.zeros((N, 3))
    for l in gzip.open(f'{root}/targets/{n}.target.gz', 'rt'):
        p = l.split()
        if p and p[0][0] != '#': d[int(p[0])] = [float(x) for x in p[1:4]]
    return d
# face.py 와 같은 점을 고른다
txt = open(f'{here}/face.py').read(); W = V.copy()
for n, w in eval(txt[txt.index('MIX = ') + 6:txt.index('\nV, F')]).items(): W = W + w * target(n)
eyeI = sorted({i for f in G['helper-l-eye'] for i in f})
def eyeof(W): e = W[eyeI]; return np.array([*(e.max(0) + e.min(0)) / 2, (e.max(0) - e.min(0)).max() / 2])
c = eyeof(W); X = (W - [0, c[1], c[2]]) / 10
keep = [k for k, f in enumerate(F) if all(X[i][0] > -1e-5 and X[i][1] > -.2 and X[i][2] > -.24 and abs(X[i][0]) < .1 for i in f)]
use = sorted({i for k in keep for i in F[k]}); assert len(use) == len(old) and abs(X[use] - old).max() < 2e-5
# 입술: 피부 그림 위의 입술 자리
im = np.asarray(Image.open(f'{root}/textures/mpfb_lips.jpg').convert('L')).astype(float) / 255; lip = {}
for k in keep:
    for i, t in zip(F[k], FT[k]): u, v = UV[t]; lip[i] = im[min(im.shape[0] - 1, int((1 - v) * im.shape[0])), min(im.shape[1] - 1, int(u * im.shape[1]))]
# 바탕은 젊은 여성. 나이·성별·체형은 바탕과의 차이로 담는다
M = lambda s: target('macrodetails/' + s); A = '-averagemuscle-averageweight'; T = {}
B = M('caucasian-female-young') + M('universal-female-young' + A); young = M('caucasian-male-young') + M('universal-male-young' + A)
T['old'] = M('caucasian-female-old') + M('universal-female-old' + A) - B; T['male'] = young - B; T['maleOld'] = M('caucasian-male-old') + M('universal-male-old' + A) - young
T['asian'] = M('asian-female-young') - M('caucasian-female-young'); T['african'] = M('african-female-young') - M('caucasian-female-young')
T['asianM'] = M('asian-male-young') - M('caucasian-male-young'); T['africanM'] = M('african-male-young') - M('caucasian-male-young')
T['thin'] = M('universal-female-young-averagemuscle-minweight') - M('universal-female-young' + A); T['lean'] = M('universal-male-young-averagemuscle-minweight') - M('universal-male-young' + A); T['burly'] = M('universal-male-young-maxmuscle-averageweight') - M('universal-male-young' + A)
for d in 'mouth nose eyes eyebrows chin cheek head forehead neck ears'.split():
    for f in sorted(os.listdir(f'{root}/targets/{d}')):
        n = f.replace('.target.gz', '')
        if n.startswith('r-') or 'target' in n or re.search(r'^(head|nose|mouth)-trans-(in|out)$', n): continue
        T[n.removeprefix('l-')] = target(f'{d}/{n}')
for f in sorted(os.listdir(f'{root}/targets/expression/units/caucasian')):  # 표정은 x- 를 붙인다
    n = f.replace('.target.gz', '')
    if '-right-' not in n: T['x-' + n.replace('-left', '')] = target('expression/units/caucasian/' + n)
used = {k for f in glob.glob(f'{hero}/*.ts') for m in re.findall(r'\bmold\(\{(.*?)\}', open(f).read()) for k in re.findall(r"'?([\w-]+)'?:", m)}
assert used <= set(T), used - set(T)
raw = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
base = V + B; e0 = eyeof(base); P = base[use] / 10; mid = np.abs(P[:, 0]) < 1e-5; out = []
for n, d in T.items():
    if not whole and n not in used: continue
    e = (eyeof(base + d) - e0) / 10; D = d[use] / 10 - [0, e[1], e[2]]; D[mid, 0] = 0; m = np.abs(D).max(1) > 1.2e-4
    if not m.any(): continue
    k = np.abs(D).max() / 127; out.append(f"  '{n}': [{k * 1e6:.3f}, {e[0] * 1e6:.0f}, {e[3] * 1e6:.0f}, '{raw(np.packbits(m, bitorder='little'), 'u1')}', '{raw(np.round(D[m] / k), 'i1')}'],")
S = 1e-5; body = '\n'.join(out); pos = raw(np.round((P - [0, e0[1] / 10, e0[2] / 10]) / S), '<i2'); eye = json.dumps([round(e0[0] / 10, 5), 0, 0, round(e0[3] / 10, 5)])
open(f'{hero}/faceMold.ts', 'w').write('/** scripts/arena/facemold.py 가 만든 얼굴 거푸집 자료 (손으로 고치지 않는다). 바탕: MakeHuman 기본 몸과 모양 조절 자료 (CC0 1.0). 점의 차례와 면은 faceData.ts 와 같다 */\n'
    f"export const MOLD = {{ step: {S}, eye: {eye}, pos: '{pos}', lip: '{raw(np.round(np.array([lip[i] for i in use]) * 255), 'u1')}' }};\n"
    '/** 조절 하나: [크기(백만분의 1m), 눈 자리, 눈 크기, 움직이는 점, 움직임] */\n'
    f'export const MORPH = {{\n{body}\n}} satisfies Record<string, [number, number, number, string, string]>;\n')
print(len(out), '가지', os.path.getsize(f'{hero}/faceMold.ts'), 'B')

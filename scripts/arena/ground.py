"""아레나 다섯 전장의 땅 사진을 가로세로 반(512)으로 줄인다.
쓰기: python3 scripts/arena/ground.py   (Pillow 와 numpy 가 있어야 한다)
public/assets3d/tex/<이름>_*.jpg (1024) → public/assets3d/tex/half/<이름>_*.jpg
아레나는 멀리서 내려다보아 큰 사진의 가장 또렷한 단계가 거의 쓰이지 않는다. 가까이 보기·높은 화질·배율 2 에서
같은 순간을 두 사진으로 그려 견주면 여덟 단계 넘게 다른 화소가 0.13% 이하다 (PSNR 49dB 이상). 시야를 더 당기게 되면 다시 견준다.
빛깔은 빛의 세기(선형)로 바꾸어 네 점을 평균한다. 그림 장치가 작은 단계를 만드는 방법과 같아 밝기가 달라지지 않는다.
"""
import re
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[2]
src, out = root / 'public/assets3d/tex', root / 'public/assets3d/tex/half'
out.mkdir(exist_ok=True)
text = (root / 'src/render3d/biomes.ts').read_text()
want = set()
for biome in ('dusk', 'grove', 'floe', 'skyway', 'plaza'):
    line = next(l for l in text.splitlines() if l.startswith(f'  {biome}: '))
    names = re.search(r"tex: \[([^\]]+)\]", line).group(1).replace("'", '').replace(' ', '').split(',')
    want |= {f'{n}_diff.jpg' for n in names} | {f'{n}_nor.jpg' for n in names[:2]}

def halve(a):
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4

big = small = 0
for f in sorted(want):
    a = np.asarray(Image.open(src / f).convert('RGB')).astype(np.float64) / 255
    if f.endswith('_diff.jpg'):
        a = halve(np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4))
        a = np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)
    else: a = halve(a)
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(out / f, 'JPEG', quality=90, subsampling=0, optimize=True, progressive=False)
    big += (src / f).stat().st_size; small += (out / f).stat().st_size
for f in out.glob('*.jpg'):
    if f.name not in want: f.unlink()
print(f'{len(want)}장. {big / 1000:.0f}KB → {small / 1000:.0f}KB')

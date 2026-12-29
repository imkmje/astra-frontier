"""scenes.cjs 가 찍은 전장 사진에서 자리를 잘라 public/arena/<전장>.webp 로 둔다.  python3 scripts/arena/scenes.py <폴더>"""
import os, sys
from PIL import Image, ImageEnhance
AT = {'horizon': (0, 527, 380), 'sylvan': (0, 800, 380), 'glacia': (0, 840, 330), 'stellar': (1, 470, 420), 'solis': (0, 590, 330)}  # 몇 번째 사진, 가운데 자리
os.makedirs('public/arena', exist_ok=True)
for name, (n, x, y) in AT.items():
    im = Image.open(f'{sys.argv[1]}/{name}-{n}.png').convert('RGB').crop((x - 150, y - 200, x + 150, y + 200)).resize((240, 320), Image.LANCZOS)
    ImageEnhance.Contrast(im).enhance(1.08).save(f'public/arena/{name}.webp', quality=80, method=6)

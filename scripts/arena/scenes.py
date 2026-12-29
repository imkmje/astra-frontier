"""scenes.cjs 가 찍은 전장 사진에서 자리를 잘라 public/arena/<전장>.webp 로 둔다.  python3 scripts/arena/scenes.py <폴더>
끝에 wide 를 붙이면 넓은 사진을 <전장>-wide.webp 로 둔다 (불러오기 화면. 한 장 120KB 안쪽)"""
import os, sys
from PIL import Image, ImageEnhance
AT = {'horizon': (0, 527, 380), 'sylvan': (0, 800, 380), 'glacia': (0, 840, 330), 'stellar': (1, 470, 420), 'solis': (0, 590, 330)}  # 몇 번째 사진, 가운데 자리
os.makedirs('public/arena', exist_ok=True)
if sys.argv[2:] == ['wide']:
    for name in AT:
        im = Image.open(f'{sys.argv[1]}/{name}-wide.png').convert('RGB').resize((1440, 1008), Image.LANCZOS)
        out, q = f'public/arena/{name}-wide.webp', 74
        while True:
            im.save(out, quality=q, method=6)
            if os.path.getsize(out) < 118 * 1024: break
            q -= 4
        print(name, q, os.path.getsize(out) // 1024)
    sys.exit()
for name, (n, x, y) in AT.items():
    im = Image.open(f'{sys.argv[1]}/{name}-{n}.png').convert('RGB').crop((x - 150, y - 200, x + 150, y + 200)).resize((240, 320), Image.LANCZOS)
    ImageEnhance.Contrast(im).enhance(1.08).save(f'public/arena/{name}.webp', quality=80, method=6)

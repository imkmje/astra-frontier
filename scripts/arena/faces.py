"""아레나 화면의 작은 칸(영웅 고르기 목록, 전적, 전투 중 얼굴)에 쓰는 작은 초상을 만든다.
쓰기: python3 scripts/arena/faces.py   (Pillow 가 있어야 한다)
public/portraits/<영웅>.webp (400x500) → public/portraits/small/<영웅>.webp (240x300)
원본의 지문을 scripts/arena/faces.json 에 적어 둔다. 초상을 바꾸고 다시 만들지 않으면 시험(tests/arenaLight.test.ts)이 떨어진다.
"""
import hashlib, json, re
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
src, out, log = root / 'public/portraits', root / 'public/portraits/small', root / 'scripts/arena/faces.json'
# 영웅 이름은 게임이 쓰는 목록(faces.ts 의 FACE_X)에서 읽는다
keys = re.findall(r'(\w+): [\d.]+', (root / 'src/arena/faces.ts').read_text().split('= {', 1)[1])
out.mkdir(exist_ok=True)
old = json.loads(log.read_text()) if log.exists() else {}
marks, made, big, small = {}, 0, 0, 0
# 결이 고운 그림 몇 장만 유난히 크다. 한 장이 이보다 크면 질을 조금씩 낮춰(80 → 70) 다시 담는다. 나머지와 나란히 놓고 보아 티가 나지 않는 데까지만 낮춘다
CAP = 13500
for k in sorted(keys):
    a, b = src / f'{k}.webp', out / f'{k}.webp'
    marks[k] = hashlib.sha1(a.read_bytes()).hexdigest()
    if old.get(k) != marks[k] or not b.exists() or b.stat().st_size > CAP:
        im = Image.open(a).convert('RGB').resize((240, 300), Image.LANCZOS)
        for q in (80, 77, 74, 70):
            im.save(b, 'WEBP', quality=q, method=6)
            if b.stat().st_size <= CAP: break
        made += 1
    big += a.stat().st_size; small += b.stat().st_size
for f in out.glob('*.webp'):
    if f.stem not in marks: f.unlink()
log.write_text(json.dumps(marks, indent=0) + '\n')
print(f'{len(keys)}장 가운데 {made}장을 새로 만듦. {big / 1000:.0f}KB → {small / 1000:.0f}KB')

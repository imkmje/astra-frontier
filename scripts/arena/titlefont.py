"""아레나 제목 글꼴 추리기: Hahmlet 800 에서 아레나 소스에 나오는 글자만 뽑아 public/fonts/hahmlet-arena.woff2 를 만든다.
새 영웅 이름 따위로 없던 글자가 생기면 tests/arenaLook.test.ts 가 알려 준다. 그때 다시 돌린다.
쓰는 법: pip install fonttools brotli && python3 scripts/arena/titlefont.py
글꼴은 npm 의 @fontsource/hahmlet 에서 받는다 (SIL OFL 1.1. 라이선스는 public/fonts/hahmlet-LICENSE.txt)"""
import glob, os, re, shutil, subprocess, tarfile, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'public', 'fonts', 'hahmlet-arena.woff2')
text = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(os.path.join(ROOT, 'src', 'arena', '**', '*.ts*'), recursive=True))
korean = set(re.findall('[가-힣]', text))
latin = {chr(c) for c in range(0x20, 0x7f)}

with tempfile.TemporaryDirectory() as tmp:
    tar = subprocess.run(['npm', 'pack', '@fontsource/hahmlet@5'], cwd=tmp, check=True, capture_output=True, text=True).stdout.split()[-1]
    with tarfile.open(os.path.join(tmp, tar)) as t: t.extractall(tmp, filter='data')
    parts = []
    for part, chars in (('latin', latin), ('korean', korean)):
        f = TTFont(os.path.join(tmp, 'package', 'files', f'hahmlet-{part}-800-normal.woff2'))
        o = subset.Options(); o.layout_features = ['kern', 'tnum']; o.hinting = False; o.notdef_outline = True
        s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); f.flavor = None
        parts.append(os.path.join(tmp, part + '.ttf')); f.save(parts[-1])
    m = Merger().merge(parts); m.flavor = 'woff2'; m.save(OUT)
    shutil.copy(os.path.join(tmp, 'package', 'LICENSE'), os.path.join(ROOT, 'public', 'fonts', 'hahmlet-LICENSE.txt'))
got = {chr(c) for c in TTFont(OUT).getBestCmap()}
print(f'{len(got)}자, {os.path.getsize(OUT) / 1024:.0f}KB, 빠진 글자 {sorted((korean | latin) - got)}')

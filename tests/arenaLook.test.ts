/** 아레나 화면의 틀(src/arena/look.css)을 지키는가: 제목 글꼴에 빠진 글자가 없는지, 글자 크기와 모서리와 색이 틀 밖으로 새지 않는지 */
import fs from 'fs';
import zlib from 'zlib';
import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { ITEMS } from '../src/arena/items';
import { MAPS } from '../src/arena/map';
import { passiveOf } from '../src/arena/passive';

/** woff2 안의 글자표(cmap)를 읽어 들어 있는 글자를 모두 꺼낸다 */
function glyphs(file: string): Set<number> {
  const b = fs.readFileSync(file), n = b.readUInt16BE(12); let p = 48, at = 0, cmap = -1;
  const num = () => { let v = 0; for (;;) { const c = b[p++]; v = v * 128 + (c & 127); if (!(c & 128)) return v; } };
  for (let i = 0; i < n; i++) {
    const flag = b[p++], tag = flag & 63, turn = flag >> 6; if (tag === 63) p += 4;
    const plain = num(), changed = tag === 10 || tag === 11 ? turn !== 3 : turn !== 0; // glyf 와 loca 는 거꾸로 3 이 '그대로'
    if (tag === 0) cmap = at; at += changed ? num() : plain;
  }
  const t = zlib.brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20))).subarray(cmap), out = new Set<number>();
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const s = t.readUInt32BE(8 + i * 8), kind = t.readUInt16BE(s);
    if (kind === 12) for (let k = 0; k < t.readUInt32BE(s + 12); k++) { const g = s + 16 + k * 12; for (let c = t.readUInt32BE(g); c <= t.readUInt32BE(g + 4); c++) out.add(c); }
    if (kind === 4) { const m = t.readUInt16BE(s + 6); for (let k = 0; k < m; k += 2) for (let c = t.readUInt16BE(s + 16 + m + k); c <= t.readUInt16BE(s + 14 + k) && c < 0xffff; c++) out.add(c); }
  }
  return out;
}
const DIR = 'src/arena', css = fs.readdirSync(DIR).filter((f) => f.endsWith('.css')).map((f) => [f, fs.readFileSync(`${DIR}/${f}`, 'utf8')] as const);

describe('아레나 화면의 틀', () => {
  it('제목 글꼴에 영웅, 스킬, 아이템, 전장의 이름과 화면의 글자가 모두 있다 (없으면 python3 scripts/arena/titlefont.py)', () => {
    const has = glyphs('public/fonts/hahmlet-arena.woff2'); expect(has.size).toBeGreaterThan(1000); expect(has.has('뷁'.codePointAt(0)!)).toBe(false);
    const names = Object.values(HEROES).flatMap((h) => [h.name, passiveOf(h).name, ...h.skills.map((s) => s.name)]).concat(ITEMS.map((x) => x.name), Object.values(MAPS).map((m) => m.mission.name));
    const code = (fs.readdirSync(DIR, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(`${DIR}/${f}`, 'utf8')).join('');
    const want = new Set((names.join('') + code).match(/[가-힣0-9]/g));
    expect([...want].filter((c) => !has.has(c.codePointAt(0)!)).join('')).toBe('');
  });
  it('제목 글꼴은 가볍다 (160KB 아래)', () => expect(fs.statSync('public/fonts/hahmlet-arena.woff2').size).toBeLessThan(160 * 1024));
  it('전장마다 불러오기 화면의 넓은 풍경 사진이 있고 가볍다 (120KB 아래)', () => { for (const m of Object.keys(MAPS)) expect(fs.statSync(`public/arena/${m}-wide.webp`).size, m).toBeLessThan(120 * 1024); });
  it('글자 크기는 정한 것만 쓴다', () => {
    const ok = new Set([12, 13, 14, 15, 16, 18, 20, 22, 24, 30, 32, 48]), bad: string[] = [];
    for (const [f, s] of css) for (const m of s.matchAll(/font(?:-size)?: *[^;}]*?([\d.]+)px/g)) if (!ok.has(+m[1])) bad.push(`${f} ${m[0]}`);
    expect(bad).toEqual([]);
  });
  it('둥근 상자와 알약을 만들지 않는다: 원(50%)이거나 각진 것뿐이다', () => {
    expect(css.flatMap(([f, s]) => [...s.matchAll(/border-radius: *([^;}]+)/g)].filter((m) => !/^(0|50%|inherit)( !important)?$/.test(m[1].trim())).map((m) => `${f} ${m[0]}`))).toEqual([]);
  });
  it('뒤를 흐리는 효과(backdrop-filter)를 쓰지 않는다', () => expect(css.filter(([, s]) => s.includes('backdrop-filter')).map(([f]) => f)).toEqual([]));
  it('제목 글꼴과 돋이색의 값은 look.css 에만 적는다', () => {
    expect(css.filter(([f, s]) => f !== 'look.css' && /Arena Title|#f2ad48|#e4a83c/i.test(s)).map(([f]) => f)).toEqual([]);
  });
});

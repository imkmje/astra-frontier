/** 5.71 화면 규칙: 정한 글자 크기와 모서리만 쓴다. 새 화면을 만들며 크기가 다시 제각각이 되는 것을 막는다 */
import fs from 'fs';
import { describe, expect, it } from 'vitest';

const SIZES = new Set([12, 13, 14, 15, 16, 18, 20, 22, 24, 30, 32, 48]);
const RADII = new Set([0, 3, 6, 10]);
/** 원이나 알약 모양이라 반지름이 높이의 절반인 것 */
const ROUND = new Set([9, 13, 20, 22, 24]);
const css = fs.readFileSync('src/index.css', 'utf8') + fs.readFileSync('src/look.css', 'utf8');
const files = (fs.readdirSync('src/ui', { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'));

describe('화면 규칙', () => {
  it('글자 크기는 정한 것만 쓰고 12px 보다 작지 않다 (키보드 단축키 표시는 뺀다)', () => {
    const bad: string[] = [];
    for (const m of css.matchAll(/font-size: *([\d.]+)px/g)) if (!SIZES.has(+m[1])) bad.push(`index.css ${m[0]}`);
    for (const f of files) for (const l of fs.readFileSync(`src/ui/${f}`, 'utf8').split('\n')) {
      if (/KeyHint|CORNER/.test(l + f)) continue;
      for (const m of l.matchAll(/fontSize: *([\d.]+)/g)) if (!SIZES.has(+m[1])) bad.push(`${f} ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });
  it('모서리는 3·6·10 만 쓴다', () => {
    const bad: string[] = [];
    for (const m of css.matchAll(/border-radius: *(\d+)px/g)) if (!RADII.has(+m[1]) && !ROUND.has(+m[1])) bad.push(`index.css ${m[0]}`);
    for (const f of files) for (const m of fs.readFileSync(`src/ui/${f}`, 'utf8').matchAll(/borderRadius: *(\d+) *[,}]/g)) if (!RADII.has(+m[1]) && !ROUND.has(+m[1])) bad.push(`${f} ${m[0]}`);
    expect(bad).toEqual([]);
  });
});

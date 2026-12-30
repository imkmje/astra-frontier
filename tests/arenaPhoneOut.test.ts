/** 휴대폰 가로 화면의 싸움 밖 화면: 규칙이 휴대폰 조건 밖으로 새지 않는지, 홈 화면 안내가 아이폰 사파리에서만 뜨는지 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { wantsHome } from '../src/arena/home';

const css = readFileSync('src/arena/phoneout.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** 맨 바깥 묶음: [머리, 속] */
function tops(s: string): Array<[string, string]> {
  const out: Array<[string, string]> = []; let deep = 0, from = 0, head = '';
  for (let i = 0; i < s.length; i++) { if (s[i] === '{' && !deep++) { head = s.slice(from, i).trim(); from = i + 1; } else if (s[i] === '}' && !--deep) { out.push([head, s.slice(from, i)]); from = i + 1; } }
  return out;
}

describe('휴대폰의 싸움 밖 화면', () => {
  it('태블릿에 닿는 것은 휴대폰에서만 쓰는 것을 감추는 한 줄뿐이다', () => {
    const [first, ...rest] = tops(css);
    expect(first[0]).toBe('.pk-deep.pk-deep, .st-home, .pk-small'); expect(first[1].trim()).toBe('display: none;');
    expect(rest.length).toBeGreaterThan(2);
    for (const [head] of rest) { expect(head).toContain('(orientation: landscape)'); expect(Number(head.match(/max-height: (\d+)px/)?.[1])).toBeLessThanOrEqual(560); }
  });
  it('다른 모양 파일보다 뒤에 읽는다', () => { const l = [...readFileSync('src/arena/main.tsx', 'utf8').matchAll(/import '\.\/([\w]+\.css)'/g)].map((m) => m[1]); for (const f of ['pick.css', 'panel.css', 'hud.css', 'gate.css', 'finale.css', 'records.css', 'shop.css']) expect(l.indexOf(f)).toBeLessThan(l.indexOf('phoneout.css')); });
  it('상점 창은 건드리지 않는다', () => { for (const m of css.matchAll(/\.pn(?=[\s>:,.{])[^,{]*/g)) if (/^\.pn(:not|\s*>|$)/.test(m[0])) expect(m[0]).toContain('.ar-shop'); });
  it('홈 화면 안내는 아이폰 사파리 안에서만 뜬다', () => {
    const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', safari = `${ios}Version/18.1 Mobile/15E148 Safari/604.1`;
    expect(wantsHome({ userAgent: safari, standalone: false })).toBe(true);
    expect(wantsHome({ userAgent: safari, standalone: true })).toBe(false); // 이미 홈 화면에서 열었다
    expect(wantsHome({ userAgent: `${ios}CriOS/130.0 Mobile/15E148 Safari/604.1`, standalone: false })).toBe(false);
    expect(wantsHome({ userAgent: `${ios}Mobile/15E148 KAKAOTALK 11`, standalone: false })).toBe(false);
    expect(wantsHome({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', standalone: false })).toBe(false); // 아이패드
    expect(wantsHome({ userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' })).toBe(false);
  });
});

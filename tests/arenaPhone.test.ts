/** 가로로 든 휴대폰: 엄지 부채꼴의 단추들이 서로 겹치지 않고, 취소 칸이 닿으며, 시야가 사거리보다 좁아지지 않는가 */
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { overNix } from '../src/arena/castwhy';
import { PHONE, TURNED } from '../src/arena/phone';
import { deck, topBar } from '../src/arena/shy';
import { PHONE_SIGHT, SIGHTS, spanOf } from '../src/arena/sight';

const css = fs.readFileSync('src/arena/phoneplay.css', 'utf8');
/** 단추의 자리: 안전 구역 안쪽 오른쪽 아래 모서리에서 잰 가운데와 지름 */
const spot = (re: RegExp, size: number) => { const m = css.match(re)!; return { r: +m[1] + size / 2, b: +m[2] + size / 2, size }; };
const P = {
  atk: spot(/\.ar-atk \{ right: (\d+)px; bottom: (\d+)px/, 92),
  s0: spot(/\.ar-lit\.s0 \{ right: (\d+)px; bottom: (\d+)px/, 62), s1: spot(/\.ar-lit\.s1 \{ right: (\d+)px; bottom: (\d+)px/, 62), s2: spot(/\.ar-lit\.s2 \{ right: (\d+)px; bottom: (\d+)px/, 62), s3: spot(/\.ar-lit\.s3 \{ right: (\d+)px; bottom: (\d+)px/, 68),
  up0: spot(/\.ar-up\.s0 \{ right: (\d+)px; bottom: (\d+)px/, 46), up1: spot(/\.ar-up\.s1 \{ right: (\d+)px; bottom: (\d+)px/, 46), up2: spot(/\.ar-up\.s2 \{ right: (\d+)(?:px)?; bottom: (\d+)px/, 44),
  errand: spot(/\.ar-errand \{ right: calc\((\d+)px \+ var\(--sr\)\); bottom: calc\((\d+)px/, 52), siege: spot(/\.ar-siege \{ right: calc\((\d+)px \+ var\(--sr\)\); bottom: calc\((\d+)px/, 56),
};

describe('가로로 든 휴대폰', () => {
  it('배치의 조건은 css 와 코드가 같다', () => { expect(css).toContain(`@media ${PHONE} {`); expect(css).toContain(`@media ${TURNED} {`); });
  it('오른손 단추들은 누르는 자리가 겹치지 않고, 공격이 가장 크며, 모두 44px 이상이다', () => {
    const l = Object.entries(P); for (const [n, p] of l) { expect(p.size, n).toBeGreaterThanOrEqual(44); expect(p.r - p.size / 2, n).toBeGreaterThanOrEqual(0); if (n !== 'atk') expect(p.size).toBeLessThan(P.atk.size); }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const [n, a] = l[i], [m, b] = l[j]; expect(Math.hypot(a.r - b.r, a.b - b.b) - (a.size + b.size) / 2, `${n} ${m}`).toBeGreaterThanOrEqual(2); }
  });
  it('취소 칸은 낮은 화면에서도 스킬 넷에서 닿고, 오른쪽으로 겨누는 손길에는 걸리지 않는다', () => {
    for (const H of [440, 412, 390, 368, 340]) {
      const top = H - 21, b = 234 + 36, r = 36, box = { left: -r - 36, top: -b - 36, width: 72, height: 72 };
      for (const k of ['s0', 's1', 's2', 's3'] as const) {
        const s = P[k], span = Math.hypot(s.r - r, s.b - b); expect(span, `${k} ${H}`).toBeLessThan(270); expect(top - b - 36, '화면 안').toBeGreaterThanOrEqual(0); expect(overNix(box, -r, -b, span)).toBe(true);
        for (let g = -60; g <= 30; g += 10) for (const l of [40, 85, 100]) expect(overNix(box, -s.r + Math.cos(g * Math.PI / 180) * l, -s.b - Math.sin(g * Math.PI / 180) * l, l), `${k} ${H} ${g} ${l}`).toBe(false);
      }
    }
  });
  it('시야는 조금만 좁히고, 「보통」이면 사거리 400이 위아래로도 거의 다 보인다', () => {
    expect(spanOf('mid', false)).toBe(SIGHTS.mid.w); const z = 956 / spanOf('mid', true); expect(PHONE_SIGHT).toBeLessThan(1); expect(220 / z / 0.75).toBeGreaterThan(380); expect(spanOf('near', true)).toBeLessThan(spanOf('mid', true)); expect(spanOf('far', true)).toBeGreaterThan(spanOf('mid', true));
  });
  it('이름표가 피할 자리도 휴대폰의 칸 크기를 따른다. 태블릿은 그대로다', () => {
    expect(topBar(956, false, 440).y1).toBeLessThan(topBar(1024, false, 768).y1); expect(topBar(1024, false, 768)).toEqual({ x0: 342, y0: 0, x1: 682, y1: 58 }); const [pad, me] = deck(956, 440); expect(pad.x0).toBeGreaterThanOrEqual(me.x1); expect(me.y0).toBe(350);
  });
});

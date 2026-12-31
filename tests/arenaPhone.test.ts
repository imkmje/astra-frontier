/** 가로로 든 휴대폰: 엄지 부채꼴의 단추들이 서로 겹치지 않고, 취소 칸이 닿으며, 시야가 사거리보다 좁아지지 않는가 */
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { overNix } from '../src/arena/castwhy';
import { PHONE, TURNED } from '../src/arena/phone';
import { aside } from '../src/arena/GuideCard';
import { deck, shy, topBar } from '../src/arena/shy';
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
  it('펼친 첫판 안내는 스킬 설명처럼 작은 지도 밑 왼쪽에 서고, 내 영웅이 그 자리에 있으면 가운데로 비킨다', () => {
    const w = +css.match(/\.ar-guide \{ top: calc\(12px \+ var\(--mini-h\)\); left: var\(--sl\); right: auto; width: (\d+)px/)![1], right = 62 + 8 + w, body = 18;
    // 왼쪽에 서 있는 동안 영웅의 몸은 늘 카드 오른쪽에 있다 (문턱의 여유만큼은 닿는다)
    let was = false, turns = 0; for (let x = 60; x < 480; x++) { const on = aside(x, was); if (on) expect(x - body, String(x)).toBeGreaterThanOrEqual(right); if (on !== was) turns++; was = on; } expect(turns).toBe(1); expect(was).toBe(true);
    for (let k = 0; k < 40; k++) { const on = aside(334 + (k % 2 ? 3 : -3), was); if (on !== was) turns++; was = on; } expect(turns, '문턱에서 오락가락하지 않는다').toBe(1);
    expect(aside(null, true), '쓰러지면 가운데').toBe(false); expect(aside(160, true), '본진').toBe(false);
  });
  it('안내가 펼쳐진 동안 알림은 발밑으로 내려서고, 처치 알림이 뜨면 소식은 한 줄뿐이다', () => {
    const inside = css.slice(css.indexOf(`@media ${PHONE} {`), css.indexOf('/* 폭이 좁은 휴대폰 */'));
    const low = +inside.match(/:has\(\.ar-guide:not\(\.fold\)\):not\(:has\(\.ar-dead\)\) \.ar-notes \{ top: auto; bottom: calc\((\d+)px \+ var\(--sb\)\)/)![1], call = 38 + 3, line = 27;
    // 내 정보 칸(높이 56) 위에 서고, 가장 낮은 화면에서도 가운데 선 영웅의 발(화면 높이의 절반)보다 아래에서 시작한다. 낮은 화면에서는 처치 알림만 남는다
    expect(low).toBeGreaterThanOrEqual(56); for (const H of [440, 412, 390, 368, 340]) expect(H - 21 - low - (H <= 430 ? Math.max(call, line) : call + line), String(H)).toBeGreaterThanOrEqual(H / 2);
    expect(inside).toContain('.ar-match:has(.ar-calls > div) .ar-feed li:nth-last-child(n + 2) { display: none; }'); expect(css).toMatch(/max-height: 430px\) and \(orientation: landscape\) \{\s*\.ar-match:has\(\.ar-calls > div\) \.ar-feed \{ display: none; \}/);
  });
  it('왼쪽에 선 안내 카드에 걸린 괴수 글은 화면 밖이 아니라 오른쪽으로 비킨다', () => {
    const card = { x0: 70, y0: 63, x1: 320, y1: 194 };
    for (let x = 120; x < 460; x += 9) for (let y = 70; y < 240; y += 9) { const r = { x0: x - 110, x1: x + 110, y0: y - 38, y1: y }, o = shy(r, card, 264), m = { x0: r.x0 + o.dx, x1: r.x1 + o.dx, y0: r.y0 + o.dy, y1: r.y1 + o.dy }; expect(m.x0 < card.x1 && m.x1 > card.x0 && m.y0 < card.y1 && m.y1 > card.y0, `${x} ${y}`).toBe(false); expect(m.x0).toBeGreaterThanOrEqual(Math.min(0, r.x0)); }
  });
});

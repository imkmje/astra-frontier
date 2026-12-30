/** 휴대폰을 손에 쥐고 겪는 일: 글자판이 올라왔을 때의 자리, 싸우는 동안 화면 켜 두기, 안내 글이 가리키는 자리, 강화 단추 사이 */
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stayAwake, type Host } from '../src/arena/awake';
import { STEPS } from '../src/arena/guide';
import { keyRoom } from '../src/arena/keyroom';
import { TOUCH_HELP, cancelAt } from '../src/arena/words';

afterEach(() => { vi.unstubAllGlobals(); });
const tick = () => new Promise((r) => setTimeout(r));
const css = fs.readFileSync('src/arena/phoneplay.css', 'utf8');

describe('글자판이 올라왔을 때', () => {
  it('글자판만큼 줄어든 자리를 셈하고, 주소줄이나 확대와 헷갈리지 않는다', () => {
    expect(keyRoom(440, { height: 231, offsetTop: 0, scale: 1 })).toEqual({ top: 0, h: 231 });
    expect(keyRoom(368, { height: 159, offsetTop: 60.4, scale: 1 })).toEqual({ top: 60, h: 159 }); // 사파리가 화면을 밀어 올린 채
    expect(keyRoom(440, { height: 368, offsetTop: 0, scale: 1 })).toBeNull(); expect(keyRoom(440, { height: 220, offsetTop: 0, scale: 2 })).toBeNull(); expect(keyRoom(440, { height: 440, offsetTop: 0, scale: 1 })).toBeNull();
  });
  it('입력 글자는 16px 이상이라 사파리가 화면을 키우지 않는다', () => { for (const m of (fs.readFileSync('src/arena/sync.css', 'utf8') + fs.readFileSync('src/arena/phoneout.css', 'utf8')).matchAll(/\.sy input \{([^}]*)\}/g)) { const f = m[1].match(/font-size: (\d+)px/); if (f) expect(+f[1]).toBeGreaterThanOrEqual(16); } });
});

describe('싸우는 동안 화면 켜 두기', () => {
  const make = () => { const log: string[] = []; let hidden = false, back = () => {}; const locks: Array<{ released: boolean; release: () => Promise<void> }> = [];
    const h: Host = { hidden: () => hidden, watch: (f) => { back = f; return () => { back = () => {}; log.push('그만 듣기'); }; }, ask: async () => { log.push('쥠'); const l = { released: false, release: async () => { l.released = true; log.push('놓음'); } }; locks.push(l); return l; } };
    return { h, log, locks, go: (v: boolean) => { hidden = v; back(); } }; };
  it('판에서 나가면 놓고, 다른 앱에 다녀오면 다시 쥔다', async () => {
    const m = make(), stop = stayAwake(m.h); await tick(); expect(m.log).toEqual(['쥠']); m.go(false); await tick(); expect(m.log).toEqual(['쥠']); // 쥐고 있으면 또 쥐지 않는다
    m.locks[0].released = true; m.go(true); await tick(); expect(m.log).toEqual(['쥠']); m.go(false); await tick(); expect(m.log).toEqual(['쥠', '쥠']); stop(); await tick(); expect(m.log).toEqual(['쥠', '쥠', '그만 듣기', '놓음']); m.go(false); await tick(); expect(m.log.length).toBe(4);
  });
  it('쥐는 사이에 멈추면 받자마자 놓고, 없거나 거절돼도 조용하다', async () => {
    const m = make(); stayAwake(m.h)(); await tick(); expect(m.locks.every((l) => l.released)).toBe(true);
    expect(() => stayAwake({ ...m.h, ask: undefined })()).not.toThrow(); const stop = stayAwake({ ...m.h, ask: async () => { throw new Error('NotAllowedError'); } }); await tick(); expect(stop).not.toThrow();
  });
});

describe('안내 글이 가리키는 자리', () => {
  const ult = () => STEPS.find((s) => s.id === 'ult')!.text(false);
  it('궁극기 위에 다른 단추가 있는 휴대폰에서는 「맨 위」라고 하지 않는다. 태블릿의 글은 그대로다', () => {
    expect(ult()).toContain('맨 위 큰 단추를'); vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('landscape') })); expect(ult()).not.toContain('맨 위'); expect(ult()).toContain('빛나는 큰 단추를');
    expect(TOUCH_HELP.find(([n]) => n === '조준 취소')![1]).toBe(cancelAt(false)); expect(cancelAt(true)).toContain('오른쪽 위');
  });
});

describe('강화 단추', () => {
  const at = (n: string, size: number) => { const m = css.match(new RegExp(`\\.ar-${n.replace(' ', '\\.')} \\{ right: (\\d+)(?:px)?; bottom: (\\d+)px`))!; return { x: +m[1] + size / 2, y: +m[2] + size / 2, r: size / 2 }; };
  const gap = (a: { x: number; y: number; r: number }, b: typeof a) => Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
  it('제 스킬과 12px, 다른 스킬과 신호와도 12px 넘게 떨어져 있다', () => {
    const ups = [at('up s0', 46), at('up s1', 46), at('up s2', 44)], skills = [at('lit s0', 62), at('lit s1', 62), at('lit s2', 62), at('lit s3', 68)];
    for (const u of ups) for (const s of skills) expect(gap(u, s)).toBeGreaterThanOrEqual(12);
    for (const H of [440, 412, 390, 368]) expect(gap(ups[2], { x: 24, y: Math.min(243, H - 21 - 102) + 24, r: 24 }), `신호 ${H}`).toBeGreaterThanOrEqual(12);
    expect(gap(ups[2], { x: 48 + 22, y: 340 - 21 - 98 + 22, r: 22 }), '신호 340').toBeGreaterThanOrEqual(12);
  });
});

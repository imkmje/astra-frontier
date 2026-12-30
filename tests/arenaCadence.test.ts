import { describe, expect, it } from 'vitest';
import { sightOf } from '../src/arena/fog';
import { createArena, stepArena } from '../src/arena/sim';
import { BEAT, Beyond, Cadence, Rest, SETTLE, slit } from '../src/arena/cadence';

/** hz 화면에서 sec 초 동안 그린 때들. shake: 적힌 때의 흔들림(ms, 앞뒤로) */
function play(hz: number, sec = 5, shake = 0): number[] {
  const c = new Cadence(), out: number[] = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 0; i < hz * (sec + 1); i++) { const t = 1000 + i * 1000 / hz; if (c.step(t + rnd() * 2 * shake) && i >= hz) out.push(i); } return out; // 처음 1초는 화면 빠르기를 재는 동안
}
const gaps = (l: number[]) => new Set(l.slice(1).map((x, i) => x - l[i]));

describe('그리는 박자', () => {
  it('60번 화면은 한 장도 거르지 않고, 120번 화면은 꼭 두 번에 한 번 그린다', () => {
    for (const hz of [59.94, 60]) expect([...gaps(play(hz))], `${hz}`).toEqual([1]);
    for (const hz of [119.88, 120]) expect([...gaps(play(hz))], `${hz}`).toEqual([2]);
  });
  it('어느 화면에서나 고른 간격이고, 1초에 56장 아래로 떨어뜨리지 않는다', () => {
    for (const hz of [60, 75, 90, 100, 120, 144, 165, 240]) { const l = play(hz); expect(gaps(l).size, `${hz}`).toBe(1); expect(l.length / 5, `${hz}`).toBeGreaterThanOrEqual(BEAT.least); expect(l.length / 5, `${hz}`).toBeLessThanOrEqual(100.5); }
    expect([...gaps(play(30))]).toEqual([1]); // 절전으로 느려진 화면도 거르지 않는다
  });
  it('적힌 때가 흔들려도 60번 화면의 장을 빠뜨리지 않는다', () => {
    expect([...gaps(play(60, 5, 3))]).toEqual([1]); expect([...gaps(play(120, 5, 1.5))]).toEqual([2]);
  });
  it('넘겨주는 시간의 합은 실제로 흐른 시간이다. 쉰 시간은 세지 않는다', () => {
    const c = new Cadence(); let s = 0, t = 0; for (let i = 0; i < 1200; i++) { t = 500 + i * 1000 / 120; s += c.step(t); } expect(Math.abs(s - (t - 500))).toBeLessThan(30);
    c.resume(); expect(c.step(t + 60000)).toBeLessThan(20);
  });
  it('쓰던 도중에 화면이 120번에서 60번으로 바뀌면 곧 따라간다', () => {
    const c = new Cadence(); let t = 0; for (let i = 0; i < 240; i++) c.step(t += 1000 / 120); expect(c.stride).toBe(2); let n = 0; for (let i = 0; i < 60; i++) if (c.step(t += 1000 / 60)) n++; expect(c.stride).toBe(1); expect(n).toBe(60);
  });
});
describe('쉬는 때', () => {
  it('멎은 뒤 몇 장을 마저 그리고 쉬며, 준비가 남았으면 기다린다', () => {
    const r = new Rest(); for (let i = 1; i < SETTLE.frames; i++) { r.drew(true); expect(r.settled).toBe(false); } r.drew(true); expect(r.settled).toBe(true); expect(r.pass(false)).toBe(true);
    r.stir(); expect(r.settled).toBe(false); for (let i = 0; i < 20; i++) r.drew(true); r.drew(false); expect(r.settled).toBe(false);
    const q = new Rest(); for (let i = 0; i < SETTLE.frames; i++) q.drew(true); let n = 1; while (!q.pass(true)) n++; expect(n).toBe(SETTLE.most - SETTLE.frames);
  });
  it('먼 병력도 처음 몇 장은 세워 둔다', () => {
    const b = new Beyond(); expect([1, 2, 3, 4, 5].map(() => b.skip(3, true))).toEqual([false, false, false, false, true]); expect(b.skip(3, false)).toBe(false);
    for (let i = 100; i < 200; i++) b.skip(i, true); b.tidy([{ uid: 3 }]); expect(b.skip(3, true)).toBe(true); expect(b.skip(150, true)).toBe(false);
  });
  it('상점 옆의 틈이 거의 화면 전체면 다 그린다', () => { expect(slit(308, 30, 1376)).toBe(386); expect(slit(34, 18, 956)).toBe(100); expect(slit(900, 30, 1000)).toBe(0); });
});
describe('규칙은 그대로', () => {
  it('그림 쪽 셈을 곁들여도 같은 씨앗의 판은 끝까지 똑같다', () => {
    const make = () => createArena({ hero: 'lennox', seed: 5, auto: true }), p = make(), q = make(), b = new Beyond(), g = sightOf(q, 'player');
    const say = (a: typeof p) => JSON.stringify([a.b.time, a.b.units.map((u) => [u.uid, u.defId, u.pos, u.hp]), a.heroes.map((h) => [h.gold, h.xp, h.kills, h.deaths, h.items])]);
    for (let i = 0; i < 30 * 90; i++) { stepArena(p); stepArena(q); if (i % 3 === 0) { sightOf(q, 'player', g); for (const u of q.b.units) b.skip(u.uid, u.pos.x > 2000); b.tidy(q.b.units); } if (i % 300 === 0) expect(say(q)).toBe(say(p)); }
    expect(say(q)).toBe(say(p));
  }, 60000);
});

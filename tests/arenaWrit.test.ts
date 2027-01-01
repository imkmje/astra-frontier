import { describe, expect, it } from 'vitest';
import { HEROES } from '../src/arena/heroes';
import { MAP_H } from '../src/arena/map';
import { stepArena } from '../src/arena/sim';
import { bodyOf, cast, dist, give, hurt, kindOf, look, type ArenaState } from '../src/arena/rules';
import { traitNow } from '../src/arena/trait';
import { LANCE, WRIT, countOn, drifting, sentenced, sentencedBy, writWord } from '../src/arena/writ';
import { createArena } from './calmArena';

const BIG = 1e5, run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 엑스마키나 앞에 적 둘(가까운 v, 먼 w). 스스로 움직이거나 치지 않는다 */
const duo = () => {
  const a = createArena({ hero: 'exmachina', seed: 9, map: 'glacia', teams: { player: ['exmachina', 'velo', 'lennox'], enemy: ['halvar', 'orr', 'velo'] } } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; give(a, o, 9999, 0); o.rushUntil = 0; } run(a, 0.1);
  const at = (n: number, x: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y: MAP_H / 2 }; v.cooldown = 1e9; v.stats.maxHp = v.hp = BIG; a.info.get(v.uid)!.armor = 0; return v; };
  const X = 1950, u = at(0, X), v = at(3, X + 150), w = at(4, X + 190); at(1, X - 900); at(2, X - 900); at(5, X + 900); look(a);
  const h = a.heroes[0], hit = (t: typeof v, basic = true) => hurt(a, t, 100, { hero: 0, uid: u.uid, basic }); return { a, h, u, v, w, hit };
};

describe('엑스마키나', () => {
  it('세 번 맞히면 선고가 내려지고, 더 들어가며 회복한다. 한 명에게만 걸리고 시간이 지나면 풀린다', () => {
    const { a, h, u, v, w, hit } = duo(); u.hp = BIG / 2; const plain = hit(v); expect(countOn(a, h, 3)).toBe(1); run(a, 0.2); hit(v); expect(sentencedBy(a, h)).toBeNull(); run(a, 0.2); hit(v);
    expect(sentenced(a, h, v)).toBe(true); expect(writWord(a, v)).toBe('선고'); run(a, 0.2); const was = u.hp, got = hit(v); expect(got / plain).toBeCloseTo(1 + WRIT.more, 2); expect(u.hp - was).toBeCloseTo(got * (WRIT.heal + h.def.lifesteal), 0);
    expect(hit(w) / plain).toBeCloseTo(1, 2); run(a, WRIT.sec + 0.1); expect(sentencedBy(a, h)).toBeNull();
    for (let i = 0; i < 3; i++) { hit(v); run(a, 0.2); } for (let i = 0; i < 3; i++) { hit(w); run(a, 0.2); } expect(sentencedBy(a, h)?.uid).toBe(w.uid); expect(sentenced(a, h, v)).toBe(false);
  });
  it('뜸하게 맞히면 다시 처음부터 세고, 같은 순간에 여러 번 들어간 것은 한 번으로 센다', () => {
    const { a, h, v, hit } = duo(); hit(v); hit(v); hit(v); expect(countOn(a, h, 3)).toBe(1); run(a, WRIT.keep + 0.2); expect(countOn(a, h, 3)).toBe(0); hit(v); expect(countOn(a, h, 3)).toBe(1);
  });
  it('판결은 맞은 적 가운데 가장 가까운 영웅에게 바로 선고한다', () => {
    const { a, h, v, w } = duo(); cast(a, h, 0, { x: v.pos.x + 20, y: v.pos.y }); run(a, 0.7); expect(v.hp).toBeLessThan(BIG); expect(w.hp).toBeLessThan(BIG); expect(sentencedBy(a, h)?.uid).toBe(v.uid);
  });
  it('두 갈래 창은 두 번 꿰뚫고, 선고받은 적이 둘째에 맞으면 그 앞까지 파고든다', () => {
    for (const on of [false, true]) {
      const { a, h, u, v, w } = duo(), x = u.pos.x; if (on) { h.writ.on = 3; h.writ.until = 1e9; } cast(a, h, 1, v.pos); run(a, LANCE.at[0] + 0.05); const one = BIG - v.hp; expect(one).toBeGreaterThan(20); expect(w.hp).toBeLessThan(BIG); expect(u.pos.x).toBeCloseTo(x, 0);
      v.hp = BIG; run(a, LANCE.at[1] - LANCE.at[0] + 0.05); expect(BIG - v.hp, `둘째 ${on}`).toBeGreaterThan(one * 0.6); if (on) { expect(dist(u.pos, v.pos)).toBeLessThan(LANCE.rest + 14); expect(u.pos.x).toBeLessThan(v.pos.x); } else expect(u.pos.x).toBeCloseTo(x, 0);
    }
  });
  it('선고받은 적이 쓰러지면 강림의 남은 대기가 절반이 된다. 다른 적이면 그대로다', () => {
    for (const mine of [true, false]) { const { a, h, v, w } = duo(); h.writ.on = 3; h.writ.until = 1e9; h.cds[2] = 10; hurt(a, mine ? v : w, 1e9, { hero: 1, uid: a.heroes[1].uid }); expect(h.cds[2]).toBeCloseTo(mine ? 10 * (1 - WRIT.cut) : 10); }
  });
  it('제네시스: 떠서 움직이고, 빛기둥 하나는 멀리 있어도 선고받은 적에게 떨어진다', () => {
    const { a, h, u, v, w } = duo(); for (let i = 0; i < 1; i++) { h.writ.on = 4; h.writ.until = 1e9; } w.pos.x = u.pos.x + 380; for (const n of [3, 5]) bodyOf(a, a.heroes[n])!.pos.x = u.pos.x + 60; const x = u.pos.x; cast(a, h, 3, u.pos); expect(drifting(a, h)).toBe(true); h.move = { x: 0, y: 1 }; const y = u.pos.y;
    run(a, 0.8); expect(w.hp).toBeLessThan(BIG); expect(v.hp).toBeLessThan(BIG); expect(u.pos.y).toBeGreaterThan(y + 15); expect(u.pos.x).toBeCloseTo(x, 0); h.move = { x: 0, y: 0 }; run(a, 3.2); expect(drifting(a, h)).toBe(false);
  });
  it('선봉이다: 뛰어들어 치면 기세가 켜진다', () => { const { a, h, v, hit } = duo(); expect(HEROES.exmachina.cls).toBe('vanguard'); h.lastHit = -9; expect(traitNow(a, h).on).toBe(true); hit(v); expect(a.info.get(h.uid!)!.cocoon?.brunt).toBe(true); });
});

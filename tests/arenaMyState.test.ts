import { describe, expect, it } from 'vitest';
import { LOW, PURSE, PlightWatch, PurseWatch, crowded, lastBlow, lowGlow, plightOf } from '../src/arena/mystate';
import { bodyOf, cast, hurt, slow, stun, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';

const make = () => { const a = createArena({ hero: 'velo', seed: 9, teams: { player: ['velo', 'canon', 'cecilia'], enemy: ['ion', 'charon', 'bran'] } }); for (const h of a.heroes) { h.ai = false; h.move = { x: 0, y: 0 }; h.attack = false; } a.nextWave = 1e9; run(a, 0.2); return { a, h: a.heroes[0], u: bodyOf(a, a.heroes[0])! }; };
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec; while (a.b.time < to) stepArena(a); };

describe('아레나: 내 영웅에게 생긴 일', () => {
  it('가장 센 까닭 하나와 남은 시간을 알린다', () => {
    const { a, u } = make(), i = a.info.get(u.uid)!; expect(plightOf(a, u)).toBeNull();
    slow(a, u, 0.5, 2); expect(plightOf(a, u)).toMatchObject({ word: '느려짐', hard: false });
    i.rootUntil = a.b.time + 1; expect(plightOf(a, u)!.word).toBe('발 묶임');
    stun(a, u, 1.5); const p = plightOf(a, u)!; expect(p.word).toBe('묶임'); expect(p.until - a.b.time).toBeGreaterThan(0.5);
  });
  it('남은 몫은 줄어들고, 이어서 걸리면 다시 찬다. 짧게 되풀이되는 느려짐은 띄우지 않는다', () => {
    const w = new PlightWatch(), p = (until: number, hard = true) => ({ word: hard ? '묶임' : '느려짐', until, hard });
    expect(w.step(p(2), 0)!.k).toBe(1); expect(w.step(p(2), 1)!.k).toBeCloseTo(0.5); expect(w.step(p(4), 1)!.k).toBe(1); expect(w.step(null, 2)).toBeNull();
    for (let t = 0; t < 3; t += 0.1) expect(w.step(p(t + 0.4, false), t)).toBeNull();
    expect(w.step(p(5, false), 3)!.left).toBe(2); w.step(null, 3); expect(w.step(p(3.2), 3)).toBeNull();
  });
  it('체력이 적으면 켜지는 순간부터 알아볼 만큼 붉어지고, 줄수록 짙어진다', () => {
    expect(lowGlow(1)).toBe(0); expect(lowGlow(LOW)).toBe(0); expect(lowGlow(LOW - 0.01)).toBeGreaterThan(0.35); expect(lowGlow(0.1)).toBeGreaterThan(lowGlow(0.3)); expect(lowGlow(0)).toBeLessThanOrEqual(1);
  });
  it('마지막 한 대를 누가 무엇으로 때렸는지 적는다', () => {
    const { a, h, u } = make(), foe = a.heroes.find((x) => x.def.key === 'ion')!, f = { hero: foe.id, uid: foe.uid };
    expect(lastBlow(a, h)).toBe(''); hurt(a, u, 20, { ...f, basic: true }); expect(lastBlow(a, h)).toBe('이온의 공격에 쓰러졌습니다');
    h.woes.push({ at: a.b.time, dmg: 9, who: foe.id, what: '스킬', art: 2 }); expect(lastBlow(a, h)).toBe(`이온의 「${foe.def.skills[1].name}」에 쓰러졌습니다`);
    h.woes.push({ at: a.b.time, dmg: 9, who: null, what: '포탑', art: 0 }); expect(lastBlow(a, h)).toBe('포탑에 쓰러졌습니다');
  });
  it('적이 정말로 쓴 스킬에 맞으면 그 스킬의 이름이 남는다', () => {
    const { a, h, u } = make(), foe = a.heroes.find((x) => x.def.key === 'bran')!, v = bodyOf(a, foe)!; u.pos = { x: 1500, y: 620 }; v.pos = { x: 1570, y: 620 }; for (const o of a.heroes) if (o !== h && o !== foe) bodyOf(a, o)!.pos = { x: 300, y: 620 };
    foe.level = 5; run(a, 0.2);
    foe.cds[0] = 0; cast(a, foe, 0, { ...u.pos }); run(a, 0.8); h.woes = h.woes.filter((x) => x.what === '스킬');
    expect(h.woes.length).toBeGreaterThan(0); expect(lastBlow(a, h)).toBe(`브란의 「${foe.def.skills[0].name}」에 쓰러졌습니다`);
  });
  it('영웅이 둘 넘게 붙어야 엉킨 것으로 본다', () => {
    const { a, u } = make(), [, p, q] = a.heroes.map((h) => bodyOf(a, h)!); for (const h of a.heroes.slice(1)) bodyOf(a, h)!.pos = { x: u.pos.x + 1500, y: u.pos.y };
    expect(crowded(a, u)).toBe(false); p.pos = { x: u.pos.x + 60, y: u.pos.y }; expect(crowded(a, u)).toBe(false); q.pos = { x: u.pos.x, y: u.pos.y + 60 }; expect(crowded(a, u)).toBe(true);
  });
  it('골드가 모인 것은 싸움터에서 싸움이 멎었을 때 한 번만 알린다', () => {
    const { a, h, u } = make(), w = new PurseWatch(), said = () => a.popups.filter((p) => p.text.includes('골드가 모였습니다')).length;
    u.pos = { x: 1500, y: 620 }; for (const o of a.heroes.slice(3)) bodyOf(a, o)!.pos = { x: 4000, y: 620 };
    h.gold = 0; w.step(a); h.gold = 5000; h.lastHurt = a.b.time; w.step(a); expect(said()).toBe(0);
    h.lastHurt = -99; h.lastHit = -99; w.step(a); expect(said()).toBe(1); a.popups = [];
    h.gold = 0; w.step(a); h.gold = 5000; w.step(a); expect(said()).toBe(0); a.b.time += PURSE.gap; w.step(a); expect(said()).toBe(1);
  });
});

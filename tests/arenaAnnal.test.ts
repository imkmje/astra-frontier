import { describe, expect, it } from 'vitest';
import { LEARN, MEMO, SHELF, SLAB, TOME, annalWord, bandOn, clearAnnal, jot, learned, studyAll, tomeOf } from '../src/arena/annal';
import { rooted } from '../src/arena/links';
import { bodyOf, cast, give, hurt, seen, stunned, type ArenaState } from '../src/arena/rules';
import { createArena } from './calmArena';
import { stepArena } from '../src/arena/sim';
import { fromText, toText } from '../src/arena/snapshot';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { HEROES } from '../src/arena/heroes';
import { MAP_IDS } from '../src/arena/map';
import { commanderById } from '../src/data/registry';
import { HERO_KEYS } from '../src/arena/heroes';
import { WORDS } from '../src/arena/words';

/** 칼릭스의 규칙: 적 익히기와 스킬 넷 */
const near = (x: number, y: number, e = 0.02) => expect(Math.abs(x - y), `${x} ≈ ${y}`).toBeLessThan(Math.abs(y) * e + 0.5);
function duel(foe = 'velo') {
  const a = createArena({ hero: 'calix', seed: 7, map: 'glacia', teams: { player: ['calix', 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] } } as never) as ArenaState; a.nextWave = 1e9;
  for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; give(a, o, 9999, 0); } for (let i = 0; i < 10; i++) stepArena(a);
  const h = a.heroes[0], f = a.heroes[3], u = bodyOf(a, h)!, v = bodyOf(a, f)!; u.pos = { x: 1200, y: 700 }; v.pos = { x: 1330, y: 700 };
  for (const o of a.heroes) { const b = bodyOf(a, o)!; b.stats.maxHp = b.hp = 1e6; b.cooldown = 1e9; if (o !== h && o !== f) b.pos = { x: o.side === 'player' ? 300 : 2200, y: 700 + o.id * 20 }; }
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 30); i++) { stepArena(a); u.cooldown = v.cooldown = 1e9; } };
  return { a, h, f, u, v, run };
}
const lost = (g: () => void, v: { hp: number }) => { const was = v.hp; g(); return was - v.hp; };

describe('칼릭스: 적 익히기', () => {
  it('가까이에서 스킬을 쓰면 한 줄, 궁극기는 두 줄. 멀면 적지 않는다', () => {
    const { a, h, f, u, v, run } = duel(); run(1); f.cds.fill(0); cast(a, f, 0, { x: v.pos.x + 90, y: v.pos.y + 200 }); expect(h.annal.lines[3]).toBe(1);
    run(LEARN.gap + 0.1); u.pos = { ...v.pos, x: v.pos.x - 200 }; const n = h.annal.lines[3]; f.cds.fill(0); cast(a, f, 3, { x: v.pos.x + 300, y: v.pos.y }); expect(h.annal.lines[3]).toBe(n + 2);
    run(4); u.pos = { x: v.pos.x - LEARN.sight - 120, y: v.pos.y }; const m = h.annal.lines[3]; f.cds.fill(0); cast(a, f, 0, { x: v.pos.x + 200, y: v.pos.y }); expect(h.annal.lines[3]).toBe(m);
  });
  it('치고받으면 정한 사이마다 한 줄. 저마다 따로 쌓인다', () => {
    const { a, h, u, v, run } = duel(); run(0.1); const hit = () => hurt(a, u, 10, { hero: 3, uid: v.uid }); hit(); hit(); hurt(a, v, 10, { hero: 0, uid: u.uid }); expect(h.annal.lines).toEqual([0, 0, 0, 1, 0, 0]);
    run(LEARN.every + 0.05); hit(); expect(h.annal.lines[3]).toBe(2); expect(h.annal.lines[4]).toBe(0);
  });
  it('다 익히면 더 주고 덜 받는다. 다른 적에게는 그대로다', () => {
    const { a, h, f, u, v } = duel(), w = bodyOf(a, a.heroes[4])!, deal = () => lost(() => hurt(a, v, 1000, { hero: 0, uid: u.uid }), v), take = (o: typeof v, id: number) => lost(() => hurt(a, u, 1000, { hero: id, uid: o.uid }), u);
    const d0 = deal(), t0 = take(v, 3), o0 = take(w, 4); h.annal.lines[3] = LEARN.full; expect(learned(h, f)).toBe(true); near(deal() / d0, 1 + LEARN.more, 0.001); near(take(v, 3) / t0, 1 - LEARN.less, 0.001); near(take(w, 4), o0, 0.001);
    expect(annalWord(a, v)).toBe('간파'); for (const x of ['간파', '주석']) expect(WORDS.some((l) => l[0] === x), x).toBe(true);
  });
  it('쓰러지면 반으로 줄고, 쓰러져 있는 동안에는 적지 못한다', () => {
    const { a, h, f, u } = duel(); studyAll(a, h, true); h.annal.lines[4] = 5; u.hp = 1; hurt(a, u, 9e6, { hero: 3, uid: f.uid }); expect(h.uid).toBeNull(); expect(h.annal.lines.slice(3)).toEqual([4, 2, 4]); jot(a, h, f, 3); expect(h.annal.lines[3]).toBe(4); expect(learned(h, f)).toBe(false);
  });
});
describe('칼릭스: 스킬', () => {
  it('탁본: 늦게 떨어지고 한 줄 적는다. 익힌 적만 발이 묶인다', () => {
    const { a, h, v, run } = duel(); cast(a, h, 0, { ...v.pos }); run(SLAB.late - 0.1); expect(v.hp).toBe(1e6); run(0.2); expect(v.hp).toBeLessThan(1e6); expect(v.slowFactor).toBeCloseTo(1 - SLAB.slow, 5); expect(rooted(a, v)).toBe(false); expect(h.annal.lines[3]).toBeGreaterThan(0);
    studyAll(a, h, true); h.cds.fill(0); cast(a, h, 0, { ...v.pos }); run(SLAB.late + 0.1); expect(rooted(a, v)).toBe(true); expect(stunned(a, v)).toBe(false);
  });
  it('주석: 감긴 적은 덜 아프게 때린다. 익힌 적이 스킬을 쓰면 죄어 기절한다', () => {
    const { a, h, f, u, v, run } = duel(), ally = bodyOf(a, a.heroes[1])!, blow = () => lost(() => hurt(a, ally, 1000, { hero: 3, uid: v.uid }), ally), b0 = blow(); cast(a, h, 1, { ...v.pos }); run(0.6); expect(bandOn(a, v.uid)).toBeTruthy(); near(blow() / b0, 1 - MEMO.weak, 0.001); expect(annalWord(a, v)).toContain('주석');
    f.cds.fill(0); cast(a, f, 1, { x: v.pos.x + 300, y: v.pos.y }); run(0.1); expect(bandOn(a, v.uid)).toBeTruthy(); // 아직 익히지 않은 적
    run(1); v.pos = { x: u.pos.x + 130, y: u.pos.y }; studyAll(a, h, true); h.cds.fill(0); cast(a, h, 1, { ...v.pos }); run(0.6); const hp = v.hp; f.cds.fill(0); f.lastHit = 1e9; cast(a, f, 1, { x: v.pos.x + 300, y: v.pos.y }); run(0.04); expect(stunned(a, v)).toBe(true); expect(v.hp).toBeLessThan(hp); expect(bandOn(a, v.uid)).toBeNull();
  });
  it('주석은 병사를 지나친다', () => { const { a, h, v, run } = duel(); cast(a, h, 1, { ...v.pos }); expect(a.annals[0].kind).toBe('memo'); run(0.6); expect(a.annals.some((p) => p.kind === 'band' && p.uid === v.uid)).toBe(true); });
  it('옛 기록: 덜 다치고, 돌판이 깨지며 한 줄씩 는다. 익힌 적은 깨지 못한다', () => {
    const { a, h, u, v, run } = duel(), hit = () => lost(() => hurt(a, u, 1000, { hero: 3, uid: v.uid }), u), d0 = hit(); run(0.1); cast(a, h, 2, u.pos); const p = a.annals[0]; near(hit() / d0, 1 - SHELF.cut, 0.001); expect(p.n).toBe(1); expect(h.annal.lines[3]).toBe(2); hit(); expect(p.n).toBe(1);
    run(SHELF.gap + 0.05); hit(); expect(p.n).toBe(2); studyAll(a, h, true); run(SHELF.gap + 0.05); hit(); expect(p.n).toBe(2); expect(p.gone).toBe(0); for (let i = 0; i < 4; i++) { h.annal.lines[3] = 0; run(SHELF.gap + 0.05); hit(); } expect(p.n).toBe(SHELF.n); expect(p.gone).toBeGreaterThan(0);
  });
  it('천 년의 기록: 익힌 적 둘이 붙어 서서 빛기둥이 겹쳐도 한 번만 다친다', () => {
    const [far, close] = [900, 40].map((gap) => {
      const { a, h, u, v, run } = duel(), w = bodyOf(a, a.heroes[4])!; studyAll(a, h, true); w.pos = { x: 1330, y: 1300 }; cast(a, h, 3, u.pos); run(TOME.late + TOME.sec - TOME.aim - 0.1); w.pos = { x: v.pos.x + gap, y: v.pos.y }; run(0.2);
      if (gap < 100) expect(a.annals.filter((p) => p.kind === 'ray').length).toBeGreaterThanOrEqual(2); let d = 0; for (let i = 0; i < 30 && !d; i++) d = Math.max(0, lost(() => run(1 / 30), v)); return d;
    }); expect(far).toBeGreaterThan(0); near(close, far, 0.02);
  });
  it('천 년의 기록: 세 줄을 적고, 드러내고, 우리 편과 나눈다. 덮을 때 정해 둔 자리에 떨어진다', () => {
    const { a, h, f, u, v, run } = duel(), mate = a.heroes[1], blow = () => lost(() => hurt(a, v, 1000, { hero: 1, uid: mate.uid }), v), b0 = blow(); h.annal.lines[3] = LEARN.full - TOME.lines; cast(a, h, 3, u.pos); expect(tomeOf(a, 'player')).toBeNull(); run(TOME.late + 0.1); expect(learned(h, f)).toBe(true); near(blow() / b0, 1 + LEARN.more, 0.001);
    v.pos = { x: u.pos.x + 800, y: u.pos.y }; run(0.3); expect(seen(a, 'player', v)).toBe(true); run(TOME.sec - TOME.aim - 0.3); const ray = a.annals.find((p) => p.kind === 'ray')!; expect(ray).toBeTruthy(); const hp = v.hp; v.pos = { x: ray.pos.x, y: ray.pos.y + 250 }; run(TOME.aim + 0.1); expect(v.hp).toBe(hp); expect(ray.gone).toBeGreaterThan(0);
  });
  it('쓰러지면 돌판과 책이 닫힌다', () => { const { a, h, u, run } = duel(); cast(a, h, 2, u.pos); cast(a, h, 3, u.pos); run(1); clearAnnal(a, h); expect(a.annals.every((p) => p.gone > 0)).toBe(true); });
  it('적의 것은 위험 자리로 뜬다', () => {
    const { a, f, u, run } = duel('calix'); for (const [i, line] of [[0, false], [1, true]] as const) { f.cds.fill(0); cast(a, f, i, { ...u.pos }); run(0.15); expect(dangers(a, u.pos).some((z) => !!z.to === line), `${i}`).toBe(true); run(1); }
  });
});
describe('칼릭스: 글과 소리, 컴퓨터', () => {
  it('원작의 이름과 그림을 쓰고, 설명의 수가 규칙과 같고, 소리가 있다', () => {
    const c = commanderById.get('calix' as never)!, T = HEROES.calix, [r, n, s, t] = T.skills; expect(T.name).toBe(c.name); expect(HERO_KEYS).toContain('calix');
    const has = (text: string, ...l: string[]) => { for (const x of l) expect(text, x).toContain(x); }, pc = (v: number) => `${Math.round(v * 100)}%`;
    has(T.blurb, `${LEARN.sight} 안`, `${LEARN.every}초에 한 줄`, pc(LEARN.more), pc(LEARN.less)); has(r.desc, `${SLAB.late}초 뒤`, `${SLAB.slowFor}초`, pc(SLAB.slow), `${SLAB.hold}초`); has(n.desc, `${MEMO.sec}초`, pc(MEMO.weak), pc(MEMO.more), `${MEMO.stun}초`);
    has(s.desc, `${SHELF.sec}초`, `반경 ${SHELF.r}`, pc(SHELF.cut)); expect(s.range).toBe(SHELF.r); has(t.desc, `${TOME.late}초 뒤`, `반경 ${t.size}`, `${TOME.sec}초`, `${TOME.far} 안`, `반경 ${TOME.r}`, `${TOME.aim}초 먼저`, pc(TOME.slow), pc(LEARN.more), pc(LEARN.less));
    for (const x of T.skills) { expect(SKILL_SOUND[x.id], x.id).toBeTruthy(); expect(c.skills.some((q) => q.id === x.id)).toBe(false); }
  });
  it('컴퓨터끼리 모든 스킬을 쓰고, 판이 끊기지 않고, 저장한 판이 똑같이 이어진다', () => {
    const used = new Set<string>(); for (const map of MAP_IDS.slice(0, 2)) { const a = createArena({ hero: 'calix', seed: 4, map, auto: true, teams: { player: ['calix', 'velo', 'lennox'], enemy: ['calix', 'halvar', 'orr'] } } as never) as ArenaState; while (a.b.time < 420 && !a.winner) { stepArena(a); for (const p of a.annals) used.add(p.kind); } expect(a.heroes[0].annal.lines.slice(0, 3)).toEqual([0, 0, 0]); }
    for (const k of ['slab', 'memo', 'band', 'shelf', 'tome', 'ray']) expect(used.has(k), k).toBe(true);
    const go = (a: ArenaState, s: number) => { for (let i = 0; i < s * 30; i++) stepArena(a); }, a = createArena({ hero: 'calix', seed: 5, auto: true } as never) as ArenaState; go(a, 100); const q = fromText(toText(a)); go(a, 20); go(q, 20); expect(q.heroes.map((h) => [h.annal.lines, h.kills])).toEqual(a.heroes.map((h) => [h.annal.lines, h.kills]));
    const o = createArena({ hero: 'velo', seed: 5, auto: true } as never) as ArenaState; go(o, 5); delete (o as Partial<ArenaState>).annals; for (const h of o.heroes) delete (h as Partial<typeof h>).annal; const z = fromText(toText(o)); go(z, 5); expect(z.annals).toEqual([]);
  }, 60000);
});

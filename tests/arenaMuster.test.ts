import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { dangers } from '../src/arena/danger';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { ATTEN, AWARD, BEAM, CHARGE, DOME, DYE, EYE, ICE, MERIT, NAME, RANK, RANKS, VEIL, VOLLEY, crosses, dyed, musterWord, rankOf, veilsOf } from '../src/arena/muster';
import { toDummies } from '../src/arena/practice';
import { addUnit, bodyOf, cast, dist, hurt, kindOf, seen, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';

/** 하겐·이바르 */
const NEW = ['hagen', 'ivar'] as const;
const run = (a: ArenaState, sec: number) => { const to = a.b.time + sec - 1e-6; while (a.b.time < to && !a.winner) stepArena(a); };
/** 내 영웅 곁 70 에 적 하나, 나머지는 멀리. 스스로 움직이거나 치지 않는다 */
const duo = (me: HeroKey, foe: HeroKey = 'halvar', extra: Partial<Parameters<typeof createArena>[0]> = {}) => {
  const a = createArena({ hero: me, seed: 9, map: 'glacia', teams: { player: [me, 'velo', 'lennox'], enemy: [foe, 'orr', 'velo'] }, ...extra } as never); run(a, 0.2);
  a.nextWave = 1e9; for (const c of a.camps) c.at = 1e9; a.b.units = a.b.units.filter((u) => ['hero', 'tower', 'core'].includes(kindOf(a, u)));
  for (const t of a.b.units) t.cooldown = 1e9; const h = a.heroes[0]; for (const o of a.heroes) { o.ai = false; o.move = { x: 0, y: 0 }; o.attack = false; o.gold = 0; } for (const o of a.heroes) grown(a, o); run(a, 0.1);
  const at = (n: number, x: number, y: number) => { const v = bodyOf(a, a.heroes[n])!; v.pos = { x, y }; v.cooldown = 1e9; return v; };
  const u = bodyOf(a, h)!, s = openSpot({ x: 1950, y: MAP_H / 2 }, u.pos); u.pos = { ...s }; u.cooldown = 1e9; u.facing = u.turretAngle = 0;
  const mates = [at(1, s.x - 900, s.y), at(2, s.x - 900, s.y + 150)], v = at(3, s.x + 70, s.y), far = [at(4, s.x + 900, s.y), at(5, s.x + 900, s.y + 150)];
  for (const o of a.heroes) { o.rushUntil = 0; o.boosts = []; } run(a, 0.12); return { a, h, u, s, v, mates, far, foe: a.heroes[3] };
};
const FULL = 90000;
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', kind: 'melee' | 'beast' = 'melee') => { const t = addUnit(a, 'ug_shield', side, 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp: 0, rage: null } : {}) } as never, { hp: FULL, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; if (kind === 'beast') { t.slowFactor = 0; t.slowUntil = 1e9; } return t; };
/** 그동안 한 번에 가장 크게 잃은 체력 */
const dealt = (a: ArenaState, t: { hp: number }, sec: number) => { const to = a.b.time + sec - 1e-6; let top = 0; while (a.b.time < to) { const was = t.hp; stepArena(a); top = Math.max(top, was - t.hp); } return top; };
/** 한 번 때려 잃은 체력 */
const once = (a: ArenaState, t: { hp: number } & Parameters<typeof hurt>[1], n: number, from: Parameters<typeof hurt>[3]) => { const w = t.hp; hurt(a, t, n, from); return w - t.hp; };

describe('하겐', () => {
  it('공은 평타 20%, 스킬 15%, 다른 적 3%씩 차고, 가득 차면 훈장이 되어 셋까지 모인다. 건물은 세지 않는다', () => {
    const { a, h, u, v, s } = duo('hagen'); v.stats.maxHp = v.hp = FULL; const t = troop(a, s.x + 90, s.y + 40), M = h.muster, me = { hero: h.id, uid: u.uid }; hurt(a, v, 10, { ...me, basic: true }); expect(M.merit).toBeCloseTo(MERIT.swing, 6); hurt(a, v, 10, me); expect(M.merit).toBeCloseTo(MERIT.swing + MERIT.art, 6); hurt(a, t, 10, me); expect(M.merit).toBeCloseTo(MERIT.swing + MERIT.art + MERIT.mob, 6);
    const w = M.merit, tw = a.b.units.find((q) => q.side === 'enemy' && kindOf(a, q) === 'tower')!; hurt(a, tw, 10, { ...me, basic: true }); expect(M.merit).toBe(w); hurt(a, v, 10, { hero: 1, uid: null }); expect(M.merit).toBe(w);
    for (let i = 0; i < 40; i++) hurt(a, v, 1, { ...me, basic: true }); expect(M.medals).toBe(MERIT.max); expect(M.merit).toBe(0); expect(musterWord(a, u)).toBe(`훈장 ${MERIT.max}`);
  });
  it('훈장이 없으면 쓸 수 없고, 하나를 써서 가까운 우리 영웅과 병사 넷을 한 계급 올린다. 새 몸은 생기지 않는다', () => {
    const { a, h, u, s, mates } = duo('hagen'); expect(cast(a, h, 2, s)).toBe(false); expect(h.cds[2]).toBe(0); mates[0].pos = { x: s.x - 60, y: s.y }; mates[0].hp *= 0.5; const l = Array.from({ length: 6 }, (_, i) => { const t = troop(a, s.x - 40 - 12 * i, s.y + 50, 'player'); t.hp = FULL / 2; return t; }), n = a.b.units.length;
    h.muster.medals = 2; const was = mates[0].hp; expect(cast(a, h, 2, s)).toBe(true); expect(h.muster.medals).toBe(1); expect(a.b.units.length).toBe(n); expect(rankOf(a, mates[0])).toBe(1); expect(rankOf(a, u)).toBe(0); expect(l.filter((t) => rankOf(a, t) === 1).length).toBe(AWARD.n); expect(mates[0].hp - was).toBeGreaterThan(mates[0].stats.maxHp * AWARD.heal * 0.9); expect(l[0].hp).toBeGreaterThan(FULL / 2 + FULL * AWARD.mend * 0.9); expect(musterWord(a, mates[0])).toBe('상병');
    h.cds[2] = 0; cast(a, h, 2, s); h.cds[2] = 0; h.muster.medals = 2; cast(a, h, 2, s); expect(rankOf(a, mates[0])).toBe(3); h.cds[2] = 0; cast(a, h, 2, s); expect(rankOf(a, mates[0])).toBe(RANK.max); expect(musterWord(a, mates[0])).toBe(RANKS[3]); run(a, AWARD.sec + 0.1); expect(rankOf(a, mates[0])).toBe(0); expect(musterWord(a, mates[0])).toBe('');
  });
  it('곁에 우리 영웅이 없으면 하겐 자신이 오르고, 계급은 병사의 피해와 버티는 힘을 바꾼다', () => {
    const { a, h, u, v, s } = duo('hagen'); v.stats.maxHp = v.hp = FULL; const t = troop(a, s.x - 40, s.y + 40, 'player'), e = troop(a, s.x + 200, s.y), plain = [once(a, v, 100, { hero: null, uid: t.uid }), once(a, t, 100, { hero: null, uid: e.uid })]; h.muster.medals = 1; cast(a, h, 2, s); expect(rankOf(a, u)).toBe(1); expect(rankOf(a, t)).toBe(1);
    expect(once(a, v, 100, { hero: null, uid: t.uid }) / plain[0]).toBeCloseTo(1 + RANK.hit, 2); expect(once(a, t, 100, { hero: null, uid: e.uid }) / plain[1]).toBeCloseTo(1 - RANK.cut, 2);
  });
  it('집중 사격: 0.2초에 후려치고, 0.5초 뒤부터 포탄 셋이 점점 멀리 떨어진다', () => {
    const { a, h, v, s, far } = duo('hagen'); for (const q of [v, far[0]]) q.stats.maxHp = q.hp = FULL; far[0].pos = { x: s.x + VOLLEY.at[2], y: s.y }; cast(a, h, 0, { x: s.x + 200, y: s.y }); run(a, VOLLEY.late - 0.06); expect(v.hp).toBe(FULL); const hit = dealt(a, v, 0.12); expect(hit).toBeGreaterThan(0); expect(v.slowFactor).toBeCloseTo(1 - VOLLEY.slow, 5); expect(far[0].hp).toBe(FULL);
    const e = a.musters.find((p) => p.kind === 'volley')!; expect(e.falls.length).toBe(VOLLEY.n); expect(HEROES.hagen.skills[0].hits).toBe(VOLLEY.n + 1); const shell = dealt(a, v, VOLLEY.first - VOLLEY.late); expect(hit / shell).toBeGreaterThan(VOLLEY.mul * 0.9); expect(hit / shell).toBeLessThan(VOLLEY.mul * 1.12); run(a, 0.4); expect(far[0].hp).toBeLessThan(FULL);
  });
  it('돌격 구령: 뛰어들어 0.3초 뒤 묶고, 들은 영웅과 병사가 빨라진다', () => {
    const { a, h, u, v, s, mates } = duo('hagen'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 200, y: s.y }; mates[0].pos = { x: s.x - 200, y: s.y }; mates[1].pos = { x: s.x - CHARGE.r - 60, y: s.y }; const t = troop(a, s.x - 60, s.y + 40, 'player'); run(a, 0.1); expect(cast(a, h, 1, v.pos)).toBe(true); expect(dist(u.pos, s)).toBeGreaterThan(120); run(a, CHARGE.late - 0.06); expect(stunned(a, v)).toBe(false); run(a, 0.12); expect(stunned(a, v)).toBe(true); expect(v.hp).toBeLessThan(FULL);
    const on = (i: number) => a.heroes[i].boosts.some((b) => b.id === 'charge-call'); expect([on(0), on(1), on(2), on(3)]).toEqual([true, true, false, false]); expect(a.info.get(t.uid)!.calledUntil).toBeGreaterThan(a.b.time + 3); run(a, 0.6); expect(stunned(a, v)).toBe(false);
  });
  it('전원 차렷: 0.4초 뒤 모두 한 계급 오르고, 쓰러질 피해를 한 번만 버틴다', () => {
    const { a, h, u, v, s, mates, foe } = duo('hagen'); v.stats.maxHp = v.hp = FULL; mates[0].pos = { x: s.x - 150, y: s.y }; mates[0].hp *= 0.5; const t = troop(a, s.x - 60, s.y + 40, 'player'), was = mates[0].hp; cast(a, h, 3, s); run(a, ATTEN.late - 0.06); expect(rankOf(a, u)).toBe(0); run(a, 0.12); for (const q of [u, mates[0], t]) expect(rankOf(a, q)).toBe(1); expect(rankOf(a, mates[1])).toBe(0); expect(v.hp).toBeLessThan(FULL); expect(v.slowFactor).toBeCloseTo(1 - ATTEN.slow, 5); expect(mates[0].hp - was).toBeGreaterThan(mates[0].stats.maxHp * ATTEN.heal * 0.85); expect(musterWord(a, mates[0])).toBe('상병 · 버티기');
    const from = { hero: foe.id, uid: foe.uid }; hurt(a, mates[0], 1e7, from); expect(mates[0].hp / mates[0].stats.maxHp).toBeCloseTo(ATTEN.save, 2); expect(musterWord(a, mates[0])).toBe('상병'); hurt(a, mates[0], 1e7, from); expect(bodyOf(a, a.heroes[1])).toBeFalsy();
    // 계급을 단 이가 쓰러졌으니 이름을 부른다
    expect(h.muster.merit).toBeGreaterThanOrEqual(NAME.merit); expect(h.boosts.some((b) => b.id === 'name')).toBe(true); expect(a.musters.some((p) => p.kind === 'name')).toBe(true);
  });
  it('쓰러져도 훈장은 남고, 연습 판에서 자리를 되돌리면 펼쳐 둔 것이 걷힌다', () => {
    const { a, h, u, foe } = duo('hagen'); h.muster.medals = 2; cast(a, h, 3, u.pos); hurt(a, u, 1e7, { hero: foe.id, uid: foe.uid }); expect(h.muster.medals).toBe(2); expect(a.musters.filter((p) => p.kind !== 'name').every((p) => p.gone)).toBe(true);
    const P = duo('ivar', 'halvar', { practice: true } as never); cast(P.a, P.h, 0, { x: P.s.x + 200, y: P.s.y }); run(P.a, 0.5); expect(veilsOf(P.a, P.h).length).toBe(1); toDummies(P.a); expect(veilsOf(P.a, P.h).length).toBe(0);
  });
});

describe('이바르', () => {
  it('오로라: 겨눈 쪽을 가로질러 펼쳐지고, 닿은 적은 느려지고 세 번 타며 물든다. 비켜선 적은 멀쩡하다', () => {
    const { a, h, s, v, far } = duo('ivar'); for (const q of [v, far[0]]) q.stats.maxHp = q.hp = FULL; const c = { x: s.x + 250, y: s.y }; v.pos = { x: c.x, y: c.y + 110 }; far[0].pos = { x: c.x + 80, y: c.y }; expect(cast(a, h, 0, c)).toBe(true); const p = a.musters[0]; expect(Math.abs(p.to.x - p.pos.x)).toBeLessThan(1); expect(Math.abs(p.to.y - p.pos.y)).toBeCloseTo(VEIL.half * 2, 3); expect(HEROES.ivar.skills[0].size).toBe(VEIL.half);
    run(a, VEIL.late - 0.06); expect(v.hp).toBe(FULL); const hit = dealt(a, v, 0.12); expect(hit).toBeGreaterThan(0); expect(v.slowFactor).toBeCloseTo(1 - VEIL.slow, 5); expect(dyed(a, v, 'player')).toBe(true); expect(musterWord(a, v)).toBe('물듦'); v.pos = { x: c.x + 150, y: c.y + 110 }; let burns = 0, was = v.hp; const to = a.b.time + 1.9; while (a.b.time < to) { stepArena(a); if (v.hp < was - 0.5) burns++; was = v.hp; } expect(burns).toBe(VEIL.burns); expect(far[0].hp).toBe(FULL);
    run(a, DYE.sec - 1.6); expect(dyed(a, v)).toBe(false); v.pos = { x: c.x, y: c.y }; run(a, 0.05); expect(dyed(a, v)).toBe(true); run(a, VEIL.sec); expect(veilsOf(a, h).length).toBe(0);
  });
  it('물든 적은 멀리 있어도 우리 편에게 보인다', () => {
    const { a, h, s, v } = duo('ivar'); v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 0, v.pos); run(a, 0.5); v.pos = { x: s.x + 1500, y: s.y }; run(a, 0.3); expect(seen(a, 'player', v)).toBe(true); run(a, DYE.sec); expect(dyed(a, v)).toBe(false); expect(seen(a, 'player', v)).toBe(false);
  });
  it('극야의 눈: 장막 곁에서 사거리가 늘고, 장막 너머로 쏜 평타는 더 아프고 물들인다', () => {
    expect(crosses({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 })).toBe(true); expect(crosses({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 })).toBe(false);
    const go = (veil: boolean) => { const { a, h, u, s, v } = duo('ivar'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 190, y: s.y }; const r = u.stats.attackRange; if (veil) { cast(a, h, 0, { x: s.x + 110, y: s.y }); run(a, 0.5); expect(u.stats.attackRange / r).toBeCloseTo(1 + EYE.range, 2); expect(dyed(a, v)).toBe(false); } else run(a, 0.5); u.cooldown = 0; h.attack = true; const d = dealt(a, v, 1.1); expect(dyed(a, v)).toBe(veil); return d; }; const plain = go(false); expect(plain).toBeGreaterThan(0); expect(go(true) / plain).toBeCloseTo(1 + EYE.through, 1);
  });
  it('등대 불빛: 한쪽 끝에서 다른 끝까지 쓸며 한 번씩 맞히고, 물든 적은 더 다치고 묶인다', () => {
    const go = (wet: boolean) => { const { a, h, s, v } = duo('ivar'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; if (wet) { cast(a, h, 0, v.pos); run(a, 2.2); for (const p of a.musters) p.gone = a.b.time; } const w = v.hp; expect(cast(a, h, 1, v.pos)).toBe(true); run(a, BEAM.late + 0.05); expect(w - v.hp).toBeLessThan(1); let hits = 0, was = v.hp, held = false, sum = 0; const to = a.b.time + BEAM.sec + 0.2; while (a.b.time < to) { stepArena(a); if (v.hp < was - 0.5) { hits++; sum += was - v.hp; } was = v.hp; held ||= stunned(a, v); } expect(hits).toBe(1); expect(held).toBe(wet); return sum; };
    expect(go(true) / go(false)).toBeCloseTo(1 + BEAM.more, 1);
  });
  it('고드름: 물든 영웅을 찾아가 떨어지고, 없으면 고른 자리에 흩어진다', () => {
    const { a, h, s, v } = duo('ivar'); v.stats.maxHp = v.hp = FULL; v.pos = { x: s.x + 250, y: s.y }; cast(a, h, 2, { x: s.x + 200, y: s.y }); run(a, 1.35); const e = a.musters.find((p) => p.kind === 'ice')!; expect(e.falls.length).toBe(ICE.n); expect(HEROES.ivar.skills[2].hits).toBe(ICE.n); expect(e.falls.every((f) => dist(f, e.pos) <= HEROES.ivar.skills[2].size)).toBe(true); expect(new Set(e.falls.map((f) => Math.round(f.x))).size).toBeGreaterThan(3);
    cast(a, h, 0, v.pos); run(a, 0.5); v.pos = { x: s.x + 500, y: s.y + 100 }; h.cds[2] = 0; cast(a, h, 2, { x: s.x + 200, y: s.y }); run(a, 1.35); const q = a.musters.filter((p) => p.kind === 'ice').at(-1)!; expect(q.falls.every((f) => dist(f, v.pos) < 2)).toBe(true);
  });
  it('하늘이 내려앉는 밤: 0.6초 뒤 닫혀 0.5초마다 다치고, 테에 닿으면 얼고, 끝에 3.5배로 다친다', () => {
    const { a, h, s, v, far } = duo('ivar'); v.stats.armor = 0; for (const q of [v, far[0]]) q.stats.maxHp = q.hp = FULL; const c = { x: s.x + 300, y: s.y }, R = HEROES.ivar.skills[3].size; v.pos = { ...c }; far[0].pos = { x: c.x + R, y: c.y }; expect(HEROES.ivar.skills[3].hits).toBe(DOME.sec / DOME.every); cast(a, h, 3, c); run(a, DOME.late - 0.06); expect(stunned(a, far[0])).toBe(false); expect(v.hp).toBe(FULL); run(a, 0.12); expect(stunned(a, far[0])).toBe(true); expect(dyed(a, far[0])).toBe(true); expect(stunned(a, v)).toBe(false); expect(v.slowFactor).toBeCloseTo(1 - DOME.slow, 5);
    const l: number[] = []; let was = v.hp; const to = a.b.time + DOME.sec + 0.2; while (a.b.time < to) { stepArena(a); if (v.hp < was - 0.5) l.push(was - v.hp); was = v.hp; } expect(l.length).toBe(DOME.sec / DOME.every); expect(l.at(-1)! / l[0]).toBeCloseTo(DOME.fall, 1); expect(DOME.again).toBeGreaterThan(DOME.freeze);
  });
  it('적의 것은 위험 자리로 뜨고, 이바르가 쓰러지면 걷힌다', () => {
    const e = duo('velo', 'ivar'), z = () => dangers(e.a, e.u.pos); cast(e.a, e.foe, 0, e.u.pos); run(e.a, 0.5); expect(z().some((d) => d.to)).toBe(true); expect(dyed(e.a, e.u, 'enemy')).toBe(true); cast(e.a, e.foe, 3, e.u.pos); run(e.a, 1); expect(z().length).toBeGreaterThan(1); hurt(e.a, bodyOf(e.a, e.foe)!, 1e7, { hero: 0, uid: e.u.uid }); run(e.a, 0.1); expect(z().length).toBe(0);
    const g = duo('velo', 'hagen'); cast(g.a, g.foe, 0, g.u.pos); run(g.a, 0.3); expect(dangers(g.a, g.u.pos).length).toBeGreaterThan(0);
  });
});

describe('하겐·이바르: 글과 소리, 컴퓨터', () => {
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), [H, I] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(H.blurb, `${NAME.r} 안`, `${NAME.sec}초`, p(NAME.atk), p(NAME.merit)); has(H.skills[0].desc, `${VOLLEY.late}초`, `${VOLLEY.reach} 안`, `${VOLLEY.mul}배`, `${VOLLEY.slowFor}초`, p(VOLLEY.slow), `${VOLLEY.first}초`, `${VOLLEY.every}초`, `반경 ${VOLLEY.r}`);
    has(H.skills[1].desc, `${CHARGE.late}초`, `반경 ${H.skills[1].size}`, `${CHARGE.stun}초`, `반경 ${CHARGE.r}`, `${CHARGE.sec}초`, p(CHARGE.speed), p(CHARGE.aspd)); has(H.skills[2].desc, `${AWARD.far} 안`, '넷까지', `${AWARD.sec}초`, `공격력이 ${p(RANK.atk)}`, `피해가 ${p(RANK.taken)}`, `피해가 ${p(RANK.hit)}`, `피해가 ${p(RANK.cut)}`, p(AWARD.heal), p(AWARD.mend), p(MERIT.swing), p(MERIT.art), p(MERIT.mob), ...RANKS.slice(1)); expect(AWARD.n).toBe(4); expect(H.skills[2].range).toBe(AWARD.far);
    has(H.skills[3].desc, `${ATTEN.late}초`, `반경 ${ATTEN.r}`, `${ATTEN.slowFor}초`, p(ATTEN.slow), `반경 ${H.skills[3].size}`, p(ATTEN.heal), `${ATTEN.sec}초`, p(ATTEN.save), `공격력이 ${p(ATTEN.atk)}`, p(ATTEN.aspd), `피해가 ${p(ATTEN.taken)}`);
    has(I.blurb, `${EYE.r} 안`, p(EYE.range), p(EYE.through)); has(I.skills[0].desc, `길이 ${VEIL.half * 2}`, `${VEIL.sec}초`, `${VEIL.slowFor}초`, p(VEIL.slow), `${VEIL.every}초마다`, '세 번', p(VEIL.burn), `${DYE.sec}초`, `${VEIL.again}초가 지나야`); has(I.skills[1].desc, `${BEAM.late}초`, `${BEAM.sec}초`, p(BEAM.more), `${BEAM.stun}초`); expect(I.skills[1].size).toBe(Math.round(BEAM.arc * 180 / Math.PI));
    has(I.skills[2].desc, `${ICE.late}초`, `${ICE.every}초`, '여섯', `${ICE.seek} 안`, `반경 ${ICE.r}`, `${ICE.slowFor}초`, p(ICE.slow)); has(I.skills[3].desc, `${DOME.late}초`, '여섯', `${DOME.sec}초`, p(DOME.slow), `${DOME.every}초마다`, `${DOME.freeze}초 동안`, `${DOME.again}초 뒤`, `${DOME.fall}배`);
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['hagen', 'ivar', 'velo'], enemy: ['ivar', 'hagen', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다. 예전에 적은 판도 읽힌다', () => {
    const play = () => createArena({ hero: 'hagen', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => { const i = a.info.get(u.uid); return [u.uid, u.hp, u.pos.x, u.pos.y, i?.rank, i?.dye, i?.salute, i?.calledUntil]; }), a.musters, a.heroes.map((h) => [h.muster, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
    const o = createArena({ hero: 'velo', seed: 5, auto: true, teams: { player: ['velo', 'lennox', 'orr'], enemy: ['halvar', 'orr', 'velo'] } } as never); run(o, 20); delete (o as Partial<ArenaState>).musters; for (const h of o.heroes) delete (h as Partial<typeof h>).muster; const q = fromText(toText(o)); run(q, 10); expect(q.musters).toEqual([]); expect(q.heroes.every((h) => h.muster.medals === 0)).toBe(true);
  }, 120000);
  it('여러 전장과 규칙에서 컴퓨터가 여덟 스킬을 모두 쓰고, 훈장을 달아 주고, 물든 적을 비춘다', () => {
    const used = new Set<string>(), met = new Set<number>(); let awards = 0, beams = 0, lit = 0, most = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'hagen', seed: 300 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams });
      while (a.b.time < 420 && !a.winner) { stepArena(a); for (const h of a.heroes) { const u = bodyOf(a, h); expect(Number.isFinite(u?.pos.x ?? 0)).toBe(true); if (u) most = Math.max(most, rankOf(a, u)); }
        for (const p of a.musters) { used.add(p.kind); if (p.kind === 'beam' && !p.gone && a.b.time >= p.until - 0.02 && !met.has(-p.id - i * 1e6)) { met.add(-p.id - i * 1e6); beams++; if (p.uids.length) lit++; } if (met.has(p.id + i * 1e6)) continue; met.add(p.id + i * 1e6); if (p.kind === 'award') awards++; } } });
    for (const k of ['volley', 'charge', 'award', 'atten', 'name', 'veil', 'beam', 'ice', 'dome']) expect(used, k).toContain(k); expect(awards).toBeGreaterThan(10); expect(most).toBeGreaterThan(1); expect(lit / beams).toBeGreaterThan(0.4);
    console.log(JSON.stringify({ awards, beams, lit, most }));
  }, 400000);
});

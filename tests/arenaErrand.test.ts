import { grown } from './calmArena';
import { describe, expect, it } from 'vitest';
import { SKILL_SOUND } from '../src/arena/audio';
import { skillNow } from '../src/arena/dread';
import { dangers } from '../src/arena/danger';
import { CHIME, DIAL, FLARE, FLOCK, HOURS, LIT, MAIL, NOON, NOTE, POD, POINT, REPLY, SNEEZE, WIND, canPoint, dialOf, errandWord, halted, inWedge, lit, noted } from '../src/arena/errand';
import { HEROES, type HeroKey } from '../src/arena/heroes';
import { openSpot } from '../src/arena/links';
import { MAP_H, MAP_IDS } from '../src/arena/map';
import { RULE_KEYS } from '../src/arena/modes';
import { toDummies } from '../src/arena/practice';
import { addUnit, autoAim, bodyOf, cast, dist, hurt, kindOf, stunned, type ArenaState } from '../src/arena/rules';
import { createArena, stepArena } from '../src/arena/sim';
import { fromText, pack, toText, unpack } from '../src/arena/snapshot';

/** 메리디아·누비 */
const NEW = ['meridia', 'nubi'] as const;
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
const FULL = 90000, BIG = 9000;
const troop = (a: ArenaState, x: number, y: number, side: 'player' | 'enemy' = 'enemy', kind: 'melee' | 'beast' = 'melee') => { const t = addUnit(a, 'ug_shield', side, 'enemyAI', { x, y }, { kind, hero: null, armor: 0, xp: 0, gold: 0, splash: 0, lane: 0, road: 0, ...(kind === 'beast' ? { camp: 0, rage: null } : {}) } as never, { hp: FULL, atk: 0, cd: 9, range: 10, speed: 0, body: 8 }); t.stats.moveSpeed = 0; if (kind === 'beast') { t.slowFactor = 0; t.slowUntil = 1e9; } return t; };

describe('메리디아: 해시계와 볕, 종', () => {
  it('해시계: 0.3초 뒤 서서 열두 시부터 시계 방향으로 돌고, 볕이 닿은 적만 탄다. 볕을 받은 우리 영웅은 빨라진다', () => {
    const { a, h, s, v, mates } = duo('meridia'), at = { x: s.x + 70, y: s.y }; v.stats.maxHp = v.hp = BIG; v.pos = { x: at.x + 90, y: at.y }; expect(cast(a, h, 0, at)).toBe(true); const p = dialOf(a, h)!; run(a, 0.5); expect(p.dir).toBeCloseTo(NOON + (0.2 / DIAL.turn) * Math.PI * 2, 1); expect(v.hp).toBe(BIG);
    run(a, 1); expect(v.hp).toBeLessThan(BIG); expect(lit(a, v, 'player')).toBe(true); expect(errandWord(a, v)).toBe('볕'); run(a, 1.05); const hp = v.hp; expect(lit(a, v)).toBe(false); run(a, 1); expect(v.hp).toBeGreaterThanOrEqual(hp);
    mates[0].pos = { x: at.x, y: at.y + 6 }; run(a, 0.1); expect(a.heroes[1].boosts.some((b) => b.id === 'sunny')).toBe(true); expect(LIT.own).toBeLessThan(2);
  });
  it('다시 누르면 바늘이 고른 쪽까지 시계 방향으로 돌아가 멈추고 더 뜨겁다. 새 해시계의 대기는 따로 흐른다', () => {
    const { a, h, s, v } = duo('meridia'), at = { x: s.x + 60, y: s.y }; v.stats.maxHp = v.hp = BIG; v.pos = { x: at.x - 90, y: at.y }; cast(a, h, 0, at); const full = h.cds[0]; run(a, 0.45); expect(h.cds[0]).toBeLessThan(0.4); run(a, 0.3); expect(canPoint(a, h)).toBe(true); expect(skillNow(a, h, 0).range).toBeGreaterThan(600); expect(h.errand.wait!).toBeGreaterThan(full - 1.5);
    const q = autoAim(a, h, 0); expect(dist(q, v.pos)).toBeLessThan(1); expect(cast(a, h, 0, q)).toBe(true); expect(h.cds[0]).toBeCloseTo(POINT.again, 1); const p = dialOf(a, h)!; run(a, 1); expect(a.errands.filter((x) => x.kind === 'dial').length).toBe(1); expect(halted(a, p)).toBe(true); expect(inWedge(p.pos, p.dir, 0.05, p.r, v)).toBe(true);
    const was = v.hp; run(a, DIAL.every * 2 + 0.05); const hot = was - v.hp; expect(hot).toBeGreaterThan(0); const dir = p.dir; run(a, 0.5); expect(p.dir).toBe(dir); run(a, 1.6); expect(p.dir).not.toBe(dir); run(a, 5); expect(dialOf(a, h)).toBeNull(); expect(h.cds[0]).toBeGreaterThan(0.1); expect(h.errand.wait).toBeNull();
  });
  it('한 바퀴가 차면 종이 울려 우리 영웅은 낫고 적은 다친다. 태엽을 감으면 더 자주 울린다', () => {
    const { a, h, s, u, v } = duo('meridia'), at = { x: s.x + 60, y: s.y }; v.stats.maxHp = v.hp = BIG; u.hp = u.stats.maxHp * 0.4; cast(a, h, 0, at); const p = dialOf(a, h)!; run(a, DIAL.late + DIAL.turn - 0.1); expect(p.n).toBe(0); const hp = u.hp, w = v.hp; run(a, 0.2); expect(p.n).toBe(1); expect(u.hp - hp).toBeGreaterThan(u.stats.maxHp * CHIME.heal * 0.8); expect(w - v.hp).toBeGreaterThan(p.dmg * CHIME.mul * 0.4);
    const g = duo('meridia'); g.v.stats.maxHp = g.v.hp = BIG; cast(g.a, g.h, 0, { x: g.s.x + 60, y: g.s.y }); const q = dialOf(g.a, g.h)!; run(g.a, 0.35); cast(g.a, g.h, 2, g.u.pos); run(g.a, WIND.sec); expect(q.n).toBeGreaterThanOrEqual(2);
  });
  it('한낮: 0.5초 뒤 내리꽂히고, 볕에 든 적은 절반 더 다친다. 평타도 볕에 든 적에게 더 아프다', () => {
    const hit = (first: boolean) => { const { a, h, v } = duo('meridia'); v.stats.maxHp = v.hp = BIG; if (first) a.info.get(v.uid)!.lit = { until: 1e9, side: 'player' }; cast(a, h, 1, v.pos); run(a, FLARE.late - 0.1); expect(v.hp).toBe(BIG); run(a, 0.2); expect(lit(a, v)).toBe(true); return BIG - v.hp; }; expect(hit(true) / hit(false)).toBeCloseTo(1 + FLARE.more, 1);
    const swing = (on: boolean) => { const { a, h, u, v } = duo('meridia'); v.stats.maxHp = v.hp = BIG; v.pos = { x: u.pos.x + 90, y: u.pos.y }; if (on) a.info.get(v.uid)!.lit = { until: 1e9, side: 'player' }; h.critAcc = 0; h.attack = true; u.cooldown = 0; run(a, 0.75); return BIG - v.hp; }; expect(swing(true) / swing(false)).toBeCloseTo(1 + LIT.more, 1);
  });
  it('열두 번의 정오: 열두 시부터 차례로 치고, 이미 친 쪽으로 옮기면 피한다. 다 치고 나면 판이 터진다', () => {
    const go = (dodge: boolean) => { const { a, h, s, v } = duo('meridia'), c = { x: s.x + 200, y: s.y }; v.stats.maxHp = v.hp = BIG; const put = (w: number) => { v.pos = { x: c.x + Math.cos(w) * 150, y: c.y + Math.sin(w) * 150 }; }; put(NOON + Math.PI / 6 * 1); cast(a, h, 3, c); const p = a.errands.find((x) => x.kind === 'hours')!; run(a, HOURS.late - 0.1); expect(v.hp).toBe(BIG); let n = 0;
      while (a.b.time < p.at + HOURS.every * 11 + 0.2) { const was = v.hp; if (dodge) put(NOON + Math.PI / 6 * (p.n <= 1 ? 6 : 0.1 + Math.max(0, p.n - 3))); stepArena(a); if (v.hp < was) n++; } const w = v.hp; run(a, HOURS.last + 0.1); return { n, boom: w - v.hp, p }; };
    const stay = go(false), dodge = go(true); expect(stay.n).toBeGreaterThanOrEqual(1); expect(stay.n).toBeLessThanOrEqual(3); expect(dodge.n).toBe(0); expect(stay.boom).toBeGreaterThan(stay.p.dmg); expect(stay.p.n).toBe(HOURS.n + 1);
  });
});

describe('누비: 홀씨 떼와 꽃가루', () => {
  it('떼는 하나뿐이고 새 몸이 생기지 않는다. 적 위에서 다치게 하고 표시를 남기며 꽃가루를 모은다', () => {
    const { a, h, v } = duo('nubi'), n = a.b.units.length; v.stats.maxHp = v.hp = BIG; const f = h.errand.flock!; f.pollen = 0; expect(f.mode).toBe('home'); cast(a, h, 0, v.pos); run(a, 0.3); expect(f.mode).toBe('stay'); expect(f.uid).toBe(v.uid); expect(v.hp).toBeLessThan(BIG); expect(noted(a, v)).toBe(true); expect(errandWord(a, v)).toContain('받는 이'); const p = f.pollen; expect(p).toBeCloseTo(FLOCK.hero, 2);
    v.pos = { x: v.pos.x + 60, y: v.pos.y }; run(a, 1); expect(f.pollen).toBeCloseTo(p + FLOCK.hero * 2, 1); expect(Math.hypot(f.x - v.pos.x, f.y - v.pos.y)).toBeLessThan(5); run(a, FLOCK.sec + 0.6); expect(f.mode).toBe('home'); expect(a.b.units.length).toBe(n);
  });
  it('우리 영웅에게 닿으면 모은 만큼 낫게 하고 비운다. 가득 찼으면 공격력도 오른다', () => {
    const give0 = (pollen: number) => { const { a, h, s, mates } = duo('nubi'), m = mates[0]; m.pos = { x: s.x - 80, y: s.y }; m.hp = m.stats.maxHp * 0.3; run(a, 0.05); const hp = m.hp; h.errand.flock!.pollen = pollen; cast(a, h, 0, m.pos); run(a, 0.35); expect(h.errand.flock!.pollen).toBeLessThan(0.02); return { k: (m.hp - hp) / m.stats.maxHp, up: a.heroes[1].boosts.some((b) => b.id === 'mail') }; };
    const none = give0(0), all = give0(1); expect(none.k).toBeGreaterThan(MAIL.least * 0.7); expect(all.k).toBeGreaterThan(none.k * 3); expect(all.k).toBeLessThan(MAIL.full * 1.3); expect(none.up).toBe(false); expect(all.up).toBe(true);
  });
  it('받는 이 표시가 붙은 적은 누구에게 맞아도 4% 더 다친다', () => {
    const dmg = (on: boolean) => { const { a, v, u } = duo('nubi'); v.stats.maxHp = v.hp = BIG; if (on) a.info.get(v.uid)!.noteUntil = 1e9; hurt(a, v, 1000, { hero: 1, uid: u.uid }); return BIG - v.hp; }; expect(dmg(true) / dmg(false)).toBeCloseTo(1 + NOTE.more, 3);
  });
  it('씨앗 소포: 0.6초 뒤 떨어지고 싹이 적을 늦춘다. 다친 우리 영웅은 한 번만 약을 챙긴다', () => {
    const { a, h, u, v, s } = duo('nubi'), at = { x: s.x + 40, y: s.y }; v.stats.maxHp = v.hp = BIG; cast(a, h, 1, at); run(a, POD.late - 0.1); expect(v.hp).toBe(BIG); u.hp = u.stats.maxHp * 0.3; run(a, 0.25); expect(v.hp).toBeLessThan(BIG); expect(v.slowUntil).toBeGreaterThan(a.b.time); const got = u.hp / u.stats.maxHp; expect(got).toBeGreaterThan(0.3 + POD.heal * 0.7); const first = v.hp; run(a, 2); expect(v.hp).toBeLessThan(first); 
    // 저절로 낫는 몫은 소포가 없을 때와 견주어 뺀다: 차이는 딱 한 번 몫이어야 한다
    const mend = (c: boolean) => { const e = duo('nubi'); e.v.stats.maxHp = e.v.hp = BIG; if (c) cast(e.a, e.h, 1, { x: e.s.x + 40, y: e.s.y }); run(e.a, POD.late - 0.1); e.u.hp = e.u.stats.maxHp * 0.3; run(e.a, 2.5); return e.u.hp / e.u.stats.maxHp; };
    expect(mend(true) - mend(false)).toBeCloseTo(POD.heal, 3);
  });
  it('재채기 가루: 떼가 있는 자리에서 세 번 묶고, 떼를 보내면 따라간다', () => {
    const { a, h, v } = duo('nubi'); v.stats.maxHp = v.hp = BIG; v.pos = { x: v.pos.x + 200, y: v.pos.y }; cast(a, h, 0, v.pos); run(a, 0.55); cast(a, h, 2, v.pos); let n = 0, was = false; const to = a.b.time + 3.4; while (a.b.time < to) { stepArena(a); const on = stunned(a, v); if (on && !was) n++; was = on; } expect(n).toBe(SNEEZE.n);
  });
  it('하늘 가득한 답장: 0.5초마다 다치고 낫고, 끝에 꽃이 피며 꽃가루가 가득 찬다', () => {
    const { a, h, u, v, s } = duo('nubi'); v.stats.maxHp = v.hp = BIG; h.errand.flock!.pollen = 0; cast(a, h, 3, { x: s.x + 60, y: s.y }); u.hp = u.stats.maxHp * 0.3; run(a, REPLY.late + 0.55); const one = BIG - v.hp; expect(one).toBeGreaterThan(0); run(a, REPLY.sec - 1.2); expect(u.hp).toBeGreaterThan(u.stats.maxHp * 0.36); expect(h.errand.flock!.pollen).toBeLessThan(0.3); const w = v.hp; run(a, 0.8); expect(w - v.hp).toBeGreaterThan(one * (REPLY.bloom - 1)); expect(h.errand.flock!.pollen).toBeGreaterThan(0.95);
  });
  it('쓰러지면 떼는 돌아오고 꽃가루는 남는다. 연습 판에서 자리를 되돌리면 펼쳐 둔 것이 걷힌다', () => {
    const { a, h, u, v } = duo('nubi'); v.stats.maxHp = v.hp = BIG; h.errand.flock!.pollen = 0.6; cast(a, h, 0, v.pos); cast(a, h, 1, v.pos); run(a, 0.8); hurt(a, u, 1e7, { hero: 3, uid: v.uid }); expect(h.errand.flock!.mode).toBe('home'); expect(h.errand.flock!.pollen).toBeGreaterThan(0.55); expect(a.errands.every((p) => p.gone || a.b.time >= p.until)).toBe(true);
    const o = duo('meridia', 'halvar', { practice: true } as never).a, q = o.heroes[0]; cast(o, q, 0, bodyOf(o, q)!.pos); run(o, 0.5); expect(dialOf(o, q)).toBeTruthy(); toDummies(o); expect(dialOf(o, q)).toBeNull(); expect(q.errand.wait).toBeNull();
  });
});

describe('메리디아·누비: 글과 소리, 컴퓨터', () => {
  it('적의 것은 위험 자리로 뜨고, 쓴 이가 쓰러지면 걷힌다', () => {
    for (const k of NEW) { const e = duo('velo', k), z = () => dangers(e.a, e.u.pos); cast(e.a, e.foe, 0, e.u.pos); run(e.a, 0.6); expect(z().length, k).toBeGreaterThan(0); cast(e.a, e.foe, 3, e.u.pos); run(e.a, 1); expect(z().length, k).toBeGreaterThan(1); hurt(e.a, bodyOf(e.a, e.foe)!, 1e7, { hero: 0, uid: e.u.uid }); run(e.a, 0.1); expect(z().length, k).toBe(0); }
  });
  it('설명의 숫자는 규칙의 숫자와 같고, 스킬마다 소리가 있다', () => {
    const has = (t: string, ...w: Array<string | number>) => w.forEach((x) => expect(t, String(x)).toContain(String(x))), [M, N] = NEW.map((k) => HEROES[k]), p = (v: number) => `${Math.round(v * 1000) / 10}%`;
    has(M.blurb, p(CHIME.heal), `${CHIME.mul}배`, p(LIT.more)); has(M.skills[0].desc, `${DIAL.sec}초`, `${DIAL.turn}초`, `${DIAL.every}초마다`, p(LIT.speed), p(LIT.aspd), `${POINT.hold}초`, p(POINT.more)); has(M.skills[1].desc, `${FLARE.late}초`, p(FLARE.more), `${FLARE.lit}초`); has(M.skills[2].desc, `${WIND.sec}초`, `${WIND.fast}배`, p(WIND.speed), p(WIND.aspd));
    has(M.skills[3].desc, `${HOURS.late}초`, `${HOURS.every}초마다`, `${HOURS.slowFor}초`, p(HOURS.slow), `${HOURS.last}초`, `${HOURS.burst}배`, p(HOURS.aspd)); expect(HOURS.n).toBe(12);
    has(N.blurb, `${NOTE.sec}초`, p(NOTE.more)); has(N.skills[0].desc, `${FLOCK.sec}초`, `반경 ${FLOCK.r}`, `${FLOCK.every}초마다`, p(FLOCK.slow), `${MAIL.least * 100}~${p(MAIL.full)}`, `${MAIL.sec}초`, p(MAIL.atk)); expect(N.skills[0].size).toBe(FLOCK.r); has(N.skills[1].desc, `${POD.late}초`, `${POD.sec}초`, p(POD.slow), `${POD.every}초마다`, p(POD.burn), p(POD.heal)); has(N.skills[2].desc, `${SNEEZE.late}초`, `${SNEEZE.every}초마다`, '세 번', `반경 ${N.skills[2].size}`, `${SNEEZE.stun}초`); has(N.skills[3].desc, `${REPLY.late}초`, `${REPLY.sec}초`, `${REPLY.every}초마다`, p(REPLY.slow), p(REPLY.heal), `${REPLY.bloom}배`);
    for (const k of NEW) for (const s of HEROES[k].skills) expect(SKILL_SOUND[s.id], s.id).toBeTruthy();
  });
  const teams = { player: ['meridia', 'nubi', 'velo'], enemy: ['nubi', 'meridia', 'halvar'] } as never;
  it('같은 씨앗은 같은 판이고, 도중에 저장했다 이어도 똑같이 흐른다. 예전에 적은 판도 읽힌다', () => {
    const play = () => createArena({ hero: 'meridia', seed: 77, auto: true, teams }), sig = (a: ArenaState) => JSON.stringify([a.b.units.map((u) => { const i = a.info.get(u.uid); return [u.uid, u.hp, u.pos.x, u.pos.y, i?.lit, i?.noteUntil]; }), a.errands, a.heroes.map((h) => [h.errand, h.cds, h.gold, h.kills])]);
    const a = play(), b = play(); run(a, 200); run(b, 200); expect(sig(b)).toBe(sig(a)); const c = unpack(pack(b)); run(a, 40); run(c, 40); expect(sig(c)).toBe(sig(a));
    const o = createArena({ hero: 'velo', seed: 5, auto: true, teams: { player: ['velo', 'lennox', 'charon'], enemy: ['velo', 'lennox', 'charon'] } }); run(o, 20); delete (o as Partial<ArenaState>).errands; for (const h of o.heroes) delete (h as Partial<typeof h>).errand; const q = fromText(toText(o)); run(q, 10); expect(q.errands).toEqual([]); expect(q.heroes.every((h) => h.errand.wait === null)).toBe(true);
  }, 120000);
  it('여러 전장과 규칙에서 컴퓨터가 여덟 스킬을 모두 쓰고, 바늘을 세우고, 꽃가루를 모아 배달한다', () => {
    const used = new Set<string>(); let halts = 0, mails = 0, rich = 0, rings = 0, sent = 0;
    MAP_IDS.forEach((map, i) => { const a = createArena({ hero: 'meridia', seed: 300 + i, auto: true, map, rule: RULE_KEYS[i % RULE_KEYS.length], teams }), met = new Set<number>(), mode = new Map<number, string>(), held = new Map<number, number>(), tolls = new Map<number, number>();
      while (a.b.time < 420 && !a.winner) { stepArena(a); for (const h of a.heroes) { expect(Number.isFinite(bodyOf(a, h)?.pos.x ?? 0)).toBe(true); const f = h.errand.flock; if (f) { if (f.mode === 'go' && mode.get(h.id) !== 'go') sent++; mode.set(h.id, f.mode); expect(f.pollen).toBeLessThanOrEqual(1); } }
        for (const p of a.errands) { used.add(p.kind); if (p.kind === 'dial') { if (p.hold && held.get(p.id) !== p.hold) halts++; held.set(p.id, p.hold); if (p.n > (tolls.get(p.id) ?? 0)) rings++; tolls.set(p.id, p.n); } if (met.has(p.id)) continue; met.add(p.id); if (p.kind === 'mail') { mails++; if (p.dmg >= 0.5) rich++; } } } });
    for (const k of ['dial', 'flare', 'wind', 'hours', 'pod', 'sneeze', 'reply', 'mail']) expect(used, k).toContain(k); expect(halts).toBeGreaterThan(10); expect(rings).toBeGreaterThan(10); expect(mails).toBeGreaterThan(20); expect(rich / mails).toBeGreaterThan(0.25); expect(sent).toBeGreaterThan(mails);
    console.log(JSON.stringify({ halts, rings, sent, mails, rich }));
  }, 400000);
});

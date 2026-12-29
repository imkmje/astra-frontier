/* 5.194: 칼릭스 (기록지기) — 적 익히기 · 덧쓰는 기록 · 교리 셋 · 스킬 셋 · 천 년의 기록 */
import { describe, it, expect } from 'vitest';
import { castSkill, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { ULT_UNLOCK, castUlt } from '../src/engine/ultimate';
import { damageUnit, killUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { mechanicHint } from '../src/ui/mechanicHint';
import { missions, commanderById } from '../src/data/registry';
import { pairOf } from '../src/data/pairs';
import { CHAIN, ONE, WIDELY, callStudy, fillNotes, inkOf, notesOf, planStudy, studied, studyTarget } from '../src/engine/study';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(level = 10, doctrineId?: string) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'calix', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#8fb4ff', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  step(s, ctx);
  return { s, ctx, at: { x: base.pos.x + 300, y: base.pos.y } };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number, id = 'en_infantry') => {
  const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 50000 - u.stats.maxHp }, { stat: 'armor', op: 'add', value: -u.stats.armor }, { stat: 'maxShield', op: 'add', value: -(u.stats.maxShield ?? 0) }, { stat: 'moveSpeed', op: 'mul', value: -0.98 }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
  u.hp = u.stats.maxHp; u.shield = 0; return u;
};
const mine = (s: BattleState, x: number, y: number, id = 'cx_stele') => { const u = spawnUnit(s, id, 'player', 'player', { x, y }, { type: 'idle' })!; keyedBuff(s, u, 'mute', 1e6, [{ stat: 'attackDamage', op: 'mul', value: -1 }]); return u; };
const lost = (u: UnitState) => u.stats.maxHp - u.hp;
/** by 가 때린 100 이 얼마로 들어갔나 */
const hit = (s: BattleState, ctx: Ctx, u: UnitState, by: UnitState | null) => { const h = u.hp; damageUnit(s, ctx, u, 100, by?.uid ?? null, 99); const d = h - u.hp; u.hp = h; return d; };
const learn = (s: BattleState, e: UnitState) => { s.mechanic.charge = 1; return callStudy(s, e.pos).ok; };
const slot = (s: BattleState, id: string) => { s.resources.ether = 999; const i = s.skills.findIndex((k) => k.skillId === id); s.skills[i].cooldownLeft = 0; return i; };
const KINDS = ['en_infantry', 'en_artillery', 'en_bulwark', 'en_brood', 'en_carapace', 'en_coldHusk'];

describe('칼릭스 (5.194)', () => {
  it('데이터: 파수 기원, 병력 셋, 적 익히기, 천 년의 기록, 관계 셋', () => {
    const c = commanderById.get('calix')!;
    expect([c.name, c.title, c.origin, c.order]).toEqual(['칼릭스', '기록지기', '파수', 68]);
    expect(c.units.map((u) => u.id)).toEqual(['cx_stele', 'cx_ray', 'cx_tower']);
    expect(c.mechanic?.type).toBe('study');
    expect(['dor', 'canon', 'irma'].map((id) => pairOf('calix', id)?.kind)).toEqual(['전우', '숙적', '전우']);
  });
  it('적 익히기: 익힌 종류에게 25% 더 주고 15% 덜 맞는다. 내 병력이 아니면 그대로다', () => {
    const { s, ctx, at } = setup(1); const a = mine(s, at.x, at.y), e = foe(s, at.x + 300, at.y);
    const give = hit(s, ctx, e, a), take = hit(s, ctx, a, e);
    expect(learn(s, e)).toBe(true); expect(studied(s, e.defId)).toBe(true); expect(s.mechanic.charge).toBe(0);
    expect(hit(s, ctx, e, a) / give).toBeCloseTo(1.25, 4); expect(hit(s, ctx, a, e) / take).toBeCloseTo(0.85, 4);
    expect(hit(s, ctx, e, null) / give).toBeCloseTo(1, 4);
  });
  it('같은 종류는 둘레에서 1초 멈칫하고, 충전이 덜 됐거나 적이 없는 곳은 안 된다', () => {
    const { s, at } = setup(1); const e = foe(s, at.x, at.y), n = foe(s, at.x + 150, at.y), far = foe(s, at.x + 420, at.y);
    s.mechanic.charge = 0.5; expect(callStudy(s, e.pos)).toEqual({ ok: false, reason: 'charge' });
    s.mechanic.charge = 1; expect(callStudy(s, { x: at.x, y: at.y + 300 })).toEqual({ ok: false, reason: 'noTarget' });
    expect(callStudy(s, e.pos).ok).toBe(true); expect([e.slowFactor, n.slowFactor, far.slowFactor]).toEqual([0, 0, 1]);
  });
  it('셋까지 기억하고 넘치면 오래된 것부터 잊는다. 겹쳐 있으면 아직 모르는 종류를 먼저 고른다', () => {
    const { s, at } = setup(1); const ids = KINDS.filter((id) => spawnable(s, id)).slice(0, 4); expect(ids.length).toBe(4);
    const es = ids.map((id, i) => foe(s, at.x + i * 200, at.y, id));
    for (const e of es) learn(s, e);
    expect(notesOf(s)!.kinds).toEqual(ids.slice(1)); expect(notesOf(s)!.forgot).toBe(1);
    es[0].pos = { x: es[1].pos.x + 14, y: es[1].pos.y }; expect(studyTarget(s, es[1].pos)).toBe(es[0]);
  });
  it('덧쓰는 기록: 열두 기마다 3%씩, 15%까지. 교리를 고르면 없다', () => {
    const { s, ctx, at } = setup(1); const a = mine(s, at.x, at.y), e = foe(s, at.x + 300, at.y); const base = hit(s, ctx, e, a); learn(s, e);
    for (let i = 0; i < 12; i++) killUnit(s, ctx, foe(s, at.x + 500, at.y + i * 10));
    expect(notesOf(s)!.kills[e.defId]).toBe(12); expect(hit(s, ctx, e, a) / base).toBeCloseTo(1.28, 4);
    notesOf(s)!.kills[e.defId] = 999; expect(inkOf(notesOf(s)!, e.defId)).toBe(0.15);
  });
  it('한 우물 · 두루 읽기: 칸 수와 세기가 바뀐다', () => {
    for (const [doc, p] of [['cx_docOne', ONE], ['cx_docWide', WIDELY]] as const) {
      const { s, ctx, at } = setup(15, doc); const a = mine(s, at.x, at.y), es = KINDS.filter((id) => spawnable(s, id)).slice(0, 6).map((id, i) => foe(s, at.x + 200 + i * 160, at.y, id));
      const last = es[es.length - 1], base = hit(s, ctx, last, a); for (const e of es) learn(s, e);
      expect(notesOf(s)!.kinds.length).toBe(Math.min(p.slots, es.length)); expect(hit(s, ctx, last, a) / base).toBeCloseTo(1 + p.give, 4);
    }
  });
  it('이어 읽기: 익힌 종류가 쓰러지면 곁의 같은 종류가 다친다. 끝없이 번지지는 않는다', () => {
    const { s, ctx, at } = setup(15, 'cx_docChain'); const e = foe(s, at.x, at.y); learn(s, e);
    const n = foe(s, at.x + 80, at.y), far = foe(s, at.x + 400, at.y), weak = foe(s, at.x + 60, at.y + 30), past = foe(s, at.x + 185, at.y); weak.hp = 10;
    killUnit(s, ctx, e); expect(lost(n)).toBeCloseTo(CHAIN.damage, 0); expect(lost(far)).toBe(0); expect(weak.hp).toBeLessThanOrEqual(0); expect(lost(past)).toBe(0);
  });
  it('탁본: 익힌 종류는 더 아프다 · 주석: 큰 적과 곁의 같은 종류가 더 아프다', () => {
    const { s, ctx, at: p } = setup(10); const at = { x: p.x + 450, y: p.y }; /* 기지 포탑이 닿지 않는 곳 */ const a = foe(s, at.x, at.y), b = foe(s, at.x + 40, at.y, 'en_artillery'); learn(s, a);
    castSkill(s, ctx, slot(s, 'cx_rubbing'), at); run(s, ctx, 0.2); const w0 = hit(s, ctx, a, null), v0 = hit(s, ctx, b, null); expect(lost(a) / w0 / (lost(b) / v0)).toBeCloseTo(260 / 170, 1); expect(b.slowFactor).toBeLessThan(0.8);
    const n = foe(s, at.x + 150, at.y); const w = hit(s, ctx, n, null), v = hit(s, ctx, b, null);
    castSkill(s, ctx, slot(s, 'cx_note'), at); run(s, ctx, 0.2);
    const hits = [hit(s, ctx, a, null) / w, hit(s, ctx, b, null) / v].sort(); expect(hits[1]).toBeCloseTo(1.45, 2);
    if (a.noted?.amt === 0.45) expect(hit(s, ctx, n, null) / w).toBeCloseTo(1.225, 2);
    run(s, ctx, 8.2); expect(hit(s, ctx, a, null) / w).toBeCloseTo(1, 2);
  });
  it('옛 기록 펼치기: 보호막과 공격 속도, 끝나면 걷힌다', () => {
    const { s, ctx, at } = setup(10); const u = mine(s, at.x, at.y), cd = u.stats.attackCooldown;
    castSkill(s, ctx, slot(s, 'cx_slabs'), at); run(s, ctx, 0.2);
    expect(u.shield).toBeGreaterThan(u.stats.maxHp * 0.15); expect(u.stats.attackCooldown).toBeCloseTo(cd * 0.8, 3); expect(u.slabsUntil).toBeGreaterThan(s.time + 9);
    run(s, ctx, 10.5); expect(u.stats.attackCooldown).toBeCloseTo(cd, 3); expect(u.shield).toBeLessThan(1);
  });
  it('천 년의 기록: 빈 칸을 많은 적부터 채우고, 익힌 종류만 약해지며, 덮일 때 한 번 더 아프다', () => {
    const { s, ctx, at } = setup(ULT_UNLOCK); const a = foe(s, at.x + 900, at.y), b = foe(s, at.x + 900, at.y + 60); foe(s, at.x + 960, at.y + 60);
    const w = hit(s, ctx, a, null); s.ult!.player!.charge = 1; castUlt(s, ctx, 'player', at); run(s, ctx, 0.3);
    expect(studied(s, 'en_infantry')).toBe(true); expect(hit(s, ctx, a, null) / w).toBeCloseTo(1.35, 2);
    a.bookBank = undefined; b.bookBank = undefined; damageUnit(s, ctx, a, 1000, null, 99); const mid = lost(a), bm = lost(b);
    run(s, ctx, 10.2); expect(lost(a) - mid).toBeGreaterThan(300); expect(lost(b) - bm).toBeLessThan(1); expect(s.ultRuns?.some((r) => r.kind === 'openBook') ?? false).toBe(false);
  });
  it('빈 칸 채우기는 이미 익힌 것을 지우지 않는다 · 컴퓨터도 쓴다 · 안내가 뜬다', () => {
    const { s, at } = setup(3); const e = foe(s, at.x, at.y, 'en_artillery'); s.mechanic.charge = 1; expect(mechanicHint(s)?.key).toBe('cx-ready'); learn(s, e); foe(s, at.x + 60, at.y); expect(mechanicHint(s)).toBeNull();
    fillNotes(s, 'player'); expect(notesOf(s)!.kinds[0]).toBe('en_artillery'); expect(notesOf(s)!.kinds.length).toBe(2);
    const t = setup(3); mine(t.s, t.at.x, t.at.y); foe(t.s, t.at.x + 120, t.at.y); t.s.mechanic.charge = 1; expect(planStudy(t.s, 'player')).toBe(true); expect(notesOf(t.s)!.kinds.length).toBe(1);
  });
});
function spawnable(s: BattleState, id: string): boolean { const u = spawnUnit(s, id, 'enemy', 'enemyAI', { x: 100, y: 100 }, { type: 'idle' }); if (!u) return false; s.units = s.units.filter((x) => x !== u); return true; }

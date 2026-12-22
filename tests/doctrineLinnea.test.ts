/* 린네아 교리 — 얼음 요새 · 행진 성소 · 서리 갑옷 (교리가 없으면 서리 숨결 · 얼음 성소 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { keyedBuff } from '../src/engine/fear';
import { damageUnit } from '../src/engine/combat';
import { activeSanctum, mechanicOf, useMechanicAt } from '../src/engine/mechanics';
import { FORT_TAKEN, MAIL_CAP, MARCH_LONG, linDoctrine } from '../src/engine/linneaDoc';
import { missions, commanderById } from '../src/data/registry';
import type { BattleState, UnitState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'linnea', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 420, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const foe = (s: BattleState, x: number, y: number): UnitState => {
  const u = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x, y }, { type: 'idle' })!;
  keyedBuff(s, u, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - u.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }, { stat: 'moveSpeed', op: 'mul', value: -0.5 }]);
  u.hp = u.stats.maxHp; return u;
};

describe('린네아 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 서리 숨결 대신이고 수정자가 없다', () => {
    const c = commanderById.get('linnea')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['lin_docBulwark', 'lin_docSpring', 'lin_docAurora']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['얼음 요새 교리', '행진 성소 교리', '서리 갑옷 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('서리 숨결 대신:'), d.id).toBe(true);
      expect(d.modifiers).toEqual([]);
    }
  });

  it('교리 없음: 서리 숨결로 회복하고, 성소는 10초 뒤 닫히며 그동안 충전되지 않고 움직이지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(linDoctrine(s)).toBeNull();
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.regen).toBeGreaterThan(0);
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    const e0 = { ...activeSanctum(s)! };
    me.order = { type: 'move', pos: { x: at.x + 300, y: at.y } };
    run(s, ctx, 5);
    expect(activeSanctum(s)!.x).toBeCloseTo(e0.x, 3);
    expect(s.mechanic.charge).toBe(0);
    run(s, ctx, 6);
    expect(activeSanctum(s)).toBeNull();
    // 가득 찬 체력에서 회복해도 갑옷은 없다
    expect(me.linMail ?? 0).toBe(0);
  });

  it('얼음 요새: 닫히지 않고, 서 있어도 충전되어 옮겨 세우면 옛 자리의 적이 얼어붙는다. 효과는 약하다', () => {
    const { s, ctx, at } = setup('lin_docBulwark');
    expect(linDoctrine(s)).toBe('fort');
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.regen ?? 0).toBe(0);
    const t0 = me.stats.damageTaken ?? 1;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    run(s, ctx, 0.5);
    expect(me.stats.damageTaken).toBeCloseTo(t0 * (1 - FORT_TAKEN), 3);
    const e = foe(s, at.x + 80, at.y);
    run(s, ctx, 40);
    expect(activeSanctum(s)).not.toBeNull(); // 26초 넘게 서 있다
    expect(s.mechanic.charge).toBe(1);
    const at2 = { x: at.x, y: at.y + 300 };
    spawnUnit(s, 'lin_warden', 'player', 'player', { ...at2 }, { type: 'idle' });
    expect(useMechanicAt(s, ctx, at2).ok).toBe(true);
    expect(e.slowFactor).toBe(0); // 옛 자리의 적이 얼었다
    expect(activeSanctum(s)!.y).toBeCloseTo(at2.y, 3);
    expect(s.mechanic.charge).toBe(0);
  });

  it('행진 성소: 14초 서고 공격 속도가 붙고, 서 있어도 충전되며, 닫힐 때 얼리지 않고, 내 병력 무리를 따라 걸어간다', () => {
    const { s, ctx, at } = setup('lin_docSpring');
    expect(linDoctrine(s)).toBe('march');
    const base = mechanicOf(setup().s)!;
    const m = mechanicOf(s)!;
    expect(m.type === 'frostSanctum' && m.duration).toBeCloseTo(10 * MARCH_LONG, 5);
    expect(m.type === 'frostSanctum' && base.type === 'frostSanctum' && m.radius / base.radius).toBeCloseTo(1, 3);
    expect(m.type === 'frostSanctum' && m.allyModifiers.some((x) => x.stat === 'attackCooldown')).toBe(true);
    expect(m.type === 'frostSanctum' && m.freeze).toBe(0);
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    s.mechanic.charge = 1;
    expect(useMechanicAt(s, ctx, at).ok).toBe(true);
    me.order = { type: 'move', pos: { x: at.x + 300, y: at.y } };
    run(s, ctx, 6);
    const e = activeSanctum(s)!;
    expect(e.x).toBeGreaterThan(at.x + 150);
    expect(s.mechanic.charge).toBeGreaterThan(0.1); // 서 있는 동안에도 충전된다
    run(s, ctx, 7);
    expect(activeSanctum(s)).not.toBeNull();
    run(s, ctx, 2);
    expect(activeSanctum(s)).toBeNull();
  });

  it('서리 갑옷: 넘친 회복이 얼음 갑옷(최대 40%)으로 쌓이고, 피해를 먼저 막는다', () => {
    const { s, ctx, at } = setup('lin_docAurora');
    expect(linDoctrine(s)).toBe('mail');
    const me = spawnUnit(s, 'lin_warden', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(me.stats.regen ?? 0).toBe(0); // 서리 숨결 회복이 없다
    spawnUnit(s, 'lin_mender', 'player', 'player', { x: at.x + 30, y: at.y }, { type: 'idle' });
    run(s, ctx, 3);
    expect(me.linMail ?? 0).toBeGreaterThan(0);
    run(s, ctx, 30);
    expect(me.linMail).toBeCloseTo(me.stats.maxHp * MAIL_CAP, 0);
    const hp = me.hp, mail = me.linMail!;
    damageUnit(s, ctx, me, mail * 0.5, null, 999);
    expect(me.hp).toBe(hp);
    expect(me.linMail).toBeLessThan(mail);
    // 넘친 해빙의 숨결도 갑옷이 된다
    const u2 = spawnUnit(s, 'lin_breaker', 'player', 'player', { x: at.x + 600, y: at.y }, { type: 'idle' })!;
    s.effects.push({ id: s.nextId++, effect: { kind: 'heal', amount: 160, radius: 60 }, side: 'player', pos: { ...u2.pos }, dir: 0, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false } as never);
    step(s, ctx);
    expect(u2.linMail ?? 0).toBeGreaterThan(100);
  });
});

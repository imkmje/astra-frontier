/* 오드라 교리 — 굴 둥지 · 굴 기습 · 굴 요새 (교리가 없으면 굴의 품 그대로) */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { useMechanicAt } from '../src/engine/mechanics';
import { damageUnit } from '../src/engine/combat';
import { keyedBuff } from '../src/engine/fear';
import { ambushStrike, liveMouths } from '../src/engine/deep';
import { FALL_DMG, FORT_HP, HATCH_MAX, HATCH_SEC, SURPRISE_BONUS, SURPRISE_STUN, odrDoctrine } from '../src/engine/odraDoc';
import { missions, commanderById, unitById } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doc?: string, level = 20) {
  const m = missions.find((x) => x.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission: m, loadout: { mainCommanderId: 'odra', doctrineId: doc } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = [];
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = m.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 500, y: base.pos.y };
  step(s, ctx);
  return { s, ctx, at };
}
const run = (s: BattleState, ctx: Parameters<typeof step>[1], sec: number) => { for (let i = 0; i < Math.round(sec * 30); i++) step(s, ctx); };
const dig = (s: BattleState, ctx: Parameters<typeof step>[1], p: { x: number; y: number }) => { s.mechanic.charge = 1; return useMechanicAt(s, ctx, p).ok; };
const wormHp = unitById.get('odr_worm')!.stats.maxHp;
/** 교리 없이 20레벨 굴벌레 최대 체력 */
const baseWormHp = () => { const { s, at } = setup(); return spawnUnit(s, 'odr_worm', 'player', 'player', at, { type: 'idle' })!.stats.maxHp; };

describe('오드라 교리', () => {
  it('데이터: id·레벨은 그대로, 셋 다 굴의 품 대신이고 체력 +12% 가 없다 (굴 기습만 +9%)', () => {
    const c = commanderById.get('odra')!;
    expect(c.doctrines?.map((d) => d.id)).toEqual(['odr_docTunnel', 'odr_docShell', 'odr_docBrood']);
    expect(c.doctrines?.map((d) => d.name)).toEqual(['굴 둥지 교리', '굴 기습 교리', '굴 요새 교리']);
    expect(c.doctrines?.map((d) => d.unlockLevel)).toEqual([6, 10, 15]);
    for (const d of c.doctrines ?? []) {
      expect(d.description.startsWith('굴의 품 대신:'), d.id).toBe(true);
      expect(d.modifiers.find((m) => m.stat === 'maxHp')?.value ?? 0, d.id).toBe(d.id === 'odr_docShell' ? 0.09 : 0);
    }
  });

  it('교리 없음: 체력 +12%, 입구 곁에서 아물고, 굴벌레가 깨지 않으며, 막 나온 병력도 기습하지 않는다', () => {
    const { s, ctx, at } = setup();
    expect(odrDoctrine(s)).toBeNull();
    const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 40, y: at.y }, { type: 'idle' })!;
    expect(w.stats.maxHp).toBeGreaterThan(wormHp * 1.1);
    expect(dig(s, ctx, at)).toBe(true);
    w.hp = w.stats.maxHp * 0.5;
    run(s, ctx, 12);
    expect(w.hp).toBeGreaterThan(w.stats.maxHp * 0.6);
    expect(s.units.filter((u) => u.odrHatched).length).toBe(0);
    w.burrowed = false; w.emergedAt = s.time;
    expect(ambushStrike(s, w)).toBeNull();
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    const { s } = setup('odr_docBrood', 10);
    expect(odrDoctrine(s)).toBeNull();
  });

  it('굴 둥지: 입구마다 때맞춰 굴벌레가 깨고(모두 정해진 수까지), 체력 +12%·아묾은 없다', () => {
    const { s, ctx, at } = setup('odr_docTunnel');
    expect(odrDoctrine(s)).toBe('nest');
    const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 40, y: at.y }, { type: 'idle' })!;
    expect(w.stats.maxHp).toBeCloseTo(baseWormHp() / 1.12 * 1, -1); // 체력 +12% 없음
    expect(dig(s, ctx, at)).toBe(true);
    expect(dig(s, ctx, { x: at.x, y: at.y + 300 })).toBe(true);
    w.hp = w.stats.maxHp * 0.5;
    run(s, ctx, HATCH_SEC - 1);
    expect(s.units.filter((u) => u.odrHatched).length).toBe(0);
    run(s, ctx, 2);
    expect(s.units.filter((u) => u.odrHatched && u.hp > 0).length).toBe(2);
    expect(w.hp).toBeCloseTo(w.stats.maxHp * 0.5, 0); // 아묾 없음
    run(s, ctx, (HATCH_SEC * HATCH_MAX) / 2);
    expect(s.units.filter((u) => u.odrHatched && u.hp > 0).length).toBe(HATCH_MAX);
    expect(s.units.filter((u) => u.defId === 'odr_worm' && u.hp > 0).length).toBe(HATCH_MAX + 1);
  });

  it('굴 기습: 땅속으로 건너온 병력의 첫 공격이 매복 일격(기절)이고, 굴을 건너는 시간이 절반이다', () => {
    const { s, ctx, at } = setup('odr_docShell');
    expect(odrDoctrine(s)).toBe('surprise');
    expect(dig(s, ctx, at)).toBe(true);
    expect(dig(s, ctx, { x: at.x, y: at.y + 250 })).toBe(true);
    const far = { x: at.x, y: at.y + 500 };
    liveMouths(s)[1].pos = { ...far };
    const w = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 20, y: at.y }, { type: 'move', pos: { x: far.x + 20, y: far.y } } as never)!;
    run(s, ctx, 0.5);
    expect(w.tunnelTo).toBeDefined();
    expect(w.tunnelTo!.at - s.time).toBeLessThan(1.0); // 기본 1.5초의 절반
    run(s, ctx, 1.2);
    expect(w.tunnelTo).toBeUndefined();
    expect(w.odrSurprise).toBeGreaterThan(s.time);
    const r = ambushStrike(s, w)!;
    expect(r.mul).toBeCloseTo(1 + (w.stats.burrow ?? 0) + SURPRISE_BONUS, 5);
    expect(r.stun).toBe(SURPRISE_STUN);
    expect(ambushStrike(s, w)).toBeNull(); // 첫 공격만
    // 실제 싸움: 막 나온 굴벌레가 적을 쳐서 기절시킨다
    w.hp = 0;
    const w2 = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 20, y: at.y + 10 }, { type: 'attackMove', pos: { x: far.x + 20, y: far.y } } as never)!;
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: far.x + 60, y: far.y + 60 }, { type: 'idle' })!;
    keyedBuff(s, e, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 - e.stats.maxHp }, { stat: 'attackDamage', op: 'mul', value: -1 }]);
    e.hp = e.stats.maxHp;
    let stunned = false;
    let went = false;
    for (let i = 0; i < 120; i++) { step(s, ctx); if (w2.tunnelTo) went = true; if (e.slowFactor === 0 && e.slowUntil > s.time) stunned = true; }
    expect(went).toBe(true);
    expect(w2.tunnelTo).toBeUndefined();
    expect(e.hp).toBeLessThan(5000);
    expect(stunned).toBe(true);
  });

  it('굴 요새: 입구 곁에서 덜 맞고 빨리 아물며, 입구 체력 2배, 부서지면 둘레 적이 피해·기절', () => {
    const { s, ctx, at } = setup('odr_docBrood');
    expect(odrDoctrine(s)).toBe('fort');
    expect(dig(s, ctx, at)).toBe(true);
    const mouth = liveMouths(s)[0];
    expect(mouth.stats.maxHp).toBeCloseTo(unitById.get('odr_mouth')!.stats.maxHp * FORT_HP, 0);
    expect(mouth.hp).toBe(mouth.stats.maxHp);
    const near = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 60, y: at.y }, { type: 'idle' })!;
    const away = spawnUnit(s, 'odr_worm', 'player', 'player', { x: at.x + 600, y: at.y }, { type: 'idle' })!;
    expect(near.stats.maxHp).toBeLessThan(baseWormHp() * 0.95);
    run(s, ctx, 1);
    near.hp = near.stats.maxHp * 0.5; away.hp = away.stats.maxHp * 0.5;
    run(s, ctx, 5);
    expect(near.hp).toBeGreaterThan(near.stats.maxHp * 0.58); // 초당 2%
    expect(away.hp).toBeCloseTo(away.stats.maxHp * 0.5, 0);
    const a0 = near.hp, b0 = away.hp;
    damageUnit(s, ctx, near, 40, null, 0);
    damageUnit(s, ctx, away, 40, null, 0);
    expect(a0 - near.hp).toBeLessThan((b0 - away.hp) * 0.8);
    // 입구가 적에게 부서지면 둘레 땅이 꺼진다
    const e = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x - 100, y: at.y }, { type: 'idle' })!;
    e.stats.maxHp = e.hp = 3000;
    damageUnit(s, ctx, mouth, 1e6, e.uid, 99);
    expect(mouth.hp).toBeLessThanOrEqual(0);
    expect(e.hp).toBeLessThan(3000 - FALL_DMG * 0.5);
    expect(e.slowFactor).toBe(0);
    expect(e.slowUntil).toBeGreaterThan(s.time + 0.5);
  });
});

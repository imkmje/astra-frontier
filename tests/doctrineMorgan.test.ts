/* 모르간 교리 — 지뢰 매설 · 자주 포대 · 야전 수리소. 교리가 없으면 야전 축성·야전 포대 그대로 */
import { describe, it, expect } from 'vitest';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { useMechanicAt } from '../src/engine/mechanics';
import { fieldBatteries } from '../src/engine/field';
import { keyedBuff } from '../src/engine/fear';
import { DEPOT_HEAL, DEPOT_ID, DEPOT_KEY, LAY_EVERY, MINE_ARM, MINE_CAP, MINE_DMG, MOBILE_ID, mgDoctrine } from '../src/engine/morganDoc';
import { missions } from '../src/data/registry';
import type { BattleState } from '../src/engine/types';

function setup(doctrineId?: string, level = 20) {
  const mission = missions.find((m) => m.id === 'relayCapture') ?? missions[0];
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: 'morgan', deputyId: undefined, allyId: undefined, doctrineId } as never,
    theme: { player: '#4fd1e8', enemy: '#ff5c5c' }, commanderLevel: level, allyLevel: 5,
  });
  s.units = []; s.auto.produceSet = []; s.auto.skillSet = []; s.auto.mechanic = false;
  s.wave = { ...s.wave, next: 1e9 } as never;
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const at = { x: base.pos.x + 300, y: base.pos.y };
  return { s, ctx, at };
}
type Ctx = Parameters<typeof step>[1];
const run = (s: BattleState, ctx: Ctx, sec: number) => { for (let i = 0; i < sec * 30; i++) step(s, ctx); };
/** 공병 하나로 포대 하나를 짓는다 */
function build(s: BattleState, ctx: Ctx, at: { x: number; y: number }) {
  spawnUnit(s, 'mrg_engineer', 'player', 'player', { ...at }, { type: 'idle' });
  s.mechanic.charge = 1;
  expect(useMechanicAt(s, ctx, { x: at.x + 120, y: at.y }).ok).toBe(true);
  run(s, ctx, 16);
  return fieldBatteries(s);
}
const still = [{ stat: 'attackDamage' as const, op: 'mul' as const, value: -1 }, { stat: 'moveSpeed' as const, op: 'mul' as const, value: -1 }];

describe('모르간 교리', () => {
  it('교리 없음: 지뢰 없음, 다 지으면 야전 포대, 시설이 단단하다', () => {
    const { s, ctx, at } = setup();
    expect(mgDoctrine(s)).toBeNull();
    const guns = build(s, ctx, at);
    expect(guns[0].defId).toBe('mrg_battery');
    expect(guns[0].stats.maxHp).toBeGreaterThan(1500); // 야전 축성 +40%
    expect(s.mgMines?.length ?? 0).toBe(0);
  });

  it('레벨이 모자라면 교리는 꺼지고 기본 패시브', () => {
    expect(mgDoctrine(setup('mg_docBunker', 10).s)).toBeNull();
  });

  it('지뢰 매설: 멈춰 선 공병이 지뢰를 묻고, 지상 적이 밟으면 터진다', () => {
    const { s, ctx, at } = setup('mg_docSupply');
    expect(mgDoctrine(s)).toBe('mine');
    const eng = spawnUnit(s, 'mrg_engineer', 'player', 'player', { ...at }, { type: 'idle' })!;
    expect(eng.stats.healPerSecond).toBeLessThan(8); // 수리량 -50%
    run(s, ctx, 2 + LAY_EVERY);
    expect(s.mgMines!.length).toBe(2);
    // 많이 묻어도 MINE_CAP 개까지
    run(s, ctx, LAY_EVERY * (MINE_CAP + 2));
    expect(s.mgMines!.length).toBeLessThanOrEqual(MINE_CAP);
    expect(s.mgMines!.length + (s.mgMineHits ?? 0)).toBeGreaterThanOrEqual(MINE_CAP); // 지나가던 적이 밟았을 수도 있다
    // 밟으면 터진다 (묻은 지 MINE_ARM 초 뒤부터)
    s.mgMines = [{ x: at.x + 400, y: at.y, at: s.time + MINE_ARM, born: s.time }];
    eng.hp = 0;
    const foe = spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: at.x + 400, y: at.y }, { type: 'idle' })!;
    keyedBuff(s, foe, 'test', 1e6, [{ stat: 'maxHp', op: 'add', value: 5000 }, { stat: 'armor', op: 'add', value: -foe.stats.armor }, ...still]);
    foe.hp = foe.stats.maxHp;
    run(s, ctx, MINE_ARM * 0.5);
    expect(s.mgMines!.length).toBe(1);
    run(s, ctx, MINE_ARM);
    expect(s.mgMines!.length).toBe(0);
    expect(foe.stats.maxHp - foe.hp).toBeGreaterThanOrEqual(MINE_DMG * 0.9);
    expect(foe.slowUntil).toBeGreaterThan(s.time);
  });

  it('자주 포대: 다 지은 포대가 움직이고 명령을 받는다', () => {
    const { s, ctx, at } = setup('mg_docSapper');
    expect(mgDoctrine(s)).toBe('mobile');
    const guns = build(s, ctx, at);
    expect(guns.length).toBe(1);
    const g = guns[0];
    expect(g.defId).toBe(MOBILE_ID);
    expect(g.controller).toBe('player');
    const from = { ...g.pos };
    g.order = { type: 'move', pos: { x: from.x + 150, y: from.y } };
    run(s, ctx, 3);
    expect(Math.hypot(g.pos.x - from.x, g.pos.y - from.y)).toBeGreaterThan(80);
  });

  it('야전 수리소: 다 지은 것이 수리소가 되어 둘레 아군을 고치고 공격 속도를 올린다', () => {
    const { s, ctx, at } = setup('mg_docBunker');
    expect(mgDoctrine(s)).toBe('depot');
    const guns = build(s, ctx, at);
    expect(guns[0].defId).toBe(DEPOT_ID);
    expect(guns[0].stats.attackDamage).toBe(0);
    const u = spawnUnit(s, 'mrg_sentry', 'player', 'player', { x: guns[0].pos.x + 100, y: guns[0].pos.y }, { type: 'idle' })!;
    const far = spawnUnit(s, 'mrg_sentry', 'player', 'player', { x: guns[0].pos.x + 600, y: guns[0].pos.y }, { type: 'idle' })!;
    u.hp = u.stats.maxHp * 0.3; far.hp = far.stats.maxHp * 0.3;
    run(s, ctx, 2);
    expect(u.hp / u.stats.maxHp).toBeCloseTo(0.3 + DEPOT_HEAL * 2, 1);
    expect(far.hp / far.stats.maxHp).toBeCloseTo(0.3, 3);
    expect(u.buffs.some((b) => b.key === DEPOT_KEY)).toBe(true);
    expect(far.buffs.some((b) => b.key === DEPOT_KEY)).toBe(false);
  });
});

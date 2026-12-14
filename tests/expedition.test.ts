import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle, carryOut, CARRY_UNIT_CAP } from '../src/engine/simulation';
import {
  EXPEDITION_BONUS, EXPEDITION_LEN, afterExpeditionBattle, closeExpedition, expeditionPool, pickSupply, startExpedition, supplyChoices,
} from '../src/data/expedition';
import { createDefaultSave, sanitizeSave } from '../src/store/saveManager';

const story = missions.filter((m) => m.mode !== 'endless');
const allCleared = () => 1;

describe('원정 (4.15)', () => {
  it('깬 작전이 3개 미만이면 시작할 수 없고, 특수 작전·끝없는 전선은 빠진다', () => {
    const pool = expeditionPool(missions, allCleared);
    expect(pool.some((m) => m.mode === 'endless' || m.convoy || m.chapter === 90)).toBe(false);
    expect(startExpedition(pool.slice(0, 2), 1, 'nox', 'normal')).toBeNull();
    expect(expeditionPool(missions, () => 0)).toHaveLength(0);
  });

  it('같은 난수면 같은 작전, 서로 다른 작전을 작전 순서대로', () => {
    const pool = expeditionPool(missions, allCleared);
    const a = startExpedition(pool, 42, 'nox', 'normal')!;
    const b = startExpedition(pool, 42, 'nox', 'normal')!;
    expect(a.missionIds).toEqual(b.missionIds);
    expect(new Set(a.missionIds).size).toBe(EXPEDITION_LEN);
    const orders = a.missionIds.map((id) => story.find((m) => m.id === id)!.order);
    expect([...orders].sort((x, y) => x - y)).toEqual(orders);
  });

  it('이기면 병력·기지가 이어지고 보급을 고른다, 지면 끝', () => {
    const exp = startExpedition(expeditionPool(missions, allCleared), 7, 'nox', 'normal')!;
    const lost = afterExpeditionBattle(exp, { victory: false, carry: { baseHp: 0, units: [] } });
    expect(lost).toEqual({ kind: 'failed', wins: 0 });
    const won = afterExpeditionBattle(exp, { victory: true, carry: { baseHp: 0.5, units: [{ defId: 'x', hp: 0.3 }] } });
    expect(won.kind).toBe('continue');
    if (won.kind !== 'continue') return;
    expect(won.exp.stage).toBe(1);
    expect(won.exp.awaitingSupply).toBe(true);
    const ch = supplyChoices(won.exp);
    expect(ch).toHaveLength(3);
    const picked = pickSupply(won.exp, ch[0].id);
    expect(picked.awaitingSupply).toBe(false);
    expect(picked.picks).toEqual([ch[0].id]);
    // 한 번 고르면 다시 고를 수 없다
    expect(pickSupply(picked, ch[1].id)).toBe(picked);
    // 마지막 작전을 이기면 완수
    const last = afterExpeditionBattle({ ...picked, stage: EXPEDITION_LEN - 1 }, { victory: true, carry: { baseHp: 1, units: [] } });
    expect(last).toEqual({ kind: 'complete', wins: EXPEDITION_LEN });
  });

  it('완수하면 데이터 보상과 기록, 원정은 지워진다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    const exp = startExpedition(expeditionPool(missions, allCleared), 3, 'nox', 'normal')!;
    const s1 = closeExpedition({ ...save, expedition: exp }, 3, true);
    expect(s1.expedition).toBeUndefined();
    expect(s1.account.frontierData).toBe(save.account.frontierData + EXPEDITION_BONUS);
    expect(s1.records?.expeditionsDone).toBe(1);
    expect(s1.records?.expeditionBest).toBe(3);
    const s2 = closeExpedition({ ...s1, expedition: exp }, 1, false);
    expect(s2.account.frontierData).toBe(s1.account.frontierData);
    expect(s2.records?.expeditionBest).toBe(3);
  });

  it('저장 정리: 원정은 살리고, 망가진 값은 고친다', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    const exp = startExpedition(expeditionPool(missions, allCleared), 9, 'nox', 'normal')!;
    const raw = JSON.parse(JSON.stringify({ ...save, expedition: { ...exp, carry: { baseHp: 7, units: [{ defId: 'a', hp: -1 }, 3], alloy: -5, ether: 10 } } }));
    const r = sanitizeSave(raw);
    expect(r?.expedition?.missionIds).toEqual(exp.missionIds);
    expect(r?.expedition?.carry).toEqual({ baseHp: 1, units: [{ defId: 'a', hp: 0 }], alloy: 0, ether: 10 });
    const bad = sanitizeSave(JSON.parse(JSON.stringify({ ...save, expedition: { ...exp, stage: 9 } })));
    expect(bad?.expedition).toBeUndefined();
  });

  it('엔진: 이어 온 병력·기지 내구·자원이 새 전투에 들어가고, 끝나면 다시 꺼낼 수 있다', () => {
    const mission = missions.find((m) => m.id === story[1].id)!;
    const main = commanders[0];
    const unitId = main.units[0].id;
    const plain = createBattle({ mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
    const { state, ctx } = createBattle({
      mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10,
      carry: { baseHp: 0.5, units: Array.from({ length: CARRY_UNIT_CAP + 5 }, () => ({ defId: unitId, hp: 0.5 })), alloy: 100, ether: 40 },
    });
    const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
    expect(state.points[base.id].hp).toBe(Math.round(base.hp! * 0.5));
    expect(state.resources.alloy).toBe(plain.state.resources.alloy + 100);
    expect(state.resources.ether).toBe(plain.state.resources.ether + 40);
    const mine = (s: typeof state) => s.units.filter((u) => u.controller === 'player').length;
    // 4.17.4: 이어 온 병력이 시작 병력을 대신한다 (시작 병력 수 ≤ 상한이면 시작 병력은 0)
    const squadN = main.startingSquad.reduce((a, g) => a + g.count, 0);
    expect(mine(state)).toBe(mine(plain.state) - squadN + Math.max(squadN, CARRY_UNIT_CAP));
    const half = state.units.filter((u) => u.defId === unitId && u.hp < u.stats.maxHp);
    expect(half.length).toBeGreaterThanOrEqual(CARRY_UNIT_CAP);
    const out = carryOut(state, ctx);
    expect(out.baseHp).toBeCloseTo(0.5, 2);
    expect(out.units.length).toBeLessThanOrEqual(CARRY_UNIT_CAP);
    expect(out.units.every((u) => state.buildable.includes(u.defId))).toBe(true);
  });

  it('엔진(4.17.4): 살아 온 병력이 시작 병력보다 적으면 그 차이만큼만 시작 병력으로 채운다', () => {
    const mission = missions.find((m) => m.id === story[1].id)!;
    const main = commanders[0];
    const setup = { mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 };
    const mine = (s: ReturnType<typeof createBattle>['state']) => s.units.filter((u) => u.controller === 'player').length;
    const plain = createBattle(setup);
    const squadN = main.startingSquad.reduce((a, g) => a + g.count, 0);
    const none = createBattle({ ...setup, carry: { baseHp: 1, units: [] } });
    expect(mine(none.state)).toBe(mine(plain.state)); // 다 잃었으면 시작 병력 그대로
    const one = createBattle({ ...setup, carry: { baseHp: 1, units: [{ defId: main.units[0].id, hp: 1 }] } });
    expect(mine(one.state)).toBe(mine(plain.state)); // 1기 이어 오면 시작 병력은 1기 줄어 총수 같음
    const many = createBattle({ ...setup, carry: { baseHp: 1, units: Array.from({ length: squadN + 3 }, () => ({ defId: main.units[0].id, hp: 1 })) } });
    expect(mine(many.state)).toBe(mine(plain.state) + 3); // 시작 병력보다 많으면 시작 병력 없이 이어 온 것만
  });
});

describe('원정 보급품 (4.21)', () => {
  it('값은 두 배, 가진 데이터로 앞에서부터 살 수 있는 만큼만', async () => {
    const { affordableSupplies, EXPEDITION_SUPPLY_MUL } = await import('../src/data/sortieSupplies');
    expect(EXPEDITION_SUPPLY_MUL).toBe(2);
    expect(affordableSupplies(['ss_stim', 'ss_stock'], 160)).toEqual(['ss_stim', 'ss_stock']);
    expect(affordableSupplies(['ss_stim', 'ss_stock'], 160, 2)).toEqual(['ss_stim']);
    expect(affordableSupplies(['ss_stim', 'ss_stock'], 100, 2)).toEqual(['ss_stock']);
  });

  it('저장에 남고, 다음 작전으로 넘어가도 그대로', () => {
    const save = createDefaultSave({ commanderIds: commanders.map((c) => c.id), mainCommanderId: commanders[0].id, deputyId: commanders[1].id });
    const exp = { ...startExpedition(expeditionPool(missions, allCleared), 3, 'nox', 'normal')!, sortie: ['ss_stim', 'ss_plating'] };
    const r = sanitizeSave(JSON.parse(JSON.stringify({ ...save, expedition: exp })));
    expect(r?.expedition?.sortie).toEqual(['ss_stim', 'ss_plating']);
    const next = afterExpeditionBattle(exp, { victory: true, carry: { baseHp: 1, units: [] } });
    expect(next.kind === 'continue' && next.exp.sortie).toEqual(['ss_stim', 'ss_plating']);
  });

  it('이어 온 병력과 함께 써도 효과가 들어간다', () => {
    const mission = missions.find((m) => m.id === story[1].id)!;
    const main = commanders[0];
    const base = { mission, loadout: { mainCommanderId: main.id, deputyId: commanders[1].id }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10,
      carry: { baseHp: 0.8, units: [{ defId: main.units[0].id, hp: 1 }], alloy: 0, ether: 0 } };
    const a = createBattle(base);
    const b = createBattle({ ...base, supplies: ['ss_reinforce', 'ss_stock'] });
    const mine = (x: typeof a) => x.state.units.filter((u) => u.controller === 'player').length;
    expect(mine(b)).toBe(mine(a) + 3);
    expect(b.state.resources.alloy).toBeGreaterThan(a.state.resources.alloy);
  });
});

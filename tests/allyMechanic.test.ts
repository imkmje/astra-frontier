/** 3.9.0: AI 아군 사령관도 자기 고유 장치를 쓴다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle, step } from '../src/engine/simulation';
import { mstate, useMechanicAt, mechanicOf } from '../src/engine/mechanics';
import { findBroken, runBot } from './bot';
import { spawnUnit } from '../src/engine/spawn';
import { damageUnit } from '../src/engine/combat';
import { planMechanic } from '../src/engine/mechanicAI';

function withAlly(main: string, ally: string, missionId = missions[0].id) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: main, deputyId: 'dp_hana', allyId: ally }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: 5, allyLevel: 5,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  return { s, ctx };
}

describe('3.9 AI 아군 고유 장치', () => {
  it('아군 장치 상태는 플레이어와 따로 있다', () => {
    const { s } = withAlly('ironclad', 'veil');
    expect(mechanicOf(s, 'allyAI')?.type).toBe('phaseGate');
    expect(mechanicOf(s, 'player')?.type).not.toBe('phaseGate');
    expect(s.ally!.mechanic).toBeDefined();
    expect(s.ally!.mechanic).not.toBe(s.mechanic);
  });

  it('예전 저장(ally.mechanic 없음)도 자동으로 채워진다', () => {
    const { s } = withAlly('ironclad', 'helia');
    delete s.ally!.mechanic;
    const st = mstate(s, 'allyAI');
    expect(st).toBe(s.ally!.mechanic);
    expect(st.charge).toBe(0);
  });

  it('아군이 장치를 쓰면 아군 상태만 바뀐다', () => {
    const { s, ctx } = withAlly('ironclad', 'helia');
    const ms = mstate(s, 'allyAI'); ms.charge = 1;
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const r = useMechanicAt(s, ctx, { x: base.pos.x + 200, y: base.pos.y }, 'allyAI');
    expect(r.ok).toBe(true);
    expect(s.ally!.mechanic!.lens).toBeTruthy();
    expect(s.mechanic.lens ?? null).toBeNull();
  });

  for (const ally of ['veil', 'helia', 'selin', 'valkyrie07', 'morgan']) {
    it(`${ally}: 아군이 전투 중 장치를 쓰고, 상태가 망가지지 않으며, JSON 으로 저장된다`, () => {
      if (!commanders.some((c) => c.id === ally)) return;
      const main = ally === 'ironclad' ? 'logan' : 'ironclad';
      const { s, ctx } = withAlly(main, ally);
      // 전투 내내 5초마다 보고, 장치가 놓여 있거나 충전이 줄어든(=쓴) 때가 있었는지 확인한다.
      // 끝난 순간의 충전만 보면, 마침 다시 찬 순간에 걸려 쓰고도 안 쓴 것으로 나온다
      let used = false, prev = s.ally!.mechanic!.charge;
      // 5.157.1 셀린은 생체 병력 3기가 모여야 써서 처음 쓰는 때가 234~357초다 (씨앗 12개). 300초까지만 보면 운에 걸린다
      for (let t = 0; t < 400; t += 5) {
        runBot(s, ctx, 5);
        const m = s.ally!.mechanic!;
        used ||= !!m.beacon || !!m.lens || (m.gates?.length ?? 0) > 0 || (m.uses ?? 0) > 0
          || s.units.some((u) => u.controller === 'allyAI' && (u.echo || u.morph)) || m.charge < prev - 0.2;
        prev = m.charge;
      }
      expect(findBroken(s)).toBeNull();
      const ms = s.ally!.mechanic!;
      expect(used).toBe(true);
      const copy = JSON.parse(JSON.stringify(s));
      expect(copy.ally.mechanic).toEqual(JSON.parse(JSON.stringify(ms)));
      step(copy, ctx);
    });
  }

  it('grit: 아군 병력이 쓰러지면 아군 잔해가 남고, 아군이 재조립한다', () => {
    const { s, ctx } = withAlly('ironclad', 'grit');
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const at = { x: base.pos.x + 220, y: base.pos.y };
    const id = s.ally!.buildable[0];
    for (let i = 0; i < 4; i++) {
      const u = spawnUnit(s, id, 'player', 'allyAI', { x: at.x + i * 10, y: at.y }, { type: 'idle' })!;
      damageUnit(s, ctx, u, 99999, null);
    }
    step(s, ctx);
    expect(s.ally!.mechanic!.wrecks?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(s.mechanic.wrecks?.length ?? 0).toBe(0);
    s.ally!.mechanic!.charge = 1;
    const before = s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0).length;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    step(s, ctx);
    expect(s.units.filter((u) => u.controller === 'allyAI' && u.hp > 0).length).toBeGreaterThan(before);
  });

  it('rien: 아군 병력이 적과 맞붙으면 아군 분신이 생긴다 (정해진 장면)', () => {
    const { s, ctx } = withAlly('ironclad', 'rien');
    const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')!;
    const at = { x: base.pos.x + 260, y: base.pos.y };
    const id = s.ally!.buildable[0];
    for (let i = 0; i < 4; i++) spawnUnit(s, id, 'player', 'allyAI', { x: at.x + i * 12, y: at.y }, { type: 'idle' });
    spawnUnit(s, 'en_carapace', 'enemy', 'enemyAI', { x: at.x + 150, y: at.y }, { type: 'idle' });
    s.ally!.mechanic!.charge = 1;
    expect(planMechanic(s, ctx, 'allyAI')).toBe(true);
    expect(s.units.filter((u) => u.controller === 'allyAI' && u.echo).length).toBeGreaterThanOrEqual(4);
    expect(s.units.some((u) => u.controller === 'player' && u.echo)).toBe(false);
    const copy = JSON.parse(JSON.stringify(s));
    step(copy, ctx);
  });
});

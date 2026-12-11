/** 4.21.1 작전별 적 강화: 뒤 장일수록 적이 단단하다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { createBattle } from '../src/engine/simulation';
import { missionBoostMods } from '../src/engine/difficulty';

const boost = (id: string) => missions.find((m) => m.id === id)!.enemyBoost?.hp ?? 0;

describe('작전별 적 강화 (4.21.1)', () => {
  it('수정자로 바뀐다', () => {
    expect(missionBoostMods({})).toEqual([]);
    expect(missionBoostMods({ enemyBoost: { hp: 0.4, damage: 0.3 } })).toEqual([
      { stat: 'maxHp', op: 'mul', value: 0.4 }, { stat: 'attackDamage', op: 'mul', value: 0.3 },
    ]);
  });

  it('이야기 장이 뒤로 갈수록 강화가 줄지 않는다', () => {
    const story = missions.filter((m) => m.mode !== 'endless' && (m.chapter ?? 1) < 9);
    const byCh = new Map<number, number[]>();
    for (const m of story) byCh.set(m.chapter ?? 1, [...(byCh.get(m.chapter ?? 1) ?? []), m.enemyBoost?.hp ?? 0]);
    const chs = [...byCh.keys()].sort((a, b) => a - b);
    for (let i = 1; i < chs.length; i++) expect(Math.min(...byCh.get(chs[i])!)).toBeGreaterThanOrEqual(Math.max(...byCh.get(chs[i - 1])!) - 0.1);
    expect(boost('skyGate')).toBeGreaterThanOrEqual(boost('ashSky'));
  });

  it('전투에서 적 체력이 실제로 늘어난다', () => {
    const m = missions.find((x) => x.id === 'ashSky')!;
    const lo = { mainCommanderId: commanders[0].id, deputyId: commanders[1].id };
    const a = createBattle({ mission: { ...m, enemyBoost: undefined }, loadout: lo, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
    const b = createBattle({ mission: m, loadout: lo, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10 });
    const hp = (x: typeof a) => x.state.units.filter((u) => u.side === 'enemy').reduce((t, u) => t + u.hp, 0);
    expect(hp(b)).toBeGreaterThan(hp(a) * 1.3);
  });
});

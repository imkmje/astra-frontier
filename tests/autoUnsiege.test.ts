/** 5.1.2 자동 공성: 사거리 안에 적·부술 시설이 없으면 3초 뒤 스스로 푼다 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { startBot } from './bot';
import { toggleSiege } from '../src/engine/mechanics';
import { AUTO_UNSIEGE_SECONDS, autoUnsiege } from '../src/engine/mechanicAI';
import { spawnUnit } from '../src/engine/spawn';
import { step } from '../src/engine/simulation';

const start = () => {
  const r = startBot({ missionId: missions[0].id, main: 'ironclad', deputy: commanders.find((c) => c.id !== 'ironclad')!.id });
  r.s.units = r.s.units.filter((u) => u.controller !== 'player' && u.side !== 'enemy');
  const at = { x: 200, y: 200 };
  const w = spawnUnit(r.s, 'icl_siegeWalker', 'player', 'player', at);
  toggleSiege(r.s, [w.uid]);
  for (let i = 0; i < 90; i++) step(r.s, r.ctx); // 전개 완료 (1.5초)
  expect(w.siegeState).toBe('sieged');
  return { ...r, w };
};

describe('5.1.2 자동 공성 해제', () => {
  it('적이 없으면 3초(3번 판단) 뒤에 푼다, 그 전에는 지킨다', () => {
    const { s, w } = start();
    for (let i = 1; i < AUTO_UNSIEGE_SECONDS; i++) { autoUnsiege(s, [w], 'player'); expect(w.siegeState).toBe('sieged'); }
    autoUnsiege(s, [w], 'player');
    expect(w.siegeState).toBe('packing');
  });

  it('사거리 안에 적이 있으면 풀지 않는다', () => {
    const { s, w } = start();
    const foe = s.units.find((u) => u.side === 'enemy' && u.hp > 0) ?? null;
    if (foe) foe.pos = { x: w.pos.x + w.stats.attackRange - 10, y: w.pos.y };
    else spawnUnit(s, 'icl_scoutCar', 'enemy', 'player', { x: w.pos.x + w.stats.attackRange - 10, y: w.pos.y }).side = 'enemy';
    for (let i = 0; i < AUTO_UNSIEGE_SECONDS + 2; i++) autoUnsiege(s, [w], 'player');
    expect(w.siegeState).toBe('sieged');
  });

  it('적 시설을 겨누고 있으면 풀지 않는다', () => {
    const { s, w } = start();
    w.targetPointId = 'enemyCore';
    for (let i = 0; i < AUTO_UNSIEGE_SECONDS + 2; i++) autoUnsiege(s, [w], 'player');
    expect(w.siegeState).toBe('sieged');
  });
});

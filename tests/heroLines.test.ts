/** 4.54: 영웅 외형 단계 · 보스 조우 대사 */
import { describe, expect, it } from 'vitest';
import { commanders, commanderById, missions, unitById } from '../src/data/registry';
import { HERO_MEET_RANGE, heroCreditKill, heroState, heroTier, heroUnit } from '../src/engine/hero';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

function battle(id: string) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: id, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 1,
  });
  step(s, ctx);
  return { s, ctx };
}
const BOSSES = [...unitById.values()].filter((d) => d.tags.includes('boss')).map((d) => d.id);

describe('영웅 단계·대사 (4.54)', () => {
  it('외형 단계: 0단계 없음, 1~2 → 1, 3~4 → 2, 5 → 3', () => {
    expect([0, 1, 2, 3, 4, 5].map(heroTier)).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it('영웅형 사령관은 모두 보스마다 대사와 단계 대사 셋을 가진다', () => {
    const heroes = commanders.filter((c) => c.hero);
    expect(heroes.length).toBeGreaterThanOrEqual(3);
    for (const c of heroes) {
      const l = c.hero!.lines!;
      expect(l, c.id).toBeTruthy();
      expect(l.tier?.length).toBe(3);
      for (const b of BOSSES) expect(l.boss[b] ?? l.boss.default, `${c.id} ${b}`).toBeTruthy();
      for (const k of Object.keys(l.boss)) if (k !== 'default') expect(BOSSES, `${c.id}: 없는 보스 ${k}`).toContain(k);
    }
  });

  it('보스가 곁에 들어오면 한 번만 초상화 대사가 뜬다', () => {
    const { s, ctx } = battle('velo');
    const h = heroUnit(s)!;
    const boss = spawnUnit(s, 'en_archon', 'enemy', 'enemyAI', { x: h.pos.x + HERO_MEET_RANGE - 40, y: h.pos.y })!;
    boss.stats.moveSpeed = 0;
    step(s, ctx);
    const said = s.radio.filter((r) => r.cmd === 'velo');
    expect(said.length).toBe(1);
    expect(said[0].text).toBe(commanderById.get('velo')!.hero!.lines!.boss.en_archon);
    for (let i = 0; i < 20; i++) step(s, ctx);
    expect(s.radio.filter((r) => r.cmd === 'velo' && r.text === said[0].text).length).toBe(1);
  });

  it('멀리 있는 보스에는 말하지 않는다', () => {
    const { s, ctx } = battle('bran');
    const h = heroUnit(s)!;
    spawnUnit(s, 'en_cradle', 'enemy', 'enemyAI', { x: h.pos.x + HERO_MEET_RANGE + 400, y: h.pos.y })!.stats.moveSpeed = 0;
    step(s, ctx);
    expect(s.radio.some((r) => r.cmd === 'bran')).toBe(false);
  });

  it('외형 단계가 오를 때 단계 대사가 뜬다 (같은 외형 단계 안에서는 없다)', () => {
    const { s } = battle('lennox');
    const st = heroState(s)!;
    const h = heroUnit(s)!;
    const lines = commanderById.get('lennox')!.hero!.lines!.tier!;
    const kill = () => {
      const e = spawnUnit(s, 'en_swarmDrone', 'enemy', 'enemyAI', { x: h.pos.x + 30, y: h.pos.y })!;
      e.lastAttacker = h.uid; heroCreditKill(s, e);
    };
    while (st.rank < 1) kill();
    expect(s.radio.at(-1)?.text).toBe(lines[0]);
    const n = s.radio.filter((r) => r.cmd === 'lennox').length;
    while (st.rank < 2) kill();
    expect(s.radio.filter((r) => r.cmd === 'lennox').length).toBe(n);
    while (st.rank < 3) kill();
    expect(s.radio.at(-1)?.text).toBe(lines[1]);
  });
});

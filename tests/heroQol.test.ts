/** 4.51.2 영웅형 손질: 병력 상한 · 회전 베기 자동 사용 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { updateAutoplay } from '../src/engine/autoplay';
import { heroUnit } from '../src/engine/hero';
import { ARMY_CAP, HERO_ARMY_PENALTY, armyCap, armyCount, commandProduce, createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

function battle(main: string) {
  const { state: s, ctx } = createBattle({
    mission: missions[0], loadout: { mainCommanderId: main, deputyId: 'dp_hana' },
    theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 20,
  });
  step(s, ctx);
  s.units = s.units.filter((u) => u.side !== 'enemy');
  return { s, ctx };
}

describe('영웅형 사령관 병력 상한', () => {
  it('영웅형은 상한이 낮고, 사령관 유닛은 세지 않는다', () => {
    expect(armyCap(battle('helia').s)).toBe(ARMY_CAP);
    for (const id of ['velo', 'bran', 'lennox']) {
      const { s } = battle(id);
      expect(armyCap(s)).toBe(ARMY_CAP - HERO_ARMY_PENALTY);
      const h = heroUnit(s)!;
      expect(h).toBeTruthy();
      const n = armyCount(s);
      h.hp = 0;
      expect(armyCount(s)).toBe(n);
    }
  });

  it('상한에 차면 생산이 막힌다', () => {
    const { s } = battle('velo');
    s.resources.alloy = 1e6; s.resources.ether = 1e6;
    while (armyCount(s) < armyCap(s)) spawnUnit(s, s.buildable[0], 'player', 'player', { x: 300, y: 300 });
    const r = commandProduce(s, s.buildable[0]);
    expect(r.ok).toBe(false);
  });

  it('시간 정해진 소환물(궁극기 드론 등)은 세지 않는다', () => {
    const { s } = battle('helia');
    const n = armyCount(s);
    const u = spawnUnit(s, s.buildable[0], 'player', 'player', { x: 300, y: 300 })!;
    u.expireAt = s.time + 10;
    expect(armyCount(s)).toBe(n);
  });
});

describe('회전 베기 자동 사용', () => {
  const setup = () => {
    const b = battle('velo');
    const { s } = b;
    s.resources.ether = 999;
    const slot = s.skills.findIndex((k) => k.skillId === 'vlo_spin');
    expect(slot).toBeGreaterThanOrEqual(0);
    s.auto.skillSet = ['vlo_spin'];
    s.auto.skillTimer = 0;
    return { ...b, slot };
  };

  it('기사 곁에 적이 없으면 쓰지 않는다 (멀리서 다른 아군이 싸워도)', () => {
    const { s, ctx, slot } = setup();
    const h = heroUnit(s)!;
    // 기사와 먼 곳에서 아군 여럿이 교전
    for (let i = 0; i < 6; i++) {
      spawnUnit(s, s.buildable[0], 'player', 'player', { x: h.pos.x + 900, y: h.pos.y + i * 10 });
      spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 960, y: h.pos.y + i * 10 });
    }
    updateAutoplay(s, ctx, 0.6);
    expect(s.skills[slot].cooldownLeft ?? 0).toBe(0);
  });

  it('기사 곁에 적이 있으면 쓴다', () => {
    const { s, ctx, slot } = setup();
    const h = heroUnit(s)!;
    for (let i = 0; i < 3; i++) spawnUnit(s, 'en_mite', 'enemy', 'enemyAI', { x: h.pos.x + 40, y: h.pos.y + i * 15 });
    updateAutoplay(s, ctx, 0.6);
    expect(s.skills[slot].cooldownLeft ?? 0).toBeGreaterThan(0);
  });
});

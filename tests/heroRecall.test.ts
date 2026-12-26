/** 4.82: 영웅 귀환 (기지로 순간 귀환 + 몇 초 동안 체력 회복) · 표적 지휘관 공세 간격 */
import { describe, expect, it } from 'vitest';
import { missions } from '../src/data/registry';
import { HERO_RECALL_CD, HERO_RECALL_CHANNEL, HERO_RECALL_REGEN, aiHeroRecall, heroRecall, heroState, heroUnit } from '../src/engine/hero';
import { createBattle, step, waveStartTime } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';
import { MARKED_WAVE_GAP } from '../src/data/marked';

function battle() {
  const mission = missions.find((m) => m.id === 'cradleWake')!;
  const { state: s, ctx } = createBattle({
    mission: { ...mission, waves: [] }, loadout: { mainCommanderId: 'zarkan', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: 10, seed: 3,
  });
  step(s, ctx);
  const base = mission.map.points.find((p) => p.kind === 'playerBase')!;
  return { s, ctx, base: base.pos };
}

describe('영웅 귀환 (4.82)', () => {
  it('멀리 있으면 기지 앞으로 돌아오고, 재사용 대기가 걸린다', () => {
    const { s, ctx, base } = battle();
    const h = heroUnit(s)!;
    expect(heroRecall(s, ctx)).toBe('near'); // 막 나왔을 때는 이미 기지 곁
    h.pos = { x: base.x + 1200, y: base.y };
    expect(heroRecall(s, ctx)).toBe('ok');
    // 4.84 바로 돌아가지 않고 집중한다
    expect(Math.hypot(h.pos.x - base.x, h.pos.y - base.y)).toBeGreaterThan(1000);
    expect(heroRecall(s, ctx)).toBe('channel');
    const t0 = s.time;
    while (s.time < t0 + HERO_RECALL_CHANNEL + 0.1) step(s, ctx);
    expect(Math.hypot(h.pos.x - base.x, h.pos.y - base.y)).toBeLessThan(250);
    h.pos = { x: base.x + 1200, y: base.y };
    expect(heroRecall(s, ctx)).toBe('cooldown');
    while (s.time < t0 + HERO_RECALL_CHANNEL + HERO_RECALL_CD + 0.2) step(s, ctx);
    expect(heroRecall(s, ctx)).toBe('ok');
  });

  it('귀환 뒤 몇 초 동안 체력이 조금씩 찬다 (모두 최대 체력의 15% 남짓)', () => {
    const { s, ctx, base } = battle();
    const h = heroUnit(s)!;
    h.pos = { x: base.x + 1200, y: base.y };
    h.hp = h.stats.maxHp * 0.3;
    heroRecall(s, ctx);
    const t0 = s.time;
    while (s.time < t0 + HERO_RECALL_CHANNEL + 0.05) step(s, ctx);
    const start = h.hp;
    for (let i = 0; i < 30; i++) step(s, ctx); // 1초
    const oneSec = h.hp - start;
    expect(oneSec).toBeGreaterThan(h.stats.maxHp * 0.015);
    expect(oneSec).toBeLessThan(h.stats.maxHp * 0.06); // 한 번에 다 차지 않는다
    while (s.time < t0 + HERO_RECALL_CD - 1) step(s, ctx);
    const total = h.hp - start;
    expect(total).toBeGreaterThan(h.stats.maxHp * HERO_RECALL_REGEN.sec * HERO_RECALL_REGEN.perSec * 0.8);
    const after = h.hp;
    for (let i = 0; i < 60; i++) step(s, ctx);
    // 회복은 끝났다: 그 뒤 초당 회복은 귀환 회복만큼 줄어든다 (자르칸은 원래 조금씩 회복한다)
    expect((h.hp - after) / 2).toBeLessThan(oneSec - h.stats.maxHp * HERO_RECALL_REGEN.perSec * 0.8);
  });

  it('집중 중에는 제자리에서 싸우지 않고, 움직이라고 하면 취소된다 (4.84)', () => {
    const { s, ctx, base } = battle();
    const h = heroUnit(s)!;
    h.pos = { x: base.x + 1200, y: base.y };
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', { x: base.x + 1260, y: base.y });
    expect(heroRecall(s, ctx)).toBe('ok');
    const at = { ...h.pos };
    for (let i = 0; i < 30; i++) step(s, ctx);
    expect(h.targetUid).toBeNull();
    expect(Math.hypot(h.pos.x - at.x, h.pos.y - at.y)).toBeLessThan(5);
    h.order = { type: 'move', pos: { x: base.x + 900, y: base.y } };
    step(s, ctx);
    expect(heroState(s)!.recallUntil).toBeUndefined();
    expect(heroRecall(s, ctx)).toBe('ok'); // 취소하면 재사용 대기가 걸리지 않는다
  });

  it('AI 규칙: 기지에 적이 몰리면 돌아온다', () => {
    const { s, ctx, base } = battle();
    const h = heroUnit(s)!;
    h.pos = { x: base.x + 1200, y: base.y };
    expect(aiHeroRecall(s, ctx, 'player')).toBe(false);
    for (let i = 0; i < 5; i++) spawnUnit(s, 'en_rammer', 'enemy', 'enemyAI', { x: base.x + 150, y: base.y + i * 20 });
    expect(aiHeroRecall(s, ctx, 'player')).toBe(true);
  });
});

describe('표적 지휘관 공세 간격 (4.82)', () => {
  it('같은 때 오기로 한 공세 둘이 MARKED_WAVE_GAP 초 이상 떨어진다 (표적 모드에서만)', () => {
    const mission = missions.find((m) => m.id === 'cradleWake')!;
    const w1 = { ...mission.waves[0], id: 'g1', trigger: { type: 'time' as const, at: 5 } };
    const w2 = { ...mission.waves[0], id: 'g2', trigger: { type: 'time' as const, at: 6 } };
    for (const marked of [false, true]) {
      const { state: s, ctx } = createBattle({
        mission: { ...mission, waves: [w1, w2] }, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
        commanderLevel: 10, seed: 1, marked,
      });
      while (s.time < 40) step(s, ctx);
      const gap = s.waveStartedAt.g2 - s.waveStartedAt.g1;
      if (marked) { expect(gap).toBeGreaterThanOrEqual(MARKED_WAVE_GAP - 0.1); expect(waveStartTime(s, w2)).toBeCloseTo(6, 5); }
      else expect(gap).toBeLessThan(2);
    }
  });
});

describe('작전별 표적 지휘관 공세 간격 (4.83)', () => {
  it('봉인 통로는 표적 모드에서 공세를 markedWaveGap(50초)씩 떨어뜨린다', () => {
    const mission = missions.find((m) => m.id === 'sealConduit')!;
    expect(mission.markedWaveGap).toBe(50);
    const w1 = { ...mission.waves[0], id: 'g1', trigger: { type: 'time' as const, at: 5 } };
    const w2 = { ...mission.waves[0], id: 'g2', trigger: { type: 'time' as const, at: 6 } };
    const { state: s, ctx } = createBattle({
      mission: { ...mission, waves: [w1, w2] }, loadout: { mainCommanderId: 'borea', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
      commanderLevel: 20, seed: 1, marked: true,
    });
    while (s.time < 75) step(s, ctx);
    expect(s.waveStartedAt.g2 - s.waveStartedAt.g1).toBeGreaterThanOrEqual(50 - 0.1);
  });
});

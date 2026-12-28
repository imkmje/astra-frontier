/** 5.173 전투 중 목표 안내 글: 지금 무엇을 해야 하고 왜 안 되는지 */
import { describe, expect, it } from 'vitest';
import { missions, unitById } from '../src/data/registry';
import { objectiveStatus, purgeMarks } from '../src/engine/objectives';
import { createBattle, step } from '../src/engine/simulation';
import { spawnUnit } from '../src/engine/spawn';

const start = (id: string) => createBattle({
  mission: missions.find((m) => m.id === id)!, loadout: { mainCommanderId: 'logan', deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' }, commanderLevel: 10, seed: 1,
});

describe('목표 안내 글 (5.173)', () => {
  it('전멸·보스 처치 목표: 뜻 없는 통과 수 대신 나타날 때·보스 체력·남은 적', () => {
    const { state: s, ctx } = start('hiveHeart');
    for (const o of ctx.mission.objectives.slice(0, 2)) s.objectiveCompletedAt[o.id] = 0;
    s.objectiveIndex = 2;
    expect(objectiveStatus(s, ctx)!.detail).toBe('20초 뒤 나타남');
    for (let i = 0; i < 30 * 26; i++) { for (const p of Object.values(s.points)) if (p.hp !== undefined && p.owner === 'player') p.hp = 1e6; step(s, ctx); }
    const boss = s.units.find((u) => u.waveId === 'h06' && unitById.get(u.defId)?.tags.includes('boss'))!;
    boss.hp = boss.stats.maxHp / 2;
    const st = objectiveStatus(s, ctx)!;
    expect(st.detail).toContain('체력 50%');
    expect(st.detail).not.toContain('99');
    expect(st.pin).toBe(true);
    expect(st.detail!.startsWith('「모태」 체력')).toBe(true);
    expect(purgeMarks(s, ctx.mission.objectives[2])).toEqual([boss.uid]);
  });
  it('모든 전멸 목표에 99가 드러나지 않는다', () => {
    for (const m of missions) m.objectives.forEach((o, i) => {
      if (o.type !== 'intercept' || o.maxLeaks < 99) return;
      const { state: s, ctx } = start(m.id);
      s.objectiveIndex = i;
      m.objectives.slice(0, i).forEach((q) => { s.objectiveCompletedAt[q.id] = 0; });
      const d = objectiveStatus(s, ctx)!.detail;
      expect(d, m.id).toBeTruthy();
      expect(d, m.id).not.toContain('99');
    });
  });
  it('점령: 적이 안에 있으면 멈췄다고 말한다', () => {
    const { state: s, ctx } = start('relayCapture');
    const p = ctx.pointDefs.get('relayA')!;
    s.units = [];
    expect(objectiveStatus(s, ctx)!.detail).toContain('병력을 보내');
    spawnUnit(s, s.buildable[0], 'player', 'player', p.pos, { type: 'idle' });
    expect(objectiveStatus(s, ctx)!.detail).toContain('점령하는 중');
    spawnUnit(s, 'en_infantry', 'enemy', 'enemyAI', p.pos, { type: 'idle' });
    const st = objectiveStatus(s, ctx)!;
    expect(st.detail).toContain('적이 1기');
    expect(st.warn).toBe(true);
  });
});

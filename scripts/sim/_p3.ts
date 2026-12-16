/** 페이즈 3(13~16장) 봇 승률 표: 시험과 같은 조건(권장 레벨·보통·연구 없음·tests/bot·deepBot). scripts/sim/_p3run.mjs 가 부른다 */
import { commanders, missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';
import { runDeepBot } from '../../tests/deepBot';
import { bossRushInfo } from '../../src/engine/goals';
const DEEP = ['quakeNight', 'firstTunnel', 'swallower', 'descent', 'lastBrood', 'blackMother'];
export function p3(id: string, cmd: string, seed: number) {
  const mission = missions.find((m) => m.id === id)!;
  const deputy = commanders.find((c) => c.id !== cmd)!.id;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: deputy }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  if (DEEP.includes(id)) runDeepBot(s, ctx, 1500); else runBot(s, ctx, 1500);
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  const ob = mission.objectives[s.objectiveIndex];
  let boss = '';
  if (ob?.type === 'bossRush') { const i = bossRushInfo(s, ob); boss = `st${i.stage}:${i.boss ? Math.round(i.boss.hp / i.boss.stats.maxHp * 100) : '-'}`; }
  const ally = mission.map.points.filter((p) => p.ally).map((p) => `${p.id}:${Math.round((s.points[p.id]?.hp ?? 0) / (p.hp ?? 1) * 100)}`).join(',');
  const army = s.units.filter((u) => u.controller === 'player' && u.hp > 0).length;
  return { boss, ally, army, id, cmd, seed, o: s.outcome, t: Math.round(s.time), why: s.endReason ?? '', base: b ? Math.round((s.points[b.id]?.hp ?? 0) / (b.hp ?? 1) * 100) : 0, obj: s.objectiveIndex };
}

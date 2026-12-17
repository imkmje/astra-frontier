/** 패배 원인 진단: 한 판을 돌려 결과·이유·목표 진행·시간을 돌려준다. scripts/sim/_why.mjs 가 불러 돌린다. */
import { missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';
import { frontierBattleMods } from '../../src/data/frontierMap';

export function runWhy(j: { cmd: string; mission: string; seed: number; research?: Record<string, number>; fnode?: string; fkinds?: Record<string, number>; level?: number }) {
  const fr = j.fnode ? frontierBattleMods({ nodeId: j.fnode, kinds: j.fkinds ?? {} }) : null;
  const mission = missions.find((m) => m.id === j.mission)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: j.cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: j.level ?? mission.recommendedLevel, difficulty: 'normal', seed: j.seed, research: j.research ?? {},
    ...(fr ? { extraModifiers: { player: fr.player, enemyAI: fr.enemyAI }, waveMods: fr.waveMods } : {}),
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  s.auto.upgrade = true;
  for (let t = 0; t < 1800 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: true });
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  return { ...j, win: s.outcome === 'victory' ? 1 : 0, why: s.endReason, t: Math.round(s.time), obj: s.objectiveIndex,
    nObj: mission.objectives.length, base: b ? Math.round(((s.points[b.id]?.hp ?? 0) / (b.hp ?? 1)) * 100) / 100 : 0,
    army: s.units.filter((u) => u.side === 'player').length, enemy: s.units.filter((u) => u.side === 'enemy').length, lvl: mission.recommendedLevel };
}

/** 사령관·교리 비교용 한 판 (scripts/sim/sweep.mjs 가 부른다). 봇이 자동 생산·자동 스킬·궁극기를 켜고 끝까지 돌린다 */
import { commanders, missions } from '../../src/data/registry';
import { CHAPTER_END } from '../../src/data/lore/commanderLines';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export const MIS = [...new Set(['relayCapture', ...Object.keys(CHAPTER_END)])];
export const CMDS = commanders.map((c) => ({ id: c.id, name: c.name, hero: !!c.hero, docs: (c.doctrines ?? []).map((d) => ({ id: d.id, name: d.name, lv: d.unlockLevel })) }));
export interface Job { cmd: string; doc?: string; mission: string; seed: number; level?: number; diff?: string }
export const key = (j: Job) => [j.cmd, j.doc ?? '', j.mission, j.seed, j.level ?? 0, j.diff ?? 'normal'].join('|');

export function play(j: Job) {
  const mission = missions.find((m) => m.id === j.mission)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: j.cmd, deputyId: 'dp_hana', doctrineId: j.doc } as never, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: j.level ?? mission.recommendedLevel, difficulty: (j.diff ?? 'normal') as never, seed: j.seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  for (let t = 0; t < 1800 && s.outcome === 'running'; t += 5) runBot(s, ctx, 5, { useUlt: true });
  const b = mission.map.points.find((p) => p.kind === 'playerBase');
  return {
    k: key(j), ...j, win: s.outcome === 'victory' ? 1 : 0, base: b ? Math.round(Math.max(0, (s.points[b.id]?.hp ?? 0) / (b.hp ?? 1)) * 1000) / 1000 : 0,
    t: Math.round(s.time), kills: s.kills, obj: s.objectiveIndex, nobj: mission.objectives.length, tally: s.docTally,
  };
}

/** 5.4 외전 봇 점검: 승패·시간·보급품·처치·연속 처치·궁극기 사용 */
import { missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';
export function sideBattle(cmd: string, missionId: string, seed: number, level: number) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  let maxEnemy = 0;
  for (let t = 0; t < 900 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true });
    maxEnemy = Math.max(maxEnemy, s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length);
  }
  return { cmd, mission: missionId, seed, level, outcome: s.outcome, why: s.endReason, time: Math.round(s.time), haul: s.haul ?? 0,
    kills: s.kills, combo: s.combo?.best ?? 0, ult: s.ult?.player?.uses ?? 0, maxEnemy, bonus: s.bonus };
}

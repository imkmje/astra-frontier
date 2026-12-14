/** 진단: 한 판을 돌리며 30초마다 병력 구성·공성 상태·목표 거리를 적는다 */
import { missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export function diag(cmd: string, missionId: string, seed: number, level: number, noMechanic = false) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: level, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  const lines: string[] = [];
  for (let t = 0; t < 1500 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true, noMechanic });
    if (Math.round(s.time) % 30 < 5) {
      const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
      const comp: Record<string, number> = {}; const st: Record<string, number> = {};
      for (const u of mine) { comp[u.defId] = (comp[u.defId] ?? 0) + 1; st[u.siegeState] = (st[u.siegeState] ?? 0) + 1; }
      const idle = mine.filter((u) => u.order.type === 'idle').length;
      const enemies = s.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
      const pts = mission.map.points.filter((p) => p.kind !== 'playerBase').map((p) => `${p.id}:${s.points[p.id]?.owner ?? '-'}`).join(' ');
      lines.push(`t=${Math.round(s.time)} kills=${s.kills} enemy=${enemies} alloy=${Math.round(s.resources.alloy)} idle=${idle} ${JSON.stringify(st)} ${JSON.stringify(comp)} | ${pts}`);
    }
  }
  lines.push(`END ${s.outcome} t=${Math.round(s.time)}`);
  return lines.join('\n');
}

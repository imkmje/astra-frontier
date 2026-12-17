/** 한 판의 흐름을 20초마다 찍는다 (기지 내구도·목표 단계·병력 수·적 수·근처 적). */
import { missions } from '../../src/data/registry';
import { createBattle } from '../../src/engine/simulation';
import { runBot } from '../../tests/bot';

export function trace(cmd: string, missionId: string, seed: number) {
  const mission = missions.find((m) => m.id === missionId)!;
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: cmd, deputyId: 'dp_hana' }, theme: { player: '#fff', enemy: '#f00' },
    commanderLevel: mission.recommendedLevel, difficulty: 'normal', seed, research: {},
  });
  s.auto.produceSet = [...s.buildable]; s.auto.skillSet = s.skills.map((k) => k.skillId); s.auto.upgrade = true;
  const b = mission.map.points.find((p) => p.kind === 'playerBase')!;
  const out: string[] = [];
  for (let t = 0; t < 1800 && s.outcome === 'running'; t += 5) {
    runBot(s, ctx, 5, { useUlt: true });
    if (Math.round(s.time) % 20 < 5) {
      const en = s.units.filter((u) => u.side === 'enemy');
      const near = en.filter((u) => Math.hypot(u.pos.x - b.pos.x, u.pos.y - b.pos.y) < 700);
      const kinds: Record<string, number> = {};
      for (const u of near) kinds[u.defId] = (kinds[u.defId] ?? 0) + 1;
      out.push(`${Math.round(s.time)}s obj${s.objectiveIndex} base${Math.round(s.points[b.id].hp)} my${s.units.filter((u) => u.side === 'player').length} en${en.length} near:${JSON.stringify(kinds)} res${Math.round(s.resources.alloy)}/${Math.round(s.resources.ether)}`);
    }
  }
  out.push(`END ${s.outcome} ${Math.round(s.time)} ${s.endReason}`);
  return out.join('\n');
}

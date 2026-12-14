/** 5.3.1 3D 예열에 쓸 병종 목록 (3D 라이브러리를 부르지 않는 가벼운 모듈 — 시험에서 바로 부른다) */
import { commanderById, unitById } from '../data/registry';
import type { BattleState, Controller, MissionDef, Side } from '../engine/types';
/** 5.3.1 이번 판에 나올 수 있는 병종: 사령관(주력·부관·AI 아군)과 작전 데이터 안의 병종 id 를 모두 찾는다 */
export function prewarmList(state: BattleState, mission: MissionDef): { id: string; side: Side; ctl: Controller }[] {
  const out = new Map<string, { id: string; side: Side; ctl: Controller }>();
  const scan = (o: unknown, side: Side, ctl: Controller, depth = 0): void => {
    if (depth > 12 || o == null) return;
    if (typeof o === 'string') { if (unitById.has(o) && !out.has(`${o}:${ctl}`)) out.set(`${o}:${ctl}`, { id: o, side, ctl }); return; }
    if (Array.isArray(o)) { for (const x of o) scan(x, side, ctl, depth + 1); return; }
    if (typeof o === 'object') for (const v of Object.values(o as Record<string, unknown>)) scan(v, side, ctl, depth + 1);
  };
  const lo = state.loadout;
  for (const id of [lo.mainCommanderId, lo.deputyId]) { const c = commanderById.get(id); if (c) scan(c, 'player', 'player'); }
  const ally = state.ally?.commanderId ? commanderById.get(state.ally.commanderId) : undefined;
  if (ally) scan(ally, 'player', 'allyAI');
  scan(mission, 'enemy', 'enemyAI');
  for (const u of state.units) if (!out.has(`${u.defId}:${u.controller}`)) out.set(`${u.defId}:${u.controller}`, { id: u.defId, side: u.side, ctl: u.controller });
  return [...out.values()];
}

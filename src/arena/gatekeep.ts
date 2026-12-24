/** 관문 돌파의 결과 적기: 관문의 승패를 도전에, 끝난 도전을 전적에 한 번만 */
import type { ArenaLog } from '../engine/types';
import { after, loadRun, logOfRun, mineIs, saveRun, type GateRun } from './gates';
import { readArenaLogs, recordArena } from './record';
import type { ArenaState } from './rules';

/** 관문의 승패가 갈렸다. 지금 하는 관문의 판이 아니면(다른 창에서 이미 끝났거나 새 도전을 시작했다) 아무것도 바꾸지 않는다 */
export function endGate(a: ArenaState): boolean {
  const r = loadRun(); if (!mineIs(r, a)) return false;
  const next = after(r, a); saveRun(next); finish(next); return true;
}
/** 끝난 도전을 전적에 적는다. 끝난 때를 도전에 먼저 적어 두었으므로 여러 번 불러도 같은 한 줄이다 */
export function finish(r: GateRun): void {
  if (r.stage !== 'over' && r.stage !== 'clear' || r.logged || r.auto) return;
  if (recordArena(logOfRun(r))) saveRun({ ...r, logged: true });
}
/** 도전을 그만둔다. 관문을 하나라도 치렀으면 거기까지를 전적에 적는다 */
export function quitRun(now = new Date()): void {
  const r = loadRun(); if (!r) return;
  if (r.stage === 'over' || r.stage === 'clear') finish(r); else if (r.log.length && !r.auto) recordArena(logOfRun({ ...r, stage: 'over', at: now.toISOString() }));
  saveRun(null);
}
/** 끝난 도전의 앞뒤 전적 (숙련도와 과제를 견준다) */
export function gainRun(r: GateRun): { before: ArenaLog[]; log: ArenaLog; logs: ArenaLog[] } { const logs = readArenaLogs(), log = logOfRun(r); return { before: logs.filter((l) => l.at !== log.at || l.c !== log.c), log, logs }; }

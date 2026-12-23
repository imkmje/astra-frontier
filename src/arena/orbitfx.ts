import type { UnitState } from '../engine/types';
import type { FinaleStage } from './finale';
import { echoOf } from './orbit';
import type { ArenaState } from './rules';
export const orbitWord = (a: ArenaState, u: UnitState): string => { const n = echoOf(a, u); return n ? `메아리 ${n}` : ''; };
export class OrbitFx { constructor(_st: FinaleStage, _lite = false) { /* 그림은 뒤에 */ } update(_a: ArenaState, _real: number): void { /* */ } dispose(): void { /* */ } }

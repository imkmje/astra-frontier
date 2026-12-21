/**
 * 교리가 고유 장치 수치를 바꾼 사본 (mechanics.mechanicOf 와 화면 renderer 가 함께 쓴다).
 * 스카디(빙판 사냥터)·케일(빙창 돌격)·린네아(얼음 성소) 교리.
 */
import { skaMechanic } from './skadiDoc';
import { hlvMechanic } from './halvarDoc';
import { linMechanic } from './linneaDoc';
import type { BattleState, CommanderMechanic, MechanicOwner } from './types';

export function docMechanic(s: BattleState, who: MechanicOwner, m: CommanderMechanic): CommanderMechanic {
  return linMechanic(s, who, hlvMechanic(s, who, skaMechanic(s, who, m)));
}

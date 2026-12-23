/**
 * 교리가 장치 수치를 따로 정할 때도 숙련이 듣게 하는 도우미.
 * 교리의 고정값에 "숙련이 얹힌 장치 ÷ 숙련 없는 원본 장치" 비율(또는 차이)을 얹는다.
 */
import { commanderById } from '../data/registry';
import type { CommanderMechanic, Id } from './types';

type Of<T extends CommanderMechanic['type']> = Extract<CommanderMechanic, { type: T }>;
/** 숙련을 얹지 않은 원본 장치 */
export function plainMech<T extends CommanderMechanic['type']>(id: Id, type: T): Of<T> | null {
  const m = commanderById.get(id)?.mechanic;
  return m?.type === type ? (m as Of<T>) : null;
}
/** 숙련으로 몇 배가 되었나 (원본이 없거나 0 이면 1) */
export const ratio = (now: number, plain: number | undefined): number => (plain ? now / plain : 1);

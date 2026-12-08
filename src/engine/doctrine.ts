/**
 * 사령관 교리 (1.4.0): 기본 패시브 대신 다른 패시브를 골라 끼운다.
 * 레벨이 모자라거나 없는 교리면 조용히 기본 패시브로 돌아간다.
 */
import type { CommanderDef, DoctrineDef, Id, PassiveDef } from './types';

export function doctrineOf(c: CommanderDef, id: Id | undefined, level: number): DoctrineDef | null {
  if (!id) return null;
  const d = c.doctrines?.find((x) => x.id === id);
  return d && level >= d.unlockLevel ? d : null;
}

/** 이 전투에서 실제로 쓰는 패시브 */
export function activePassive(c: CommanderDef, id: Id | undefined, level: number): PassiveDef {
  return doctrineOf(c, id, level) ?? c.passive;
}

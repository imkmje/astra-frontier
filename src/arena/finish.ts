/** 막타: 지금 평타 한 대면 쓰러질 적 병사를 가려낸다. 가끔 붙는 덤 피해는 세지 않으므로, 표시가 뜬 병사는 한 대에 쓰러진다 */
import type { UnitState } from '../engine/types';
import { isTroop, troopCut, type ArenaState, type HeroSt } from './rules';

/** near 사거리 밖으로 이만큼까지 표시한다 · pull 자동 공격이 막타감에 주는 웃돈 (때리던 병사를 붙드는 힘보다 크고, 영웅보다 앞서지는 않는다) */
export const FINISH = { near: 130, pull: 200 };

export function finishing(a: ArenaState, h: HeroSt, u: UnitState, t: UnitState): boolean {
  const i = a.info.get(t.uid); if (!i || t.hp <= 0 || t.side === u.side || !isTroop(i.kind)) return false;
  return t.hp <= u.stats.attackDamage * 100 / (100 + i.armor * (1 - (h.gear.pen ?? 0))) * troopCut(i, true);
}

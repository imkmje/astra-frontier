/**
 * 7.0 쓰러진 것이 아니라 모습이 바뀌어 전장에서 빠지는 병력 (합쳐짐 · 갑옷으로 입혀짐 · 냉동실로 실려 감).
 * 처치·손실로 세지 않고, 화면에서도 쓰러지는 몸짓이나 폭발을 그리지 않는다.
 */
import type { BattleState, UnitState } from './types';

export function vanish(s: BattleState, u: UnitState): void {
  u.hp = 0; const l = (s.gone ??= []); l.push({ uid: u.uid, at: s.time }); while (l.length && s.time - l[0].at > 4) l.shift();
}

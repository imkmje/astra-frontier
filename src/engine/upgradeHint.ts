/**
 * 5.181 전투 업그레이드 권하기: 자재가 넉넉한데 연구가 놀고 있으면 단추를 빛내고, 한동안 그대로면 무전으로 한 번 알린다.
 * 업그레이드를 하느냐 마느냐로 같은 작전의 승패가 갈리는데, 전에는 살 수 있다는 표시가 없어 자재만 쌓였다.
 */
import type { BattleState } from './types';
import { availableUpgrades, upgradeCost } from './objectives';
import { radioOnce } from './radio';

/** 사고 나서도 이만큼은 남아야 권한다 (병력 생산이 먼저) */
export const HINT_ALLOY_LEFT = 300;
export const HINT_ETHER_LEFT = 30;
/** 이만큼 놀고 있으면 무전으로 알린다 */
export const HINT_AFTER = 20;

/** 지금 업그레이드를 하나 살 만한가: 연구가 비어 있고, 사도 자재가 넉넉히 남는다 */
export function upgradeReady(s: BattleState): boolean {
  if (s.upgradeResearch || s.auto.upgrade || !s.buildable.length || s.outcome !== 'running') return false;
  return availableUpgrades(s).some((u) => {
    const c = upgradeCost(s, u);
    return !!c && s.resources.alloy - c.alloy >= HINT_ALLOY_LEFT && (c.ether === 0 || s.resources.ether - c.ether >= HINT_ETHER_LEFT);
  });
}

/** 매 틱: 놀고 있는 시간을 재고, 오래되면 한 번 알린다 */
export function updateUpgradeHint(s: BattleState): void {
  if (s.radioFlags.upgradeHint) return;
  if (!upgradeReady(s)) { s.upgradeIdleAt = undefined; return; }
  s.upgradeIdleAt ??= s.time;
  if (s.time - s.upgradeIdleAt < HINT_AFTER) return;
  radioOnce(s, 'upgradeHint', '본부', '자재가 넉넉합니다. [업그레이드]에서 병력을 강화하십시오. 그 창의 [자동]을 켜 두면 알아서 연구합니다.', 'info');
}

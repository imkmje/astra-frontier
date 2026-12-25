/** 상점에서 고른 물건 밑에 붙이는 한 줄: 무엇을 만드는 재료인지, 값이 왜 줄었는지 */
import { josa } from '../engine/josa';
import { ITEMS, itemById, priceOf, type Item } from './items';

/** 추천 순서에서 다음에 갖출 완성품 */
export function nextGoal(own: string[], plan: string[]): Item | null {
  const left = [...own];
  for (const id of plan) { const k = left.indexOf(id); if (k < 0) return itemById.get(id) ?? null; left.splice(k, 1); }
  return null;
}
/** rec: 추천 표시가 붙은 물건인가 */
export function partNote(own: string[], plan: string[], it: Item, rec: boolean): string {
  if (it.from) { const { cost } = priceOf(own, it); return cost < it.cost ? `가진 재료 값 ${it.cost - cost} 골드를 뺀 값입니다.` : '재료를 먼저 사 두면 그만큼 값이 줄어듭니다.'; }
  const goal = nextGoal(own, plan);
  if (rec && goal?.from?.includes(it.id)) return `추천 완성품 ${josa(`「${goal.name}」`, '을/를')} 만드는 재료입니다.`;
  return `이것으로 만드는 완성품: ${ITEMS.filter((x) => x.from?.includes(it.id)).map((x) => x.name).join(', ')}`;
}

/** 아이템 그림. 벼린 물건은 아랫변에 두드려 세운 날이 붙는다 (look.css .honed). 가방, 점수판, 결과, 상점이 함께 쓴다 */
import { SkillIcon } from '../ui/SkillIcon';
import { itemById } from './items';

export function ItemPic({ id, honed, size = 86 }: { id: string; /** 그 영웅이 벼린 것들 */ honed?: readonly string[]; size?: number }) {
  const pic = <SkillIcon id={itemById.get(id)!.icon} size={size} />;
  return honed?.includes(id) ? <em className="honed">{pic}</em> : pic;
}

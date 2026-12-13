/**
 * 기원 이름표 (4.66): "망령 망령 소환사"처럼 기원과 칭호가 붙어 읽히지 않게, 기원은 작은 테두리 칸으로 따로 보인다.
 */
import { originName } from '../data/origins';
import type { Origin } from '../engine/types';

export function OriginTag({ origin, color }: { origin: Origin | undefined; color?: string }) {
  return (
    <span className="origin-tag" style={color ? { ['--tag' as string]: color } : undefined}>{originName(origin)}</span>
  );
}

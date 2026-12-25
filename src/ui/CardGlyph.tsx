/** 5.101 리코의 패 여섯 가지 작은 그림 (버튼·전장 공용 모양). 칸 색 위에 어두운 한 가지 색으로 그린다 */
import type { CardKind } from '../engine/types';

const PATH: Record<CardKind, string> = {
  sword: 'M9 1h2l1 1-5 7 1 1-1 1-1-1-2 2-1-1 2-2-1-1 1-1 1 1z',
  shield: 'M6 1l5 1.6V6c0 3-2.2 4.8-5 6-2.8-1.2-5-3-5-6V2.6z',
  boot: 'M3 1h4v5.2l3.6 1.6c.6.3.9.8.9 1.4V11H3z',
  heart: 'M6 11.4L1.6 6.8a2.7 2.7 0 0 1 3.8-3.8L6 3.7l.6-.7a2.7 2.7 0 0 1 3.8 3.8z',
  coin: 'M6 1.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6zM5 3.8h2v4.4H5z',
  bomb: 'M7.4 3.4l1.2-1.2 1.1 1.1-1.2 1.2A4.2 4.2 0 1 1 7.4 3.4zM9.6 1.6l1.6-1 .4.6-1.4 1.2z',
};

export function CardGlyph({ kind, size = 12 }: { kind: CardKind; size?: number }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 12 12.4" style={{ display: 'block' }}><path d={PATH[kind]} fill="currentColor" fillRule="evenodd" /></svg>;
}

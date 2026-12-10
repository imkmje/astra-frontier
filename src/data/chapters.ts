/** 이야기 장 이름 (1.3.0). 미션의 chapter 번호로 묶는다 */
export const CHAPTERS: Record<number, { name: string; blurb: string }> = {
  1: { name: '1장 · 잔해 군단', blurb: '폭주한 옛 개척 기지의 자동 병기들' },
  2: { name: '2장 · 결정 황무지', blurb: '동쪽 황무지에 사는 살아 있는 군체' },
  3: { name: '3장 · 잿빛 고원', blurb: '고원 아래 잠들어 있던 고대 수호 기계 파수대' },
};
export const chapterOf = (m: { chapter?: number; mode?: string }) => (m.mode === 'endless' ? 0 : m.chapter ?? 1);

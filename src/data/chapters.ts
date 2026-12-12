/** 이야기 장 이름 (1.3.0). 미션의 chapter 번호로 묶는다 */
export const CHAPTERS: Record<number, { name: string; blurb: string }> = {
  1: { name: '1장 · 잔해 군단', blurb: '폭주한 옛 개척 기지의 자동 병기들' },
  2: { name: '2장 · 결정 황무지', blurb: '동쪽 황무지에 사는 살아 있는 군체' },
  3: { name: '3장 · 잿빛 고원', blurb: '고원 아래 잠들어 있던 고대 수호 기계 파수대' },
  4: { name: '4장 · 침묵의 빙해', blurb: '성소 문 너머, 얼음 밑에서 올라온 허기 무리' },
  5: { name: '5장 · 하늘문', blurb: '모라의 신호에 깨어난 모든 것이 북쪽 끝 하늘문으로 모인다' },
  6: { name: '6장 · 요람', blurb: '첫 개척선의 관리 지능 「요람」이 깨어나 우리 기지를 직접 노린다' },
  7: { name: '7장 · 마지막 봉인', blurb: '깨어난 선장이 이백 년 전의 진실을 말한다. 약해진 하늘문 틈으로 굶주림이 손을 뻗는다' },
  9: { name: '특수 작전 · 호송과 돌파', blurb: '이야기 밖의 대형 작전. 수송대를 지키고, 전선을 밀어낸다' },
};
export const chapterOf = (m: { chapter?: number; mode?: string }) => (m.mode === 'endless' ? 0 : m.chapter ?? 1);

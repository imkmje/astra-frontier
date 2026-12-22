/** 위키 「이야기」 자료. 게임 대사·작전 설명·기록 보관소에 있는 내용만 쓴다 (지어내지 않는다).
 *  새 장이 생기면 여기에 줄거리(CHAPTER_STORY)와 작전 글(MISSION_STORY)을 함께 쓴다. 빠지면 위키 만들기가 멈춘다. */
export interface MissionStory {
  /** 무슨 일이 있었나 */
  what: string;
  /** 옮겨 실을 대사의 한 토막. extract.ts 가 그 작전 대사에서 찾아 말한 사람과 전문을 붙인다 (없으면 만들기가 멈춘다) */
  quotes?: string[];
}

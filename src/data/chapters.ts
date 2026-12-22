/** (4.86) 이야기 밖의 특수 작전(호송·돌파) 장 번호. 이야기 장과 겹치지 않게 크게 둔다 */
export const SPECIAL_CHAPTER = 90;
/** 5.4 외전: 이야기와 상관없는 놀이 작전. 오늘의 작전·작전 변수·무작위 전장·원정에는 나오지 않는다 */
export const SIDE_CHAPTER = 95;
export const isSideOp = (m: { chapter?: number }) => m.chapter === SIDE_CHAPTER;

/** 이야기 장 이름 (1.3.0). 미션의 chapter 번호로 묶는다 */
export const CHAPTERS: Record<number, { name: string; blurb: string }> = {
  1: { name: '1장 · 잔해 군단', blurb: '폭주한 옛 개척 기지의 자동 병기들' },
  2: { name: '2장 · 결정 황무지', blurb: '동쪽 황무지에 사는 살아 있는 군체' },
  3: { name: '3장 · 잿빛 고원', blurb: '고원 아래 잠들어 있던 고대 수호 기계 파수대' },
  4: { name: '4장 · 침묵의 빙해', blurb: '성소 문 너머, 얼음 밑에서 올라온 허기 무리' },
  5: { name: '5장 · 하늘문', blurb: '모라의 신호에 깨어난 모든 것이 북쪽 끝 하늘문으로 모인다' },
  6: { name: '6장 · 요람', blurb: '첫 개척선의 관리 지능 「요람」이 깨어나 우리 기지를 직접 노린다' },
  7: { name: '7장 · 마지막 봉인', blurb: '깨어난 선장이 이백 년 전의 진실을 말한다. 약해진 하늘문 틈으로 굶주림이 손을 뻗는다' },
  8: { name: '8장 · 귀환선', blurb: '몇 해 만에 하늘에 본국 함대가 뜬다. 반가운 손님인 줄 알았다' },
  9: { name: '9장 · 흡입관', blurb: '조사 기지는 행성의 에테르를 빨아들이는 굴착탑이었다' },
  10: { name: '10장 · 갈라진 연합', blurb: '오텔이 등을 돌리고, 연합이 둘로 갈린다' },
  11: { name: '11장 · 좌표 7', blurb: '하늘문 고리의 일곱째 닻. 봉인이 가장 얇은 곳에 세 세력이 모인다' },
  12: { name: '12장 · 문을 여는 자', blurb: '세베린이 문을 연다. 이 별에 사는 모두가 그 앞을 막아선다' },
  13: { name: '13장 · 땅울림', blurb: '마을 아래가 흔들린다. 뿌리에 먹혀 미친 심층 무리가 땅을 뚫고 올라온다' },
  14: { name: '14장 · 굴의 어미', blurb: '오드라를 따라 굴로 내려가, 아직 버티는 마지막 둥지를 지킨다' },
  15: { name: '15장 · 놓지 않는 손', blurb: '우르샤가 봉인을 붙잡은 채 먹혀 간다. 그 손을 대신 잡는다' },
  16: { name: '16장 · 선주의 방', blurb: '굴 맨 아래, 선주가 남긴 방. 뿌리의 심장과 마지막 기록' },
  17: { name: '17장 · 두드리는 소리', blurb: '닫힌 하늘문 안쪽에서 누군가 두드린다. 문을 짧게 열고, 허공에 뜬 돌길로 건너간다' },
  18: { name: '18장 · 꺼진 해', blurb: '회랑 끝에 해가 꺼진 거울 도시가 있다. 태양족의 고향에 다시 불을 켜며 해의 제단까지 나아간다' },
  20: { name: '20장 · 돌려주는 날', blurb: '벌판에 엎드린 해에게 불씨를 가져다주고, 문에 갇힌 빛을 모두 돌려보낸다. 문을 대신 붙들러 모두가 모인다' },
  19: { name: '19장 · 우리는 문이다', blurb: '두드리던 소리는 문 너머가 아니라 문 안에서 났다. 돌에 남은 자백을 읽고, 지쳐 가는 문을 함께 붙든다' },
  [SPECIAL_CHAPTER]: { name: '특수 작전 · 호송과 돌파', blurb: '이야기 밖의 대형 작전. 수송대를 지키고, 전선을 밀어낸다' },
  [SIDE_CHAPTER]: { name: '외전 · 쉬는 날의 작전', blurb: '본편 밖의 짧은 이야기. 가볍게, 신나게, 조금은 엉뚱하게' },
};
export const chapterOf = (m: { chapter?: number; mode?: string }) => (m.mode === 'endless' ? 0 : m.chapter ?? 1);

/** (4.86) 사가 › 페이즈 › 장. 장 선택 화면이 페이즈마다 묶어 보여 준다 */
export interface PhaseDef { id: number; saga: string; name: string; blurb: string; chapters: number[]; /** 이 작전을 한 번 깨야 열린다 */ unlockMission?: string; lockedHint?: string }
export const PHASES: PhaseDef[] = [
  { id: 1, saga: '하늘문 사가', name: '페이즈 1 · 봉인', blurb: '옛 적들을 잠재우고 하늘문을 다시 봉인한다', chapters: [1, 2, 3, 4, 5, 6, 7] },
  { id: 2, saga: '하늘문 사가', name: '페이즈 2 · 귀환선', blurb: '본국 개척 연합이 도착한다. 문을 열려는 사람들과 맞선다', chapters: [8, 9, 10, 11, 12], unlockMission: 'beyondGate', lockedHint: '7장 「문 너머」를 끝내면 열립니다' },
  // 5.11 페이즈 3: 추천 레벨 13장 17~18 · 14장 18~19 · 15장 19~20 · 16장 20. 작전이 아직 없는 장은 장 선택 화면에 나오지 않는다
  { id: 3, saga: '하늘문 사가', name: '페이즈 3 · 땅 밑', blurb: '굶주림의 뿌리가 땅 밑에서 심층족을 먹어 들어간다. 굴로 내려가 뿌리의 심장을 끊는다', chapters: [13, 14, 15, 16], unlockMission: 'theFork', lockedHint: '12장 「갈림길」을 끝내면 열립니다' },
  { id: 4, saga: '하늘문 사가', name: '페이즈 4 · 문 너머', blurb: '두드리는 소리를 따라 하늘문 안쪽으로 들어간다', chapters: [17, 18, 19, 20], unlockMission: 'rootHeart', lockedHint: '16장 「뿌리 심장」을 끝내면 열립니다' },
];
/** 장이 속한 페이즈. 이야기 밖(특수 작전·연습)은 undefined */
export const phaseOf = (ch: number) => PHASES.find((p) => p.chapters.includes(ch));
/** 페이즈가 아직 잠겨 있는가 (앞 페이즈 마지막 작전을 깨지 않았다) */
export const phaseLocked = (ph: PhaseDef | undefined, clears: (id: string) => number) => !!ph?.unlockMission && clears(ph.unlockMission) <= 0;

/**
 * 5.12 장 잠금: 이야기 장은 바로 앞 장의 마지막 작전(순서가 가장 큰 것)을 한 번 깨야 열린다.
 * - 한 번 열린 장의 작전은 모두 고를 수 있다 (장 안에서는 순서를 묶지 않는다).
 * - 그 장 작전을 이미 하나라도 깬 저장은 그대로 열어 둔다 (예전 저장이 막히지 않게).
 * - 1장, 특수 작전·외전, 연습(끝없는 전선)은 잠그지 않는다. 페이즈 잠금은 phaseLocked 가 따로 본다.
 */
export function chapterLocked(ch: number, missions: Array<{ id: string; chapter?: number; mode?: string; order: number }>, clears: (id: string) => number): boolean {
  if (ch <= 1 || ch === SPECIAL_CHAPTER || ch === SIDE_CHAPTER || !CHAPTERS[ch]) return false;
  const inCh = (c: number) => missions.filter((m) => chapterOf(m) === c);
  if (inCh(ch).some((m) => clears(m.id) > 0)) return false;
  const prev = inCh(ch - 1);
  if (!prev.length) return false;
  const last = prev.reduce((a, b) => (b.order > a.order ? b : a));
  return clears(last.id) <= 0;
}
/** 이야기에서 지금 고를 수 있는 작전인가 (페이즈·장 잠금 둘 다 본다) */
export function missionOpen(m: { id: string; chapter?: number; mode?: string; order: number }, missions: Array<{ id: string; chapter?: number; mode?: string; order: number }>, clears: (id: string) => number): boolean {
  if (clears(m.id) > 0) return true;
  const ch = chapterOf(m);
  return !phaseLocked(phaseOf(ch), clears) && !chapterLocked(ch, missions, clears);
}

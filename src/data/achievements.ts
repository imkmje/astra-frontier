/**
 * 도전 과제 (1.5.0). 전투가 끝날 때마다 한 번씩 확인한다 (세이브에 결과가 반영된 뒤).
 * check 는 순수 함수: 세이브와 방금 끝난 전투 정보만 본다.
 */
import { atLeast } from '../engine/difficulty';
import type { Difficulty, SaveData } from '../engine/types';

export interface BattleFacts {
  missionId: string;
  victory: boolean;
  difficulty: Difficulty;
  time: number;
  kills: number;
  /** 끝났을 때 기지 내구도 비율 (0~1) */
  baseHpRatio: number;
  /** 보너스 목표를 모두 이뤘는가 */
  allBonus: boolean;
  daily: boolean;
  doctrine: boolean;
  endless: boolean;
  /** 장별 미션 id 목록 (데이터에서 넘겨 준다) */
  chapterMissions: Record<number, string[]>;
  commanderIds: string[];
  /** (4.53) 내 궁극기를 쓴 횟수, 궁극기 직후 처치 최고 기록 (없으면 0) */
  ultUses?: number;
  ultBestBurst?: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  check: (save: SaveData, f: BattleFacts) => boolean;
}

const cleared = (save: SaveData, ids: string[]) => ids.length > 0 && ids.every((id) => (save.missions[id]?.clears ?? 0) > 0);

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach_firstWin', name: '첫 승리', description: '작전 하나를 성공합니다.', check: (_, f) => f.victory },
  { id: 'ach_ch1', name: '잔해 정리', description: '1장 작전을 모두 한 번 이상 성공합니다.', check: (s, f) => cleared(s, f.chapterMissions[1] ?? []) },
  { id: 'ach_ch2', name: '황무지의 주인', description: '2장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「자수정」)', check: (s, f) => cleared(s, f.chapterMissions[2] ?? []) },
  { id: 'ach_ch3', name: '성소의 문을 열다', description: '3장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「흑요석」)', check: (s, f) => cleared(s, f.chapterMissions[3] ?? []) },
  { id: 'ach_ch4', name: '침묵을 되찾다', description: '4장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「심연」)', check: (s, f) => cleared(s, f.chapterMissions[4] ?? []) },
  { id: 'ach_ch5', name: '하늘문을 닫다', description: '5장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「잉걸불」)', check: (s, f) => cleared(s, f.chapterMissions[5] ?? []) },
  { id: 'ach_ch6', name: '요람을 깨우다', description: '6장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「새벽」)', check: (s, f) => cleared(s, f.chapterMissions[6] ?? []) },
  { id: 'ach_ch7', name: '마지막 봉인', description: '7장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「봉인」)', check: (s, f) => cleared(s, f.chapterMissions[7] ?? []) },
  { id: 'ach_ch8', name: '첫 포성', description: '8장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「귀환」)', check: (s, f) => cleared(s, f.chapterMissions[8] ?? []) },
  { id: 'ach_ch9', name: '목마름을 끊다', description: '9장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「광맥」)', check: (s, f) => cleared(s, f.chapterMissions[9] ?? []) },
  { id: 'ach_ch10', name: '제1조', description: '10장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「맹세」)', check: (s, f) => cleared(s, f.chapterMissions[10] ?? []) },
  { id: 'ach_ch11', name: '좌표 7', description: '11장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「닻」)', check: (s, f) => cleared(s, f.chapterMissions[11] ?? []) },
  { id: 'ach_ch12', name: '문을 여는 자', description: '12장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「씨앗」)', check: (s, f) => cleared(s, f.chapterMissions[12] ?? []) },
  { id: 'ach_ch13', name: '땅울림', description: '13장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「땅울림」)', check: (s, f) => cleared(s, f.chapterMissions[13] ?? []) },
  { id: 'ach_ch14', name: '굴의 어미', description: '14장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「둥지」)', check: (s, f) => cleared(s, f.chapterMissions[14] ?? []) },
  { id: 'ach_ch15', name: '놓지 않는 손', description: '15장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「버팀대」)', check: (s, f) => cleared(s, f.chapterMissions[15] ?? []) },
  { id: 'ach_ch16', name: '이어 쓰는 사람', description: '16장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「첫 방」)', check: (s, f) => cleared(s, f.chapterMissions[16] ?? []) },
  { id: 'ach_ch17', name: '두드리는 소리', description: '17장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「회랑」)', check: (s, f) => cleared(s, f.chapterMissions[17] ?? []) },
  { id: 'ach_ch19', name: '함께 붙든 문', description: '19장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「기록석」)', check: (s, f) => cleared(s, f.chapterMissions[19] ?? []) },
  { id: 'ach_ch20', name: '다녀왔느냐', description: '20장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「첫 볕」)', check: (s, f) => cleared(s, f.chapterMissions[20] ?? []) },
  { id: 'ach_ch18', name: '해의 불씨', description: '18장 작전을 모두 한 번 이상 성공합니다. (보상: 부대 색 「불씨」)', check: (s, f) => cleared(s, f.chapterMissions[18] ?? []) },
  { id: 'ach_hard', name: '강철 의지', description: '어려움 이상 난이도로 작전을 성공합니다. (보상: 부대 색 「강철」)', check: (_, f) => f.victory && atLeast(f.difficulty, 'hard') && !f.endless },
  { id: 'ach_veryHard', name: '한계 너머', description: '매우 어려움 난이도로 작전을 성공합니다. (보상: 부대 색 「진홍」)', check: (_, f) => f.victory && atLeast(f.difficulty, 'veryHard') && !f.endless },
  { id: 'ach_extreme', name: '끝까지 버틴 사람', description: '극한 난이도로 작전을 성공합니다. (보상: 부대 색 「극광」)', check: (_, f) => f.victory && f.difficulty === 'extreme' && !f.endless },
  { id: 'ach_flawless', name: '철옹성', description: '기지가 한 번도 다치지 않은 채 작전을 성공합니다. (보상: 부대 색 「상아」)', check: (_, f) => f.victory && f.baseHpRatio >= 0.999 && !f.endless },
  { id: 'ach_allBonus', name: '완벽주의', description: '보너스 목표를 모두 이룬 채 작전을 성공합니다.', check: (_, f) => f.victory && f.allBonus },
  { id: 'ach_fast', name: '번개 작전', description: '6분 안에 작전을 성공합니다.', check: (_, f) => f.victory && f.time <= 360 && !f.endless },
  { id: 'ach_kills1000', name: '천 번의 격파', description: '누적 적 처치 1000기. (보상: 부대 색 「황금」)', check: (s) => (s.records?.kills ?? 0) >= 1000 },
  { id: 'ach_endless15', name: '끝없는 방벽', description: '끝없는 전선에서 15웨이브를 막습니다. (보상: 부대 색 「극광」)', check: (s) => Object.values(s.missions).some((m) => (m.bestWaves ?? 0) >= 15) },
  { id: 'ach_maxLevel', name: '역전의 지휘관', description: '사령관 하나를 10레벨까지 키웁니다.', check: (s) => Object.values(s.commanders).some((c) => c.level >= 10) },
  { id: 'ach_apex', name: '정점에 선 지휘관', description: '사령관 하나를 최고 레벨(20)까지 키웁니다.', check: (s) => Object.values(s.commanders).some((c) => c.level >= 20) },
  { id: 'ach_allCommanders', name: '다섯 개의 깃발', description: '다섯 사령관 모두로 한 번 이상 승리합니다. (보상: 부대 색 「장미 수정」)', check: (s, f) => f.commanderIds.every((id) => (s.records?.winsBy[id] ?? 0) > 0) },
  { id: 'ach_ultFirst', name: '최후의 수', description: '궁극기를 처음으로 씁니다.', check: (_, f) => (f.ultUses ?? 0) >= 1 },
  { id: 'ach_ultMany', name: '쉬지 않는 손', description: '한 작전에서 궁극기를 4번 이상 쓰고 승리합니다.', check: (_, f) => f.victory && (f.ultUses ?? 0) >= 4 },
  { id: 'ach_ultBurst', name: '일격 필살', description: '궁극기를 쓴 뒤 5초 안에 적 25기를 쓰러뜨립니다.', check: (_, f) => (f.ultBestBurst ?? 0) >= 25 },
  { id: 'ach_daily', name: '오늘의 임무', description: '오늘의 작전을 성공합니다.', check: (_, f) => f.victory && f.daily },
  { id: 'ach_doctrine', name: '교리 실험', description: '교리를 끼운 채 작전을 성공합니다.', check: (_, f) => f.victory && f.doctrine },
  { id: 'ach_marked1', name: '표적이 된 자', description: '표적 지휘관 전장(20레벨 사령관)에서 처음 승리합니다.', check: (s) => markedTotal(s) >= 1 },
  { id: 'ach_marked10', name: '사냥꾼을 사냥하다', description: '표적 지휘관 전장에서 모두 10번 승리합니다.', check: (s) => markedTotal(s) >= 10 },
  { id: 'ach_marked3cmd', name: '세 개의 표적', description: '서로 다른 사령관 셋으로 표적 지휘관 전장에서 승리합니다.', check: (s) => Object.values(s.records?.markedWinsBy ?? {}).filter((n) => n > 0).length >= 3 },
  { id: 'ach_abyss5', name: '심연에 발을 딛다', description: '심연 등반에서 5층을 돌파합니다.', check: (s) => (s.records?.abyssBest ?? 0) >= 5 },
  { id: 'ach_abyss10', name: '심연 탐사자', description: '심연 등반에서 10층을 돌파합니다. (보상: 그 사령관에게 칭호 「심연 탐사자」와 초상 테두리)', check: (s) => (s.records?.abyssBest ?? 0) >= 10 },
  { id: 'ach_abyss20', name: '심연 정복자', description: '심연 등반에서 20층을 돌파합니다. (보상: 그 사령관에게 칭호 「심연 정복자」와 초상 테두리)', check: (s) => (s.records?.abyssBest ?? 0) >= 20 },
  { id: 'ach_abyss30', name: '심연의 주인', description: '심연 등반에서 30층을 돌파합니다. (보상: 그 사령관에게 칭호 「심연의 주인」과 초상 테두리)', check: (s) => (s.records?.abyssBest ?? 0) >= 30 },
  { id: 'ach_frontier', name: '개척 지도 정복', description: '개척 지도에서 맨 끝 거점을 점령합니다. (보상: 부대 색 「개척지」)', check: (s) => (s.records?.frontierConquests ?? 0) >= 1 },
  { id: 'ach_frontier12', name: '넓은 땅', description: '개척 지도 하나에서 지역 12곳 이상을 점령합니다.', check: (s) => (s.records?.frontierBest ?? 0) >= 12 },
  { id: 'ach_marathon', name: '긴 하루', description: '누적 전투 시간 3시간.', check: (s) => (s.records?.playSeconds ?? 0) >= 3 * 3600 },
];

/** (4.78.1) 표적 지휘관 승리 합 */
function markedTotal(s: SaveData): number { return Object.values(s.records?.markedWinsBy ?? {}).reduce((a, n) => a + n, 0); }

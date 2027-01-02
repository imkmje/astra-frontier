/**
 * 사령관별 도전 과제 (4.11): 사령관마다 4개, 그 사령관을 주력으로 해서 깨야 한다.
 * 보상은 칭호(겉모습)뿐이다. 넷을 다 이루면 그 사령관의 칭호가 기록 화면에 붙는다.
 * 판정은 순수 함수 — 전투 하나가 끝난 뒤 records.ts 에서 확인한다.
 */
import type { BattleFacts } from './achievements';
import { atLeast } from '../engine/difficulty';
import { josa } from '../engine/josa';

export interface ChallengeFacts extends BattleFacts { mainCommanderId: string; mechanicUses?: number }

export interface CommanderChallenge {
  id: string;
  commanderId: string;
  name: string;
  description: string;
  check: (f: ChallengeFacts) => boolean;
}

/** 넷째 과제: 그 사령관다운 싸움 방식 */
type Sig =
  | { kind: 'fort'; ratio: number }      // 기지를 지키며 승리
  | { kind: 'fast'; sec: number }        // 빨리 승리
  | { kind: 'kills'; n: number }         // 한 판에 많이 처치
  | { kind: 'bonus' };                   // 보너스 목표 전부

interface Spec { id: string; mech?: { name: string; n: number }; sig: Sig; sigName: string; title: string }

/** mech = 고유 장치 이름과 횟수 (장치가 없는 사령관은 비움) */
const SPECS: Spec[] = [
  { id: 'valkyrie07', mech: { name: '강하 신호기', n: 6 }, sig: { kind: 'fast', sec: 420 }, sigName: '번개 강하', title: '하늘에서 온 창' },
  { id: 'ironclad', mech: { name: '공성 모드', n: 8 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '움직이지 않는 성벽', title: '강철 포대' },
  { id: 'logan', mech: { name: '성채 주포', n: 5 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '끝까지 지킨다', title: '최후의 방벽' },
  { id: 'seraph', sig: { kind: 'fast', sec: 420 }, sigName: '공중 우세', title: '하늘의 칼날' },
  { id: 'morgan', sig: { kind: 'bonus' }, sigName: '현장 공병의 꼼꼼함', title: '야전 설계자' },
  { id: 'selin', mech: { name: '변이', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '집어삼키는 군체', title: '군체의 어머니' },
  { id: 'veil', mech: { name: '위상 관문', n: 8 }, sig: { kind: 'fast', sec: 420 }, sigName: '틈새로 찌르기', title: '틈의 주인' },
  { id: 'grit', mech: { name: '재조립', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '고철 산더미', title: '고철왕' },
  { id: 'helia', mech: { name: '집광 렌즈', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '태양 아래 잿더미', title: '정오의 태양' },
  { id: 'rien', mech: { name: '잔향 분신', n: 6 }, sig: { kind: 'bonus' }, sigName: '완벽한 공명', title: '메아리의 지휘자' },
  { id: 'arche', mech: { name: '둥지', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '끝없는 무리', title: '모든 둥지의 어미' },
  { id: 'orr', mech: { name: '되감기', n: 5 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '없던 일로', title: '시간의 수선공' },
  { id: 'nox', mech: { name: '일식', n: 6 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '어둠 속의 수호', title: '그늘의 방패' },
  { id: 'echo', mech: { name: '망령 일으키기', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '죽은 자의 행진', title: '망령의 왕' },
  { id: 'magna', mech: { name: '거대 자석', n: 6 }, sig: { kind: 'bonus' }, sigName: '쓸어 담기', title: '고물 제국의 주인' },
  { id: 'borea', mech: { name: '눈보라', n: 6 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '얼어붙은 전선', title: '겨울 그 자체' },
  { id: 'linnea', mech: { name: '얼음 성소', n: 6 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '무너지지 않는 성소', title: '빙하의 수호자' },
  { id: 'vespa', mech: { name: '숙주 장악', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '숙주의 행렬', title: '기생 군락의 여왕' },
  { id: 'lennox', mech: { name: '과부하 폭주', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '혼자서도 충분해', title: '하늘을 나는 천재' },
  { id: 'bran', sig: { kind: 'kills', n: 150 }, sigName: '거신의 행진', title: '무쇠 어미의 조종사' },
  { id: 'velo', mech: { name: '결투 선포', n: 5 }, sig: { kind: 'kills', n: 150 }, sigName: '물러서지 않는 칼', title: '태양족의 첫 기사' },
  { id: 'charon', mech: { name: '영혼 수확', n: 6 }, sig: { kind: 'kills', n: 150 }, sigName: '거두는 자', title: '넋의 거인' },
  { id: 'ion', mech: { name: '위상 돌진', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '틈을 먹는 것', title: '갈라진 결' },
  { id: 'igna', mech: { name: '이동 용광로', n: 8 }, sig: { kind: 'kills', n: 180 }, sigName: '불바다', title: '불기둥의 대장장이' },
  { id: 'maren', mech: { name: '물보라 샘', n: 8 }, sig: { kind: 'fast', sec: 480 }, sigName: '거센 물살', title: '격류의 물길잡이' },
  { id: 'aster', mech: { name: '트와일라잇 동력', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '하늘이 지킨 땅', title: '황혼의 함장' },
  { id: 'odra', mech: { name: '지하 갱도', n: 8 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '끊기지 않는 굴', title: '굴의 어미' },
  { id: 'kshir', mech: { name: '매복 표식', n: 8 }, sig: { kind: 'kills', n: 160 }, sigName: '겹턱의 잔치', title: '덮치는 그림자' },
  { id: 'exmachina', mech: { name: '강림', n: 8 }, sig: { kind: 'kills', n: 160 }, sigName: '백육십의 판결', title: '집행자' },
  { id: 'ursha', mech: { name: '심연 촉수', n: 8 }, sig: { kind: 'bonus' }, sigName: '놓지 않는 손', title: '심연의 손' },
  { id: 'aurea', mech: { name: '천칭', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '기울지 않은 저울', title: '천칭의 주인' },
  { id: 'oyeon', mech: { name: '흐느끼는 종', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '문턱을 넘지 못한 것들', title: '마을의 종지기' },
  { id: 'volkova', mech: { name: '집결', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '흩어진 백오십', title: '떼의 두뇌' },
  { id: 'ruen', mech: { name: '씨앗 심기', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '시들지 않은 정원', title: '정원사' },
  { id: 'grida', mech: { name: '눈사태', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '눈 속의 백오십', title: '눈사태 장군' },
  { id: 'kecht', mech: { name: '탈피', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '깨지지 않은 새 살', title: '허물 벗는 자' },
  { id: 'cecilia', mech: { name: '거울판', n: 12 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '되돌아간 빛', title: '성소의 문지기' },
  { id: 'janu', mech: { name: '층 바꾸기', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '두 겹의 방패', title: '두 세계의 분대장' },
  { id: 'fornax', mech: { name: '별의 용광로', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '거둔 별빛 백오십', title: '별의 대장장이' },
  { id: 'tonica', mech: { name: '악장 바꾸기', n: 10 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '끊기지 않은 연주', title: '마지막 지휘자' },
  { id: 'canon', mech: { name: '판결 기입', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '기록된 백오십', title: '지워지지 않는 이름' },
  { id: 'rahun', mech: { name: '질주', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '백오십 통 배달', title: '멈추지 않는 전령' },
  { id: 'mos', mech: { name: '자리 바꾸기', n: 15 }, sig: { kind: 'kills', n: 150 }, sigName: '바깥문의 하루', title: '바깥문지기' },
  { id: 'pluvia', mech: { name: '나눠 담기', n: 20 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '넘치지 않게', title: '바다를 담은 자' },
  { id: 'vacant', mech: { name: '입혀 주기', n: 20 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '이상 없음', title: '교대를 받은 자' },
  { id: 'yoram', mech: { name: '냉동실', n: 5 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '412번째 등불', title: '아침을 부르는 자' },
  { id: 'anaphora', mech: { name: '따라 하기', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '온 골짜기의 대답', title: '제 목소리를 찾은 자' },
  { id: 'edict', mech: { name: '명령문', n: 8 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '아흔하루째 아침', title: '제 명령을 쓰는 자' },
  { id: 'calix', mech: { name: '적 익히기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '백오십 줄의 기록', title: '기록지기' },
  { id: 'dor', mech: { name: '어깨 맞대기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '한 걸음도 물러서지 않다', title: '대열장' },
  { id: 'irma', mech: { name: '피뢰침', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '벼락 백오십 줄', title: '벼락 관측사' },
  { id: 'tamar', mech: { name: '바람 부르기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '번개 백오십 번', title: '폭풍 항해사' },
  { id: 'sigur', mech: { name: '도끼 던지기', n: 25 }, sig: { kind: 'kills', n: 150 }, sigName: '장작 한 짐', title: '얼음숲 나무꾼' },
  { id: 'muyoung', mech: { name: '탈 바꾸기', n: 40 }, sig: { kind: 'kills', n: 150 }, sigName: '흥겨운 판', title: '탈춤꾼' },
  { id: 'kaya', mech: { name: '정조준', n: 15 }, sig: { kind: 'kills', n: 150 }, sigName: '빗나간 적 없음', title: '현상금 사냥꾼' },
  { id: 'nubi', mech: { name: '홀씨 떼', n: 25 }, sig: { kind: 'kills', n: 150 }, sigName: '분실물 없음', title: '홀씨 배달부' },
  { id: 'ivar', mech: { name: '오로라 드리우기', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '석 달의 밤', title: '극야의 등대수' },
  { id: 'viator', mech: { name: '순례길 떠나기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '길 위의 백오십', title: '순례 인도자' },
  { id: 'hagen', mech: { name: '훈장 수여', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '훈련 성과 백오십', title: '이름을 외우는 교관' },
  { id: 'nadir', mech: { name: '적 무리 던지기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '떨어진 백오십', title: '거꾸로 걷는 이' },
  { id: 'meridia', mech: { name: '해시계 다루기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '그림자 백오십', title: '해시계지기' },
  { id: 'lethe', mech: { name: '자장가 부르기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '깨지 않는 백오십', title: '꿈지기' },
  { id: 'velken', mech: { name: '화구 다루기', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '불길 위의 백오십', title: '화구지기' },
  { id: 'rael', mech: { name: '별 띄우기', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '별 아래 백오십', title: '별지기' },
  { id: 'riko', mech: { name: '패 펴기', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '딴 판 백오십', title: '노름꾼' },
  { id: 'loco', mech: { name: '선로 깔기', n: 8 }, sig: { kind: 'fast', sec: 480 }, sigName: '정시 도착', title: '마지막 기관사' },
  { id: 'silla', mech: { name: '번개 그물', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '그물에 걸린 백오십', title: '군체의 실' },
  { id: 'evan', mech: { name: '결정화 연쇄', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '결정 숲', title: '마지막 소대장' },
  { id: 'miro', mech: { name: '틈 덫', n: 12 }, sig: { kind: 'kills', n: 150 }, sigName: '길 잃은 백오십', title: '미로의 주인' },
  { id: 'marta', mech: { name: '격벽 내리기', n: 8 }, sig: { kind: 'fort', ratio: 0.9 }, sigName: '열하루의 문', title: '문을 지킨 사람' },
  { id: 'teres', mech: { name: '울림 말뚝', n: 10 }, sig: { kind: 'kills', n: 150 }, sigName: '천 길 아래까지', title: '눈먼 작살잡이' },
  { id: 'zarkan', mech: { name: '잡아 던지기', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '맨주먹 백오십', title: '맨주먹의 투사' },
  { id: 'halvar', mech: { name: '빙창 돌격', n: 8 }, sig: { kind: 'kills', n: 150 }, sigName: '하늘에서 떨어진 창', title: '유성의 창' },
  { id: 'skadi', mech: { name: '빙판 사냥터', n: 6 }, sig: { kind: 'fast', sec: 420 }, sigName: '설원의 추격', title: '눈 위의 늑대' },
];

const won = (f: ChallengeFacts) => f.victory && !f.endless;

function sigCheck(s: Sig): (f: ChallengeFacts) => boolean {
  switch (s.kind) {
    case 'fort': return (f) => won(f) && f.baseHpRatio >= s.ratio;
    case 'fast': return (f) => won(f) && f.time <= s.sec;
    case 'kills': return (f) => f.victory && f.kills >= s.n;
    case 'bonus': return (f) => won(f) && f.allBonus;
  }
}
function sigText(s: Sig): string {
  switch (s.kind) {
    case 'fort': return `기지 내구도 ${Math.round(s.ratio * 100)}% 이상을 지키며 작전을 성공합니다.`;
    case 'fast': return `${Math.floor(s.sec / 60)}분 안에 작전을 성공합니다.`;
    case 'kills': return `한 판에 적 ${s.n}기 이상을 처치하고 승리합니다. (끝없는 전선 포함)`;
    case 'bonus': return '보너스 목표를 모두 이룬 채 작전을 성공합니다.';
  }
}

export const COMMANDER_CHALLENGES: CommanderChallenge[] = SPECS.flatMap((sp) => {
  const mine = (f: ChallengeFacts) => f.mainCommanderId === sp.id;
  const list: Omit<CommanderChallenge, 'commanderId'>[] = [
    { id: `cc_${sp.id}_win`, name: '첫 지휘', description: '이 사령관으로 작전을 성공합니다.', check: (f) => won(f) },
    sp.mech
      ? { id: `cc_${sp.id}_mech`, name: `${sp.mech.name} 숙달`, description: `한 판에 ${josa(sp.mech.name, '을/를')} ${sp.mech.n}번 이상 쓰고 승리합니다.`, check: (f) => f.victory && (f.mechanicUses ?? 0) >= sp.mech!.n }
      : { id: `cc_${sp.id}_normal`, name: '전선 유지', description: '보통 이상 난이도에서 기지 내구도 70% 이상을 지키며 승리합니다.', check: (f) => won(f) && f.difficulty !== 'easy' && f.baseHpRatio >= 0.7 },
    { id: `cc_${sp.id}_hard`, name: '어려움 돌파', description: '어려움 이상 난이도로 작전을 성공합니다.', check: (f) => won(f) && atLeast(f.difficulty, 'hard') },
    { id: `cc_${sp.id}_sig`, name: sp.sigName, description: sigText(sp.sig), check: sigCheck(sp.sig) },
  ];
  return list.map((c) => ({ ...c, commanderId: sp.id, check: (f: ChallengeFacts) => mine(f) && c.check(f) }));
});

export const challengesOf = (commanderId: string) => COMMANDER_CHALLENGES.filter((c) => c.commanderId === commanderId);

/** 넷을 다 이루면 받는 칭호 */
export const COMMANDER_TITLE: Record<string, string> = Object.fromEntries(SPECS.map((s) => [s.id, s.title]));

/** 이룬 칭호 (없으면 undefined) */
export function earnedTitle(commanderId: string, achievements: Record<string, string> | undefined): string | undefined {
  const list = challengesOf(commanderId);
  return list.length > 0 && list.every((c) => achievements?.[c.id]) ? COMMANDER_TITLE[commanderId] : undefined;
}

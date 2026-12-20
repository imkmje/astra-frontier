/**
 * 4.81 전우·숙적 조합. 정해진 두 사령관을 주력과 부관으로 함께 출격시키면(순서는 상관없음)
 * 전투가 시작될 때 둘이 짧게 말을 주고받고, 합동 특성 하나가 더 열린다.
 * 기원 시너지와 따로 붙는다. 세기는 부관 패시브 하나 정도로 작게 둔다.
 * 말투 기준: src/data/lore/commanderStories.ts 의 voice.
 */
import type { Id, StatModifier } from '../engine/types';

export interface CommanderPair {
  id: Id;
  a: Id;
  b: Id;
  kind: '전우' | '숙적';
  /** 둘 사이를 한 줄로 */
  bond: string;
  /** 전투 시작 대사: [a 의 말, b 의 말] — 주력이 누구든 a 가 먼저 말한다 */
  lines: [string, string];
  trait: { name: string; description: string; modifiers: StatModifier[] };
}

export const COMMANDER_PAIRS: CommanderPair[] = [
  { id: 'pr_deepHunt', a: 'odra', b: 'kshir', kind: '전우',
    bond: '굴을 잇는 어미와, 그 굴 끝에서 숨죽이는 사냥꾼.',
    lines: ['굴은 파 두었다. 기다려라.', '기다린다. …지금.'],
    trait: { name: '굴 끝의 턱', description: '모든 병력 체력 +4%, 잠복 첫 공격 +10%',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.04 }, { stat: 'burrow', op: 'add', value: 0.1 }] } },
  { id: 'pr_deepGrip', a: 'kshir', b: 'ursha', kind: '숙적',
    bond: '먹이를 먼저 문 쪽이 임자라는 사냥꾼과, 한번 잡으면 놓지 않는 촉수.',
    lines: ['내 먹이다. 손 대지 마라.', '……놓지 않는다.'],
    trait: { name: '먼저 문 쪽', description: '모든 병력 공격력 +4%, 느려지거나 붙잡힌 적에게 주는 피해 +5%',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.04 }, { stat: 'shatter', op: 'add', value: 0.05 }] } },
  { id: 'pr_lastOut', a: 'logan', b: 'valkyrie07', kind: '전우',
    bond: '맨 먼저 뛰어내리는 사람과 맨 마지막에 빠져나오는 사람.',
    lines: ['07, 이번에도 먼저 내려가겠지. 뒤는 내가 막는다.', '알고 있다. 그래서 뛴다.'],
    trait: { name: '처음과 마지막', description: '모든 병력 받는 피해 -4%, 이동 속도 +4%',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.04 }, { stat: 'moveSpeed', op: 'mul', value: 0.04 }] } },
  { id: 'pr_rebuilt', a: 'ironclad', b: 'morgan', kind: '전우',
    bond: '무너진 개척단의 포병과, 그 폐허에서 기둥을 고르는 공병.',
    lines: ['포대 자리. 3분.', '3분이면 기초도 못 다져요. ……2분 반에 해 드리죠.'],
    trait: { name: '다시 쌓은 포대', description: '방어 시설 공격력 +15%, 모든 병력 사거리 +3%',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.15, filter: { tagsAny: ['structure'] } }, { stat: 'attackRange', op: 'mul', value: 0.03 }] } },
  { id: 'pr_wings', a: 'seraph', b: 'aster', kind: '전우',
    bond: '구름 사이를 나는 정찰 비행사와, 그 위 궤도에 떠 있는 함장.',
    lines: ['함장님, 오늘도 거기 계시죠? 위에서 손 흔들게요!', '늘 같은 자리에 있소. 마음껏 날아 보시오.'],
    trait: { name: '하늘의 눈', description: '모든 병력 사거리 +4%, 공격 속도 +3%',
      modifiers: [{ stat: 'attackRange', op: 'mul', value: 0.04 }, { stat: 'attackCooldown', op: 'mul', value: -0.03 }] } },
  { id: 'pr_uneasy', a: 'selin', b: 'vespa', kind: '숙적',
    bond: '군체를 살리려는 학자와, 쓸모 있는 것만 살려 두는 여왕.',
    lines: ['베스파, 오늘은 아이들을 숙주로 쓰지 마세요.', '쓸모 있으면 살려 두죠. 오늘은 당신이 쓸모 있네요.'],
    trait: { name: '불편한 동맹', description: '모든 병력 흡혈 +3%, 초당 체력 회복 +0.2%',
      modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.03 }, { stat: 'regen', op: 'add', value: 0.002 }] } },
  { id: 'pr_unbound', a: 'zarkan', b: 'arche', kind: '숙적',
    bond: '군체의 혹을 떼어 내려는 격투가와, 그 혹을 "우리"라 부르는 모체.',
    lines: ['모체. 네 새끼가 아직 내 팔에 붙어 있다.', '그 아이는 너를 골랐어. 우리는 그렇게 기억해.'],
    trait: { name: '길들지 않는 혹', description: '생체 병력 최대 체력 +5%, 공격력 +4%',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.05, filter: { tagsAny: ['bio'] } }, { stat: 'attackDamage', op: 'mul', value: 0.04, filter: { tagsAny: ['bio'] } }] } },
  { id: 'pr_seam', a: 'ion', b: 'veil', kind: '숙적',
    bond: '공간의 틈을 먹는 검객과, 그 틈을 접어 길을 내는 측량사.',
    lines: ['……네 문. 맛있어 보인다.', '좌표 고정. 이번 관문은 건드리지 마.'],
    trait: { name: '어긋난 좌표', description: '모든 병력 이동 속도 +6%, 공격 속도 +3%',
      modifiers: [{ stat: 'moveSpeed', op: 'mul', value: 0.06 }, { stat: 'attackCooldown', op: 'mul', value: -0.03 }] } },
  { id: 'pr_daynight', a: 'helia', b: 'nox', kind: '숙적',
    bond: '밝은 길 노래를 부르는 기술자와, 잊힌 어둠의 노래를 지키는 자.',
    lines: ['녹스, 오늘은 밝은 노래로 맞춰 주구려.', '빛만 부르면 그림자가 길을 잃느니. 반 소절은 내가 맡으리라.'],
    trait: { name: '낮과 밤의 노래', description: '모든 스킬 재사용 대기 -6%',
      modifiers: [{ stat: 'skillCooldown', op: 'mul', value: -0.06 }] } },
  { id: 'pr_chorus', a: 'echo', b: 'charon', kind: '전우',
    bond: '넋의 목소리를 듣는 소환사와, 넋을 가슴에 거두는 거인.',
    lines: ['카론, 당신 가슴 속 넋들이 또 배고프다고 해요.', '……알고 있다. 오늘은 우리가 먹일 차례다.'],
    trait: { name: '넋의 합창', description: '모든 병력 공격력 +5%',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.05 }] } },
  { id: 'pr_scrapyard', a: 'grit', b: 'bran', kind: '전우',
    bond: '폐기장에서 함께 자란 정비공과 거신 조종사.',
    lines: ['브란, 무쇠 어미 왼쪽 무릎 아직 삐걱대지?', '어미가 그러는데, 네가 고쳐 주면 안 아프대.'],
    trait: { name: '폐기장 남매', description: '기계·차량 병력 공격 속도 +5%, 최대 체력 +4%',
      modifiers: [{ stat: 'attackCooldown', op: 'mul', value: -0.05, filter: { tagsAny: ['mech', 'vehicle'] } }, { stat: 'maxHp', op: 'mul', value: 0.04, filter: { tagsAny: ['mech', 'vehicle'] } }] } },
  { id: 'pr_haggle', a: 'igna', b: 'magna', kind: '숙적',
    bond: '쇳덩이를 녹이는 대장장이 동생과, 쇳덩이로 장사하는 고물상 두목 언니. 만나면 쇳값으로 싸우고, 떨어지면 서로 걱정한다.',
    lines: ['언니! 지난번 넘긴 쇳덩이, 절반이 녹슨 거였어!', '녹도 쇠야, 동생아. 식구라고 값 깎아 주는 거 아니다.'],
    trait: { name: '자매의 쇳값 흥정', description: '병력 비용 -3%, 모든 병력 공격력 +3%',
      modifiers: [{ stat: 'unitCost', op: 'mul', value: -0.03 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }] } },
  { id: 'pr_hunt', a: 'borea', b: 'skadi', kind: '전우',
    bond: '얼음 위를 지키는 지휘관과, 얼음 밑을 사냥하는 사냥꾼.',
    lines: ['스카디, 바람이 뭐라고 하지?', '배고픈 냄새요. 오늘은 우리가 먼저 물어요.'],
    trait: { name: '사냥 대형', description: '느려진 적에게 주는 피해 +8%, 냉기 +0.03',
      modifiers: [{ stat: 'shatter', op: 'add', value: 0.08 }, { stat: 'chill', op: 'add', value: 0.03 }] } },
  { id: 'pr_wall', a: 'halvar', b: 'linnea', kind: '전우',
    bond: '마을을 지킨 마지막 창잡이와, 성소 벽화를 지키는 수호자.',
    lines: ['린네아. 창끝이 닿는 곳까지는 내가 맡는다.', '그 너머는 제 얼음이 막을게요. 이번엔 아무도 가라앉지 않아요.'],
    trait: { name: '얼음 성벽', description: '모든 병력 최대 체력 +4%, 받는 피해 -3%',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.04 }, { stat: 'damageTaken', op: 'mul', value: -0.03 }] } },
  { id: 'pr_verdict', a: 'exmachina', b: 'aurea', kind: '전우',
    bond: '판결을 집행하는 자와, 그 판결의 무게를 다는 자. 성소에서부터 같은 판결을 나눠 왔다.',
    lines: ['판결은 내려졌다. 무게를 달아라.', '이미 달았다. 기울지 않는다. 집행하라.'],
    trait: { name: '판결과 저울', description: '모든 병력 최대 체력 +3%, 공격력 +3%',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.03 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }] } },
  { id: 'pr_slowCure', a: 'selin', b: 'evan', kind: '전우',
    bond: '잠식을 늦추려는 학자와, 그 학자에게 하루하루를 맡긴 소대장.',
    lines: ['에반, 오늘 갑각은 어제보다 덜 번졌어요. 무리하지 마세요.', '확인. 오늘도 내 발로 걷는다.'],
    trait: { name: '늦춰진 잠식', description: '생체 병력 재생 초당 +0.3%, 받는 피해 -3%',
      modifiers: [{ stat: 'regen', op: 'add', value: 0.003, filter: { tagsAny: ['bio'] } }, { stat: 'damageTaken', op: 'mul', value: -0.03, filter: { tagsAny: ['bio'] } }] } },
  { id: 'pr_ripeHost', a: 'vespa', b: 'evan', kind: '숙적',
    bond: '좋은 숙주를 알아보는 여왕과, 아직 제 몸을 내줄 생각이 없는 소대장.',
    lines: ['그 갑각, 참 잘 자랐네요. 다 익으면 제가 가져갈게요.', '아직 내 몸이다. 손대면 쏜다.'],
    trait: { name: '탐나는 숙주', description: '모든 병력 흡혈 +4%, 공격력 +3%',
      modifiers: [{ stat: 'lifesteal', op: 'add', value: 0.04 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }] } },
  { id: 'pr_oldLine', a: 'logan', b: 'evan', kind: '전우',
    bond: '정찰 소대를 내보냈던 옛 상관과, 혼자 돌아온 소대장.',
    lines: ['에반, 이번엔 다 같이 돌아오는 거다.', '…알겠습니다, 대장님. 우리— 제 소대, 대열 유지.'],
    trait: { name: '옛 대열', description: '모든 병력 받는 피해 -4%, 사거리 +3%',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.04 }, { stat: 'attackRange', op: 'mul', value: 0.03 }] } },
  { id: 'pr_losingPeople', a: 'evan', b: 'volkova', kind: '전우',
    bond: '하나는 군체에게, 하나는 기계에게 사람을 조금씩 잃어 가는 둘.',
    lines: ['볼코바. 오늘 당신, 몇 기나 남았나.', '사천백열두 기. 어제보다 셋 줄었군. 당신 갑각은 어제보다 2밀리미터. 흥미롭군, 우리 둘 다.'],
    trait: { name: '사람으로 남기', description: '모든 병력 받는 피해 -3%, 공격력 +3%',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.03 }, { stat: 'attackDamage', op: 'mul', value: 0.03 }] } },
  { id: 'pr_wornVsBecome', a: 'lennox', b: 'volkova', kind: '숙적',
    bond: '기계를 입고 날아다니는 발명가와, 기계가 되어 버린 연구자. 서로의 설계가 영 못마땅하다.',
    lines: ['볼코바 박사, 드론 수천 기? 과하잖아. 잘 만든 한 벌이면 충분한데.', '한 벌은 한 번 부서지면 끝이지. 일곱 번째 판이라고 했나. 흥미롭군. 다시 해 봐.'],
    trait: { name: '설계 경쟁', description: '기계(기계 보행·차량·드론) 병력 공격력 +4%, 이동 속도 +3%',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.04, filter: { tagsAny: ['mech', 'vehicle', 'drone'] } }, { stat: 'moveSpeed', op: 'mul', value: 0.03, filter: { tagsAny: ['mech', 'vehicle', 'drone'] } }] } },
  { id: 'pr_fieldNotes', a: 'selin', b: 'volkova', kind: '전우',
    bond: '군체를 아이처럼 돌보는 생물학자와, 스스로 떼가 되어 버린 신경 연구자. 서로의 관찰 기록을 바꿔 읽는다.',
    lines: ['볼코바 박사님, 군체도 서로의 신호로 한 몸처럼 움직여요. 박사님 드론들처럼요.', '그렇다면 나는 군체에 가까운 셈이군. 기록해 두지. 관찰 대상 1번, 나.'],
    trait: { name: '바꿔 읽은 기록', description: '모든 병력 재생 초당 +0.2%, 스킬 재사용 -5%',
      modifiers: [{ stat: 'regen', op: 'add', value: 0.002 }, { stat: 'skillCooldown', op: 'mul', value: -0.05 }] } },
  { id: 'pr_motherThread', a: 'arche', b: 'silla', kind: '전우',
    bond: '군체의 어미와, 어미의 목소리를 온 군체에 실어 나르는 실.',
    lines: ['실라… 우리의 말을 멀리까지 전해 줘. 오래된 정원의 노래도.', '…다 이어 둘게. 어미의 목소리, 하나도 끊기지 않게.'],
    trait: { name: '어미의 신경망', description: '생체 병력 받는 피해 -4%, 이동 속도 +4%',
      modifiers: [{ stat: 'damageTaken', op: 'mul', value: -0.04, filter: { tagsAny: ['bio'] } }, { stat: 'moveSpeed', op: 'mul', value: 0.04, filter: { tagsAny: ['bio'] } }] } },
  { id: 'pr_wovenVoice', a: 'evan', b: 'silla', kind: '숙적',
    bond: '머릿속에 군체의 목소리를 짜 넣은 거미와, 그 실을 끝내 끊어 내려는 소대장.',
    lines: ['…에반. 아직 들리지? 내가 짠 실이야. 너도 이어져 있어.', '들린다. 그래서 안다. 네 실이 어디서 끊기는지.'],
    trait: { name: '엉킨 실', description: '모든 병력 공격력 +4%, 공격 속도 +3%',
      modifiers: [{ stat: 'attackDamage', op: 'mul', value: 0.04 }, { stat: 'attackCooldown', op: 'mul', value: -0.03 }] } },
  { id: 'pr_engineRoom', a: 'loco', b: 'grit', kind: '전우',
    bond: '사십 년 기관차를 몬 늙은 기관사와, 그 기관차를 고쳐 주는 폐기장 정비공. 할아버지와 손녀처럼 투덜대며 붙어 다닌다.',
    lines: ['그리트, 화실 문짝이 또 덜컹거린다. 네가 고친 지 사흘밖에 안 됐는데.', '할아버지가 사흘 내내 한계까지 달렸잖아! 기차가 비명을 질러도 몰라요?'],
    trait: { name: '기관실 정비', description: '기계·차량 병력 최대 체력 +5%, 재생 초당 +0.2%',
      modifiers: [{ stat: 'maxHp', op: 'mul', value: 0.05, filter: { tagsAny: ['mech', 'vehicle'] } }, { stat: 'regen', op: 'add', value: 0.002, filter: { tagsAny: ['mech', 'vehicle'] } }] } },
  { id: 'pr_scrapPrice', a: 'loco', b: 'magna', kind: '숙적',
    bond: '제 기관차를 끝까지 고철로 넘기지 않는 기관사와, 그 기관차에 값을 매겨 둔 고물상 두목.',
    lines: ['영감님, 그 기관차 아직도 안 파쇼? 값은 넉넉히 쳐 드린다니까.', '내가 숨 쉬는 동안은 고철 아니야. 그 자석 이 선로 근처에 들이대지 마라.'],
    trait: { name: '흥정 없는 화물', description: '병력 비용 -3%, 모든 병력 이동 속도 +4%',
      modifiers: [{ stat: 'unitCost', op: 'mul', value: -0.03 }, { stat: 'moveSpeed', op: 'mul', value: 0.04 }] } },
];

/** 주력·부관 두 사람이 이루는 조합 (없으면 undefined) */
export function pairOf(mainId: Id | undefined, deputyId: Id | undefined): CommanderPair | undefined {
  if (!mainId || !deputyId) return undefined;
  return COMMANDER_PAIRS.find((p) => (p.a === mainId && p.b === deputyId) || (p.b === mainId && p.a === deputyId));
}

/** 한 사령관이 낀 조합들 (편성 화면 힌트) */
export const pairsWith = (id: Id) => COMMANDER_PAIRS.filter((p) => p.a === id || p.b === id);

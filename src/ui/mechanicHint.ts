/**
 * 고유 장치 처음 써 보기 안내 (3.4.0): 지금 전투 상태를 보고 어떤 말을 할지 정한다.
 * 화면(React)과 떼어 두어 시험할 수 있게 했다. 사령관마다 한 번 써 보면 다시 나오지 않는다.
 */
import { unitById } from '../data/registry';
import { mechanicOf } from '../engine/mechanics';
import { isBig, pourPlan } from '../engine/pour';
import { freeArmors } from '../engine/wear';
import { coldOf } from '../engine/coldRoom';
import type { BattleState } from '../engine/types';
import { josa } from '../engine/josa';
import { axeSet } from '../engine/axes';
import { deadeyeOpen } from '../engine/bounty';
import { flockFill } from '../engine/flock';
import { doctrineText } from './doctrineText';

export interface MechanicHint {
  /** 단계 이름 (바뀌면 카드를 다시 보여 준다) */
  key: string;
  title: string;
  text: string;
  /** 지금 버튼을 누를 때인가 (버튼을 깜빡여 가리킨다) */
  now: boolean;
}

const KEY = 'astra-frontier.mechTried';

export function triedMechanics(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
export function markMechanicTried(commanderId: string): void {
  try { const v = new Set(triedMechanics()); v.add(commanderId); localStorage.setItem(KEY, JSON.stringify([...v])); } catch { /* 무시 */ }
}
export function resetMechanicTried(): void {
  try { localStorage.removeItem(KEY); } catch { /* 무시 */ }
}

/** null = 안내할 것 없음 (장치가 없거나 이미 써 봤다). 장치 규칙을 바꾸는 교리를 끼웠으면 그 교리에 맞춘 말로 바꾼다 */
export function mechanicHint(s: BattleState): MechanicHint | null {
  const h = baseHint(s);
  const t = h && doctrineText(s);
  const text = t && (h.now ? t.hint : t.wait ?? t.hint);
  return h && text ? { ...h, text } : h;
}

function baseHint(s: BattleState): MechanicHint | null {
  const m = mechanicOf(s);
  // 라엘은 별 하나로는 아직 써 본 것이 아니다: 별자리를 한 번 이을 때까지 알려 준다
  if (!m || ((m.type === 'sporeFlock' ? s.mechanic.deliveries : m.type === 'boltDash' ? s.mechanic.dashes : m.type === 'placeSwap' ? s.mechanic.swaps : m.type === 'study' ? s.mechanic.studies : m.type === 'phalanx' ? s.mechanic.phalanxes : m.type === 'boltRod' ? s.mechanic.rodsSet : m.type === 'windCall' ? s.mechanic.windsCalled : m.type === 'aurora' ? s.mechanic.aurorasHung : m.type === 'pilgrimage' ? s.mechanic.wayTrips : m.type === 'medals' ? s.mechanic.medalsGiven : m.type === 'gravity' ? s.mechanic.gravThrown : m.type === 'sundial' ? s.mechanic.dialNoons : m.type === 'lullaby' ? s.mechanic.slept : m.type === 'vents' ? s.mechanic.ventBursts : m.type === 'stars' ? s.mechanic.starLinks : s.mechanic.uses) ?? 0) > 0) return null;
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  switch (m.type) {
    case 'biomass':
      return s.mechanic.charge >= 1
        ? { key: 'bio-ready', now: true, title: '생체량 변이 준비 완료', text: '깜빡이는 [생체량 변이]를 누른 뒤, 내 생체 병력이 많이 모인 곳을 누르세요. 그 안의 병력이 고치를 짓고, 체력을 다 채운 채 더 크고 강하게 깨어납니다.' }
        : { key: 'bio-charge', now: false, title: '셀린의 고유 장치: 생체량 변이', text: '내 생체 병력 가까이에서 적이 쓰러지면 [생체량 변이] 아래 막대가 찹니다. 다 차면 다시 알려 드립니다. 셀린은 이 변이를 써야 강해집니다.' };
    case 'titanCannon': {
      const name = unitById.get(m.unitId)?.name ?? '거대 병기';
      const titan = mine.some((u) => u.defId === m.unitId);
      if (!titan) return { key: 'titan-none', now: false, title: '로건의 고유 장치: 성채 주포', text: `주포는 ${josa(name, '이/가')} 전장에 있어야 쏠 수 있습니다. 오른쪽 아래 생산 카드에서 ${josa(name, '을/를')} 뽑아 두세요.` };
      return s.mechanic.charge >= 1
        ? { key: 'titan-ready', now: true, title: '성채 주포 발사 준비 완료', text: '깜빡이는 [성채 주포]를 누른 뒤, 적이 가장 많이 뭉친 곳을 누르세요. 넓은 범위를 한 번에 쓸어 버립니다.' }
        : { key: 'titan-charge', now: false, title: '성채 주포 충전 중', text: `${josa(name, '이/가')} 있는 동안 주포가 천천히 충전됩니다. 다 차면 다시 알려 드립니다.` };
    }
    case 'hand':
      return (s.mechanic.hand?.length ?? 0) >= 2
        ? { key: 'hand-ready', now: true, title: '패를 펴 보세요', text: '깜빡이는 버튼을 누르면 가진 패를 모두 폅니다. 많이 모아 펼수록 강해지지만, 같은 패가 겹쳐 들어오면 판이 깨집니다. 깨질 확률이 버튼에 적혀 있습니다' }
        : { key: 'hand-charge', now: false, title: '리코의 고유 장치: 패 돌리기', text: '패가 한 장씩 자동으로 들어와 버튼에 놓입니다. 두 장이 모이면 다시 알려 드립니다' };
    case 'phaseGate':
      return s.mechanic.charge >= 1
        ? { key: 'gate-ready', now: true, title: '위상 관문을 세워 보세요', text: '깜빡이는 [위상 관문]을 누른 뒤 싸우는 곳 가까이를 누르세요. 기지 앞 관문과 이어져, 새로 뽑은 병력이 걸어가지 않고 그 관문으로 곧장 건너옵니다.' }
        : { key: 'gate-charge', now: false, title: '베일의 고유 장치: 위상 관문', text: '기지 앞에 관문이 하나 서 있습니다. [위상 관문] 아래 막대가 다 차면 전선에 짝 관문을 세울 수 있습니다. 다 차면 다시 알려 드립니다.' };
    case 'echoClone':
      return s.mechanic.charge >= 1
        ? { key: 'echo-ready', now: true, title: '잔향 분신 준비 완료', text: '깜빡이는 [잔향 분신]을 누른 뒤, 지금 싸우고 있는 내 병력이 모인 곳을 누르세요. 병력마다 반투명 분신이 1기씩 곁에 나타나 15초 동안 함께 싸웁니다.' }
        : { key: 'echo-charge', now: false, title: '리엔의 고유 장치: 잔향 분신', text: '[잔향 분신] 아래 막대가 차면 싸우는 병력 곁에 분신을 불러낼 수 있습니다. 큰 싸움이 시작될 때 쓰는 게 좋습니다. 다 차면 다시 알려 드립니다.' };
    case 'solarLens':
      return s.mechanic.charge >= 1
        ? { key: 'lens-ready', now: true, title: '집광 렌즈를 옮겨 보세요', text: '깜빡이는 [렌즈 옮기기]를 누른 뒤 곧 싸울 곳을 누르세요. 노란 빛의 원 안에 있는 내 병력은 더 세게, 더 멀리 쏘고 보호막이 빨리 찹니다.' }
        : { key: 'lens-charge', now: false, title: '헬리아의 고유 장치: 집광 렌즈', text: '지금은 기지 앞을 노란 빛의 원이 비추고 있습니다. 원 안에서 싸우면 강해집니다. [렌즈 옮기기] 막대가 다 차면 다시 알려 드립니다.' };
    case 'raiseDead': {
      // 3.36.2 패시브: 따로 할 일이 없으므로 처음 한 번만 알려 준다
      return { key: 'raise-passive', now: false, title: '에코의 고유 장치: 망령 일으키기 (자동)', text: `누를 필요가 없는 자동 장치입니다. 에코 병력 곁에서 적이 쓰러지면 보랏빛 넋이 남고, 잠시 뒤 그 적의 모습 그대로 일어나 ${Math.round(m.duration)}초 동안 내 편으로 싸웁니다. 동시에 ${m.maxUnits}기까지 서 있을 수 있습니다. 싸움터에 에코 병력을 붙여 두기만 하면 됩니다.` };
    }
    case 'magnet':
      return s.mechanic.charge >= 1
        ? { key: 'magnet-ready', now: true, title: '거대 자석 준비 완료', text: '깜빡이는 [거대 자석]을 누른 뒤, 노란 테의 쇳덩이가 많이 흩어진 싸움터(내 병력 곁)를 누르세요. 쇳덩이가 많을수록 고철 포탑과 벽을 더 많이 세웁니다. 주변의 적 중장갑은 끌려와 잠시 묶입니다.' }
        : { key: 'magnet-charge', now: false, title: '마그나의 고유 장치: 거대 자석', text: '쓰러진 적은 노란 테를 두른 쇳덩이로 남습니다. [거대 자석] 막대가 다 차면 싸움터에 자석을 내려 그 쇳덩이로 고철 포탑·벽을 세울 수 있습니다. 또, 고물 게 5기가 한데 모이면 고철 거인 1기로 합쳐집니다.' };
    case 'eclipse':
      return s.mechanic.charge >= 1
        ? { key: 'eclipse-ready', now: true, title: '일식 준비 완료', text: '깜빡이는 [일식]을 누른 뒤 내 병력이 싸우는 곳을 누르세요. 어둠 속의 적은 사거리가 짧아지고, 내 병력은 숨어서 적이 바짝 다가와야만 노릴 수 있습니다.' }
        : { key: 'eclipse-charge', now: false, title: '녹스의 고유 장치: 일식', text: '[일식] 아래 막대가 다 차면 싸우는 곳에 어둠을 드리울 수 있습니다. 다 차면 다시 알려 드립니다.' };
    case 'frostSanctum':
      return s.mechanic.charge >= 1
        ? { key: 'sanctum-ready', now: true, title: '얼음 성소 준비 완료', text: '깜빡이는 [얼음 성소]를 누른 뒤, 내 병력이 버티며 싸우는 곳을 누르세요. 성소 안의 내 병력은 받는 피해가 크게 줄고 빠르게 회복합니다. 성소가 닫힐 때 안에 남은 적은 잠깐 얼어붙습니다.' }
        : { key: 'sanctum-charge', now: false, title: '린네아의 고유 장치: 얼음 성소', text: '[얼음 성소] 막대가 다 차면 싸우는 곳에 성소를 세워 병력을 지킬 수 있습니다. 린네아와 함께라면 모든 아군이 천천히 체력을 되찾습니다(서리 숨결).' };
    case 'tideSpring':
      return s.mechanic.charge >= 1
        ? { key: 'spring-ready', now: true, title: '물보라 샘 준비 완료', text: '깜빡이는 [물보라 샘]을 누른 뒤, 내 병력이 싸우는 곳을 누르세요. 샘 안의 내 병력은 빨리 달리고 빨리 쏩니다. 안의 적은 느려지고, 몇 초마다 터지는 물보라에 맞아 바깥으로 밀려납니다.' }
        : { key: 'spring-charge', now: false, title: '마렌의 고유 장치: 물보라 샘', text: '[물보라 샘] 막대가 다 차면 싸우는 곳에 샘을 터뜨려 병력을 몰아치게 할 수 있습니다. 마렌의 병력은 원래도 발이 빠르고 손이 빠릅니다(물장구 박자).' };
    case 'burrowNet':
      return s.mechanic.charge >= 1
        ? { key: 'net-ready', now: true, title: '지하 갱도 준비 완료', text: '깜빡이는 [지하 갱도]를 누른 뒤, 내 병력 곁의 앞쪽 땅을 누르세요. 굴 입구가 생깁니다(최대 3개). 새로 뽑은 병력은 집결지에서 가장 가까운 입구로 나오고, 입구 곁 병력은 가려는 곳에 더 가까운 입구로 땅속을 건너갑니다.' }
        : { key: 'net-charge', now: false, title: '오드라의 고유 장치: 지하 갱도', text: '[지하 갱도] 막대가 다 차면 굴 입구를 팔 수 있습니다. 입구를 두 개 이상 파 두면 병력이 땅속으로 빠르게 오갑니다. 심층족 병력은 2초 동안 가만히 있으면 땅속에 숨습니다.' };
    case 'scales': {
      const p = s.mechanic.scales;
      if (s.loadout.doctrineId === 'au_docVerdict') return { key: 'scales-load', now: false, title: '무게 싣기 교리', text: '천칭 접시를 비우지 않습니다. 접시가 찬 만큼 내 병력이 강해지고(오른쪽: 공격력, 왼쪽: 받는 피해 감소), 싸움을 멈추면 접시가 조금씩 빠집니다.' };
      const full = !!p && (p.left >= p.cap - 1e-6 || p.right >= p.cap - 1e-6);
      return full
        ? { key: 'scales-ready', now: true, title: '천칭 접시가 찼습니다', text: '깜빡이는 [천칭] 버튼을 누르세요. 왼쪽 접시(받은 피해)를 비우면 내 병력이 모두 회복하고 보호막을 두르고, 오른쪽 접시(준 피해)를 비우면 가장 무거운 적 3기에게 빛이 내립니다.' }
        : { key: 'scales-charge', now: false, title: '아우레아의 고유 장치: 천칭', text: '[천칭] 버튼 아래 막대 두 줄을 보세요. 내 병력이 맞으면 왼쪽 접시가, 적을 때리면 오른쪽 접시가 찹니다. 가득 찬 접시는 버튼을 눌러 비웁니다. 천인이라 병력이 전투마다 한 번, 쓰러져도 빛으로 다시 일어섭니다.' };
    }
    case 'wailingBell':
      return s.mechanic.charge >= 1
        ? { key: 'bell-ready', now: true, title: '흐느끼는 종 준비 완료', text: '깜빡이는 [종 세우기]를 누른 뒤, 내 병력이 싸우는 곳 가까이를 누르세요. 종을 세운 뒤에는 지도에서 그 종을 직접 누르거나 장치 단추를 눌러 울립니다. 종소리를 들은 적은 겁에 질려 달아나고, 공포가 풀린 뒤에도 한동안 피해를 더 받습니다.' }
        : { key: 'bell-charge', now: false, title: '오연의 고유 장치: 흐느끼는 종', text: '[흐느끼는 종] 막대가 다 차면 싸우는 곳에 장례 종을 세울 수 있습니다(최대 2개). 병력을 한꺼번에 몰고 다녀도 괜찮습니다. 적이 몰려들면 종을 눌러 울리기만 하면 됩니다.' };
    case 'shed':
      return (s.mechanic.shedCharges ?? 0) >= 1
        ? { key: 'shed-ready', now: true, title: '탈피 준비 완료', text: '깜빡이는 [탈피]를 누른 뒤, 체력이 절반 아래로 떨어진 내 병력이 모인 곳을 누르세요. 다친 병력이 허물을 벗고 새 몸으로 일어서며, 벗은 자리에 빈 껍질이 남습니다. 곁의 적은 그 껍질을 먼저 물고, 껍질이 깨지면 독 가루가 퍼집니다.' }
        : { key: 'shed-charge', now: false, title: '케흐트의 고유 장치: 탈피', text: '[탈피] 버튼 왼쪽 위 칸이 모아 둔 탈피입니다(30초마다 1개씩 충전, 최대 2개). 병력이 다쳐도 서두르지 마세요. 여럿이 함께 다쳤을 때 한 번에 벗기면 허물도 여럿 남아 적을 붙잡아 둡니다. [독 껍질]로 허물을 한꺼번에 터뜨릴 수도 있습니다.' };
    case 'garden':
      return (s.mechanic.seedCharges ?? 0) >= 1
        ? { key: 'seed-ready', now: true, title: '씨앗 심기 준비 완료', text: '깜빡이는 [씨앗 심기]를 누른 뒤, 내 병력이 싸우는 곳 바로 뒤의 땅을 누르세요. 싹은 곁의 아군을 회복시키고, 10초 뒤 덤불이 되어 적의 발을 붙잡고, 다시 10초 뒤 나무가 되어 열매를 던집니다. 미리 심어 둘수록 크게 자라 있습니다.' }
        : { key: 'seed-charge', now: false, title: '루엔의 고유 장치: 씨앗 심기', text: '[씨앗 심기] 버튼 왼쪽 위 칸이 모아 둔 씨앗입니다(12초마다 1개씩 충전, 최대 2개). 식물은 4그루까지 기를 수 있고, 시간이 지나면 싹 → 덤불 → 나무로 자랍니다. 가지치기병은 식물 곁에서 더 빨리 칩니다.' };
    case 'avalanche':
      return (s.mechanic.snowCharges ?? 0) >= 1
        ? { key: 'snow-ready', now: true, title: '눈사태 준비 완료', text: '깜빡이는 [눈사태]를 누른 뒤, 적이 몰려 있는 쪽을 누르세요. 그쪽에 가장 가까운 내 병력 앞에서 눈덩이가 굴러갑니다. 멀리 굴러갈수록 커지고, 작은 적은 말려 들어갔다가 얼어붙은 채 풀려납니다. 보스에게 부딪히면 멈추니, 보스 앞의 졸병 무리를 노리세요.' }
        : { key: 'snow-charge', now: false, title: '그리다의 고유 장치: 눈사태', text: '[눈사태] 버튼 왼쪽 위 칸이 모아 둔 눈덩이입니다(25초마다 1개씩 충전, 최대 2개). 멀리 떨어진 적 무리를 향해 굴리면 가는 동안 커져서 더 세게 부딪힙니다. 설산 거인 곁을 지나가게 하면 거인이 걷어차 더 키워 줍니다.' };
    case 'axeThrow':
      return axeSet(s) ? { key: 'sg-set', now: true, title: '도끼를 되불러 보세요', text: '시구르와 도끼 사이에 적이 많을 때 [되부르기]를 누르세요. 돌아오는 길의 적을 모두 벱니다' }
        : s.mechanic.charge < 1 ? { key: 'sg-charge', now: false, title: '시구르의 고유 장치: 도끼 던지기', text: '도끼를 던져 꽂았다가 다시 부르면, 돌아오는 길의 적을 모두 벱니다. 막대가 차면 알려 드립니다' }
          : { key: 'sg-ready', now: true, title: '도끼를 던질 수 있습니다', text: '[도끼 던지기]를 누른 뒤 적 무리 너머의 땅을 누르세요. 멀리 꽂을수록 돌아올 때 많이 벱니다' };
    case 'maskDance':
      return s.mechanic.charge < 1 ? { key: 'mu-worn', now: false, title: '무영의 고유 장치: 탈 바꾸기', text: '무영 곁의 아군이 지금 쓴 탈의 기운을 받습니다. 붉은 탈은 공격, 검은 탈은 방어, 흰 탈은 회복입니다' }
        : { key: 'mu-ready', now: true, title: '탈을 바꿔 보세요', text: '[탈 바꾸기]를 누르면 다음 탈의 기운이 주변에 한 번 퍼집니다. 쉬지 않고 바꾸면 신명이 올라 무영이 빨라집니다' };
    case 'deadeye':
      return deadeyeOpen(s) ? { key: 'ky-open', now: true, title: '한 발 더 쏠 수 있습니다', text: '쓰러뜨렸습니다! 5초 안에 다음 적을 누르세요' }
        : s.mechanic.charge < 1 ? { key: 'ky-charge', now: false, title: '카야의 고유 장치: 정조준', text: '18초마다 큰 한 발을 쏩니다. 그 한 발로 쓰러뜨리면 여섯 발까지 이어집니다' }
        : { key: 'ky-ready', now: true, title: '정조준해 보세요', text: '[정조준]을 누른 뒤 금빛 과녁이 뜬 적을 누르세요. 한 발에 쓰러지면 이어서 쏩니다' };
    case 'sporeFlock': {
      const n = flockFill(s);
      return n >= 0.999 ? { key: 'flk-full', now: true, title: '꽃가루가 가득 찼습니다', text: '[홀씨 떼]를 누른 뒤 다친 아군이 모인 곳을 누르세요. 모은 것이 한꺼번에 쏟아집니다' }
        : { key: 'flk-send', now: n < 0.02, title: '누비의 고유 장치: 홀씨 떼', text: '[홀씨 떼]를 누른 뒤 적이 모인 곳을 누르세요. 적 위에서 꽃가루를 모읍니다' };
    }
    case 'boltDash':
      return s.mechanic.charge < 1 ? { key: 'rh-charge', now: false, title: '라훈의 고유 장치: 질주', text: '라훈이 적 사이를 저절로 내달리며 번개를 튀깁니다. 막대가 차면 알려 드립니다' }
        : { key: 'rh-ready', now: true, title: '달려 보세요', text: '적이 가까이 모였을 때 [질주]를 누르세요. 달리는 중에 다시 누르면 멈추면서 벼락이 터집니다' };
    case 'placeSwap':
      return s.mechanic.charge < 1 ? { key: 'ms-charge', now: false, title: '모스의 고유 장치: 자리 바꾸기', text: '모스 곁의 아군은 덜 다칩니다. 막대가 차면 위험한 아군과 모스의 자리를 맞바꿀 수 있습니다' }
        : { key: 'ms-ready', now: true, title: '자리를 바꿔 보세요', text: '[자리 바꾸기]를 누른 뒤 적에게 맞고 있는 아군을 누르세요. 모스가 대신 서면서 주변의 적을 기절시킵니다' };
    case 'pour': {
      const big = s.units.some((u) => u.controller === 'player' && u.hp > 0 && isBig(u));
      const ready = !big && s.units.some((u) => u.controller === 'player' && u.hp > 0 && !isBig(u) && (() => { const p = pourPlan(s, u.pos); return p.ok || p.reason === 'charge'; })());
      return big ? { key: 'pl-big', now: false, title: '큰 몸이 싸우고 있습니다', text: '큰 몸을 누르면 셋으로 나뉘어 잠시 빨라집니다. 많이 다쳤을 때 나누면 한꺼번에 쓰러지지 않습니다' }
        : ready ? { key: 'pl-ready', now: true, title: '하나로 모아 보세요', text: '[나눠 담기]를 누른 뒤 잔이나 물동이를 누르세요. 주변의 같은 병력이 모여 큰 몸이 됩니다' }
        : { key: 'pl-few', now: false, title: '플루비아의 고유 장치: 나눠 담기', text: '같은 병력이 가까이 모여 있어야 합칠 수 있습니다. 잔을 더 생산하세요' };
    }
    case 'wear': {
      const n = freeArmors(s, 'player').length;
      return !n ? { key: 'vc-none', now: false, title: '바칸트의 고유 장치: 입혀 주기', text: '입힐 빈 갑옷이 없습니다. 빈 갑옷을 생산하거나, 입은 병력을 다시 눌러 갑옷을 내리세요' }
        : s.worn?.length ? { key: 'vc-worn', now: false, title: `갑옷을 입은 병력 ${s.worn.length}기`, text: '갑옷이 부서져도 안의 병력은 다치지 않습니다. 입은 병력을 다시 누르면 갑옷이 내려 따로 싸웁니다' }
        : { key: 'vc-ready', now: true, title: '갑옷을 입혀 보세요', text: '[입혀 주기]를 누른 뒤 아군 하나를 누르세요. 가까운 빈 갑옷이 달려가 감싸고, 공격력이 늘어납니다' };
    }
    case 'coldRoom': {
      const n = coldOf(s).beds.length;
      return !n ? { key: 'yr-empty', now: false, title: '요람의 고유 장치: 냉동실', text: '쓰러질 만큼 맞은 병력이 얼음 침대에 담깁니다. 잃은 것이 아니니 걱정하지 마세요. 깨울 수 있게 되면 알려 드립니다' }
        : s.mechanic.charge < 1 ? { key: 'yr-charge', now: false, title: `침대에 ${n}기가 자고 있습니다`, text: '막대가 차면 한꺼번에 깨울 수 있습니다. 많이 모일수록 깨어날 때 공격력이 크게 늘어납니다' }
        : { key: 'yr-ready', now: true, title: '병력을 깨워 보세요', text: '[냉동실]을 누른 뒤 아군 주변을 누르세요. 자고 있던 병력이 그곳에서 모두 깨어납니다' };
    }
    case 'mimic':
      return s.mechanic.charge < 1 ? { key: 'an-charge', now: false, title: '아나포라의 고유 장치: 따라 하기', text: '전장에서 마지막에 쓰인 스킬을 듣고 기억합니다. 부관의 스킬도 듣습니다. 막대가 차면 알려 드립니다' }
        : { key: 'an-ready', now: true, title: '따라 해 보세요', text: '버튼에 보이는 스킬이 지금 기억한 스킬입니다. [따라 하기]를 누른 뒤 쓸 곳을 누르세요. 에테르가 들지 않습니다' };
    case 'writ':
      return { key: 'ed-ready', now: s.time > 40, title: '에딕트의 고유 장치: 명령문', text: '그대로 두어도 공격력이 쌓입니다. 밀릴 때는 [명령문]을 눌러 「막는다」로, 큰 적이 오면 「큰 적」으로 바꾸세요. 바꾸면 쌓인 공격력은 처음부터입니다' };
    case 'study':
      return s.mechanic.charge < 1 ? { key: 'cx-charge', now: false, title: '칼릭스의 고유 장치: 적 익히기', text: '적의 종류를 익혀 두면 칼릭스의 병력이 그 종류에게 더 강해집니다. 막대가 차면 알려 드립니다' }
        : { key: 'cx-ready', now: true, title: '적을 익혀 보세요', text: '[적 익히기]를 누른 뒤 가장 많이 몰려오는 적을 누르세요. 세 종류까지 기억합니다' };
    case 'phalanx':
      return s.mechanic.charge < 1 ? { key: 'dr-charge', now: false, title: '도르의 고유 장치: 어깨 맞대기', text: '도르의 병력은 모여 있을수록 강합니다. 흩어지지 않게 함께 움직이세요' }
        : { key: 'dr-ready', now: true, title: '줄지어 밀어 보세요', text: '[어깨 맞대기]를 누른 뒤 적이 있는 쪽을 누르세요. 가까운 병력이 줄지어 서서 적을 밀어냅니다' };
    case 'boltRod':
      return s.mechanic.charge < 1 ? { key: 'ir-charge', now: false, title: '이르마의 고유 장치: 피뢰침', text: '이르마의 병력은 움직이며 전기를 모으고, 가득 차면 다음 공격이 곁의 적에게 번개로 옮겨붙습니다. 피뢰침은 그 번개를 모읍니다' }
        : { key: 'ir-ready', now: true, title: '피뢰침을 세워 보세요', text: '[피뢰침]을 누른 뒤 싸움이 벌어진 곳 가까이를 누르세요. 번개 12개가 모이면 큰 벼락이 떨어집니다' };
    case 'windCall':
      return s.mechanic.charge < 1 ? { key: 'tm-charge', now: false, title: '타마르의 고유 장치: 바람 부르기', text: '타마르의 병력은 움직이며 전기를 모읍니다. 가득 차면 다음 공격이 곁의 적에게 번개로 옮겨붙습니다' }
        : { key: 'tm-ready', now: true, title: '바람을 불러 보세요', text: '[바람 부르기]를 누른 뒤 적이 있는 쪽을 누르세요. 바람을 탄 병력은 빠르게 달리고 적은 느려집니다' };
    case 'aurora':
      return (s.mechanic.auroraCharges ?? 0) < 1 ? { key: 'aur-charge', now: false, title: '이바르의 고유 장치: 오로라 드리우기', text: '오로라는 13초마다 1개씩 충전됩니다(최대 2개). 장막 너머로 쏘는 내 공격은 강해집니다' }
        : { key: 'aur-ready', now: true, title: '오로라를 드리워 보세요', text: '[오로라 드리우기]를 누른 뒤 내 병력과 적 사이를 누르세요. 건너오는 적은 얼어붙습니다' };
    case 'pilgrimage':
      return (s.mechanic.wayCharges ?? 0) < 1 ? { key: 'way-charge', now: false, title: '비아토르의 고유 장치: 순례길', text: '이정표는 14초마다 1개씩 충전됩니다(최대 2개). 비아토르의 병력은 걸을수록 강해집니다' }
        : { key: 'way-ready', now: true, title: '무리를 걷게 해 보세요', text: '[순례길]을 누른 뒤 가고 싶은 땅을 한 번 누르세요. 가장 가까운 무리가 빠르게 걸어가고, 닿으면 걸음이 가득 찹니다' };
    case 'medals':
      return (s.mechanic.medals ?? 0) < 1 ? { key: 'medal-charge', now: false, title: '하겐의 고유 장치: 훈장 수여', text: '훈장은 10초마다 1개씩 충전됩니다(최대 3개). 훈장을 주면 그 병사가 한 계급 오릅니다' }
        : { key: 'medal-ready', now: true, title: '병사를 진급시켜 보세요', text: '[훈장 수여]를 누른 뒤 내 병사를 누르세요. 한 병사를 상사까지 올리면 주변의 전우도 빨라집니다' };
    case 'gravity':
      return s.mechanic.gravHeld ? { key: 'grav-throw', now: true, title: '이제 던져 보세요', text: '[들어 올리기]를 다시 누르고 떨어뜨릴 곳을 고르세요. 다른 적 무리 위에 떨어뜨리면 양쪽 모두 피해를 받습니다' }
        : (s.mechanic.gravCharges ?? 0) < 1 ? { key: 'grav-charge', now: false, title: '나디르의 고유 장치: 들어 올리기', text: '15초마다 1회씩 충전됩니다(최대 2회). 적 무리를 공중에 띄운 뒤 원하는 곳에 떨어뜨립니다' }
        : { key: 'grav-ready', now: true, title: '적을 들어 올려 보세요', text: '[들어 올리기]를 누른 뒤 가까이 온 적 무리를 누르세요. 많이 띄울수록 무겁게 떨어집니다' };
    case 'sundial':
      return (s.mechanic.dialCharges ?? 0) < 1 ? { key: 'dial-charge', now: false, title: '메리디아의 고유 장치: 해시계', text: '볕은 14초마다 1개씩 충전됩니다(최대 2개). 땅에 해시계를 세우면 볕이 시곗바늘처럼 돌며 적을 태웁니다' }
        : s.mechanic.dial ? { key: 'dial-noon', now: true, title: '볕을 멈춰 보세요', text: '[해시계]를 누른 뒤 해시계 안에서 적이 많은 쪽을 누르세요. 볕이 그쪽에 5초 동안 멈추고 1.5배로 강해집니다' }
        : { key: 'dial-ready', now: true, title: '해시계를 세워 보세요', text: '[해시계]를 누른 뒤 적과 맞붙은 자리를 누르세요. 볕에 든 적은 타고, 볕에 든 아군은 공격이 빨라집니다' };
    case 'lullaby':
      return (s.mechanic.songCharges ?? 0) >= 1
        ? { key: 'song-ready', now: true, title: '자장가를 불러 보세요', text: '[자장가]를 누른 뒤 적이 모인 땅을 누르세요. 안에서 1초를 머문 적이 잠듭니다. 잠든 적 1기를 때리면 다른 잠든 적도 함께 피해를 받습니다' }
        : { key: 'song-charge', now: false, title: '레테의 고유 장치: 자장가', text: '자장가는 16초마다 1개씩 충전됩니다(최대 2개). 잠든 적은 움직이지도 쏘지도 못하지만, 너무 세게 맞으면 깨어납니다' };
    case 'vents': {
      const vs = s.mechanic.vents ?? [], ripe = vs.some((v) => v.p >= 0.8);
      return !vs.length && (s.mechanic.ventCharges ?? 0) >= 1
        ? { key: 'vent-ready', now: true, title: '화구를 터 보세요', text: '[화구 트기]를 누른 뒤 적이 지나갈 땅을 누르면 화구를 엽니다. 압력은 자동으로 차오릅니다. 적이 화구 위에 왔을 때 버튼을 누르고 화구를 누르면 터집니다' }
        : ripe
          ? { key: 'vent-ripe', now: true, title: '화구가 끓고 있습니다', text: '[화구 트기]를 누른 뒤 끓는 화구를 누르면 터집니다. 적이 그 위에 모였을 때가 가장 좋습니다. 하나가 터지면 다른 화구도 끓어오릅니다' }
          : { key: 'vent-charge', now: false, title: '벨켄의 고유 장치: 화구 트기', text: '화구는 14초마다 1개씩 충전됩니다(최대 2개). 열어 둔 화구는 16초에 걸쳐 압력이 차고, 오래 참을수록 넓고 세게 터집니다' };
    }
    case 'stars': {
      const n = s.mechanic.stars?.length ?? 0;
      return (s.mechanic.starCharges ?? 0) >= 1 && n < 3
        ? { key: 'star-ready', now: true, title: '별을 띄워 보세요', text: `[별자리 잇기]를 누른 뒤 싸움터 주변을 누르면 별을 띄웁니다. 별 3개로 싸움터를 감싸면 삼각형 별자리가 되어, 안의 아군은 강해지고 적은 약해집니다. 작게 그릴수록 효과가 큽니다 (지금 ${n}/3)` }
        : { key: 'star-charge', now: false, title: '라엘의 고유 장치: 별자리 잇기', text: '버튼 왼쪽 위 칸이 모아 둔 별입니다(9초마다 1개씩 충전, 최대 3개). 별 3개가 이어진 뒤에 새 별을 띄우면 가장 오래된 별이 지고 별자리 모양이 바뀝니다' };
    }
    case 'mirror':
      return (s.mechanic.mirrorCharges ?? 0) >= 1
        ? { key: 'mirror-ready', now: true, title: '거울판 준비 완료', text: '깜빡이는 [거울판]을 누른 뒤, 적 궁수·포병이 쏘아 대는 쪽 아군 바로 앞을 누르세요. 거울판 곁의 아군을 노린 화살과 포탄은 거울판이 대신 받아 쏜 적에게 돌려보냅니다. 내 궁수와 성상이 거울판 곁의 적을 쏘면 빛이 한 번 더 튑니다.' }
        : { key: 'mirror-charge', now: false, title: '세실리아의 고유 장치: 거울판', text: '[거울판] 버튼 왼쪽 위 칸이 모아 둔 거울판입니다(15초마다 1개씩 충전, 최대 2개). 거울판은 30초 동안 유지되며, 금이 다섯 번 가면 깨집니다. 금이 많이 갔으면 [거울 닦기]로 지울 수 있습니다.' };
    case 'verdict':
      if (s.loadout.doctrineId === 'cn_docEvidence') return { key: 'verdict-auto', now: false, title: '즉결 심판 교리', text: '판결을 직접 쓰지 않습니다. 봉인 서기와 증거 제출로 적에게 증거를 5겹 쌓으면 그 적에게 8초마다 1개씩 자동으로 판결이 기입됩니다(동시에 2개까지).' };
      return (s.mechanic.verdictCharges ?? 0) >= 1
        ? { key: 'verdict-ready', now: true, title: '판결 기입 준비 완료', text: '깜빡이는 [판결 기입]을 누른 뒤, 체력이 많은 적을 누르세요. 10초 동안 그 적은 더 큰 피해를 받고, 시간이 다 되면 최대 체력의 25%를 한꺼번에 잃습니다. 봉인 서기가 먼저 쏘아 증거를 쌓아 두면 판결이 더 무겁습니다.' }
        : { key: 'verdict-charge', now: false, title: '카논의 고유 장치: 판결 기입', text: '[판결 기입] 버튼 왼쪽 위 마름모가 차면 판결을 쓸 수 있습니다(20초마다 1개씩 충전, 최대 2개). 판결이 내려진 뒤 5초 안에 그 적이 쓰러지면 충전을 조금 돌려받습니다.' };
    case 'phaseShift':
      return s.mechanic.charge >= 1
        ? { key: 'shift-ready', now: true, title: '층 바꾸기 준비 완료', text: '깜빡이는 [층 바꾸기]를 누르세요(조준 없음). 내 병력 모두가 그 자리에서 숨어 있던 쌍둥이와 바뀌고, 바뀌는 순간 곁의 적에게 위상 파열 피해를 줍니다. 앞에 선 몸이 지쳤을 때 바꾸면, 쉬던 몸이 싸우고 지친 몸이 쉽니다.' }
        : { key: 'shift-charge', now: false, title: '야누의 고유 장치: 층 바꾸기', text: '야누의 병력은 1기를 뽑으면 두 몸이 한 쌍으로 나옵니다. 체력 막대 아래 얇은 막대가 숨어 있는 쌍둥이의 체력입니다(숨은 몸은 맞지 않고 조금씩 회복). 적이 가까이 달려들면 빛의 층(근접), 멀리서 쏘면 그늘의 층(원거리)으로 바꾸세요. 첫 사용은 전투 시작 10초 뒤, 그다음은 20초마다입니다.' };
    case 'forge':
      return (s.mechanic.forgeShards ?? 0) >= m.costPer
        ? { key: 'forge-ready', now: true, title: '벼리기 준비 완료', text: `별 조각이 ${m.costPer}개 넘게 모였습니다. [별의 용광로]를 누른 뒤 키우고 싶은 내 병력을 누르세요. 버튼을 길게 누르면 알아서 골라 벼립니다. 같은 병력을 여러 번 벼릴수록 크고 단단해집니다.` }
        : { key: 'forge-charge', now: false, title: '포르낙스의 고유 장치: 별의 용광로', text: '내 병력 곁에서 적이 쓰러지면 별 조각이 생깁니다(정예 3, 보스 10). 조각이 모이면 내 병력 하나를 골라 벼려 키울 수 있습니다. 1단계 10조각, 2단계 20조각…' };
    case 'tempo':
      return s.mechanic.charge >= 1
        ? { key: 'tempo-ready', now: true, title: '악장 바꾸기 준비 완료', text: '깜빡이는 [악장 바꾸기]를 누르면 위쪽에 악장 단추가 나옵니다. 몰아칠 때는 알레그로(공격 속도 +20%), 버틸 때는 아다지오(받는 피해 -20%, 조금씩 회복). 포르티시모 막대가 다 차 있으면 그것도 고를 수 있습니다.' }
        : { key: 'tempo-charge', now: false, title: '토니카의 고유 장치: 박자', text: '전장에는 늘 박자가 흐릅니다. 버튼 왼쪽 위 점 네 개가 한 마디이고, 큰 점(첫 박)이 켜질 때마다 내 병력의 다음 공격이 35% 강해집니다. 누를 것은 없습니다. [악장 바꾸기]는 12초마다 쓸 수 있습니다.' };
    case 'railway':
      return s.mechanic.charge >= 1
        ? { key: 'rail-ready', now: true, title: '선로 깔기 준비 완료', text: '깜빡이는 [선로 깔기]를 누른 뒤, 지도에서 두 점을 차례로 누르세요(또는 한 번에 끄세요). 첫 점은 내 병력 곁이어야 합니다. 싸움줄을 따라 깔면 무장 열차가 앞줄을 오가며 쏘고, 기지에서 전선 쪽으로 깔면 병력이 60% 빨리 달려갑니다.' }
        : { key: 'rail-charge', now: false, title: '로코의 고유 장치: 선로 깔기', text: '[선로 깔기] 막대가 다 차면 선로를 깔 수 있습니다(한 번에 1개, 45초). 선로 위를 무장 열차가 오가며 곁의 적을 쏘고, 선로 곁 150 안의 내 병력은 증기로 조금씩 회복됩니다.' };
    case 'lightningNet': {
      const n = (s.nerve?.player?.edges.length ?? 0) / 2;
      return s.mechanic.charge >= 1 && n > 0
        ? { key: 'net-ready', now: true, title: '번개 그물 준비 완료', text: `깜빡이는 [번개 그물]을 누르세요(조준 없음). 지금 이어진 신경 실 ${n}가닥이 6초 동안 번개로 타올라, 실 위를 지나는 적을 태웁니다. 적이 내 병력 사이로 파고들 때 누를수록 셉니다.` }
        : { key: 'net-charge', now: false, title: '실라의 고유 장치: 번개 그물', text: '서로 160 안에 있는 내 병력은 자동으로 진주빛 신경 실로 이어지고, 실 한 가닥마다 덜 맞습니다(4가닥까지). [번개 그물] 막대가 다 차면 눌러서 모든 실을 번개로 바꾸세요. 병력을 너무 뭉치지 말고 조금 벌려 세우면 그물이 넓어집니다.' };
    }
    case 'crystalChain': {
      const n = s.units.filter((u) => u.side === 'enemy' && u.hp > 0 && (u.corrode?.n ?? 0) >= 1 && s.time - (u.corrode?.at ?? -99) < 8).length;
      return s.mechanic.charge >= 1 && n > 0
        ? { key: 'chain-ready', now: true, title: '결정화 연쇄 준비 완료', text: `깜빡이는 [결정화 연쇄]를 누르세요(조준 없음). 지금 잠식된 적 ${n}기가 한꺼번에 결정으로 터지고, 겹의 절반이 곁의 적에게 번집니다. 잠식이 많이 쌓인 적이 몰려 있을 때 누를수록 셉니다.` }
        : { key: 'chain-charge', now: false, title: '에반의 고유 장치: 결정화 연쇄', text: '에반의 병력이 적을 칠 때마다 잠식이 1겹씩 쌓입니다(최대 10겹, 적 머리 위 호박색 막대). 10겹이 찬 적은 더 큰 피해를 받습니다. [결정화 연쇄] 막대가 다 차면 눌러서 잠식된 적을 모두 터뜨리세요.' };
    }
    case 'riftTrap':
      return s.mechanic.charge >= 1
        ? { key: 'rift-ready', now: true, title: '틈 덫 준비 완료', text: '깜빡이는 [덫 놓기]를 누른 뒤, 적이 지나갈 길목을 누르세요. 밟은 적은 틈에 삼켜졌다가 출구로 굴러 나와 잠깐 어지럽습니다. 출구는 집결지에 두세요. 굴절 사수들이 기다리는 곳이 곧 사격장이 됩니다. 조준 띠의 [출구 옮기기]로 옮길 수 있습니다(옮기면 6초 잠김).' }
        : { key: 'rift-charge', now: false, title: '미로의 고유 장치: 틈 덫', text: '[틈 덫] 막대가 다 차면 길목에 보이지 않는 덫을 놓을 수 있습니다(최대 5개). 덫이 삼킨 적은 출구(놓지 않았으면 집결지)로 나옵니다. 출구를 집결지 사격장에 두고, 덫은 적이 오는 길에 깔아 두세요. 큰 적과 보스는 삼키지 못하고 느려지기만 합니다.' };
    case 'bulkhead':
      return s.mechanic.charge >= 1
        ? { key: 'bulk-ready', now: true, title: '격벽 내리기 준비 완료', text: '깜빡이는 [격벽 내리기]를 누른 뒤, 마르타 앞쪽 적이 몰려오는 길목을 누르세요. 벽은 적 쪽을 보고 서고, 내 병력은 벽 뒤에서 그대로 쏠 수 있습니다. 벽이 많이 막아 냈다 싶으면 버튼을 다시 눌러 벽째 밀고 나가세요.' }
        : { key: 'bulk-charge', now: false, title: '마르타의 고유 장치: 격벽 내리기', text: '[격벽 내리기] 막대가 다 차면 마르타가 철벽을 내려 적의 공격을 막습니다. 리벳 사수를 마르타 등 뒤에 세우면 벽 너머로 안전하게 쏩니다. 보스와 나는 적은 벽을 지나가니 조심하세요.' };
    case 'echoStake':
      return s.mechanic.charge >= 1
        ? { key: 'stake-ready', now: true, title: '울림 말뚝 준비 완료', text: '깜빡이는 [울림 말뚝]을 누른 뒤, 내 병력이 싸우는 곳 앞쪽을 누르세요. 말뚝 주변의 적은 받는 피해가 늘고, 땅속이나 그늘에 숨지 못합니다. 테레스는 말뚝 곁의 적을 더 멀리서 맞힙니다.' }
        : { key: 'stake-charge', now: false, title: '테레스의 고유 장치: 울림 말뚝', text: '[울림 말뚝] 막대가 다 차면 싸우는 곳에 뼈 말뚝을 박을 수 있습니다(최대 3개). 테레스는 같은 적을 잇달아 맞힐수록 더 세게 박히니, 큰 적 하나를 끝까지 노리게 두세요.' };
    case 'ambushMark':
      return s.mechanic.charge >= 1
        ? { key: 'ambush-ready', now: true, title: '매복 표식 준비 완료', text: '깜빡이는 [매복 표식]을 누른 뒤, 적이 지나갈 길목의 내 병력을 누르세요. 그 안의 병력이 곧바로 땅속에 숨고, 적이 다가오면 솟구쳐 첫 공격을 훨씬 세게 넣고 맞은 적을 굳게 합니다.' }
        : { key: 'ambush-charge', now: false, title: '크쉬르의 고유 장치: 매복 표식', text: '[매복 표식] 막대가 다 차면 병력을 길목에 숨겨 덮치게 할 수 있습니다. 크쉬르 병력은 숨어 있다가 하는 첫 공격이 특히 셉니다(+60%). 가만히 2초만 있으면 자동으로 숨습니다.' };
    case 'droneSwarm':
      return s.mechanic.charge >= 1 && s.mechanic.swarmUid === undefined
        ? { key: 'swarm-ready', now: true, title: '집결 준비 완료', text: '깜빡이는 [집결]을 누른 뒤, 내 병력 곁에서 적이 몰려 있는 곳을 누르세요. 병력에 붙은 드론이 모두 날아가 거대한 구조체가 되어 18초 동안 싸웁니다. 병력이 많을수록(드론이 많을수록) 구조체가 크고 셉니다.' }
        : { key: 'swarm-charge', now: false, title: '볼코바의 고유 장치: 집결', text: '볼코바의 기계 병력마다 작은 드론 둘이 따라다니며 함께 쏩니다. [집결] 막대가 다 차면 드론을 한 곳에 모아 거대한 구조체를 만들 수 있습니다. 모여 있는 동안에는 병력의 드론이 쏘지 않으니, 큰 싸움이 붙은 곳에 쓰세요.' };
    case 'tentacle':
      return s.mechanic.charge >= 1
        ? { key: 'tentacle-ready', now: true, title: '심연 촉수 준비 완료', text: '깜빡이는 [심연 촉수]를 누른 뒤, 큰 적이 있는 곳 가까이를 누르세요. 거대 촉수가 솟아 곁의 가장 큰 적을 4초 감아 묶고, 20초 동안 주변을 휘두릅니다.' }
        : { key: 'tentacle-charge', now: false, title: '우르샤의 고유 장치: 심연 촉수', text: '[심연 촉수] 막대가 다 차면 땅에서 거대 촉수를 솟게 할 수 있습니다. 우르샤의 병력은 느려지거나 묶인 적을 더 세게 칩니다(+25%). 먹물·늪으로 적을 느리게 해 두세요.' };
    case 'fieldBuild':
      return s.mechanic.charge >= 1
        ? { key: 'field-ready', now: true, title: '야전 축조 준비 완료', text: '깜빡이는 [야전 축조]를 누른 뒤, 내 병력 곁에서 포대를 세울 땅을 누르세요. 가까운 전투 공병 3기까지가 걸어가 짓습니다. 공병이 많이 붙을수록 빨리 지어지고(1기 12초, 3기 약 5초), 다 지으면 부서질 때까지 남는 포대가 됩니다(최대 2개).' }
        : { key: 'field-charge', now: false, title: '모르간의 고유 장치: 야전 축조', text: '[야전 축조] 막대가 다 차면 공병이 포대를 지을 수 있습니다. 전투 공병이 있어야 하니 공병을 2~3기 뽑아 두세요. 짓는 동안에는 막대가 차지 않습니다.' };
    case 'furnace':
      return s.mechanic.charge >= 1
        ? { key: 'furnace-ready', now: true, title: '이동 용광로 준비 완료', text: '깜빡이는 [이동 용광로]를 누른 뒤, 내 병력이 싸우는 곳을 누르세요. 용광로 주변의 내 병력은 맞힐 때마다 화상을 한 겹 더 쌓고, 주변 적은 열기에 달아오릅니다. 20초 뒤 터지며 쇳물 웅덩이를 흩뿌립니다.' }
        : { key: 'furnace-charge', now: false, title: '이그나의 고유 장치: 이동 용광로', text: '[이동 용광로] 막대가 다 차면 싸우는 곳에 용광로를 세울 수 있습니다. 이그나의 병력은 맞힌 적에게 화상을 쌓습니다. 화상 5겹으로 쓰러진 적은 터지며 곁으로 불이 옮습니다.' };
    case 'hostTakeover':
      return s.mechanic.charge >= 1
        ? { key: 'host-ready', now: true, title: '숙주 장악 준비 완료', text: `깜빡이는 [숙주 장악]을 누른 뒤, 적이 모인 곳(내 병력 곁)을 누르세요. 안의 적 가운데 큰 것부터 ${m.maxUnits}기를 빼앗아 ${Math.round(m.duration)}초 동안 내 병력으로 부립니다. 보스·시설과 아주 큰 적(체력 ${m.hpCap} 초과)은 빼앗을 수 없습니다.` }
        : { key: 'host-charge', now: false, title: '베스파의 고유 장치: 숙주 장악', text: '[숙주 장악] 막대가 다 차면 적 몇 기를 빼앗아 잠시 내 편으로 싸우게 할 수 있습니다. 베스파의 병력은 때린 만큼 체력을 빨아들입니다. 다 차면 다시 알려 드립니다.' };
    case 'iceHunt':
      return s.mechanic.charge >= 1
        ? { key: 'hunt-ready', now: true, title: '빙판 사냥터 준비 완료', text: '깜빡이는 [빙판 사냥터]를 누른 뒤, 내 병력이 싸우는 곳을 누르세요. 얼음판 위의 내 병력은 빨라지고, 위에 선 적은 미끄러져 느려집니다. 스카디의 병력은 느려진 적을 더 세게 칩니다.' }
        : { key: 'hunt-charge', now: false, title: '스카디의 고유 장치: 빙판 사냥터', text: '[빙판 사냥터] 막대가 다 차면 싸우는 곳에 얼음판을 깔 수 있습니다. 스카디의 병력은 느려지거나 얼어붙은 적에게 피해를 더 줍니다(파쇄).' };
    case 'blizzard':
      return s.mechanic.charge >= 1
        ? { key: 'blizzard-ready', now: true, title: '눈보라 준비 완료', text: '깜빡이는 [눈보라]를 누른 뒤, 적이 몰려오는 곳(내 병력 곁)을 누르세요. 안의 적은 크게 느려지고 공격도 굼떠집니다. ' + (s.loadout.doctrineId === 'bor_docAvalanche' ? '눈보라가 내 병력을 따라다니며 맞붙은 적을 덮습니다.' : s.loadout.doctrineId === 'bor_docWinter' ? '냉기가 가득 찬 적은 보레아의 병력이 때리면 얼어붙습니다.' : '눈보라가 끝날 때 아직 안에 남은 적은 잠깐 얼어붙습니다.') }
        : { key: 'blizzard-charge', now: false, title: '보레아의 고유 장치: 눈보라', text: '[눈보라] 아래 막대가 다 차면 싸우는 곳에 눈보라를 부를 수 있습니다. 서리족 병력에게 맞은 적은 잠깐씩 느려집니다. 다 차면 다시 알려 드립니다.' };
    case 'rewind':
      return s.mechanic.charge >= 1
        ? { key: 'rewind-ready', now: true, title: '되감기 준비 완료', text: `깜빡이는 [되감기]를 누른 뒤, 내 병력이 크게 다치거나 쓰러진 곳을 누르세요. 그 안의 병력이 ${m.seconds}초 전 자리와 체력으로 돌아가고, 그사이 쓰러진 병력도 일부 되살아납니다. 큰 싸움 한가운데에서 쓰세요.` }
        : { key: 'rewind-charge', now: false, title: '오르의 고유 장치: 되감기 지대', text: '[되감기] 아래 막대가 다 차면 구역 하나의 시간을 몇 초 전으로 되돌릴 수 있습니다. 바닥의 옅은 하늘색 점은 되돌아갈 자리입니다. 다 차면 다시 알려 드립니다.' };
    case 'spawnNest':
      return s.mechanic.charge >= 1
        ? { key: 'nest-ready', now: true, title: '산란 둥지를 심어 보세요', text: '깜빡이는 [산란 둥지]를 누른 뒤, 싸우는 병력 조금 뒤쪽을 누르세요. 둥지가 새끼를 낳고, 연두색 점막 위의 내 병력은 빨라지고 상처가 아뭅니다. 새로 뽑은 생체 병력도 그 둥지에서 태어납니다.' }
        : { key: 'nest-charge', now: false, title: '아르케의 고유 장치: 산란 둥지', text: '[산란 둥지] 아래 막대가 다 차면 아군 곁에 살아 있는 둥지를 심을 수 있습니다. 다 차면 다시 알려 드립니다.' };
    case 'reassemble': {
      const n = s.mechanic.wrecks?.length ?? 0;
      if (s.mechanic.charge >= 1 && n >= 3) return { key: 'scrap-ready', now: true, title: '재조립 준비 완료', text: '깜빡이는 [재조립]을 누른 뒤, 주황색 잔해 표시가 많이 모인 곳을 누르세요. 쓰러졌던 병력이 그 자리에서 다시 일어납니다.' };
      return { key: 'scrap-wait', now: false, title: '그리트의 고유 장치: 재조립', text: '내 병력이 쓰러지면 그 자리에 주황색 잔해 표시가 남습니다(60초 동안). [재조립] 막대가 차고 잔해가 모이면 다시 알려 드립니다.' };
    }
    case 'dropBeacon':
      return { key: 'beacon', now: true, title: '발키리의 고유 장치: 강하 지점', text: '깜빡이는 [강하 지점]을 누른 뒤 싸우는 곳 가까이를 누르세요. 거기 신호기가 서고, 새로 뽑은 병력이 기지 대신 그곳으로 곧장 떨어집니다.' };
    case 'scrapGrab':
      return { key: 'scrapGrab', now: false, title: `브란의 고유 장치: ${m.name}`, text: `거신 곁에서 적이나 내 기계가 부서지면 그 자리에 고철 더미가 남습니다. [${m.name}] 막대가 차면 눌러 보세요. 거신이 주변의 더미를 끌어와 몸에 덧대어 보호막을 두르고 잠시 더 세게 칩니다. 무거운 적일수록 고철도 많이 나옵니다.` };
    case 'tanker':
      return { key: 'tanker', now: true, title: `세라프의 고유 장치: ${m.name}`, text: `비행 편대가 싸울 때 [${m.name}]을 눌러 보세요. 편대 한가운데에 급유선이 떠서 ${m.duration}초 동안 따라다니며, 곁의 비행 병력을 고치고 더 빨리 쏘게 합니다. 급유선은 싸우지 못하고 격추될 수도 있으니 적 대공 화력이 약할 때 쓰세요.` };
    case 'brawl':
      return { key: 'brawl', now: true, title: `자르칸의 고유 장치: ${m.name}`, text: `자르칸이 주먹으로 적을 맞힐 때마다 투지가 쌓입니다(버튼에 숫자가 보입니다). 투지가 많을수록 주먹이 빨라지고, 궁극기 대맥동도 강해집니다. 자르칸이 적에게 붙으면 [${m.name}]를 눌러 보세요. 곁의 가장 큰 적을 붙잡아 적이 몰린 쪽으로 던져, 떨어진 자리의 적을 기절시킵니다.` };
    case 'duel':
      return { key: 'duel', now: true, title: '벨로의 고유 장치: 결투 선포', text: '벨로가 적에게 다가가면 [결투 선포]를 눌러 보세요. 곁에서 가장 강한 적과 결투가 시작됩니다. 결투 중에는 그 적을 두 배로 베고, 다른 적에게는 덜 맞습니다. 이기면 체력을 되찾고 곁의 아군이 빨라집니다.' };
    case 'phaseDash':
      if (m.chill) return s.mechanic.charge >= 1
        ? { key: 'dash-ready', now: true, title: `${m.name} 준비 완료`, text: `깜빡이는 [${m.name}]을 누른 뒤 케일 곁의 한 곳을 누르세요(멀리 있는 적을 누르면 걸어가다 닿는 거리에서 내달립니다). 케일이 창을 앞세우고 그곳까지 내달려, 지나온 길의 적을 꿰뚫고 잠깐 얼립니다. 적 무리를 뚫고 들어가거나 큰 적에게 붙을 때 쓰세요.` }
        : { key: 'dash-charge', now: false, title: `케일의 고유 장치: ${m.name}`, text: `[${m.name}] 아래 막대가 다 차면 케일이 창을 앞세우고 내달릴 수 있습니다. 처치로 단계가 오르면 창끝이 더 얼리고, 맨 끝 단계에서는 곁의 적에게도 튑니다. 궁극기 유성락은 지도에서 떨어질 곳을 골라 씁니다.` };
      return s.mechanic.charge >= 1
        ? { key: 'dash-ready', now: true, title: '위상 돌진 준비 완료', text: '깜빡이는 [위상 돌진]을 누른 뒤 이온 곁의 한 곳을 누르세요. 이온이 그곳까지 공간을 건너뛰며(바위도 지나갑니다) 지나온 길의 적을 베고 잠깐 묶습니다. 적 무리를 꿰뚫거나 큰 적 뒤로 파고들 때 쓰세요.' }
        : { key: 'dash-charge', now: false, title: '이온의 고유 장치: 위상 돌진', text: '[위상 돌진] 아래 막대가 다 차면 이온이 공간을 건너뛸 수 있습니다. 처치로 단계가 오르면 칼날이 곁의 적에게 튀고, 맨 끝 단계에서는 잔상 분신이 함께 싸웁니다.' };
    case 'descent':
      return s.mechanic.charge >= 1
        ? { key: 'descent-ready', now: true, title: `${m.name} 준비 완료`, text: `깜빡이는 [${m.name}]을 누른 뒤 엑스마키나 곁(${m.maxDistance} 안)의 한 곳을 누르세요. 엑스마키나가 하늘로 솟구쳤다가 그곳에 내리꽂혀, 주변의 적을 멈추고 아군을 회복시킵니다. 아군이 몰려 싸우는 적 무리 한가운데에 쓰세요.` }
        : { key: 'descent-charge', now: false, title: `엑스마키나의 고유 장치: ${m.name}`, text: `[${m.name}] 아래 막대가 다 차면 엑스마키나가 하늘에서 내리꽂힐 수 있습니다. 천인은 전투마다 한 번, 쓰러져도 빛으로 다시 일어섭니다.` };
    case 'soulHarvest':
      return s.mechanic.charge >= 1
        ? { key: 'harvest-ready', now: true, title: '영혼 수확 준비 완료', text: `깜빡이는 [영혼 수확]을 누른 뒤 카론 곁에서 다 죽어 가는 내 병력이 모인 곳을 누르세요. 약한 것부터 ${m.maxUnits}기가 쓰러지며 잔향 파동을 터뜨리고, 카론이 회복하며, 넋 탄환이 적에게 날아갑니다.` }
        : { key: 'harvest-charge', now: false, title: '카론의 고유 장치: 영혼 수확', text: '카론 곁에서 내 병력이 쓰러질 때마다 카론이 넋을 거두어 커집니다(버튼에 넋 수가 보입니다). [영혼 수확] 막대가 다 차면 다시 알려 드립니다.' };
    case 'orbitalShip': {
      const p = s.mechanic.shipPower ?? 0;
      return p >= m.barrage.cost
        ? { key: 'ship-ready', now: true, title: '트와일라잇 동력이 찼습니다', text: `깜빡이는 [트와일라잇 동력]을 누르면 위쪽에 지원 세 가지가 나옵니다. 궤도 포격(동력 ${m.barrage.cost})·보급 투하(${m.supply.cost})·방어막(${m.shield.cost}) 가운데 하나를 고르고 지도를 누르세요. 떨어질 자리에 표시가 뜨고 잠시 뒤 내려옵니다.` }
        : { key: 'ship-charge', now: false, title: '아스테르의 고유 장치: 트와일라잇 동력', text: '하늘에 떠 있는 트와일라잇의 동력이 천천히 찹니다. 내 병력이 적과 싸우면 더 빨리 찹니다. 버튼 아래 막대와 숫자가 동력입니다. 포격을 쓸 만큼 차면 알려 드립니다.' };
    }
    case 'overdrive':
      return { key: 'overdrive', now: true, title: '레녹스의 고유 장치: 과부하 폭주', text: '강화복이 싸우면 [과부하 폭주] 막대가 찹니다. 다 차면 눌러 보세요. 12초 동안 광선을 빠르게 연사하고 가슴 광선을 자동으로 쏩니다. 끝나면 5초 동안 과열돼 느려지니, 적이 몰려올 때 쓰세요.' };
    case 'siegeMode': {
      const capable = mine.filter((u) => unitById.get(u.defId)?.siege);
      if (!capable.length) {
        const names = s.buildable.map((id) => unitById.get(id)).filter((d) => d?.siege).map((d) => d!.name);
        return { key: 'siege-none', now: false, title: '아이언클레드의 고유 장치: 공성 모드', text: `공성 병종(${names.join('·') || '공성 병기'})을 뽑아 두세요. 제자리에 고정하면 움직이지 못하는 대신 훨씬 멀리, 세게 쏩니다.` };
      }
      return { key: 'siege-ready', now: true, title: '공성 모드를 써 보세요', text: '공성 병종을 고른 뒤(왼쪽 아래 [전체] 또는 끌어서 네모) 깜빡이는 [공성 전개]를 누르세요. 적이 다가오는 길목에서 쓰면 좋습니다. 다시 누르면 풀립니다.' };
    }
  }
  return null;
}

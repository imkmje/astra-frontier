/**
 * 지휘 숙련 (3.20.0, 3.21.0 사령관별 개편)
 * 레벨 10을 넘긴 뒤에도 쌓이는 경험치로 "숙련 점수"를 받아 그 사령관만의 세 갈래에 나눠 넣는다.
 * - 500 경험치마다 1점 (3.22.0: 1,600 → 800, 3.23.0: → 500 = 대략 한 판에 1점), 최대 30점. 갈래마다 최대 10점.
 * - 갈래 이름과 효과는 사령관마다 다르다 (병력 특색 · 운용 방식 · 전용 장치).
 * - 점수는 언제든 공짜로 다시 나눌 수 있다. 주력일 때와 AI 아군일 때 모두 적용된다.
 * 저장 칸 이름(troops/command/signature)은 3.20 저장과 맞추려고 그대로 두고, 뜻은 사령관별 1·2·3번 갈래다.
 */
import type { CommanderDef, CommanderMechanic, Id, ProgressionDef, StatModifier, UnitFilter } from '../engine/types';

export const MASTERY_EXP_PER_POINT = 500;
export const MASTERY_MAX_POINTS = 30;
export const MASTERY_MAX_PER_TRACK = 10;

export type MasteryTrack = 'troops' | 'command' | 'signature';
export interface MasteryAlloc { troops: number; command: number; signature: number }
export const MASTERY_TRACKS: MasteryTrack[] = ['troops', 'command', 'signature'];
export const EMPTY_MASTERY: MasteryAlloc = { troops: 0, command: 0, signature: 0 };

/** 숙련 점수 = 레벨 10 도달 뒤 쌓인 경험치 ÷ 500 (최대 30) */
export function masteryPoints(exp: number, progression: ProgressionDef): number {
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? Infinity;
  if (!(exp >= cap)) return 0;
  return Math.min(MASTERY_MAX_POINTS, Math.floor((exp - cap) / MASTERY_EXP_PER_POINT));
}

/** 다음 점수까지 남은 경험치 (최대면 0) */
export function expToNextPoint(exp: number, progression: ProgressionDef): number {
  const cap = progression.expToReachLevel[progression.maxCommanderLevel] ?? 0;
  const pts = masteryPoints(exp, progression);
  if (pts >= MASTERY_MAX_POINTS) return 0;
  return cap + (pts + 1) * MASTERY_EXP_PER_POINT - Math.max(exp, 0);
}

const clampN = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(MASTERY_MAX_PER_TRACK, Math.floor(n))) : 0);

/** 갈래마다 0~10, 합계가 가진 점수를 넘으면 뒤 갈래부터 덜어 낸다 */
export function clampMastery(a: Partial<MasteryAlloc> | undefined, points: number): MasteryAlloc {
  const out: MasteryAlloc = { troops: clampN(a?.troops), command: clampN(a?.command), signature: clampN(a?.signature) };
  let over = out.troops + out.command + out.signature - Math.max(0, points);
  for (const k of ['signature', 'command', 'troops'] as const) {
    if (over <= 0) break;
    const cut = Math.min(out[k], over);
    out[k] -= cut; over -= cut;
  }
  return out;
}

export const masteryUsed = (a: MasteryAlloc | undefined) => (a ? a.troops + a.command + a.signature : 0);
/** 4.67 아직 나눠 주지 않은 숙련 점수 (배지 표시용) */
export function freeMastery(exp: number, alloc: MasteryAlloc | undefined, progression: ProgressionDef): number {
  return Math.max(0, masteryPoints(exp, progression) - masteryUsed(alloc));
}

/* ───────────────────────── 사령관별 세 갈래 ───────────────────────── */

export interface MasteryTrackDef {
  name: string;
  /** n 점일 때의 효과 (한 줄) */
  describe: (n: number) => string;
  /** 이 교리를 끼우면 달리 듣는 효과 (교리 id → 한 줄). 숙련 화면에 보인다 */
  underDoctrine?: Record<Id, (n: number) => string>;
  /** 병력·전역 수정자로 주는 효과. mine = 그 사령관 병력만 고르는 필터 */
  modifiers?: (n: number, mine: UnitFilter) => StatModifier[];
  /** 전용 장치 수치를 바꾸는 효과 */
  mechanic?: (m: CommanderMechanic, n: number) => CommanderMechanic;
}
export type MasteryTree = Record<MasteryTrack, MasteryTrackDef>;

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const P: UnitFilter = { side: 'player' };
const tags = (...t: NonNullable<UnitFilter['tagsAny']>): UnitFilter => ({ side: 'player', tagsAny: t });

export const MASTERY_TREES: Record<Id, MasteryTree> = {
  valkyrie07: {
    troops: { name: '강하 장갑', describe: (n) => `강하 부대 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: tags('dropTroop') }] },
    command: { name: '신호기 정밀화', describe: (n) => `강하 포드 낙하 시간 -${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'dropBeacon' ? { ...m, dropDelay: m.dropDelay * (1 - 0.04 * n) } : m) },
    signature: { name: '충격 착지', describe: (n) => `착지 충격 피해 +${pct(0.04 * n)}, 범위 +${pct(0.015 * n)}`,
      mechanic: (m, n) => (m.type === 'dropBeacon'
        ? { ...m, impactDamage: Math.round(m.impactDamage * (1 + 0.04 * n)), impactRadius: m.impactRadius * (1 + 0.015 * n) } : m) },
  },
  ironclad: {
    troops: { name: '중장갑 차체', describe: (n) => `차량·기갑 장갑 +${Math.round(0.2 * n * 10) / 10}`,
      modifiers: (n) => [{ stat: 'armor', op: 'add', value: 0.2 * n, filter: tags('vehicle', 'mech') }] },
    command: { name: '포신 연장', describe: (n) => `공성 병기 사거리 +${pct(0.012 * n)}`,
      modifiers: (n) => [{ stat: 'attackRange', op: 'mul', value: 0.012 * n, filter: tags('siege') }] },
    signature: { name: '공성 포술', describe: (n) => `구조물에 주는 피해 +${pct(0.03 * n)}`,
      modifiers: (n) => [{ stat: 'siegeDamage', op: 'mul', value: 0.03 * n, filter: P }] },
  },
  logan: {
    troops: { name: '철벽 보강', describe: (n) => `진형을 지키는 병력이 받는 피해 -${pct(0.01 * n)}`,
      modifiers: (n) => [{ stat: 'damageTaken', op: 'mul', value: -0.01 * n, filter: P, whenHolding: true }] },
    command: { name: '주포 급속 충전', describe: (n) => `성채 주포 충전 시간 -${pct(0.025 * n)}`,
      mechanic: (m, n) => (m.type === 'titanCannon' ? { ...m, chargeTime: m.chargeTime * (1 - 0.025 * n) } : m) },
    signature: { name: '결전 탄두', describe: (n) => `주포 피해 +${pct(0.03 * n)}, 폭발 범위 +${pct(0.01 * n)}`,
      mechanic: (m, n) => (m.type === 'titanCannon' ? { ...m, damage: Math.round(m.damage * (1 + 0.03 * n)), radius: m.radius * (1 + 0.01 * n) } : m) },
  },
  morgan: {
    troops: { name: '포탑 보강', describe: (n) => `기계 병력(포탑·보루 등) 최대 체력 +${pct(0.02 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.02 * n, filter: tags('mech') }] },
    command: { name: '야전 조립', describe: (n) => `생산 시간 -${pct(0.02 * n)}`,
      modifiers: (n) => [{ stat: 'buildTime', op: 'mul', value: -0.02 * n }] },
    signature: { name: '자재 절약', describe: (n) => `생산 비용 -${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'unitCost', op: 'mul', value: -0.015 * n }] },
  },
  seraph: {
    troops: { name: '회피 기동', describe: (n) => `공중 병력이 받는 피해 -${pct(0.01 * n)}`,
      modifiers: (n) => [{ stat: 'damageTaken', op: 'mul', value: -0.01 * n, filter: tags('air') }] },
    command: { name: '고속 비행', describe: (n) => `공중 병력 이동 속도 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'moveSpeed', op: 'mul', value: 0.015 * n, filter: tags('air') }] },
    signature: { name: '공중 강습', describe: (n) => `공중 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: tags('air') }] },
  },
  selin: {
    troops: { name: '재생 촉진', describe: (n) => `생체 병력 자연 회복 +${(0.05 * n).toFixed(2)}%/초`,
      modifiers: (n) => [{ stat: 'regen', op: 'add', value: 0.0005 * n, filter: tags('bio') }] },
    command: { name: '포식 본능', describe: (n) => `생체 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: tags('bio') }] },
    signature: { name: '왕성한 흡수', describe: (n) => `변이에 필요한 생체량 -${pct(0.025 * n)}, 흡수 거리 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'biomass' ? { ...m, capacity: Math.round(m.capacity * (1 - 0.025 * n)), gainRadius: m.gainRadius * (1 + 0.03 * n) } : m) },
  },
  arche: {
    troops: { name: '점막 확산', describe: (n) => `점막 반경(처음·최대) +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'spawnNest' ? { ...m, creepStart: m.creepStart * (1 + 0.03 * n), creepRadius: m.creepRadius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 산란', describe: (n) => `둥지 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'spawnNest' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '진한 점막', describe: (n) => `점막 위 강화 효과 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'spawnNest' ? { ...m, modifiers: m.modifiers.map((x) => ({ ...x, value: x.value * (1 + 0.05 * n) })) } : m) },
  },
  echo: {
    troops: { name: '오래 머무는 넋', describe: (n) => `일으킨 망령 유지 시간 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'raiseDead' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
    command: { name: '부르는 소리', describe: (n) => `넋을 거두는 거리 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'raiseDead' ? { ...m, radius: m.radius * (1 + 0.04 * n) } : m) },
    signature: { name: '큰 장송', describe: (n) => `동시에 유지하는 망령 +${Math.floor(n / 3)}기 (3점마다)`,
      mechanic: (m, n) => (m.type === 'raiseDead' ? { ...m, maxUnits: m.maxUnits + Math.floor(n / 3) } : m) },
  },
  magna: {
    troops: { name: '센 자력', describe: (n) => `자석이 끌어오는 거리 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'magnet' ? { ...m, pullRadius: m.pullRadius * (1 + 0.04 * n), pullDistance: m.pullDistance * (1 + 0.04 * n) } : m) },
    command: { name: '빠른 코일', describe: (n) => `거대 자석 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'magnet' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '고철 산', describe: (n) => `한 번에 세우는 포탑·벽 +${Math.floor(n / 3)}개 (3점마다)`,
      underDoctrine: {
        mag_docHaul: (n) => `세우는 수와 남겨 두는 수 +${Math.floor(n / 3)}개 (3점마다)`,
        mag_docForge: (n) => `끌려온 적에게 주는 피해 +${pct(0.12 * Math.floor(n / 3))} (3점마다)`,
        mag_docMagnet: (n) => `고철 거인이 버티는 시간 +${2 * Math.floor(n / 3)}초 (3점마다)`,
      },
      mechanic: (m, n) => (m.type === 'magnet' ? { ...m, maxBuilds: m.maxBuilds + Math.floor(n / 3) } : m) },
  },
  nox: {
    troops: { name: '넓은 그림자', describe: (n) => `일식 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'eclipse' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '긴 밤', describe: (n) => `일식 지속 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'eclipse' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
    signature: { name: '짙은 어둠', describe: (n) => `어둠 속 적 약화 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'eclipse' ? { ...m, enemyModifiers: m.enemyModifiers.map((x) => ({ ...x, value: x.value * (1 + 0.05 * n) })) } : m) },
  },
  linnea: {
    troops: { name: '넓은 성소', describe: (n) => `성소 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'frostSanctum' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 기도', describe: (n) => `성소 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'frostSanctum' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '오랜 수호', describe: (n) => `성소 지속 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'frostSanctum' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
  },
  odra: {
    troops: { name: '넓은 굴목', describe: (n) => `굴 입구 둘레 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'burrowNet' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 굴착', describe: (n) => `지하 갱도 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'burrowNet' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '짧은 굴길', describe: (n) => `굴 건너는 시간 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'burrowNet' ? { ...m, travel: m.travel * (1 - 0.03 * n) } : m) },
  },
  kshir: {
    troops: { name: '넓은 매복', describe: (n) => `매복 구역 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'ambushMark' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 표식', describe: (n) => `매복 표식 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'ambushMark' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 송곳니', describe: (n) => `매복 첫 공격 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'ambushMark' ? { ...m, bonus: m.bonus + 0.03 * n } : m) },
  },
  aurea: {
    troops: { name: '맑은 눈금', describe: (n) => `왼쪽 접시 회복 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'scales' ? { ...m, heal: m.heal * (1 + 0.03 * n) } : m) },
    command: { name: '가벼운 접시', describe: (n) => `천칭 접시 크기 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'scales' ? { ...m, capacity: m.capacity * (1 - 0.02 * n) } : m) },
    signature: { name: '무거운 빛', describe: (n) => `오른쪽 접시 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'scales' ? { ...m, strike: m.strike * (1 + 0.04 * n) } : m) },
  },
  oyeon: {
    troops: { name: '넓은 울림', describe: (n) => `종이 울리는 둘레 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'wailingBell' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 주조', describe: (n) => `흐느끼는 종 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'wailingBell' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '긴 종소리', describe: (n) => `종소리 공포 시간 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'wailingBell' ? { ...m, fear: m.fear * (1 + 0.04 * n) } : m) },
  },
  sigur: {
    troops: { name: '벌목장의 손', describe: (n) => `시구르의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['sg_hewer', 'sg_sling', 'sg_sawyer', 'sg_logcart'] } }] },
    command: { name: '손에 붙는 자루', describe: (n) => `도끼 던지기 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'axeThrow' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '잘 선 날', describe: (n) => `던질 때와 되부를 때 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'axeThrow' ? { ...m, damage: m.damage * (1 + 0.02 * n), backDamage: m.backDamage * (1 + 0.02 * n) } : m) },
  },
  muyoung: {
    troops: { name: '놀이패의 손발', describe: (n) => `무영의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['mu_sogo', 'mu_piper', 'mu_ribbon', 'mu_drum'] } }] },
    command: { name: '익숙한 손', describe: (n) => `탈 바꾸기 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'maskDance' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '깊이 새긴 탈', describe: (n) => `탈의 기운 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'maskDance' ? { ...m, attack: m.attack * (1 + 0.02 * n), guard: m.guard * (1 + 0.02 * n), mend: m.mend * (1 + 0.02 * n) } : m) },
  },
  kaya: {
    troops: { name: '사냥패의 밥값', describe: (n) => `카야의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['ky_roper', 'ky_cover', 'ky_wheel', 'ky_wagon'] } }] },
    command: { name: '빠른 장전', describe: (n) => `정조준 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'deadeye' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '묵직한 탄', describe: (n) => `정조준 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'deadeye' ? { ...m, damage: m.damage * (1 + 0.02 * n) } : m) },
  },
  rahun: {
    troops: { name: '지치지 않는 전령대', describe: (n) => `라훈의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['rh_runner', 'rh_thrower', 'rh_kite'] } }] },
    command: { name: '짧은 숨 고르기', describe: (n) => `질주가 준비되는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'boltDash' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '따가운 옷자락', describe: (n) => `질주하며 스친 적에게 주는 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'boltDash' ? { ...m, graze: m.graze * (1 + 0.02 * n) } : m) },
  },
  mos: {
    troops: { name: '작은 돌들의 걸음', describe: (n) => `모스의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['ms_small', 'ms_slinger', 'ms_lamp'] } }] },
    command: { name: '재빠른 교대', describe: (n) => `자리 바꾸기를 다시 쓰기까지 걸리는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'placeSwap' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '묵직한 도착', describe: (n) => `자리를 바꾼 모스가 주변에 주는 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'placeSwap' ? { ...m, damage: m.damage * (1 + 0.04 * n) } : m) },
  },
  pluvia: {
    troops: { name: '단단히 구운 그릇', describe: (n) => `플루비아의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['pl_cup', 'pl_jar', 'pl_gate', 'pl_cupBig', 'pl_jarBig'] } }] },
    command: { name: '막힘없는 물길', describe: (n) => `나눠 담기 충전 시간 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'pour' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '모인 물의 힘', describe: (n) => `합친 몸의 공격력 +${pct(0.01 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.01 * n, filter: { unitIds: ['pl_cupBig', 'pl_jarBig'] } }] },
  },
  vacant: {
    troops: { name: '두드려 편 판', describe: (n) => `바칸트의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['vc_armor', 'vc_lancer', 'vc_bearer'] } }] },
    command: { name: '빠른 환복', describe: (n) => `입혀 주기 충전 시간 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'wear' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '몸에 맞는 갑옷', describe: (n) => `갑옷을 입은 병력의 공격력 +${pct(0.01 * n)}`,
      mechanic: (m, n) => (m.type === 'wear' ? { ...m, attack: m.attack + 0.01 * n } : m) },
  },
  yoram: {
    troops: { name: '오래 쓴 선체', describe: (n) => `요람의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['yr_guard', 'yr_keeper', 'yr_nurse', 'yr_hangar'] } }] },
    command: { name: '익숙한 아침', describe: (n) => `냉동실 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'coldRoom' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '따뜻한 침대', describe: (n) => `깨어날 때 체력 +${pct(0.01 * n)}`,
      mechanic: (m, n) => (m.type === 'coldRoom' ? { ...m, hp: m.hp + 0.01 * n } : m) },
  },
  anaphora: {
    troops: { name: '굵어진 메아리', describe: (n) => `아나포라의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['an_answer', 'an_belfry', 'an_valley'] } }] },
    command: { name: '밝은 귀', describe: (n) => `따라 하기 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'mimic' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '닮아 가는 소리', describe: (n) => `따라 한 스킬의 세기 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'mimic' ? { ...m, power: m.power * (1 + 0.02 * n) } : m) },
  },
  edict: {
    troops: { name: '닦아 둔 포신', describe: (n) => `에딕트의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['ed_wheel', 'ed_dozer', 'ed_walker'] } }] },
    command: { name: '빠른 고침', describe: (n) => `명령문을 다시 바꾸기까지 걸리는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'writ' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '또박또박 쓴 글자', describe: (n) => `명령문의 사거리·받는 피해·이동 속도 효과 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'writ' ? { ...m, shoot: m.shoot * (1 + 0.02 * n), guard: m.guard * (1 + 0.02 * n), chase: m.chase * (1 + 0.02 * n) } : m) },
  },
  calix: {
    troops: { name: '깊이 새긴 글', describe: (n) => `칼릭스의 병력 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['cx_stele', 'cx_ray', 'cx_tower'] } }] },
    command: { name: '빠른 눈', describe: (n) => `적 익히기를 다시 쓰기까지 걸리는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'study' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '촘촘한 기록', describe: (n) => `익힌 종류에게 주는 피해 +${pct(0.004 * n)}p`,
      mechanic: (m, n) => (m.type === 'study' ? { ...m, give: m.give + 0.004 * n } : m) },
  },
  dor: {
    troops: { name: '단단한 돌', describe: (n) => `도르의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['dr_shield', 'dr_pike', 'dr_gate'] } }] },
    command: { name: '빠른 정렬', describe: (n) => `어깨 맞대기를 다시 쓰기까지 걸리는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'phalanx' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '무거운 걸음', describe: (n) => `어깨 맞대기에 밀리는 적이 받는 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phalanx' ? { ...m, dps: m.dps * (1 + 0.03 * n) } : m) },
  },
  irma: {
    troops: { name: '묵묵한 관측대', describe: (n) => `이르마의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['ir_warder', 'ir_gunner', 'ir_cannon'] } }] },
    command: { name: '빠른 설치', describe: (n) => `피뢰침이 준비되는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'boltRod' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '굵은 벼락', describe: (n) => `피뢰침이 부르는 벼락의 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'boltRod' ? { ...m, damage: m.damage * (1 + 0.02 * n) } : m) },
  },
  tamar: {
    troops: { name: '굳은살 박인 손', describe: (n) => `타마르의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['tm_hooker', 'tm_harpooner', 'tm_sailcar'] } }] },
    command: { name: '잦은 바람', describe: (n) => `바람 부르기가 차는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'windCall' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '긴 바람', describe: (n) => `바람길이 이어지는 시간 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'windCall' ? { ...m, duration: m.duration * (1 + 0.02 * n) } : m) },
  },
  nubi: {
    troops: { name: '질긴 우편복', describe: (n) => `누비의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['nb_porter', 'nb_blower', 'nb_wagon'] } }] },
    command: { name: '부지런한 홀씨', describe: (n) => `홀씨 떼의 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'sporeFlock' ? { ...m, dps: m.dps * (1 + 0.02 * n) } : m) },
    signature: { name: '넉넉한 덤', describe: (n) => `한꺼번에 쏟아질 때의 회복 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'sporeFlock' ? { ...m, burstHeal: m.burstHeal * (1 + 0.02 * n) } : m) },
  },
  ivar: {
    troops: { name: '소금기 밴 외투', describe: (n) => `이바르의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['iv_warden', 'iv_signal', 'iv_beacon'] } }] },
    command: { name: '일찍 켜는 불', describe: (n) => `오로라가 모이는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'aurora' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '짙은 빛', describe: (n) => `오로라를 지난 내 공격의 추가 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'aurora' ? { ...m, boost: m.boost * (1 + 0.02 * n) } : m) },
  },
  viator: {
    troops: { name: '굳은살', describe: (n) => `비아토르의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['wa_companion', 'wa_bellman', 'wa_shrine'] } }] },
    command: { name: '이정표 깎기', describe: (n) => `이정표가 생기는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'pilgrimage' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '깊은 발자국', describe: (n) => `걸음이 주는 공격력 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'pilgrimage' ? { ...m, stepAttack: m.stepAttack * (1 + 0.02 * n) } : m) },
  },
  hagen: {
    troops: { name: '더 긴 훈련', describe: (n) => `하겐의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['hg_recruit', 'hg_drill', 'hg_carrier'] } }] },
    command: { name: '빠른 상신', describe: (n) => `훈장이 생기는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'medals' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '무거운 훈장', describe: (n) => `계급이 주는 공격력과 체력 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'medals' ? { ...m, attack: m.attack * (1 + 0.02 * n), hp: m.hp * (1 + 0.02 * n) } : m) },
  },
  nadir: {
    troops: { name: '단단한 매듭', describe: (n) => `나디르의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['nd_plumb', 'nd_slinger', 'nd_spire'] } }] },
    command: { name: '빠른 손짓', describe: (n) => `들어 올리기 충전 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'gravity' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '더 높은 하늘', describe: (n) => `떨어질 때 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'gravity' ? { ...m, base: m.base * (1 + 0.02 * n), perMass: m.perMass * (1 + 0.02 * n) } : m) },
  },
  meridia: {
    troops: { name: '갈아 낸 돌', describe: (n) => `메리디아의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['md_ward', 'md_archer', 'md_needle'] } }] },
    command: { name: '때를 아는 이', describe: (n) => `볕이 모이는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'sundial' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '더 뜨거운 볕', describe: (n) => `볕의 피해 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'sundial' ? { ...m, burn: m.burn * (1 + 0.02 * n) } : m) },
  },
  lethe: {
    troops: { name: '누빈 수의', describe: (n) => `레테의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['lt_lantern', 'lt_spinner', 'lt_cradle'] } }] },
    command: { name: '쉬지 않는 목소리', describe: (n) => `자장가가 모이는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'lullaby' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '긴 꿈', describe: (n) => `자장가로 재우는 시간 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'lullaby' ? { ...m, sleep: m.sleep * (1 + 0.03 * n) } : m) },
  },
  velken: {
    troops: { name: '굳은 용암 살갗', describe: (n) => `벨켄의 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['vn_warden', 'vn_harpooner', 'vn_colossus'] } }] },
    command: { name: '빨리 끓는 땅', describe: (n) => `화구 압력이 차는 시간 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'vents' ? { ...m, fillTime: m.fillTime * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 불길', describe: (n) => `화구가 터질 때의 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'vents' ? { ...m, damage: m.damage * (1 + 0.04 * n) } : m) },
  },
  rael: {
    troops: { name: '오래 뜨는 별', describe: (n) => `별이 떠 있는 시간 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'stars' ? { ...m, life: m.life * (1 + 0.05 * n) } : m) },
    command: { name: '빠른 별 모으기', describe: (n) => `별 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'stars' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '뜨거운 별빛', describe: (n) => `별자리 안 적의 초당 피해 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'stars' ? { ...m, burn: m.burn * (1 + 0.05 * n) } : m) },
  },
  riko: {
    troops: { name: '잰 손놀림', describe: (n) => `패가 들어오는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'hand' ? { ...m, deal: m.deal * (1 - 0.02 * n) } : m) },
    command: { name: '긴 판', describe: (n) => `편 패가 이어지는 시간 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'hand' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
    signature: { name: '센 폭탄 패', describe: (n) => `폭탄 패 피해 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'hand' ? { ...m, bomb: m.bomb * (1 + 0.05 * n) } : m) },
  },
  loco: {
    troops: { name: '긴 선로', describe: (n) => `선로 최대 길이 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'railway' ? { ...m, maxLength: m.maxLength * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 부설', describe: (n) => `선로 깔기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'railway' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '긴 운행', describe: (n) => `선로가 남는 시간 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'railway' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
  },
  canon: {
    troops: { name: '무거운 판결', describe: (n) => `판결이 깎는 체력 +${pct(0.03 * n)}`,
      underDoctrine: { cn_docEvidence: (n) => `저절로 내려지는 판결이 깎는 체력 +${pct(0.03 * n)}` },
      mechanic: (m, n) => (m.type === 'verdict' ? { ...m, pct: m.pct * (1 + 0.03 * n), bossPct: m.bossPct * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 기입', describe: (n) => `판결 기입 충전 -${pct(0.03 * n)}`,
      underDoctrine: { cn_docEvidence: (n) => `저절로 내려지는 판결 사이 간격 -${pct(0.03 * n)}` },
      mechanic: (m, n) => (m.type === 'verdict' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '끈질긴 판결', describe: (n) => `판결이 옮겨 가는 거리 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'verdict' ? { ...m, transferRadius: m.transferRadius * (1 + 0.04 * n) } : m) },
  },
  ruen: {
    troops: { name: '깊은 뿌리', describe: (n) => `싹·나무 회복 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'garden' ? { ...m, sproutHeal: m.sproutHeal * (1 + 0.05 * n), treeHeal: m.treeHeal * (1 + 0.05 * n) } : m) },
    command: { name: '빠른 싹', describe: (n) => `씨앗 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'garden' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '굵은 열매', describe: (n) => `나무 열매 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'garden' ? { ...m, fruitDamage: m.fruitDamage * (1 + 0.04 * n) } : m) },
  },
  grida: {
    troops: { name: '단단한 눈', describe: (n) => `말린 적이 받는 초당 피해 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'avalanche' ? { ...m, heldDps: m.heldDps * (1 + 0.05 * n) } : m) },
    command: { name: '빠른 눈 모으기', describe: (n) => `눈사태 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'avalanche' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '큰 눈덩이', describe: (n) => `눈덩이 최대 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'avalanche' ? { ...m, maxDamage: m.maxDamage * (1 + 0.04 * n) } : m) },
  },
  kecht: {
    troops: { name: '진한 독', describe: (n) => `독 가루 초당 피해 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'shed' ? { ...m, poisonDps: m.poisonDps * (1 + 0.05 * n) } : m) },
    command: { name: '빠른 탈피', describe: (n) => `탈피 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'shed' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '질긴 허물', describe: (n) => `허물 체력 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'shed' ? { ...m, huskHp: m.huskHp * (1 + 0.04 * n) } : m) },
  },
  cecilia: {
    troops: { name: '오래 서는 거울', describe: (n) => `거울판이 서 있는 시간 +${n}초`,
      mechanic: (m, n) => (m.type === 'mirror' ? { ...m, duration: m.duration + n } : m) },
    command: { name: '빠른 거울 세우기', describe: (n) => `거울판 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'mirror' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '맑은 반사', describe: (n) => `거울판 곁 아군 원거리 피해 +${2 * n}%p`,
      mechanic: (m, n) => (m.type === 'mirror' ? { ...m, boost: m.boost + 0.02 * n } : m) },
  },
  janu: {
    troops: { name: '깊은 쉼', describe: (n) => `숨은 몸 회복 +${(0.1 * n).toFixed(1)}%p`,
      mechanic: (m, n) => (m.type === 'phaseShift' ? { ...m, hiddenRegen: m.hiddenRegen + 0.001 * n } : m) },
    command: { name: '빠른 전환', describe: (n) => `층 바꾸기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseShift' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '센 파열', describe: (n) => `위상 파열 피해 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseShift' ? { ...m, burstDamage: m.burstDamage * (1 + 0.05 * n) } : m) },
  },
  fornax: {
    troops: { name: '단단한 담금', describe: (n) => `벼림 단계마다 최대 체력 +${pct(0.01 * n)}p`,
      mechanic: (m, n) => (m.type === 'forge' ? { ...m, perTier: { ...m.perTier, hp: m.perTier.hp + 0.01 * n } } : m) },
    command: { name: '넓은 거둠', describe: (n) => `별 조각을 거두는 거리 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'forge' ? { ...m, shardRange: m.shardRange * (1 + 0.04 * n) } : m) },
    signature: { name: '센 플레어', describe: (n) => `플레어 불꽃 둘레 +${pct(0.05 * n)}`,
      mechanic: (m, n) => (m.type === 'forge' ? { ...m, flareRadius: m.flareRadius * (1 + 0.05 * n) } : m) },
  },
  tonica: {
    troops: { name: '센 강박', describe: (n) => `강박 공격 +${pct(0.01 * n)}p`,
      mechanic: (m, n) => (m.type === 'tempo' ? { ...m, accent: m.accent + 0.01 * n } : m) },
    command: { name: '빠른 악장', describe: (n) => `악장 바꾸기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'tempo' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '넓은 포르티시모', describe: (n) => `포르티시모 음파 둘레 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'tempo' ? { ...m, fortissimo: { ...m.fortissimo, radius: m.fortissimo.radius * (1 + 0.04 * n) } } : m) },
  },
  silla: {
    troops: { name: '굵은 번개', describe: (n) => `번개 그물의 폭 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'lightningNet' ? { ...m, width: m.width * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 직조', describe: (n) => `번개 그물 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'lightningNet' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '타는 신경', describe: (n) => `번개 그물 초당 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'lightningNet' ? { ...m, dps: m.dps * (1 + 0.04 * n) } : m) },
  },
  evan: {
    troops: { name: '넓은 번짐', describe: (n) => `결정화 연쇄가 번지는 둘레 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'crystalChain' ? { ...m, spreadRadius: m.spreadRadius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 결정화', describe: (n) => `결정화 연쇄 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'crystalChain' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '단단한 결정', describe: (n) => `결정화 연쇄 겹마다 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'crystalChain' ? { ...m, perStack: m.perStack * (1 + 0.04 * n) } : m) },
  },
  volkova: {
    troops: { name: '긴 집결', describe: (n) => `집결 구조체가 머무는 시간 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'droneSwarm' ? { ...m, duration: m.duration * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 집결', describe: (n) => `집결 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'droneSwarm' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '촘촘한 구조체', describe: (n) => `집결 구조체 체력·공격력 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'droneSwarm' ? { ...m, power: m.power * (1 + 0.04 * n) } : m) },
  },
  miro: {
    troops: { name: '넓은 틈 입구', describe: (n) => `틈 덫이 닿는 둘레 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'riftTrap' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '재빠른 덫 접기', describe: (n) => `틈 덫 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'riftTrap' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '빙글빙글 출구', describe: (n) => `출구로 나온 적이 어지러운 시간 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'riftTrap' ? { ...m, daze: m.daze * (1 + 0.04 * n) } : m) },
  },
  marta: {
    troops: { name: '넓은 문', describe: (n) => `격벽 폭 +${6 * n}`,
      mechanic: (m, n) => (m.type === 'bulkhead' ? { ...m, width: m.width + 6 * n } : m) },
    command: { name: '손에 익은 빗장', describe: (n) => `격벽 내리기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'bulkhead' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '묵직한 어깨', describe: (n) => `밀고 나가는 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'bulkhead' ? { ...m, dmgMin: m.dmgMin * (1 + 0.03 * n), dmgMax: m.dmgMax * (1 + 0.03 * n) } : m) },
  },
  teres: {
    troops: { name: '먼 말뚝 울림', describe: (n) => `말뚝 둘레 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'echoStake' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 깎기', describe: (n) => `울림 말뚝 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'echoStake' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 떨림', describe: (n) => `말뚝 곁 적이 받는 피해 +${pct(0.01 * n)}`,
      // 말뚝의 기본 피해 늘림이 없는 교리에서도 이만큼은 그대로 듣는다 (engine/stake.ts)
      mechanic: (m, n) => (m.type === 'echoStake' ? { ...m, vuln: m.vuln + 0.01 * n } : m) },
  },
  ursha: {
    troops: { name: '긴 촉수', describe: (n) => `심연 촉수가 감는 거리 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'tentacle' ? { ...m, grabRadius: m.grabRadius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 솟음', describe: (n) => `심연 촉수 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'tentacle' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '단단한 손아귀', describe: (n) => `심연 촉수 묶기 +${(0.1 * n).toFixed(1)}초`,
      mechanic: (m, n) => (m.type === 'tentacle' ? { ...m, bind: m.bind + 0.1 * n } : m) },
  },
  vespa: {
    troops: { name: '넓은 포자망', describe: (n) => `장악 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'hostTakeover' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 번식', describe: (n) => `장악 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'hostTakeover' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 기생', describe: (n) => `꼭두각시 지속 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'hostTakeover' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
  },
  skadi: {
    troops: { name: '넓은 빙판', describe: (n) => `사냥터 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'iceHunt' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 결빙', describe: (n) => `사냥터 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'iceHunt' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '긴 사냥', describe: (n) => `사냥터 지속 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'iceHunt' ? { ...m, duration: m.duration * (1 + 0.04 * n) } : m) },
  },
  borea: {
    troops: { name: '넓은 눈보라', describe: (n) => `눈보라 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'blizzard' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 한파', describe: (n) => `눈보라 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'blizzard' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 동결', describe: (n) => `끝날 때 얼어붙는 시간 +${(0.1 * n).toFixed(1)}초`,
      mechanic: (m, n) => (m.type === 'blizzard' ? { ...m, freeze: m.freeze + 0.1 * n } : m) },
  },
  orr: {
    troops: { name: '넓은 시간장', describe: (n) => `되감기 구역 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'rewind' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 태엽', describe: (n) => `되감기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'rewind' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '깊은 되감기', describe: (n) => `되살리는 병력 +${Math.floor(n / 3)}기 (3점마다)`,
      mechanic: (m, n) => (m.type === 'rewind' ? { ...m, maxRevive: m.maxRevive + Math.floor(n / 3) } : m) },
  },
  veil: {
    troops: { name: '접힌 걸음', describe: (n) => `내 병력 이동 속도 +${pct(0.012 * n)}`,
      modifiers: (n, mine) => [{ stat: 'moveSpeed', op: 'mul', value: 0.012 * n, filter: mine }] },
    command: { name: '관문 확장', describe: (n) => `위상 관문 크기 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseGate' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    signature: { name: '관문 공명', describe: (n) => `관문 재충전·재사용 대기 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseGate' ? { ...m, recharge: m.recharge * (1 - 0.03 * n), cooldown: m.cooldown * (1 - 0.03 * n) } : m) },
  },
  helia: {
    troops: { name: '광역 집광', describe: (n) => `집광 렌즈 반경 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'solarLens' ? { ...m, radius: m.radius * (1 + 0.02 * n) } : m) },
    command: { name: '궤도 거울 정렬', describe: (n) => `렌즈 옮기기 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'solarLens' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '광휘 증폭', describe: (n) => `렌즈 안 강화 효과 +${pct(0.05 * n)}`,
      underDoctrine: { hel_docHalo: (n) => `원 안의 적을 태우는 피해 +${pct(0.05 * n)}` },
      mechanic: (m, n) => (m.type === 'solarLens' ? { ...m, modifiers: m.modifiers.map((x) => ({ ...x, value: x.value * (1 + 0.05 * n) })) } : m) },
  },
  rien: {
    troops: { name: '잔향 파동', describe: (n) => `쓰러질 때 퍼지는 파동 +${pct(0.01 * n)}p`,
      modifiers: (n, mine) => [{ stat: 'echoPulse', op: 'add', value: 0.01 * n, filter: mine }] },
    command: { name: '잔향 회복', describe: (n) => `분신 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'echoClone' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '긴 잔향', describe: (n) => `분신 유지 시간 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'echoClone' ? { ...m, duration: m.duration * (1 + 0.03 * n) } : m) },
  },
  bran: {
    troops: { name: '거신 보강', describe: (n) => `거신 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['brn_colossus'] } }] },
    command: { name: '정비반 숙련', describe: (n) => `보조 병력 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n, mine) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: mine }] },
    signature: { name: '굴착 팔 단련', describe: (n) => `거신 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['brn_colossus'] } }] },
  },
  lennox: {
    troops: { name: '강화복 보강', describe: (n) => `강화복 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['lnx_suit'] } }] },
    command: { name: '빠른 출력 충전', describe: (n) => `폭주 출력 차는 시간 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'overdrive' ? { ...m, combatTime: m.combatTime * (1 - 0.02 * n), idleTime: m.idleTime * (1 - 0.02 * n) } : m) },
    signature: { name: '반응로 조율', describe: (n) => `강화복 공격력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { unitIds: ['lnx_suit'] } }] },
  },
  velo: {
    troops: { name: '대검 단련', describe: (n) => `벨로 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['vlo_knight'] } }] },
    command: { name: '결투 예법', describe: (n) => `결투 선포 대기 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'duel' ? { ...m, cooldown: m.cooldown * (1 - 0.02 * n) } : m) },
    signature: { name: '일격의 무게', describe: (n) => `결투 상대에게 주는 피해 +${pct(0.03 * n)}`,
      underDoctrine: {
        vlo_docRetinue: (n) => `도발하는 동안 받는 피해 감소가 ${pct(0.25 * (1 + 0.03 * n))}로`,
        vlo_docOrder: (n) => `낙인 찍힌 적이 받는 피해 +${pct(0.03 * n)}`,
      },
      mechanic: (m, n) => (m.type === 'duel' ? { ...m, partnerMul: m.partnerMul * (1 + 0.03 * n) } : m) },
  },
  ion: {
    troops: { name: '결 두께', describe: (n) => `이온 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['ion_hero'] } }] },
    command: { name: '빠른 접기', describe: (n) => `위상 돌진 충전 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseDash' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '깊은 긋기', describe: (n) => `위상 돌진 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseDash' ? { ...m, damage: m.damage * (1 + 0.03 * n) } : m) },
  },
  aster: {
    troops: { name: '큰 축전기', describe: (n) => `함선 동력 차는 속도 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'orbitalShip' ? { ...m, rate: m.rate * (1 + 0.03 * n), combatRate: m.combatRate * (1 + 0.03 * n) } : m) },
    command: { name: '두꺼운 방어막', describe: (n) => `방어막 내구 +${pct(0.04 * n)} · 보급 회복 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'orbitalShip' ? { ...m, shield: { ...m.shield, hp: m.shield.hp * (1 + 0.04 * n) }, supply: { ...m.supply, heal: m.supply.heal * (1 + 0.04 * n) } } : m) },
    signature: { name: '무거운 포탄', describe: (n) => `궤도 포격 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'orbitalShip' ? { ...m, barrage: { ...m.barrage, damage: m.barrage.damage * (1 + 0.03 * n) } } : m) },
  },
  maren: {
    troops: { name: '넓은 샘', describe: (n) => `물보라 샘 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'tideSpring' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '잦은 물보라', describe: (n) => `물보라 샘 충전 -${pct(0.03 * n)} · 물보라 간격 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'tideSpring' ? { ...m, recharge: m.recharge * (1 - 0.03 * n), pulseEvery: m.pulseEvery * (1 - 0.02 * n) } : m) },
    signature: { name: '센 물살', describe: (n) => `물보라 피해 +${pct(0.05 * n)} · 미는 거리 +${pct(0.03 * n)}`,
      underDoctrine: { mar_docCurrent: (n) => `물보라가 고치는 양 +${pct(0.05 * n)}` },
      mechanic: (m, n) => (m.type === 'tideSpring' ? { ...m, pulseDamage: m.pulseDamage * (1 + 0.05 * n), push: m.push * (1 + 0.03 * n) } : m) },
  },
  igna: {
    troops: { name: '큰 화덕', describe: (n) => `이동 용광로 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'furnace' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    command: { name: '빠른 풀무', describe: (n) => `이동 용광로 충전 -${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'furnace' ? { ...m, recharge: m.recharge * (1 - 0.03 * n) } : m) },
    signature: { name: '뜨거운 쇳물', describe: (n) => `용광로 폭발 피해 +${pct(0.05 * n)} · 쇳물 웅덩이 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'furnace' ? { ...m, burstDamage: m.burstDamage * (1 + 0.05 * n), poolDps: m.poolDps * (1 + 0.04 * n) } : m) },
  },
  exmachina: {
    troops: { name: '도자기 갑주', describe: (n) => `엑스마키나 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['exm_hero'] } }] },
    command: { name: '잦은 강림', describe: (n) => `강림 충전 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'descent' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '무거운 심판', describe: (n) => `강림 피해 +${pct(0.04 * n)} · 회복 +${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'descent' ? { ...m, damage: m.damage * (1 + 0.04 * n), heal: m.heal * (1 + 0.02 * n) } : m) },
  },
  zarkan: {
    troops: { name: '단단한 혹', describe: (n) => `자르칸 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['zrk_hero'] } }] },
    command: { name: '빠른 손', describe: (n) => `잡아 던지기 대기 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'brawl' ? { ...m, cooldown: m.cooldown * (1 - 0.02 * n) } : m) },
    signature: { name: '무거운 낙하', describe: (n) => `잡아 던지기 피해 +${pct(0.04 * n)}`,
      mechanic: (m, n) => (m.type === 'brawl' ? { ...m, throwDamage: m.throwDamage * (1 + 0.04 * n), slamDamage: m.slamDamage * (1 + 0.04 * n) } : m) },
  },
  halvar: {
    troops: { name: '서리 판금', describe: (n) => `케일 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['hlv_hero'] } }] },
    command: { name: '빠른 발', describe: (n) => `빙창 돌격 충전 -${pct(0.02 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseDash' ? { ...m, recharge: m.recharge * (1 - 0.02 * n) } : m) },
    signature: { name: '깊은 찌르기', describe: (n) => `빙창 돌격 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'phaseDash' ? { ...m, damage: m.damage * (1 + 0.03 * n) } : m) },
  },
  charon: {
    troops: { name: '무거운 뼈', describe: (n) => `카론 최대 체력 +${pct(0.015 * n)}`,
      modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.015 * n, filter: { unitIds: ['cha_hero'] } }] },
    // 4.72 흡수 수량도: 3점마다 거두는 병력 +1기
    command: { name: '빠른 거둠', describe: (n) => `영혼 수확 충전 -${pct(0.02 * n)}, 거두는 병력 +${Math.floor(n / 3)}기 (3점마다)`,
      mechanic: (m, n) => (m.type === 'soulHarvest' ? { ...m, recharge: m.recharge * (1 - 0.02 * n), maxUnits: m.maxUnits + Math.floor(n / 3) } : m) },
    signature: { name: '깊은 넋', describe: (n) => `넋 탄환 피해 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'soulHarvest' ? { ...m, boltDamage: m.boltDamage * (1 + 0.03 * n) } : m) },
  },
  grit: {
    troops: { name: '고철 환급', describe: (n) => `쓰러진 병력의 자재 환급 +${pct(0.01 * n)}p`,
      modifiers: (n, mine) => [{ stat: 'scrapRefund', op: 'add', value: 0.01 * n, filter: mine }] },
    command: { name: '넓은 회수망', describe: (n) => `재조립 구역 반경 +${pct(0.03 * n)}`,
      mechanic: (m, n) => (m.type === 'reassemble' ? { ...m, radius: m.radius * (1 + 0.03 * n) } : m) },
    signature: { name: '정밀 재조립', describe: (n) => `다시 세운 병력의 체력 +${pct(0.02 * n)}p`,
      mechanic: (m, n) => (m.type === 'reassemble' ? { ...m, hpFraction: Math.min(1, m.hpFraction + 0.02 * n) } : m) },
  },
};

/** 표에 없는 사령관(새로 추가했는데 아직 안 짠 경우)용 기본 갈래 */
export const FALLBACK_TREE: MasteryTree = {
  troops: { name: '병력 단련', describe: (n) => `내 병력 최대 체력 +${pct(0.01 * n)}`,
    modifiers: (n) => [{ stat: 'maxHp', op: 'mul', value: 0.01 * n, filter: P }] },
  command: { name: '지휘 숙달', describe: (n) => `스킬 재사용 대기 -${pct(0.015 * n)}`,
    modifiers: (n) => [{ stat: 'skillCooldown', op: 'mul', value: -0.015 * n }] },
  signature: { name: '전술 숙련', describe: (n) => `내 병력 공격력 +${pct(0.01 * n)}`,
    modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.01 * n, filter: P }] },
};

export const masteryTreeOf = (c: Pick<CommanderDef, 'id'>): MasteryTree => MASTERY_TREES[c.id] ?? FALLBACK_TREE;

type CmdLike = Pick<CommanderDef, 'id'> & { units?: Array<{ id: Id }> };

/** 숙련이 주는 전투 수정자 (세 갈래 중 수정자형만) */
export function masteryModifiers(c: CmdLike, a: MasteryAlloc | undefined): StatModifier[] {
  if (!a) return [];
  const tree = masteryTreeOf(c);
  const mine: UnitFilter = c.units?.length ? { unitIds: c.units.map((u) => u.id) } : P;
  return MASTERY_TRACKS.flatMap((k) => {
    const n = clampN(a[k]);
    return n > 0 && tree[k].modifiers ? tree[k].modifiers!(n, mine) : [];
  });
}

const cache = new Map<string, CommanderMechanic>();
/** 숙련(장치형 갈래)을 얹은 전용 장치. 해당 없으면 원래 것 */
export function masteredMechanic(c: Pick<CommanderDef, 'id' | 'mechanic'>, alloc: Partial<MasteryAlloc> | number | undefined): CommanderMechanic | undefined {
  const m = c.mechanic;
  // 3.20 이어 하기 저장은 고유 특성 점수만 숫자로 들고 있다
  const a = typeof alloc === 'number' ? { signature: alloc } : alloc;
  if (!m || !a) return m;
  const tree = masteryTreeOf(c);
  const ns = MASTERY_TRACKS.map((k) => (tree[k].mechanic ? clampN(a[k]) : 0));
  if (!ns.some(Boolean)) return m;
  const key = `${c.id}:${ns.join(',')}`;
  let v = cache.get(key);
  if (!v) {
    v = m;
    MASTERY_TRACKS.forEach((k, i) => { if (ns[i]) v = tree[k].mechanic!(v!, ns[i]); });
    cache.set(key, v);
  }
  return v;
}

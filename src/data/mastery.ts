/**
 * 지휘 숙련 (3.20.0): 레벨 10을 넘긴 뒤에도 쌓이는 경험치로 "숙련 점수"를 받아 세 갈래에 나눠 넣는다.
 * - 1,600 경험치마다 1점, 최대 30점. 갈래마다 최대 10점.
 * - 병력 단련: 내 병력 최대 체력 +1%/점
 * - 지휘 숙달: 스킬 재사용 대기 -1.5%/점
 * - 고유 특성: 사령관마다 다르다 (전용 장치 수치 또는 전문 분야 강화)
 * 점수는 언제든 공짜로 다시 나눌 수 있다. 주력일 때와 AI 아군일 때 모두 적용된다.
 */
import type { CommanderDef, CommanderMechanic, Id, ProgressionDef, StatModifier } from '../engine/types';

export const MASTERY_EXP_PER_POINT = 1600;
export const MASTERY_MAX_POINTS = 30;
export const MASTERY_MAX_PER_TRACK = 10;

export type MasteryTrack = 'troops' | 'command' | 'signature';
export interface MasteryAlloc { troops: number; command: number; signature: number }
export const MASTERY_TRACKS: MasteryTrack[] = ['troops', 'command', 'signature'];
export const EMPTY_MASTERY: MasteryAlloc = { troops: 0, command: 0, signature: 0 };

export const TROOPS_HP_PER_POINT = 0.01;
export const COMMAND_CD_PER_POINT = 0.015;

/** 숙련 점수 = 레벨 10 도달 뒤 쌓인 경험치 ÷ 1,600 (최대 30) */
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

/* ───────────────────────── 고유 특성 ───────────────────────── */

export interface SignatureTrait {
  name: string;
  /** n 점일 때의 설명 */
  describe: (n: number) => string;
  /** 전용 장치 수치를 바꾸는 특성 */
  mechanic?: (m: CommanderMechanic, n: number) => CommanderMechanic;
  /** 병력 수정자로 주는 특성 */
  modifiers?: (n: number) => StatModifier[];
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export const SIGNATURES: Record<Id, SignatureTrait> = {
  valkyrie07: {
    name: '강하 충격 강화',
    describe: (n) => `강하 착지 충격 피해 +${pct(0.04 * n)}`,
    mechanic: (m, n) => (m.type === 'dropBeacon' ? { ...m, impactDamage: Math.round(m.impactDamage * (1 + 0.04 * n)) } : m),
  },
  ironclad: {
    name: '공성 포술',
    describe: (n) => `구조물에 주는 피해 +${pct(0.03 * n)}`,
    modifiers: (n) => [{ stat: 'siegeDamage', op: 'mul', value: 0.03 * n, filter: { side: 'player' } }],
  },
  logan: {
    name: '주포 급속 충전',
    describe: (n) => `성채 주포 충전 시간 -${pct(0.025 * n)}`,
    mechanic: (m, n) => (m.type === 'titanCannon' ? { ...m, chargeTime: m.chargeTime * (1 - 0.025 * n) } : m),
  },
  morgan: {
    name: '야전 조립 숙련',
    describe: (n) => `생산 시간 -${pct(0.02 * n)}`,
    modifiers: (n) => [{ stat: 'buildTime', op: 'mul', value: -0.02 * n }],
  },
  seraph: {
    name: '공중 강습 숙련',
    describe: (n) => `공중 병력 공격력 +${pct(0.015 * n)}`,
    modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.015 * n, filter: { side: 'player', tagsAny: ['air'] } }],
  },
  selin: {
    name: '생체량 저장고',
    describe: (n) => `생체량 최대치 +${pct(0.03 * n)}`,
    mechanic: (m, n) => (m.type === 'biomass' ? { ...m, capacity: Math.round(m.capacity * (1 + 0.03 * n)) } : m),
  },
  veil: {
    name: '관문 공명',
    describe: (n) => `위상 관문 재충전·재사용 대기 -${pct(0.03 * n)}`,
    mechanic: (m, n) => (m.type === 'phaseGate' ? { ...m, recharge: m.recharge * (1 - 0.03 * n), cooldown: m.cooldown * (1 - 0.03 * n) } : m),
  },
  helia: {
    name: '광역 집광',
    describe: (n) => `집광 렌즈 반경 +${pct(0.02 * n)}`,
    mechanic: (m, n) => (m.type === 'solarLens' ? { ...m, radius: m.radius * (1 + 0.02 * n) } : m),
  },
  rien: {
    name: '긴 잔향',
    describe: (n) => `분신 유지 시간 +${pct(0.03 * n)}`,
    mechanic: (m, n) => (m.type === 'echoClone' ? { ...m, duration: m.duration * (1 + 0.03 * n) } : m),
  },
  grit: {
    name: '정밀 재조립',
    describe: (n) => `다시 세운 병력의 체력 +${pct(0.02 * n)}p`,
    mechanic: (m, n) => (m.type === 'reassemble' ? { ...m, hpFraction: Math.min(1, m.hpFraction + 0.02 * n) } : m),
  },
};

const FALLBACK: SignatureTrait = {
  name: '전술 숙련',
  describe: (n) => `내 병력 공격력 +${pct(0.01 * n)}`,
  modifiers: (n) => [{ stat: 'attackDamage', op: 'mul', value: 0.01 * n, filter: { side: 'player' } }],
};

export const signatureOf = (c: Pick<CommanderDef, 'id'>): SignatureTrait => SIGNATURES[c.id] ?? FALLBACK;

/** 숙련이 주는 전투 수정자 (병력 단련 + 지휘 숙달 + 수정자형 고유 특성) */
export function masteryModifiers(c: Pick<CommanderDef, 'id'>, a: MasteryAlloc | undefined): StatModifier[] {
  if (!a) return [];
  const out: StatModifier[] = [];
  if (a.troops > 0) out.push({ stat: 'maxHp', op: 'mul', value: TROOPS_HP_PER_POINT * a.troops, filter: { side: 'player' } });
  if (a.command > 0) out.push({ stat: 'skillCooldown', op: 'mul', value: -COMMAND_CD_PER_POINT * a.command });
  const sig = signatureOf(c);
  if (a.signature > 0 && sig.modifiers) out.push(...sig.modifiers(a.signature));
  return out;
}

const cache = new Map<string, CommanderMechanic>();
/** 고유 특성을 얹은 전용 장치 (점수 0 이거나 장치형 특성이 아니면 원래 것) */
export function masteredMechanic(c: Pick<CommanderDef, 'id' | 'mechanic'>, signaturePoints: number | undefined): CommanderMechanic | undefined {
  const m = c.mechanic;
  const n = clampN(signaturePoints);
  const sig = signatureOf(c);
  if (!m || !n || !sig.mechanic) return m;
  const key = `${c.id}:${n}`;
  let v = cache.get(key);
  if (!v) { v = sig.mechanic(m, n); cache.set(key, v); }
  return v;
}

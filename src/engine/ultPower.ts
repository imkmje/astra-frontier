/**
 * 5.2 궁극기 세기 규칙 (고정 피해 + 최대 체력 비례 + 레벨 보정).
 *
 * - 피해형 궁극기: 한 대마다 원래 피해에 더해 맞은 적 최대 체력의 (피해 ÷ ULT_PCT_PER) 만큼을 더 준다.
 *   한 대에 ULT_PCT_HIT_CAP 까지. 작은 적은 원래대로 쓸리고, 큰 적·뒤 장 적일수록 더 깎인다.
 *   보스는 ULT_BOSS_PCT_WINDOW 초 동안 비례 피해를 다 합쳐 최대 체력의 ULT_BOSS_PCT_CAP 까지만.
 * - 소환·강화·조종형 궁극기: 12레벨을 1배로 레벨마다 ULT_LEVEL_STEP 씩 세진다 (20레벨 1.48배).
 *   불러낸 병력은 체력·공격력 × 보정, 방벽 체력·회복량 × 보정, 지속 시간은 보정의 절반만큼.
 * - 5.3 장 보정: 뒤 장일수록 적이 단단해지므로 소환·강화형의 체력·공격력·방벽·회복량만 더 키운다
 *   (1~2장 1배, 한 장마다 +10%, 7장 1.5배). 지속 시간·정지 시간에는 걸지 않는다.
 * - 궁극기에서 나온 피해·소환은 inUlt(...) 안에서 일어난다. combat.damageUnit·spawn.spawnUnit 이 이 맥락을 본다.
 */
import type { BattleState, Effect, MechanicOwner, UltimateDef, UltSpecial } from './types';
import { ULT_UNLOCK } from './types';
import { resolveGlobal } from './stats';

/** 궁극기 피해는 보스에게 이만큼만 (5.2: 0.5 → 0.7). effects.ts·ultRun.ts 가 쓴다 */
export const ULT_BOSS_MUL = 0.7;
export const ULT_PCT_PER = 6000;
export const ULT_PCT_HIT_CAP = 0.08;
export const ULT_BOSS_PCT_CAP = 0.05;
export const ULT_BOSS_PCT_WINDOW = 20;
export const ULT_LEVEL_STEP = 0.06;
export const ULT_LEVEL_MAX = 20;

/** 레벨 보정 (12레벨 1배 → 20레벨 1.48배) */
export function ultLevelMul(level: number): number {
  const lv = Math.max(ULT_UNLOCK, Math.min(ULT_LEVEL_MAX, level));
  return 1 + (lv - ULT_UNLOCK) * ULT_LEVEL_STEP;
}
/** 이 쪽(플레이어·AI 아군) 궁극기의 레벨 보정 */
export const ultMulOf = (s: BattleState, who: MechanicOwner | undefined): number => ultLevelMul(s.ult?.[who ?? 'player']?.level ?? ULT_UNLOCK);

export const ULT_CHAPTER_STEP = 0.1;
/** 장 보정 (1~2장 1배 → 7장 1.5배) */
export function ultChapterMul(chapter: number): number {
  return 1 + Math.max(0, Math.min(7, chapter) - 2) * ULT_CHAPTER_STEP;
}
/** 체력·공격력·방벽·회복량에 거는 세기 = 레벨 보정 × 장 보정 */
export const ultPowerOf = (s: BattleState, who: MechanicOwner | undefined): number =>
  ultMulOf(s, who) * ultChapterMul(s.ult?.[who ?? 'player']?.chapter ?? 1);

/** 지속 시간 보정: 레벨 보정의 절반만큼 */
export const ultDurationMul = (mul: number): number => 1 + (mul - 1) / 2;

/** 시험용: 비례 피해를 끄고 예전 고정 피해만 재고 싶을 때 */
export const ultTuning = { pct: true };

export interface UltContext { mul: number; bossCap: number }
let current: UltContext | null = null;
/** 궁극기 맥락 안에서 fn 을 돌린다 (겹쳐 불러도 안전). bossCap: 보스 비례 피해 상한 (궤도 연구로 늘어난다) */
export function inUlt<T>(mul: number, fn: () => T, bossCap = ULT_BOSS_PCT_CAP): T {
  const prev = current;
  current = { mul, bossCap };
  try { return fn(); } finally { current = prev; }
}
export const ultContext = (): UltContext | null => current;

/** 이 쪽 궁극기의 보스 비례 피해 상한: 기본 5% + 궤도 연구 '보스 관통 탄두' */
export const ultBossCapOf = (s: BattleState, who: MechanicOwner | undefined): number =>
  resolveGlobal('ultBossCap', ULT_BOSS_PCT_CAP, s.modifiers[who ?? 'player'] ?? []);
/** inUlt 를 이 쪽(플레이어·AI 아군) 설정으로 */
export const inUltOf = <T>(s: BattleState, who: MechanicOwner | undefined, fn: () => T): T => inUlt(ultPowerOf(s, who), fn, ultBossCapOf(s, who));

const DAMAGE_SPECIALS = new Set(['valleyChoir', 'stormFront', 'gateWalk', 'openBook', 'beforeAll', 'skyPick', 'twelveCross', 'greatTree', 'maskStage', 'highNoon', 'skyStrike', 'rampage', 'rift', 'phaseStorm', 'meteorDive', 'firestorm', 'maelstrom', 'heartbeat', 'genesis', 'abyssShot', 'lastScales', 'runawayTrain', 'verdictReading', 'requiem', 'allIn', 'poleStar', 'wokenPeak', 'longNight', 'twelveNoons', 'replySky', 'lowSky', 'endlessParade', 'threeFalls', 'supernova', 'avalancheWall', 'eleventh']);

/** 피해형 궁극기인가 (적을 직접 때리는 효과가 있다) */
export function isDamageUlt(u: UltimateDef): boolean {
  if (u.special && DAMAGE_SPECIALS.has(u.special.kind)) return true;
  return u.effects.some((e) => e.kind === 'damageArea' || e.kind === 'bombardment' || e.kind === 'beam'
    || (e.kind === 'zone' && (e.damagePerTick ?? 0) > 0));
}

/** 소환·강화·조종형 궁극기의 효과를 레벨만큼 키운다 (피해형은 그대로: 비례 피해가 대신 맡는다) */
export function scaleUltEffect(e: Effect, mul: number, /** 레벨 × 장 보정 (체력·회복량용) */ power = mul): Effect {
  if (!(mul > 1.0001) && !(power > 1.0001)) return e;
  const d = ultDurationMul(mul);
  switch (e.kind) {
    case 'barrier': return { ...e, hp: e.hp * power, duration: e.duration * d };
    case 'heal': return { ...e, amount: e.amount * power };
    case 'buff': return { ...e, duration: e.duration * d };
    case 'zone': return { ...e, duration: e.duration * d };
    case 'freeze': return { ...e, seconds: e.seconds * d };
    case 'fear': return { ...e, seconds: e.seconds * d, ...(e.bossSlow !== undefined ? { bossSlow: e.bossSlow * d } : {}) };
    case 'ward': return { ...e, seconds: e.seconds * d };
    // 5.21 접힌 저편: 보내는 시간·깎는 체력은 그대로, 큰 적에게 거는 시간만 늘어난다
    case 'banish': return { ...e, bossSec: e.bossSec * d };
    case 'sporeStorm': return { ...e, duration: e.duration * d };
    case 'droneStorm': return { ...e, duration: e.duration * d };
    case 'hiveSync': return { ...e, duration: e.duration * d };
    case 'daze': return { ...e, seconds: e.seconds * d };
    case 'spawnUnits': return e.life ? { ...e, life: e.life * d } : e;
    default: return e;
  }
}

export function scaleUltSpecial(sp: UltSpecial, mul: number): UltSpecial {
  if (!(mul > 1.0001)) return sp;
  const d = ultDurationMul(mul);
  const any = sp as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = { ...any };
  for (const k of ['duration', 'seconds', 'bossSeconds']) if (typeof any[k] === 'number') out[k] = (any[k] as number) * d;
  return out as unknown as UltSpecial;
}

/** 5.198.2 보스에게도 피해가 그대로 들어가는 궁극기 (special 에 bossMul 이 없고, 엔진도 깎지 않는다) */
const BOSS_FULL = new Set(['lowSky', 'replySky', 'maskStage', 'greatTree', 'stormFront', 'skyPick', 'twelveCross', 'gateWalk']);
/** 보스를 따로 셈하는 궁극기: 설명 글이 직접 밝힌다 */
const BOSS_OWN = new Set(['verdictReading', 'openBook', 'poleStar', 'wokenPeak']);
/** 이 궁극기의 고정 피해를 보스가 얼마나 받나 (1 = 그대로, null = 설명 글이 직접 밝힌다). tests/ultBossRate 가 실제 전투로 맞춰 본다 */
export function ultBossRate(u: UltimateDef): number | null {
  const sp = u.special;
  if (!sp) return ULT_BOSS_MUL;
  if (BOSS_OWN.has(sp.kind)) return null;
  if ('bossMul' in sp && typeof sp.bossMul === 'number') return sp.bossMul;
  return BOSS_FULL.has(sp.kind) ? 1 : ULT_BOSS_MUL;
}

/** 화면 설명용: 이 궁극기의 세기 규칙 한 줄 */
export function ultPowerNote(u: UltimateDef, level: number): string {
  if (isDamageUlt(u)) {
    const r = ultBossRate(u);
    const boss = r === null ? '보스는' : r === 1 ? '보스도 피해를 그대로 받지만,' : `보스는 피해를 ${Math.round(r * 100)}%만 받고,`;
    return `적의 최대 체력에 비례하는 피해가 더해져, 체력이 많은 적일수록 큰 피해를 받습니다. ${boss} 체력 비례 피해는 20초 동안 최대 체력의 5%까지만 받습니다(「보스 관통 탄두」 연구 시 8%).`;
  }
  const m = ultLevelMul(level);
  const ch = '3장부터는 장마다 10%씩 더 강해집니다(7장에서 최대 1.5배).';
  return m > 1.0001
    ? `지금 레벨에서는 병력·방벽·회복 효과가 ${m.toFixed(2)}배, 지속 시간이 ${ultDurationMul(m).toFixed(2)}배입니다. ${ch}`
    : `12레벨부터 레벨마다 6%씩 강해집니다(20레벨에서 1.48배). ${ch}`;
}

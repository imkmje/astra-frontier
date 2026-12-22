/**
 * 리엔 교리 (플레이어 주력만, AI 아군 리엔은 기본 패시브 「잔상」).
 * 기본 패시브는 수정자(공격 속도 +8%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 잔향 분신이 하는 일을 바꾼다 (mechanics.useMechanicAt).
 * - 남는 메아리 (rie_docRequiem): 분신이 사라지지 않고 쓰러질 때까지 남는다. 대신 분신은 SENTRY_SLOW 만큼 느리게 걷는다
 *   (사거리 +SENTRY_RANGE). 한 번에 SENTRY_MAX 기까지, 넘으면 가장 오래된 분신부터 흩어진다. 장치 충전 배율 SENTRY_RECHARGE.
 * - 겹울림 (rie_docChorus): 병력마다 분신이 둘씩 나온다. 분신은 CHORUS_LIFE 초만 싸우고 CHORUS_MOVE 만큼 빠르다.
 * - 마지막 메아리 (rie_docOverture): 리엔 병력(분신·소환물 제외)이 쓰러지면 그 자리에서 분신 하나가 일어나 LAST_LIFE 초 싸운다.
 *   대신 잔향 분신 장치 충전이 LAST_RECHARGE 배 오래 걸린다.
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { ECHO_COLOR, PERMANENT, mechanicOf } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, MechanicOwner, StatModifier, UnitState } from './types';

export const DOC_SENTRY = 'rie_docRequiem';
export const DOC_CHORUS = 'rie_docChorus';
export const DOC_LAST = 'rie_docOverture';

export type RieDoc = 'sentry' | 'chorus' | 'last';
const DOC_OF: Record<string, RieDoc> = { rie_docRequiem: 'sentry', rie_docChorus: 'chorus', rie_docOverture: 'last' };
/** 지금 끼운 리엔 교리 (주력이 리엔이 아니거나 기본 패시브면 null) */
export function rieDoctrine(s: BattleState): RieDoc | null {
  return s.loadout.mainCommanderId === 'rien' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const rieDocOf = (s: BattleState, who: MechanicOwner): RieDoc | null => (who === 'player' ? rieDoctrine(s) : null);

const RIE_IDS = new Set(['rie_wisp', 'rie_resonator', 'rie_chorus', 'rie_requiem']);
export const isRieUnit = (u: UnitState): boolean => RIE_IDS.has(u.defId);

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 남는 메아리 ── */
export const SENTRY_KEY = 'rieSentry';
export const SENTRY_MAX = 8;
export const SENTRY_RECHARGE = 1;
/** 남는 분신은 느리게 걷는다 (이동 속도 감소) */
export const SENTRY_SLOW = 0.25;
/** 그 대신 조금 더 멀리 본다 */
export const SENTRY_RANGE = 0.15;
const SENTRY_MODS: StatModifier[] = [
  { stat: 'moveSpeed', op: 'mul', value: -SENTRY_SLOW },
  { stat: 'attackRange', op: 'mul', value: SENTRY_RANGE },
];

/* ── 겹울림 ── */
export const CHORUS_LIFE = 7;
/** 숙련이 없을 때 분신이 서 있는 시간 */
const BASE_LIFE = 15;
export const CHORUS_MOVE = 0.25;

/* ── 마지막 메아리 ── */
export const LAST_KEY = 'rieLast';
export const LAST_LIFE = 12;
export const LAST_RECHARGE = 2;

/** 분신 지속 시간 (남는 메아리는 rieAfterClone 이 수명을 지운다) */
export function rieCloneLife(s: BattleState, who: MechanicOwner, base: number): number {
  return rieDocOf(s, who) === 'chorus' ? CHORUS_LIFE * (base / BASE_LIFE) : base; // 숙련으로 늘어난 몫도 살린다
}

/** 분신 수정자 */
export function rieCloneMods(s: BattleState, who: MechanicOwner, base: StatModifier[]): StatModifier[] {
  const d = rieDocOf(s, who);
  if (d === 'sentry') return [...base, ...SENTRY_MODS];
  if (d === 'chorus') return [...base, { stat: 'moveSpeed', op: 'mul', value: CHORUS_MOVE }];
  return base;
}

/** 잔향 분신 장치로 분신을 세운 뒤: 「남는 메아리」면 사라지지 않게 하고 넘친 분신을 흩는다 */
export function rieAfterClone(s: BattleState, made: UnitState[], who: MechanicOwner): void {
  const d = rieDocOf(s, who);
  if (d === 'chorus') { tally(s, 'chorus', made.length); return; }
  if (d !== 'sentry') return;
  for (const c of made) {
    c.expireAt = undefined;
    c.buffs.push({ key: SENTRY_KEY, until: PERMANENT, modifiers: [] });
    emit(s, 'ring', c.pos, '#e8deff', { life: 0.8, size: c.radius * 4 });
  }
  const all = s.units
    .filter((u) => u.controller === who && u.hp > 0 && u.buffs.some((b) => b.key === SENTRY_KEY))
    .sort((a, b) => a.spawnedAt - b.spawnedAt || a.uid - b.uid);
  for (let i = 0; i < all.length - SENTRY_MAX; i++) {
    all[i].hp = 0;
    emit(s, 'ring', all[i].pos, ECHO_COLOR, { life: 0.5, size: all[i].radius * 3 });
  }
  tally(s, 'sentry', made.length);
}

/** 지금 남아 있는 분신 (남는 메아리) */
export function rieSentries(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && u.buffs.some((b) => b.key === SENTRY_KEY));
}

/** 잔향 분신 충전 시간 배율 */
export function rieRechargeMul(s: BattleState, who: MechanicOwner): number {
  const d = rieDocOf(s, who);
  return d === 'sentry' ? SENTRY_RECHARGE : d === 'last' ? LAST_RECHARGE : 1;
}

/** combat 쓰러짐 처리: 「마지막 메아리」면 쓰러진 리엔 병력 자리에서 분신이 일어난다 */
export function rieLastEcho(s: BattleState, u: UnitState): void {
  if (u.controller !== 'player' || u.echo || u.parentUid !== undefined || !isRieUnit(u) || rieDoctrine(s) !== 'last') return;
  const def = unitById.get(u.defId);
  const m = mechanicOf(s, 'player');
  if (!def || def.lifetime !== undefined || m?.type !== 'echoClone') return;
  const c = spawnUnit(s, u.defId, 'player', 'player', { x: u.pos.x, y: u.pos.y }, u.order.type === 'idle' ? { type: 'idle' } : { ...u.order });
  if (!c) return;
  c.echo = true; c.expireAt = s.time + LAST_LIFE * (m.duration / BASE_LIFE);
  c.facing = c.turretAngle = u.facing;
  c.buffs.push({ key: LAST_KEY, until: PERMANENT, modifiers: m.modifiers });
  refreshUnitStats(c, def, s.modifiers.player, s.time);
  c.hp = c.stats.maxHp; c.shield = c.stats.maxShield ?? 0;
  emit(s, 'ring', c.pos, ECHO_COLOR, { life: 0.7, size: c.radius * 4 });
  emit(s, 'spark', c.pos, '#e8deff', { count: 8, speed: 90, life: 0.5, size: 2.5 });
  tally(s, 'last');
}

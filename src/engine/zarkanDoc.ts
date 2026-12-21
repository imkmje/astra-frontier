/**
 * 자르칸 교리 (플레이어 주력만, AI 아군 자르칸은 기본 패시브 「혹의 맥박」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 규칙은 doctrineId 로 갈라 넣는다.
 * - 맞받아치기 (zrk_docDojo): 투지가 맞을 때도 쌓인다(적에게 맞을 때마다 +1, STRUCK_GAP 초에 한 번).
 *   투지는 공격 속도 대신 받는 피해를 줄인다(투지 10마다 -COUNTER_STEP).
 *   어퍼컷이 맞은 적과 곁(TAUNT_R)의 적을 TAUNT_SEC 초 동안 자르칸만 노리게 한다(보스·시설 제외).
 * - 투지 폭발 (zrk_docBlood): 투지가 BURST_AT 의 배수(20 · 40)에 이를 때마다 저절로 터진다. 둘레 BURST_R 의 적에게 주먹 × BURST_MUL 피해,
 *   BURST_STUN 초 기절(보스는 짧게), 바깥으로 밀어낸다. 투지는 그대로이고 FRENZY_SEC 초 동안 폭주
 *   (공격 속도 +FRENZY_ATK, 이동 속도 +FRENZY_MOVE).
 * - 제자 가르치기 (zrk_docArena): 자르칸 곁(TEACH_R)의 근접 병력(수련생·씨름꾼·무쇠턱)도 주먹을 세어
 *   PUPIL_EVERY 번째마다 어퍼컷(피해 × PUPIL_MUL, PUPIL_STUN 초 기절). 그 대신 자르칸 공격력 -10% (데이터 쪽 수정자).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2, knockBack, taunt } from './combat';
import { emit, sound } from './fx';
import { keyedBuff } from './fear';
import type { BattleState, MechanicOwner, StatModifier, UnitState } from './types';

export type ZrkDoc = 'counter' | 'burst' | 'teach';
export const DOC_COUNTER = 'zrk_docDojo';
export const DOC_BURST = 'zrk_docBlood';
export const DOC_TEACH = 'zrk_docArena';
const DOC_OF: Record<string, ZrkDoc> = { [DOC_COUNTER]: 'counter', [DOC_BURST]: 'burst', [DOC_TEACH]: 'teach' };
export const ZRK_HERO = 'zrk_hero';
const ZRK_COLOR = '#ff4d5e';
const GUARD_COLOR = '#ffd9a0';

/** 지금 끼운 자르칸 교리 (주력이 자르칸이 아니거나 기본 패시브면 null) */
export function zrkDoctrine(s: BattleState): ZrkDoc | null {
  if (s.loadout.mainCommanderId !== 'zarkan') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const zrkDocOf = (s: BattleState, who: MechanicOwner): ZrkDoc | null => (who === 'player' ? zrkDoctrine(s) : null);

function docState(s: BattleState): NonNullable<BattleState['zkDoc']> {
  return (s.zkDoc ??= { struckAt: -1e9, struck: 0, bursts: 0, pupil: 0 });
}

/* ── 맞받아치기 ── */
export const COUNTER_STEP = 0.06;
export const STRUCK_GAP = 0.2;
export const TAUNT_SEC = 3;
export const TAUNT_R = 120;

/**
 * 투지 단계 수정자: 맞받아치기면 받는 피해 -, 아니면 공격 속도 + (brawl.furyModifiers 와 같은 꼴).
 * steps 는 투지 / furyStep 을 내림한 값
 */
export function furyStepMods(doc: ZrkDoc | null, steps: number, furySpeed: number): StatModifier[] {
  if (steps <= 0) return [];
  if (doc === 'counter') return [{ stat: 'damageTaken', op: 'mul', value: -COUNTER_STEP * steps }];
  return [{ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + furySpeed * steps) - 1 }];
}
/** 걸려 있는 투지 버프의 단계 수 (두 꼴 모두 읽는다) */
export function furyStepsOf(mods: StatModifier[] | undefined, furySpeed: number): number {
  const m = mods?.[0];
  if (!m) return 0;
  if (m.stat === 'damageTaken') return Math.round(-m.value / COUNTER_STEP);
  return Math.round((1 / (1 + m.value) - 1) / furySpeed);
}

/**
 * combat.damageUnit: 내 자르칸이 적에게 맞았다. 맞받아치기면 투지 +1 (STRUCK_GAP 초에 한 번).
 * 투지를 실제로 올리는 일은 addFury 로 brawl 이 한다 (순환 import 를 피해 넘겨받는다)
 */
export function zrkStruck(s: BattleState, u: UnitState, addFury: (s: BattleState, who: MechanicOwner, n: number) => void): void {
  if (u.defId !== ZRK_HERO || u.controller !== 'player' || zrkDoctrine(s) !== 'counter') return;
  const d = docState(s);
  if (s.time - d.struckAt < STRUCK_GAP) return;
  d.struckAt = s.time;
  d.struck++;
  addFury(s, 'player', 1);
}

/** 어퍼컷이 터졌을 때: 맞은 적과 곁의 적이 자르칸만 노린다 */
export function counterTaunt(s: BattleState, hero: UnitState, hit: UnitState[]): void {
  const done = new Set<number>();
  for (const e of hit) if (e.hp > 0) { taunt(s, e, hero, TAUNT_SEC); done.add(e.uid); }
  for (const e of s.units) {
    if (e.side === hero.side || e.hp <= 0 || done.has(e.uid)) continue;
    if (dist2(e.pos, hero.pos) > (TAUNT_R + e.radius) ** 2) continue;
    taunt(s, e, hero, TAUNT_SEC);
  }
  emit(s, 'ring', hero.pos, GUARD_COLOR, { life: 0.5, size: TAUNT_R * 2 });
}

/* ── 투지 폭발 ── */
/** 투지가 이만큼 차면 터진다 */
export const BURST_AT = 20;
export const BURST_R = 150;
export const BURST_MUL = 5;
export const BURST_STUN = 1;
export const BURST_PUSH = 50;
export const FRENZY_SEC = 6;
export const FRENZY_ATK = 0.4;
export const FRENZY_MOVE = 0.2;
export const FRENZY_KEY = 'zrkFrenzy';
const BOSS_STUN = 0.4;

/** 투지가 BURST_AT 의 배수에 이르렀다: 터뜨린다 */
export function furyBurst(s: BattleState, ctx: BattleCtx, hero: UnitState): void {
  const d = docState(s);
  d.bursts++;
  const dmg = hero.stats.attackDamage * BURST_MUL;
  for (const e of [...s.units]) {
    if (e.side === hero.side || e.hp <= 0) continue;
    if (dist2(e.pos, hero.pos) > (BURST_R + e.radius) ** 2) continue;
    const tags = unitById.get(e.defId)?.tags ?? [];
    damageUnit(s, ctx, e, dmg, hero.uid);
    if (e.hp <= 0) continue;
    const sec = BURST_STUN * (tags.includes('boss') || tags.includes('structure') ? BOSS_STUN : 1);
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
    e.cooldown = Math.max(e.cooldown, sec);
    knockBack(s, ctx, e, hero.pos, BURST_PUSH);
  }
  keyedBuff(s, hero, FRENZY_KEY, FRENZY_SEC, [
    { stat: 'attackCooldown', op: 'mul', value: 1 / (1 + FRENZY_ATK) - 1 },
    { stat: 'moveSpeed', op: 'mul', value: FRENZY_MOVE },
  ]);
  emit(s, 'flash', hero.pos, '#ffe0e4', { life: 0.25, size: BURST_R * 1.2 });
  emit(s, 'ring', hero.pos, ZRK_COLOR, { life: 0.7, size: BURST_R * 2 });
  emit(s, 'ring', hero.pos, '#ffd0d4', { life: 0.45, size: BURST_R * 1.3 });
  emit(s, 'spark', hero.pos, ZRK_COLOR, { count: 22, speed: 260, life: 0.55, size: 3, drag: 2 });
  emit(s, 'debris', hero.pos, '#7a5a4a', { count: 14, speed: 200, life: 0.7, size: 3.5 });
  s.shake = Math.min(1, s.shake + 0.35);
  sound(s, 'boomBig', hero.pos);
}

/** 폭주 중인가 (그림·시험) */
export const inFrenzy = (s: BattleState, u: UnitState): boolean => u.buffs.some((b) => b.key === FRENZY_KEY && b.until > s.time);

/**
 * 매 틱 (brawl.updateBrawl, 그림만): 맞받아치기는 투지만큼 옅은 방어 고리가 맥박치고,
 * 투지 폭발은 터질 즈음(다음 배수 6 앞) 몸에서 붉은 김이, 폭주 중에는 불티가 튄다.
 */
export function docTrail(s: BattleState, hero: UnitState, fury: number): void {
  const doc = zrkDoctrine(s);
  if (!doc || doc === 'teach') return;
  const tick = (hz: number) => Math.floor(s.time * hz) !== Math.floor((s.time - 1 / 30) * hz);
  if (doc === 'counter') {
    const steps = Math.floor(fury / 10);
    if (steps >= 1 && tick(1.25)) emit(s, 'ring', hero.pos, GUARD_COLOR, { life: 0.55, size: hero.radius * (2.4 + steps * 0.5) });
    return;
  }
  if (inFrenzy(s, hero)) {
    if (tick(6)) emit(s, 'spark', hero.pos, ZRK_COLOR, { count: 2, speed: 60, life: 0.4, size: 2.2, dir: -Math.PI / 2, spread: 1.2 });
  } else if (fury % BURST_AT >= BURST_AT - 6 && tick(3)) {
    emit(s, 'smoke', hero.pos, '#ff8a94', { count: 1, speed: 30, life: 0.6, size: 6, dir: -Math.PI / 2, spread: 0.8, drag: 2 });
  }
}

/* ── 제자 가르치기 ── */
export const TEACH_R = 280;
export const PUPIL_EVERY = 4;
export const PUPIL_MUL = 2;
export const PUPIL_STUN = 0.4;
export const PUPIL_IDS = ['zrk_novice', 'zrk_wrestler', 'zrk_ironjaw'];

/**
 * combat.cleave: 제자의 주먹 하나. 자르칸 곁이면 주먹을 세어 이번이 어퍼컷인지 정한다.
 * 피해 배율을 돌려준다 (어퍼컷이 아니면 1, 제자가 아니면 0)
 */
export function pupilSwing(s: BattleState, u: UnitState): number {
  if (u.controller !== 'player' || !PUPIL_IDS.includes(u.defId) || zrkDoctrine(s) !== 'teach') return 0;
  const hero = s.units.find((h) => h.defId === ZRK_HERO && h.controller === 'player' && h.hp > 0);
  if (!hero || dist2(hero.pos, u.pos) > TEACH_R * TEACH_R) return 0;
  const n = (u.zkCombo ?? 0) + 1;
  if (n >= PUPIL_EVERY) { u.zkCombo = 0; return PUPIL_MUL; }
  u.zkCombo = n;
  return 1;
}

/** 제자의 어퍼컷이 닿았다: 기절 · 띄우기 */
export function pupilUppercut(s: BattleState, u: UnitState, hit: UnitState[]): void {
  if (!hit.length) return;
  docState(s).pupil++;
  for (const e of hit) {
    if (e.hp <= 0) continue;
    const big = unitById.get(e.defId)?.tags.some((t) => t === 'boss' || t === 'structure') ?? false;
    const sec = PUPIL_STUN * (big ? BOSS_STUN : 1);
    e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
    e.cooldown = Math.max(e.cooldown, sec);
    if (!big && e.stats.moveSpeed > 0) e.popAt = s.time;
  }
  emit(s, 'spark', hit[0].pos, '#ffd0d4', { count: 5, speed: 140, life: 0.28, size: 2.2, dir: -Math.PI / 2, spread: 1.4 });
  emit(s, 'ring', hit[0].pos, ZRK_COLOR, { life: 0.3, size: 30 + u.radius });
}

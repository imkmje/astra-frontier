/**
 * 그리다 교리 (플레이어 주력만). 기본 패시브 「얼음 깨기」는 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * 규칙은 눈덩이(avalanche.ts)에 붙는다. 내 쪽(who === 'player') 눈덩이만 바뀐다.
 * - 눈 둔덕 (gd_docMountain): 눈사태 눈덩이가 멈추거나 부서진 자리에 눈 둔덕이 MOUND_LIFE 초 남는다
 *   (반지름 = 눈덩이 + MOUND_PAD). 안의 적은 이동 -MOUND_SLOW, 안의 내 병력은 받는 피해 -MOUND_GUARD.
 *   지나가는 내 눈덩이는 눈더미처럼 커진다. 그 대신 눈덩이가 MOUND_REACH 까지만 굴러간다.
 * - 연쇄 눈사태 (gd_docSling): 눈사태 눈덩이가 CHAIN_MIN 넘게 굴러간 뒤 끝나면 작은 눈덩이 둘로 갈라져 계속 굴러간다
 *   (갈래는 다시 갈라지지 않는다). 그 대신 말렸던 적이 풀려날 때 얼어붙지 않는다.
 * - 거인 눈덩이 (gd_docGiant): 설산 거인이 GIANT_EVERY 초마다 앞의 적 무리 쪽으로 눈덩이를 직접 굴린다.
 *   그 대신 산악 보병은 작은 눈덩이를 굴리지 않고, 눈사태 충전이 느려진다(수정자 mechCharge).
 */
import { unitById } from '../data/registry';
import { emit } from './fx';
import { keyedBuff } from './fear';
import type { BattleState, MechanicOwner, Snowball, UnitState } from './types';

export type GdDoc = 'mound' | 'chain' | 'giant';
const DOC_OF: Record<string, GdDoc> = { gd_docMountain: 'mound', gd_docSling: 'chain', gd_docGiant: 'giant' };
/** 지금 끼운 그리다 교리 (주력이 그리다가 아니거나 기본 패시브면 null) */
export function gdDoctrine(s: BattleState): GdDoc | null {
  if (s.loadout.mainCommanderId !== 'grida') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const docOf = (s: BattleState, who: MechanicOwner): GdDoc | null => (who === 'player' ? gdDoctrine(s) : null);

/* ── 눈 둔덕 ── */
export const MOUND_REACH = 800;
export const MOUND_PAD = 70;
export const MOUND_LIFE = 16;
export const MOUND_SLOW = 0.45;
export const MOUND_GUARD = 0.35;
export const MOUND_GROW = 10;
export const MOUND_MAX = 4;
export const MOUND_SRC = 'gd_mound';
const MOUND_KEY = 'gdMound';

/* ── 연쇄 눈사태 ── */
export const CHAIN_MIN = 150;
export const CHAIN_SPREAD = 0.6;
export const CHAIN_REACH = 560;
export const CHAIN_MAX_R = 65;
export const CHAIN_HELD = 3;

/* ── 거인 눈덩이 ── */
export const GIANT_EVERY = 7;
export const GIANT_SIGHT = 600;
export const GIANT_REACH = 700;
export const GIANT_R0 = 40;
export const GIANT_MAX_R = 80;
export const GIANT_HELD = 4;
export const GIANT_DMG = 120;

/** 고유 장치 눈덩이가 굴러갈 거리 (눈 둔덕: 짧다) */
export const gdReach = (s: BattleState, who: MechanicOwner, base: number): number => (docOf(s, who) === 'mound' ? Math.min(base, MOUND_REACH) : base);

/** 말렸던 적이 풀려날 때 얼어붙는 시간 (연쇄 눈사태: 얼지 않는다) */
export const gdRelease = (s: BattleState, b: Snowball): number => (b.kind === 'big' && docOf(s, b.who) === 'chain' ? 0 : b.release);

/** 산악 보병이 작은 눈덩이를 굴리는가 (거인 눈덩이: 굴리지 않는다) */
export const gdInfantryRolls = (s: BattleState, u: UnitState): boolean => !(u.controller === 'player' && gdDoctrine(s) === 'giant');

/**
 * 큰 눈덩이가 끝난 뒤 (avalanche.endBall). 돌려주는 값: 연쇄 눈사태로 새로 굴릴 갈래 [방향, 반지름] (없으면 빈 배열)
 * - 눈 둔덕: 그 자리에 둔덕(눈더미 효과)을 남긴다
 */
export function gdOnBallEnd(s: BattleState, b: Snowball, r: number, how: 'stop' | 'crash' | 'boss'): Array<[number, number]> {
  if (b.kind !== 'big') return [];
  const doc = docOf(s, b.who);
  if (doc === 'mound') {
    const live = s.effects.filter((fx) => !fx.done && fx.sourceSkillId === MOUND_SRC);
    for (let i = 0; i <= live.length - MOUND_MAX; i++) live[i].done = true; // 오래된 둔덕부터 무너진다
    s.effects.push({
      id: s.nextId++, effect: { kind: 'snowDrift', radius: r + MOUND_PAD, duration: MOUND_LIFE, grow: MOUND_GROW, slow: MOUND_SLOW },
      side: 'player', pos: { x: b.x, y: b.y }, dir: 0, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false, sourceSkillId: MOUND_SRC,
    });
    emit(s, 'ring', b, '#f4f8ff', { life: 0.8, size: (r + MOUND_PAD) * 2 });
    emit(s, 'smoke', b, '#f4f8ff', { count: 8, speed: 40, life: 1.2, size: 16, drag: 2 });
    return [];
  }
  if (doc === 'chain' && !b.child && b.rolled >= CHAIN_MIN) {
    // 바위에 부딪혀 부서졌으면 옆으로 튀어 나가고, 멈췄거나 보스에 막혔으면 앞쪽 부채꼴로
    const off = how === 'crash' ? Math.PI * 0.55 : CHAIN_SPREAD;
    const cr = Math.max(25, Math.min(CHAIN_MAX_R, r * 0.5));
    emit(s, 'spark', b, '#ffffff', { count: 10, speed: 140, life: 0.5, size: 2.6 });
    return [[b.dir - off, cr], [b.dir + off, cr]];
  }
  return [];
}

/** 눈 둔덕 안의 내 병력: 받는 피해가 준다 (avalanche.updateSnowballs, 0.25초마다) */
export function gdMoundGuard(s: BattleState): void {
  const mounds = s.effects.filter((fx) => !fx.done && fx.sourceSkillId === MOUND_SRC);
  if (!mounds.length) return;
  for (const u of s.units) {
    if (u.hp <= 0 || u.controller !== 'player' || u.riftHeld) continue;
    for (const fx of mounds) {
      if (fx.effect.kind !== 'snowDrift') continue;
      const R = fx.effect.radius + u.radius;
      const dx = u.pos.x - fx.pos.x, dy = u.pos.y - fx.pos.y;
      if (dx * dx + dy * dy > R * R) continue;
      keyedBuff(s, u, MOUND_KEY, 0.4, [{ stat: 'damageTaken', op: 'mul', value: -MOUND_GUARD }]);
      break;
    }
  }
}

/** 설산 거인이 직접 굴릴 때가 되었는가 (거인 눈덩이 교리). 때가 아니면 false */
export function gdGiantReady(s: BattleState, u: UnitState): boolean {
  if (u.controller !== 'player' || gdDoctrine(s) !== 'giant' || u.hp <= 0 || u.riftHeld) return false;
  if (!unitById.get(u.defId)?.snowKick) return false;
  if (u.snowAt === undefined) { u.snowAt = s.time + GIANT_EVERY * 0.4; return false; }
  return s.time >= u.snowAt;
}

/**
 * 5.61 소리 우선순위 (순수 계산이라 시험할 수 있다).
 * 한꺼번에 많은 소리가 몰리면 중요한 것부터 자리를 주고, 자잘한 것은 작아지거나 나지 않는다.
 * 0 알림·궁극기 → 1 보스·영웅 → 2 큰 폭발·묵직한 한 방 → 3 보통 → 4 자잘한 총성·맞는 소리
 */
import type { SoundEvent, SoundKind } from '../engine/types';

export type Rank = 0 | 1 | 2 | 3 | 4;

/** 화면 전체에 들리는 알림음 (거리와 무관) */
export const GLOBAL: ReadonlySet<SoundKind> = new Set<SoundKind>(['ult', 'skill', 'warn', 'wave', 'ready', 'captureWin', 'captureLose', 'upgrade', 'baseHit']);
const BIG: ReadonlySet<SoundKind> = new Set<SoundKind>(['boomBig', 'slam', 'deathBig', 'shotCannon', 'drum', 'duel', 'suitShift']);
const MINOR: ReadonlySet<SoundKind> = new Set<SoundKind>(['hit', 'swing', 'toss', 'flame', 'shotLight', 'zap', 'shotBeam', 'shotBow', 'shotShard', 'shotSpit', 'deathSmall', 'slash']);

export const rankOf = (e: Pick<SoundEvent, 'kind' | 'hit' | 'lead'>): Rank =>
  GLOBAL.has(e.kind) ? 0 : e.lead ? 1 : BIG.has(e.kind) || (e.kind === 'hit' && e.hit?.big) ? 2 : MINOR.has(e.kind) ? 4 : 3;

/** 이미 이만큼 울리고 있으면 그 등급의 새 소리는 내지 않는다. 알림은 언제나 난다 */
export const ROOM: Record<Rank, number> = { 0: Infinity, 1: 36, 2: 30, 3: 26, 4: 18 };
export const hasRoom = (rank: Rank, voices: number): boolean => voices < ROOM[rank];

/** 붐빌수록 자잘한 소리는 작게, 보스·영웅은 조금 크게 */
export const crowdGain = (rank: Rank, voices: number): number =>
  rank === 4 ? 1 - 0.45 * Math.min(1, voices / ROOM[4]) : rank === 1 ? 1.2 : 1;

/** 알림이 울리는 동안 전장 소리를 얼마나(0~1) · 몇 초 낮추나 */
export const DUCK: Partial<Record<SoundKind, { to: number; hold: number }>> = {
  ult: { to: 0.5, hold: 1.1 }, warn: { to: 0.55, hold: 0.6 }, wave: { to: 0.55, hold: 0.8 }, captureLose: { to: 0.7, hold: 0.5 }, captureWin: { to: 0.7, hold: 0.5 },
};

/**
 * 스카디 교리 (플레이어 주력만). 기본 패시브 「파쇄」는 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * 셋 다 빙판 사냥터(mechanics.updateHunt)를 다르게 쓴다.
 * - 덫 사냥 (ska_docPack): 얼음판이 TRAP_LONG 배 오래 남고, 처음 밟은 적은 TRAP_FREEZE 초 얼어붙는다 (얼음판 하나에 한 번).
 *   얼음판이 깔려 있는 동안에도 충전이 찬다.
 *   그 대신 얼음판 위 내 병력은 빨라지지 않는다 (공격 속도만).
 * - 몰이 사냥 (ska_docSplinter): 스카디 병력이 적을 쓰러뜨리면 곁(DRIVE_R)의 스카디 병력이 DRIVE_SEC 초 빨라지고,
 *   빙판 사냥터 충전이 DRIVE_CHARGE 초 앞당겨진다.
 * - 썰매 길 (ska_docHowl): 빙판 질주차가 달린 자리에 작은 얼음판(TRAIL_R)이 TRAIL_LIFE 초 남는다 (빙판 사냥터와 같은 규칙).
 *   그 대신 빙판 사냥터 충전이 SLED_SLOW 배로 느려지고, 파쇄는 절반(+15%, 수정자)만 남는다.
 */
import { emit } from './fx';
import { keyedBuff } from './fear';
import { commanderById, unitById } from '../data/registry';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState } from './types';

export type SkaDoc = 'trap' | 'drive' | 'sled';
const DOC_OF: Record<string, SkaDoc> = { ska_docPack: 'trap', ska_docSplinter: 'drive', ska_docHowl: 'sled' };
/** 지금 끼운 스카디 교리 (주력이 스카디가 아니거나 기본 패시브면 null) */
export function skaDoctrine(s: BattleState): SkaDoc | null {
  if (s.loadout.mainCommanderId !== 'skadi') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const SKA_UNITS = new Set(['ska_hunter', 'ska_sled', 'ska_lance', 'ska_wolf']);
const ICE = '#e6f6ff';

/* ── 덫 사냥 ── */
/** 얼음판이 남는 시간 배율 (9초 → 14초). 숙련으로 늘어난 시간에도 곱해진다 */
export const TRAP_LONG = 14 / 9;
export const TRAP_FREEZE = 2;
export const TRAP_BOSS = 0.6;

/* ── 몰이 사냥 ── */
export const DRIVE_R = 220;
export const DRIVE_SEC = 4;
export const DRIVE_SPEED = 0.25;
export const DRIVE_HASTE = 0.15;
export const DRIVE_CHARGE = 1.2;
const DRIVE_KEY = 'skaDrive';

/* ── 썰매 길 ── */
export const TRAIL_R = 60;
export const TRAIL_LIFE = 9;
export const TRAIL_EVERY = 0.5;
export const TRAIL_MAX = 110;
/** 충전 배율 (22초 → 26초) */
export const SLED_SLOW = 26 / 22;

/** 교리에 맞춰 고친 빙판 사냥터 (같은 원본·같은 교리면 같은 사본) */
const cache = new WeakMap<object, Map<SkaDoc, CommanderMechanic>>();
export function skaMechanic(s: BattleState, who: MechanicOwner, m: CommanderMechanic): CommanderMechanic {
  if (who !== 'player' || m.type !== 'iceHunt') return m;
  const doc = skaDoctrine(s);
  if (doc !== 'trap' && doc !== 'sled') return m;
  let by = cache.get(m);
  if (!by) { by = new Map(); cache.set(m, by); }
  let v = by.get(doc);
  if (!v) {
    v = doc === 'trap'
      ? { ...m, duration: m.duration * TRAP_LONG, allyModifiers: m.allyModifiers.filter((x) => x.stat !== 'moveSpeed') }
      : { ...m, recharge: m.recharge * SLED_SLOW };
    by.set(doc, v);
  }
  return v;
}

/** 덫 사냥: 얼음판(e) 안에 처음 들어온 적을 얼린다 (updateHunt 가 0.25초마다 부른다) */
export function trapStep(s: BattleState, u: UnitState, e: { x: number; y: number; until: number }, r: number, slow: number): void {
  if (u.skaTrap === e.until) {
    // 얼음이 풀렸다: 얼음판이 느려짐을 이어 붙이며 0 에 묶어 두지 않게 미끄러짐으로 돌린다
    if (u.skaThaw !== undefined && s.time >= u.skaThaw) { u.skaThaw = undefined; if (u.slowFactor < slow) u.slowFactor = slow; }
    return;
  }
  const dx = u.pos.x - e.x, dy = u.pos.y - e.y;
  if (dx * dx + dy * dy > r * r) return;
  u.skaTrap = e.until;
  const sec = unitById.get(u.defId)?.tags.includes('boss') ? TRAP_BOSS : TRAP_FREEZE;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
  u.skaThaw = s.time + sec;
  u.cooldown = Math.max(u.cooldown, sec);
  u.chilledUntil = Math.max(u.chilledUntil ?? 0, s.time + sec);
  emit(s, 'ring', u.pos, ICE, { life: sec * 0.6, size: u.radius * 2.6 });
  emit(s, 'spark', u.pos, '#ffffff', { count: 4, speed: 60, life: 0.35, size: 2 });
}

/** 몰이 사냥: 적(dead)을 마지막으로 친 것이 스카디 병력이면 곁의 스카디 병력이 빨라지고 충전이 앞당겨진다 */
export function driveOnKill(s: BattleState, dead: UnitState): void {
  if (skaDoctrine(s) !== 'drive') return;
  const uid = dead.lastAttacker;
  if (uid === undefined || uid === null || uid < 0) return;
  const a = s.units.find((x) => x.uid === uid);
  if (!a || a.controller !== 'player' || !SKA_UNITS.has(a.defId)) return;
  const r2 = DRIVE_R * DRIVE_R;
  for (const o of s.units) {
    if (o.hp <= 0 || o.controller !== 'player' || !SKA_UNITS.has(o.defId)) continue;
    const dx = o.pos.x - dead.pos.x, dy = o.pos.y - dead.pos.y;
    if (dx * dx + dy * dy > r2) continue;
    keyedBuff(s, o, DRIVE_KEY, DRIVE_SEC, [{ stat: 'moveSpeed', op: 'mul', value: DRIVE_SPEED }, { stat: 'attackCooldown', op: 'mul', value: -DRIVE_HASTE }]);
  }
  const st = s.mechanic;
  const active = st.hunt && st.hunt.until > s.time;
  const m = commanderById.get('skadi')?.mechanic;
  const rc = m?.type === 'iceHunt' ? m.recharge : 22;
  if (!active && st.charge < 1) st.charge = Math.min(1, st.charge + DRIVE_CHARGE / rc);
  emit(s, 'ring', dead.pos, ICE, { life: 0.4, size: 60 });
  emit(s, 'spark', a.pos, ICE, { count: 3, speed: 90, life: 0.3, size: 2 });
}

/** 몰이 사냥 기세가 붙어 있는가 (그림용) */
export const driving = (u: UnitState, t: number): boolean => u.buffs.some((b) => b.key === DRIVE_KEY && b.until > t);

/** 썰매 길: 달리는 질주차가 TRAIL_EVERY 초마다 얼음 길 조각을 남긴다. 지난 조각은 지운다 */
export function dropTrail(s: BattleState): void {
  const tr = (s.skaTrail ??= []);
  while (tr.length && tr[0].until <= s.time) tr.shift();
  for (const u of s.units) {
    if (u.defId !== 'ska_sled' || u.controller !== 'player' || u.hp <= 0) continue;
    if (s.time < (u.skaTrailAt ?? 0)) continue;
    if (u.vel.x * u.vel.x + u.vel.y * u.vel.y < 20 * 20) continue;
    u.skaTrailAt = s.time + TRAIL_EVERY;
    tr.push({ x: u.pos.x, y: u.pos.y, until: s.time + TRAIL_LIFE });
    if (tr.length > TRAIL_MAX) tr.shift();
  }
}

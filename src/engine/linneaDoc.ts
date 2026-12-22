/**
 * 린네아 교리 (플레이어 주력만). 기본 패시브 「서리 숨결」은 수정자뿐이라 교리를 끼우면 저절로 꺼진다.
 * - 얼음 요새 (lin_docBulwark): 얼음 성소가 닫히지 않는다. 한 번 세우면 그 자리에 계속 서 있고, 충전이 다시 차면 옮겨 세울 수 있다
 *   (옮길 때 옛 자리에 남은 적은 얼어붙는다). 그 대신 성소 효과가 약하다 (받는 피해 -FORT_TAKEN, 초당 FORT_REGEN 회복, 적 FORT_SLOW 로 느려짐).
 * - 행진 성소 (lin_docSpring): 얼음 성소가 MARCH_LONG 배 오래 동안 서고 안의 내 병력은 공격 속도 +MARCH_HASTE,
 *   성소가 서 있는 동안에도 충전이 찬다(닫힌 뒤 곧 다시 세울 수 있다), 곁의 내 병력 무리 한가운데를 따라 초당 MARCH_SPEED 로 걸어간다.
 *   그 대신 닫힐 때 안의 적을 얼리지 않는다.
 * - 서리 갑옷 (lin_docAurora): 초당 회복이 없다. 그 대신 체력이 가득 찬 내 병력에게 넘친 회복(성소·치유 드론·해빙의 숨결·얼음 성채)이
 *   MAIL_RATE 배 얼음 갑옷으로 쌓인다 (최대 체력의 MAIL_CAP 까지). 얼음 갑옷은 보호막보다 먼저 피해를 막는다.
 */
import { emit } from './fx';
import { unitById } from '../data/registry';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState } from './types';

export type LinDoc = 'fort' | 'march' | 'mail';
const DOC_OF: Record<string, LinDoc> = { lin_docBulwark: 'fort', lin_docSpring: 'march', lin_docAurora: 'mail' };
/** 지금 끼운 린네아 교리 (주력이 린네아가 아니거나 기본 패시브면 null) */
export function linDoctrine(s: BattleState): LinDoc | null {
  if (s.loadout.mainCommanderId !== 'linnea') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
const TEAL = '#8ff0dc';

/* ── 얼음 요새 ── */
/** 닫히지 않는 성소의 지속(초): 사실상 끝이 없다 (JSON 에 남을 수 있게 유한수) */
export const FORT_LIFE = 1e6;
export const FORT_TAKEN = 0.3;
export const FORT_REGEN = 0.02;
export const FORT_SLOW = 0.85;

/* ── 행진 성소 ── */
/** 지속 배율 (10초 → 14초) */
export const MARCH_LONG = 1.4;
/** 행진 성소 안의 내 병력 공격 속도 */
export const MARCH_HASTE = 0.15;
export const MARCH_SPEED = 60;
/** 이 둘레(성소 반지름 + MARCH_REACH) 안의 내 병력을 따라간다 */
export const MARCH_REACH = 260;
/** 적이 이 안에 있으면 맞붙은 병력 · 그런 병력의 무게 */
export const MARCH_FIGHT = 220;
export const MARCH_FIGHT_W = 4;

/* ── 서리 갑옷 ── */
export const MAIL_CAP = 0.4;
/** 넘친 회복 1 이 갑옷 몇이 되는가 */
export const MAIL_RATE = 2;

const cache = new WeakMap<object, Map<LinDoc, CommanderMechanic>>();
/** 교리에 맞춰 고친 얼음 성소 (같은 원본·같은 교리면 같은 사본) */
export function linMechanic(s: BattleState, who: MechanicOwner, m: CommanderMechanic): CommanderMechanic {
  if (who !== 'player' || m.type !== 'frostSanctum') return m;
  const doc = linDoctrine(s);
  if (doc !== 'fort' && doc !== 'march') return m;
  let by = cache.get(m);
  if (!by) { by = new Map(); cache.set(m, by); }
  let v = by.get(doc);
  if (!v) {
    v = doc === 'fort'
      ? { ...m, duration: FORT_LIFE, slow: FORT_SLOW, allyModifiers: [{ stat: 'damageTaken', op: 'mul', value: -FORT_TAKEN }, { stat: 'regen', op: 'add', value: FORT_REGEN }] }
      : { ...m, duration: m.duration * MARCH_LONG, freeze: 0, allyModifiers: [...m.allyModifiers, { stat: 'attackCooldown', op: 'mul', value: -MARCH_HASTE }] };
    by.set(doc, v);
  }
  return v;
}

/** 얼음 요새: 성소가 서 있어도 충전이 찬다 (옮겨 세울 수 있다) */
export const fortOn = (s: BattleState, who: MechanicOwner): boolean => who === 'player' && linDoctrine(s) === 'fort';
/** 성소가 서 있어도 충전이 차는가 (얼음 요새·행진 성소) */
export const sanctumAlwaysCharges = (s: BattleState, who: MechanicOwner): boolean => who === 'player' && (linDoctrine(s) === 'fort' || linDoctrine(s) === 'march');

/** 얼음 요새: 성소를 옮겨 세우기 전에, 옛 자리에 남은 적을 얼린다 (성소가 닫힐 때와 같다) */
export function fortMove(s: BattleState, m: CommanderMechanic, old: { x: number; y: number; until: number } | null | undefined): void {
  if (m.type !== 'frostSanctum' || !old || old.until <= s.time || m.freeze <= 0) return;
  const r2 = m.radius * m.radius;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0) continue;
    if ((u.pos.x - old.x) ** 2 + (u.pos.y - old.y) ** 2 > r2) continue;
    u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + m.freeze);
    u.cooldown = Math.max(u.cooldown, m.freeze);
    u.chilledUntil = s.time + m.freeze;
    emit(s, 'ring', u.pos, TEAL, { life: Math.min(1, m.freeze), size: u.radius * 2.6 });
  }
  emit(s, 'ring', old, TEAL, { life: 0.6, size: m.radius * 2 });
}

/** 행진 성소: 곁의 내 병력 무리 한가운데로 걸어간다. 적과 맞붙은 병력(곁 MARCH_FIGHT 안에 적)을 MARCH_FIGHT_W 배로 친다 (0.25초마다 고르고 매 틱 걷는다) */
export function marchSanctum(s: BattleState, e: { x: number; y: number; tx?: number; ty?: number }, r: number, who: MechanicOwner, dt: number): void {
  if (who !== 'player' || linDoctrine(s) !== 'march') return;
  if (e.tx === undefined || Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4)) {
    const reach = (r + MARCH_REACH) ** 2;
    const foes = s.units.filter((f) => f.side === 'enemy' && f.hp > 0 && (f.pos.x - e.x) ** 2 + (f.pos.y - e.y) ** 2 <= reach * 2);
    let n = 0, sx = 0, sy = 0;
    for (const u of s.units) {
      if (u.hp <= 0 || u.controller !== who || u.stats.moveSpeed <= 0) continue;
      if ((u.pos.x - e.x) ** 2 + (u.pos.y - e.y) ** 2 > reach) continue;
      const w = foes.some((f) => (f.pos.x - u.pos.x) ** 2 + (f.pos.y - u.pos.y) ** 2 <= MARCH_FIGHT * MARCH_FIGHT) ? MARCH_FIGHT_W : 1;
      n += w; sx += u.pos.x * w; sy += u.pos.y * w;
    }
    if (!n) { e.tx = e.x; e.ty = e.y; } else { e.tx = sx / n; e.ty = sy / n; }
  }
  march(s, e, r, dt);
}
function march(s: BattleState, e: { x: number; y: number; tx?: number; ty?: number }, r: number, dt: number): void {
  const dx = (e.tx ?? e.x) - e.x, dy = (e.ty ?? e.y) - e.y, d = Math.hypot(dx, dy);
  if (d < 4) return;
  const k = Math.min(d, MARCH_SPEED * dt) / d;
  e.x += dx * k; e.y += dy * k;
  // 걸음마다 얼음 결정이 떨어진다 (가끔)
  if (Math.floor(s.time * 3) !== Math.floor((s.time - dt) * 3)) emit(s, 'spark', { x: e.x - dx / d * r * 0.6, y: e.y - dy / d * r * 0.6 }, '#d8fff6', { count: 2, speed: 30, life: 0.5, size: 2 });
}

/** 서리 갑옷이 켜졌는가 (주력 린네아 · 서리 갑옷 교리) */
export const mailOn = (s: BattleState): boolean => linDoctrine(s) === 'mail';

/** 서리 갑옷: 넘친 회복(amount)을 얼음 갑옷으로 쌓는다 (내 병력만) */
export function addMail(s: BattleState, u: UnitState, amount: number): void {
  if (amount <= 0 || u.controller !== 'player' || u.hp <= 0) return;
  const cap = u.stats.maxHp * MAIL_CAP;
  const before = u.linMail ?? 0;
  if (before >= cap) return;
  u.linMail = Math.min(cap, before + amount * MAIL_RATE);
  if (before < cap * 0.98 && u.linMail >= cap * 0.98) emit(s, 'ring', u.pos, TEAL, { life: 0.35, size: u.radius * 2.6 });
}

/** 서리 갑옷: 피해를 먼저 막는다. 남은 피해를 돌려준다 */
export function mailAbsorb(s: BattleState, u: UnitState, dmg: number): number {
  const m = u.linMail ?? 0;
  if (m <= 0 || dmg <= 0) return dmg;
  const a = Math.min(m, dmg);
  u.linMail = m - a;
  if (u.linMail <= 0.5) {
    u.linMail = 0;
    emit(s, 'spark', u.pos, '#e8fffa', { count: 5, speed: 90, life: 0.35, size: 2.2 });
  }
  return dmg - a;
}

/** 서리 갑옷 그림용: 갑옷 비율 (0~1) */
export const mailFrac = (u: UnitState): number => {
  const m = u.linMail ?? 0;
  if (m <= 0) return 0;
  const def = unitById.get(u.defId);
  return def ? Math.min(1, m / (u.stats.maxHp * MAIL_CAP)) : 0;
};

/**
 * 오연 교리 (플레이어 주력만, AI 아군 오연은 기본 패시브 「종지기의 곡」).
 * 기본 패시브는 수정자(공포·겁먹음에 걸린 적에게 피해 +25%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 흐느끼는 종이 하는 일을 바꾼다 (bell.ts).
 * - 파수 종 (oy_docVigil): 종이 둘레에 적이 들어오면 저절로 울린다. 종을 WATCH_MAX 개까지 세우고 종 체력이 WATCH_HP 배.
 *   그 대신 공포가 WATCH_FEAR 초로 짧고, 종마다 WATCH_REST 초 쉰다.
 * - 얼어붙는 종 (oy_docShroud): 종소리를 들은 적이 달아나지 않고 FREEZE 초 그 자리에 얼어붙는다(움직이지도 쏘지도 못함).
 *   곧바로 겁먹음(받는 피해 +)이 걸린다. 보스·경로 적은 그대로 느려지기만 한다.
 * - 상여 행렬 (oy_docKnell): 종이 하나만 서지만, 세운 뒤에는 오연의 병력 무리(맞붙은 무리가 있으면 그쪽)를 따라 걸어간다(초속 WALK_SPEED).
 *   종소리가 둘레 WALK_AREA 배로 닿고 종마다 WALK_REST 초 쉰다. 종 체력도 WATCH_HP 배.
 *   종 곁(종소리가 닿는 둘레)의 오연 병력은 받는 피해가 WALK_GUARD 준다.
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { FEAR_SHAKEN, FEAR_SHAKEN_TAKEN, SHAKEN_KEY, addTakenBuff, fearKind, keyedBuff } from './fear';
import { emit } from './fx';
import { blockedAt, navOf } from './nav';
import { PERMANENT } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState } from './types';

export const DOC_WATCH = 'oy_docVigil';
export const DOC_FREEZE = 'oy_docShroud';
export const DOC_WALK = 'oy_docKnell';

export type OyDoc = 'watch' | 'freeze' | 'walk';
const DOC_OF: Record<string, OyDoc> = { oy_docVigil: 'watch', oy_docShroud: 'freeze', oy_docKnell: 'walk' };
/** 지금 끼운 오연 교리 (주력이 오연이 아니거나 기본 패시브면 null) */
export function oyDoctrine(s: BattleState): OyDoc | null {
  return s.loadout.mainCommanderId === 'oyeon' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const oyDocOf = (s: BattleState, who: MechanicOwner): OyDoc | null => (who === 'player' ? oyDoctrine(s) : null);

type BellMech = Extract<CommanderMechanic, { type: 'wailingBell' }>;
const OY_IDS = new Set(['oy_keener', 'oy_chain', 'oy_bearer']);
const FROST = '#dfe8ff';

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 파수 종 ── */
export const WATCH_MAX = 4;
export const WATCH_HP = 2;
export const WATCH_FEAR = 2;
export const WATCH_REST = 12;

/* ── 얼어붙는 종 ── */
export const FREEZE = 2;

/* ── 상여 행렬 ── */
export const WALK_SPEED = 55;
/** 종소리·행렬이 닿는 둘레 배율 (160 → 200) */
export const WALK_AREA = 1.25;
export const WALK_REST = 14;
/** 무리 가운데에서 이만큼 떨어지면 따라간다 */
export const WALK_GAP = 50;
/** 적이 이만큼 안에 있는 병력을 「맞붙은 무리」로 본다 */
export const WALK_FRONT = 260;
/** 걸어가는 종 곁(종소리가 닿는 둘레)의 오연 병력은 받는 피해가 이만큼 준다 (상여를 따르는 행렬) */
export const WALK_GUARD = 0.15;
export const WALK_GUARD_KEY = 'oyProcession';

/** 교리가 바꾼 종 수치 (bell.ts 가 쓴다) */
export function oyBellMech(s: BattleState, who: MechanicOwner, m: BellMech): BellMech {
  const d = oyDocOf(s, who);
  if (d === 'watch') return { ...m, maxBells: WATCH_MAX, fear: WATCH_FEAR, ringCooldown: WATCH_REST };
  if (d === 'walk') return { ...m, maxBells: 1, radius: m.radius * WALK_AREA, ringCooldown: WALK_REST };
  return m;
}

/** placeBell: 막 세운 종 — 파수 종·상여 행렬의 종은 단단하게 (체력 WATCH_HP 배) */
export function oyOnPlace(s: BattleState, bell: UnitState, who: MechanicOwner): void {
  const d = oyDocOf(s, who);
  if (d !== 'watch' && d !== 'walk') return;
  bell.buffs.push({ key: 'oyWatch', until: PERMANENT, modifiers: [{ stat: 'maxHp', op: 'mul', value: WATCH_HP - 1 }] });
  const def = unitById.get(bell.defId);
  if (def) refreshUnitStats(bell, def, s.modifiers[bell.controller], s.time);
  bell.hp = bell.stats.maxHp;
}

/** ringBell: 둘레의 적 하나에 — 얼어붙는 종이면 얼린다(처리했으면 true). 아니면 평소처럼 공포 */
export function oyFreeze(s: BattleState, u: UnitState, who: MechanicOwner): boolean {
  if (oyDocOf(s, who) !== 'freeze' || fearKind(u) !== 'fear') return false;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + FREEZE);
  u.cooldown = Math.max(u.cooldown, FREEZE);
  u.vel.x = 0; u.vel.y = 0;
  u.path = undefined;
  u.chilledUntil = Math.max(u.chilledUntil ?? 0, s.time + FREEZE); // 그림: 얼어붙은 빛깔
  addTakenBuff(s, u, SHAKEN_KEY, FREEZE + FEAR_SHAKEN, FEAR_SHAKEN_TAKEN);
  emit(s, 'ring', u.pos, FROST, { life: FREEZE * 0.6, size: u.radius * 2.6 });
  emit(s, 'spark', u.pos, '#ffffff', { count: 3, speed: 50, life: 0.4, size: 2 });
  tally(s, 'frozen');
  return true;
}

/** 매 틱 (mechanics): 파수 종은 적이 오면 저절로 울리고, 상여 행렬의 종은 무리를 따라 걷는다 */
export function updateOyDoc(
  s: BattleState, ctx: BattleCtx, who: MechanicOwner, dt: number,
  bells: Array<{ unit: UnitState; readyAt: number }>, ring: (uid: number) => boolean, radius: number,
): void {
  const d = oyDocOf(s, who);
  if (!d || d === 'freeze' || !bells.length) return;
  if (d === 'watch') {
    if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return; // 0.25초마다
    for (const b of bells) {
      if (b.readyAt > s.time) continue;
      const r2 = radius * radius;
      const near = s.units.some((e) => e.side === 'enemy' && e.hp > 0 && fearKind(e) && (e.pos.x - b.unit.pos.x) ** 2 + (e.pos.y - b.unit.pos.y) ** 2 <= r2);
      if (near && ring(b.unit.uid)) tally(s, 'autoRing');
    }
    return;
  }
  // 상여 행렬: 오연 병력 무리 가운데를 따라간다 (맞붙어 싸우는 병력이 있으면 그 무리 가운데로)
  const army = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo && OY_IDS.has(u.defId));
  if (!army.length) return;
  const f2 = WALK_FRONT * WALK_FRONT;
  const fighting = army.filter((u) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 <= f2));
  const lead = fighting.length ? fighting : army;
  const cx = lead.reduce((a, u) => a + u.pos.x, 0) / lead.length, cy = lead.reduce((a, u) => a + u.pos.y, 0) / lead.length;
  const nav = navOf(ctx.mission);
  const tick = Math.floor(s.time * 4) !== Math.floor((s.time - dt) * 4);
  for (const b of bells) {
    if (tick) {
      // 0.25초마다: 종 곁의 행렬을 지킨다
      const r2 = radius * radius;
      for (const u of army) {
        if ((u.pos.x - b.unit.pos.x) ** 2 + (u.pos.y - b.unit.pos.y) ** 2 <= r2) keyedBuff(s, u, WALK_GUARD_KEY, 0.6, [{ stat: 'damageTaken', op: 'mul', value: -WALK_GUARD }]);
      }
      if (Math.floor(s.time / 2) !== Math.floor((s.time - dt) / 2)) emit(s, 'ring', b.unit.pos, '#c8b27a', { life: 1.2, size: radius * 2 });
    }
    const u = b.unit;
    const dx = cx - u.pos.x, dy = cy - u.pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= WALK_GAP) continue;
    const step = Math.min(dist - WALK_GAP, WALK_SPEED * dt);
    const to = { x: u.pos.x + (dx / dist) * step, y: u.pos.y + (dy / dist) * step };
    if (nav && blockedAt(nav, to)) continue;
    u.pos = to;
    u.facing = Math.atan2(dy, dx);
    if (Math.floor(s.time * 2) !== Math.floor((s.time - dt) * 2)) {
      emit(s, 'smoke', { x: u.pos.x, y: u.pos.y + 6 }, '#6a5a3a', { count: 1, speed: 15, life: 0.8, size: 6, drag: 1 });
      tally(s, 'walk');
    }
  }
}

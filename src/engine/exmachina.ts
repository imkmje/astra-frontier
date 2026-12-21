/**
 * 5.8 엑스마키나 (천인): 고유 장치 「강림」과 궁극기 「제네시스」.
 *  - 강림: 영웅이 하늘로 솟았다가(diveFrom/diveTo/diveAt/diveLand — 유성락과 같은 연출) 고른 곳에 내리꽂힌다.
 *          내려앉은 둘레의 적은 피해를 받고 잠깐 멈추며, 아군은 체력을 되찾는다.
 *  - 제네시스: 영웅이 떠올라(skyFrom/skyUntil) 후광을 펼치고, 정해진 간격마다 전장 곳곳의 적에게 빛기둥을 내린다.
 *          끝나면 모든 아군 체력을 채우고, 이미 쓴 '부활의 빛'을 되살린다.
 */
import { unitById } from '../data/registry';
import { damageArea, knockBack, type BattleCtx } from './combat';
import { emit, sound } from './fx';
import { heroUnit } from './hero';
import { blockedAt, navOf } from './nav';
import { ULT_BOSS_MUL } from './ultPower';
import { escortLanding, exmDocOf, saveLanding, SAVE_HIT } from './exmachinaDoc';
import type { BattleState, CommanderMechanic, MechanicOwner, ProjectileDef, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export const EXM_GOLD = '#ffd77a';
/** 솟구침이 끝나는 마디 (ultRun 의 DIVE_RISE_END 와 같다) */
const DIVE_RISE_END = 0.3;
const EXM_WHITE = '#fff6dc';
/** 강림이 솟는 높이 (3D 단위): 트와일라잇 함선이 떠 있는 화면 위쪽 높이쯤. 유성락(13)의 두 배 남짓 */
export const DESCENT_HEIGHT = 32;
/** 강림에 맞은 적이 밀려나는 거리 */
const DESCENT_KNOCK = 46;
type DescentMech = Extract<CommanderMechanic, { type: 'descent' }>;
type GenesisRun = Extract<UltRun, { kind: 'genesis' }>;

/** 하늘에서 곧게 내리꽂히는 빛기둥 (그림만: 피해는 damageArea 로 따로) */
const PILLAR: ProjectileDef = { style: 'rail', speed: 0, color: '#ffe7a0', trailLength: 0, splashRadius: 0, fromY: 34, linger: 0.55, beamWidth: 4.2 };

const isBoss = (u: UnitState) => unitById.get(u.defId)?.tags.includes('boss') ?? false;
const isFixed = (u: UnitState) => (unitById.get(u.defId)?.tags.includes('structure') ?? false) || u.stats.moveSpeed <= 0;

/* ───────────── 강림 ───────────── */

/** 내려설 자리: 누른 곳까지(최대 maxDistance). 막힌 곳이면 영웅 쪽으로 물러나며 처음 비어 있는 곳. 너무 가까우면 null */
export function descentLanding(s: BattleState, ctx: BattleCtx, m: Pick<DescentMech, 'maxDistance'>, pos: Vec2, who: MechanicOwner): Vec2 | null {
  const h = heroUnit(s, who);
  if (!h) return null;
  const dx = pos.x - h.pos.x, dy = pos.y - h.pos.y;
  const d = Math.hypot(dx, dy);
  if (d > m.maxDistance + 1) return null;
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (let i = 0; i <= 20; i++) {
    const k = 1 - i / 20;
    const p = { x: Math.max(8, Math.min(width - 8, h.pos.x + dx * k)), y: Math.max(8, Math.min(height - 8, h.pos.y + dy * k)) };
    if (!nav || !blockedAt(nav, p)) return p;
  }
  return null;
}

/** 지금 내려앉는 중인가 */
export const descending = (s: BattleState, who: MechanicOwner): boolean => {
  const d = (who === 'player' ? s.mechanic : s.ally?.mechanic)?.descent;
  return !!d && d.land > s.time;
};

/** 강림 시작. 성공하면 true (충전 확인·차감은 부르는 쪽에서) */
export function startDescent(s: BattleState, ctx: BattleCtx, m: DescentMech, pos: Vec2, who: MechanicOwner, st: { descent?: { uid: number; to: Vec2; land: number; next: number } | null }): boolean {
  const h = heroUnit(s, who);
  if (!h || (h.diveLand ?? -1) > s.time) return false;
  const to = descentLanding(s, ctx, m, pos, who);
  if (!to) return false;
  const land = s.time + m.rise;
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, land + 0.3);
  h.slowFactor = 0; h.slowUntil = Math.max(h.slowUntil, land);
  h.cooldown = Math.max(h.cooldown, m.rise);
  h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' }; h.chaseUid = null;
  h.diveFrom = { ...h.pos }; h.diveTo = { ...to }; h.diveAt = s.time; h.diveLand = land;
  h.diveH = DESCENT_HEIGHT;
  st.descent = { uid: h.uid, to, land, next: s.time };
  emit(s, 'ring', h.pos, EXM_GOLD, { life: 0.6, size: 100 });
  emit(s, 'spark', h.pos, EXM_WHITE, { count: 14, speed: 150, life: 0.6, size: 3 });
  sound(s, 'thrust', h.pos);
  return true;
}

/** 한 틱: 내려앉을 자리에 빛 고리가 좁혀 들고, 때가 되면 내리꽂힌다 */
export function updateDescent(s: BattleState, ctx: BattleCtx, m: DescentMech, who: MechanicOwner, st: { descent?: { uid: number; to: Vec2; land: number; next: number } | null }): void {
  const d = st.descent;
  if (!d) return;
  const h = s.units.find((u) => u.uid === d.uid && u.hp > 0);
  if (!h) { st.descent = null; return; }
  if (s.time < d.land) {
    if (s.time >= d.next && s.time >= (h.diveAt ?? 0) + m.rise * DIVE_RISE_END) {
      d.next = s.time + 0.16;
      const left = Math.max(0, d.land - s.time) / m.rise;
      emit(s, 'ring', d.to, EXM_GOLD, { life: 0.22, size: m.radius * 2 * (0.45 + left) });
    }
    return;
  }
  st.descent = null;
  landDescent(s, ctx, m, h, d.to, who);
}

function landDescent(s: BattleState, ctx: BattleCtx, m: DescentMech, h: UnitState, to: Vec2, who: MechanicOwner): void {
  h.pos = { ...to }; h.path = undefined; h.vel.x = 0; h.vel.y = 0; h.order = { type: 'idle' };
  h.post = { ...to }; h.chaseUid = null;
  h.recoil = 1;
  // 엑스마키나 교리 (exmachinaDoc.ts): 구원 강림은 적에게 약하고 아군을 살리며, 끝없는 집행은 아군을 고치지 않는다
  const doc = exmDocOf(s, who);
  const from = h.diveFrom ? { ...h.diveFrom } : { ...to };
  damageArea(s, ctx, h.side, to, m.radius, m.damage * (doc === 'save' ? SAVE_HIT : 1), 1, h.uid, 0, ULT_BOSS_MUL);
  if (doc === 'save') saveLanding(s, to, m.radius, h);
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const r = m.radius + u.radius;
    if ((u.pos.x - to.x) ** 2 + (u.pos.y - to.y) ** 2 > r * r) continue;
    if (u.side === h.side) {
      // 아군: 최대 체력의 heal 만큼 되찾는다
      if (doc === 'save' || doc === 'chain') continue;
      if (u.hp < u.stats.maxHp) {
        u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * m.heal);
        emit(s, 'ember', u.pos, EXM_GOLD, { count: 3, speed: 40, life: 0.6, size: 2.5 });
      }
      continue;
    }
    if (isFixed(u)) continue;
    if (!isBoss(u)) knockBack(s, ctx, u, to, DESCENT_KNOCK);
    if (doc === 'save') continue; // 구원 강림: 밀어내기만 하고 멈추지 않는다
    const sec = m.stun * (isBoss(u) ? 0.4 : 1);
    u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + sec);
    u.cooldown = Math.max(u.cooldown, sec);
  }
  // 쾅: 흰 섬광 → 충격파 고리 세 겹(빠른 흰 고리, 금빛 고리, 느리게 퍼지는 넓은 고리) → 파편·흙먼지
  emit(s, 'flash', to, EXM_WHITE, { life: 0.45, size: m.radius * 2.2 });
  emit(s, 'ring', to, EXM_WHITE, { life: 0.35, size: m.radius * 1.2 });
  emit(s, 'ring', to, EXM_GOLD, { life: 0.8, size: m.radius * 2.2 });
  emit(s, 'ring', to, '#cfe4ff', { life: 1.3, size: m.radius * 3.2 });
  emit(s, 'spark', to, EXM_GOLD, { count: 34, speed: 320, life: 0.8, size: 3.2 });
  emit(s, 'debris', to, '#e8dcc0', { count: 30, speed: 280, life: 1.1, size: 4 });
  emit(s, 'smoke', to, '#d9cdb4', { count: 12, speed: 120, life: 1.4, size: 16 });
  s.shake = Math.min(1, s.shake + 0.8);
  s.flash = Math.max(s.flash, 0.35);
  sound(s, 'boomBig', to);
  if (doc === 'escort') escortLanding(s, ctx, from, to, who);
}

/* ───────────── 제네시스 ───────────── */

export function startGenesis(s: BattleState, sp: Extract<UltSpecial, { kind: 'genesis' }>, who: MechanicOwner): boolean {
  const h = heroUnit(s, who);
  if (!h) return false;
  const until = s.time + sp.duration;
  h.invulnUntil = Math.max(h.invulnUntil ?? 0, until);
  h.skyFrom = s.time; h.skyUntil = until;
  h.slowFactor = 0; h.slowUntil = Math.max(h.slowUntil, until);
  h.cooldown = Math.max(h.cooldown, sp.duration);
  h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' };
  const r: GenesisRun = { kind: 'genesis', who, uid: h.uid, start: s.time, until, next: s.time + 0.6,
    interval: sp.interval, pillars: sp.pillars, radius: sp.radius, damage: sp.damage, heal: sp.heal };
  r.aim = pillarTargets(s, h.side, r.pillars, Math.round((r.next - r.start) / r.interval)).map((u) => u.uid);
  (s.ultRuns ??= []).push(r);
  emit(s, 'ring', h.pos, EXM_GOLD, { life: 1.2, size: 260 });
  emit(s, 'flash', h.pos, EXM_WHITE, { life: 0.5, size: 160 });
  // 소리·화면 번쩍임은 난수를 쓰지 않는다 (결과에 닿지 않는 연출만 덧붙인다)
  sound(s, 'thrust', h.pos);
  sound(s, 'skill', h.pos);
  s.flash = Math.max(s.flash, 0.25);
  return true;
}

/** 빛기둥이 노릴 적: 보스 > 중장갑 > 장갑 > 체력 큰 적, 같은 단계는 uid 순 (결정론) — 한 번에 pillars 개 */
function pillarTargets(s: BattleState, side: UnitState['side'], n: number, round: number): UnitState[] {
  const foes = s.units.filter((u) => u.side !== side && u.hp > 0 && !(unitById.get(u.defId)?.tags.includes('structure')));
  const tier = (u: UnitState) => { const t = unitById.get(u.defId)?.tags ?? []; return t.includes('boss') ? 3 : t.includes('heavy') ? 2 : t.includes('armored') ? 1 : 0; };
  foes.sort((a, b) => tier(b) - tier(a) || b.stats.maxHp - a.stats.maxHp || a.uid - b.uid);
  if (foes.length <= n) return foes;
  // 센 적 절반은 늘 맞고, 나머지는 차례로 돌아가며 맞는다 (전장 곳곳에 내린다)
  const head = Math.ceil(n / 2);
  const out = foes.slice(0, head);
  const rest = foes.slice(head);
  for (let i = 0; out.length < n && i < rest.length; i++) out.push(rest[(round * (n - head) + i) % rest.length]);
  return out;
}

/** 한 틱. 계속 돌면 true */
export function stepGenesis(s: BattleState, ctx: BattleCtx, r: GenesisRun): boolean {
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (!h) return false;
  if (s.time >= r.until) { endGenesis(s, h, r); return false; }
  if (s.time < r.next) return true;
  const round = Math.round((r.next - r.start) / r.interval);
  r.next = s.time + r.interval;
  // 후광이 퍼진다
  emit(s, 'ring', h.pos, EXM_GOLD, { life: 0.8, size: 200 + round * 30 });
  const pts: Vec2[] = [];
  for (const t of pillarTargets(s, h.side, r.pillars, round)) {
    pts.push({ x: t.pos.x, y: t.pos.y });
    damageArea(s, ctx, h.side, t.pos, r.radius, r.damage, 1, h.uid, 0, ULT_BOSS_MUL);
    s.projectiles.push({
      id: s.nextId++, ownerUid: h.uid, side: h.side, from: { ...t.pos }, pos: { ...t.pos }, target: { ...t.pos },
      targetUid: null, targetPointId: null, damage: 0, siegeMultiplier: 1, def: PILLAR,
      progress: 1, trail: [], impacted: false, fade: 0,
    });
    emit(s, 'flash', t.pos, EXM_WHITE, { life: 0.2, size: r.radius * 1.5 });
    emit(s, 'spark', t.pos, EXM_GOLD, { count: 6, speed: 150, life: 0.35, size: 2.5 });
  }
  sound(s, 'boomSmall', h.pos);
  if (pts.length) sound(s, 'shotRail', pts[0]);
  // 그림 전용: 방금 내린 자리, 그리고 다음 차례 과녁(바닥 룬 원 예고). 고르는 법은 같고 난수를 쓰지 않는다
  r.shot = { at: s.time, pts };
  r.aim = r.next < r.until ? pillarTargets(s, h.side, r.pillars, Math.round((r.next - r.start) / r.interval)).map((u) => u.uid) : [];
  return true;
}

/** 끝: 모든 아군 체력을 heal 만큼 채우고 부활의 빛을 되살린다 */
function endGenesis(s: BattleState, h: UnitState, r: GenesisRun): void {
  h.cooldown = 0;
  for (const u of s.units) {
    if (u.side !== h.side || u.hp <= 0) continue;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * r.heal);
    if (u.revived) u.revived = false;
    emit(s, 'ember', u.pos, EXM_GOLD, { count: 2, speed: 30, life: 0.7, size: 2.5 });
  }
  emit(s, 'ring', h.pos, EXM_WHITE, { life: 1.2, size: 420 });
  emit(s, 'flash', h.pos, EXM_GOLD, { life: 0.5, size: 220 });
  s.shake = Math.min(1, s.shake + 0.45);
  s.flash = Math.max(s.flash, 0.7);
  sound(s, 'boomBig', h.pos);
  sound(s, 'upgrade', h.pos);
}

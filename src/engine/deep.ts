/**
 * 5.5 심층족: 기원 특성 「잠복」 + 세 사령관의 고유 장치.
 * - 잠복: burrow 스탯이 있는 병력이 BURROW_AFTER 초 동안 움직이지도 쏘지도 않으면 땅속에 숨는다.
 *   숨은 병력은 적이 BURROW_REVEAL 안에 와야 노릴 수 있고, 숨은 채 하는 첫 공격은 피해 × (1 + burrow [+ 매복 보너스]).
 *   쏘거나 움직이면 드러난다 (쏜 뒤 BURROW_EXPOSE 초 동안은 숨지 못하고 보인다).
 * - 지하 갱도(오드라): 굴 입구를 파서 병력이 입구 사이를 땅속으로 건너가고, 새 병력이 입구에서 나온다.
 * - 매복 표식(크쉬르): 구역 안 내 병력을 곧바로 잠복시키고 첫 공격을 더 세게(+ 기절).
 * - 심연 촉수(우르샤): 땅에서 거대 촉수를 솟게 해 큰 적을 묶는다.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, dist2 } from './combat';
import { emit, sound } from './fx';
import { randRange } from './rng';
import { spawnUnit } from './spawn';
import { blockedAt, navOf } from './nav';
import { mechanicOf, mstate } from './mechanics';
import { tunnelPos, tunnelTime } from './tunnel';
import { onEmerge, onMouthDug, surpriseStrike, travelMul } from './odraDoc';
import { burrowAfter, onMark, pounceStrike } from './kshirDoc';
export { DIG_SEC, tunnelPos, tunnelTime } from './tunnel';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState, Vec2 } from './types';

export const BURROW_AFTER = 2;
export const BURROW_REVEAL = 120;
export const BURROW_EXPOSE = 1.2;
export const DEEP_COLOR = '#b89a64';
export const DEEP_DARK = '#3a2e22';
export const MOUTH_COLOR = '#d8c25a';
export const AMBUSH_COLOR = '#ff7a4a';
export const TENTACLE_COLOR = '#9fd8e8';
/** 굴을 건넌 뒤 다시 건널 수 있을 때까지 (왕복 막기) */
const TUNNEL_REUSE = 4;

type NetMech = Extract<CommanderMechanic, { type: 'burrowNet' }>;
/** (5.12) 지하 갱도: 진지 둘레 이 안에 적이 있으면 새 병력이 입구 대신 진지 앞으로 나온다 */
export const HOME_GUARD = 520;
type MarkMech = Extract<CommanderMechanic, { type: 'ambushMark' }>;
type TentMech = Extract<CommanderMechanic, { type: 'tentacle' }>;

const defOf = (u: UnitState) => unitById.get(u.defId);
const isStructure = (u: UnitState) => defOf(u)?.tags.includes('structure') ?? false;
const isAirU = (u: UnitState) => defOf(u)?.tags.includes('air') ?? false;
const isBoss = (u: UnitState) => defOf(u)?.tags.includes('boss') ?? false;

/* ───────────── 잠복 ───────────── */

export function burrowUnit(s: BattleState, u: UnitState): void {
  if (u.burrowed) return;
  u.burrowed = true;
  u.exposedUntil = 0;
  u.veiledUntil = Math.max(u.veiledUntil ?? 0, s.time + 0.3);
  u.revealAt = Math.min(u.revealAt ?? BURROW_REVEAL, BURROW_REVEAL);
  emit(s, 'smoke', u.pos, DEEP_DARK, { count: 3, speed: 30, life: 0.8, size: u.radius * 0.8, drag: 2 });
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 4, speed: 60, life: 0.4, size: 2 });
}

export function unburrowUnit(s: BattleState, u: UnitState): void {
  if (!u.burrowed) return;
  u.burrowed = false;
  u.ambush = undefined;
  u.veiledUntil = s.time;
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 6, speed: 90, life: 0.45, size: 2.4 });
}

/** 매 틱 (진형 판정 뒤): 잠복 들어가기·유지·풀기, 굴 이동 도착 */
export function updateBurrow(s: BattleState, ctx: BattleCtx): void {
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    if (u.blood) holdBlood(s, u);
    if (u.tunnelTo) {
      const tt = u.tunnelTo;
      if (s.time < tt.at) {
        // 땅 밑으로 지나가는 자리에 흙이 들썩인다 (화면의 흙더미와 같은 자리)
        if (tt.t0 !== undefined && s.time - (tt.dustAt ?? 0) >= 0.25) {
          tt.dustAt = s.time;
          const p = tunnelPos(u, s.time);
          if (p) emit(s, 'debris', p, DEEP_COLOR, { count: 2, speed: 50, life: 0.45, size: 2.2 });
        }
        continue;
      }
      emergeAt(s, ctx, u, u.tunnelTo);
      continue;
    }
    // 5.11 굴벌레 보스가 땅속에 잠겨 나아가는 중 (phase3Rules 가 맡는다)
    if (u.submergedUntil !== undefined) continue;
    if (u.burrowed) {
      if (u.stillFor === 0) { unburrowUnit(s, u); continue; }
      u.veiledUntil = Math.max(u.veiledUntil ?? 0, s.time + 0.3);
      u.exposedUntil = 0;
      continue;
    }
    if (!(u.stats.burrow ?? 0)) continue;
    const after = burrowAfter(s, u); // 크쉬르 교리: 숨 고르기·사냥터는 더 빨리 숨는다 (사냥터에서는 쏜 뒤 기다리지 않는다)
    if (u.stillFor >= after.still && s.time - (u.firedAt ?? -99) >= after.fire && s.time >= (u.exposedUntil ?? 0)) burrowUnit(s, u);
  }
}

/** 쏘는 순간 (combat.fire·cleave): 숨어 있었으면 첫 공격 배율·기절을 돌려주고 드러난다 */
export function ambushStrike(s: BattleState, u: UnitState): { mul: number; stun: number } | null {
  u.firedAt = s.time;
  if (!u.burrowed) return pounceStrike(s, u) ?? surpriseStrike(s, u); // 오드라 「굴 기습」 교리: 땅속에서 막 나왔으면 매복 일격
  const r = { mul: 1 + (u.stats.burrow ?? 0) + (u.ambush?.bonus ?? 0), stun: u.ambush?.stun ?? 0 };
  u.kshPounce = undefined;
  unburrowUnit(s, u);
  u.exposedUntil = s.time + BURROW_EXPOSE;
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 8, speed: 140, life: 0.5, size: 3 });
  emit(s, 'ring', u.pos, r.stun > 0 ? AMBUSH_COLOR : DEEP_COLOR, { life: 0.35, size: u.radius * 3 });
  return r;
}

/** 묶기: sec 초 움직이지도 쏘지도 못한다 (보스·시설은 0.4배) */
export function bindUnit(s: BattleState, u: UnitState, sec: number, color = TENTACLE_COLOR): void {
  const k = isBoss(u) || isStructure(u) ? 0.4 : 1;
  const t = sec * k;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + t);
  u.cooldown = Math.max(u.cooldown, t);
  u.vel.x = 0; u.vel.y = 0;
  emit(s, 'ring', u.pos, color, { life: Math.min(1, t), size: u.radius * 2.8 });
}

/** 땅속으로 사라져 at 에 to 로 나온다 (그동안 보이지 않고 움직이지 못한다) */
export function sendUnderground(s: BattleState, u: UnitState, to: Vec2, at: number): void {
  u.tunnelTo = { x: to.x, y: to.y, at, fx: u.pos.x, fy: u.pos.y, t0: s.time };
  u.burrowed = false;
  u.veiledUntil = at; u.revealAt = 0; u.exposedUntil = 0;
  u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, at);
  u.cooldown = Math.max(u.cooldown, at - s.time);
  u.vel.x = 0; u.vel.y = 0;
  u.path = undefined;
  emit(s, 'smoke', u.pos, DEEP_DARK, { count: 3, speed: 40, life: 0.9, size: u.radius, drag: 2 });
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 5, speed: 80, life: 0.45, size: 2.4 });
}

function emergeAt(s: BattleState, ctx: BattleCtx, u: UnitState, to: Vec2): void {
  u.tunnelTo = undefined;
  u.emergedAt = s.time;
  if (!blocked(ctx, to)) u.pos = { x: to.x, y: to.y };
  u.path = undefined;
  // 지키던 자리도 나온 곳으로 (안 그러면 옛 자리로 걸어 돌아간다)
  if (u.post) u.post = { x: u.pos.x, y: u.pos.y };
  u.veiledUntil = s.time;
  u.revealAt = undefined;
  u.gateAt = s.time;
  onEmerge(s, u); // 오드라 「굴 기습」 교리
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 8, speed: 120, life: 0.5, size: 2.8 });
  emit(s, 'ring', u.pos, MOUTH_COLOR, { life: 0.4, size: u.radius * 2.6 });
}

function blocked(ctx: BattleCtx, p: Vec2): boolean {
  const { width, height } = ctx.mission.map;
  if (p.x < 4 || p.y < 4 || p.x > width - 4 || p.y > height - 4) return true;
  const n = navOf(ctx.mission);
  return !!n && blockedAt(n, p);
}

/** 땅으로 다닐 수 있는 내 병력 (시설·공중·소환물·사령관 본인 제외) */
function diggable(u: UnitState, who: MechanicOwner): boolean {
  if (u.controller !== who || u.hp <= 0 || u.tunnelTo) return false;
  const d = defOf(u);
  if (!d || d.tags.includes('structure') || d.tags.includes('air') || d.tags.includes('hero') || d.lifetime !== undefined) return false;
  return u.stats.moveSpeed > 0 && u.siegeState === 'mobile';
}

/** 둘레(r) 안에서 서 있을 수 있는 자리 하나 */
function spotNear(s: BattleState, ctx: BattleCtx, c: Vec2, r: number, i: number): Vec2 {
  for (let k = 0; k < 6; k++) {
    const a = i * 2.399 + k * 1.1 + randRange(s, -0.2, 0.2);
    const d = r * Math.sqrt(((i % 7) + 1) / 8) * (1 - k * 0.12);
    const p = { x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d };
    if (!blocked(ctx, p)) return p;
  }
  return { x: c.x, y: c.y };
}

/* ───────────── 지하 갱도 (오드라) ───────────── */

/** who 의 살아 있는 굴 입구 (오래된 것부터, 궁극기 굴 포함) */
export function liveMouths(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  const st = mstate(s, who);
  const alive = (id: number) => s.units.find((u) => u.uid === id && u.hp > 0);
  st.mouths = (st.mouths ?? []).filter((id) => alive(id));
  st.ultMouths = (st.ultMouths ?? []).filter((id) => alive(id));
  return st.mouths.map((id) => alive(id)!).filter(Boolean);
}

/** 굴 입구를 판다. ult 면 수 상한에 들지 않고 life 초 뒤 무너진다 */
export function digMouth(s: BattleState, m: NetMech, pos: Vec2, who: MechanicOwner, life?: number): UnitState | null {
  const mouth = spawnUnit(s, m.mouthId, 'player', 'defense', pos);
  if (!mouth) return null;
  onMouthDug(s, mouth, who); // 오드라 교리: 굴 요새(입구 체력)·굴 둥지(깨는 때)
  const st = mstate(s, who);
  liveMouths(s, who);
  st.mouths = [...(st.mouths ?? []), mouth.uid];
  if (life !== undefined) {
    mouth.expireAt = s.time + life;
    st.ultMouths = [...(st.ultMouths ?? []), mouth.uid];
  } else {
    const ult = new Set(st.ultMouths ?? []);
    const own = st.mouths.filter((id) => !ult.has(id));
    while (own.length > m.maxMouths) {
      const id = own.shift()!;
      const old = s.units.find((u) => u.uid === id);
      if (old) { old.expireAt = s.time; emit(s, 'debris', old.pos, DEEP_COLOR, { count: 10, speed: 90, life: 0.8, size: 3 }); }
      st.mouths = st.mouths.filter((x) => x !== id);
    }
  }
  emit(s, 'debris', pos, DEEP_COLOR, { count: 16, speed: 150, life: 0.8, size: 3.2 });
  emit(s, 'smoke', pos, DEEP_DARK, { count: 8, speed: 60, life: 1.3, size: 18, drag: 1 });
  emit(s, 'ring', pos, MOUTH_COLOR, { life: 0.8, size: m.radius * 2 });
  sound(s, 'boomSmall', pos);
  return mouth;
}

/** 새로 뽑은 병력: 집결지에서 가장 가까운 입구로 나온다 (집결지가 없으면 가장 새 입구). 입구가 없으면 false */
export function emergeProduced(s: BattleState, unitId: string, who: MechanicOwner, home?: Vec2): boolean {
  const def = unitById.get(unitId);
  if (!def || def.tags.includes('air')) return false;
  const mouths = liveMouths(s, who);
  if (!mouths.length) return false;
  // (5.12) 둥지가 위험하면 새끼는 둥지를 지킨다: 진지 둘레(HOME_GUARD)에 적이 있으면 입구 대신 진지 앞으로 나온다
  if (home && s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, home) < HOME_GUARD * HOME_GUARD)) return false;
  const goal = who === 'player' ? s.rally : null;
  const mouth = goal ? mouths.reduce((a, b) => (dist2(b.pos, goal) < dist2(a.pos, goal) ? b : a)) : mouths[mouths.length - 1];
  const a = randRange(s, 0, Math.PI * 2);
  const u = spawnUnit(s, unitId, 'player', who, { x: mouth.pos.x + Math.cos(a) * (mouth.radius + 14), y: mouth.pos.y + Math.sin(a) * (mouth.radius + 14) });
  if (!u) return false;
  u.gateAt = s.time;
  u.emergedAt = s.time;
  onEmerge(s, u); // 오드라 「굴 기습」 교리
  emit(s, 'debris', u.pos, DEEP_COLOR, { count: 6, speed: 90, life: 0.45, size: 2.4 });
  emit(s, 'ring', u.pos, MOUTH_COLOR, { life: 0.4, size: u.radius * 2.6 });
  if (goal) u.order = { type: 'attackMove', pos: { x: goal.x + randRange(s, -30, 30), y: goal.y + randRange(s, -30, 30) } };
  return true;
}

/** 굴로 가는 편이 훨씬 빠르면 들어갈 입구 자리 (길찾기가 그쪽으로 돌아가게) */
export function tunnelDetour(s: BattleState, u: UnitState, goal: Vec2, who: MechanicOwner): Vec2 | null {
  if (!diggable(u, who) || s.time < (u.gateAt ?? -99) + TUNNEL_REUSE) return null;
  const mouths = liveMouths(s, who);
  if (mouths.length < 2) return null;
  const direct = Math.sqrt(dist2(u.pos, goal));
  if (direct < 400) return null;
  let best: Vec2 | null = null, bestVia = direct - 250;
  for (const a of mouths) {
    const toA = Math.sqrt(dist2(u.pos, a.pos));
    for (const b of mouths) {
      if (b === a) continue;
      const via = toA + Math.sqrt(dist2(b.pos, goal));
      if (via < bestVia) { bestVia = via; best = a.pos; }
    }
  }
  return best;
}

function orderGoal(s: BattleState, u: UnitState): Vec2 | null {
  const o = u.order;
  if (o.type === 'move' || o.type === 'attackMove') return o.pos;
  if (o.type === 'attack') return s.units.find((t) => t.uid === o.targetUid)?.pos ?? null;
  return null;
}

export function updateBurrowNet(s: BattleState, _ctx: BattleCtx, m: NetMech, who: MechanicOwner, dt: number): void {
  if (Math.floor(s.time * 4) === Math.floor((s.time - dt) * 4)) return;
  const mouths = liveMouths(s, who);
  if (mouths.length < 2) return;
  const r2 = m.radius * m.radius;
  for (const u of s.units) {
    if (!diggable(u, who) || s.time < (u.gateAt ?? -99) + TUNNEL_REUSE) continue;
    const goal = orderGoal(s, u);
    if (!goal) continue;
    const from = mouths.find((a) => dist2(u.pos, a.pos) <= r2);
    if (!from) continue;
    let to: UnitState | null = null, bd = dist2(u.pos, goal);
    for (const b of mouths) {
      if (b === from) continue;
      const d = (Math.sqrt(dist2(b.pos, goal)) + 200) ** 2;
      if (d < bd) { bd = d; to = b; }
    }
    if (!to) continue;
    const a = (u.uid * 2.399) % (Math.PI * 2);
    const exit = { x: to.pos.x + Math.cos(a) * (to.radius + 18), y: to.pos.y + Math.sin(a) * (to.radius + 18) };
    sendUnderground(s, u, exit, s.time + tunnelTime(u.pos, exit, 900, m.travel * travelMul(s, who)));
  }
}

/** 대이동: 내 병력 max 기까지(고른 곳에서 먼 것부터는 빼고 가까운 것부터)가 delay 초 뒤 고른 곳에서 가장 가까운 입구로 나온다 */
export function tunnelRecall(s: BattleState, ctx: BattleCtx, who: MechanicOwner, pos: Vec2, delay: number, max: number): number {
  const mouths = liveMouths(s, who);
  if (!mouths.length) return 0;
  const mouth = mouths.reduce((a, b) => (dist2(b.pos, pos) < dist2(a.pos, pos) ? b : a));
  const list = s.units.filter((u) => diggable(u, who) && dist2(u.pos, mouth.pos) > (mouth.radius + 80) ** 2)
    .sort((a, b) => dist2(a.pos, mouth.pos) - dist2(b.pos, mouth.pos)).slice(0, max);
  list.forEach((u, i) => sendUnderground(s, u, spotNear(s, ctx, mouth.pos, 90 + 6 * Math.sqrt(i), i), s.time + delay));
  emit(s, 'ring', mouth.pos, MOUTH_COLOR, { life: delay, size: 180 });
  return list.length;
}

/** 5.6 궁극기 지반 붕락 (5.5 대굴착): 땅이 무너진 자리에 큰 입구가 열리고 (꺼지는 땅의 피해·기절은 궁극기 효과가 맡는다),
 *  지도 위 내 병력 pull 기까지(가까운 것부터)가 땅속으로 그리로 모인다 (먼 병력일수록 늦게 닿는다) */
export function greatBurrow(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner, sp: { life: number; pull: number }): number {
  const m = mechanicOf(s, who);
  if (m?.type !== 'burrowNet') return 0;
  const hole = digMouth(s, m, pos, who, sp.life);
  if (!hole) return 0;
  hole.radius *= 1.5;
  const list = s.units.filter((u) => diggable(u, who) && dist2(u.pos, pos) > 220 * 220)
    .sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos)).slice(0, sp.pull);
  list.forEach((u, i) => {
    const to = spotNear(s, ctx, pos, 120 + 5 * Math.sqrt(i), i);
    sendUnderground(s, u, to, s.time + tunnelTime(u.pos, to) + (i % 4) * 0.12);
  });
  return 1 + list.length;
}

/* ───────────── 매복 표식 (크쉬르) ───────────── */

export function ambushTargets(s: BattleState, pos: Vec2, radius: number, who: MechanicOwner = 'player'): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && !u.tunnelTo && !isStructure(u) && !isAirU(u)
    && dist2(u.pos, pos) <= (radius + u.radius) ** 2);
}

/** 구역 안 내 병력이 곧바로 잠복 (멈춰 선다) */
export function markAmbush(s: BattleState, m: MarkMech, pos: Vec2, who: MechanicOwner): number {
  const list = ambushTargets(s, pos, m.radius, who);
  for (const u of list) holdAmbush(s, u, m.bonus, m.stun);
  onMark(s, pos, who); // 크쉬르 「사냥터」 교리
  emit(s, 'ring', pos, AMBUSH_COLOR, { life: 0.9, size: m.radius * 2 });
  emit(s, 'debris', pos, DEEP_COLOR, { count: 14, speed: 120, life: 0.6, size: 3 });
  return list.length;
}

function holdAmbush(s: BattleState, u: UnitState, bonus: number, stun: number): void {
  u.order = { type: 'idle' };
  u.path = undefined; u.chaseUid = null;
  u.post = { x: u.pos.x, y: u.pos.y };
  u.vel.x = 0; u.vel.y = 0;
  u.stillFor = Math.max(u.stillFor, BURROW_AFTER);
  u.exposedUntil = 0;
  burrowUnit(s, u);
  u.ambush = { bonus: Math.max(bonus, u.ambush?.bonus ?? 0), stun: Math.max(stun, u.ambush?.stun ?? 0) };
}

/* ───────────── 5.6 궁극기 혈흔 추적 (크쉬르) ───────────── */

export const BLOOD_COLOR = '#e0303c';
/** 표식을 보고 달려드는 사냥꾼: 크쉬르 병력 */
export const isHunter = (u: UnitState | undefined): boolean => !!u && u.defId.startsWith('ksh_');
export const bloodOn = (s: BattleState, u: UnitState | undefined): boolean => !!u?.blood && s.time < u.blood.until;

/** 고른 곳 둘레(radius) 적 모두에게 duration 초 동안 피 냄새 표식 */
export function bloodTrail(s: BattleState, pos: Vec2,
  sp: { radius: number; duration: number; slow: number; haste: number; damage: number }): number {
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || isStructure(e) || dist2(e.pos, pos) > (sp.radius + e.radius) ** 2) continue;
    e.blood = { until: s.time + sp.duration, slow: sp.slow, haste: sp.haste, damage: sp.damage };
    emit(s, 'ring', e.pos, BLOOD_COLOR, { life: 0.7, size: e.radius * 2.6 });
    n++;
  }
  emit(s, 'ring', pos, BLOOD_COLOR, { life: 1.1, size: sp.radius * 2 });
  emit(s, 'spark', pos, BLOOD_COLOR, { count: 24, speed: 200, life: 0.8, size: 3 });
  sound(s, 'boomSmall', pos);
  return n;
}

/** 매 틱: 표식 붙은 적은 느려지고 숨지 못한다 */
function holdBlood(s: BattleState, u: UnitState): void {
  if (!u.blood) return;
  if (s.time >= u.blood.until) { u.blood = undefined; return; }
  const f = 1 - u.blood.slow;
  if (!(s.time < u.slowUntil && u.slowFactor <= f)) { u.slowFactor = f; u.slowUntil = s.time + 0.2; }
  if ((u.veiledUntil ?? 0) > s.time) u.veiledUntil = s.time;
  if (u.burrowed) unburrowUnit(s, u);
}

/** 사냥꾼이 표식 붙은 대상을 쫓을 때 이동 속도 배율 */
export function huntHaste(s: BattleState, u: UnitState, target: UnitState | undefined): number {
  return isHunter(u) && target && bloodOn(s, target) ? 1 + target.blood!.haste : 1;
}

/** 사냥꾼이 표식 붙은 적에게 주는 피해 배율 */
export function huntDamage(s: BattleState, victim: UnitState, attacker: UnitState | undefined): number {
  return bloodOn(s, victim) && isHunter(attacker) ? 1 + victim.blood!.damage : 1;
}

/** 표식 붙은 적을 잡은 사냥꾼은 그 자리에서 곧바로 다시 땅속에 숨는다 (다음 공격도 매복 일격) */
export function bloodKill(s: BattleState, victim: UnitState): void {
  if (!bloodOn(s, victim) || victim.lastAttacker === null) return;
  const k = s.units.find((x) => x.uid === victim.lastAttacker);
  if (!k || k.hp <= 0 || !isHunter(k) || k.tunnelTo) return;
  k.exposedUntil = 0;
  k.firedAt = s.time - BURROW_AFTER;
  k.stillFor = Math.max(k.stillFor, BURROW_AFTER);
  burrowUnit(s, k);
  emit(s, 'spark', k.pos, BLOOD_COLOR, { count: 6, speed: 70, life: 0.4, size: 2.4 });
}

/* ───────────── 심연 촉수 (우르샤) ───────────── */

/** 촉수가 감을 큰 적: 둘레(r) 안에서 최대 체력이 가장 큰 것 (시설은 빼고, 이미 묶인 것은 뒤로) */
export function grabTarget(s: BattleState, pos: Vec2, r: number, skip?: Set<number>): UnitState | null {
  let best: UnitState | null = null, bestHp = -1;
  for (const e of s.units) {
    if (e.side === 'player' || e.hp <= 0 || skip?.has(e.uid) || isStructure(e)) continue;
    if (dist2(e.pos, pos) > (r + e.radius) ** 2) continue;
    const hp = e.stats.maxHp;
    if (hp > bestHp) { bestHp = hp; best = e; }
  }
  return best;
}

export function raiseTentacle(s: BattleState, m: Pick<TentMech, 'unitId' | 'grabRadius' | 'bind'>, pos: Vec2, who: MechanicOwner, life?: number, skip?: Set<number>): UnitState | null {
  const t = spawnUnit(s, m.unitId, 'player', who, pos);
  if (!t) return null;
  if (life !== undefined) t.expireAt = s.time + life;
  const foe = grabTarget(s, pos, m.grabRadius, skip);
  if (foe) {
    bindUnit(s, foe, m.bind);
    skip?.add(foe.uid);
    t.targetUid = foe.uid;
    const n = 5;
    for (let i = 1; i <= n; i++) emit(s, 'ember', { x: pos.x + (foe.pos.x - pos.x) * i / (n + 1), y: pos.y + (foe.pos.y - pos.y) * i / (n + 1) }, TENTACLE_COLOR, { life: 0.5, size: 3 });
  }
  emit(s, 'debris', pos, DEEP_COLOR, { count: 14, speed: 160, life: 0.7, size: 3.4 });
  emit(s, 'ring', pos, TENTACLE_COLOR, { life: 0.7, size: m.grabRadius * 2 });
  sound(s, 'boomSmall', pos);
  return t;
}

/** 5.5 궁극기 심연의 손아귀: 둘레에 촉수 count 개, 저마다 다른 큰 적을 감는다 */
export function raiseTentacles(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner, count: number, radius: number, life: number): number {
  const m = mechanicOf(s, who);
  if (m?.type !== 'tentacle') return 0;
  const skip = new Set<number>();
  let n = 0;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const p = { x: pos.x + Math.cos(a) * radius * 0.6, y: pos.y + Math.sin(a) * radius * 0.6 };
    if (blocked(ctx, p)) continue;
    if (raiseTentacle(s, { unitId: m.unitId, grabRadius: radius * 0.55, bind: m.bind }, p, who, life, skip)) n++;
  }
  emit(s, 'ring', pos, TENTACLE_COLOR, { life: 1, size: radius * 2 });
  s.shake = Math.min(1, s.shake + 0.4);
  return n;
}

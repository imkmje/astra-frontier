/**
 * 5.84 마르타 (개척 연합 · 격벽지기).
 * - 고유 장치 「격벽 내리기」(bulkhead): 충전이 차면 마르타 곁(maxDistance)의 땅을 누른다. 마르타가 그리로 뛰어가 문짝을 박고,
 *   가장 가까운 적 쪽을 보며 폭 width 의 철벽을 hold 초 동안 세운다.
 *   · 벽 앞쪽의 적이 벽 너머 내 편에게 주는 피해는 모두 막힌다(무기 공격이든 돌진이든). 막은 양은 쌓인다.
 *   · 땅에서 걷는 적은 앞에서 벽을 지나지 못한다(보스·시설·열차와 나는 적은 지나간다). 내 병력은 자유롭게 지나고 쏜다.
 *   · 시간이 다 되거나 버튼을 다시 누르면 벽째 앞으로 push 만큼 밀고 나간다. 닿은 적은 막은 양에 따라 dmgMin~dmgMax 피해를 받고 밀려나 stun 초 멈춘다.
 * - 기본 특성 「내 뒤로」: 마르타 뒤쪽 가까이의 내 편은 받는 피해가 준다.
 * - 교리: 굳게 닫힌 문(hold) · 빠른 여닫이(quick) · 떼어 낸 문짝(bare).
 * - 스킬: 업어 나르기(rescue) · 비상등(lure). 궁극기 「열하루째」(eleventh): 곁의 내 편은 체력이 1 아래로 내려가지 않는다.
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2, knockBack, taunt } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { heroSay, heroUnit } from './hero';
import { mechanicOf, mstate } from './mechanics';
import { blockedAt, navOf } from './nav';
import { dazeUnit } from './rift';
import { refreshUnitStats } from './stats';
import type { BattleState, BulkWall, CommanderMechanic, MechanicOwner, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type BulkMech = Extract<CommanderMechanic, { type: 'bulkhead' }>;
type EleventhRun = Extract<UltRun, { kind: 'eleventh' }>;
type Who = 'player' | 'allyAI';

export const MTA_HERO = 'mta_hero';
/** 강철빛 · 비상등 주황 */
export const BULK_STEEL = '#b9c4cc';
export const BULK_AMBER = '#ffa23a';

/** 내 뒤로: 뒤쪽 반경 · 받는 피해 감소 */
export const BEHIND_R = 200;
export const BEHIND_CUT = 0.12;
/** 이만큼 막으면 밀고 나가는 힘이 최대가 된다 */
export const FULL_BLOCK = 1200;
/** 벽 두께 절반 (적을 이 앞에 세운다) */
const THICK = 8;
/** 밀고 나가는 시간(초) */
export const PUSH_SEC = 0.6;

/* 교리 */
export const HOLD_MUL = 2;
/** 굳게 닫힌 문: 벽 뒤(200) 아군과 마르타가 1초마다 되찾는 체력 (최대 체력 비율) */
export const HOLD_MEND = 0.03, HOLD_MEND_R = 200;
export const QUICK_RECHARGE = 0.5, QUICK_WIDTH = 160, QUICK_HOLD = 5, QUICK_POWER = 0.9;
/** 떼어 낸 문짝: 던진 문짝이 날아가는 거리 · 폭 · 피해, 마르타 이동·공격 속도 (공격 간격 배율) · 공격력 */
export const BARE = { reach: 420, width: 110, damage: 170, sec: 0.7, recharge: 0.5, move: 0.25, cooldown: -0.12, attack: 0.05, lifesteal: 0.03 };

export type MtaDoc = 'hold' | 'quick' | 'bare' | null;
const DOCS: Record<string, MtaDoc> = { mta_docHold: 'hold', mta_docQuick: 'quick', mta_docBare: 'bare' };
export const mtaDocOf = (s: BattleState, who: MechanicOwner): MtaDoc => (who === 'player' && s.loadout.doctrineId ? DOCS[s.loadout.doctrineId] ?? null : null);

export function bulkMech(s: BattleState, who: MechanicOwner): BulkMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'bulkhead' ? m : null;
}
const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState) => tagsOf(u).includes('boss');
/** 벽이 막아 세우지 못하는 적 */
const passes = (u: UnitState) => { const t = tagsOf(u); return t.includes('boss') || t.includes('structure') || t.includes('train') || u.stats.moveSpeed <= 0 || t.includes('air'); };

/** 지금 서 있거나 밀고 나가는 이 쪽의 벽 */
export const wallOf = (s: BattleState, who: MechanicOwner = 'player'): BulkWall | undefined => s.walls?.find((w) => w.who === who && !w.free);
/** 충전 배율 (교리) */
export const bulkRecharge = (s: BattleState, who: MechanicOwner): number => { const d = mtaDocOf(s, who); return d === 'quick' ? QUICK_RECHARGE : d === 'bare' ? BARE.recharge : 1; };
/** 화면·미리 보기에 쓰는 벽 폭 */
export const bulkWidth = (s: BattleState, m: BulkMech, who: MechanicOwner): number => { const d = mtaDocOf(s, who); return d === 'quick' ? QUICK_WIDTH + (m.width - 260) : d === 'bare' ? BARE.width : m.width; };

/** 벽 기준 좌표: f = 앞(적 쪽)으로 떨어진 거리, l = 옆 */
function local(w: { pos: Vec2; dir: number }, p: Vec2): { f: number; l: number } {
  const dx = p.x - w.pos.x, dy = p.y - w.pos.y, c = Math.cos(w.dir), n = Math.sin(w.dir);
  return { f: dx * c + dy * n, l: -dx * n + dy * c };
}

/** 벽이 볼 쪽: 가장 가까운 적(700 안), 없으면 내 기지 반대쪽 */
export function wallFacing(s: BattleState, ctx: BattleCtx, pos: Vec2): number {
  let best: UnitState | null = null, bd = 700 * 700;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    const d = dist2(e.pos, pos);
    if (d < bd || (d === bd && best && e.uid < best.uid)) { bd = d; best = e; }
  }
  if (best && bd > 1) return Math.atan2(best.pos.y - pos.y, best.pos.x - pos.x);
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos;
  return base ? Math.atan2(pos.y - base.y, pos.x - base.x) : 0;
}

/** 마르타가 pos 로 뛰어가 설 자리. 바위·절벽은 넘지 못한다(그 앞에서 멈춤). 마르타가 없거나 멀면 null */
export function bulkLanding(s: BattleState, ctx: BattleCtx, m: BulkMech, pos: Vec2, who: MechanicOwner): Vec2 | null {
  const h = heroUnit(s, who);
  if (!h || dist2(h.pos, pos) > (m.maxDistance + h.radius) ** 2) return null;
  const nav = navOf(ctx.mission);
  let to = { ...h.pos };
  for (let k = 1; k <= 24; k++) {
    const p = { x: h.pos.x + (pos.x - h.pos.x) * (k / 24), y: h.pos.y + (pos.y - h.pos.y) * (k / 24) };
    if (nav && blockedAt(nav, p)) break;
    to = p;
  }
  return to;
}

export const bulkValid = (s: BattleState, ctx: BattleCtx, m: BulkMech, pos: Vec2, who: MechanicOwner): boolean =>
  mstate(s, who).charge >= 1 && !wallOf(s, who) && bulkLanding(s, ctx, m, pos, who) !== null;

/** 장치: 벽이 서 있으면 밀고 나가고, 아니면 누른 곳에 벽을 세운다 (떼어 낸 문짝 교리: 누른 쪽으로 던진다) */
/** 조준할 때 보일 선: 벽이 설 자리(가로선) 또는 문짝이 날아갈 길 */
export function bulkAim(s: BattleState, ctx: BattleCtx, m: BulkMech, pos: Vec2): { pos: Vec2; dir: number; length: number; width: number } {
  const h = heroUnit(s);
  if (h && mtaDocOf(s, 'player') === 'bare') return { pos: { ...h.pos }, dir: Math.atan2(pos.y - h.pos.y, pos.x - h.pos.x), length: BARE.reach, width: BARE.width };
  const at = bulkLanding(s, ctx, m, pos, 'player') ?? pos, w = bulkWidth(s, m, 'player'), d = wallFacing(s, ctx, at) + Math.PI / 2;
  return { pos: { x: at.x - Math.cos(d) * w / 2, y: at.y - Math.sin(d) * w / 2 }, dir: d, length: w, width: 26 };
}

export function useBulkhead(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'range' } {
  const m = bulkMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  if (wallOf(s, who)) return pushWall(s, who) ? { ok: true } : { ok: false, reason: 'charge' };
  const st = mstate(s, who), doc = mtaDocOf(s, who);
  if (st.charge < 1) return { ok: false, reason: 'charge' };
  const h = heroUnit(s, who);
  if (!h) return { ok: false, reason: 'range' };
  if (doc === 'bare') {
    const dir = Math.atan2(pos.y - h.pos.y, pos.x - h.pos.x);
    startWall(s, who, h, dir, BARE.width, 0, true);
  } else {
    const to = bulkLanding(s, ctx, m, pos, who);
    if (!to) return { ok: false, reason: 'range' };
    if (dist2(to, h.pos) > 20 * 20) { h.leapFrom = { ...h.pos }; h.leapAt = s.time; h.pos = to; h.path = undefined; h.vel.x = 0; h.vel.y = 0; }
    startWall(s, who, h, wallFacing(s, ctx, to), bulkWidth(s, m, who), doc === 'hold' ? m.hold * HOLD_MUL : doc === 'quick' ? QUICK_HOLD + (m.hold - 8) : m.hold, false);
  }
  st.charge = 0;
  if (who === 'player') st.uses = (st.uses ?? 0) + 1;
  return { ok: true };
}

function startWall(s: BattleState, who: Who | MechanicOwner, h: UnitState, dir: number, width: number, hold: number, thrown: boolean): void {
  h.facing = h.turretAngle = dir;
  h.order = { type: 'idle' }; h.post = { ...h.pos }; h.chaseUid = null;
  const w: BulkWall = {
    who: who === 'allyAI' ? 'allyAI' : 'player', uid: h.uid, pos: { x: h.pos.x + Math.cos(dir) * (h.radius + 6), y: h.pos.y + Math.sin(dir) * (h.radius + 6) },
    dir, half: width / 2, start: s.time, until: s.time + hold, blocked: 0,
  };
  if (thrown) { w.thrown = true; w.push = { at: s.time, moved: 0, hit: [] }; }
  (s.walls ??= []).push(w);
  for (const k of [-1, -0.5, 0, 0.5, 1]) emit(s, 'debris', { x: w.pos.x - Math.sin(dir) * w.half * k, y: w.pos.y + Math.cos(dir) * w.half * k }, '#7d8890', { count: 4, speed: 100, life: 0.5, size: 2.8 });
  emit(s, 'flash', w.pos, '#ffd9a0', { life: 0.14, size: 60 });
  sound(s, thrown ? 'shotHeavy' : 'boomSmall', w.pos);
}

/** 서 있는 벽을 앞으로 민다 (굳게 닫힌 문 교리: 밀지 않고 벽을 거둔다) */
export function pushWall(s: BattleState, who: MechanicOwner = 'player'): boolean {
  const w = wallOf(s, who);
  if (!w || w.push) return false;
  if (mtaDocOf(s, who) === 'hold') { w.until = s.time; return true; }
  w.push = { at: s.time, moved: 0, hit: [] };
  w.until = s.time;
  sound(s, 'shotHeavy', w.pos);
  return true;
}

/** 막은 양에 따른 밀고 나가는 피해 */
export function pushDamage(s: BattleState, m: BulkMech, w: BulkWall): number {
  if (w.thrown) return BARE.damage * (m.dmgMin / 120); // 숙련 「묵직한 어깨」는 던진 문짝에도 듣는다
  const k = Math.min(1, w.blocked / FULL_BLOCK);
  return (m.dmgMin + (m.dmgMax - m.dmgMin) * k) * (mtaDocOf(s, w.who) === 'quick' ? QUICK_POWER : 1);
}

/* ───────────── 막기 (combat.ts 가 부른다) ───────────── */

/** a(적) → b(내 편) 사이를 가르는 벽과 만나는 곳. 앞에서 뒤로 넘어갈 때만 */
export function wallBetween(s: BattleState, a: Vec2, b: Vec2): { wall: BulkWall; at: Vec2 } | null {
  if (!s.walls?.length) return null;
  for (const w of s.walls) {
    if (w.thrown || w.push || (w.free && (w.hp ?? 0) <= 0)) continue;
    const p = local(w, a), q = local(w, b);
    if (p.f <= 0 || q.f >= 0) continue;
    const t = p.f / (p.f - q.f);
    if (Math.abs(p.l + (q.l - p.l) * t) > w.half) continue;
    return { wall: w, at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } };
  }
  return null;
}

/** 벽이 막아 낸 피해를 적는다 */
export function wallTook(s: BattleState, w: BulkWall, dmg: number, at: Vec2): void {
  w.blocked += dmg;
  if (w.free) { w.hp = (w.hp ?? 0) - dmg; if (w.hp <= 0) w.until = Math.min(w.until, s.time); }
  const st = mstate(s, w.who);
  st.wallBlocked = (st.wallBlocked ?? 0) + dmg;
  w.hitAt = s.time;
  if (s.time - (w.sparkAt ?? -9) > 0.08) { w.sparkAt = s.time; emit(s, 'spark', at, '#ffd08a', { count: 4, speed: 90, life: 0.25, size: 2 }); }
}

/** damageUnit 맨 앞: 벽 너머의 내 편에게 주는 피해면 막고 true */
export function wallBlocks(s: BattleState, u: UnitState, raw: number, attackerUid: number | null): boolean {
  if (attackerUid === null || attackerUid < 0 || u.side !== 'player') return false;
  const a = s.units.find((x) => x.uid === attackerUid);
  if (!a || a.side !== 'enemy') return false;
  const hit = wallBetween(s, a.pos, u.pos);
  if (!hit) return false;
  wallTook(s, hit.wall, raw, hit.at);
  return true;
}

/** 내 뒤로: 살아 있는 마르타의 뒤쪽(그가 보는 쪽 반대) 가까이에 있는 내 편은 덜 맞는다. 교리를 끼우면 꺼진다 */
export function behindMul(s: BattleState, u: UnitState): number {
  for (const who of ['player', 'allyAI'] as const) {
    if ((who === 'player' ? s.loadout.mainCommanderId : s.ally?.commanderId) !== 'marta') continue;
    const h = heroUnit(s, who);
    if (!h || h.defId !== MTA_HERO || h.uid === u.uid || mtaDocOf(s, who)) continue;
    const dx = u.pos.x - h.pos.x, dy = u.pos.y - h.pos.y;
    if (dx * dx + dy * dy > BEHIND_R * BEHIND_R) continue;
    if (dx * Math.cos(h.facing) + dy * Math.sin(h.facing) <= 0) return 1 - BEHIND_CUT;
  }
  return 1;
}

/* ───────────── 매 틱 ───────────── */

/** 매 틱 (병력이 움직인 뒤): 적을 벽 앞에 세우고, 시간이 다 된 벽을 밀고, 떼어 낸 문짝 교리의 버프를 잇는다 */
export function updateWalls(s: BattleState, ctx: BattleCtx): void {
  if (!s.walls?.length) return;
  const keep: BulkWall[] = [];
  for (const w of s.walls) if (w.push ? stepPush(s, ctx, w) : stepStand(s, ctx, w)) keep.push(w);
  s.walls = keep.length ? keep : undefined;
}

/** 걷는 적을 벽 앞에 세운다 */
function holdLine(s: BattleState, ctx: BattleCtx, w: BulkWall): void {
  const nav = navOf(ctx.mission);
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || passes(e)) continue;
    const p = local(w, e.pos), gap = e.radius + THICK;
    if (p.f >= gap || p.f < -THICK || Math.abs(p.l) > w.half + e.radius * 0.5) continue;
    const to = { x: e.pos.x + Math.cos(w.dir) * (gap - p.f), y: e.pos.y + Math.sin(w.dir) * (gap - p.f) };
    if (nav && blockedAt(nav, to)) continue;
    e.pos = to;
  }
}

function stepStand(s: BattleState, ctx: BattleCtx, w: BulkWall): boolean {
  const h = s.units.find((u) => u.uid === w.uid && u.hp > 0);
  if (w.free) { holdLine(s, ctx, w); return s.time < w.until; } // 6.3 비상 격벽 (요람): 혼자 서 있다
  if (!h) return false; // 마르타가 쓰러지면 벽도 넘어간다
  // 벽을 붙들고 선다: 움직이지 못하지만 앞의 적은 친다
  const at = { x: w.pos.x - Math.cos(w.dir) * (h.radius + 6), y: w.pos.y - Math.sin(w.dir) * (h.radius + 6) };
  h.pos = at; h.vel.x = 0; h.vel.y = 0; h.path = undefined; h.order = { type: 'idle' }; h.facing = w.dir;
  if (mtaDocOf(s, w.who) === 'hold' && s.time >= (w.mendAt ?? w.start + 1)) {
    w.mendAt = s.time + 1;
    for (const u of s.units) {
      if (u.side !== 'player' || u.hp <= 0 || u.hp >= u.stats.maxHp || unitById.get(u.defId)?.tags.includes('structure')) continue;
      const dx = u.pos.x - w.pos.x, dy = u.pos.y - w.pos.y;
      if (dx * dx + dy * dy > HOLD_MEND_R ** 2 || dx * Math.cos(w.dir) + dy * Math.sin(w.dir) > 0) continue;
      u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * HOLD_MEND);
    }
  }
  holdLine(s, ctx, w);
  if (s.time < w.until) return true;
  if (mtaDocOf(s, w.who) === 'hold') { emit(s, 'debris', w.pos, '#7d8890', { count: 12, speed: 80, life: 0.7, size: 3 }); return false; }
  return pushWall(s, w.who) || true;
}

function stepPush(s: BattleState, ctx: BattleCtx, w: BulkWall): boolean {
  const m = bulkMech(s, w.who), r = w.push!;
  if (!m) return false;
  const total = w.thrown ? BARE.reach : m.push, sec = w.thrown ? BARE.sec : PUSH_SEC;
  const next = total * Math.min(1, (s.time - r.at) / sec), step = next - r.moved;
  const c = Math.cos(w.dir), n = Math.sin(w.dir);
  const h = s.units.find((u) => u.uid === w.uid && u.hp > 0);
  const to = { x: w.pos.x + c * step, y: w.pos.y + n * step };
  const nav = navOf(ctx.mission);
  if (nav && blockedAt(nav, to)) return false; // 바위에 닿으면 멈춘다
  w.pos = to; r.moved = next;
  if (h && !w.thrown) { h.pos = { x: to.x - c * (h.radius + 6), y: to.y - n * (h.radius + 6) }; h.post = { ...h.pos }; h.path = undefined; h.facing = w.dir; h.vel.x = 0; h.vel.y = 0; }
  const dmg = pushDamage(s, m, w);
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || r.hit.includes(e.uid)) continue;
    const p = local(w, e.pos);
    if (p.f > e.radius + THICK || p.f < -(e.radius + THICK + step) || Math.abs(p.l) > w.half + e.radius) continue;
    r.hit.push(e.uid);
    damageUnit(s, ctx, e, dmg, h?.uid ?? w.uid);
    emit(s, 'spark', e.pos, '#ffd08a', { count: 5, speed: 130, life: 0.35, size: 2.4 });
    if (e.hp <= 0 || passes(e)) continue;
    knockBack(s, ctx, e, { x: e.pos.x - c * 50, y: e.pos.y - n * 50 }, Math.max(40, total - r.moved + 30));
    dazeUnit(s, e, m.stun);
  }
  if (r.hit.length && !w.shook) { w.shook = true; sound(s, 'boomSmall', w.pos); }
  return next < total;
}

/** 떼어 낸 문짝 교리: 문짝이 없으니 빠르고 세다 (0.5초마다 다시 건다) */
export function updateBare(s: BattleState, who: MechanicOwner): void {
  if (mtaDocOf(s, who) !== 'bare') return;
  const h = heroUnit(s, who);
  if (!h || h.buffs.some((b) => b.key === 'mtaBare' && b.until > s.time + 0.5)) return;
  keyedBuff(s, h, 'mtaBare', 2, [
    { stat: 'moveSpeed', op: 'mul', value: BARE.move }, { stat: 'attackCooldown', op: 'mul', value: BARE.cooldown },
    { stat: 'attackDamage', op: 'mul', value: BARE.attack }, { stat: 'lifesteal', op: 'add', value: BARE.lifesteal },
  ]);
}

/* ───────────── 스킬 ───────────── */

/** 붙어 서!: at 곁의 내 병력이 sec 초 동안 보호막 */
export function brace(s: BattleState, at: Vec2, radius: number, sec: number, shield: number): number {
  let n = 0;
  for (const u of s.units) {
    const def = unitById.get(u.defId);
    if (!def || u.side !== 'player' || u.hp <= 0 || def.tags.includes('structure') || dist2(u.pos, at) > radius * radius) continue;
    u.buffs = u.buffs.filter((b) => b.key !== 'mtaBrace');
    u.buffs.push({ key: 'mtaBrace', until: s.time + sec, modifiers: [{ stat: 'maxShield', op: 'add', value: shield }] });
    refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + shield);
    emit(s, 'ring', u.pos, BULK_AMBER, { life: 0.5, size: u.radius * 3 });
    n++;
  }
  return n;
}


/** 업어 나르기: 시전 거리(radius) 안에서 가장 크게 다친 내 병력 count 기를 마르타 곁으로 데려와 최대 체력의 heal 만큼 고친다 */
export function rescueTargets(s: BattleState, h: UnitState, radius: number, count: number): UnitState[] {
  return s.units.filter((u) => u.side === 'player' && u.hp > 0 && u.uid !== h.uid && u.stats.moveSpeed > 0 && u.hp < u.stats.maxHp * 0.7 && dist2(u.pos, h.pos) <= radius * radius)
    .sort((a, b) => a.hp / a.stats.maxHp - b.hp / b.stats.maxHp || a.uid - b.uid).slice(0, count);
}

export function rescue(s: BattleState, ctx: BattleCtx, h: UnitState, e: { radius: number; count: number; heal: number }, scale: number): number {
  const list = rescueTargets(s, h, e.radius, e.count), nav = navOf(ctx.mission);
  list.forEach((u, i) => {
    const a = h.facing + Math.PI + (i - (list.length - 1) / 2) * 0.7, R = h.radius + u.radius + 14;
    const to = { x: h.pos.x + Math.cos(a) * R, y: h.pos.y + Math.sin(a) * R };
    if (!(nav && blockedAt(nav, to)) && dist2(u.pos, to) > 50 * 50) { u.leapFrom = { ...u.pos }; u.leapAt = s.time; u.pos = to; u.path = undefined; u.order = { type: 'idle' }; u.post = { ...to }; u.vel.x = 0; u.vel.y = 0; }
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale);
    emit(s, 'ring', u.pos, '#9fe8b0', { life: 0.6, size: u.radius * 4 });
  });
  return list.length;
}

/** 비상등: 반지름 안의 적이 sec 초 동안 마르타만 노린다 (보스는 절반) */
export function lure(s: BattleState, h: UnitState, radius: number, sec: number): number {
  let n = 0;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, h.pos) > (radius + e.radius) ** 2) continue;
    taunt(s, e, h, isBoss(e) ? sec / 2 : sec); n++;
  }
  emit(s, 'ring', h.pos, BULK_AMBER, { life: 1, size: radius * 2 });
  return n;
}

/* ───────────── 궁극기 「열하루째」 ───────────── */

export function startEleventh(s: BattleState, sp: Extract<UltSpecial, { kind: 'eleventh' }>, who: MechanicOwner, h: UnitState): EleventhRun {
  s.eleventhOn = true;
  heroSay(s, who === 'allyAI' ? 'allyAI' : 'player', '문 닫는다. 아무도 못 데려가.');
  return { kind: 'eleventh', who: who === 'allyAI' ? 'allyAI' : 'player', uid: h.uid, start: s.time, until: s.time + sp.duration, next: s.time, radius: sp.radius, damage: sp.damage, perAlly: sp.perAlly, maxAllies: sp.maxAllies, bossMul: sp.bossMul, saved: [] };
}

/** 쓰러질 피해면 체력 1로 버틴다 (damageUnit 이 부른다) */
export function eleventhCatch(s: BattleState, u: UnitState, dmg: number): boolean {
  if (u.side !== 'player' || u.hp - dmg >= 1) return false;
  for (const r of s.ultRuns ?? []) {
    if (r.kind !== 'eleventh' || s.time >= r.until) continue;
    const h = s.units.find((x) => x.uid === r.uid && x.hp > 0);
    if (!h || dist2(h.pos, u.pos) > (r.radius + u.radius) ** 2) continue;
    u.hp = Math.min(u.hp, 1); u.hitFlash = 0.08;
    if (!r.saved.includes(u.uid)) { r.saved.push(u.uid); emit(s, 'ring', u.pos, BULK_AMBER, { life: 0.5, size: u.radius * 4 }); }
    return true;
  }
  return false;
}

/** 궁극기 한 틱. 끝날 때 곁에 버티고 선 내 편 수만큼 센 충격파 */
export function stepEleventh(s: BattleState, ctx: BattleCtx, r: EleventhRun): boolean {
  const h = s.units.find((u) => u.uid === r.uid && u.hp > 0);
  if (!h) { s.eleventhOn = undefined; return false; }
  if (s.time >= r.next && s.time < r.until) { r.next = s.time + 1; emit(s, 'ring', h.pos, BULK_AMBER, { life: 0.9, size: r.radius * 2 }); }
  if (s.time < r.until) return true;
  s.eleventhOn = undefined;
  const allies = s.units.filter((u) => u.side === 'player' && u.hp > 0 && u.uid !== h.uid && dist2(u.pos, h.pos) <= r.radius * r.radius);
  const n = Math.min(r.maxAllies, allies.length), R = r.radius + n * 12, dmg = r.damage + r.perAlly * n;
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || dist2(e.pos, h.pos) > (R + e.radius) ** 2) continue;
    damageUnit(s, ctx, e, dmg * (isBoss(e) ? r.bossMul : 1), h.uid);
    if (e.hp > 0) knockBack(s, ctx, e, h.pos, 110);
  }
  emit(s, 'flash', h.pos, '#ffe2b0', { life: 0.3, size: R });
  emit(s, 'ring', h.pos, BULK_AMBER, { life: 0.9, size: R * 2 });
  sound(s, 'boomBig', h.pos);
  return false;
}

/* ───────────── AI ───────────── */

/** AI·자동: 벽이 서 있으면 앞에 적이 모이고 충분히 막았을 때 밀고, 아니면 적이 몰려오는 아군 무리 앞에 세운다 */
export function planBulkhead(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = bulkMech(s, who), h = heroUnit(s, who);
  if (!m || !h) return false;
  const w = wallOf(s, who);
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
  if (w) {
    if (w.push || mtaDocOf(s, who) === 'hold') return false;
    const front = foes.filter((e) => { const p = local(w, e.pos); return p.f > 0 && p.f < m.push && Math.abs(p.l) < w.half; }).length;
    return w.blocked >= FULL_BLOCK && front >= 2 ? pushWall(s, who) : false;
  }
  if (mstate(s, who).charge < 1) return false;
  const near = foes.filter((e) => dist2(e.pos, h.pos) < 380 * 380).sort((a, b) => dist2(a.pos, h.pos) - dist2(b.pos, h.pos) || a.uid - b.uid);
  if (near.length < 3 && !near.some(isBoss)) return false;
  const c = near.slice(0, 5).reduce((a, e) => ({ x: a.x + e.pos.x / Math.min(5, near.length), y: a.y + e.pos.y / Math.min(5, near.length) }), { x: 0, y: 0 });
  if (mtaDocOf(s, who) === 'bare') return useBulkhead(s, ctx, c, who).ok;
  const d = Math.hypot(c.x - h.pos.x, c.y - h.pos.y) || 1, go = Math.max(0, Math.min(120, d - 140));
  return useBulkhead(s, ctx, { x: h.pos.x + ((c.x - h.pos.x) / d) * go, y: h.pos.y + ((c.y - h.pos.y) / d) * go }, who).ok;
}

/**
 * 5.194 칼릭스 (파수대의 기록지기).
 * - 고유 장치 「적 익히기」(study): 누른 적의 종류를 기록한다. 내 병력은 익힌 종류에게 더 아프게 치고, 그 종류에게 덜 맞는다. 셋까지 기억하고, 넘치면 가장 오래된 것을 잊는다.
 *   읽어 내는 순간 둘레의 같은 종류가 멈칫한다. 이미 익힌 종류를 다시 읽어도 멈칫한다.
 * - 패시브 「덧쓰는 기록」: 익힌 종류를 쓰러뜨릴수록 그 종류에게 주는 피해가 조금씩 는다.
 * - 교리 (패시브 대신): 한 우물(one) · 두루 읽기(wide) · 이어 읽기(chain).
 * - 스킬: 탁본(rubbing) · 주석 달기(notate) · 옛 기록 펼치기(slabs). 궁극기 「천 년의 기록」(openBook).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { type BattleCtx, damageUnit, dist2 } from './combat';
import { keyedBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, StudyFx, StudyNotes, UltRun, UltSpecial, UnitState, Vec2 } from './types';

export type StudyMech = Extract<CommanderMechanic, { type: 'study' }>;
type BookRun = Extract<UltRun, { kind: 'openBook' }>;

/** 덧쓰는 기록: 몇 기마다 얼마나, 최대 */
export const INK = { every: 12, add: 0.03, max: 0.15 };
/** 교리 */
export const ONE = { slots: 1, give: 0.45, guard: 0.25 };
export const WIDELY = { slots: 5, give: 0.17, guard: 0.1 };
export const CHAIN = { radius: 130, damage: 60, slow: 0.3, sec: 2 };
/** 보스는 익혀도 절반만 · 궁극기의 마지막 피해 상한 */
export const BOSS_HALF = 0.5;
export const BOOK_CAP = { foe: 600, boss: 1500 };

export type CxDoc = 'one' | 'wide' | 'chain';
const DOC_OF: Record<string, CxDoc> = { cx_docOne: 'one', cx_docWide: 'wide', cx_docChain: 'chain' };
export const cxDocOf = (s: BattleState, who: MechanicOwner): CxDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'calix' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
export function pushStudy(s: BattleState, f: StudyFx): void {
  const list = (s.studyFx ??= []);
  list.push(f);
  if (list.length > 80) list.shift();
}
function slow(s: BattleState, e: UnitState, amount: number, sec: number): void {
  if (e.stats.moveSpeed <= 0 || (e.slowFactor === 0 && e.slowUntil > s.time)) return; // 기절한 적의 기절을 늘리지 않는다
  e.slowFactor = Math.min(e.slowUntil > s.time ? e.slowFactor : 1, 1 - amount * (isBoss(e) ? 0.5 : 1));
  e.slowUntil = Math.max(e.slowUntil, s.time + sec);
}
function stun(s: BattleState, e: UnitState, sec: number): void {
  if (sec <= 0) return;
  if (isBoss(e) || e.stats.moveSpeed <= 0) { slow(s, e, 0.4, sec); return; }
  e.slowFactor = 0; e.slowUntil = Math.max(e.slowUntil, s.time + sec);
  e.cooldown = Math.max(e.cooldown, sec); e.vel.x = 0; e.vel.y = 0;
}

/* ───────────── 적 익히기 ───────────── */

export function studyMech(s: BattleState, who: MechanicOwner): StudyMech | null { const m = mechanicOf(s, who); return m?.type === 'study' ? m : null; }
export const notesOf = (s: BattleState, who: MechanicOwner = 'player'): StudyNotes | undefined => s.study?.[who];
export const studied = (s: BattleState, defId: string, who: MechanicOwner = 'player'): boolean => !!s.study?.[who]?.kinds.includes(defId);
/** 지금 기억할 수 있는 종류 수 · 주는 피해 · 덜 맞는 몫 */
export function studyPower(s: BattleState, m: StudyMech, who: MechanicOwner): { slots: number; give: number; guard: number } {
  const d = cxDocOf(s, who), more = m.give - 0.25; // 숙련으로 늘어난 몫은 교리에도 붙는다
  if (d === 'one') return { slots: ONE.slots, give: ONE.give + more, guard: ONE.guard };
  if (d === 'wide') return { slots: WIDELY.slots, give: WIDELY.give + more, guard: WIDELY.guard };
  return { slots: m.slots, give: m.give, guard: m.guard };
}
/** 누른 곳에서 읽을 적: 가까운 것부터. 아직 익히지 않은 종류가 있으면 그쪽을 먼저 */
export function studyTarget(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): UnitState | null {
  const m = studyMech(s, who); if (!m) return null;
  let best: UnitState | null = null, bd = Infinity;
  for (const e of foesOf(s)) {
    const d = Math.sqrt(dist2(e.pos, pos)) - e.radius;
    if (d > m.pickRadius) continue;
    const v = d + (studied(s, e.defId, who) ? 40 : 0);
    if (v < bd) { bd = v; best = e; }
  }
  return best;
}
export function studyValid(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): boolean { return mstate(s, who).charge >= 1 && !!studyTarget(s, pos, who); }

function learn(s: BattleState, who: MechanicOwner, defId: string, slots: number): string | null {
  const n = ((s.study ??= {})[who] ??= { kinds: [], kills: {}, forgot: 0 });
  if (n.kinds.includes(defId)) return null;
  n.kinds.push(defId); n.kills[defId] ??= 0; n.at = s.time;
  if (n.kinds.length <= slots) return null;
  n.forgot++;
  return n.kinds.shift() ?? null;
}
export function callStudy(s: BattleState, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; uid: number } | { ok: false; reason: 'none' | 'charge' | 'noTarget' } {
  const m = studyMech(s, who); if (!m) return { ok: false, reason: 'none' };
  const st = mstate(s, who); if (st.charge < 1) return { ok: false, reason: 'charge' };
  const e = studyTarget(s, pos, who); if (!e) return { ok: false, reason: 'noTarget' };
  st.charge = 0; st.studies = (st.studies ?? 0) + 1;
  learn(s, who, e.defId, studyPower(s, m, who).slots);
  for (const f of foesOf(s)) {
    if (f.defId !== e.defId || dist2(f.pos, e.pos) > (m.gasp + f.radius) ** 2) continue;
    stun(s, f, m.stun); pushStudy(s, { kind: 'gasp', x: f.pos.x, y: f.pos.y, at: s.time, r: f.radius, uid: f.uid });
  }
  pushStudy(s, { kind: 'read', x: e.pos.x, y: e.pos.y, at: s.time, r: m.gasp, uid: e.uid });
  sound(s, 'upgrade', e.pos);
  return { ok: true, uid: e.uid };
}
/** 덧쓰는 기록: 이 종류를 쓰러뜨려 늘어난 몫 */
export const inkOf = (n: StudyNotes, defId: string): number => Math.min(INK.max, Math.floor((n.kills[defId] ?? 0) / INK.every) * INK.add);

/** 받는 피해 (combat.damageUnit): 익힌 종류에게 더 주고 덜 맞는다 · 주석 · 펼친 책 */
export function studyMul(s: BattleState, u: UnitState, by: number | null, raw: number): number {
  let k = 1;
  if (u.noted && u.noted.until > s.time) k *= 1 + u.noted.amt;
  if (u.side === 'enemy') {
    const run = s.ultRuns?.find((r): r is BookRun => r.kind === 'openBook');
    if (run && s.time < run.until && run.kinds.includes(u.defId)) { k *= 1 + run.vuln * (isBoss(u) ? BOSS_HALF : 1); u.bookBank = (u.bookBank ?? 0) + raw * k; }
  }
  if (by === null || by < 0 || !s.study) return k;
  const a = s.units.find((x) => x.uid === by); if (!a) return k;
  const who = u.side === 'enemy' ? a.controller : u.controller; if (who !== 'player' && who !== 'allyAI') return k;
  const n = s.study[who]; if (!n) return k;
  const kind = u.side === 'enemy' ? u.defId : a.defId; if (!n.kinds.includes(kind)) return k;
  const m = studyMech(s, who); if (!m) return k;
  const p = studyPower(s, m, who), half = isBoss(u.side === 'enemy' ? u : a) ? BOSS_HALF : 1;
  return u.side === 'enemy' ? k * (1 + (p.give + (cxDocOf(s, who) ? 0 : inkOf(n, kind))) * half) : k * (1 - p.guard * half);
}
/** 적이 쓰러질 때 (combat.onUnitKilled) */
export function studyOnKill(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  for (const who of ['player', 'allyAI'] as const) {
    const n = s.study?.[who]; if (!n || !n.kinds.includes(u.defId)) continue;
    n.kills[u.defId] = (n.kills[u.defId] ?? 0) + 1;
    if (cxDocOf(s, who) !== 'chain' || u.chained) continue;
    // 이어 읽기: 곁의 같은 종류에게 옮는다. 이 피해로 쓰러진 적은 다시 옮기지 않는다
    pushStudy(s, { kind: 'chain', x: u.pos.x, y: u.pos.y, at: s.time, r: CHAIN.radius });
    for (const f of foesOf(s)) if (f !== u && f.defId === u.defId && dist2(f.pos, u.pos) <= (CHAIN.radius + f.radius) ** 2) { slow(s, f, CHAIN.slow, CHAIN.sec); f.chained = true; damageUnit(s, ctx, f, CHAIN.damage, null, 10); f.chained = undefined; }
  }
}

/* ───────────── 스킬 ───────────── */

/** 탁본: 돌판이 내리찍힌다. 익힌 종류는 더 아프다 */
export function rubbing(s: BattleState, ctx: BattleCtx, at: Vec2, e: Extract<Effect, { kind: 'rubbing' }>, who: MechanicOwner, scale = 1): void {
  for (const f of foesOf(s)) {
    if (dist2(f.pos, at) > (e.radius + f.radius) ** 2) continue;
    damageUnit(s, ctx, f, (studied(s, f.defId, who) ? e.known : e.damage) * scale, null, 12); if (f.hp > 0) slow(s, f, e.slow, e.sec);
  }
  pushStudy(s, { kind: 'press', x: at.x, y: at.y, at: s.time, r: e.radius });
  addShake(s, 0.08); sound(s, 'slam', at);
}
/** 주석 달기: 적 하나와 곁의 같은 종류가 받는 피해를 늘린다 */
export function noteTarget(s: BattleState, at: Vec2, pick: number): UnitState | null {
  let best: UnitState | null = null, bv = -Infinity;
  for (const e of foesOf(s)) { const d = Math.sqrt(dist2(e.pos, at)) - e.radius; if (d > pick) continue; const v = e.stats.maxHp * (isBoss(e) ? 4 : 1) - d * 8; if (v > bv) { bv = v; best = e; } }
  return best;
}
export function notate(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'notate' }>, scale = 1): number {
  const t = noteTarget(s, at, e.pick); if (!t) return 0;
  const mark = (f: UnitState, amt: number, main = false) => { f.noted = { until: s.time + e.sec, amt: Math.max(f.noted && f.noted.until > s.time ? f.noted.amt : 0, amt * scale), main }; };
  mark(t, isBoss(t) ? e.boss : e.vuln, true); let n = 1;
  for (const f of foesOf(s)) if (f !== t && f.defId === t.defId && dist2(f.pos, t.pos) <= (e.spread + f.radius) ** 2) { mark(f, e.vuln / 2); n++; }
  pushStudy(s, { kind: 'note', x: t.pos.x, y: t.pos.y, at: s.time, r: e.spread, uid: t.uid });
  sound(s, 'zap', t.pos);
  return n;
}
/** 옛 기록 펼치기: 돌판이 둘레를 돌며 막아 주고, 손이 빨라진다 */
export function slabs(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'slabs' }>, scale = 1): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || unitById.get(u.defId)?.tags.includes('structure') || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    n++; const plus = u.stats.maxHp * e.shield * scale;
    keyedBuff(s, u, 'cxSlabs', e.sec, [{ stat: 'maxShield', op: 'add', value: plus }, { stat: 'attackCooldown', op: 'mul', value: -e.haste * Math.min(1.5, scale) }]);
    u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + plus); u.slabsUntil = s.time + e.sec;
  }
  pushStudy(s, { kind: 'open', x: at.x, y: at.y, at: s.time, r: e.radius });
  sound(s, 'upgrade', at);
  return n;
}

/* ───────────── 궁극기 천 년의 기록 ───────────── */

/** 빈 칸이 있으면 지금 전장에 가장 많은 종류부터 채운다 */
export function fillNotes(s: BattleState, who: MechanicOwner): void {
  const m = studyMech(s, who); if (!m) return;
  const slots = studyPower(s, m, who).slots, seen = new Map<string, number>();
  for (const e of foesOf(s)) if (!studied(s, e.defId, who)) seen.set(e.defId, (seen.get(e.defId) ?? 0) + (isBoss(e) ? 100 : 1));
  for (const [id] of [...seen].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) { if ((notesOf(s, who)?.kinds.length ?? 0) >= slots) break; learn(s, who, id, slots); }
}
export function startBook(s: BattleState, sp: Extract<UltSpecial, { kind: 'openBook' }>, pos: Vec2, who: MechanicOwner): void {
  fillNotes(s, who);
  for (const e of s.units) e.bookBank = undefined;
  (s.ultRuns ??= []).push({ kind: 'openBook', who, x: pos.x, y: pos.y, start: s.time, until: s.time + sp.duration, vuln: sp.vuln, slow: sp.slow, repay: sp.repay, repayBoss: sp.repayBoss, kinds: [...(notesOf(s, who)?.kinds ?? [])] });
  addShake(s, 0.1); sound(s, 'ult', pos);
}
export function stepBook(s: BattleState, ctx: BattleCtx, r: BookRun): boolean {
  if (s.time < r.until) { for (const e of foesOf(s)) if (r.kinds.includes(e.defId)) slow(s, e, r.slow, 0.3); return true; }
  let n = 0;
  for (const e of foesOf(s)) {
    const bank = e.bookBank ?? 0; e.bookBank = undefined;
    if (!bank || !r.kinds.includes(e.defId)) continue;
    n++; pushStudy(s, { kind: 'shut', x: e.pos.x, y: e.pos.y, at: s.time, r: e.radius, uid: e.uid });
    damageUnit(s, ctx, e, isBoss(e) ? Math.min(BOOK_CAP.boss, bank * r.repayBoss) : Math.min(BOOK_CAP.foe, bank * r.repay), null, 99);
  }
  if (n) { addShake(s, 0.2); sound(s, 'boomBig', { x: r.x, y: r.y }); }
  return false;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

export function updateStudy(s: BattleState): void { if (s.studyFx) { s.studyFx = s.studyFx.filter((f) => s.time - f.at < 3); if (!s.studyFx.length) s.studyFx = undefined; } }
/** 전장에 가장 많은 종류부터 익힌다. 칸이 다 찼으면 지금 가장 많은 종류가 아직 안 익힌 것이고 훨씬 많을 때, 아니면 떼로 몰린 익힌 종류를 멈칫하게 할 때 쓴다 */
export function planStudy(s: BattleState, who: MechanicOwner): boolean {
  const m = studyMech(s, who); if (!m || mstate(s, who).charge < 1) return false;
  const mine = s.units.filter((u) => u.side === 'player' && u.hp > 0), near = foesOf(s).filter((e) => mine.some((u) => dist2(u.pos, e.pos) <= 420 * 420)); if (!near.length) return false;
  const count = new Map<string, number>(); for (const e of near) count.set(e.defId, (count.get(e.defId) ?? 0) + (isBoss(e) ? 12 : e.stats.maxHp >= 900 ? 3 : 1));
  const kinds = notesOf(s, who)?.kinds ?? [], full = kinds.length >= studyPower(s, m, who).slots;
  const top = (known: boolean) => [...count].filter(([id]) => kinds.includes(id) === known).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  const fresh = top(false), old = top(true), pick = fresh && (!full || fresh[1] >= 6 && fresh[1] > 2 * Math.min(...kinds.map((k) => count.get(k) ?? 0))) ? fresh[0] : old && old[1] >= 6 ? old[0] : null;
  if (!pick) return false;
  const e = near.find((x) => x.defId === pick)!; return callStudy(s, e.pos, who).ok;
}

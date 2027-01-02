/**
 * 6.1 에딕트 (개척 연합의 버려진 포대).
 * - 고유 장치 「명령문」(writ): 「누구를」과 「어떻게」를 골라 한 문장을 만들면 내 병력 모두가 그대로 움직인다. 처음부터 「가까운 적을 쏜다」가 걸려 있다.
 *   누구를: 사거리 안에서 먼저 노릴 적. 어떻게: 쏜다(사거리) · 막는다(받는 피해) · 쫓는다(이동·공격 속도).
 *   같은 문장을 지킬수록 공격력이 쌓이고, 바꾸면 처음부터다. 바꾼 뒤 잠깐(EDIT)은 한 번 더 고칠 수 있어서 두 칸을 이어 바꿔도 된다.
 * - 패시브 「오래된 명령」: 다 쌓이면 덜 맞는다.
 * - 교리 (패시브 대신): 한 줄(line) · 고쳐 쓰기(rewrite) · 덧붙임(both).
 * - 스킬: 밑줄(underline) · 예외 조항(exempt) · 다시 읽기(reread). 궁극기 「마지막 줄을 지운다」(lastLine).
 * 무작위를 쓰지 않는다.
 */
import { unitById } from '../data/roster';
import { dist2, findNearestEnemy } from './combat';
import { addTakenBuff } from './fear';
import { addShake, sound } from './fx';
import { mechanicOf, mstate } from './mechanics';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, Effect, MechanicOwner, StatModifier, UltRun, UltSpecial, UnitState, Vec2, WritAct, WritAim, WritFx, WritState } from './types';

export type WritMech = Extract<CommanderMechanic, { type: 'writ' }>;
type LastRun = Extract<UltRun, { kind: 'lastLine' }>;

export const WRIT_AIMS: readonly WritAim[] = ['near', 'big', 'hurt'];
export const WRIT_ACTS: readonly WritAct[] = ['shoot', 'guard', 'chase'];
export const AIM_LABEL: Record<WritAim, string> = { near: '가까운 적', big: '큰 적', hurt: '다친 적' };
export const ACT_LABEL: Record<WritAct, string> = { shoot: '쏜다', guard: '막는다', chase: '쫓는다' };
/** 바꾼 뒤 이 동안은 같은 고침으로 본다 (두 칸을 이어서 바꿀 수 있게) */
export const EDIT = 3;
/** 오래된 명령: 다 쌓였을 때 덜 맞는 몫 */
export const OLD_GUARD = 0.08;
/** 교리 */
export const LINE = { recharge: 30, max: 0.25, step: 0.05 };
export const REWRITE = { recharge: 12, sec: 6, haste: 0.3 };
export const BOTH = { share: 0.6 };
const KEY = 'writ';
/** 밑줄 그은 적은 사거리보다 이만큼 먼 곳에서도 쫓아간다 */
const LINE_REACH = 160;

export type EdDoc = 'line' | 'rewrite' | 'both';
const DOC_OF: Record<string, EdDoc> = { ed_docLine: 'line', ed_docRewrite: 'rewrite', ed_docBoth: 'both' };
export const edDocOf = (s: BattleState, who: MechanicOwner): EdDoc | null =>
  who === 'player' && s.loadout.mainCommanderId === 'edict' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;

export function writMech(s: BattleState, who: MechanicOwner): WritMech | null { const m = mechanicOf(s, who); return m?.type === 'writ' ? m : null; }
export function writOf(s: BattleState, who: MechanicOwner = 'player'): WritState {
  return ((s.writ ??= {})[who] ??= { aim: 'near', acts: edDocOf(s, who) === 'both' ? ['shoot', 'guard'] : ['shoot'], since: s.time, lockUntil: 0, editUntil: 0, kept: 0 });
}
function push(s: BattleState, f: WritFx): void { const l = (s.writFx ??= []); l.push(f); if (l.length > 60) l.shift(); }
const isBoss = (u: UnitState): boolean => !!unitById.get(u.defId)?.tags.includes('boss');
const foesOf = (s: BattleState): UnitState[] => s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld);
const troops = (s: BattleState, who: MechanicOwner): UnitState[] => s.units.filter((u) => u.controller === who && u.hp > 0 && !unitById.get(u.defId)?.tags.includes('structure'));
const lastOf = (s: BattleState, who: MechanicOwner): LastRun | undefined => s.ultRuns?.find((r): r is LastRun => r.kind === 'lastLine' && r.who === who && s.time < r.until);

/* ───────────── 명령문 ───────────── */

export const writRecharge = (s: BattleState, m: WritMech, who: MechanicOwner): number => {
  const d = edDocOf(s, who), k = m.recharge / 6; // 숙련으로 줄어든 몫은 교리에도 붙는다
  return d === 'line' ? LINE.recharge * k : d === 'rewrite' ? REWRITE.recharge * k : m.recharge;
};
/** 지금 바꿀 수 있는가 */
export const writOpen = (s: BattleState, who: MechanicOwner = 'player'): boolean => { const w = writOf(s, who); return s.time >= w.lockUntil || s.time < w.editUntil; };
/** 다음에 바꿀 수 있을 때까지 (초) */
export const writWait = (s: BattleState, who: MechanicOwner = 'player'): number => writOpen(s, who) ? 0 : writOf(s, who).lockUntil - s.time;
/** 지켜서 쌓인 공격력: 지금 값 · 최대 */
export function writStack(s: BattleState, m: WritMech, who: MechanicOwner): { now: number; max: number } {
  const d = edDocOf(s, who); if (d === 'rewrite') return { now: 0, max: 0 };
  const step = d === 'line' ? LINE.step : m.step, max = d === 'line' ? LINE.max + (m.max - 0.15) : m.max, w = writOf(s, who);
  return { now: Math.max(w.kept > 0 ? max : 0, Math.min(max, Math.floor((s.time - w.since) / m.every + 1e-6) * step)), max };
}
export function setWrit(s: BattleState, pick: { aim?: WritAim; act?: WritAct }, who: MechanicOwner = 'player'): { ok: true } | { ok: false; reason: 'none' | 'charge' | 'same' } {
  const m = writMech(s, who); if (!m) return { ok: false, reason: 'none' };
  const w = writOf(s, who), two = edDocOf(s, who) === 'both';
  if (pick.aim !== undefined ? w.aim === pick.aim : w.acts.includes(pick.act!)) return { ok: false, reason: 'same' };
  if (!writOpen(s, who)) return { ok: false, reason: 'charge' };
  const fresh = s.time >= w.editUntil;
  if (pick.aim !== undefined) w.aim = pick.aim; else w.acts = two ? [...w.acts, pick.act!].slice(-2) : [pick.act!];
  w.since = s.time; w.kept = 0;
  if (fresh) {
    w.editUntil = s.time + EDIT; w.lockUntil = s.time + writRecharge(s, m, who);
    if (edDocOf(s, who) === 'rewrite') w.hurryUntil = s.time + REWRITE.sec;
    if (who === 'player') { const st = mstate(s, who); st.uses = (st.uses ?? 0) + 1; }
    sound(s, 'upgrade');
  }
  for (const u of troops(s, who)) u.retargetAt = 0;
  push(s, { kind: 'write', x: 0, y: 0, at: s.time, r: 0, who });
  return { ok: true };
}
/** 지금 걸려 있는 효과를 수정치로 */
export function writMods(s: BattleState, m: WritMech, who: MechanicOwner): StatModifier[] {
  const w = writOf(s, who), all = lastOf(s, who), d = edDocOf(s, who), acts = all ? WRIT_ACTS : w.acts;
  const k = (d === 'both' && !all ? BOTH.share : 1) * ((w.boostUntil ?? 0) > s.time ? w.boost ?? 1 : 1), st = writStack(s, m, who), atk = all ? Math.max(st.max, all.attack) : st.now, out: StatModifier[] = [];
  if (acts.includes('shoot')) out.push({ stat: 'attackRange', op: 'mul', value: m.shoot * k });
  if (acts.includes('guard')) out.push({ stat: 'damageTaken', op: 'mul', value: -m.guard * k });
  if (acts.includes('chase')) out.push({ stat: 'moveSpeed', op: 'mul', value: m.chase * k }, { stat: 'attackCooldown', op: 'mul', value: -m.haste * k });
  if (atk > 0) out.push({ stat: 'attackDamage', op: 'mul', value: atk });
  if (!d && (all || st.now >= st.max - 1e-9)) out.push({ stat: 'damageTaken', op: 'mul', value: -OLD_GUARD });
  if ((w.hurryUntil ?? 0) > s.time) out.push({ stat: 'attackCooldown', op: 'mul', value: 1 / (1 + REWRITE.haste) - 1 });
  return out;
}
/** 매 틱: 내 병력에게 명령문을 건다. 문장이나 세기가 바뀐 때만 능력치를 다시 센다 */
export function updateWrit(s: BattleState, m: WritMech, who: MechanicOwner): void {
  const w = writOf(s, who), fresh = writMods(s, m, who), sig = fresh.map((x) => `${x.stat}${x.value.toFixed(3)}`).join();
  if (w.sig !== sig || !w.mods) { w.sig = sig; w.mods = fresh; }
  const mods = w.mods;
  for (const u of troops(s, who)) {
    const have = u.buffs.find((b) => b.key === KEY);
    if (have && have.modifiers === mods) { have.until = s.time + 2; continue; }
    if (have) u.buffs.splice(u.buffs.indexOf(have), 1);
    u.buffs.push({ key: KEY, until: s.time + 2, modifiers: mods });
    const def = unitById.get(u.defId); if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
  const st = writStack(s, m, who), full = st.max > 0 && st.now >= st.max - 1e-9;
  if (full && !w.full) push(s, { kind: 'full', x: 0, y: 0, at: s.time, r: 0, who });
  w.full = full;
}

/* ───────────── 누구를 노리나 (simulation.acquire) ───────────── */

const hidden = (s: BattleState, u: UnitState, o: UnitState): boolean => {
  if (o.veiledUntil === undefined || o.veiledUntil <= s.time || (o.exposedUntil ?? 0) > s.time) return false;
  return o.revealAt === 0 || dist2(o.pos, u.pos) > (o.revealAt ?? 90) ** 2;
};
/** 명령문·밑줄이 고른 표적. 없으면 null (그러면 늘 하던 대로 가장 가까운 적) */
export function writTarget(s: BattleState, u: UnitState, range: number): UnitState | null {
  if (u.side !== 'player' || u.stats.attackDamage <= 0) return null;
  const line = s.underline;
  if (line && line.until > s.time) {
    const t = s.units.find((e) => e.uid === line.uid && e.hp > 0 && !e.riftHeld);
    if (t && dist2(t.pos, u.pos) <= (Math.max(range, u.stats.attackRange + LINE_REACH) + t.radius) ** 2 && !hidden(s, u, t)) return t;
  }
  if (u.controller !== 'player' && u.controller !== 'allyAI') return null;
  const w = s.writ?.[u.controller]; if (!w || w.aim === 'near') return null;
  // 사거리 안에서만 고른다: 멀리 있는 큰 적을 쫓아 대열을 벗어나지 않게
  let best: UnitState | null = null, bv = -Infinity; const reach = Math.min(range, u.stats.attackRange + 30);
  for (const e of s.units) {
    if (e.side !== 'enemy' || e.hp <= 0 || e.riftHeld || e.stats.attackDamage <= 0) continue;
    const d = dist2(e.pos, u.pos); if (d > (reach + e.radius) ** 2 || hidden(s, u, e)) continue;
    const v = (w.aim === 'big' ? e.stats.maxHp : -e.hp) - Math.sqrt(d) * 0.01; if (v > bv) { bv = v; best = e; }
  }
  return best;
}

/* ───────────── 스킬 ───────────── */

/** 밑줄: 누른 곳에서 가장 큰 적 하나를 모두가 노린다 */
export function underTarget(s: BattleState, at: Vec2, pick: number): UnitState | null {
  let best: UnitState | null = null, bv = -Infinity;
  for (const e of foesOf(s)) { const d = Math.sqrt(dist2(e.pos, at)) - e.radius; if (d > pick) continue; const v = e.stats.maxHp * (isBoss(e) ? 4 : 1) - d * 8; if (v > bv) { bv = v; best = e; } }
  return best;
}
export function underline(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'underline' }>, scale = 1): boolean {
  const t = underTarget(s, at, e.pick); if (!t) return false;
  s.underline = { uid: t.uid, until: s.time + e.sec, from: s.time };
  addTakenBuff(s, t, 'underline', e.sec, (isBoss(t) ? e.boss : e.vuln) * scale);
  for (const u of s.units) if (u.side === 'player' && u.hp > 0 && dist2(u.pos, t.pos) <= (u.stats.attackRange + LINE_REACH + t.radius) ** 2) { u.retargetAt = 0; }
  push(s, { kind: 'line', x: t.pos.x, y: t.pos.y, at: s.time, r: t.radius, uid: t.uid });
  sound(s, 'zap', t.pos);
  return true;
}
/** 예외 조항: 자리 안의 아군은 피해를 받지 않는다. 대신 그동안 쏘지 않는다 */
export function exempt(s: BattleState, at: Vec2, e: Extract<Effect, { kind: 'exempt' }>, scale = 1): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'player' || u.hp <= 0 || unitById.get(u.defId)?.tags.includes('structure') || dist2(u.pos, at) > (e.radius + u.radius) ** 2) continue;
    n++; const sec = e.sec * Math.min(1.5, scale);
    u.invulnUntil = Math.max(u.invulnUntil ?? 0, s.time + sec); u.cooldown = Math.max(u.cooldown, sec); u.exemptUntil = s.time + sec;
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * e.heal * scale);
  }
  push(s, { kind: 'seal', x: at.x, y: at.y, at: s.time, r: e.radius });
  sound(s, 'upgrade', at);
  return n;
}
/** 다시 읽기: 명령문의 「어떻게」가 잠깐 배로 걸린다 */
export function reread(s: BattleState, e: Extract<Effect, { kind: 'reread' }>, who: MechanicOwner, scale = 1): void {
  const w = writOf(s, who); w.boostUntil = s.time + e.sec; w.boost = 1 + (e.mul - 1) * scale;
  push(s, { kind: 'reread', x: 0, y: 0, at: s.time, r: 0, who }); sound(s, 'upgrade');
}

/* ───────────── 궁극기 마지막 줄을 지운다 ───────────── */

export function startLastLine(s: BattleState, sp: Extract<UltSpecial, { kind: 'lastLine' }>, pos: Vec2, who: MechanicOwner): void {
  (s.ultRuns ??= []).push({ kind: 'lastLine', who, x: pos.x, y: pos.y, start: s.time, until: s.time + sp.duration, attack: sp.attack });
  for (const u of troops(s, who)) { u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * sp.heal); u.cooldown = Math.min(u.cooldown, 0.1); }
  addShake(s, 0.15); sound(s, 'ult', pos);
}
export function stepLastLine(s: BattleState, r: LastRun): boolean {
  if (s.time < r.until) return true;
  const w = writOf(s, r.who); w.kept = 1; // 지운 자리에도 쌓인 값은 남는다
  return false;
}

/* ───────────── 틱 · 컴퓨터가 쓰는 법 ───────────── */

export function pruneWrit(s: BattleState): void {
  if (s.writFx) { s.writFx = s.writFx.filter((f) => s.time - f.at < 2.5); if (!s.writFx.length) s.writFx = undefined; }
  if (s.underline && (s.time >= s.underline.until || !s.units.some((e) => e.uid === s.underline!.uid && e.hp > 0))) s.underline = undefined;
}
/** 많이 밀리면 막고, 멀리서 맞으면 쫓고, 아니면 쏜다. 큰 적이 섞여 있으면 큰 적부터. 쌓인 값을 아까워해 자주 바꾸지 않는다 */
export function planWrit(s: BattleState, who: MechanicOwner): boolean {
  const m = writMech(s, who); if (!m || !writOpen(s, who)) return false;
  const mine = troops(s, who); if (mine.length < 3) return false;
  const w = writOf(s, who), d = edDocOf(s, who), held = s.time - w.since;
  if (d !== 'rewrite' && held < 25 && s.time >= w.editUntil) return false;
  const near = foesOf(s).filter((e) => mine.some((u) => dist2(u.pos, e.pos) <= 360 * 360)); if (!near.length) return false;
  const hp = mine.reduce((a, u) => a + u.hp / u.stats.maxHp, 0) / mine.length, out = mine.filter((u) => !findNearestEnemy(s, u, u.stats.attackRange + 40) && s.time - (u.hurtAt ?? -9) < 1.5).length;
  const act: WritAct = hp < 0.55 || near.length > mine.length * 1.6 ? 'guard' : out > mine.length * 0.4 ? 'chase' : 'shoot', aim: WritAim = near.some((e) => isBoss(e) || e.stats.maxHp >= 1500) ? 'big' : 'near';
  const urgent = held > 60 || act === 'guard' || aim === 'big' && near.some(isBoss);
  if (d === 'rewrite' && s.time >= w.editUntil) { const next = w.acts.includes(act) ? (act === 'shoot' ? 'chase' : 'shoot') : act; return setWrit(s, { act: next }, who).ok; }
  if (!urgent && s.time >= w.editUntil) return false;
  return (!w.acts.includes(act) && setWrit(s, { act }, who).ok) || (w.aim !== aim && setWrit(s, { aim }, who).ok);
}

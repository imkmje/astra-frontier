/**
 * 5.31 카논 (천인 · 율법 서기관).
 * - 고유 장치 「판결 기입」: recharge 초마다 판결 하나가 모이고, maxCharges 개까지 모아 둔다.
 *   누른 곳 곁(pickRadius)의 가장 가까운 적 하나(아군 곁 maxDistance 안, 시설 제외, 이미 기입된 적 제외)에 duration 초 판결을 기입한다.
 *   기입된 적은 받는 피해 +vuln. 시간이 다 되면 판결이 내려져 최대 체력의 pct(보스 bossPct)를 잃는다 (보호막·장갑 무시).
 *   그때 쌓인 증거 한 겹마다 +evidencePer (최대 evidenceMax 겹, 보스는 evidenceBossMul 배). 내려진 판결은 그 증거를 다 쓴다.
 *   판결이 내려지기 전에 기입된 적이 쓰러지면, 남은 시간째 곁(transferRadius)의 가장 가까운 다른(기입되지 않은) 적에게 옮겨 간다.
 * - 증거: 봉인 서기(evidence 탄)·증거 제출 스킬이 쌓는다. 겹마다 EVIDENCE_DECAY 초, 새로 쌓이면 다시 센다. 최대 EVIDENCE_MAX 겹.
 * - 기본 특성 「기록 보존」(verdictRecord): 판결이 내려진 뒤 RECORD_WINDOW 초 안에 그 적이 쓰러지면 판결 충전을 그만큼 돌려받는다.
 * - 궁극기 「판결문 낭독」: 반지름 안 적 모두에게 판결을 기입하고, 내려진 뒤 체력이 적게 남은 적(보스·정예 제외)은 곧바로 쓰러진다.
 * - 인장 수호자: 기입된 적이 곁에 있으면 덜 맞는다. 낭독 사제: 기입된 적이 곁에 있으면 둘레 내 편 공격력 +.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageUnit, dist2, killUnit } from './combat';
import { keyedBuff } from './fear';
import { emit, sound } from './fx';
import { mechanicOf, mstate, nearFriendly } from './mechanics';
import { resolveGlobal } from './stats';
import { plainMech, ratio } from './docMastery';
import { ACC_PART, AUTO_BOSS, AUTO_GAP, AUTO_MAX, AUTO_PCT, AUTO_SEC, AUTO_STACKS, HOLD_LESS, accomplices, cnDocOf, cnTally, holdMarked } from './canonDoc';
import type { BattleState, CommanderMechanic, MechanicOwner, MechanicState, UltSpecial, UnitState, VerdictMark, Vec2 } from './types';

export type VerdictMech = Extract<CommanderMechanic, { type: 'verdict' }>;

/** 판결의 금빛 · 상아빛 */
export const VERDICT_GOLD = '#f2d27a';
export const VERDICT_LIGHT = '#fff4d2';
/** 증거 상한 · 사라지기까지(초) */
export const EVIDENCE_MAX = 5;
export const EVIDENCE_DECAY = 8;
/** 기록 보존: 판결이 내려진 뒤 이 초 안에 쓰러지면 */
export const RECORD_WINDOW = 5;
/** 궁극기 판결이 옮겨 가는 거리 */
export const ULT_REACH = 300;
const GUARD_KEY = 'cnGuard';
const AURA_KEY = 'cnAura';
const AURA_EVERY = 0.25;
const HIT_LIFE = 2;

const tagsOf = (u: UnitState) => unitById.get(u.defId)?.tags ?? [];
const isBoss = (u: UnitState): boolean => tagsOf(u).includes('boss');
const isStructure = (u: UnitState): boolean => tagsOf(u).includes('structure');

export function verdictMech(s: BattleState, who: MechanicOwner): VerdictMech | null {
  const m = mechanicOf(s, who);
  return m?.type === 'verdict' ? m : null;
}

/* ───────────── 증거 ───────────── */

/** 지금 쌓인 증거 겹 (사라졌으면 0) */
export function evidenceStacks(s: BattleState, u: UnitState): number {
  const e = u.evidence;
  if (!e || e.n <= 0) return 0;
  if (s.time - e.at >= EVIDENCE_DECAY) { u.evidence = undefined; return 0; }
  return e.n;
}

/** 증거 n 겹을 더 쌓는다 (최대 5). 사라질 때까지의 시간도 다시 센다 */
export function addEvidence(s: BattleState, u: UnitState, n: number): void {
  if (u.hp <= 0 || n <= 0 || u.side !== 'enemy') return;
  const before = evidenceStacks(s, u);
  const after = Math.min(EVIDENCE_MAX, before + n);
  u.evidence = { n: after, at: s.time };
  if (before < EVIDENCE_MAX && after >= EVIDENCE_MAX) emit(s, 'spark', u.pos, VERDICT_GOLD, { count: 4, speed: 50, life: 0.4, size: 2.2 });
}

/** 반지름 안 적에게 증거를 쌓는다 (증거 제출). 돌려주는 값 = 쌓인 적 수 */
export function evidenceArea(s: BattleState, pos: Vec2, radius: number, stacks: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || dist2(u.pos, pos) > (radius + u.radius) ** 2) continue;
    addEvidence(s, u, stacks);
    emit(s, 'spark', u.pos, VERDICT_LIGHT, { count: 3, speed: 40, life: 0.5, size: 2 });
    n++;
  }
  emit(s, 'ring', pos, VERDICT_GOLD, { life: 0.6, size: radius * 2 });
  return n;
}

/* ───────────── 판결 ───────────── */

/** 이 적에게 기입된 판결 */
export const markOf = (s: BattleState, u: UnitState): VerdictMark | undefined => s.verdicts?.find((m) => m.uid === u.uid);

/** 받는 피해 배율 (combat.damageUnit) */
export function verdictMul(s: BattleState, u: UnitState): number {
  const m = markOf(s, u);
  return m && s.time < m.until ? 1 + m.vuln : 1;
}

/** 판결을 기입할 수 있는 적인가 (살아 있고, 시설이 아니고, 틈 속에 있지 않고, 아직 기입되지 않은) */
const markable = (s: BattleState, u: UnitState): boolean =>
  u.side === 'enemy' && u.hp > 0 && !u.riftHeld && !isStructure(u) && !markOf(s, u);

/** 지금 판결을 기입할 수 있는 적 (아군 곁 maxDistance 안) */
export function verdictCandidates(s: BattleState, ctx: BattleCtx, m: VerdictMech, who: MechanicOwner): UnitState[] {
  return s.units.filter((u) => markable(s, u) && nearFriendly(s, ctx, u.pos, m.maxDistance, who));
}

/** 누른 곳 곁(pickRadius)의 가장 가까운 기입할 수 있는 적 */
export function verdictTarget(s: BattleState, ctx: BattleCtx, m: VerdictMech, pos: Vec2, who: MechanicOwner): UnitState | null {
  let best: UnitState | null = null, bd = Infinity;
  for (const u of s.units) {
    if (!markable(s, u)) continue;
    const d = dist2(u.pos, pos);
    if (d > (m.pickRadius + u.radius) ** 2 || d >= bd) continue;
    if (!nearFriendly(s, ctx, u.pos, m.maxDistance, who)) continue;
    best = u; bd = d;
  }
  return best;
}

/** 모아 둔 판결 수 */
export const verdictCharges = (s: BattleState, who: MechanicOwner = 'player'): number => mstate(s, who).verdictCharges ?? 0;

/** 충전이 다 차면 판결 하나로 바꾼다 (넘친 충전은 다음 판결로). 가득 모였으면 충전 막대는 1 로 둔다 */
function settle(st: MechanicState, max: number): void {
  let n = st.verdictCharges ?? 0;
  while (st.charge >= 1 - 1e-9 && n < max) { n++; st.charge = Math.max(0, st.charge - 1); }
  if (n >= max) { n = max; st.charge = 1; }
  st.verdictCharges = n;
}

/** 판결 충전을 amount 만큼 더한다 (기록 보존) */
export function addVerdictCharge(s: BattleState, who: MechanicOwner, amount: number): void {
  const m = verdictMech(s, who);
  if (!m || amount <= 0) return;
  const st = mstate(s, who);
  if ((st.verdictCharges ?? 0) >= m.maxCharges) return;
  st.charge += amount;
  settle(st, m.maxCharges);
}

/** 매 틱 (mechanics.updateMechanicsTick, 충전을 올린 뒤) */
export function updateVerdictMech(s: BattleState, m: VerdictMech, who: MechanicOwner): void {
  if (cnDocOf(s, who) === 'auto') { autoVerdicts(s, m, who); return; }
  settle(mstate(s, who), m.maxCharges);
}

/** 카논 「즉결 심판」 교리: 충전은 모이지 않고, 증거가 가득 쌓인 적에게 저절로 판결을 쓴다 (0.25초마다, 무거운 적부터) */
function autoVerdicts(s: BattleState, m: VerdictMech, who: MechanicOwner): void {
  const st = mstate(s, who);
  st.verdictCharges = 0; st.charge = 0;
  if (s.time < (st.autoVerdictAt ?? 0)) return;
  st.autoVerdictAt = s.time + 0.25;
  if (s.time < (st.autoVerdictNext ?? 0)) return;
  let live = (s.verdicts ?? []).filter((x) => x.auto && x.who === who).length;
  if (live >= AUTO_MAX) return;
  // 숙련 「무거운 판결」은 깎는 체력을, 「빠른 기입」은 판결 사이 간격을 바꾼다
  const p = plainMech('canon', 'verdict'), heavy = ratio(m.pct, p?.pct), quick = ratio(m.recharge, p?.recharge);
  const ready = s.units.filter((u) => markable(s, u) && evidenceStacks(s, u) >= AUTO_STACKS - 1e-9)
    .sort((a, b) => b.stats.maxHp - a.stats.maxHp || a.uid - b.uid);
  for (const u of ready) {
    if (live >= AUTO_MAX) break;
    inscribe(s, u, {
      who, start: s.time, until: s.time + AUTO_SEC, vuln: m.vuln, pct: AUTO_PCT * heavy, bossPct: AUTO_BOSS * heavy, auto: true, // 증거는 기입하는 데 쓰였으니 몫이 없다
      reach: m.transferRadius,
    });
    u.evidence = undefined; // 증거를 다 써서 쓴 판결
    live++;
    st.autoVerdictNext = s.time + AUTO_GAP * quick; // 다음 즉결은 잠시 뒤 (한 번에 하나씩)
    cnTally(s, 'auto');
    break;
  }
}

/** 판결 하나를 기입한다 */
function inscribe(s: BattleState, u: UnitState, mk: Omit<VerdictMark, 'id' | 'uid'>): VerdictMark {
  const list = (s.verdicts ??= []);
  const had = list.findIndex((x) => x.uid === u.uid);
  if (had >= 0) list.splice(had, 1);
  const out: VerdictMark = { ...mk, id: s.nextId++, uid: u.uid };
  list.push(out);
  emit(s, 'ring', u.pos, VERDICT_GOLD, { life: 0.6, size: u.radius * 3.4 });
  emit(s, 'spark', u.pos, VERDICT_LIGHT, { count: 6, speed: 60, life: 0.5, size: 2.2, dir: -Math.PI / 2, spread: 1.2 });
  return out;
}

/** 판결 기입: 누른 곳 곁의 적 하나에 판결을 쓴다 (모아 둔 판결 하나를 쓴다) */
export function markVerdict(s: BattleState, ctx: BattleCtx, pos: Vec2, who: MechanicOwner = 'player'): { ok: true; uid: number } | { ok: false; reason: 'none' | 'charge' | 'range' | 'noTarget' } {
  const m = verdictMech(s, who);
  if (!m) return { ok: false, reason: 'none' };
  const doc = cnDocOf(s, who); // 카논 교리 (canonDoc.ts)
  if (doc === 'auto') return { ok: false, reason: 'charge' };
  const st = mstate(s, who);
  const have = st.verdictCharges ?? 0;
  if (have < 1) return { ok: false, reason: 'charge' };
  const t = verdictTarget(s, ctx, m, pos, who);
  if (!t) return { ok: false, reason: s.units.some((u) => markable(s, u) && dist2(u.pos, pos) <= (m.pickRadius + u.radius) ** 2) ? 'range' : 'noTarget' };
  if (have >= m.maxCharges) st.charge = 0; // 가득 모였던 동안 멈춰 있던 충전을 다시 시작한다
  st.verdictCharges = have - 1;
  const mods = s.modifiers[who] ?? [];
  const bonus = resolveGlobal('verdictPct', 0, mods) - (doc === 'hold' ? HOLD_LESS : 0);
  inscribe(s, t, {
    ...(doc === 'hold' ? { hold: true } : doc === 'accomplice' ? { accomplice: true } : {}),
    who, start: s.time, until: s.time + m.duration, vuln: m.vuln, pct: m.pct + bonus, bossPct: m.bossPct + bonus / 2,
    evidence: { per: m.evidencePer + resolveGlobal('verdictEvidence', 0, mods), max: m.evidenceMax, bossMul: m.evidenceBossMul },
    reach: m.transferRadius,
  });
  sound(s, 'skill', t.pos);
  return { ok: true, uid: t.uid };
}

/** 판결이 내려진다: 최대 체력 비율만큼 잃는다 (보호막·장갑 무시). 궁극기 판결은 체력이 적게 남은 적을 곧바로 쓰러뜨린다 */
function land(s: BattleState, ctx: BattleCtx, mk: VerdictMark, u: UnitState): void {
  const boss = isBoss(u);
  let pct = boss ? mk.bossPct : mk.pct;
  if (mk.evidence) {
    const n = Math.min(mk.evidence.max, Math.floor(evidenceStacks(s, u) + 1e-9));
    if (n > 0) { pct += n * mk.evidence.per * (boss ? mk.evidence.bossMul : 1); u.evidence = undefined; }
  }
  const at = { x: u.pos.x, y: u.pos.y };
  if (!mk.ult) {
    u.verdictAt = s.time; u.verdictWho = mk.who;
    const st = mstate(s, mk.who);
    st.verdictsLanded = (st.verdictsLanded ?? 0) + 1;
  }
  const maxHp = Number.isFinite(u.stats.maxHp) ? u.stats.maxHp : 0;
  // 카논 「공범 처벌」 교리: 곁의 다른 적도 같은 판결의 일부를 받는다 (증거 몫 빼고)
  if (mk.accomplice) {
    const near = accomplices(s, u);
    for (const e of near) {
      const mh = Number.isFinite(e.stats.maxHp) ? e.stats.maxHp : 0;
      const esh = e.shield;
      e.shield = 0;
      damageUnit(s, ctx, e, mh * (isBoss(e) ? mk.bossPct : mk.pct) * ACC_PART, null, 999);
      if (e.hp > 0) e.shield = esh;
      emit(s, 'spark', at, VERDICT_GOLD, { count: 3, speed: 260, life: 0.3, size: 2, dir: Math.atan2(e.pos.y - at.y, e.pos.x - at.x), spread: 0.08 });
      emit(s, 'ring', e.pos, VERDICT_GOLD, { life: 0.4, size: e.radius * 3 });
    }
    cnTally(s, 'accomplice', near.length);
  }
  const sh = u.shield;
  u.shield = 0;
  damageUnit(s, ctx, u, maxHp * pct, null, 999);
  if (u.hp > 0) u.shield = sh;
  if (mk.execute && u.hp > 0 && !boss && !u.elite && u.hp < u.stats.maxHp * mk.execute) {
    killUnit(s, ctx, u);
    emit(s, 'spark', at, '#ffffff', { count: 8, speed: 160, life: 0.4, size: 2.4 });
  }
  const hits = (s.verdictHits ??= []);
  hits.push({ x: at.x, y: at.y, at: s.time, uid: u.uid, big: boss || u.radius >= 16, ult: mk.ult, boss });
  if (hits.length > 64) hits.shift();
  emit(s, 'flash', at, VERDICT_LIGHT, { life: 0.22, size: u.radius * 5 });
  emit(s, 'ring', at, VERDICT_GOLD, { life: 0.45, size: u.radius * 4.5 });
  emit(s, 'spark', at, VERDICT_GOLD, { count: 10, speed: 180, life: 0.45, size: 2.4 });
  sound(s, 'shotRail', at);
}

/** 기입된 적이 쓰러졌다 (combat.onUnitKilled): 판결은 곁의 다른 적에게 옮겨 가고, 판결이 내려진 지 얼마 안 됐으면 기록 보존 */
export function verdictOnDeath(s: BattleState, u: UnitState): void {
  if (u.side !== 'enemy') return;
  const list = s.verdicts;
  const i = list ? list.findIndex((m) => m.uid === u.uid) : -1;
  if (list && i >= 0) {
    const mk = list[i];
    list.splice(i, 1);
    if (s.time < mk.until) {
      let next: UnitState | null = null, nd = mk.reach * mk.reach;
      for (const e of s.units) {
        if (e === u || !markable(s, e)) continue;
        const d = dist2(e.pos, u.pos);
        if (d <= nd) { nd = d; next = e; }
      }
      if (next) {
        list.push({ ...mk, uid: next.uid, moved: { x: u.pos.x, y: u.pos.y, at: s.time } });
        emit(s, 'spark', u.pos, VERDICT_LIGHT, { count: 5, speed: 280, life: 0.35, size: 2.2, dir: Math.atan2(next.pos.y - u.pos.y, next.pos.x - u.pos.x), spread: 0.12 });
        emit(s, 'ring', next.pos, VERDICT_GOLD, { life: 0.5, size: next.radius * 3.4 });
      }
    }
  }
  if (u.verdictAt !== undefined && u.verdictWho && s.time - u.verdictAt <= RECORD_WINDOW + 1e-9) {
    const who = u.verdictWho;
    u.verdictAt = undefined;
    const st = mstate(s, who);
    st.verdictKills = (st.verdictKills ?? 0) + 1;
    const k = resolveGlobal('verdictRecord', 0, s.modifiers[who] ?? []);
    if (k > 0) addVerdictCharge(s, who, k);
  }
}

/** 매 틱 (장치가 없어도: 궁극기 판결도 여기서 내려진다) — 때가 된 판결을 내리고, 판결에 기대는 병력 오라를 건다 */
export function updateVerdicts(s: BattleState, ctx: BattleCtx): void {
  const list = s.verdicts;
  if (list?.length) {
    for (const mk of [...list]) {
      const u = s.units.find((x) => x.uid === mk.uid);
      if (!u || u.hp <= 0) { const k = list.indexOf(mk); if (k >= 0) list.splice(k, 1); continue; }
      if (s.time < mk.until) continue;
      const k = list.indexOf(mk);
      if (k >= 0) list.splice(k, 1);
      land(s, ctx, mk, u);
    }
    if (!list.length) s.verdicts = undefined;
  }
  if (s.verdictHits?.length && s.time - s.verdictHits[0].at > HIT_LIFE) s.verdictHits = s.verdictHits.filter((h) => s.time - h.at <= HIT_LIFE);
  if (s.verdictReading && s.time > s.verdictReading.until + 2) s.verdictReading = undefined;
  // 인장 수호자 · 낭독 사제: 기입된 적이 곁에 있는가 (0.25초마다)
  if (!s.verdicts?.length || s.time < (s.verdictAuraAt ?? 0)) return;
  s.verdictAuraAt = s.time + AURA_EVERY;
  holdMarked(s, s.verdicts); // 카논 「접근 금지」 교리
  const marked = s.verdicts.map((m) => s.units.find((x) => x.uid === m.uid)).filter((x): x is UnitState => !!x && x.hp > 0);
  const near = (p: Vec2, r: number) => marked.some((e) => dist2(e.pos, p) <= (r + e.radius) ** 2);
  for (const u of s.units) {
    if (u.hp <= 0 || (u.controller !== 'player' && u.controller !== 'allyAI')) continue;
    const def = unitById.get(u.defId);
    if (!def) continue;
    if (def.verdictGuard && near(u.pos, def.verdictGuard.near)) keyedBuff(s, u, GUARD_KEY, AURA_EVERY * 2, [{ stat: 'damageTaken', op: 'mul', value: -def.verdictGuard.reduce }]);
    const a = def.verdictAura;
    if (a && near(u.pos, a.near)) {
      for (const f of s.units) {
        if (f.side !== u.side || f.hp <= 0 || dist2(f.pos, u.pos) > a.radius * a.radius) continue;
        keyedBuff(s, f, AURA_KEY, AURA_EVERY * 2, [{ stat: 'attackDamage', op: 'mul', value: a.damage }]);
      }
    }
  }
}

/* ───────────── 궁극기 ───────────── */

/** 판결문 낭독: 반지름 안 적 모두에게 판결을 기입한다 (이미 기입된 적은 낭독 판결로 바뀐다) */
export function readVerdict(s: BattleState, sp: Extract<UltSpecial, { kind: 'verdictReading' }>, pos: Vec2, who: MechanicOwner): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side !== 'enemy' || u.hp <= 0 || u.riftHeld || isStructure(u)) continue;
    if (dist2(u.pos, pos) > (sp.radius + u.radius) ** 2) continue;
    inscribe(s, u, { who, start: s.time, until: s.time + sp.duration, vuln: sp.vuln, pct: sp.pct, bossPct: sp.bossPct, execute: sp.execute, ult: true, reach: ULT_REACH, ...(cnDocOf(s, who) === 'hold' ? { hold: true } : {}) });
    n++;
  }
  s.verdictReading = { x: pos.x, y: pos.y, r: sp.radius, at: s.time, until: s.time + sp.duration };
  emit(s, 'ring', pos, VERDICT_GOLD, { life: 1.2, size: sp.radius * 2 });
  emit(s, 'flash', pos, VERDICT_LIGHT, { life: 0.4, size: 240 });
  sound(s, 'skill', pos);
  s.flash = Math.max(s.flash, 0.25);
  return n;
}

/** 지금 기입된 판결의 남은 비율 (그림·단추용) */
export function markLeft(s: BattleState, m: VerdictMark): number {
  return Math.max(0, Math.min(1, (m.until - s.time) / Math.max(0.01, m.until - m.start)));
}

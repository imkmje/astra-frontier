/**
 * 에코 교리 (플레이어 주력만, AI 아군 에코는 기본 패시브 「끝나지 않는 장송」).
 * 기본 패시브는 수정자(공격력 +6%)뿐이라 교리를 끼우면 저절로 꺼진다. 셋 다 망령 일으키기(넋)가 하는 일을 바꾼다.
 * - 넋 거두기 (ech_docHaunt): 넋이 망령으로 일어나지 않는다. 쓰러진 적의 넋은 곁(HARVEST_R)에서 가장 다친 에코 병력에게
 *   날아가 그 적 최대 체력의 HARVEST_PCT 만큼(최대 받는 쪽 최대 체력의 HARVEST_CAP) 체력을 채운다.
 * - 망자의 돌격 (ech_docVigil): 넋이 CHARGE_DELAY 초 만에 일어나고 동시에 CHARGE_MAX 기까지 선다. 망령은 공격력 감소가 없고
 *   CHARGE_MOVE 만큼 빠르지만 CHARGE_LIFE 초만 싸운다. 쓰러지거나 사라질 때 둘레 BURST_R 에 최대 체력의 BURST_PCT 피해로 터진다.
 * - 넋 모으기 (ech_docLament): 넋이 따로 일어나지 않고 쌓인다(GATHER_WAIT 초까지 기다림). GATHER_N 개가 모일 때마다
 *   그 가운데 가장 강했던(최대 체력이 큰) 적의 모습으로 큰 망령 하나가 체력 가득·공격력 +BIG_ATK·체력 +BIG_HP 로 일어나
 *   BIG_LIFE 초 싸운다. 동시에 BIG_MAX 기까지.
 */
import { unitById } from '../data/registry';
import { type BattleCtx, damageArea } from './combat';
import { emit, sound } from './fx';
import { ECHO_COLOR, PERMANENT, mstate } from './mechanics';
import { spawnUnit } from './spawn';
import { refreshUnitStats } from './stats';
import type { BattleState, CommanderMechanic, MechanicOwner, StatModifier, UnitState, Vec2 } from './types';

export const DOC_HARVEST = 'ech_docHaunt';
export const DOC_CHARGE = 'ech_docVigil';
export const DOC_GATHER = 'ech_docLament';

export type EchDoc = 'harvest' | 'charge' | 'gather';
const DOC_OF: Record<string, EchDoc> = { ech_docHaunt: 'harvest', ech_docVigil: 'charge', ech_docLament: 'gather' };
/** 지금 끼운 에코 교리 (주력이 에코가 아니거나 기본 패시브면 null) */
export function echDoctrine(s: BattleState): EchDoc | null {
  return s.loadout.mainCommanderId === 'echo' ? DOC_OF[s.loadout.doctrineId ?? ''] ?? null : null;
}
export const echDocOf = (s: BattleState, who: MechanicOwner): EchDoc | null => (who === 'player' ? echDoctrine(s) : null);

type RaiseMech = Extract<CommanderMechanic, { type: 'raiseDead' }>;
const ECH_IDS = new Set(['ech_mourner', 'ech_reaper', 'ech_lantern', 'ech_dirge']);
const SOUL = '#9fe0d0';

function tally(s: BattleState, key: string, n = 1): void {
  const t = (s.docTally ??= {});
  t[key] = (t[key] ?? 0) + n;
}

/* ── 넋 거두기 ── */
export const HARVEST_R = 300;
export const HARVEST_PCT = 0.4;
export const HARVEST_CAP = 0.3;

/** combat.leaveRemnant: 「넋 거두기」면 넋을 남기지 않고 곧바로 가장 다친 에코 병력을 채운다. 처리했으면 true */
export function harvestSoul(s: BattleState, at: Vec2, enemyMaxHp: number, who: MechanicOwner): boolean {
  if (echDocOf(s, who) !== 'harvest') return false;
  let best: UnitState | null = null, bestR = 1;
  for (const u of s.units) {
    if (u.controller !== who || u.hp <= 0 || u.echo || !ECH_IDS.has(u.defId)) continue;
    if ((u.pos.x - at.x) ** 2 + (u.pos.y - at.y) ** 2 > HARVEST_R * HARVEST_R) continue;
    const r = u.hp / Math.max(1, u.stats.maxHp);
    if (r < bestR) { bestR = r; best = u; }
  }
  if (!best) return true; // 다친 병력이 없으면 넋은 그냥 흩어진다
  const heal = Math.min(enemyMaxHp * HARVEST_PCT, best.stats.maxHp * HARVEST_CAP, best.stats.maxHp - best.hp);
  best.hp += heal;
  // 넋이 받는 병력에게 날아가 스민다
  const dx = best.pos.x - at.x, dy = best.pos.y - at.y;
  const d = Math.hypot(dx, dy);
  emit(s, 'ember', at, SOUL, { count: 3, speed: Math.max(40, d / 0.45), dir: Math.atan2(dy, dx), spread: 0.25, life: 0.45, size: 3, drag: 0.1 });
  emit(s, 'ring', best.pos, SOUL, { life: 0.5, size: best.radius * 2.6 });
  emit(s, 'spark', best.pos, '#e0fff8', { count: 3, speed: 40, life: 0.4, size: 2 });
  tally(s, 'harvestHp', Math.round(heal));
  return true;
}

/* ── 망자의 돌격 ── */
export const CHARGE_DELAY = 0.3;
export const CHARGE_MAX = 8;
export const CHARGE_LIFE = 8;
export const CHARGE_MOVE = 0.3;
export const BURST_R = 75;
export const BURST_PCT = 0.25;

/** 숙련이 없을 때의 장치 수치 (교리로 바꾼 값에 숙련으로 늘어난 몫을 그대로 얹으려고) */
const BASE_LIFE = 20;
const BASE_UNITS = 5;

/** updateRaise 가 쓰는 장치 수치 (교리에 따라 바꾼 사본). 숙련 「오래 머무는 넋」·「더 많은 넋」 몫도 살린다 */
export function echRaiseMech(s: BattleState, who: MechanicOwner, m: RaiseMech): RaiseMech {
  if (echDocOf(s, who) !== 'charge') return m;
  const mods: StatModifier[] = [{ stat: 'moveSpeed', op: 'mul', value: CHARGE_MOVE }];
  return { ...m, riseDelay: CHARGE_DELAY, maxUnits: CHARGE_MAX + Math.max(0, m.maxUnits - BASE_UNITS), duration: CHARGE_LIFE * (m.duration / BASE_LIFE), modifiers: mods };
}

/** 일으킨 망령마다 (updateRaise): 돌격이면 터질 망령으로 적어 둔다 */
export function echOnRaise(s: BattleState, c: UnitState, who: MechanicOwner): void {
  if (echDocOf(s, who) !== 'charge') return;
  (mstate(s, who).echBombs ??= []).push({ uid: c.uid, pos: { x: c.pos.x, y: c.pos.y }, hp: c.stats.maxHp });
  emit(s, 'spark', c.pos, SOUL, { count: 5, speed: 90, life: 0.35, size: 2 });
}

/** 매 틱: 쓰러졌거나 시간이 다 된 돌격 망령이 터진다 */
export function updateBombs(s: BattleState, ctx: BattleCtx, who: MechanicOwner): void {
  const st = mstate(s, who);
  if (!st.echBombs?.length) return;
  const keep: typeof st.echBombs = [];
  for (const b of st.echBombs) {
    const u = s.units.find((x) => x.uid === b.uid);
    const ending = u && u.hp > 0 && u.expireAt !== undefined && u.expireAt <= s.time + 0.04;
    if (u && u.hp > 0 && !ending) { b.pos.x = u.pos.x; b.pos.y = u.pos.y; keep.push(b); continue; }
    if (u && ending) u.hp = 0;
    damageArea(s, ctx, 'player', b.pos, BURST_R, b.hp * BURST_PCT, 1, u?.uid ?? null);
    emit(s, 'ring', b.pos, SOUL, { life: 0.45, size: BURST_R * 2 });
    emit(s, 'flash', b.pos, '#e0fff8', { life: 0.15, size: BURST_R * 0.8 });
    emit(s, 'smoke', b.pos, '#3a5a54', { count: 4, speed: 60, life: 0.8, size: 10, drag: 1 });
    sound(s, 'boomSmall', b.pos);
    tally(s, 'burst');
  }
  st.echBombs = keep;
}

/* ── 넋 모으기 ── */
export const GATHER_N = 4;
export const GATHER_WAIT = 40;
export const BIG_KEY = 'echBig';
export const BIG_MAX = 2;
export const BIG_LIFE = 30;
export const BIG_HP = 0.5;
export const BIG_ATK = 0.15;
export const BIG_SIZE = 1.3;

/** 지금 서 있는 큰 망령 */
export function bigGhosts(s: BattleState, who: MechanicOwner = 'player'): UnitState[] {
  return s.units.filter((u) => u.controller === who && u.hp > 0 && u.buffs.some((b) => b.key === BIG_KEY));
}

/** updateRaise 대신 (넋 모으기): 넋이 GATHER_N 개 모이면 가장 강한 넋이 큰 망령으로 일어난다. 처리했으면 true */
export function updateGather(s: BattleState, who: MechanicOwner, m?: RaiseMech): boolean {
  if (echDocOf(s, who) !== 'gather') return false;
  const life = BIG_LIFE * ((m?.duration ?? BASE_LIFE) / BASE_LIFE);
  const most = BIG_MAX + (m && m.maxUnits >= BASE_UNITS + 3 ? 1 : 0); // 숙련으로 망령 자리가 셋 이상 늘면 큰 망령도 하나 더
  const st = mstate(s, who);
  if (!st.remnants?.length) return true;
  if (st.remnants[0].at + GATHER_WAIT < s.time) st.remnants = st.remnants.filter((r) => r.at + GATHER_WAIT >= s.time);
  while (st.remnants.length >= GATHER_N && bigGhosts(s, who).length < most) {
    const group = st.remnants.slice(0, GATHER_N);
    st.remnants = st.remnants.slice(GATHER_N);
    const hpOf = (id: string) => unitById.get(id)?.stats.maxHp ?? 0;
    const top = group.reduce((a, b) => (hpOf(b.defId) > hpOf(a.defId) ? b : a));
    const at = group[group.length - 1].pos;
    const c = spawnUnit(s, top.defId, 'player', who, { x: at.x, y: at.y });
    // 다른 넋이 큰 망령에게 빨려 든다
    for (const r of group) {
      const dx = at.x - r.pos.x, dy = at.y - r.pos.y;
      emit(s, 'ember', r.pos, '#b9a6ff', { count: 2, speed: Math.max(30, Math.hypot(dx, dy) / 0.5), dir: Math.atan2(dy, dx), spread: 0.2, life: 0.5, size: 3, drag: 0.1 });
    }
    if (!c) continue;
    c.echo = true; c.expireAt = s.time + life;
    c.buffs.push({ key: BIG_KEY, until: PERMANENT, modifiers: [{ stat: 'maxHp', op: 'mul', value: BIG_HP }, { stat: 'attackDamage', op: 'mul', value: BIG_ATK }] });
    const def = unitById.get(c.defId);
    if (def) refreshUnitStats(c, def, s.modifiers[who], s.time);
    c.hp = c.stats.maxHp; c.shield = c.stats.maxShield ?? 0;
    c.radius *= BIG_SIZE; // 몸집도 크다 (그림은 radius 를 따라 커진다)
    emit(s, 'ring', at, ECHO_COLOR, { life: 0.9, size: c.radius * 5 });
    emit(s, 'ring', at, SOUL, { life: 1.2, size: c.radius * 7 });
    emit(s, 'smoke', at, '#4a3e66', { count: 10, speed: 70, life: 1.4, size: c.radius * 1.2, drag: 1 });
    sound(s, 'boomSmall', at);
    tally(s, 'big');
  }
  return true;
}

/** 장치 버튼에 보일 글 (교리가 없으면 null) */
export function echButtonSub(s: BattleState): { fill: number; sub: string; toast: string } | null {
  const d = echDoctrine(s);
  const n = s.mechanic.remnants?.length ?? 0;
  if (d === 'harvest') {
    return { fill: 0, sub: '넋 거두기', toast: '「넋 거두기」 교리: 에코 병력 곁에서 쓰러진 적의 넋이 가장 다친 에코 병력의 체력을 채웁니다 (망령은 일어나지 않음)' };
  }
  if (d === 'gather') {
    const up = bigGhosts(s).length;
    return { fill: Math.min(1, n / GATHER_N), sub: `큰 망령 ${up}/${BIG_MAX} · 넋 ${n}/${GATHER_N}`, toast: `「넋 모으기」 교리: 넋이 ${GATHER_N}개 모일 때마다 가장 강했던 적이 큰 망령으로 일어나 ${BIG_LIFE}초 싸웁니다 (동시에 ${BIG_MAX}기까지)` };
  }
  return null;
}

/**
 * 아스테르 교리 (플레이어 주력만, AI 아군 아스테르는 기본 패시브 「궤도 엄호」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 새 규칙은 여기서 doctrineId 로 갈라 넣는다.
 * 셋 다 트와일라잇 동력을 '저절로' 쓰는 곳을 정한다 (버튼으로 쓰는 궤도 포격·보급·방어막은 그대로).
 *
 * - 긴급 차폐 (ast_docGunnery): 내 병력이 체력 COVER_AT 아래로 떨어지면 동력 COVER_COST 를 써서 그 병력에게
 *   최대 체력 COVER_SHIELD 만큼 보호막을 COVER_SEC 초 동안 씌운다. 한 병력은 COVER_CD 초에 한 번.
 * - 전면 포격 (ast_docHull): 내 병력이 싸우는 동안 SHELL_EVERY 초마다 동력 SHELL_COST 를 써서 맞붙은 적이 가장 많이 모인 곳에
 *   포탄 한 발(둘레 SHELL_R, 피해 SHELL_DMG)을 떨어뜨린다. 싸우는 동안 동력이 거의 모이지 않는다.
 * - 함선 증원 (ast_docFleet): 동력이 가득 차면 다 써서 싸우는 병력 곁에 방패 기체·관측기·박격포를 REINF_LIFE 초 동안 내려보낸다.
 *   그 대신 싸울 때 더 차는 동력이 FLEET_COMBAT 배 (updateShip 에서).
 */
import { unitById } from '../data/registry';
import { dist2 } from './combat';
import { startEffect } from './effects';
import { addShake, emit, sound } from './fx';
import { refreshUnitStats } from './stats';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, Id, MechanicOwner, UnitState, Vec2 } from './types';

export type AstDoc = 'cover' | 'bombard' | 'fleet';
export const DOC_COVER = 'ast_docGunnery';
export const DOC_BOMBARD = 'ast_docHull';
export const DOC_FLEET = 'ast_docFleet';
const DOC_OF: Record<string, AstDoc> = { [DOC_COVER]: 'cover', [DOC_BOMBARD]: 'bombard', [DOC_FLEET]: 'fleet' };
export const AST_COLOR = '#ff7b54';
type ShipMech = Extract<CommanderMechanic, { type: 'orbitalShip' }>;

/** 지금 끼운 아스테르 교리 (주력이 아스테르가 아니거나 기본 패시브면 null) */
export function astDoctrine(s: BattleState): AstDoc | null {
  if (s.loadout.mainCommanderId !== 'aster') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
/** who 쪽 아스테르에 교리가 걸리는가 (주력만) */
export const astDocOf = (s: BattleState, who: MechanicOwner): AstDoc | null => (who === 'player' ? astDoctrine(s) : null);

const foeNear = (s: BattleState, p: Vec2, r: number) => s.units.some((e) => e.side === 'enemy' && e.hp > 0 && dist2(e.pos, p) < r * r);

/* ───────────── 긴급 차폐 ───────────── */
export const COVER_AT = 0.35;
export const COVER_COST = 6;
export const COVER_SHIELD = 0.4;
export const COVER_SEC = 6;
export const COVER_CD = 25;
export const COVER_KEY = 'astCover';
const COVER_CD_KEY = 'astCoverCd';

function updateCover(s: BattleState, power: { v: number }): void {
  for (const u of s.units) {
    if (power.v < COVER_COST) return;
    if (u.controller !== 'player' || u.hp <= 0 || u.echo || u.hp >= u.stats.maxHp * COVER_AT) continue;
    if (u.buffs.some((b) => b.key === COVER_CD_KEY)) continue;
    const plate = u.stats.maxHp * COVER_SHIELD;
    u.buffs = u.buffs.filter((b) => b.key !== COVER_KEY);
    u.buffs.push({ key: COVER_KEY, until: s.time + COVER_SEC, modifiers: [{ stat: 'maxShield', op: 'add', value: plate }] });
    u.buffs.push({ key: COVER_CD_KEY, until: s.time + COVER_CD, modifiers: [] });
    const def = unitById.get(u.defId);
    if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    u.shield = Math.min(u.stats.maxShield ?? 0, u.shield + plate);
    power.v -= COVER_COST;
    s.astStats = { ...(s.astStats ?? {}), covers: (s.astStats?.covers ?? 0) + 1 };
    emit(s, 'flash', u.pos, '#ffe0c0', { life: 0.2, size: u.radius * 4 });
    emit(s, 'ring', u.pos, '#ffc48a', { life: 0.7, size: u.radius * 6 });
    emit(s, 'spark', u.pos, '#ffd9a8', { count: 8, speed: 90, life: 0.5, size: 2.4, drag: 2 });
    sound(s, 'ready', u.pos);
  }
}

/* ───────────── 전면 포격 ───────────── */
export const SHELL_EVERY = 2;
export const SHELL_COST = 6;
export const SHELL_R = 65;
export const SHELL_DMG = 75;
export const SHELL_DELAY = 0.9;
/** 내 병력에서 이 거리 안의 적만 노린다 */
export const SHELL_REACH = 380;

/** 맞붙은 적이 가장 많이 모인 자리 (없으면 null) */
export function shellSpot(s: BattleState): Vec2 | null {
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && mine.some((u) => dist2(u.pos, e.pos) < SHELL_REACH * SHELL_REACH));
  let best: UnitState | null = null, n = 0;
  for (const e of foes) {
    let k = 0;
    for (const f of foes) if (dist2(f.pos, e.pos) <= SHELL_R * SHELL_R) k++;
    if (k > n) { n = k; best = e; }
  }
  return best ? { x: best.pos.x, y: best.pos.y } : null;
}

function updateBombard(s: BattleState, power: { v: number }): void {
  const st = (s.astDoc ??= { next: 0 });
  if (s.time < st.next || power.v < SHELL_COST) return;
  const at = shellSpot(s);
  if (!at) return;
  st.next = s.time + SHELL_EVERY;
  power.v -= SHELL_COST;
  startEffect(s, { kind: 'damageArea', radius: SHELL_R, damage: SHELL_DMG, delay: SHELL_DELAY }, 'player', at, 0, 1);
  emit(s, 'ring', at, AST_COLOR, { life: SHELL_DELAY, size: SHELL_R * 2 });
  s.astStats = { ...(s.astStats ?? {}), shells: (s.astStats?.shells ?? 0) + 1 };
}

/* ───────────── 함선 증원 ───────────── */
export const REINF: Array<{ unitId: Id; n: number }> = [{ unitId: 'ast_warden', n: 2 }, { unitId: 'ast_spotter', n: 1 }, { unitId: 'ast_mortar', n: 1 }];
export const REINF_LIFE = 45;
export const REINF_DELAY = 1.6;
/** 싸울 때 더 차는 동력에 곱한다 (기본 = 1) */
export const FLEET_COMBAT = 0.5;

/** 내려보낼 자리: 싸우는 내 병력 한가운데 (없으면 모든 내 병력 한가운데, 그것도 없으면 null) */
export function reinfSpot(s: BattleState): Vec2 | null {
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.stats.moveSpeed > 0 && u.expireAt === undefined);
  const fight = mine.filter((u) => foeNear(s, u.pos, 320));
  const g = fight.length ? fight : mine;
  if (!g.length) return null;
  return { x: g.reduce((a, u) => a + u.pos.x, 0) / g.length, y: g.reduce((a, u) => a + u.pos.y, 0) / g.length };
}

function updateFleet(s: BattleState, m: ShipMech, power: { v: number }): void {
  const st = (s.astDoc ??= { next: 0 });
  const q = st.drops;
  if (q?.length) {
    for (let i = 0; i < q.length; i++) {
      if (q[i].at > s.time) continue;
      const d = q.splice(i--, 1)[0];
      landReinf(s, { x: d.x, y: d.y });
    }
  }
  if (power.v < m.maxPower) return;
  const at = reinfSpot(s);
  if (!at) return;
  power.v = 0;
  (st.drops ??= []).push({ x: at.x, y: at.y, at: s.time + REINF_DELAY });
  emit(s, 'ring', at, AST_COLOR, { life: REINF_DELAY, size: 220 });
  sound(s, 'ready', at);
}

function landReinf(s: BattleState, at: Vec2): void {
  let k = 0;
  const total = REINF.reduce((a, r) => a + r.n, 0);
  for (const r of REINF) for (let i = 0; i < r.n; i++, k++) {
    const a = (k / total) * Math.PI * 2;
    const p = { x: at.x + Math.cos(a) * 45, y: at.y + Math.sin(a) * 45 };
    const u = spawnUnit(s, r.unitId, 'player', 'player', p, { type: 'attackMove', pos: { ...at } });
    if (!u) continue;
    u.expireAt = s.time + REINF_LIFE;
    emit(s, 'smoke', p, '#8a8f88', { count: 4, speed: 50, life: 0.8, size: 10, drag: 1 });
  }
  s.astStats = { ...(s.astStats ?? {}), reinf: (s.astStats?.reinf ?? 0) + 1 };
  emit(s, 'flash', at, '#ffe0c0', { life: 0.25, size: 120 });
  emit(s, 'ring', at, AST_COLOR, { life: 0.8, size: 200 });
  emit(s, 'debris', at, '#8a8f96', { count: 14, speed: 160, life: 0.7, size: 3 });
  addShake(s, 0.25);
  sound(s, 'boomBig', at);
}

/** updateShip 에서 동력이 찬 뒤 부른다 (플레이어 주력만) */
export function updateAstDoc(s: BattleState, m: ShipMech, who: MechanicOwner): void {
  const doc = astDocOf(s, who);
  if (!doc) return;
  const st = s.mechanic;
  const power = { v: st.shipPower ?? 0 };
  if (doc === 'cover') updateCover(s, power);
  else if (doc === 'bombard') updateBombard(s, power);
  else updateFleet(s, m, power);
  if (power.v !== st.shipPower) { st.shipPower = Math.max(0, power.v); st.charge = st.shipPower / m.maxPower; }
}

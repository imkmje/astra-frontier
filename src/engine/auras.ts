/**
 * 진형 유지 판정 + 오라.
 *
 * 진형 유지: 제자리에 HOLD_SECONDS 이상 멈춰 있으면 holding = true.
 *   whenHolding 수정자(예: 로건 패시브의 받는 피해 감소)는 이때만 켜진다.
 * 오라: 내뿜는 유닛 주변의 같은 편에게 짧은 버프를 계속 갱신해 건다.
 *   같은 오라를 여러 유닛이 내뿜어도 받는 쪽에는 하나만 걸린다(겹쳐 쌓이지 않음).
 *   내뿜는 유닛이 떠나거나 죽으면 버프가 곧 만료되어 사라진다.
 */
import { activePassive } from './doctrine';
import { mouthAura } from './odraDoc';
import { commanderById, deputyById, unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { matchesFilter, refreshUnitStats } from './stats';
import type { AuraDef, BattleState, UnitState } from './types';

export const HOLD_SECONDS = 1.5;
const AURA_EVERY = 0.25;
const AURA_LINGER = 0.6;

/** 이 전투에서 플레이어 쪽에 걸린 패시브 오라 (주력 사령관 + 부관) */
export function passiveAuras(s: BattleState): AuraDef[] {
  const c = commanderById.get(s.loadout.mainCommanderId);
  // 교리는 createBattle 이 레벨을 확인해 둔 것만 loadout 에 남는다
  const main = (c ? activePassive(c, s.loadout.doctrineId, 99) : null)?.auras ?? [];
  const dep = deputyById.get(s.loadout.deputyId)?.passive.auras ?? [];
  return [...main, ...dep];
}

export function updateFormation(s: BattleState, ctx: BattleCtx, dt: number): void {
  // 1) 진형 유지 판정
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const moving = u.vel.x * u.vel.x + u.vel.y * u.vel.y > 4;
    u.stillFor = moving ? 0 : u.stillFor + dt;
    const holding = u.stillFor >= HOLD_SECONDS;
    if (holding !== u.holding) {
      u.holding = holding;
      const def = unitById.get(u.defId);
      if (def) refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
    }
  }

  // 2) 오라 (0.25초마다)
  if (Math.floor(s.time / AURA_EVERY) === Math.floor((s.time - dt) / AURA_EVERY)) return;
  const passive = passiveAuras(s);
  for (const src of s.units) {
    if (src.hp <= 0) continue;
    const def = unitById.get(src.defId);
    if (!def) continue;
    if (def.aura) { const a = def.aura.id === 'odr_mouthAura' ? mouthAura(s, src, def.aura) : def.aura; if (a) applyAura(s, ctx, src, a); } // 오드라 교리: 굴 입구 오라
    // 5.8 후광 (천인 기원 특성): 곁의 아군이 받는 피해가 준다 (여럿이 내뿜어도 하나만)
    if (src.stats.halo) applyAura(s, ctx, src, haloAura(src.stats.halo));
    if (src.controller === 'player') {
      for (const a of passive) if (!a.sourceFilter || matchesFilter(def, a.sourceFilter)) applyAura(s, ctx, src, a);
    }
  }
}

/** 5.8 후광 반지름 */
export const HALO_RADIUS = 150;
const haloCache = new Map<number, AuraDef>();
function haloAura(v: number): AuraDef {
  let a = haloCache.get(v);
  if (!a) { a = { id: 'originHalo', radius: HALO_RADIUS, includeSelf: true, modifiers: [{ stat: 'damageTaken', op: 'mul', value: -v }] }; haloCache.set(v, a); }
  return a;
}

function applyAura(s: BattleState, _ctx: BattleCtx, src: UnitState, a: AuraDef): void {
  if (a.sourceHolding && !src.holding) return;
  const r2 = a.radius * a.radius;
  const until = s.time + AURA_LINGER;
  for (const u of s.units) {
    if (u.hp <= 0 || u.side !== src.side) continue;
    if (u === src && !a.includeSelf) continue;
    const dx = u.pos.x - src.pos.x;
    const dy = u.pos.y - src.pos.y;
    if (dx * dx + dy * dy > r2) continue;
    const def = unitById.get(u.defId);
    if (!def || !a.modifiers.some((m) => matchesFilter(def, m.filter))) continue;
    const have = u.buffs.find((b) => b.key === a.id);
    if (have) { have.until = until; continue; }
    u.buffs.push({ modifiers: a.modifiers, until, key: a.id });
    refreshUnitStats(u, def, s.modifiers[u.controller], s.time);
  }
}

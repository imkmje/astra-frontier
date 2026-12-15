/**
 * 11~12장 작전 규칙 둘.
 *
 * - 새어 나오는 굶주림(MissionDef.hungerSeep): 반쯤 열린 닻 둘레 땅에서 촉수가 솟는다.
 *   우리 편과 연합 편을 번갈아 노려 병력이 가장 많이 모인 곳에 예고 원을 띄우고, warn 초 뒤 편을 가리지 않고 친다(삼파전).
 *   예고 원은 궤도 포격처럼 지연이 있는 damageArea 효과 둘(우리 쪽을 치는 것 · 연합 쪽을 치는 것)로 만든다.
 * - 지원군(MissionDef.reinforcements): 정한 때 우리 편 병력이 나타나 목표 지점으로 싸우며 나아간다 (오텔의 연합 부대).
 */
import { unitById } from '../data/registry';
import type { BattleCtx } from './combat';
import { startEffect } from './effects';
import { emit, sound } from './fx';
import { radio, radioOnce } from './radio';
import { spawnUnit } from './spawn';
import type { BattleState, Side, UnitState, Vec2 } from './types';

/** 촉수 예고 기본 시간(초) */
export const SEEP_WARN = 3;
/** 촉수 색 (굶주림) */
const SEEP_COLOR = '#7a1f2a';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** side 편 병력 가운데 center 둘레 range 안에서 가장 많이 모인 자리 (보스는 셋으로 센다). 없으면 null */
export function seepSpot(s: BattleState, side: Side, center: Vec2, range: number): Vec2 | null {
  const list = s.units.filter((u) => u.side === side && u.hp > 0 && u.stats.moveSpeed > 0 && d2(u.pos, center) <= range * range);
  let best: UnitState | null = null, bestN = 0;
  for (const a of list) {
    let n = 0;
    for (const b of list) if (d2(a.pos, b.pos) < 150 * 150) n += unitById.get(b.defId)?.tags.includes('boss') ? 3 : 1;
    if (n > bestN) { bestN = n; best = a; }
  }
  return best ? { ...best.pos } : null;
}

export function updateHungerSeep(s: BattleState, ctx: BattleCtx): void {
  const h = ctx.mission.hungerSeep;
  if (!h || s.outcome !== 'running') return;
  if (s.seepNext === undefined) { s.seepNext = h.start; s.seepFoe = 'player'; return; }
  if (s.time < s.seepNext) return;
  const center = ctx.pointDefs.get(h.center)?.pos;
  if (!center) return;
  // 번갈아 노린다: 이번 차례 편이 없으면 다른 편
  const first: Side = s.seepFoe ?? 'player';
  const other: Side = first === 'player' ? 'enemy' : 'player';
  let foe = first;
  let at = seepSpot(s, first, center, h.range);
  if (!at) { foe = other; at = seepSpot(s, other, center, h.range); }
  if (!at) { s.seepNext = s.time + 2; return; }
  s.seepNext = s.time + h.interval;
  s.seepFoe = foe === 'player' ? 'enemy' : 'player';
  const warn = h.warn ?? SEEP_WARN;
  // 우리 편을 치는 촉수 (적이 쓴 범위 피해) + 연합 편을 치는 촉수 (같은 자리, 같은 때)
  startEffect(s, { kind: 'damageArea', radius: h.radius, damage: h.damage, delay: warn, siegeMultiplier: 0.3 }, 'enemy', at, 0, 1);
  startEffect(s, { kind: 'damageArea', radius: h.radius, damage: h.damage * (h.enemyMul ?? 1), delay: warn, siegeMultiplier: 0 }, 'player', at, 0, 1);
  emit(s, 'ember', at, SEEP_COLOR, { count: 10, speed: 40, life: warn, size: 3, dir: -Math.PI / 2, spread: 1.2 });
  emit(s, 'ring', at, SEEP_COLOR, { life: warn, size: h.radius * 2 });
  sound(s, 'warn', at);
  radioOnce(s, 'seep_first', '관제', `닻 둘레 땅이 갈라집니다. 붉은 원에서 ${warn}초 뒤 굶주림의 촉수가 솟습니다. 우리도, 연합도 가리지 않습니다.`, 'warn');
  if (foe === 'enemy') radioOnce(s, 'seep_union', '하나', '촉수가 연합 병사들을 붙잡았어요! 저 사람들도… 먹히고 있어요.', 'warn');
}

export function updateReinforcements(s: BattleState, ctx: BattleCtx): void {
  for (const r of ctx.mission.reinforcements ?? []) {
    const key = `reinf:${r.id}`;
    if (s.radioFlags[key]) continue;
    const at = r.trigger.type === 'time' ? r.trigger.at
      : s.objectiveCompletedAt[r.trigger.objectiveId] === undefined ? null : s.objectiveCompletedAt[r.trigger.objectiveId] + r.trigger.delay;
    if (at === null || s.time < at) continue;
    const from = ctx.pointDefs.get(r.spawnPointId)?.pos;
    const to = ctx.pointDefs.get(r.targetPointId)?.pos;
    if (!from || !to) continue;
    s.radioFlags[key] = true;
    const ids = r.groups.flatMap((g) => Array.from({ length: g.count }, () => g.unitId));
    ids.forEach((id, i) => {
      const a = (i / Math.max(1, ids.length)) * Math.PI * 2;
      const u = spawnUnit(s, id, 'player', 'player', { x: from.x + Math.cos(a) * 50, y: from.y + Math.sin(a) * 50 }, { type: 'attackMove', pos: { ...to } });
      if (u) u.facing = u.turretAngle = Math.atan2(to.y - from.y, to.x - from.x);
    });
    emit(s, 'ring', from, '#8fe8ff', { life: 0.9, size: 160 });
    sound(s, 'ready', from);
    radio(s, '관제', `${r.label} 합류. ${ids.length}기가 우리 지휘를 받습니다.`, 'good');
    if (r.who && r.text) radio(s, r.who, r.text, 'info');
  }
}

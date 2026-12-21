/**
 * 루엔 교리 (플레이어 주력만, AI 아군 루엔은 기본 패시브 「서두르지 않는 걸음」).
 * 기본 패시브는 수정자뿐이라 교리를 끼우면 저절로 꺼진다. 규칙은 doctrineId 로 갈라 garden.ts 가 부른다.
 * - 산울타리 (ru_docPrune): 식물이 나무로 자라지 않는다. 싹 뒤로 덤불이 나무 시간까지 산다(10초 + 50초).
 *   덤불 가시가 HEDGE_THORN 배. 서로 HEDGE_LINK 안의 덤불끼리 가시 울타리로 이어진다: 울타리 줄(폭 HEDGE_W) 위의 적은 이동 -HEDGE_SLOW, 초당 HEDGE_DPS.
 *   거름 주기는 덤불의 남은 시간을 늘리고, 한철은 모든 식물을 갓 자란 덤불로 되돌린다.
 * - 씨 퍼뜨리기 (ru_docPollen): 식물이 SPREAD_SPEED 배 빨리 자라고 그만큼 빨리 시든다(5 · 5 · 20초).
 *   나무가 제 수명을 다해 시들면 씨앗 하나가 싸움 곁(아군 전열 바로 뒤)으로 날아가 저절로 심긴다(싸움이 없으면 그 자리).
 * - 깨어나는 숲 (ru_docAncient): 걸어 다니는 고목을 생산할 수 없다. 그 대신 나무가 시들면(제 수명을 다하거나 새 씨앗에 밀려나면)
 *   뿌리를 뽑고 걸어 다니는 고목으로 일어나 WOKE_LIFE 초 동안 싸운다(한꺼번에 WOKE_MAX 그루까지, 병력 상한에 들지 않고, 쓰러져도 싹을 남기지 않는다).
 * 무작위를 쓰지 않는다.
 */
import { addShake, emit, sound } from './fx';
import { spawnUnit } from './spawn';
import type { BattleState, CommanderMechanic, MechanicOwner, UnitState, Vec2 } from './types';

type GardenMech = Extract<CommanderMechanic, { type: 'garden' }>;
export type RuDoc = 'hedge' | 'spread' | 'woods';
export const DOC_HEDGE = 'ru_docPrune';
export const DOC_SPREAD = 'ru_docPollen';
export const DOC_WOODS = 'ru_docAncient';
const DOC_OF: Record<string, RuDoc> = { [DOC_HEDGE]: 'hedge', [DOC_SPREAD]: 'spread', [DOC_WOODS]: 'woods' };

/** 지금 끼운 루엔 교리 (주력이 루엔이 아니거나 기본 패시브면 null) */
export function ruDoctrine(s: BattleState): RuDoc | null {
  if (s.loadout.mainCommanderId !== 'ruen') return null;
  return DOC_OF[s.loadout.doctrineId ?? ''] ?? null;
}
export const ruDocOf = (s: BattleState, who: MechanicOwner): RuDoc | null => (who === 'player' ? ruDoctrine(s) : null);

/* ── 식물 규칙 (교리에 맞춰 바꾼 것을 판마다 한 번 만들어 둔다) ── */
export const SPREAD_SPEED = 2;
const ruleCache = new WeakMap<BattleState, { base: GardenMech; doc: RuDoc; rule: GardenMech }>();

/** garden.ruleOf: 이 쪽 식물 규칙을 교리에 맞게 바꾼다 */
export function docRule(s: BattleState, who: MechanicOwner, base: GardenMech): GardenMech {
  const doc = ruDocOf(s, who);
  if (!doc || doc === 'woods') return base;
  const c = ruleCache.get(s);
  if (c && c.base === base && c.doc === doc) return c.rule;
  const rule: GardenMech = doc === 'hedge'
    ? { ...base, bushTime: base.bushTime + base.treeTime, treeTime: 0, thornDps: base.thornDps * HEDGE_THORN }
    : { ...base, sproutTime: base.sproutTime / SPREAD_SPEED, bushTime: base.bushTime / SPREAD_SPEED, treeTime: base.treeTime / SPREAD_SPEED };
  ruleCache.set(s, { base, doc, rule });
  return rule;
}

/* ── 산울타리 ── */
export const HEDGE_LINK = 300;
export const HEDGE_W = 44;
export const HEDGE_SLOW = 0.6;
export const HEDGE_DPS = 40;
/** 산울타리: 덤불 둘레 가시 피해 배율 */
export const HEDGE_THORN = 3;

/** 덤불 둘을 잇는 울타리들 (uid 쌍). 매 틱 updateGarden 이 다시 만든다 (그림도 이것을 읽는다) */
export function hedgeLinks(bushes: UnitState[]): Array<[UnitState, UnitState]> {
  const out: Array<[UnitState, UnitState]> = [];
  const L2 = HEDGE_LINK * HEDGE_LINK;
  for (let i = 0; i < bushes.length; i++) for (let j = i + 1; j < bushes.length; j++) {
    const a = bushes[i], b = bushes[j];
    const dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y;
    if (dx * dx + dy * dy <= L2) out.push([a, b]);
  }
  return out;
}

/** 점 p 와 선분 ab 사이 거리의 제곱 */
export function segDist2(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x, vy = b.y - a.y;
  const L = vx * vx + vy * vy || 1;
  const k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / L));
  const x = a.x + vx * k - p.x, y = a.y + vy * k - p.y;
  return x * x + y * y;
}

/* ── 씨 퍼뜨리기 ── */
/** 시든 나무에서 씨앗이 날아가 저절로 심긴다. 심을 곳은 garden 의 seedSpot 이 정해 넘긴다 */
export function spreadFx(s: BattleState, from: Vec2, to: Vec2): void {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
  const dir = Math.atan2(dy, dx);
  emit(s, 'spark', from, '#ffc24a', { count: 8, speed: 70 + Math.min(200, d * 0.4), life: 0.7, size: 2.6, dir, spread: 0.35, drag: 1 });
  for (let k = 1; k <= 4 && d > 40; k++) {
    const p = { x: from.x + (dx * k) / 5, y: from.y + (dy * k) / 5 };
    emit(s, 'smoke', p, '#ffd27a', { count: 1, speed: 10, life: 0.6 + k * 0.08, size: 5, drag: 2 });
  }
}

/* ── 깨어나는 숲 ── */
export const WOKE_ID = 'ru_ancient';
export const WOKE_LIFE = 25;
/** 한꺼번에 깨어 있는 고목 수 (넘으면 나무는 그냥 시든다) */
export const WOKE_MAX = 2;

/** 생산 목록에서 고목을 뺀다 (매 틱 불러도 된다) */
export function woodsBuildable(s: BattleState): void {
  if (!s.buildable.includes(WOKE_ID)) return;
  s.buildable = s.buildable.filter((id) => id !== WOKE_ID);
  s.auto.produceSet = s.auto.produceSet.filter((id) => id !== WOKE_ID);
}

/** 수명을 다한 나무가 고목으로 일어선다 */
export function awaken(s: BattleState, tree: UnitState): UnitState | null {
  if (s.units.filter((x) => x.defId === WOKE_ID && x.controller === 'player' && x.hp > 0 && x.expireAt !== undefined).length >= WOKE_MAX) return null;
  const u = spawnUnit(s, WOKE_ID, 'player', 'player', { ...tree.pos });
  if (!u) return null;
  u.expireAt = s.time + WOKE_LIFE;
  u.facing = tree.turretAngle;
  s.ruWoke = (s.ruWoke ?? 0) + 1;
  emit(s, 'ring', u.pos, '#8fd468', { life: 0.8, size: 110 });
  emit(s, 'debris', u.pos, '#6a5236', { count: 16, speed: 120, life: 0.8, size: 3 });
  emit(s, 'spark', u.pos, '#ffc24a', { count: 12, speed: 90, life: 0.8, size: 2.6, dir: -Math.PI / 2, spread: 1.4 });
  addShake(s, 0.12);
  sound(s, 'boomSmall', u.pos);
  return u;
}

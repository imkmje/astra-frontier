/**
 * 5.176 외전 「봉화 이어달리기」의 규칙 (MissionDef.torch, 목표 'torch').
 * - 봉화(relic 'hearth')를 정해진 차례대로 하나씩 켠다. 차례는 전투를 시작할 때 정해져 판마다 다르다.
 * - 지금 차례인 봉화만 켤 수 있다. 한 번 켠 봉화는 꺼지지 않는다.
 * - 남은 시간은 start 초에서 시작해 봉화를 켤 때마다 늘어난다 (cap 까지만). 0이 되면 진다.
 *   늘어나는 초 = add + 다음 봉화까지 걸어가는 데 걸리는 초 (걸음이 느린 사령관은 그만큼 더 받는다)
 * - 차례가 바뀌면 그 봉화에서 가장 가까운 출현점에서 훼방꾼이 달려온다. 켤수록 많아진다.
 */
import type { BattleCtx } from './combat';
import { unitById } from '../data/roster';
import { gain } from './economy';
import { sound } from './fx';
import { josa } from './josa';
import { radio, radioOnce } from './radio';
import { rand } from './rng';
import { spawnUnit } from './spawn';
import type { BattleState, Id, MapPointDef, Vec2 } from './types';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
/** 다음 봉화까지의 거리: 너무 붙거나 너무 멀지 않게 (안 되면 가장 알맞은 것) */
const HOP_MIN = 850, HOP_MAX = 1500;

export const torchPoints = (ctx: BattleCtx): MapPointDef[] => ctx.mission.map.points.filter((p) => p.relic === 'hearth');
/** 지금 켤 봉화 / 그다음 봉화 */
export const torchNow = (s: BattleState, ctx: BattleCtx, ahead = 0): MapPointDef | null => {
  const id = s.torch?.order[s.torch.lit + ahead];
  return id ? ctx.pointDefs.get(id) ?? null : null;
};
/** 아직 차례가 아니거나 이미 켠 봉화는 점령할 수 없다 */
export const torchLocked = (s: BattleState, ctx: BattleCtx, id: Id): boolean =>
  !!ctx.mission.torch && ctx.pointDefs.get(id)?.relic === 'hearth' && torchNow(s, ctx)?.id !== id;
export const torchLeft = (s: BattleState, ctx: BattleCtx): number => Math.max(0, (s.torch?.until ?? ctx.mission.torch?.start ?? 0) - s.time);

/** 부대의 걸음: 뽑을 수 있는 병력의 평균 (너무 빠르거나 느리게 치지 않는다) */
function pace(s: BattleState): number {
  const v = s.buildable.map((id) => unitById.get(id)?.stats.moveSpeed ?? 0).filter((x) => x > 0);
  return Math.max(38, Math.min(62, v.length ? v.reduce((a, b) => a + b, 0) / v.length : 50));
}

/** 켜는 차례: 기지 가까운 곳에서 시작해, 앞 봉화에서 알맞게 떨어진 것 가운데 하나씩 고른다 */
function pickOrder(s: BattleState, ctx: BattleCtx, need: number): Id[] {
  const left = torchPoints(ctx), out: Id[] = [];
  let at = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: 0 };
  while (out.length < need && left.length) {
    const gap = (p: MapPointDef) => { const d = Math.sqrt(d2(p.pos, at)); return d < HOP_MIN ? HOP_MIN - d : d > HOP_MAX ? d - HOP_MAX : 0; };
    const ok = left.filter((p) => gap(p) === 0);
    const p = ok.length ? ok[Math.floor(rand(s) * ok.length)] : [...left].sort((a, b) => gap(a) - gap(b))[0];
    out.push(p.id); left.splice(left.indexOf(p), 1); at = p.pos;
  }
  return out;
}

/** 훼방꾼: 가장 가까운 출현점에서 달려온다. 앞 봉화에 남아 있던 적도 따라온다 */
function sendFoes(s: BattleState, ctx: BattleCtx, p: MapPointDef, stage: number): void {
  const team = ctx.mission.torch!.foes[Math.min(stage, ctx.mission.torch!.foes.length - 1)];
  const from = ctx.mission.map.points.filter((q) => q.kind === 'spawn').sort((a, b) => d2(a.pos, p.pos) - d2(b.pos, p.pos))[0];
  let i = 0;
  if (from) for (const g of team) for (let k = 0; k < g.count; k++, i++) {
    spawnUnit(s, g.unitId, 'enemy', 'enemyAI', { x: from.pos.x + ((i % 5) - 2) * 24, y: from.pos.y + (Math.floor(i / 5) - 1) * 24 }, { type: 'advance', pointId: p.id });
  }
  const old = s.torch!.lit > 0 ? ctx.pointDefs.get(s.torch!.order[s.torch!.lit - 1]) : null;
  for (const u of s.units) if (old && u.side === 'enemy' && u.hp > 0 && u.stats.moveSpeed > 0 && u.order.type === 'advance' && u.order.pointId === old.id) { u.order = { type: 'advance', pointId: p.id }; u.path = undefined; }
}

export function updateTorch(s: BattleState, ctx: BattleCtx): void {
  const def = ctx.mission.torch;
  if (!def || s.outcome !== 'running') return;
  if (!s.torch) {
    s.torch = { order: pickOrder(s, ctx, def.need), lit: 0, until: s.time + def.start, low: def.start };
    sendFoes(s, ctx, torchNow(s, ctx)!, 0);
  }
  const t = s.torch, now = torchNow(s, ctx);
  if (now && s.points[now.id]?.owner === 'player') {
    t.lit++;
    const next = torchNow(s, ctx);
    gain(s, 'salvage', def.reward, now.pos, `봉화 +${def.reward}`);
    if (!next) return;
    const had = t.until - s.time;
    t.until = s.time + Math.min(def.cap, had + def.add + Math.sqrt(d2(now.pos, next.pos)) / pace(s));
    sound(s, 'ready');
    const more = Math.round(t.until - s.time - had);
    radio(s, '관제', `${josa(now.label ?? '봉화', '을/를')} 켰습니다. ${more > 0 ? `${more}초가 늘었습니다. ` : ''}다음은 ${next.label ?? '봉화'}입니다.`, 'good');
    sendFoes(s, ctx, next, t.lit);
  }
  const left = t.until - s.time;
  t.low = Math.min(t.low, left);
  if (left <= 15) radioOnce(s, `torch15:${t.lit}`, '하나', '연료가 15초 치밖에 안 남았대요! 얼른 불을 켜 줘요!', 'warn');
  if (left <= 0) {
    s.outcome = 'defeat';
    s.endReason = `수송선의 연료가 다 떨어졌습니다 (켠 봉화 ${t.lit}/${def.need})`;
  }
}

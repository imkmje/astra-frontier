/**
 * 자재 경제.
 *
 * 자재가 들어오는 길 (넷)
 *  1. 기지 보급   : 미션마다 정해진 초당 수급 (기본 5/초)
 *  2. 자재 광맥   : 점령하면 초당 수급. 에테르 노드처럼 적이 다시 빼앗을 수 있다
 *  3. 잔해 회수   : 적이 죽은 자리에 잔해가 떨어진다. 아군이 근처(70px)를 지나가면 저절로 줍는다. 30초 뒤 사라짐.
 *                   기지 근처(방어포 사거리)에 떨어진 잔해는 기지가 바로 끌어온다
 *  4. 공세 격퇴 보급 : 공세 하나를 끝까지 막으면 한 번에 지급 (적 수에 비례, 최대 150)
 *
 * '채굴기 증설'(alloyIncome)은 1·2 에 곱해진다. 3·4 는 싸운 만큼 받는 몫이라 배율을 걸지 않는다.
 */
import type { BattleCtx } from './combat';
import { emit } from './fx';
import { resolveGlobal } from './stats';
import type { BattleState, UnitDef, Vec2, WaveDef } from './types';

const SALVAGE_LIFE = 30;
const PICKUP = 70;
const MAX_SALVAGE = 120;
const BASE_PULL = 230;

/** 적 1기의 잔해 값: 데이터에 적힌 자재 현상금, 없으면 체력 15당 1 (최소 2) */
export function salvageValue(def: UnitDef | undefined): number {
  if (!def) return 0;
  return def.bounty?.alloy ?? Math.max(2, Math.round(def.stats.maxHp / 15));
}

export function dropSalvage(s: BattleState, ctx: BattleCtx, pos: Vec2, amount: number): void {
  if (amount <= 0) return;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (base && (pos.x - base.pos.x) ** 2 + (pos.y - base.pos.y) ** 2 <= BASE_PULL * BASE_PULL) {
    gain(s, 'salvage', amount, pos);
    return;
  }
  if (s.salvage.length >= MAX_SALVAGE) {
    // 너무 많이 쌓이면 가장 오래된 것을 지금 위치에 합친다
    const old = s.salvage.shift()!;
    amount += old.amount;
  }
  s.salvage.push({ pos: { x: pos.x, y: pos.y }, amount, until: s.time + SALVAGE_LIFE });
}

export function updateSalvage(s: BattleState): void {
  if (!s.salvage.length) return;
  const pickers = s.units.filter((u) => u.side === 'player' && u.hp > 0);
  s.salvage = s.salvage.filter((g) => {
    if (g.until <= s.time) return false;
    for (const u of pickers) {
      const r = PICKUP + u.radius;
      if ((u.pos.x - g.pos.x) ** 2 + (u.pos.y - g.pos.y) ** 2 <= r * r) {
        gain(s, 'salvage', g.amount, g.pos);
        emit(s, 'ember', g.pos, '#c9d4df', { count: 3, speed: 50, life: 0.5, size: 2 });
        return false;
      }
    }
    return true;
  });
}

/** 공세 격퇴 보급: 적 수 × 2 + 20, 최대 150 */
export function waveClearBonus(w: WaveDef): number {
  const n = w.groups.reduce((a, g) => a + g.count, 0);
  return Math.min(150, 20 + n * 2);
}

export function grantWaveClear(s: BattleState, ctx: BattleCtx, w: WaveDef): void {
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  gain(s, 'waves', waveClearBonus(w), base?.pos ?? null, `공세 격퇴 보급 +${waveClearBonus(w)}`);
}

/** 아군 소유 자재 광맥의 초당 수급 합 (배율 전) */
export function nodeAlloyRaw(s: BattleState, ctx: BattleCtx): number {
  let sum = 0;
  for (const p of ctx.mission.map.points) {
    if (p.kind === 'alloyNode' && s.points[p.id]?.owner === 'player') sum += p.alloyPerSecond ?? 0;
  }
  return sum;
}

/** 지금 초당 자재 수급 (기지 + 광맥, 채굴기 증설 반영) */
export function alloyPerSecond(s: BattleState, ctx: BattleCtx): { base: number; nodes: number; total: number } {
  const mul = resolveGlobal('alloyIncome', 1, s.modifiers.player);
  const base = ctx.mission.baseAlloyPerSecond * mul;
  const nodes = nodeAlloyRaw(s, ctx) * mul;
  return { base, nodes, total: base + nodes };
}

/** 매 틱: 기지·광맥 수급 */
export function updateAlloyIncome(s: BattleState, ctx: BattleCtx, dt: number): void {
  const r = alloyPerSecond(s, ctx);
  s.resources.alloy += r.total * dt;
  s.earned.base += r.base * dt;
  s.earned.nodes += r.nodes * dt;
}

/** 5.1.3 AI 아군도 잔해·공세 격퇴 보급의 이만큼을 따로 받는다 (플레이어 몫은 그대로) */
export const ALLY_GAIN_SHARE = 0.6;

export function gain(s: BattleState, kind: 'salvage' | 'waves', amount: number, pos: Vec2 | null, text?: string): void {
  s.resources.alloy += amount;
  s.earned[kind] += amount;
  if (s.ally) s.ally.alloy += amount * ALLY_GAIN_SHARE;
  if (pos) {
    s.floatTexts.push({ pos: { x: pos.x, y: pos.y }, text: text ?? `+${amount}`, age: 0, big: !!text });
    if (s.floatTexts.length > 40) s.floatTexts.shift();
  }
}

/** 떠오르는 숫자 나이 먹이기 (게임 시간 기준) */
export function updateFloatTexts(s: BattleState, dt: number): void {
  if (!s.floatTexts.length) return;
  for (const f of s.floatTexts) f.age += dt;
  s.floatTexts = s.floatTexts.filter((f) => f.age < (f.big ? 2.5 : 1.2));
}

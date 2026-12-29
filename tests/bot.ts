/**
 * 시험·밸런스용 봇: 실제 플레이어처럼 자동 생산·자동 스킬을 모두 켜고,
 * 10초마다 병력을 지금 목표 지점(없으면 기지 앞)으로 공격 이동시킨다.
 * 3.0.2: 사령관 고유 장치도 쓴다 (생체량 변이·거대 주포·강하 신호기·공성 모드). BotRun.noMechanic 으로 끌 수 있다.
 * 화면 없이 엔진만 돌린다.
 */
import { missions } from '../src/data/registry';
import { commandMove, createBattle, step } from '../src/engine/simulation';
import { mechanicOf, toggleSiege } from '../src/engine/mechanics';
import { autoUnsiege, planMechanic } from '../src/engine/mechanicAI';
import { aiUlt, ultReady } from '../src/engine/ultimate';
import { commandDodge, pendingStrikes } from '../src/engine/dodge';
import { aiHeroRecall } from '../src/engine/hero';
import { darkMirrors, looseHolds } from '../src/engine/fieldWorks';
import { haulPlan, isLootTrain } from '../src/engine/haulAI';
import { holdKeepers, raceSpot } from '../src/engine/race';
import { pushSpot } from '../src/engine/push';
import { torchNow } from '../src/engine/torch';
import { escapeSpot, interceptSpot, stillSpot } from '../src/engine/interceptAI';
import { bossRushInfo, chaseInfo, escapeLeft } from '../src/engine/goals';
import { unitById } from '../src/data/registry';
import type { BattleState, Difficulty } from '../src/engine/types';
import type { BattleCtx } from '../src/engine/combat';

export interface BotRun {
  missionId: string;
  main: string;
  deputy: string;
  level?: number;
  difficulty?: Difficulty;
  seed?: number;
  research?: Record<string, number>;
  unlockAll?: boolean;
  /** 고유 장치를 쓰지 않는다 (예전 봇과 비교용) */
  noMechanic?: boolean;
  /** 5.168 협동할 AI 아군 사령관과 레벨 */
  ally?: string;
  allyLevel?: number;
  /** 출격 보급품 id (등급이 붙을 수 있다) */
  supplies?: string[];
  /** 5.181 전투 업그레이드를 자동으로 산다. 난이도를 잴 때는 꼭 켠다 (끄고 재면 실제보다 훨씬 어렵게 나온다) */
  upgrade?: boolean;
}

export function startBot(r: BotRun): { s: BattleState; ctx: BattleCtx } {
  const mission = missions.find((m) => m.id === r.missionId);
  if (!mission) throw new Error(`미션 없음: ${r.missionId}`);
  const { state: s, ctx } = createBattle({
    mission, loadout: { mainCommanderId: r.main, deputyId: r.deputy, ...(r.ally ? { allyId: r.ally } : {}) }, theme: { player: '#4fd1e8', enemy: '#ff5c5c' },
    commanderLevel: r.level ?? 1, difficulty: r.difficulty ?? 'normal', seed: r.seed, research: r.research, unlockAll: r.unlockAll, supplies: r.supplies, allyLevel: r.allyLevel,
  });
  s.auto.produceSet = [...s.buildable];
  s.auto.skillSet = s.skills.map((k) => k.skillId);
  if (r.upgrade) s.auto.upgrade = true;
  return { s, ctx };
}

/** 5.126 막기 목표에서 설 자리 (AI 아군과 같은 규칙) */
function holdSpot(s: BattleState, ctx: BattleCtx) {
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  if (!mine.length) return null;
  const c = { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length };
  const at = interceptSpot(s, ctx, c);
  return at && (at.kind !== 'still' || mine.length >= 6) ? (at.kind === 'still' ? stillSpot(s, ctx, at.pos, mine) : at.pos) : null;
}

function orderTarget(s: BattleState, ctx: BattleCtx) {
  const obj = ctx.mission.objectives[s.objectiveIndex];
  // 5.47 문의 힘이 빠지는 중이면 빼앗긴 자리부터 되찾는다 (5.180 게임의 단추와 같은 규칙)
  if (s.fw?.hold !== undefined && (s.fw.held ?? 0) < (s.fw.need ?? 0)) {
    const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0), at = looseHolds(s, ctx.mission);
    if (mine.length && at.length) {
      const cx = mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, cy = mine.reduce((a, u) => a + u.pos.y, 0) / mine.length;
      return at.sort((a, b) => Math.hypot(a.pos.x - cx, a.pos.y - cy) - Math.hypot(b.pos.x - cx, b.pos.y - cy))[0].pos;
    }
  }
  if (obj?.type === 'giveBack') {
    const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0), at = darkMirrors(s, ctx.mission);
    if (mine.length && at.length) { const cx = mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, cy = mine.reduce((a, u) => a + u.pos.y, 0) / mine.length; return at.sort((a, b) => Math.hypot(a.pos.x - cx, a.pos.y - cy) - Math.hypot(b.pos.x - cx, b.pos.y - cy))[0].pos; }
  }
  // 철수: 철수 지점으로 / 추격: 표적(아직 안 나왔으면 출구) / 보스 연전: 나와 있는 보스
  if (obj?.type === 'escape') return escapeSpot(s, ctx, obj.zone.pos, escapeLeft(s, obj), s.units.filter((u) => u.controller === 'player' && u.hp > 0));
  if (obj?.type === 'chase') {
    const c = chaseInfo(s, ctx, obj);
    if (c.unit) return c.unit.pos;
    if (c.wait) return c.wait;
  }
  if (obj?.type === 'haul') { const at = haulPlan(s, ctx, s.units.filter((u) => u.controller === 'player' && u.hp > 0))?.spot; if (at) return at; }
  if (obj?.type === 'race') { const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0), b = ctx.mission.map.points[0].pos; const at = raceSpot(s, ctx, mine.length ? { x: mine.reduce((a, u) => a + u.pos.x, 0) / mine.length, y: mine.reduce((a, u) => a + u.pos.y, 0) / mine.length } : b); if (at) return at.pos; }
  if (obj?.type === 'torch') { const at = torchNow(s, ctx); if (at) return at.pos; }
  if (obj?.type === 'push') { const at = pushSpot(s, ctx); if (at) return at; }
  if (obj?.type === 'intercept') { const at = holdSpot(s, ctx); if (at) return at; }
  if (obj?.type === 'bossRush') {
    const b = bossRushInfo(s, obj).boss;
    if (b) return stillSpot(s, ctx, b.pos, s.units.filter((u) => u.controller === 'player' && u.hp > 0));
  }
  // (4.14) 호송: 수송대가 다음에 갈 길목으로 앞서 간다
  if (obj?.type === 'escort' && ctx.mission.convoy) {
    const path = ctx.mission.map.paths.find((x) => x.id === ctx.mission.convoy!.pathId);
    const nid = path?.points[Math.min(path.points.length - 1, s.convoy?.index ?? 1)];
    const np = nid ? ctx.mission.map.points.find((x) => x.id === nid) : null;
    if (np) return np.pos;
  }
  // (4.14) 수송대가 닿은 뒤에는 수송대 곁을 지킨다
  if (s.convoy?.arrived) {
    const cv = s.units.find((u) => u.uid === s.convoy!.uid);
    if (cv) return cv.pos;
  }
  const id = obj && 'pointId' in obj ? obj.pointId : null;
  const p = id ? ctx.mission.map.points.find((x) => x.id === id) : null;
  if (p) return p.pos;
  const base = ctx.mission.map.points.find((x) => x.kind === 'playerBase');
  return base ? { x: base.pos.x + 160, y: base.pos.y } : { x: 0, y: 0 };
}

/** 기지 근처의 적 수 (3.13: 사람처럼 기지가 맞으면 돌아가 지킨다) */
function baseThreat(s: BattleState, ctx: BattleCtx): { pos: { x: number; y: number }; n: number } | null {
  const base = ctx.mission.map.points.find((x) => x.kind === 'playerBase');
  if (!base) return null;
  const r = base.radius + 420;
  // 길목이 기지 곁이면 기지로 물러서지 않고 길목에서 막는다
  const hold = holdSpot(s, ctx);
  if (hold && (hold.x - base.pos.x) ** 2 + (hold.y - base.pos.y) ** 2 < r * r) return null;
  const haul = ctx.mission.objectives[s.objectiveIndex]?.type === 'haul';
  const n = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !(haul && isLootTrain(ctx, e)) && (e.pos.x - base.pos.x) ** 2 + (e.pos.y - base.pos.y) ** 2 < r * r).length;
  return { pos: base.pos, n };
}

/**
 * seconds 동안 진행. 10초마다 목표로 공격 이동.
 * 3.13: 3초마다 기지 근처 적이 4기 이상이면 병력을 기지로 돌린다(적이 2기 이하로 줄면 다시 목표로).
 */
export function runBot(s: BattleState, ctx: BattleCtx, seconds: number, opts: { noMechanic?: boolean; noDefend?: boolean; noDodge?: boolean; useUlt?: boolean } = {}): void {
  const steps = Math.round(seconds * 30);
  let defending = false;
  for (let i = 0; i < steps && s.outcome === 'running'; i++) {
    // 5.132 붉은 예고 원을 보고 1초쯤 뒤 [피하기]를 누른다. 피하는 동안에는 다른 이동 명령을 내리지 않는다
    const strikes = opts.noDodge ? [] : pendingStrikes(s);
    if (strikes.some((k) => k.fx.elapsed >= 1)) commandDodge(s, ctx);
    const dodging = strikes.length > 0 && s.units.some((u) => u.dodge && u.controller === 'player');
    if (!opts.noDefend && !dodging && i % 90 === 45) {
      const th = baseThreat(s, ctx);
      const want = !!th && (defending ? th.n > 2 : th.n >= 4);
      if (want !== defending) {
        defending = want;
        const uids = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !(u.siegeState !== 'mobile' && enemyNear(s, u, 340))).map((u) => u.uid);
        commandMove(s, uids, defending ? th!.pos : orderTarget(s, ctx), true);
      }
    }
    // 움직이는 표적(추격·보스)은 2초마다 다시 쫓는다
    if (!dodging && (i % 300 === 0 || (i % 60 === 0 && movingGoal(s, ctx))) && !defending) {
      // 공성 전개 중이고 적이 가까우면 그대로 둔다 (이동 명령은 전개를 풀어 버린다)
      const uids = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && !(u.siegeState !== 'mobile' && enemyNear(s, u, 340))).map((u) => u.uid);
      const keep = holdKeepers(s, ctx, s.units.filter((u) => u.controller === 'player' && u.hp > 0));
      commandMove(s, uids.filter((id) => !keep.has(id)), orderTarget(s, ctx), true);
      // 5.128 보급품 챙기기: 일부는 상자를 주우러 간다
      for (const p of haulPlan(s, ctx, s.units.filter((u) => u.controller === 'player' && u.hp > 0))?.pickers ?? []) commandMove(s, [p.unit.uid], p.pos, true);
    }
    if (!opts.noMechanic && i % 30 === 15) useMechanic(s, ctx);
    // (4.82) 영웅 귀환: AI 아군과 같은 규칙
    if (!opts.noDefend && i % 30 === 25) aiHeroRecall(s, ctx, 'player');
    // (4.53) 궁극기: 게이지가 차 있으면 AI 아군과 같은 규칙으로 쓴다
    if (opts.useUlt && i % 30 === 20 && ultReady(s, 'player')) aiUlt(s, ctx, 'player');
    step(s, ctx);
  }
}

/** 지금 목표가 움직이는 표적을 쫓는 것인가 */
function movingGoal(s: BattleState, ctx: BattleCtx): boolean {
  const t = ctx.mission.objectives[s.objectiveIndex]?.type;
  return t === 'chase' || t === 'bossRush' || t === 'escape' || t === 'haul' || t === 'push' || t === 'torch';
}

const enemyNear = (s: BattleState, u: { pos: { x: number; y: number } }, r: number) =>
  s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (e.pos.x - u.pos.x) ** 2 + (e.pos.y - u.pos.y) ** 2 < r * r);

/** 1초마다: 고유 장치 (3.9: AI 아군과 같은 규칙 engine/mechanicAI.ts). 공성 모드만 여기서 */
function useMechanic(s: BattleState, ctx: BattleCtx): void {
  const m = mechanicOf(s);
  if (!m) return;
  if (m.type === 'siegeMode') {
    // 적이 사거리 근처에 오면 전개
    const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
    const ready = mine.filter((u) => u.siegeState === 'mobile' && unitById.get(u.defId)?.siege && enemyNear(s, u, u.stats.attackRange + 60));
    if (ready.length) toggleSiege(s, ready.map((u) => u.uid));
    // (5.1.2) 자동 공성과 같은 규칙으로 푼다 (전에는 풀지 않아 포대가 첫 교전 자리에 끝까지 남았다)
    autoUnsiege(s, mine, 'player');
    return;
  }
  planMechanic(s, ctx, 'player');
}

/** 상태가 망가지지 않았는지: 숫자가 NaN/무한이 아닌지 */
export function findBroken(s: BattleState): string | null {
  const bad = (n: number) => !Number.isFinite(n);
  if (bad(s.resources.alloy) || bad(s.resources.ether)) return `자원 ${JSON.stringify(s.resources)}`;
  for (const u of s.units) {
    if (bad(u.pos.x) || bad(u.pos.y) || bad(u.hp)) return `유닛 ${u.defId} pos=${u.pos.x},${u.pos.y} hp=${u.hp}`;
  }
  return null;
}

/** 비교용 요약 */
export const digest = (s: BattleState) => JSON.stringify({
  t: s.time.toFixed(3), o: s.outcome, k: s.kills, a: s.resources.alloy.toFixed(3), e: s.resources.ether.toFixed(3),
  n: s.units.length, r: s.rngState, hp: s.units.reduce((a, u) => a + u.hp, 0).toFixed(3),
});

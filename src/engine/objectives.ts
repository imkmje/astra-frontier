/**
 * 미션 진행: 지점 점령, 순차 목표, 승패, 전투 중 업그레이드.
 *
 * 점령 규칙 (중계탑·에테르 노드)
 * - 반경 안에 아군만 있으면 아군 쪽으로, 적만 있으면 적 쪽으로 게이지가 움직인다. 둘 다 있으면 멈춘다(교전 중).
 * - 게이지 -1(적 소유) ~ +1(아군 소유). 반대편 끝에 닿아야 소유가 넘어가고, 0 을 지나면 중립이 된다.
 * - 아군이 가진 에테르 노드는 초당 에테르를, 자재 광맥은 초당 자재를 준다 (economy.ts).
 *
 * 목표는 데이터에 적힌 순서대로 하나씩 진행한다. 마지막 목표를 끝내면 승리.
 */
import { heldBy, raceFlags } from './race';
import { PUSH_CAP } from './push';
import { haulName } from './sideOps';
import { battleUpgrades, commanderById, unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import { emit, sound } from './fx';
import { bossRushInfo, chaseInfo, escapeLeft, evacWaiting, goalDone, heroRequired } from './goals';
import { relicEtherPerSecond } from './relics';
import { torchLeft, torchLocked, torchNow } from './torch';
import { waveStartTime } from './waveTime';
import { refreshUnitStats, resolveGlobal } from './stats';
import { darkMirrors } from './fieldWorks';
import type { BattleState, BattleUpgradeDef, BonusObjectiveDef, Id, ObjectiveDef, ResourceCost, UnitState } from './types';

const CAPTURABLE = new Set(['relay', 'etherNode', 'alloyNode', 'relic']);
/** 아무도 없을 때 게이지가 소유 상태로 되돌아가는 속도(초당) */
const DRIFT = 0.05;

/** 지점 안에 있는 우리 편과 적의 수 */
function crowdAt(s: BattleState, p: { pos: { x: number; y: number }; radius: number }): { ally: number; enemy: number } {
  let ally = 0, enemy = 0;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const r = p.radius + u.radius, dx = u.pos.x - p.pos.x, dy = u.pos.y - p.pos.y;
    if (dx * dx + dy * dy > r * r) continue;
    if (u.side === 'player') { if (!isFixture(u)) ally++; } else enemy++;
  }
  return { ally, enemy };
}

/**
 * 5.195.1 자리를 지키는 병력으로 치지 않는 것: 움직이지도 싸우지도 못하는 우리 편 설치물(미로의 덫, 울림 말뚝 등).
 * 전에는 적이 칠 수 없는 덫 하나 때문에 적이 지점을 빼앗지도 떠나지도 못하고 서 있어 작전이 끝나지 않았다.
 */
function isFixture(u: UnitState): boolean {
  const def = unitById.get(u.defId);
  return !!def && def.stats.moveSpeed <= 0 && def.stats.attackDamage <= 0;
}

export function updateCapture(s: BattleState, ctx: BattleCtx, dt: number): void {
  for (const p of ctx.mission.map.points) {
    if (!CAPTURABLE.has(p.kind)) continue;
    const st = s.points[p.id];
    if (!st || torchLocked(s, ctx, p.id)) continue;
    const { ally, enemy } = crowdAt(s, p);
    const rate = dt / (p.captureTime ?? 8);
    const before = st.captureProgress;
    if (ally > 0 && enemy === 0) {
      // 많이 모일수록 빠르게, 단 최대 2배
      st.captureProgress = Math.min(1, before + rate * Math.min(2, 1 + (ally - 1) * 0.25));
    } else if (enemy > 0 && ally === 0) {
      // 봉화 이어달리기의 적은 봉화를 차지하지 않고 불만 못 붙이게 막는다
      st.captureProgress = Math.max(ctx.mission.torch && p.relic === 'hearth' ? 0 : -1, before - rate * Math.min(2, 1 + (enemy - 1) * 0.25));
    } else if (ally === 0 && enemy === 0) {
      const rest = st.owner === 'player' ? 1 : st.owner === 'enemy' ? -1 : 0;
      st.captureProgress += Math.sign(rest - before) * Math.min(Math.abs(rest - before), DRIFT * dt);
    }
    const prog = st.captureProgress;
    if (prog >= 1 && st.owner !== 'player') {
      st.owner = 'player';
      sound(s, 'captureWin');
      emit(s, 'ring', p.pos, ctx.theme.player, { life: 0.9, size: p.radius * 2.4 });
    } else if (prog <= -1 && st.owner !== 'enemy') {
      st.owner = 'enemy';
      sound(s, 'captureLose');
      emit(s, 'ring', p.pos, ctx.theme.enemy, { life: 0.9, size: p.radius * 2.4 });
    } else if ((st.owner === 'player' && prog < 0) || (st.owner === 'enemy' && prog > 0)) {
      st.owner = null; // 상대가 절반을 넘기면 중립
    }
  }
}

/** 아군 소유 에테르 노드의 초당 수급 합 */
export function nodeEtherPerSecond(s: BattleState, ctx: BattleCtx): number {
  let sum = 0;
  for (const p of ctx.mission.map.points) {
    if (p.kind === 'etherNode' && s.points[p.id]?.owner === 'player') sum += p.etherPerSecond ?? 0;
  }
  sum += relicEtherPerSecond(s, ctx);
  return sum * resolveGlobal('etherIncome', 1, s.modifiers.player);
}

/* ───────────── 목표 ───────────── */

function interceptCleared(s: BattleState, ob: Extract<ObjectiveDef, { type: 'intercept' }>): boolean {
  return ob.waveIds.every((id) => s.waveClearedAt[id] !== undefined);
}

function objectiveDone(s: BattleState, ctx: BattleCtx, ob: ObjectiveDef): boolean {
  switch (ob.type) {
    case 'capture': return s.points[ob.pointId]?.owner === 'player';
    case 'holdOut': return s.time - s.objectiveStartedAt >= ob.duration;
    case 'destroy': return (s.points[ob.pointId]?.hp ?? 1) <= 0;
    case 'intercept': return interceptCleared(s, ob);
    case 'protect': return false;
    case 'escort': return !!s.convoy?.arrived;
    case 'giveBack': return (s.fw?.given ?? 0) >= 100;
    case 'haul': return (s.haul ?? 0) >= ob.amount;
    case 'race': return (s.race?.mine ?? 0) >= (ctx.mission.race?.goal ?? Infinity);
    case 'push': return (s.push?.t ?? 0) >= 1;
    case 'torch': return (s.torch?.lit ?? 0) >= (ctx.mission.torch?.need ?? Infinity);
    case 'escape': case 'chase': case 'bossRush': return goalDone(s, ob);
  }
}

type InterceptDef = Extract<ObjectiveDef, { type: 'intercept' }>;
/** (5.121) 통과 허용 수: 표적 지휘관·작전 변수로 적의 수가 늘면 허용도 같은 비율로 는다 (99 = 사실상 제한 없음) */
export function leakLimit(s: Pick<BattleState, 'waveMods'>, ob: InterceptDef): number {
  return ob.maxLeaks >= 99 ? ob.maxLeaks : Math.round(ob.maxLeaks * Math.max(1, s.waveMods?.count ?? 1));
}
/** 목표 이름에 적힌 「8마리까지」도 실제 허용 수로 바꿔 보여 준다 */
const leakLabel = (s: BattleState, ob: InterceptDef): string => ob.label.replace(/\d+(?=(마리|대|회)까지)/, String(leakLimit(s, ob)));

export function updateObjectives(s: BattleState, ctx: BattleCtx): void {
  const obs = ctx.mission.objectives;
  if (!obs.length || s.outcome !== 'running') return;

  // 요격 목표: 허용 횟수를 넘겨 통과하면 즉시 패배 (지금 목표가 아니어도)
  for (const ob of obs) {
    if (ob.type === 'intercept' && (s.leaks[ob.id] ?? 0) > leakLimit(s, ob)) {
      s.outcome = 'defeat';
      s.endReason = `너무 많이 통과시켰습니다 (${leakLabel(s, ob)})`;
      return;
    }
  }

  // 한 틱에 여러 목표가 이미 끝나 있으면 연달아 넘긴다 (예: 순서보다 먼저 점령해 둔 중계탑)
  while (s.objectiveIndex < obs.length && objectiveDone(s, ctx, obs[s.objectiveIndex])) {
    const ob = obs[s.objectiveIndex];
    s.objectiveCompletedAt[ob.id] = s.time;
    s.objectiveIndex++;
    s.objectiveStartedAt = s.time;
    s.flash = Math.max(s.flash, 0.25);
  }
  if (s.objectiveIndex >= obs.length) s.outcome = 'victory';
}

export interface ObjectiveStatus {
  index: number;            // 0부터
  total: number;
  label: string;
  /** 0~1 진행도 (모르면 null) */
  progress: number | null;
  /** 보조 설명 (예: "통과 1/3", "남은 42초") */
  detail: string | null;
  /** 지도 위에 표시할 지점 */
  pointId: Id | null;
  /** 접힌 추적기에서도 보조 설명을 늘 보인다 (남은 시간·체력처럼 계속 봐야 하는 것) */
  pin?: boolean;
  /** 위급: 보조 설명을 붉게 */
  warn?: boolean;
  /** 5.137 깃발 싸움 점수판 */
  versus?: { mine: number; theirs: number; goal: number; late: boolean };
  /** 5.147 수레 밀기: 수레 자리(0 = 우리 쪽 끝, 1 = 상대 쪽 끝)와 둘레의 힘 */
  tug?: { t: number; mine: number; theirs: number; cap: number; late: boolean };
}

export function objectiveStatus(s: BattleState, ctx: BattleCtx): ObjectiveStatus | null {
  const st = baseStatus(s, ctx), fw = s.fw;
  // 5.47 문 붙들기: 어느 목표에서든 문의 힘을 늘 함께 보인다
  if (!st || fw?.hold === undefined) return st;
  const low = (fw.held ?? 0) < (fw.need ?? 0);
  return { ...st, pin: true, warn: st.warn || fw.hold < 30, detail: `문의 힘 ${Math.ceil(fw.hold)}%${low ? '▼' : '▲'} · 자리 ${fw.held}/${fw.need}${st.detail ? ` · ${st.detail}` : ''}` };
}

/** 요격 목표의 적이 전장에 없을 때, 다음 무리가 올 때까지 남은 초 (전장에 있거나 더 올 것이 없으면 null) */
function nextWaveIn(s: BattleState, ctx: BattleCtx, ob: InterceptDef): number | null {
  if (s.units.some((u) => u.hp > 0 && u.waveId && ob.waveIds.includes(u.waveId))) return null;
  let best: number | null = null;
  for (const w of ctx.mission.waves) {
    if (!ob.waveIds.includes(w.id) || s.waveStartedAt[w.id] !== undefined) continue;
    const at = waveStartTime(s, w);
    if (at !== null && (best === null || at < best)) best = at;
  }
  return best === null ? null : Math.max(0, Math.ceil(best - s.time));
}

const purgeFoes = (s: BattleState, ob: InterceptDef): UnitState[] => s.units.filter((u) => u.hp > 0 && u.waveId && ob.waveIds.includes(u.waveId));
const purgeBoss = (foes: UnitState[]): UnitState | null =>
  foes.reduce<UnitState | null>((b, u) => (unitById.get(u.defId)?.tags.includes('boss') && (!b || u.stats.maxHp > b.stats.maxHp) ? u : b), null);
/** 「여왕 군체 「모태」」 → 「모태」 (목표 이름에 이미 온전한 이름이 있다) */
const shortName = (name: string): string => name.match(/「[^」]+」/)?.[0] ?? name;

/** 5.173 작은 지도에 크게 표시할 표적: 보스, 없으면 마지막 셋 이하로 남은 적 (어디 있는지 찾아 헤매지 않게) */
export function purgeMarks(s: BattleState, ob: ObjectiveDef | undefined): number[] {
  if (ob?.type !== 'intercept' || ob.maxLeaks < 99) return [];
  const foes = purgeFoes(s, ob), boss = purgeBoss(foes);
  return boss ? [boss.uid] : foes.length <= 3 ? foes.map((u) => u.uid) : [];
}

/** 5.173 전멸·보스 처치 목표. 전에는 뜻 없는 「요격 0/2 · 통과 0/99」였다: 보스 체력과 남은 적을 보인다 */
function purgeStatus(s: BattleState, ctx: BattleCtx, ob: InterceptDef): Pick<ObjectiveStatus, 'progress' | 'detail' | 'pointId' | 'pin'> {
  const n = ob.waveIds.length, cleared = ob.waveIds.filter((id) => s.waveClearedAt[id] !== undefined).length;
  const foes = purgeFoes(s, ob), left = foes.length, boss = purgeBoss(foes);
  const wait = nextWaveIn(s, ctx, ob), more = n - cleared - new Set(foes.map((u) => u.waveId)).size;
  const parts: string[] = [];
  if (boss) parts.push(`${shortName(unitById.get(boss.defId)?.name ?? '보스')} 체력 ${Math.ceil((boss.hp / boss.stats.maxHp) * 100)}%`);
  if (left > (boss ? 1 : 0)) parts.push(`${boss ? '다른 ' : '남은 '}적 ${left - (boss ? 1 : 0)}기`);
  if (wait !== null) parts.push(`${wait}초 뒤 나타남`);
  else if (more > 0) parts.push(`더 올 무리 ${more}`);
  const part = boss ? 1 - boss.hp / boss.stats.maxHp : 0;
  return { progress: Math.min(1, (cleared + part) / n), detail: parts.join(' · ') || null, pointId: null, pin: true };
}

function baseStatus(s: BattleState, ctx: BattleCtx): ObjectiveStatus | null {
  const obs = ctx.mission.objectives;
  if (!obs.length) return null;
  const i = Math.min(s.objectiveIndex, obs.length - 1);
  const ob = obs[i];
  const base = { index: i, total: obs.length, label: ob.label };
  switch (ob.type) {
    case 'capture': {
      const st = s.points[ob.pointId];
      const prog = st ? (st.captureProgress + 1) / 2 : 0;
      const p = ctx.pointDefs.get(ob.pointId), c = p ? crowdAt(s, p) : { ally: 0, enemy: 0 };
      // 5.173 왜 안 차는지 말해 준다: 적이 한 기라도 안에 있으면 점령이 멈춘다
      const stuck = c.ally > 0 && c.enemy > 0;
      const detail = stuck ? `안에 적이 ${c.enemy}기 있어 점령이 멈췄습니다` : c.ally > 0 ? `점령하는 중 ${Math.round(prog * 100)}%` : st?.owner === 'enemy' ? '적이 차지한 곳입니다. 병력을 보내세요' : '병력을 보내 점령하세요';
      return { ...base, progress: prog, detail, pin: c.ally > 0, warn: stuck, pointId: ob.pointId };
    }
    case 'holdOut': {
      const left = Math.max(0, ob.duration - (s.time - s.objectiveStartedAt));
      return { ...base, progress: 1 - left / ob.duration, detail: `남은 ${Math.ceil(left)}초`, pin: true, pointId: ob.pointId ?? null };
    }
    case 'giveBack': {
      const v = s.fw?.given ?? 0, dark = darkMirrors(s, ctx.mission), n = ctx.mission.giveBack?.pointIds.length ?? 1;
      return { ...base, progress: v / 100, pin: true, warn: !s.fw?.calm && dark.length === n, pointId: dark[0]?.id ?? ob.pointId ?? null, detail: s.fw?.calm ? `돌려준 빛 ${Math.floor(v)}% · 해가 깨어나는 중` : `돌려준 빛 ${Math.floor(v)}% · 켠 거울탑 ${n - dark.length}/${n}` };
    }
    case 'destroy': {
      const st = s.points[ob.pointId];
      const max = ctx.pointDefs.get(ob.pointId)?.hp ?? 1;
      const hp = Math.max(0, st?.hp ?? 0);
      return { ...base, progress: 1 - hp / max, detail: `남은 내구도 ${Math.ceil((hp / max) * 100)}%`, pointId: ob.pointId };
    }
    case 'intercept': {
      if (ob.maxLeaks >= 99) return { ...base, ...purgeStatus(s, ctx, ob) };
      const cleared = ob.waveIds.filter((id) => s.waveClearedAt[id] !== undefined).length, leaks = s.leaks[ob.id] ?? 0, lim = leakLimit(s, ob);
      const wait = nextWaveIn(s, ctx, ob);
      return {
        ...base, label: leakLabel(s, ob), progress: cleared / ob.waveIds.length,
        pin: true, warn: leaks >= lim * 0.75, pointId: null,
        detail: `막은 무리 ${cleared}/${ob.waveIds.length} · 통과 ${leaks}/${lim}${wait === null ? '' : ` · 다음 ${wait}초 뒤`}`,
      };
    }
    case 'protect':
      return { ...base, progress: null, detail: null, pointId: ob.pointId };
    case 'race': {
      const goal = ctx.mission.race?.goal ?? 1, r = s.race, mine = Math.floor(r?.mine ?? 0), theirs = Math.floor(r?.theirs ?? 0);
      return { ...base, progress: null, detail: `깃발 우리 ${heldBy(s, ctx, 'player')} · 상대 ${heldBy(s, ctx, 'enemy')} (모두 ${raceFlags(ctx).length}개)${r?.late ? ' · 점수 두 배' : ''}`, pointId: null, pin: true, warn: theirs > mine + 10, versus: { mine, theirs, goal, late: !!r?.late } };
    }
    case 'torch': {
      const need = ctx.mission.torch?.need ?? 1, lit = s.torch?.lit ?? 0, now = torchNow(s, ctx), next = torchNow(s, ctx, 1), left = torchLeft(s, ctx);
      return { ...base, label: now ? `${now.label} 켜기` : ob.label, progress: lit / need, pointId: now?.id ?? null, pin: true, warn: left <= 15,
        detail: `남은 ${Math.ceil(left)}초 · 켠 봉화 ${lit}/${need}${next ? ` · 그다음 ${(next.label ?? '').replace(/ 봉화$/, '')}` : ' · 마지막 봉화'}` };
    }
    case 'push': {
      const p = s.push, t = p?.t ?? 0.5, mine = p?.mine ?? 0, theirs = p?.theirs ?? 0;
      const how = mine > theirs ? '밀고 있습니다' : mine < theirs ? '밀리고 있습니다' : mine ? '팽팽합니다' : '아무도 밀지 않습니다';
      return { ...base, progress: null, detail: `수레 곁 우리 ${mine} · 상대 ${theirs} · ${how}${p?.late ? ' · 두 배로 빨리' : ''}`, pointId: null, pin: true, warn: t < 0.3 || mine < theirs, tug: { t, mine, theirs, cap: PUSH_CAP, late: !!p?.late } };
    }
    case 'haul': {
      const got = s.haul ?? 0;
      const lim = ctx.mission.timeLimit;
      const left = lim ? ` · 남은 ${Math.max(0, Math.ceil(lim - s.time))}초` : '';
      return { ...base, progress: Math.min(1, got / ob.amount), detail: `챙긴 ${haulName(ctx)} ${got}/${ob.amount}${left}`, pointId: null };
    }
    case 'escape': {
      const got = s.escape?.obId === ob.id ? s.escape.count : 0;
      const left = Math.max(0, escapeLeft(s, ob));
      const hero = heroRequired(s, ob) ? (s.escape?.obId === ob.id && s.escape.heroOut ? ' · 사령관 철수 완료' : ' · 사령관도 철수해야 함') : '';
      return {
        ...base, progress: Math.min(1, got / Math.max(1, ob.need)), pointId: null, pin: true, warn: left <= 15,
        detail: `철수 ${Math.min(got, ob.need)}/${ob.need}${got < ob.need ? ` · 전장에 ${evacWaiting(s)}기` : ''}${hero} · 남은 ${Math.ceil(left)}초`,
      };
    }
    case 'chase': {
      const c = chaseInfo(s, ctx, ob);
      const exitId = ctx.mission.map.paths.find((p) => p.id === ob.pathId)?.points.slice(-1)[0] ?? null;
      if (!c.unit) {
        const done = s.chase?.obId === ob.id && s.chase.down;
        return { ...base, progress: done ? 1 : 0, pointId: exitId, pin: true, detail: done ? '표적 격파' : `표적이 ${Math.ceil(c.spawnIn)}초 뒤 나타남` };
      }
      const hp = c.unit.hp / c.unit.stats.maxHp;
      const road = c.total > 0 ? Math.round((c.remaining / c.total) * 100) : 0;
      const warn = c.eta <= (ob.warnSeconds ?? 15);
      return {
        ...base, progress: 1 - hp, pointId: exitId, pin: true, warn,
        detail: `표적 체력 ${Math.ceil(hp * 100)}% · 출구까지 ${road}% (약 ${Math.ceil(c.eta)}초)${warn ? ' · 곧 빠져나감!' : ''}`,
      };
    }
    case 'bossRush': {
      const b = bossRushInfo(s, ob);
      const n = ob.stages.length;
      const shown = Math.min(n, b.stage + 1);
      if (b.boss) {
        const hp = b.boss.hp / b.boss.stats.maxHp;
        return { ...base, progress: (b.stage + 1 - hp) / n, pointId: null, pin: true, detail: `보스 ${shown}/${n} · 체력 ${Math.ceil(hp * 100)}%${b.mending ? ` · 회복 중${healCap(b.boss)}` : ''}`, warn: b.mending };
      }
      const sp = ob.stages[b.stage]?.spawnAt;
      return {
        ...base, progress: Math.min(1, b.stage / n), pointId: typeof sp === 'string' ? sp : null, pin: true,
        detail: b.stage >= n ? `보스 ${n}/${n} 격파` : b.nextIn !== null ? `${b.stage === 0 ? '첫 보스' : '다음 보스'}까지 ${Math.ceil(b.nextIn)}초 · ${b.stage}/${n} 격파` : `보스 ${shown}/${n}`,
        warn: b.nextIn !== null && b.nextIn <= 5,
      };
    }
    case 'escort': {
      const c = s.convoy;
      const path = ctx.mission.convoy && ctx.mission.map.paths.find((p) => p.id === ctx.mission.convoy!.pathId);
      const legs = path ? path.points.length - 1 : 1;
      const done = c?.arrived ? legs : Math.max(0, (c?.index ?? 1) - 1);
      const unit = c ? s.units.find((u) => u.uid === c.uid) : undefined;
      const hp = unit ? `${ctx.mission.convoy?.words ? `${ctx.mission.convoy.words.name} 체력` : '수송대 내구도'} ${Math.round((unit.hp / unit.stats.maxHp) * 100)}%` : '';
      return { ...base, progress: done / legs, detail: c?.halted ? `적이 길을 막았습니다 · ${hp}` : c?.alone ? `호위를 기다리는 중 · ${hp}` : hp || null, pointId: path ? path.points[Math.min(path.points.length - 1, c?.index ?? 1)] : null };
    }
  }
}

/* ───────────── 보너스 목표 ───────────── */

/** 매 틱: 진행 중인 보너스 목표의 달성·실패 판정. 승패가 정해지는 순간 남은 것을 마무리 */
export function updateBonus(s: BattleState, ctx: BattleCtx): void {
  const list = ctx.mission.bonusObjectives;
  if (!list?.length) return;
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  const baseRatio = base?.hp ? (s.points[base.id]?.hp ?? 0) / base.hp : 1;
  for (const b of list) {
    if (s.bonus[b.id] !== 'active') continue;
    switch (b.type) {
      case 'holdPoints':
        if (b.pointIds.every((id) => s.points[id]?.owner === 'player')) finish(s, b, 'done');
        break;
      case 'kills':
        if (s.kills >= b.count) finish(s, b, 'done');
        break;
      case 'finishWithin':
        if (s.time > b.seconds) finish(s, b, 'failed');
        break;
      case 'baseHpAbove':
        if (baseRatio < b.ratio) finish(s, b, 'failed');
        break;
      case 'noLeaks':
        if ((s.leaks[b.objectiveId] ?? 0) > 0) finish(s, b, 'failed');
        else if (s.objectiveCompletedAt[b.objectiveId] !== undefined) finish(s, b, 'done');
        break;
      case 'haul':
        if ((s.haul ?? 0) >= b.amount) finish(s, b, 'done');
        break;
      case 'rivalUnder':
        if ((s.race?.theirs ?? 0) >= b.points) finish(s, b, 'failed');
        break;
      case 'cartAbove':
        if ((s.push?.low ?? 0.5) < b.at) finish(s, b, 'failed');
        break;
      case 'torchSpare':
        if ((s.torch?.low ?? Infinity) < b.seconds) finish(s, b, 'failed');
        break;
      case 'combo':
        if ((s.combo?.best ?? 0) >= b.count) finish(s, b, 'done');
        break;
    }
  }
  if (s.outcome === 'running') return;
  // 전투 종료: 승리면 "끝까지 지키기"류는 달성, 나머지는 실패
  for (const b of list) {
    if (s.bonus[b.id] !== 'active') continue;
    const keepUntilEnd = b.type === 'finishWithin' || b.type === 'baseHpAbove' || b.type === 'rivalUnder' || b.type === 'cartAbove' || b.type === 'torchSpare';
    finish(s, b, s.outcome === 'victory' && keepUntilEnd ? 'done' : 'failed');
  }
}

function finish(s: BattleState, b: BonusObjectiveDef, st: 'done' | 'failed'): void {
  s.bonus[b.id] = st;
  if (st === 'done') { sound(s, 'upgrade'); s.flash = Math.max(s.flash, 0.15); }
}

/** 달성한 보너스 목표 보상 합 */
export function bonusReward(s: BattleState, ctx: BattleCtx): { commanderExp: number; frontierData: number } {
  let commanderExp = 0, frontierData = 0;
  for (const b of ctx.mission.bonusObjectives ?? []) {
    if (s.bonus[b.id] !== 'done') continue;
    commanderExp += b.reward.commanderExp;
    frontierData += b.reward.frontierData;
  }
  return { commanderExp, frontierData };
}

/** 보너스 목표 진행 문구 (예: "처치 12/40") */
export function bonusProgress(s: BattleState, b: BonusObjectiveDef): string | null {
  switch (b.type) {
    case 'holdPoints': return `${b.pointIds.filter((id) => s.points[id]?.owner === 'player').length}/${b.pointIds.length}`;
    case 'kills': return `${Math.min(s.kills, b.count)}/${b.count}`;
    case 'finishWithin': {
      const left = Math.max(0, b.seconds - s.time);
      return `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} 남음`;
    }
    case 'baseHpAbove': return null;
    case 'noLeaks': return `통과 ${s.leaks[b.objectiveId] ?? 0}`;
    case 'haul': return `${Math.min(s.haul ?? 0, b.amount)}/${b.amount}`;
    case 'rivalUnder': return `상대 ${Math.floor(s.race?.theirs ?? 0)}점`;
    case 'cartAbove': return `지금까지 ${Math.round((s.push?.low ?? 0.5) * 100)}%`;
    case 'torchSpare': return s.torch ? `지금까지 ${Math.floor(s.torch.low)}초` : null;
    case 'combo': return `최고 ${Math.min(s.combo?.best ?? 0, b.count)}/${b.count}`;
  }
}

/* ───────────── 전투 업그레이드 ───────────── */

/** 이 전투에서 살 수 있는 업그레이드: 공용 + 주력 사령관 전용 */
export function availableUpgrades(s: BattleState): BattleUpgradeDef[] {
  return battleUpgrades.filter((u) => !u.commanderId || u.commanderId === s.loadout.mainCommanderId);
}

/** 연구 1 + 예약 3 */
export const MAX_UPGRADE_QUEUE = 3;

/** 이미 끝난 단계 + 연구 중·예약된 단계 수 (다음에 예약할 단계 계산용) */
export function pendingRank(s: BattleState, id: Id): number {
  return (s.battleUpgrades[id] ?? 0)
    + (s.upgradeResearch?.upgradeId === id ? 1 : 0)
    + s.upgradeQueue.filter((q) => q.upgradeId === id).length;
}

/** 다음으로 예약(또는 연구)할 단계의 비용. 최대 단계까지 다 잡혀 있으면 null */
export function upgradeCost(s: BattleState, def: BattleUpgradeDef): ResourceCost | null {
  const rank = pendingRank(s, def.id);
  return rank >= def.maxRank ? null : def.costPerRank[rank] ?? null;
}

export type UpgradeResult = { ok: true; queued: boolean } | { ok: false; reason: 'busy' | 'max' | 'alloy' | 'ether' };

/** 업그레이드 구매: 연구 중이 아니면 바로 시작, 연구 중이면 예약 (비용은 지금 냄) */
export function commandUpgrade(s: BattleState, upgradeId: Id): UpgradeResult {
  const def = battleUpgrades.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'max' };
  if (s.upgradeResearch && s.upgradeQueue.length >= MAX_UPGRADE_QUEUE) return { ok: false, reason: 'busy' };
  const cost = upgradeCost(s, def);
  if (!cost) return { ok: false, reason: 'max' };
  if (s.resources.alloy < cost.alloy) return { ok: false, reason: 'alloy' };
  if (s.resources.ether < cost.ether) return { ok: false, reason: 'ether' };
  s.resources.alloy -= cost.alloy;
  s.resources.ether -= cost.ether;
  const paid = { alloy: cost.alloy, ether: cost.ether };
  if (!s.upgradeResearch) {
    s.upgradeResearch = { upgradeId, timeLeft: def.researchTime, total: def.researchTime, paid };
    return { ok: true, queued: false };
  }
  s.upgradeQueue.push({ upgradeId, paid });
  return { ok: true, queued: true };
}

/**
 * 취소: index 0 = 연구 중인 것, 1~ = 예약. 전액 환불.
 * 같은 업그레이드의 더 높은 단계가 뒤에 예약돼 있으면 함께 취소한다 (단계 순서가 꼬이지 않도록).
 */
export function cancelUpgrade(s: BattleState, index = 0): void {
  const list = [...(s.upgradeResearch ? [s.upgradeResearch] : []), ...s.upgradeQueue];
  const target = list[index];
  if (!target) return;
  const drop = new Set<number>([index]);
  list.forEach((q, i) => { if (i > index && q.upgradeId === target.upgradeId) drop.add(i); });
  for (const i of drop) {
    s.resources.alloy += list[i].paid.alloy;
    s.resources.ether += list[i].paid.ether;
  }
  const keep = list.filter((_, i) => !drop.has(i)).map((q) => ({ upgradeId: q.upgradeId, paid: q.paid }));
  const wasResearching = !!s.upgradeResearch && !drop.has(0);
  if (wasResearching) {
    s.upgradeQueue = keep.slice(1);
  } else {
    s.upgradeResearch = null;
    s.upgradeQueue = keep;
    startNext(s);
  }
}

function startNext(s: BattleState): void {
  const next = s.upgradeQueue.shift();
  if (!next) return;
  const def = battleUpgrades.find((u) => u.id === next.upgradeId);
  if (!def) { startNext(s); return; }
  s.upgradeResearch = { upgradeId: next.upgradeId, timeLeft: def.researchTime, total: def.researchTime, paid: next.paid };
}

export function updateUpgrades(s: BattleState, ctx: BattleCtx, dt: number): void {
  const r = s.upgradeResearch;
  if (!r) return;
  r.timeLeft -= dt;
  if (r.timeLeft > 0) return;
  s.upgradeResearch = null;
  startNext(s);
  const def = battleUpgrades.find((u) => u.id === r.upgradeId);
  if (!def) return;
  s.battleUpgrades[def.id] = (s.battleUpgrades[def.id] ?? 0) + 1;
  // 랭크마다 같은 수정자를 한 벌 더 얹는다 → 이후 생산되는 유닛과 지금 유닛 모두 반영
  s.modifiers.player = [...s.modifiers.player, ...def.modifiersPerRank];
  for (const u of s.units) {
    if (u.controller !== 'player') continue;
    const ud = unitById.get(u.defId);
    if (ud) refreshUnitStats(u, ud, s.modifiers.player, s.time);
  }
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase');
  if (base) emit(s, 'ring', base.pos, ctx.theme.player, { life: 0.8, size: base.radius * 3 });
  sound(s, 'upgrade');
}

/** 주력 사령관 이름 (UI 용) */
export const mainCommanderName = (s: BattleState): string => commanderById.get(s.loadout.mainCommanderId)?.name ?? '';

/** 5.174 단계를 넘긴 보스가 회복할 수 있는 끝 (넘긴 고비가 없으면 빈 글) */
function healCap(u: UnitState | null): string {
  const ph = u?.phase ? unitById.get(u.defId)?.phases?.[u.phase - 1] : undefined;
  return ph ? ` (${Math.round(ph.belowHp * 100)}%까지)` : '';
}

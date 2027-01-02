/**
 * 자동 생산 · 자동 스킬.
 *
 * 자동 생산: 플레이어가 고른 병종들을 돌아가며 사서 생산 대기열을 2칸으로 유지한다.
 *   에테르가 드는 병종은 에테르를 30 이상 남겨 둔다 (스킬용). 단, 15초 넘게 밀린 병종은 남겨 둔 에테르까지 쓴다.
 * 자동 스킬: 0.5초마다 스킬별로 "지금 쓸 만한가"를 따져 쓴다.
 *   - 공격형(폭발·포격·지대·빔·병력 투하): 아군 근처에서 가장 빽빽한 적 무리에
 *   - 방벽·범위 버프: 교전 중인 아군 무리의 한가운데에
 *   - 회복: 다친 아군이 여럿일 때
 *   - 전역 버프: 교전 중인 아군이 5기 이상일 때
 *   - 자원 지급: 준비되면 바로
 */
import { gatherSpot } from './swap';
import { canSlip, handOf, rkDocOf } from './cards';
import { ventsOf } from './vents';
import { sleepers } from './dreams';
import { dialOf } from './sundial';
import { insideRing, moveSpot, ringOf, starsOf } from './stars';
import { skillById, unitById } from '../data/roster';
import type { BattleCtx } from './combat';
import { autoMechanic } from './mechanicAI';
import { castSkill, canCast, commandProduce, heroBoundSlot, unitCostOf } from './simulation';
import { heroDefOf, heroUnit } from './hero';
import { availableUpgrades, commandUpgrade, pendingRank, upgradeCost } from './objectives';
import type { BattleState, Effect, MechanicOwner, SkillDef, UnitState, Vec2 } from './types';
import { panFill } from './aurea';
import { roundArmed } from './tempo';
import { overlapSpot, partialSpot, refugeSpot } from './janu';
import { burstWanted, splitWanted } from './avalanche';
import { rescueTargets } from './bulkhead';
import { burstWantedHusk, shedSpot, wallSpot } from './shed';
import { flareWanted, mirrorSpot, polishWanted } from './mirror';
import { fertilizeSpot, seedSpot, transplantSpot } from './garden';
import { shareTier } from './forge';
import { axesOf } from './axes';

const AUTO_QUEUE = 2;
const ETHER_RESERVE = 30;
/** 5.149.1 에테르 병종이 이만큼(초) 밀리면 남겨 둔 에테르까지 쓴다. 전에는 에테르가 30 언저리에 머물면 에테르 병종이 끝내 나오지 않았다 */
export const HELD_MAX = 15;
const THINK_EVERY = 0.5;
/** 아군·기지에서 이 거리 안의 적만 자동 공격 대상 (멀리 막 나타난 적에 낭비하지 않도록) */
const NEAR_FRIENDLY = 520;
const ENGAGE_DIST = 260;

export function updateAutoplay(s: BattleState, ctx: BattleCtx, dt: number): void {
  const a = s.auto;
  if (a.mechanic) {
    a.mechanicTimer = (a.mechanicTimer ?? 0) - dt;
    if (a.mechanicTimer <= 0) { a.mechanicTimer = 1; autoMechanic(s, ctx); }
  }
  if (a.upgrade) {
    a.upgradeTimer = (a.upgradeTimer ?? 0) - dt;
    if (a.upgradeTimer <= 0) { a.upgradeTimer = 1; autoUpgrade(s); }
  }
  if (a.produceSet.length) autoProduce(s);
  if (a.skillSet.length) {
    a.skillTimer -= dt;
    if (a.skillTimer <= 0) {
      a.skillTimer = THINK_EVERY;
      autoCast(s, ctx);
    }
  }
}

function autoProduce(s: BattleState): void {
  const a = s.auto;
  const set = a.produceSet.filter((id) => s.buildable.includes(id));
  if (!set.length) return;
  // 차례대로 사되, 에테르가 모자란 병종은 건너뛴다 (에테르는 스킬과 같이 쓰므로).
  // 자재가 모자라면 기다린다 (싼 병종만 계속 사서 비율이 깨지지 않도록)
  let tries = 0;
  while (s.productionQueue.length < AUTO_QUEUE && tries < set.length) {
    const id = set[a.produceNext % set.length];
    const cost = unitCostOf(s, id);
    const held = a.produceHeld?.[id], reserve = held !== undefined && s.time - held >= HELD_MAX ? 0 : ETHER_RESERVE;
    const keepsReserve = cost.ether === 0 || s.resources.ether - cost.ether >= reserve;
    // (4.81.1) 에테르가 모자란 병종은 자재를 기다리지 않고 곧장 건너뛴다.
    // 전에는 자재부터 기다려, 비싼 병종(바위성채 450 등) 차례에서 에테르가 없는데도 생산이 멈춰 섰다.
    if (!keepsReserve) { if (held === undefined) (a.produceHeld ??= {})[id] = s.time; a.produceNext++; tries++; continue; }
    if (s.resources.alloy < cost.alloy) break;
    if (commandProduce(s, id).ok) { if (a.produceHeld) delete a.produceHeld[id]; a.produceNext++; tries = 0; }
    else { a.produceNext++; tries++; }
  }
}

/* ───────────── 자동 업그레이드 (4.68) ───────────── */

/** 병력 생산이 굶지 않도록 업그레이드 뒤에도 남겨 둘 자재 */
export const UPGRADE_ALLOY_RESERVE = 150;

/**
 * 연구가 비어 있을 때만 하나 산다 (예약은 하지 않는다 → 자원을 미리 묶어 두지 않음).
 * 고르는 순서: 덜 올린 업그레이드부터 고르게, 같으면 싼 것. 자재 150·에테르 30은 남긴다.
 */
export function autoUpgrade(s: BattleState): boolean {
  if (s.upgradeResearch) return false;
  const cands = availableUpgrades(s)
    .map((u) => ({ u, cost: upgradeCost(s, u), rank: pendingRank(s, u.id) }))
    .filter((c) => c.cost !== null)
    .sort((a, b) => a.rank - b.rank || (a.cost!.alloy + a.cost!.ether * 2) - (b.cost!.alloy + b.cost!.ether * 2));
  const pick = cands[0];
  if (!pick) return false;
  const c = pick.cost!;
  if (s.resources.alloy - c.alloy < UPGRADE_ALLOY_RESERVE) return false;
  if (c.ether > 0 && s.resources.ether - c.ether < ETHER_RESERVE) return false;
  return commandUpgrade(s, pick.u.id).ok;
}

/* ───────────── 자동 스킬 ───────────── */

const OFFENSIVE = new Set<Effect['kind']>(['waterFall', 'presentArms', 'blindLight', 'coolant', 'treeFall', 'maskToss', 'lasso', 'longShot', 'podDrop', 'sneeze', 'icicleFall', 'stomp', 'furrow', 'boltCall', 'boulder', 'javelin', 'boltStep', 'harpoonRain', 'twister', 'whiteNight', 'staffFall', 'volleyFire', 'gravPress', 'gravPull', 'noonFlare', 'whisper', 'damageArea', 'bombardment', 'zone', 'beam', 'spawnUnits', 'siegeVolley', 'mark', 'fear', 'tremor', 'cone', 'harpoon', 'sendBack', 'daze', 'strip', 'web', 'crescendo', 'hush', 'starHammer', 'diceThrow', 'skyFall', 'wager', 'snowDrift', 'snowLaunch', 'glare', 'ruSnare']);

function autoCast(s: BattleState, ctx: BattleCtx): void {
  const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? { x: 0, y: 0 };
  const anchors: Vec2[] = [base, ...mine.map((u) => u.pos)];

  for (let i = 0; i < s.skills.length; i++) {
    if (!s.auto.skillSet.includes(s.skills[i].skillId)) continue; // 자동으로 지정한 스킬만
    if (!canCast(s, i).ok) continue;
    const sk = skillById.get(s.skills[i].skillId);
    if (!sk) continue;
    let plan: Plan | null;
    const hh = sk.fromHero ? heroUnit(s) : null;
    if (sk.fromHero && hh && sk.effects.some((e) => e.kind === 'harpoon')) {
      // 5.14 작살 꿰기: 한 놈을 끌어온다 (planSkill 이 맡는다)
      plan = planSkill(sk, mine, foes, [hh.pos]);
    } else if (hh && sk.effects.some((e) => e.kind === 'rescue')) {
      // 5.84 업어 나르기 (마르타): 체력이 절반 아래인 아군이 둘 넘거나 하나가 곧 쓰러질 때
      const e = sk.effects.find((x) => x.kind === 'rescue')!;
      const list = e.kind === 'rescue' ? rescueTargets(s, hh, e.radius, e.count) : [];
      plan = list.filter((u) => u.hp < u.stats.maxHp * 0.5).length >= 2 || list.some((u) => u.hp < u.stats.maxHp * 0.25) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (hh && sk.effects.some((e) => e.kind === 'chop')) {
      // 5.114 장작 패기 (시구르): 도끼가 꽂혀 있으면 그 둘레, 아니면 코앞에 적이 있을 때
      const e = sk.effects.find((x) => x.kind === 'chop')!, out = axesOf(s).filter((a) => a.phase === 'set');
      const n = e.kind !== 'chop' ? 0 : foes.filter((f) => out.length ? out.some((a) => d2(f.pos, a) <= (e.radius + f.radius) ** 2) : d2(f.pos, hh.pos) <= (e.reach + 40 + f.radius) ** 2).reduce((v, f) => v + weight(f), 0);
      plan = n >= (out.length ? 2 : 1) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (sk.effects.some((e) => e.kind === 'axeRoar')) {
      // 5.114 나무꾼의 호통 (시구르): 둘레에 적이 셋 넘게 붙었을 때
      plan = hh && foes.filter((f) => d2(f.pos, hh.pos) <= (190 + f.radius) ** 2).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (hh && sk.effects.some((e) => e.kind === 'comeHere')) {
      // 5.195 이리 와 (모스): 둘레에 적이 셋 넘고 모스가 버틸 만할 때
      plan = hh.hp > hh.stats.maxHp * 0.4 && foes.filter((f) => d2(f.pos, hh.pos) <= (220 + f.radius) ** 2).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (sk.effects.some((e) => e.kind === 'gatherUp')) {
      // 5.195 불러들이기 (모스): 멀리서 크게 다친 아군이 셋 넘게 모였을 때
      const h = heroUnit(s), e = sk.effects.find((x) => x.kind === 'gatherUp')!, at = h && e.kind === 'gatherUp' ? gatherSpot(s, h, e.radius) : null;
      plan = at ? { pos: at, dir: 0 } : null;
    } else if (sk.effects.some((e) => e.kind === 'whirl')) {
      // 5.113 맴돌기 (무영): 둘레에 적이 둘 넘게 붙었을 때
      plan = hh && foes.filter((f) => d2(f.pos, hh.pos) <= (130 + f.radius) ** 2).length >= 2 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (sk.effects.some((e) => e.kind === 'maskReady')) {
      // 5.113 추임새 (무영): 싸우는 중이고 탈 바꾸기가 아직 덜 찼을 때
      plan = hh && s.mechanic.charge < 0.6 && foes.some((f) => d2(f.pos, hh.pos) <= 300 ** 2) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (hh && sk.effects.some((e) => e.kind === 'smokeRoll')) {
      // 5.112 연막 구르기 (카야): 적이 코앞까지 왔고 카야가 다쳤거나 둘 넘게 붙었을 때
      const near = foes.filter((f) => d2(f.pos, hh.pos) <= (110 + f.radius) ** 2).length;
      plan = near >= 2 || (near >= 1 && hh.hp < hh.stats.maxHp * 0.6) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (sk.fromHero && hh && sk.targeting.type === 'line') {
      // 5.3 몸에서 뻗는 직선 기술(장풍·광선 등): 실제로 닿는 길이·폭 안의 적만 센다.
      // 전에는 시전 거리(420) 안 적 무리를 노려, 짧은 장풍(260)이 닿기도 전에 헛쓰였다
      plan = planHeroLine(sk.targeting.width, sk.targeting.length, foes, hh.pos);
    } else if (sk.fromHero && hh && sk.targeting.type === 'global' && !sk.effects.some((e) => OFFENSIVE.has(e.kind))) {
      // 5.3 자기 강화(끓는 피 등): 사령관 유닛 곁에 적이 붙었을 때만
      const n = foes.reduce((a, f) => a + (d2(f.pos, hh.pos) <= (HERO_SELF_BUFF_RANGE + f.radius) ** 2 ? weight(f) : 0), 0);
      plan = n >= 2 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    } else if (heroBoundSlot(s, i)) {
      // (4.28) 영웅형: 사령관 유닛 곁의 적만 노린다
      const h = heroUnit(s);
      const r = heroDefOf(s)!.castRange;
      if (!h) continue;
      const nearFoes = foes.filter((f) => d2(f.pos, h.pos) <= r * r);
      plan = planSkill(sk, mine, nearFoes, [h.pos]);
    } else if (sk.fromHero) {
      // 몸에서 바로 쓰는 전역 스킬(회전 베기 등): 사령관 유닛 자리를 기준으로
      const h = heroUnit(s);
      if (!h) continue;
      plan = planSkill(sk, mine, foes, [h.pos]);
    } else plan = planSkill(sk, mine, foes, anchors, s);
    if (!plan) continue;
    if (castSkill(s, ctx, i, plan.pos, plan.dir).ok) return; // 한 번에 하나씩 (에테르를 한꺼번에 다 쓰지 않도록)
  }
}

interface Plan { pos: Vec2; dir: number }

/** 자기 강화 기술을 자동으로 쓰는 거리: 사령관 유닛 둘레 이 안에 적이 있어야 */
export const HERO_SELF_BUFF_RANGE = 160;
/** 몸에서 뻗는 직선 기술을 자동으로 쓰려면 맞힐 수 있는 적 점수(보스·중장갑은 3) */
export const HERO_LINE_NEED = 3;

/** 5.3 사령관 유닛에서 뻗는 직선(길이 len, 폭 w)이 가장 많이 맞히는 방향. 모자라면 null */
export function planHeroLine(w: number, len: number, foes: UnitState[], from: Vec2): Plan | null {
  let best: { dir: number; score: number } | null = null;
  for (const c of foes) {
    const dx = c.pos.x - from.x, dy = c.pos.y - from.y;
    if (dx * dx + dy * dy > (len + c.radius) ** 2) continue;
    const dir = Math.atan2(dy, dx);
    const cx = Math.cos(dir), cy = Math.sin(dir);
    let score = 0;
    for (const f of foes) {
      const fx = f.pos.x - from.x, fy = f.pos.y - from.y;
      const along = fx * cx + fy * cy;
      if (along < -f.radius || along > len + f.radius) continue;
      if (Math.abs(fx * -cy + fy * cx) > w / 2 + f.radius) continue;
      score += weight(f);
    }
    if (!best || score > best.score) best = { dir, score };
  }
  if (!best || best.score < HERO_LINE_NEED) return null;
  return { pos: { x: from.x + Math.cos(best.dir) * len * 0.5, y: from.y + Math.sin(best.dir) * len * 0.5 }, dir: best.dir };
}

/** 5.14 작살 꿰기: 사령관 유닛에서 닿는(len) 적 가운데 가장 큰 것(보스·중장갑 먼저, 다음 체력). 바로 곁(100 안)은 끌 필요가 없다 */
export function planHarpoon(len: number, foes: UnitState[], from: Vec2): Plan | null {
  let best: UnitState | null = null, bs = -1;
  for (const f of foes) {
    const dd = d2(f.pos, from);
    if (dd > (len + f.radius) ** 2 || dd < 100 * 100) continue;
    if (unitById.get(f.defId)?.tags.includes('structure')) continue;
    const sc = weight(f) * 1e6 + (f.elite ? 5e5 : 0) + f.stats.maxHp;
    if (sc > bs) { bs = sc; best = f; }
  }
  return best ? { pos: { ...best.pos }, dir: Math.atan2(best.pos.y - from.y, best.pos.x - from.x) } : null;
}

export function planSkill(sk: SkillDef, mine: UnitState[], foes: UnitState[], anchors: Vec2[], s?: BattleState, who: MechanicOwner = 'player'): Plan | null {
  const kinds = new Set(sk.effects.map((e) => e.kind));
  const t = sk.targeting;
  // 5.14 사령관 몸에서 쏘는 작살·산탄 (AI 아군도 같은 규칙): 전장에 나온 사령관 유닛을 기준으로
  if (kinds.has('harpoon') || kinds.has('cone')) {
    const hero = mine.find((u) => unitById.get(u.defId)?.tags.includes('hero'));
    if (!hero || t.type !== 'line') return null;
    return kinds.has('harpoon') ? planHarpoon(t.length, foes, hero.pos) : planHeroLine(t.width, t.length, foes, hero.pos);
  }
  // 5.16 접힌 길 (미로): 기지 쪽에서 전선으로 걸어가는 내 병력이 셋 이상 지나갈 자리에 시작점, 전선 조금 앞에 끝점
  if (kinds.has('foldPath')) {
    const fp = sk.effects.find((e) => e.kind === 'foldPath');
    if (t.type !== 'line' || !fp || fp.kind !== 'foldPath') return null;
    const base = anchors[0];
    const c = densest(foes.filter((f) => anchors.some((a) => d2(a, f.pos) <= NEAR_FRIENDLY * NEAR_FRIENDLY)), 200);
    if (!base || !c || c.score < 3) return null;
    const dist = Math.hypot(c.pos.x - base.x, c.pos.y - base.y);
    if (dist < fp.length + 260) return null;
    const dir = Math.atan2(c.pos.y - base.y, c.pos.x - base.x);
    const entry = { x: c.pos.x - Math.cos(dir) * (fp.length + 160), y: c.pos.y - Math.sin(dir) * (fp.length + 160) };
    const walkers = mine.filter((u) => u.stats.moveSpeed > 0 && d2(u.pos, entry) < 240 * 240 && (u.order.type === 'move' || u.order.type === 'attackMove'));
    return walkers.length >= 3 ? { pos: entry, dir } : null;
  }

  // 5.37 거울판 세우기 (세실리아 부관): 적 원거리 병력이 많은 쪽 아군 앞
  if (kinds.has('mirrorPlace')) {
    const at = s ? mirrorSpot(s, null, who, 3) : null;
    return at ? { pos: at, dir: 0 } : null;
  }
  // 5.15 정산 (아우레아): 한쪽 접시가 꽤 찼지만 아직 가득 차지 않았을 때 (가득 차면 장치로 비운다)
  const settle = sk.effects.find((e) => e.kind === 'settle');
  if (settle && settle.kind === 'settle') {
    if (!s) return null;
    const l = panFill(s, who, 'left'), r = panFill(s, who, 'right');
    const f = Math.max(l, r);
    if (f >= 1 - 1e-9 || f < Math.max(settle.min, 0.6)) return null;
    if (l >= r) return hurtCount(mine) >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    return engaged(mine, foes).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
  }

  if (t.type === 'global') {
    if (kinds.has('grantResource')) return { pos: { x: 0, y: 0 }, dir: 0 };
    // 4.51.2 몸에서 바로 쓰는 공격(회전 베기 등): 그 범위 안에 적이 실제로 있어야 쓴다.
    // anchors[0] 은 영웅형이면 사령관 유닛 자리
    if (sk.fromHero) {
      const r = Math.max(0, ...sk.effects.map((e) => (OFFENSIVE.has(e.kind) && 'radius' in e && typeof e.radius === 'number' ? e.radius : 0)));
      if (r > 0) {
        const at = anchors[0];
        if (!at) return null;
        const n = foes.reduce((a, f) => a + (d2(f.pos, at) <= (r + f.radius) ** 2 ? weight(f) : 0), 0);
        return n >= 2 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
      }
    }
    if (kinds.has('heal') || kinds.has('cocoonWrap')) return hurtCount(mine) >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    const cn = sk.effects.find((e) => e.kind === 'callName'); // 6.3 이름 부르기 (요람): 크게 다친 병력이 부를 수만큼 있을 때
    if (cn?.kind === 'callName') return mine.filter((u) => u.hp < u.stats.maxHp * 0.55).length >= cn.count ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    // 5.23 신경 자극 (실라): 실로 이어진 병력이 다섯 넘게 맞붙었을 때
    // 5.32 돌림노래 (토니카): 맞붙은 병력이 넷 이상이고 아직 준비되지 않았을 때 (다음 스킬이 한 번 더 울린다)
    // 5.35 눈사태 경보 · 급속 동결 (그리다): 굴릴 눈덩이와 굴러갈 길에 적이 넉넉할 때 · 굴러가는 눈덩이에 적이 말렸거나 몰렸을 때
    // 5.38 독 껍질 (케흐트): 허물 둘레에 적이 다섯 이상
    if (kinds.has('huskBurst')) return s && burstWantedHusk(s, who) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('snowSplit')) return s && splitWanted(s, who) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    const sb = sk.effects.find((e) => e.kind === 'snowBurst');
    if (sb?.kind === 'snowBurst') return s && burstWanted(s, who, sb.radius) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    // 5.37 빛 모으기 · 거울 닦기 (세실리아): 거울판 곁에 적이 몰렸을 때 · 금이 갔거나 곧 사라질 거울판 곁에 적이 있을 때
    const mf = sk.effects.find((e) => e.kind === 'mirrorFlare');
    if (mf?.kind === 'mirrorFlare') return s && flareWanted(s, who, mf.radius) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('mirrorPolish')) return s && polishWanted(s, who) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    // 5.104 레테: 꿈 찢기는 잠든 적이 셋 넘을 때 (속삭임·단잠은 여느 피해·회복 스킬처럼 자리를 고른다)
    // 5.105 메리디아: 태엽 감기는 해시계 안에 적이 셋 넘을 때
    if (kinds.has('windDial')) { const d = s ? dialOf(s) ?? dialOf(s, 'allyAI') : null; return d && foes.filter((f) => Math.hypot(f.pos.x - d.x, f.pos.y - d.y) <= d.reach).length >= 3 ? { pos: { x: d.x, y: d.y }, dir: 0 } : null; }
    if (kinds.has('tearDreams')) return s && sleepers(s).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    // 5.103 벨켄: 압력 돋우기는 적이 화구 곁에 있는데 압력이 덜 찼을 때, 더운 김은 화구 곁에 다친 아군이 셋 넘을 때
    if (kinds.has('ventStoke')) return s && ventsOf(s, who).some((v) => v.p < 0.65 && foes.filter((e) => Math.hypot(e.pos.x - v.x, e.pos.y - v.y) <= 180).length >= 3) ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('warmSteam')) return s && mine.filter((u) => u.hp < u.stats.maxHp * 0.65 && ventsOf(s, who).some((v) => Math.hypot(u.pos.x - v.x, u.pos.y - v.y) <= 200)).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    // 5.102 라엘: 별자리 옮기기는 싸움이 별자리 밖에서 벌어질 때, 별빛 내리기는 별자리 안에 다친 아군이 셋 넘을 때
    if (kinds.has('starMove')) { const p = s && moveSpot(s, who); return p ? { pos: p, dir: 0 } : null; }
    if (kinds.has('starShower')) {
      const st = s ? starsOf(s, who) : [];
      if (st.length < 3) return null;
      const ring = ringOf(st);
      return mine.filter((u) => u.hp < u.stats.maxHp * 0.65 && insideRing(u.pos, ring)).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    }
    // 5.101 밑장 빼기 (리코): 두 장 이상 쥐었고 곧 펼 만큼 맞붙었을 때 (빠른 손 교리는 바로 펴지므로 장수를 따지지 않는다)
    if (kinds.has('cardSlip')) return s && canSlip(s, who) && (rkDocOf(s, who) === 'quick' || handOf(s, who).length >= 2) && engaged(mine, foes).length >= 3 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('round')) return s && !roundArmed(s, who) && engaged(mine, foes).length >= 4 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('nerveSpur')) return engaged(mine.filter((u) => (u.nerveLinks ?? 0) > 0), foes).length >= 5 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    if (kinds.has('buff') || kinds.has('spawnUnits')) return engaged(mine, foes).length >= 5 ? { pos: { x: 0, y: 0 }, dir: 0 } : null;
    return null;
  }

  // 5.22 표적 분석 (볼코바): 내 병력 곁의 가장 큰 적 하나 (보스·중장갑이거나 체력 1500 이상일 때만)
  const mk = sk.effects.find((e) => e.kind === 'mark');
  if (mk && mk.kind === 'mark' && mk.single) {
    let best: UnitState | null = null, bs = -1;
    for (const f of foes) {
      if (!anchors.some((a) => d2(a, f.pos) <= NEAR_FRIENDLY * NEAR_FRIENDLY)) continue;
      if (weight(f) < 3 && f.stats.maxHp < 1500) continue;
      if (f.buffs.some((b) => b.key === 'vkAnalyze' && b.until > (s?.time ?? 0) + 2)) continue;
      const sc = weight(f) * 1e6 + f.stats.maxHp;
      if (sc > bs) { bs = sc; best = f; }
    }
    return best ? { pos: { ...best.pos }, dir: 0 } : null;
  }

  // 5.34 야누: 부분 전환(지친 쌍둥이 병력 둘 이상) · 겹침(맞붙은 쌍둥이 병력 넷 이상) · 피신(적 곁의 다친 병력 둘 이상)
  const jn = sk.effects.find((e) => e.kind === 'layerSwap' || e.kind === 'overlap' || e.kind === 'refuge');
  if (jn) {
    if (!s) return null;
    const pos = jn.kind === 'layerSwap' ? partialSpot(s, who, jn.radius)
      : jn.kind === 'overlap' ? overlapSpot(s, who, jn.radius)
      : jn.kind === 'refuge' ? refugeSpot(s, who, jn.radius, jn.hpBelow) : null;
    return pos ? { pos, dir: 0 } : null;
  }

  // 5.38 허물 벽 · 허물 벗기기 (케흐트): 몰려오는 적 무리(넷 이상) 앞 · 체력 절반 아래 병력이 둘 이상 몰린 곳
  const kt = sk.effects.find((e) => e.kind === 'huskWall' || e.kind === 'shedArea');
  if (kt) {
    if (!s) return null;
    const pos = kt.kind === 'huskWall' ? wallSpot(s, who) : kt.kind === 'shedArea' ? shedSpot(s, who, kt.radius, kt.hpBelow, 2) : null;
    return pos ? { pos, dir: 0 } : null;
  }

  // 5.36 루엔: 거름 주기(싸움 곁 덤불·싹, 곧 시들 나무) · 옮겨 심기(싸움에서 먼 식물을 전열 뒤로) · 씨앗 한 줌(전열 바로 뒤)
  const ru = sk.effects.find((e) => e.kind === 'ruFertilize' || e.kind === 'ruTransplant' || e.kind === 'ruSeed');
  if (ru) {
    if (!s) return null;
    const pos = ru.kind === 'ruFertilize' ? fertilizeSpot(s, who) : ru.kind === 'ruTransplant' ? transplantSpot(s, null, who) : seedSpot(s, null, who);
    return pos ? { pos, dir: 0 } : null;
  }

  // 5.33 불씨 나누기 (포르낙스): 2단계 이상 벼린 병력 곁(나누는 둘레)에 맞붙은 내 병력이 셋 이상일 때, (절반 단계 × 받을 병력 수)가 가장 큰 곳
  const share = sk.effects.find((e) => e.kind === 'forgeShare');
  if (share && share.kind === 'forgeShare') {
    const fight = engaged(mine, foes);
    let best: UnitState | null = null, bs = 0;
    for (const u of mine) {
      const half = Math.floor((s ? shareTier(s, who, u) : u.forgeTier ?? 0) / 2);
      if (half < 1) continue;
      const n = fight.filter((f) => f !== u && d2(f.pos, u.pos) <= share.radius * share.radius).length;
      if (n < 3) continue;
      if (half * n > bs) { bs = half * n; best = u; }
    }
    return best ? { pos: { ...best.pos }, dir: 0 } : null;
  }

  if ([...kinds].some((k) => OFFENSIVE.has(k))) {
    const radius = t.type === 'point' ? t.previewRadius : t.width * 1.2;
    // 일제 포격은 공성 중인 아군의 사거리 안 적만 대상
    const volley = sk.effects.find((e) => e.kind === 'siegeVolley');
    const near = volley && volley.kind === 'siegeVolley'
      ? foes.filter((f) => mine.some((m) => m.siegeState === 'sieged' && d2(m.pos, f.pos) <= (m.stats.attackRange * volley.rangeMul) ** 2))
      : foes.filter((f) => anchors.some((a) => d2(a, f.pos) <= NEAR_FRIENDLY * NEAR_FRIENDLY));
    const c = densest(near, radius);
    const need = kinds.has('spawnUnits') ? 3 : 4;
    if (!c || c.score < need) return null;
    if (t.type === 'line') {
      // 가장 가까운 아군 쪽에서 적 무리를 꿰뚫는 방향으로
      const from = nearest(anchors, c.pos);
      const dir = Math.atan2(c.pos.y - from.y, c.pos.x - from.x);
      const back = t.length * 0.35;
      return { pos: { x: c.pos.x - Math.cos(dir) * back, y: c.pos.y - Math.sin(dir) * back }, dir };
    }
    return { pos: c.pos, dir: 0 };
  }

  // 7.0 얕은 여울 · 넘치는 잔 (플루비아): 맞붙은 아군이 여럿 모인 곳
  const sh = sk.effects.find((e) => e.kind === 'shallows' || e.kind === 'brimming');
  if (sh?.kind === 'shallows' || sh?.kind === 'brimming') { const c = densest(engaged(mine, foes), sh.radius * 0.85); return c && c.score >= 3 ? { pos: c.pos, dir: 0 } : null; }

  // 6.4 근무 교대 (바칸트): 맞붙은 아군이 여럿 모인 곳
  const rl = sk.effects.find((e) => e.kind === 'relief');
  if (rl?.kind === 'relief') { const c = densest(engaged(mine, foes), rl.radius * 0.85); return c && c.score >= 4 ? { pos: c.pos, dir: 0 } : null; }

  // 6.3 비상 격벽 (요람): 맞붙은 아군 무리에서 가장 가까운 적 쪽으로 조금 앞
  if (kinds.has('hatch')) {
    const c = densest(engaged(mine, foes), 130); if (!c || c.score < 4 || !foes.length) return null;
    const f = nearest(foes.map((e) => e.pos), c.pos), d = Math.hypot(f.x - c.pos.x, f.y - c.pos.y) || 1, k = Math.min(55, d * 0.5);
    return { pos: { x: c.pos.x + (f.x - c.pos.x) / d * k, y: c.pos.y + (f.y - c.pos.y) / d * k }, dir: 0 };
  }

  // 방벽·범위 버프·범위 회복: 교전 중인 아군 무리 한가운데
  const radius = t.type === 'point' ? t.previewRadius : 120;
  // 5.15 무게 옮기기: 크게 다친 병력(둘 이상)과 멀쩡한 병력(둘 이상)이 함께 있는 곳
  if (kinds.has('equalize')) {
    const c = densest(engaged(mine, foes).filter((u) => u.hp < u.stats.maxHp * 0.45), radius);
    if (!c || c.score < 2) return null;
    const healthy = mine.filter((u) => u.hp > u.stats.maxHp * 0.8 && d2(u.pos, c.pos) <= radius * radius).length;
    return healthy >= 2 ? { pos: c.pos, dir: 0 } : null;
  }
  // 5.13 마지막 배웅: 곧 쓰러질 병력이 모인 곳 (셋 이상)
  const ward = sk.effects.find((e) => e.kind === 'ward');
  if (ward && ward.kind === 'ward') {
    const c = densest(engaged(mine, foes).filter((u) => u.hp < u.stats.maxHp * ward.below), radius);
    return c && c.score >= 3 ? { pos: c.pos, dir: 0 } : null;
  }
  const pool = kinds.has('heal') || kinds.has('sweetRest') || kinds.has('awning') || kinds.has('gravLight') || kinds.has('drillOrder') || kinds.has('spring') || kinds.has('hotKettle') || kinds.has('tailwind') || kinds.has('leadLight') || kinds.has('fieldKit') ? mine.filter((u) => u.hp < u.stats.maxHp * 0.6) : engaged(mine, foes);
  const c = densest(pool, radius);
  return c && c.score >= 4 ? { pos: c.pos, dir: 0 } : null;
}

/** 반경 안에 가장 많이 모인 곳 (보스·중장갑은 3배로 친다) */
function densest(units: UnitState[], radius: number): { pos: Vec2; score: number } | null {
  let best: { pos: Vec2; score: number } | null = null;
  const r2 = radius * radius;
  for (const c of units) {
    let score = 0, sx = 0, sy = 0, n = 0;
    for (const u of units) {
      if (d2(c.pos, u.pos) > r2) continue;
      score += weight(u);
      sx += u.pos.x; sy += u.pos.y; n++;
    }
    if (!best || score > best.score) best = { pos: { x: sx / n, y: sy / n }, score };
  }
  return best;
}

function weight(u: UnitState): number {
  const tags = unitById.get(u.defId)?.tags ?? [];
  return tags.includes('boss') || tags.includes('heavy') ? 3 : 1;
}

const engaged = (mine: UnitState[], foes: UnitState[]) =>
  mine.filter((m) => foes.some((f) => d2(m.pos, f.pos) <= ENGAGE_DIST * ENGAGE_DIST));
const hurtCount = (mine: UnitState[]) => mine.filter((u) => u.hp < u.stats.maxHp * 0.6).length;
const nearest = (pts: Vec2[], p: Vec2) => pts.reduce((b, q) => (d2(q, p) < d2(b, p) ? q : b), pts[0]);
const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

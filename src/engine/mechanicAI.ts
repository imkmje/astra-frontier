/**
 * 고유 장치를 언제·어디에 쓸지 정하는 규칙 (3.9.0).
 * AI 아군 사령관이 1초마다 부르고, 시험용 봇(tests/bot.ts)도 같은 규칙으로 플레이어 장치를 쓴다.
 * 사람이 할 법한 단순한 판단만 한다. 공성 모드는 allyAI.autoSiege 가 따로 맡는다.
 */
import type { BattleCtx } from './combat';
import { unitById } from '../data/roster';
import {
  setShipPick, overdriveOf, suitHero, useOverdrive, duelOf, duelPick, useDuel, toggleSiege, takeoverTargets, magnetPullable, scrapIn, rewindTargets, echoSources, mechanicOf, mechanicTargetValid, mstate, mutableIn, useMechanicAt, wrecksIn,
} from './mechanics';
import type { BattleState, MechanicOwner, UnitState, Vec2 } from './types';
import { brawlHero, brawlOf, grabPick, useGrab } from './brawl';
import { airCenter, grabbable, grabGiant, liveTanker, useScrapGrab, useTanker } from './airSalvage';
import { ambushTargets, grabTarget, liveMouths } from './deep';
import { canPlaceFrame } from './field';
import { spotExtra } from './ironcladDoc';
import { liveBells, readyBells, ringBell } from './bell';
import { oyBellMech } from './oyeonDoc';
import { liveStakes, stakeScore } from './stake';
import { heaviestFoes, panFull, releaseScales } from './aurea';
import { exitUnit, liveTraps, swallowable } from './rift';
import { corrodedFoes, corrodeStacks, releaseChain } from './corrode';
import { swarmUnit } from './drones';
import { edgeCount, foesNearNet, netOn, releaseNet } from './nerve';
import { PULL_MORE, magDocOf, pullAllTargets } from './magnaDoc';
import { orrDocOf } from './orrDoc';
import { ionDocOf } from './ionDoc';
import { chaDocOf, pourSpot } from './charonDoc';
import { helDocOf, lensSpot } from './heliaDoc';
import { layTrack, railDist2, railStartValid, trackOf, trainOf } from './railway';
import { verdictCandidates } from './verdict';
import { auDocOf } from './aureaDoc';
import { ACC_PART, accomplices, cnDocOf } from './canonDoc';
import { exmDocOf, savePlan } from './exmachinaDoc';
import { layHand, shouldLay } from './cards';
import { planVents } from './vents';
import { planLullaby } from './dreams';
import { planDial } from './sundial';
import { planGravity } from './weight';
import { planMedal } from './medal';
import { planPilgrimage } from './pilgrim';
import { planAurora } from './aurora';
import { planWind } from './storm';
import { planPhalanx } from './phalanx';
import { planMimic } from './mimic';
import { planPour } from './pour';
import { planWear } from './wear';
import { planCold } from './coldRoom';
import { planWrit } from './writ';
import { planStudy } from './study';
import { planSwap } from './swap';
import { planDash } from './dash';
import { planRod } from './rod';
import { planFlock } from './flock';
import { planAxe } from './axes';
import { planMask } from './masks';
import { planDeadeye } from './bounty';
import { starSpot, useStar } from './stars';
import { autoForgeTarget, forgeCostOf, forgeUnit } from './forge';
import { shiftWanted, useShift } from './janu';
import { planAvalanche } from './avalanche';
import { planShed } from './shed';
import { planMirror } from './mirror';
import { planBulkhead } from './bulkhead';
import { planGarden } from './garden';
import { fortissimoReady, movementOf, playFortissimo, switchMovement, tonicaUnits, type Movement } from './tempo';
import { astDoctrine } from './asterDoc';

const d2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const centroid = (us: UnitState[]): Vec2 => ({
  x: us.reduce((t, u) => t + u.pos.x, 0) / us.length,
  y: us.reduce((t, u) => t + u.pos.y, 0) / us.length,
});
const enemyNear = (s: BattleState, p: Vec2, r: number) =>
  s.units.some((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, p) < r * r);

/**
 * (4.83) 안의 내 병력은 돕고 안의 적은 해치는 장판(물보라 샘·이동 용광로·어둠·얼음판)의 자리.
 * 맞붙은 경계에 놓아야 둘 다 걸린다. 예전에는 내 병력 가운데(전선 뒤쪽)에 놓아 적이 거의 안 걸렸다.
 * 후보: 내 맞붙은 병력 가운데, 둘레 적 가운데, 그 둘의 중간·적 쪽 2/3 지점, 둘레 적 하나하나. 적은 1.5점, 내 병력은 1점.
 */
function frontSpot(s: BattleState, ctx: BattleCtx, who: MechanicOwner, fighting: UnitState[], radius: number): Vec2 | null {
  const mid = centroid(fighting);
  const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && fighting.some((u) => d2(u.pos, e.pos) < 360 * 360));
  if (!foes.length) return mid;
  const fc = centroid(foes);
  const lerp = (t: number): Vec2 => ({ x: mid.x + (fc.x - mid.x) * t, y: mid.y + (fc.y - mid.y) * t });
  const cands: Vec2[] = [lerp(0.5), lerp(0.67), fc, mid, ...foes.slice(0, 24).map((e) => e.pos)];
  const r2 = radius * radius;
  let best: Vec2 | null = null, bestScore = -1;
  for (const p of cands) {
    if (!mechanicTargetValid(s, ctx, p, who)) continue;
    let sc = 0;
    for (const e of foes) if (d2(e.pos, p) < r2) sc += 1.5;
    for (const u of fighting) if (d2(u.pos, p) < r2) sc += 1;
    if (sc > bestScore) { bestScore = sc; best = p; }
  }
  return best;
}

/** who 의 장치를 지금 쓸 만하면 쓴다. 썼으면 true */
export function planMechanic(s: BattleState, ctx: BattleCtx, who: MechanicOwner): boolean {
  const m = mechanicOf(s, who);
  if (!m) return false;
  const st = mstate(s, who);
  const mine = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo);
  if (!mine.length && m.type !== 'reassemble') return false;
  const use = (p: Vec2 | null) => !!p && mechanicTargetValid(s, ctx, p, who) && useMechanicAt(s, ctx, p, who).ok;

  switch (m.type) {
    case 'biomass': {
      if (st.charge < 1) return false;
      // 변이 안 된 생체 병력이 가장 많이 모인 곳 (3기 이상)
      let best: Vec2 | null = null, n = 0;
      for (const u of mine) { const k = mutableIn(s, u.pos, m.radius, who).length; if (k > n) { n = k; best = u.pos; } }
      return n >= 3 && use(best);
    }
    case 'titanCannon': {
      if (st.charge < 1) return false;
      // 적이 가장 많이 뭉친 곳
      const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0);
      let best: Vec2 | null = null, n = 0;
      for (const e of foes) {
        if (!mechanicTargetValid(s, ctx, e.pos, who)) continue;
        const k = foes.filter((f) => d2(f.pos, e.pos) < m.radius * m.radius).length;
        if (k > n) { n = k; best = e.pos; }
      }
      return use(best);
    }
    case 'dropBeacon': {
      // 병력 무리 가운데에 신호기 (5초마다 옮김)
      if (Math.round(s.time) % 5 !== 0) return false;
      return use(centroid(mine));
    }
    case 'raiseDead':
      return false; // 3.36.2 패시브: 저절로 일어난다
    case 'frostSanctum': {
      if (st.charge < 1) return false;
      // 맞붙은 병력이 셋 이상이고, 그중 다친 병력이 있으면 그 가운데에 세운다
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      if (fighting.length < 3 || !fighting.some((u) => u.hp < u.stats.maxHp * 0.75)) return false;
      return use(centroid(fighting));
    }
    case 'tideSpring': {
      if (st.charge < 1) return false;
      // 맞붙은 내 병력이 셋 이상이면, 내 병력과 적이 함께 가장 많이 걸리는 곳에 샘을 터뜨린다
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      if (fighting.length < 3) return false;
      return use(frontSpot(s, ctx, who, fighting, m.radius));
    }
    case 'furnace': {
      if (st.charge < 1) return false;
      // 맞붙은 내 병력이 셋 이상이면, 내 병력과 적이 함께 가장 많이 걸리는 곳에 용광로를 세운다
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      if (fighting.length < 3) return false;
      return use(frontSpot(s, ctx, who, fighting, m.radius));
    }
    case 'hostTakeover': {
      if (st.charge < 1) return false;
      // 내 병력과 맞붙은 적 무리 가운데, 빼앗을 수 있는 적이 둘 이상 모인 곳.
      // 4.54.1 한 번에 1기만 빼앗으면: 맞붙은 적 가운데 가장 단단한 것
      const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && mine.some((u) => d2(u.pos, e.pos) < 300 * 300));
      let best: Vec2 | null = null, n = 1;
      if (m.maxUnits <= 1) {
        let hp = 0;
        for (const e of foes) {
          if (e.stats.maxHp <= hp || !takeoverTargets(s, e.pos, m, who).some((t) => t.uid === e.uid)) continue;
          hp = e.stats.maxHp; best = e.pos;
        }
        return use(best);
      }
      for (const e of foes) {
        const k = Math.min(m.maxUnits, takeoverTargets(s, e.pos, m, who).length);
        if (k > n) { n = k; best = e.pos; }
      }
      return use(best);
    }
    case 'magnet': {
      if (st.charge < 1) return false;
      // 적과 맞붙은 병력이 있을 때: 쇳덩이가 많고 끌어올 중장갑이 걸리는 곳 (병력 곁에서 고른다)
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 320));
      if (fighting.length < 3) return false;
      let best: Vec2 | null = null, n = -1;
      const pullAll = magDocOf(s, who) === 'pull'; // 마그나 「끌어모으기」 교리: 끌려올 적이 많은 곳
      for (const u of fighting) {
        const k = scrapIn(s, u.pos, m.radius, who).reduce((a, p) => a + p.n, 0) + (pullAll ? pullAllTargets(s, u.pos, m.pullRadius + PULL_MORE).length * 2 : magnetPullable(s, u.pos, m.pullRadius).length * 3);
        if (k > n) { n = k; best = u.pos; }
      }
      return use(best) || use(centroid(fighting));
    }
    case 'eclipse': {
      if (st.charge < 1) return false;
      // 적과 맞붙은 병력이 3기 이상일 때, 내 병력과 적이 함께 가장 많이 걸리는 곳
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      return fighting.length >= 3 && use(frontSpot(s, ctx, who, fighting, m.radius));
    }
    case 'iceHunt': {
      if (st.charge < 1) return false;
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      return fighting.length >= 3 && use(frontSpot(s, ctx, who, fighting, m.radius));
    }
    case 'blizzard': {
      if (st.charge < 1) return false;
      // 적과 맞붙은 병력이 3기 이상일 때, 그 둘레에서 적이 가장 많이 걸리는 곳
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      if (fighting.length < 3) return false;
      const foes = s.units.filter((f) => f.side === 'enemy' && f.hp > 0);
      let best: Vec2 | null = null, n = 0;
      for (const u of fighting) {
        const k = foes.filter((f) => (f.pos.x - u.pos.x) ** 2 + (f.pos.y - u.pos.y) ** 2 <= (m.radius * 0.9) ** 2).length;
        if (k > n) { n = k; best = u.pos; }
      }
      return n >= 3 && use(best);
    }
    case 'rewind': {
      if (st.charge < 1) return false;
      // 오르 교리: 시간 고리·앞당긴 시간은 싸우는 병력이 가장 많이 모인 곳에
      if (orrDocOf(s, who) === 'loop' || orrDocOf(s, who) === 'haste') {
        const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
        let best: Vec2 | null = null, n = 0;
        for (const u of fighting) { const k = fighting.filter((o) => (o.pos.x - u.pos.x) ** 2 + (o.pos.y - u.pos.y) ** 2 <= m.radius * m.radius).length; if (k > n) { n = k; best = u.pos; } }
        return n >= 5 && use(best);
      }
      // 쓰러졌거나 크게 다친 병력이 가장 많이 걸리는 곳 (쓰러진 병력은 두 배로 친다)
      const alive = new Map(s.units.filter((u) => u.hp > 0).map((u) => [u.uid, u] as const));
      const score = (p: Vec2) => rewindTargets(s, p, m, who).reduce((t, [uid, , , , hp]) => {
        const u = alive.get(uid);
        return t + (!u ? 2 : u.hp < hp * 0.6 ? 1 : 0);
      }, 0);
      let best: Vec2 | null = null, n = 0;
      for (const u of mine) { if (!enemyNear(s, u.pos, 300)) continue; const k = score(u.pos); if (k > n) { n = k; best = u.pos; } }
      return n >= 4 && use(best);
    }
    case 'spawnNest': {
      if (st.charge < 1) return false;
      // 싸우는 병력 무리 뒤쪽(기지 쪽)에 둥지를 심는다. 적 한가운데는 피한다
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 360));
      const c = centroid(fighting.length >= 3 ? fighting : mine);
      const back = { x: c.x - 70, y: c.y };
      return use(enemyNear(s, back, 120) ? c : back) || use(c);
    }
    case 'phaseGate': case 'solarLens': {
      if (st.charge < 1) return false;
      if (m.type === 'solarLens' && helDocOf(s, who)) return use(lensSpot(s, who, st, m.radius)); // 헬리아 교리: 머무르거나 · 적 무리에 · 옮기지 않음
      // 적과 맞붙은 병력이 있으면 그 무리 가운데, 없으면 병력 전체 가운데
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 320));
      return use(centroid(fighting.length >= 3 ? fighting : mine));
    }
    case 'echoClone': {
      if (st.charge < 1) return false;
      // 적과 맞붙은 병력이 가장 많이 모인 곳 (3기 이상)
      let best: Vec2 | null = null, n = 0;
      for (const u of mine) {
        if (!enemyNear(s, u.pos, 260)) continue;
        const k = echoSources(s, u.pos, m.radius, who).length;
        if (k > n) { n = k; best = u.pos; }
      }
      return n >= 3 && use(best);
    }
    case 'reassemble': {
      if (st.charge < 1) return false;
      // 잔해가 가장 많이 모인 곳 (3기 이상)
      let best: Vec2 | null = null, n = 0;
      for (const w of st.wrecks ?? []) { const k = wrecksIn(s, w.pos, m.radius, who).length; if (k > n) { n = k; best = w.pos; } }
      return n >= 3 && use(best);
    }
    case 'siegeMode':
      return false;
    case 'duel': {
      // 기사 곁에 보스·중장갑·장갑 적이 있으면 결투. 아무 적이나 셋 이상 몰려도 가장 센 놈과 결투
      const hero = suitHero(s, m, who);
      if (!hero || duelOf(s, who).active > 0 || duelOf(s, who).wait > 0) return false;
      const foe = duelPick(s, hero, m);
      if (!foe) return false;
      const tags = unitById.get(foe.defId)?.tags ?? [];
      const near = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, hero.pos) < m.pickRadius ** 2).length;
      if (!tags.includes('boss') && !tags.includes('heavy') && !tags.includes('armored') && near < 3) return false;
      return useDuel(s, who).ok;
    }
    case 'scrapGrab': {
      // 5.7 브란: 무게 3 이상 모였거나, 거신이 다쳤고 하나라도 있으면 끌어온다
      const g = grabGiant(s, m, who);
      if (!g || st.charge < 1) return false;
      const w = grabbable(s, m, who).weight;
      if (w >= 3 || (w >= 1 && g.hp < g.stats.maxHp * 0.6)) return useScrapGrab(s, who).ok;
      return false;
    }
    case 'tanker': {
      // 5.7 세라프: 비행 병력 셋 이상이 적과 맞붙었거나, 둘 이상이 다쳤으면 띄운다
      if (st.charge < 1 || liveTanker(s, who)) return false;
      const c = airCenter(s, m, who);
      if (!c) return false;
      const air = mine.filter((u) => unitById.get(u.defId)?.tags.includes('air') && d2(u.pos, c) < m.radius * m.radius);
      const hurt = air.filter((u) => u.hp < u.stats.maxHp * 0.7).length;
      const fight = s.units.some((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, c) < 420 * 420);
      if ((fight && air.length >= 3) || hurt >= 2) return useTanker(s, who).ok;
      return false;
    }
    case 'brawl': {
      // 4.77 자르칸: 곁에 큰 적(보스·중장갑·장갑)이 있거나, 던질 곳 둘레에 적이 셋 이상 몰려 있으면 잡아 던진다
      const hero = brawlHero(s, m, who);
      if (!hero || brawlOf(s, who).wait > 0) return false;
      const pick = grabPick(s, hero, m);
      if (!pick) return false;
      const tags = unitById.get(pick.foe.defId)?.tags ?? [];
      const near = s.units.filter((e) => e.side !== hero.side && e.hp > 0 && d2(e.pos, hero.pos) < (m.throwDist + m.throwRadius) ** 2).length;
      if (!pick.slam && !tags.includes('heavy') && !tags.includes('armored') && near < 4) return false;
      return useGrab(s, who).ok;
    }
    case 'phaseDash': {
      // 이온 곁(돌진 거리 안)의 적 가운데, 돌진 길(폭 width)에 가장 많이 걸리는 끝점. 보스는 적 3기 몫.
      // 2기 이상 걸리거나 보스를 노릴 수 있을 때 그 적 바로 뒤로 건너뛴다
      const hero = suitHero(s, m, who);
      if (!hero || st.charge < 1 || ionDocOf(s, who) === 'guard') return false; // 이온 「호위 검」 교리: 저절로 나간다
      const reach = m.maxDistance;
      const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, hero.pos) < reach * reach && d2(e.pos, hero.pos) > 60 * 60);
      let best: Vec2 | null = null, score = 0;
      for (const t of foes) {
        const vx = t.pos.x - hero.pos.x, vy = t.pos.y - hero.pos.y, len = Math.hypot(vx, vy) || 1;
        const end = { x: t.pos.x + (vx / len) * 40, y: t.pos.y + (vy / len) * 40 };
        let k = 0;
        for (const e of foes) {
          const tt = Math.max(0, Math.min(1, ((e.pos.x - hero.pos.x) * vx + (e.pos.y - hero.pos.y) * vy) / (len * len)));
          const cx = hero.pos.x + vx * tt, cy = hero.pos.y + vy * tt;
          if ((e.pos.x - cx) ** 2 + (e.pos.y - cy) ** 2 <= (m.width / 2 + e.radius) ** 2) k += unitById.get(e.defId)?.tags.includes('boss') ? 3 : 1;
        }
        if (k > score) { score = k; best = end; }
      }
      return score >= 2 && use(best);
    }
    case 'descent': {
      // 5.8 강림: 엑스마키나 곁(maxDistance 안) 적 무리 한가운데. 적 점수(보스 3·중장갑 2) 4 이상이거나,
      // 다친 아군(체력 60% 미만)이 3기 이상 모인 곳에 적이 2 이상 붙어 있으면 그 자리로 내려앉는다
      const hero = suitHero(s, m, who);
      if (!hero || st.charge < 1 || st.descent) return false;
      // 엑스마키나 「구원 강림」 교리: 다친 아군이 모인 싸움터가 먼저, 없으면 평소처럼 적 무리로
      if (exmDocOf(s, who) === 'save' && use(savePlan(s, hero, m.maxDistance, m.radius))) return true;
      const reach = m.maxDistance;
      const foes = s.units.filter((e) => e.side !== hero.side && e.hp > 0 && d2(e.pos, hero.pos) < reach * reach);
      let best: Vec2 | null = null, score = 0;
      for (const t of foes) {
        let k = 0;
        for (const e of foes) if (d2(e.pos, t.pos) <= (m.radius + e.radius) ** 2) { const tg = unitById.get(e.defId)?.tags ?? []; k += tg.includes('boss') ? 3 : tg.includes('heavy') ? 2 : 1; }
        const hurt = s.units.filter((u) => u.side === hero.side && u.hp > 0 && u.hp < u.stats.maxHp * 0.6 && d2(u.pos, t.pos) <= m.radius * m.radius).length;
        const sc = k + (hurt >= 3 ? 2 : 0);
        if (sc > score) { score = sc; best = t.pos; }
      }
      return score >= 4 && use(best);
    }
    case 'soulHarvest': {
      // 카론 곁에서, 적과 맞붙은 내 병력 가운데 다 죽어 가는 것(체력 40% 미만)을 바친다.
      // 2기 이상 묶을 수 있거나, 카론이 위태로울 때(체력 55% 미만) 1기라도 바친다
      const hero = suitHero(s, m, who);
      if (!hero || st.charge < 1) return false;
      if (chaDocOf(s, who) === 'pour') return use(pourSpot(s, 'player', m.castRange)); // 카론 「넋 쏟기」 교리: 넋이 넉넉하고 적이 몰린 곳
      const reach = m.castRange;
      const hurt = s.units.filter((u) => u.controller === who && u.hp > 0 && !u.echo && u.uid !== hero.uid && u.hp < u.stats.maxHp * 0.4
        && d2(u.pos, hero.pos) < reach * reach
        && s.units.some((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, u.pos) < 260 * 260));
      let best: Vec2 | null = null, score = 0;
      for (const c of hurt) {
        const k = hurt.filter((o) => d2(o.pos, c.pos) <= m.radius * m.radius).length;
        if (k > score) { score = k; best = c.pos; }
      }
      const danger = hero.hp < hero.stats.maxHp * 0.55;
      return (score >= 2 || (danger && score >= 1)) && use(best);
    }
    case 'orbitalShip': {
      // 4.71 궤도 함선: 방어막(맞붙은 병력 넷 이상, 다친 병력 있음) > 보급(다친 병력 셋 이상) > 포격(적 넷 이상 뭉친 곳, 동력이 가득하면 둘 이상)
      const power = st.shipPower ?? 0;
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 280));
      const hurt = mine.filter((u) => u.hp < u.stats.maxHp * 0.6);
      const pick = (k: 'barrage' | 'supply' | 'shield', p: Vec2 | null) => { setShipPick(s, k, who); return use(p); };
      if (power >= m.shield.cost && fighting.length >= 4 && fighting.some((u) => u.hp < u.stats.maxHp * 0.5) && !s.effects.some((e) => e.effect.kind === 'barrier' && e.side === 'player' && !e.done)) {
        if (pick('shield', centroid(fighting))) return true;
      }
      // 아스테르 「함선 증원」 교리: 방어막 말고는 동력을 아껴 증원을 부른다
      if (who === 'player' && astDoctrine(s) === 'fleet') return false;
      if (power >= m.supply.cost && hurt.length >= 3) {
        let best: Vec2 | null = null, n = 0;
        for (const u of hurt) { const k = hurt.filter((o) => d2(o.pos, u.pos) < m.supply.radius ** 2).length; if (k > n) { n = k; best = u.pos; } }
        if (n >= 3 && pick('supply', best)) return true;
      }
      if (power >= m.barrage.cost) {
        const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && mine.some((u) => d2(u.pos, e.pos) < 420 * 420));
        let best: Vec2 | null = null, n = 0;
        for (const e of foes) { const k = foes.filter((f) => d2(f.pos, e.pos) < m.barrage.spread ** 2).length; if (k > n) { n = k; best = e.pos; } }
        const need = power >= m.maxPower - 1 ? 2 : 4;
        if (n >= need && pick('barrage', best)) return true;
      }
      return false;
    }
    case 'burrowNet': {
      if (st.charge < 1) return false;
      // (5.5) 싸우는 무리 조금 뒤에 굴 입구가 없으면 판다 (가장 가까운 입구가 350 넘게 떨어졌을 때)
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 360));
      if (fighting.length < 3) return false;
      const c = centroid(fighting); const back = { x: c.x - 90, y: c.y };
      if (liveMouths(s, who).some((o) => d2(o.pos, back) < 350 * 350)) return false;
      return use(enemyNear(s, back, 140) ? c : back) || use(c);
    }
    case 'crystalChain': {
      // (5.21) 결정화 연쇄: 5겹 넘게 잠식된 적이 다섯 이상이거나 겹 합이 40 이상, 보스가 8겹 넘게 잠식됐으면 터뜨린다.
      // 가득 찬 채 10초 넘게 기다렸으면 겹 합 12 만 넘어도 터뜨린다 (충전을 놀리지 않게)
      if (st.charge < 1) return false;
      const foes = corrodedFoes(s);
      if (!foes.length) return false;
      const deep = foes.filter((e) => corrodeStacks(s, e) >= 5).length;
      const total = foes.reduce((a, e) => a + corrodeStacks(s, e), 0);
      const boss = foes.some((e) => corrodeStacks(s, e) >= 8 && unitById.get(e.defId)?.tags.includes('boss'));
      const waited = st.chainFullAt !== undefined && s.time - st.chainFullAt > 10;
      if (deep >= 5 || total >= 40 || boss || (waited && total >= 12)) return releaseChain(s, ctx, who).ok;
      return false;
    }
    case 'verdict': {
      // (5.31) 판결 기입: 닿는 적 가운데 판결로 깎을 체력(최대 체력 × 비율, 보스는 보스 비율)이 가장 큰 적.
      // 곧 쓰러질 적(체력 30% 아래)은 판결이 옮겨 가 버리니 뒤로 미룬다. 판결이 모이는 대로 쓴다
      if ((st.verdictCharges ?? 0) < 1) return false;
      const cands = verdictCandidates(s, ctx, m, who);
      if (!cands.length) return false;
      // (5.31.1) 내 기지(700 안)를 치는 적이 있으면 그쪽부터 — 기지를 지키는 것이 먼저다
      const home = who === 'player' ? ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos : undefined;
      const raiders = home ? cands.filter((e) => d2(e.pos, home) < 700 * 700) : [];
      const near = raiders.length ? raiders : cands;
      const healthy = near.filter((e) => e.hp > e.stats.maxHp * 0.3);
      const pool = healthy.length ? healthy : near;
      const one = (e: UnitState): number => e.stats.maxHp * (unitById.get(e.defId)?.tags.includes('boss') ? m.bossPct : m.pct);
      // 카논 「공범 처벌」 교리: 곁에 함께 벌받을 적이 많은 쪽
      const acc = cnDocOf(s, who) === 'accomplice';
      const worth = (e: UnitState): number => one(e) + (acc ? accomplices(s, e).reduce((a, x) => a + one(x) * ACC_PART, 0) : 0);
      const pick = pool.reduce((a, b) => (worth(b) > worth(a) || (worth(b) === worth(a) && b.uid < a.uid) ? b : a));
      return useMechanicAt(s, ctx, pick.pos, who).ok;
    }
    case 'shed':
      // (5.38) 탈피: 체력 절반 아래 병력이 여럿(셋, 가득 모였으면 둘) 몰린 곳. 거구가 크게 다쳤으면 그것만으로도
      return planShed(s, who);
    case 'garden':
      // (5.36) 씨앗 심기: 씨앗이 있으면 아군 전열 바로 뒤, 싸움 곁에 심는다 (곁에 식물이 있으면 옆으로). 가득 찼으면 싸움 전에도 무리 곁에
      return planGarden(s, ctx, who);
    case 'avalanche':
      // (5.35) 눈사태: 모아 둔 눈덩이가 있으면 굴러갈 길에 적이 가장 많이 걸리는 쪽으로 (500 넘게 떨어진 무리를 우선). 가득 모였으면 덜 몰려도 굴린다
      return planAvalanche(s, ctx, who);
    case 'bulkhead':
      // (5.84) 격벽 내리기: 적이 셋 이상 몰려오면 마르타 앞에 벽을, 넉넉히 막았으면 밀고 나간다
      return planBulkhead(s, ctx, who);
    case 'mirror':
      // (5.37) 거울판: 모아 둔 것이 있으면 적 원거리 병력이 가장 많은 쪽 아군 앞에 (가득 모였으면 덜 몰려도)
      return planMirror(s, ctx, who);
    case 'phaseShift': {
      // (5.34) 층 바꾸기: 앞에 선 몸들이 지쳤거나(평균 체력 50% 아래, 숨은 몸이 더 넉넉), 곁의 적이 대부분 근접인데 그늘의 층 · 대부분 원거리인데 빛의 층이면 바꾼다
      if (st.charge < 1 || !shiftWanted(s, who)) return false;
      return useShift(s, ctx, who).ok;
    }
    // (5.103) 화구 트기: 다 찬 화구에 적이 걸리면 터뜨리고, 적이 몰려오는 길목에 새로 튼다
    case 'vents': return planVents(s, ctx, who);
    // (5.114) 도끼 던지기: 무리 너머에 꽂았다가 여럿을 벨 수 있을 때 되부른다
    case 'axeThrow': return planAxe(s, who);
    // (5.113) 탈 바꾸기: 싸우는 동안 차는 대로 바꿔 쓴다
    case 'maskDance': return planMask(s, ctx, who);
    // (5.112) 정조준: 한 발에 쓰러질 적 가운데 가장 튼튼한 적
    case 'deadeye': return planDeadeye(s, who);
    // (5.110) 홀씨 떼: 가득 차면 다친 아군에게, 아니면 적 무리 위로
    case 'sporeFlock': return planFlock(s, ctx, who);
    // (5.109) 오로라: 싸우는 무리와 적 사이에 드리운다
    // (5.192) 질주: 둘레에 적이 모이면 달리고, 많이 스친 뒤 적 무리 속에서 멈춘다
    // (5.193) 어깨 맞대기: 병력 넷이 적 셋 이상과 맞붙었을 때 그쪽으로 민다
    case 'phalanx': return planPhalanx(s, who);
    case 'writ': return planWrit(s, who);
    case 'mimic': return planMimic(s, ctx, who);
    case 'pour': return planPour(s, ctx, who);
    case 'wear': return planWear(s, who);
    case 'coldRoom': return planCold(s, ctx, who);
    case 'study': return planStudy(s, who);
    case 'placeSwap': return planSwap(s, ctx, who);
    case 'boltDash': return planDash(s, ctx, who);
    // (5.191) 피뢰침: 맞붙은 자리 가까이에 세운다
    case 'boltRod': return planRod(s, ctx, who);
    case 'windCall': return planWind(s, ctx, who);
    case 'aurora': return planAurora(s, ctx, who);
    // (5.108) 순례길: 싸움이 없는 무리를 적 앞까지 데려간다
    case 'pilgrimage': return planPilgrimage(s, ctx, who);
    // (5.107) 훈장 수여: 다친 병사나 값나가는 병사를 진급시킨다
    case 'medals': return planMedal(s, who);
    // (5.106) 들어 올리기: 뭉친 적을 띄워 다른 무리 위에 떨어뜨린다
    case 'gravity': return planGravity(s, ctx, who);
    // (5.105) 해시계: 싸움터에 세우고, 적이 많은 쪽으로 볕을 멈춘다
    case 'sundial': return planDial(s, ctx, who);
    // (5.104) 자장가: 맞붙은 깬 적이 셋 넘게 모인 자리에
    case 'lullaby': return planLullaby(s, ctx, who);
    // (5.102) 별자리 잇기: 싸움터를 감싸는 삼각형의 빈 꼭짓점부터. 이미 감싸고 있으면 아낀다
    case 'stars': { const p = starSpot(s, ctx, who); return !!p && useStar(s, ctx, p, who).ok; }
    // (5.101) 패 돌리기: 맞붙은 채 석 장이 모이면(다음 장이 반반) 편다. 크게 다쳤고 심장·방패가 있으면 더 일찍
    case 'hand': return shouldLay(s, who) && layHand(s, ctx, who).ok;
    case 'forge': {
      // (5.33) 별의 용광로: 조각이 모이는 대로, 살아 있는 병력 가운데 단계가 가장 높은 것을 벼린다(없으면 모루 수호자, 그다음 가장 비싼 병력).
      // 한 병력을 계속 키우므로 그 병력의 다음 단계 값이 모일 때까지 기다린다
      const u = autoForgeTarget(s, who, true);
      if (!u || (st.forgeShards ?? 0) + 1e-9 < forgeCostOf(s, who, m, u)) return false;
      return forgeUnit(s, u, who).ok;
    }
    case 'tempo': {
      // (5.32) 박자: 포르티시모가 차 있고 토니카 병력 곁(반지름)에 적이 넷 이상(보스·중장갑은 4기로) 몰렸으면 울린다.
      // 악장: 맞붙은 병력 가운데 크게 다친(체력 55% 아래) 것이 40% 넘으면 아다지오, 15% 아래로 돌아오면(또는 싸움이 없으면) 알레그로
      let did = false;
      if (fortissimoReady(s, who)) {
        const R = m.fortissimo.radius, tn = tonicaUnits(s, who);
        let w = 0;
        for (const e of s.units) {
          if (e.side !== 'enemy' || e.hp <= 0 || !tn.some((u) => d2(u.pos, e.pos) <= (R + e.radius) ** 2)) continue;
          const t = unitById.get(e.defId)?.tags ?? [];
          w += t.includes('boss') || t.includes('heavy') ? 4 : 1;
        }
        if (w >= 4) did = playFortissimo(s, who).ok;
      }
      if (st.charge < 1) return did;
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 300));
      const hurt = fighting.filter((u) => u.hp < u.stats.maxHp * 0.55).length;
      const cur = movementOf(s, who);
      let want: Movement = cur;
      if (fighting.length < 2) want = 'allegro';
      else if (hurt / fighting.length >= 0.4) want = 'adagio';
      else if (hurt / fighting.length <= 0.15) want = 'allegro';
      if (want !== cur) did = switchMovement(s, want, who).ok || did;
      return did;
    }
    case 'railway': {
      // (5.24) 선로 깔기: 맞붙은 내 병력(둘 이상)과 적 무리 사이, 내 쪽으로 조금 치우친 곳에 싸움줄을 따라(가로질러) 760 길이로 깐다.
      // 열차가 싸움줄을 오가며 쏘고, 앞줄 병력은 증기로 고쳐진다. 지금 선로가 싸움에서 멀거나(300 넘게) 곧 걷히거나(12초 안) 열차가 부서졌을 때만 다시 깐다.
      // 싸움이 없으면 가득 찬 채 10초 기다린 뒤, 병력 무리에서 가장 가까운 적 쪽으로 700 깔아 진군을 빠르게 한다
      if (st.charge < 1) return false;
      const army = mine.filter((u) => !unitById.get(u.defId)?.tags.includes('train'));
      if (!army.length) return false;
      const cur = trackOf(s, who);
      const fighting = army.filter((u) => enemyNear(s, u.pos, 450));
      const tryLay = (a: Vec2, b: Vec2): boolean => {
        if (railStartValid(s, ctx, a, who) && layTrack(s, ctx, a, b, who).ok) return true;
        return railStartValid(s, ctx, b, who) && layTrack(s, ctx, b, a, who).ok;
      };
      if (fighting.length >= 2) {
        const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && fighting.some((u) => d2(u.pos, e.pos) < 500 * 500));
        if (!foes.length) return false;
        const mc = centroid(fighting), fc = centroid(foes);
        if (cur && trainOf(s, who) && cur.until - s.time > 12 && railDist2(fc, cur.a, cur.b) < 300 * 300) return false;
        const dir = Math.atan2(fc.y - mc.y, fc.x - mc.x);
        const c = { x: mc.x + (fc.x - mc.x) * 0.35, y: mc.y + (fc.y - mc.y) * 0.35 };
        const px = -Math.sin(dir) * 380, py = Math.cos(dir) * 380;
        return tryLay({ x: c.x - px, y: c.y - py }, { x: c.x + px, y: c.y + py }) || tryLay(mc, { x: mc.x + px * 2, y: mc.y + py * 2 });
      }
      if (cur || st.railFullAt === undefined || s.time - st.railFullAt < 10) return false;
      const ac = centroid(army);
      let near: UnitState | null = null, nd = Infinity;
      for (const e of s.units) if (e.side === 'enemy' && e.hp > 0) { const d = d2(e.pos, ac); if (d < nd) { nd = d; near = e; } }
      if (!near || nd < 300 * 300) return false;
      const dir = Math.atan2(near.pos.y - ac.y, near.pos.x - ac.x);
      return tryLay(ac, { x: ac.x + Math.cos(dir) * 700, y: ac.y + Math.sin(dir) * 700 });
    }
    case 'lightningNet': {
      // (5.23) 번개 그물: 실 위(30 안)에 적이 다섯 이상이거나, 실이 많고(8가닥 이상) 실 곁(120 안)에 적이 셋 이상이면 켠다.
      // 가득 찬 채 8초 넘게 기다렸으면 실 곁(80 안)에 적이 둘만 있어도 켠다 (충전을 놀리지 않게)
      if (st.charge < 1 || netOn(s, who)) return false;
      if (st.netFullAt === undefined) st.netFullAt = s.time;
      const waited = s.time - st.netFullAt > 8;
      const on = foesNearNet(s, who, 30);
      if (on >= 5 || (edgeCount(s, who) >= 8 && foesNearNet(s, who, 120) >= 3) || (waited && foesNearNet(s, who, 80) >= 2)) {
        const ok = releaseNet(s, who).ok;
        if (ok) st.netFullAt = undefined;
        return ok;
      }
      return false;
    }
    case 'scales': {
      // (5.15) 천칭: 왼쪽은 내 병력이 여럿 다쳤을 때, 오른쪽은 싸움 중이면 곧바로 비운다
      let used = false;
      const auDoc = auDocOf(s, who); // 아우레아 교리: 무게 싣기는 비우지 않고, 빚 받아 내기는 빚진 적이 살아 있으면 곧바로
      if (auDoc === 'load') return false;
      if (auDoc === 'debt' && panFull(s, who, 'left')) {
        if (s.units.some((e) => e.side === 'enemy' && e.hp > 0 && (s.auDebt?.[e.uid] ?? 0) > 0)) used = releaseScales(s, ctx, who, 'left').ok;
      } else if (panFull(s, who, 'left')) {
        const hurt = mine.filter((u) => u.hp < u.stats.maxHp * 0.7);
        const lost = mine.reduce((a, u) => a + (u.stats.maxHp - u.hp), 0), max = mine.reduce((a, u) => a + u.stats.maxHp, 0);
        if (hurt.length >= 3 || lost > max * 0.15 || mine.some((u) => u.hp < u.stats.maxHp * 0.3)) used = releaseScales(s, ctx, who, 'left').ok || used;
      }
      if (panFull(s, who, 'right') && heaviestFoes(s, 1).length && s.units.some((e) => e.side === 'enemy' && e.hp > 0 && mine.some((u) => d2(u.pos, e.pos) < 600 * 600))) {
        used = releaseScales(s, ctx, who, 'right').ok || used;
      }
      return used;
    }
    case 'wailingBell': {
      // (5.13) 흐느끼는 종: 둘레에 적이 셋 이상(보스면 하나) 몰려든 종을 울린다
      let rang = false;
      const bellR = oyBellMech(s, who, m).radius; // 오연 「상여 행렬」 교리: 종소리가 더 멀리 닿는다
      for (const b of readyBells(s, who)) {
        const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, b.pos) < bellR * bellR);
        if (foes.length >= 3 || foes.some((e) => unitById.get(e.defId)?.tags.includes('boss'))) rang = ringBell(s, b.uid, who) || rang;
      }
      if (rang) return true;
      if (st.charge < 1) return false;
      // 싸우는 무리 한가운데에 종이 없으면 세운다 (가장 가까운 종이 260 넘게 떨어졌을 때)
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 380));
      if (fighting.length < 3) return false;
      const c = centroid(fighting);
      if (liveBells(s, who).some((b) => d2(b.unit.pos, c) < 260 * 260)) return false;
      return use(c) || use(fighting[0].pos);
    }
    case 'riftTrap': {
      // (5.16) 틈 덫: ① 출구는 내 병력 무리 한가운데(조금 기지 쪽)에 — 무리가 멀리 옮겨 가면 따라 옮긴다 (잠김이 풀리고 12초 뒤부터)
      //               ② 덫은 다가오는 적과 내 무리 사이, 삼킬 수 있는 적이 둘 이상 몰린 길목에 (이미 열린 덫이 덮는 곳은 아낀다)
      const army = mine.filter((u) => !unitById.get(u.defId)?.tags.includes('structure'));
      if (!army.length) return false;
      const c = centroid(army);
      const base = ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? c;
      const bl = Math.hypot(base.x - c.x, base.y - c.y) || 1;
      const home = { x: c.x + ((base.x - c.x) / bl) * Math.min(80, bl), y: c.y + ((base.y - c.y) / bl) * Math.min(80, bl) };
      const ex = exitUnit(s, who);
      if ((!ex || d2(ex.pos, c) > 420 * 420) && (st.riftLockUntil ?? -99) + 12 < s.time) {
        st.riftExitMode = true;
        const ok = use(home) || use(c);
        st.riftExitMode = false;
        if (ok) return true;
      }
      if (st.charge < 1) return false;
      const traps = liveTraps(s, who).filter((t) => t.readyAt <= s.time);
      const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && !e.riftHeld && army.some((u) => d2(u.pos, e.pos) < 600 * 600));
      if (!foes.length) return false;
      const fc = centroid(foes);
      const lerp = (t: number): Vec2 => ({ x: c.x + (fc.x - c.x) * t, y: c.y + (fc.y - c.y) * t });
      let best: Vec2 | null = null, bs = 1;
      for (const p of [lerp(0.45), lerp(0.6), lerp(0.8), fc, ...foes.slice(0, 16).map((e) => e.pos)]) {
        if (traps.some((t) => d2(t.unit.pos, p) < 90 * 90)) continue;
        const sc = swallowable(s, p, 170) + swallowable(s, p, m.radius + 12) * 2;
        if (sc > bs && mechanicTargetValid(s, ctx, p, who)) { bs = sc; best = p; }
      }
      return use(best);
    }
    case 'echoStake': {
      // (5.14) 울림 말뚝: 보스가 가까우면 보스 곁에 먼저(땅속에 잠기는 보스를 끌어올린다), 아니면 맞붙은 곳의 적 쪽에.
      // 그 둘레에 이미 말뚝이 서 있으면 아낀다
      if (st.charge < 1) return false;
      const stakes = liveStakes(s, who);
      const covered = (p: Vec2) => stakes.some((k) => d2(k.pos, p) < (m.radius * 0.75) ** 2);
      const boss = s.units.find((e) => e.side === 'enemy' && e.hp > 0 && unitById.get(e.defId)?.tags.includes('boss')
        && mine.some((u) => d2(u.pos, e.pos) < 520 * 520));
      if (boss && !covered(boss.pos)) {
        const near = mine.reduce((a, b) => (d2(a.pos, boss.pos) <= d2(b.pos, boss.pos) ? a : b));
        const mid = { x: (near.pos.x + boss.pos.x) / 2, y: (near.pos.y + boss.pos.y) / 2 };
        if (use(boss.pos) || use(mid)) return true;
      }
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 380));
      if (fighting.length < 2) return false;
      const p = frontSpot(s, ctx, who, fighting, m.radius);
      if (!p || covered(p) || stakeScore(s, p, m.radius) < 2) return false;
      return use(p);
    }
    case 'ambushMark': {
      if (st.charge < 1) return false;
      // (5.5) 적이 다가오는데 아직 맞붙지 않은 병력 무리를 그 자리에 잠복시킨다
      const ready = mine.filter((u) => !enemyNear(s, u.pos, 200) && enemyNear(s, u.pos, 650));
      if (ready.length < 4) return false;
      const c = centroid(ready);
      return ambushTargets(s, c, m.radius, who).length >= 4 && use(c);
    }
    case 'fieldBuild': {
      if (st.charge < 1 || !canPlaceFrame(s, who)) return false;
      // (5.6) 싸우는 무리 조금 뒤(내 기지 쪽)에 포대를 세운다. 적이 바로 곁이면 미룬다
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 420));
      if (fighting.length < 3) return false;
      const c = centroid(fighting); const back = { x: c.x - 120, y: c.y };
      if (enemyNear(s, back, 160)) return false;
      return use(back);
    }
    case 'droneSwarm': {
      // (5.22) 집결: 충전이 찼고 구조체가 없으면, 내 병력 곁에서 적이 가장 많이 몰린 곳(보스·중장갑 3배)에 모은다.
      // 맞붙은 내 병력이 둘 이상이고 그곳 적 점수가 4 이상(또는 보스)일 때만
      if (st.charge < 1 || swarmUnit(s, who)) return false;
      const fighting = mine.filter((u) => enemyNear(s, u.pos, 420));
      if (fighting.length < 2) return false;
      const foes = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && fighting.some((u) => d2(u.pos, e.pos) < 500 * 500));
      const wt = (e: UnitState) => { const tg = unitById.get(e.defId)?.tags; return tg?.includes('boss') || tg?.includes('heavy') ? 3 : 1; };
      let best: Vec2 | null = null, bs = 0;
      for (const c of foes.slice(0, 40)) {
        if (!mechanicTargetValid(s, ctx, c.pos, who)) continue;
        let sc = 0;
        for (const e of foes) if (d2(e.pos, c.pos) < 200 * 200) sc += wt(e);
        if (sc > bs) { bs = sc; best = c.pos; }
      }
      return bs >= 4 && use(best);
    }
    case 'tentacle': {
      if (st.charge < 1) return false;
      // (5.5) 내 병력 곁의 가장 큰 적을 붙잡는다
      let best: UnitState | null = null;
      for (const u of mine) { if (!enemyNear(s, u.pos, 320)) continue; const t = grabTarget(s, u.pos, 320); if (t && (!best || t.stats.maxHp > best.stats.maxHp)) best = t; }
      return !!best && use(best.pos);
    }
    case 'overdrive': {
      // 출력이 가득 찼고 강화복 곁에 적이 셋 이상(또는 강화복이 위험)이면 폭주
      const hero = suitHero(s, m, who);
      const od = overdriveOf(s, who);
      // 과열 운전 교리: 열이 HEAT_VENT 넘게 차거나 곁에 적이 없으면 식힌다 (멈춰 서기 전에)
      if (hero && od.level !== undefined && od.active > 0) {
        const fight = s.units.some((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, hero.pos) < 400 ** 2);
        return (od.level >= HEAT_VENT || (!fight && od.level > 0.25)) && useOverdrive(s, who).ok;
      }
      if (!hero || mstate(s, who).charge < 1 || od.heat > 0) return false;
      const near = s.units.filter((e) => e.side === 'enemy' && e.hp > 0 && d2(e.pos, hero.pos) < 300 ** 2).length;
      if (near < 3 && !(near >= 1 && hero.hp < hero.stats.maxHp * 0.5)) return false;
      return useOverdrive(s, who).ok;
    }
  }
  return false;
}

/** 과열 운전 교리: AI 가 폭주를 식히는 열 */
export const HEAT_VENT = 0.85;

/** 공성 병종: 멈춰 있고 적이 사거리 가까이 오면 전개 (AI 아군 · 자동 장치 공용) */
export function autoSiege(s: BattleState, mine: UnitState[], who: MechanicOwner): void {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const ids: number[] = [];
  for (const u of mine) {
    if (u.siegeState !== 'mobile' || !unitById.get(u.defId)?.siege) continue;
    const settled = u.order.type === 'idle' || (u.order.type === 'attackMove' && d2(u.pos, u.order.pos) < 70 ** 2);
    const reach = u.stats.attackRange * 1.3;
    if (settled && foes.some((f) => d2(f.pos, u.pos) <= reach * reach)) ids.push(u.uid);
  }
  if (ids.length) toggleSiege(s, ids, who);
}

/** (5.1.2) 자동 공성 해제까지 기다리는 시간(초) */
export const AUTO_UNSIEGE_SECONDS = 3;

/**
 * (5.1.2) 공성 중인데 사거리 안에 적도, 부술 시설도 없는 채로 AUTO_UNSIEGE_SECONDS 가 지나면 푼다.
 * 1초에 한 번 부른다. 이동 명령은 공성을 풀지 않으므로(4.7.2), 자동 공성이 고정만 하고 풀지 않으면
 * 포대가 처음 적을 만난 자리에 끝까지 남는다.
 */
export function autoUnsiege(s: BattleState, mine: UnitState[], who: MechanicOwner): void {
  const foes = s.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const ids: number[] = [];
  for (const u of mine) {
    if (u.siegeState !== 'sieged') { u.siegeIdle = 0; continue; }
    const reach = u.stats.attackRange + 60 + spotExtra(s, u); // 아이언클레드 「관측 사격」 교리: 관측된 먼 적
    const busy = !!u.targetPointId || foes.some((f) => d2(f.pos, u.pos) <= reach * reach);
    u.siegeIdle = busy ? 0 : (u.siegeIdle ?? 0) + 1;
    if (u.siegeIdle >= AUTO_UNSIEGE_SECONDS) ids.push(u.uid);
  }
  if (ids.length) toggleSiege(s, ids, who);
}

/** (4.26) 플레이어 주력 사령관의 장치 자동 사용: 1초마다 한 번 판단 */
export function autoMechanic(s: BattleState, ctx: BattleCtx): boolean {
  const m = mechanicOf(s, 'player');
  if (!m) return false;
  if (m.type === 'siegeMode') {
    const before = s.units.filter((u) => u.siegeState === 'sieged').length;
    const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0);
    autoUnsiege(s, mine, 'player');
    autoSiege(s, mine, 'player');
    return s.units.filter((u) => u.siegeState === 'sieged').length > before;
  }
  return planMechanic(s, ctx, 'player');
}

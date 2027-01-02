/** 교전: 대상 탐색 · 포탑 회전 · 사격 · 투사체 · 피해 계산 */
import { ambushStrike, bloodKill, bloodOn, huntDamage } from './deep';
import { addTakenBuff, chainFeared, dreadOn, weakenUnit } from './fear';
import { POLLEN_KEY, ancientFall } from './garden';
import { mendNearby, scalesFeed, shareWeight } from './aurea';
import { exmOnKill } from './exmachinaDoc';
import { corrodeMul, corrodeOnDeath, corrodeOnHit } from './corrode';
import { addEvidence, verdictMul, verdictOnDeath } from './verdict';
import { anvilGuard, forgeCore, forgeFlare, forgeOnKill, forgeOnLoss } from './forge';
import { januFall } from './janu';
import { twinShare } from './januDoc';
import { loopCatch, orrShatter } from './orrDoc';
import { ionCutKill } from './ionDoc';
import { auroraMul } from './aurora';
import { takeVolt, voltArc, voltImpact } from './storm';
import { wallBack } from './phalanx';
import { answerHit, ringAgain } from './mimic';
import { coldCatch } from './coldRoom';
import { inflowOnFall } from './pour';
import { dressAbsorb, glareMiss, wornAbsorb } from './wear';
import { studyMul, studyOnKill } from './study';
import { standIn } from './swap';
import { kaleidoBounce, mirrorBoost, mirrorBounce, mirrorIntercept, mirrorStruck, shieldReflect, splashBoost } from './mirror';
import { fieldKill, nameCalled, standFast } from './medal';
import { bountyOnKill } from './bounty';
import { behindMul, eleventhCatch, wallBetween, wallBlocks, wallTook } from './bulkhead';
import { slotSpin, wagerOnKill } from './cards';
import { dreamBonus, dreamStruck } from './dreams';
import { sunBonus } from './sundial';
import { crescendoMul, tempoOnLoss, drumReady, hushed, markDrum, markSweep, requiemOnKill, takeAccent, waveStrike } from './tempo';
import { masteredMechanic } from '../data/mastery';
import { heroAbsorbPulse, heroCreditKill, isHeroUnit } from './hero';
import { undyingCatch } from './charonDoc';
import { clapOnKill } from './tonicaDoc';
import { ultOnKill } from './ultimate';
import { RELIC_TURRET } from './relics';
import { dropSalvage, salvageValue } from './economy';
import { commanderById, unitById } from '../data/roster';
import { randRange } from './rng';
import { onSideKill } from './sideOps';
import { FLAME, isClose } from '../data/combatSound';
import { burstsSoft } from '../data/flight';
import { attackSound, BIG_HIT, heavyMark, hitSound, addShake, deathFx, emit, explosionFx, hitFx, sound } from './fx';
import type { BattleState, Id, MapPointDef, MissionDef, ProjectileDef, ProjectileState, Side, UnitDef, UnitState, Vec2 } from './types';
import { inCocoon } from './types';
import { escortAbsorb } from './drones';
import { motherShield } from './branDoc';
import { biomassMul, cocoonCatch, feastOnKill, inRegenCocoon } from './selinDoc';
import { layEgg } from './archeDoc';
import { mouthFall } from './odraDoc';
import { ursPullHit } from './urshaDoc';
import { chainKill } from './kshirDoc';
import { borAfterHit, borBreakMul } from './boreaDoc';
import { driveOnKill } from './skadiDoc';
import { callOnKill } from './halvarDoc';
import { addMail, mailAbsorb, mailOn } from './linneaDoc';
import { shareTarget, vesHop } from './vespaDoc';
import { hookOnFire, hookTaken, sharePain } from './sillaDoc';
import { burnDamageMul, burnPops, burnTimeFor, meltArmor, meltTaken, onBurnStack, onBurnTick, smotherCooldownMul } from './ignaDoc';
import { riseAt, wearWreck } from './gritDoc';
import { spawnUnit } from './spawn';
import { sortieBlocksHit, sortieOnKill, sortieOnLoss } from './sortieFx';
import { addFury, brawlLanded, brawlSwing } from './brawl';
import { pupilSwing, pupilUppercut, zrkStruck } from './zarkanDoc';
import { resolveGlobal } from './stats';
import { blockedAt, navOf } from './nav';
import { ULT_BOSS_PCT_CAP, ULT_BOSS_PCT_WINDOW, ULT_PCT_HIT_CAP, ULT_PCT_PER, ultContext, ultTuning } from './ultPower';
import { recallCatch } from './valkyrieDoc';
import { rearMul } from './seraphDoc';
import { shellLanded, spotReach, takeFirstShot } from './ironcladDoc';
import { takeCarry } from './teresDoc';
import { rieLastEcho } from './rienDoc';
import { harvestSoul } from './echoDoc';

/** 시뮬레이션 실행 중 바뀌지 않는 참조 정보 */
export interface BattleCtx {
  mission: MissionDef;
  pointDefs: Map<Id, MapPointDef>;
  theme: { player: string; enemy: string };
}

export const dist2 = (a: Vec2, b: Vec2) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const enemyOf = (side: Side): Side => (side === 'player' ? 'enemy' : 'player');
const TURN_RATE = 7;        // 포탑 회전 속도 rad/s
const AIM_TOLERANCE = 0.25; // 이 각도 이내면 사격

export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function rotateToward(cur: number, target: number, maxStep: number): number {
  const d = angleDiff(cur, target);
  return Math.abs(d) <= maxStep ? target : cur + Math.sign(d) * maxStep;
}

export function unitColor(ctx: BattleCtx, u: UnitState): string {
  return unitById.get(u.defId)?.visual.color ?? (u.side === 'player' ? ctx.theme.player : ctx.theme.enemy);
}

/* ───────────── 피해 ───────────── */

/** 방어막 → 장갑 순으로 피해 적용. 장갑은 피해를 최소 20% 까지만 깎는다(무적 방지) */
/** 5.2 궁극기 한 대가 더 주는 최대 체력 비례 피해 */
export function ultPctExtra(s: BattleState, u: UnitState, raw: number): number {
  let pct = Math.min(ULT_PCT_HIT_CAP, raw / ULT_PCT_PER);
  if (unitById.get(u.defId)?.tags.includes('boss')) {
    if (!u.ultPct || s.time - u.ultPct.since > ULT_BOSS_PCT_WINDOW) u.ultPct = { since: s.time, sum: 0 };
    pct = Math.max(0, Math.min(pct, (ultContext()?.bossCap ?? ULT_BOSS_PCT_CAP) - u.ultPct.sum));
    u.ultPct.sum += pct;
  }
  return Number.isFinite(u.stats.maxHp) ? u.stats.maxHp * pct : 0;
}

export function damageUnit(s: BattleState, ctx: BattleCtx, u: UnitState, raw: number, attackerUid: number | null = null, pierce = 0): void {
  if (attackerUid !== null && attackerUid >= 0) u.lastAttacker = attackerUid;
  if (u.hp <= 0 || raw <= 0) return;
  // 5.37 거울판 (세실리아): 체력 대신 금을 센다 (원거리는 되돌리고, 근접은 눈부시게)
  if (u.inLine) wallBack(s, ctx, u, raw, attackerUid); // 도르 「돌담」 교리
  if (u.mirror) { mirrorStruck(s, ctx, u, raw, attackerUid); return; }
  // 4.47 버티기 중에는 피해를 받지 않는다
  if (u.invulnUntil !== undefined && s.time < u.invulnUntil) return;
  // 5.11 땅속 길을 지나는 중에는 닿지 않는다
  if (u.passage && u.tunnelTo) return;
  // 5.84 격벽 (마르타): 벽 너머의 내 편에게는 닿지 않는다
  if (s.walls && wallBlocks(s, u, raw, attackerUid)) return;
  // 6.4 거울 닦기 (바칸트): 눈이 부신 적의 공격은 두 번에 한 번 빗나간다
  if (s.glareUntil !== undefined && u.side === 'player' && attackerUid !== null && attackerUid >= 0 && glareMiss(s, attackerUid)) return;
  u.hurtAt = s.time;
  // 자르칸 「맞받아치기」 교리: 자르칸이 맞으면 투지가 쌓인다
  if (u.defId === 'zrk_hero' && attackerUid !== null && attackerUid >= 0) zrkStruck(s, u, addFury);
  // 5.33 플레어 (포르낙스 6단계 이상): 맞은 곳 둘레의 다른 적에게 불꽃
  if (s.forgeOn && attackerUid !== null && attackerUid >= 0 && u.side === 'enemy') forgeFlare(s, ctx, u, raw, attackerUid);
  // 5.21 잠식 탄 (에반): 맞힌 쪽이 잠식 탄을 쏘면 겹을 쌓는다
  if (s.corrodeOn && attackerUid !== null && attackerUid >= 0) {
    corrodeOnHit(s, ctx, u, attackerUid);
    if (u.hp <= 0) return; // 5.28 포자 폭발에 이미 쓰러졌다
  }
  // 5.2 궁극기 피해: 고정 피해에 더해 최대 체력 비례 피해 (보스는 일정 시간 동안 합쳐 상한)
  if (ultTuning.pct && ultContext() && u.side === 'enemy') raw += ultPctExtra(s, u, raw);
  // 4.50 시간 정지: 받은 피해를 모아 두었다가 풀릴 때 한꺼번에 (ultimate.ts → releaseStasis)
  if (u.stasisUntil !== undefined && s.time < u.stasisUntil) { u.stasisBank = (u.stasisBank ?? 0) + raw; u.hitFlash = 0.05; return; }
  // 받는 피해 배율 (로건 진형·엄폐 기갑병 오라 등). 방어막·장갑보다 먼저 적용
  let dmg = raw * (u.stats.damageTaken ?? 1);
  // 11장 방패: 겨눈 쪽에서 날아온 직격은 막는다 (옆·뒤로 돌아가 치라는 규칙)
  if (u.stats.frontGuard && attackerUid !== null && attackerUid >= 0) dmg *= 1 - guardedBy(s, u, attackerUid);
  // 5.6 혈흔 추적: 크쉬르 병력은 표식 붙은 적을 더 세게 친다
  if (u.blood && attackerUid !== null && attackerUid >= 0 && bloodOn(s, u)) dmg *= huntDamage(s, u, s.units.find((x) => x.uid === attackerUid));
  // 5.13 종지기 (오연): 공포·겁먹음에 걸린 적은 dread 가 있는 공격에 더 아프게 맞는다
  if ((u.fearUntil !== undefined || u.buffs.length) && attackerUid !== null && attackerUid >= 0 && dreadOn(s, u)) {
    const by = s.units.find((x) => x.uid === attackerUid);
    if (by?.stats.dread) dmg *= 1 + by.stats.dread;
  }
  // 5.14 울림 말뚝 (테레스): 말뚝 곁의 적은 더 아프게 맞는다
  if (u.stakedUntil !== undefined && u.stakedUntil > s.time) dmg *= 1 + (u.stakeVuln ?? 0);
  // 5.21 잠식 (에반): 10겹 가득 찬 적은 누구에게 맞든 더 아프게 맞는다
  if (u.corrode) dmg *= corrodeMul(s, u);
  // 5.105 볕살 사수 (메리디아): 볕에 든 적을 더 아프게 친다
  if (s.dialOn && u.side === 'enemy' && attackerUid !== null && attackerUid >= 0) dmg *= sunBonus(s, attackerUid, u);
  // 5.109 오로라 (이바르): 장막을 지나는 공격은 내 것이면 세지고 적의 것이면 약해진다
  if (s.curtains && attackerUid !== null && attackerUid >= 0) dmg *= auroraMul(s, u, attackerUid);
  // 5.104 실 잣는 이 (레테): 잠든 적을 더 아프게 친다
  if (u.dream && attackerUid !== null && attackerUid >= 0) dmg *= dreamBonus(s, attackerUid);
  // 5.194 적 익히기 · 주석 · 펼친 책 (칼릭스)
  if (s.study || u.noted) dmg *= studyMul(s, u, attackerUid, dmg);
  // 5.31 판결 기입 (카논): 판결이 기입된 적은 누구에게 맞든 더 아프게 맞는다
  if (s.verdicts) dmg *= verdictMul(s, u);
  // 5.46 도시의 빛: 켠 거울탑만큼 적이 더 아프게 맞는다
  if (s.fw?.lit && u.side === 'enemy') dmg *= 1 + (ctx.mission.daylight ?? 0) * s.fw.lit;
  // 5.32 크레셴도 (토니카): 박마다 쌓인 만큼 누구에게 맞든 더 아프게 맞는다
  if (u.crescendo) dmg *= crescendoMul(s, u);
  // 5.84 내 뒤로 (마르타): 마르타 등 뒤의 내 편은 덜 맞는다
  if (u.side === 'player' && s.heroes) dmg *= behindMul(s, u);
  // 5.15 저울추 수호기 (아우레아): 곁의 다친 아군이 많을수록 덜 맞는다
  if (u.weightGuard) dmg *= 1 - u.weightGuard;
  // 5.23 신경 실 (실라): 이어진 실 가닥마다 덜 맞는다
  if (u.nerveGuard) dmg *= 1 - u.nerveGuard;
  // 실라 교리: 아픔 나누기(실 건너 곁 병력이 나눠 받는다) · 얽어매기(실이 걸린 적은 더 아프게)
  if (u.nerveLinks) dmg = sharePain(s, u, dmg);
  if (u.slHooks) dmg *= hookTaken(s, u);
  // 5.27 요격망 교리 (볼코바): 곁의 드론이 피해 일부를 대신 맞는다
  if (u.droneHp) dmg = escortAbsorb(s, u, dmg);
  // 5.29 어미의 방패 교리 (브란): 거신 곁의 내 병력이 받는 피해 일부를 거신이 대신 받는다
  if (s.brnShieldOn && u.side === 'player') dmg = motherShield(s, ctx, u, dmg);
  // 아우레아 「짐 나눠 지기」 교리: 곁의 저울추 수호기가 피해 일부를 대신 받는다
  if (u.side === 'player' && s.loadout.doctrineId === 'au_docLedger' && s.scalesOn) dmg = shareWeight(s, ctx, u, dmg);
  // 5.33 모루 수호자 (포르낙스): 자신은 덜 맞고, 곁의 아군이 받는 피해 일부를 대신 받는다
  if (s.anvilOn && u.side === 'player') dmg = anvilGuard(s, ctx, u, dmg);
  // 5.195 앞에 선 이 · 모두의 앞에 (모스): 모스가 아군의 피해를 대신 받는다
  if (u.side === 'player' && s.heroes) { dmg = standIn(s, ctx, u, dmg); if (dmg <= 0) return; }
  // 세라프 「후방 타격」 교리: 비행 병력이 사거리 긴 적을 더 세게 친다
  if (u.side === 'enemy' && attackerUid !== null && attackerUid >= 0 && s.loadout.doctrineId === 'sr_docCombined') dmg *= rearMul(s, u, attackerUid);
  // 5.16 굴절 (미로 굴절 사수): 어지러운 적은 더 아프게 맞는다
  if (u.dazedUntil !== undefined && u.dazedUntil > s.time && attackerUid !== null && attackerUid >= 0) {
    const by = s.units.find((x) => x.uid === attackerUid);
    const bonus = by ? unitById.get(by.defId)?.projectile.dazedBonus : undefined;
    if (bonus) dmg *= 1 + bonus;
  }
  // 4.47 결투: 결투 상대에게서는 더 세게, 다른 적에게서는 덜 맞는다
  if (u.duel && s.time < u.duel.until) dmg *= attackerUid === u.duel.partner ? u.duel.partnerMul : u.duel.otherMul;
  // 위상 회피 (3.5 위상 기원): 일정 간격마다 큰 공격 한 번을 몸을 비켜 흘린다. 장판처럼 잔피해(5 미만)에는 쓰지 않는다
  const ev = u.stats.phaseEvade ?? 0;
  if (ev > 0 && dmg >= 5 && s.time >= (u.phaseReadyAt ?? 0)) {
    u.phaseReadyAt = s.time + ev;
    emit(s, 'spark', u.pos, '#7ff0ff', { count: 6, speed: 50, life: 0.35, size: 2.5 });
    return;
  }
  // 출격 보급품 「충격 흡수판」: 병력마다 처음 받는 큰 피해 한 번을 무효로
  if (s.sortieFx && sortieBlocksHit(s, u, dmg)) return;
  // 린네아 「서리 갑옷」 교리: 넘친 회복으로 쌓인 얼음 갑옷이 먼저 막는다
  if (u.linMail) { dmg = mailAbsorb(s, u, dmg); if (dmg <= 0) { u.hitFlash = 0.08; return; } }
  // 6.4 바칸트: 궁극기의 빛 갑옷 → 입은 갑옷이 차례로 먼저 맞는다
  if (u.dress) { dmg = dressAbsorb(s, u, dmg); if (dmg <= 0) { u.hitFlash = 0.08; return; } }
  if (u.worn?.length) { wornAbsorb(s, u, dmg, pierce); u.hitFlash = 0.08; return; }
  let absorbed = 0;
  if (u.shield > 0) {
    absorbed = Math.min(u.shield, dmg);
    u.shield -= absorbed;
    dmg -= absorbed;
    if (dmg <= 0) { u.hitFlash = 0.08; if (s.scalesOn) scalesFeed(s, u, absorbed, attackerUid); return; }
  }
  // 이그나 「쇠 녹이기」 교리: 화상 겹만큼 장갑이 녹고 더 아프게 맞는다
  const melt = u.burnUntil !== undefined ? burning(s, u) : 0;
  if (melt) dmg *= meltTaken(s, u, melt);
  dmg = Math.max(dmg - Math.max(0, u.stats.armor - pierce - (melt ? meltArmor(s, u, melt) : 0)), dmg * 0.2);
  // 변이 변태 중: 단단한 고치 껍질이 피해를 70% 막는다 (그 대신 움직이지도 쏘지도 못한다)
  if (u.buffs.length && inCocoon(u, s.time)) dmg *= 0.3;
  // 셀린 고치 재생 교리: 생체 병력이 체력 25% 아래로 떨어지면 3초 고치 (맞지 않고 체력을 되찾는다)
  if (s.selDoc === 'cocoon' && cocoonCatch(s, u, dmg)) return;
  // 4.47 버티기: 체력 25% 아래로 처음 떨어지는 순간 그 자리에서 멈추고 잠깐 무적
  const floor = u.stats.maxHp * 0.25;
  if (u.stats.lastStand && !u.lastStandUsed && u.hp - dmg < floor) {
    u.lastStandUsed = true;
    u.hp = Math.max(1, Math.min(u.hp, floor));
    u.invulnUntil = s.time + u.stats.lastStand;
    u.hitFlash = 0.12;
    emit(s, 'ring', u.pos, '#ffb347', { life: u.stats.lastStand, size: u.radius * 5 });
    emit(s, 'spark', u.pos, '#ffd08a', { count: 16, speed: 140, life: 0.5, size: 3, drag: 2 });
    sound(s, 'duel', u.pos);
    return;
  }
  // 5.84 열하루째 (마르타): 곁의 내 편은 체력이 1 아래로 내려가지 않는다
  if (s.eleventhOn && eleventhCatch(s, u, dmg)) return;
  // 발키리 「궤도 회수」 교리: 강하 병력이 크게 다치면 쓰러지는 대신 궤도로 끌어올린다
  if (u.side === 'player' && s.loadout.doctrineId === 'vk_docOrbital' && recallCatch(s, u, dmg)) return;
  // 카론 「꺼지지 않는 넋」 교리: 넋을 태워 쓰러지지 않는다
  if (u.hp - dmg <= 0 && u.side === 'player' && s.loadout.doctrineId === 'cha_docToll' && undyingCatch(s, ctx, u, dmg)) return;
  // 5.34 야누 쌍둥이: 전장에 선 몸이 쓰러지면 숨은 몸이 그 자리에 나와 계속 싸운다
  if (s.orrLoops?.length && u.side === 'player' && loopCatch(s, u, dmg)) return; // 오르 「시간 고리」 교리
  if (u.twin && s.januOn && u.side === 'player') dmg = twinShare(s, u, dmg); // 야누 「겹친 몸」 교리: 숨은 몸이 나눠 받는다
  if (u.hp - dmg <= 0 && u.twin && s.januOn && januFall(s, u)) return;
  // 5.33 태양핵 (포르낙스 9단계 이상): 한 번 다시 일어선다
  if (u.hp - dmg <= 0 && (u.forgeTier ?? 0) > 0 && !u.forgeRevived && forgeCore(s, u)) return;
  // 5.107 마지막 점호 · 전원 차렷 (하겐): 한 번은 버틴다
  if (u.hp - dmg <= 0 && (u.rank || u.rollCall !== undefined) && standFast(s, u)) return;
  if (s.coldRoom && u.side === 'player' && u.hp - dmg <= 0 && !(u.stats.revive && !u.revived) && coldCatch(s, u)) return; // 6.3 냉동실 (요람): 쓰러지는 대신 얼음 침대에
  // 5.8 부활의 빛 (천인): 전투마다 처음 쓰러질 때 그 자리에서 다시 일어선다
  if (u.hp - dmg <= 0 && u.stats.revive && !u.revived) {
    u.revived = true;
    u.hp = Math.max(1, u.stats.maxHp * Math.min(1, u.stats.revive));
    u.invulnUntil = s.time + 0.8;
    u.hitFlash = 0.12;
    emit(s, 'flash', u.pos, '#fff6dc', { life: 0.3, size: u.radius * 4 });
    emit(s, 'ring', u.pos, '#ffd77a', { life: 0.8, size: u.radius * 6 });
    emit(s, 'spark', u.pos, '#ffd77a', { count: 10, speed: 90, life: 0.6, size: 2.5 });
    return;
  }
  // 5.15 천칭 (아우레아): 실제로 깎인 양(보호막 포함)을 접시에 올린다
  if (s.scalesOn) scalesFeed(s, u, absorbed + Math.min(dmg, u.hp), attackerUid);
  if (u.dream) dreamStruck(s, ctx, u, dmg); // 5.104 잠든 적: 깨울지 보고, 이어진 꿈으로 다른 적에게
  u.hp -= dmg;
  u.hitFlash = 0.12;
  if (u.giveBack || u.defId === 'an_belfry') answerHit(s, ctx, u, dmg, attackerUid); // 6.2 맞받아치기 · 빈 종루 (아나포라)
  if (u.hp <= 0) onUnitKilled(s, ctx, u);
}

/** 11장 방패가 막는 방향: 겨눈 쪽 좌우 이 각도(라디안) 안 */
export const FRONT_GUARD_ARC = Math.PI / 3;

/** 방패가 막는 비율: 때린 쪽이 겨눈 방향 부채꼴 안에 있으면 frontGuard, 아니면 0 */
export function guardedBy(s: BattleState, u: UnitState, attackerUid: number): number {
  const a = s.units.find((x) => x.uid === attackerUid);
  if (!a) return 0;
  const dir = Math.atan2(a.pos.y - u.pos.y, a.pos.x - u.pos.x);
  return Math.abs(angleDiff(dir, u.turretAngle)) <= FRONT_GUARD_ARC ? Math.min(0.9, u.stats.frontGuard ?? 0) : 0;
}

/** 5.8 성광 보호막이 다시 차기 시작하는 '안 맞은 시간'(초) */
export const GRACE_WAIT = 4;

/** (4.13) 흡혈 회복: 최대 체력을 넘지 않는다 */
export function drainHeal(s: BattleState, u: UnitState | undefined, amount: number): void {
  if (u && u.hp > 0 && amount > 0) u = shareTarget(s, u); // 베스파 「생기 나누기」 교리: 곁의 가장 다친 병력에게
  if (!u || u.hp <= 0 || amount <= 0 || u.hp >= u.stats.maxHp) return;
  u.hp = Math.min(u.stats.maxHp, u.hp + amount);
  if (amount >= 4) emit(s, 'spark', u.pos, '#c58bff', { count: 2, speed: 40, life: 0.3, size: 2 });
}

/** 4.56 바로 쓰러뜨린다 (영혼 수확의 희생: 막·장갑·무적과 상관없이) */
export function killUnit(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  if (u.hp <= 0) return;
  u.hp = 0;
  onUnitKilled(s, ctx, u);
}

/** 4.75 화상 폭발: 반지름·피해 */
export const BURN_POP_RADIUS = 60;
export const BURN_POP_DAMAGE = 40;

function onUnitKilled(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  const def = unitById.get(u.defId);
  deathFx(s, u.pos, u.radius, unitColor(ctx, u), unitById.get(u.defId));
  if (u.side === 'enemy') { s.kills++; if (unitById.get(u.defId)?.tags.includes('boss')) s.bossFell = { at: s.time, x: u.pos.x, y: u.pos.y }; heroCreditKill(s, u); bountyOnKill(s, u); ultOnKill(s, u); onSideKill(s, ctx, u); if (u.blood) bloodKill(s, u); if (u.corrode) corrodeOnDeath(s, u); if (u.wager) wagerOnKill(s, u); if (s.selDoc === 'feast') feastOnKill(s, u); if (s.loadout.mainCommanderId === 'skadi') driveOnKill(s, u); if (s.loadout.mainCommanderId === 'halvar') callOnKill(s, ctx, u); if (s.verdicts || u.verdictAt !== undefined) verdictOnDeath(s, u); if (s.ultRuns?.length) requiemOnKill(s, u); if (s.loadout.doctrineId === 'tn_docForte') clapOnKill(s, u); if (s.forgeOn) forgeOnKill(s, u); ionCutKill(s, u); if (s.loadout.doctrineId === 'exm_docJudge') exmOnKill(s, u); if (s.loadout.doctrineId === 'hg_docField') fieldKill(s, u); } else if (u.rank) nameCalled(s, u);
  if (u.side !== 'enemy' && def?.tempo) tempoOnLoss(s, u);
  if (u.side === 'enemy' && s.loadout.mainCommanderId === 'kshir') chainKill(s, u); // 크쉬르 「연이은 사냥」 교리
  if (u.side === 'enemy' && s.study) studyOnKill(s, ctx, u); // 칼릭스 「덧쓰는 기록」 · 「이어 읽기」
  if (u.defId === 'odr_mouth') mouthFall(s, ctx, u); // 오드라 「굴 요새」 교리: 부서진 입구 둘레 땅이 꺼진다
  if (u.side !== 'enemy' && u.forgeSpent) forgeOnLoss(s, u, ctx);
  // 5.36 걸어 다니는 고목 (루엔): 쓰러진 자리에 싹 하나
  if (u.side !== 'enemy' && def?.deathSprout) ancientFall(s, u);
  // 출격 보급품 고급·최상급 규칙 (처치·손실)
  if (s.sortieFx) { if (u.side === 'enemy') sortieOnKill(s, u, def); else if (u.controller === 'player') sortieOnLoss(s, u, def); }
  // 4.75 화상 5겹으로 쓰러진 적은 터지며 곁으로 불이 옮는다
  if (burning(s, u) >= BURN_MAX && burnPops(s, u)) { // 이그나 「열기 장막」 교리: 터지지 않는다
    u.burnStacks = 0;
    const side: Side = u.side === 'enemy' ? 'player' : 'enemy';
    damageArea(s, ctx, side, u.pos, BURN_POP_RADIUS, BURN_POP_DAMAGE, 0.5);
    for (const e of s.units) if (e.side === u.side && e.hp > 0 && dist2(e.pos, u.pos) <= (BURN_POP_RADIUS + e.radius) ** 2) applyBurn(s, e, 2);
    emit(s, 'ring', u.pos, BURN_COLOR, { life: 0.45, size: BURN_POP_RADIUS * 2 });
    emit(s, 'ember', u.pos, '#ffb347', { count: 10, speed: 120, life: 0.6, size: 3 });
    sound(s, 'boomSmall');
  }
  const who = u.controller === 'player' || u.controller === 'allyAI' ? u.controller : null;
  if (who && def) {
    // 잔향 기원 (3.8): 쓰러진 자리에서 파동 (분신은 파동도 잔해도 남기지 않는다)
    if (u.stats.echoPulse && !u.echo) {
      damageArea(s, ctx, u.side, u.pos, 80, u.stats.maxHp * u.stats.echoPulse, 1, u.uid);
      emit(s, 'ring', u.pos, '#b9a6ff', { life: 0.5, size: 160 });
      heroAbsorbPulse(s, who, u.pos);
    }
    if (u.stats.inflow) inflowOnFall(s, u); // 7.0 물결족 「흘러듦」
    if (u.echo) return;
    layEgg(s, u); // 아르케 「알 낳기」 교리
    vesHop(s, ctx, u); // 베스파 「숙주 갈아타기」 교리
    orrShatter(s, u, who); // 오르 「깨진 시간」 교리
    rieLastEcho(s, u); // 리엔 「마지막 메아리」 교리
    // 4.56 망자의 행진: 최근에 쓰러진 내 병력을 기억한다 (사령관 유닛·건물·소환물 제외, 20초)
    if (def.cost && !def.tags.includes('structure') && !isHeroUnit(u) && def.lifetime === undefined) {
      const g = (s.graves ??= []);
      g.push({ defId: u.defId, who, at: s.time, maxHp: u.stats.maxHp });
      while (g.length && (g[0].at < s.time - 20 || g.length > 60)) g.shift();
    }
    // 아르케 운반수 (3.32): 등에 업고 있던 새끼들이 쏟아진다
    if (def.deathSpawn) {
      for (let i = 0; i < def.deathSpawn.count; i++) {
        const a = (i / def.deathSpawn.count) * Math.PI * 2;
        const c = spawnUnit(s, def.deathSpawn.unitId, u.side, who, { x: u.pos.x + Math.cos(a) * (u.radius + 8), y: u.pos.y + Math.sin(a) * (u.radius + 8) });
        if (c) c.parentUid = u.uid;
      }
    }
    // 고철 기원 (3.6): 자재 일부 환급(그 사령관 몫으로) + 재조립용 잔해
    if (u.stats.scrapRefund) {
      const back = Math.round((def.cost.alloy ?? 0) * u.stats.scrapRefund);
      if (who === 'player') s.resources.alloy += back; else if (s.ally) s.ally.alloy += back;
    }
    leaveWreck(s, u, who);
    if (def.tags.includes('mech') || def.tags.includes('vehicle')) dropGrabScrap(s, u, def, who);
  }
  if (u.side === 'enemy') {
    // 5.11 적 알집: 쓰러지면 새끼가 쏟아져 하던 일을 잇는다
    if (def?.deathSpawn && !who) {
      for (let i = 0; i < def.deathSpawn.count; i++) {
        const a = (i / def.deathSpawn.count) * Math.PI * 2;
        const c = spawnUnit(s, def.deathSpawn.unitId, u.side, u.controller, { x: u.pos.x + Math.cos(a) * (u.radius + 8), y: u.pos.y + Math.sin(a) * (u.radius + 8) }, structuredClone(u.order), u.waveId);
        if (c) c.parentUid = u.uid;
      }
    }
    // 출격 보급품 「현상금 계약」: 처치 보상 배율 (기본 1)
    const bk = resolveGlobal('killBounty', 1, s.modifiers.player);
    s.resources.ether += Math.round((def?.bounty?.ether ?? 0) * bk);
    // 자재는 잔해로 떨어진다 → 아군이 주워야 들어온다
    dropSalvage(s, ctx, u.pos, Math.round(salvageValue(def) * bk));
    gainBiomass(s, u, def?.stats.maxHp ?? 0);
    if (def) leaveRemnant(s, u, def);
    killHeal(s, u);
  }
}

/** 심연 등반 유물 「피의 서약」: 적이 쓰러진 자리 곁(KILL_HEAL_RADIUS)의 내 병력이 최대 체력의 일부를 되찾는다 */
export const KILL_HEAL_RADIUS = 140;
function killHeal(s: BattleState, dead: UnitState): void {
  const k = resolveGlobal('killHeal', 0, s.modifiers.player);
  if (k <= 0) return;
  const r2 = KILL_HEAL_RADIUS * KILL_HEAL_RADIUS;
  for (const a of s.units) {
    if (a.controller !== 'player' || a.hp <= 0 || a.hp >= a.stats.maxHp) continue;
    if (dist2(a.pos, dead.pos) > r2) continue;
    a.hp = Math.min(a.stats.maxHp, a.hp + a.stats.maxHp * k);
  }
}

/** who 의 사령관과 장치 상태 (mechanics.ts 의 mechanicOf·mstate 와 같은 규칙. 순환 import 를 피해 여기 따로 둔다) */
function ownerCommander(s: BattleState, who: 'player' | 'allyAI') {
  const id = who === 'player' ? s.loadout.mainCommanderId : s.ally?.commanderId;
  return id ? commanderById.get(id) : undefined;
}
function ownerState(s: BattleState, who: 'player' | 'allyAI') {
  if (who === 'player' || !s.ally) return s.mechanic;
  return (s.ally.mechanic ??= { beacon: null, charge: 0 });
}

/** 5.7 고철 집게 (브란): 거신 곁에서 부서진 적·내 기계가 고철 더미로 남는다 (무게: 보통 1, 장갑 2, 중장갑 3) */
function dropGrabScrap(s: BattleState, u: UnitState, def: UnitDef, who: 'player' | 'allyAI'): void {
  const m = ownerCommander(s, who)?.mechanic;
  if (m?.type !== 'scrapGrab' || u.defId === m.heroId || def.tags.includes('structure')) return;
  const r2 = m.dropRadius * m.dropRadius;
  if (!s.units.some((g) => g.defId === m.heroId && g.controller === who && g.hp > 0 && dist2(g.pos, u.pos) <= r2)) return;
  const r = (ownerState(s, who).scrap ??= []);
  r.push({ pos: { x: u.pos.x, y: u.pos.y }, n: def.tags.includes('heavy') ? 3 : def.tags.includes('armored') ? 2 : 1, at: s.time });
  if (r.length > 60) r.shift();
}

/** 재조립 장치가 있으면, 쓰러진 그 사령관의 생산 병력(소환물 제외)을 잔해로 남긴다 */
function leaveWreck(s: BattleState, u: UnitState, who: 'player' | 'allyAI'): void {
  const c = ownerCommander(s, who);
  if (c?.mechanic?.type !== 'reassemble' || u.parentUid !== undefined) return;
  if (!c.units.some((d) => d.id === u.defId)) return;
  if (wearWreck(s, u, who)) return; // 그리트 「고철 껴입기」 교리: 곁 병력이 잔해를 덧대 입는다
  const w = (ownerState(s, who).wrecks ??= []);
  const rise = riseAt(s, u, who); // 그리트 「재기동」 교리
  w.push({ defId: u.defId, pos: { x: u.pos.x, y: u.pos.y }, at: s.time, ...(rise !== undefined ? { rise } : {}) });
  if (w.length > 40) w.shift();
}

/** 망령 일으키기 (3.35): 장치가 raiseDead 인 쪽마다, 쓰러진 적(보스·시설 제외)을 넋으로 남긴다.
 *  거대 자석 (3.36): 장치가 magnet 인 쪽마다, 쓰러진 적을 쇳덩이로 남긴다 (무게: 보통 1, 장갑 2, 중장갑 3) */
function leaveRemnant(s: BattleState, u: UnitState, def: UnitDef): void {
  if (u.echo) return;
  for (const who of s.ally ? (['player', 'allyAI'] as const) : (['player'] as const)) dropGrabScrap(s, u, def, who);
  for (const who of s.ally ? (['player', 'allyAI'] as const) : (['player'] as const)) {
    if (ownerCommander(s, who)?.mechanic?.type !== 'magnet') continue;
    const r = (ownerState(s, who).scrap ??= []);
    r.push({ pos: { x: u.pos.x, y: u.pos.y }, n: def.tags.includes('heavy') ? 3 : def.tags.includes('armored') ? 2 : 1, at: s.time });
    if (r.length > 60) r.shift();
  }
  if (def.phases || def.spawner || def.tags.includes('structure') || def.stats.moveSpeed <= 0) return;
  for (const who of s.ally ? (['player', 'allyAI'] as const) : (['player'] as const)) {
    const oc = ownerCommander(s, who);
    if (oc?.mechanic?.type !== 'raiseDead') continue;
    const rm = masteredMechanic(oc, s.mastery?.[who]) as Extract<typeof oc.mechanic, { type: 'raiseDead' }>; // 숙련 「부르는 소리」: 더 먼 넋도
    // 3.36.2 패시브: 그 사령관 병력 곁에서 쓰러진 적만 넋이 된다
    const r2 = rm.radius * rm.radius;
    if (!s.units.some((a) => a.controller === who && a.hp > 0 && dist2(a.pos, u.pos) <= r2)) continue;
    if (harvestSoul(s, u.pos, u.stats.maxHp, who)) continue; // 에코 「넋 거두기」 교리: 넋이 다친 병력을 채운다
    const r = (ownerState(s, who).remnants ??= []);
    r.push({ defId: u.defId, pos: { x: u.pos.x, y: u.pos.y }, at: s.time });
    if (r.length > 40) r.shift();
  }
}

/** 공생 기원 생체량: 그 사령관의 생체 유닛 근처에서 적이 죽으면 쌓인다 (장치가 biomass 인 쪽마다 따로) */
export function gainBiomass(s: BattleState, dead: UnitState, enemyMaxHp: number): void {
  for (const who of s.ally ? (['player', 'allyAI'] as const) : (['player'] as const)) {
    const oc = ownerCommander(s, who);
    const m = oc && masteredMechanic(oc, s.mastery?.[who]); // 3.20 지휘 숙련(생체량 흡수)
    const st = ownerState(s, who);
    if (m?.type !== 'biomass' || st.charge >= 1) continue;
    const r2 = m.gainRadius * m.gainRadius;
    const near = s.units.some((a) => a.controller === who && a.hp > 0 && dist2(a.pos, dead.pos) <= r2
      && (unitById.get(a.defId)?.tags.includes('bio') ?? false));
    if (!near) continue;
    st.charge = Math.min(1, st.charge + enemyMaxHp / m.capacity * resolveGlobal('mechCharge', 1, s.modifiers[who]) * biomassMul(s, who));
    // 급성 변이 교리: 생체량이 2배로 튄다
    emit(s, 'spark', dead.pos, '#c58cff', { count: biomassMul(s, who) > 1 ? 10 : 5, speed: biomassMul(s, who) > 1 ? 90 : 60, life: 0.5, size: 3 });
  }
}

export function damagePoint(s: BattleState, pointId: Id, raw: number, /** 지점 위치: 주면 그 위를 덮은 방벽이 먼저 받는다 */ at?: Vec2): void {
  const p = s.points[pointId];
  if (!p || p.hp === null || p.hp <= 0) return;
  // 5.3 방벽(로건·린네아 등)이 덮은 기지·지점은 근접·광선·포물선·폭발 피해도 방벽이 먼저 받는다
  if (at && p.owner) {
    for (const fx of s.effects) {
      if (fx.done || fx.effect.kind !== 'barrier' || fx.side !== p.owner || fx.hp <= 0) continue;
      if (dist2(at, fx.pos) > fx.effect.radius ** 2) continue;
      const take = Math.min(fx.hp, raw);
      fx.hp -= take; raw -= take;
      emit(s, 'spark', at, '#7fe8ff', { count: 3, speed: 120, life: 0.2, size: 2 });
      if (raw <= 0) return;
    }
  }
  // 심연 등반 유물 「기지 보강판」: 내 기지(내가 가진 지점)가 받는 피해를 줄인다 (최소 0.25배)
  if (p.owner === 'player') {
    const k = resolveGlobal('baseDamageTaken', 1, s.modifiers.player);
    if (k !== 1) raw *= Math.max(0.25, k);
  }
  p.hp = Math.max(0, p.hp - raw);
  p.hitFlash = 0.12;
  if (pointId === 'playerBase') sound(s, 'baseHit');
}

/** 범위 피해. 구조물(hp 있는 지점)에는 siegeMul 적용 */
export function damageArea(
  s: BattleState, ctx: BattleCtx, side: Side, pos: Vec2, radius: number, damage: number, siegeMul: number,
  attackerUid: number | null = null, pierce = 0, /** 4.48 보스에게 주는 피해 배율 */ bossMul = 1,
): void {
  const r2 = radius * radius;
  for (const u of s.units) {
    if (u.side === side || u.hp <= 0) continue;
    const k = bossMul !== 1 && unitById.get(u.defId)?.tags.includes('boss') ? bossMul : 1;
    if (dist2(u.pos, pos) <= (radius + u.radius) ** 2) damageUnit(s, ctx, u, damage * k, attackerUid, pierce);
  }
  for (const p of ctx.mission.map.points) {
    const st = s.points[p.id];
    if (!st || st.hp === null || st.owner === side || st.owner === null) continue;
    if (dist2(p.pos, pos) <= r2 + p.radius * p.radius) damagePoint(s, p.id, damage * siegeMul, p.pos);
  }
}

/* ───────────── 대상 탐색 ───────────── */

/** 사거리(또는 시야) 안 가장 가까운 적 유닛. 없으면 null */
/**
 * 사거리 안 가장 가까운 적. 단, 공격하지 않는 유닛(수리 드론 등)은 최후순위:
 * 사거리 안에 싸우는 유닛이 하나도 없을 때만 노린다. (범위 피해에는 그대로 맞는다)
 */
/** 5.14 울림 말뚝 (테레스): 말뚝 곁의 적을 노릴 때 더 닿는 사거리 (stakeReach 가 있는 유닛만) */
export function reachTo(s: BattleState, u: UnitState, t: UnitState | null | undefined): number {
  if (u.stats.stakeReach && t && (t.stakedUntil ?? 0) > s.time) return u.stats.stakeReach;
  return u.siegeState === 'sieged' && t?.spottedUntil !== undefined ? spotReach(s, u, t) : 0; // 아이언클레드 「관측 사격」 교리
}

/** 5.14 말뚝 곁의 적 가운데 사거리(range + stakeReach) 안에서 가장 가까운 것 (숨은 적은 말뚝이 이미 드러냈다) */
export function findStakedEnemy(s: BattleState, u: UnitState, range: number): UnitState | null {
  const reach = u.stats.stakeReach ?? 0;
  if (!reach) return null;
  let best: UnitState | null = null;
  let bestD = (range + reach) ** 2;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0 || !((o.stakedUntil ?? 0) > s.time)) continue;
    const d = dist2(o.pos, u.pos) - o.radius * o.radius;
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

/** 숨은 유닛이 드러나는 거리 (3.34) */
export const VEIL_REVEAL = 90;

export function findNearestEnemy(s: BattleState, u: UnitState, range: number): UnitState | null {
  let best: UnitState | null = null;
  let bestD = range * range;
  let passive: UnitState | null = null;
  let passiveD = range * range;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0 || o.riftHeld) continue;
    const d = dist2(o.pos, u.pos) - o.radius * o.radius;
    // 숨은 유닛(일식 속·은신 병종)은 가까이 와야 보인다
    // revealAt 0 은 붙어 서도 보이지 않는다 (미로의 틈 덫 위에 큰 적이 올라서서 맞지 않는 덫을 끝없이 때리며 멈추지 않게)
    if (o.veiledUntil !== undefined && o.veiledUntil > s.time && !(o.exposedUntil !== undefined && o.exposedUntil > s.time)
      && (o.revealAt === 0 || d > (o.revealAt ?? VEIL_REVEAL) ** 2)) continue;
    // 셀린 고치 재생 교리: 고치는 표적으로 고르지 않는다 (맞지 않는 고치가 적을 붙잡아 기지를 지키는 미끼가 되지 않게)
    if (s.selDoc === 'cocoon' && o.selCocoonAt !== undefined && inRegenCocoon(s, o)) continue;
    if (o.stats.attackDamage <= 0) {
      if (d < passiveD) { passiveD = d; passive = o; }
    } else if (d < bestD) { bestD = d; best = o; }
  }
  return best ?? passive;
}

/** 지점 방어포(기지 등): 사거리 안 가장 가까운 적에게 즉발 사격 */
const POINT_SHOT: ProjectileDef = { style: 'rail', speed: 0, color: '#bff4ff', trailLength: 0, splashRadius: 0 };
export function updatePointTurrets(s: BattleState, ctx: BattleCtx, dt: number): void {
  for (const p of ctx.mission.map.points) {
    const st = s.points[p.id];
    const tur = p.turret ?? (p.kind === 'relic' && p.relic === 'turretControl' ? RELIC_TURRET : undefined);
    if (!tur || !st || st.owner === null || (st.hp !== null && st.hp <= 0)) continue;
    st.cooldown = Math.max(0, st.cooldown - dt);
    if (st.cooldown > 0) continue;
    let best: UnitState | null = null;
    let bestD = (tur.range + p.radius) ** 2;
    for (const o of s.units) {
      if (o.side === st.owner || o.hp <= 0) continue;
      const d = dist2(o.pos, p.pos);
      if (d < bestD) { bestD = d; best = o; }
    }
    if (!best) continue;
    st.cooldown = tur.cooldown;
    s.projectiles.push({
      id: s.nextId++, ownerUid: -1, side: st.owner, from: { ...p.pos }, pos: { ...best.pos }, target: { ...best.pos },
      targetUid: best.uid, targetPointId: null, damage: tur.damage, siegeMultiplier: 1, def: POINT_SHOT,
      progress: 1, trail: [], impacted: false, fade: 0,
    });
  }
}

/** 사거리 안의 공격 가능한 적 구조물 */
export function findEnemyStructure(s: BattleState, ctx: BattleCtx, u: UnitState, range: number): MapPointDef | null {
  for (const p of ctx.mission.map.points) {
    const st = s.points[p.id];
    if (!st || st.hp === null || st.hp <= 0 || st.owner === null || st.owner === u.side) continue;
    if (dist2(p.pos, u.pos) <= (range + p.radius) ** 2) return p;
  }
  return null;
}

/* ───────────── 사격 ───────────── */

export function updateWeapons(s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>, dt: number): void {
  cleaveCtx = ctx;
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    u.cooldown = Math.max(0, u.cooldown - dt);
    u.hitFlash = Math.max(0, u.hitFlash - dt);
    u.muzzleFlash = Math.max(0, u.muzzleFlash - dt);
    u.recoil = Math.max(0, u.recoil - dt * 4);
    if (u.pendingCleave && s.time >= u.pendingCleave.at) {
      const pc = u.pendingCleave; u.pendingCleave = undefined;
      const pj = unitById.get(u.defId)?.projectile;
      if (pj?.cleave) {
        const tg = pc.targetUid === null ? null : units.get(pc.targetUid) ?? null;
        const R = pj.cleave.radius;
        const aim = { x: u.pos.x + Math.cos(pc.dir) * R * 0.6, y: u.pos.y + Math.sin(pc.dir) * R * 0.6 };
        cleave(s, u, tg && tg.hp > 0 ? tg : null, aim, pj, pc.mul);
      }
    }

    const def = unitById.get(u.defId);
    if (!def) continue;
    // 방어막 재생
    if (u.stats.maxShield && u.stats.shieldRegen) u.shield = Math.min(u.stats.maxShield, u.shield + u.stats.shieldRegen * dt);
    // 5.8 성광 보호막 (천인): GRACE_WAIT 초 동안 안 맞으면 초당 최대치의 25%씩 다시 찬다
    if (u.stats.grace && u.stats.maxShield && u.shield < u.stats.maxShield && s.time - (u.hurtAt ?? -99) >= GRACE_WAIT) u.shield = Math.min(u.stats.maxShield, u.shield + u.stats.maxShield * 0.25 * dt);
    // 재생 조직 (공생 기원): 초당 최대 체력의 일정 비율 회복
    if (u.stats.regen && u.hp < u.stats.maxHp && u.stats.regen > 0) u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.maxHp * u.stats.regen * dt);
    // 4.75 열기 과급: 체력이 조금씩 닳는다 (쓰러뜨리지는 않는다)
    else if (u.stats.regen && u.stats.regen < 0 && u.hp > 1) u.hp = Math.max(1, u.hp + u.stats.maxHp * u.stats.regen * dt);
    // 린네아 「서리 갑옷」 교리: 체력이 가득 찼으면 회복이 얼음 갑옷으로 쌓인다
    else if (u.stats.regen && u.stats.regen > 0 && u.controller === 'player' && mailOn(s)) addMail(s, u, u.stats.maxHp * u.stats.regen * dt);
    if (u.burnUntil !== undefined) { tickBurn(s, ctx, u); if (u.hp <= 0) continue; }
    // 4.75 열기 오라: 곁의 적이 달아오른다
    if (def.burnAura && s.time >= (u.heatAt ?? 0)) {
      u.heatAt = s.time + def.burnAura.every;
      const R = def.burnAura.radius;
      for (const e of s.units) if (e.side !== u.side && e.hp > 0 && dist2(e.pos, u.pos) <= (R + e.radius) ** 2) applyBurn(s, e, 1);
      emit(s, 'ember', u.pos, BURN_COLOR, { count: 3, speed: R * 0.9, life: 0.6, size: 2.6 });
    }
    // 변이 변태 중(고치 속)에는 쏘지 않는다
    if (u.buffs.length && inCocoon(u, s.time)) continue;
    // 5.13 공포에 질린 적은 쏘지도 고치지도 않는다
    if (u.fearUntil !== undefined && s.time < u.fearUntil) continue;
    // 5.16 틈 속에 삼켜진(5.21 다른 차원으로 보내진) 적도 쏘지 않는다
    if (u.riftHeld) continue;
    // 5.32 쉼표 (토니카): 걸린 동안은 공격하지 못한다
    if (u.hushUntil !== undefined && hushed(s, u)) continue;
    // 5.33 벼려지는 중 (포르낙스): 그 자리에서 쏘지 않는다
    if (u.forgeUntil !== undefined && s.time < u.forgeUntil) continue;

    // 수리 드론: 가장 많이 다친 아군 수리
    if (u.stats.healPerSecond) {
      healNearby(s, u, dt);
      continue;
    }
    if (u.stats.attackDamage <= 0) continue;

    const target = u.targetUid !== null ? units.get(u.targetUid) : undefined;
    let aimAt: Vec2 | null = null;
    if (target && target.hp > 0) aimAt = target.pos;
    else if (u.targetPointId) aimAt = ctx.pointDefs.get(u.targetPointId)?.pos ?? null;
    if (!aimAt) {
      // 대상이 없으면 포탑을 차체 방향으로 천천히 복귀
      u.turretAngle = rotateToward(u.turretAngle, u.facing, TURN_RATE * 0.4 * dt);
      continue;
    }
    const want = Math.atan2(aimAt.y - u.pos.y, aimAt.x - u.pos.x);
    u.turretAngle = rotateToward(u.turretAngle, want, TURN_RATE * dt);

    const range = u.stats.attackRange + (target ? target.radius + reachTo(s, u, target) : ctx.pointDefs.get(u.targetPointId!)?.radius ?? 0);
    if (dist2(aimAt, u.pos) > range * range) continue;
    if (Math.abs(angleDiff(u.turretAngle, want)) > AIM_TOLERANCE || u.cooldown > 0) continue;
    // 5.32 팀파니 거상 (토니카): 강박 직후에만 친다
    if (def.tempo?.kind === 'drum' && !drumReady(s, u)) continue;

    const live = target && target.hp > 0 ? target : null;
    fire(s, u, live, live ? leadAim(u, live, unitById.get(u.defId)?.projectile.speed ?? 0) : aimAt);
  }
}

/**
 * 움직이는 대상을 쏠 때 탄이 도착할 즈음의 위치를 겨눈다 (예측 사격).
 * 이게 없으면 빠른 차량(호송대 등)은 비행 시간 동안 빠져나가 절대 맞지 않는다.
 * 방향을 꺾는 대상은 여전히 빗나갈 수 있다 → 회피는 남는다.
 */
function leadAim(u: UnitState, t: UnitState, speed: number): Vec2 {
  if (speed <= 0 || (t.vel.x === 0 && t.vel.y === 0)) return t.pos;
  let ax = t.pos.x, ay = t.pos.y;
  for (let i = 0; i < 2; i++) {
    const time = Math.hypot(ax - u.pos.x, ay - u.pos.y) / speed;
    ax = t.pos.x + t.vel.x * time;
    ay = t.pos.y + t.vel.y * time;
  }
  return { x: ax, y: ay };
}

const SHOT_SOUND = {
  bullet: 'shotLight', tracer: 'shotLight', shell: 'shotHeavy', grenade: 'shotHeavy',
  rail: 'shotRail', beam: 'shotBeam', missile: 'shotMissile',
} as const;

function fire(s: BattleState, u: UnitState, target: UnitState | null, aimAt: Vec2): void {
  const def = unitById.get(u.defId)!;
  // 4.45 버프가 탄을 바꿀 수 있다 (과부하 폭주: 손바닥 광선 연사)
  let pj = def.projectile;
  for (const b of u.buffs) if (b.projectile) pj = b.projectile;
  u.cooldown = u.stats.attackCooldown;
  if (u.burnUntil !== undefined) u.cooldown *= smotherCooldownMul(s, u, burning(s, u)); // 이그나 「열기 장막」 교리
  hookOnFire(s, u, target); // 실라 「얽어매기」 교리
  u.muzzleFlash = 0.06;
  // 5.15 빛의 서기 (아우레아): 쏠 때마다 곁의 가장 다친 아군을 조금 고친다
  if (pj.mend) mendNearby(s, u, pj.mend);
  u.recoil = 1;
  // 5.5 잠복: 숨은 채 하는 첫 공격은 더 세고, 매복 표식이면 맞은 적을 묶는다
  const amb = ambushStrike(s, u);
  if (amb?.stun) pj = { ...pj, stun: Math.max(pj.stun ?? 0, amb.stun) };
  // 5.32 강박 (토니카): 강박이 걸린 공격은 더 세고, 토니카 병력은 강박 공격 모양이 달라진다
  const acc = u.accent !== undefined ? takeAccent(u) : 1;
  const strong = acc !== 1;
  const hitMul = (amb?.mul ?? 1) * acc * (def.jackpot ? slotSpin(s, u, def.jackpot) : 1) * (u.icFirst ? takeFirstShot(u) : 1); // 아이언클레드 「급속 전개」: 펴고 난 첫 탄
  const tp = def.tempo;
  if (tp?.kind === 'drum') u.drumUntil = undefined;
  if (strong && tp?.kind === 'sweep' && pj.cleave) {
    pj = { ...pj, cleave: { ...pj.cleave, radius: tp.radius, arc: tp.arc } };
    markSweep(s, u, Math.atan2(aimAt.y - u.pos.y, aimAt.x - u.pos.x), tp.radius);
  }
  if (pj.cleave?.delay) {
    // 5.9 내리치기: 노린 쪽으로 돌아 휘두르기 시작, 피해는 땅에 닿는 순간 (updateWeapons 가 푼다)
    const aimDir = Math.atan2(aimAt.y - u.pos.y, aimAt.x - u.pos.x);
    const dir = slamDir(s, u, aimDir, pj.cleave.radius);
    u.facing = u.turretAngle = dir;
    // 다른 쪽을 내리치면 노린 적은 부채꼴 안에 있을 때만 맞는다 (보이는 대로)
    const keepTarget = dir === aimDir;
    attackSound(s, def, 'slash', u.pos, true); // 5.58 크게 감아 내리는 바람 소리
    u.pendingCleave = { at: s.time + pj.cleave.delay, dir, targetUid: keepTarget ? target?.uid ?? null : null, mul: hitMul };
    return;
  }
  if (pj.cleave) { cleave(s, u, target, aimAt, pj, hitMul); return; }
  // 5.37 거울판 (세실리아): 거울판 곁의 내 편을 노린 적 원거리 공격은 거울판으로 날아간다
  if (s.mirrorOn && target && u.side === 'enemy') { const mp = mirrorIntercept(s, u, target); if (mp) { target = mp; aimAt = mp.pos; } }
  const focus = focusMul(u, target, pj);
  // 5.84 격벽 (마르타): 벽 너머를 노린 적의 탄은 벽에 맞고 끝난다
  const wall = s.walls && target && u.side === 'enemy' ? wallBetween(s, u.pos, target.pos) : null;
  if (wall) { wallTook(s, wall.wall, u.stats.attackDamage * hitMul * focus, wall.at); aimAt = wall.at; }
  const barrel = (def.visual.turret?.length ?? def.visual.size) + 2;
  const from = { x: u.pos.x + Math.cos(u.turretAngle) * barrel, y: u.pos.y + Math.sin(u.turretAngle) * barrel };
  const proj: ProjectileState = {
    id: s.nextId++,
    ownerUid: u.uid,
    side: u.side,
    from,
    pos: { ...from },
    target: { x: aimAt.x, y: aimAt.y },
    targetUid: wall ? null : target?.uid ?? null,
    targetPointId: target ? null : u.targetPointId,
    damage: wall ? 0 : u.stats.attackDamage * hitMul * focus,
    siegeMultiplier: u.siegeMul,
    chill: u.stats.chill || undefined,
    volt: wall ? undefined : takeVolt(u),
    shatter: u.stats.shatter || undefined,
    burn: u.stats.burn || undefined,
    lifesteal: u.stats.lifesteal || undefined,
    def: pj,
    progress: 0,
    trail: [],
    impacted: false,
    fade: 0,
  };
  // 빔은 즉발 처리 (레일은 매우 빠른 탄으로 비행)
  if (pj.style === 'beam' || pj.speed <= 0) proj.progress = 1;
  s.projectiles.push(proj);
  // 다중 포신: 나머지 발은 목표 주변에 흩뿌린다 (범위 피해 무기 전제. 순서대로 조금씩 늦게 출발하는 효과는 생략)
  const volley = pj.volley ?? 1;
  for (let i = 1; i < volley; i++) {
    const ang = randRange(s, 0, Math.PI * 2);
    const r = randRange(s, 14, 34);
    s.projectiles.push({
      ...proj, id: s.nextId++, volt: undefined, pos: { ...from }, trail: [], targetUid: null, targetPointId: null,
      target: { x: aimAt.x + Math.cos(ang) * r, y: aimAt.y + Math.sin(ang) * r },
    });
  }
  attackSound(s, def, SHOT_SOUND[pj.style], from, false, pj.style);
  if (strong && tp?.kind === 'wave' && cleaveCtx) waveStrike(s, cleaveCtx, u, target, aimAt, tp, proj.damage);
  if (tp?.kind === 'drum') markDrum(s, aimAt, pj.splashRadius ?? 60);
  // 5.9 집중이 쌓일수록 포구 빛이 커진다
  if (focus > 1) emit(s, 'spark', from, '#cfe4ff', { count: 1 + Math.round((focus - 1) * 4), speed: 70, life: 0.3, size: 1.6 + focus });
  // 은신 병종은 쏘는 순간 잠깐 드러난다 (일식 속은 예외: updateEclipse 가 지운다)
  if (def.stealth) u.exposedUntil = s.time + 1.2;
  if (def.tags.includes('heavy') || def.tags.includes('siege')) {
    emit(s, 'smoke', from, '#5a6570', { count: 2, speed: 40, life: 0.6, size: 6, dir: u.turretAngle, spread: 0.8 });
  }
}

/** 5.9 집중 (심판의 첨탑): 같은 적을 잇달아 쏘면 한 발마다 피해가 step 씩 늘어 최대 1+max 배. 대상이 바뀌면 처음부터 */
export function focusMul(u: UnitState, target: UnitState | null, pj: ProjectileDef): number {
  const r = pj.focusRamp;
  if (!r) return 1;
  if (!target) { u.focusUid = undefined; u.focusHits = 0; return 1; }
  const carry = u.trCarry !== undefined && u.focusUid !== target.uid ? takeCarry(u) : undefined; // 테레스 「사냥감 몰이」 교리
  u.focusHits = u.focusUid === target.uid ? (u.focusHits ?? 0) + 1 : carry ?? 0;
  u.focusUid = target.uid;
  return 1 + Math.min(r.max, r.step * u.focusHits);
}

/** 4.47 근접 휩쓸기: 앞쪽 부채꼴 안의 적 모두에게 곧바로 피해. 노린 적은 부채꼴 밖이어도 맞는다. 흡혈은 깎은 체력 합으로 */
function cleave(s: BattleState, u: UnitState, target: UnitState | null, aimAt: Vec2, pj: ProjectileDef, ambushMul = 1): void {
  const ctx = cleaveCtx;
  if (!ctx) return;
  const dir = Math.atan2(aimAt.y - u.pos.y, aimAt.x - u.pos.x);
  const half = (pj.cleave!.arc * Math.PI) / 180;
  const R = pj.cleave!.radius;
  let drained = 0;
  const hit: UnitState[] = [];
  // 4.77 자르칸: 주먹 수를 세어 어퍼컷이면 더 세게
  const sw = isHeroUnit(u) ? brawlSwing(s, u) : null;
  // 자르칸 「제자 가르치기」 교리: 자르칸 곁의 근접 병력도 주먹을 센다 (0 이면 제자 아님)
  const pupil = sw || u.side !== 'player' ? 0 : pupilSwing(s, u);
  const punch = u.stats.attackDamage * (sw?.mul ?? 1) * (pupil || 1) * ambushMul;
  for (const e of s.units) {
    if (e.side === u.side || e.hp <= 0) continue;
    const isTarget = e === target;
    if (!isTarget) {
      const d2 = dist2(e.pos, u.pos);
      if (d2 > (R + e.radius) ** 2) continue;
      if (d2 > 1 && Math.abs(angleDiff(dir, Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x))) > half) continue;
    }
    const before = e.hp;
    damageUnit(s, ctx, e, punch, u.uid, pj.armorPierce ?? 0);
    drained += before - Math.max(0, e.hp);
    hit.push(e);
    if (e.hp > 0) {
      hitStatus(s, e, pj); if (u.stats.chill) applyChill(s, e, u.stats.chill); if (u.stats.burn) applyBurn(s, e, u.stats.burn);
      if (pj.taunt) taunt(s, e, u, pj.taunt);
      if (pj.knock) knockBack(s, ctx, e, u.pos, pj.knock);
    }
  }
  // 5.57 맞는 소리는 휘두름 한 번에 하나 (여럿이 맞아도 노린 적, 없으면 처음 맞은 적의 재질로)
  const felt = target && hit.includes(target) ? target : hit[0];
  if (!felt && u.targetPointId && !target) hitSound(s, unitById.get(u.defId), pj.style, 'metal', aimAt, punch); // 구조물
  if (felt) { hitSound(s, unitById.get(u.defId), pj.style, unitById.get(felt.defId), felt.pos, punch); heavyMark(s, u, felt, u.pos, punch); }
  if (sw) brawlLanded(s, ctx, u, sw, hit, dir, punch);
  if (pupil > 1) pupilUppercut(s, u, hit);
  // 5.190 정전기 (폭풍족): 가득 찬 전기가 맞은 적 곁으로 옮겨붙는다
  if (felt && u.stats.static) { const share = takeVolt(u); if (share) voltArc(s, ctx, u, u.side, felt.pos, new Set(hit.map((e) => e.uid)), punch * share); }
  // 5.37 만화경 (세실리아): 내 편 근접 공격도 곁의 다른 적에게 한 번 튄다
  if (s.kaleido && u.side === 'player' && hit.length) kaleidoBounce(s, ctx, punch, hit[0], u.uid, new Set(hit.map((e) => e.uid)));
  // 4.55 연쇄 베기: 벤 자리에서 곁의 다른 적에게 chain 번 튄다 (한 번에 절반 피해, 같은 적은 한 번만)
  const chains = Math.floor(u.stats.chain ?? 0);
  if (chains > 0 && hit.length) {
    let from = hit[0].pos;
    const done = new Set(hit.map((e) => e.uid));
    for (let k = 0; k < chains; k++) {
      let best: UnitState | null = null, bd = CHAIN_RANGE * CHAIN_RANGE;
      for (const e of s.units) {
        if (e.side === u.side || e.hp <= 0 || done.has(e.uid)) continue;
        const d = dist2(e.pos, from);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      done.add(best.uid);
      const before = best.hp;
      damageUnit(s, ctx, best, u.stats.attackDamage * CHAIN_MUL, u.uid, pj.armorPierce ?? 0);
      drained += before - Math.max(0, best.hp);
      for (let i = 1; i <= 3; i++) emit(s, 'ember', { x: from.x + (best.pos.x - from.x) * i / 4, y: from.y + (best.pos.y - from.y) * i / 4 }, pj.color ?? '#7fe9ff', { life: 0.22, size: 2.4 });
      emit(s, 'spark', best.pos, pj.color ?? '#7fe9ff', { count: 4, speed: 110, life: 0.22, size: 2 });
      from = best.pos;
    }
  }
  // 노린 것이 적 구조물(지점)이면 그것도 친다
  if (!target && u.targetPointId) damagePoint(s, u.targetPointId, u.stats.attackDamage * u.siegeMul, ctx.pointDefs.get(u.targetPointId)?.pos);
  if (u.stats.lifesteal && drained > 0) drainHeal(s, u, drained * u.stats.lifesteal);
  if (pj.cleave!.flame) {
    // 4.75 화염 방사: 부채꼴을 따라 불꽃이 뻗는다
    const mouth = { x: u.pos.x + Math.cos(dir) * (u.radius + 4), y: u.pos.y + Math.sin(dir) * (u.radius + 4) };
    emit(s, 'ember', mouth, pj.color ?? BURN_COLOR, { count: 7, speed: R * 2.4, life: 0.4, size: 3.2, dir, spread: half * 1.6, drag: 2 });
    emit(s, 'ember', mouth, '#ffe08a', { count: 3, speed: R * 1.6, life: 0.3, size: 2.2, dir, spread: half });
    attackSound(s, unitById.get(u.defId)!, 'shotBeam', u.pos);
    return;
  }
  u.swingAt = s.time;
  if (pj.cleave!.slam) { slamFx(s, u, dir, R, half, pj.color ?? '#9fd8e8', hit.length); return; }
  const tip = { x: u.pos.x + Math.cos(dir) * R * 0.7, y: u.pos.y + Math.sin(dir) * R * 0.7 };
  emit(s, 'spark', tip, pj.color ?? '#ffb347', { count: 5, speed: 120, life: 0.25, size: 2.2, dir, spread: half });
  attackSound(s, unitById.get(u.defId)!, 'slash', u.pos, true);
}
/** 5.9 내리치기 방향: 지난번과 같은 쪽만 치지 않도록, 둘레에 다른 쪽(70도 넘게 벗어난) 적이 있으면 그쪽을 친다.
 *  노린 적은 부채꼴 밖이어도 맞으므로 피해를 잃지 않는다 */
function slamDir(s: BattleState, u: UnitState, aim: number, R: number): number {
  const last = u.pendingCleave?.dir ?? u.lastSlamDir;
  let dir = aim;
  if (last !== undefined && Math.abs(angleDiff(aim, last)) < 1.2) {
    let best = 0;
    for (const e of s.units) {
      if (e.side === u.side || e.hp <= 0 || dist2(e.pos, u.pos) > (R + e.radius) ** 2) continue;
      const a = Math.atan2(e.pos.y - u.pos.y, e.pos.x - u.pos.x), d = Math.abs(angleDiff(a, last));
      if (d > 1.2 && d > best) { best = d; dir = a; }
    }
  }
  u.lastSlamDir = dir;
  return dir;
}

/** 5.9 내리치기가 땅에 닿을 때: 부채꼴을 따라 흙더미·충격파, 끝자리에 번쩍임, 화면 흔들림 */
function slamFx(s: BattleState, u: UnitState, dir: number, R: number, half: number, color: string, hits: number): void {
  const at = (k: number, a = 0) => ({ x: u.pos.x + Math.cos(dir + a) * R * k, y: u.pos.y + Math.sin(dir + a) * R * k });
  const tip = at(0.72);
  emit(s, 'flash', tip, '#e8fbff', { life: 0.14, size: R * 0.7 }); s.particles[s.particles.length - 1].blow = true;
  emit(s, 'ring', tip, color, { life: 0.42, size: R * 0.9 });
  emit(s, 'ring', u.pos, color, { life: 0.55, size: R * 1.15 });
  for (const a of [-half * 0.6, 0, half * 0.6]) {
    const p = at(0.55, a);
    emit(s, 'debris', p, '#4a4034', { count: 3, speed: 150, life: 0.7, size: 3.2, dir: dir + a, spread: 1.2 });
    emit(s, 'smoke', p, '#5a564c', { count: 2, speed: 50, life: 1, size: R * 0.22, drag: 1.4, dir: dir + a, spread: 1.6 });
  }
  emit(s, 'spark', tip, color, { count: 8, speed: 200, life: 0.3, size: 2.2, dir, spread: half * 2 });
  addShake(s, hits > 0 ? 0.22 : 0.12);
  sound(s, 'boomSmall', tip);
}

/** 4.77 도발: 보스·시설이 아니면 sec 초 동안 by 만 노린다 */
export function taunt(s: BattleState, e: UnitState, by: UnitState, sec: number): void {
  const t = unitById.get(e.defId)?.tags ?? [];
  if (t.includes('boss') || t.includes('structure')) return;
  if (e.tauntUid !== by.uid) emit(s, 'spark', e.pos, '#ff4d5e', { count: 3, speed: 60, life: 0.35, size: 2.2, dir: -Math.PI / 2, spread: 0.8 });
  e.tauntUid = by.uid;
  e.tauntUntil = s.time + sec;
  e.targetUid = by.uid; e.targetPointId = null;
}

/** 4.77 들이받기: from 에서 먼 쪽으로 dist 만큼 민다 (보스·시설·붙박이 제외, 막힌 곳으로는 밀지 않음) */
export function knockBack(s: BattleState, ctx: BattleCtx, e: UnitState, from: Vec2, dist: number): void {
  const t = unitById.get(e.defId)?.tags ?? [];
  if (t.includes('boss') || t.includes('structure') || t.includes('train') || e.stats.moveSpeed <= 0) return;
  const dx = e.pos.x - from.x, dy = e.pos.y - from.y, d = Math.hypot(dx, dy) || 1;
  const { width, height } = ctx.mission.map;
  const nav = navOf(ctx.mission);
  for (const k of [1, 0.6, 0.3]) {
    const to = { x: Math.max(4, Math.min(width - 4, e.pos.x + (dx / d) * dist * k)), y: Math.max(4, Math.min(height - 4, e.pos.y + (dy / d) * dist * k)) };
    if (nav && blockedAt(nav, to)) continue;
    e.leapFrom = { ...e.pos }; e.leapAt = s.time;
    e.pos = to; e.path = undefined; e.vel.x = 0; e.vel.y = 0;
    emit(s, 'debris', to, '#8a7468', { count: 4, speed: 80, life: 0.5, size: 3 });
    return;
  }
}

/** 5.24 갈고리: to 쪽으로 dist 만큼 끌어온다 (to 의 70 앞까지만. 보스·시설·열차·붙박이 제외, 막힌 곳으로는 끌지 않음) */
export function hookPull(s: BattleState, ctx: BattleCtx, e: UnitState, to: Vec2, dist: number, /** 이만큼 앞에서 멈춘다 */ keep = 70): void {
  const t = unitById.get(e.defId)?.tags ?? [];
  if (t.includes('boss') || t.includes('structure') || t.includes('train') || e.stats.moveSpeed <= 0) return;
  const dx = to.x - e.pos.x, dy = to.y - e.pos.y, d = Math.hypot(dx, dy) || 1;
  const pull = Math.min(dist, d - keep - e.radius);
  if (pull <= 4) return;
  const nav = navOf(ctx.mission);
  for (const k of [1, 0.6, 0.3]) {
    const p = { x: e.pos.x + (dx / d) * pull * k, y: e.pos.y + (dy / d) * pull * k };
    if (nav && blockedAt(nav, p)) continue;
    e.leapFrom = { ...e.pos }; e.leapAt = s.time;
    e.pos = p; e.path = undefined; e.vel.x = 0; e.vel.y = 0;
    emit(s, 'spark', p, '#c9c2b4', { count: 4, speed: 90, life: 0.3, size: 2 });
    return;
  }
}

/** 연쇄 베기가 튀는 거리·피해 비율 (4.55) */
const CHAIN_RANGE = 150;
const CHAIN_MUL = 0.5;
/** cleave 가 damageUnit 에 넘길 ctx (fire 는 ctx 를 받지 않아서 updateWeapons 가 잠깐 맡겨 둔다) */
let cleaveCtx: BattleCtx | null = null;

function healNearby(s: BattleState, u: UnitState, dt: number): void {
  const range = u.stats.healRange ?? 120;
  let best: UnitState | null = null;
  let worst = 0.999;
  for (const o of s.units) {
    if (o.side !== u.side || o.uid === u.uid || o.hp <= 0) continue;
    const ratio = o.hp / o.stats.maxHp;
    if (ratio < worst && dist2(o.pos, u.pos) <= range * range) { worst = ratio; best = o; }
  }
  u.targetUid = best?.uid ?? null;
  if (!best) return;
  best.hp = Math.min(best.stats.maxHp, best.hp + (u.stats.healPerSecond ?? 0) * dt);
  u.turretAngle = Math.atan2(best.pos.y - u.pos.y, best.pos.x - u.pos.x);
  if (s.time % 0.3 < dt) emit(s, 'ember', best.pos, '#7dffb0', { count: 1, speed: 30, life: 0.5, size: 2 });
}

/* ───────────── 투사체 ───────────── */

const TRAIL_MAX = 8;

export function updateProjectiles(
  s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>, dt: number,
  absorbByBarrier: (p: ProjectileState) => boolean,
): void {
  let w = 0;
  for (let i = 0; i < s.projectiles.length; i++) {
    const p = s.projectiles[i];
    if (p.impacted) {
      // 빔·레일 잔상
      p.fade -= dt;
      if (p.fade > 0) s.projectiles[w++] = p;
      continue;
    }
    if (p.progress < 1) {
      const total = Math.sqrt(dist2(p.from, p.target)) || 1;
      p.progress = Math.min(1, p.progress + (p.def.speed * dt) / total);
      p.trail.push({ x: p.pos.x, y: p.pos.y });
      if (p.trail.length > (p.def.trailLength ?? TRAIL_MAX)) p.trail.shift();
      p.pos.x = p.from.x + (p.target.x - p.from.x) * p.progress;
      p.pos.y = p.from.y + (p.target.y - p.from.y) * p.progress;
      // 포물선 탄은 방벽 위로 넘어간다
      if (!p.def.arc && absorbByBarrier(p)) continue;
      if (p.progress < 1) { s.projectiles[w++] = p; continue; }
    } else {
      p.pos.x = p.target.x;
      p.pos.y = p.target.y;
      // 5.3 즉발 광선도 방벽 밖에서 안으로 쏘면 방벽이 받는다
      if (!p.def.arc && absorbByBarrier(p)) continue;
    }
    impact(s, ctx, units, p);
    p.impacted = true;
    if (p.def.style === 'beam' || p.def.style === 'rail') {
      p.fade = p.def.linger ?? 0.14;
      s.projectiles[w++] = p;
    }
  }
  s.projectiles.length = w;
}

/** 냉기가 늦출 수 있는 한도: 이동 속도 70% 아래로는 안 내린다 (겹쳐도 최대 30%) */
export const CHILL_FLOOR = 0.7;
export const CHILL_TIME = 2;
/** (4.8) 서리 기원 냉기: 맞을 때마다 amount 만큼 더 느려지고(최대 30%), 마지막으로 맞은 뒤 2초 지나면 풀린다.
 *  이미 더 세게 느려졌거나 얼어 있으면 건드리지 않는다. 구조물(이동 속도 0)은 상관없다 */
export function applyChill(s: BattleState, u: UnitState, amount: number): void {
  if (u.stats.moveSpeed <= 0) return;
  const cur = s.time < u.slowUntil ? u.slowFactor : 1;
  if (cur < CHILL_FLOOR) return;
  u.slowFactor = Math.max(CHILL_FLOOR, cur - amount);
  u.slowUntil = Math.max(u.slowUntil, s.time + CHILL_TIME);
  u.chilledUntil = s.time + CHILL_TIME;
}

/** 4.75 화상 (이그나): 최대 겹, 겹마다 초당 피해, 마지막으로 맞은 뒤 꺼지기까지, 피해 간격 */
export const BURN_MAX = 5;
export const BURN_DPS = 4;
export const BURN_TIME = 3;
export const BURN_TICK = 0.5;
export const BURN_COLOR = '#ff7a2e';
/** 맞을 때마다 화상을 n 겹 더 쌓고(최대 5), 3초 동안 다시 맞지 않으면 꺼진다. 구조물·이미 쓰러진 유닛은 받지 않는다 */
export function applyBurn(s: BattleState, u: UnitState, n: number): void {
  if (u.hp <= 0 || n <= 0) return;
  if (unitById.get(u.defId)?.tags.includes('structure')) return;
  const live = u.burnUntil !== undefined && s.time < u.burnUntil ? (u.burnStacks ?? 0) : 0;
  u.burnStacks = Math.min(BURN_MAX, live + Math.max(1, Math.round(n)));
  if (!live) u.burnTick = s.time + BURN_TICK;
  u.burnUntil = s.time + burnTimeFor(s, u, BURN_TIME); // 이그나 「들불」 교리: 빨리 꺼진다
  onBurnStack(s, u, live, u.burnStacks);
}
export function burning(s: BattleState, u: UnitState): number {
  return u.burnUntil !== undefined && s.time < u.burnUntil ? (u.burnStacks ?? 0) : 0;
}
/** 화상 피해: BURN_TICK 마다 겹 × 초당 피해 (막·장갑 무시) */
function tickBurn(s: BattleState, ctx: BattleCtx, u: UnitState): void {
  if (u.burnUntil === undefined) return;
  if (s.time >= u.burnUntil) { u.burnStacks = 0; u.burnUntil = undefined; return; }
  if (s.time < (u.burnTick ?? 0)) return;
  u.burnTick = (u.burnTick ?? s.time) + BURN_TICK;
  const n = u.burnStacks ?? 0;
  if (n <= 0) return;
  damageUnit(s, ctx, u, BURN_DPS * n * BURN_TICK * burnDamageMul(s, u), null, 999);
  // 이그나 교리: 열기 장막(느려짐)·쇠 녹이기(쇳물)·들불(곁으로 옮는다)
  const spread = u.hp > 0 ? onBurnTick(s, u, n) : null;
  if (spread) applyBurn(s, spread, 1);
  emit(s, 'ember', u.pos, n >= BURN_MAX ? '#ffd24a' : BURN_COLOR, { count: 1 + (n >> 1), speed: 30, life: 0.5, size: 2 + n * 0.4, dir: -Math.PI / 2, spread: 1.2 });
}

/** (3.33) 감속·정지 탄: 맞은 유닛에 상태를 건다. 구조물(이동 속도 0)은 정지만 받는다 */
function hitStatus(s: BattleState, u: UnitState, d: ProjectileDef): void {
  // 5.13 곡소리·사슬 (오연)
  if (d.weaken) weakenUnit(s, u, d.weaken.amount, d.weaken.duration);
  if (d.chainFeared) chainFeared(s, u, d.chainFeared);
  // 5.36 꽃가루 (루엔 꽃가루 사수): 받는 피해 + (겹치지 않고 시간만 새로)
  if (d.pollen) addTakenBuff(s, u, POLLEN_KEY, d.pollen.duration, d.pollen.taken);
  if (d.slow && !(s.time < u.slowUntil && u.slowFactor <= d.slow.factor)) {
    u.slowFactor = d.slow.factor; u.slowUntil = s.time + d.slow.duration;
  }
  if (d.stun) {
    u.slowFactor = 0; u.slowUntil = Math.max(u.slowUntil, s.time + d.stun);
    u.cooldown = Math.max(u.cooldown, d.stun);
    emit(s, 'ring', u.pos, '#7ff0ff', { life: Math.min(1, d.stun), size: u.radius * 2.6 });
  }
}

function impact(s: BattleState, ctx: BattleCtx, units: Map<number, UnitState>, p: ProjectileState): void {
  const color = p.def.color ?? (p.side === 'player' ? ctx.theme.player : ctx.theme.enemy);
  const splash = p.def.splashRadius ?? 0;
  // 5.37 거울판 (세실리아): 거울판으로 날아간 적 공격은 거울판만 맞는다 (범위 탄도 퍼지지 않는다)
  if (s.mirrorOn && p.side === 'enemy' && p.targetUid !== null) {
    const mt = units.get(p.targetUid);
    if (mt?.mirror) { if (mt.hp > 0) { damageUnit(s, ctx, mt, p.damage, p.ownerUid); hitFx(s, mt.pos, '#e8eef8', false); } return; }
  }
  if (splash > 0) {
    // 5.37 거울판 곁에 떨어진 내 편 범위 탄은 더 세다
    const sm = s.mirrorOn && p.side === 'player' ? splashBoost(s, units.get(p.ownerUid), p.target) : 1;
    // 흡혈 (범위 탄): 맞은 적 가운데 가장 많이 깎인 하나만큼 (여럿을 맞혀도 한 대 친 몫)
    const drink = p.lifesteal && p.side === 'player' ? s.units.filter((u) => u.side !== p.side && u.hp > 0 && dist2(u.pos, p.target) <= (splash + u.radius) ** 2).map((u) => [u, u.hp] as const) : null;
    // 보레아 「얼려 부수기」 교리: 범위 탄도 노린 적의 얼음은 깬다
    const aimed = p.targetUid !== null ? units.get(p.targetUid) : undefined;
    const crack = aimed && aimed.hp > 0 && p.side === 'player' && s.loadout.mainCommanderId === 'borea' && dist2(aimed.pos, p.target) <= (splash + aimed.radius) ** 2 ? borBreakMul(s, aimed, units.get(p.ownerUid)) : 1;
    damageArea(s, ctx, p.side, p.target, splash, p.damage * sm, p.siegeMultiplier, p.ownerUid, p.def.armorPierce ?? 0);
    if (p.def.again) ringAgain(s, p); // 6.2 먼 골짜기 (아나포라)
    if (crack > 1 && aimed && aimed.hp > 0) damageUnit(s, ctx, aimed, p.damage * sm * (crack - 1), p.ownerUid, p.def.armorPierce ?? 0);
    if (drink) drainHeal(s, units.get(p.ownerUid), Math.max(0, ...drink.map(([u, hp]) => hp - Math.max(0, u.hp))) * p.lifesteal!);
    const byId = units.get(p.ownerUid)?.defId ?? '';
    const byDef = unitById.get(byId);
    const soft = !!byDef && p.def.style === byDef.projectile.style && burstsSoft(byId);
    explosionFx(s, p.target, splash, color, FLAME.has(byId) || soft, !!byDef && (FLAME.has(byId) || (soft ? 'soft' : p.def.style === byDef.projectile.style && isClose(byDef)))); // 불길은 터지지 않는다 (5.58)
    // 5.57 폭발음 위에, 노린 적이 실제로 맞았으면 그 몸이 울리는 소리
    const struck = p.targetUid !== null ? units.get(p.targetUid) : undefined;
    if (struck && struck.hurtAt === s.time) { hitSound(s, unitById.get(byId), p.def.style, unitById.get(struck.defId), struck.pos, p.damage); heavyMark(s, units.get(p.ownerUid), struck, p.from, p.damage); }
    else if (soft) hitSound(s, byDef, p.def.style, 'stone', p.target, p.damage); // 5.152 폭발음이 없으므로, 땅에 떨어져도 물건이 터지는 소리는 난다
    if (p.side === 'player' && s.loadout.mainCommanderId === 'ironclad') shellLanded(s, units.get(p.ownerUid), p.target); // 아이언클레드 「탄막 사격」 교리
    // 4.75 쇳물 탄: 떨어진 자리에 불 웅덩이
    if (p.def.pool) {
      const z = p.def.pool;
      s.effects.push({ id: s.nextId++, effect: { kind: 'zone', radius: z.radius, duration: z.life, tickInterval: 0.5, damagePerTick: z.dps * 0.5, burn: 1 }, side: p.side, pos: { ...p.target }, dir: 0, elapsed: 0, ticks: 0, hp: 0, scale: 1, done: false });
    }
    if (p.def.slow || p.def.stun || p.chill || p.burn) {
      const r2 = splash * splash;
      const bo = s.loadout.mainCommanderId === 'borea' && p.side === 'player' ? units.get(p.ownerUid) : undefined; // 보레아 「얼려 부수기」 교리
      for (const u of s.units) if (u.side !== p.side && u.hp > 0 && dist2(u.pos, p.target) <= r2) { hitStatus(s, u, p.def); if (p.chill) applyChill(s, u, p.chill); if (p.burn) applyBurn(s, u, p.burn); if (bo) borAfterHit(s, u, bo); }
    }
    if (p.volt) voltImpact(s, ctx, units.get(p.ownerUid), p);
    if (p.side === 'player') ursPullHit(s, ctx, units, p); // 우르샤 「끌어당기는 손」 교리: 맞은 뒤에 끌려온다 (먼저 끌면 탄이 빗나간다)
    return;
  }
  if (p.targetPointId) {
    damagePoint(s, p.targetPointId, p.damage * p.siegeMultiplier, ctx.pointDefs.get(p.targetPointId)?.pos);
    hitFx(s, p.target, color, false);
    hitSound(s, unitById.get(units.get(p.ownerUid)?.defId ?? ''), p.def.style, 'metal', p.target, p.damage);
    return;
  }
  const t = p.targetUid !== null ? units.get(p.targetUid) : undefined;
  // 유도하지 않는 탄: 착탄 지점에 대상이 아직 있어야 명중 (빠른 유닛은 회피 가능)
  if (t && t.hp > 0 && dist2(t.pos, p.target) <= (t.radius + 10) ** 2) {
    // (4.9) 파쇄: 느려졌거나 얼어 있는 적에게 더 큰 피해
    let shat = p.shatter && s.time < t.slowUntil && t.slowFactor < 1 ? 1 + p.shatter : 1;
    const bo = s.loadout.mainCommanderId === 'borea' && p.side === 'player' ? units.get(p.ownerUid) : undefined; // 보레아 「얼려 부수기」 교리: 얼음이 깨진다
    if (bo) shat *= borBreakMul(s, t, bo);
    if (shat > 1) emit(s, 'spark', t.pos, '#dff4ff', { count: 3, speed: 90, life: 0.25, size: 2 });
    const before = t.hp;
    // 5.37 거울판 (세실리아): 거울판 곁의 적을 맞힌 내 편 원거리 공격은 더 세고, 곁의 다른 적에게 튄다
    const owner = units.get(p.ownerUid);
    const mh = s.mirrorOn && p.side === 'player' ? mirrorBoost(s, owner, t) : null;
    damageUnit(s, ctx, t, p.damage * shat * (mh?.mul ?? 1), p.ownerUid, p.def.armorPierce ?? 0);
    if (mh) mirrorBounce(s, ctx, p.damage, t, mh, owner);
    if (s.kaleido && p.side === 'player') kaleidoBounce(s, ctx, p.damage, t, p.ownerUid);
    // 5.37 거울 방패병: 받은 적 원거리 공격 일부를 되돌린다
    if (p.side === 'enemy' && t.side === 'player' && unitById.get(t.defId)?.rangedReflect) shieldReflect(s, ctx, t, owner, p.damage * shat);
    // (4.13) 흡혈: 깎은 체력(방어막 제외)만큼 쏜 유닛이 회복
    if (p.lifesteal) drainHeal(s, units.get(p.ownerUid), (before - Math.max(0, t.hp)) * p.lifesteal);
    hitFx(s, t.pos, color, p.damage >= BIG_HIT);
    hitSound(s, unitById.get(owner?.defId ?? ''), p.def.style, unitById.get(t.defId), t.pos, p.damage * shat);
    heavyMark(s, owner, t, p.from, p.damage * shat);
    if (t.hp > 0) { hitStatus(s, t, p.def); if (p.chill) applyChill(s, t, p.chill); if (p.burn) applyBurn(s, t, p.burn); if (bo) borAfterHit(s, t, bo); }
    // 5.24 갈고리 (로코 증기 기중기): 맞은 적을 쏜 쪽으로 끌어온다
    if (t.hp > 0 && p.def.hook) hookPull(s, ctx, t, units.get(p.ownerUid)?.pos ?? p.from, p.def.hook);
    // 5.31 봉인 서기 (카논): 맞은 적에게 증거
    if (t.hp > 0 && p.def.evidence && p.side !== t.side) addEvidence(s, t, p.def.evidence);
    if (p.volt) voltImpact(s, ctx, owner, p);
    if (p.side === 'player') ursPullHit(s, ctx, units, p);
    if (p.side === 'player' && s.loadout.mainCommanderId === 'ironclad') shellLanded(s, owner, p.target); // 레일건도 포연을 남긴다
  } else {
    emit(s, 'spark', p.target, '#8a96a3', { count: 2, speed: 80, life: 0.2, size: 1.5 });
  }
}

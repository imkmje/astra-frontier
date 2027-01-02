/**
 * 강화하면 무엇이 얼마나 느는지 글로 보여 주는 표. 셈은 grade.ts 가 하고, 여기는 화면과 위키에 적을 이름과 처음 값만 둔다.
 * 피해와 대기 시간은 모든 스킬에 저절로 붙으므로 적지 않는다.
 */
import { upsOf, powLv } from './heroes';
import type { ArenaSkill, ArenaHero } from './heroes';
import { cdMul, cdAt, canUpgrade, dmgAt, ease, fxAt, stepsOf, topOf } from './grade';
import { cdOf, gearMul, skillMul, type ArenaState, type HeroSt } from './rules';
import { BEYOND, MARCH, REFUGE, REPAIR, REWOUND, SIEGE, TRAP } from './phase';
import { CLIMB, COCOON, COLLAPSE, QUAKE, WEB, WORM } from './links';
import { BELL, FRENZY, LENS, MUTATE, PEAL, SWARM, TOLL, VOW } from './dread';
import { BLIZZARD, ICEAGE, ICEFALL, LEVELER, OIL, RIME, SETTLE, SHIFT } from './elements';
import { BIGFOLD, DOME, GATE, MINE, OVER, SENTRY } from './outpost';
import { BASH, CLOSE, HIVE, HOLD, MOTHER, NEST, OVERLOAD, SCAN } from './hatch';
import { RAISE, REBUILD, SPINNING, TITAN } from './relic';
import { FIELD, JAIL, POLE, RAMPART, SANCTUM, THAW, TUG } from './tide';
import { DOUBLE, GUNS, SHOCK, SUPPLY } from './orbit';
import { ATTEN, AWARD, BEAM, CHARGE, ICE, DOME as NIGHT, VEIL, VOLLEY } from './muster';
import { DIAL, FLARE, FLOCK, MAIL, POD, REPLY, SNEEZE, WIND } from './errand';
import { COMET, DICE, FACE, FALLING, SHIFT as SLIDE, STAKE } from './fate';
import { AHEAD, COME, ROCK, TRADE } from './front';
import { MEMO, SHELF, SLAB, TOME } from './annal';
import { CALL, ROD, SKY, SURGE } from './bolt';
import { FURROW, SHOULDER, STOMP, WALKGATE } from './row';
import { DASH, JAVELIN, STRIDE } from './surge';
import { HAUL, STAKE as PEG } from './tow';
import { CHARGE as RAM, SUNSET, SWEEP, WRAP } from './dusk';
import { FRONT, RAIN, SAIL, WIND as LANE } from './gust';
import { HOOK, HUNT, VAULT } from './hunt';
import { STONE } from './bound';
import { REST, SONG, STOKE, VENT, WHISPER } from './vigil';
import { LEAD, LIFT, MARCH as ROAD, POST, PRESS, STAFF } from './trek';
import { AXE, CHOP, LASSO, REVEL, SMOKE, TIMBER, TOSS, TREE, TURN } from './rove';
import { BROOD, HUSK } from './brood';
import { DARK, GARDEN, RAIL, SEASON } from './ground';

/** s 시간(초) · p 비율(최대 체력이나 평타의 몇 %) · n 레벨과 아이템까지 셈한 값 */
export type Grow = { k: 's'; label: string; v: number } | { k: 'p'; label: string; v: number } | { k: 'n'; label: string; v: (h: HeroSt) => number };
const hold = (v: number): Grow => ({ k: 's', label: '묶는 시간', v }), ice = (v: number): Grow => ({ k: 's', label: '얼리는 시간', v }), drag = (v: number): Grow => ({ k: 's', label: '느려지는 시간', v }), last = (v: number): Grow => ({ k: 's', label: '이어지는 시간', v }), dread = (v: number): Grow => ({ k: 's', label: '공포 시간', v });
const mend = (v: number): Grow => ({ k: 'p', label: '회복(최대 체력)', v }), many = (label: string, v: (h: HeroSt) => number): Grow => ({ k: 'n', label, v });
/** 레벨마다 정한 만큼 느는 값 */
const up = (label: string, base: number, by: number, from = 0): Grow => many(label, (h) => (base + by * (powLv(h) - from)) * ease(h));

export const GROWS: Record<string, Grow[]> = {
  leap: [drag(1)], chains: [hold(1.2)], ashfall: [drag(1.2)], march: [up('넋의 체력', 260, 45), up('넋의 공격력', 22, 4)],
  throw: [drag(1.5)], sweep: [ice(0.9)], charge: [ice(0.7)], meteor: [ice(1)],
  phase: [drag(1.2)], fold: [hold(0.9)], harpoon: [hold(0.7)], tremor: [drag(2.5)], grab: [hold(0.9)], boil: [last(6)],
  verdict: [hold(0.6)], descent: [hold(0.6)], genesis: [mend(0.1)],
  stomp: [hold(0.7)], overdrive: [last(7)], icevolley: [drag(1.8)], chase: [last(3)], shards: [drag(1.2)], hunt: [last(8)],
  glare: [hold(1.1)], polish: [last(4)], crescendo: [last(5)], rest: [hold(1.1)], requiem: [mend(0.024)],
  drag: [hold(0.5)], coil: [hold(0.8), up('회복', 60, 9)], grasp: [hold(1)], grenade: [drag(1.2)], podraid: [hold(0.6)],
  starhammer: [drag(1)], quench: [last(3)], share: [last(6)], flash: [ice(0.8)], snowwall: [ice(1.1)],
  burrow: [last(5)], lure: [hold(0.4)], bloodhunt: [last(8)], objection: [drag(2)], sign: [last(4)], reading: [drag(1.6)],
  haste: [last(5)], rewind: [{ k: 'p', label: '되돌리는 체력(최대 체력)', v: 0.28 }], timestop: [hold(1.25)], rail: [last(RAIL.sec)], whistle: [drag(1.5)],
  eclipse: [last(DARK.sec)], lightrain: [drag(1)], totality: [last(DARK.ult)],
  seed: [many('다 자란 나무의 체력', (h) => GARDEN.hp[2] * (1 + 0.1 * upsOf(h.level)) * ease(h))], vinenet: [hold(1)], compost: [up('회복', GARDEN.mend, GARDEN.mendUp)], season: [last(SEASON.sec)],
  feast: [last(BROOD.feast)], brood: [up('유충의 체력', BROOD.hp, BROOD.hpUp), up('유충의 공격력', BROOD.atk, BROOD.atkUp)], takeover: [{ k: 's', label: '빼앗는 시간', v: BROOD.takeSec }, hold(BROOD.root)],
  wall: [up('허물의 체력', HUSK.hp, HUSK.hpUp), { k: 's', label: '서 있는 시간', v: HUSK.wall }], shed: [mend(HUSK.heal), last(HUSK.haste)], molt: [mend(HUSK.heal), last(HUSK.moltSec)],
  spear: [drag(1.2)], refuge: [{ k: 's', label: '사라지는 시간', v: REFUGE.sec }], twoworlds: [last(MARCH.sec)],
  volley: [drag(1.6)], siege: [last(SIEGE.sec)], repair: [many('회복', (h) => (REPAIR.flat + REPAIR.up * powLv(h)) * ease(h) * gearMul(h)), mend(REPAIR.heal)],
  trap: [hold(TRAP.daze)], rewound: [hold(REWOUND.daze)], beyond: [hold(BEYOND.daze)],
  web: [hold(WEB.root)], cocoon: [many('보호막', (h) => (COCOON.flat + COCOON.up * powLv(h)) * ease(h) * gearMul(h))], climb: [last(CLIMB.sec)],
  quake: [hold(QUAKE.daze)], worms: [up('굴벌레의 체력', WORM.hp, WORM.hpUp), up('굴벌레의 공격력', WORM.atk, WORM.atkUp)], collapse: [hold(COLLAPSE.daze)],
  dirge: [dread(TOLL.fear)], knell: [dread(BELL.fear)], farewell: [{ k: 's', label: '쓰러지지 않는 시간', v: VOW.sec }, { k: 'p', label: '회복(잃은 체력)', v: VOW.heal }], hundred: [dread(PEAL.fear)],
  lens: [last(LENS.sec)], swarmlings: [up('새끼의 체력', SWARM.hp, SWARM.hpUp), up('새끼의 공격력', SWARM.atk, SWARM.atkUp)], frenzy: [last(FRENZY.sec)], mutate: [last(MUTATE.sec)],
  level: [last(LEVELER.sec)], oil: [last(OIL.sec)], shift: [mend(SHIFT.heal)], settle: [up('보호막', SETTLE.flat, SETTLE.up, 1)],
  icefall: [drag(ICEFALL.sec)], blizzard: [ice(BLIZZARD.freeze)], rime: [last(RIME.sec)], iceage: [ice(ICEAGE.freeze)],
  guardwall: [last(DOME.sec)], minefield: [drag(MINE.slowFor)], sentry: [up('포탑의 체력', SENTRY.hp, SENTRY.hpUp)], overclock: [last(OVER.sec)],
  phasegate: [{ k: 's', label: '관문이 열린 시간', v: GATE.sec }], bigfold: [hold(BIGFOLD.stun)],
  doorbash: [hold(BASH.stun)], closeup: [many('보호막', (h) => CLOSE.hp * skillMul(h)), { k: 's', label: '도발 시간', v: CLOSE.taunt }], eleventh: [last(HOLD.sec)],
  overloadwave: [drag(OVERLOAD.sec)], analyze: [{ k: 's', label: '분석 시간', v: SCAN.sec }],
  broodnest: [up('둥지의 체력', NEST.hp, NEST.hpUp)], hivemind: [last(HIVE.sec)], matriarch: [up('모체의 체력', MOTHER.hp, MOTHER.hpUp)],
  raisedead: [up('망령의 체력', RAISE.hp, RAISE.hpUp)], scrapspin: [drag(SPINNING.slowFor)], reassemble: [many('보호막', (h) => REBUILD.hp * skillMul(h))], scraptitan: [up('거인의 체력', TITAN.hp, TITAN.hpUp), hold(TITAN.stun)],
  thawbreath: [mend(THAW.heal)], glacierjail: [ice(JAIL.sec)], icesanctum: [last(SANCTUM.sec), { k: 'p', label: '1초마다 회복(최대 체력)', v: SANCTUM.heal }], icecitadel: [mend(RAMPART.heal)],
  magnetfield: [hold(FIELD.hold)], greatmagnet: [hold(TUG.stun)], polarity: [hold(POLE.hold)],
  shockshell: [hold(SHOCK.stun)], shipsupply: [{ k: 'p', label: '1초마다 회복(최대 체력)', v: SUPPLY.heal }], twilightguns: [hold(GUNS.stun)], echodouble: [last(DOUBLE.sec), { k: 'p', label: '분신의 피해(평타)', v: DOUBLE.dmg }],
  lasso: [hold(LASSO.stun)], smoke: [{ k: 's', label: '연막이 남는 시간', v: SMOKE.sec }],
  mask: [{ k: 's', label: '검은 탈로 묶는 시간', v: TURN.stun }, { k: 'p', label: '흰 탈의 회복(최대 체력)', v: TURN.heal }], toss: [{ k: 's', label: '검은 탈로 묶는 시간', v: TOSS.stun }, { k: 'p', label: '흰 탈의 회복(최대 체력)', v: TOSS.heal }], revel: [hold(REVEL.stun), mend(REVEL.heal)],
  axe: [ice(AXE.freeze)], chop: [{ k: 's', label: '솟은 얼음이 얼리는 시간', v: CHOP.freeze }], timber: [ice(TIMBER.freeze), { k: 's', label: '나무가 남는 시간', v: TIMBER.sec }], greattree: [ice(TREE.freeze)],
  staffdown: [hold(STAFF.stun)], waypost: [last(POST.sec), mend(POST.heal), drag(POST.slowFor)], leadlight: [last(LEAD.sec)], endlessmarch: [{ k: 'p', label: '1초마다 회복(최대 체력)', v: ROAD.heal }],
  liftup: [{ k: 's', label: '떠 있는 시간', v: LIFT.sec }], pressdown: [drag(PRESS.slowFor)],
  focusfire: [drag(VOLLEY.slowFor)], chargecall: [hold(CHARGE.stun), { k: 's', label: '구령이 이어지는 시간', v: CHARGE.sec }], awardmedal: [{ k: 's', label: '계급이 이어지는 시간', v: AWARD.sec }, { k: 'p', label: '영웅의 회복(최대 체력)', v: AWARD.heal }], attention: [mend(ATTEN.heal), { k: 's', label: '힘이 이어지는 시간', v: ATTEN.sec }],
  auroraveil: [last(VEIL.sec), drag(VEIL.slowFor)], lampsweep: [{ k: 's', label: '물든 적을 묶는 시간', v: BEAM.stun }], icehunt: [drag(ICE.slowFor)], skyfall: [ice(NIGHT.freeze)],
  sundial: [last(DIAL.sec)], highnoon: [{ k: 's', label: '볕이 남는 시간', v: FLARE.lit }], windup: [last(WIND.sec)],
  sendflock: [{ k: 's', label: '떼가 머무는 시간', v: FLOCK.sec }, { k: 'p', label: '가득 찬 회복(최대 체력)', v: MAIL.full }], seedparcel: [{ k: 's', label: '싹이 남는 시간', v: POD.sec }, mend(POD.heal)], sneezedust: [hold(SNEEZE.stun)], skyreply: [{ k: 'p', label: '0.5초마다 회복(최대 체력)', v: REPLY.heal }],
  starhang: [drag(FALLING.slowFor)], comet: [hold(COMET.stun), drag(COMET.slowFor)], starshift: [drag(SLIDE.slowFor)], polestar: [],
  playhand: [mend(FACE.heal), drag(FACE.slowFor)], slipcard: [], raisestake: [drag(STAKE.slowFor)], allin: [drag(DICE.slowFor)],
  partstone: [{ k: 's', label: '넘은 자를 묶는 시간', v: STONE.stun }],
  cliffhook: [drag(HOOK.slowFor)], polevault: [{ k: 'p', label: '다음 평타에 더 실리는 힘', v: VAULT.more }, { k: 's', label: '힘이 남는 시간', v: VAULT.sec }], beasthunt: [drag(HUNT.bind)],
  groundstake: [{ k: 's', label: '말뚝이 서 있는 시간', v: PEG.sec }, drag(PEG.slowFor)], haulall: [hold(HAUL.stun), { k: 's', label: '보호막이 남는 시간', v: HAUL.wrap }],
  boltrod: [{ k: 's', label: '피뢰침이 서 있는 시간', v: ROD.sec }, hold(ROD.stun)], boltcall: [hold(CALL.stun)], discharge: [hold(SURGE.stun)], skypick: [{ k: 's', label: '벼락 하나가 묶는 시간', v: SKY.stun }],
  rockthrow: [hold(ROCK.stun), { k: 's', label: '바위가 남는 시간', v: ROCK.sec }], standin: [mend(TRADE.heal), hold(TRADE.stun)], comeon: [{ k: 's', label: '도발 시간', v: COME.sec }], infront: [last(AHEAD.sec), hold(AHEAD.stun)],
  mirrorcharge: [drag(RAM.slowFor), { k: 's', label: '노을 때 묶는 시간', v: RAM.stun }], dusksweep: [{ k: 'p', label: '영웅 하나마다 회복(최대 체력)', v: SWEEP.mend }], lastlight: [many('보호막', (h) => h.def.skills[2].dmg * skillMul(h)), last(WRAP.sec)], sunset: [drag(SUNSET.slowFor)],
  callwind: [last(LANE.sec)], harpoonrain: [hold(RAIN.stun)], opensail: [many('보호막', (h) => (SAIL.flat + SAIL.up * powLv(h)) * ease(h) * gearMul(h)), last(SAIL.sec)], stormfront: [hold(FRONT.stun), { k: 's', label: '우리 편이 빨라지는 시간', v: FRONT.sec }],
  rubbing: [drag(SLAB.slowFor), { k: 's', label: '간파한 적의 발을 묶는 시간', v: SLAB.hold }], annotate: [last(MEMO.sec), { k: 's', label: '간파한 적을 묶는 시간', v: MEMO.stun }], oldslabs: [last(SHELF.sec)], thousandyears: [drag(TOME.slowFor)],
  javelin: [drag(JAVELIN.slowFor)], boltstep: [{ k: 's', label: '번개가 남는 시간', v: STRIDE.sec }], galedash: [last(DASH.sec), hold(DASH.stun)],
  rowstomp: [drag(STOMP.slowFor)], shoulderline: [{ k: 's', label: '나아가는 시간', v: SHOULDER.sec }], plowground: [{ k: 's', label: '띄우는 시간', v: FURROW.up }], gatewalk: [{ k: 's', label: '묶는 시간', v: WALKGATE.stun }],
  crater: [{ k: 's', label: '가득 찼을 때 묶는 시간', v: VENT.stun }], stokeup: [drag(STOKE.slowFor)], lullaby: [last(SONG.sec)], hushword: [drag(WHISPER.slowFor)], deeprest: [mend(REST.heal), { k: 'p', label: '잠든 적 하나마다 회복', v: REST.more }],
};

/** 설명 창의 한 줄: 지금 값과 다음 단계의 값 */
export interface GrowRow { label: string; now: string; next: string | null }
const sec = (v: number): string => `${(Math.round(v * 100) / 100).toFixed(2).replace(/\.?0+$/, '')}초`, one = (v: number): string => `${Math.round(v * 10) / 10}초`, pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;
/** i 번째 스킬이 지금 얼마이고 다음 단계에서 얼마가 되나 (끝 단계면 next 는 없다) */
export function growRows(a: ArenaState, h: HeroSt, i: number, s: ArenaSkill): GrowRow[] {
  const n = stepsOf(h, i), more = n < topOf(i) - 1, out: GrowRow[] = [];
  const row = (label: string, of: (k: number) => string): void => { out.push({ label, now: of(n), next: more ? of(n + 1) : null }); };
  if (s.dmg) row(s.hits && s.hits > 1 ? `피해(최대 ${s.hits}번)` : '피해', (k) => `${Math.round(s.dmg * skillMul(h) * dmgAt(i, k))}`);
  for (const g of GROWS[s.id] ?? []) row(g.label, (k) => (g.k === 's' ? sec(g.v * fxAt(i, k)) : g.k === 'p' ? pct(g.v * dmgAt(i, k)) : `${Math.round(g.v(h) * dmgAt(i, k))}`));
  row('대기', (k) => one(cdOf(a, h, i) / cdMul(h, i) * cdAt(i, k))); return out;
}
/** 지금 강화하면 느는 것을 짧게 (강화 단추의 이름) */
export const upText = (h: HeroSt, i: number): string => (canUpgrade(h, i) ? `「${h.def.skills[i].name}」 강화: ${stepsOf(h, i) + 1}단계에서 ${stepsOf(h, i) + 2}단계로` : '');
/** 영웅 고르기와 위키: 강화하면 느는 것의 이름들 */
export const growWords = (def: ArenaHero, i: number): string => { const s = def.skills[i], l = [...(s.dmg ? ['피해'] : []), ...(GROWS[s.id] ?? []).map((g) => g.label.replace(/\(.*\)/, ''))]; return [...new Set(l)].join(', '); };

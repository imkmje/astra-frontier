/**
 * 범위 성장 (3.45.0): 사령관이 자랄수록 범위 스킬·고유 장치의 반경이 조금씩 넓어진다.
 * - 레벨: 2레벨부터 레벨마다 +2.5% (10레벨 +22.5%)
 * - 지휘 숙련: 나눠 넣은 점수 1점마다 +1% (30점 +30%)
 * - 4.25: 11~20레벨은 레벨마다 +1% (20레벨 +32.5%)
 * - 둘을 더한다: 20레벨 + 숙련 30점 = 반경 1.625배
 * 피해량·지속 시간은 그대로이고, 반경(원 크기·줄 폭·포격 흩어짐)만 키운다.
 */
import type { CommanderMechanic, Effect, MasteryPoints, SkillTargeting, UltSpecial } from './types';

export const AREA_PER_LEVEL = 0.025;
export const AREA_PER_MASTERY = 0.01;
export const AREA_MAX_LEVEL = 20;
/** 10레벨까지는 AREA_PER_LEVEL, 그 뒤로는 이만큼씩 */
export const AREA_PER_LEVEL_LATE = 0.01;
const AREA_LATE_FROM = 10;

const used = (m: MasteryPoints | number | undefined) =>
  typeof m === 'number' ? m : m ? (m.troops ?? 0) + (m.command ?? 0) + (m.signature ?? 0) : 0;

/** 레벨·숙련 점수 → 반경 배수 */
export function areaMul(level: number, mastery?: MasteryPoints | number): number {
  const lv = Math.max(1, Math.min(AREA_MAX_LEVEL, Math.floor(level || 1)));
  const early = Math.min(lv, AREA_LATE_FROM) - 1, late = Math.max(0, lv - AREA_LATE_FROM);
  return 1 + AREA_PER_LEVEL * early + AREA_PER_LEVEL_LATE * late + AREA_PER_MASTERY * Math.max(0, Math.min(30, used(mastery)));
}

/** 화면에 보일 말: '+22%' */
export const areaLabel = (mul: number) => `+${Math.round((mul - 1) * 100)}%`;

/** 부채꼴은 길이 대신 벌어지는 각도가 넓어진다 (한쪽 80도까지) */
const wideArc = (arc: number, k: number) => Math.max(arc, Math.min(80, arc * k));

/** 효과 하나의 반경을 키운 사본 (배수가 1이면 그대로) */
export function scaleEffect(e: Effect, k: number): Effect {
  if (!(k > 1.0001)) return e;
  switch (e.kind) {
    case 'damageArea': case 'zone': case 'barrier': case 'mark': case 'ward': return { ...e, radius: e.radius * k };
    case 'fear': return e.global ? e : { ...e, radius: e.radius * k };
    case 'equalize': case 'strip': return { ...e, radius: e.radius * k };
    case 'sendBack': case 'daze': case 'banish': case 'foldPath': return { ...e, radius: e.radius * k };
    case 'droneStorm': return { ...e, reach: e.reach * k };
    case 'web': return { ...e, radius: e.radius * k };
    case 'crescendo': case 'hush': return { ...e, radius: e.radius * k };
    case 'diceThrow': return { ...e, radius: e.radius * k, spread: e.spread * k };
    case 'chop': case 'axeRoar': case 'whirl': case 'maskToss': case 'lasso': case 'longShot': case 'podDrop': case 'tailwind': case 'sneeze': case 'icicleFall': case 'rubbing': case 'waterFall': case 'shallows': case 'brimming': case 'relief': case 'blindLight': case 'coolant': case 'shoutOut': case 'stillness': case 'giveBack': case 'exempt': case 'comeHere': case 'boulder': case 'gatherUp': case 'slabs': case 'stomp': case 'snack': case 'boltCall': case 'goodNews': case 'boltWard': case 'rodBurst': case 'harpoonRain': case 'sailUp': case 'twister': case 'whiteNight': case 'hotKettle': case 'staffFall': case 'spring': case 'leadLight': case 'drillOrder': case 'volleyFire': case 'fieldKit': case 'gravPress': case 'gravPull': case 'gravLight': case 'noonFlare': case 'awning': case 'whisper': case 'sweetRest': case 'warmSteam': case 'skyFall': case 'starShower': case 'wager': case 'quench': case 'starHammer': case 'forgeShare': return { ...e, radius: e.radius * k };
    case 'presentArms': return { ...e, width: e.width * k };
    case 'hatch': return { ...e, half: e.half * k };
    case 'notate': return { ...e, pick: e.pick * k, spread: e.spread * k };
    case 'layerSwap': case 'overlap': case 'refuge': return { ...e, radius: e.radius * k };
    case 'snowDrift': case 'snowBurst': case 'snowLaunch': return { ...e, radius: e.radius * k };
    case 'shedArea': return { ...e, radius: e.radius * k };
    case 'huskWall': return { ...e, radius: e.radius * k, spacing: e.spacing * k };
    case 'mirrorFlare': case 'glare': case 'mirrorPlace': return { ...e, radius: e.radius * k };
    case 'ruSnare': return { ...e, radius: e.radius * k };
    case 'sporeStorm': return { ...e, passRadius: e.passRadius * k, spreadRadius: e.spreadRadius * k };
    case 'buff': case 'heal': return e.radius === undefined ? e : { ...e, radius: e.radius * k };
    case 'bombardment': return { ...e, spread: e.spread * k, shellRadius: e.shellRadius * k };
    case 'beam': return { ...e, width: e.width * k };
    // 5.160 빠져 있던 것들: 조준 원과 피해 원은 커지는데 얼리기·밀치기·느리게 하는 원만 제자리에 있었다
    case 'freeze': case 'shove': case 'tremor': case 'evidence': case 'brace': case 'lure': case 'smokeRoll': case 'ruSeed': return { ...e, radius: e.radius * k };
    case 'cone': return { ...e, arc: wideArc(e.arc, k) };
    case 'harpoon': case 'treeFall': case 'javelin': case 'boltStep': return { ...e, width: e.width * k };
    case 'siegeVolley': return { ...e, splashRadius: e.splashRadius * k };
    case 'spawnUnits': return { ...e, scatter: e.scatter * k };
    default: return e;
  }
}

/**
 * 5.160 땅에 원을 놓는 궁극기 규칙. 조준 원은 자란 만큼 넓게 보이는데 규칙은 기본 크기로 돌던 것을 맞춘다.
 * (불기둥·격류·대맥동은 ultRun.ts 가 시작할 때 스스로 키운다. 영웅 둘레·지도 전체·선 궁극기는 조준 원이 없어 그대로)
 */
const AIMED_SPECIAL = new Set<UltSpecial['kind']>(['oneSea', 'allRise', 'valleyChoir', 'stasis', 'meteorDive', 'rift', 'takeover', 'tentacles', 'bloodTrail', 'verdictReading', 'longNight', 'twelveNoons', 'threeFalls', 'wokenPeak', 'lowSky', 'stormFront', 'gateWalk', 'replySky']);
export function scaleSpecialArea(sp: UltSpecial, k: number): UltSpecial {
  if (!(k > 1.0001) || !AIMED_SPECIAL.has(sp.kind)) return sp;
  const o = { ...sp } as unknown as Record<string, unknown>;
  // 깨어난 산: reach 가 원이고 radius 는 떨어지는 용암덩이 하나의 크기
  // 폭풍 전선: 조준 원은 벽의 폭이다
  const f = sp.kind === 'stormFront' || sp.kind === 'gateWalk' ? 'width' : typeof o.reach === 'number' ? 'reach' : 'radius';
  o[f] = (o[f] as number) * k;
  return o as unknown as UltSpecial;
}

/** 조준 미리보기도 같은 배수로 */
export function scaleTargeting(t: SkillTargeting, k: number): SkillTargeting {
  if (!(k > 1.0001)) return t;
  if (t.type === 'point') return t.fixed ? t : { ...t, previewRadius: t.previewRadius * k };
  if (t.type === 'line') return { ...t, width: t.width * k, ...(t.arc ? { arc: wideArc(t.arc, k) } : {}) };
  return t;
}

const mechCache = new WeakMap<CommanderMechanic, Map<number, CommanderMechanic>>();
/** 고유 장치의 효과 반경(radius·impactRadius·점막 크기)을 키운 사본. 놓는 거리·흡수 거리는 그대로 */
export function scaleMechanic(m: CommanderMechanic, k: number): CommanderMechanic {
  if (!(k > 1.0001)) return m;
  const key = Math.round(k * 1000);
  let byK = mechCache.get(m);
  if (!byK) { byK = new Map(); mechCache.set(m, byK); }
  let v = byK.get(key);
  if (!v) {
    const o = { ...m } as Record<string, unknown>;
    for (const f of ['radius', 'impactRadius', 'creepStart', 'creepRadius', 'burstRadius'] as const) if (typeof o[f] === 'number') o[f] = (o[f] as number) * k;
    // 5.21 결정화 연쇄: 번지는 둘레
    if (m.type === 'crystalChain') o.spreadRadius = m.spreadRadius * k;
    // 5.23 번개 그물: 실 위 번개의 폭
    if (m.type === 'lightningNet') o.width = m.width * k;
    // 5.31 판결 기입: 판결이 옮겨 가는 거리
    if (m.type === 'verdict') o.transferRadius = m.transferRadius * k;
    // 5.36 씨앗 심기: 싹·나무 회복 둘레와 덤불 가시 둘레
    if (m.type === 'garden') { o.healRadius = m.healRadius * k; o.thornRadius = m.thornRadius * k; }
    // 5.32 박자: 포르티시모 음파가 닿는 둘레
    if (m.type === 'hand') o.bombRadius = m.bombRadius * k;
    if (m.type === 'vents' || m.type === 'lullaby' || m.type === 'gravity') o.radius = m.radius * k;
    if (m.type === 'sundial') o.reach = m.reach * k;
    if (m.type === 'stars') o.fallRadius = m.fallRadius * k;
    if (m.type === 'tempo') o.fortissimo = { ...m.fortissimo, radius: m.fortissimo.radius * k };
    // 4.71 궤도 함선: 세 지원의 반경은 한 겹 안에 있다
    if (m.type === 'orbitalShip') {
      o.barrage = { ...m.barrage, spread: m.barrage.spread * k };
      o.supply = { ...m.supply, radius: m.supply.radius * k };
      o.shield = { ...m.shield, radius: m.shield.radius * k };
    }
    v = o as unknown as CommanderMechanic;
    byK.set(key, v);
  }
  return v;
}

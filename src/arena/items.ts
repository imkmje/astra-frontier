/** 아레나 아이템. 그림은 원작 연구 아이콘을 빌려 쓰고, 이름과 수치는 아레나 것이다 */
import { HEROES, type HeroKey } from './heroes';

export interface Gear {
  atk: number; hp: number; armor: number; speed: number;
  /** 아래는 비율: 스킬 피해 · 대기 시간 단축 · 공격 속도 · 흡혈 · 방어 무시 · 싸움 밖 초당 회복 */
  power: number; haste: number; aspd: number; steal: number; pen: number; regen: number;
}
export type Trait = 'exec' | 'volley' | 'thorns' | 'ward' | 'wound' | 'siege' | 'spark' | 'chill' | 'mend' | 'veil' | 'steady' | 'lead' | 'chase' | 'far' | 'gift' | 'chain' | 'steam' | 'heart';
export interface Item { id: string; name: string; icon: string; cost: number; from?: [string, string]; stats: Partial<Gear>; trait?: Trait }

export const SLOTS = 6;
export const SELL = 0.6;
/** 새 고유 효과의 수치 (규칙과 설명이 함께 쓴다) */
export const GIFT = { wound: { cut: 0.4, sec: 3 }, siege: 0.25, spark: { dmg: 40, up: 6, wait: 3, sec: 5 }, chill: { by: 0.2, sec: 1 }, mend: { r: 320, heal: 0.005 }, veil: 0.15, steady: 0.4, lead: { r: 340, atk: 0.06 },
  /** 1.32.0 의 여섯 (gear.ts): 쫓는 칼날 · 긴 조준경(사거리의 from 보다 멀 때, 사거리가 least 는 되어야) · 마르지 않는 샘 · 사슬 추 · 끓는 보일러(초마다 최대 체력의 hp) · 두 번째 심장 */
  chase: { sec: 4, speed: 0.2, cut: 0.3 }, far: { from: 0.75, more: 0.14, least: 120 }, gift: 0.2, chain: { sec: 3, more: 0.08 }, steam: { r: 170, hp: 0.007, calm: 3 }, heart: { sec: 3, shield: 0.2, wait: 120 } };
const pc = (v: number): number => +(v * 100).toFixed(1);
export const TRAIT_TEXT: Record<Trait, string> = {
  exec: '체력이 40% 아래인 영웅을 평타로 때리면 피해가 25% 늘어납니다.',
  volley: '네 번째 평타마다 피해 70을 더 줍니다.',
  thorns: '적 영웅의 평타에 맞으면 받은 피해의 20%를 돌려줍니다.',
  ward: '체력이 35% 아래로 떨어지면 4초 동안 받는 피해가 40% 줄어듭니다. 60초마다 한 번 일어납니다.',
  wound: `내 공격과 스킬에 맞은 영웅은 ${GIFT.wound.sec}초 동안 체력 회복이 ${pc(GIFT.wound.cut)}% 줄어듭니다.`,
  siege: `포탑과 본진을 평타로 때리면 피해가 ${pc(GIFT.siege)}% 늘어납니다.`,
  spark: `스킬을 쓰면 ${GIFT.spark.sec}초 안의 다음 평타가 피해 ${GIFT.spark.dmg}(레벨마다 +${GIFT.spark.up})을 더 줍니다. ${GIFT.spark.wait}초마다 한 번 일어납니다.`,
  chill: `스킬에 맞은 적이 ${GIFT.chill.sec}초 동안 ${pc(GIFT.chill.by)}% 느려집니다.`,
  mend: `나와 곁의 우리 영웅이 초마다 최대 체력의 ${pc(GIFT.mend.heal)}%를 회복합니다. 여럿이 가져도 겹치지 않습니다.`,
  veil: `적 영웅의 스킬에 받는 피해가 ${pc(GIFT.veil)}% 줄어듭니다.`,
  steady: `느려지는 정도가 ${pc(GIFT.steady)}% 줄어듭니다.`,
  lead: `나와 곁의 우리 영웅이 공격력 ${pc(GIFT.lead.atk)}%를 더 얻습니다. 여럿이 가져도 겹치지 않습니다.`,
  chase: `적 영웅을 쓰러뜨리거나 도우면 ${GIFT.chase.sec}초 동안 이동 속도가 ${pc(GIFT.chase.speed)}% 빨라지고, 궁극기를 뺀 스킬의 남은 대기 시간이 ${pc(GIFT.chase.cut)}% 줄어듭니다.`,
  far: `평타 사거리의 4분의 3보다 멀리 있는 적을 평타로 때리면 피해가 ${pc(GIFT.far.more)}% 늘어납니다. 건물에는 적용되지 않습니다. 평타 사거리가 ${GIFT.far.least}보다 짧은 근접 영웅은 이 효과를 얻지 못합니다.`,
  gift: `내가 나와 우리 영웅에게 주는 회복과 보호막이 ${pc(GIFT.gift)}% 늘어납니다. 흡혈과 쉼터의 회복은 늘지 않습니다.`,
  chain: `나 때문에 느려지거나 묶이거나 공포에 질린 적 영웅은 ${GIFT.chain.sec}초 동안 우리 편 모두에게서 피해를 ${pc(GIFT.chain.more)}% 더 입습니다. 여럿이 가져도 겹치지 않습니다.`,
  steam: `싸우는 동안 초마다 반경 ${GIFT.steam.r} 안의 적에게 내 최대 체력의 ${pc(GIFT.steam.hp)}%만큼 피해를 줍니다. 싸움이 멎고 ${GIFT.steam.calm}초가 지나면 그칩니다. 건물에는 적용되지 않습니다.`,
  heart: `쓰러질 피해를 입으면 체력 1로 버티고 ${GIFT.heart.sec}초 동안 최대 체력의 ${pc(GIFT.heart.shield)}%만큼 보호막을 두릅니다. ${GIFT.heart.wait}초마다 한 번 일어납니다.`,
};

export const ITEMS: Item[] = [
  { id: 'edge', name: '달군 칼날', icon: 'bu_huntersEdge', cost: 350, stats: { atk: 12 } },
  { id: 'cell', name: '에테르 전지', icon: 'rs_etherSupply', cost: 350, stats: { power: 0.09 } },
  { id: 'coil', name: '가속 코일', icon: 'bu_magCoils', cost: 300, stats: { aspd: 0.12 } },
  { id: 'plate', name: '덧댄 장갑', icon: 'rs_hullPlating', cost: 300, stats: { armor: 14 } },
  { id: 'heart', name: '생체 심장', icon: 'ar_heart', cost: 350, stats: { hp: 160 } },
  { id: 'boots', name: '추진 장화', icon: 'rs_lightDrive', cost: 300, stats: { speed: 10 } },
  { id: 'starblade', name: '항성 대검', icon: 'bu_knightForge', cost: 1300, from: ['edge', 'edge'], stats: { atk: 40 }, trait: 'exec' },
  { id: 'bloodsaw', name: '흡혈 톱날', icon: 'bu_kshFangs', cost: 1250, from: ['edge', 'heart'], stats: { atk: 24, hp: 180, steal: 0.1 } },
  { id: 'repeater', name: '연사 구동기', icon: 'ar_trigger', cost: 1250, from: ['coil', 'edge'], stats: { atk: 14, aspd: 0.3 }, trait: 'volley' },
  { id: 'piercer', name: '균열 쐐기', icon: 'ar_wedge', cost: 1300, from: ['edge', 'cell'], stats: { atk: 18, power: 0.1, pen: 0.3 } },
  { id: 'amplifier', name: '에테르 증폭기', icon: 'ar_resonator', cost: 1350, from: ['cell', 'cell'], stats: { power: 0.3 } },
  { id: 'hourglass', name: '되감는 모래시계', icon: 'mr_rewind', cost: 1200, from: ['cell', 'heart'], stats: { power: 0.12, hp: 120, haste: 0.18 } },
  { id: 'thornmail', name: '가시 흉갑', icon: 'bu_chitinPlating', cost: 1150, from: ['plate', 'plate'], stats: { armor: 40, hp: 100 }, trait: 'thorns' },
  { id: 'titanheart', name: '거인의 심장', icon: 'rs_overclockCore', cost: 1300, from: ['heart', 'heart'], stats: { hp: 520, regen: 0.012 } },
  { id: 'bulwark', name: '수호 방벽', icon: 'ar_bulwark', cost: 1300, from: ['plate', 'heart'], stats: { armor: 26, hp: 240 }, trait: 'ward' },
  { id: 'gale', name: '질풍 장화', icon: 'bu_dropAcceleration', cost: 900, from: ['boots', 'coil'], stats: { speed: 24, aspd: 0.12 } },
  { id: 'marchgear', name: '돌격 군장', icon: 'bu_infantryArmor', cost: 950, from: ['boots', 'plate'], stats: { speed: 22, armor: 20 }, trait: 'steady' },
  { id: 'redoath', name: '핏빛 맹세', icon: 'ar_oath', cost: 1200, from: ['edge', 'plate'], stats: { atk: 24, armor: 18 }, trait: 'wound' },
  { id: 'siegeshell', name: '공성 작약', icon: 'bu_siegeWarhead', cost: 1200, from: ['edge', 'coil'], stats: { atk: 26, aspd: 0.12 }, trait: 'siege' },
  { id: 'capacitor', name: '방전 축전기', icon: 'rs3_ultCapacitor', cost: 1250, from: ['cell', 'coil'], stats: { power: 0.12, haste: 0.1, aspd: 0.12 }, trait: 'spark' },
  { id: 'frostcore', name: '서리 핵', icon: 'bu_frostCore', cost: 1250, from: ['cell', 'heart'], stats: { power: 0.15, hp: 200 }, trait: 'chill' },
  { id: 'lifecross', name: '생명 수정', icon: 'ar_vital', cost: 1150, from: ['cell', 'plate'], stats: { armor: 18, hp: 120, haste: 0.12 }, trait: 'mend' },
  { id: 'etherveil', name: '에테르 장막', icon: 'ar_veil', cost: 1250, from: ['plate', 'heart'], stats: { armor: 16, hp: 280 }, trait: 'veil' },
  { id: 'insignia', name: '지휘 휘장', icon: 'rs3_fieldReports', cost: 1150, from: ['heart', 'coil'], stats: { hp: 220, haste: 0.1 }, trait: 'lead' },
  { id: 'chaser', name: '쫓는 칼날', icon: 'bu_ionEdge', cost: 1250, from: ['edge', 'cell'], stats: { atk: 26, haste: 0.15 }, trait: 'chase' },
  { id: 'longscope', name: '긴 조준경', icon: 'ar_scope', cost: 1250, from: ['coil', 'coil'], stats: { atk: 12, aspd: 0.24, pen: 0.1 }, trait: 'far' },
  { id: 'wellspring', name: '마르지 않는 샘', icon: 'ar_spring', cost: 1200, from: ['cell', 'plate'], stats: { power: 0.1, armor: 14 }, trait: 'gift' },
  { id: 'chainweight', name: '사슬 추', icon: 'bu_ndLead', cost: 1200, from: ['cell', 'cell'], stats: { power: 0.16, haste: 0.12 }, trait: 'chain' },
  { id: 'boiler', name: '끓는 보일러', icon: 'bu_lcBoiler', cost: 1200, from: ['coil', 'plate'], stats: { hp: 160, armor: 17, aspd: 0.12 }, trait: 'steam' },
  { id: 'secondheart', name: '두 번째 심장', icon: 'rs3_heroFrame', cost: 1250, from: ['edge', 'heart'], stats: { atk: 20, power: 0.1, hp: 220 }, trait: 'heart' },
];
export const itemById = new Map(ITEMS.map((i) => [i.id, i]));

const LABEL: Array<[keyof Gear, string, boolean]> = [
  ['atk', '공격력', false], ['power', '스킬 피해', true], ['haste', '대기 시간 단축', true], ['aspd', '공격 속도', true], ['steal', '흡혈', true], ['pen', '방어 무시', true],
  ['hp', '체력', false], ['armor', '방어력', false], ['regen', '싸움 밖 초당 회복', true], ['speed', '이동 속도', false],
];
export const statText = (s: Partial<Gear>): string => LABEL.filter(([k]) => s[k]).map(([k, n, pct]) => `${n} +${pct ? `${+(s[k]! * 100).toFixed(1)}%` : s[k]}`).join(', ');

/** 벼리기: 완성품 여섯 칸이 다 찬 뒤 골드를 내고 가진 완성품 하나의 기본 능력치를 늘린다. 한 물건에 한 번이고 특수 효과는 그대로다.
 *  벼린 물건의 이름은 가방(items)과 따로 적는다(honed). 완성품은 하나씩만 가지므로 이름이면 충분하고, 가방만 읽던 곳은 그대로 돌아간다. by 가 0 이면 벼리기가 없는 판이 된다 (모의전) */
export const HONE = { cost: 1000, by: 0.3 };
/** 벼린 뒤의 능력치. 보이는 자리(정수, 0.1%)에서 맞춘다 */
export const honedStats = (it: Item): Partial<Gear> => Object.fromEntries(Object.entries(it.stats).map(([k, v]) => [k, v >= 1 ? Math.round(v * (1 + HONE.by)) : Math.round(v * (1 + HONE.by) * 1000) / 1000]));
/** 물건에 든 골드: 벼린 값까지 */
export const worthOf = (id: string, honed: readonly string[] = []): number => (itemById.get(id)?.cost ?? 0) + (honed.includes(id) ? HONE.cost : 0);
export const sellPrice = (id: string, honed: readonly string[] = []): number => Math.round(worthOf(id, honed) * SELL);
export const itemName = (it: Item, honed: readonly string[] = []): string => (honed.includes(it.id) ? `벼린 ${it.name}` : it.name);
/** 여섯 칸이 모두 완성품인가 */
export const allMade = (own: string[]): boolean => own.length >= SLOTS && own.every((id) => itemById.get(id)?.from);
/** 다음에 벼릴 것: 추천 순서대로, 그다음 가방 순서대로. 이동 속도가 든 장화는 맨 나중이다. 벼릴 수 없거나 다 벼렸으면 null */
export function nextHone(own: string[], honed: readonly string[], plan: string[]): Item | null {
  if (!allMade(own)) return null;
  const left = [...plan.filter((id) => own.includes(id)), ...own.filter((id) => !plan.includes(id))].filter((id) => !honed.includes(id)).map((id) => itemById.get(id)!);
  return left.find((x) => !x.stats.speed) ?? left[0] ?? null;
}

export function gearOf(ids: string[], honed: readonly string[] = []): Gear {
  const g: Gear = { atk: 0, hp: 0, armor: 0, speed: 0, power: 0, haste: 0, aspd: 0, steal: 0, pen: 0, regen: 0 };
  let boots = 0;
  for (const id of ids) for (const [k, v] of Object.entries((honed.includes(id) ? honedStats(itemById.get(id)!) : itemById.get(id)?.stats) ?? {})) { if (k === 'speed') boots = Math.max(boots, v); else g[k as keyof Gear] += v; }
  g.speed = boots; // 장화는 겹쳐도 하나만
  g.haste = Math.min(0.4, g.haste); g.pen = Math.min(0.5, g.pen);
  return g;
}

/** 가진 재료를 값에서 뺀 실제 값과 쓰일 재료 */
export function priceOf(own: string[], item: Item): { cost: number; uses: string[] } {
  const bag = [...own], uses: string[] = [];
  for (const f of item.from ?? []) { const k = bag.indexOf(f); if (k >= 0) { bag.splice(k, 1); uses.push(f); } }
  return { cost: item.cost - uses.reduce((n, id) => n + itemById.get(id)!.cost, 0), uses };
}

/** 추천 순서 (컴퓨터도 이대로 산다) */
export const BUILD: Record<HeroKey, string[]> = {
  velo: ['bloodsaw', 'gale', 'titanheart', 'starblade', 'secondheart', 'bulwark'],
  lennox: ['amplifier', 'gale', 'capacitor', 'hourglass', 'piercer', 'secondheart'],
  charon: ['titanheart', 'marchgear', 'frostcore', 'hourglass', 'amplifier', 'chainweight'],
  halvar: ['bloodsaw', 'gale', 'titanheart', 'chaser', 'redoath', 'bulwark'],
  ion: ['bloodsaw', 'gale', 'starblade', 'piercer', 'chaser', 'bulwark'],
  zarkan: ['bloodsaw', 'repeater', 'titanheart', 'gale', 'bulwark', 'secondheart'],
  exmachina: ['bloodsaw', 'titanheart', 'gale', 'chaser', 'starblade', 'secondheart'],
  bran: ['titanheart', 'marchgear', 'thornmail', 'boiler', 'bulwark', 'hourglass'],
  teres: ['starblade', 'gale', 'repeater', 'piercer', 'longscope', 'bulwark'],
  skadi: ['starblade', 'gale', 'repeater', 'piercer', 'longscope', 'bloodsaw'],
  cecilia: ['titanheart', 'marchgear', 'thornmail', 'etherveil', 'boiler', 'bulwark'],
  tonica: ['hourglass', 'gale', 'insignia', 'lifecross', 'amplifier', 'titanheart'],
  ursha: ['titanheart', 'marchgear', 'hourglass', 'frostcore', 'bulwark', 'chainweight'],
  valkyrie07: ['starblade', 'gale', 'piercer', 'repeater', 'longscope', 'bulwark'],
  fornax: ['bloodsaw', 'gale', 'titanheart', 'starblade', 'bulwark', 'secondheart'],
  grida: ['titanheart', 'hourglass', 'frostcore', 'marchgear', 'bulwark', 'chainweight'],
  kshir: ['bloodsaw', 'gale', 'starblade', 'piercer', 'chaser', 'bulwark'],
  canon: ['amplifier', 'gale', 'frostcore', 'hourglass', 'chainweight', 'piercer'],
  orr: ['hourglass', 'gale', 'lifecross', 'amplifier', 'wellspring', 'titanheart'],
  loco: ['titanheart', 'marchgear', 'thornmail', 'boiler', 'bulwark', 'hourglass'],
  nox: ['starblade', 'gale', 'repeater', 'longscope', 'piercer', 'amplifier'],
  ruen: ['hourglass', 'gale', 'lifecross', 'amplifier', 'wellspring', 'titanheart'],
  vespa: ['bloodsaw', 'gale', 'starblade', 'piercer', 'repeater', 'bulwark'],
  kecht: ['titanheart', 'marchgear', 'thornmail', 'etherveil', 'bulwark', 'boiler'],
  janu: ['bloodsaw', 'gale', 'titanheart', 'starblade', 'secondheart', 'bulwark'],
  ironclad: ['starblade', 'gale', 'siegeshell', 'piercer', 'repeater', 'bulwark'],
  miro: ['hourglass', 'gale', 'amplifier', 'frostcore', 'capacitor', 'titanheart'],
  silla: ['hourglass', 'gale', 'lifecross', 'titanheart', 'wellspring', 'amplifier'],
  seraph: ['starblade', 'gale', 'repeater', 'piercer', 'bloodsaw', 'longscope'],
  odra: ['titanheart', 'marchgear', 'thornmail', 'bulwark', 'boiler', 'hourglass'],
  oyeon: ['hourglass', 'etherveil', 'amplifier', 'chainweight', 'titanheart', 'gale'],
  helia: ['amplifier', 'capacitor', 'hourglass', 'starblade', 'etherveil', 'secondheart'],
  selin: ['bloodsaw', 'titanheart', 'gale', 'starblade', 'thornmail', 'secondheart'],
  aurea: ['lifecross', 'hourglass', 'wellspring', 'titanheart', 'gale', 'amplifier'],
  borea: ['hourglass', 'amplifier', 'etherveil', 'titanheart', 'chainweight', 'gale'],
  igna: ['titanheart', 'bloodsaw', 'thornmail', 'starblade', 'gale', 'marchgear'],
  logan: ['titanheart', 'marchgear', 'redoath', 'hourglass', 'bulwark', 'thornmail'],
  morgan: ['hourglass', 'gale', 'amplifier', 'insignia', 'titanheart', 'chainweight'],
  veil: ['starblade', 'gale', 'amplifier', 'piercer', 'chaser', 'bloodsaw'],
  marta: ['titanheart', 'marchgear', 'bulwark', 'thornmail', 'hourglass', 'redoath'],
  volkova: ['starblade', 'gale', 'repeater', 'piercer', 'bloodsaw', 'longscope'],
  arche: ['titanheart', 'bloodsaw', 'gale', 'thornmail', 'boiler', 'bulwark'],
  echo: ['hourglass', 'amplifier', 'gale', 'starblade', 'chainweight', 'titanheart'],
  evan: ['starblade', 'gale', 'repeater', 'chaser', 'piercer', 'bloodsaw'],
  grit: ['titanheart', 'marchgear', 'bulwark', 'thornmail', 'hourglass', 'insignia'],
  linnea: ['lifecross', 'hourglass', 'insignia', 'titanheart', 'wellspring', 'marchgear'],
  maren: ['starblade', 'gale', 'chaser', 'repeater', 'piercer', 'bloodsaw'],
  magna: ['titanheart', 'hourglass', 'frostcore', 'chainweight', 'bulwark', 'marchgear'],
  aster: ['starblade', 'hourglass', 'amplifier', 'gale', 'siegeshell', 'piercer'],
  rien: ['starblade', 'gale', 'chaser', 'repeater', 'etherveil', 'bloodsaw'],
  kaya: ['starblade', 'gale', 'piercer', 'repeater', 'longscope', 'bloodsaw'],
  muyoung: ['titanheart', 'marchgear', 'lifecross', 'hourglass', 'wellspring', 'bulwark'],
  sigur: ['bloodsaw', 'titanheart', 'gale', 'starblade', 'bulwark', 'secondheart'],
  viator: ['bloodsaw', 'marchgear', 'titanheart', 'chaser', 'redoath', 'bulwark'],
  nadir: ['hourglass', 'amplifier', 'frostcore', 'chainweight', 'etherveil', 'gale'],
  velken: ['hourglass', 'amplifier', 'frostcore', 'titanheart', 'chainweight', 'etherveil'],
  lethe: ['hourglass', 'lifecross', 'amplifier', 'insignia', 'wellspring', 'etherveil'],
  hagen: ['titanheart', 'marchgear', 'insignia', 'redoath', 'bulwark', 'secondheart'],
  ivar: ['amplifier', 'gale', 'piercer', 'hourglass', 'capacitor', 'secondheart'],
  meridia: ['gale', 'amplifier', 'piercer', 'hourglass', 'redoath', 'capacitor'],
  arae: ['hourglass', 'amplifier', 'titanheart', 'chainweight', 'etherveil', 'frostcore'],
  vesper: ['bulwark', 'titanheart', 'gale', 'starblade', 'redoath', 'secondheart'],
  tarae: ['titanheart', 'marchgear', 'bulwark', 'redoath', 'boiler', 'thornmail'],
  tamar: ['insignia', 'gale', 'lifecross', 'capacitor', 'wellspring', 'starblade'],
  calix: ['titanheart', 'marchgear', 'bulwark', 'thornmail', 'hourglass', 'boiler'],
  mos: ['titanheart', 'marchgear', 'bulwark', 'secondheart', 'redoath', 'thornmail'],
  irma: ['gale', 'starblade', 'hourglass', 'amplifier', 'piercer', 'longscope'],
  dor: ['titanheart', 'marchgear', 'bulwark', 'boiler', 'thornmail', 'redoath'],
  rahun: ['gale', 'chaser', 'starblade', 'piercer', 'bulwark', 'bloodsaw'],
  doha: ['starblade', 'gale', 'piercer', 'titanheart', 'redoath', 'chaser'],
  nubi: ['hourglass', 'insignia', 'lifecross', 'amplifier', 'frostcore', 'wellspring'],
  rael: ['amplifier', 'gale', 'hourglass', 'piercer', 'capacitor', 'secondheart'],
  riko: ['amplifier', 'marchgear', 'hourglass', 'capacitor', 'piercer', 'bulwark'],
};
/** 상대에 맞춘 추천: 상대에 스스로 회복하는 영웅이 많으면 상처를, 스킬 위주가 많으면 장막을 앞당겨 넣는다. 몸이 약한 영웅은 파고드는 상대가 많으면 두 번째 심장을, 제어 영웅은 단단한 상대가 많으면 사슬 추를 먼저 갖춘다. 판이 시작할 때의 영웅 구성만 보고 정하므로 도중에 바뀌지 않는다 */
export function planFor(key: HeroKey, foes: Array<{ key: HeroKey; lifesteal: number; cls: string }>): { list: string[]; why: string | null } {
  const base = BUILD[key], has = (k: HeroKey, id: string): boolean => BUILD[k].slice(0, 3).includes(id);
  const leech = foes.filter((f) => f.lifesteal > 0 || f.cls === 'support' || has(f.key, 'bloodsaw')).length, mage = foes.filter((f) => has(f.key, 'amplifier') || has(f.key, 'hourglass') || has(f.key, 'frostcore')).length;
  const strikes = base.includes('starblade') || base.includes('bloodsaw'), tough = base[0] === 'titanheart';
  const put = (id: string, why: string) => ({ list: base.includes(id) ? [...base.slice(0, 2), id, ...base.slice(2).filter((x) => x !== id)] : [...base.slice(0, 3), id, ...base.slice(3, 5)], why });
  if (strikes && leech >= 2) return put('redoath', '상대가 체력을 많이 회복합니다');
  if (tough && mage >= 2) return put('etherveil', '상대가 스킬을 많이 씁니다');
  const cls = HEROES[key].cls, of = (...l: string[]): number => foes.filter((f) => l.includes(f.cls)).length;
  if ((cls === 'marksman' || cls === 'support' || cls === 'controller') && !tough && of('hunter') >= 2) return put('secondheart', '상대에 파고드는 영웅이 많습니다');
  if (cls === 'controller' && of('bulwark', 'vanguard') >= 2) return put('chainweight', '상대가 단단합니다');
  return { list: base, why: null };
}
/** 다음에 살 것: 추천 완성품을 바로 살 수 있으면 그것, 아니면 모자란 재료. 다 갖췄으면 null */
export function nextBuy(key: HeroKey, own: string[], gold: number, plan: string[] = BUILD[key]): Item | null {
  const left = [...own];
  for (const id of plan) {
    const k = left.indexOf(id); if (k >= 0) { left.splice(k, 1); continue; }
    const it = itemById.get(id)!, { cost, uses } = priceOf(left, it);
    if (gold >= cost) return it;
    const need = [...it.from!]; for (const u of uses) need.splice(need.indexOf(u), 1);
    return need.length ? itemById.get(need[0])! : it;
  }
  return null;
}

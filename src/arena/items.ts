/** 아레나 아이템. 그림은 원작 연구 아이콘을 빌려 쓰고, 이름과 수치는 아레나 것이다 */
import type { HeroKey } from './heroes';

export interface Gear {
  atk: number; hp: number; armor: number; speed: number;
  /** 아래는 비율: 스킬 피해 · 대기시간 단축 · 공격 속도 · 흡혈 · 방어 무시 · 싸움 밖 초당 회복 */
  power: number; haste: number; aspd: number; steal: number; pen: number; regen: number;
}
export type Trait = 'exec' | 'volley' | 'thorns' | 'ward';
export interface Item { id: string; name: string; icon: string; cost: number; from?: [string, string]; stats: Partial<Gear>; trait?: Trait }

export const SLOTS = 6;
export const SELL = 0.6;
export const TRAIT_TEXT: Record<Trait, string> = {
  exec: '체력이 40% 아래인 영웅을 평타로 때리면 피해가 25% 늘어납니다.',
  volley: '네 번째 평타마다 피해 70을 더 줍니다.',
  thorns: '적 영웅의 평타를 맞으면 받은 피해의 20%를 돌려줍니다.',
  ward: '체력이 35% 아래로 떨어지면 4초 동안 받는 피해가 40% 줄어듭니다. 60초마다 한 번 일어납니다.',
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
];
export const itemById = new Map(ITEMS.map((i) => [i.id, i]));

const LABEL: Array<[keyof Gear, string, boolean]> = [
  ['atk', '공격력', false], ['power', '스킬 피해', true], ['haste', '대기시간 단축', true], ['aspd', '공격 속도', true], ['steal', '흡혈', true], ['pen', '방어 무시', true],
  ['hp', '체력', false], ['armor', '방어력', false], ['regen', '싸움 밖 초당 회복', true], ['speed', '이동 속도', false],
];
export const statText = (s: Partial<Gear>): string => LABEL.filter(([k]) => s[k]).map(([k, n, pct]) => `${n} +${pct ? `${+(s[k]! * 100).toFixed(1)}%` : s[k]}`).join(', ');

export function gearOf(ids: string[]): Gear {
  const g: Gear = { atk: 0, hp: 0, armor: 0, speed: 0, power: 0, haste: 0, aspd: 0, steal: 0, pen: 0, regen: 0 };
  let boots = 0;
  for (const id of ids) for (const [k, v] of Object.entries(itemById.get(id)?.stats ?? {})) { if (k === 'speed') boots = Math.max(boots, v); else g[k as keyof Gear] += v; }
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
  velo: ['bloodsaw', 'gale', 'titanheart', 'starblade', 'bulwark', 'thornmail'],
  lennox: ['amplifier', 'gale', 'hourglass', 'piercer', 'repeater', 'bulwark'],
  charon: ['titanheart', 'gale', 'hourglass', 'amplifier', 'bulwark', 'thornmail'],
  halvar: ['bloodsaw', 'gale', 'titanheart', 'hourglass', 'bulwark', 'thornmail'],
  ion: ['bloodsaw', 'gale', 'starblade', 'piercer', 'repeater', 'bulwark'],
  zarkan: ['bloodsaw', 'repeater', 'titanheart', 'gale', 'bulwark', 'hourglass'],
  exmachina: ['titanheart', 'gale', 'hourglass', 'bulwark', 'amplifier', 'thornmail'],
  bran: ['titanheart', 'gale', 'thornmail', 'bulwark', 'hourglass', 'amplifier'],
  teres: ['starblade', 'gale', 'repeater', 'piercer', 'bloodsaw', 'bulwark'],
  skadi: ['starblade', 'gale', 'repeater', 'piercer', 'bloodsaw', 'bulwark'],
  cecilia: ['titanheart', 'gale', 'thornmail', 'bulwark', 'hourglass', 'amplifier'],
  tonica: ['hourglass', 'gale', 'amplifier', 'titanheart', 'repeater', 'bulwark'],
  ursha: ['titanheart', 'gale', 'hourglass', 'amplifier', 'bulwark', 'thornmail'],
  valkyrie07: ['starblade', 'gale', 'piercer', 'repeater', 'amplifier', 'bulwark'],
  fornax: ['bloodsaw', 'gale', 'titanheart', 'starblade', 'bulwark', 'thornmail'],
  grida: ['titanheart', 'gale', 'thornmail', 'bulwark', 'hourglass', 'amplifier'],
  kshir: ['bloodsaw', 'gale', 'starblade', 'piercer', 'repeater', 'bulwark'],
  canon: ['amplifier', 'gale', 'hourglass', 'titanheart', 'piercer', 'bulwark'],
  orr: ['hourglass', 'gale', 'amplifier', 'titanheart', 'repeater', 'bulwark'],
  loco: ['titanheart', 'gale', 'thornmail', 'bulwark', 'hourglass', 'amplifier'],
  nox: ['starblade', 'gale', 'repeater', 'piercer', 'amplifier', 'bulwark'],
  ruen: ['hourglass', 'gale', 'amplifier', 'titanheart', 'repeater', 'bulwark'],
  vespa: ['bloodsaw', 'gale', 'starblade', 'piercer', 'repeater', 'bulwark'],
  kecht: ['titanheart', 'gale', 'thornmail', 'bulwark', 'hourglass', 'amplifier'],
};
/** 다음에 살 것: 추천 완성품을 바로 살 수 있으면 그것, 아니면 모자란 재료. 다 갖췄으면 null */
export function nextBuy(key: HeroKey, own: string[], gold: number): Item | null {
  const left = [...own];
  for (const id of BUILD[key]) {
    const k = left.indexOf(id); if (k >= 0) { left.splice(k, 1); continue; }
    const it = itemById.get(id)!, { cost, uses } = priceOf(left, it);
    if (gold >= cost) return it;
    const need = [...it.from!]; for (const u of uses) need.splice(need.indexOf(u), 1);
    return need.length ? itemById.get(need[0])! : it;
  }
  return null;
}

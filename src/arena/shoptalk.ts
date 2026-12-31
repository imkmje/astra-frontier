/** 상점이 보여 주는 말: 무엇에 좋은 물건인지, 사면 무엇이 달라지는지, 왜 못 사는지 */
import { coin } from './glue';
import { HONE, ITEMS, SLOTS, allMade, gearOf, honedStats, itemById, priceOf, statText, type Gear, type Item } from './items';
import { heroArmor, heroAtk, heroHp, type HeroSt } from './rules';

/** 추천 순서에서 다음에 갖출 완성품 */
export function nextGoal(own: string[], plan: string[]): Item | null {
  const left = [...own];
  for (const id of plan) { const k = left.indexOf(id); if (k < 0) return itemById.get(id) ?? null; left.splice(k, 1); }
  return null;
}
/** 이 재료로 만드는 완성품 */
export const makes = (it: Item): Item[] => ITEMS.filter((x) => x.from?.includes(it.id));

/** 완성품마다 무엇에 좋은지 한마디 */
export const FOR: Record<string, string> = {
  starblade: '약해진 적 마무리', bloodsaw: '때리며 회복', repeater: '빠른 연타', piercer: '단단한 적 뚫기', amplifier: '센 스킬', hourglass: '스킬 자주 쓰기', thornmail: '평타 되돌려주기', titanheart: '큰 체력', bulwark: '위급할 때 버티기',
  gale: '빠른 발', marchgear: '느려짐에 강한 발', redoath: '적의 회복 막기', siegeshell: '포탑 부수기', capacitor: '스킬 뒤 센 평타', frostcore: '적을 느리게', lifecross: '우리 편 회복', etherveil: '스킬 피해 막기', insignia: '우리 편 공격 돕기',
  chaser: '쓰러뜨리고 이어 가기', longscope: '멀리서 쏘기', wellspring: '더 많이 회복', chainweight: '묶은 적 약하게', boiler: '둘레의 적에게 피해', secondheart: '한 번 버티기',
};
export const SORTS = { hit: '평타', cast: '스킬', tough: '버티기', aid: '발과 도움' } as const;
export type SortKey = keyof typeof SORTS;
export const SORT_KEYS = Object.keys(SORTS) as SortKey[];
const HAS: Record<SortKey, Array<keyof Gear>> = { hit: ['atk', 'aspd', 'steal', 'pen'], cast: ['power', 'haste'], tough: [], aid: ['speed'] };
const AID = ['mend', 'lead', 'chill', 'wound', 'gift', 'chain'];
/** 물건 값에서 방어 능력치가 차지하는 몫 (재료 값으로 셈한다: 체력 160에 350, 방어력 14에 300) */
const guard = (it: Item): number => ((it.stats.hp ?? 0) / 160 * 350 + (it.stats.armor ?? 0) / 14 * 300) / it.cost;
/** 물건이 드는 갈래. 여러 갈래에 들 수 있다. 체력이나 방어력이 덤으로 조금 붙은 것은 「버티기」에 넣지 않는다 */
export const sortsOf = (it: Item): SortKey[] => SORT_KEYS.filter((k) => (k === 'tough' ? !!it.stats.regen || guard(it) > 0.42 || it.trait === 'heart' : HAS[k].some((s) => it.stats[s]) || (k === 'aid' && !!it.trait && AID.includes(it.trait))));

/** 쓰임새가 비슷한 완성품: 갈래를 많이 나눌수록 앞에 온다. 값도 가까운 것이 먼저다 */
export function alikes(it: Item, n = 5): Item[] {
  const mine = sortsOf(it), both = (x: Item) => { const s = sortsOf(x); return s.filter((k) => mine.includes(k)).length / Math.max(s.length, mine.length); };
  return ITEMS.filter((x) => x.from && x.id !== it.id && both(x) > 0).sort((p, q) => both(q) - both(p) || Math.abs(p.cost - it.cost) - Math.abs(q.cost - it.cost)).slice(0, n);
}

export interface Change { name: string; now: string; next: string; up: boolean }
/** 사면 달라지는 내 능력치. 재료로 들어가 사라지는 몫까지 셈한다 */
export function changes(h: HeroSt, it: Item): Change[] {
  const left = [...h.items]; for (const id of priceOf(h.items, it).uses) left.splice(left.indexOf(id), 1);
  return compare(h, gearOf([...left, it.id], h.honed));
}
function compare(h: HeroSt, g: Gear): Change[] {
  const then: HeroSt = { ...h, gear: g }, pct = (v: number) => `${+(v * 100).toFixed(1)}%`, whole = (v: number) => `${Math.round(v)}`;
  const rows: Array<[string, number, number, (v: number) => string]> = [
    ['공격력', heroAtk(h), heroAtk(then), whole], ['스킬 피해', h.gear.power, g.power, pct], ['대기 시간 단축', h.gear.haste, g.haste, pct], ['공격 속도', h.gear.aspd, g.aspd, pct], ['흡혈', h.def.lifesteal + h.gear.steal, h.def.lifesteal + g.steal, pct], ['방어 무시', h.gear.pen, g.pen, pct],
    ['체력', heroHp(h), heroHp(then), whole], ['방어력', heroArmor(h), heroArmor(then), whole], ['싸움 밖 초당 회복', h.gear.regen, g.regen, pct], ['이동 속도', h.def.speed + h.gear.speed, h.def.speed + g.speed, whole],
  ];
  return rows.filter(([, p, q, f]) => f(p) !== f(q)).map(([name, p, q, f]) => ({ name, now: f(p), next: f(q), up: q > p }));
}
export interface Gain { name: string; /** 물건에 적힌 몫 (+24) */ add: string; now: string; next: string; up: boolean }
/** 물건의 능력치와, 사면 달라지는 내 능력치를 한 줄에. 이미 가진 것(own)은 물건의 몫만 적는다 */
export function gains(h: HeroSt, it: Item, own = false): Gain[] {
  const stats = own && h.honed?.includes(it.id) ? honedStats(it) : it.stats;
  const will = own ? [] : changes(h, it), has = statText(stats).split(', ').map((s) => { const k = s.lastIndexOf(' '), name = s.slice(0, k), c = will.find((x) => x.name === name); return { name, add: s.slice(k + 1), now: c?.now ?? '', next: c?.next ?? '', up: c?.up ?? true }; });
  return [...has, ...will.filter((c) => !has.some((x) => x.name === c.name)).map((c) => ({ ...c, add: '' }))];
}
/** 벼리면 느는 물건의 몫과, 달라지는 내 능력치. 한도에 닿아 내 능력치가 그대로면 next 가 빈 글이다 */
export function honeGains(h: HeroSt, it: Item): Gain[] {
  const will = compare(h, gearOf(h.items, [...(h.honed ?? []), it.id])), to = honedStats(it), more = Object.fromEntries((Object.keys(to) as Array<keyof Gear>).map((k) => [k, +(to[k]! - it.stats[k]!).toFixed(3)]));
  return statText(more).split(', ').map((s) => { const k = s.lastIndexOf(' '), name = s.slice(0, k), c = will.find((x) => x.name === name); return { name, add: s.slice(k + 1), now: c?.now ?? '', next: c?.next ?? '', up: true }; });
}
/** 가진 완성품을 벼릴 수 없는 까닭. 벼릴 수 있으면 빈 글 */
export function whyNotHone(h: HeroSt, it: Item, open: boolean): string {
  if (h.honed?.includes(it.id)) return '이미 벼린 물건입니다';
  if (!allMade(h.items)) return '이미 가진 완성품입니다. 여섯 칸을 채우면 벼릴 수 있습니다';
  if (!open) return '쉼터로 돌아가면 벼릴 수 있습니다';
  return h.gold < HONE.cost ? `${coin(Math.ceil(HONE.cost - h.gold))} 골드가 모자랍니다` : '';
}
/** 살 수 없는 까닭. 살 수 있으면 빈 글 */
export function whyNot(h: HeroSt, it: Item, open: boolean): string {
  const { cost, uses } = priceOf(h.items, it);
  if (!open) return '쉼터로 돌아가면 살 수 있습니다';
  if (it.from && h.items.includes(it.id)) return '이미 가진 완성품입니다';
  if (h.items.length - uses.length >= SLOTS) return '가방이 찼습니다. 가방에서 하나를 골라 팔면 자리가 납니다';
  return h.gold < cost ? `${coin(Math.ceil(cost - h.gold))} 골드가 모자랍니다` : '';
}

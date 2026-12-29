/**
 * 싸우는 동안 '내 영웅'에게 생긴 일을 제때 알아보게 한다: 왜 못 움직이는지와 남은 시간, 엉킨 싸움에서 내 자리, 무엇에 쓰러졌는지, 골드가 모인 때.
 * 규칙은 읽기만 한다. 모두 필요할 때만 잠깐 보인다.
 */
import type { UnitState } from '../engine/types';
import { josa } from '../engine/josa';
import { feared } from './dread';
import { frozen } from './elements';
import { tauntOf } from './hatch';
import { HONE, SLOTS, priceOf, type Item } from './items';
import { rooted } from './links';
import { bodyOf, honeReady, nextUp, canShop, dist, heroOf, inSky, seen, stunned, unitOf, type ArenaState, type HeroSt } from './rules';

/** 체력이 이보다 적으면 위험하다고 알린다 (막대 빛깔과 붉은 가장자리) */
export const LOW = 0.35;
/** 붉은 가장자리의 짙기. 켜지는 순간부터 알아볼 만하고, 줄수록 짙어진다 */
export const lowGlow = (r: number): number => (r >= LOW ? 0 : Math.min(1, 0.36 + (LOW - r) * 2));

export interface Plight { word: string; until: number; /** 걷지 못하거나 뜻대로 움직이지 못한다 */ hard: boolean }
/** 지금 몸이 뜻대로 안 움직이는 까닭. 여럿이면 가장 센 것 */
export function plightOf(a: ArenaState, u: UnitState): Plight | null {
  const i = a.info.get(u.uid), now = a.b.time; if (!i || inSky(a, u)) return null;
  if (stunned(a, u)) return { word: frozen(a, u) ? '얼어붙음' : '묶임', until: u.slowUntil, hard: true };
  if (feared(a, u)) return { word: '공포', until: i.fear!.until, hard: true };
  if (tauntOf(a, u)) return { word: '도발', until: i.taunt!.until, hard: true };
  if (rooted(a, u)) return { word: '발 묶임', until: i.rootUntil ?? now, hard: true };
  return now < u.slowUntil && u.slowFactor < 1 ? { word: '느려짐', until: u.slowUntil, hard: false } : null;
}

/** 이것에 걸린 동안에는 스킬을 하나도 못 쓴다. 까닭을 따로 띄우지 않고 상태 칸 안에 함께 적는다 */
export const MUTE: ReadonlySet<string> = new Set(['얼어붙음', '묶임', '공포', '도발']);

/** 손으로 할 때 엄지 곁 단추들(귀환·포탑부터 치기·스킬)이 차지하는 오른쪽 아래 자리 (화면 점) */
const THUMB = { w: 332, h: 340 };
/** 상태 칸이 단추 밑에 들어가면 글이 가리므로 왼쪽으로 비켜 세운다. 적 본진 앞에서는 화면이 끝에 걸려 내 영웅이 단추 쪽에 서기 때문이다. 칸의 가운데 자리를 돌려준다 */
export function clearOfThumb(x: number, w: number, bottom: number, W: number, H: number): number { return bottom < H - THUMB.h || x + w / 2 <= W - THUMB.w ? x : W - THUMB.w - w / 2; }

/** 이보다 짧은 것은 읽을 틈이 없어 띄우지 않는다. 느려짐은 자리에 서 있는 동안 짧게 되풀이되기도 하므로 더 길어야 띄운다 (초) */
export const BRIEF = { hard: 0.3, slow: 0.8 };
export interface PlightNow extends Plight { left: number; /** 남은 몫 0~1 */ k: number }
/** 남은 시간을 줄어드는 막대로 보이려고 처음 길이를 기억한다 */
export class PlightWatch {
  private word = ''; private until = 0; private full = 0;
  step(p: Plight | null, now: number): PlightNow | null {
    if (!p) { this.word = ''; this.full = 0; return null; }
    const left = p.until - now; if (p.word !== this.word) { this.word = p.word; this.full = left; } else if (p.until > this.until + 0.02) this.full = Math.max(this.full, left); // 이어서 걸리면 늘어난다
    this.until = p.until; return this.full < (p.hard ? BRIEF.hard : BRIEF.slow) ? null : { ...p, left, k: Math.max(0, Math.min(1, left / this.full)) };
  }
}

/** 내 둘레 near 안에 다른 영웅이 many 이상이면 엉킨 싸움으로 본다 */
export const CROWD = { near: 260, many: 2 };
export const crowded = (a: ArenaState, u: UnitState): boolean => a.b.units.filter((o) => o !== u && o.hp > 0 && heroOf(a, o) && seen(a, 'player', o) && dist(o.pos, u.pos) < CROWD.near).length >= CROWD.many;

/** 나를 쓰러뜨린 마지막 한 대: 누가, 무엇으로 */
export function lastBlow(a: ArenaState, h: HeroSt): string {
  const w = h.woes[h.woes.length - 1]; if (!w) return '';
  const src = w.who === null ? null : a.heroes[w.who]?.def, name = w.what === '스킬' && src && w.art ? src.skills[w.art - 1]?.name : undefined;
  return `${src ? `${src.name}의 ` : ''}${name ? `「${name}」` : w.what}에 쓰러졌습니다`;
}

/** 영웅이 아닌 것에게 가장 많이 맞아 쓰러졌을 때, 다음에는 어떻게 하면 되는지 */
const LESSON: Record<string, string> = {
  포탑: '포탑은 같은 영웅을 이어 때릴수록 피해가 커집니다. 우리 병사가 먼저 들어간 뒤에 다가가세요.', 본진: '본진은 포탑처럼 공격합니다. 우리 병사와 함께 들어가세요.',
  괴수: '괴수는 체력이 넉넉할 때 잡으세요. 대턱 거수는 동료와 함께 잡는 것이 좋습니다.', 병사: '병사도 여럿이 한꺼번에 때리면 피해가 큽니다. 우리 병사 곁에서 싸우세요.', 균열: '균열이 번지면 서 있기만 해도 피해를 입습니다.',
};
/** hits 는 받은 피해가 큰 차례 (rules.ts deathReport). 가장 큰 것이 영웅이면 빈 글: 그때는 「상대하는 법」이 뜬다 */
export const deadTip = (hits: Array<{ who: number | null; name: string }>): string => (hits[0]?.who === null ? LESSON[hits[0].name] ?? '' : '');

/** 마지막으로 나를 친 적 영웅 (lastBlow 와 같은 것). 포탑·병사·괴수면 없다 */
export const lastFoe = (a: ArenaState, h: HeroSt): HeroSt | null => { const w = h.woes[h.woes.length - 1], o = w && w.who !== null ? a.heroes[w.who] : undefined; return o && o.side !== h.side ? o : null; };

/** 다음에 살 만한 물건. 살 돈과 자리가 있을 때만. 여섯 칸이 완성품으로 찼으면 벼릴 물건 */
export const buyable = (a: ArenaState, h: HeroSt): Item | null => { const next = nextUp(a, h); if (!next) return null; if (honeReady(a, h)) return h.gold >= HONE.cost ? next : null; const p = priceOf(h.items, next); return h.gold >= p.cost && h.items.length - p.uses.length < SLOTS ? next : null; };

/** 조언은 위쪽 알림 줄에 적는다. 내 영웅 위에 띄우면 싸움과 조준을 가린다. 판의 번호(nextId)는 쓰지 않는다: 조언을 켜고 끄는 것으로 판이 달라지면 안 된다 */
export function advise(a: ArenaState, text: string): void {
  if (a.feed.some((f) => f.text === text)) return;
  a.feed.push({ at: a.b.time, text, side: null, key: Math.min(0, ...a.feed.map((f) => f.key)) - 1, big: true }); if (a.feed.length > 6) a.feed.shift();
}

/** calm 맞거나 때린 지 이만큼 지나야 · far 보이는 적 영웅이 이보다 멀어야 · gap 알린 뒤 이만큼은 다시 알리지 않는다 */
export const PURSE = { calm: 4, far: 700, gap: 45 };
/** 다음 물건을 살 골드가 모인 때를 한 번 알린다. 싸우는 중이면 끝날 때까지 기다린다 */
export class PurseWatch {
  private was = true; private due = false; private told = -99;
  step(a: ArenaState): void {
    const h = a.heroes[0], u = bodyOf(a, h), it = buyable(a, h), now = a.b.time; if (it && !this.was) this.due = true; this.was = !!it;
    if (!it || canShop(a, h)) { this.due = false; return; }
    if (!this.due || !u || a.winner || h.recallAt || now - this.told < PURSE.gap || now - Math.max(h.lastHurt, h.lastHit) < PURSE.calm) return;
    if (a.heroes.some((o) => { const v = o.side === h.side ? null : unitOf(a, o.uid); return !!v && seen(a, 'player', v) && dist(v.pos, u.pos) < PURSE.far; })) return;
    this.due = false; this.told = now; advise(a, `${josa(it.name, '을/를')} ${honeReady(a, h) ? '벼릴' : '살'} 골드가 모였습니다`);
  }
}

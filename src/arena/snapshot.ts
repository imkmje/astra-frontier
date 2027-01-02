/**
 * 판 하나를 글로 적고 되살린다 (이어하기: resume.ts).
 * 그냥 JSON 으로 적으면 잃는 것이 있어 따로 적는다.
 *  - Map 과 Set, undefined, 무한대, -0 (각도 셈에서 0 과 -0 은 반대쪽을 가리킨다)
 *  - 두 곳에서 함께 가리키는 것: 둥지는 병력 목록에도 있고, 궁극기의 그림은 원작 쪽 목록에도 있다. 따로 되살리면 한쪽만 움직인다
 *  - 영웅의 정의(HeroSt.def): 이름만 적고 되살릴 때 지금의 정의를 가리킨다
 * 모양이 같은 것이 많으므로 (병력 수십) 칸 이름은 한 번만 적고 값만 늘어놓는다.
 * 함수가 섞여 있으면 되살릴 수 없으므로 적지 않고 멈춘다. 상태에는 함수를 담지 않는다.
 */
import { HEROES, type HeroKey } from './heroes';
import { MAP, type MapId } from './map';
import type { ArenaState } from './rules';
import { newErrand } from './errand';
import { newAnnal } from './annal';
import { newFront } from './front';
import { newRow } from './row';
import { newSurge } from './surge';
import { newDusk } from './dusk';
import { newTow } from './tow';
import { newTrait } from './trait';
import { newWrit } from './writ';
import { newGust } from './gust';
import { newHunt } from './hunt';
import { newMuster } from './muster';
import { newFate } from './fate';
import { createArena } from './sim';

/** 묶음의 첫 칸. 0 이상이면 모양 번호 */
const LIST = -1, MAP_ = -2, SET = -3, SAME = -4, ODD = -5, HERO = -6, FIRST = -7;
const ODDS = [undefined, -0, Infinity, -Infinity, NaN];
type Raw = number | string | boolean | null | Raw[];

const heroKey = new Map<object, HeroKey>((Object.keys(HEROES) as HeroKey[]).map((k) => [HEROES[k], k]));

export function pack(root: unknown): string {
  // 두 번 넘게 나오는 것을 먼저 찾는다
  const met = new Set<object>(), twice = new Map<object, number>();
  const scan = (v: unknown): void => {
    if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') throw new Error(`적을 수 없는 값: ${typeof v}`);
    if (typeof v !== 'object' || v === null || heroKey.has(v)) return;
    if (met.has(v)) { twice.set(v, -1); return; } met.add(v);
    if (Array.isArray(v)) for (const x of v) scan(x);
    else if (v instanceof Map) for (const [k, x] of v) { scan(k); scan(x); }
    else if (v instanceof Set) for (const x of v) scan(x);
    else { if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error('적을 수 없는 묶음'); for (const k in v) scan((v as Record<string, unknown>)[k]); }
  };
  scan(root);
  const shapes = new Map<string, number>(); let n = 0;
  const put = (v: unknown): Raw => {
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : [ODD, ODDS.findIndex((o) => Object.is(o, v))];
    if (v === undefined) return [ODD, 0];
    if (typeof v !== 'object' || v === null) return v as Raw;
    const hero = heroKey.get(v); if (hero) return [HERO, hero];
    const id = twice.get(v); if (id === undefined) return body(v);
    if (id >= 0) return [SAME, id];
    const at = n++; twice.set(v, at); return [FIRST, at, body(v)];
  };
  const body = (v: object): Raw => {
    if (Array.isArray(v)) { const out: Raw[] = [LIST]; for (const x of v) out.push(put(x)); return out; }
    if (v instanceof Map) { const out: Raw[] = [MAP_]; for (const [k, x] of v) out.push(put(k), put(x)); return out; }
    if (v instanceof Set) { const out: Raw[] = [SET]; for (const x of v) out.push(put(x)); return out; }
    const keys = Object.keys(v), name = JSON.stringify(keys); let s = shapes.get(name); if (s === undefined) shapes.set(name, s = shapes.size);
    const out: Raw[] = [s]; for (const k of keys) out.push(put((v as Record<string, unknown>)[k])); return out;
  };
  const all = put(root);
  return `[[${[...shapes.keys()].join()}],${JSON.stringify(all)}]`;
}

export function unpack(text: string): unknown {
  const [shapes, all] = JSON.parse(text) as [string[][], Raw], known: object[] = [];
  const get = (r: Raw, id = -1): unknown => {
    if (!Array.isArray(r)) return r;
    const t = r[0] as number, keep = <T extends object>(o: T): T => { if (id >= 0) known[id] = o; return o; };
    if (t === ODD) return ODDS[r[1] as number];
    if (t === SAME) { const o = known[r[1] as number]; if (!o) throw new Error('없는 것을 가리킨다'); return o; }
    if (t === FIRST) return get(r[2], r[1] as number);
    if (t === HERO) { const h = HEROES[r[1] as HeroKey]; if (!h) throw new Error('없는 영웅'); return h; }
    if (t === LIST) { const o = keep<unknown[]>([]); for (let i = 1; i < r.length; i++) o.push(get(r[i])); return o; }
    if (t === MAP_) { const o = keep(new Map<unknown, unknown>()); for (let i = 1; i < r.length; i += 2) o.set(get(r[i]), get(r[i + 1])); return o; }
    if (t === SET) { const o = keep(new Set<unknown>()); for (let i = 1; i < r.length; i++) o.add(get(r[i])); return o; }
    const keys = shapes[t], o = keep<Record<string, unknown>>({}); if (!keys || keys.length !== r.length - 1) throw new Error('모양이 맞지 않는다');
    keys.forEach((k, i) => { o[k] = get(r[i + 1]); }); return o;
  };
  return get(all);
}

/**
 * 판을 적는다. 금세 사라지는 그림과 소리(불티, 떠오르는 숫자, 가운데 알림)는 셈에 쓰이지 않으므로 뺀다.
 * ctx 는 전장과 색뿐이라 되살릴 때 새로 만든다.
 */
export function toText(a: ArenaState): string {
  const { ctx: _, ...rest } = a;
  return pack({ map: MAP.id, a: { ...rest, b: { ...a.b, particles: [], sounds: [] }, cues: [], popups: [], calls: [] } });
}

/** 적어 둔 판을 되살린다. 전장도 그 판의 것으로 바꾼다. 읽을 수 없으면 오류를 낸다 */
export function fromText(text: string): ArenaState {
  const { map, a } = unpack(text) as { map: MapId; a: Omit<ArenaState, 'ctx'> };
  if (a.heroes.length !== 6 || !Number.isFinite(a.b.time) || !(a.info instanceof Map) || !a.cores.player || !a.cores.enemy) throw new Error('판의 모양이 아니다');
  const fresh = createArena({ hero: a.heroes[0].def.key, seed: 1, map, rule: a.rule, level: a.level });
  if (fresh.b.missionId !== a.b.missionId) throw new Error('다른 전장이다');
  // 하겐·이바르, 메리디아·누비, 라엘·리코, 도하, 아레, 베스페르, 타마르가 들어오기 전에 적은 판에는 그 칸이 없다
  for (const h of a.heroes) { h.muster ??= newMuster(); h.errand ??= newErrand(); h.fate ??= newFate(); h.hunt ??= newHunt(); h.dusk ??= newDusk(); h.tow ??= newTow(); h.gust ??= newGust(); h.annal ??= newAnnal(); h.front ??= newFront(); h.row ??= newRow(); h.surge ??= newSurge(); h.writ ??= newWrit(); h.trait ??= newTrait(); }
  return { ...a, musters: a.musters ?? [], errands: a.errands ?? [], fates: a.fates ?? [], hunts: a.hunts ?? [], bounds: a.bounds ?? [], dusks: a.dusks ?? [], tows: a.tows ?? [], gusts: a.gusts ?? [], annals: a.annals ?? [], fronts: a.fronts ?? [], rows: a.rows ?? [], surges: a.surges ?? [], bolts: a.bolts ?? [], ctx: fresh.ctx };
}

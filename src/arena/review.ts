/**
 * 판 돌아보기: 끝난 판에서 뽑은 짧은 기록(Review)과 그것을 우리말 문장으로 풀어 쓰는 일.
 * 기록은 tape.ts 가 만든다. 여기 있는 것은 상태를 모르는 순수한 셈이라, 전적에 적힌 옛 판도 똑같이 풀어 쓴다.
 */
import { josa } from '../engine/josa';
import { ARENA_REVIEW_MAX } from '../store/arenaRecords';
import { HEROES, type HeroKey } from './heroes';
import { BASE_NAME, MAPS, MAP_IDS, TOWER_NAME } from './map';
import { BEASTS } from './rules';

/** 0 우리 편 · 1 적 */
export type Who = 0 | 1;
/** 한 일: 영웅 쓰러뜨림 · 포탑 · 거수 · 본진 · 정해진 처치를 채움(결투) · 별다리를 놓음(스텔라 브리지) */
export const DEED = { kill: 0, tower: 1, giant: 2, core: 3, goal: 4, bridge: 5, mirror: 6 } as const;
/**
 * 어느 편이 한 일 한 묶음. n 횟수.
 * kill: x 서로 다른 영웅 수, y 하나뿐일 때 그 영웅 번호, z 그 가운데 내 영웅이 쓰러뜨린 수
 * tower: 하나뿐일 때 x 차례(바깥·안쪽·본진), y 길 번호 + 1 (0 이면 길이 없는 포탑)
 * loose: 누가 했다고 말할 수 없는 것 (넘친 균열에 탄 건물, 영웅이 손대지 않은 쓰러짐)
 */
export interface Deed { k: number; s: Who; n: number; x: number; y: number; z: number; loose: number }
/** 결정적 순간. gold 는 그사이 골드 차이가 움직인 만큼(+ 우리 쪽), was 는 직전의 차이 */
export interface Beat { t: number; to: number; gold: number; was: number; lead: Who; deeds: Deed[] }
/** 그래프 위의 표시. k 가 kill 이면 여럿이 쓰러진 싸움 */
export interface Mark { t: number; k: number; s: Who }
export interface Tip { k: number; n: number; of: number; i: number }
export const TIP = { tower: 0, alone: 1, gold: 2, skill: 3, team: 4, alive: 5, last: 6 } as const;
/** 이긴 편에서 본 골드: 줄곧 앞섬 · at 부터 앞섬 · 뒤지다 at 에 뒤집음 · 뒤진 채 이김 · 비슷함 */
export const TREND = { always: 0, since: 1, comeback: 2, behind: 3, even: 4 } as const;
export interface Review {
  /** 영웅 여섯. 앞의 셋이 우리 편이고 맨 앞이 나 */ heroes: string[];
  t: number; win: boolean;
  /** 같은 간격으로 적은 골드 차이 (+ 우리 편이 앞섬) */ line: number[];
  marks: Mark[]; beats: Beat[]; tips: Tip[];
  trend: { k: number; at: number; gold: number };
  /** 무너뜨린 포탑과 잡은 거수: 우리 편, 적 */ towers: [number, number]; giants: [number, number];
}

/* ───────────── 전적에 적는 모양 ───────────── */

const ten = (n: number): number => Math.round(n / 10);
const D_KEYS = ['k', 's', 'n', 'x', 'y', 'z', 'loose'] as const;
export function packReview(r: Review): string {
  const tail = (l: number[]): number[] => { const o = [...l]; while (o.length > 3 && !o[o.length - 1]) o.pop(); return o; };
  return `${r.heroes.join(',')}|${JSON.stringify([1, r.t, r.win ? 1 : 0, r.line.map(ten), r.marks.map((m) => [m.t, m.k, m.s]),
    r.beats.map((b) => [b.t, b.to, ten(b.gold), ten(b.was), b.lead, b.deeds.map((d) => tail(D_KEYS.map((k) => d[k])))]),
    r.tips.map((t) => [t.k, t.n, t.of, t.i]), [r.trend.k, r.trend.at, ten(r.trend.gold)], r.towers, r.giants])}`;
}
/** 모양이 조금이라도 다르면 null: 화면은 돌아보기가 없는 판으로 다룬다 */
export function unpackReview(v: string | undefined): Review | null {
  if (!v || v.length > ARENA_REVIEW_MAX) return null;
  try {
    const cut = v.indexOf('|'), heroes = v.slice(0, cut).split(','), q = JSON.parse(v.slice(cut + 1));
    const bad = (): never => { throw new Error('모양이 다르다'); };
    const nums = (l: unknown, lo: number, hi = lo): number[] => (Array.isArray(l) && l.length >= lo && l.length <= hi && l.every((n) => Number.isInteger(n)) ? l : bad());
    const list = (l: unknown, max: number): unknown[] => (Array.isArray(l) && l.length <= max ? l : bad());
    const who = (n: number): Who => (n === 0 || n === 1 ? n : bad()), pick = (n: number, max: number): number => (n >= 0 && n <= max ? n : bad());
    if (heroes.length !== 6 || heroes.some((k) => !HEROES[k as HeroKey]) || q[0] !== 1) bad();
    const [t, win] = nums([q[1], q[2]], 2);
    return {
      heroes, t: t > 0 ? t : bad(), win: win === 1, line: nums(q[3], 2, 60).map((n) => n * 10),
      marks: list(q[4], 60).map((m) => { const [at, k, s] = nums(m, 3); return { t: at, k: pick(k, DEED.mirror), s: who(s) }; }),
      beats: list(q[5], 6).map((b) => { const l = list(b, 6), [at, to, gold, was, lead] = nums(l.slice(0, 5), 5); return { t: at, to, gold: gold * 10, was: was * 10, lead: who(lead), deeds: list(l[5], 12).map((d) => { const [k, s, n, x = 0, y = 0, z = 0, loose = 0] = nums(d, 3, 7); return { k: pick(k, DEED.mirror), s: who(s), n, x: pick(x, 5), y: pick(y, 5), z, loose }; }) }; }),
      tips: list(q[6], 4).map((p) => { const [k, n, of, i] = nums(p, 4); return { k: pick(k, 6), n, of, i: pick(i, 3) }; }),
      trend: (([k, at, gold]) => ({ k: pick(k, 4), at, gold: gold * 10 }))(nums(q[7], 3)), towers: nums(q[8], 2) as [number, number], giants: nums(q[9], 2) as [number, number],
    };
  } catch { return null; }
}

/* ───────────── 문장 ───────────── */

const ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'], TIMES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
/** 하나, 둘 … (열부터는 숫자) */
const ones = (n: number): string => ONES[n] ?? `${n}개`;
export const times = (n: number): string => `${TIMES[n] ?? n}${n > 9 ? '' : ' '}번`;
const num = (n: number): string => Math.abs(Math.round(n)).toLocaleString('en-US');
export const spell = (t: number): string => { const s = Math.round(t), m = Math.floor(s / 60); return [m ? `${m}분` : '', s % 60 || !m ? `${s % 60}초` : ''].filter(Boolean).join(' '); };
const SIDE = ['우리 편', '적'], OF = ['아군', '적'];
const GIANT = BEASTS.giant.name;
const core = (gainer: Who): string => BASE_NAME[gainer ? 'player' : 'enemy'];

/** 그 일을 당한 쪽을 가리키는 말 */
function object(d: Deed, r: Review, map: string): string {
  const foe = (1 - d.s) as Who; // 당한 편
  if (d.k === DEED.kill) {
    if (d.n === 1) { const name = HEROES[r.heroes[d.y] as HeroKey].name; return d.y === 0 ? `내 영웅 ${name}` : foe ? `적 ${name}` : `우리 편 ${name}`; }
    return `${foe ? '적' : '우리'} 영웅 ${ones(d.x)}`;
  }
  if (d.k === DEED.tower) {
    if (d.n > 1) return `${OF[foe]} 포탑 ${ones(d.n)}`;
    const road = MAP_IDS.map((k) => MAPS[k]).find((m) => m.mission.id === map)?.roadName ?? [];
    return `${OF[foe]} ${d.y && road.length > 1 ? `${road[d.y - 1]} ` : ''}${TOWER_NAME[d.x]}`;
  }
  return d.k === DEED.giant ? GIANT : core(d.s);
}
/** [이어질 때, 끝맺을 때, 본진이 무너지기 바로 앞일 때] */
function phrase(d: Deed, r: Review, map: string): [string, string, string] {
  const o = object(d, r, map), both = (head: string, stem: string, past: string, then: string): [string, string, string] => [`${head} ${stem}고`, `${head} ${past}습니다`, `${head} ${then} 뒤`];
  if (d.k === DEED.kill) return d.n > d.x ? both(`${d.s ? '우리' : '적'} 영웅을 ${times(d.n)}`, '쓰러뜨리', '쓰러뜨렸', '쓰러뜨린') : both(d.n === 3 ? `${o}을 모두` : josa(o, '을/를'), '쓰러뜨리', '쓰러뜨렸', '쓰러뜨린');
  if (d.k === DEED.giant) return both(josa(o, '을/를') + (d.n > 1 ? ` ${times(d.n)}` : ''), '잡', '잡았', '잡은');
  if (d.k === DEED.goal) return both(`처치 ${d.n}번을`, '먼저 채우', '먼저 채웠', '먼저 채운');
  if (d.k === DEED.bridge) return both(`별다리를${d.n > 1 ? ` ${times(d.n)}` : ''}`, '놓', '놓았', '놓은');
  if (d.k === DEED.mirror) return both(`거울탑을${d.n > 1 ? ` ${times(d.n)}` : ''}`, '켜', '켰', '켠');
  return both(josa(o, '을/를'), '무너뜨리', '무너뜨렸', '무너뜨린');
}
/** 한 편이 한 일을 한 문장으로 */
function deedsOf(l: Deed[], subject: string, r: Review, map: string): string {
  const out: string[] = [];
  l.forEach((d, i) => {
    const last = i === l.length - 1, next = l[i + 1];
    if (d.k === DEED.tower && next?.k === DEED.core) return; // 아래에서 본진과 한마디로 잇는다
    const prev = l[i - 1], p = phrase(d, r, map);
    if (d.k === DEED.core && prev?.k === DEED.tower) out.push(`${object(prev, r, map)}에 이어 ${core(d.s)}까지 무너뜨렸습니다`);
    else out.push(p[last ? 1 : next.k === DEED.core ? 2 : 0]);
  });
  return `${subject} ${out.map((p) => (out.length > 2 && p.endsWith('고') ? `${p},` : p)).join(' ')}.`;
}
/** 결정적 순간 하나: 무슨 일이 있었나 */
export function tell(b: Beat, r: Review, map: string): string {
  const out: string[] = [], own = (s: Who) => b.deeds.filter((d) => d.s === s && !d.loose);
  const solo = (l: Deed[]): boolean => l.length === 1 && l[0].k === DEED.kill && l[0].z === l[0].n; // 내 영웅 혼자 한 일
  const fallen = b.deeds.filter((d) => d.loose && d.k === DEED.kill).map((d) => (d.n > d.x ? `${d.s ? '우리' : '적'} 영웅이 ${times(d.n)} 쓰러졌습니다.` : `${josa(object(d, r, map), '이/가')} 쓰러졌습니다.`));
  // 승부가 난 순간은 이긴 편의 일로 끝맺는다: "적은 …했지만, 우리 편이 …했습니다"
  const end = own(b.lead).some((d) => d.k === DEED.core || d.k === DEED.goal), rival = own((1 - b.lead) as Who);
  if (end) {
    out.push(...fallen);
    if (rival.length) out.push(deedsOf(rival, josa(b.lead && solo(rival) ? '내 영웅' : SIDE[1 - b.lead], '은/는'), r, map).replace(/습니다\.$/, '지만,'));
  }
  for (const s of end ? [b.lead] : [b.lead, (1 - b.lead) as Who]) {
    const l = own(s); if (!l.length) continue;
    const mine = s === 0 && solo(l), name = mine ? '내 영웅' : SIDE[s];
    out.push(deedsOf(l, out.length && !end ? `그동안 ${josa(name, '은/는')}` : josa(name, '이/가'), r, map));
    const k = l.find((d) => d.k === DEED.kill);
    if (s === 0 && k && !mine && k.z > 0 && k.n > 1) { const again = k.n > k.x, from = l.length > 1 ? '쓰러진 적 영웅' : '그'; out.push(k.z === k.n ? '적 영웅은 모두 내 영웅이 쓰러뜨렸습니다.' : again && l.length > 1 ? `그 ${times(k.n)} 가운데 ${times(k.z)}은 내 영웅이 쓰러뜨렸습니다.` : `${from} 가운데 ${again ? times(k.z) : ones(k.z)}${again || ONES[k.z] !== '하나' ? '은' : '는'} 내 영웅이 쓰러뜨렸습니다.`); }
  }
  if (!end) out.push(...fallen.map((f, i) => (i || !out.length ? f : `그사이 ${f}`)));
  const burnt = b.deeds.filter((d) => d.loose && d.k !== DEED.kill).map((d) => object(d, r, map));
  if (burnt.length) out.push(`균열이 넘치는 동안 ${josa(burnt.map((o, i) => (i < burnt.length - 1 ? josa(o, '와/과') : o)).join(' '), '이/가')} ${burnt.length > 1 ? '잇달아 ' : ''}무너졌습니다.`);
  return out.join(' ');
}
/** 그 순간 골드가 얼마나 움직였나. 눈에 띄지 않으면 빈 글 */
export function goldNote(b: Beat): string {
  if (Math.abs(b.gold) < 100) return '';
  const up = b.gold > 0, now = b.was + b.gold, flip = b.was * now < 0 && Math.min(Math.abs(b.was), Math.abs(now)) >= 100;
  return `골드 차이가 ${num(b.gold)}만큼 ${up ? '우리' : '적'} 쪽으로 움직였습니다.${flip ? (up ? ' 이때 우리 편이 골드에서 앞서기 시작했습니다.' : ' 이때 적이 골드에서 앞서기 시작했습니다.') : ''}`;
}
/** 이 판을 한마디로 */
export function gist(r: Review): string {
  const w: Who = r.win ? 0 : 1, me = SIDE[w], T = r.trend, out: string[] = [];
  if (T.k === TREND.always) out.push(`${josa(me, '이/가')} 초반부터 끝까지 골드에서 앞섰습니다.`);
  if (T.k === TREND.since) out.push(`${josa(me, '이/가')} ${spell(T.at)}부터 끝까지 골드에서 앞섰습니다.`);
  if (T.k === TREND.comeback) out.push(`${josa(me, '은/는')} 한때 골드에서 ${num(T.gold)}까지 뒤졌지만, ${spell(T.at)}에 앞지른 뒤 끝까지 앞섰습니다.`);
  if (T.k === TREND.behind) out.push(`판이 끝날 때 골드는 ${josa(SIDE[1 - w], '이/가')} ${num(T.gold)} 앞서 있었지만, 승리는 ${me}에게 돌아갔습니다.`);
  if (T.k === TREND.even) out.push('판이 끝날 때 두 편의 골드는 비슷했습니다.');
  if (T.k === TREND.behind || T.k === TREND.even) if (r.beats[r.beats.length - 1]?.deeds.some((d) => d.loose && d.k === DEED.core)) out.push('승부는 균열이 넘친 뒤에 났습니다.');
  const pair = (l: [number, number], unit: (n: number) => string, verb: string): string => (l[0] && l[1] ? (l[0] === l[1] ? `양쪽이 ${unit(l[0])}씩 ${verb}` : `우리 편이 ${unit(l[0])}, 적이 ${unit(l[1])} ${verb}`) : `${l[0] ? '우리 편만' : '적만'} ${unit(l[0] || l[1])} ${verb}`);
  if (r.towers[0] + r.towers[1]) out.push(`포탑은 ${pair(r.towers, ones, '무너뜨렸습니다')}.`);
  if (r.giants[0] + r.giants[1]) out.push(`${josa(GIANT, '은/는')} ${pair(r.giants, times, '잡았습니다')}.`);
  return out.join(' ');
}
/** 내 영웅에게 하는 말. good 은 잘된 점 */
export function advise(t: Tip, r: Review): { good: boolean; text: string } {
  const sk = HEROES[r.heroes[0] as HeroKey].skills[t.i];
  const few = (n: number): string => (t.of > 9 ? `${n}번` : times(n)), part = `${few(t.of)} 가운데 ${few(t.n)}`; // 열이 넘으면 둘 다 숫자로
  switch (t.k) {
    case TIP.tower: return { good: false, text: `쓰러진 ${part}은 적 포탑이나 본진에게 맞던 때였습니다. 포탑은 우리 병사부터 노리지만, 곁에서 적 영웅을 때리면 나를 노립니다.` };
    case TIP.alone: return { good: false, text: `쓰러진 ${part}은 곁에 우리 편 영웅 없이 적 영웅 둘 이상에게 맞던 때였습니다. 작은 지도에서 우리 편 자리를 보고 함께 움직이면 버티기 쉽습니다.` };
    case TIP.gold: return { good: false, text: `판이 끝났을 때 골드 ${num(ten(t.n) * 10)}이 남아 있었습니다. 마지막으로 아이템을 산 지 ${josa(spell(t.of), '이/가')} 지난 때였습니다. 귀환하거나 쓰러져 기다리는 동안 상점을 열 수 있습니다.` };
    case TIP.skill: return { good: false, text: `「${sk.name}」${josa(sk.name, '을/를').slice(sk.name.length)} ${t.n ? `${times(t.n)} 썼습니다` : '한 번도 쓰지 않았습니다'}. 대기 시간으로 셈하면 ${t.of}번쯤 쓸 수 있었습니다.` };
    case TIP.last: return { good: false, text: `곁에서 쓰러진 적 병사 ${t.of}명 가운데 ${t.n}명은 내가 마지막 한 방을 넣지 못했습니다. 마지막 한 방을 넣으면 골드를 다 받지만, 곁에 있기만 하면 35%만 받습니다. 체력 칸에 금빛 테가 뜬 병사는 평타 한 대면 쓰러집니다.` };
    case TIP.team: return { good: true, text: t.n >= t.of ? `우리 편이 적 영웅을 쓰러뜨린 ${few(t.of)}을 모두 함께했습니다.` : `우리 편이 적 영웅을 쓰러뜨린 ${part}을 함께했습니다.` };
    default: return { good: true, text: '한 번도 쓰러지지 않고 판을 마쳤습니다.' };
  }
}

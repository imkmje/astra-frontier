/**
 * 판 기록(diary.ts)을 사람도 읽을 수 있는 짧은 글로 옮기고, 마지막 한 판을 이 기기에 둔다.
 * 글에는 판에서 벌어진 일과 화면 크기, 화질, 조작 방식만 넣는다. 이름, 계정, 연동 토큰, 저장 자료는 넣지 않는다.
 */
import { GFX_LABEL, loadGfx } from '../store/gfx';
import { REST, earned, rowOf, type Diary } from './diary';
import { GATES } from './gate';
import { pointsLeft, rankOf } from './grade';
import { itemById } from './items';
import { ARENA_MISSION } from './map';
import { RULES } from './modes';
import { LEVELS, heroArmor, heroAtk, skillMul, type ArenaState } from './rules';
import { ARENA_VERSION } from './version';

/** 글의 한도 (글자) */
export const DIARY_MAX = 3000;
const KEY = 'astra-arena.diary';

/* ───────────── 기기 ───────────── */

/** 이 판에서 손을 댄 방식과 초당 장면 수 */
const seen = { touch: 0, mouse: 0, key: 0, fps: 0, n: 0, /** 분마다 [초당 장면 수의 합, 잰 횟수] */ mins: [] as Array<[number, number]>, ms: 0, frames: 0, scale: 0, step: 0, most: 0 };
export function freshSeen(): void { seen.touch = seen.mouse = seen.key = seen.fps = seen.n = seen.ms = seen.frames = seen.scale = seen.step = seen.most = 0; seen.mins = []; }
/** at: 판의 시각(초) */
export function noteFps(fps: number, at = 0): void { if (!(fps > 0 && Number.isFinite(fps))) return; seen.fps += fps; seen.n++; const m = (seen.mins[Math.floor(Math.max(0, at) / 60)] ??= [0, 0]); m[0] += fps; m[1]++; }
/** 장면 하나를 셈한 시간(ms), 화면 선명도 배율, 절약 단계 (view.ts) */
export function noteFrame(ms: number, scale: number, step: number): void { if (!(ms >= 0 && Number.isFinite(ms))) return; seen.ms += ms; seen.frames++; seen.scale = scale; seen.step = step; seen.most = Math.max(seen.most, step); }
/** 가장 느린 1분. 잠깐 스친 분은 빼려고 열 초(0.1초마다 한 번) 넘게 잰 것만 본다 */
const slowest = (): number => { let low = Infinity; for (const m of seen.mins) if (m && m[1] >= 100) low = Math.min(low, m[0] / m[1]); return low; };
function speed(): string {
  const low = slowest(), out: string[] = []; if (seen.n) out.push(`초당 장면 평균 ${Math.round(seen.fps / seen.n)}${low < Infinity ? ` (가장 느린 1분 ${Math.round(low)})` : ''}`);
  if (seen.frames) out.push(`끝날 때 선명도 ${seen.scale.toFixed(2)}배`, `장면마다 셈 ${(seen.ms / seen.frames).toFixed(1)}ms`, `절약 ${seen.step}단계${seen.most > seen.step ? ` (가장 높을 때 ${seen.most})` : ''}`);
  return out.map((x) => `, ${x}`).join('');
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') seen.mouse++; else seen.touch++; }, { capture: true, passive: true });
  window.addEventListener('keydown', (e) => { if (!e.repeat) seen.key++; }, { capture: true, passive: true });
}
function device(): string {
  const size = typeof window !== 'undefined' && window.innerWidth ? `화면 ${window.innerWidth}x${window.innerHeight} (배율 ${Math.round((window.devicePixelRatio || 1) * 100) / 100}), ` : '';
  const hands = ([['터치', seen.touch], ['마우스', seen.mouse], ['키보드', seen.key]] as const).filter(([, n]) => n).map(([k, n]) => `${k} ${n}번`).join(', ');
  return `${size}화질 ${GFX_LABEL[loadGfx()]}, 조작 ${hands || '없음'}${speed()}`;
}

/* ───────────── 글 ───────────── */

const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const num = (n: number): string => Math.round(n).toLocaleString('en-US');
/** 어느 판인지 한 줄 */
export const diaryHead = (a: ArenaState): string => `${a.heroes[0].def.name}, ${ARENA_MISSION.name}, ${a.winner ? (a.winner === 'player' ? '승리' : '패배') : '끝내지 않음'}, ${clock(a.b.time)}`;

/** 출처마다 준 피해의 합 */
export const damageOf = (D: Diary): number => D.dmg.reduce((n, l) => n + l.reduce((m, x) => m + x, 0), 0);

export function diaryText(a: ArenaState): string {
  const D = a.diary; if (!D) return '';
  const h = a.heroes[0], names = a.heroes.map((o) => o.def.name), min = Math.max(1, a.b.time) / 60, all = earned(D);
  const now = rowOf(a, D), rows = [...D.rows.filter((r) => r[0] < now[0]), now];
  const side = (s: string) => a.heroes.filter((o) => o.side === s).map((o) => o.def.name + (o.me ? '(나)' : '')).join(', ');
  const cut = (step: number, falls: number, bag: number): string => {
    const lines = [
      `포르타 아스트라: 아레나 ${ARENA_VERSION} 판 기록`,
      `${ARENA_MISSION.name}, 규칙 ${RULES[a.rule].name}${a.gate ? ` ${a.gate.n}관문 ${GATES[a.gate.kind].name}` : ''}, 난이도 ${LEVELS[a.level].name}, 길이 ${clock(a.b.time)}, ${a.winner ? (a.winner === 'player' ? '승리' : '패배') : '끝내지 않음'}${h.ai ? ', 컴퓨터가 대신 둠' : ''}`,
      `우리 편 ${side('player')} / 적 ${side('enemy')}`,
      device(), '',
      `[내 영웅] 레벨 ${h.level}, 처치 ${h.kills}, 쓰러짐 ${h.deaths}, 도움 ${h.assists}, 공격력 ${num(heroAtk(h))}, 방어력 ${num(heroArmor(h))}, 스킬 피해 ${skillMul(h).toFixed(2)}배`,
      `스킬 단계 ${h.def.skills.map((s, i) => `${s.name} ${rankOf(h, i) || '-'}`).join(', ')}${h.picks.length ? `. 강화한 차례 ${h.picks.map((i) => h.def.skills[i].name).join(', ')}` : ''}${pointsLeft(h) ? `. 남긴 점수 ${pointsLeft(h)}` : ''}`,
      `병사 막타 ${h.cs}, 곁에서 놓친 막타 ${D.lost}, 받은 피해 ${num(h.taken)}`,
      `귀환 ${D.homes}번, 본진에 있던 시간 ${num(D.rest)}초, 쓰러져 있던 시간 ${num(D.down)}초`, '',
      `[준 피해] 합 ${num(damageOf(D))}`, '출처 | 씀 | 맞힘 | 영웅 맞힘 | 영웅 | 병사 | 건물 | 괴수',
      ...D.dmg.map((l, s) => `${s === 0 ? '평타' : s === REST ? '패시브, 아이템 등' : h.def.skills[s - 1].name} | ${s === REST ? '- | - | -' : s > 0 && !h.def.skills[s - 1].dmg && !D.hits[s] ? `${D.uses[s]} | - | -` : `${D.uses[s]} | ${Math.min(D.hits[s], D.uses[s])} | ${Math.min(D.onHero[s], D.uses[s])}`} | ${l.map(num).join(' | ')}`), '',
      `[골드] 번 골드 ${num(all)} (1분에 ${num((all - D.start) / min)})`,
      `처음 ${num(D.start)}, 시간 ${num(D.gold[0])}, 막타 ${num(D.gold[1])}, 곁의 병사 ${num(D.gold[2])}, 처치와 도움 ${num(D.gold[3])}, 포탑 ${num(D.gold[4])}, 괴수 ${num(D.gold[5])}`,
      `아이템에 씀 ${num(D.spent)}, 되팔아 받음 ${num(D.back)}, 남음 ${num(h.gold)}`, '',
      `[흐름] ${step}분마다. 뒤의 여섯 칸은 레벨/재산(백 골드)`, `때 | 레벨 | 번 골드 | 가진 골드 | 막타 | 처치-쓰러짐-도움 | ${names.join(' | ')}`,
      ...rows.filter((_, i) => (i + 1) % step === 0 || i === rows.length - 1).map((r) => `${clock(r[0])} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} | ${r.slice(5, 8).join('-')} | ${a.heroes.map((_, i) => `${r[8 + i * 2]}/${Math.round(r[9 + i * 2] / 100)}`).join(' | ')}`), '',
      `[아이템] ${D.bag.length ? '' : '사지 않음'}${D.bag.length > bag ? `앞의 ${D.bag.length - bag}번은 줄임. ` : ''}${D.bag.slice(-bag).map((x) => `${clock(x.t)} ${itemById.get(x.id)?.name ?? x.id}${x.sold ? ' 팖' : x.hone ? ' 벼림' : ''}`).join(', ')}`, '',
      `[쓰러짐] ${D.falls.length}번${D.falls.length ? '. 괄호는 마지막 10초에 받은 피해' : ''}${D.falls.length > falls ? `. 앞의 ${D.falls.length - falls}번은 줄임` : ''}`,
      ...D.falls.slice(-falls).map((f) => `${clock(f.t)} 레벨 ${f.lv}, ${f.by < 0 ? '영웅이 아닌 것' : names[f.by]}에게 (${f.hurt.slice(0, 4).map((x) => `${x.who < 0 ? '' : `${names[x.who]} `}${x.what} ${num(x.dmg)}`).join(', ')}${f.hurt.length > 4 ? `, 그 밖 ${num(f.hurt.slice(4).reduce((n, x) => n + x.dmg, 0))}` : ''})`),
    ];
    return lines.join('\n').trim();
  };
  // 긴 판은 흐름을 성기게 적고, 그래도 넘치면 앞의 쓰러짐과 아이템을 줄인다
  let text = '';
  for (const [falls, bag] of [[20, 40], [12, 24], [6, 14], [3, 8]]) for (const step of [1, 2, 3, 5]) if ((text = cut(step, falls, bag)).length <= DIARY_MAX) return text;
  return text.slice(0, DIARY_MAX);
}

/* ───────────── 마지막 판 ───────────── */

export interface LastDiary { head: string; text: string }
/** 이만큼(초)도 하지 않은 판은 앞의 기록을 지우지 않는다 */
const LEAST = 60;
export function keepDiary(a: ArenaState): void {
  if (!a.diary || (a.b.time < LEAST && !a.winner)) return;
  try { localStorage.setItem(KEY, JSON.stringify({ head: diaryHead(a), text: diaryText(a) } satisfies LastDiary)); } catch { /* 저장을 못 쓰는 기기 */ }
}
export function lastDiary(): LastDiary | null {
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<LastDiary> | null; return l && typeof l.head === 'string' && typeof l.text === 'string' && l.text ? { head: l.head, text: l.text } : null; } catch { return null; }
}

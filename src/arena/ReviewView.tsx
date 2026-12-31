/** 판 돌아보기 화면: 골드 차이의 흐름, 결정적 순간, 내 영웅에게 하는 한두 마디 */
import { glue } from './glue';
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ArenaLog } from '../engine/types';
import { DiaryCopy, diaryOfLog } from './DiaryCopy';
import { HEROES, type HeroKey } from './heroes';
import { Panel } from './Panel';
import { DEED, advise, gist, goldNote, spell, tell, unpackReview, type Review } from './review';
import { clock } from './words';
import './review.css';

/** 표시 그림 (가운데가 0,0) 과 이름 */
const SIGN: Record<number, { d: string; name: string }> = {
  [DEED.kill]: { name: '여럿이 쓰러진 싸움', d: 'M-7-7-5-7 3 1 5-1 6 0 4 3 7 6 6 7 3 4 0 6-1 5 1 3-7-5ZM7-7 5-7 1-3 2.6-1.4 7-5ZM-3 1-5-1-6 0-4 3-7 6-6 7-3 4 0 6 1 5-1 3-.2 2.2-1.8.6Z' },
  [DEED.tower]: { name: '포탑이 무너짐', d: 'M-6-7H-3V-5H-1.5V-7H1.5V-5H3V-7H6V-2H4L5 7H-5L-4-2H-6Z' },
  [DEED.giant]: { name: '대턱 거수를 잡음', d: 'M0 7C-6 7-7.5 2-6.5-2L-7.5-7-3.5-4Q0-5.5 3.5-4L7.5-7 6.5-2C7.5 2 6 7 0 7ZM-4-.5-1 1-3.5 2.2ZM4-.5 1 1 3.5 2.2Z' },
  [DEED.core]: { name: '본진이 무너짐', d: 'M0-8 2.2-2.6 8-2.4 3.5 1.2 5 7 0 3.8-5 7-3.5 1.2-8-2.4-2.2-2.6Z' },
  [DEED.goal]: { name: '처치를 먼저 채움', d: 'M-6-8H-4V-7H6L3.5-3 6 1H-4V8H-6Z' },
  [DEED.mirror]: { name: '거울탑을 켬', d: 'M-5-8H5V-1H1.2V4H4.5V7H-4.5V4H-1.2V-1H-5ZM-3-6V-3H3V-6Z' },
  [DEED.bridge]: { name: '별다리가 놓임', d: 'M-8 5C-6-4 6-4 8 5H5.2C3.6-.4-3.6-.4-5.2 5ZM0-8 1-5.6 3.4-5.4 1.6-3.8 2.2-1.4 0-2.7-2.2-1.4-1.6-3.8-3.4-5.4-1-5.6Z' },
};
/** 그림의 높이, 왼쪽 글 자리, 오른쪽 여백, 차례로 순간의 때·우리가 한 일·그래프의 위와 아래·적이 한 일 */
const H = 214, L = 86, R = 12, WHEN = 12, UP = 38, TOP = 58, LOW = 166, DOWN = 186;
/** 둥근 눈금 */
const round = (n: number): number => { const p = 10 ** Math.floor(Math.log10(Math.max(1, n))); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= n)!; };
/** 서로 겹치지 않게 옆으로 민다. 차례는 그대로 */
function spread(xs: number[], room: number, W: number): number[] {
  const gap = Math.min(room, (W - R - L) / Math.max(1, xs.length)), out: number[] = [];
  for (const x of xs) out.push(Math.max(x, (out[out.length - 1] ?? -1e9) + gap));
  for (let i = out.length - 1, end = W - R - 8; i >= 0; i--, end = out[i + 1] - gap) out[i] = Math.min(out[i], end);
  return out;
}

function Flow({ r }: { r: Review }) {
  const svg = useRef<SVGSVGElement>(null), [at, setAt] = useState<number | null>(null), [W, setW] = useState(640); // 그림의 한 칸은 화면의 1px 이다. 글자 크기가 창 너비를 따라 줄지 않는다
  useLayoutEffect(() => { const el = svg.current!.parentElement!, fit = () => { if (el.clientWidth > 0) setW(el.clientWidth); }, ro = new ResizeObserver(fit); fit(); ro.observe(el); return () => ro.disconnect(); }, []);
  // 눈금의 한 칸은 위아래가 같다. 한쪽만 앞선 판에서는 가운데 선을 옮겨 그 쪽을 넓게 쓴다
  const n = r.line.length - 1, most = Math.max(300, ...r.line.map(Math.abs)), tall = (s: number) => { const v = Math.max(0, ...r.line.map((g) => g * s)); return v < most * 0.12 ? 0 : round(v); };
  const high = tall(1), deep = tall(-1), room = LOW - TOP, thin = 30, unit = (room - (high ? 0 : thin) - (deep ? 0 : thin)) / Math.max(1, high + deep), least = (v: number) => Math.max(thin, v * unit);
  const MID = !high && !deep ? TOP + room / 2 : TOP + least(high) - Math.max(0, least(high) + least(deep) - room), K = Math.min(high ? (MID - TOP) / high : 1e9, deep ? (LOW - MID) / deep : 1e9, high || deep ? 1e9 : room / 2 / most);
  const X = (t: number) => L + (W - R - L) * Math.max(0, Math.min(1, t / r.t)), Y = (g: number) => MID - K * g, P = (i: number) => L + (W - R - L) * i / n;
  const value = (t: number) => { const k = Math.max(0, Math.min(n, t / r.t * n)), i = Math.min(n - 1, Math.floor(k)); return r.line[i] + (r.line[i + 1] - r.line[i]) * (k - i); };
  const path = r.line.map((g, i) => `${i ? 'L' : 'M'}${P(i).toFixed(1)} ${Y(g).toFixed(1)}`).join(''), area = `${path}L${P(n)} ${MID}L${L} ${MID}Z`;
  const step = [60, 120, 180, 300, 600].find((s) => r.t / s <= 9) ?? 600, ticks = Array.from({ length: Math.floor(r.t / step) + 1 }, (_, i) => i * step);
  const rows = ([0, 1] as const).map((s) => { const l = r.marks.filter((m) => m.s === s), x = spread(l.map((m) => X(m.t)), 18, W); return l.map((m, i) => ({ ...m, x: x[i], real: X(m.t) })); });
  const spots = spread(r.beats.map((b) => X(b.t)), 44, W);
  const move = (e: PointerEvent) => { const b = svg.current!.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W; setAt(x < L - 6 ? null : Math.max(0, Math.min(r.t, (x - L) / (W - R - L) * r.t))); };
  const g = at === null ? 0 : Math.round(value(at) / 10) * 10, kinds = [...new Set(r.marks.map((m) => m.k))].sort();
  return (
    <figure className="rv-flow">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`시간에 따른 골드 차이. ${gist(r)}`} onPointerDown={move} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) move(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAt(null); }}>
        <defs>
          <clipPath id="rv-up"><rect x={L} y={0} width={W - L} height={MID} /></clipPath><clipPath id="rv-down"><rect x={L} y={MID} width={W - L} height={H - MID} /></clipPath>
          <linearGradient id="rv-day" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={TOP} y2={MID}><stop className="rv-us" /><stop offset="1" className="rv-us low" /></linearGradient>
          <linearGradient id="rv-dusk" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={LOW} y2={MID}><stop className="rv-foe" /><stop offset="1" className="rv-foe low" /></linearGradient>
        </defs>
        <path d={area} fill="url(#rv-day)" clipPath="url(#rv-up)" /><path d={area} fill="url(#rv-dusk)" clipPath="url(#rv-down)" />
        {r.beats.map((b, i) => <path key={i} className="rv-beat" d={`M${spots[i]} ${WHEN + 6}L${X(b.t)} ${TOP - 8}V${Y(value(b.t))}`} />)}
        <line className="rv-zero" x1={L} x2={W - R} y1={MID} y2={MID} /><path d={path} className="rv-line" />
        {([[high, TOP, -1, '우리 편 앞섬'], [deep, LOW, 1, '적 앞섬']] as const).map(([v, edge, s, name]) => { const deepRoom = Math.abs(edge - MID); return <g key={name} textAnchor="end">{v > 0 && deepRoom >= 44 && <text x={L - 12} y={Y(-s * v) + 4}>{v.toLocaleString('en-US')}</text>}<text x={L - 12} y={MID + s * Math.max(18, deepRoom / 2) + 4} className="rv-side">{name}</text></g>; })}
        {rows.map((l, s) => l.map((m, i) => <path key={`${s}${i}`} className={s ? 'rv-mark foe' : 'rv-mark'} d={SIGN[m.k].d} transform={`translate(${m.x} ${s ? DOWN : UP})`} fillRule="evenodd" />))}
        {rows[0].length > 0 && <text x={L - 12} y={UP + 4} textAnchor="end">우리가 한 일</text>}{rows[1].length > 0 && <text x={L - 12} y={DOWN + 4} textAnchor="end">적이 한 일</text>}
        {ticks.map((t) => <text key={t} x={X(t)} y={H - 4} textAnchor={t ? 'middle' : 'start'}>{t ? `${t / 60}분` : '시작'}</text>)}
        {r.beats.map((b, i) => <text key={i} className="rv-when" x={spots[i]} y={WHEN} textAnchor="middle">{clock(b.t)}</text>)}
        {at !== null && <line className="rv-at" x1={X(at)} x2={X(at)} y1={TOP - 6} y2={LOW + 6} />}
      </svg>
      <figcaption>
        <span className="rv-keys">{kinds.map((k) => <span key={k}><svg viewBox="-9 -9 18 18" width="15" height="15" aria-hidden="true"><path d={SIGN[k].d} fillRule="evenodd" /></svg>{SIGN[k].name}</span>)}</span>
        <output>{at === null ? '누르면 그때의 골드 차이가 나옵니다' : `${spell(at)}, ${g ? `${g > 0 ? '우리 편이' : '적이'} 골드 ${Math.abs(g).toLocaleString('en-US')} 앞섬` : '골드가 같음'}`}</output>
      </figcaption>
    </figure>
  );
}

export function ReviewView({ r, map }: { r: Review; map: string }) {
  const tips = r.tips.map((t) => advise(t, r));
  return (
    <div className="rv">
      <p className="rv-gist">{gist(r)}</p>
      <Flow r={r} />
      <div className="rv-cols">
        <section><h3>결정적 순간</h3><ol>{r.beats.map((b, i) => { const note = goldNote(b); return <li key={i}><b>{clock(b.t)}</b><p>{tell(b, r, map)}{note && <small> {note}</small>}</p></li>; })}</ol></section>
        {tips.length > 0 && <section><h3>내 영웅</h3>{tips.map((t) => <p key={t.text} className="rv-tip"><b>{t.good ? '잘된 점' : '다음 판에는'}</b> {glue(t.text)}</p>)}</section>}
      </div>
    </div>
  );
}

/** 전적에서 다시 보는 지난 판. map 은 전장 이름, note 는 걸린 시간처럼 덧붙일 말 */
export function PastReview({ log, map, note, onClose }: { log: ArenaLog; map: string; note: string; onClose: () => void }) {
  const r = useMemo(() => unpackReview(log.v), [log]), name = HEROES[log.c as HeroKey]?.name ?? log.c, [diary] = useState(() => diaryOfLog(log, name, map)), [told, tell] = useState('');
  return (
    <Panel title={log.w ? '승리' : '패배'} note={`${name}, ${map}, ${note}`} width={860} className={`past ${log.w ? 'win' : 'lose'}`} onClose={onClose}
      side={diary && <><DiaryCopy text={() => diary} say={tell} className="ar-btn low" /><span className="ar-saved" role="status">{told}</span></>}>
      {r ? <ReviewView r={r} map={log.m} /> : <p>이 판의 돌아보기는 읽을 수 없습니다.</p>}
    </Panel>
  );
}

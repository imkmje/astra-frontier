/**
 * 5.148 승부 그래프: 결과 화면에서 겨루기 작전의 흐름을 보여 준다.
 * - 수레 밀기: 수레가 있던 자리 한 줄. 가운데 선 위는 우리가 밀던 때, 아래는 밀리던 때.
 * - 깃발 싸움: 양쪽 점수 두 줄. 같은 단위(점)라 축은 하나.
 * 색과 치수는 병력 그래프(BattleGraph)와 같다. 누르거나 끌면 그 시각의 값이 나온다.
 */
import { useState, type CSSProperties } from 'react';
import type { TimelineSample } from '../engine/types';
import { fmtTime } from './TopBar';
import { useWidth } from './useWidth';

const ALLY = '#3fa9e0';
const FOE = '#e8704a';
const H = 140;
const PAD = { l: 46, r: 64, t: 10, b: 22 };

export function ContestGraph({ data, goal }: { data: TimelineSample[]; goal?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth<SVGSVGElement>(500, 240);
  const tug = data.some((d) => d.tug !== undefined), race = data.some((d) => d.score);
  if (data.length < 2 || (!tug && !race)) return null;
  const tMax = data[data.length - 1].t || 1;
  const top = tug ? 1 : Math.max(10, goal ?? 0, ...data.map((d) => Math.max(d.score?.mine ?? 0, d.score?.theirs ?? 0)));
  const x = (t: number) => PAD.l + (t / tMax) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
  const val = (d: TimelineSample, k: 'tug' | 'mine' | 'theirs') => (k === 'tug' ? d.tug ?? 0.5 : d.score?.[k] ?? 0);
  const path = (k: 'tug' | 'mine' | 'theirs') => data.map((d, i) => `${i ? 'L' : 'M'}${x(d.t).toFixed(1)} ${y(val(d, k)).toFixed(1)}`).join('');
  const last = data[data.length - 1], h = hover !== null ? data[hover] : null;
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  let ya = y(val(last, 'mine')) + 4, yf = y(val(last, 'theirs')) + 4;
  if (Math.abs(ya - yf) < 14) { if (ya <= yf) yf = ya + 14; else ya = yf + 14; }

  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const t = ((clientX - r.left) / r.width * W - PAD.l) / (W - PAD.l - PAD.r) * tMax;
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(data[i].t - t) < Math.abs(data[best].t - t)) best = i;
    setHover(best);
  };
  // 수레: 가운데 선과 수레 자리 사이를 칠한다. 위쪽(우리가 밀던 때)만 우리 색, 아래쪽만 상대 색으로 잘라 낸다
  const area = tug ? `${path('tug')}L${x(last.t).toFixed(1)} ${y(0.5).toFixed(1)}L${x(0).toFixed(1)} ${y(0.5).toFixed(1)}Z` : '';
  const low = tug ? Math.min(...data.map((d) => d.tug ?? 0.5)) : 0;

  return (
    <figure style={S.fig}>
      <figcaption style={S.cap}>
        <span>{tug ? '수레가 있던 자리' : '시간에 따른 점수'}</span>
        {race && (
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
            <Key color={ALLY} label="우리" /><Key color={FOE} label="상대" />
          </span>
        )}
      </figcaption>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: H, touchAction: 'none', display: 'block' }}
        role="img" aria-label={tug ? `수레는 마지막에 ${pct(last.tug ?? 0.5)} 자리에 있었고, 가장 밀렸을 때는 ${pct(low)}였습니다` : `마지막 점수는 우리 ${val(last, 'mine')}점, 상대 ${val(last, 'theirs')}점입니다`}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)} onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHover(null)}>
        <defs>
          <clipPath id="cg-up"><rect x={0} y={0} width={W} height={y(0.5)} /></clipPath>
          <clipPath id="cg-down"><rect x={0} y={y(0.5)} width={W} height={H} /></clipPath>
        </defs>
        {(tug ? [0, 0.5, 1] : [0, top / 2, top]).map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke={tug && v === 0.5 ? 'var(--ink-dim)' : 'var(--line)'} strokeWidth={1} />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--ink-dim)">{tug ? (v === 0 ? '우리 문' : v === 1 ? '상대 문' : '가운데') : Math.round(v)}</text>
          </g>
        ))}
        <text x={PAD.l} y={H - 4} fontSize={12} fill="var(--ink-dim)">0:00</text>
        <text x={W - PAD.r} y={H - 4} fontSize={12} fill="var(--ink-dim)" textAnchor="end">{fmtTime(tMax)}</text>
        {tug ? (
          <>
            <path d={area} fill={ALLY} opacity={0.22} clipPath="url(#cg-up)" />
            <path d={area} fill={FOE} opacity={0.22} clipPath="url(#cg-down)" />
            <path d={path('tug')} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" />
            <text x={x(last.t) + 6} y={Math.max(PAD.t + 10, Math.min(H - PAD.b, y(last.tug ?? 0.5) + 4))} fontSize={13} fill="var(--ink)">수레 {pct(last.tug ?? 0.5)}</text>
          </>
        ) : (
          <>
            <path d={path('theirs')} fill="none" stroke={FOE} strokeWidth={2} strokeLinejoin="round" />
            <path d={path('mine')} fill="none" stroke={ALLY} strokeWidth={2} strokeLinejoin="round" />
            <text x={x(last.t) + 6} y={ya} fontSize={13} fill="var(--ink)">우리 {val(last, 'mine')}</text>
            <text x={x(last.t) + 6} y={yf} fontSize={13} fill="var(--ink)">상대 {val(last, 'theirs')}</text>
          </>
        )}
        {h && (
          <g>
            <line x1={x(h.t)} x2={x(h.t)} y1={PAD.t} y2={H - PAD.b} stroke="var(--ink-dim)" strokeWidth={1} />
            {tug ? <circle cx={x(h.t)} cy={y(h.tug ?? 0.5)} r={4} fill="var(--ink)" stroke="var(--bg)" strokeWidth={2} /> : (
              <>
                <circle cx={x(h.t)} cy={y(val(h, 'mine'))} r={4} fill={ALLY} stroke="var(--bg)" strokeWidth={2} />
                <circle cx={x(h.t)} cy={y(val(h, 'theirs'))} r={4} fill={FOE} stroke="var(--bg)" strokeWidth={2} />
              </>
            )}
          </g>
        )}
      </svg>
      <div className="tnum" style={S.readout} aria-live="polite">
        {h ? (tug ? `${fmtTime(h.t)} — 수레 ${pct(h.tug ?? 0.5)} 자리 · 아군 ${h.army}기 · 적 ${h.foes}기` : `${fmtTime(h.t)} — 우리 ${val(h, 'mine')}점 · 상대 ${val(h, 'theirs')}점`)
          : tug ? `가운데 선 위가 우리가 밀던 때입니다. 가장 밀렸을 때 ${pct(low)}` : `먼저 ${Math.round(top)}점에 닿는 쪽이 이깁니다`}
      </div>
    </figure>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 14, height: 2, background: color }} />{label}</span>;
}

const S = {
  fig: { margin: 0, padding: '10px 12px', background: 'var(--bg)', display: 'grid', gap: 4 },
  cap: { display: 'flex', fontSize: 14, color: 'var(--ink-dim)' },
  readout: { fontSize: 13, color: 'var(--ink-dim)', minHeight: 18 },
} satisfies Record<string, CSSProperties>;

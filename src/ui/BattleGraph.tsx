/**
 * 전투 통계 그래프 (0.12.0): 결과 화면에서 시간에 따른 아군·적 병력 수를 선 두 개로 보여 준다.
 * 같은 단위(기 수)라 축은 하나. 선 끝에 이름을 붙이고, 누르거나 끌면 그 시각의 값이 나온다.
 * 색은 검사 스크립트(밝기·색각 구분·대비)를 통과한 두 색.
 */
import { useState, type CSSProperties } from 'react';
import type { TimelineSample } from '../engine/types';
import { fmtTime } from './TopBar';
import { useWidth } from './useWidth';

const ALLY = '#3fa9e0';
const FOE = '#e8704a';
const H = 140;
const PAD = { l: 30, r: 56, t: 10, b: 22 };

export function BattleGraph({ data }: { data: TimelineSample[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [box, W] = useWidth<SVGSVGElement>(500, 240);
  if (data.length < 2) return null;
  const tMax = data[data.length - 1].t || 1;
  const yMax = Math.max(5, ...data.map((d) => Math.max(d.army, d.foes)));
  const nice = Math.ceil(yMax / 10) * 10; // 가운데 눈금도 정수가 되게
  const x = (t: number) => PAD.l + (t / tMax) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / nice) * (H - PAD.t - PAD.b);
  const path = (k: 'army' | 'foes') => data.map((d, i) => `${i ? 'L' : 'M'}${x(d.t).toFixed(1)} ${y(d[k]).toFixed(1)}`).join('');
  const last = data[data.length - 1];
  const h = hover !== null ? data[hover] : null;
  // 끝 이름표가 겹치지 않게
  let ya = y(last.army) + 4, yf = y(last.foes) + 4;
  if (Math.abs(ya - yf) < 14) { if (ya <= yf) yf = ya + 14; else ya = yf + 14; }

  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const t = ((clientX - r.left) / r.width * W - PAD.l) / (W - PAD.l - PAD.r) * tMax;
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(data[i].t - t) < Math.abs(data[best].t - t)) best = i;
    setHover(best);
  };

  return (
    <figure style={S.fig}>
      <figcaption style={S.cap}>
        <span>시간에 따른 병력 수</span>
        <span style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
          <Key color={ALLY} label="아군" /><Key color={FOE} label="적" />
        </span>
      </figcaption>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: H, touchAction: 'none', display: 'block' }}
        role="img" aria-label={`아군 병력 최대 ${Math.max(...data.map((d) => d.army))}기, 적 병력 최대 ${Math.max(...data.map((d) => d.foes))}기`}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)} onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setHover(null)}>
        {[0, nice / 2, nice].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--ink-dim)">{v}</text>
          </g>
        ))}
        <text x={PAD.l} y={H - 4} fontSize={12} fill="var(--ink-dim)">0:00</text>
        <text x={W - PAD.r} y={H - 4} fontSize={12} fill="var(--ink-dim)" textAnchor="end">{fmtTime(tMax)}</text>
        <path d={path('foes')} fill="none" stroke={FOE} strokeWidth={2} strokeLinejoin="round" />
        <path d={path('army')} fill="none" stroke={ALLY} strokeWidth={2} strokeLinejoin="round" />
        <text x={x(last.t) + 6} y={ya} fontSize={13} fill="var(--ink)">아군 {last.army}</text>
        <text x={x(last.t) + 6} y={yf} fontSize={13} fill="var(--ink)">적 {last.foes}</text>
        {h && (
          <g>
            <line x1={x(h.t)} x2={x(h.t)} y1={PAD.t} y2={H - PAD.b} stroke="var(--ink-dim)" strokeWidth={1} />
            <circle cx={x(h.t)} cy={y(h.army)} r={4} fill={ALLY} stroke="var(--bg)" strokeWidth={2} />
            <circle cx={x(h.t)} cy={y(h.foes)} r={4} fill={FOE} stroke="var(--bg)" strokeWidth={2} />
          </g>
        )}
      </svg>
      <div className="tnum" style={S.readout} aria-live="polite">
        {h ? `${fmtTime(h.t)} — 아군 ${h.army}기 · 적 ${h.foes}기 · 처치 ${h.kills} · 기지 ${Math.round(h.baseHp * 100)}%`
          : '그래프를 누르거나 끌면 그 시각의 수치가 나옵니다'}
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

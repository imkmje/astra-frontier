/**
 * 원정 지도 (4.1): 정비 화면의 중심. 1·2·3장 지역이 서쪽에서 동쪽으로 이어지고,
 * 이야기 작전이 한 줄기 진군로 위에 놓인다. 끝낸 구간은 실선, 남은 구간은 점선.
 * 지점을 누르면 그 작전을 고른다.
 */
import type { MissionDef } from '../engine/types';
import { CHAPTERS } from '../data/chapters';

const W = 1000, H = 560, BLEED = 300;
/** 장마다 땅빛 [밝은 면, 어두운 면] */
const LAND: Record<number, [string, string]> = {
  1: ['#6d5a43', '#2c241b'], // 잔해 지대: 녹슨 황토
  2: ['#4f5270', '#1f2030'], // 결정 황무지: 보랏빛 잿돌
  3: ['#5c5856', '#201e1e'], // 잿빛 고원: 화산재
};

export interface MapNode { mission: MissionDef; clears: number }

export function CampaignMap({ nodes, selectedId, nextId, onPick }: {
  nodes: MapNode[]; selectedId?: string; nextId?: string; onPick: (id: string) => void;
}) {
  const chapters = [...new Set(nodes.map((n) => n.mission.chapter ?? 1))].sort((a, b) => a - b);
  const span = W / Math.max(1, chapters.length);
  // 작전 위치: 장 안에서 고르게, 위아래로 엇갈리게
  const pos = new Map<string, { x: number; y: number }>();
  chapters.forEach((ch, ci) => {
    const list = nodes.filter((n) => (n.mission.chapter ?? 1) === ch);
    list.forEach((n, k) => {
      const x = ci * span + span * ((k + 0.5) / list.length) * 0.76 + span * 0.13;
      const lane = [0.36, 0.66, 0.44, 0.7][k % 4];
      const y = H * lane + ((n.mission.order * 37) % 23) - 11;
      pos.set(n.mission.id, { x, y });
    });
  });
  const pts = nodes.map((n) => pos.get(n.mission.id)!);
  // 진군로: 이어진 곡선. 구간마다 끝냈으면 실선
  const seg = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const mx = (a.x + b.x) / 2;
    return `M${a.x} ${a.y} C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  };
  return (
    <svg className="cmap" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="원정 지도">
      <defs>
        <filter id="cm-relief" filterUnits="userSpaceOnUse" x={-BLEED} y={-BLEED} width={W + BLEED * 2} height={H + BLEED * 2}>
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="11" result="n" />
          <feDiffuseLighting in="n" surfaceScale="5" lightingColor="#fff" result="l"><feDistantLight azimuth="225" elevation="38" /></feDiffuseLighting>
          <feComposite in="l" in2="SourceGraphic" operator="arithmetic" k1="1.05" k2="0" k3="0" k4="0" />
        </filter>
      </defs>
      {chapters.map((ch, ci) => {
        const [lit, dark] = LAND[ch] ?? LAND[1];
        const x0 = ci * span;
        // 화면 비율이 지도와 달라도 빈 띠가 없도록 땅을 바깥까지 넉넉히 깐다
        const rx = ci === 0 ? -BLEED : x0, rw = span + 1 + (ci === 0 ? BLEED : 0) + (ci === chapters.length - 1 ? BLEED : 0);
        return (
          <g key={ch}>
            <rect x={rx} y={-BLEED} width={rw} height={H + BLEED * 2} fill={lit} filter="url(#cm-relief)" />
            <rect x={rx} y={-BLEED} width={rw} height={H + BLEED * 2} fill={dark} opacity={0.45} />
            {ci > 0 && <path d={`M${x0} ${-BLEED} ${[...Array(14)].map((_, i) => `L${x0 + ((i * 53 + ch * 17) % 30) - 15} ${-BLEED + (i + 1) * ((H + BLEED * 2) / 14)}`).join(' ')}`} stroke="#0d0d0c" strokeWidth={3} fill="none" opacity={0.7} />}
            <text x={x0 + 22} y={46} className="cmap-ch">{CHAPTERS[ch]?.name.split(' · ')[0] ?? `${ch}장`}</text>
            <text x={x0 + 22} y={80} className="cmap-region">{CHAPTERS[ch]?.name.split(' · ')[1] ?? ''}</text>
          </g>
        );
      })}

      {pts.slice(1).map((b, i) => {
        const done = nodes[i].clears > 0;
        return <path key={i} d={seg(pts[i], b)} fill="none" stroke={done ? '#e8b33c' : '#d8d0bc'} strokeWidth={done ? 4 : 2.5} strokeDasharray={done ? undefined : '2 9'} strokeLinecap="round" opacity={done ? 0.95 : 0.7} className={done ? undefined : 'cmap-todo'} />;
      })}

      {nodes.map((n) => {
        const p = pos.get(n.mission.id)!;
        const sel = n.mission.id === selectedId, next = n.mission.id === nextId, done = n.clears > 0;
        return (
          <g key={n.mission.id} className={`cmap-node${sel ? ' sel' : ''}${next ? ' next' : ''}`} transform={`translate(${p.x} ${p.y})`}
            role="button" data-sfx="select" tabIndex={0} aria-pressed={sel}
            aria-label={`${n.mission.order}. ${n.mission.name}${done ? ', 완료' : next ? ', 다음 작전' : ''}, 권장 ${n.mission.recommendedLevel}레벨`}
            onClick={() => onPick(n.mission.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(n.mission.id); } }}>
            <circle r={44} fill="transparent" />
            {next && !sel && <circle className="cmap-pulse" r={26} fill="none" stroke="#e8b33c" strokeWidth={2} />}
            {sel && <circle r={33} fill="none" stroke="#f4efe2" strokeWidth={2.5} />}
            <circle r={22} fill={done ? '#e8b33c' : '#16150f'} stroke={done ? '#e8b33c' : next ? '#e8b33c' : '#bdb4a0'} strokeWidth={2.5} />
            {done
              ? <path d="M-8 0 L-2 6 L9 -6" fill="none" stroke="#16150f" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
              : <text y={6} textAnchor="middle" className="cmap-num">{n.mission.order}</text>}
            <text y={54} textAnchor="middle" className="cmap-name" paintOrder="stroke">{n.mission.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

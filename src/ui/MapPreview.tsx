/**
 * 브리핑 지도 미리보기 (0.14.0): 미션 지도를 작게 그려 기지·목표·적이 오는 곳을 한눈에.
 * 목표 지점에는 순서 번호를 붙인다.
 */
import type { MissionDef } from '../engine/types';

const KIND: Record<string, { color: string; label: string }> = {
  playerBase: { color: '#4fd1e8', label: '아군 기지' },
  spawn: { color: '#ff6a4d', label: '적 출현' },
  relay: { color: '#ffb35c', label: '중계탑' },
  etherNode: { color: '#b98aff', label: '에테르' },
  alloyNode: { color: '#c9d3dd', label: '합금' },
  core: { color: '#ff4a3a', label: '적 핵심' },
};

export function MapPreview({ mission: m, accent }: { mission: MissionDef; accent: string }) {
  const { width: W, height: H, points, terrain, paths } = m.map;
  const order = new Map<string, number>();
  m.objectives.forEach((o, i) => { if ('pointId' in o && !order.has(o.pointId)) order.set(o.pointId, i + 1); });
  const pt = new Map(points.map((p) => [p.id, p]));
  const s = W / 60; // 표시 크기 기준
  return (
    <figure style={{ margin: 0, display: 'grid', gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', background: '#0d151e', borderRadius: 6 }}
        role="img" aria-label={`${m.name} 지도: ${points.filter((p) => KIND[p.kind]).map((p) => p.label ?? KIND[p.kind].label).join(', ')}`}>
        {terrain.blockers.map((poly, i) => (
          <polygon key={i} points={poly.map((v) => `${v.x},${v.y}`).join(' ')} fill="#223142" stroke="#2f4257" strokeWidth={s * 0.15} />
        ))}
        {paths.map((p) => (
          <polyline key={p.id} points={p.points.map((id) => pt.get(id)).filter(Boolean).map((q) => `${q!.pos.x},${q!.pos.y}`).join(' ')}
            fill="none" stroke="#5a6b7d" strokeWidth={s * 0.25} strokeDasharray={`${s} ${s * 0.6}`} />
        ))}
        {points.map((p) => {
          const k = KIND[p.kind];
          if (!k) return null;
          const r = Math.max(p.radius, s * 1.2);
          const n = order.get(p.id);
          return (
            <g key={p.id}>
              {p.kind === 'spawn'
                ? <path d={`M${p.pos.x - r * 0.7} ${p.pos.y - r * 0.7} L${p.pos.x + r * 0.7} ${p.pos.y} L${p.pos.x - r * 0.7} ${p.pos.y + r * 0.7} Z`}
                    fill={k.color} opacity={0.85} transform={`rotate(${Math.atan2(H / 2 - p.pos.y, W / 2 - p.pos.x) * 180 / Math.PI} ${p.pos.x} ${p.pos.y})`} />
                : <circle cx={p.pos.x} cy={p.pos.y} r={r} fill={k.color} fillOpacity={0.18} stroke={k.color} strokeWidth={s * 0.3} />}
              {n !== undefined && (
                <g>
                  <circle cx={p.pos.x} cy={p.pos.y - r - s * 1.2} r={s * 1.3} fill={accent} />
                  <text x={p.pos.x} y={p.pos.y - r - s * 1.2} dy={s * 0.55} textAnchor="middle" fontSize={s * 1.6} fontWeight={700} fill="#0b1118">{n}</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 13, color: 'var(--ink-dim)' }}>
        {Object.entries(KIND).filter(([kind]) => points.some((p) => p.kind === kind)).map(([kind, k]) => (
          <span key={kind} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: 5, background: k.color }} />{k.label}
          </span>
        ))}
        {order.size > 0 && <span>숫자 = 목표 순서</span>}
      </figcaption>
    </figure>
  );
}

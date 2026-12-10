/**
 * 브리핑 지도 미리보기 (0.14.0, 3.45 개편): 작전 지도를 전술판처럼.
 * - 지형마다 땅빛을 다르게 칠하고 옅은 격자를 깐다.
 * - 아군 기지에서 목표 순서대로 진격로(점선 화살)를 잇고, 목표에 순서 번호를 붙인다.
 * - 적이 오는 곳은 지도 가운데를 향한 붉은 화살.
 */
import type { Biome, MissionDef } from '../engine/types';

const KIND: Record<string, { color: string; label: string }> = {
  playerBase: { color: '#8fc3e0', label: '아군 기지' },
  spawn: { color: '#ff6a4d', label: '적 출현' },
  relay: { color: '#ffb35c', label: '중계탑' },
  etherNode: { color: '#b98aff', label: '에테르' },
  alloyNode: { color: '#d3d2cd', label: '자재' },
  core: { color: '#ff4a3a', label: '적 핵심' },
};

/** 지형별 지도 빛깔: [밝은 땅, 어두운 땅, 바위] */
const GROUND: Record<Biome, [string, string, string]> = {
  dust: ['#3a342a', '#221f19', '#4d463a'], steppe: ['#333a28', '#1d2117', '#4a4f3c'], canyon: ['#46302a', '#251915', '#5c3a2c'],
  crystal: ['#2c3044', '#181a26', '#454a66'], hive: ['#3a2834', '#1f161d', '#4e3646'], shadow: ['#262833', '#15161c', '#3a3c4a'],
  ash: ['#303030', '#1a1a1a', '#474747'], ice: ['#3a4656', '#1f2630', '#5a6878'], jungle: ['#263a2c', '#141f18', '#3a5040'],
  volcano: ['#3e2520', '#1f1210', '#5a2c22'],
};
export const BIOME_NAME: Record<Biome, string> = {
  dust: '마른 황무지', steppe: '초원', canyon: '붉은 협곡', crystal: '결정 평원', hive: '군체 둥지', shadow: '그림자 협곡',
  ash: '잿빛 폐허', ice: '얼음 행성', jungle: '외계 밀림', volcano: '화산 지대',
};

export function MapPreview({ mission: m, accent }: { mission: MissionDef; accent: string }) {
  const { width: W, height: H, points, terrain, paths } = m.map;
  const order = new Map<string, number>();
  m.objectives.forEach((o, i) => { if ('pointId' in o && !order.has(o.pointId)) order.set(o.pointId, i + 1); });
  const pt = new Map(points.map((p) => [p.id, p]));
  const s = W / 60; // 표시 크기 기준
  const [g0, g1, rock] = GROUND[terrain.biome ?? 'dust'] ?? GROUND.dust;
  const base = points.find((p) => p.kind === 'playerBase');
  // 진격로: 기지 → 목표 지점들 (순서대로)
  const route = [base, ...[...order.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => pt.get(id))].filter(Boolean).map((p) => p!.pos);
  const id = `mp-${m.id}`;
  const step = W / 12;
  return (
    <figure style={{ margin: 0, display: 'grid', gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 4, boxShadow: 'inset 0 0 0 1px var(--line)' }}
        role="img" aria-label={`${m.name} 지도: ${points.filter((p) => KIND[p.kind]).map((p) => p.label ?? KIND[p.kind].label).join(', ')}`}>
        <defs>
          <radialGradient id={`${id}-g`} cx="45%" cy="45%" r="75%">
            <stop offset="0" stopColor={g0} /><stop offset="1" stopColor={g1} />
          </radialGradient>
          <marker id={`${id}-a`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 Z" fill={accent} />
          </marker>
        </defs>
        <rect width={W} height={H} fill={`url(#${id}-g)`} />
        {Array.from({ length: Math.floor(W / step) }, (_, i) => (
          <line key={`x${i}`} x1={(i + 1) * step} y1={0} x2={(i + 1) * step} y2={H} stroke="#fff" strokeOpacity={0.05} strokeWidth={s * 0.08} />
        ))}
        {Array.from({ length: Math.floor(H / step) }, (_, i) => (
          <line key={`y${i}`} x1={0} y1={(i + 1) * step} x2={W} y2={(i + 1) * step} stroke="#fff" strokeOpacity={0.05} strokeWidth={s * 0.08} />
        ))}
        {terrain.blockers.map((poly, i) => (
          <polygon key={i} points={poly.map((v) => `${v.x},${v.y}`).join(' ')} fill={rock} fillOpacity={0.9} stroke="#000" strokeOpacity={0.35} strokeWidth={s * 0.2} />
        ))}
        {paths.map((p) => (
          <polyline key={p.id} points={p.points.map((q) => pt.get(q)).filter(Boolean).map((q) => `${q!.pos.x},${q!.pos.y}`).join(' ')}
            fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={s * 0.25} strokeDasharray={`${s} ${s * 0.6}`} />
        ))}
        {route.length > 1 && route.slice(1).map((q, i) => {
          const a = route[i];
          const d = Math.hypot(q.x - a.x, q.y - a.y) || 1;
          const cut = s * 3.2; // 원 테두리 앞에서 멈춘다
          const k0 = Math.min(0.45, cut / d), k1 = Math.max(0.55, 1 - cut / d);
          return (
            <line key={`r${i}`} x1={a.x + (q.x - a.x) * k0} y1={a.y + (q.y - a.y) * k0} x2={a.x + (q.x - a.x) * k1} y2={a.y + (q.y - a.y) * k1}
              stroke={accent} strokeOpacity={0.85} strokeWidth={s * 0.4} strokeDasharray={`${s * 1.2} ${s * 0.7}`} strokeLinecap="round" markerEnd={`url(#${id}-a)`} />
          );
        })}
        {points.map((p) => {
          const k = KIND[p.kind];
          if (!k) return null;
          const r = Math.max(p.radius, s * 1.2);
          const n = order.get(p.id);
          return (
            <g key={p.id}>
              {p.kind === 'spawn'
                ? <path d={`M${p.pos.x - r * 0.7} ${p.pos.y - r * 0.7} L${p.pos.x + r * 0.7} ${p.pos.y} L${p.pos.x - r * 0.7} ${p.pos.y + r * 0.7} Z`}
                    fill={k.color} opacity={0.9} transform={`rotate(${Math.atan2(H / 2 - p.pos.y, W / 2 - p.pos.x) * 180 / Math.PI} ${p.pos.x} ${p.pos.y})`} />
                : <>
                    <circle cx={p.pos.x} cy={p.pos.y} r={r} fill={k.color} fillOpacity={p.kind === 'playerBase' || p.kind === 'core' ? 0.3 : 0.16} stroke={k.color} strokeWidth={s * 0.3} />
                    {(p.kind === 'playerBase' || p.kind === 'core') && <circle cx={p.pos.x} cy={p.pos.y} r={r * 0.4} fill={k.color} />}
                  </>}
              {p.label && p.kind !== 'spawn' && (
                <text x={p.pos.x} y={p.pos.y + r + s * 1.7} textAnchor="middle" fontSize={s * 1.35} fontWeight={600} fill="#e8e2d2"
                  stroke="#0e1013" strokeWidth={s * 0.35} paintOrder="stroke">{p.label}</text>
              )}
              {n !== undefined && (
                <g>
                  <circle cx={p.pos.x} cy={p.pos.y - r - s * 1.3} r={s * 1.4} fill={accent} stroke="#0e1013" strokeWidth={s * 0.25} />
                  <text x={p.pos.x} y={p.pos.y - r - s * 1.3} dy={s * 0.55} textAnchor="middle" fontSize={s * 1.6} fontWeight={800} fill="#111210">{n}</text>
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
        {order.size > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 16, borderTop: `2px dashed ${accent}` }} />진격 순서</span>}
      </figcaption>
    </figure>
  );
}

/**
 * 브리핑 지도 미리보기 (0.14.0, 3.45 진격로, 3.45.1 전술판 개편).
 * - 땅: 잡음 무늬에 비스듬한 빛을 비춰 굴곡(높낮이)이 보이게. 지형마다 땅빛이 다르다.
 * - 바위: 그림자 + 윗면 밝기로 솟아 보이게.
 * - 지점: 종류별 그림 기호 (기지 = 육각 요새, 중계탑 = 송신탑, 에테르 = 결정, 자재 = 광석, 적 핵심 = 가시 둥지).
 * - 적이 오는 곳: 붉은 부채꼴(위협 방향) + 겹화살.
 * - 아군 기지에서 목표 순서대로 진격로를 잇고 순서 번호를 붙인다.
 * 그림 파일 없이 SVG 필터로만 그린다 (한 번 그리고 끝나는 정지 화면이라 가볍다).
 */
import { fieldNotes, gatePoly } from '../engine/fieldWorks';
import type { Biome, MapPointDef, MissionDef } from '../engine/types';
import { placeTags, pointR, type PlacedTag } from './mapTags';

const KIND: Record<string, { color: string; label: string }> = {
  playerBase: { color: '#8fd0f0', label: '아군 기지' },
  spawn: { color: '#ff6a4d', label: '적 출현' },
  relay: { color: '#ffb35c', label: '중계탑' },
  etherNode: { color: '#c09aff', label: '에테르' },
  alloyNode: { color: '#dcd6c6', label: '자재' },
  core: { color: '#ff4a3a', label: '적 핵심' },
  relic: { color: '#ffd36b', label: '중립 시설' },
};

/** 지형별 [땅 밝은 빛, 땅 어두운 빛, 바위, 빛 색] */
const GROUND: Record<Biome, [string, string, string, string]> = {
  dust: ['#8a7a62', '#3a3227', '#6e6252', '#fff1dc'], steppe: ['#7a8458', '#2e3522', '#6a6e58', '#fff4d8'],
  canyon: ['#9a5e42', '#3c2219', '#7e4a36', '#ffe0c4'], crystal: ['#6a7094', '#24273a', '#5a6082', '#e8eeff'],
  hive: ['#7a5268', '#2e1d27', '#5e4050', '#ffe6f0'], shadow: ['#585c70', '#1c1d25', '#4a4d5e', '#dde2f4'],
  ash: ['#6c6c6c', '#262626', '#585858', '#f0f0f0'], ice: ['#a9bccd', '#4a5a6c', '#8090a2', '#ffffff'],
  jungle: ['#4e7458', '#1a2a1f', '#4a6650', '#f0ffe8'], grove: ['#4e7458', '#1a2a1f', '#4a6650', '#f0ffe8'], dusk: ['#a06a48', '#3a1c12', '#8a5a3c', '#ffe0c0'], floe: ['#8ea6c0', '#24364c', '#7c96b4', '#f0f8ff'], skyway: ['#5a6690', '#10142a', '#4a547a', '#dfe6ff'], volcano: ['#7a4436', '#2a1410', '#5c3026', '#ffd6b8'],
  corridor: ['#5a6690', '#10142a', '#4a547a', '#dfe6ff'], suncity: ['#9c8452', '#2a2418', '#7c6840', '#ffe6b0'], plaza: ['#9c8452', '#2a2418', '#7c6840', '#ffe6b0'],
  deepgate: ['#56648c', '#0e1226', '#48547a', '#ffe2b0'], glassplain: ['#4c4a58', '#0c0b12', '#383644', '#ffc890'],
};
export const BIOME_NAME: Record<Biome, string> = {
  dust: '마른 황무지', steppe: '초원', canyon: '붉은 협곡', crystal: '결정 평원', hive: '군체 둥지', shadow: '그림자 협곡',
  ash: '잿빛 고원', ice: '얼음 행성', jungle: '외계 밀림', grove: '외계 밀림', dusk: '붉은 협곡', floe: '얼음 행성', skyway: '하늘문 회랑', volcano: '화산 지대', corridor: '하늘문 회랑', suncity: '거울 도시 폐허', plaza: '거울 도시 폐허', deepgate: '회랑 깊은 곳', glassplain: '검은 유리 벌판',
};

/** 정해진 씨앗으로 같은 지도는 늘 같은 무늬 */
const seedOf = (id: string) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);

/** titled: 왼쪽 위에 작전 이름을 얹는 화면. 이름표가 그 자리를 피한다 */
export function MapPreview({ mission: m, accent, titled }: { mission: MissionDef; accent: string; titled?: boolean }) {
  const { width: W, height: H, points, terrain, paths } = m.map;
  const order = new Map<string, number>();
  m.objectives.forEach((o, i) => { if ('pointId' in o && o.pointId && !order.has(o.pointId)) order.set(o.pointId, i + 1); });
  const pt = new Map(points.map((p) => [p.id, p]));
  const s = W / 60; // 표시 크기 기준
  const [hi, lo, rock, light] = GROUND[terrain.biome ?? 'dust'] ?? GROUND.dust;
  const base = points.find((p) => p.kind === 'playerBase');
  const route = [base, ...[...order.entries()].sort((a, b) => a[1] - b[1]).map(([id]) => pt.get(id))].filter(Boolean).map((p) => p!.pos);
  const id = `mp-${m.id}`;
  const seed = seedOf(m.id);
  const step = W / 16;
  const cx = W / 2, cy = H / 2;
  const tags = placeTags(points, new Set(order.keys()), W, H, titled ? [{ x: 0, y: 0, w: Math.min(W * 0.7, s * (5 + m.name.length * 2.6)), h: s * 6.4 }] : []);

  return (
    <figure style={{ margin: 0, display: 'grid', gap: 6 }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 3, background: lo }}
        role="img" aria-label={`${m.name} 지도: ${points.filter((p) => KIND[p.kind]).map((p) => p.label ?? KIND[p.kind].label).join(', ')}`}>
        <defs>
          {/* 땅 굴곡: 잡음을 높이로 삼아 왼쪽 위에서 빛을 비춘다 */}
          <filter id={`${id}-relief`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency={`${3.2 / W} ${3.2 / W}`} numOctaves={5} seed={seed} result="n" />
            <feDiffuseLighting in="n" surfaceScale={W / 170} diffuseConstant={1.1} lightingColor={light} result="lit">
              <feDistantLight azimuth={225} elevation={38} />
            </feDiffuseLighting>
            <feFlood floodColor={hi} result="tint" />
            <feBlend in="lit" in2="tint" mode="multiply" result="ground" />
            <feTurbulence type="fractalNoise" baseFrequency={`${40 / W}`} numOctaves={2} seed={seed + 3} result="grain" />
            <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.35 -0.1" result="grainA" />
            <feComposite in="grainA" in2="ground" operator="over" />
          </filter>
          {/* 바위: 같은 방식이지만 더 거칠고 높게 */}
          <filter id={`${id}-rock`} colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency={`${14 / W}`} numOctaves={3} seed={seed + 9} result="n" />
            <feDiffuseLighting in="n" surfaceScale={W / 120} diffuseConstant={1.1} lightingColor={light} result="lit">
              <feDistantLight azimuth={225} elevation={45} />
            </feDiffuseLighting>
            <feComposite in="lit" in2="SourceGraphic" operator="in" result="litIn" />
            <feBlend in="litIn" in2="SourceGraphic" mode="multiply" />
          </filter>
          <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={s * 0.6} />
          </filter>
          <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={s * 0.5} result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id={`${id}-vig`} cx="50%" cy="50%" r="72%">
            <stop offset="0.55" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={0.6} />
          </radialGradient>
          <radialGradient id={`${id}-threat`}>
            <stop offset="0" stopColor="#ff4a3a" stopOpacity={0.45} /><stop offset="1" stopColor="#ff4a3a" stopOpacity={0} />
          </radialGradient>
          <marker id={`${id}-a`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 Z" fill={accent} />
          </marker>
        </defs>

        {/* 땅 */}
        <rect width={W} height={H} filter={`url(#${id}-relief)`} />
        {/* 좌표 격자 */}
        <g stroke="#fff" strokeOpacity={0.07} strokeWidth={s * 0.06}>
          {Array.from({ length: Math.floor(W / step) }, (_, i) => <line key={`x${i}`} x1={(i + 1) * step} y1={0} x2={(i + 1) * step} y2={H} />)}
          {Array.from({ length: Math.floor(H / step) }, (_, i) => <line key={`y${i}`} x1={0} y1={(i + 1) * step} x2={W} y2={(i + 1) * step} />)}
        </g>

        {/* 적 위협 방향: 출현 지점에서 지도 안쪽으로 번지는 붉은 빛 */}
        {points.filter((p) => p.kind === 'spawn').map((p) => (
          <circle key={`t${p.id}`} cx={p.pos.x} cy={p.pos.y} r={s * 9} fill={`url(#${id}-threat)`} />
        ))}

        {/* 바위: 그림자 → 몸통(빛 받은 무늬) → 윗가장자리 밝은 선 */}
        {terrain.blockers.map((poly, i) => {
          const d = poly.map((v) => `${v.x},${v.y}`).join(' ');
          // 윗면: 무게중심 쪽으로 줄이고 왼쪽 위로 살짝 → 비스듬한 빛을 받은 바위 덩어리
          const c = poly.reduce((a, v) => ({ x: a.x + v.x / poly.length, y: a.y + v.y / poly.length }), { x: 0, y: 0 });
          const top = poly.map((v) => `${c.x + (v.x - c.x) * 0.72 - s * 0.35},${c.y + (v.y - c.y) * 0.72 - s * 0.45}`).join(' ');
          return (
            <g key={i} strokeLinejoin="round">
              <polygon points={d} fill="#000" opacity={0.55} transform={`translate(${s * 0.8} ${s * 1})`} filter={`url(#${id}-shadow)`} />
              <polygon points={d} fill={rock} stroke={rock} strokeWidth={s * 0.9} filter={`url(#${id}-rock)`} />
              <polygon points={d} fill="#000" fillOpacity={0.28} stroke="none" />
              <polygon points={top} fill={rock} stroke={rock} strokeWidth={s * 0.6} filter={`url(#${id}-rock)`} />
              <polygon points={top} fill="#fff" fillOpacity={0.12} stroke="#fff" strokeOpacity={0.28} strokeWidth={s * 0.14} />
            </g>
          );
        })}

        {/* 5.44 골짜기 · 끊긴 다리 · 부술 수 있는 벽 · 거울탑 사이 빛길 */}
        {terrain.chasms?.map((poly, i) => <polygon key={`c${i}`} points={poly.map((v) => `${v.x},${v.y}`).join(' ')} fill="#0b1220" stroke="#5f7da6" strokeOpacity={0.6} strokeWidth={s * 0.25} strokeLinejoin="round" />)}
        {terrain.gates?.map((g) => <polygon key={g.id} points={gatePoly(g).map((v) => `${v.x},${v.y}`).join(' ')} fill={g.kind === 'bridge' ? '#0b1220' : '#a07a3c'} fillOpacity={0.85} stroke={g.kind === 'bridge' ? '#8fe0c8' : '#ffd58a'} strokeWidth={s * 0.28} strokeDasharray={`${s * 0.8} ${s * 0.5}`} />)}
        {points.flatMap((p) => (p.links ?? []).map((to) => { const q = pt.get(to); return q && <line key={`${p.id}-${to}`} x1={p.pos.x} y1={p.pos.y} x2={q.pos.x} y2={q.pos.y} stroke="#ffe6a0" strokeOpacity={0.55} strokeWidth={s * 0.5} strokeDasharray={`${s * 0.3} ${s * 0.6}`} />; }))}

        {/* 길: 어두운 바탕 위 밝은 점선 */}
        {paths.map((p) => {
          const d = p.points.map((q) => pt.get(q)).filter(Boolean).map((q) => `${q!.pos.x},${q!.pos.y}`).join(' ');
          return (
            <g key={p.id} fill="none" strokeLinejoin="round" strokeLinecap="round">
              <polyline points={d} stroke="#000" strokeOpacity={0.35} strokeWidth={s * 0.9} />
              <polyline points={d} stroke="#fff" strokeOpacity={0.3} strokeWidth={s * 0.22} strokeDasharray={`${s * 0.8} ${s * 0.6}`} />
            </g>
          );
        })}

        {/* 진격로 */}
        <g filter={`url(#${id}-glow)`}>
          {route.length > 1 && route.slice(1).map((q, i) => {
            const a = route[i];
            const d = Math.hypot(q.x - a.x, q.y - a.y) || 1;
            const cut = s * 3.4;
            const k0 = Math.min(0.45, cut / d), k1 = Math.max(0.55, 1 - cut / d);
            return (
              <line key={`r${i}`} x1={a.x + (q.x - a.x) * k0} y1={a.y + (q.y - a.y) * k0} x2={a.x + (q.x - a.x) * k1} y2={a.y + (q.y - a.y) * k1}
                stroke={accent} strokeWidth={s * 0.42} strokeDasharray={`${s * 1.3} ${s * 0.7}`} strokeLinecap="round" markerEnd={`url(#${id}-a)`} />
            );
          })}
        </g>

        {/* 지점 */}
        {points.map((p) => {
          const k = KIND[p.kind];
          if (!k) return null;
          const r = pointR(p, s);
          const n = order.get(p.id);
          const ang = Math.atan2(cy - p.pos.y, cx - p.pos.x) * 180 / Math.PI;
          return (
            <g key={p.id}>
              {p.kind === 'spawn'
                ? <g transform={`translate(${p.pos.x} ${p.pos.y}) rotate(${ang})`} fill={k.color} filter={`url(#${id}-glow)`}>
                    <path d={`M${-s * 1.6} ${-s * 1.5} L${-s * 0.2} 0 L${-s * 1.6} ${s * 1.5} L${-s * 1.1} 0 Z`} />
                    <path d={`M${s * 0.2} ${-s * 1.5} L${s * 1.6} 0 L${s * 0.2} ${s * 1.5} L${s * 0.7} 0 Z`} />
                  </g>
                : <PointIcon p={p} r={r} s={s} color={k.color} glow={`url(#${id}-glow)`} />}
              {n !== undefined && (
                <g>
                  <circle cx={p.pos.x} cy={p.pos.y - r - s * 1.5} r={s * 1.45} fill={accent} stroke="#0e1013" strokeWidth={s * 0.3} />
                  <text x={p.pos.x} y={p.pos.y - r - s * 1.5} dy={s * 0.55} textAnchor="middle" fontSize={s * 1.6} fontWeight={800} fill="#0a0e15">{n}</text>
                </g>
              )}
            </g>
          );
        })}

        {/* 테두리 어둡게 + 모서리 꺾쇠. 이름표는 그 위에 그려 가장자리에서도 또렷하게 */}
        <rect width={W} height={H} fill={`url(#${id}-vig)`} pointerEvents="none" />
        {tags.map((g) => <Tag key={g.id} tag={g} s={s} />)}
        <g stroke="#fff" strokeOpacity={0.5} strokeWidth={s * 0.22} fill="none">
          {[[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].map(([x, y, dx, dy], i) => (
            <path key={i} d={`M${x + dx * s * 0.8} ${y + dy * s * 3.5} L${x + dx * s * 0.8} ${y + dy * s * 0.8} L${x + dx * s * 3.5} ${y + dy * s * 0.8}`} />
          ))}
        </g>
      </svg>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: 13, color: 'var(--ink-dim)' }}>
        {Object.entries(KIND).filter(([kind]) => points.some((p) => p.kind === kind)).map(([kind, k]) => (
          <span key={kind} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: 6, background: k.color }} />{k.label}
          </span>
        ))}
        {order.size > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span style={{ width: 16, borderTop: `2px dashed ${accent}` }} />진격 순서</span>}
      </figcaption>
      {fieldNotes(m).length > 0 && (
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '6px 12px', fontSize: 14, lineHeight: 1.5 }}>
          {fieldNotes(m).map((n) => <div key={n.name} style={{ display: 'contents' }}><dt style={{ fontWeight: 700, color: 'var(--ink)' }}>{n.name}</dt><dd style={{ margin: 0, color: 'var(--ink-dim)' }}>{n.desc}</dd></div>)}
        </dl>
      )}
    </figure>
  );
}

/** 지점 이름표: 어두운 띠 위 글자 */
function Tag({ tag: g, s }: { tag: PlacedTag; s: number }) {
  return (
    <g>
      <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={s * 0.35} fill="#0e1013" fillOpacity={0.78} />
      <text x={g.x + g.w / 2} y={g.y + g.h / 2} dy={s * 0.47} textAnchor="middle" fontSize={s * 1.3} fontWeight={600} fill="#ece6d6">{g.text}</text>
    </g>
  );
}

/** 종류별 기호. r = 지점 반경(점령 범위), 기호는 그 안에 */
function PointIcon({ p, r, s, color, glow }: { p: MapPointDef; r: number; s: number; color: string; glow: string }) {
  const { x, y } = p.pos;
  const ring = (
    <>
      <circle cx={x} cy={y} r={r} fill={color} fillOpacity={0.1} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeOpacity={0.75} strokeWidth={s * 0.22} strokeDasharray={p.kind === 'playerBase' || p.kind === 'core' ? undefined : `${s * 0.9} ${s * 0.5}`} />
    </>
  );
  const k = Math.min(r * 0.55, s * 2.4); // 기호 크기
  const hex = (R: number) => Array.from({ length: 6 }, (_, i) => `${x + R * Math.cos(Math.PI / 6 + i * Math.PI / 3)},${y + R * Math.sin(Math.PI / 6 + i * Math.PI / 3)}`).join(' ');
  let icon: JSX.Element;
  switch (p.kind) {
    case 'playerBase':
      icon = (
        <g filter={glow}>
          <polygon points={hex(k * 1.25)} fill="#0e1013" fillOpacity={0.75} stroke={color} strokeWidth={s * 0.3} />
          <polygon points={hex(k * 0.6)} fill={color} />
        </g>
      );
      break;
    case 'relay':
      icon = (
        <g stroke={color} strokeWidth={s * 0.28} strokeLinecap="round" fill="none" filter={glow}>
          <path d={`M${x - k * 0.7} ${y + k} L${x} ${y - k * 0.9} L${x + k * 0.7} ${y + k} M${x - k * 0.4} ${y + k * 0.2} L${x + k * 0.4} ${y + k * 0.2}`} />
          <circle cx={x} cy={y - k * 0.9} r={s * 0.35} fill={color} />
          <path d={`M${x - k * 0.55} ${y - k * 1.35} A${k * 0.7} ${k * 0.7} 0 0 1 ${x + k * 0.55} ${y - k * 1.35}`} strokeOpacity={0.7} />
        </g>
      );
      break;
    case 'etherNode':
      icon = (
        <g filter={glow}>
          <path d={`M${x} ${y - k * 1.2} L${x + k * 0.6} ${y} L${x} ${y + k} L${x - k * 0.6} ${y} Z`} fill={color} />
          <path d={`M${x} ${y - k * 1.2} L${x + k * 0.6} ${y} L${x} ${y + k} Z`} fill="#fff" fillOpacity={0.25} />
          <path d={`M${x - k * 0.9} ${y - k * 0.3} L${x - k * 0.55} ${y + k * 0.3} L${x - k * 0.9} ${y + k * 0.7} L${x - k * 1.2} ${y + k * 0.3} Z`} fill={color} fillOpacity={0.7} />
        </g>
      );
      break;
    case 'relic': {
      const star = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2, R = i % 2 ? k * 0.45 : k * 1.1;
        return `${x + R * Math.cos(a)},${y + R * Math.sin(a)}`;
      }).join(' ');
      icon = (
        <g filter={glow}>
          <circle cx={x} cy={y} r={k * 1.35} fill="#0e1013" fillOpacity={0.75} stroke={color} strokeWidth={s * 0.25} />
          <polygon points={star} fill={color} />
        </g>
      );
      break;
    }
    case 'alloyNode':
      icon = (
        <g stroke="#0e1013" strokeWidth={s * 0.15}>
          <polygon points={`${x - k},${y + k * 0.6} ${x - k * 0.5},${y - k * 0.2} ${x + k * 0.1},${y + k * 0.1} ${x - k * 0.2},${y + k * 0.7}`} fill={color} />
          <polygon points={`${x - k * 0.1},${y + k * 0.1} ${x + k * 0.4},${y - k * 0.7} ${x + k},${y - k * 0.1} ${x + k * 0.6},${y + k * 0.6}`} fill={color} fillOpacity={0.8} />
          <polygon points={`${x - k * 0.4},${y - k * 0.3} ${x},${y - k * 0.9} ${x + k * 0.3},${y - k * 0.5}`} fill="#fff" fillOpacity={0.6} />
        </g>
      );
      break;
    default: { // core
      const spikes = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2, R = i % 2 ? k * 0.7 : k * 1.3;
        return `${x + R * Math.cos(a)},${y + R * Math.sin(a)}`;
      }).join(' ');
      icon = (
        <g filter={glow}>
          <polygon points={spikes} fill={color} fillOpacity={0.85} />
          <circle cx={x} cy={y} r={k * 0.45} fill="#2a0806" />
          <circle cx={x} cy={y} r={k * 0.22} fill="#ffb09a" />
        </g>
      );
    }
  }
  return <g>{ring}{icon}</g>;
}

import { MAP_W, type ArenaMap } from './map';

/** 길 모양만 보여 주는 작은 그림 */
export function Roads({ m }: { m: ArenaMap }) {
  const x0 = 250, x1 = MAP_W - 250, w = 120, k = w / MAP_W, y = (off: number) => 30 + off * k * 0.8;
  return (
    <svg viewBox="0 0 120 60" aria-hidden style={{ background: m.hues[0] }}>
      {m.roads.map((off) => <path key={off} d={`M${x0 * k} 30 L${640 * k} 30 C${900 * k} 30 ${900 * k} ${y(off)} ${1180 * k} ${y(off)} L${(MAP_W - 1180) * k} ${y(off)} C${(MAP_W - 900) * k} ${y(off)} ${(MAP_W - 900) * k} 30 ${(MAP_W - 640) * k} 30 L${x1 * k} 30`} fill="none" stroke={m.hues[1]} strokeWidth="4" />)}
      {m.skyway && <><g fill="#04050f" stroke="#a5854e" strokeWidth="0.6">{m.skyway.voids.map((v, i) => <polygon key={i} points={v.map((p) => `${p.x * k},${y(p.y - m.mid)}`).join(' ')} />)}</g>
        <path d={`M${m.skyway.spans.player.x0 * k} 30H${m.skyway.spans.player.x1 * k}M${m.skyway.spans.enemy.x0 * k} 30H${m.skyway.spans.enemy.x1 * k}`} stroke="#ffd36b" strokeWidth="2.4" strokeDasharray="2 1.4" /><circle cx={m.skyway.at.x * k} cy="30" r="3" fill="#ffd36b" /></>}
      {m.mirrors && <><g fill={m.hues[2]} stroke="#2e2212" strokeWidth="0.5">{m.mission.map.terrain.blockers!.map((v, i) => <polygon key={i} points={v.map((p) => `${p.x * k},${y(p.y - m.mid)}`).join(' ')} />)}</g>
        {m.mirrors.at.map((p) => <path key={p.y} d={`M${p.x * k} ${y(p.y - m.mid)}L${1760 * k} 30M${p.x * k} ${y(p.y - m.mid)}L${(MAP_W - 1760) * k} 30`} stroke="#ffe6a0" strokeWidth="1" />)}{m.mirrors.at.map((p) => <circle key={p.y} cx={p.x * k} cy={y(p.y - m.mid)} r="3" fill="#ffe6a0" stroke="#2e2212" strokeWidth="0.6" />)}</>}
      {[...m.towers.player, ...m.towers.enemy].map((t, i) => <circle key={i} cx={t.x * k} cy={y(t.y - m.mid)} r="2.6" fill={i < m.towers.player.length ? '#6cc8ff' : '#ff7a4c'} />)}
      <circle cx={x0 * k} cy="30" r="5" fill="#6cc8ff" /><circle cx={x1 * k} cy="30" r="5" fill="#ff7a4c" />
    </svg>
  );
}

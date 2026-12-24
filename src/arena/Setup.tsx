/** 판 고르기: 전장·규칙·난이도를 한 창에서 정한다 */
import { MAPS, MAP_IDS, MAP_W, type ArenaMap, type MapId } from './map';
import { RULES, RULE_KEYS, type RuleKey } from './modes';
import { LEVELS, type Level } from './rules';
import { sfx } from '../audio/sfx';

/** 길 모양만 보여 주는 작은 그림 */
function Roads({ m }: { m: ArenaMap }) {
  const x0 = 250, x1 = MAP_W - 250, w = 120, k = w / MAP_W, y = (off: number) => 30 + off * k * 0.8;
  return (
    <svg viewBox="0 0 120 60" aria-hidden style={{ background: m.hues[0] }}>
      {m.roads.map((off) => <path key={off} d={`M${x0 * k} 30 L${640 * k} 30 C${900 * k} 30 ${900 * k} ${y(off)} ${1180 * k} ${y(off)} L${(MAP_W - 1180) * k} ${y(off)} C${(MAP_W - 900) * k} ${y(off)} ${(MAP_W - 900) * k} 30 ${(MAP_W - 640) * k} 30 L${x1 * k} 30`} fill="none" stroke={m.hues[1]} strokeWidth="4" />)}
      {m.skyway && <><g fill="#04050f" stroke="#a5854e" strokeWidth="0.6">{m.skyway.voids.map((v, i) => <polygon key={i} points={v.map((p) => `${p.x * k},${y(p.y - m.mid)}`).join(' ')} />)}</g>
        <path d={`M${m.skyway.spans.player.x0 * k} 30H${m.skyway.spans.player.x1 * k}M${m.skyway.spans.enemy.x0 * k} 30H${m.skyway.spans.enemy.x1 * k}`} stroke="#ffd36b" strokeWidth="2.4" strokeDasharray="2 1.4" /><circle cx={m.skyway.at.x * k} cy="30" r="3" fill="#ffd36b" /></>}
      {[...m.towers.player, ...m.towers.enemy].map((t, i) => <circle key={i} cx={t.x * k} cy={y(t.y - m.mid)} r="2.6" fill={i < m.towers.player.length ? '#6cc8ff' : '#ff7a4c'} />)}
      <circle cx={x0 * k} cy="30" r="5" fill="#6cc8ff" /><circle cx={x1 * k} cy="30" r="5" fill="#ff7a4c" />
    </svg>
  );
}

export function Setup({ map, setMap, rule, setRule, level, setLevel, onClose }: { map: MapId; setMap: (m: MapId) => void; rule: RuleKey; setRule: (r: RuleKey) => void; level: Level; setLevel: (l: Level) => void; onClose: () => void }) {
  const say = (f: () => void) => () => { sfx.ui('select'); f(); };
  return (
    <div className="ar-modal" onClick={onClose}><div className="ar-setup" role="dialog" aria-label="판 고르기" onClick={(e) => e.stopPropagation()}>
      <h2>판 고르기</h2>
      <div className="ar-scroll">
        <h3 id="su-map">전장</h3>
        <div className="ar-opts four" role="radiogroup" aria-labelledby="su-map">{MAP_IDS.map((m) => <button key={m} role="radio" aria-checked={m === map} onClick={say(() => setMap(m))}><Roads m={MAPS[m]} /><b>{MAPS[m].mission.name}</b><small>{MAPS[m].mission.briefing}</small></button>)}</div>
        <h3 id="su-rule">규칙</h3>
        <div className="ar-opts two" role="radiogroup" aria-labelledby="su-rule">{RULE_KEYS.map((r) => <button key={r} role="radio" aria-checked={r === rule} onClick={say(() => setRule(r))}><b>{RULES[r].name}</b><small>{RULES[r].note}</small></button>)}</div>
        <h3 id="su-level">난이도</h3>
        <div className="ar-opts three" role="radiogroup" aria-labelledby="su-level">{(Object.keys(LEVELS) as Level[]).map((l) => <button key={l} role="radio" aria-checked={l === level} onClick={say(() => setLevel(l))}><b>{LEVELS[l].name}</b><small>{LEVELS[l].note}</small></button>)}</div>
        {rule !== 'std' && <p className="ar-setup-note">특별 규칙 판은 숙련 점수를 7할만 주고, 도전 과제는 「규칙이 바뀌어도」만 셉니다.</p>}
      </div>
      <div className="ar-row"><button className="ar-btn main" onClick={onClose}>정하기</button></div>
    </div></div>
  );
}

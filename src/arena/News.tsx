/** 업데이트 기록 창: 최근 셋만 펼치고, 나머지는 판 이름만 세워 누르면 펼친다. 갈래(신규, 변경, 수정)는 한 번만 적는다 */
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { Panel } from './Panel';
import { ARENA_CHANGELOG } from './version';

/** 처음부터 펼쳐 두는 판의 수 */
const OPEN = 3;
export function News({ onClose }: { onClose: () => void }) {
  const [open, set] = useState(() => new Set(ARENA_CHANGELOG.slice(0, OPEN).map((v) => v.version)));
  const flip = (v: string) => { sfx.ui('select'); const n = new Set(open); if (!n.delete(v)) n.add(v); set(n); };
  return (
    <Panel title="업데이트 기록" width={820} className="nw" onClose={onClose}>
      {ARENA_CHANGELOG.map((v) => { const on = open.has(v.version); return (
        <section key={v.version}>
          <h3><button aria-expanded={on} onClick={() => flip(v.version)}><b>{v.version}</b><span>{v.title}</span><small>{v.date}</small></button></h3>
          {on && <dl>{[...new Set(v.changes.map((c) => c.category))].map((k) => <div key={k}><dt>{k}</dt><dd>{v.changes.filter((c) => c.category === k).map((c) => <p key={c.text}>{c.text}</p>)}</dd></div>)}</dl>}
        </section>
      ); })}
    </Panel>
  );
}

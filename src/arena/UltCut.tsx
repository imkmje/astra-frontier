/**
 * 궁극기 컷신. 내 궁극기는 화면을 비스듬히 가로지르는 큰 띠(초상·궁극기 이름·영웅 빛깔의 속도선)로,
 * 우리 편과 눈에 보이는 적의 궁극기는 한쪽을 스치는 작은 띠로 보인다. 무엇을 띄울지는 ultcut.ts 가 고른다.
 * 컷신을 껐을 때는 띠 대신 화면 가장자리의 번쩍임과 궁극기 이름만 짧게 뜬다 (ultfx.ts 의 note).
 */
import { useEffect, type CSSProperties } from 'react';
import type { Cut } from './ultcut';
import type { ArenaView } from './view';
import { bust, face } from './pics';
import './ultcut.css';

/** 가로로 넓은 초상(public/portraits/wide)이 있는 영웅. 없으면 세로 초상을 쓴다 */
const WIDE = new Set(['irma', 'calix', 'vesper', 'tamar', 'lennox', 'charon', 'halvar', 'ion', 'exmachina', 'cecilia', 'tonica', 'valkyrie07', 'fornax', 'grida', 'canon', 'velo', 'teres', 'zarkan', 'bran', 'skadi', 'ursha', 'kshir', 'orr', 'loco', 'nox', 'ruen', 'vespa', 'kecht', 'janu', 'ironclad', 'miro', 'silla', 'seraph', 'odra', 'oyeon', 'helia', 'selin', 'aurea', 'borea', 'igna', 'logan', 'morgan', 'marta', 'volkova', 'arche', 'veil', 'echo', 'evan', 'grit', 'linnea', 'maren', 'magna', 'aster', 'rien', 'kaya', 'muyoung', 'sigur', 'viator', 'nadir', 'velken', 'lethe', 'hagen', 'ivar', 'meridia', 'nubi', 'rael', 'riko', 'doha', 'arae', 'tarae', 'mos', 'dor', 'rahun']);
/** 가로 초상에서 얼굴이 위쪽에 있는 영웅. 정수리가 띠에 잘리지 않게 그림을 조금 내린다 */
const HIGH = new Set(['kaya', 'muyoung', 'sigur', 'viator', 'nadir', 'velken', 'lethe', 'hagen', 'ivar', 'meridia', 'nubi', 'rael', 'riko', 'doha', 'arae', 'tarae', 'rahun']);
const wide = (k: string) => `./portraits/wide/${k}.webp`;
const vars = (v: Record<string, string | number>) => v as CSSProperties;
const TAG = { mine: '궁극기', us: '우리 편 궁극기', them: '적 궁극기' } as const;

export function UltCut({ view }: { view: ArenaView }) {
  const a = view.a, { mine, side } = view.cuts, me = a.heroes[0], note = view.ufx?.note ?? null;
  // 띠가 뜨는 순간 그림이 늦지 않게 미리 받아 둔다
  useEffect(() => { if (WIDE.has(me.def.key)) new Image().src = wide(me.def.key); }, [me]);
  if (a.winner || (!mine && !side.length && !note)) return null;
  const small = (c: Cut) => { const h = a.heroes[c.hero]; return (
    <div key={c.key} className={`ulc-side ${c.kind}${a.drill && c.kind === 'us' ? ' drill' : ''}`} style={vars({ '--hero': h.def.color, '--row': c.row })}>
      <span className="ulc-pic"><img src={face(h.def.key)} alt="" draggable={false} /></span>
      <p><small>{h.me ? '내 궁극기' : `${TAG[c.kind]}, ${h.def.name}`}</small><b>{c.text}</b></p>
    </div>); };
  const big = (c: Cut) => { const h = a.heroes[c.hero], w = WIDE.has(h.def.key); return (
    <div key={c.key} className={`ulc-mine${w ? ' wide' : ''}`}>
      <i className="ulc-dim" /><i className="ulc-flash" />
      <div className="ulc-band">
        <i className="ulc-bg" /><i className="ulc-lines" />
        <div className="ulc-face"><img src={w ? wide(h.def.key) : bust(h.def.key)} style={HIGH.has(h.def.key) ? { top: '-3%' } : undefined} alt="" draggable={false} /></div>
        <i className="ulc-edge top" /><i className="ulc-edge bot" />
        <p className="ulc-text"><small>{h.def.name}의 궁극기</small><b>{c.text}</b><u /></p>
      </div>
    </div>); };
  return <div className="ulc" role="status" style={vars({ '--hero': (mine ? a.heroes[mine.hero] : note ? a.heroes[note.hero] : me).def.color })}>{mine && big(mine)}{side.map(small)}
    {note && !mine && <div key={note.key} className="ulc-note"><i className="ulc-rim" /><p><small>{a.heroes[note.hero].def.name}의 궁극기</small><b>{note.text}</b><u /></p></div>}
  </div>;
}

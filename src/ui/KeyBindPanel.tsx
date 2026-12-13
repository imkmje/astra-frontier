/**
 * 4.46 설정 화면의 키보드 단축키: 동작을 누른 뒤 새 키를 누르면 바뀐다.
 * 다른 동작이 쓰던 키면 그 동작은 키가 비고, 안내로 알려 준다. 기본값으로 되돌리기 가능.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { DEFAULT_KEYS, KEY_ACTIONS, bindKey, keyName, keys, reservedKey, setKeys, type KeyAction, type KeyMap } from './keybinds';
import { josa } from '../engine/josa';

export function KeyBindPanel() {
  const [map, setMap] = useState<KeyMap>(keys);
  const [listening, setListening] = useState<KeyAction | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!listening) return;
    const onDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') { setListening(null); setNote('바꾸지 않았습니다.'); return; }
      if (e.code === 'Backspace' || e.code === 'Delete') {
        const { map: m } = bindKey(map, listening, null);
        setKeys(m); setMap(m); setListening(null);
        setNote(`${label(listening)}: 단축키를 비웠습니다.`);
        return;
      }
      if (reservedKey(e.code)) { setNote(`${keyName(e.code)} 키는 쓸 수 없습니다. 다른 키를 누르세요.`); return; }
      const { map: m, taken } = bindKey(map, listening, e.code);
      setKeys(m); setMap(m); setListening(null);
      setNote(`${label(listening)} → ${keyName(e.code)}${taken ? `. ${josa(label(taken), '은/는')} 키가 비었습니다.` : ''}`);
    };
    window.addEventListener('keydown', onDown, true);
    return () => window.removeEventListener('keydown', onDown, true);
  }, [listening, map]);

  const groups = [...new Set(KEY_ACTIONS.map((a) => a.group))];
  const changed = KEY_ACTIONS.filter((a) => map[a.id] !== DEFAULT_KEYS[a.id]).length;
  return (
    <div style={S.box}>
      <div className="set-row">
        <div>
          <b>키보드 단축키</b>
          <span>키보드를 연결하면 전투에서 버튼 대신 키로 조작할 수 있습니다. 키를 한 번 누르면 버튼 구석에 키 이름이 보입니다.{changed ? ` (바꾼 키 ${changed}개)` : ''}</span>
        </div>
        <button className="cbtn cut" style={S.btn} aria-expanded={open} onClick={() => { setOpen((v) => !v); setListening(null); setNote(null); }}>
          {open ? '접기' : '키 보기·바꾸기'}
        </button>
      </div>
      {open && (
        <>
          <p style={S.p}>바꿀 동작을 누른 뒤 새 키를 누르세요. 지우기(←) 키는 비우기, Esc 는 그대로 두기. 스킬을 키로 고른 뒤에는 지도를 눌러 쏠 곳을 정합니다.</p>
          {note && <p role="status" style={{ ...S.p, color: 'var(--accent)' }}>{note}</p>}
          {groups.map((g) => (
            <div key={g} style={{ display: 'grid', gap: 4 }}>
              <div style={S.g}>{g}</div>
              <div style={S.grid}>
                {KEY_ACTIONS.filter((a) => a.group === g).map((a) => {
                  const on = listening === a.id;
                  return (
                    <button key={a.id} className="cbtn" style={{ ...S.key, boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : S.key.boxShadow }}
                      aria-pressed={on} onClick={() => { setListening(on ? null : a.id); setNote(null); }}
                      aria-label={`${a.label}: 지금 ${keyName(map[a.id])}. 누르면 바꾸기`}>
                      <span style={{ minWidth: 0, textAlign: 'left' }}>{a.label}</span>
                      <kbd style={{ ...S.kbd, color: on ? 'var(--accent)' : map[a.id] ? '#ebe5d5' : 'var(--ink-dim)' }}>{on ? '키를 누르세요' : keyName(map[a.id])}</kbd>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="cbtn cut" style={S.btn} disabled={!changed}
              onClick={() => { setKeys({ ...DEFAULT_KEYS }); setMap({ ...DEFAULT_KEYS }); setListening(null); setNote('기본 단축키로 되돌렸습니다.'); }}>
              기본값으로
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const label = (id: KeyAction) => KEY_ACTIONS.find((a) => a.id === id)?.label ?? id;

const S = {
  box: { display: 'grid', gap: 8, flexShrink: 0 },
  p: { margin: 0, fontSize: 13, lineHeight: 1.5, color: '#c9c2b0' },
  g: { fontSize: 13, fontWeight: 700, color: 'var(--ink-dim)', marginTop: 4 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 },
  key: { minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '0 10px', fontSize: 14, boxShadow: 'inset 0 0 0 1px rgba(214,224,232,.18)' },
  kbd: { flex: 'none', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, padding: '2px 8px', background: 'rgba(10,12,12,0.6)', borderRadius: 3 },
  btn: { minHeight: 48, padding: '0 16px', whiteSpace: 'nowrap' },
} satisfies Record<string, CSSProperties>;

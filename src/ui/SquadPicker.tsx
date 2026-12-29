/**
 * 5.23.1 원정·심연 등반·개척 지도에서 출격 전에 부관과 AI 아군 사령관을 고르는 줄.
 * 고른 값은 일반 출격 준비와 같은 편성(save.loadout)에 저장된다. 주력 사령관과 같은 사람은 고를 수 없다.
 */
import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { SaveData } from '../engine/types';
import { commanderById, commanders, deputyOptions } from '../data/registry';
import { Portrait } from './Portrait';
import { SquadBoard } from './SquadBoard';

interface Props {
  save: SaveData;
  /** 이번 판의 주력 사령관 (원정·심연은 시작할 때 정한 사람) */
  mainId: string;
  onPick: (role: 'deputy' | 'ally', id: string) => void;
}

type Open = null | 'deputy' | 'ally';

export function SquadPicker({ save, mainId, onPick }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const lo = save.loadout;
  const depId = lo.deputyId && lo.deputyId !== mainId ? lo.deputyId : deputyOptions.find((d) => d.id !== mainId)?.id ?? '';
  const dep = deputyOptions.find((d) => d.id === depId);
  const ally = lo.allyId && lo.allyId !== mainId ? commanders.find((c) => c.id === lo.allyId) : undefined;

  return (
    <div className="squad-pick" style={S.row}>
      <button type="button" style={S.slot} aria-haspopup="dialog" onClick={() => setOpen('deputy')}>
        {dep && <Portrait id={dep.id} color={dep.themeColor} size={36} />}
        <span style={S.txt}><small style={S.lab}>부관</small><b style={S.name}>{dep?.name ?? '없음'}</b>{dep && <small style={S.sub}>{dep.skill.name}</small>}</span>
      </button>
      <button type="button" style={S.slot} aria-haspopup="dialog" onClick={() => setOpen('ally')}>
        {ally ? <Portrait id={ally.id} color={ally.themeColor} size={36} /> : <span style={S.solo}>—</span>}
        <span style={S.txt}><small style={S.lab}>AI 아군</small><b style={S.name}>{ally?.name ?? '단독 출격'}</b>{ally && <small style={S.sub}>{ally.title}</small>}</span>
      </button>
      {open && createPortal(
        <div style={S.back} role="presentation" onClick={() => setOpen(null)}>
          <div className="sq-sheet" style={S.sheet} role="dialog" aria-modal="true" aria-label={open === 'deputy' ? '부관 고르기' : 'AI 아군 사령관 고르기'} onClick={(e) => e.stopPropagation()}>
            <div style={S.head}>
              <h3 style={S.h3}>{open === 'deputy' ? '부관 고르기' : 'AI 아군 사령관 고르기'}</h3>
              <button type="button" style={S.close} onClick={() => setOpen(null)}>이대로 하기</button>
            </div>
            <SquadBoard key={open} role={open} save={save} main={commanderById.get(mainId)} deputyId={depId} allyId={ally?.id} onPick={(id) => onPick(open, id)} />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

const S = {
  row: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  slot: { flex: '1 1 160px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 12px 6px 6px', background: 'rgba(255,255,255,0.04)', color: '#f3f5f8', border: '1px solid rgba(214,224,232,0.22)', borderRadius: 3, font: 'inherit', textAlign: 'left' },
  txt: { display: 'grid', gap: 1, minWidth: 0 },
  lab: { fontSize: 12, color: '#a5afbe' },
  name: { fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  sub: { fontSize: 12, color: '#a5afbe', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  solo: { width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#a5afbe', border: '1px dashed rgba(214,224,232,0.3)', borderRadius: '50%' },
  back: { position: 'fixed', inset: 0, background: 'rgba(6,8,10,0.66)', display: 'grid', placeItems: 'center', zIndex: 60 },
  sheet: { width: 'min(980px, 95vw)', height: 'min(860px, 93vh)', display: 'flex', flexDirection: 'column', background: '#15171a', border: '1px solid rgba(214,224,232,0.2)', borderRadius: 6, padding: '14px 16px 16px' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  h3: { margin: 0, fontSize: 18, fontWeight: 800 },
  close: { minHeight: 44, padding: '0 16px', background: 'transparent', color: '#f3f5f8', border: '1px solid rgba(214,224,232,0.3)', borderRadius: 3, font: 'inherit' },
} satisfies Record<string, CSSProperties>;

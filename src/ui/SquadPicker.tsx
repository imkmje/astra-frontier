/**
 * 5.23.1 원정·심연 등반·개척 지도에서 출격 전에 부관과 AI 아군 사령관을 고르는 줄.
 * 고른 값은 일반 출격 준비와 같은 편성(save.loadout)에 저장된다. 주력 사령관과 같은 사람은 고를 수 없다.
 */
import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { SaveData } from '../engine/types';
import { commanders, deputyOptions } from '../data/registry';
import { groupByOrigin, groupDeputiesByOrigin, originName } from '../data/origins';
import { Portrait } from './Portrait';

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
  const choose = (role: 'deputy' | 'ally', id: string) => { onPick(role, id); setOpen(null); };

  return (
    <div className="squad-pick" style={S.row}>
      <button type="button" style={S.slot} aria-haspopup="dialog" onClick={() => setOpen('deputy')}>
        {dep && <Portrait id={dep.id} color={dep.themeColor} size={36} />}
        <span style={S.txt}><small style={S.lab}>부관</small><b style={S.name}>{dep?.name ?? '없음'}</b></span>
      </button>
      <button type="button" style={S.slot} aria-haspopup="dialog" onClick={() => setOpen('ally')}>
        {ally ? <Portrait id={ally.id} color={ally.themeColor} size={36} /> : <span style={S.solo}>—</span>}
        <span style={S.txt}><small style={S.lab}>AI 아군</small><b style={S.name}>{ally?.name ?? '단독 출격'}</b></span>
      </button>
      {open && createPortal(
        <div style={S.back} role="presentation" onClick={() => setOpen(null)}>
          <div style={S.sheet} role="dialog" aria-modal="true" aria-label={open === 'deputy' ? '부관 고르기' : 'AI 아군 사령관 고르기'} onClick={(e) => e.stopPropagation()}>
            <div style={S.head}>
              <h3 style={S.h3}>{open === 'deputy' ? '부관 고르기' : 'AI 아군 사령관 고르기'}</h3>
              <button type="button" style={S.close} onClick={() => setOpen(null)}>닫기</button>
            </div>
            <div style={S.list}>
              {open === 'deputy'
                ? groupDeputiesByOrigin(deputyOptions.filter((d) => d.id !== mainId)).map((g) => (
                  <section key={g.key} style={S.group}>
                    <span style={S.glab}>{g.label}</span>
                    <div style={S.grid}>
                      {g.items.map((d) => (
                        <button key={d.id} type="button" role="radio" aria-checked={d.id === depId} style={{ ...S.card, ...(d.id === depId ? { borderColor: d.themeColor, background: 'rgba(255,255,255,0.07)' } : null) }}
                          onClick={() => choose('deputy', d.id)}>
                          <Portrait id={d.id} color={d.themeColor} size={40} />
                          <span style={S.txt}><b style={S.name}>{d.name}</b><small style={S.sub}>{d.skill.name}</small></span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))
                : <>
                  <button type="button" role="radio" aria-checked={!ally} style={{ ...S.card, ...S.wide, ...(!ally ? { borderColor: '#d8d2c0', background: 'rgba(255,255,255,0.07)' } : null) }} onClick={() => choose('ally', '')}>
                    <span style={S.txt}><b style={S.name}>단독 출격</b><small style={S.sub}>AI 아군 없이 혼자 싸웁니다</small></span>
                  </button>
                  {groupByOrigin(commanders.filter((c) => c.id !== mainId)).map((g) => (
                    <section key={g.origin} style={S.group}>
                      <span style={S.glab}>{originName(g.origin)}</span>
                      <div style={S.grid}>
                        {g.items.map((c) => (
                          <button key={c.id} type="button" role="radio" aria-checked={ally?.id === c.id} style={{ ...S.card, ...(ally?.id === c.id ? { borderColor: c.themeColor, background: 'rgba(255,255,255,0.07)' } : null) }}
                            onClick={() => choose('ally', c.id)}>
                            <Portrait id={c.id} color={c.themeColor} size={40} />
                            <span style={S.txt}><b style={S.name}>{c.name}</b><small style={S.sub}>{c.title}</small></span>
                          </button>
                        ))}
                      </div>
                    </section>
                  ))}
                </>}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

const S = {
  row: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  slot: { flex: '1 1 160px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 12px 6px 6px', background: 'rgba(255,255,255,0.04)', color: '#ebe5d5', border: '1px solid rgba(214,224,232,0.22)', borderRadius: 3, font: 'inherit', textAlign: 'left' },
  txt: { display: 'grid', gap: 1, minWidth: 0 },
  lab: { fontSize: 12, color: '#a8a290' },
  name: { fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  sub: { fontSize: 12, color: '#a8a290', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  solo: { width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#a8a290', border: '1px dashed rgba(214,224,232,0.3)', borderRadius: '50%' },
  back: { position: 'fixed', inset: 0, background: 'rgba(6,8,10,0.66)', display: 'grid', placeItems: 'center', zIndex: 60 },
  sheet: { width: 'min(860px, 94vw)', maxHeight: '86vh', display: 'flex', flexDirection: 'column', background: '#15171a', border: '1px solid rgba(214,224,232,0.2)', borderRadius: 6, padding: '14px 16px 16px' },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  h3: { margin: 0, fontSize: 18, fontWeight: 800 },
  close: { minHeight: 44, padding: '0 16px', background: 'transparent', color: '#ebe5d5', border: '1px solid rgba(214,224,232,0.3)', borderRadius: 3, font: 'inherit' },
  list: { overflowY: 'auto', display: 'grid', gap: 10, paddingRight: 4 },
  group: { display: 'grid', gap: 6 },
  glab: { fontSize: 13, color: '#a8a290', fontWeight: 700 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 6 },
  card: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, padding: '6px 10px 6px 6px', background: 'transparent', color: '#ebe5d5', border: '1px solid rgba(214,224,232,0.18)', borderRadius: 3, font: 'inherit', textAlign: 'left', minWidth: 0 },
  wide: { minHeight: 48, padding: '6px 14px' },
} satisfies Record<string, CSSProperties>;

/**
 * 하단 [건설] 버튼 (0.12.0): 누르면 방어 시설 고르기 창이 열리고, 하나를 고르면 지도에서 자리를 찍는다.
 */
import { KeyHint } from './KeyHint';
import { Icon } from './Icon';
import type { CSSProperties } from 'react';
import { DEFENSE_LIMIT, defenseCostOf, defenseCount, defenseListOf } from '../engine/defenses';
import type { BattleState } from '../engine/types';
import { UnitThumb } from './CommandDock';

interface Props {
  state: BattleState;
  open: boolean;
  aimingId: string | null;
  onToggle: () => void;
  onPick: (index: number) => void;
  onToast: (msg: string) => void;
}

export function BuildButton({ state: s, open, aimingId, onToggle, onPick, onToast }: Props) {
  const n = defenseCount(s);
  const building = s.builds.length;
  return (
    <div style={{ position: 'relative', pointerEvents: 'auto', display: 'grid' }}>
      <button className="cbtn cut" aria-pressed={open || !!aimingId} aria-expanded={open} onClick={onToggle} style={S.btn} data-key="build"
        aria-label={`건설: 방어 시설 ${n}/${DEFENSE_LIMIT}`}>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>건설</span>
        <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>
          시설 {n}/{DEFENSE_LIMIT}{building ? ` · 짓는 중 ${building}` : ''}
        </span>
        <KeyHint action="build" style={{ top: 2, left: 2, right: 'auto', bottom: 'auto', fontSize: 10, lineHeight: '13px', minWidth: 14 }} />
      </button>
      {open && (
        <div className="cut" style={S.pop} role="dialog" aria-label="방어 시설 고르기">
          <p style={S.help}>기지나 아군이 가진 지점 근처에 지을 수 있습니다. 동시에 {DEFENSE_LIMIT}개까지.</p>
          {defenseListOf(s).map((d, i) => {
            const cost = defenseCostOf(s, d);
            const lackA = s.resources.alloy < cost.alloy;
            const lackE = s.resources.ether < cost.ether;
            const full = n >= DEFENSE_LIMIT;
            const ok = !lackA && !lackE && !full;
            return (
              <button key={d.id} className="cbtn cut" style={{ ...S.card, opacity: ok ? 1 : 0.55 }}
                onClick={() => {
                  if (full) { onToast(`방어 시설은 동시에 ${DEFENSE_LIMIT}개까지입니다`); return; }
                  if (lackA) { onToast('자재가 부족합니다'); return; }
                  if (lackE) { onToast('에테르가 부족합니다'); return; }
                  onPick(i);
                }}>
                <UnitThumb id={d.id} shape={d.visual.hull} size={48} />
                <span style={{ display: 'grid', textAlign: 'left', gap: 2, minWidth: 0 }}>
                  <b style={{ fontSize: 15 }}>{d.name}</b>
                  <span style={{ fontSize: 13, color: 'var(--ink-dim)', lineHeight: 1.35 }}>{d.description.split('.')[0]}.</span>
                </span>
                <span className="tnum" style={{ marginLeft: 'auto', fontSize: 14, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <span style={{ color: lackA ? 'var(--threat)' : 'var(--alloy)' }}>{cost.alloy}</span>
                  {cost.ether > 0 && <span style={{ color: lackE ? 'var(--threat)' : 'var(--ether)', marginLeft: 6 }}><Icon name="ether" size={11} />{cost.ether}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const S = {
  btn: {
    position: 'relative', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 2,
    minHeight: 52, minWidth: 'clamp(84px, 7.6vw, 100px)', padding: '0 8px', width: '100%',
  },
  pop: {
    position: 'absolute', left: 0, bottom: 'calc(100% + 6px)', width: 'min(400px, 40vw)', display: 'grid', gap: 6, padding: 10,
    background: 'rgba(20,24,28,0.96)', boxShadow: 'inset 0 0 0 1px var(--line)', zIndex: 6,
  },
  help: { margin: '0 2px 2px', fontSize: 13, color: 'var(--ink-dim)', lineHeight: 1.4 },
  card: { display: 'flex', alignItems: 'center', gap: 10, minHeight: 64, padding: '6px 12px', textAlign: 'left' },
} satisfies Record<string, CSSProperties>;

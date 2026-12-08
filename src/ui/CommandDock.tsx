/** 하단 생산 독: 병종 카드를 누르면 생산 대기열에 추가. 대기열 칩을 누르면 취소(전액 환불) */
import type { CSSProperties } from 'react';
import { unitById } from '../data/registry';
import { MAX_QUEUE, unitCostOf } from '../engine/simulation';
import type { BattleState, HullShape } from '../engine/types';

interface Props {
  state: BattleState;
  onProduce: (unitId: string) => void;
  onCancel: (index: number) => void;
  onToggleAuto: () => void;
}

export function CommandDock({ state: s, onProduce, onCancel, onToggleAuto }: Props) {
  const auto = s.auto.produce;
  const head = s.productionQueue[0];
  const headDef = head && unitById.get(head.unitId);
  return (
    <div style={S.wrap}>
      {s.productionQueue.length > 0 && (
        <div className="cut" style={S.queue} aria-label="생산 대기열">
          {s.productionQueue.map((q, i) => {
            const def = unitById.get(q.unitId);
            const prog = i === 0 && headDef ? 1 - q.timeLeft / headDef.buildTime : 0;
            return (
              <button key={i} className="cbtn" style={S.chip} onClick={() => onCancel(i)} aria-label={`${def?.name} 생산 취소`}>
                <Hull shape={def?.visual.hull ?? 'circle'} size={18} />
                {i === 0 && <span style={{ ...S.chipBar, width: `${Math.max(0, Math.min(1, prog)) * 100}%` }} />}
              </button>
            );
          })}
          <span className="tnum" style={{ fontSize: 13, color: 'var(--ink-dim)', padding: '0 6px' }}>{s.productionQueue.length}/{MAX_QUEUE}</span>
        </div>
      )}
      <button className="cbtn cut" style={{ ...S.autoBtn, boxShadow: auto ? 'inset 0 0 0 2px var(--accent)' : 'inset 0 0 0 1px var(--line)' }}
        aria-pressed={auto} onClick={onToggleAuto} aria-label="자동 생산">
        <span style={{ fontSize: 13, color: auto ? 'var(--accent)' : 'var(--ink-dim)' }}>자동</span>
        <span style={{ fontSize: 13 }}>생산</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: auto ? 'var(--accent)' : 'var(--ink-dim)' }}>{auto ? '켜짐' : '꺼짐'}</span>
      </button>
      {s.buildable.map((id) => {
        const def = unitById.get(id);
        if (!def) return null;
        const cost = unitCostOf(s, id);
        const lackAlloy = s.resources.alloy < cost.alloy;
        const lackEther = s.resources.ether < cost.ether;
        const queued = s.productionQueue.filter((q) => q.unitId === id).length;
        const full = s.productionQueue.length >= MAX_QUEUE;
        const ok = !lackAlloy && !lackEther && !full;
        const picked = auto && s.auto.produceSet.includes(id);
        return (
          <button key={id} className="cbtn cut" aria-pressed={auto ? picked : undefined}
            style={{ ...S.card, opacity: auto ? (picked ? 1 : 0.55) : ok ? 1 : 0.55, boxShadow: picked ? 'inset 0 0 0 2px var(--accent)' : undefined }}
            onClick={() => onProduce(id)}
            aria-label={auto ? `${def.name} 자동 생산 ${picked ? '빼기' : '넣기'}` : `${def.name} 생산, 합금 ${cost.alloy}${cost.ether ? `, 에테르 ${cost.ether}` : ''}`}>
            <Hull shape={def.visual.hull} size={26} />
            <span style={{ display: 'grid', textAlign: 'left', lineHeight: 1.25 }}>
              <span style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{def.name}</span>
              <span className="tnum" style={{ fontSize: 13 }}>
                <span style={{ color: lackAlloy ? 'var(--threat)' : 'var(--alloy)' }}>{cost.alloy}</span>
                {cost.ether > 0 && <span style={{ color: lackEther ? 'var(--threat)' : 'var(--ether)', marginLeft: 8 }}>◆{cost.ether}</span>}
              </span>
            </span>
            {queued > 0 && <span className="tnum" style={S.badge}>{queued}</span>}
            {picked && <span style={S.autoTag}>자동</span>}
          </button>
        );
      })}
    </div>
  );
}

/** 병종 실루엣 아이콘 (렌더러와 같은 도형 이름) */
export function Hull({ shape, size }: { shape: HullShape; size: number }) {
  const r = 9;
  const paths: Record<HullShape, string> = {
    circle: '', square: 'M-7-7H7V7H-7Z', triangle: 'M9 0-6 8-6-8Z', diamond: 'M0-9 9 0 0 9-9 0Z',
    hexagon: 'M9 0 4.5 7.8-4.5 7.8-9 0-4.5-7.8 4.5-7.8Z', chevron: 'M9 0-6 8-2 0-6-8Z', capsule: 'M-8-5H8A5 5 0 0 1 8 5H-8A5 5 0 0 1-8-5Z',
  };
  return (
    <svg width={size} height={size} viewBox="-11 -11 22 22" aria-hidden style={{ flex: 'none' }}>
      {shape === 'circle'
        ? <circle r={r - 2} fill="color-mix(in srgb, var(--accent) 25%, transparent)" stroke="var(--accent)" strokeWidth="1.8" />
        : <path d={paths[shape]} fill="color-mix(in srgb, var(--accent) 25%, transparent)" stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round" />}
    </svg>
  );
}

const S = {
  wrap: { position: 'relative', flex: 'none', display: 'flex', alignItems: 'stretch', gap: 6, pointerEvents: 'auto', marginLeft: 'auto' },
  card: { flex: 'none', position: 'relative', display: 'flex', alignItems: 'center', gap: 8, minHeight: 64, minWidth: 128, padding: '0 12px' },
  autoBtn: { flex: 'none', display: 'grid', justifyItems: 'center', alignContent: 'center', width: 60, minHeight: 64, padding: 0, lineHeight: 1.2 },
  autoTag: { position: 'absolute', top: 3, right: 4, fontSize: 11, fontWeight: 700, color: 'var(--accent)' },
  badge: { position: 'absolute', top: 3, left: 3, minWidth: 18, height: 18, borderRadius: 9, background: 'var(--accent)', color: '#0b1118', fontSize: 12, fontWeight: 700, display: 'grid', placeItems: 'center' },
  queue: { position: 'absolute', right: 0, bottom: 'calc(100% + 6px)', height: 56, display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px', background: 'rgba(13,20,28,0.9)' },
  chip: { flex: 'none', position: 'relative', minWidth: 48, minHeight: 48, padding: 0, display: 'grid', placeItems: 'center', overflow: 'hidden' },
  chipBar: { position: 'absolute', left: 0, bottom: 0, height: 4, background: 'var(--accent)' },
} satisfies Record<string, CSSProperties>;

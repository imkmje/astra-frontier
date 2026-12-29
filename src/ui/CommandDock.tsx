/**
 * 하단 생산 독: 병종 카드를 짧게 누르면 생산, 길게 누르면 설명 카드(자동 생산 켜기/끄기 포함).
 * 대기열 칩을 누르면 취소(전액 환불).
 */
import { Icon } from './Icon';
import { useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { subscribeThumbs, thumbOf, thumbsVersion } from '../render3d/thumbs';
import { HoldButton } from './HoldButton';
import { KeyHint } from './KeyHint';
import type { KeyAction } from './keybinds';
import { unitById } from '../data/registry';
import { MAX_QUEUE, activeCount, unitCostOf } from '../engine/simulation';
import type { BattleState, HullShape } from '../engine/types';

interface Props {
  state: BattleState;
  onProduce: (unitId: string) => void;
  onCancel: (index: number) => void;
  onInfo: (unitId: string) => void;
  /** 자동 생산 한 번에 켜기/끄기 */
  onAutoAll: () => void;
}

export function CommandDock({ state: s, onProduce, onInfo, onAutoAll }: Omit<Props, 'onCancel'>) {
  return (
    <div style={S.wrap} data-hud>
      {(() => {
        const n = s.auto.produceSet.filter((id) => s.buildable.includes(id)).length;
        const on = n > 0;
        return (
          <button className="cbtn cut" style={{ ...S.autoAll, color: on ? 'var(--accent)' : 'var(--ink-dim)' }} data-st={on ? 'on' : undefined}
            onClick={onAutoAll} aria-pressed={on}
            aria-label={on ? `자동 생산 켜짐 (${n}종). 누르면 끔` : '자동 생산 꺼짐. 누르면 모든 병종 자동 생산'}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4v4h-4" />{on && <path d="M9 12l2 2 4-4" />}
            </svg>
            <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.1 }}>{on ? (n === s.buildable.length ? '자동' : `자동 ${n}`) : '자동 끔'}</span>
            <KeyHint action="autoProduce" style={{ top: 2, left: 2, right: 'auto', bottom: 'auto', fontSize: 10, lineHeight: '13px', minWidth: 14 }} />
          </button>
        );
      })()}
      {s.buildable.map((id, idx) => {
        const def = unitById.get(id);
        if (!def) return null;
        const cost = unitCostOf(s, id);
        const lackAlloy = s.resources.alloy < cost.alloy;
        const lackEther = s.resources.ether < cost.ether;
        const queued = s.productionQueue.filter((q) => q.unitId === id).length;
        const full = s.productionQueue.length >= MAX_QUEUE;
        const limited = def.maxActive !== undefined && activeCount(s, id) >= def.maxActive;
        const ok = !lackAlloy && !lackEther && !full && !limited;
        const picked = s.auto.produceSet.includes(id);
        return (
          <HoldButton key={id} className="cbtn cut uc-btn"
            style={{ ...S.card, opacity: ok || picked ? 1 : 0.55 }} state={picked ? 'on' : undefined}
            onTap={() => onProduce(id)} onHold={() => onInfo(id)}
            ariaLabel={`${def.name} 생산, 자재 ${cost.alloy}${cost.ether ? `, 에테르 ${cost.ether}` : ''}${picked ? ', 자동 생산 중' : ''}. 길게 누르면 설명`}>
            {/* 5.68: 그림이 카드를 채우고, 이름은 아래, 비용·보유 수·자동 표시는 오른쪽 위에 차례로 */}
            <span className="uc-art"><UnitThumb id={id} shape={def.visual.hull} size={64} /></span>
            <span className="uc-name" data-long={def.name.length > 7 || undefined}>{def.name}</span>
            <span className="uc-side tnum"><span>
              <span style={{ color: lackAlloy ? 'var(--threat)' : 'var(--alloy)' }}>{cost.alloy}</span>
              {cost.ether > 0 && <span style={{ color: lackEther ? 'var(--threat)' : 'var(--ether)', marginLeft: 3 }}>◆{cost.ether}</span>}
            </span>
              {(def.maxActive !== undefined || picked) && <span>
                {def.maxActive !== undefined && <span style={{ color: limited ? 'var(--threat)' : 'var(--ink-dim)' }}>{activeCount(s, id)}/{def.maxActive}</span>}
                {picked && <span style={{ color: 'var(--accent)', marginLeft: def.maxActive !== undefined ? 4 : 0 }}>자동</span>}
              </span>}
            </span>
            {/* 5.121: 키 표시는 왼쪽 위. 이름 줄을 덮지 않고, 대기 수는 그 아래로 내려간다 */}
            {idx < 6 && <KeyHint action={`unit${idx + 1}` as KeyAction} style={{ top: 2, left: 2, right: 'auto', bottom: 'auto' }} />}
            {queued > 0 && <span className="tnum uc-queued" style={S.badge}>{queued}</span>}
          </HoldButton>
        );
      })}
    </div>
  );
}

/** 4.41 병종 그림: 전장 3D 모양을 찍은 사진. 아직 못 찍었으면 예전 도형 */
export function UnitThumb({ id, shape, size }: { id: string; shape: HullShape; size: number }) {
  useSyncExternalStore(subscribeThumbs, thumbsVersion);
  // 5.186 전장에서 찍기 전에는 미리 찍어 둔 그림(public/units)을 쓴다. 그것도 없으면 도형
  const [missing, setMissing] = useState('');
  const src = thumbOf(id) ?? (missing === id ? undefined : `./units/${id}.webp`);
  if (!src) return <Hull shape={shape} size={Math.round(size * 0.62)} />;
  return <img className="unit-thumb" src={src} alt="" onError={() => setMissing(id)} width={size} height={size} draggable={false} style={{ flex: 'none', width: size, height: size, margin: -2 }} />;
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

/** 4.5.1: 생산 대기열. 스킬 줄 위에 따로 놓는다 (예전에는 생산 카드 바로 위라 스킬 줄과 겹쳤다) */
export function ProductionQueue({ state: s, onCancel }: { state: BattleState; onCancel: (index: number) => void }) {
  // 오터치 방지: 대기열 칩은 두 번 눌러야 취소된다 (첫 번째는 표시만)
  const [armed, setArmed] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const tapChip = (i: number) => {
    clearTimeout(timer.current);
    if (armed === i) { setArmed(null); onCancel(i); return; }
    setArmed(i);
    timer.current = setTimeout(() => setArmed(null), 1800);
  };
  const head = s.productionQueue[0];
  const headDef = head && unitById.get(head.unitId);
  if (!s.productionQueue.length) return null;
  return (
        <div className="cut hud-panel" style={S.queue} data-hud aria-label="생산 대기열">
          {s.productionQueue.map((q, i) => {
            const def = unitById.get(q.unitId);
            const prog = i === 0 && headDef ? 1 - q.timeLeft / headDef.buildTime : 0;
            return (
              <button key={i} className="cbtn" style={S.chip} data-st={armed === i ? 'warn' : undefined}
                onClick={() => tapChip(i)} aria-label={armed === i ? `${def?.name}: 한 번 더 누르면 생산 취소` : `${def?.name} 생산 취소 (두 번 누르기)`}>
                {armed === i ? <Icon name="close" size={18} style={{ color: 'var(--threat)' }} /> : <UnitThumb id={q.unitId} shape={def?.visual.hull ?? 'circle'} size={30} />}
                {i === 0 && <span className="hud-bar" style={{ ...S.chipBar, width: `${Math.max(0, Math.min(1, prog)) * 100}%` }} />}
              </button>
            );
          })}
          <span className="tnum" style={{ fontSize: 13, color: 'var(--ink-dim)', padding: '0 6px' }}>{s.productionQueue.length}/{MAX_QUEUE}</span>
        </div>
  );
}

const S = {
  // 3.31: 자리가 모자라면(사파리 글꼴이 넓은 경우 등) 화면 밖으로 밀리지 않고 카드가 줄어든다
  wrap: { position: 'relative', flex: '0 1 auto', minWidth: 0, display: 'flex', alignItems: 'stretch', gap: 6, pointerEvents: 'auto', marginLeft: 'auto' },
  card: { flex: '0 1 auto', position: 'relative', display: 'flex', alignItems: 'center', gap: 4, minHeight: 66, height: 66, minWidth: 84, width: 'clamp(96px, 8.6vw, 118px)', padding: 0, overflow: 'hidden' },
  autoAll: { position: 'relative', flex: 'none', display: 'grid', placeItems: 'center', alignContent: 'center', gap: 3, minHeight: 52, minWidth: 48, width: 48, padding: '2px' },
  badge: { position: 'absolute', left: 3, minWidth: 18, height: 18, borderRadius: 3, background: 'var(--accent)', color: '#0a0e15', fontSize: 12, fontWeight: 700, display: 'grid', placeItems: 'center' },
  // 5.71 스킬 줄 위 빈자리에 띄운다: 다섯 칸이 다 차도 고유 장치 단추를 덮지 않는다
  queue: { position: 'absolute', right: 0, bottom: 'calc(100% + 6px)', height: 50, pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 3, padding: '0 3px 0 3px' },
  chip: { flex: 'none', position: 'relative', minWidth: 44, minHeight: 44, padding: 0, display: 'grid', placeItems: 'center', overflow: 'hidden' },
  chipBar: { position: 'absolute', left: 0, bottom: 0, height: 3, background: 'var(--accent)' },
} satisfies Record<string, CSSProperties>;

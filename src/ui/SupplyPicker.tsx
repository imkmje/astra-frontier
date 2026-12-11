/**
 * 출격 보급품 고르기 (4.19 출격 준비 화면 → 4.21 원정 시작에도 같이 쓴다).
 * mul: 값 배수 (원정은 세 작전 내내 쓰므로 2배)
 */
import type { CSSProperties } from 'react';
import { SORTIE_SUPPLIES, SORTIE_SUPPLY_MAX } from '../data/sortieSupplies';

interface Props {
  supplies: string[];
  onSupplies: (ids: string[]) => void;
  data: number;
  mul?: number;
  title: string;
  /** 제목 옆 작은 설명 */
  sub: string;
  /** 고른 것이 있을 때 아래에 덧붙일 말 */
  after: string;
  h3Style?: CSSProperties;
}

const dim: CSSProperties = { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 };
const note: CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink-dim)' };

export function SupplyPicker({ supplies, onSupplies, data, mul = 1, title, sub, after, h3Style }: Props) {
  const price = (id: string) => (SORTIE_SUPPLIES.find((x) => x.id === id)?.price ?? 0) * mul;
  const used = supplies.reduce((t, id) => t + price(id), 0);
  const full = supplies.length >= SORTIE_SUPPLY_MAX;
  return (
    <>
      <h3 style={h3Style}>{title} <small style={dim}>{sub}</small></h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 8 }} role="group" aria-label={title}>
        {SORTIE_SUPPLIES.map((x) => {
          const on = supplies.includes(x.id);
          const can = on || (!full && used + x.price * mul <= data);
          return (
            <button key={x.id} className="cbtn cut" aria-pressed={on} disabled={!can} title={x.text}
              onClick={() => onSupplies(on ? supplies.filter((i) => i !== x.id) : [...supplies, x.id])}
              style={{ display: 'grid', justifyItems: 'start', alignContent: 'center', gap: 2, minHeight: 64, padding: '6px 12px', textAlign: 'left',
                opacity: can ? 1 : 0.45, boxShadow: on ? 'inset 0 0 0 2px var(--accent)' : undefined }}>
              <b style={{ fontSize: 14 }}>{x.name}</b>
              <span style={dim}>{x.short}</span>
              <span className="tnum" style={{ fontSize: 13, color: on ? 'var(--accent)' : 'var(--ink-dim)' }}>데이터 {x.price * mul}</span>
            </button>
          );
        })}
      </div>
      <p style={note} className="tnum">
        {supplies.length
          ? <>개척 데이터 <b style={{ color: 'var(--ink)' }}>{used}</b>을 씁니다. (가진 데이터 {data} → {data - used}) {after}</>
          : <>가진 개척 데이터 {data}. 고르지 않으면 보급품 없이 나갑니다.</>}
      </p>
    </>
  );
}

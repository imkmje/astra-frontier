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
  /** 제목 옆 작은 설명 (짧게) */
  sub: string;
  h3Style?: CSSProperties;
  /** 5.12 보상형 보급품을 숨긴다 (원정: 보상이 작전 결과와 따로 정산된다) */
  noReward?: boolean;
}

const dim: CSSProperties = { color: 'var(--ink-dim)', fontSize: 13, fontWeight: 400 };

/** 4.31: 한 줄 카드(이름·효과·값)와 제목 줄의 개수·남는 데이터로 줄였다. 긴 안내 문장은 없앴다 */
export function SupplyPicker({ supplies, onSupplies, data, mul = 1, title, sub, h3Style, noReward }: Props) {
  const price = (id: string) => (SORTIE_SUPPLIES.find((x) => x.id === id)?.price ?? 0) * mul;
  const used = supplies.reduce((t, id) => t + price(id), 0);
  const full = supplies.length >= SORTIE_SUPPLY_MAX;
  const rewardTaken = supplies.some((id) => SORTIE_SUPPLIES.find((x) => x.id === id)?.reward);
  return (
    <>
      <h3 style={{ ...h3Style, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span>{title} <small style={dim}>{sub}</small></span>
        <small className="tnum" style={{ ...dim, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
          {supplies.length}/{SORTIE_SUPPLY_MAX}, 데이터 <b style={{ color: used ? 'var(--accent)' : 'var(--ink)' }}>{data - used}</b>{used ? ` (-${used})` : ''}
        </small>
      </h3>
      <div className="supply-grid" role="group" aria-label={title}>
        {SORTIE_SUPPLIES.filter((x) => !(noReward && x.reward)).map((x) => {
          const on = supplies.includes(x.id);
          const can = on || (!full && used + x.price * mul <= data && !(x.reward && rewardTaken));
          return (
            <button key={x.id} className="supply-card" data-reward={x.reward ? true : undefined} aria-pressed={on} disabled={!can} title={x.text}
              onClick={() => onSupplies(on ? supplies.filter((i) => i !== x.id) : [...supplies, x.id])}>
              <span className="supply-txt"><b>{x.name}</b><span>{x.short}</span></span>
              <span className="supply-price tnum">{x.price * mul}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

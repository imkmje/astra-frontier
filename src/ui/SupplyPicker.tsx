/**
 * 출격 보급품 고르기 (4.19 출격 준비 화면 → 4.21 원정 시작에도 같이 쓴다).
 * mul: 값 배수 (원정은 세 작전 내내 쓰므로 2배)
 * 등급: 고른 보급품 밑에 일반·고급·최상급 단추가 나온다. 등급마다 효과 자체가 다르고, 누르면 카드의 효과 설명이 그 등급 것으로 바뀐다.
 */
import type { CSSProperties } from 'react';
import { SORTIE_SUPPLIES, SORTIE_SUPPLY_MAX, SUPPLY_TIER_NAMES, parseSupplyId, sortieSupplyById, supplyIdOf, tierable, type SupplyTier } from '../data/sortieSupplies';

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
const TIERS: SupplyTier[] = [1, 2, 3];

/** 4.31: 한 줄 카드(이름·효과·값)와 제목 줄의 개수·남는 데이터로 줄였다. 긴 안내 문장은 없앴다 */
export function SupplyPicker({ supplies, onSupplies, data, mul = 1, title, sub, h3Style, noReward }: Props) {
  const price = (id: string) => (sortieSupplyById(id)?.price ?? 0) * mul;
  const used = supplies.reduce((t, id) => t + price(id), 0);
  const full = supplies.length >= SORTIE_SUPPLY_MAX;
  const rewardTaken = supplies.some((id) => sortieSupplyById(id)?.reward);
  const specialTaken = supplies.some((id) => sortieSupplyById(id)?.special);
  return (
    <>
      <h3 style={{ ...h3Style, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span>{title} <small style={dim}>{sub}</small></span>
        <small className="tnum" style={{ ...dim, marginLeft: 'auto', whiteSpace: 'nowrap' }}>
          {supplies.length}/{SORTIE_SUPPLY_MAX}, 데이터 <b style={{ color: used ? 'var(--accent)' : 'var(--ink)' }}>{data - used}</b>{used ? ` (-${used})` : ''}
        </small>
      </h3>
      {[false, true].map((sp) => (
        <div key={String(sp)} style={{ display: 'grid', gap: 6 }}>
          {sp && <div className="supply-sub">특수 보급품 <small style={dim}>판을 크게 바꾼다, 등급 없이 한 번에 하나만</small></div>}
          <div className="supply-grid" role="group" aria-label={sp ? `${title}, 특수` : title}>
            {SORTIE_SUPPLIES.filter((x) => !!x.special === sp && !(noReward && x.reward)).map((x) => {
              const picked = supplies.find((id) => parseSupplyId(id).base === x.id);
              const on = !!picked;
              const cur = (picked && sortieSupplyById(picked)) || x;
              const tier = picked ? parseSupplyId(picked).tier : 1;
              const can = on || (!full && used + x.price * mul <= data && !(x.reward && rewardTaken) && !(x.special && specialTaken));
              const setTier = (t: SupplyTier) => onSupplies(supplies.map((id) => (id === picked ? supplyIdOf(x.id, t) : id)));
              return (
                <div key={x.id} className="supply-cell">
                  <button className="supply-card" data-reward={x.reward ? true : undefined} data-special={x.special ? true : undefined}
                    data-tier={on && tier > 1 ? tier : undefined} aria-pressed={on} disabled={!can} title={cur.text}
                    onClick={() => onSupplies(on ? supplies.filter((i) => i !== picked) : [...supplies, x.id])}>
                    <span className="supply-txt"><b>{x.name}{cur.tierTitle && <small className="supply-tt"> {cur.tierTitle}</small>}</b><span>{cur.short}</span></span>
                    <span className="supply-price tnum">{cur.price * mul}</span>
                  </button>
                  {on && tierable(x) && (
                    <div className="supply-tiers" role="radiogroup" aria-label={`${x.name} 등급`}>
                      {TIERS.map((t) => {
                        const tp = (sortieSupplyById(supplyIdOf(x.id, t))?.price ?? 0) * mul;
                        const ok = t === tier || used - cur.price * mul + tp <= data;
                        return (
                          <button key={t} role="radio" aria-checked={t === tier} data-tier={t} disabled={!ok} onClick={() => setTier(t)}
                            aria-label={`${SUPPLY_TIER_NAMES[t]} 등급, 데이터 ${tp}`}>
                            <span>{SUPPLY_TIER_NAMES[t]}</span><b className="tnum">{tp}</b>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {on && tierable(x) && <p className="supply-desc">{tier === 1 ? x.text : x.tiers![tier].text}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}

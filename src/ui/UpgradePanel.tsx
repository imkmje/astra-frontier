/** 전투 업그레이드 카드: 누르면 구매 → 연구 시간이 지나면 적용. 한 번에 하나씩, 진행 중인 것은 취소(전액 환불) 가능 */
import type { CSSProperties } from 'react';
import { battleUpgrades } from '../data/registry';
import { availableUpgrades, upgradeCost } from '../engine/objectives';
import type { BattleState } from '../engine/types';
import { Num } from './Num';

interface Props {
  state: BattleState;
  onBuy: (id: string) => void;
  onCancel: () => void;
  onClose: () => void;
}

export function UpgradePanel({ state: s, onBuy, onCancel, onClose }: Props) {
  const r = s.upgradeResearch;
  const busyDef = r && battleUpgrades.find((u) => u.id === r.upgradeId);
  return (
    <div className="cut" style={S.panel} role="dialog" aria-label="전투 업그레이드">
      <div style={S.head}>
        <b style={{ fontSize: 17 }}>전투 업그레이드</b>
        <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>이번 전투에만 적용 · 한 번에 하나씩 연구</span>
        <button className="cbtn cut" style={{ marginLeft: 'auto', width: 52, minWidth: 52 }} onClick={onClose} aria-label="업그레이드 닫기">✕</button>
      </div>
      {r && busyDef && (
        <div style={S.busy}>
          <span style={{ fontSize: 20 }}>{busyDef.glyph}</span>
          <span style={{ flex: 1, display: 'grid', gap: 4 }}>
            <span>{busyDef.name} {(s.battleUpgrades[busyDef.id] ?? 0) + 1}단계 연구 중 · <Num>{`${Math.ceil(r.timeLeft)}초`}</Num></span>
            <span style={{ height: 5, background: 'var(--bg)' }}>
              <span style={{ display: 'block', height: '100%', width: `${(1 - r.timeLeft / r.total) * 100}%`, background: 'var(--accent)' }} />
            </span>
          </span>
          <button className="cbtn cut" style={{ minWidth: 88 }} onClick={onCancel}>취소</button>
        </div>
      )}
      <div style={S.grid}>
        {availableUpgrades(s).map((u) => {
          const rank = s.battleUpgrades[u.id] ?? 0;
          const cost = upgradeCost(s, u);
          const lackA = !!cost && s.resources.alloy < cost.alloy;
          const lackE = !!cost && s.resources.ether < cost.ether;
          const ok = !!cost && !lackA && !lackE && !r;
          return (
            <button key={u.id} className="cbtn cut" style={{ ...S.card, opacity: ok ? 1 : 0.55 }} onClick={() => onBuy(u.id)}
              aria-label={`${u.name} ${rank + 1}단계 업그레이드`}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20, color: 'var(--accent)' }}>{u.glyph}</span>
                <b style={{ fontSize: 15 }}>{u.name}</b>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 3 }} aria-label={`${rank}/${u.maxRank}단계`}>
                  {Array.from({ length: u.maxRank }, (_, i) => (
                    <span key={i} style={{ width: 10, height: 10, background: i < rank ? 'var(--accent)' : 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--accent)' }} />
                  ))}
                </span>
              </span>
              <span style={{ fontSize: 13, color: 'var(--ink-dim)', textAlign: 'left', lineHeight: 1.4 }}>{u.description}</span>
              <span style={{ fontSize: 14 }}>
                {cost ? (
                  <>
                    <span style={{ color: lackA ? 'var(--threat)' : 'var(--alloy)' }}>합금 {cost.alloy}</span>
                    {cost.ether > 0 && <span style={{ color: lackE ? 'var(--threat)' : 'var(--ether)', marginLeft: 10 }}>에테르 {cost.ether}</span>}
                    <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>{u.researchTime}초</span>
                  </>
                ) : <span style={{ color: 'var(--accent)' }}>최대 단계</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const S = {
  panel: { position: 'absolute', left: 8, bottom: 84, width: 'min(720px, calc(100% - 16px))', maxHeight: 'calc(100% - 200px)', overflowY: 'auto', touchAction: 'pan-y', padding: 12, display: 'grid', gap: 10, background: 'rgba(15,22,32,0.97)', boxShadow: 'inset 0 0 0 1px var(--line)', zIndex: 6 },
  head: { display: 'flex', alignItems: 'center', gap: 12 },
  busy: { display: 'flex', alignItems: 'center', gap: 12, padding: '6px 6px 6px 12px', background: 'var(--panel-hi)' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 },
  card: { display: 'grid', gap: 6, alignContent: 'start', padding: '10px 12px', minHeight: 110, textAlign: 'left' },
} satisfies Record<string, CSSProperties>;

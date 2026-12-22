/**
 * 전투 업그레이드 카드: 누르면 구매 → 연구 시간이 지나면 적용.
 * 연구는 한 번에 하나, 연구 중에 누르면 예약(3개까지). 예약 비용은 미리 내고, 취소하면 전액 환불.
 */
import { Icon } from './Icon';
import type { CSSProperties } from 'react';
import { battleUpgrades } from '../data/registry';
import { availableUpgrades, MAX_UPGRADE_QUEUE, pendingRank, upgradeCost } from '../engine/objectives';
import type { BattleState } from '../engine/types';
import { Num } from './Num';
import { SkillIcon } from './SkillIcon';

interface Props {
  state: BattleState;
  onBuy: (id: string) => void;
  /** 0 = 연구 중, 1~ = 예약 순서 */
  onCancel: (index: number) => void;
  onClose: () => void;
  /** (4.68) 자동 업그레이드 켜기/끄기 */
  onAuto: () => void;
}

export function UpgradePanel({ state: s, onBuy, onCancel, onClose, onAuto }: Props) {
  const r = s.upgradeResearch;
  const full = !!r && s.upgradeQueue.length >= MAX_UPGRADE_QUEUE;
  const line = [...(r ? [r] : []), ...s.upgradeQueue];
  // 줄 안에서 같은 업그레이드가 몇 단계째인지
  const seen: Record<string, number> = {};
  return (
    <div className="cut" style={S.panel} role="dialog" aria-label="전투 업그레이드">
      <div style={S.head}>
        <b style={{ fontSize: 16 }}>전투 업그레이드</b>
        <span style={{ fontSize: 13, color: 'var(--ink-dim)' }}>이번 전투에만 적용. 연구 중에 누르면 예약({MAX_UPGRADE_QUEUE}개까지, 비용 먼저 냄)</span>
        <button className="cbtn cut" aria-pressed={!!s.auto.upgrade} onClick={onAuto} aria-label={`자동 업그레이드 ${s.auto.upgrade ? '켜짐' : '꺼짐'}`}
          style={{ marginLeft: 'auto', minWidth: 96, padding: '0 12px', whiteSpace: 'nowrap', fontSize: 14, fontWeight: 700,
            color: s.auto.upgrade ? '#1a1408' : 'var(--ink)', background: s.auto.upgrade ? 'var(--accent)' : undefined }}>
          자동 {s.auto.upgrade ? '켬' : '끔'}
        </button>
        <button className="cbtn cut" style={{ width: 52, minWidth: 52 }} onClick={onClose} aria-label="업그레이드 닫기"><Icon name="close" size={18} /></button>
      </div>
      {line.length > 0 && (
        <div style={S.busy} aria-label="연구 순서">
          {line.map((q, i) => {
            const def = battleUpgrades.find((u) => u.id === q.upgradeId);
            if (!def) return null;
            seen[def.id] = (seen[def.id] ?? 0) + 1;
            const rank = (s.battleUpgrades[def.id] ?? 0) + seen[def.id];
            const now = i === 0 && r;
            return (
              <button key={i} className="cbtn cut" style={{ ...S.slot, flex: now ? '1 1 220px' : '0 1 150px', boxShadow: now ? 'inset 0 0 0 1px var(--accent)' : undefined }}
                onClick={() => onCancel(i)} aria-label={`${def.name} ${rank}단계 ${now ? '연구' : '예약'} 취소`}>
                <span style={{ fontSize: 18, color: 'var(--accent)' }}><SkillIcon id={def.id} glyph={def.glyph} size={28} /></span>
                <span style={{ display: 'grid', gap: 3, flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{def.name} {rank}단계</span>
                  {now ? (
                    <span style={{ height: 5, background: 'var(--bg)' }}>
                      <span className="hud-bar" style={{ display: 'block', height: '100%', width: `${(1 - r.timeLeft / r.total) * 100}%`, background: 'var(--accent)' }} />
                    </span>
                  ) : <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>예약 {i}</span>}
                </span>
                <span style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{now ? <Num>{`${Math.ceil(r.timeLeft)}초`}</Num> : null} <Icon name="close" size={12} /></span>
              </button>
            );
          })}
        </div>
      )}
      <div style={S.grid}>
        {availableUpgrades(s).map((u) => {
          const rank = s.battleUpgrades[u.id] ?? 0;
          const pending = pendingRank(s, u.id);
          const cost = upgradeCost(s, u);
          const lackA = !!cost && s.resources.alloy < cost.alloy;
          const lackE = !!cost && s.resources.ether < cost.ether;
          const ok = !!cost && !lackA && !lackE && !full;
          return (
            <button key={u.id} className="cbtn cut" style={{ ...S.card, opacity: ok ? 1 : 0.55 }} onClick={() => onBuy(u.id)}
              aria-label={`${u.name} ${pending + 1}단계 ${r ? '예약' : '업그레이드'}`}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20, color: 'var(--accent)' }}><SkillIcon id={u.id} glyph={u.glyph} size={36} /></span>
                <b style={{ fontSize: 15 }}>{u.name}</b>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 3 }} aria-label={`${rank}/${u.maxRank}단계`}>
                  {Array.from({ length: u.maxRank }, (_, i) => (
                    <span key={i} style={{ width: 10, height: 10, background: i < rank ? 'var(--accent)' : i < pending ? 'color-mix(in srgb, var(--accent) 35%, transparent)' : 'transparent', boxShadow: 'inset 0 0 0 1.5px var(--accent)' }} />
                  ))}
                </span>
              </span>
              <span style={{ fontSize: 13, color: 'var(--ink-dim)', textAlign: 'left', lineHeight: 1.4 }}>{u.description}</span>
              <span style={{ fontSize: 14 }}>
                {cost ? (
                  <>
                    <span style={{ color: lackA ? 'var(--threat)' : 'var(--alloy)' }}>자재 {cost.alloy}</span>
                    {cost.ether > 0 && <span style={{ color: lackE ? 'var(--threat)' : 'var(--ether)', marginLeft: 10 }}>에테르 {cost.ether}</span>}
                    <span style={{ color: 'var(--ink-dim)', marginLeft: 10 }}>{u.researchTime}초</span>
                    {r && <span style={{ color: full ? 'var(--threat)' : 'var(--accent)', marginLeft: 10 }}>{full ? '가득' : '예약'}</span>}
                  </>
                ) : <span style={{ color: 'var(--accent)' }}>{pending > rank ? '최대 단계까지 예약됨' : '최대 단계'}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const S = {
  panel: { position: 'absolute', left: 8, bottom: 128, width: 'min(720px, calc(100% - 16px))', maxHeight: 'calc(100% - 236px)', overflowY: 'auto', touchAction: 'pan-y', padding: 12, display: 'grid', gap: 10, background: 'rgba(18,20,24,0.97)', boxShadow: 'inset 0 0 0 1px rgba(235,229,213,0.1), 0 12px 32px rgba(0,0,0,0.4)', zIndex: 6 },
  head: { display: 'flex', alignItems: 'center', gap: 12 },
  busy: { display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 6 },
  slot: { display: 'flex', alignItems: 'center', gap: 8, minHeight: 52, padding: '0 10px', background: 'var(--panel-hi)' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 },
  card: { display: 'grid', gap: 6, alignContent: 'start', padding: '10px 12px', minHeight: 110, textAlign: 'left' },
} satisfies Record<string, CSSProperties>;

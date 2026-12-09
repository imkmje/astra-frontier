/**
 * AI 아군 지휘 버튼: 누를 때마다 자율 → 기지 방어 → 내 부대 합류 순으로 바뀐다.
 * 길게 누르면 지금 아군 상태(병력 수·자원·생산 중)를 보여 준다.
 */
import type { CSSProperties } from 'react';
import { commanderById, unitById } from '../data/registry';
import { ALLY_MODES, ALLY_MODE_LABEL, allyUnits, setAllyMode } from '../engine/allyAI';
import type { BattleState } from '../engine/types';
import { HoldButton } from './HoldButton';

export function AllyButton({ state: s, onToast, onChanged }: { state: BattleState; onToast: (t: string, ms?: number) => void; onChanged: () => void }) {
  const a = s.ally;
  if (!a) return null;
  const c = commanderById.get(a.commanderId);
  const n = allyUnits(s).length;
  const next = () => {
    const m = ALLY_MODES[(ALLY_MODES.indexOf(a.mode) + 1) % ALLY_MODES.length];
    setAllyMode(s, m);
    onToast(`아군 ${c?.name ?? ''}: ${ALLY_MODE_LABEL[m]}`);
    onChanged();
  };
  const info = () => {
    const p = a.producing ? `${unitById.get(a.producing.unitId)?.name ?? ''} 생산 중` : '생산 대기';
    onToast(`아군 ${c?.name ?? ''} Lv.${a.level} · 병력 ${n}기 · 자재 ${Math.floor(a.alloy)} · 에테르 ${Math.floor(a.ether)} · ${p}. 누를 때마다 자율 → 기지 방어 → 내 부대 합류`, 4200);
  };
  return (
    <HoldButton className="cbtn cut" onTap={next} onHold={info}
      ariaLabel={`AI 아군 ${c?.name ?? ''}: ${ALLY_MODE_LABEL[a.mode]}. 누르면 행동 변경, 길게 누르면 상태`}
      style={{ ...S.btn, ['--accent' as string]: c?.themeColor ?? '#8fc3e0' }}>
      <span style={{ fontSize: 13, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>아군 {c?.name} · {n}기</span>
      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{ALLY_MODE_LABEL[a.mode]}</span>
    </HoldButton>
  );
}

const S = {
  btn: {
    pointerEvents: 'auto', display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 2,
    minHeight: 56, minWidth: 'clamp(96px, 10vw, 124px)', padding: '0 10px',
    background: 'color-mix(in srgb, var(--accent) 10%, rgba(20,24,28,0.92))', boxShadow: 'inset 0 0 0 1px var(--accent)',
  },
} satisfies Record<string, CSSProperties>;

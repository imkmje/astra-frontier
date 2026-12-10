/**
 * 고유 장치 처음 써 보기 안내 (3.4.0).
 * 사령관마다 처음 출격할 때, 고유 장치를 쓸 때가 되면 아래에 카드를 띄우고 버튼을 깜빡여 가리킨다.
 * 기다리는 단계(충전 중 등)는 10초만 보여 주고 접는다. 한 번 써 보거나 [안내 끄기]를 누르면 그 사령관은 끝.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { BattleState } from '../engine/types';
import { markMechanicTried, mechanicHint, triedMechanics } from './mechanicHint';

export function useMechanicCoach(s: BattleState, enabled: boolean): { hint: ReturnType<typeof mechanicHint>; visible: boolean; close: () => void } {
  const cid = s.loadout.mainCommanderId;
  const [off, setOff] = useState(() => triedMechanics().includes(cid));
  const stage = useRef<{ key: string; at: number } | null>(null);
  const hint = off || !enabled ? null : mechanicHint(s);
  // 한 번 쓰면 기록하고 끝
  useEffect(() => {
    if (!off && (s.mechanic.uses ?? 0) > 0) { markMechanicTried(cid); setOff(true); }
  });
  const now = Date.now();
  if (hint && stage.current?.key !== hint.key) stage.current = { key: hint.key, at: now };
  const visible = !!hint && (hint.now || now - (stage.current?.at ?? now) < 10_000);
  return { hint, visible, close: () => { markMechanicTried(cid); setOff(true); } };
}

export function MechanicCoach({ title, text, now, onClose }: { title: string; text: string; now: boolean; onClose: () => void }) {
  return (
    <div className="cut" style={{ ...S.box, boxShadow: `inset 0 0 0 ${now ? 2 : 1}px var(--accent)` }} role="status" aria-live="polite">
      <b style={{ fontSize: 16, color: 'var(--accent)' }}>{title}</b>
      <p style={S.p}>{text}</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="cbtn" style={S.btn} onClick={onClose}>안내 끄기</button>
      </div>
    </div>
  );
}

const S = {
  box: {
    position: 'absolute', bottom: 178, left: '50%', transform: 'translateX(-50%)', width: 'min(460px, 44vw)',
    display: 'grid', gap: 6, padding: '12px 16px', background: 'rgba(18,20,23,0.94)', zIndex: 20, pointerEvents: 'auto',
  },
  p: { margin: 0, fontSize: 15, lineHeight: 1.55 },
  btn: { minHeight: 48, minWidth: 96, fontSize: 15 },
} satisfies Record<string, CSSProperties>;

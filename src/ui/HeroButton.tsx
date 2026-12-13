/**
 * (4.28) 영웅형 사령관 버튼 (하단 독, 고유 장치 자리).
 * 살아 있으면 체력·단계, 쓰러져 있으면 다시 나올 때까지 남은 초를 보여 준다.
 * 누르면 거신을 고르고 화면을 그쪽으로 옮긴다. 길게 누르면 규칙 설명.
 */
import type { CSSProperties } from 'react';
import { heroDefOf, heroState, heroUnit } from '../engine/hero';
import type { BattleState } from '../engine/types';
import { HoldButton } from './HoldButton';
import { josa } from '../engine/josa';

interface Props { state: BattleState; onFocus: (uid: number) => void; onToast: (msg: string, ms?: number) => void }

export function HeroButton({ state: s, onFocus, onToast }: Props) {
  const def = heroDefOf(s);
  const st = heroState(s);
  if (!def || !st) return null;
  const h = heroUnit(s);
  const nm = def.callName ?? '거신';
  const next = def.rankKills[st.rank];
  const rankText = st.rank > 0 ? `${st.rank}단계` : '0단계';
  const left = st.respawnAt !== null ? Math.max(0, Math.ceil(st.respawnAt - s.time)) : 0;
  const fill = h ? h.hp / h.stats.maxHp : null;
  const sub = h ? `체력 ${Math.round((fill ?? 0) * 100)}% · ${rankText}${st.souls ? ` · 넋 ${st.souls}` : ''}` : `재출격 ${left}초`;
  const info = `${def.unit.name}: 쓰러져도 ${left || '잠시'}${left ? '초' : ''} 뒤 기지에서 다시 나옵니다. 주력 스킬은 ${nm} 곁(둘레 원 안)에서만 쓸 수 있습니다. `
    + (next !== undefined ? `전과 ${next}점이면 ${st.rank + 1}단계 (지금 ${Math.floor(st.xp)}점). 직접 잡으면 1점(정예 3·보스 8), ${nm} 곁에서 아군이 잡으면 1/3점.` : `최고 단계입니다 (전과 ${Math.floor(st.xp)}점).`);
  return (
    <HoldButton className="cbtn cut" keyId="hero" ariaLabel={`${def.unit.name}: ${sub}. 누르면 ${josa(nm, '으로/로')} 이동, 길게 누르면 설명`}
      onTap={() => { if (h) onFocus(h.uid); else onToast(`${josa(nm, '이/가')} 다시 나올 때까지 ${left}초 남았습니다`); }}
      onHold={() => onToast(info, 5200)}
      style={{ ...S.btn, opacity: h ? 1 : 0.75 }} state={h ? undefined : 'aim'}>
      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{h ? nm : `${nm} ${def.downWord ?? (def.callName ? '쓰러짐' : '수리 중')}`}</span>
      <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{sub}</span>
      <span className="hud-bar" style={{ ...S.bar, width: `${(fill ?? 1 - left / Math.max(1, def.respawnSec)) * 100}%`, background: h && fill! < 0.3 ? '#ff6b5c' : 'var(--accent)' }} />
    </HoldButton>
  );
}

const S = {
  btn: {
    flex: 'none', pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'grid', alignContent: 'center', justifyItems: 'center',
    gap: 1, minHeight: 52, minWidth: 'clamp(84px, 7.6vw, 100px)', padding: '0 8px',
  },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 3 },
} satisfies Record<string, CSSProperties>;

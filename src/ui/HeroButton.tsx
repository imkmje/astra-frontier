/**
 * (4.28) 영웅형 사령관 버튼 (하단 독, 고유 장치 자리).
 * 살아 있으면 체력·단계, 쓰러져 있으면 다시 나올 때까지 남은 초를 보여 준다.
 * 누르면 거신을 고르고 화면을 그쪽으로 옮긴다. 길게 누르면 규칙 설명.
 */
import type { CSSProperties } from 'react';
import { HERO_RECALL_CD, HERO_RECALL_CHANNEL, HERO_RECALL_REGEN, cancelHeroRecall, heroDefOf, heroRecall, heroRecallCheck, heroState, heroUnit } from '../engine/hero';
import type { BattleCtx } from '../engine/combat';
import type { BattleState } from '../engine/types';
import { HoldButton } from './HoldButton';
import { josa } from '../engine/josa';
import { Portrait } from './Portrait';

interface Props { state: BattleState; ctx: BattleCtx; onFocus: (uid: number) => void; onToast: (msg: string, ms?: number) => void; onRecall: () => void }

export function HeroButton({ state: s, ctx, onFocus, onToast, onRecall }: Props) {
  const def = heroDefOf(s);
  const st = heroState(s);
  if (!def || !st) return null;
  const h = heroUnit(s);
  const nm = def.callName ?? '거신';
  const next = def.rankKills[st.rank];
  const rankText = st.rank > 0 ? `${st.rank}단계` : '0단계';
  const left = st.respawnAt !== null ? Math.max(0, Math.ceil(st.respawnAt - s.time)) : 0;
  const fill = h ? h.hp / h.stats.maxHp : null;
  // 철수 목표로 전장을 떠났다
  if (st.evacuated) {
    return (
      <HoldButton className="cbtn cut" keyId="hero" ariaLabel={`${def.unit.name}: 철수 완료`}
        onTap={() => onToast(`${josa(nm, '은/는')} 철수 지점을 빠져나갔습니다`)} onHold={() => onToast(`${josa(nm, '은/는')} 철수 지점을 빠져나갔습니다`)}
        style={{ ...S.btn, opacity: 0.75 }} state="aim">
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{nm}</span>
        <span style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>철수 완료</span>
      </HoldButton>
    );
  }
  const sub = h ? `체력 ${Math.round((fill ?? 0) * 100)}% · ${rankText}${st.souls ? ` · 넋 ${st.souls}` : ''}` : `재출격 ${left}초`;
  const info = `${def.unit.name}: 쓰러져도 ${left || '잠시'}${left ? '초' : ''} 뒤 기지에서 다시 나옵니다. 주력 스킬은 ${nm} 곁(주변 원 안)에서만 쓸 수 있습니다. `
    + (next !== undefined ? `전과 ${next}점이면 ${st.rank + 1}단계 (지금 ${Math.floor(st.xp)}점). 직접 잡으면 1점(정예 3·보스 8), ${nm} 곁에서 아군이 잡으면 1/3점.` : `최고 단계입니다 (전과 ${Math.floor(st.xp)}점).`);
  // 4.82 귀환: 곧장 기지 앞으로 돌아와 몇 초 동안 체력이 조금씩 찬다
  const rc = heroRecallCheck(s, ctx);
  const rcLeft = Math.max(0, Math.ceil((st.recallAt ?? 0) - s.time));
  const regenPct = Math.round(HERO_RECALL_REGEN.sec * HERO_RECALL_REGEN.perSec * 100);
  const chLeft = st.recallUntil !== undefined ? Math.max(0, Math.ceil(st.recallUntil - s.time)) : 0;
  const recallInfo = `귀환: ${josa(nm, "이/가")} ${HERO_RECALL_CHANNEL}초 동안 제자리에서 집중한 뒤(그동안 싸우지 못하고, 움직이게 하면 취소) 기지 앞으로 돌아오고, ${HERO_RECALL_REGEN.sec}초 동안 체력이 조금씩 찹니다(모두 ${regenPct}%). 재사용 ${HERO_RECALL_CD}초. 기지로 달려드는 적을 막을 때 쓰세요.`;
  const recallBtn = (
    <HoldButton className="cbtn cut" keyId="heroRecall" ariaLabel={`귀환: ${rc === 'cooldown' ? `${rcLeft}초 남음` : '누르면 기지로 돌아옴'}. 길게 누르면 설명`}
      onTap={() => {
        if (cancelHeroRecall(s)) { onToast('귀환을 멈췄습니다'); return; }
        const r = heroRecall(s, ctx);
        if (r === 'ok') { onToast(`${josa(nm, '이/가')} ${HERO_RECALL_CHANNEL}초 뒤 기지로 돌아갑니다. 다시 누르면 취소`); onRecall(); }
        else onToast(r === 'dead' ? `${josa(nm, '이/가')} 쓰러져 있습니다` : r === 'cooldown' ? `귀환까지 ${rcLeft}초 남았습니다` : `${josa(nm, '은/는')} 이미 기지 곁에 있습니다`);
      }}
      onHold={() => onToast(recallInfo, 5200)}
      style={{ ...S.recall, opacity: rc === 'ok' || rc === 'channel' ? 1 : 0.55 }} state={rc === 'ok' || rc === 'channel' ? undefined : 'aim'}>
      <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>귀환</span>
      <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{rc === 'channel' ? `집중 ${chLeft}초` : rc === 'cooldown' ? `${rcLeft}초` : rc === 'dead' ? '—' : '기지로'}</span>
      {rc === 'cooldown' && <span className="hud-bar" style={{ ...S.bar, width: `${(1 - rcLeft / HERO_RECALL_CD) * 100}%`, background: 'var(--ink-dim)' }} />}
    </HoldButton>
  );
  return (
    <>
    <HoldButton className="cbtn cut" keyId="hero" ariaLabel={`${def.unit.name}: ${sub}. 누르면 ${josa(nm, '으로/로')} 이동, 길게 누르면 설명`}
      onTap={() => { if (h) onFocus(h.uid); else onToast(`${josa(nm, '이/가')} 다시 나올 때까지 ${left}초 남았습니다`); }}
      onHold={() => onToast(info, 5200)}
      style={{ ...S.btn, ...S.withFace, opacity: h ? 1 : 0.85 }} state={h ? undefined : 'aim'}>
      {/* 5.136 얼굴: 어느 단추가 사령관인지 글자를 읽지 않고도 보이게. 쓰러지면 흐려진다 */}
      <span aria-hidden style={{ ...S.face, filter: h ? undefined : 'grayscale(1) brightness(0.6)' }}><Portrait id={s.loadout.mainCommanderId} color="var(--accent)" size={38} /></span>
      <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{h ? nm : `${nm} ${def.downWord ?? (def.callName ? '쓰러짐' : '수리 중')}`}</span>
      <span className="tnum" style={{ fontSize: 12, color: 'var(--ink-dim)', whiteSpace: 'nowrap' }}>{sub}</span>
      <span className="hud-bar" style={{ ...S.bar, width: `${(fill ?? 1 - left / Math.max(1, def.respawnSec)) * 100}%`, background: h && fill! < 0.3 ? '#ff6b5c' : 'var(--accent)' }} />
    </HoldButton>
    {recallBtn}
    </>
  );
}

const S = {
  btn: {
    flex: 'none', pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'grid', alignContent: 'center', justifyItems: 'center',
    gap: 1, minHeight: 52, minWidth: 'clamp(84px, 7.6vw, 100px)', padding: '0 8px',
  },
  withFace: { gridTemplateColumns: 'auto auto', columnGap: 8, justifyItems: 'start', padding: '0 10px 0 7px' },
  face: { gridRow: '1 / span 2', alignSelf: 'center', lineHeight: 0 },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 3 },
  recall: {
    flex: 'none', pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'grid', alignContent: 'center', justifyItems: 'center',
    gap: 1, minHeight: 52, minWidth: 56, padding: '0 6px',
  },
} satisfies Record<string, CSSProperties>;

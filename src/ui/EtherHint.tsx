/**
 * 5.167 에테르가 바닥난 채 자재만 쌓이면, 가까운 에테르 거점을 알려 준다. 누르면 화면이 그 거점으로 옮겨 간다.
 * 12초 동안 이어질 때만 뜨고, 15초 뒤 스스로 닫힌다. 한 전투에 두 번까지, 두 번째는 2분 뒤에.
 */
import { useRef, type CSSProperties } from 'react';
import type { BattleCtx } from '../engine/combat';
import { etherAdvice } from '../engine/etherAdvice';
import { josa } from '../engine/josa';
import type { BattleState, Vec2 } from '../engine/types';

const WAIT = 12, SHOW = 15, AGAIN = 120, TIMES = 2;

export function EtherHint({ state: s, ctx, onLook }: { state: BattleState; ctx: BattleCtx; onLook: (p: Vec2) => void }) {
  const r = useRef({ since: null as number | null, shownAt: null as number | null, next: 0, count: 0 }).current;
  const at = etherAdvice(s, ctx);
  if (!at) { r.since = null; if (r.shownAt !== null) close(); return null; }
  r.since ??= s.time;
  if (r.shownAt === null) {
    if (r.count >= TIMES || s.time < r.next || s.time - r.since < WAIT) return null;
    r.shownAt = s.time; r.count++;
  }
  if (s.time - r.shownAt > SHOW) { close(); return null; }
  function close() { r.shownAt = null; r.since = null; r.next = s.time + AGAIN; }
  return (
    <button className="cbtn cut" style={S.box} data-hud onClick={() => { close(); onLook(at.pos); }}>
      <span>에테르가 떨어져 자재만 쌓이고 있습니다. {josa(`「${at.label ?? '에테르 거점'}」`, '을/를')} 차지하면 상위 병력을 만들 수 있습니다.</span>
      <b style={S.go}>거점 보기</b>
    </button>
  );
}

const S = {
  box: { pointerEvents: 'auto', maxWidth: '100%', minHeight: 48, padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', background: 'rgba(22,18,34,0.94)', boxShadow: 'inset 0 0 0 1px #a98cff', color: 'var(--ink)', fontSize: 15, lineHeight: 1.4, whiteSpace: 'normal' },
  go: { color: '#c9b6ff', whiteSpace: 'nowrap' },
} satisfies Record<string, CSSProperties>;
